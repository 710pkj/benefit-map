// 매일 03:00 KST(18:00 UTC)에 동기화 백그라운드 함수들을 깨운다.
// 예약 함수는 30초 제한이라 직접 수집하지 않는다. 정식 배포에서만 일정대로 돈다.
import type { Config, Context } from '@netlify/functions'

const JOBS = ['sync-policies-background', 'sync-events-background', 'sync-youth-background']

export default async (_req: Request, context: Context) => {
  const base = context.site.url ?? process.env.URL
  const results = await Promise.all(
    JOBS.map(async (name) => {
      const res = await fetch(`${base}/.netlify/functions/${name}`, {
        method: 'POST',
        headers: { 'x-sync-secret': process.env.SYNC_SECRET ?? '' },
      })
      return `${name}:${res.status}`
    }),
  )
  console.log('sync triggered', results.join(' '))
}

export const config: Config = { schedule: '0 18 * * *' }
