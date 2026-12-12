-- =====================================================================
--  Sarhad Siege · Supabase setup
--  Paste this whole file into Supabase > SQL Editor > New query > Run.
--  Safe to run again: it only adds what is missing and refreshes rules.
-- =====================================================================

-- ---------- tables ----------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  username   text not null check (username ~ '^[A-Za-z0-9_]{3,16}$'),
  save       jsonb not null default '{}'::jsonb check (octet_length(save::text) < 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists profiles_username_lower on public.profiles (lower(username));

create table if not exists public.leaderboard (
  id         uuid primary key references public.profiles(id) on delete cascade,
  name       text not null,
  best       integer not null default 0,
  dmg        bigint  not null default 0,
  kills      integer not null default 0,
  maps       integer not null default 0,
  earned     bigint  not null default 0,
  games      integer not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists leaderboard_best   on public.leaderboard (best desc);
create index if not exists leaderboard_dmg    on public.leaderboard (dmg desc);
create index if not exists leaderboard_kills  on public.leaderboard (kills desc);
create index if not exists leaderboard_maps   on public.leaderboard (maps desc);
create index if not exists leaderboard_earned on public.leaderboard (earned desc);

-- one open match per player; the server times it to sanity-check results
create table if not exists public.matches (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  started_at timestamptz not null default now()
);

create table if not exists public.bans (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  name       text not null default 'Player',
  best       integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.config (
  key        text primary key,
  text       text not null default '' check (char_length(text) <= 200),
  updated_at timestamptz not null default now()
);

-- who may use the control panel (add the owner with the line at the very end)
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- ---------- helper checks ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.is_banned(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.bans where user_id = uid);
$$;

-- ---------- new account -> profile (username comes from sign-up data) ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare uname text := new.raw_user_meta_data ->> 'username';
begin
  if uname is null or uname !~ '^[A-Za-z0-9_]{3,16}$' then
    raise exception 'Use 3 to 16 letters, numbers or _ for the username.';
  end if;
  -- 'Admin' is allowed here because the game only lets the owner's Admin login (checked against its
  -- password hash) create it. It gets no special rights until the owner adds it to public.admins.
  insert into public.profiles (id, username) values (new.id, uname);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- matches: start and record ----------
create or replace function public.start_match() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in.'; end if;
  if public.is_banned(auth.uid()) then raise exception 'This account is banned.'; end if;
  insert into public.matches (user_id, started_at) values (auth.uid(), now())
  on conflict (user_id) do update set started_at = now();
end $$;

-- Totals on the leaderboard only change here. Results must fit the time the match really took.
create or replace function public.record_match(p_score integer, p_kills integer, p_dmg bigint, p_cash integer, p_won boolean)
returns public.leaderboard
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  started timestamptz;
  secs numeric;
  uname text;
  r public.leaderboard;
begin
  if uid is null then raise exception 'Not signed in.'; end if;
  if public.is_banned(uid) then raise exception 'This account is banned.'; end if;
  delete from public.matches where user_id = uid returning started_at into started;
  if started is null then raise exception 'No match in progress.'; end if;
  secs := least(extract(epoch from now() - started), 3 * 3600);
  p_score := greatest(coalesce(p_score, 0), 0); p_kills := greatest(coalesce(p_kills, 0), 0);
  p_dmg := greatest(coalesce(p_dmg, 0), 0);     p_cash := greatest(coalesce(p_cash, 0), 0);
  if p_score > 2000 + secs * 100 or p_score > 60000
     or p_kills > 10 + secs or p_kills > 400
     or p_cash > 500 + secs * 25 or p_cash > 15000
     or p_dmg > 5000 + secs * 1500 or p_dmg > 400000 then
    raise exception 'Match result rejected.';
  end if;
  select username into uname from public.profiles where id = uid;
  insert into public.leaderboard as l (id, name, best, dmg, kills, maps, earned, games, updated_at)
  values (uid, coalesce(uname, 'Player'), p_score, p_dmg, p_kills,
          case when p_won and secs >= 90 then 1 else 0 end, p_cash, 1, now())
  on conflict (id) do update set
    name = excluded.name,
    best = greatest(l.best, excluded.best),
    dmg = l.dmg + excluded.dmg,
    kills = l.kills + excluded.kills,
    maps = l.maps + excluded.maps,
    earned = l.earned + excluded.earned,
    games = l.games + 1,
    updated_at = now()
  returning * into r;
  return r;
end $$;

-- keep updated_at fresh on saves
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------- row level security ----------
alter table public.profiles    enable row level security;
alter table public.leaderboard enable row level security;
alter table public.matches     enable row level security;
alter table public.bans        enable row level security;
alter table public.config      enable row level security;
alter table public.admins      enable row level security;

drop policy if exists "own profile read"   on public.profiles;
drop policy if exists "own profile save"   on public.profiles;
create policy "own profile read" on public.profiles for select to authenticated
  using (id = auth.uid());
create policy "own profile save" on public.profiles for update to authenticated
  using (id = auth.uid() and not public.is_banned(auth.uid()))
  with check (id = auth.uid());

drop policy if exists "everyone reads board" on public.leaderboard;
drop policy if exists "admin removes scores" on public.leaderboard;
create policy "everyone reads board" on public.leaderboard for select to anon, authenticated
  using (not public.is_banned(id) or public.is_admin());
create policy "admin removes scores" on public.leaderboard for delete to authenticated
  using (public.is_admin());

drop policy if exists "see own ban or admin" on public.bans;
drop policy if exists "admin bans"           on public.bans;
drop policy if exists "admin unbans"         on public.bans;
create policy "see own ban or admin" on public.bans for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "admin bans" on public.bans for insert to authenticated
  with check (public.is_admin() and user_id <> auth.uid());
create policy "admin unbans" on public.bans for delete to authenticated
  using (public.is_admin());

drop policy if exists "everyone reads config" on public.config;
drop policy if exists "admin writes config"   on public.config;
create policy "everyone reads config" on public.config for select to anon, authenticated
  using (true);
create policy "admin writes config" on public.config for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "see own admin row" on public.admins;
create policy "see own admin row" on public.admins for select to authenticated
  using (user_id = auth.uid());
-- matches has no policies: only the functions above can touch it.

-- ---------- what the website key may do at all ----------
revoke all on public.profiles, public.leaderboard, public.matches, public.bans, public.config, public.admins from anon, authenticated;
grant select on public.leaderboard, public.config to anon, authenticated;
grant select, update (save) on public.profiles to authenticated;
grant delete on public.leaderboard to authenticated;
grant select, insert, delete on public.bans to authenticated;
grant insert, update, delete on public.config to authenticated;
grant select on public.admins to authenticated;

revoke all on function public.start_match(), public.record_match(integer, integer, bigint, integer, boolean),
  public.is_admin(), public.is_banned(uuid), public.handle_new_user() from public, anon, authenticated;
grant execute on function public.start_match(), public.record_match(integer, integer, bigint, integer, boolean),
  public.is_admin(), public.is_banned(uuid) to authenticated;
grant execute on function public.is_admin(), public.is_banned(uuid) to anon;

insert into public.config (key, text) values ('motd', '') on conflict (key) do nothing;

-- ---------- weapons given by the owner ----------
create table if not exists public.grants (
  user_id    uuid not null references auth.users(id) on delete cascade,
  weapon     text not null check (weapon ~ '^[a-z]{2,12}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, weapon)
);
alter table public.grants enable row level security;

drop policy if exists "see own gifts or admin" on public.grants;
drop policy if exists "admin gives weapons"    on public.grants;
drop policy if exists "admin takes weapons"    on public.grants;
create policy "see own gifts or admin" on public.grants for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "admin gives weapons" on public.grants for insert to authenticated
  with check (public.is_admin());
create policy "admin takes weapons" on public.grants for delete to authenticated
  using (public.is_admin());

revoke all on public.grants from anon, authenticated;
grant select, insert, delete on public.grants to authenticated;

-- the owner can look players up by username (to give them weapons)
drop policy if exists "admin reads profiles" on public.profiles;
create policy "admin reads profiles" on public.profiles for select to authenticated
  using (public.is_admin());


-- =====================================================================
--  OWNER: after you have made your own account in the game, change
--  YOUR_USERNAME below to it and run ONLY this line (select it, then Run).
-- =====================================================================
-- insert into public.admins (user_id) select id from public.profiles where lower(username) = lower('YOUR_USERNAME') on conflict do nothing;

-- ---------- Money tab = money in the bank now ----------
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
