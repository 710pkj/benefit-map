// 한국관광공사 TourAPI(KorService2) 행사 → events 행. 변환은 순수 함수, 아래쪽 runEventsSync가 호출·저장한다.
import { createClient } from '@supabase/supabase-js'
import { parseRegionName } from './gov24.ts'

const BASE = 'https://apis.data.go.kr/B551011/KorService2'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

type Row = Record<string, string | undefined>

export function parseTourDate(s: string | undefined): string | null {
  const m = s?.match(/^(\d{4})(\d{2})(\d{2})/)
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const dt = new Date(Date.UTC(y, mo - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null
  return `${m[1]}-${m[2]}-${m[3]}`
}

/** 홈페이지 필드는 주소만 오기도, <a> 태그로 오기도 한다. http(s)만 받는다. */
export function extractHomepage(raw: string | undefined): string | null {
  if (!raw) return null
  const url = raw.match(/href=["']([^"']+)["']/i)?.[1] ?? raw.trim()
  return /^https?:\/\//i.test(url) ? url : null
}

/** 한국 시간 기준 오늘 (YYYYMMDD) — 서버가 UTC여도 '오늘 시작하는 행사'가 어긋나지 않게. */
export function kstToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(now)
    .replaceAll('-', '')
}

const stamp = (s: string | undefined) => {
  const m = s?.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/)
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+09:00` : null
}

export function toEventRow(list: Row, intro: Row | undefined, common: Row | undefined, syncedAt: string) {
  const start = parseTourDate(list.eventstartdate)
  const end = parseTourDate(list.eventenddate) ?? start
  if (!start || !end || !list.contentid || !list.title) return null
  const region = list.addr1 ? parseRegionName(list.addr1) : null
  return {
    id: `tour:${list.contentid}`,
    kind: 'festival' as const,
    title: list.title,
    summary: (common?.overview ?? '').replace(/\s+/g, ' ').trim().slice(0, 400) || null,
    place: intro?.eventplace || list.addr1 || null,
    sido: region?.sido ?? null,
    sigungu: region?.sigungu ?? null,
    start_date: start,
    end_date: end,
    host: intro?.sponsor1 || null,
    contact: list.tel || intro?.sponsor1tel || null,
    fee: intro?.usetimefestival || null,
    age_limit: intro?.agelimit || null,
    play_time: intro?.playtime || null,
    homepage: extractHomepage(common?.homepage),
    source_label: '한국관광공사',
    source_url: `https://search.naver.com/search.naver?query=${encodeURIComponent(list.title)}`,
    image_url: list.firstimage || null,
    raw: { contentid: list.contentid, modifiedtime: list.modifiedtime ?? null, copyright: list.cpyrhtDivCd ?? null },
    source_updated_at: stamp(list.modifiedtime),
    synced_at: syncedAt,
    is_active: true,
  }
}

export type EventRow = NonNullable<ReturnType<typeof toEventRow>>

async function call(op: string, key: string, params: Record<string, string>, log: (m: string) => void): Promise<Row[]> {
  const serviceKey = key.includes('%') ? key : encodeURIComponent(key)
  const qs = new URLSearchParams({ MobileOS: 'ETC', MobileApp: 'youthfit', _type: 'json', ...params }).toString()
  let lastErr = ''
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(`${BASE}/${op}?serviceKey=${serviceKey}&${qs}`)
      const text = await res.text()
      if (res.ok) {
        const j = JSON.parse(text)
        const code = j?.response?.header?.resultCode
        if (code === '0000') {
          const item = j.response.body.items?.item
          return Array.isArray(item) ? item : item ? [item] : []
        }
        lastErr = `resultCode ${code} ${j?.response?.header?.resultMsg ?? ''}`
      } else lastErr = `HTTP ${res.status} ${text.slice(0, 120)}`
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e)
    }
    log(`${op} ${lastErr} (시도 ${attempt})`)
    await sleep(1000 * attempt)
  }
  throw new Error(`${op} 실패: ${lastErr}`)
}

export interface EventsEnv {
  tourApiKey: string
  supabaseUrl: string
  supabaseSecretKey: string
}

/** 오늘(KST) 이후까지 이어지는 행사를 받아 events에 upsert하고, 이번에 안 보인 행사는 비활성화한다. */
export async function runEventsSync(env: EventsEnv, log: (m: string) => void = console.log) {
  const db = createClient(env.supabaseUrl, env.supabaseSecretKey, { auth: { persistSession: false } })
  const startedAt = new Date().toISOString()
  const { data: run, error: runErr } = await db.from('sync_runs').insert({ started_at: startedAt, source: 'tourapi' }).select('id').single()
  if (runErr) throw runErr
  try {
    const list = await call('searchFestival2', env.tourApiKey, { eventStartDate: kstToday(), numOfRows: '1000', pageNo: '1', arrange: 'C' }, log)
    if (!list.length) throw new Error('행사 목록이 비어 있어요. 기존 데이터는 그대로 둡니다.')
    log(`행사 ${list.length}건`)
    const syncedAt = new Date().toISOString()
    const rows: EventRow[] = []
    for (const item of list) {
      const [intro, common] = await Promise.all([
        call('detailIntro2', env.tourApiKey, { contentId: item.contentid ?? '', contentTypeId: '15' }, log).catch(() => []),
        call('detailCommon2', env.tourApiKey, { contentId: item.contentid ?? '' }, log).catch(() => []),
      ])
      const row = toEventRow(item, intro[0], common[0], syncedAt)
      if (row) rows.push(row)
      await sleep(150)
    }
    const { error } = await db.from('events').upsert(rows, { onConflict: 'id' })
    if (error) throw new Error(`upsert: ${error.message}`)
    const { data: gone, error: deErr } = await db.from('events').update({ is_active: false }).eq('is_active', true).lt('synced_at', startedAt).select('id')
    if (deErr) throw deErr
    const summary = { fetched: list.length, upserted: rows.length, deactivated: gone?.length ?? 0 }
    await db.from('sync_runs').update({ ...summary, status: 'ok', finished_at: new Date().toISOString() }).eq('id', run.id)
    log(`완료: ${JSON.stringify(summary)}`)
    return summary
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    await db.from('sync_runs').update({ status: 'error', error: message, finished_at: new Date().toISOString() }).eq('id', run.id)
    throw e
  }
}
