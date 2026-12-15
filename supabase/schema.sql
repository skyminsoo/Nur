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
