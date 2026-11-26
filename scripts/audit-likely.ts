// '가능성 높음'으로 나온 정책의 원문에 구조화되지 않은 제한 조건이 있는지 점검한다. 실행: node scripts/audit-likely.ts
import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'
import path from 'node:path'
import { evaluate, fetchCandidates } from '../src/lib/candidates.ts'
import type { Profile } from '../src/lib/types.ts'

const dir = path.join(process.env.LOCALAPPDATA ?? '', 'benefit-map')
const env = Object.fromEntries(fs.readFileSync(path.join(dir, 'supabase.env'), 'utf8').split(/\r?\n/).filter(Boolean).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]))
const db = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } })
const { data } = await db.from('profiles').select('*').limit(1).single()
const { user_id: _u, privacy_agreed_at: _a, updated_at: _t, ...profile } = data as Profile & Record<string, unknown>
const likely = evaluate(profile as Profile, await fetchCandidates(db, profile as Profile)).filter((r) => r.status === 'likely')

const texts = new Map<string, string>()
for (let i = 0; i < likely.length; i += 100) {
  const ids = likely.slice(i, i + 100).map((r) => r.policy.id)
  const { data: rows } = await db.from('policies').select('id,target_text,criteria_text').in('id', ids)
  for (const r of rows ?? []) texts.set(r.id, `${r.target_text ?? ''}\n${r.criteria_text ?? ''}`)
}
const RULES: Record<string, RegExp> = {
  소득: /중위소득|소득\s*(인정액|기준|이하|하위|평가)|소득이\s|월\s*소득|연\s*소득|건강보험료|차상위|기초생활|수급(자|권자)|저소득/,
  재산: /재산\s*(기준|이하|이)|자산\s*(기준|이하)|금융재산/,
  연령: /만\s*\d+\s*세|\d+\s*세\s*(이상|이하|미만)|고령|노인|어르신|청소년|아동|영유아|영아/,
  대상특성: /임산부|장애인|장애|보훈|유공자|한부모|다문화|북한이탈|농업인|어업인|참전|독립유공|중증|희귀|질환|환자|난임/,
}
const hit: Record<string, number> = {}
let any = 0
const samples: string[] = []
for (const r of likely) {
  const t = texts.get(r.policy.id) ?? ''
  const m = Object.entries(RULES).filter(([, re]) => re.test(t)).map(([k]) => k)
  for (const k of m) hit[k] = (hit[k] ?? 0) + 1
  if (m.length) { any++; if (samples.length < 12) samples.push(`${r.policy.title} → ${m.join(',')}`) }
}
console.log({ likely: likely.length, 원문에_제한_단서_있음: any, 단서별: hit })
console.log(samples.join('\n'))
