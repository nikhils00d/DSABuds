const express = require('express');
const auth = require('../middleware/authMiddleware');
const User = require('../models/User');
const { dayKey } = require('../services/leetcodeService');
const { weeklySolves, rankCommunity } = require('../services/leaderboardService');

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    const today = dayKey();
    const [users, activity] = await Promise.all([
      User.find({ leetcodeUsername: { $type: 'string', $ne: '' } }).select('username gameStart gameDays').lean(),
      weeklySolves(today),
    ]);
    res.json(rankCommunity(users, activity, today, req.user.id));
  } catch (error) {
    console.error('Could not load leaderboard:', error.message);
    res.status(500).json({ message: 'Could not load the leaderboard. Please try again.' });
  }
});

module.exports = router;
