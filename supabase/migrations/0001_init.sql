-- 혜택모아 초기 스키마 (docs/design.md 4장)
create extension if not exists pg_trgm;

-- 1) 사용자 프로필: 값은 모두 직접 입력. 코드는 행안부 JA 코드를 그대로 저장한다.
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  birth_date date,
  sido text,
  sigungu text,
  gender_code text check (gender_code in ('JA0101', 'JA0102')),
  income_code text check (income_code in ('JA0201', 'JA0202', 'JA0203', 'JA0204', 'JA0205')),
  personal_codes text[],   -- null = 미응답, '{}' = 해당 없음
  household_codes text[],  -- null = 미응답, '{}' = 해당 없음
  interests text[],        -- 서비스분야 값 그대로
  privacy_agreed_at timestamptz not null,
  updated_at timestamptz not null default now()
);

-- 2) 정책: 행안부 API 원문 + 판정용 가공 값. 쓰기는 secret key(동기화 함수)만.
create table public.policies (
  id text primary key,                 -- 'gov24:' || 서비스ID
  title text not null,
  summary text,
  category text,                       -- 서비스분야
  user_type text,                      -- 사용자구분 ('개인||가구' 처럼 || 로 이어짐)
  is_personal boolean generated always as (coalesce(user_type, '') ~ '개인|가구') stored,
  org_name text,
  org_type text,                       -- 소관기관유형
  org_code text,                       -- 소관기관코드
  region_scope text not null default 'national' check (region_scope in ('national', 'local')),
  sido text,                           -- null + national = 전국
  sigungu text,
  target_text text,                    -- 지원대상 (원문)
  criteria_text text,                  -- 선정기준 (원문)
  benefit_text text,                   -- 지원내용 (원문)
  support_type text,                   -- 지원유형
  apply_method text,
  apply_period_text text,              -- 신청기한 (원문)
  apply_period_type text,              -- 신청기한유형
  apply_end date,                      -- 신청기한에서 날짜를 뽑을 수 있을 때만
  apply_url text,
  detail_url text,
  contact text,
  required_docs text,
  min_age smallint,
  max_age smallint,
  cond text[] not null default '{}',   -- 값이 Y인 JA 코드
  raw jsonb,
  source_updated_at timestamptz,
  synced_at timestamptz not null,
  is_active boolean not null default true
);
create index policies_region_idx on public.policies (sido, sigungu) where is_active;
create index policies_category_idx on public.policies (category) where is_active;
create index policies_title_trgm_idx on public.policies using gin (title gin_trgm_ops);

-- 3) 북마크
create table public.bookmarks (
  user_id uuid references auth.users(id) on delete cascade,
  policy_id text references public.policies(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, policy_id)
);

-- 4) 동기화 기록
create table public.sync_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running', 'ok', 'error')),
  fetched int,
  upserted int,
  deactivated int,
  error text
);

-- RLS
alter table public.profiles  enable row level security;
alter table public.policies  enable row level security;
alter table public.bookmarks enable row level security;
alter table public.sync_runs enable row level security;

create policy own_profile on public.profiles for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy public_read on public.policies for select to anon, authenticated using (true);

create policy own_bookmarks on public.bookmarks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
-- sync_runs: 정책 없음 → secret key(service role)만 접근

-- 권한: 로그인 안 한 사용자는 정책 읽기만
revoke all on public.profiles, public.bookmarks, public.sync_runs from anon;
revoke insert, update, delete on public.policies from anon, authenticated;
grant select on public.policies to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.bookmarks to authenticated;
revoke all on public.sync_runs from authenticated;

-- 동기화 후 이번 실행에서 안 보인 정책을 비활성화 (secret key로만 호출)
create or replace function public.deactivate_unseen(run_started timestamptz)
returns int language sql security invoker as $$
  with u as (
    update public.policies set is_active = false
    where is_active and synced_at < run_started
    returning 1
  ) select count(*)::int from u;
$$;
revoke execute on function public.deactivate_unseen(timestamptz) from public, anon, authenticated;

-- profiles.updated_at 자동 갱신
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
