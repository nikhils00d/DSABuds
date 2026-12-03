const express = require('express');
const crypto = require('crypto');
const Group = require('../models/Group');
const GroupDay = require('../models/GroupDay');
const User = require('../models/User');
const auth = require('../middleware/authMiddleware');
const { gameSummary } = require('../services/gameService');
const { weeklySolves } = require('../services/leaderboardService');
const { dayKey, shiftDay } = require('../services/leetcodeService');

const router = express.Router();
router.use(auth);

async function reserveMembership(userId, groupId) {
  if (await Group.exists({ members: userId })) return false;
  return User.findOneAndUpdate(
    { _id: userId, 'currentGroup.0': null },
    { $set: { currentGroup: [groupId] } },
  );
}

function releaseMembership(userId, groupId) {
  return User.updateOne({ _id: userId }, { $pull: { currentGroup: groupId } });
}

router.post('/create', async (req, res) => {
  const groupName = typeof req.body.groupName === 'string' ? req.body.groupName.trim() : '';
  if (!groupName) return res.status(400).json({ message: 'Group name is required' });
  const group = new Group({
    groupName,
    groupCode: crypto.randomBytes(4).toString('hex').slice(0, 7).toUpperCase(),
    members: [req.user.id],
    lastGroupDay: dayKey(),
    createdBy: req.user.id,
  });
  if (!(await reserveMembership(req.user.id, group._id))) {
    return res.status(409).json({ message: 'Leave your current group before creating another one.' });
  }
  try {
    return res.status(201).json(await group.save());
  } catch (error) {
    if (!(await Group.exists({ _id: group._id, members: req.user.id }))) {
      await releaseMembership(req.user.id, group._id);
    }
    throw error;
  }
});

router.post('/join', async (req, res) => {
  const groupCode = typeof req.body.groupCode === 'string' ? req.body.groupCode.trim().toUpperCase() : '';
  if (!groupCode) return res.status(400).json({ message: 'Group code is required' });
  const group = await Group.findOne({ groupCode });
  if (!group) return res.status(404).json({ message: 'Group not found' });
  if (!(await reserveMembership(req.user.id, group._id))) {
    return res.status(409).json({ message: 'You can belong to one group at a time.' });
  }
  try {
    const joined = await Group.findByIdAndUpdate(group._id, {
      $addToSet: { members: req.user.id },
      $push: { membershipChanges: { userId: req.user.id, joined: true, effectiveOn: shiftDay(dayKey(), 1) } },
    }, { new: true }).select('groupName groupCode members createdBy createdAt updatedAt');
    if (joined) return res.json({ message: 'Successfully joined group', group: joined });
    await releaseMembership(req.user.id, group._id);
    return res.status(404).json({ message: 'Group not found' });
  } catch (error) {
    if (!(await Group.exists({ _id: group._id, members: req.user.id }))) {
      await releaseMembership(req.user.id, group._id);
    }
    throw error;
  }
});

router.post('/:id/leave', async (req, res) => {
  const removed = await Group.updateOne(
    { _id: req.params.id, members: req.user.id },
    {
      $pull: { members: req.user.id },
      $push: { membershipChanges: { userId: req.user.id, joined: false, effectiveOn: shiftDay(dayKey(), 1) } },
    },
  );
  if (removed.modifiedCount) await releaseMembership(req.user.id, req.params.id);
  res.json({ message: 'Group left' });
});

router.get('/:id', async (req, res) => {
  const group = await Group.findById(req.params.id)
    .populate('members', 'username leetcodeUsername streak missedDays coinFines coins gameStart gameDays');
  if (!group) return res.status(404).json({ message: 'Group not found' });
  if (!group.members.some(member => String(member._id) === req.user.id)) {
    return res.status(403).json({ message: 'Not authorized to view this group' });
  }
  const today = dayKey();
  const [activity, latestCoinDay] = await Promise.all([
    weeklySolves(today, group.members.map(member => member._id)),
    GroupDay.findOne({ groupId: group._id, paidAt: { $ne: null } }).sort({ day: -1 }).select('day adjustment -_id').lean(),
  ]);
  const memberStats = group.members.map(member => ({ member, stats: gameSummary(member, today) }));
  const recentEvents = memberStats.flatMap(({ member, stats }) => stats.recentEvents
    .filter(event => event.status !== 'unverified')
    .map(event => ({ ...event, username: member.username, userId: member._id })))
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  const leaderboard = memberStats.map(({ member, stats }) => {
    const { gameDays, gameStart, ...entry } = member.toObject();
    return { ...entry, streak: stats.streak, solved: activity.get(String(member._id))?.solved || 0 };
  }).sort((a, b) => b.streak - a.streak || a.coinFines - b.coinFines);
  res.json({
    _id: group._id, groupName: group.groupName, groupCode: group.groupCode,
    latestCoinDay, leaderboard, recentEvents,
  });
});
// @route PUT /api/groups/:id/name
// @desc Update group name
// @access Private
router.put('/:id/name', async (req, res) => {
  try {
    const { groupName } = req.body;
    if (!groupName || groupName.trim() === '') {
      return res.status(400).json({ message: 'Group name is required' });
    }

    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ message: 'Group not found' });
    }

    // Ensure only members can edit the group
    const isMember = group.members.some(memberId => memberId.toString() === req.user.id);
    if (!isMember) {
      return res.status(403).json({ message: 'Not authorized to edit this group' });
    }

    group.groupName = groupName.trim();
    await group.save();

    res.json({ message: 'Group name updated successfully', groupName: group.groupName });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
});

module.exports = router;
