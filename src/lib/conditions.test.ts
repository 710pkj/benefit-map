import { describe, expect, it } from 'vitest'
import { describeConditions } from './conditions'

const byLabel = (cond: string[]) => Object.fromEntries(describeConditions(cond).map((d) => [d.label, d]))

describe('describeConditions', () => {
  it('그룹의 모든 코드가 Y이면 "지정 없음" (API가 조건 없음을 전부 Y로 준다)', () => {
    const d = byLabel(['JA0101', 'JA0102', 'JA0201', 'JA0202', 'JA0203', 'JA0204', 'JA0205'])
    expect(d['성별'].restricted).toBe(false)
    expect(d['성별'].text).toBe('지정 없음')
    expect(d['소득'].restricted).toBe(false)
  })

  it('일부만 Y이면 그 코드 이름을 나열한다', () => {
    const d = byLabel(['JA0201', 'JA0202', 'JA0102'])
    expect(d['소득']).toEqual({ label: '소득', restricted: true, text: '중위소득 0~50%, 중위소득 51~75%' })
    expect(d['성별'].text).toBe('여성')
  })

  it('코드가 없거나 해당사항없음이 걸려 있으면 지정 없음', () => {
    const d = byLabel(['JA0322', 'JA0327'])
    expect(d['개인 특성'].restricted).toBe(false)
    expect(d['가구 특성'].restricted).toBe(false)
  })

  it('항상 네 그룹을 같은 순서로 돌려준다', () => {
    expect(describeConditions([]).map((d) => d.label)).toEqual(['성별', '소득', '개인 특성', '가구 특성'])
  })
})
