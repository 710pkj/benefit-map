// 축제·행사 목록 화면의 필터·정렬 (순수 함수).
export interface EventLite {
  id: string
  title: string
  summary: string | null
  place: string | null
  sido: string | null
  sigungu: string | null
  start_date: string
  end_date: string
  host: string | null
  contact: string | null
  fee: string | null
  age_limit: string | null
  play_time: string | null
  homepage: string | null
  source_label: string
  source_url: string | null
}

export type Period = 'all' | 'week' | 'month'

const DAY = 86_400_000
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`)
const addDays = (d: string, n: number) => new Date(ms(d) + n * DAY).toISOString().slice(0, 10)

/** 기간이 90일을 넘으면 상설 공연·연중 투어처럼 '축제'라기엔 긴 행사. */
export function isLongRunning(e: Pick<EventLite, 'start_date' | 'end_date'>): boolean {
  return (ms(e.end_date) - ms(e.start_date)) / DAY > 90
}

export interface EventFilter {
  sido: string // '' = 전체
  period: Period
  includeLong: boolean
}

export function filterEvents<T extends EventLite>(items: T[], today: string, f: EventFilter): T[] {
  const limit = f.period === 'week' ? addDays(today, 7) : f.period === 'month' ? addDays(today, 30) : null
  return items.filter(
    (e) =>
      e.end_date >= today && // 끝난 행사는 항상 제외
      (!f.sido || e.sido === f.sido) &&
      (f.includeLong || !isLongRunning(e)) &&
      (!limit || e.start_date <= limit),
  )
}

/** 진행 중인 행사를 먼저(끝나는 순), 그다음 곧 시작하는 순. */
export function sortEvents<T extends EventLite>(items: T[], today: string): T[] {
  const rank = (e: T) => (e.start_date <= today ? 0 : 1)
  return [...items].sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? a.end_date.localeCompare(b.end_date) : a.start_date.localeCompare(b.start_date)))
}

/** 오늘 날짜(한국 시간) YYYY-MM-DD */
export const todayKst = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date())
