// 자격 판정 엔진 (순수 함수). 규칙 근거: docs/design.md 5장.
// 점수는 정렬에만 쓰고, 자격 상태(status)와 섞지 않는다.
import { GROUPS } from './conditions.ts'
import type { PolicyLite, Profile } from './types.ts'

/** ok 맞음 · fail 맞지 않음 · missing 내가 입력하지 않아 모름 · unknown 입력으로는 풀 수 없어 원문 확인 필요 */
export type CheckResult = 'ok' | 'fail' | 'missing' | 'unknown'
/** likely 가능성 높음 · check 원문 확인 필요 · missing 미입력 정보가 필요해 목록에서 숨김 · no 해당 없음 */
export type Status = 'likely' | 'check' | 'missing' | 'no'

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
  if (!p.sido) return { label: '지역', result: 'missing', detail: `${where} 대상 · 거주 지역 미입력` }
  if (p.sido !== pol.sido) return { label: '지역', result: 'fail', detail: `${where} 대상` }
  if (!pol.sigungu) return { label: '지역', result: 'ok', detail: `${where} 대상` }
  if (!p.sigungu) return { label: '지역', result: 'missing', detail: `${where} 대상 · 시군구 미입력` }
  return { label: '지역', result: p.sigungu === pol.sigungu ? 'ok' : 'fail', detail: `${where} 대상` }
}

function checkAge(p: Profile, pol: PolicyLite, today: Date): Check | null {
  if (pol.min_age == null && pol.max_age == null) return null
  const range = `만 ${pol.min_age ?? 0}~${pol.max_age != null ? pol.max_age + '세' : ''}`
  if (!p.birth_date) return { label: '연령', result: 'missing', detail: `${range} · 생년월일 미입력` }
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
      checks.push({ label: g.label, result: 'missing', detail: `${target} 대상 · 미입력` })
      continue
    }
    const mine = Array.isArray(raw) ? raw : [raw]
    const matched = mine.filter((c) => flagged.includes(c))
    if (matched.length) {
      checks.push({ label: g.label, result: 'ok', detail: `${matched.map((c) => g.codes[c]).join(', ')} 해당` })
    } else if (g.notCollected?.some((c) => flagged.includes(c))) {
      checks.push({ label: g.label, result: 'unknown', detail: `${target} 대상 · 직접 확인 필요` })
    } else {
      checks.push({ label: g.label, result: 'fail', detail: `${target} 대상` })
    }
  }
  return checks
}

/** 마감일이 오늘보다 앞이면 마감. 마감일 당일은 아직 신청할 수 있다. */
export function isExpired(applyEnd: string | null, today: Date = new Date()): boolean {
  if (!applyEnd) return false
  const pad = (n: number) => String(n).padStart(2, '0')
  const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`
  return applyEnd < todayStr
}

export function daysUntil(dateStr: string, today: Date = new Date()): number {
  const end = new Date(dateStr + 'T23:59:59')
  return Math.floor((end.getTime() - today.getTime()) / 86_400_000)
}

export function judge(p: Profile, pol: PolicyLite, today: Date = new Date()): Judgement {
  const checks = [checkRegion(p, pol), checkAge(p, pol, today), ...checkGroups(p, pol)].filter(
    (c): c is Check => c !== null,
  )
  // 구조화된 조건이 없는 영역에서 원문에 제한 단서가 있으면 단정하지 않고 확인 필요로 둔다.
  const verified = (label: string) => checks.some((c) => c.label === label && c.result === 'ok')
  if (pol.text_flags.includes('income') && !verified('소득')) {
    checks.push({ label: '소득·재산(원문)', result: 'unknown', detail: '선정기준 원문에 소득·재산 기준이 있어요' })
  }
  if (pol.text_flags.includes('target') && !verified('개인 특성') && !verified('가구 특성')) {
    checks.push({ label: '대상(원문)', result: 'unknown', detail: '원문에 특정 대상 조건이 있어요' })
  }
  // 확인할 수 있는 조건이 하나도 없으면(구조화된 조건이 없거나, 전부 '제한 없음'으로 표시된 경우)
  // 가능성 높음으로 단정하지 않고 원문 확인으로 보낸다.
  const hasStructured = pol.cond.length > 0 || pol.min_age != null || pol.max_age != null
  if (!hasStructured || checks.length === 0) {
    checks.push({ label: '조건 정보', result: 'unknown', detail: '확인할 수 있는 제한 조건이 없어 원문 확인 필요' })
  }

  const status: Status = checks.some((c) => c.result === 'fail')
    ? 'no'
    : checks.some((c) => c.result === 'missing')
      ? 'missing'
      : checks.some((c) => c.result === 'unknown')
        ? 'check'
        : 'likely'

  let score = checks.filter((c) => c.result === 'ok').length
  if (pol.category && p.interests?.includes(pol.category)) score += 3
  if (pol.is_youth && p.birth_date) {
    const age = ageOn(p.birth_date, today)
    if (age >= 19 && age <= 39) score += 2 // 청년 나이대에는 청년 정책을 먼저
  }
  if (pol.sigungu) score += 2
  else if (pol.sido) score += 1
  if (pol.apply_end) {
    const d = daysUntil(pol.apply_end, today)
    if (d >= 0 && d <= 14) score += 2
  }
  return { status, checks, score }
}

const STATUS_ORDER: Record<Status, number> = { likely: 0, check: 1, missing: 2, no: 3 }

export function sortResults<T extends Judgement>(items: T[]): T[] {
  return [...items].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.score - a.score)
}
