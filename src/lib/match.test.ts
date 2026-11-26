import { describe, expect, it } from 'vitest'
import { ageOn, daysUntil, isExpired, judge, sortResults } from './match'
import type { PolicyLite, Profile } from './types'

const TODAY = new Date('2026-11-25T12:00:00+09:00')

const profile = (p: Partial<Profile> = {}): Profile => ({
  birth_date: '2001-04-15',
  sido: '울산광역시',
  sigungu: '남구',
  gender_code: 'JA0102',
  income_code: 'JA0202',
  personal_codes: ['JA0327'],
  household_codes: ['JA0404', 'JA0412'],
  interests: ['주거·자립'],
  ...p,
})

const policy = (p: Partial<PolicyLite> = {}): PolicyLite => ({
  id: 'gov24:1',
  title: '테스트 정책',
  category: '주거·자립',
  sido: null,
  sigungu: null,
  apply_end: null,
  min_age: null,
  max_age: null,
  cond: ['JA0101', 'JA0102'],
  text_flags: [],
  is_youth: false,
  ...p,
})

const result = (r: ReturnType<typeof judge>, label: string) =>
  r.checks.find((c) => c.label === label)?.result

describe('ageOn', () => {
  it('생일 전이면 한 살 적다', () => {
    expect(ageOn('2001-12-01', TODAY)).toBe(24)
    expect(ageOn('2001-04-15', TODAY)).toBe(25)
  })
})

describe('judge', () => {
  it('모든 조건을 충족하면 가능성 높음', () => {
    const r = judge(profile(), policy({ min_age: 19, max_age: 34, cond: ['JA0102', 'JA0201', 'JA0202', 'JA0412'] }), TODAY)
    expect(r.status).toBe('likely')
    expect(result(r, '연령')).toBe('ok')
    expect(result(r, '소득')).toBe('ok')
  })

  it('연령 범위 밖이면 해당 없음', () => {
    const r = judge(profile(), policy({ min_age: 65 }), TODAY)
    expect(r.status).toBe('no')
    expect(result(r, '연령')).toBe('fail')
  })

  it('생년월일이 없으면 연령은 미입력', () => {
    const r = judge(profile({ birth_date: null }), policy({ min_age: 19, max_age: 34 }), TODAY)
    expect(r.status).toBe('missing')
    expect(result(r, '연령')).toBe('missing')
  })

  it('소득을 모르면 소득 조건은 미입력 (탈락시키지 않고, 보여 주지도 않는다)', () => {
    const r = judge(profile({ income_code: null }), policy({ cond: ['JA0201'] }), TODAY)
    expect(r.status).toBe('missing')
    expect(result(r, '소득')).toBe('missing')
  })

  it('소득 구간이 안 맞으면 해당 없음', () => {
    const r = judge(profile({ income_code: 'JA0204' }), policy({ cond: ['JA0201', 'JA0202'] }), TODAY)
    expect(r.status).toBe('no')
  })

  it('그룹의 모든 코드가 걸려 있으면 제한 없음으로 본다', () => {
    const r = judge(
      profile({ income_code: null }),
      policy({ cond: ['JA0101', 'JA0102', 'JA0201', 'JA0202', 'JA0203', 'JA0204', 'JA0205'] }),
      TODAY,
    )
    expect(result(r, '소득')).toBeUndefined() // 소득 제한이 없는 것으로 보고 비교 항목에서 뺀다
    expect(r.status).toBe('check') // 하지만 검증된 조건이 하나도 없으니 가능성 높음으로 단정하지 않는다
  })

  it('해당사항없음 코드가 걸린 그룹은 제한 없음', () => {
    const r = judge(profile({ household_codes: ['JA0404'] }), policy({ cond: ['JA0102', 'JA0410'] }), TODAY)
    expect(r.status).toBe('likely')
    const r2 = judge(profile({ personal_codes: null }), policy({ cond: ['JA0102', 'JA0322', 'JA0327'] }), TODAY)
    expect(r2.status).toBe('likely')
  })

  it('특성이 필요한 정책인데 해당 없음([])이라고 답했으면 불일치', () => {
    const r = judge(profile({ personal_codes: [] }), policy({ cond: ['JA0102', 'JA0313'] }), TODAY)
    expect(r.status).toBe('no')
  })

  it('특성 미응답(null)이면 정보 입력 필요(숨김)', () => {
    const r = judge(profile({ personal_codes: null }), policy({ cond: ['JA0102', 'JA0313'] }), TODAY)
    expect(r.status).toBe('missing')
  })

  it('수집하지 않는 민감정보 조건(장애인 등)은 불일치 대신 확인 필요', () => {
    const r = judge(profile({ personal_codes: [] }), policy({ cond: ['JA0102', 'JA0328'] }), TODAY)
    expect(r.status).toBe('check')
    expect(result(r, '개인 특성')).toBe('unknown')
  })

  it('성별이 한쪽만 걸려 있고 다르면 해당 없음', () => {
    const r = judge(profile({ gender_code: 'JA0101' }), policy({ cond: ['JA0102'] }), TODAY)
    expect(r.status).toBe('no')
  })

  it('다른 지역 정책은 해당 없음, 시군구 미입력이면 정보 입력 필요(숨김)', () => {
    expect(judge(profile(), policy({ sido: '부산광역시' }), TODAY).status).toBe('no')
    expect(judge(profile(), policy({ sido: '울산광역시', sigungu: '중구' }), TODAY).status).toBe('no')
    expect(judge(profile({ sigungu: null }), policy({ sido: '울산광역시', sigungu: '남구' }), TODAY).status).toBe('missing')
    expect(judge(profile(), policy({ sido: '울산광역시', sigungu: '남구' }), TODAY).status).toBe('likely')
  })

  it('구조화된 조건이 하나도 없으면 원문 확인이 필요하다', () => {
    const r = judge(profile(), policy({ cond: [] }), TODAY)
    expect(r.status).toBe('check')
    expect(r.checks.some((c) => c.label === '조건 정보')).toBe(true)
  })
})

describe('충족 항목 표시', () => {
  it('맞은 조건은 정책의 대상 전체가 아니라 내가 해당하는 항목만 보여 준다', () => {
    const r = judge(profile({ personal_codes: ['JA0327'] }), policy({ cond: ['JA0102', 'JA0313', 'JA0327', 'JA0328', 'JA0329'] }), TODAY)
    const detail = r.checks.find((c) => c.label === '개인 특성')?.detail ?? ''
    expect(detail).toContain('구직자·실업자')
    expect(detail).not.toContain('농업인')
  })
})

describe('미입력 정보', () => {
  it('미입력 때문에 판단이 안 되는 정책은 missing, 해당 없음(fail)이 있으면 그쪽이 우선', () => {
    expect(judge(profile({ income_code: null }), policy({ cond: ['JA0201'] }), TODAY).status).toBe('missing')
    expect(judge(profile({ income_code: null }), policy({ cond: ['JA0201'], min_age: 65 }), TODAY).status).toBe('no')
  })

  it('미입력과 원문 확인이 같이 있으면 미입력이 먼저(입력하면 풀리므로)', () => {
    const r = judge(profile({ income_code: null }), policy({ cond: ['JA0201'], text_flags: ['target'] }), TODAY)
    expect(r.status).toBe('missing')
  })

  it('수집하지 않는 정보(장애·보훈 등)와 원문 단서는 입력으로 풀 수 없으니 계속 확인 필요', () => {
    expect(judge(profile({ personal_codes: [] }), policy({ cond: ['JA0102', 'JA0328'] }), TODAY).status).toBe('check')
    expect(judge(profile(), policy({ text_flags: ['income'] }), TODAY).status).toBe('check')
  })
})

describe('검증된 조건이 없는 정책', () => {
  it('확인된 조건이 하나도 없으면 가능성 높음이 아니라 확인 필요', () => {
    const r = judge(profile(), policy({ cond: ['JA0101', 'JA0102'] }), TODAY)
    expect(r.status).toBe('check')
    expect(result(r, '조건 정보')).toBe('unknown')
  })

  it('조건이 하나라도 검증되면 가능성 높음', () => {
    expect(judge(profile(), policy({ min_age: 19 }), TODAY).status).toBe('likely')
  })
})

describe('daysUntil', () => {
  it('마감일 당일은 0, 내일은 1, 어제는 음수', () => {
    expect(daysUntil('2026-11-25', TODAY)).toBe(0)
    expect(daysUntil('2026-11-26', TODAY)).toBe(1)
    expect(daysUntil('2026-12-09', TODAY)).toBe(14)
    expect(daysUntil('2026-11-24', TODAY)).toBeLessThan(0)
  })
})

describe('isExpired', () => {
  it('마감일이 오늘보다 앞이면 마감, 오늘은 아직', () => {
    expect(isExpired('2026-11-24', TODAY)).toBe(true)
    expect(isExpired('2026-11-25', TODAY)).toBe(false)
    expect(isExpired('2026-12-31', TODAY)).toBe(false)
    expect(isExpired(null, TODAY)).toBe(false)
  })
})

describe('원문 단서(text_flags)', () => {
  it('원문에 소득 기준이 있는데 구조화된 소득 조건이 없으면 확인 필요', () => {
    const r = judge(profile(), policy({ text_flags: ['income'] }), TODAY)
    expect(r.status).toBe('check')
    expect(result(r, '소득·재산(원문)')).toBe('unknown')
  })

  it('구조화된 소득 조건을 충족하면 원문 소득 단서는 덮어쓴다', () => {
    const r = judge(profile(), policy({ cond: ['JA0102', 'JA0201', 'JA0202'], text_flags: ['income'] }), TODAY)
    expect(r.status).toBe('likely')
    expect(result(r, '소득·재산(원문)')).toBeUndefined()
  })

  it('원문에 특정 대상 조건이 있는데 구조화된 특성 조건이 없으면 확인 필요', () => {
    const r = judge(profile(), policy({ text_flags: ['target'] }), TODAY)
    expect(r.status).toBe('check')
    expect(result(r, '대상(원문)')).toBe('unknown')
  })

  it('특성 조건을 충족하면 원문 대상 단서는 덮어쓴다', () => {
    const r = judge(profile(), policy({ cond: ['JA0102', 'JA0327', 'JA0313'], text_flags: ['target'] }), TODAY)
    expect(r.status).toBe('likely')
  })

  it('이미 불일치면 해당 없음 그대로', () => {
    const r = judge(profile(), policy({ min_age: 65, text_flags: ['income', 'target'] }), TODAY)
    expect(r.status).toBe('no')
  })
})

describe('청년 기본 정렬', () => {
  const youthPolicy = policy({ id: 'y', is_youth: true, min_age: 19 })
  const normalPolicy = policy({ id: 'n', min_age: 19 })

  it('청년 나이대(만 19~39세)면 청년 정책에 가산점', () => {
    expect(judge(profile(), youthPolicy, TODAY).score).toBeGreaterThan(judge(profile(), normalPolicy, TODAY).score)
  })
  it('청년 나이대가 아니거나 생년월일이 없으면 가산점 없음', () => {
    expect(judge(profile({ birth_date: '1970-01-01' }), policy({ is_youth: true }), TODAY).score)
      .toBe(judge(profile({ birth_date: '1970-01-01' }), policy({ is_youth: false }), TODAY).score)
    expect(judge(profile({ birth_date: null }), policy({ is_youth: true }), TODAY).score)
      .toBe(judge(profile({ birth_date: null }), policy({ is_youth: false }), TODAY).score)
  })
})

describe('sortResults', () => {
  it('상태 → 점수 순으로 정렬한다', () => {
    const p = profile()
    const items = [
      policy({ id: 'a', category: '문화·환경', min_age: 19 }),
      policy({ id: 'b', min_age: 65 }),
      policy({ id: 'c', sido: '울산광역시', sigungu: '남구' }),
      policy({ id: 'd', cond: ['JA0102', 'JA0328'] }),
    ].map((pol) => ({ policy: pol, ...judge(p, pol, TODAY) }))
    expect(sortResults(items).map((x) => x.policy.id)).toEqual(['c', 'a', 'd', 'b'])
  })
})
