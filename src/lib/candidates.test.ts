import { describe, expect, it } from 'vitest'
import { countByScope, scopeOf } from './candidates'
import type { PolicyLite } from './types'

const pol = (sido: string | null, sigungu: string | null = null): { policy: PolicyLite; status: 'likely' } =>
  ({ policy: { id: 'x', sido, sigungu } as PolicyLite, status: 'likely' })

describe('scopeOf', () => {
  it('시도가 없으면 전국, 있으면 지역(시도만이든 시군구든)', () => {
    expect(scopeOf({ sido: null } as PolicyLite)).toBe('national')
    expect(scopeOf({ sido: '울산광역시' } as PolicyLite)).toBe('region')
    expect(scopeOf({ sido: '울산광역시', sigungu: '남구' } as PolicyLite)).toBe('region')
  })
})

describe('countByScope', () => {
  it('지역과 전국을 따로 센다', () => {
    const items = [pol(null), pol(null), pol('울산광역시'), pol('울산광역시', '남구'), pol('울산광역시', '중구')]
    expect(countByScope(items)).toEqual({ region: 3, national: 2 })
  })
})
