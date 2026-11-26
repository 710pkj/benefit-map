import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

/** 북마크 집합과 켜고 끄는 함수. 정책(bookmarks)과 축제(event_bookmarks)가 같은 모양이라 테이블만 바꿔 쓴다. */
function useIdBookmarks(session: Session | null | undefined, table: 'bookmarks' | 'event_bookmarks', column: 'policy_id' | 'event_id') {
  const userId = session?.user.id
  const [ids, setIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!userId) return setIds(new Set())
    supabase.from(table).select(column).then(({ data }) => setIds(new Set((data ?? []).map((r) => (r as unknown as Record<string, string>)[column]))))
  }, [userId, table, column])

  const toggle = useCallback(
    async (id: string) => {
      if (!userId) return
      const had = ids.has(id)
      const apply = (on: boolean) =>
        setIds((prev) => {
          const next = new Set(prev)
          if (on) next.add(id)
          else next.delete(id)
          return next
        })
      apply(!had) // 먼저 화면에 반영하고, 실패하면 되돌린다
      const { error } = had
        ? await supabase.from(table).delete().eq('user_id', userId).eq(column, id)
        : await supabase.from(table).insert({ user_id: userId, [column]: id })
      if (error) apply(had)
    },
    [ids, userId, table, column],
  )

  return { ids, toggle }
}

export const useBookmarks = (session: Session | null | undefined) => useIdBookmarks(session, 'bookmarks', 'policy_id')
export const useEventBookmarks = (session: Session | null | undefined) => useIdBookmarks(session, 'event_bookmarks', 'event_id')
