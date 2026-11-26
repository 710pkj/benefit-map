// 매일 03:00 KST(18:00 UTC)에 백그라운드 동기화 함수를 깨운다.
// 예약 함수는 30초 제한이라 직접 수집하지 않는다. 정식 배포에서만 일정대로 돈다.
import type { Config, Context } from '@netlify/functions'

export default async (_req: Request, context: Context) => {
  const base = context.site.url ?? process.env.URL
  const res = await fetch(`${base}/.netlify/functions/sync-policies-background`, {
    method: 'POST',
    headers: { 'x-sync-secret': process.env.SYNC_SECRET ?? '' },
  })
  console.log('sync triggered', res.status)
}

export const config: Config = { schedule: '0 18 * * *' }
