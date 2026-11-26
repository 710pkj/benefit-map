// 자격 판정 엔진 (순수 함수). 규칙 근거: docs/design.md 5장.
// 점수는 정렬에만 쓰고, 자격 상태(status)와 섞지 않는다.
import { GROUPS } from './conditions'
import type { PolicyLite, Profile } from './types'

export type CheckResult = 'ok' | 'fail' | 'unknown'
export type Status = 'likely' | 'check' | 'no'

export interface Check {
  label: string
  result: CheckResult
  detail: string
}

export interface Judgement {
  status: Status
  checks: Check[]
  score: number
}

export function ageOn(birthDate: string, today: Date): number {
  const [y, m, d] = birthDate.split('-').map(Number)
  const ty = today.getFullYear()
  const tm = today.getMonth() + 1
  const td = today.getDate()
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0)
}

function checkRegion(p: Profile, pol: PolicyLite): Check | null {
  if (!pol.sido) return null // 전국
  const where = pol.sigungu ? `${pol.sido} ${pol.sigungu}` : pol.sido
  if (!p.sido) return { label: '지역', result: 'unknown', detail: `${where} 대상 · 거주 지역 미입력` }
  if (p.sido !== pol.sido) return { label: '지역', result: 'fail', detail: `${where} 대상` }
  if (!pol.sigungu) return { label: '지역', result: 'ok', detail: `${where} 대상` }
  if (!p.sigungu) return { label: '지역', result: 'unknown', detail: `${where} 대상 · 시군구 미입력` }
  return { label: '지역', result: p.sigungu === pol.sigungu ? 'ok' : 'fail', detail: `${where} 대상` }
}

function checkAge(p: Profile, pol: PolicyLite, today: Date): Check | null {
  if (pol.min_age == null && pol.max_age == null) return null
  const range = `만 ${pol.min_age ?? 0}~${pol.max_age != null ? pol.max_age + '세' : ''}`
  if (!p.birth_date) return { label: '연령', result: 'unknown', detail: `${range} · 생년월일 미입력` }
  const age = ageOn(p.birth_date, today)
  const ok = (pol.min_age == null || age >= pol.min_age) && (pol.max_age == null || age <= pol.max_age)
  return { label: '연령', result: ok ? 'ok' : 'fail', detail: `${range} · 현재 만 ${age}세` }
}

function checkGroups(p: Profile, pol: PolicyLite): Check[] {
  const checks: Check[] = []
  for (const g of GROUPS) {
    const all = Object.keys(g.codes)
    const flagged = pol.cond.filter((c) => c in g.codes)
    // 제한 없음: 코드가 없거나, 전부 걸렸거나, "해당사항없음"이 걸린 경우
    if (!flagged.length || flagged.length === all.length) continue
    if (g.noneCode && flagged.includes(g.noneCode)) continue

    const target = flagged.map((c) => g.codes[c]).join(', ')
    const raw = p[g.field]
    if (raw == null) {
      checks.push({ label: g.label, result: 'unknown', detail: `${target} 대상 · 미입력` })
      continue
    }
    const mine = Array.isArray(raw) ? raw : [raw]
    if (mine.some((c) => flagged.includes(c))) {
      checks.push({ label: g.label, result: 'ok', detail: `${target} 대상` })
    } else if (g.notCollected?.some((c) => flagged.includes(c))) {
      checks.push({ label: g.label, result: 'unknown', detail: `${target} 대상 · 직접 확인 필요` })
    } else {
      checks.push({ label: g.label, result: 'fail', detail: `${target} 대상` })
    }
  }
  return checks
}

function daysUntil(dateStr: string, today: Date): number {
  const end = new Date(dateStr + 'T23:59:59')
  return Math.floor((end.getTime() - today.getTime()) / 86_400_000)
}

export function judge(p: Profile, pol: PolicyLite, today: Date = new Date()): Judgement {
  const checks = [checkRegion(p, pol), checkAge(p, pol, today), ...checkGroups(p, pol)].filter(
    (c): c is Check => c !== null,
  )
  const hasStructured = pol.cond.length > 0 || pol.min_age != null || pol.max_age != null
  if (!hasStructured) {
    checks.push({ label: '조건 정보', result: 'unknown', detail: '구조화된 조건이 없어 원문 확인 필요' })
  }

  const status: Status = checks.some((c) => c.result === 'fail')
    ? 'no'
    : checks.some((c) => c.result === 'unknown')
      ? 'check'
      : 'likely'

  let score = checks.filter((c) => c.result === 'ok').length
  if (pol.category && p.interests?.includes(pol.category)) score += 3
  if (pol.sigungu) score += 2
  else if (pol.sido) score += 1
  if (pol.apply_end) {
    const d = daysUntil(pol.apply_end, today)
    if (d >= 0 && d <= 14) score += 2
  }
  return { status, checks, score }
}

const STATUS_ORDER: Record<Status, number> = { likely: 0, check: 1, no: 2 }

export function sortResults<T extends Judgement>(items: T[]): T[] {
  return [...items].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.score - a.score)
}
