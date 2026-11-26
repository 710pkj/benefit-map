import { ageOn } from './match.ts'
import type { Profile } from './types.ts'

/** 아직 입력하지 않은 프로필 항목 이름. null = 미응답, 빈 배열 = '해당 없음'이라고 답한 것(응답으로 친다). */
export function missingFields(p: Profile | null): string[] {
  const out: string[] = []
  if (!p?.birth_date) out.push('생년월일')
  if (!p?.sido) out.push('거주 시도')
  else if (!p.sigungu) out.push('거주 시군구')
  if (!p?.gender_code) out.push('성별')
  if (!p?.income_code) out.push('소득 구간')
  if (p?.personal_codes == null) out.push('개인 특성')
  if (p?.household_codes == null) out.push('가구 특성')
  if (!p?.interests?.length) out.push('관심 분야')
  return out
}

/** 목록의 '청년 정책만 보기' 기본값. 서비스 기본은 청년 중심이라 켜 두고, 청년 나이대(만 19~39세)가 아님이 확인된 경우에만 끈다. */
export function defaultYouthOnly(birthDate: string | null | undefined, today: Date = new Date()): boolean {
  if (!birthDate) return true
  const age = ageOn(birthDate, today)
  return age >= 19 && age <= 39
}
