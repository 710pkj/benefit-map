// 지역 청년포털(울산) 수집을 내 PC에서 한 번 돌린다. 실행: npm run sync:youth
import fs from 'node:fs'
import path from 'node:path'
import { runUlsanYouthSync } from '../src/lib/youthsites.ts'

const dir = path.join(process.env.LOCALAPPDATA ?? '', 'benefit-map')
const env = Object.fromEntries(
  fs.readFileSync(path.join(dir, 'supabase.env'), 'utf8').split(/\r?\n/).filter(Boolean).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
)
const t0 = Date.now()
await runUlsanYouthSync({ supabaseUrl: env.SUPABASE_URL, supabaseSecretKey: env.SUPABASE_SECRET_KEY })
console.log(`${((Date.now() - t0) / 1000).toFixed(1)}초`)
