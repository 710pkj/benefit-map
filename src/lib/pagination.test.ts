import { describe, expect, it } from 'vitest'
import { pageList, totalPages } from './pagination'

describe('totalPages', () => {
  it('건수를 페이지 수로, 0건이어도 1페이지', () => {
    expect(totalPages(0, 30)).toBe(1)
    expect(totalPages(30, 30)).toBe(1)
    expect(totalPages(31, 30)).toBe(2)
    expect(totalPages(525, 30)).toBe(18)
  })
})

describe('pageList', () => {
  it('페이지가 적으면 전부 보여 준다', () => {
    expect(pageList(1, 5)).toEqual([1, 2, 3, 4, 5])
  })
  it('가운데에 있으면 앞뒤 2개와 처음·끝, 사이는 …', () => {
    expect(pageList(9, 18)).toEqual([1, '…', 7, 8, 9, 10, 11, '…', 18])
  })
  it('처음 근처·끝 근처', () => {
    expect(pageList(1, 18)).toEqual([1, 2, 3, 4, 5, '…', 18])
    expect(pageList(18, 18)).toEqual([1, '…', 14, 15, 16, 17, 18])
  })
  it('…이 한 칸만 가리면 그 번호를 그대로 보여 준다', () => {
    expect(pageList(5, 18)).toEqual([1, 2, 3, 4, 5, 6, 7, '…', 18])
  })
})
