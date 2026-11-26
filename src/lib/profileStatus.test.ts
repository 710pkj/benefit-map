import { describe, expect, it } from 'vitest'
import { defaultYouthOnly, missingFields } from './profileStatus'
import type { Profile } from './types'

const full: Profile = {
  birth_date: '2001-04-15', sido: '울산광역시', sigungu: '남구', gender_code: 'JA0102', income_code: 'JA0202',
  personal_codes: [], household_codes: ['JA0404'], interests: ['주거·자립'],
}

describe('missingFields', () => {
  it('프로필이 없으면 전부 비어 있다', () => {
    expect(missingFields(null)).toHaveLength(7) // 시도가 없으면 시군구는 따로 세지 않는다
  })
  it('다 채웠으면 빈 배열 ("해당 없음"=[] 도 응답으로 친다)', () => {
    expect(missingFields(full)).toEqual([])
  })
  it('null은 미입력, 시도가 없으면 시군구는 따로 세지 않는다', () => {
    const p = { ...full, birth_date: null, sido: null, sigungu: null, income_code: null, personal_codes: null }
    expect(missingFields(p)).toEqual(['생년월일', '거주 시도', '소득 구간', '개인 특성'])
  })
  it('시도는 있는데 시군구가 없으면 시군구를 알려 준다', () => {
    expect(missingFields({ ...full, sigungu: null })).toEqual(['거주 시군구'])
  })
  it('관심 분야를 하나도 안 골랐으면 미입력', () => {
    expect(missingFields({ ...full, interests: [] })).toEqual(['관심 분야'])
    expect(missingFields({ ...full, interests: null })).toEqual(['관심 분야'])
  })
})

describe('defaultYouthOnly', () => {
  const today = new Date('2026-11-26T12:00:00+09:00')
  it('생년월일을 모르면 청년 기본', () => {
    expect(defaultYouthOnly(null, today)).toBe(true)
  })
  it('만 19~39세면 청년 기본, 그 밖이면 기본 끔', () => {
    expect(defaultYouthOnly('2001-04-15', today)).toBe(true) // 25세
    expect(defaultYouthOnly('1987-11-27', today)).toBe(true) // 만 38세(생일 전)
    expect(defaultYouthOnly('1980-01-01', today)).toBe(false) // 46세
    expect(defaultYouthOnly('2010-01-01', today)).toBe(false) // 16세
  })
})
