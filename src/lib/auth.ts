import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

/** 현재 로그인 세션. undefined = 확인 중, null = 로그아웃 상태. */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  return session
}

export function signInWithGoogle(returnPath = '/profile') {
  return supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}${returnPath}` },
  })
}

export function signOut() {
  return supabase.auth.signOut()
}

/** 회원 탈퇴 (Netlify 함수 /api/delete-account). 로컬 vite dev에서는 함수가 없어 실패한다 → `netlify dev`로 확인. */
export async function deleteAccount(session: Session) {
  const res = await fetch('/api/delete-account', {
    method: 'POST',
    headers: { Authorization: `Bearer ${session.access_token}` },
  })
  if (!res.ok) throw new Error(`탈퇴 실패 (${res.status})`)
  await supabase.auth.signOut()
}
