import { useState, useEffect } from 'react';
import {
  TrendingUp, Calendar, BarChart3, Star, Award, Target, Flame, Trophy, Shield,
  ArrowUpRight, ArrowDownRight, Download, Brain, Code2, Lock, Activity, Sparkles,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import PracticeLoader from '../components/common/PracticeLoader';
import { ActivityHeatmap, LeetCodeStatus } from '../components/leetcode/Insights';
import { api, activityStats, calendarDays, dayKey } from '../components/leetcode/data';

/* ── Animation variants ── */
const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (d = 0) => ({
    opacity: 1, y: 0,
    transition: { duration: 0.6, delay: d, ease: [0.22, 1, 0.36, 1] },
  }),
};

/* ── Quick Stat Card Component ── */
const StatCard = ({ icon: Icon, iconColor, iconBg, label, value, trend, trendUp = true, delay = 0 }) => {
  return (
    <motion.div
      variants={fadeUp} custom={delay}
      whileHover={{ y: -4, scale: 1.015 }}
      className="relative rounded-2xl p-5 flex flex-col justify-between overflow-hidden cursor-default group"
      style={{
        background: 'linear-gradient(145deg, #111827 0%, #0d1424 100%)',
        border: '1px solid rgba(255,255,255,0.07)',
        boxShadow: '0 4px 24px rgba(0,0,0,0.3)',
        transition: 'box-shadow 0.25s ease'
      }}
    >
      <div className="absolute top-0 left-0 right-0 h-px opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{ background: `linear-gradient(90deg, transparent, ${iconColor}50, transparent)` }} />

      <div className="flex items-center justify-between mb-4">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: iconBg || iconColor + "1a" }}>
          <Icon size={18} color={iconColor} strokeWidth={2} />
        </div>
        {trend && (
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-0.5 ${
            trendUp ? 'bg-brand-500/10 text-brand-400' : 'bg-red-500/10 text-red-400'
          }`}>
            {trendUp ? <ArrowUpRight size={10} /> : <ArrowDownRight size={10} />}
            {trend}
          </span>
        )}
      </div>

      <div>
        <div className="text-3xl font-extrabold text-white tracking-tight">{value}</div>
        <p className="text-xs text-slate-500 font-medium mt-0.5">{label}</p>
      </div>

      <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
        style={{ background: `radial-gradient(ellipse 60% 50% at 20% 0%, ${iconColor}06, transparent)` }} />
    </motion.div>
  );
};

export default function Analytics() {
  const [userData, setUserData] = useState(null);
  const [leetcodeSync, setLeetcodeSync] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [syncError, setSyncError] = useState('');
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState('7 Days');
  const [activeDataset, setActiveDataset] = useState('Submissions');
  const [history, setHistory] = useState(null);
  const [historyError, setHistoryError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await api('/api/auth/me');
        if (!active) return;
        setUserData(data);
        if (data.leetcodeUsername) {
          try {
            const insight = await api('/api/leetcode/sync');
            if (active) setLeetcodeSync(insight);
          } catch (error) {
            if (active) setSyncError(error.message);
          }
        }
      } catch (error) {
        if (active) setLoadError(error.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  const allTime = dateFilter === 'All Time';
  const needsHistory = leetcodeSync?.activeYears?.some(year => year < new Date().getUTCFullYear() - 1);

  useEffect(() => {
    if (!allTime || !needsHistory || history) return;
    let active = true;
    api('/api/leetcode/history').then(data => {
      if (active) setHistory(data);
    }).catch(error => {
      if (active) setHistoryError(error.message);
    });
    return () => { active = false; };
  }, [allTime, needsHistory, history]);

  const historyPending = allTime && needsHistory && !history;
  const calendar = leetcodeSync?.calendar;
  const allCalendar = { ...history?.calendar, ...calendar };
  const knownDates = Object.keys(allCalendar).sort();
  const firstActiveDay = knownDates.find(date => allCalendar[date] > 0) || dayKey(Date.now());
  const elapsedDays = Math.max(1, 1 + Math.floor((Date.parse(dayKey(Date.now())) - Date.parse(firstActiveDay)) / 86400000));
  const days = calendar && !historyPending
    ? calendarDays(allTime ? allCalendar : calendar, allTime ? elapsedDays : Number.parseInt(dateFilter, 10))
    : [];
  const stats = days.length ? activityStats(days) : null;
  const yearStats = calendar && activityStats(calendarDays(calendar, 365));
  const leetcodeUser = userData?.leetcodeUsername || 'Not connected';
  const solvedCount = leetcodeSync?.solved.All;
  const monthly = new Map();
  if (allTime) {
    for (const day of days) {
      const month = day.date.slice(0, 7);
      const totals = monthly.get(month) || { name: month, Submissions: 0, 'Active Days': 0 };
      totals.Submissions += day.submissions;
      totals['Active Days'] += Number(day.submissions > 0);
      monthly.set(month, totals);
    }
  }
  const performanceData = allTime ? [...monthly.values()] : days.map(day => ({
    name: day.date, Submissions: day.submissions, 'Active Days': Number(day.submissions > 0),
  }));
  const pieData = [
    { name: 'Easy', value: leetcodeSync?.solved.Easy ?? 0, color: '#22c55e' },
    { name: 'Medium', value: leetcodeSync?.solved.Medium ?? 0, color: '#f59e0b' },
    { name: 'Hard', value: leetcodeSync?.solved.Hard ?? 0, color: '#ef4444' },
  ];
  const topics = leetcodeSync?.topics.slice(0, 8) || [];
  const graphSolved = leetcodeSync?.topics.find(topic => topic.tagSlug === 'graph')?.problemsSolved;
  const milestoneInputs = [
    { label: 'Consistency King', emoji: '★', desc: '90% active days over 14 days', value: calendar && activityStats(calendarDays(calendar, 14)).rate, goal: 90 },
    { label: '50 Day Streak', emoji: '🔥', desc: 'Stay active 50 days in a row', value: yearStats?.longest, goal: 50 },
    { label: 'Graph Explorer', emoji: '◆', desc: 'Solve 25 graph problems', value: graphSolved, goal: 25 },
    { label: 'Algorithm Master', emoji: '🏆', desc: 'Solve 200 LeetCode problems', value: solvedCount, goal: 200 },
  ];
  const milestones = milestoneInputs.map(item => ({
    ...item, progress: Math.min(100, Math.round(100 * (item.value || 0) / item.goal)), unlocked: item.value >= item.goal,
  }));

  const handleExport = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ leetcodeUsername: userData.leetcodeUsername, dateFilter, days, stats, leetcodeSync }, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `dsabuds_analytics_${dateFilter.replace(' ', '_').toLowerCase()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B1120] flex items-center justify-center pt-[72px]">
        <PracticeLoader label="Gathering LeetCode insights…" />
      </div>
    );
  }

  if (!userData) {
    return (
      <div className="min-h-screen bg-[#0B1120] flex items-center justify-center pt-[72px] px-4">
        <div className="text-center">
          <Shield size={48} className="text-slate-700 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">Analytics unavailable</h2>
          <p className="text-slate-500">{loadError || 'Sign in to view your detailed metrics.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B1120] pt-[72px] pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* ══ HEADER SECTION ════════════════════════════════ */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs px-2.5 py-1 rounded-full font-medium bg-brand-500/10 border border-brand-500/20 text-brand-400 flex items-center gap-1">
                <Brain size={10} /> Insights
              </span>
            </div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight">Analytics</h1>
            <p className="text-sm text-slate-500 mt-1">Track your consistency and improve your interview preparation.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Date Filters */}
            <div className="flex rounded-xl bg-slate-900/60 p-1 border border-white/[0.05]">
              {['7 Days', '30 Days', '90 Days', 'All Time'].map(f => (
                <button
                  key={f}
                  onClick={() => { setDateFilter(f); setHistoryError(''); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    dateFilter === f ? 'bg-brand-500 text-white shadow-lg shadow-brand-500/25' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {/* Export Button */}
            <button
              onClick={handleExport} disabled={!leetcodeSync || historyPending}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-300 hover:text-white transition-all text-xs font-semibold"
            >
              <Download size={14} /> Export JSON
            </button>
          </div>
        </div>

        {/* ══ QUICK STATS GRID ══════════════════════════════ */}
        <LeetCodeStatus username={userData.leetcodeUsername} error={syncError} />
        {historyPending && <p role="status" className="text-sm text-slate-400">{historyError || 'Loading your complete LeetCode calendar…'}</p>}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard icon={Target} iconColor="#22c55e" label="LeetCode Problems Solved · Lifetime" value={solvedCount ?? '—'} />
          <StatCard icon={Flame} iconColor="#f97316" label="Current Activity Streak · Days" value={yearStats?.current ?? '—'} />
          <StatCard icon={Trophy} iconColor="#3b82f6" label="Longest Activity Streak · Last 365 Days" value={yearStats?.longest ?? '—'} />
          <StatCard icon={TrendingUp} iconColor="#f59e0b" label="LeetCode Acceptance Rate" value={leetcodeSync?.acceptanceRate == null ? '—' : leetcodeSync.acceptanceRate + '%'} />
          <StatCard icon={Calendar} iconColor="#8b5cf6" label={'Active Days · ' + dateFilter} value={stats?.active ?? '—'} />
          <StatCard icon={Activity} iconColor="#ec4899" label={'Submissions · ' + dateFilter} value={stats?.submissions ?? '—'} />
          <StatCard icon={Activity} iconColor="#06b6d4" label="Submissions / Active Day" value={stats?.intensity ?? '—'} />
          <StatCard icon={Shield} iconColor="#a855f7" label="LeetCode Global Rank" value={leetcodeSync?.ranking > 0 ? '#' + leetcodeSync.ranking.toLocaleString() : '—'} />
        </div>

        {/* ══ HEATMAP & PERFORMANCE CHARTS ══════════════════ */}
        <div className="grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-6">
          
          {/* Consistency Heatmap */}
          <div className="min-w-0 rounded-2xl p-4 sm:p-6 flex flex-col justify-between"
            style={{ background: 'linear-gradient(145deg, #111827 0%, #0d1424 100%)', border: '1px solid rgba(255,255,255,0.07)' }}>
            <div className="mb-4">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Calendar size={16} className="text-brand-400" /> Consistency Calendar
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Daily LeetCode submission counts</p>
            </div>
            <ActivityHeatmap calendar={calendar} fitWidth />
          </div>

          {/* Consistency Score Circular Progress */}
          <div className="rounded-2xl p-6 flex flex-col justify-between"
            style={{ background: 'linear-gradient(145deg, #111827 0%, #0d1424 100%)', border: '1px solid rgba(255,255,255,0.07)' }}>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Star size={16} className="text-amber-400" /> Consistency Rating
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Share of days with a LeetCode submission in the selected period</p>
            </div>
            
            <div className="flex flex-col items-center py-4">
              <div className="relative w-28 h-28">
                <svg className="w-full h-full transform -rotate-90">
                  <circle cx="56" cy="56" r="48" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="8" />
                  <motion.circle
                    cx="56" cy="56" r="48" fill="none" stroke="#22c55e" strokeWidth="8"
                    strokeDasharray={2 * Math.PI * 48}
                    initial={{ strokeDashoffset: 2 * Math.PI * 48 }}
                    animate={{ strokeDashoffset: 2 * Math.PI * 48 * (1 - (stats?.rate ?? 0) / 100) }}
                    viewport={{ once: true }}
                    transition={{ duration: 1.2, ease: "easeOut" }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-black text-white">{stats ? stats.rate + '%' : '—'}</span>
                  <span className="text-[10px] text-brand-400 font-bold uppercase tracking-wider">{stats ? 'Grade ' + stats.grade : 'Unavailable'}</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 mt-4 text-center">Grade thresholds: A ≥ 90%, B ≥ 75%, C ≥ 60%, D ≥ 40%, E below 40%.</p>
            </div>
          </div>
        </div>

        {/* ══ WEEKLY LINE CHART & DONUT CHART ═══════════════ */}
        <div className="grid lg:grid-cols-[1.6fr_1fr] gap-6">
          
          {/* Weekly Performance Line Chart */}
          <div className="rounded-2xl p-6"
            style={{ background: 'linear-gradient(145deg, #111827 0%, #0d1424 100%)', border: '1px solid rgba(255,255,255,0.07)' }}>
            
            <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <TrendingUp size={16} className="text-brand-400" /> Performance Trend
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{allTime ? 'Monthly totals across your LeetCode history' : 'Daily totals in the selected period'}</p>
              </div>

              {/* Toggles */}
              <div className="flex gap-1 bg-slate-900/60 p-0.5 rounded-lg border border-white/[0.05]">
                {['Submissions', 'Active Days'].map(ds => (
                  <button
                    key={ds}
                    onClick={() => setActiveDataset(ds)}
                    className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all ${
                      activeDataset === ds ? 'bg-white/[0.08] text-white' : 'text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    {ds}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-[240px] w-full text-xs">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={performanceData}>
                  <defs>
                    <linearGradient id="colorLine" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22c55e" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
                  <XAxis dataKey="name" stroke="#64748b" tickLine={false} minTickGap={24} />
                  <YAxis stroke="#64748b" allowDecimals={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#111827', borderColor: 'rgba(255,255,255,0.08)', borderRadius: '12px' }}
                    labelStyle={{ color: '#94a3b8', fontWeight: 'bold' }}
                  />
                  <Line
                    type="monotone"
                    dataKey={activeDataset}
                    stroke={activeDataset === 'Submissions' ? '#22c55e' : '#3b82f6'}
                    strokeWidth={3}
                    dot={performanceData.length <= 30 ? { r: 4 } : false}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Difficulty Donut Chart */}
          <div className="rounded-2xl p-6 flex flex-col justify-between"
            style={{ background: 'linear-gradient(145deg, #111827 0%, #0d1424 100%)', border: '1px solid rgba(255,255,255,0.07)' }}>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <BarChart3 size={16} className="text-brand-400" /> Difficulty Breakdown
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Problems solved by difficulty level</p>
            </div>

            <div className="h-[180px] w-full relative flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-extrabold text-white">{solvedCount ?? '—'}</span>
                <span className="text-[9px] text-slate-500 uppercase tracking-wider font-semibold">Total Solved</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              {pieData.map(d => (
                <div key={d.name} className="p-2 rounded-xl" style={{ background: 'rgba(255,255,255,0.02)' }}>
                  <div className="font-bold text-white">{solvedCount == null ? '—' : d.value}</div>
                  <div className="text-[9px] text-slate-500 mt-0.5 uppercase tracking-wide flex items-center justify-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full inline-block" style={{ backgroundColor: d.color }} />
                    {d.name}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ══ TOPIC DISTRIBUTION & RECOMMENDATIONS ══════════ */}
        <div className="grid lg:grid-cols-2 gap-6">
          
          {/* Topic Distribution Horizontal Bars */}
          <div className="rounded-2xl p-6"
            style={{ background: 'linear-gradient(145deg, #111827 0%, #0d1424 100%)', border: '1px solid rgba(255,255,255,0.07)' }}>
            <div className="mb-6">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Code2 size={16} className="text-brand-400" /> Topic Distribution
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Focus areas across core data structures</p>
            </div>

            {!topics.length && <p className="text-sm text-slate-400">No topic statistics to display.</p>}
            <div className="space-y-3.5">
              {topics.map((item, i) => (
                <div key={item.tagName} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-300">{item.tagName}</span>
                    <span className="text-slate-500">{item.problemsSolved} solved</span>
                  </div>
                  <div className="h-2 rounded-full" style={{ background: 'rgba(255,255,255,0.04)' }}>
                    <motion.div
                      className="h-full rounded-full"
                      style={{ background: "#22c55e" }}
                      initial={{ width: 0 }}
                      whileInView={{ width: `${(item.problemsSolved / Math.max(1, topics[0].problemsSolved)) * 100}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.8, ease: 'easeOut', delay: i * 0.05 }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recommendations AI style card */}
          <div className="rounded-2xl p-6 flex flex-col justify-between"
            style={{ background: 'linear-gradient(145deg, #111827 0%, #0d1424 100%)', border: '1px solid rgba(255,255,255,0.07)' }}>
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Sparkles size={16} className="text-brand-400" /> Recommended Action Items
                </h2>
              </div>
              
              <div className="space-y-3">
                {[
                  ...(calendar ? [{ title: leetcodeSync.solvedToday ? 'Daily solve recorded' : 'Keep your streak going',
                    desc: leetcodeSync.solvedToday ? 'Your accepted submission is recorded for today.' : 'Solve one LeetCode problem today to extend your DSABuds streak.', color: '#22c55e' }] : []),
                  ...(topics.length ? [{ title: 'Most practiced topic', desc: topics[0].tagName + ' · ' + topics[0].problemsSolved + ' problems solved.', color: '#3b82f6' }] : []),
                  ...(!calendar ? [{ title: 'Connect your activity', desc: 'Link or sync LeetCode to see activity-based suggestions.', color: '#94a3b8' }] : []),
                ].map((item, idx) => (
                  <div key={idx} className="p-3.5 rounded-xl border border-white/[0.04] bg-white/[0.01] flex items-start gap-3 hover:bg-white/[0.02] transition-colors cursor-pointer">
                    <span className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ backgroundColor: item.color }} />
                    <div>
                      <h4 className="text-xs font-bold text-white leading-tight">{item.title}</h4>
                      <p className="text-[10px] text-slate-500 leading-relaxed mt-1">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-white/[0.05] flex justify-between items-center text-xs text-slate-500">
              <span>LeetCode Username: <strong>{leetcodeUser}</strong></span>
              <Link to="/profile" className="text-brand-400 hover:underline">Manage Account</Link>
            </div>
          </div>
        </div>

        {/* ══ ACHIEVEMENTS GRID ═════════════════════════════ */}
        <div className="rounded-2xl p-6"
          style={{ background: 'linear-gradient(145deg, #111827 0%, #0d1424 100%)', border: '1px solid rgba(255,255,255,0.07)' }}>
          <div className="mb-6">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Award size={16} className="text-amber-400" /> Milestone Achievements
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">Collect trophies as you stay consistent</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {milestones.map((ach) => (
              <motion.div
                key={ach.label}
                whileHover={{ y: -3, scale: 1.02 }}
                className={`p-4 rounded-xl border flex flex-col gap-3 relative cursor-default ${
                  ach.unlocked ? 'border-white/[0.08] bg-white/[0.02]' : 'border-white/[0.04] bg-white/[0.01] opacity-60'
                }`}
              >
                {!ach.unlocked && (
                  <div className="absolute inset-0 bg-[#0d1424]/40 backdrop-blur-sm rounded-xl flex items-center justify-center">
                    <Lock size={16} className="text-slate-600" />
                  </div>
                )}
                
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-xl shadow-lg">
                    {ach.emoji}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white leading-tight">{ach.label}</h4>
                    <p className="text-[10px] text-slate-500 leading-snug mt-0.5">{ach.desc}</p>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[9px] font-semibold text-slate-500">
                    <span>Progress</span>
                    <span>{ach.progress}%</span>
                  </div>
                  <div className="h-1 rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full bg-brand-500 rounded-full" style={{ width: `${ach.progress}%` }} />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
