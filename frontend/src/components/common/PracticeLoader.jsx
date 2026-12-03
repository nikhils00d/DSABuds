import { Code2, Flame } from 'lucide-react'

export default function PracticeLoader({ label = 'Loading DSABuds…' }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 text-sm text-slate-400">
      <div aria-hidden="true" className="relative grid h-16 w-16 place-items-center">
        <span className="absolute inset-0 rounded-full border-2 border-brand-500/20 border-t-brand-400 motion-safe:animate-spin" />
        <Code2 size={26} className="text-brand-400" />
        <Flame size={16} className="absolute -right-1 -top-1 rounded-full bg-slate-900 text-orange-400 motion-safe:animate-bounce" />
      </div>
      <span>{label}</span>
    </div>
  )
}
