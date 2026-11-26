import { describe, expect, it } from 'vitest'
import { extractHomepage, kstToday, parseTourDate, toEventRow } from './tourapi'

const LIST = {
  contentid: '2802702', title: '포천백운계곡 동장군축제', addr1: '경기도 포천시 이동면 포화로 259', addr2: '',
  eventstartdate: '20261224', eventenddate: '20270209', tel: '', firstimage: 'https://tong.visitkorea.or.kr/a.jpg',
  modifiedtime: '20261117170859', cpyrhtDivCd: 'Type3',
}
const INTRO = { sponsor1: '백운계곡상인협동조합', sponsor1tel: '031-536-9917', eventplace: '백운계곡 일원', playtime: '09:00~17:00', agelimit: '', usetimefestival: '유료' }
const COMMON = { homepage: 'https://dongjangkun.com/index.php', overview: '서울에서 약 1시간 거리에 위치한 축제.' }

describe('parseTourDate', () => {
  it('YYYYMMDD → YYYY-MM-DD, 이상한 값은 null', () => {
    expect(parseTourDate('20261224')).toBe('2026-12-24')
    expect(parseTourDate('20261301')).toBeNull()
    expect(parseTourDate('')).toBeNull()
    expect(parseTourDate(undefined)).toBeNull()
  })
})

describe('extractHomepage', () => {
  it('주소만 있으면 그대로, a 태그면 href를 꺼낸다, http가 아니면 버린다', () => {
    expect(extractHomepage('https://a.kr/x')).toBe('https://a.kr/x')
    expect(extractHomepage('<a href="http://b.kr/y" target="_blank">홈페이지</a>')).toBe('http://b.kr/y')
    expect(extractHomepage('javascript:alert(1)')).toBeNull()
    expect(extractHomepage('')).toBeNull()
    expect(extractHomepage(undefined)).toBeNull()
  })
})

describe('toEventRow', () => {
  const row = toEventRow(LIST, INTRO, COMMON, '2026-11-26T00:00:00Z')!
  it('기본 정보를 채운다', () => {
    expect(row).toMatchObject({
      id: 'tour:2802702', kind: 'festival', title: '포천백운계곡 동장군축제',
      start_date: '2026-12-24', end_date: '2027-02-09', place: '백운계곡 일원',
      host: '백운계곡상인협동조합', fee: '유료', play_time: '09:00~17:00',
      homepage: 'https://dongjangkun.com/index.php', source_label: '한국관광공사', is_active: true,
    })
  })
  it('지역은 주소에서 읽는다 (areacode가 비어 있다)', () => {
    expect(row.sido).toBe('경기도')
    expect(row.sigungu).toBe('포천시')
  })
  it('전화는 행사 전화가 없으면 주최 전화로, 연령 제한이 비면 null', () => {
    expect(row.contact).toBe('031-536-9917')
    expect(row.age_limit).toBeNull()
  })
  it('홈페이지가 없어도 찾아볼 수 있게 검색 링크를 둔다', () => {
    const r = toEventRow(LIST, INTRO, { homepage: '', overview: '' }, 'x')!
    expect(r.homepage).toBeNull()
    expect(r.source_url).toContain('query=')
    expect(decodeURIComponent(r.source_url ?? '')).toContain('포천백운계곡 동장군축제')
  })
  it('소개글은 길면 자른다', () => {
    const r = toEventRow(LIST, INTRO, { homepage: '', overview: '가'.repeat(1000) }, 'x')!
    expect((r.summary ?? '').length).toBeLessThanOrEqual(400)
  })
  it('날짜가 없는 행사는 만들지 않는다', () => {
    expect(toEventRow({ ...LIST, eventstartdate: '' }, INTRO, COMMON, 'x')).toBeNull()
  })
})

describe('kstToday', () => {
  it('한국 시간 기준 날짜를 YYYYMMDD로 준다', () => {
    expect(kstToday(new Date('2026-11-26T16:00:00Z'))).toBe('20261127') // UTC 16시 = KST 다음날 01시
    expect(kstToday(new Date('2026-11-26T10:00:00Z'))).toBe('20261126')
  })
})
