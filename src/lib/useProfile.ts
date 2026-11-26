import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { Profile } from './types'

const FIELDS = 'birth_date,sido,sigungu,gender_code,income_code,personal_codes,household_codes,interests'

/** 내 프로필. undefined = 불러오는 중, null = 아직 저장한 적 없음. */
export function useProfile(session: Session | null | undefined): Profile | null | undefined {
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined)
  const userId = session?.user.id
  useEffect(() => {
    if (!userId) return setProfile(session === undefined ? undefined : null)
    supabase.from('profiles').select(FIELDS).eq('user_id', userId).maybeSingle().then(({ data }) => setProfile(data as Profile | null))
  }, [userId, session])
  return profile
}
