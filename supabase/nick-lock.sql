-- Noor Online v48 · 닉네임: 한 번 정하면 변경 불가 + 중복 불가 (Supabase → SQL Editor에 붙여 넣고 Run)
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
