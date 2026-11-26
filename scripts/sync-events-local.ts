// 축제·행사 동기화를 내 PC에서 한 번 돌린다. 실행: npm run sync:events
import fs from 'node:fs'
import path from 'node:path'
import { runEventsSync } from '../src/lib/tourapi.ts'

const dir = path.join(process.env.LOCALAPPDATA ?? '', 'benefit-map')
const readEnv = (f: string) =>
  Object.fromEntries(fs.readFileSync(path.join(dir, f), 'utf8').split(/\r?\n/).filter(Boolean).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]))
const env = { ...readEnv('supabase.env'), ...readEnv('tourapi.env') }
const t0 = Date.now()
await runEventsSync({ tourApiKey: env.TOURAPI_KEY, supabaseUrl: env.SUPABASE_URL, supabaseSecretKey: env.SUPABASE_SECRET_KEY })
console.log(`${((Date.now() - t0) / 1000).toFixed(1)}초`)
