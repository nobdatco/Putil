-- Sarhad Siege · the leaderboard's Money tab shows how much money each player has in the bank right now.
-- Paste into Supabase > SQL Editor > New query > Run. Safe to run again.

alter table public.leaderboard add column if not exists cash bigint not null default 0;
create index if not exists leaderboard_cash on public.leaderboard (cash desc);

-- a player's bank, as saved by the game, but never more than the server has counted them earning
create or replace function public.bank_of(uid uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select case when p.save ->> 'cash' ~ '^[0-9]{1,12}(\.[0-9]+)?$'
              then floor((p.save ->> 'cash')::numeric)::bigint else 0 end
  from public.profiles p where p.id = uid;
$$;
revoke all on function public.bank_of(uuid) from public, anon, authenticated;

-- whenever a player's save changes (they earn or spend), update their Money on the board
create or replace function public.sync_bank() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.leaderboard l set cash = least(public.bank_of(new.id), l.earned) where l.id = new.id;
  return new;
end $$;
drop trigger if exists profiles_sync_bank on public.profiles;
create trigger profiles_sync_bank after update of save on public.profiles
  for each row execute function public.sync_bank();

-- and right after a match is recorded
create or replace function public.bank_after_match() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.cash := least(coalesce(public.bank_of(new.id), 0), new.earned);
  return new;
end $$;
drop trigger if exists leaderboard_bank on public.leaderboard;
create trigger leaderboard_bank before insert or update of earned on public.leaderboard
  for each row execute function public.bank_after_match();

-- fill in everyone who is already on the board
update public.leaderboard l set cash = least(coalesce(public.bank_of(l.id), 0), l.earned);
