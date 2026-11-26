// supabase/migrations/*.sql 을 순서대로 적용한다 (적용 기록: public._migrations).
// 실행: node scripts/db-migrate.mjs
// 비밀번호: %LOCALAPPDATA%\benefit-map\supabase-db-password.txt, 프로젝트: supabase.env
import fs from 'node:fs'
import path from 'node:path'
import pg from 'pg'

const dir = path.join(process.env.LOCALAPPDATA, 'benefit-map')
const env = Object.fromEntries(
  fs.readFileSync(path.join(dir, 'supabase.env'), 'utf8').split(/\r?\n/).filter(Boolean).map((l) => l.split(/=(.*)/s).slice(0, 2)),
)
const password = fs.readFileSync(path.join(dir, 'supabase-db-password.txt'), 'utf8').trim()
const ref = env.SUPABASE_PROJECT_REF

// Supavisor 세션 모드(5432). 호스트는 프로젝트마다 aws-0 / aws-1 중 하나.
async function connect() {
  for (const host of ['aws-1-ap-northeast-2.pooler.supabase.com', 'aws-0-ap-northeast-2.pooler.supabase.com']) {
    const client = new pg.Client({ host, port: 5432, user: `postgres.${ref}`, password, database: 'postgres', ssl: { rejectUnauthorized: false } })
    try {
      await client.connect()
      console.log('connected via', host)
      return client
    } catch (e) {
      console.log('failed', host, e.message)
    }
  }
  throw new Error('could not connect to pooler')
}

const client = await connect()
await client.query('create table if not exists public._migrations (name text primary key, applied_at timestamptz default now())')
await client.query('alter table public._migrations enable row level security')
const done = new Set((await client.query('select name from public._migrations')).rows.map((r) => r.name))
const files = fs.readdirSync('supabase/migrations').filter((f) => f.endsWith('.sql')).sort()
for (const f of files) {
  if (done.has(f)) continue
  const sql = fs.readFileSync(path.join('supabase/migrations', f), 'utf8')
  await client.query('begin')
  try {
    await client.query(sql)
    await client.query('insert into public._migrations(name) values ($1)', [f])
    await client.query('commit')
    console.log('applied', f)
  } catch (e) {
    await client.query('rollback')
    console.error('FAILED', f, e.message)
    process.exitCode = 1
    break
  }
}
await client.end()
