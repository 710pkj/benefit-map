// 지역 청년포털 수집 실행부: 목록 → 접수중·접수전 글만 상세 조회 → policies upsert → 안 보이는 글 비활성화.
// 파서는 scrapers/ 아래 사이트별 파일에 있다. 사이트를 더하려면 같은 모양의 파일을 만들고 SITES에 넣는다.
import { createClient } from '@supabase/supabase-js'
import * as ulsan from './scrapers/ulsanyouth.ts'

const UA = 'youthfit-bot (+https://github.com/710pk/benefit-map) polite daily crawler'
const DELAY_MS = 1000
const MAX_PAGES = 25
const STOP_AFTER_EMPTY_PAGES = 3 // 열린 글이 3페이지 연속 없으면 이후는 옛 글로 보고 멈춘다

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function get(url: string, log: (m: string) => void): Promise<string> {
  let lastErr = ''
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html' } })
      if (res.ok) return await res.text()
      lastErr = `HTTP ${res.status}`
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e)
    }
    log(`${url.slice(-60)} ${lastErr} (시도 ${attempt})`)
    await sleep(1500 * attempt)
  }
  throw new Error(`요청 실패: ${url} — ${lastErr}`)
}

export interface YouthSiteEnv {
  supabaseUrl: string
  supabaseSecretKey: string
}

export async function runUlsanYouthSync(env: YouthSiteEnv, log: (m: string) => void = console.log) {
  const db = createClient(env.supabaseUrl, env.supabaseSecretKey, { auth: { persistSession: false } })
  const startedAt = new Date().toISOString()
  const { data: run, error: runErr } = await db.from('sync_runs').insert({ started_at: startedAt, source: ulsan.SOURCE }).select('id').single()
  if (runErr) throw runErr

  try {
    const open: ulsan.ListItem[] = []
    const seen = new Set<string>()
    let emptyStreak = 0
    for (let page = 1; page <= MAX_PAGES; page++) {
      const { items } = ulsan.parseList(await get(ulsan.listUrl(page), log))
      if (page === 1 && items.length === 0) throw new Error('목록에서 글을 하나도 읽지 못했어요 (사이트 구조가 바뀌었을 수 있어요). 기존 데이터는 그대로 둡니다.')
      const fresh = items.filter((i) => !seen.has(i.id))
      fresh.forEach((i) => seen.add(i.id))
      const openHere = fresh.filter((i) => i.status === '접수중' || i.status === '접수전')
      open.push(...openHere)
      emptyStreak = openHere.length ? 0 : emptyStreak + 1
      if (!fresh.length || emptyStreak >= STOP_AFTER_EMPTY_PAGES) break
      await sleep(DELAY_MS)
    }
    log(`열린 글 ${open.length}건 (확인한 글 ${seen.size}건)`)

    const syncedAt = new Date().toISOString()
    const rows = []
    for (const item of open) {
      await sleep(DELAY_MS)
      const detail = ulsan.parseView(await get(ulsan.viewUrl(item.id), log))
      if (!detail.title && !item.title) continue
      rows.push(ulsan.toPolicyRow(item, detail, syncedAt))
    }
    if (rows.length) {
      const { error } = await db.from('policies').upsert(rows, { onConflict: 'id' })
      if (error) throw new Error(`upsert: ${error.message}`)
    }
    const { data: deactivated, error: deErr } = await db.rpc('deactivate_unseen', { run_started: startedAt, id_prefix: `${ulsan.SOURCE}:` })
    if (deErr) throw deErr

    const summary = { fetched: seen.size, upserted: rows.length, deactivated: deactivated as number }
    await db.from('sync_runs').update({ ...summary, status: 'ok', finished_at: new Date().toISOString() }).eq('id', run.id)
    log(`완료: ${JSON.stringify(summary)}`)
    return summary
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    await db.from('sync_runs').update({ status: 'error', error: message, finished_at: new Date().toISOString() }).eq('id', run.id)
    throw e
  }
}
