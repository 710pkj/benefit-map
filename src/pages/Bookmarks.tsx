import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import BookmarkButton from '../components/BookmarkButton'
import { signInWithGoogle, useSession } from '../lib/auth'
import EventCard from '../components/EventCard'
import { useEventBookmarks } from '../lib/bookmarks'
import { todayKst, type EventLite } from '../lib/events'
import { daysUntil, isExpired } from '../lib/match'
import { supabase } from '../lib/supabase'

export interface BookmarkedPolicy {
  id: string
  title: string
  category: string | null
  org_name: string | null
  sido: string | null
  sigungu: string | null
  apply_end: string | null
  apply_period_text: string | null
}

const COLS = 'id,title,category,org_name,sido,sigungu,apply_end,apply_period_text'

/** 내 북마크 정책. 마감이 가까운 순, 마감일을 모르는 것은 뒤, 이미 지난 것은 맨 뒤. */
export async function fetchBookmarkedPolicies(): Promise<BookmarkedPolicy[]> {
  const { data, error } = await supabase.from('bookmarks').select(`created_at, policies(${COLS})`)
  if (error) throw error
  const rows = (data ?? []).map((r) => r.policies as unknown as BookmarkedPolicy | null).filter((p): p is BookmarkedPolicy => !!p)
  const rank = (p: BookmarkedPolicy) => (isExpired(p.apply_end) ? 2 : p.apply_end ? 0 : 1)
  return rows.sort((a, b) => rank(a) - rank(b) || (a.apply_end ?? '').localeCompare(b.apply_end ?? ''))
}

export default function Bookmarks() {
  const session = useSession()
  const [rows, setRows] = useState<BookmarkedPolicy[] | null>(null)
  const [error, setError] = useState('')
  const userId = session?.user.id
  const eventBm = useEventBookmarks(session)
  const [events, setEvents] = useState<EventLite[]>([])
  const today = todayKst()

  useEffect(() => {
    if (!userId) return
    fetchBookmarkedPolicies().then(setRows).catch((e) => setError(String(e.message ?? e)))
  }, [userId])

  useEffect(() => {
    if (!userId) return
    supabase
      .from('event_bookmarks')
      .select('events(id,title,summary,place,sido,sigungu,start_date,end_date,host,contact,fee,age_limit,play_time,homepage,source_label,source_url)')
      .then(({ data }) => {
        const rows = (data ?? []).map((r) => r.events as unknown as EventLite | null).filter((e): e is EventLite => !!e)
        setEvents(rows.sort((a, b) => a.end_date.localeCompare(b.end_date)))
      })
  }, [userId, eventBm.ids])

  async function remove(id: string) {
    if (!userId) return
    setRows((prev) => prev?.filter((r) => r.id !== id) ?? null)
    const { error } = await supabase.from('bookmarks').delete().eq('user_id', userId).eq('policy_id', id)
    if (error) fetchBookmarkedPolicies().then(setRows)
  }

  if (session === undefined) return <p>불러오는 중…</p>
  if (!session) {
    return (
      <section className="space-y-4">
        <h1 className="text-xl font-bold">북마크</h1>
        <p className="text-slate-600">로그인하면 관심 있는 정책을 저장하고 마감일을 모아 볼 수 있어요.</p>
        <button className="rounded bg-blue-600 px-4 py-2 text-white" onClick={() => signInWithGoogle('/bookmarks')}>Google로 로그인</button>
      </section>
    )
  }
  return (
    <section className="space-y-3">
      <h1 className="text-xl font-bold">북마크</h1>
      {error && <p className="text-red-600">{error}</p>}
      {!rows && !error && <p>불러오는 중…</p>}
      {rows?.length === 0 && events.length === 0 && (
        <p className="text-slate-600">저장한 정책이 없어요. <Link className="underline" to="/benefits">맞춤 혜택</Link>이나 <Link className="underline" to="/policies">정책 검색</Link>에서 ☆를 눌러 보세요.</p>
      )}
      <ul className="space-y-2">
        {rows?.map((p) => (
          <li key={p.id} className="flex items-start justify-between gap-3 rounded border bg-white p-3">
            <div>
              <Link to={`/policies/${encodeURIComponent(p.id)}`} className="font-semibold text-blue-700">{p.title}</Link>
              <p className="text-xs text-slate-500">
                {p.category} · {p.sido ? `${p.sido}${p.sigungu ? ' ' + p.sigungu : ''}` : '전국'}
              </p>
              <Deadline p={p} />
            </div>
            <BookmarkButton on onClick={() => remove(p.id)} />
          </li>
        ))}
      </ul>
      {events.length > 0 && (
        <>
          <h2 className="pt-4 font-semibold">저장한 축제·행사</h2>
          <ul className="space-y-2">
            {events.map((e) => (
              <EventCard key={e.id} e={e} today={today} on={eventBm.ids.has(e.id)} onToggle={() => eventBm.toggle(e.id)} />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function Deadline({ p }: { p: BookmarkedPolicy }) {
  if (p.apply_end) {
    const d = daysUntil(p.apply_end)
    const text = d < 0 ? `마감 ${p.apply_end} (지남)` : d === 0 ? '오늘 마감' : `마감 ${p.apply_end} (D-${d})`
    return <p className={`mt-1 text-sm ${d < 0 ? 'text-slate-400' : d <= 14 ? 'font-semibold text-red-600' : 'text-slate-700'}`}>{text}</p>
  }
  return p.apply_period_text ? <p className="mt-1 line-clamp-2 text-sm text-slate-600">신청기한: {p.apply_period_text}</p> : null
}
