// 판정할 후보 정책을 가볍게 가져온다. Supabase는 한 번에 최대 1,000행이라 나눠서 받는다.
import type { SupabaseClient } from '@supabase/supabase-js'
import { isExpired, judge, sortResults, type Judgement } from './match.ts'
import type { PolicyLite, Profile } from './types.ts'

const COLUMNS = 'id,title,category,sido,sigungu,apply_end,min_age,max_age,cond,text_flags,is_youth'
const PAGE = 1000

/**
 * 개인·가구 대상 정책 중 내 지역(또는 전국) 것만 가져온다.
 * 거주 시도를 모르면 지역 정책은 전부 '확인 필요'가 되어 목록만 어지러워지므로 전국 정책만 가져온다.
 */
export async function fetchCandidates(db: SupabaseClient, profile: Profile): Promise<PolicyLite[]> {
  const rows: PolicyLite[] = []
  for (let from = 0; ; from += PAGE) {
    let q = db
      .from('policies')
      .select(COLUMNS)
      .eq('is_active', true)
      .eq('is_personal', true)
      .order('id')
      .range(from, from + PAGE - 1)
    q = profile.sido ? q.or(`sido.is.null,sido.eq.${profile.sido}`) : q.is('sido', null)
    const { data, error } = await q
    if (error) throw error
    rows.push(...(data as PolicyLite[]))
    if (!data || data.length < PAGE) break
  }
  return rows
}

export type Result = Judgement & { policy: PolicyLite; expired: boolean }

export function evaluate(profile: Profile, policies: PolicyLite[], today = new Date()): Result[] {
  return sortResults(policies.map((policy) => ({ policy, expired: isExpired(policy.apply_end, today), ...judge(profile, policy, today) })))
}

export function countByStatus(results: Result[]) {
  return {
    likely: results.filter((r) => r.status === 'likely').length,
    check: results.filter((r) => r.status === 'check').length,
    missing: results.filter((r) => r.status === 'missing').length,
    no: results.filter((r) => r.status === 'no').length,
  }
}

export type Scope = 'region' | 'national'

/** 시도가 지정된 정책은 그 지역에서만 지원하는 '지역 정책', 없으면 '전국 단위 정책'. */
export function scopeOf(policy: PolicyLite): Scope {
  return policy.sido ? 'region' : 'national'
}

export function countByScope(items: { policy: PolicyLite }[]): Record<Scope, number> {
  const out: Record<Scope, number> = { region: 0, national: 0 }
  for (const i of items) out[scopeOf(i.policy)]++
  return out
}
