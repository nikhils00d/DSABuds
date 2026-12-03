const express = require('express');
const router = express.Router();
const axios = require('axios');
const auth = require('../middleware/authMiddleware');
const User = require('../models/User');
const { getProfile, getDailyProblem, getHistoricalCalendar, dayKey } = require('../services/leetcodeService');
const { syncGame, restoreDay } = require('../services/gameService');

const LEETCODE_API = 'https://leetcode.com/graphql';

router.get('/sync', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user?.leetcodeUsername) return res.status(400).json({ message: 'LeetCode username not linked' });
    const today = dayKey();
    const profile = await getProfile(user.leetcodeUsername);
    const game = await syncGame(user._id, user.leetcodeUsername, profile, today);
    if (!game) return res.status(409).json({ message: 'LeetCode account changed. Please refresh.' });
    const submissionsToday = profile.recentSubmissions
      .filter(submission => dayKey(Number(submission.timestamp) * 1000) === today).length;
    return res.json({
      ...profile, game, solvedToday: game.solvedToday, submissionsToday,
      message: 'LeetCode data synced successfully',
    });
  } catch (error) {
    console.error('LeetCode sync:', error.message);
    return res.status(502).json({ message: 'LeetCode activity could not be synced. Please try again.' });
  }
});

router.get('/history', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('leetcodeUsername');
    if (!user?.leetcodeUsername) return res.status(400).json({ message: 'LeetCode username not linked' });
    return res.json(await getHistoricalCalendar(user.leetcodeUsername));
  } catch (error) {
    console.error('LeetCode calendar history:', error.message);
    return res.status(502).json({ message: 'LeetCode calendar history is unavailable.' });
  }
});

router.get('/daily', auth, async (req, res) => {
  try {
    res.json(await getDailyProblem());
  } catch {
    res.status(502).json({ message: 'Daily problem unavailable' });
  }
});

router.post('/restore', auth, async (req, res) => {
  const { date } = req.body;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ message: 'Select a missed day to restore.' });
  }
  try {
    const game = await restoreDay(req.user.id, date);
    if (!game) return res.status(409).json({ message: 'Restore requires 100 coins and an unrestored missed day.' });
    return res.json(game);
  } catch (error) {
    console.error('Streak restore:', error.message);
    return res.status(500).json({ message: 'Streak could not be restored. Please try again.' });
  }
});
// @route   POST /api/leetcode/link
// @desc    Link LeetCode username to account
// @access  Private
router.post('/link', auth, async (req, res) => {
  try {
    const { leetcodeUsername } = req.body;
    if (!leetcodeUsername) return res.status(400).json({ message: 'Username is required' });

    // Verify LeetCode username exists and is authorized
    const query = `
      query getUserProfile($username: String!) {
        matchedUser(username: $username) {
          username
          profile {
            aboutMe
          }
        }
      }
    `;
    const response = await axios.post(LEETCODE_API, {
      query,
      variables: { username: leetcodeUsername }
    });

    const matchedUser = response.data.data.matchedUser;
    if (!matchedUser) {
      return res.status(400).json({ message: 'LeetCode profile not found' });
    }

    const aboutMe = matchedUser.profile?.aboutMe || '';
    const verificationCode = `DSABUDS-${req.user.id.substring(0, 8).toUpperCase()}`;
    
    if (!aboutMe.includes(verificationCode)) {
      return res.status(400).json({ 
        message: `Verification failed. Please add "${verificationCode}" to your LeetCode About Me section and try again.` 
      });
    }

    const user = await User.findByIdAndUpdate(req.user.id, { leetcodeUsername: matchedUser.username }, { new: true });
    res.json({ message: 'LeetCode account linked', user: { leetcodeUsername: user.leetcodeUsername } });
  } catch (error) {
    console.error('Error verifying LeetCode profile:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

module.exports = router;
