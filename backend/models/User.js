const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  passwordHash: {
    type: String,
    required: true
  },
  leetcodeUsername: {
    type: String,
    trim: true
  },
  githubUsername: {
    type: String,
    trim: true,
    default: ''
  },
  linkedinUsername: {
    type: String,
    trim: true,
    default: ''
  },
  streak: {
    type: Number,
    default: 0
  },
  missedDays: {
    type: Number,
    default: 0
  },
  coins: { type: Number, default: 100 },
  buddyCoinRewards: { type: Map, of: Boolean, select: false },
  groupCoinAdjustments: { type: Map, of: Boolean, select: false },
  coinFines: { type: Number, default: 0 },
  gameRevision: { type: Number, default: 0 },
  gameStart: String,
  lastSettledDay: String,
  gameDays: {
    type: Map,
    of: new mongoose.Schema({ status: String, reward: Number, fine: Number }, { _id: false }),
    default: () => ({})
  },
  currentGroup: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    default: null
  }]
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
