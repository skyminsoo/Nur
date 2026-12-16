-- Noor Online · Supabase 스키마 (SQL Editor에 통째로 붙여넣고 Run)

-- 1) 프로필: 닉네임 + 게임 진행도(양탄자·회개·타와프 누적 등) — 본인만 읽고 쓸 수 있음
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  nick text,
  progress jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "profiles: read own" on public.profiles;
drop policy if exists "profiles: insert own" on public.profiles;
drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: read own"   on public.profiles for select using (auth.uid() = id);
create policy "profiles: insert own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles: update own" on public.profiles for update using (auth.uid() = id);

-- 2) 결제 내역: Paddle 웹훅(서버, 비밀키)만 기록 — 사용자는 본인 것 조회만 가능
create table if not exists public.purchases (
  id bigserial primary key,
  txn_id text not null unique,            -- Paddle transaction id (txn_...)
  user_id uuid references auth.users (id) on delete set null,
  item text not null,                     -- rug_r1 … rug_r5, repent
  amount text,                            -- 최소 화폐단위 문자열 (KRW는 원 단위 그대로)
  currency text,
  status text not null,                   -- completed / paid / price_mismatch / no_user
  paddle_customer_id text,
  raw jsonb,
  created_at timestamptz not null default now()
);
create index if not exists purchases_user_idx on public.purchases (user_id, created_at desc);
alter table public.purchases enable row level security;
drop policy if exists "purchases: read own" on public.purchases;
create policy "purchases: read own" on public.purchases for select using (auth.uid() = user_id);
-- insert/update 정책 없음 → 브라우저(anon/로그인 사용자)는 결제 내역을 만들 수 없음

-- ===== 테이블 접근 권한 (Supabase 새 프로젝트는 새 테이블에 권한이 자동으로 안 붙음) =====
-- 없으면 게임에서 "permission denied for table profiles / purchases" 오류
-- 남의 데이터는 위 RLS 정책(본인 것만)으로 계속 막힘
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update on public.profiles  to authenticated;
grant select                 on public.purchases to authenticated;
grant all                    on public.profiles  to service_role;
grant all                    on public.purchases to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- ===== 닉네임 잠금 (2~12자 · 중복 불가 · 한 번 정하면 변경 불가) — supabase/nick-lock.sql 과 같은 내용 =====
alter table public.profiles add column if not exists nick text;

-- 길이 2~12자
alter table public.profiles drop constraint if exists profiles_nick_len;
alter table public.profiles add constraint profiles_nick_len check (nick is null or char_length(nick) between 2 and 12);

-- 대소문자 무시 중복 금지 (이미 겹치는 닉네임이 있으면 이 줄에서 오류 → 겹치는 줄 하나를 정리 후 다시 실행)
create unique index if not exists profiles_nick_unique on public.profiles (lower(nick)) where nick is not null;

-- 한 번 정한 닉네임은 바꾸거나 지울 수 없음
create or replace function public.lock_nick() returns trigger language plpgsql as $$
begin
  if old.nick is not null and new.nick is distinct from old.nick then
    raise exception 'nick_locked' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists profiles_lock_nick on public.profiles;
create trigger profiles_lock_nick before update on public.profiles for each row execute function public.lock_nick();
