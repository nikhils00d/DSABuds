import { useState, useEffect, useContext, useRef } from 'react'
import { motion, useInView, animate } from 'framer-motion'
import { Plus, Users, Hash, AlertCircle, ArrowRight, Trophy, Loader2, Flame, Coins, Activity, Sparkles, Calendar, BarChart3, Shield, Target } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthContext } from '../context/AuthContext'

import PracticeLoader from '../components/common/PracticeLoader'
import BuddyPanel from '../components/BuddyPanel'
import { ActivityHeatmap, WeeklyActivity, DailyProblem, CoinWallet, LeetCodeStatus } from '../components/leetcode/Insights'
import { activityStats, calendarDays, api } from '../components/leetcode/data'

const fadeUp = {
  hidden: { opacity: 0, y: 22 },
  visible: (d = 0) => ({
    opacity: 1, y: 0,
    transition: { duration: 0.55, delay: d, ease: [0.22, 1, 0.36, 1] },
  }),
}
const stagger = { hidden: {}, visible: { transition: { staggerChildren: 0.07 } } }

/* ── animated counter ────────────────────────────────────── */
function Counter({ to, duration = 1.2 }) {
  const [val, setVal] = useState(0)
  const ref = useRef(null)
  const inView = useInView(ref, { once: true })

  useEffect(() => {
    if (!inView) return
    const controls = animate(0, to, {
      duration: duration,
      ease: "easeOut",
      onUpdate: (latest) => setVal(Math.round(latest))
    })
    return () => controls.stop()
  }, [inView, to, duration])

  return <span ref={ref}>{val}</span>
}

function StatCard({ icon: Icon, iconColor, label, value, suffix = '', trend, delay = 0 }) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 30 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] }
        }
      }}
      custom={delay}
      whileHover={{
        y: -6,
        scale: 1.02,
      }}
      className="relative flex flex-col items-start rounded-[24px] p-8 overflow-hidden cursor-default select-none group border border-slate-200 dark:border-white/[0.08] backdrop-blur-xl transition-[border-color,box-shadow,background-color] duration-300 hover:border-emerald-500/80 hover:shadow-[0_20px_40px_rgba(0,0,0,0.1),0_0_25px_rgba(16,185,129,0.1)] dark:hover:shadow-[0_20px_40px_rgba(0,0,0,0.45),0_0_25px_rgba(16,185,129,0.15)] focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
      style={{
        background: 'var(--card-bg)',
      }}
      aria-label={`${label}: ${value} ${suffix}`}
      tabIndex={0}
    >
      {/* Top shimmer gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-white/[0.02] to-transparent opacity-100 group-hover:from-emerald-500/[0.04] transition-all duration-300 pointer-events-none" />

      {/* Top: Colored Icon */}
      <div 
        className="w-[56px] h-[56px] rounded-2xl flex items-center justify-center relative mb-5 transition-transform duration-300 group-hover:scale-105"
        style={{
          background: `linear-gradient(135deg, ${iconColor}20 0%, ${iconColor}05 100%)`,
          border: `1px solid ${iconColor}30`,
          boxShadow: `0 0 15px ${iconColor}15`
        }}
      >
        <div className="absolute inset-0 rounded-2xl opacity-40 blur-sm pointer-events-none" style={{ background: iconColor }} />
        <Icon className="relative z-10 animate-[pulse_3s_infinite_ease-in-out]" size={24} color={iconColor} strokeWidth={2} />
      </div>

      {/* Title */}
      <h3 className="text-xs font-bold tracking-widest text-slate-500 dark:text-slate-400 uppercase mb-2">
        {label}
      </h3>

      {/* Large Metric */}
      <div className="text-5xl md:text-6xl font-extrabold tracking-tight text-slate-800 dark:text-white select-all leading-none">
        {typeof value === 'number' ? <Counter to={value} /> : '—'}
      </div>

      {/* Small Unit */}
      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mt-2 mb-4">
        {suffix}
      </div>

      {/* Trend Badge */}
      <div className="flex items-center mb-6 min-h-[26px]">
        {trend !== undefined && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3, duration: 0.4 }}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
          >
            <span>{trend}</span>
          </motion.div>
        )}
      </div>

      {/* Radial Hover Gradient Light */}
      <div 
        className="absolute -inset-px rounded-[24px] border border-transparent group-hover:border-emerald-500/20 transition-all duration-300 pointer-events-none" 
        style={{
          background: `radial-gradient(circle 100px at 50% -10px, ${iconColor}15, transparent)`
        }}
      />
    </motion.div>
  )
}


function GroupCard({ group, delay = 0 }) {
  const members = group.members?.length || 1

  return (
    <motion.div
      variants={fadeUp}
      custom={delay}
      whileHover={{ y: -5, scale: 1.01 }}
      className="relative flex flex-col rounded-2xl p-5 gap-4 overflow-hidden group"
      style={{
        background: 'linear-gradient(145deg,#111827 0%,#0d1424 100%)',
        border: '1px solid rgba(255,255,255,0.07)',
        boxShadow: '0 4px 24px rgba(0,0,0,0.3)',
        transition: 'border 0.25s,box-shadow 0.25s',
      }}
    >
      <div className="absolute top-0 left-0 right-0 h-px opacity-0 group-hover:opacity-100 transition-opacity"
        style={{ background: 'linear-gradient(90deg,transparent,rgba(34,197,94,0.4),transparent)' }} />

      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-base font-bold text-white mb-0.5">{group.groupName}</h3>
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-400 animate-pulse" />
            <span className="text-xs text-slate-500">{members} members</span>
          </div>
        </div>
        <span className="text-xs px-2 py-1 rounded-lg font-semibold bg-brand-500/10 text-brand-400 border border-brand-500/20">
          Active
        </span>
      </div>

      <p className="text-xs text-slate-400">Everyone solves: +1 coin each. Anyone misses: −1 each.</p>
      <Link
        to={`/groups/${group._id}`}
        className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-brand-400 hover:text-white hover:bg-brand-500 transition-all duration-200"
        style={{ border: '1px solid rgba(34,197,94,0.25)' }}
      >
        View Leaderboard <ArrowRight size={14} />
      </Link>
    </motion.div>
  )
}

/* ── section card shell ──────────────────────────────────── */
function Card({ children, className = '', title, subtitle, icon: Icon, iconColor = '#22c55e', action }) {
  return (
    <div className={`rounded-2xl p-6 flex flex-col gap-5 transition-colors duration-300 ${className}`}
      style={{
        background: 'var(--panel-bg)',
        border: '1px solid var(--panel-border)',
        boxShadow: 'var(--panel-shadow)',
      }}>
      {(title || action) && (
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {Icon && (
              <div className="w-8 h-8 rounded-lg flex items-center justify-center animate-[pulse_6s_infinite]"
                style={{ background: `${iconColor}15`, border: `1px solid ${iconColor}25` }}>
                <Icon size={15} color={iconColor} strokeWidth={2} />
              </div>
            )}
            <div>
              <h2 className="text-base font-bold text-slate-800 dark:text-white leading-tight">{title}</h2>
              {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
            </div>
          </div>
          {action}
        </div>
      )}
      {children}
    </div>
  )
}

/* ── modal shell ─────────────────────────────────────────── */
function Modal({ title, onClose, onSubmit, loading, error, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
      <motion.div
        initial={{ scale: 0.93, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.93, opacity: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md rounded-2xl p-8 shadow-2xl transition-colors duration-300"
        style={{
          background: 'var(--modal-bg)',
          border: '1px solid var(--modal-border)',
        }}
      >
        <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-6">{title}</h2>
        {error && (
          <div className="mb-4 px-3 py-2 rounded-lg text-sm text-red-500 dark:text-red-400 flex items-center gap-2"
            style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)' }}>
            <AlertCircle size={14} /> {error}
          </div>
        )}
        {children}
        <div className="flex gap-3 justify-end mt-6">
          <button onClick={onClose} disabled={loading}
            className="px-4 py-2 text-sm font-medium text-slate-400 hover:text-white transition-colors rounded-xl">
            Cancel
          </button>
          <button onClick={onSubmit} disabled={loading}
            className="px-6 py-2 bg-brand-500 hover:bg-brand-600 text-white text-sm font-bold rounded-xl flex items-center gap-2 shadow-lg shadow-brand-500/25 transition-colors">
            {loading && <Loader2 size={14} className="animate-spin" />}
            Confirm
          </button>
        </div>
      </motion.div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════
   MAIN DASHBOARD
══════════════════════════════════════════════════════════ */
export default function Dashboard() {
  const { logout } = useContext(AuthContext)
  const navigate = useNavigate()

  const [userData, setUserData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [insight, setInsight] = useState(null)
  const [syncError, setSyncError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [leaders, setLeaders] = useState([])

  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showJoinModal, setShowJoinModal] = useState(false)

  const [groupName, setGroupName] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [formLoading, setFormLoading] = useState(false)
  const [formError, setFormError] = useState('')

  /* ── unchanged API logic ── */
  useEffect(() => {
    let active = true
    async function load() {
      try {
        const data = await api('/api/auth/me')
        if (!active) return
        setUserData(data)
        if (data.leetcodeUsername) {
          try {
            const synced = await api('/api/leetcode/sync')
            if (active) setInsight(synced)
          } catch (error) {
            if (active) setSyncError(error.message)
          }
        }
        if (data.joinedGroups?.length) {
          try {
            const group = await api('/api/groups/' + data.joinedGroups[0]._id)
            if (active) {
              setLeaders(group.leaderboard)
            }
          } catch {
            if (active) setLeaders([])
          }
        }
      } catch (error) {
        if (active && error.status === 401) logout()
        else if (active) setLoadError(error.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [logout])

  const handleCreateGroup = async () => {
    if (!groupName.trim()) { setFormError('Group name is required'); return }
    try {
      setFormLoading(true); setFormError('')
      const token = localStorage.getItem('dsabuds_token')
      const res = await fetch('/api/groups/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ groupName }),
      })
      const data = await res.json()
      if (res.ok) { setShowCreateModal(false); setGroupName(''); navigate(`/groups/${data._id}`) }
      else setFormError(data.message || 'Failed to create group')
    } catch { setFormError('Server error. Try again.') }
    finally { setFormLoading(false) }
  }

  const handleJoinGroup = async () => {
    if (!inviteCode.trim() || inviteCode.length !== 7) { setFormError('Valid 7-character invite code is required'); return }
    try {
      setFormLoading(true); setFormError('')
      const token = localStorage.getItem('dsabuds_token')
      const res = await fetch('/api/groups/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ groupCode: inviteCode.toUpperCase() }),
      })
      const data = await res.json()
      if (res.ok) { setShowJoinModal(false); setInviteCode(''); navigate(`/groups/${data.group._id}`) }
      else setFormError(data.message || 'Failed to join group')
    } catch { setFormError('Server error. Try again.') }
    finally { setFormLoading(false) }
  }

  /* ── loading state ── */
  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] transition-colors duration-300 flex items-center justify-center pt-[72px]">
        <PracticeLoader label="Loading your dashboard…" />
      </div>
    )
  }

  if (!userData) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] transition-colors duration-300 flex items-center justify-center pt-[72px] px-4">
        <div className="text-center">
          <Shield size={48} className="text-slate-400 dark:text-slate-700 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-slate-800 dark:text-white mb-2">Dashboard unavailable</h2>
          <p className="text-slate-500 dark:text-slate-400">{loadError || 'Please sign in to view your dashboard.'}</p>
        </div>
      </div>
    )
  }

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening'
  const username = userData.username || 'Developer'
  const game = insight?.game || userData.game
  const groups = userData.joinedGroups || []
  const stats = insight && activityStats(calendarDays(insight.calendar, 365))

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] transition-colors duration-300 pt-[72px] pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">

        {/* ══ Greeting + Quick Actions ══════════════════════════ */}
        <motion.div
          variants={stagger}
          initial="hidden"
          animate="visible"
          className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
        >
          <motion.div variants={fadeUp} custom={0}>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs px-2.5 py-1 rounded-full font-medium"
                style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)', color: '#4ade80' }}>
                <Sparkles size={10} className="inline mr-1" />Dashboard
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-800 dark:text-white tracking-tight">
              {greeting}, {username}
            </h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1.5 text-base">
              {game.streak ? 'Your DSABuds streak is ' + game.streak + ' days.' : 'Solve a problem to start your DSABuds streak.'}
            </p>
          </motion.div>

          <motion.div variants={fadeUp} custom={0.1} className="flex flex-wrap gap-2.5 shrink-0">
            <a href="#buddies" className="px-4 py-2 rounded-xl border border-white/10 text-sm font-semibold text-brand-400">Join a Buddy</a>
            {!userData.leetcodeUsername && (
              <Link to="/profile"
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-orange-400 hover:text-orange-300 transition-colors"
                style={{ background: 'rgba(249,115,22,0.08)', border: '1px solid rgba(249,115,22,0.2)' }}>
                <Target size={15} /> Link LeetCode
              </Link>
            )}
            {groups.length === 0 && (
              <>
                <button
                  onClick={() => { setShowJoinModal(true); setFormError('') }}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-slate-300 hover:text-white transition-colors"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.09)' }}>
                  <Hash size={15} /> Join Group
                </button>
                <button
                  onClick={() => { setShowCreateModal(true); setFormError('') }}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-white bg-brand-500 hover:bg-brand-600 transition-colors shadow-lg shadow-brand-500/25">
                  <Plus size={15} /> Create Group
                </button>
              </>
            )}
          </motion.div>
        </motion.div>

        {/* ══ Stats Cards ═══════════════════════════════════════ */}
        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <StatCard icon={Flame} iconColor="#f97316" label="LeetCode Activity Streak" value={stats?.current} suffix="days" />
          <StatCard icon={Trophy} iconColor="#3b82f6" label="Longest Activity Streak" value={stats?.longest} suffix="days · last 365" delay={0.07} />
          <StatCard icon={Calendar} iconColor="#a855f7" label="Active Days" value={stats?.active} suffix="last 365 days"
            trend={stats && 'Grade ' + stats.grade + ' · ' + stats.rate + '% active'} delay={0.14} />
          <StatCard icon={Coins} iconColor="#f59e0b" label="Coin Balance" value={game.coins} suffix="coins"
            trend={game.coinFines + ' coins fined'} delay={0.21} />
        </motion.div>

        {/* ══ Heatmap + Weekly Chart ════════════════════════════ */}
        <LeetCodeStatus username={userData.leetcodeUsername} error={syncError} />
        <div className="grid lg:grid-cols-2 gap-4">
          <DailyProblem recentSubmissions={insight?.recentSubmissions} />
          <CoinWallet game={game} onRestore={updated => {
            if (insight) setInsight(previous => ({ ...previous, game: updated }))
            else setUserData(previous => ({ ...previous, game: updated }))
          }} />
        </div>
        <div className="grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-4">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }}>
            <Card
              title="Consistency Calendar"
              subtitle="Daily LeetCode submission counts"
              icon={Calendar} iconColor="#22c55e"
            >
              <ActivityHeatmap calendar={insight?.calendar} fitWidth />
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6, delay: 0.1 }}>
            <Card
              title="Weekly Progress"
              subtitle={stats ? stats.intensity + ' submissions per active day over the last 365 days' : 'LeetCode submissions over the last 7 days'}
              icon={BarChart3} iconColor="#3b82f6"
            >
              <WeeklyActivity calendar={insight?.calendar} />
            </Card>
          </motion.div>
        </div>

        <BuddyPanel userId={userData._id} refreshKey={insight?.solvedToday} onCoinsChange={coins => {
          if (insight) setInsight(previous => ({ ...previous, game: { ...previous.game, coins } }))
          else setUserData(previous => ({ ...previous, game: { ...previous.game, coins } }))
        }} />

        <Card title="Group Leaderboard" subtitle="Ranked by DSABuds streak" icon={Trophy} iconColor="#f59e0b">
          {leaders.length ? <ol className="space-y-2">{leaders.slice(0, 5).map((member, index) => (
            <li key={member._id} className="flex justify-between text-sm text-slate-200">
              <span>{index + 1}. {member.username}</span><span className="text-orange-400">{member.streak} days</span>
            </li>
          ))}</ol> : <p className="text-sm text-slate-400">No group leaderboard entries to display.</p>}
        </Card>

        {/* ══ Activity + Groups ══════════════════════════════════ */}
        <div className="grid lg:grid-cols-2 gap-4">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.55 }}>
            <Card title="Recent Activity" subtitle="Your latest problem-solving history" icon={Activity} iconColor="#22c55e">
              <ul className="space-y-3">
                {(insight?.recentSubmissions || []).slice(0, 5).map(sub => (
                  <li key={sub.id} className="flex flex-wrap justify-between gap-2 text-sm">
                    <a className="text-brand-400 hover:underline" href={'https://leetcode.com/problems/' + encodeURIComponent(sub.titleSlug) + '/'}
                      target="_blank" rel="noreferrer">{sub.title}</a>
                    <time className="text-xs text-slate-400">{new Date(Number(sub.timestamp) * 1000).toLocaleString()}</time>
                  </li>
                ))}
              </ul>
              {!insight?.recentSubmissions?.length && <p className="text-sm text-slate-400">No recent accepted submissions to display.</p>}
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.55, delay: 0.1 }}>
            <Card
              title="Your Groups"
              subtitle={groups.length > 0 ? `${groups.length} accountability group${groups.length !== 1 ? 's' : ''}` : 'No groups yet'}
              icon={Users} iconColor="#a855f7"
              action={groups.length === 0 && (
                <button
                  onClick={() => { setShowCreateModal(true); setFormError('') }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-brand-400 hover:text-white hover:bg-brand-500 transition-all"
                  style={{ border: '1px solid rgba(34,197,94,0.25)' }}>
                  <Plus size={12} /> New
                </button>
              )}
            >
              {groups.length > 0 ? (
                <motion.div variants={stagger} initial="hidden" whileInView="visible" viewport={{ once: true }} className="space-y-3">
                  {groups.map((group, i) => (
                    <GroupCard key={group._id} group={group} delay={i * 0.1} />
                  ))}
                </motion.div>
              ) : (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-slate-800/60 border border-white/[0.06] flex items-center justify-center mb-4">
                    <Users size={24} className="text-slate-600" />
                  </div>
                  <h3 className="text-base font-bold text-white mb-1">No Groups Yet</h3>
                  <p className="text-sm text-slate-500 max-w-xs leading-relaxed mb-5">
                    Accountability is more powerful with friends. Create or join a group to get started.
                  </p>
                  <div className="flex gap-2">
                    <button onClick={() => { setShowCreateModal(true); setFormError('') }}
                      className="px-4 py-2 bg-brand-500 hover:bg-brand-600 text-white text-sm font-bold rounded-xl transition-colors shadow-lg shadow-brand-500/25">
                      Create Group
                    </button>
                    <button onClick={() => { setShowJoinModal(true); setFormError('') }}
                      className="px-4 py-2 text-sm font-bold text-slate-300 hover:text-white rounded-xl transition-colors"
                      style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                      Join Group
                    </button>
                  </div>
                </div>
              )}
            </Card>
          </motion.div>
        </div>

      </div>

      {/* ══ Modals ════════════════════════════════════════════ */}
      {showCreateModal && (
        <Modal
          title="Create New Group"
          onClose={() => setShowCreateModal(false)}
          onSubmit={handleCreateGroup}
          loading={formLoading}
          error={formError}
        >
          <input
            type="text"
            placeholder="Group Name (e.g. Daily Grinders)"
            value={groupName}
            onChange={e => setGroupName(e.target.value)}
            className="w-full px-4 py-3 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-brand-500/50 text-sm"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)' }}
          />
        </Modal>
      )}

      {showJoinModal && (
        <Modal
          title="Join a Group"
          onClose={() => setShowJoinModal(false)}
          onSubmit={handleJoinGroup}
          loading={formLoading}
          error={formError}
        >
          <input
            type="text"
            placeholder="Enter 7-character invite code"
            value={inviteCode}
            onChange={e => setInviteCode(e.target.value.toUpperCase())}
            className="w-full px-4 py-3 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-brand-500/50 text-sm font-mono tracking-widest text-center uppercase"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)' }}
            maxLength={7}
          />
        </Modal>
      )}
    </div>
  )
}
