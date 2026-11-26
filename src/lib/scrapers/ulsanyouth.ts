// 울산청년정책플랫폼(U-PAGE) '공모·지원사업' 게시판 수집기 (파서 부분: 네트워크 없음).
// 제목·짧은 요약·접수일정·원문 링크만 저장한다. 본문 전체와 이미지는 가져오지 않고, 원문으로 연결한다.
import * as cheerio from 'cheerio'

export const SOURCE = 'ulsanyouth'
export const SITE = 'https://www.ulsan.go.kr/s/ulsanyouth'
const BOARD_ID = 'BBS_0000000000000309'
const MENU_ID = '008001002000000000'

export type PostStatus = '접수중' | '접수전' | '마감' | null

export interface ListItem {
  id: string
  status: PostStatus
  title: string
  snippet: string
}

export interface PostDetail {
  title: string
  author: string | null
  postedAt: string | null
  applyStart: string | null
  applyEnd: string | null
  links: string[]
  body: string
}

export const listUrl = (page: number) => `${SITE}/bbs/list.ulsan?bbsId=${BOARD_ID}&mId=${MENU_ID}&page=${page}`
export const viewUrl = (id: string) => `${SITE}/bbs/view.ulsan?bbsId=${BOARD_ID}&mId=${MENU_ID}&dataId=${id}`

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

export function parseList(html: string): { total: number | null; items: ListItem[] } {
  const $ = cheerio.load(html)
  const totalText = $('.total_field .bold').first().text().replace(/[^\d]/g, '')
  const items: ListItem[] = []
  $('ul.bodo_list > li').each((_, li) => {
    const href = $(li).find('a[href*="dataId="]').first().attr('href') ?? ''
    const id = href.match(/dataId=(\d+)/)?.[1]
    if (!id) return
    const rawTitle = clean($(li).find('.tit').first().text())
    const status = (rawTitle.match(/^(접수중|접수전|마감)(?:\s|$)/)?.[1] ?? null) as PostStatus
    items.push({
      id,
      status,
      title: status ? rawTitle.slice(status.length).trim() : rawTitle,
      snippet: clean($(li).find('.txt').first().text()),
    })
  })
  return { total: totalText ? Number(totalText) : null, items }
}

const isoDate = (y: number, m: number, d: number): string | null => {
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

function parseRange(text: string): { start: string | null; end: string | null } {
  const dates = [...text.matchAll(/(20\d{2})-(\d{1,2})-(\d{1,2})/g)].map((m) => isoDate(Number(m[1]), Number(m[2]), Number(m[3])))
  return { start: dates[0] ?? null, end: dates.length > 1 ? (dates[dates.length - 1] ?? null) : null }
}

export function parseView(html: string): PostDetail {
  const $ = cheerio.load(html)
  const { start, end } = parseRange($('.w_schedule dd').first().text())
  const links = $('.link_zone a[href]').map((_, a) => $(a).attr('href') ?? '').get().filter((h) => /^https?:\/\//.test(h))
  const body = $('.txt_in p')
    .map((_, p) => clean($(p).text()))
    .get()
    .filter(Boolean)
    .join('\n')
  return {
    title: clean($('.real_tit').first().text()),
    author: clean($('.writer dd').first().text()) || null,
    postedAt: clean($('.w_date dd').first().text()) || null,
    applyStart: start,
    applyEnd: end,
    links,
    body,
  }
}

const CATEGORY_RULES: [string, RegExp][] = [
  ['주거·자립', /주거|월세|전세|임대|주택|자립/],
  ['고용·창업', /취업|일자리|채용|면접|창업|일경험|인턴|직업|자격증|구직/],
  ['보육·교육', /장학|교육|강좌|학자금|스터디|멘토링|캠프/],
  ['문화·환경', /문화|예술|공연|전시|체육|스포츠|여행|관광|환경/],
  ['보건·의료', /건강|의료|상담|심리|마음/],
]

export function guessCategory(text: string): string | null {
  return CATEGORY_RULES.find(([, re]) => re.test(text))?.[0] ?? null
}

const line = (body: string, key: RegExp) => body.match(new RegExp(`(?:^|\\n)[^\\n:：]{0,6}\\s*${key.source}\\s*[:：]\\s*([^\\n]+)`))?.[1]?.trim() ?? null

/** 게시글 하나를 policies 행으로 바꾼다 (gov24 행과 같은 칼럼). */
export function toPolicyRow(item: ListItem, d: PostDetail, syncedAt: string) {
  const title = d.title || item.title
  const org = title.match(/^[[(]\s*([^\])]+?)\s*[\])]/)?.[1] ?? d.author
  const period = d.applyStart && d.applyEnd ? `${d.applyStart} ~ ${d.applyEnd}` : d.applyEnd ?? d.applyStart
  return {
    id: `${SOURCE}:${item.id}`,
    source: SOURCE,
    youth_source: true,
    title,
    summary: (d.body.split('\n').find((l) => !l.startsWith('#')) ?? item.snippet).slice(0, 200) || null,
    category: guessCategory(`${title} ${d.body.slice(0, 300)}`),
    user_type: '개인',
    org_name: org,
    org_type: '지역 청년포털',
    org_code: null,
    region_scope: 'local' as const,
    sido: '울산광역시',
    sigungu: null,
    target_text: line(d.body, /대상/),
    criteria_text: null,
    benefit_text: d.body.slice(0, 800) || null,
    support_type: null,
    apply_method: line(d.body, /신청/),
    apply_period_text: period,
    apply_period_type: d.applyEnd ? '기간설정' : null,
    apply_end: d.applyEnd,
    apply_url: d.links[0] ?? null,
    detail_url: viewUrl(item.id),
    contact: line(d.body, /문의/),
    required_docs: null,
    min_age: null,
    max_age: null,
    cond: [] as string[],
    text_flags: [] as string[],
    raw: { status: item.status, postedAt: d.postedAt },
    source_updated_at: d.postedAt ? `${d.postedAt}T00:00:00+09:00` : null,
    synced_at: syncedAt,
    is_active: true,
  }
}
