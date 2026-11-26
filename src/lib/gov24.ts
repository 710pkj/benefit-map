// 행안부 공공서비스(혜택) API 응답 → policies 행 변환.
// Node(동기화 함수·스크립트)와 브라우저 양쪽에서 쓰므로 외부 의존성 없이 작성한다.

export type Gov24Row = Record<string, string | null>

/** 광역시도 16곳 (소관기관유형=광역시도의 실제 이름, 2026-11 기준). */
export const SIDO = [
  '서울특별시', '부산광역시', '대구광역시', '인천광역시', '전남광주통합특별시', '대전광역시',
  '울산광역시', '세종특별자치시', '경기도', '강원특별자치도', '충청북도', '충청남도',
  '전북특별자치도', '경상북도', '경상남도', '제주특별자치도',
] as const

const NATIONAL_TYPES = new Set(['중앙행정기관', '공공기관'])

export interface Region {
  scope: 'national' | 'local'
  sido: string | null
  sigungu: string | null
}

/** "울산광역시 남구" → 울산광역시/남구, "경기도교육청" → 경기도/null. 시도로 시작하지 않으면 null. */
export function parseRegionName(name: string): { sido: string; sigungu: string | null } | null {
  const n = name.trim()
  const sido = SIDO.find((s) => n.startsWith(s))
  if (!sido) return null
  const rest = n.slice(sido.length)
  const m = rest.match(/^\s+(\S+?(?:시|군|구))(?:\s|$)/)
  return { sido, sigungu: m ? m[1] : null }
}

/** 지자체 행(시군구·광역시도)에서 소관기관코드 → 지역 표를 만든다. 지방공기업·출연기관은 상위 지자체 코드를 쓴다. */
export function buildRegionIndex(rows: Gov24Row[]): Map<string, { sido: string; sigungu: string | null }> {
  const index = new Map<string, { sido: string; sigungu: string | null }>()
  for (const r of rows) {
    if (r['소관기관유형'] !== '시군구' && r['소관기관유형'] !== '광역시도') continue
    const code = r['소관기관코드']
    const parsed = r['소관기관명'] ? parseRegionName(r['소관기관명']) : null
    if (code && parsed && !index.has(code)) index.set(code, parsed)
  }
  return index
}

export function resolveRegion(row: Gov24Row, index: Map<string, { sido: string; sigungu: string | null }>): Region {
  if (NATIONAL_TYPES.has(row['소관기관유형'] ?? '')) return { scope: 'national', sido: null, sigungu: null }
  const byName = row['소관기관명'] ? parseRegionName(row['소관기관명']) : null
  const found = byName ?? (row['소관기관코드'] ? index.get(row['소관기관코드']) : undefined)
  if (found) return { scope: 'local', ...found }
  return { scope: 'local', sido: null, sigungu: null } // 지역 기관인데 지역을 못 찾음 → 판정 때 확인 필요
}

/** 실제로 있는 날짜면 'YYYY-MM-DD', 아니면 null ("2024.4.31." 같은 원문 오타 방지). */
function isoDate(y: number, mo: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, mo - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/** 신청기한 원문에서 마지막 날짜(마감일)를 뽑는다. 연도가 있는 날짜만 인정. */
export function parseApplyEnd(text: string | null): string | null {
  if (!text) return null
  const re = /(20\d{2})\s*[.\-년/]\s*(\d{1,2})\s*[.\-월/]\s*(\d{1,2})/g
  let last: string | null = null
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    const iso = isoDate(Number(m[1]), Number(m[2]), Number(m[3]))
    if (iso) last = iso
  }
  // "2026. 2. 2.~11. 30." / "2026년 8월 12일~ 9월 9일" 처럼 마감 쪽에 연도가 빠진 경우: 시작 연도를 이어받는다.
  const tailRe = /(20\d{2})\s*[.년]\s*\d{1,2}\s*[.월]\s*\d{1,2}\s*[.일]?\s*~\s*(\d{1,2})\s*[.월]\s*(\d{1,2})/g
  while ((m = tailRe.exec(text))) {
    const cand = isoDate(Number(m[1]), Number(m[2]), Number(m[3]))
    if (cand && (!last || cand > last)) last = cand
  }
  return last
}

/** JA0110/JA0111: 하한 0, 상한 100 이상(120·200·999)은 제한 없음으로 본다. */
export function parseAge(cond: Gov24Row | undefined): { min_age: number | null; max_age: number | null } {
  const num = (v: unknown) => (v == null || v === '' ? null : Number(v))
  const min = num(cond?.['JA0110'])
  const max = num(cond?.['JA0111'])
  return {
    min_age: min != null && Number.isFinite(min) && min > 0 ? min : null,
    max_age: max != null && Number.isFinite(max) && max < 100 ? max : null,
  }
}

const INCOME_RE = /중위소득|소득\s*(인정액|기준|이하|하위|평가)|소득이\s|월\s*소득|연\s*소득|건강보험료|차상위|기초생활|수급(자|권자)|저소득|재산\s*(기준|이하|이)|자산\s*(기준|이하)|금융재산/
const TARGET_RE = /임산부|장애인|장애|보훈|유공자|한부모|다문화|북한이탈|농업인|어업인|참전|독립유공|중증|희귀|질환|환자|난임|고령|노인|어르신|영유아|영아/

/**
 * 원문에서 구조화되지 않은 제한 조건의 단서를 찾는다. JA 코드는 조건이 없을 때 전부 Y로 오는 경우가 많아
 * (실데이터: 소득 코드 전부 Y 7,731건) 코드만 믿으면 '가능성 높음'이 부풀려진다.
 */
export function textFlags(target: string | null | undefined, criteria: string | null | undefined): string[] {
  const t = `${target ?? ''}
${criteria ?? ''}`
  const flags: string[] = []
  if (INCOME_RE.test(t)) flags.push('income')
  if (TARGET_RE.test(t)) flags.push('target')
  return flags
}

export function parseCondCodes(cond: Gov24Row | undefined): string[] {
  if (!cond) return []
  return Object.entries(cond)
    .filter(([k, v]) => /^JA\d{4}$/.test(k) && k !== 'JA0110' && k !== 'JA0111' && v === 'Y')
    .map(([k]) => k)
    .sort()
}

/** "20261110202941" → ISO 문자열 (KST) */
export function parseStamp(s: string | null): string | null {
  const m = s?.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/)
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+09:00` : null
}

export function toPolicyRow(
  list: Gov24Row,
  detail: Gov24Row | undefined,
  cond: Gov24Row | undefined,
  index: Map<string, { sido: string; sigungu: string | null }>,
  syncedAt: string,
) {
  const region = resolveRegion(list, index)
  const targetText = detail?.['지원대상'] ?? list['지원대상']
  const criteriaText = detail?.['선정기준'] ?? list['선정기준']
  const period = list['신청기한'] ?? detail?.['신청기한'] ?? null
  return {
    id: `gov24:${list['서비스ID']}`,
    title: list['서비스명'] ?? '(이름 없음)',
    summary: list['서비스목적요약'],
    category: list['서비스분야'],
    user_type: list['사용자구분'],
    org_name: list['소관기관명'],
    org_type: list['소관기관유형'],
    org_code: list['소관기관코드'],
    region_scope: region.scope,
    sido: region.sido,
    sigungu: region.sigungu,
    target_text: targetText,
    criteria_text: criteriaText,
    text_flags: textFlags(targetText, criteriaText),
    benefit_text: detail?.['지원내용'] ?? list['지원내용'],
    support_type: list['지원유형'],
    apply_method: detail?.['신청방법'] ?? list['신청방법'],
    apply_period_text: period,
    apply_period_type: list['신청기한유형'],
    apply_end: parseApplyEnd(period),
    apply_url: detail?.['온라인신청사이트URL'] ?? null,
    detail_url: list['상세조회URL'],
    contact: detail?.['문의처'] ?? list['전화문의'],
    required_docs: detail?.['구비서류'] ?? null,
    ...parseAge(cond),
    cond: parseCondCodes(cond),
    raw: { list, detail: detail ?? null, cond: cond ?? null },
    source_updated_at: parseStamp(list['수정일시']),
    synced_at: syncedAt,
    is_active: true,
  }
}

export type PolicyRow = ReturnType<typeof toPolicyRow>
