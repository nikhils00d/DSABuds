const express = require('express');
const crypto = require('crypto');
const auth = require('../middleware/authMiddleware');
const Buddy = require('../models/Buddy');
const User = require('../models/User');
const DailyActivity = require('../models/DailyActivity');
const { dayKey, shiftDay } = require('../services/leetcodeService');
const { settleBuddyRewards } = require('../services/buddyRewardService');

const router = express.Router();
router.use(auth);

router.get('/', async (req, res) => {
  const buddies = await Buddy.find({ $or: [{ owner: req.user.id }, { partner: req.user.id }] })
    .populate('owner partner', 'username').sort({ createdAt: -1 }).lean();
  const active = buddies.filter(buddy => buddy.partner && buddy.owner);
  const today = dayKey();
  const solves = new Map();
  if (active.length) {
    const ids = [...new Set(active.flatMap(buddy => [String(buddy.owner._id), String(buddy.partner._id)]))];
    const firstDay = active.map(buddy => buddy.startedOn).sort()[0];
    const rows = await DailyActivity.find({
      userId: { $in: ids }, date: { $gte: new Date(firstDay) }, streakMaintained: true,
    }).select('userId date').lean();
    for (const row of rows) {
      const id = String(row.userId);
      if (!solves.has(id)) solves.set(id, new Set());
      solves.get(id).add(dayKey(row.date));
    }
  }

  res.json(buddies.filter(buddy => buddy.owner).map(buddy => {
    const owner = String(buddy.owner._id);
    if (!buddy.partner) return { id: buddy._id, code: buddy.code };
    const partner = String(buddy.partner._id);
    const members = [buddy.owner, buddy.partner].map(user => ({
      id: String(user._id), username: user.username, solvedToday: solves.get(String(user._id))?.has(today) || false,
    }));
    let cursor = members.every(user => user.solvedToday) ? today : shiftDay(today, -1);
    let streak = 0;
    while (cursor >= buddy.startedOn && solves.get(owner)?.has(cursor) && solves.get(partner)?.has(cursor)) {
      streak++;
      cursor = shiftDay(cursor, -1);
    }
    return { id: buddy._id, members, streak };
  }));
});

router.post('/create', async (req, res) => {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const code = crypto.randomBytes(5).toString('hex').slice(0, 8).toUpperCase();
      const buddy = await Buddy.create({ owner: req.user.id, code });
      return res.status(201).json({ code: buddy.code });
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }
  return res.status(503).json({ message: 'Could not generate an invite. Try again.' });
});

router.post('/join', async (req, res) => {
  const code = typeof req.body.code === 'string' ? req.body.code.trim().toUpperCase() : '';
  const buddy = await Buddy.findOne({ code });
  if (!buddy) return res.status(404).json({ message: 'Buddy invite not found.' });
  const owner = String(buddy.owner);
  if (owner === req.user.id) return res.status(400).json({ message: 'Share this invite with someone else.' });
  const pairKey = [owner, req.user.id].sort().join(':');
  try {
    const joined = await Buddy.findOneAndUpdate(
      { _id: buddy._id, partner: null },
      { $set: { partner: req.user.id, pairKey, startedOn: dayKey() } },
    );
    if (!joined) return res.status(409).json({ message: 'This invite has already been used.' });
    let coins;
    try {
      await settleBuddyRewards(req.user.id);
      const user = await User.findById(req.user.id).select('coins').lean();
      coins = user?.coins;
    } catch (error) {
      console.error('Buddy rewards could not be settled after join:', error.message);
    }
    return res.json({ message: 'Buddy joined.', coins });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'You are already buddies with this player.' });
    throw error;
  }
});

router.delete('/:id', async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) {
    return res.status(400).json({ message: 'Invalid buddy ID.' });
  }
  try {
    await Buddy.deleteOne({
      _id: req.params.id,
      partner: { $ne: null },
      $or: [{ owner: req.user.id }, { partner: req.user.id }],
    });
    return res.sendStatus(204);
  } catch (error) {
    console.error('Could not remove buddy:', error.message);
    return res.status(500).json({ message: 'Could not remove this buddy. Please try again.' });
  }
});

module.exports = router;
