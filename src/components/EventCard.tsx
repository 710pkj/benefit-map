import type { EventLite } from '../lib/events'
import BookmarkButton from './BookmarkButton'

const fmt = (d: string) => d.slice(5).replace('-', '.')

/** 기간 문구: 같은 날이면 하루만, 이미 시작했으면 '진행 중'. */
export function periodText(e: Pick<EventLite, 'start_date' | 'end_date'>, today: string): string {
  const range = e.start_date === e.end_date ? fmt(e.start_date) : `${fmt(e.start_date)} ~ ${fmt(e.end_date)}`
  return e.start_date <= today ? `${range} (진행 중)` : range
}

export default function EventCard({ e, today, on, onToggle }: { e: EventLite; today: string; on?: boolean; onToggle?: () => void }) {
  const where = [e.sido, e.sigungu].filter(Boolean).join(' ')
  return (
    <li className="rounded border bg-white p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{e.title}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {periodText(e, today)} · {where || '지역 미상'}{e.place && e.place !== where ? ` · ${e.place}` : ''}
          </p>
        </div>
        {onToggle && <BookmarkButton on={!!on} onClick={onToggle} />}
      </div>
      {e.summary && <p className="mt-1 line-clamp-2 text-sm text-slate-600">{e.summary}</p>}
      <p className="mt-1 text-xs text-slate-500">
        {[e.fee && `비용: ${e.fee.replace(/\s+/g, ' ').slice(0, 40)}`, e.age_limit && `연령: ${e.age_limit}`, e.host && `주최: ${e.host}`].filter(Boolean).join(' · ')}
      </p>
      <p className="mt-2 text-sm">
        {e.homepage ? (
          <a className="text-blue-700 underline" href={e.homepage} target="_blank" rel="noreferrer">공식 홈페이지</a>
        ) : (
          <a className="text-blue-700 underline" href={e.source_url ?? '#'} target="_blank" rel="noreferrer">검색해서 알아보기</a>
        )}
        <span className="ml-2 text-xs text-slate-400">출처: {e.source_label}</span>
      </p>
    </li>
  )
}
