import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import BookmarkButton from '../components/BookmarkButton'
import ConditionChips from '../components/ConditionChips'
import { signInWithGoogle, useSession } from '../lib/auth'
import { useBookmarks } from '../lib/bookmarks'
import { describeConditions } from '../lib/conditions'
import { isExpired, judge, type Status } from '../lib/match'
import { supabase } from '../lib/supabase'
import type { Policy } from '../lib/types'
import { useProfile } from '../lib/useProfile'

const TEXT_FIELDS: [keyof Policy, string][] = [
  ['target_text', '지원 대상'],
  ['criteria_text', '선정 기준'],
  ['benefit_text', '지원 내용'],
  ['apply_method', '신청 방법'],
  ['apply_period_text', '신청 기한'],
  ['contact', '문의'],
]

const STATUS_LABEL: Record<Status, { text: string; cls: string }> = {
  likely: { text: '가능성 높음', cls: 'bg-green-100 text-green-800' },
  check: { text: '확인 필요', cls: 'bg-amber-100 text-amber-800' },
  missing: { text: '정보 입력 필요', cls: 'bg-slate-100 text-slate-700' },
  no: { text: '해당 없음', cls: 'bg-red-100 text-red-800' },
}

export default function PolicyDetail() {
  const { id } = useParams()
  const session = useSession()
  const profile = useProfile(session)
  const bookmarks = useBookmarks(session)
  const [p, setP] = useState<Policy | null>(null)

  useEffect(() => {
    if (!id) return
    supabase.from('policies').select('*').eq('id', id).single().then(({ data }) => setP(data))
  }, [id])

  const verdict = useMemo(() => (p && profile ? judge(profile, p) : null), [p, profile])

  if (!p) return <p>불러오는 중…</p>
  return (
    <article className="space-y-4">
      <header>
        <p className="text-sm text-slate-500">{p.category} · {p.org_name}</p>
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-2xl font-bold">{p.title}</h1>
          {session && <BookmarkButton on={bookmarks.ids.has(p.id)} onClick={() => bookmarks.toggle(p.id)} />}
        </div>
        <p className="text-slate-600">{p.summary}</p>
        {isExpired(p.apply_end) && <p className="mt-1 text-sm text-red-600">신청기한 원문의 마감일({p.apply_end})이 지났어요. 다음 모집이 있는지 원문을 확인하세요.</p>}
      </header>

      <section className="space-y-2 rounded border bg-white p-3">
        <h2 className="font-semibold">내 조건과 비교</h2>
        {session === undefined || profile === undefined ? (
          <p className="text-sm text-slate-500">불러오는 중…</p>
        ) : !session ? (
          <p className="text-sm text-slate-600">
            <button className="underline" onClick={() => signInWithGoogle(`/policies/${encodeURIComponent(p.id)}`)}>로그인</button>하면 내 조건과 비교해 드려요.
          </p>
        ) : !profile ? (
          <p className="text-sm text-slate-600"><Link className="underline" to="/profile">프로필을 입력</Link>하면 내 조건과 비교해 드려요.</p>
        ) : (
          verdict && (
            <>
              <span className={`inline-block rounded px-2 py-0.5 text-sm font-semibold ${STATUS_LABEL[verdict.status].cls}`}>
                {STATUS_LABEL[verdict.status].text}
              </span>
              <ConditionChips checks={verdict.checks} />
              <p className="text-xs text-slate-500">✓ 내 정보와 맞음 · – 내가 입력하지 않아 판단 못 함(입력하면 비교돼요) · ? 원문에만 있어 직접 확인 필요 · ✗ 맞지 않음</p>
            </>
          )
        )}
      </section>

      <section className="rounded border bg-white p-3 text-sm">
        <h2 className="mb-1 font-semibold">정책의 구조화된 조건</h2>
        <p>
          <span className="inline-block w-20 text-slate-500">연령</span>
          {p.min_age == null && p.max_age == null ? '지정 없음' : `만 ${p.min_age ?? 0}세 ~ ${p.max_age != null ? p.max_age + '세' : ''}`}
        </p>
        {describeConditions(p.cond).map((d) => (
          <p key={d.label} className={d.restricted ? '' : 'text-slate-400'}>
            <span className="inline-block w-20 text-slate-500">{d.label}</span>
            {d.text}
          </p>
        ))}
        <p className="mt-1 text-xs text-slate-500">'지정 없음'은 이 정보가 구조화되어 있지 않다는 뜻이에요. 실제 기준은 아래 원문을 확인하세요.</p>
      </section>

      {TEXT_FIELDS.map(([k, label]) =>
        p[k] ? (
          <section key={k}>
            <h2 className="font-semibold">{label}</h2>
            <p className="whitespace-pre-line text-sm text-slate-700">{String(p[k])}</p>
          </section>
        ) : null,
      )}

      <div className="flex gap-3">
        {p.apply_url && <a className="rounded bg-blue-600 px-4 py-2 text-white" href={p.apply_url} target="_blank" rel="noreferrer">온라인 신청</a>}
        {p.detail_url && <a className="rounded border px-4 py-2" href={p.detail_url} target="_blank" rel="noreferrer">정부 원문 보기</a>}
      </div>
      <p className="text-xs text-slate-500">최종 자격은 공식 공고와 운영기관 심사로 정해집니다.</p>
    </article>
  )
}
