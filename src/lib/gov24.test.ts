import { describe, expect, it } from 'vitest'
import { buildRegionIndex, parseAge, parseApplyEnd, parseCondCodes, parseRegionName, resolveRegion, textFlags } from './gov24'

describe('parseRegionName', () => {
  it('시도와 시군구를 나눈다', () => {
    expect(parseRegionName('울산광역시 남구')).toEqual({ sido: '울산광역시', sigungu: '남구' })
    expect(parseRegionName('경기도 수원시')).toEqual({ sido: '경기도', sigungu: '수원시' })
    expect(parseRegionName('경기도교육청')).toEqual({ sido: '경기도', sigungu: null })
    expect(parseRegionName('전남광주통합특별시 구례군')).toEqual({ sido: '전남광주통합특별시', sigungu: '구례군' })
    expect(parseRegionName('경기도 고양시 상하수도사업소')).toEqual({ sido: '경기도', sigungu: '고양시' })
    expect(parseRegionName('보건복지부')).toBeNull()
  })
})

describe('resolveRegion', () => {
  const index = buildRegionIndex([
    { 소관기관유형: '시군구', 소관기관코드: '4211000', 소관기관명: '강원특별자치도 동해시' },
  ])
  it('중앙부처는 전국', () => {
    expect(resolveRegion({ 소관기관유형: '중앙행정기관', 소관기관명: '보건복지부' }, index).scope).toBe('national')
  })
  it('지방공기업은 상위 지자체 코드로 지역을 찾는다', () => {
    expect(resolveRegion({ 소관기관유형: '지방공기업', 소관기관코드: '4211000', 소관기관명: '동해시시설관리공단' }, index)).toEqual({
      scope: 'local', sido: '강원특별자치도', sigungu: '동해시',
    })
  })
  it('못 찾으면 지역 기관(시도 미상)으로 둔다', () => {
    expect(resolveRegion({ 소관기관유형: '지방공기업', 소관기관코드: '9999999', 소관기관명: '어딘가공사' }, index)).toEqual({
      scope: 'local', sido: null, sigungu: null,
    })
  })
})

describe('parseApplyEnd', () => {
  it('여러 형식에서 마지막 날짜를 뽑는다', () => {
    expect(parseApplyEnd('2026.1.1.~2026.12.10.')).toBe('2026-12-10')
    expect(parseApplyEnd('2025.04.01~2026.03.31')).toBe('2026-03-31')
    expect(parseApplyEnd('(1차) 2026년 5월 22일~6월 22일 (2차) 2026년 8월 12일~ 9월 9일')).toBe('2026-09-09')
    expect(parseApplyEnd('2026. 2. 2.~11. 30.(예산 집행상황에 따라)')).toBe('2026-11-30')
    expect(parseApplyEnd('2024-2-5 ~2024-3-6')).toBe('2024-03-06')
  })
  it('날짜가 없으면 null', () => {
    expect(parseApplyEnd('상시 신청')).toBeNull()
    expect(parseApplyEnd('○ 정기신청 : 5.1.~5.31.')).toBeNull()
    expect(parseApplyEnd(null)).toBeNull()
    expect(parseApplyEnd('2024.4.1.~2024.4.31.')).toBe('2024-04-01')
  })
})

describe('parseAge / parseCondCodes', () => {
  it('하한 0과 상한 100 이상은 제한 없음', () => {
    expect(parseAge({ JA0110: '0', JA0111: '120' })).toEqual({ min_age: null, max_age: null })
    expect(parseAge({ JA0110: '19', JA0111: '34' })).toEqual({ min_age: 19, max_age: 34 })
    expect(parseAge(undefined)).toEqual({ min_age: null, max_age: null })
  })
  it('Y인 JA 코드만 남긴다 (연령 코드 제외)', () => {
    expect(parseCondCodes({ 서비스ID: '1', JA0101: 'Y', JA0102: null, JA0110: '19', JA0201: 'Y' })).toEqual(['JA0101', 'JA0201'])
  })
})

describe('textFlags', () => {
  it('소득·재산 기준을 알아본다', () => {
    expect(textFlags('기준 중위소득 80% 이하 가구', null)).toEqual(['income'])
    expect(textFlags(null, '재산 기준 충족')).toEqual(['income'])
    expect(textFlags('저소득층 청년', '')).toEqual(['income'])
    expect(textFlags('차상위계층', '')).toEqual(['income'])
  })
  it('특정 대상 조건을 알아본다', () => {
    expect(textFlags('임산부, 영아, 고령자', '')).toEqual(['target'])
    expect(textFlags('국가유공자 및 유족', '')).toEqual(['target'])
  })
  it('둘 다 있으면 둘 다, 없으면 빈 배열', () => {
    expect(textFlags('저소득 장애인', '')).toEqual(['income', 'target'])
    expect(textFlags('만 19세 이상 34세 이하 청년', '')).toEqual([])
    expect(textFlags(null, null)).toEqual([])
  })
})
