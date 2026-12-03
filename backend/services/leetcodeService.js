const axios = require('axios');
const DailyActivity = require('../models/DailyActivity');

const DAY = 86400000;
const dayKey = (date = Date.now()) => new Date(date).toISOString().slice(0, 10);
const shiftDay = (day, offset) => dayKey(Date.parse(day) + offset * DAY);
const RECENT_LIMIT = 20;

async function queryLeetCode(query, variables) {
  const { data } = await axios.post('https://leetcode.com/graphql', { query, variables }, { timeout: 8000 });
  if (!data.data || data.errors?.length) throw new Error(data.errors?.[0]?.message || 'LeetCode returned no data');
  return data.data;
}

function parseCalendar(...calendarFields) {
  const submissions = Object.assign({}, ...calendarFields.map(field => JSON.parse(field || '{}')));
  return Object.fromEntries(Object.entries(submissions).map(([timestamp, count]) => [
    dayKey(Number(timestamp) * 1000), count,
  ]));
}

async function getProfile(username) {
  const year = new Date().getUTCFullYear();
  const { matchedUser, recentAcSubmissionList } = await queryLeetCode(`
    query DSABudsProfile($username: String!, $limit: Int!, $year: Int!, $previousYear: Int!) {
      matchedUser(username: $username) {
        profile { ranking }
        userCalendar(year: $year) { activeYears streak totalActiveDays submissionCalendar }
        previousCalendar: userCalendar(year: $previousYear) { submissionCalendar }
        submitStatsGlobal {
          acSubmissionNum { difficulty count submissions }
          totalSubmissionNum { difficulty submissions }
        }
        tagProblemCounts {
          fundamental { tagName tagSlug problemsSolved }
          intermediate { tagName tagSlug problemsSolved }
          advanced { tagName tagSlug problemsSolved }
        }
      }
      recentAcSubmissionList(username: $username, limit: $limit) { id title titleSlug timestamp }
    }
  `, { username, limit: RECENT_LIMIT, year, previousYear: year - 1 });
  if (!matchedUser?.userCalendar || !Array.isArray(recentAcSubmissionList)) {
    throw new Error('LeetCode activity is unavailable');
  }
  const { userCalendar, previousCalendar, submitStatsGlobal, profile, tagProblemCounts } = matchedUser;
  const calendar = parseCalendar(previousCalendar?.submissionCalendar, userCalendar.submissionCalendar);
  const accepted = submitStatsGlobal?.acSubmissionNum?.find(item => item.difficulty === 'All');
  const attempted = submitStatsGlobal?.totalSubmissionNum?.find(item => item.difficulty === 'All');
  return {
    calendar,
    calendarStart: String(previousCalendar ? year - 1 : year) + '-01-01',
    streak: userCalendar.streak,
    activeDays: userCalendar.totalActiveDays,
    activeYears: userCalendar.activeYears || [],
    solved: Object.fromEntries((submitStatsGlobal?.acSubmissionNum || []).map(item => [item.difficulty, item.count])),
    acceptanceRate: attempted?.submissions ? Math.round(1000 * (accepted?.submissions || 0) / attempted.submissions) / 10 : null,
    ranking: profile?.ranking,
    topics: Object.values(tagProblemCounts || {}).flat().sort((a, b) => b.problemsSolved - a.problemsSolved),
    recentSubmissions: recentAcSubmissionList,
  };
}

async function getHistoricalCalendar(username) {
  const currentYear = new Date().getUTCFullYear();
  const { matchedUser } = await queryLeetCode(`
    query DSABudsActiveYears($username: String!) {
      matchedUser(username: $username) { userCalendar { activeYears } }
    }
  `, { username });
  if (!matchedUser?.userCalendar) throw new Error('LeetCode activity years are unavailable');
  const years = [...new Set(matchedUser.userCalendar.activeYears || [])]
    .filter(year => Number.isInteger(year) && year < currentYear - 1 && year >= 2000);
  if (!years.length) return { calendar: {}, start: null };
  const fields = years.map(year => 'year' + year + ': userCalendar(year: ' + year + ') { submissionCalendar }');
  const data = await queryLeetCode(
    'query DSABudsHistoricalCalendar($username: String!) { matchedUser(username: $username) { ' + fields.join(' ') + ' } }',
    { username },
  );
  if (!data.matchedUser || Object.keys(data.matchedUser).length !== years.length) {
    throw new Error('LeetCode calendar history is unavailable');
  }
  return {
    start: String(Math.min(...years)) + '-01-01',
    calendar: parseCalendar(...Object.values(data.matchedUser).map(field => field.submissionCalendar)),
  };
}

async function recordSolves(user, submissions) {
  const days = new Map();
  for (const submission of submissions) {
    const day = dayKey(Number(submission.timestamp) * 1000);
    if (!days.has(day)) days.set(day, new Map());
    days.get(day).set(submission.titleSlug, {
      title: submission.title,
      titleSlug: submission.titleSlug,
      difficulty: 'Unknown',
    });
  }

  for (const [day, problems] of days) {
    const filter = { userId: user._id, date: new Date(day) };
    const additions = [...problems.values()];
    const update = [
      { $set: {
        solvedQuestions: {
          $concatArrays: [
            { $ifNull: ['$solvedQuestions', []] },
            { $filter: {
              input: { $literal: additions },
              as: 'problem',
              cond: { $not: [{ $in: ['$$problem.titleSlug', { $ifNull: ['$solvedQuestions.titleSlug', []] }] }] },
            } },
          ],
        },
        streakMaintained: true,
        createdAt: { $ifNull: ['$createdAt', '$$NOW'] },
      } },
      { $set: { solvedCount: { $size: { $setUnion: ['$solvedQuestions.titleSlug', []] } } } },
    ];
    try {
      await DailyActivity.updateOne(filter, update, { upsert: true, updatePipeline: true });
    } catch (error) {
      if (error.code !== 11000) throw error;
      await DailyActivity.updateOne(filter, update, { updatePipeline: true });
    }
  }
}

let dailyCache;
async function getDailyProblem() {
  if (dailyCache?.date === dayKey()) return dailyCache;
  const { activeDailyCodingChallengeQuestion: daily } = await queryLeetCode(`
    query DSABudsDaily {
      activeDailyCodingChallengeQuestion { date link question { title titleSlug difficulty } }
    }
  `);
  if (!daily?.question) throw new Error('The daily challenge is unavailable');
  dailyCache = { date: daily.date, link: new URL(daily.link, 'https://leetcode.com').href, ...daily.question };
  return dailyCache;
}

module.exports = { dayKey, shiftDay, getProfile, getHistoricalCalendar, recordSolves, getDailyProblem, RECENT_LIMIT };
