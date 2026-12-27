-- Noor Online · 기도 시간 알림 (SQL Editor에 통째로 붙여넣고 Run · 여러 번 실행해도 괜찮음)
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net;

-- 알림 신청 목록: 서버만 읽고 쓸 수 있음 (게임 이용자는 직접 접근 불가)
create table if not exists public.push_subs (
  endpoint   text primary key,          -- 기기별 알림 주소
  keys       jsonb not null,
  lat        double precision not null, -- 약 1km 단위로 반올림한 위치 (도시 선택 시 도시 좌표)
  lon        double precision not null,
  zone       text not null,             -- 시간대, 예: Asia/Seoul
  label      text not null default '',
  prayers    text[] not null,
  lead       int  not null default 0,   -- 몇 분 전에 알릴지
  lang       text not null default 'en',
  next_at    timestamptz,
  next_key   text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_subs_next on public.push_subs (next_at);
alter table public.push_subs enable row level security;

-- 예약 작업이 서버를 부를 때 쓰는 비밀번호 (자동 생성, 볼 필요 없음)
create table if not exists public.push_config (
  id int primary key check (id = 1),
  secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
insert into public.push_config (id) values (1) on conflict (id) do nothing;
alter table public.push_config enable row level security;

revoke all on public.push_subs, public.push_config from anon, authenticated;
grant all on public.push_subs, public.push_config to service_role;

-- 1분마다 확인 → 보낼 사람이 있을 때만 게임 서버를 부름
select cron.schedule('noor-prayer-alarm', '* * * * *', $$
  select net.http_post(
    url     := 'https://nur-online.vercel.app/api/push-send',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', (select secret from public.push_config where id = 1)),
    body    := '{}'::jsonb,
    timeout_milliseconds := 20000)
  where exists (select 1 from public.push_subs where next_at <= now());
$$);
-- 실행 기록은 3일만 보관
select cron.schedule('noor-cron-cleanup', '17 3 * * *', $$ delete from cron.job_run_details where end_time < now() - interval '3 days' $$);

select '기도 알림 준비 완료' as result;
