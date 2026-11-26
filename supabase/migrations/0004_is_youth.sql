-- 청년 정책 표시 (기본 화면이 청년 중심이라 검색·정렬에 쓴다).
-- 제목·요약에 '청년'이 있거나, 나이 범위가 청년에 가깝다(시작 15~24세, 끝 29~39세).
-- 임신·출산·아동 관련 제목은 나이 범위만으로는 청년으로 보지 않는다 (예: 출산 지원 만 18~44세).
alter table public.policies add column if not exists is_youth boolean generated always as (
  title ~ '청년'
  or coalesce(summary, '') ~ '청년'
  or (min_age between 15 and 24 and max_age between 29 and 39 and title !~ '임신|출산|산모|난임|임산부|영유아|아동')
) stored;
create index if not exists policies_youth_idx on public.policies (is_youth) where is_active and is_personal;
