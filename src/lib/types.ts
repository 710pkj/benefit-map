export interface Profile {
  birth_date: string | null // 'YYYY-MM-DD'
  sido: string | null
  sigungu: string | null
  gender_code: string | null
  income_code: string | null
  /** null = 미응답, [] = 해당 없음 */
  personal_codes: string[] | null
  household_codes: string[] | null
  interests: string[] | null
}

/** 판정에 필요한 정책 칸만 (목록 조회용 가벼운 형태). */
export interface PolicyLite {
  id: string
  title: string
  category: string | null
  sido: string | null
  sigungu: string | null
  apply_end: string | null
  min_age: number | null
  max_age: number | null
  cond: string[]
  /** 원문에 구조화되지 않은 제한 조건의 단서: 'income' | 'target' */
  text_flags: string[]
  /** 청년 정책 여부 (DB 계산 열) */
  is_youth: boolean
}

export interface Policy extends PolicyLite {
  summary: string | null
  user_type: string | null
  org_name: string | null
  org_type: string | null
  target_text: string | null
  criteria_text: string | null
  benefit_text: string | null
  support_type: string | null
  apply_method: string | null
  apply_period_text: string | null
  apply_url: string | null
  detail_url: string | null
  contact: string | null
}
