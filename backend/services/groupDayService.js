const Group = require('../models/Group');
const GroupDay = require('../models/GroupDay');
const User = require('../models/User');
const { applyCoinAdjustment } = require('./coinService');
const { dayKey, shiftDay } = require('./leetcodeService');

function membersForDay(group, day) {
  const members = new Set(group.members.map(String));
  // Membership changes take effect the next UTC day. Reverse later changes to recover the day's roster.
  for (const change of [...(group.membershipChanges || [])].reverse()) {
    if (change.effectiveOn <= day) continue;
    if (change.joined) members.delete(String(change.userId));
    else members.add(String(change.userId));
  }
  return [...members];
}

function groupDayAdjustment(statuses) {
  if (statuses.some(status => status === 'missed' || status === 'restored')) return -1;
  if (statuses.length && statuses.every(status => status === 'solved')) return 1;
  return null;
}

async function settleGroupDay(group, day, today) {
  const id = String(group._id) + '_' + day;
  let outcome = await GroupDay.findById(id).lean();
  if (!outcome) {
    const members = membersForDay(group, day);
    if (!members.length) return true;
    const users = await User.find({ _id: { $in: members } }).select('gameDays.' + day + '.status').lean();
    const statusByUser = new Map(users.map(user => [String(user._id), user.gameDays?.[day]?.status]));
    const adjustment = groupDayAdjustment(members.map(member => statusByUser.get(member)));
    if (adjustment === null) return today >= shiftDay(day, 2);
    try {
      outcome = await GroupDay.findOneAndUpdate(
        { _id: id },
        { $setOnInsert: { groupId: group._id, day, members, adjustment } },
        { upsert: true, new: true },
      ).lean();
    } catch (error) {
      if (error.code !== 11000) throw error;
      outcome = await GroupDay.findById(id).lean();
    }
  }
  if (!outcome.paidAt) {
    await Promise.all(outcome.members.map(member =>
      applyCoinAdjustment(member, 'groupCoinAdjustments.' + id, outcome.adjustment)));
    await GroupDay.updateOne({ _id: id, paidAt: null }, { $set: { paidAt: new Date() } });
  }
  return true;
}

async function settleGroupDays(today = dayKey()) {
  const yesterday = shiftDay(today, -1);
  const groups = Group.find({ lastGroupDay: { $ne: yesterday } })
    .select('members membershipChanges lastGroupDay').lean().cursor();
  for await (const group of groups) {
    try {
      if (!group.lastGroupDay) {
        // Begin with today's activity for existing groups, without rewriting prior balances.
        await Group.updateOne({ _id: group._id, lastGroupDay: null }, { $set: { lastGroupDay: yesterday } });
        continue;
      }
      for (let day = shiftDay(group.lastGroupDay, 1); day <= yesterday; day = shiftDay(day, 1)) {
        if (!(await settleGroupDay(group, day, today))) break;
        await Group.updateOne({ _id: group._id }, { $max: { lastGroupDay: day } });
      }
    } catch (error) {
      console.error('Group coin settlement failed for ' + group._id + ':', error.message);
    }
  }
}

module.exports = { settleGroupDays };
