// 정책 전체 동기화: 행안부 API 3개 엔드포인트 → policies upsert → 안 보인 정책 비활성화.
// Netlify 백그라운드 함수와 로컬 스크립트(scripts/sync-local.ts)가 같이 쓴다.
import { createClient } from '@supabase/supabase-js'
import { buildRegionIndex, toPolicyRow, type Gov24Row } from './gov24.ts'

export interface SyncEnv {
  /** 공공데이터포털 일반 인증키. Encoding 형태(%) 그대로 또는 Decoding 형태 모두 받는다. */
  gov24Key: string
  supabaseUrl: string
  supabaseSecretKey: string
}

const BASE = 'https://api.odcloud.kr/api/gov24/v3'
const PER_PAGE = 1000
const UPSERT_BATCH = 100 // Supabase 쿼리 시간 제한(약 8초) 안에 들도록 작게

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function fetchAll(endpoint: string, key: string, log: (m: string) => void): Promise<Gov24Row[]> {
  const serviceKey = key.includes('%') ? key : encodeURIComponent(key)
  const rows: Gov24Row[] = []
  for (let page = 1; ; page++) {
    const url = `${BASE}/${endpoint}?page=${page}&perPage=${PER_PAGE}&serviceKey=${serviceKey}`
    let res: Response | null = null
    for (let attempt = 1; attempt <= 3; attempt++) {
      res = await fetch(url)
      if (res.ok) break
      log(`${endpoint} p${page} HTTP ${res.status} (시도 ${attempt})`)
      await sleep(1000 * attempt)
    }
    if (!res?.ok) throw new Error(`${endpoint} p${page} HTTP ${res?.status}: ${await res?.text()}`)
    const j = (await res.json()) as { totalCount: number; data: Gov24Row[] }
    rows.push(...j.data)
    if (!j.data.length || rows.length >= j.totalCount) break
  }
  log(`${endpoint}: ${rows.length}건`)
  return rows
}

const byId = (rows: Gov24Row[]) => new Map(rows.map((r) => [r['서비스ID'] ?? '', r]))

export async function runSync(env: SyncEnv, log: (m: string) => void = console.log) {
  const db = createClient(env.supabaseUrl, env.supabaseSecretKey, { auth: { persistSession: false } })
  const startedAt = new Date().toISOString()
  const { data: run, error: runErr } = await db.from('sync_runs').insert({ started_at: startedAt }).select('id').single()
  if (runErr) throw runErr

  try {
    const [list, detail, cond] = await Promise.all([
      fetchAll('serviceList', env.gov24Key, log),
      fetchAll('serviceDetail', env.gov24Key, log),
      fetchAll('supportConditions', env.gov24Key, log),
    ])
    const details = byId(detail)
    const conds = byId(cond)
    const index = buildRegionIndex(list)
    const syncedAt = new Date().toISOString()

    const seen = new Set<string>()
    const rows = []
    for (const l of list) {
      const id = l['서비스ID']
      if (!id || seen.has(id)) continue
      seen.add(id)
      rows.push(toPolicyRow(l, details.get(id), conds.get(id), index, syncedAt))
    }

    let upserted = 0
    for (let i = 0; i < rows.length; i += UPSERT_BATCH) {
      const batch = rows.slice(i, i + UPSERT_BATCH)
      let lastError = ''
      for (let attempt = 1; attempt <= 3; attempt++) {
        const { error } = await db.from('policies').upsert(batch, { onConflict: 'id' })
        if (!error) { lastError = ''; break }
        lastError = error.message
        log(`upsert ${i} 실패 (시도 ${attempt}): ${error.message}`)
        await sleep(2000 * attempt)
      }
      if (lastError) throw new Error(`upsert ${i}: ${lastError}`)
      upserted += batch.length
    }

    const { data: deactivated, error: deErr } = await db.rpc('deactivate_unseen', { run_started: startedAt, id_prefix: 'gov24:' })
    if (deErr) throw deErr

    const summary = { fetched: list.length, upserted, deactivated: deactivated as number }
    await db.from('sync_runs').update({ ...summary, status: 'ok', finished_at: new Date().toISOString() }).eq('id', run.id)
    log(`완료: ${JSON.stringify(summary)}`)
    return summary
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    await db.from('sync_runs').update({ status: 'error', error: message, finished_at: new Date().toISOString() }).eq('id', run.id)
    throw e
  }
}
