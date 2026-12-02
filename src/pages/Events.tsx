import { useEffect, useMemo, useState } from 'react'
import EventCard from '../components/EventCard'
import { useSession } from '../lib/auth'
import { useEventBookmarks } from '../lib/bookmarks'
import { filterEvents, sortEvents, todayKst, type EventLite, type Period } from '../lib/events'
import { SIDO } from '../lib/gov24'
import { supabase } from '../lib/supabase'
import { useProfile } from '../lib/useProfile'
import { usePersistentState } from '../lib/persist'

const COLS = 'id,title,summary,place,sido,sigungu,start_date,end_date,host,contact,fee,age_limit,play_time,homepage,source_label,source_url'
const PERIODS: [Period, string][] = [['all', '전체'], ['week', '이번 주'], ['month', '이번 달']]

export default function Events() {
  const session = useSession()
  const profile = useProfile(session)
  const bookmarks = useEventBookmarks(session)
  const [all, setAll] = useState<EventLite[] | null>(null)
  const [error, setError] = useState('')
  const [sido, setSido] = usePersistentState<string | null>('events.sido', null) // null = 내 지역을 기본으로
  const [period, setPeriod] = usePersistentState<Period>('events.period', 'all')
  const [includeLong, setIncludeLong] = usePersistentState('events.includeLong', false)
  const today = todayKst()

  useEffect(() => {
    supabase
      .from('events')
      .select(COLS)
      .eq('is_active', true)
      .gte('end_date', today)
      .order('start_date')
      .limit(1000)
      .then(({ data, error }) => (error ? setError(error.message) : setAll(data as EventLite[])))
  }, [today])

  // 기본은 내 지역(프로필에 거주 시도가 있으면). 직접 고르면 그 선택을 따른다.
  const region = sido ?? profile?.sido ?? ''
  const list = useMemo(() => (all ? sortEvents(filterEvents(all, today, { sido: region, period, includeLong }), today) : []), [all, today, region, period, includeLong])

  return (
    <section className="space-y-4">
      <h1 className="page-title">축제·행사</h1>
      <div className="flex flex-wrap gap-2">
        <select className="field py-1.5" value={region} onChange={(e) => setSido(e.target.value)}>
          <option value="">전국 전체</option>
          {SIDO.map((s) => <option key={s}>{s}</option>)}
        </select>
        {PERIODS.map(([p, label]) => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className={`rounded-full px-4 py-1 text-sm ${period === p ? 'bg-ink text-white' : 'border border-slate-300 bg-white hover:border-brand-500'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={includeLong} onChange={(e) => setIncludeLong(e.target.checked)} />
        상설·장기 행사도 보기 (90일을 넘게 이어지는 공연·투어 등)
      </label>
      {!sido && profile?.sido && <p className="text-xs text-slate-500">내 거주 지역({profile.sido}) 기준으로 보여 드려요. 다른 지역은 위에서 바꿔 보세요.</p>}
      {error && <p className="text-red-600">{error}</p>}
      {!all && !error && <p>불러오는 중…</p>}
      {all && <p className="text-sm text-slate-500">{list.length}건</p>}
      <ul className="space-y-2">
        {list.map((e) => (
          <EventCard key={e.id} e={e} today={today} on={bookmarks.ids.has(e.id)} onToggle={session ? () => bookmarks.toggle(e.id) : undefined} />
        ))}
      </ul>
      {all && list.length === 0 && <p className="text-slate-600">조건에 맞는 행사가 없어요. 지역이나 기간을 바꿔 보세요.</p>}
      <p className="text-xs text-slate-500">행사 정보는 한국관광공사 TourAPI 기준이에요. 일정과 장소는 바뀔 수 있으니 방문 전에 공식 안내를 확인하세요.</p>
    </section>
  )
}
