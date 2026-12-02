import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CATEGORIES } from '../lib/categories'
import { SIDO } from '../lib/gov24'
import { pageList, totalPages } from '../lib/pagination'
import { usePersistentState } from '../lib/persist'
import { supabase } from '../lib/supabase'

const NATIONAL = '__national'
const PAGE_SIZE = 30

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
  const [q, setQ] = usePersistentState('search.q', '')
  const [category, setCategory] = usePersistentState('search.category', '')
  const [sido, setSido] = usePersistentState('search.sido', '')
  const [youthOnly, setYouthOnly] = usePersistentState('search.youthOnly', true) // 기본값은 청년 정책
  const [rows, setRows] = useState<Row[]>([])
  const [count, setCount] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  // 페이지 번호는 주소(?page=)에 둔다: 상세 화면에서 뒤로 오면 보던 페이지가 그대로
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const setPage = (n: number) => {
    const next = new URLSearchParams(params)
    if (n <= 1) next.delete('page')
    else next.set('page', String(n))
    setParams(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  // 검색 조건을 바꾸면 1페이지로
  const resetPage = () => {
    if (!params.has('page')) return
    const next = new URLSearchParams(params)
    next.delete('page')
    setParams(next, { replace: true })
  }

  useEffect(() => {
    const t = setTimeout(async () => {
      setLoading(true)
      let query = supabase
        .from('policies')
        .select('id,title,summary,category,org_name,sido,sigungu,apply_period_text', { count: 'exact' })
        .eq('is_active', true)
        .eq('is_personal', true)
        .order('source_updated_at', { ascending: false })
        .order('id') // 같은 시각끼리도 순서를 고정해 페이지가 겹치지 않게
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)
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
  }, [q, category, sido, youthOnly, page])

  const pages = count != null ? totalPages(count, PAGE_SIZE) : 1

  return (
    <section className="space-y-4">
      <h1 className="page-title">정책 검색</h1>
      <div className="flex flex-wrap gap-2">
        <input
          className="min-w-48 flex-1 field"
          placeholder="정책 이름으로 검색"
          value={q}
          onChange={(e) => { setQ(e.target.value); resetPage() }}
        />
        <select className="field" value={category} onChange={(e) => { setCategory(e.target.value); resetPage() }}>
          <option value="">전체 분야</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="field" value={sido} onChange={(e) => { setSido(e.target.value); resetPage() }}>
          <option value="">전체 (지역+전국)</option>
          <option value={NATIONAL}>전국 단위 정책</option>
          {SIDO.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={youthOnly} onChange={(e) => { setYouthOnly(e.target.checked); resetPage() }} />
        청년 정책만 보기 (기본)
      </label>
      <p className="text-sm text-slate-500">{loading ? '불러오는 중…' : count != null ? `${count.toLocaleString()}건 · ${page} / ${pages}쪽` : ''}</p>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.id} className="card card-hover p-4">
            <Link to={`/policies/${encodeURIComponent(r.id)}`} className="font-semibold text-ink hover:text-brand-700">{r.title}</Link>
            <p className="text-sm text-slate-600">{r.summary}</p>
            <p className="mt-1 text-xs text-slate-500">
              {[r.category, ...(r.org_name && r.org_name !== [r.sido, r.sigungu].filter(Boolean).join(' ') ? [r.org_name] : []), r.sido ? [r.sido, r.sigungu].filter(Boolean).join(' ') : '전국'].join(' · ')}
            </p>
          </li>
        ))}
      </ul>
      {count === 0 && !loading && <p className="card p-5 text-sm text-slate-500">조건에 맞는 정책이 없어요. 검색어나 필터를 바꿔 보세요.</p>}
      {pages > 1 && <Pager page={page} pages={pages} onChange={setPage} />}
    </section>
  )
}

function Pager({ page, pages, onChange }: { page: number; pages: number; onChange: (n: number) => void }) {
  const btn = 'grid h-9 min-w-9 place-items-center rounded-lg px-2 text-sm transition'
  return (
    <nav className="flex flex-wrap items-center justify-center gap-1 pt-2" aria-label="페이지">
      <button className={`${btn} border border-slate-300 bg-white disabled:opacity-40`} disabled={page <= 1} onClick={() => onChange(page - 1)}>
        ‹ 이전
      </button>
      {pageList(page, pages).map((p, i) =>
        p === '…' ? (
          <span key={`gap${i}`} className="px-1 text-slate-400">…</span>
        ) : (
          <button
            key={p}
            aria-current={p === page ? 'page' : undefined}
            className={`${btn} ${p === page ? 'bg-ink font-bold text-white' : 'border border-slate-300 bg-white hover:border-brand-500'}`}
            onClick={() => onChange(p)}
          >
            {p}
          </button>
        ),
      )}
      <button className={`${btn} border border-slate-300 bg-white disabled:opacity-40`} disabled={page >= pages} onClick={() => onChange(page + 1)}>
        다음 ›
      </button>
    </nav>
  )
}
