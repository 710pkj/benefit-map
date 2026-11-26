// 내 PC에서 정책 전체 동기화를 한 번 돌린다. 실행: npm run sync:local
// 키는 %LOCALAPPDATA%\benefit-map\ 의 gov24.env / supabase.env 에서 읽는다.
import fs from 'node:fs'
import path from 'node:path'
import { runSync } from '../src/lib/sync.ts'

const dir = path.join(process.env.LOCALAPPDATA ?? '', 'benefit-map')
const readEnv = (file: string) =>
  Object.fromEntries(
    fs.readFileSync(path.join(dir, file), 'utf8').split(/\r?\n/).filter(Boolean).map((l) => {
      const i = l.indexOf('=')
      return [l.slice(0, i), l.slice(i + 1)]
    }),
  )
const env = { ...readEnv('gov24.env'), ...readEnv('supabase.env') }

const t0 = Date.now()
await runSync({
  gov24Key: env.GOV24_API_KEY,
  supabaseUrl: env.SUPABASE_URL,
  supabaseSecretKey: env.SUPABASE_SECRET_KEY,
})
console.log(`${((Date.now() - t0) / 1000).toFixed(1)}초`)
