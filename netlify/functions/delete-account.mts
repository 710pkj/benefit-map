// 회원 탈퇴: 로그인한 본인 계정을 지운다. profiles·bookmarks는 on delete cascade로 같이 지워진다.
import type { Config } from '@netlify/functions'
import { createClient } from '@supabase/supabase-js'

export default async (req: Request) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 })
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return new Response('unauthorized', { status: 401 })

  const admin = createClient(process.env.SUPABASE_URL ?? '', process.env.SUPABASE_SECRET_KEY ?? '', {
    auth: { persistSession: false },
  })
  const { data, error } = await admin.auth.getUser(token)
  if (error || !data.user) return new Response('unauthorized', { status: 401 })

  const { error: delErr } = await admin.auth.admin.deleteUser(data.user.id)
  if (delErr) return new Response(delErr.message, { status: 500 })
  return new Response(null, { status: 204 })
}

export const config: Config = { path: '/api/delete-account' }
