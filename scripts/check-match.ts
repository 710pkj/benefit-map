// 저장된 프로필로 실제 판정을 돌려 본다 (분포 확인용). 실행: node scripts/check-match.ts
import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'
import path from 'node:path'
import { countByStatus, evaluate, fetchCandidates } from '../src/lib/candidates.ts'
import type { Profile } from '../src/lib/types.ts'

const dir = path.join(process.env.LOCALAPPDATA ?? '', 'benefit-map')
const env = Object.fromEntries(
  fs.readFileSync(path.join(dir, 'supabase.env'), 'utf8').split(/\r?\n/).filter(Boolean).map((l) => {
    const i = l.indexOf('=')
    return [l.slice(0, i), l.slice(i + 1)]
  }),
)
const db = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } })

const { data } = await db.from('profiles').select('*').limit(1).single()
const { user_id: _u, privacy_agreed_at: _a, updated_at: _t, ...profile } = data as Profile & Record<string, unknown>
console.log('profile:', JSON.stringify(profile))

const t0 = Date.now()
const candidates = await fetchCandidates(db, profile as Profile)
const t1 = Date.now()
const results = evaluate(profile as Profile, candidates)
console.log(`후보 ${candidates.length}건 조회 ${t1 - t0}ms, 판정 ${Date.now() - t1}ms`, countByStatus(results))

const label = (r: (typeof results)[number]) =>
  `[${r.score}] ${r.policy.title} (${r.policy.sido ? r.policy.sido + ' ' + (r.policy.sigungu ?? '') : '전국'}) ` +
  r.checks.map((c) => `${c.label}:${c.result}`).join(' ')
for (const status of ['likely', 'check'] as const) {
  console.log(`\n== ${status} 상위 8 ==`)
  results.filter((r) => r.status === status).slice(0, 8).forEach((r) => console.log(label(r)))
}
// 확인 필요의 이유 분포
const why: Record<string, number> = {}
for (const r of results.filter((x) => x.status === 'check')) for (const c of r.checks.filter((c) => c.result === 'unknown')) why[c.label] = (why[c.label] ?? 0) + 1
console.log('\n확인 필요 사유(중복 포함):', why)
