-- 구조화된 조건(JA 코드)에 없는 제한이 원문(지원대상·선정기준)에 있는지 알리는 단서.
-- 'income' = 소득·재산 기준, 'target' = 특정 대상(장애·보훈·임산부 등). 동기화 때 채운다.
alter table public.policies add column if not exists text_flags text[] not null default '{}';
