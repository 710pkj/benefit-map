import { describe, expect, it } from 'vitest'
import { filterEvents, isLongRunning, sortEvents, type EventLite } from './events'

const TODAY = '2026-11-26'
const ev = (p: Partial<EventLite>): EventLite => ({
  id: 'e', title: 't', sido: '울산광역시', sigungu: null, start_date: '2026-11-27', end_date: '2026-11-29', ...p,
}) as EventLite

describe('isLongRunning', () => {
  it('기간이 90일을 넘으면 상설·장기 행사', () => {
    expect(isLongRunning(ev({ start_date: '2026-01-01', end_date: '2026-12-31' }))).toBe(true)
    expect(isLongRunning(ev({ start_date: '2026-12-24', end_date: '2027-02-09' }))).toBe(false) // 47일
    expect(isLongRunning(ev({ start_date: '2026-11-27', end_date: '2027-02-25' }))).toBe(false) // 정확히 90일
    expect(isLongRunning(ev({ start_date: '2026-11-27', end_date: '2027-02-26' }))).toBe(true) // 91일
  })
})

describe('filterEvents', () => {
  const items = [
    ev({ id: 'ulsan-now', start_date: '2026-11-20', end_date: '2026-11-29' }),
    ev({ id: 'ulsan-week', start_date: '2026-12-01', end_date: '2026-12-02' }),
    ev({ id: 'ulsan-later', start_date: '2027-01-10', end_date: '2027-01-12' }),
    ev({ id: 'ulsan-long', start_date: '2026-01-01', end_date: '2026-12-31' }),
    ev({ id: 'seoul', sido: '서울특별시', start_date: '2026-11-28', end_date: '2026-11-30' }),
    ev({ id: 'ended', start_date: '2026-11-01', end_date: '2026-11-25' }),
  ]
  const ids = (o: Parameters<typeof filterEvents>[2]) => filterEvents(items, TODAY, o).map((e) => e.id)

  it('이미 끝난 행사는 항상 뺀다', () => {
    expect(ids({ sido: '', period: 'all', includeLong: true })).not.toContain('ended')
  })
  it('지역을 고르면 그 지역 행사만', () => {
    expect(ids({ sido: '울산광역시', period: 'all', includeLong: false })).toEqual(['ulsan-now', 'ulsan-week', 'ulsan-later'])
    expect(ids({ sido: '서울특별시', period: 'all', includeLong: false })).toEqual(['seoul'])
  })
  it('기본은 상설·장기를 빼고, 켜면 포함', () => {
    expect(ids({ sido: '', period: 'all', includeLong: false })).not.toContain('ulsan-long')
    expect(ids({ sido: '', period: 'all', includeLong: true })).toContain('ulsan-long')
  })
  it('이번 주(7일)·이번 달(30일)은 그 기간과 겹치는 행사', () => {
    expect(ids({ sido: '울산광역시', period: 'week', includeLong: false })).toEqual(['ulsan-now', 'ulsan-week'])
    expect(ids({ sido: '울산광역시', period: 'month', includeLong: false })).toEqual(['ulsan-now', 'ulsan-week'])
    expect(ids({ sido: '울산광역시', period: 'all', includeLong: false })).toContain('ulsan-later')
  })
})

describe('sortEvents', () => {
  it('진행 중인 행사를 먼저(끝나는 순), 그다음 곧 시작하는 순', () => {
    const items = [
      ev({ id: 'later', start_date: '2026-12-10', end_date: '2026-12-11' }),
      ev({ id: 'ongoing-late', start_date: '2026-11-20', end_date: '2026-12-05' }),
      ev({ id: 'soon', start_date: '2026-11-28', end_date: '2026-11-29' }),
      ev({ id: 'ongoing-early', start_date: '2026-11-25', end_date: '2026-11-27' }),
    ]
    expect(sortEvents(items, TODAY).map((e) => e.id)).toEqual(['ongoing-early', 'ongoing-late', 'soon', 'later'])
  })
})
