-- 축제·행사(나중에 공모전도) 테이블. 정책(policies)과 달리 자격 판정이 없어 따로 둔다.
create table public.events (
  id text primary key,                        -- 'tour:' || contentid
  kind text not null default 'festival' check (kind in ('festival', 'contest')),
  title text not null,
  summary text,
  place text,
  sido text,                                  -- 주소(addr1)의 시도
  sigungu text,
  start_date date not null,
  end_date date not null,
  host text,
  contact text,
  fee text,                                   -- 유료/무료
  age_limit text,
  play_time text,
  homepage text,
  source_label text not null default '한국관광공사',
  source_url text,
  image_url text,
  raw jsonb,
  source_updated_at timestamptz,
  synced_at timestamptz not null,
  is_active boolean not null default true
);
create index events_region_idx on public.events (sido, sigungu) where is_active;
create index events_end_idx on public.events (end_date) where is_active;

create table public.event_bookmarks (
  user_id uuid references auth.users(id) on delete cascade,
  event_id text references public.events(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);

alter table public.events enable row level security;
alter table public.event_bookmarks enable row level security;
create policy events_public_read on public.events for select to anon, authenticated using (true);
create policy own_event_bookmarks on public.event_bookmarks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.event_bookmarks from anon;
revoke insert, update, delete on public.events from anon, authenticated;
grant select on public.events to anon, authenticated;
grant select, insert, update, delete on public.event_bookmarks to authenticated;
