import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { clearStored, readStored, writeStored } from './persist'

class MemStorage {
  m = new Map<string, string>()
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null }
  setItem(k: string, v: string) { this.m.set(k, v) }
  removeItem(k: string) { this.m.delete(k) }
}

describe('persist', () => {
  beforeEach(() => { (globalThis as Record<string, unknown>).localStorage = new MemStorage() })
  afterEach(() => { delete (globalThis as Record<string, unknown>).localStorage })

  it('저장한 값을 그대로 돌려준다 (문자열·불리언·null·객체)', () => {
    writeStored('a', '울산광역시'); writeStored('b', false); writeStored('c', null); writeStored('d', { x: [1, 2] })
    expect(readStored('a', '')).toBe('울산광역시')
    expect(readStored('b', true)).toBe(false)
    expect(readStored('c', 'x')).toBeNull()
    expect(readStored('d', {})).toEqual({ x: [1, 2] })
  })
  it('없거나 깨진 값이면 기본값', () => {
    expect(readStored('none', 7)).toBe(7)
    ;(globalThis as unknown as { localStorage: MemStorage }).localStorage.setItem('youthfit:bad', '{not json')
    expect(readStored('bad', 'fb')).toBe('fb')
  })
  it('지우면 기본값으로 돌아간다', () => {
    writeStored('k', 1); clearStored('k')
    expect(readStored('k', 0)).toBe(0)
  })
  it('저장소를 못 쓰는 환경(시크릿 창 등)에서도 에러 없이 기본값', () => {
    delete (globalThis as Record<string, unknown>).localStorage
    expect(() => writeStored('k', 1)).not.toThrow()
    expect(readStored('k', 5)).toBe(5)
  })
})
