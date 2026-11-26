import type { Check } from '../lib/match'

export default function ConditionChips({ checks }: { checks: Check[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {checks.map((c) => (
        <span
          key={c.label}
          title={c.detail}
          className={`rounded px-2 py-0.5 text-xs ${
            c.result === 'ok' ? 'bg-green-100 text-green-800'
            : c.result === 'fail' ? 'bg-red-100 text-red-800'
            : c.result === 'missing' ? 'bg-slate-100 text-slate-600'
            : 'bg-amber-100 text-amber-800'
          }`}
        >
          {c.result === 'ok' ? '✓' : c.result === 'fail' ? '✗' : c.result === 'missing' ? '–' : '?'} {c.label}: {c.detail}
        </span>
      ))}
      {checks.length === 0 && <span className="text-xs text-slate-500">제한 조건이 구조화되어 있지 않아요</span>}
    </div>
  )
}
