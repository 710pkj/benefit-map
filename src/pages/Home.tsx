import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import EventCard from '../components/EventCard'
import Icon from '../components/Icon'
import { signInWithGoogle, useSession } from '../lib/auth'
import { countByStatus, evaluate, fetchCandidates, scopeOf, type Result } from '../lib/candidates'
import { filterEvents, sortEvents, todayKst, type EventLite } from '../lib/events'
import { daysUntil } from '../lib/match'
import { defaultYouthOnly, missingFields } from '../lib/profileStatus'
import { supabase } from '../lib/supabase'
import { useProfile } from '../lib/useProfile'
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

  if (session === undefined || profile === undefined) return <p className="text-slate-500">불러오는 중…</p>

  if (!session) {
    return (
      <div className="space-y-16">
        <Hero />
        <TrustRow />
        <Features />
        <YouthHighlights />
        <FestivalHighlights sido="" />
        <Steps />
        <CtaBand />
      </div>
    )
  }

  const missing = missingFields(profile)
  return (
    <div className="space-y-10">
      <section className="overflow-hidden rounded-3xl bg-ink px-6 py-8 text-white sm:px-10">
        <p className="text-sm text-brand-200">{profile?.sido ? `${profile.sido}${profile.sigungu ? ' ' + profile.sigungu : ''} 기준` : '내 조건 기준'}</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          오늘 받을 수 있는 혜택을 <span className="text-accent-400">확인해 보세요</span>
        </h1>
        {!profile ? (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <p className="text-slate-300">아직 저장한 프로필이 없어요. 생년월일과 거주 지역만 넣어도 시작할 수 있어요.</p>
            <Link className="btn-primary bg-accent-400 text-ink hover:bg-accent-100" to="/profile">프로필 입력하기 <Icon name="arrow" className="h-4 w-4" /></Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Stat to="/benefits" label="받을 가능성이 높은 혜택" value={counts && counts.region.likely + counts.national.likely}
              sub={counts && `${profile.sido ? `${profile.sido} 지역 ${counts.region.likely}건 · ` : ''}전국 단위 ${counts.national.likely}건`} tone="text-brand-200" />
            <Stat to="/benefits" label="원문 확인이 필요한 혜택" value={counts && counts.region.check + counts.national.check}
              sub={counts && `${profile.sido ? `${profile.sido} 지역 ${counts.region.check}건 · ` : ''}전국 단위 ${counts.national.check}건`} tone="text-accent-400" />
          </div>
        )}
      </section>

      {profile && missing.length > 0 && (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-accent-400/50 bg-accent-100/60 p-4 text-sm">
          <p>아직 입력하지 않은 정보: <b>{missing.join(', ')}</b>. 입력할수록 더 많은 정책이 보여요.</p>
          <Link className="link" to="/profile">프로필 열기 →</Link>
        </div>
      )}

      <FestivalHighlights sido={profile?.sido ?? ''} />

      <section>
        <SectionHead title="마감이 가까운 북마크" sub="14일 이내" to="/bookmarks" more="북마크 보기" />
        {soon.length === 0 ? (
          <p className="card p-5 text-sm text-slate-500">마감이 가까운 북마크가 없어요. 맞춤 혜택에서 ☆를 눌러 저장해 보세요.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {soon.map((p) => {
              const d = daysUntil(p.apply_end as string)
              return (
                <li key={p.id} className="card card-hover flex items-center justify-between gap-3 p-4">
                  <Link to={`/policies/${encodeURIComponent(p.id)}`} className="font-semibold text-ink hover:text-brand-700">{p.title}</Link>
                  <span className="shrink-0 rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-600">{d === 0 ? '오늘 마감' : `D-${d}`}</span>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

// ── 로그인 전 첫 화면 ────────────────────────────────────────────────────────
function useLiveCounts() {
  const [c, setC] = useState<{ youth: number | null; events: number | null }>({ youth: null, events: null })
  useEffect(() => {
    const today = todayKst()
    Promise.all([
      supabase.from('policies').select('id', { count: 'exact', head: true }).eq('is_active', true).eq('is_personal', true).eq('is_youth', true),
      supabase.from('events').select('id', { count: 'exact', head: true }).eq('is_active', true).gte('end_date', today),
    ]).then(([p, e]) => setC({ youth: p.count, events: e.count }))
  }, [])
  return c
}

function Hero() {
  const { youth, events } = useLiveCounts()
  const fmt = (n: number | null) => (n == null ? '…' : n.toLocaleString())
  return (
    <section className="grid items-center gap-10 pt-4 md:grid-cols-[1.15fr_1fr]">
      <div>
        <span className="eyebrow"><Icon name="checks" className="h-3.5 w-3.5" /> 청년 맞춤 혜택 찾기</span>
        <h1 className="mt-4 text-4xl font-black leading-[1.15] tracking-tight text-ink sm:text-5xl">
          흩어진 청년 혜택,
          <br />
          <span className="relative whitespace-nowrap text-brand-700">
            내 조건에 맞게
            <span className="absolute inset-x-0 bottom-1 -z-10 h-3 rounded bg-accent-400/40" />
          </span>{' '}
          한 번에
        </h1>
        <p className="mt-5 max-w-md text-slate-600">
          생년월일·거주 지역·소득 구간을 입력하면 전국 정부·지자체 혜택 중 내가 받을 가능성이 있는 정책을 이유와 함께 골라 드려요.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <button className="btn-primary" onClick={() => signInWithGoogle('/profile')}>
            Google로 시작하기 <Icon name="arrow" className="h-4 w-4" />
          </button>
          <Link className="btn-ghost" to="/policies"><Icon name="search" className="h-4 w-4" /> 로그인 없이 검색</Link>
        </div>
        <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-slate-200 pt-6">
          {[
            [fmt(youth), '청년 정책'],
            [fmt(events), '진행·예정 축제'],
            ['매일', '새벽 자동 갱신'],
          ].map(([n, l]) => (
            <div key={l}>
              <dt className="text-2xl font-extrabold text-ink">{n}</dt>
              <dd className="mt-0.5 text-xs text-slate-500">{l}</dd>
            </div>
          ))}
        </dl>
      </div>
      <PreviewMock />
    </section>
  )
}

/** 실제 결과 카드 모양을 본뜬 미리보기 (그림 대신 화면 요소로 그린다) */
function PreviewMock() {
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-sm">
      <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-br from-brand-100 via-white to-accent-100" />
      <div className="card space-y-3 p-5 shadow-[0_24px_48px_-24px_rgba(20,33,61,0.35)]">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold text-ink">맞춤 혜택</p>
          <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">가능성 높음</span>
        </div>
        {[
          ['청년 면접정장 무료대여', ['✓ 지역', '✓ 연령 19~39세', '✓ 구직자']],
          ['청년 월세 지원', ['✓ 연령', '✓ 무주택', '? 소득 확인']],
          ['청년 자격증 응시료 지원', ['✓ 지역', '✓ 연령']],
        ].map(([title, chips], i) => (
          <div key={i} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
            <p className="text-sm font-semibold text-ink">{title as string}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(chips as string[]).map((c) => (
                <span key={c} className={`rounded-md px-1.5 py-0.5 text-[11px] ${c.startsWith('?') ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'}`}>{c}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="card absolute -bottom-5 -left-6 flex items-center gap-2 px-3 py-2 text-xs font-semibold">
        <Icon name="calendar" className="h-4 w-4 text-accent-600" /> 이번 주 축제도 함께
      </div>
    </div>
  )
}

function TrustRow() {
  const items = [
    ['search', '로그인 없이 검색', '정책·축제는 누구나'],
    ['refresh', '매일 자동 업데이트', '새벽 3시 공공데이터 동기화'],
    ['shield', '개인정보 최소 수집', '주민번호·소득 금액 안 받음'],
    ['link', '공식 원문 연결', '정부24·기관 원문으로 바로'],
  ]
  return (
    <section className="card grid gap-6 p-6 sm:grid-cols-2 lg:grid-cols-4">
      {items.map(([icon, title, sub]) => (
        <div key={title} className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name={icon} /></span>
          <div>
            <p className="font-bold text-ink">{title}</p>
            <p className="text-xs text-slate-500">{sub}</p>
          </div>
        </div>
      ))}
    </section>
  )
}

function Features() {
  const items = [
    ['checks', '내 조건으로 판정', '연령·지역·소득 구간·특성을 비교해 ‘가능성 높음 / 확인 필요’로 나눠요. 왜 맞는지 근거도 함께 보여 줘요.', '/benefits'],
    ['pin', '내 지역 정책은 따로', '울산을 고르면 울산에서만 지원하는 정책만. 전국 단위 정책은 따로 모아 헷갈리지 않아요.', '/policies'],
    ['calendar', '축제·행사도 한눈에', '한국관광공사 자료로 이번 주·이번 달 우리 지역 축제를 보여 줘요. 저장해 두고 일정을 챙기세요.', '/events'],
  ]
  return (
    <section>
      <div className="mx-auto max-w-xl text-center">
        <p className="eyebrow">유스핏이 하는 일</p>
        <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">사이트를 돌아다니지 않아도 돼요</h2>
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {items.map(([icon, title, body, to]) => (
          <Link key={title} to={to} className="card card-hover group p-6">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-ink text-white transition group-hover:bg-brand-700"><Icon name={icon} /></span>
            <h3 className="mt-4 text-lg font-bold text-ink">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{body}</p>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-700">바로 가기 <Icon name="arrow" className="h-4 w-4" /></span>
          </Link>
        ))}
      </div>
    </section>
  )
}

function Steps() {
  const steps = [
    ['01', 'Google로 로그인', '버튼 한 번이면 끝. 따로 가입 절차가 없어요.'],
    ['02', '내 조건 입력', '생년월일·지역만 넣어도 시작돼요. 입력할수록 정확해져요.'],
    ['03', '맞춤 혜택 확인', '가능성 높은 혜택을 저장하고 마감일을 챙겨요.'],
  ]
  return (
    <section>
      <div className="mx-auto max-w-xl text-center">
        <p className="eyebrow">이렇게 써요</p>
        <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">3단계면 충분해요</h2>
      </div>
      <ol className="mt-8 grid gap-4 md:grid-cols-3">
        {steps.map(([n, title, body]) => (
          <li key={n} className="card p-6">
            <span className="text-3xl font-black text-accent-400">{n}</span>
            <h3 className="mt-2 text-lg font-bold text-ink">{title}</h3>
            <p className="mt-1 text-sm text-slate-600">{body}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

function CtaBand() {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-ink px-6 py-10 text-center text-white sm:px-12">
      <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-600/40 blur-2xl" aria-hidden="true" />
      <div className="absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-accent-400/25 blur-2xl" aria-hidden="true" />
      <h2 className="relative text-2xl font-extrabold tracking-tight sm:text-3xl">놓치고 있던 혜택, 지금 확인해 보세요</h2>
      <p className="relative mt-2 text-slate-300">최종 자격은 공식 공고와 운영기관 심사로 정해져요. 유스핏은 찾는 일을 대신해 드려요.</p>
      <div className="relative mt-6 flex flex-wrap justify-center gap-3">
        <button className="btn-primary bg-accent-400 text-ink hover:bg-accent-100" onClick={() => signInWithGoogle('/profile')}>Google로 시작하기</button>
        <Link className="btn-ghost border-white/30 bg-transparent text-white hover:border-white hover:text-white" to="/events">축제·행사 둘러보기</Link>
      </div>
    </section>
  )
}

// ── 공통 섹션 ─────────────────────────────────────────────────────────────────
function SectionHead({ title, sub, to, more }: { title: string; sub?: string; to: string; more: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <h2 className="section-title">
        {title} {sub && <span className="text-sm font-normal text-slate-500">{sub}</span>}
      </h2>
      <Link className="link shrink-0 text-sm" to={to}>{more} →</Link>
    </div>
  )
}

interface Highlight { id: string; title: string; category: string | null; sido: string | null; sigungu: string | null; apply_end: string | null }

/** 로그인 전에도 보이는 최근 청년 정책 (마감 지난 것 제외). */
function YouthHighlights() {
  const [rows, setRows] = useState<Highlight[] | null>(null)
  useEffect(() => {
    supabase
      .from('policies')
      .select('id,title,category,sido,sigungu,apply_end')
      .eq('is_active', true).eq('is_personal', true).eq('is_youth', true)
      .or(`apply_end.is.null,apply_end.gte.${todayKst()}`)
      .order('source_updated_at', { ascending: false })
      .limit(6)
      .then(({ data }) => setRows((data as Highlight[]) ?? []))
  }, [])
  if (!rows?.length) return null
  return (
    <section>
      <SectionHead title="최근 올라온 청년 정책" to="/policies" more="청년 정책 더 보기" />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((r) => (
          <li key={r.id}>
            <Link to={`/policies/${encodeURIComponent(r.id)}`} className="card card-hover flex h-full flex-col p-4">
              {r.category && <span className="w-fit rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">{r.category}</span>}
              <p className="mt-2 line-clamp-2 font-semibold text-ink">{r.title}</p>
              <p className="mt-auto pt-3 text-xs text-slate-500">
                {r.sido ? `${r.sido}${r.sigungu ? ' ' + r.sigungu : ''}` : '전국'}{r.apply_end && ` · 마감 ${r.apply_end}`}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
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
    <section>
      <SectionHead title="이번 주 축제·행사" sub={sido ? `(${sido})` : undefined} to="/events" more="축제·행사 더 보기" />
      <ul className="grid gap-3 sm:grid-cols-2">{rows.map((e) => <EventCard key={e.id} e={e} today={today} />)}</ul>
    </section>
  )
}

function Stat({ to, label, value, sub, tone }: { to: string; label: string; value: number | null | undefined; sub?: string | null; tone: string }) {
  return (
    <Link to={to} className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/10 transition hover:bg-white/15">
      <p className="text-sm text-slate-300">{label}</p>
      <p className={`mt-1 text-4xl font-black ${tone}`}>{value ?? '…'}<span className="ml-1 text-base font-semibold text-white">건</span></p>
      {sub && <p className="mt-1 text-xs text-slate-400">{sub}</p>}
    </Link>
  )
}
