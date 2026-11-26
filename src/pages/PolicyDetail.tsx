import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { codeLabel } from '../lib/conditions'
import { supabase } from '../lib/supabase'
import type { Policy } from '../lib/types'

const TEXT_FIELDS: [keyof Policy, string][] = [
  ['target_text', '지원 대상'],
  ['criteria_text', '선정 기준'],
  ['benefit_text', '지원 내용'],
  ['apply_method', '신청 방법'],
  ['apply_period_text', '신청 기한'],
  ['contact', '문의'],
]

export default function PolicyDetail() {
  const { id } = useParams()
  const [p, setP] = useState<Policy | null>(null)

  useEffect(() => {
    if (!id) return
    supabase.from('policies').select('*').eq('id', id).single().then(({ data }) => setP(data))
  }, [id])

  if (!p) return <p>불러오는 중…</p>
  return (
    <article className="space-y-4">
      <header>
        <p className="text-sm text-slate-500">{p.category} · {p.org_name}</p>
        <h1 className="text-2xl font-bold">{p.title}</h1>
        <p className="text-slate-600">{p.summary}</p>
      </header>

      {/* TODO(2단계): 내 프로필과의 조건 비교표 (match.ts judge 결과) */}
      <section className="rounded border bg-white p-3 text-sm">
        <h2 className="mb-1 font-semibold">구조화된 조건</h2>
        <p>연령: {p.min_age ?? 0}~{p.max_age ?? ''}세 {p.min_age == null && p.max_age == null && '(제한 없음)'}</p>
        <p className="text-slate-600">{p.cond.map(codeLabel).join(', ') || '없음'}</p>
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
