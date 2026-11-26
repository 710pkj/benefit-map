import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import BookmarkButton from '../components/BookmarkButton'
import ConditionChips from '../components/ConditionChips'
import { signInWithGoogle, useSession } from '../lib/auth'
import { useBookmarks } from '../lib/bookmarks'
import { CATEGORIES } from '../lib/categories'
import { countByStatus, evaluate, fetchCandidates, type Result } from '../lib/candidates'
import { supabase } from '../lib/supabase'
import { useProfile } from '../lib/useProfile'

type Tab = 'likely' | 'check'
const PAGE_SIZE = 30

export default function Benefits() {
  const session = useSession()
  const profile = useProfile(session)
  const bookmarks = useBookmarks(session)
  const [results, setResults] = useState<Result[] | null>(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<Tab>('likely')
  const [category, setCategory] = useState('')
  const [showExpired, setShowExpired] = useState(false)
  const [shown, setShown] = useState(PAGE_SIZE)

  useEffect(() => {
    if (!profile) return
    setResults(null)
    fetchCandidates(supabase, profile).then((c) => setResults(evaluate(profile, c))).catch((e) => setError(String(e.message ?? e)))
  }, [profile])

  const visible = useMemo(() => (results ?? []).filter((r) => showExpired || !r.expired), [results, showExpired])
  const hiddenExpired = useMemo(() => (results ?? []).filter((r) => r.expired && r.status !== 'no').length, [results])
  const counts = useMemo(() => (results ? countByStatus(visible) : null), [results, visible])
  const list = useMemo(
    () => visible.filter((r) => r.status === tab && (!category || r.policy.category === category)),
    [visible, tab, category],
  )
  useEffect(() => setShown(PAGE_SIZE), [tab, category, showExpired])

  if (session === undefined || profile === undefined) return <p>불러오는 중…</p>
  if (!session) {
    return (
      <Gate title="맞춤 혜택">
        <p className="text-slate-600">로그인하고 내 조건을 저장하면 받을 가능성이 있는 혜택을 찾아 드려요.</p>
        <button className="rounded bg-blue-600 px-4 py-2 text-white" onClick={() => signInWithGoogle('/benefits')}>Google로 로그인</button>
      </Gate>
    )
  }
  if (!profile) {
    return (
      <Gate title="맞춤 혜택">
        <p className="text-slate-600">아직 저장한 프로필이 없어요. 생년월일과 거주 지역만 넣어도 시작할 수 있어요.</p>
        <Link className="rounded bg-blue-600 px-4 py-2 text-white" to="/profile">프로필 입력하기</Link>
      </Gate>
    )
  }

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold">맞춤 혜택</h1>
      {!profile.sido && (
        <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">
          거주 지역을 입력하지 않아 <b>전국 대상 정책만</b> 보여 드려요. <Link className="underline" to="/profile">지역 입력하기</Link>
        </p>
      )}
      {error && <p className="text-red-600">{error}</p>}
      {!results && !error && <p>내 조건으로 정책을 비교하는 중…</p>}

      {counts && (
        <>
          <div className="flex gap-2">
            <TabButton active={tab === 'likely'} onClick={() => setTab('likely')}>가능성 높음 {counts.likely}</TabButton>
            <TabButton active={tab === 'check'} onClick={() => setTab('check')}>확인 필요 {counts.check}</TabButton>
          </div>
          <p className="text-xs text-slate-500">
            {tab === 'likely'
              ? '입력하신 조건과 정책의 구조화된 조건이 모두 맞는 정책이에요. 원문의 세부 기준은 신청 전에 꼭 확인하세요.'
              : '입력하지 않았거나 원문에만 적힌 조건이 있어 지금은 판단할 수 없는 정책이에요. 카드의 노란 항목을 확인해 보세요.'}
          </p>
          <select className="rounded border px-2 py-1 text-sm" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">전체 분야</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>

          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={showExpired} onChange={(e) => setShowExpired(e.target.checked)} />
            마감된 정책도 보기 (신청기한 원문에서 마감일을 읽은 정책 중 {hiddenExpired}건)
          </label>
          <p className="text-sm text-slate-500">{list.length}건</p>
          <ul className="space-y-2">
            {list.slice(0, shown).map((r) => <Card key={r.policy.id} r={r} on={bookmarks.ids.has(r.policy.id)} onToggle={() => bookmarks.toggle(r.policy.id)} />)}
          </ul>
          {shown < list.length && (
            <button className="rounded border px-4 py-2 text-sm" onClick={() => setShown((n) => n + PAGE_SIZE)}>더 보기</button>
          )}
        </>
      )}
      <p className="text-xs text-slate-500">
        최종 자격은 공식 공고와 운영기관 심사로 정해져요. 혜택모아는 받을 가능성이 있는 정책을 찾아 드리는 서비스예요.
      </p>
    </section>
  )
}

function Card({ r, on, onToggle }: { r: Result; on: boolean; onToggle: () => void }) {
  const p = r.policy
  const where = p.sido ? `${p.sido}${p.sigungu ? ' ' + p.sigungu : ''}` : '전국'
  return (
    <li className="rounded border bg-white p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link to={`/policies/${encodeURIComponent(p.id)}`} className="font-semibold text-blue-700">{p.title}</Link>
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
    <button onClick={onClick} className={`rounded-full px-4 py-1.5 text-sm ${active ? 'bg-blue-600 text-white' : 'border bg-white'}`}>
      {children}
    </button>
  )
}

function Gate({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold">{title}</h1>
      {children}
    </section>
  )
}
