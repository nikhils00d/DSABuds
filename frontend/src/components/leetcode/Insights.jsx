import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Code2, Coins } from 'lucide-react'
import { api, calendarDays } from './data'

const monthFormat = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' })
const colors = ['#1e293b', '#14532d', '#15803d', '#22c55e', '#86efac']

export function ActivityHeatmap({ calendar, fitWidth = false }) {
  if (!calendar) return <p className="text-sm text-slate-400">LeetCode activity is unavailable.</p>
  const days = calendarDays(calendar, 365)
  const leading = new Date(days[0].date).getUTCDay()
  const months = days.flatMap(({ date }, index) =>
    date.endsWith('-01') ? [{ label: monthFormat.format(new Date(date)), column: Math.floor((index + leading) / 7) + 1 }] : []
  )
  const columns = Math.ceil((days.length + leading) / 7)
  const gridTemplateColumns = 'repeat(' + columns + ', ' + (fitWidth ? 'minmax(0, 1fr)' : '0.625rem') + ')'
  const gridWidth = fitWidth ? 'w-full gap-x-0.5 sm:gap-x-1' : 'w-max gap-x-1'
  return (
    <div>
      <div className={fitWidth ? 'pb-2' : 'overflow-x-auto pb-2'}>
        <div aria-hidden="true" className={`mb-1 grid text-slate-400 ${fitWidth ? 'text-[8px] sm:text-[10px]' : 'text-[10px]'} ${gridWidth}`}
          style={{ gridTemplateColumns }}>
          {months.map(month => (
            <span key={month.column} className={fitWidth && month.column >= columns - 1 ? 'justify-self-end' : 'justify-self-start'}
              style={{ gridColumn: month.column }}>{month.label}</span>
          ))}
        </div>
        <div className={`grid grid-flow-col grid-rows-7 ${gridWidth} ${fitWidth ? 'gap-y-0.5 sm:gap-y-1' : 'gap-y-1'}`}
          style={{ gridTemplateColumns }} aria-label="LeetCode submissions for the last 365 UTC days">
          {Array.from({ length: leading }, (_, index) => <span key={index} />)}
          {days.map(({ date, submissions }) => {
            const intensity = submissions === 0 ? 0 : submissions <= 2 ? 1 : submissions <= 5 ? 2 : submissions <= 9 ? 3 : 4
            const label = date + ' · ' + submissions + ' submissions'
            return <span key={date} title={label} aria-label={label} role="img"
              className={fitWidth ? 'aspect-square w-full rounded-[2px]' : 'h-2.5 w-2.5 rounded-sm'}
              style={{ background: colors[intensity] }} />
          })}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-400">
        <span>Last 365 days · UTC</span>
        <span className="flex items-center gap-1">Less
          {colors.map(color => <span key={color} style={{ background: color }} className="h-2.5 w-2.5 rounded-sm" />)}
          More
        </span>
      </div>
    </div>
  )
}

export function WeeklyActivity({ calendar }) {
  if (!calendar) return <p className="text-sm text-slate-400">LeetCode activity is unavailable.</p>
  const days = calendarDays(calendar, 7)
  const peak = Math.max(1, ...days.map(day => day.submissions))
  return (
    <div className="flex items-end gap-2">
      {days.map(({ date, submissions }) => (
        <div key={date} className="flex flex-1 flex-col items-center gap-1 text-xs text-slate-400" title={date}>
          <div className="flex h-24 w-full flex-col items-center justify-end gap-1">
            <span className="text-slate-300">{submissions}</span>
            <div className="w-full max-w-9 rounded-t bg-brand-500/70" style={{ height: Math.max(2, submissions * 72 / peak) }} />
          </div>
          <span>{new Date(date).toLocaleDateString('en', { weekday: 'short', timeZone: 'UTC' })}</span>
        </div>
      ))}
    </div>
  )
}

export function DailyProblem({ recentSubmissions }) {
  const [problem, setProblem] = useState(undefined)
  useEffect(() => {
    let active = true
    api('/api/leetcode/daily').then(data => { if (active) setProblem(data) })
      .catch(() => { if (active) setProblem(null) })
    return () => { active = false }
  }, [])
  const solved = problem && recentSubmissions?.some(sub => (
    sub.titleSlug === problem.titleSlug && new Date(Number(sub.timestamp) * 1000).toISOString().slice(0, 10) === problem.date
  ))
  return (
    <section className="rounded-2xl border border-white/10 bg-slate-900/50 p-5">
      <h2 className="flex items-center gap-2 font-bold text-white"><Code2 size={18} className="text-amber-400" /> LeetCode Daily Streak Problem</h2>
      <p className="mt-2 text-sm text-slate-300">
        {problem ? [problem.title, problem.difficulty, solved && 'Solved today'].filter(Boolean).join(' · ')
          : problem === undefined ? 'Loading today’s challenge…' : 'Open LeetCode to see today’s challenge.'}
      </p>
      <a className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-400 hover:underline"
        href={problem?.link || 'https://leetcode.com/problemset/'} target="_blank" rel="noreferrer">
        Open on LeetCode <ArrowUpRight size={14} />
      </a>
    </section>
  )
}

export function CoinWallet({ game, onRestore }) {
  const [selection, setSelection] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const date = game.restorableDays.includes(selection) ? selection : game.restorableDays[0]

  async function restore() {
    setPending(true)
    setMessage('')
    try {
      onRestore(await api('/api/leetcode/restore', { method: 'POST', body: JSON.stringify({ date }) }))
      setMessage('Restored ' + date + '.')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="rounded-2xl border border-amber-400/20 bg-slate-900/50 p-5">
      <h2 className="flex items-center gap-2 font-bold text-white"><Coins size={18} className="text-amber-400" /> Coin Wallet</h2>
      <p className="my-2 text-sm text-slate-300">{game.coins} coins · {game.streak} DSABuds streak days</p>
      <p className="text-xs text-slate-400">Earn 10 coins for your first accepted problem of the UTC day and 5 for each additional distinct problem.</p>
      {date ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <select aria-label="Missed day to restore" className="rounded-lg bg-slate-800 px-3 py-2 text-sm text-white"
            value={date} onChange={event => setSelection(event.target.value)}>
            {game.restorableDays.map(day => <option key={day}>{day}</option>)}
          </select>
          <button type="button" onClick={restore} disabled={pending || game.coins < 100}
            className="rounded-lg bg-amber-400 px-3 py-2 text-sm font-bold text-slate-950 disabled:opacity-40">
            {pending ? 'Restoring…' : 'Restore for 100 coins'}
          </button>
        </div>
      ) : <p className="mt-3 text-xs text-slate-400">Restore one missed day for 100 coins. Restoring a day leaves the original coin fine in place.</p>}
      {message && <p role="status" className="mt-2 text-xs text-slate-300">{message}</p>}
    </section>
  )
}

export function LeetCodeStatus({ username, error }) {
  if (username && !error) return null
  return <p role={error ? 'status' : undefined} className="rounded-xl border border-white/10 p-3 text-sm text-slate-400">
    {error || <><Link to="/profile" className="text-brand-400 hover:underline">Link your LeetCode account</Link> to see your activity.</>}
  </p>
}
