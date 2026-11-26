// 정책 전체 동기화 (백그라운드 함수, 최대 15분). sync-trigger가 매일 호출한다.
// 아무나 부르지 못하게 x-sync-secret 헤더를 확인한다.
import type { Config } from '@netlify/functions'
import { runSync } from '../../src/lib/sync.ts'

export default async (req: Request) => {
  if (req.headers.get('x-sync-secret') !== process.env.SYNC_SECRET) {
    return new Response('unauthorized', { status: 401 })
  }
  await runSync({
    gov24Key: process.env.GOV24_API_KEY ?? '',
    supabaseUrl: process.env.SUPABASE_URL ?? '',
    supabaseSecretKey: process.env.SUPABASE_SECRET_KEY ?? '',
  })
}

export const config: Config = { background: true }
