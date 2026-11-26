// 지역 청년포털(울산) 수집 (백그라운드 함수). sync-trigger가 매일 호출한다. x-sync-secret 헤더로 보호.
import type { Config } from '@netlify/functions'
import { runUlsanYouthSync } from '../../src/lib/youthsites.ts'

export default async (req: Request) => {
  if (req.headers.get('x-sync-secret') !== process.env.SYNC_SECRET) return new Response('unauthorized', { status: 401 })
  await runUlsanYouthSync({
    supabaseUrl: process.env.SUPABASE_URL ?? '',
    supabaseSecretKey: process.env.SUPABASE_SECRET_KEY ?? '',
  })
}

export const config: Config = { background: true }
