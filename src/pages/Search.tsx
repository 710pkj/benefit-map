import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CATEGORIES } from '../lib/categories'
import { SIDO } from '../lib/gov24'
import { supabase } from '../lib/supabase'

const NATIONAL = '__national'

interface Row {
  id: string
  title: string
  summary: string | null
  category: string | null
  org_name: string | null
  sido: string | null
  sigungu: string | null
  apply_period_text: string | null
}

export default function Search() {
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [sido, setSido] = useState('')
  const [youthOnly, setYouthOnly] = useState(true) // 기본값은 청년 정책
  const [rows, setRows] = useState<Row[]>([])
  const [count, setCount] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const t = setTimeout(async () => {
      setLoading(true)
      let query = supabase
        .from('policies')
        .select('id,title,summary,category,org_name,sido,sigungu,apply_period_text', { count: 'exact' })
        .eq('is_active', true)
        .eq('is_personal', true)
        .order('source_updated_at', { ascending: false })
        .limit(30)
      if (youthOnly) query = query.eq('is_youth', true)
      if (q.trim()) query = query.ilike('title', `%${q.trim()}%`)
      if (category) query = query.eq('category', category)
      // 지역을 고르면 그 지역에서만 지원하는 정책만, '전국 단위 정책'은 따로 본다 (둘을 섞지 않는다)
      if (sido === NATIONAL) query = query.is('sido', null)
      else if (sido) query = query.eq('sido', sido)
      const { data, count, error } = await query
      if (!error) {
        setRows(data ?? [])
        setCount(count)
      }
      setLoading(false)
    }, 250)
    return () => clearTimeout(t)
  }, [q, category, sido, youthOnly])

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold">정책 검색</h1>
      <div className="flex flex-wrap gap-2">
        <input
          className="min-w-48 flex-1 rounded border px-3 py-2"
          placeholder="정책 이름으로 검색"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select className="rounded border px-2" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">전체 분야</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="rounded border px-2" value={sido} onChange={(e) => setSido(e.target.value)}>
          <option value="">전체 (지역+전국)</option>
          <option value={NATIONAL}>전국 단위 정책</option>
          {SIDO.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={youthOnly} onChange={(e) => setYouthOnly(e.target.checked)} />
        청년 정책만 보기 (기본)
      </label>
      <p className="text-sm text-slate-500">{loading ? '불러오는 중…' : count != null ? `${count.toLocaleString()}건 (상위 30건 표시)` : ''}</p>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.id} className="rounded border bg-white p-3">
            <Link to={`/policies/${encodeURIComponent(r.id)}`} className="font-semibold text-blue-700">{r.title}</Link>
            <p className="text-sm text-slate-600">{r.summary}</p>
            <p className="mt-1 text-xs text-slate-500">
              {[r.category, ...(r.org_name && r.org_name !== [r.sido, r.sigungu].filter(Boolean).join(' ') ? [r.org_name] : []), r.sido ? [r.sido, r.sigungu].filter(Boolean).join(' ') : '전국'].join(' · ')}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
