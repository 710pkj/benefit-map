-- 정책 출처 구분: 행안부(gov24) 외에 지역 청년포털에서 수집한 글도 policies에 넣는다.
alter table public.policies add column if not exists source text not null default 'gov24';
-- 청년 전용 포털에서 온 정책은 제목에 '청년'이 없어도 청년 정책으로 본다.
alter table public.policies add column if not exists youth_source boolean not null default false;

drop index if exists public.policies_youth_idx;
alter table public.policies drop column is_youth;
alter table public.policies add column is_youth boolean generated always as (
  youth_source
  or title ~ '청년'
  or coalesce(summary, '') ~ '청년'
  or (min_age between 15 and 24 and max_age between 29 and 39 and title !~ '임신|출산|산모|난임|임산부|영유아|아동')
) stored;
create index policies_youth_idx on public.policies (is_youth) where is_active and is_personal;

alter table public.sync_runs add column if not exists source text not null default 'gov24';

-- 비활성화는 출처(id 접두사)별로만: 한 출처의 동기화가 다른 출처의 정책을 지우면 안 된다.
drop function if exists public.deactivate_unseen(timestamptz);
create or replace function public.deactivate_unseen(run_started timestamptz, id_prefix text default 'gov24:')
returns int language sql security invoker as $$
  with u as (
    update public.policies set is_active = false
    where is_active and synced_at < run_started and id like id_prefix || '%'
    returning 1
  ) select count(*)::int from u;
$$;
revoke execute on function public.deactivate_unseen(timestamptz, text) from public, anon, authenticated;
