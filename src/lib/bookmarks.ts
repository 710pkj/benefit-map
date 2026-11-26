import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

/** 내 북마크(정책 id 집합)와 켜고 끄는 함수. 로그아웃 상태면 비어 있고 toggle은 아무 일도 하지 않는다. */
export function useBookmarks(session: Session | null | undefined) {
  const userId = session?.user.id
  const [ids, setIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!userId) return setIds(new Set())
    supabase.from('bookmarks').select('policy_id').then(({ data }) => setIds(new Set((data ?? []).map((r) => r.policy_id as string))))
  }, [userId])

  const toggle = useCallback(
    async (policyId: string) => {
      if (!userId) return
      const had = ids.has(policyId)
      const apply = (on: boolean) =>
        setIds((prev) => {
          const next = new Set(prev)
          if (on) next.add(policyId)
          else next.delete(policyId)
          return next
        })
      apply(!had) // 먼저 화면에 반영하고, 실패하면 되돌린다
      const { error } = had
        ? await supabase.from('bookmarks').delete().eq('user_id', userId).eq('policy_id', policyId)
        : await supabase.from('bookmarks').insert({ user_id: userId, policy_id: policyId })
      if (error) apply(had)
    },
    [ids, userId],
  )

  return { ids, toggle }
}
