// GitHub Actions에서 매일 도는 전체 동기화: 행안부 정책 → 관광공사 축제 → 울산청년포털.
// 키는 환경변수(GitHub 저장소 Secrets)로 받는다. 하나가 실패해도 나머지는 계속 돌리고, 끝에 실패가 있으면 종료 코드 1.
import { runSync } from '../src/lib/sync.ts'
import { runEventsSync } from '../src/lib/tourapi.ts'
import { runUlsanYouthSync } from '../src/lib/youthsites.ts'

const need = (k: string) => {
  const v = process.env[k]
  if (!v) throw new Error(`환경변수 ${k}가 없어요 (GitHub 저장소 Settings → Secrets 확인)`)
  return v
}
const supabaseUrl = need('SUPABASE_URL')
const supabaseSecretKey = need('SUPABASE_SECRET_KEY')

const jobs: [string, () => Promise<unknown>][] = [
  ['행안부 정책', () => runSync({ gov24Key: need('GOV24_API_KEY'), supabaseUrl, supabaseSecretKey })],
  ['관광공사 축제', () => runEventsSync({ tourApiKey: need('TOURAPI_KEY'), supabaseUrl, supabaseSecretKey })],
  ['울산청년포털', () => runUlsanYouthSync({ supabaseUrl, supabaseSecretKey })],
]

let failed = 0
for (const [name, run] of jobs) {
  const t0 = Date.now()
  try {
    await run()
    console.log(`✓ ${name} (${((Date.now() - t0) / 1000).toFixed(0)}초)`)
  } catch (e) {
    failed++
    console.error(`✗ ${name}: ${e instanceof Error ? e.message : e}`)
  }
}
if (failed) process.exit(1)
