export async function api(path, options = {}) {
  const token = localStorage.getItem('dsabuds_token')
  const response = await fetch(path, {
    ...options,
    headers: {
      Authorization: 'Bearer ' + token,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.message || 'Request failed. Please try again.')
    error.status = response.status
    throw error
  }
  return data
}

const DAY = 86400000
export const dayKey = time => new Date(time).toISOString().slice(0, 10)

export function previousSolvedProblem(submissions = [], today) {
  const cutoff = Date.parse(today) / 1000
  let latest
  for (const submission of submissions) {
    const timestamp = Number(submission.timestamp)
    if (submission.titleSlug && timestamp > 0 && timestamp < cutoff &&
        (!latest || timestamp > Number(latest.timestamp))) {
      latest = submission
    }
  }
  return latest
}

export function calendarDays(calendar, length, end = Date.now()) {
  return Array.from({ length }, (_, index) => {
    const date = dayKey(end - (length - 1 - index) * DAY)
    return { date, submissions: calendar[date] || 0 }
  })
}

export function activityStats(days) {
  let longest = 0
  let run = 0
  let previousRun = 0
  let active = 0
  let submissions = 0
  for (const day of days) {
    submissions += day.submissions
    previousRun = run
    run = day.submissions ? run + 1 : 0
    active += Number(Boolean(day.submissions))
    longest = Math.max(longest, run)
  }
  const rate = days.length ? Math.round(100 * active / days.length) : 0
  const grade = rate >= 90 ? 'A' : rate >= 75 ? 'B' : rate >= 60 ? 'C' : rate >= 40 ? 'D' : 'E'
  const current = run || previousRun
  return { current, longest, active, submissions, rate, grade, intensity: active ? (submissions / active).toFixed(1) : '0' }
}

