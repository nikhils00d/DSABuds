const User = require('../models/User');
const Group = require('../models/Group');
const DailyActivity = require('../models/DailyActivity');
const { dayKey, shiftDay, recordSolves, RECENT_LIMIT } = require('./leetcodeService');
const { settleBuddyRewards } = require('./buddyRewardService');

const RESTORE_COST = 100;

function streakEndingOn(days, day) {
  let streak = 0;
  while (['solved', 'restored'].includes(days[day]?.status)) {
    streak++;
    day = shiftDay(day, -1);
  }
  return streak;
}

function currentGameStreak(days, today) {
  const end = days[today]?.status === 'solved' ? today : shiftDay(today, -1);
  return streakEndingOn(days, end);
}

function gameSummary(user, today = dayKey()) {
  const days = Object.fromEntries(user.gameDays || []);
  return {
    coins: user.coins,
    streak: user.gameStart ? currentGameStreak(days, today) : user.streak,
    solvedToday: days[today]?.status === 'solved',
    missedDays: user.missedDays,
    coinFines: user.coinFines,
    restorableDays: Object.keys(days).filter(day => days[day].status === 'missed').sort().reverse(),
    recentEvents: Object.entries(days).filter(([, entry]) => entry.status !== 'solved' || entry.reward > 0).sort(([a], [b]) => b.localeCompare(a)).slice(0, 7)
      .map(([date, entry]) => ({ date, status: entry.status, reward: entry.reward, fine: entry.fine })),
  };
}

function revisionFilter(user) {
  return user.gameRevision
    ? { _id: user._id, gameRevision: user.gameRevision }
    : { _id: user._id, gameRevision: { $in: [null, 0] } };
}

async function syncGame(userId, leetcodeUsername, profile, today = dayKey()) {
  let user = await User.findById(userId);
  if (!user || user.leetcodeUsername !== leetcodeUsername) return null;
  await recordSolves(user, profile.recentSubmissions);
  try {
    const submissionDays = profile.recentSubmissions.map(submission => dayKey(Number(submission.timestamp) * 1000));
    await settleBuddyRewards(userId, today, submissionDays);
  } catch (error) {
    console.error('Buddy rewards could not be settled:', error.message);
  }

  const lastDay = shiftDay(today, -1);
  const oldestVisible = profile.recentSubmissions.length >= RECENT_LIMIT
    ? dayKey(Math.min(...profile.recentSubmissions.map(sub => Number(sub.timestamp))) * 1000)
    : null;

  for (let attempt = 0; attempt < 5; attempt++) {
    if (!user || user.leetcodeUsername !== leetcodeUsername) return null;
    if (user.lastSettledDay && user.lastSettledDay > lastDay) return gameSummary(user);
    const start = user.gameStart || today;
    const from = user.lastSettledDay ? shiftDay(user.lastSettledDay, 1) : start;
    const activities = await DailyActivity.find({
      userId, date: { $gte: new Date(from), $lte: new Date(today) },
    }).lean();
    const counts = Object.fromEntries(activities.map(activity => [
      dayKey(activity.date),
      new Set(activity.solvedQuestions.map(question => question.titleSlug).filter(Boolean)).size,
    ]));
    const days = Object.fromEntries(user.gameDays || []);
    if (!user.gameStart) {
      const prior = await DailyActivity.find({
        userId, date: { $lt: new Date(start) }, streakMaintained: true,
      }).select('date').sort({ date: -1 }).lean();
      let expected = shiftDay(start, -1);
      for (const activity of prior) {
        if (dayKey(activity.date) !== expected) break;
        days[expected] = { status: 'solved', reward: 0 };
        expected = shiftDay(expected, -1);
      }
    }
    let coins = user.coins;
    let missedDays = user.gameStart ? user.missedDays : 0;
    let coinFines = user.coinFines;

    for (let day = from; day <= today; day = shiftDay(day, 1)) {
      if (counts[day] || days[day]?.status === 'solved') {
        const reward = Math.max(days[day]?.reward || 0, 10 + 5 * Math.max(0, (counts[day] || 1) - 1));
        coins += reward - (days[day]?.reward || 0);
        days[day] = { status: 'solved', reward };
        missedDays = 0;
      } else if (day !== today) {
        if (oldestVisible && day <= oldestVisible && (profile.calendar[day] > 0 || day < profile.calendarStart)) {
          days[day] = { status: 'unverified' };
          missedDays = 0;
          continue;
        }
        missedDays++;
        const fine = missedDays * 10;
        coins -= fine;
        coinFines += fine;
        days[day] = { status: 'missed', fine };
      }
    }

    const streak = streakEndingOn(days, days[today]?.status === 'solved' ? today : lastDay);
    const updated = await User.findOneAndUpdate(
      { ...revisionFilter(user), leetcodeUsername },
      {
        $set: {
          gameStart: start, lastSettledDay: lastDay, gameDays: days,
          coins, missedDays, coinFines, streak,
        },
        $inc: { gameRevision: 1 },
      },
      { new: true },
    );
    if (updated) return gameSummary(updated, today);
    user = await User.findById(userId);
  }
  throw new Error('Concurrent coin updates. Please retry.');
}

async function restoreDay(userId, day) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const user = await User.findById(userId);
    if (!user || user.gameDays.get(day)?.status !== 'missed' || user.coins < RESTORE_COST) return null;
    const days = Object.fromEntries(user.gameDays);
    days[day] = { ...days[day].toObject(), status: 'restored' };
    const today = dayKey();
    const end = days[today]?.status === 'solved' ? today : shiftDay(today, -1);
    const updated = await User.findOneAndUpdate(
      revisionFilter(user),
      { $set: { gameDays: days, streak: streakEndingOn(days, end) }, $inc: { coins: -RESTORE_COST, gameRevision: 1 } },
      { new: true },
    );
    if (updated) return gameSummary(updated, today);
  }
  throw new Error('Concurrent coin updates. Please retry.');
}

async function groupsForUser(userId) {
  return Group.find({ members: userId }).select('groupName groupCode members createdBy createdAt updatedAt')
    .sort({ createdAt: 1, _id: 1 }).lean();
}

module.exports = { currentGameStreak, gameSummary, syncGame, restoreDay, groupsForUser };
