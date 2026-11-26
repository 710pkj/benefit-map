// 행안부 supportConditions의 JA 코드 정의.
// 프로필도 같은 코드를 저장하므로, 판정은 코드 집합의 교집합으로 끝난다.

export type GroupKey = 'gender' | 'income' | 'personal' | 'household'

export type ProfileField = 'gender_code' | 'income_code' | 'personal_codes' | 'household_codes'

export interface CodeGroup {
  key: GroupKey
  label: string
  field: ProfileField
  codes: Record<string, string>
  /** "해당사항없음" 코드. 정책에 이 코드가 걸려 있으면 그 그룹은 제한 없음으로 본다. */
  noneCode?: string
  /** 서비스가 수집하지 않는 코드(민감정보). 이것 때문에 안 맞으면 불일치 대신 확인 필요. */
  notCollected?: string[]
}

export const GROUPS: CodeGroup[] = [
  {
    key: 'gender',
    label: '성별',
    field: 'gender_code',
    codes: { JA0101: '남성', JA0102: '여성' },
  },
  {
    key: 'income',
    label: '소득',
    field: 'income_code',
    codes: {
      JA0201: '중위소득 0~50%',
      JA0202: '중위소득 51~75%',
      JA0203: '중위소득 76~100%',
      JA0204: '중위소득 101~200%',
      JA0205: '중위소득 200% 초과',
    },
  },
  {
    key: 'personal',
    label: '개인 특성',
    field: 'personal_codes',
    noneCode: 'JA0322',
    notCollected: ['JA0328', 'JA0329', 'JA0330'],
    codes: {
      JA0301: '예비부모·난임',
      JA0302: '임산부',
      JA0303: '출산·입양',
      JA0313: '농업인',
      JA0314: '어업인',
      JA0315: '축산업인',
      JA0316: '임업인',
      JA0317: '초등학생',
      JA0318: '중학생',
      JA0319: '고등학생',
      JA0320: '대학생·대학원생',
      JA0322: '해당사항 없음',
      JA0326: '근로자·직장인',
      JA0327: '구직자·실업자',
      JA0328: '장애인',
      JA0329: '국가보훈대상자',
      JA0330: '질병·질환자',
    },
  },
  {
    key: 'household',
    label: '가구 특성',
    field: 'household_codes',
    noneCode: 'JA0410',
    codes: {
      JA0401: '다문화가족',
      JA0402: '북한이탈주민',
      JA0403: '한부모·조손가정',
      JA0404: '1인 가구',
      JA0410: '해당사항 없음',
      JA0411: '다자녀가구',
      JA0412: '무주택세대',
      JA0413: '신규 전입',
      JA0414: '확대가족',
    },
  },
]

export const AGE_MIN_CODE = 'JA0110'
export const AGE_MAX_CODE = 'JA0111'

/** 프로필 입력 화면에서 고를 수 있는 코드 (해당사항없음·민감정보 제외). */
export function selectableCodes(group: CodeGroup): [string, string][] {
  return Object.entries(group.codes).filter(
    ([code]) => code !== group.noneCode && !group.notCollected?.includes(code),
  )
}

export function codeLabel(code: string): string {
  for (const g of GROUPS) if (g.codes[code]) return g.codes[code]
  return code
}

export interface ConditionSummary {
  label: string
  restricted: boolean
  text: string
}

/**
 * 정책의 코드 조건을 사람이 읽는 형태로 요약한다. 조건이 없을 때 API가 코드를 전부 Y로 주므로
 * 그룹의 전부가 걸렸거나 "해당사항없음"이 걸렸으면 제한이 아니라 '지정 없음'으로 보여 준다
 * (match.ts의 판정 규칙과 같다).
 */
export function describeConditions(cond: string[]): ConditionSummary[] {
  return GROUPS.map((g) => {
    const flagged = cond.filter((c) => c in g.codes)
    const unrestricted =
      !flagged.length || flagged.length === Object.keys(g.codes).length || (!!g.noneCode && flagged.includes(g.noneCode))
    return {
      label: g.label,
      restricted: !unrestricted,
      text: unrestricted ? '지정 없음' : flagged.map((c) => g.codes[c]).join(', '),
    }
  })
}
