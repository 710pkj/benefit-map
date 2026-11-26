-- 프로필 화면의 시도·시군구 선택 목록. 정책 데이터에 실제로 나오는 지역만.
create or replace view public.regions with (security_invoker = true) as
  select distinct sido, sigungu
  from public.policies
  where is_active and sido is not null and sigungu is not null;

grant select on public.regions to anon, authenticated;
