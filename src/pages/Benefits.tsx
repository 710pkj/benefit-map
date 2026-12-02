import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import BookmarkButton from '../components/BookmarkButton'
import ConditionChips from '../components/ConditionChips'
import { signInWithGoogle, useSession } from '../lib/auth'
import { useBookmarks } from '../lib/bookmarks'
import { CATEGORIES } from '../lib/categories'
import { countByScope, countByStatus, evaluate, fetchCandidates, scopeOf, type Result, type Scope } from '../lib/candidates'
import { defaultYouthOnly } from '../lib/profileStatus'
import { supabase } from '../lib/supabase'
import { useProfile } from '../lib/useProfile'
import { usePersistentState } from '../lib/persist'

type Tab = 'likely' | 'check'
const PAGE_SIZE = 30

export default function Benefits() {
  const session = useSession()
  const profile = useProfile(session)
  const bookmarks = useBookmarks(session)
  const [results, setResults] = useState<Result[] | null>(null)
  const [error, setError] = useState('')
  const [tab, setTab] = usePersistentState<Tab>('benefits.tab', 'likely')
  const [category, setCategory] = usePersistentState('benefits.category', '')
  const [showExpired, setShowExpired] = usePersistentState('benefits.showExpired', false)
  const [youthChoice, setYouthChoice] = usePersistentState<boolean | null>('benefits.youthChoice', null) // null = 기본값을 따른다
  const [scopeChoice, setScopeChoice] = usePersistentState<Scope | null>('benefits.scopeChoice', null)
  const [shown, setShown] = useState(PAGE_SIZE)

  useEffect(() => {
    if (!profile) return
    setResults(null)
    fetchCandidates(supabase, profile).then((c) => setResults(evaluate(profile, c))).catch((e) => setError(String(e.message ?? e)))
  }, [profile])

  // 기본값은 청년 정책만. 생년월일을 입력했고 청년 나이대(만 19~39세)가 아니면 기본을 끈다.
  const youthDefault = defaultYouthOnly(profile?.birth_date)
  const youthOnly = youthChoice ?? youthDefault
  // 내 지역에서만 지원하는 정책과 전국 단위 정책은 따로 본다. 기본은 내 지역(지역을 입력하지 않았으면 전국).
  const scope: Scope = scopeChoice ?? (profile?.sido ? 'region' : 'national')

  const visible = useMemo(
    () => (results ?? []).filter((r) => (showExpired || !r.expired) && (!youthOnly || r.policy.is_youth)),
    [results, showExpired, youthOnly],
  )
  const hiddenExpired = useMemo(
    () => (results ?? []).filter((r) => r.expired && (r.status === 'likely' || r.status === 'check') && (!youthOnly || r.policy.is_youth)).length,
    [results, youthOnly],
  )
  const scoped = useMemo(() => visible.filter((r) => scopeOf(r.policy) === scope), [visible, scope])
  const scopeCounts = useMemo(
    () => countByScope(visible.filter((r) => r.status === 'likely' || r.status === 'check')),
    [visible],
  )
  const counts = useMemo(() => (results ? countByStatus(scoped) : null), [results, scoped])
  // 입력하지 않은 정보 때문에 숨겨진 정책: 어떤 정보를 입력하면 몇 건이 보이는지
  const missingHints = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of scoped) {
      if (r.status !== 'missing') continue
      for (const label of new Set(r.checks.filter((c) => c.result === 'missing').map((c) => c.label))) m.set(label, (m.get(label) ?? 0) + 1)
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [scoped])
  const list = useMemo(
    () => scoped.filter((r) => r.status === tab && (!category || r.policy.category === category)),
    [scoped, tab, category],
  )
  useEffect(() => setShown(PAGE_SIZE), [tab, category, showExpired, youthOnly, scope])

  if (session === undefined || profile === undefined) return <p>불러오는 중…</p>
  if (!session) {
    return (
      <Gate title="맞춤 혜택">
        <p className="text-slate-600">로그인하고 내 조건을 저장하면 받을 가능성이 있는 혜택을 찾아 드려요.</p>
        <button className="btn-primary" onClick={() => signInWithGoogle('/benefits')}>Google로 로그인</button>
      </Gate>
    )
  }
  if (!profile) {
    return (
      <Gate title="맞춤 혜택">
        <p className="text-slate-600">아직 저장한 프로필이 없어요. 생년월일과 거주 지역만 넣어도 시작할 수 있어요.</p>
        <Link className="btn-primary" to="/profile">프로필 입력하기</Link>
      </Gate>
    )
  }

  return (
    <section className="space-y-4">
      <h1 className="page-title">맞춤 혜택</h1>
      {!profile.sido && (
        <p className="rounded-xl border border-accent-400/50 bg-accent-100/60 p-3 text-sm">
          거주 지역을 입력하지 않아 <b>전국 단위 정책만</b> 보여 드려요. <Link className="underline" to="/profile">지역 입력하기</Link>
        </p>
      )}
      {error && <p className="text-red-600">{error}</p>}
      {!results && !error && <p>내 조건으로 정책을 비교하는 중…</p>}

      {counts && (
        <>
          <div className="flex gap-2">
            {profile.sido && (
              <TabButton active={scope === 'region'} onClick={() => setScopeChoice('region')}>
                {profile.sido} 지역 정책 {scopeCounts.region}
              </TabButton>
            )}
            <TabButton active={scope === 'national'} onClick={() => setScopeChoice('national')}>전국 단위 정책 {scopeCounts.national}</TabButton>
          </div>
          <div className="flex gap-2">
            <TabButton active={tab === 'likely'} onClick={() => setTab('likely')}>가능성 높음 {counts.likely}</TabButton>
            <TabButton active={tab === 'check'} onClick={() => setTab('check')}>확인 필요 {counts.check}</TabButton>
          </div>
          <p className="text-xs text-slate-500">
            {tab === 'likely'
              ? '입력하신 조건과 정책의 구조화된 조건이 모두 맞는 정책이에요. 원문의 세부 기준은 신청 전에 꼭 확인하세요.'
              : '입력하신 정보로는 판단할 수 없고 원문에만 적힌 조건(소득·재산 기준, 특정 대상 등)이 있는 정책이에요. 카드의 노란 항목을 확인해 보세요.'}
          </p>
          {counts.missing > 0 && (
            <p className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600">
              아직 입력하지 않은 정보가 필요한 정책 {counts.missing}건은 숨겨 두었어요 (
              {missingHints.slice(0, 3).map(([label, n]) => `${label} ${n}건`).join(' · ')}
              ). <Link className="underline" to="/profile">프로필에 입력</Link>하면 보여 드려요.
            </p>
          )}
          <select className="field py-1.5 text-sm" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">전체 분야</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>

          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={youthOnly} onChange={(e) => setYouthChoice(e.target.checked)} />
            청년 정책만 보기 {youthChoice === null && youthDefault && '(기본)'}
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={showExpired} onChange={(e) => setShowExpired(e.target.checked)} />
            마감된 정책도 보기 (신청기한 원문에서 마감일을 읽은 정책 중 {hiddenExpired}건)
          </label>
          <p className="text-sm text-slate-500">{list.length}건</p>
          <ul className="space-y-2">
            {list.slice(0, shown).map((r) => <Card key={r.policy.id} r={r} on={bookmarks.ids.has(r.policy.id)} onToggle={() => bookmarks.toggle(r.policy.id)} />)}
          </ul>
          {shown < list.length && (
            <button className="btn-ghost text-sm" onClick={() => setShown((n) => n + PAGE_SIZE)}>더 보기</button>
          )}
        </>
      )}
      <p className="text-xs text-slate-500">
        최종 자격은 공식 공고와 운영기관 심사로 정해져요. 유스핏은 받을 가능성이 있는 정책을 찾아 드리는 서비스예요.
      </p>
    </section>
  )
}

function Card({ r, on, onToggle }: { r: Result; on: boolean; onToggle: () => void }) {
  const p = r.policy
  const where = p.sido ? `${p.sido}${p.sigungu ? ' ' + p.sigungu : ''}` : '전국'
  return (
    <li className="card card-hover p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link to={`/policies/${encodeURIComponent(p.id)}`} className="font-semibold text-ink hover:text-brand-700">{p.title}</Link>
          <p className="mt-0.5 text-xs text-slate-500">
            {p.category} · {where}{p.apply_end && ` · 마감 ${p.apply_end}${r.expired ? ' (지남)' : ''}`}
          </p>
        </div>
        <BookmarkButton on={on} onClick={onToggle} />
      </div>
      <div className="mt-2">
        <ConditionChips checks={r.checks} />
      </div>
    </li>
  )
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`rounded-full px-4 py-1.5 text-sm ${active ? 'bg-ink text-white' : 'border border-slate-300 bg-white hover:border-brand-500'}`}>
      {children}
    </button>
  )
}

function Gate({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h1 className="page-title">{title}</h1>
      {children}
    </section>
  )
}
