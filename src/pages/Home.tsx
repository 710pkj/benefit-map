import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { signInWithGoogle, useSession } from '../lib/auth'
import { countByStatus, evaluate, fetchCandidates, type Result } from '../lib/candidates'
import { daysUntil } from '../lib/match'
import { missingFields } from '../lib/profileStatus'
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

  const counts = useMemo(() => (results ? countByStatus(results.filter((r) => !r.expired)) : null), [results])

  if (session === undefined || profile === undefined) return <p>불러오는 중…</p>

  if (!session) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-bold">내 조건에 맞는 혜택을 먼저 찾아 드려요</h1>
        <p className="text-slate-600">
          생년월일·거주 지역·소득 구간 같은 조건을 입력하면, 전국 정부·지자체 혜택 중 받을 가능성이 있는 정책을 골라 보여 드려요.
        </p>
        <div className="flex gap-3">
          <button className="rounded bg-blue-600 px-4 py-2 text-white" onClick={() => signInWithGoogle('/profile')}>Google로 시작하기</button>
          <Link className="rounded border px-4 py-2" to="/policies">로그인 없이 정책 검색</Link>
        </div>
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
          <Stat to="/benefits" label="받을 가능성이 높은 혜택" value={counts?.likely} tone="text-green-700" />
          <Stat to="/benefits" label="추가 정보가 필요한 혜택" value={counts?.check} tone="text-amber-700" />
        </div>
      )}

      {profile && missing.length > 0 && (
        <div className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">
          아직 입력하지 않은 정보: <b>{missing.join(', ')}</b>. 채울수록 '확인 필요'가 줄어요.{' '}
          <Link className="underline" to="/profile">프로필 열기</Link>
        </div>
      )}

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

function Stat({ to, label, value, tone }: { to: string; label: string; value: number | undefined; tone: string }) {
  return (
    <Link to={to} className="rounded border bg-white p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`text-3xl font-bold ${tone}`}>{value ?? '…'}<span className="ml-1 text-base font-normal">건</span></p>
    </Link>
  )
}
