const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { gameSummary, groupsForUser } = require('../services/gameService');

// @route POST /api/auth/signup
// @desc Register a user
router.post('/signup', async (req, res) => {
  try {
    const { username, email, password, leetcodeUsername } = req.body;

    // Validation
    if (!username || !email || !password) {
      return res.status(400).json({ message: 'Please enter all required fields' });
    }

    // Check for existing user
    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Create new user
    const newUser = new User({
      username,
      email,
      passwordHash,
      leetcodeUsername: ''
    });

    const savedUser = await newUser.save();

    // Create JWT payload
    const payload = { id: savedUser._id, username: savedUser.username };
    const token = jwt.sign(payload, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });

    res.status(201).json({
      token,
      user: {
        id: savedUser._id,
        username: savedUser.username,
        email: savedUser.email,
        leetcodeUsername: savedUser.leetcodeUsername,
        coins: savedUser.coins
      }
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route POST /api/auth/login
// @desc Authenticate a user
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Please enter all fields' });
    }

    // Check for user
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Validate password
    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Create token
    const payload = { id: user._id, username: user.username };
    const token = jwt.sign(payload, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });

    res.json({
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        leetcodeUsername: user.leetcodeUsername,
        streak: user.streak,
        coins: user.coins
      }
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
});

async function accountProfile(user) {
  const joinedGroups = await groupsForUser(user._id);
  return {
    _id: user._id, username: user.username, email: user.email, createdAt: user.createdAt, updatedAt: user.updatedAt,
    leetcodeUsername: user.leetcodeUsername, githubUsername: user.githubUsername, linkedinUsername: user.linkedinUsername,
    coins: user.coins, streak: user.streak, missedDays: user.missedDays,
    currentGroup: joinedGroups, joinedGroups, game: gameSummary(user),
  };
}

// @route GET /api/auth/me
// @desc Get logged in user's profile data
router.get('/me', require('../middleware/authMiddleware'), async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(await accountProfile(user));
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route PUT /api/auth/profile
// @desc Update user profile (GitHub, LinkedIn, etc.)
router.put('/profile', require('../middleware/authMiddleware'), async (req, res) => {
  try {
    const { githubUsername, linkedinUsername, leetcodeUsername, username } = req.body;
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (githubUsername !== undefined) user.githubUsername = githubUsername;
    if (linkedinUsername !== undefined) user.linkedinUsername = linkedinUsername;
    
    if (username !== undefined && username.trim() !== '' && username !== user.username) {
      const existingUser = await User.findOne({ username: username.trim() });
      if (existingUser) {
        return res.status(400).json({ message: 'Username is already taken' });
      }
      user.username = username.trim();
    }
    
    // Verify LeetCode username exists and authorized before linking
    if (leetcodeUsername !== undefined && leetcodeUsername !== '') {
      try {
        const axios = require('axios');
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
        const response = await axios.post('https://leetcode.com/graphql', {
          query,
          variables: { username: leetcodeUsername }
        });

        const matchedUser = response.data.data.matchedUser;
        if (!matchedUser) {
          return res.status(400).json({ message: 'LeetCode profile not found' });
        }
        
        const aboutMe = matchedUser.profile?.aboutMe || '';
        const verificationCode = `DSABUDS-${user._id.toString().substring(0, 8).toUpperCase()}`;
        
        if (!aboutMe.includes(verificationCode)) {
          return res.status(400).json({ 
            message: `Verification failed. Please add "${verificationCode}" to your LeetCode About Me section and try again.` 
          });
        }
        
        user.leetcodeUsername = matchedUser.username;
      } catch (err) {
        console.error('Error verifying LeetCode profile:', err.message);
        return res.status(500).json({ message: 'Failed to verify LeetCode profile' });
      }
    } else if (leetcodeUsername === '') {
      user.leetcodeUsername = '';
    }

    await user.save();
    res.json(await accountProfile(user));
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
});

module.exports = router;
