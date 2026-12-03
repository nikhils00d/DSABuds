import { useEffect, useState } from 'react'
import { CheckCircle, Flame, UserPlus } from 'lucide-react'
import { api } from './leetcode/data'

export default function BuddyPanel({ refreshKey, userId, onCoinsChange }) {
  const [buddies, setBuddies] = useState([])
  const [mode, setMode] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [confirmRemoval, setConfirmRemoval] = useState(null)

  useEffect(() => {
    let active = true
    api('/api/buddies').then(data => { if (active) setBuddies(data) })
      .catch(error => { if (active) setError(error.message) })
    return () => { active = false }
  }, [refresh, refreshKey])

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await api('/api/buddies/' + mode, { method: 'POST', body: JSON.stringify({ code }) })
      if (typeof result.coins === 'number') onCoinsChange(result.coins)
      setRefresh(previous => previous + 1)
      setMode('')
      setCode('')
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function removeBuddy(id) {
    setBusy(true)
    setError('')
    try {
      await api('/api/buddies/' + encodeURIComponent(id), { method: 'DELETE' })
      setBuddies(previous => previous.filter(buddy => buddy.id !== id))
      setConfirmRemoval(null)
      setRefresh(previous => previous + 1)
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section id="buddies" className="rounded-2xl border border-white/10 bg-slate-900/50 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-bold text-white"><UserPlus size={18} className="text-brand-400" /> Your Buddies</h2>
        <div className="flex gap-3 text-sm font-semibold text-brand-400">
          <button type="button" onClick={() => { setMode('join'); setError('') }}>Join a Buddy</button>
          <button type="button" onClick={() => { setMode('create'); setError('') }}>Create Invite</button>
        </div>
      </div>
      <p className="mt-2 text-sm text-slate-400">When both buddies solve a LeetCode problem on the same UTC day, the shared streak advances and each buddy earns 2 coins.</p>
      {mode && (
        <form onSubmit={submit} className="mt-4 flex flex-wrap items-center gap-2">
          {mode === 'join' && <input required maxLength={8} minLength={8} aria-label="Buddy invite code"
            value={code} onChange={event => setCode(event.target.value.toUpperCase())} placeholder="8-character invite"
            className="rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-white" />}
          <button disabled={busy} className="rounded-lg bg-brand-500 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">
            {busy ? 'Working…' : mode === 'join' ? 'Join Buddy' : 'Generate Code'}
          </button>
          <button type="button" onClick={() => setMode('')} className="px-2 text-sm text-slate-400">Cancel</button>
        </form>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {buddies.map(buddy => (
          <li key={buddy.id} className="rounded-xl border border-white/10 bg-slate-950/40 p-3 text-sm">
            {buddy.members ? (
              <>
                <div className="flex items-center justify-between gap-2 text-white">
                  <strong>{buddy.members.find(member => member.id !== userId)?.username}</strong>
                  <span className="inline-flex items-center gap-1 text-orange-300"><Flame size={14} /> {buddy.streak} days</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-400">
                  {buddy.members.map(member => <span className="inline-flex items-center gap-1" key={member.id}>
                    {member.solvedToday && <CheckCircle size={12} className="text-brand-400" />}
                    {member.id === userId ? 'You' : member.username} · {member.solvedToday ? 'Solved today' : 'Waiting for a solve'}
                  </span>)}
                </div>
                {confirmRemoval === buddy.id ? (
                  <div className="mt-3 border-t border-white/10 pt-3">
                    <p className="text-xs text-slate-300">Removing this buddy ends your shared streak.</p>
                    <div className="mt-2 flex gap-3 text-xs font-semibold">
                      <button type="button" disabled={busy} onClick={() => removeBuddy(buddy.id)}
                        className="rounded-lg bg-red-500/15 px-3 py-1.5 text-red-300 hover:bg-red-500/25 disabled:opacity-50">
                        {busy ? 'Removing…' : 'Confirm removal'}
                      </button>
                      <button type="button" disabled={busy} onClick={() => setConfirmRemoval(null)}
                        className="rounded-lg px-2 text-slate-400 hover:text-white">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" disabled={busy} onClick={() => { setConfirmRemoval(buddy.id); setError('') }}
                    className="mt-3 text-xs font-semibold text-red-300 hover:underline disabled:opacity-50">
                    Remove buddy
                  </button>
                )}
              </>
            ) : <span className="text-slate-300">Share invite <code className="ml-1 select-all font-bold text-brand-400">{buddy.code}</code></span>}
          </li>
        ))}
      </ul>
    </section>
  )
}
