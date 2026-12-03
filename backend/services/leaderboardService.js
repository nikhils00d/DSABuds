const DailyActivity = require('../models/DailyActivity');
const { shiftDay } = require('./leetcodeService');
const { currentGameStreak } = require('./gameService');

async function weeklySolves(today, userIds) {
  const activity = await DailyActivity.aggregate([
    { $match: {
      date: { $gte: new Date(shiftDay(today, -6)), $lt: new Date(shiftDay(today, 1)) },
      ...(userIds && { userId: { $in: userIds } }),
    } },
    { $unwind: '$solvedQuestions' },
    { $match: { 'solvedQuestions.titleSlug': { $type: 'string', $ne: '' } } },
    { $group: {
      _id: '$userId',
      problems: { $addToSet: '$solvedQuestions.titleSlug' },
      days: { $addToSet: '$date' },
    } },
    { $project: { solved: { $size: '$problems' }, activeDays: { $size: '$days' } } },
  ]);
  return new Map(activity.map(({ _id, solved, activeDays }) => [String(_id), { solved, activeDays }]));
}

function rankCommunity(users, activity, today, viewerId) {
  const ranked = users.map(user => {
    const { solved = 0, activeDays = 0 } = activity.get(String(user._id)) || {};
    return {
      username: user.username,
      streak: user.gameStart ? currentGameStreak(user.gameDays || {}, today) : 0,
      solved,
      activeDays,
      isYou: String(user._id) === viewerId,
    };
  }).filter(member => member.streak > 0 || member.solved > 0)
    .sort((a, b) => b.streak - a.streak || b.solved - a.solved || a.username.localeCompare(b.username))
    .map((member, index) => ({ ...member, rank: index + 1 }));

  return {
    entries: ranked.slice(0, 50),
    you: ranked.find(member => member.isYou) || null,
    summary: {
      players: ranked.length,
      solved: ranked.reduce((total, member) => total + member.solved, 0),
      longestCurrentStreak: ranked[0]?.streak || 0,
    },
  };
}

module.exports = { weeklySolves, rankCommunity };
