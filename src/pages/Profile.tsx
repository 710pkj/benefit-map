import type { Session } from '@supabase/supabase-js'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { deleteAccount, signInWithGoogle, signOut, useSession } from '../lib/auth'
import { CATEGORIES } from '../lib/categories'
import { GROUPS, selectableCodes, type CodeGroup } from '../lib/conditions'
import { SIDO } from '../lib/gov24'
import { incomeCode, MEDIAN_INCOME_YEAR } from '../lib/income'
import { clearStored, readStored, writeStored } from '../lib/persist'
import { supabase } from '../lib/supabase'
import type { Profile as ProfileData } from '../lib/types'

const group = (key: string) => GROUPS.find((g) => g.key === key) as CodeGroup

const EMPTY: ProfileData = {
  birth_date: null, sido: null, sigungu: null, gender_code: null, income_code: null,
  personal_codes: null, household_codes: null, interests: null,
}

export default function Profile() {
  const session = useSession()
  if (session === undefined) return <p>확인 중…</p>
  if (!session) {
    return (
      <section className="space-y-4">
        <h1 className="page-title">내 프로필</h1>
        <p className="text-slate-600">조건을 저장하고 맞춤 혜택을 보려면 로그인하세요.</p>
        <button className="btn-primary" onClick={() => signInWithGoogle()}>
          Google로 로그인
        </button>
      </section>
    )
  }
  return <ProfileForm session={session} />
}

function ProfileForm({ session }: { session: Session }) {
  const [p, setP] = useState<ProfileData>(EMPTY)
  const [agreedAt, setAgreedAt] = useState<string | null>(null)
  const [agree, setAgree] = useState(false)
  const [sigungus, setSigungus] = useState<string[]>([])
  const [householdSize, setHouseholdSize] = useState('')
  const [incomeManwon, setIncomeManwon] = useState('')
  const [msg, setMsg] = useState('')
  const set = (patch: Partial<ProfileData>) => { setMsg(''); setP((prev) => ({ ...prev, ...patch })) }

  // 저장 전 입력은 이 브라우저에 임시 보관했다가 다시 들어오면 되살린다 (소득 금액은 보관하지 않음)
  const draftKey = `profile.draft.${session.user.id}`
  const [saved, setSaved] = useState<ProfileData | null>(null) // DB에 저장된 값 (불러오기 전 null)
  const [restored, setRestored] = useState(false)
  const pick = (x: ProfileData): ProfileData => ({
    birth_date: x.birth_date, sido: x.sido, sigungu: x.sigungu, gender_code: x.gender_code, income_code: x.income_code,
    personal_codes: x.personal_codes, household_codes: x.household_codes, interests: x.interests,
  })
  const dirty = saved !== null && JSON.stringify(pick(p)) !== JSON.stringify(pick(saved))

  useEffect(() => {
    supabase.from('profiles').select('*').eq('user_id', session.user.id).maybeSingle().then(({ data }) => {
      const fromDb: ProfileData = data ? pick({ ...EMPTY, ...data }) : EMPTY
      if (data) setAgreedAt(data.privacy_agreed_at)
      setSaved(fromDb)
      const draft = readStored<{ p: ProfileData; householdSize: string } | null>(draftKey, null)
      if (draft && JSON.stringify(pick(draft.p)) !== JSON.stringify(fromDb)) {
        setP(pick(draft.p))
        setHouseholdSize(draft.householdSize ?? '')
        setRestored(true)
      } else {
        setP(fromDb)
        clearStored(draftKey)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.user.id])

  useEffect(() => {
    if (saved === null) return // 불러오기 전에는 보관하지 않는다
    if (dirty) writeStored(draftKey, { p: pick(p), householdSize })
    else clearStored(draftKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, householdSize, saved, dirty, draftKey])

  // 저장하지 않은 변경이 있으면 창을 닫거나 새로고침할 때 확인
  useEffect(() => {
    if (!dirty && incomeManwon === '') return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, incomeManwon])

  useEffect(() => {
    if (!p.sido) return setSigungus([])
    supabase.from('regions').select('sigungu').eq('sido', p.sido).order('sigungu').then(({ data }) => {
      setSigungus((data ?? []).map((r) => r.sigungu as string))
    })
  }, [p.sido])

  // 가구원 수와 월 소득을 넣으면 구간 코드만 계산해 둔다 (금액은 저장하지 않음).
  const computedIncome = useMemo(() => {
    const n = Number(householdSize)
    const won = Number(incomeManwon) * 10_000
    return n >= 1 && incomeManwon !== '' && won >= 0 ? incomeCode(won, n) : null
  }, [householdSize, incomeManwon])

  async function save() {
    if (!agreedAt && !agree) return setMsg('개인정보 수집·이용에 동의해야 저장할 수 있어요.')
    const row = {
      ...p,
      income_code: computedIncome ?? p.income_code,
      user_id: session.user.id,
      privacy_agreed_at: agreedAt ?? new Date().toISOString(),
    }
    const { error } = await supabase.from('profiles').upsert(row)
    if (error) return setMsg(`저장 실패: ${error.message}`)
    setAgreedAt(row.privacy_agreed_at)
    const next = pick({ ...p, income_code: row.income_code })
    setP(next)
    setSaved(next)
    clearStored(draftKey)
    setRestored(false)
    setIncomeManwon('')
    setMsg('저장했어요.')
  }

  async function withdraw() {
    if (!confirm('계정과 저장한 정보(프로필·북마크)를 모두 지웁니다. 탈퇴할까요?')) return
    try {
      await deleteAccount(session)
    } catch (e) {
      setMsg(String(e instanceof Error ? e.message : e))
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="page-title">내 프로필</h1>
        <button className="text-sm text-slate-500 underline" onClick={() => signOut()}>로그아웃</button>
      </div>
      <p className="text-sm text-slate-500">입력하지 않은 항목은 탈락시키지 않고 '확인 필요'로 분류해요.</p>
      {restored && dirty && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent-400/50 bg-accent-100/60 p-3 text-sm">
          <p>저장하지 않은 입력을 되살렸어요. <b>저장</b>을 눌러야 맞춤 혜택에 반영돼요.</p>
          <button className="link" onClick={() => { if (saved) setP(saved); setHouseholdSize(''); setRestored(false) }}>저장된 값으로 되돌리기</button>
        </div>
      )}

      <Card title="1. 기본 정보">
        <Field label="생년월일">
          <input type="date" className="field py-1.5" value={p.birth_date ?? ''}
            onChange={(e) => set({ birth_date: e.target.value || null })} />
        </Field>
        <Field label="성별">
          <OneOf group={group('gender')} value={p.gender_code} onChange={(v) => set({ gender_code: v })} />
        </Field>
        <Field label="거주 지역">
          <select className="field py-1.5" value={p.sido ?? ''}
            onChange={(e) => set({ sido: e.target.value || null, sigungu: null })}>
            <option value="">시도 선택</option>
            {SIDO.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select className="field py-1.5" value={p.sigungu ?? ''} disabled={!p.sido}
            onChange={(e) => set({ sigungu: e.target.value || null })}>
            <option value="">시군구 선택</option>
            {sigungus.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
      </Card>

      <Card title="2. 소득">
        <p className="text-sm text-slate-600">
          현재: <b>{p.income_code ? group('income').codes[p.income_code] : '미입력'}</b>
          {computedIncome && <> → 저장하면 <b>{group('income').codes[computedIncome]}</b></>}
        </p>
        <Field label="가구원 수">
          <input type="number" min={1} className="w-24 field py-1.5" value={householdSize}
            onChange={(e) => setHouseholdSize(e.target.value)} />
        </Field>
        <Field label="월 가구소득(세전, 만원)">
          <input type="number" min={0} className="w-32 field py-1.5" value={incomeManwon}
            onChange={(e) => setIncomeManwon(e.target.value)} />
        </Field>
        <p className="text-xs text-slate-500">
          {MEDIAN_INCOME_YEAR}년 기준중위소득으로 구간만 계산해 저장하고, 금액은 저장하지 않아요.{' '}
          {p.income_code && <button className="underline" onClick={() => set({ income_code: null })}>소득 정보 지우기</button>}
        </p>
      </Card>

      <Card title="3. 개인·가구 특성">
        <ManyOf group={group('personal')} value={p.personal_codes} onChange={(v) => set({ personal_codes: v })} />
        <ManyOf group={group('household')} value={p.household_codes} onChange={(v) => set({ household_codes: v })} />
        <p className="text-xs text-slate-500">장애·질병 같은 민감정보는 받지 않아요. 해당 조건이 있는 정책은 '확인 필요'로 보여 드려요.</p>
      </Card>

      <Card title="4. 관심 분야">
        <div className="flex flex-wrap gap-3">
          {CATEGORIES.map((c) => (
            <label key={c} className="flex items-center gap-1 text-sm">
              <input type="checkbox" checked={p.interests?.includes(c) ?? false}
                onChange={(e) => {
                  const cur = new Set(p.interests ?? [])
                  if (e.target.checked) cur.add(c)
                  else cur.delete(c)
                  set({ interests: [...cur] })
                }} />
              {c}
            </label>
          ))}
        </div>
      </Card>

      {!agreedAt && (
        <label className="flex items-start gap-2 card p-4 text-sm">
          <input type="checkbox" className="mt-1" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>
            <b>[필수] 개인정보 수집·이용 동의</b><br />
            항목: 생년월일, 성별, 거주 시도·시군구, 소득 구간, 개인·가구 특성, 관심 분야 ·
            목적: 맞춤 혜택 판정 · 보유기간: 회원 탈퇴 시까지 (탈퇴하면 즉시 삭제)
          </span>
        </label>
      )}

      <div className="flex items-center gap-3">
        <button className="btn-primary" onClick={save}>저장</button>
        <span className="text-sm text-slate-600">{msg || (dirty ? '저장하지 않은 변경이 있어요' : '')}</span>
      </div>

      <div className="border-t pt-4">
        <button className="text-sm text-red-600 underline" onClick={withdraw}>회원 탈퇴</button>
      </div>
    </section>
  )
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-3 card p-5">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-40 text-sm text-slate-600">{label}</span>
      {children}
    </div>
  )
}

/** 하나만 고르는 코드 (미입력 가능). */
function OneOf({ group: g, value, onChange }: { group: CodeGroup; value: string | null; onChange: (v: string | null) => void }) {
  return (
    <div className="flex gap-3 text-sm">
      {[...selectableCodes(g), ['', '미입력'] as [string, string]].map(([code, label]) => (
        <label key={code || 'none'} className="flex items-center gap-1">
          <input type="radio" checked={(value ?? '') === code} onChange={() => onChange(code || null)} />
          {label}
        </label>
      ))}
    </div>
  )
}

/** 여러 개 고르는 코드. null = 미응답, [] = 해당 없음. */
function ManyOf({ group: g, value, onChange }: { group: CodeGroup; value: string[] | null; onChange: (v: string[] | null) => void }) {
  const toggle = (code: string, on: boolean) => {
    const cur = new Set(value ?? [])
    if (on) cur.add(code)
    else cur.delete(code)
    onChange(cur.size ? [...cur] : null)
  }
  return (
    <div className="space-y-1">
      <p className="text-sm text-slate-600">{g.label}</p>
      <div className="flex flex-wrap gap-3 text-sm">
        {selectableCodes(g).map(([code, label]) => (
          <label key={code} className="flex items-center gap-1">
            <input type="checkbox" checked={value?.includes(code) ?? false} onChange={(e) => toggle(code, e.target.checked)} />
            {label}
          </label>
        ))}
        <label className="flex items-center gap-1 text-slate-600">
          <input type="checkbox" checked={value !== null && value.length === 0}
            onChange={(e) => onChange(e.target.checked ? [] : null)} />
          해당 없음
        </label>
      </div>
    </div>
  )
}
