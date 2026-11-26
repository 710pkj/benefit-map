import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { signInWithGoogle, useSession } from '../lib/auth'
import { countByStatus, evaluate, fetchCandidates, scopeOf, type Result } from '../lib/candidates'
import { daysUntil } from '../lib/match'
import { defaultYouthOnly, missingFields } from '../lib/profileStatus'
import { supabase } from '../lib/supabase'
import { useProfile } from '../lib/useProfile'
import EventCard from '../components/EventCard'
import { filterEvents, sortEvents, todayKst, type EventLite } from '../lib/events'
import { fetchBookmarkedPolicies, type BookmarkedPolicy } from './Bookmarks'

export default function Home() {
  const session = useSession()
  const profile = useProfile(session)
  const [results, setResults] = useState<Result[] | null>(null)
  const [soon, setSoon] = useState<BookmarkedPolicy[]>([])

  useEffect(() => {
    if (!profile) return
    fetchCandidates(supabase, profile).then((c) => setResults(evaluate(profile, c))).catch(() => setResults([]))
  }, [profile])

  useEffect(() => {
    if (!session) return
    fetchBookmarkedPolicies()
      .then((rows) => setSoon(rows.filter((p) => p.apply_end && daysUntil(p.apply_end) >= 0 && daysUntil(p.apply_end) <= 14)))
      .catch(() => setSoon([]))
  }, [session])

  // 맞춤 혜택 화면의 기본 보기(마감 제외, 청년 기본)와 같은 기준으로 센다
  const counts = useMemo(() => {
    if (!results) return null
    const youthOnly = defaultYouthOnly(profile?.birth_date)
    const base = results.filter((r) => !r.expired && (!youthOnly || r.policy.is_youth))
    return {
      region: countByStatus(base.filter((r) => scopeOf(r.policy) === 'region')),
      national: countByStatus(base.filter((r) => scopeOf(r.policy) === 'national')),
    }
  }, [results, profile?.birth_date])

  if (session === undefined || profile === undefined) return <p>불러오는 중…</p>

  if (!session) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-bold">유스핏 — 청년이 받을 수 있는 혜택을 먼저 찾아 드려요</h1>
        <p className="text-slate-600">
          생년월일·거주 지역·소득 구간 같은 조건을 입력하면, 전국 정부·지자체 혜택 중 내가 받을 가능성이 있는 정책을 골라 보여 드려요.
        </p>
        <div className="flex gap-3">
          <button className="rounded bg-blue-600 px-4 py-2 text-white" onClick={() => signInWithGoogle('/profile')}>Google로 시작하기</button>
          <Link className="rounded border px-4 py-2" to="/policies">로그인 없이 청년 정책 검색</Link>
        </div>
        <YouthHighlights />
        <FestivalHighlights sido="" />
      </section>
    )
  }

  const missing = missingFields(profile)
  return (
    <section className="space-y-6">
      <h1 className="text-xl font-bold">홈</h1>

      {!profile ? (
        <p className="rounded border bg-white p-4">
          아직 저장한 프로필이 없어요. <Link className="font-semibold text-blue-700 underline" to="/profile">프로필 입력하기</Link>
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Stat to="/benefits" label="받을 가능성이 높은 혜택" value={counts && counts.region.likely + counts.national.likely}
            sub={counts && `${profile.sido ? `${profile.sido} 지역 ${counts.region.likely}건 · ` : ''}전국 단위 ${counts.national.likely}건`} tone="text-green-700" />
          <Stat to="/benefits" label="원문 확인이 필요한 혜택" value={counts && counts.region.check + counts.national.check}
            sub={counts && `${profile.sido ? `${profile.sido} 지역 ${counts.region.check}건 · ` : ''}전국 단위 ${counts.national.check}건`} tone="text-amber-700" />
        </div>
      )}

      {profile && missing.length > 0 && (
        <div className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">
          아직 입력하지 않은 정보: <b>{missing.join(', ')}</b>. 입력할수록 더 많은 정책이 보여요.{' '}
          <Link className="underline" to="/profile">프로필 열기</Link>
        </div>
      )}

      <FestivalHighlights sido={profile?.sido ?? ''} />

      <div>
        <h2 className="mb-2 font-semibold">마감이 가까운 북마크 (14일 이내)</h2>
        {soon.length === 0 ? (
          <p className="text-sm text-slate-500">없어요. <Link className="underline" to="/bookmarks">북마크 보기</Link></p>
        ) : (
          <ul className="space-y-2">
            {soon.map((p) => {
              const d = daysUntil(p.apply_end as string)
              return (
                <li key={p.id} className="flex items-center justify-between rounded border bg-white p-3">
                  <Link to={`/policies/${encodeURIComponent(p.id)}`} className="text-blue-700">{p.title}</Link>
                  <span className="text-sm font-semibold text-red-600">{d === 0 ? '오늘 마감' : `D-${d}`}</span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}

interface Highlight { id: string; title: string; category: string | null; sido: string | null; sigungu: string | null; apply_end: string | null }

/** 로그인 전에도 보이는 최근 청년 정책 (마감 지난 것 제외). */
function YouthHighlights() {
  const [rows, setRows] = useState<Highlight[] | null>(null)
  useEffect(() => {
    const d = new Date()
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    supabase
      .from('policies')
      .select('id,title,category,sido,sigungu,apply_end')
      .eq('is_active', true).eq('is_personal', true).eq('is_youth', true)
      .or(`apply_end.is.null,apply_end.gte.${today}`)
      .order('source_updated_at', { ascending: false })
      .limit(8)
      .then(({ data }) => setRows((data as Highlight[]) ?? []))
  }, [])
  if (!rows?.length) return null
  return (
    <div className="pt-2">
      <h2 className="mb-2 font-semibold">최근 올라온 청년 정책</h2>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.id} className="rounded border bg-white p-3">
            <Link to={`/policies/${encodeURIComponent(r.id)}`} className="font-semibold text-blue-700">{r.title}</Link>
            <p className="text-xs text-slate-500">
              {r.category} · {r.sido ? `${r.sido}${r.sigungu ? ' ' + r.sigungu : ''}` : '전국'}{r.apply_end && ` · 마감 ${r.apply_end}`}
            </p>
          </li>
        ))}
      </ul>
      <Link className="mt-2 inline-block text-sm underline" to="/policies">청년 정책 더 보기</Link>
    </div>
  )
}

/** 이번 주 축제 (내 지역이 있으면 그 지역, 없으면 전국). 상설·장기 행사는 뺀다. */
function FestivalHighlights({ sido }: { sido: string }) {
  const [rows, setRows] = useState<EventLite[] | null>(null)
  const today = todayKst()
  useEffect(() => {
    supabase
      .from('events')
      .select('id,title,summary,place,sido,sigungu,start_date,end_date,host,contact,fee,age_limit,play_time,homepage,source_label,source_url')
      .eq('is_active', true).gte('end_date', today).order('start_date').limit(1000)
      .then(({ data }) => setRows(sortEvents(filterEvents((data as EventLite[]) ?? [], today, { sido, period: 'week', includeLong: false }), today).slice(0, 4)))
  }, [today, sido])
  if (!rows?.length) return null
  return (
    <div className="pt-2">
      <h2 className="mb-2 font-semibold">이번 주 축제·행사 {sido && <span className="text-sm font-normal text-slate-500">({sido})</span>}</h2>
      <ul className="space-y-2">{rows.map((e) => <EventCard key={e.id} e={e} today={today} />)}</ul>
      <Link className="mt-2 inline-block text-sm underline" to="/events">축제·행사 더 보기</Link>
    </div>
  )
}

function Stat({ to, label, value, sub, tone }: { to: string; label: string; value: number | null | undefined; sub?: string | null; tone: string }) {
  return (
    <Link to={to} className="rounded border bg-white p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`text-3xl font-bold ${tone}`}>{value ?? '…'}<span className="ml-1 text-base font-normal">건</span></p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </Link>
  )
}
