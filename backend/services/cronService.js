const cron = require('node-cron');
const User = require('../models/User');
const { getProfile } = require('./leetcodeService');
const { syncGame } = require('./gameService');

async function processMidnightFines() {
  const users = User.find({ leetcodeUsername: { $type: 'string', $ne: '' } }).cursor();
  for await (const user of users) {
    try {
      await syncGame(user._id, user.leetcodeUsername, await getProfile(user.leetcodeUsername));
    } catch (error) {
      console.error(`LeetCode settlement failed for ${user._id}: ${error.message}`);
    }
  }
}

function scheduleCron() {
  cron.schedule('5 * * * *', processMidnightFines, { timezone: 'UTC', noOverlap: true });
}

module.exports = { processMidnightFines, scheduleCron };
