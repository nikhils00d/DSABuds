const cron = require('node-cron');
const User = require('../models/User');
const { dayKey, getProfile } = require('./leetcodeService');
const { syncGame } = require('./gameService');
const { payPendingBuddyRewards } = require('./buddyRewardService');
const { settleGroupDays } = require('./groupDayService');

async function processMidnightFines() {
  const today = dayKey();
  try {
    await payPendingBuddyRewards();
  } catch (error) {
    console.error('Pending buddy rewards could not be paid:', error.message);
  }
  const users = User.find({ leetcodeUsername: { $type: 'string', $ne: '' } }).cursor();
  for await (const user of users) {
    try {
      await syncGame(user._id, user.leetcodeUsername, await getProfile(user.leetcodeUsername), today);
    } catch (error) {
      console.error(`LeetCode settlement failed for ${user._id}: ${error.message}`);
    }
  }
  await settleGroupDays(today);
}

function scheduleCron() {
  cron.schedule('5 * * * *', processMidnightFines, { timezone: 'UTC', noOverlap: true });
}

module.exports = { processMidnightFines, scheduleCron };
