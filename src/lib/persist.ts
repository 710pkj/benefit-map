// 브라우저(localStorage)에 화면 설정을 기억한다. 이 기기·이 브라우저에만 남고 서버로 가지 않는다.
// 시크릿 창이나 저장소가 막힌 환경에서는 조용히 기본값으로 동작한다.
import { useEffect, useState } from 'react'

const PREFIX = 'youthfit:'

function storage(): Storage | null {
  try {
    return (globalThis as { localStorage?: Storage }).localStorage ?? null
  } catch {
    return null
  }
}

export function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = storage()?.getItem(PREFIX + key)
    return raw == null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

export function writeStored<T>(key: string, value: T): void {
  try {
    storage()?.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    /* 저장 못 해도 화면은 그대로 동작 */
  }
}

export function clearStored(key: string): void {
  try {
    storage()?.removeItem(PREFIX + key)
  } catch {
    /* 무시 */
  }
}

/** useState와 같지만 값이 바뀔 때마다 브라우저에 기억하고, 다시 들어오면 되살린다. */
export function usePersistentState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => readStored(key, initial))
  useEffect(() => writeStored(key, value), [key, value])
  return [value, setValue] as const
}
