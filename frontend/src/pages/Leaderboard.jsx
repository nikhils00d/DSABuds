import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Crown, Flame, Calendar, Target } from 'lucide-react'
import PracticeLoader from '../components/common/PracticeLoader'
import { api } from '../components/leetcode/data'

const podiumStyles = [
  'from-yellow-400/30 to-amber-500/10',
  'from-slate-300/25 to-slate-500/10',
  'from-orange-400/25 to-orange-600/10',
]

function MemberName({ member }) {
  return (
    <>
      <span className="break-words font-bold text-white">{member.username}</span>
      {member.isYou && <span className="ml-2 inline-block rounded-full bg-brand-500/20 px-2 py-0.5 text-[10px] font-semibold text-brand-300">You</span>}
    </>
  )
}

function RankingRow({ member }) {
  return (
    <li className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-white/[0.06] px-4 py-4 last:border-b-0 sm:px-6 ${member.isYou ? 'bg-brand-500/10' : ''}`}>
      <span className="w-8 text-sm font-bold text-slate-400">#{member.rank}</span>
      <div className="min-w-0 text-sm">
        <MemberName member={member} />
        <p className="mt-0.5 text-xs text-slate-400">{member.streak} {member.streak === 1 ? 'day' : 'days'} streak</p>
      </div>
      <span className="text-right text-sm font-semibold tabular-nums text-slate-200">{member.solved} solved</span>
    </li>
  )
}

export default function Leaderboard() {
  const [board, setBoard] = useState(null)
  const [error, setError] = useState('')
  const [request, setRequest] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    api('/api/leaderboard', { signal: controller.signal }).then(data => {
      if (!Array.isArray(data.entries) || !data.summary) throw new Error('The leaderboard is unavailable.')
      if (!controller.signal.aborted) setBoard(data)
    }).catch(error => {
      if (!controller.signal.aborted) setError(error.message)
    })
    return () => controller.abort()
  }, [request])

  const entries = board?.entries || []

  return (
    <div className="min-h-screen bg-[#0b1120] px-4 pb-20 pt-[96px] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header>
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">Community Leaderboard</h1>
          <p className="mt-3 max-w-2xl text-slate-300">
            Ranked by current DSABuds streak, then by distinct problems solved over the last 7 UTC days.
          </p>
        </header>

        {error ? (
          <div role="alert" className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-slate-300">
            <p>{error}</p>
            <button type="button" className="mt-3 text-sm font-semibold text-brand-300 hover:underline"
              onClick={() => { setError(''); setRequest(previous => previous + 1) }}>
              Try again
            </button>
          </div>
        ) : !board ? (
          <div className="py-12"><PracticeLoader label="Loading the leaderboard…" /></div>
        ) : !entries.length ? (
          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-slate-300">
            <h2 className="font-bold text-white">No ranked players yet</h2>
            <p className="mt-2 text-sm">Players appear after DSABuds syncs an accepted LeetCode submission or a current streak.</p>
            <Link to="/profile" className="mt-4 inline-block text-sm font-semibold text-brand-300 hover:underline">Go to your profile</Link>
          </section>
        ) : (
          <>
            <dl className="grid gap-4 sm:grid-cols-3">
              {[
                ['Ranked players', board.summary.players],
                ['Member solves · 7 days', board.summary.solved],
                ['Top current streak', board.summary.longestCurrentStreak + ' days'],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                  <dt className="text-sm text-slate-400">{label}</dt>
                  <dd className="mt-2 text-3xl font-extrabold tabular-nums text-white">{value}</dd>
                </div>
              ))}
            </dl>

            <section aria-labelledby="top-rankings" className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:p-6">
              <h2 id="top-rankings" className="flex items-center gap-2 font-bold text-white">
                <Crown size={18} className="text-amber-300" /> Top rankings
              </h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                {entries.slice(0, 3).map(member => (
                  <motion.article key={member.rank} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                    className={`min-w-0 rounded-2xl border border-white/10 bg-gradient-to-b p-4 text-center ${podiumStyles[member.rank - 1]}`}>
                    <div className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-slate-950/70 text-lg font-extrabold text-white">#{member.rank}</div>
                    <h3 className="my-4"><MemberName member={member} /></h3>
                    <dl className="grid grid-cols-3 gap-1.5 text-xs text-slate-300">
                      {[
                        { label: 'Streak', value: member.streak, icon: Flame, color: 'text-orange-400' },
                        { label: 'Solved', value: member.solved, icon: Target, color: 'text-brand-300' },
                        { label: 'Active days', value: member.activeDays, icon: Calendar, color: 'text-sky-300' },
                      ].map(({ label, value, icon: Icon, color }) => (
                        <div key={label} className="rounded-lg bg-slate-950/35 px-1 py-2">
                          <dt><Icon size={15} className={`mx-auto mb-1 ${color}`} aria-hidden="true" />{label}</dt>
                          <dd className="mt-1 font-bold text-white">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </motion.article>
                ))}
              </div>

              {entries.length > 3 && (
                <ol start="4" className="mt-5 overflow-hidden rounded-2xl border border-white/10">
                  {entries.slice(3).map(member => <RankingRow key={member.rank} member={member} />)}
                </ol>
              )}
              {board.you?.rank > entries.length && (
                <ul aria-label="Your ranking" className="mt-4 rounded-2xl border border-brand-500/25">
                  <RankingRow member={board.you} />
                </ul>
              )}
              {!board.you && (
                <p className="mt-4 text-sm text-slate-400">Sync your LeetCode activity from <Link to="/profile" className="font-semibold text-brand-300 hover:underline">your profile</Link> to appear here.</p>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  )
}
