// 기준중위소득(월, 원) — 보건복지부 고시. 매년 갱신한다.
// 2026년: https://www.mohw.go.kr/menu.es?mid=a10708010900
export const MEDIAN_INCOME_YEAR = 2026
const MEDIAN_INCOME: Record<number, number> = {
  1: 2_564_238,
  2: 4_199_292,
  3: 5_359_036,
  4: 6_494_738,
  5: 7_556_719,
  6: 8_555_952,
  7: 9_515_150,
}

export function medianIncome(householdSize: number): number {
  if (householdSize < 1) throw new Error('household size must be >= 1')
  if (householdSize <= 7) return MEDIAN_INCOME[householdSize]
  // 8인 이상: 7인 금액에 (7인 - 6인) 차이를 가구원 1명마다 더한다 (고시 방식).
  const step = MEDIAN_INCOME[7] - MEDIAN_INCOME[6]
  return MEDIAN_INCOME[7] + step * (householdSize - 7)
}

/** 월 가구소득 → JA02xx 소득 구간 코드. 금액은 저장하지 않고 코드만 저장한다. */
export function incomeCode(monthlyIncome: number, householdSize: number): string {
  const pct = (monthlyIncome / medianIncome(householdSize)) * 100
  if (pct <= 50) return 'JA0201'
  if (pct <= 75) return 'JA0202'
  if (pct <= 100) return 'JA0203'
  if (pct <= 200) return 'JA0204'
  return 'JA0205'
}
