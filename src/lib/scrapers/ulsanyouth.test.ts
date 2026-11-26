import { describe, expect, it } from 'vitest'
import { guessCategory, listUrl, parseList, parseView, toPolicyRow, viewUrl } from './ulsanyouth'

// 실제 사이트의 구조만 따라 만든 가짜 HTML (사이트 글을 저장소에 넣지 않는다)
const LIST = `
<div class="total_field"><span>전체 게시글 수 : 총 <span class="bold">654</span> 개</span></div>
<ul class="bodo_list">
 <li><a href="./view.do?mId=1&amp;bbsId=B&amp;dataId=100" onclick="fn_view('100');return false;">
   <div class="bodo_txt"><span class="notice">공지</span>
   <p class="tit"><span class="noti stat now">접수중</span> 고정 공지 참여자 모집</p><p class="txt">본문 미리보기 하나</p></div></a></li>
 <li><a href="./view.do?mId=1&amp;bbsId=B&amp;dataId=61320" onclick="fn_view('61320');return false;">
   <div class="bodo_txt"><p class="tit"><span>접수전</span> [센터] 창업 특강 &lt;안내&gt;</p><p class="txt">미리보기 둘</p></div></a></li>
 <li><a href="./view.do?mId=1&amp;bbsId=B&amp;dataId=61228" onclick="fn_view('61228');return false;">
   <div class="bodo_txt"><p class="tit"><span>마감</span> 지난 모집</p><p class="txt"></p></div></a></li>
 <li><a href="./view.do?mId=1&amp;bbsId=B&amp;dataId=61000" onclick="fn_view('61000');return false;">
   <div class="bodo_txt"><p class="tit">상태 표시가 없는 글</p></div></a></li>
</ul>`

const VIEW = `
<div class="top_field"><div class="title_here"><span class="real_tit">[울산청년지원센터] 청년 창업 이야기</span></div>
 <dl class="writer"><dt>작성자</dt><dd>울산청년지원센터</dd></dl>
 <dl class="w_date"><dt>작성일</dt><dd>2026-11-23</dd></dl>
 <dl class="w_schedule"><dt>접수일정</dt><dd>2026-11-23           ~ 2026-11-27          </dd></dl></div>
<div class="link_zone"><ul><li><span>링크 1</span> <a href="https://example.com/apply" target="_blank">https://example.com/apply</a></li></ul></div>
<div class="txt_in"><p>첫 줄 소개</p><p><br></p><p>📅 일시: 2026. 11. 27.(금) 15:00~18:00</p>
 <p>👥 대상: 로컬 창업에 관심 있는 청년 선착순 35명</p>
 <p>📲 신청: https://example.com/apply 또는 QR</p><p>☎ 문의: 울산청년지원센터 052-000-0000</p><p>#해시태그</p></div>`

describe('parseList', () => {
  it('총 게시글 수와 글 번호·상태·제목을 읽는다', () => {
    const { total, items } = parseList(LIST)
    expect(total).toBe(654)
    expect(items.map((i) => i.id)).toEqual(['100', '61320', '61228', '61000'])
    expect(items.map((i) => i.status)).toEqual(['접수중', '접수전', '마감', null])
  })
  it('제목에서 상태 글자를 떼고 HTML 엔티티를 풀어 준다', () => {
    const { items } = parseList(LIST)
    expect(items[1].title).toBe('[센터] 창업 특강 <안내>')
    expect(items[3].title).toBe('상태 표시가 없는 글')
    expect(items[1].snippet).toBe('미리보기 둘')
  })
  it('구조가 달라 글을 하나도 못 찾으면 빈 목록 (호출하는 쪽이 사이트 변경으로 판단)', () => {
    expect(parseList('<html><body>점검 중</body></html>')).toEqual({ total: null, items: [] })
  })
})

describe('parseView', () => {
  const v = parseView(VIEW)
  it('제목·작성자·작성일·접수일정·링크를 읽는다', () => {
    expect(v.title).toBe('[울산청년지원센터] 청년 창업 이야기')
    expect(v.author).toBe('울산청년지원센터')
    expect(v.postedAt).toBe('2026-11-23')
    expect(v.applyStart).toBe('2026-11-23')
    expect(v.applyEnd).toBe('2026-11-27')
    expect(v.links).toEqual(['https://example.com/apply'])
  })
  it('본문은 문단 단위 줄바꿈 텍스트로, 빈 문단은 뺀다', () => {
    expect(v.body.split('\n')[0]).toBe('첫 줄 소개')
    expect(v.body).not.toMatch(/\n\n/)
  })
  it('접수일정이 없거나 이상하면 null', () => {
    const none = parseView('<span class="real_tit">제목</span><div class="txt_in"><p>본문</p></div>')
    expect(none.applyStart).toBeNull()
    expect(none.applyEnd).toBeNull()
    const bad = parseView('<dl class="w_schedule"><dd>2026-13-45 ~ 상시</dd></dl>')
    expect(bad.applyEnd).toBeNull()
  })
})

describe('toPolicyRow', () => {
  const [, item] = parseList(LIST).items
  const row = toPolicyRow({ ...item, id: '61320' }, parseView(VIEW), '2026-11-26T00:00:00Z')
  it('울산광역시 청년 정책으로 만든다', () => {
    expect(row.id).toBe('ulsanyouth:61320')
    expect(row.source).toBe('ulsanyouth')
    expect(row.youth_source).toBe(true)
    expect(row.sido).toBe('울산광역시')
    expect(row.region_scope).toBe('local')
    expect(row.user_type).toBe('개인')
    expect(row.org_name).toBe('울산청년지원센터')
  })
  it('접수일정·신청 링크·원문 링크·본문에서 뽑은 항목을 채운다', () => {
    expect(row.apply_end).toBe('2026-11-27')
    expect(row.apply_period_text).toBe('2026-11-23 ~ 2026-11-27')
    expect(row.apply_url).toBe('https://example.com/apply')
    expect(row.detail_url).toBe(viewUrl('61320'))
    expect(row.target_text).toBe('로컬 창업에 관심 있는 청년 선착순 35명')
    expect(row.contact).toBe('울산청년지원센터 052-000-0000')
    expect(row.category).toBe('고용·창업')
  })
  it('구조화된 조건은 없으니 비워 둔다 (판정에서 확인 필요가 된다)', () => {
    expect(row.cond).toEqual([])
    expect(row.min_age).toBeNull()
    expect(row.text_flags).toEqual([])
    expect(row.is_active).toBe(true)
  })
  it('본문은 전부 가져오지 않고 짧게 자른다', () => {
    const long = parseView(`<div class="txt_in">${'<p>가나다라마바사아자차</p>'.repeat(200)}</div>`)
    const r = toPolicyRow({ id: '1', status: '접수중', title: 't', snippet: '' }, long, 'x')
    expect((r.benefit_text ?? '').length).toBeLessThanOrEqual(800)
    expect((r.summary ?? '').length).toBeLessThanOrEqual(200)
  })
})

describe('guessCategory / listUrl', () => {
  it('키워드로 분야를 짐작하고 모르면 null', () => {
    expect(guessCategory('청년 월세 지원')).toBe('주거·자립')
    expect(guessCategory('취업 면접 지원')).toBe('고용·창업')
    expect(guessCategory('장학금 안내')).toBe('보육·교육')
    expect(guessCategory('아무 관련 없는 글')).toBeNull()
  })
  it('목록 주소는 page로 넘긴다', () => {
    expect(listUrl(2)).toContain('page=2')
    expect(listUrl(1)).toContain('bbsId=BBS_0000000000000309')
  })
})
