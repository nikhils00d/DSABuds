const Buddy = require('../models/Buddy');
const BuddyReward = require('../models/BuddyReward');
const DailyActivity = require('../models/DailyActivity');
const { applyCoinAdjustment } = require('./coinService');
const { dayKey, shiftDay } = require('./leetcodeService');

const BUDDY_DAY_COINS = 2;

async function queueBuddyRewards(userId, today, submissionDays) {
  const pairs = await Buddy.find({
    $or: [{ owner: userId }, { partner: userId }],
    partner: { $ne: null },
    startedOn: { $lte: today },
  }).select('owner partner startedOn').lean();
  if (!pairs.length) return;

  const dates = [...new Set([today, shiftDay(today, -1), ...submissionDays])].filter(day => day <= today);
  const userIds = [...new Set(pairs.flatMap(pair => [String(pair.owner), String(pair.partner)]))];
  const activities = await DailyActivity.find({
    userId: { $in: userIds },
    date: { $in: dates.map(day => new Date(day)) },
    streakMaintained: true,
    'solvedQuestions.titleSlug': { $type: 'string', $ne: '' },
  }).select('userId date').lean();
  const solves = new Set(activities.map(activity => String(activity.userId) + ':' + dayKey(activity.date)));

  for (const pair of pairs) {
    const users = [String(pair.owner), String(pair.partner)].sort();
    for (const day of dates) {
      if (day < pair.startedOn || !users.every(id => solves.has(id + ':' + day))) continue;
      const rewardId = [...users, day].join('_');
      try {
        await BuddyReward.updateOne({ _id: rewardId }, { $setOnInsert: { users } }, { upsert: true });
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }
  }
}

async function payPendingBuddyRewards(userId) {
  const filter = { paidAt: null, ...(userId && { users: userId }) };
  const rewards = BuddyReward.find(filter).select('users').lean().cursor();
  for await (const reward of rewards) {
    const marker = 'buddyCoinRewards.' + reward._id;
    await Promise.all(reward.users.map(id => applyCoinAdjustment(id, marker, BUDDY_DAY_COINS)));
    await BuddyReward.updateOne({ _id: reward._id, paidAt: null }, { $set: { paidAt: new Date() } });
  }
}

async function settleBuddyRewards(userId, today = dayKey(), submissionDays = []) {
  await queueBuddyRewards(userId, today, submissionDays);
  await payPendingBuddyRewards(userId);
}

module.exports = { settleBuddyRewards, payPendingBuddyRewards };
