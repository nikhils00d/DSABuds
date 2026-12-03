import { useEffect, useId, useRef, useState } from 'react'
import { Bell, X } from 'lucide-react'
import { api } from '../leetcode/data'
import PracticeLoader from '../common/PracticeLoader'

function savedStates(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || {}
  } catch {
    return {}
  }
}

function activityNotifications(game) {
  return game.recentEvents.flatMap(event => {
    if (event.status === 'unverified') return []
    const text = {
      solved: 'Earned ' + event.reward + ' coins for your daily solves.',
      missed: event.fine ? 'Missed your daily solve and lost ' + event.fine + ' coins.' : 'Missed your daily solve.',
      restored: 'Restored a missed streak day for 100 coins.',
    }
    return [{ id: event.date + ':' + event.status, date: event.date, message: text[event.status], category: event.status === 'restored' ? 'Streak' : 'Coins' }]
  })
}

export default function NotificationBell({ userId, onOpen }) {
  const container = useRef(null)
  const trigger = useRef(null)
  const panelId = useId()
  const storageKey = 'dsabuds_notifications_' + userId
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [states, setStates] = useState(() => savedStates(storageKey))
  const [filter, setFilter] = useState('All')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    function escape(event) {
      if (event.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    function closeOutside(event) {
      if (!container.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', closeOutside)
    return () => {
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', closeOutside)
    }
  }, [open])

  async function toggle() {
    if (open) { setOpen(false); return }
    onOpen?.()
    setOpen(true)
    setStates(savedStates(storageKey))
    setLoading(true)
    setError('')
    try {
      const account = await api('/api/auth/me')
      setNotifications(activityNotifications(account.game))
    } catch (error) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  function update(items, state) {
    const next = { ...savedStates(storageKey) }
    for (const item of items) next[item.id] = state
    localStorage.setItem(storageKey, JSON.stringify(next))
    setStates(next)
  }

  const visible = notifications.filter(item => states[item.id] !== 'dismissed')
  const unread = visible.filter(item => states[item.id] !== 'read')
  const shown = filter === 'Unread' ? unread : visible.filter(item => filter === 'All' || item.category === filter)

  return (
    <div ref={container} className="relative">
      <button ref={trigger} type="button" onClick={toggle} aria-label="Notifications" aria-expanded={open} aria-controls={panelId}
        className="relative grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-brand-400">
        <Bell size={18} />
        {unread.length > 0 && <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-brand-400" />}
      </button>
      {open && (
        <section id={panelId} aria-label="Notifications"
          className="fixed inset-x-3 top-[66px] z-[60] rounded-2xl border border-white/10 bg-slate-900 p-4 shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-bold text-white">Notifications</h2>
            <button aria-label="Close notifications" type="button" onClick={() => { setOpen(false); trigger.current?.focus() }} className="p-1 text-slate-400 hover:text-white"><X size={18} /></button>
          </div>
          <div className="mb-3 flex flex-wrap gap-3 text-xs font-semibold text-brand-400">
            <select aria-label="Filter notifications" value={filter} onChange={event => setFilter(event.target.value)}
              className="rounded bg-slate-800 px-1.5 text-slate-200">
              {['All', 'Unread', 'Coins', 'Streak'].map(category => <option key={category}>{category}</option>)}
            </select>
            <button type="button" disabled={!unread.length} className="disabled:opacity-40" onClick={() => update(unread, 'read')}>Mark all read</button>
            <button type="button" disabled={!visible.length} className="disabled:opacity-40" onClick={() => update(visible, 'dismissed')}>Clear all</button>
          </div>
          {loading ? <PracticeLoader label="Loading notifications…" /> : error ? <p role="status" className="text-sm text-slate-400">{error}</p> : (
            <ul className="max-h-[min(55vh,24rem)] space-y-2 overflow-y-auto">
              {!shown.length && <li className="py-3 text-sm text-slate-400">You’re all caught up.</li>}
              {shown.map(item => (
                <li key={item.id} className="rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
                  <p>{item.message}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 text-xs">
                    <time className="mr-auto text-slate-400" dateTime={item.date}>{item.date}</time>
                    {states[item.id] !== 'read' && <button type="button" className="text-brand-400" onClick={() => update([item], 'read')}>Mark read</button>}
                    <button type="button" className="text-slate-400 hover:text-white" onClick={() => update([item], 'dismissed')}>Dismiss</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
