-- =====================================================================
--  Combat Arena · Saved rank, game history, Top 10 and player profiles
--
--  Run this ONE file in  Supabase > SQL Editor > New query > Run.  Safe to run again.
--  It needs supabase/setup.sql to have been run already (accounts). You do NOT have to run
--  ranked.sql first: this file creates the rank tables itself and replaces record_ranked.
--
--  What it gives you
--    * Rank points, MMR, W/L/D, kills, deaths, assists, damage and best streak are saved on the
--      server, so your rank follows your account to any browser or device.
--    * game_history: your last 100 games (Ranked, Classic, Custom and 1v1 duels), kept per account.
--    * Anybody who is signed in can look at another player's Ranked history and win rate.
--    * Quitting (or closing the game) in a live ranked match always counts as a loss with the
--      "left" penalty, even if your team was winning.
--    * Top 10 by rank points (highest first).
-- =====================================================================

-- ---------- rank tables (same as ranked.sql, plus streaks) ----------
create table if not exists public.ranked_stats (
  id         uuid primary key references auth.users(id) on delete cascade,
  name       text not null,
  points     integer not null default 0 check (points >= 0),
  mmr        integer not null default 800,
  wins       integer not null default 0,
  losses     integer not null default 0,
  draws      integer not null default 0,
  peak       integer not null default 0,
  kills      integer not null default 0,
  deaths     integer not null default 0,
  assists    integer not null default 0,
  damage     bigint  not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.ranked_stats add column if not exists streak      integer not null default 0;
alter table public.ranked_stats add column if not exists best_streak integer not null default 0;
alter table public.ranked_stats add column if not exists leaves      integer not null default 0;

create table if not exists public.ranked_matches (
  match       text not null check (match ~ '^[A-Za-z0-9-]{8,40}$'),
  user_id     uuid not null references auth.users(id) on delete cascade,
  size        integer not null default 5,
  opened_at   timestamptz not null default now(),
  reported_at timestamptz,
  result      text check (result in ('win', 'loss', 'draw')),
  counted     boolean not null default false,
  delta       integer,
  primary key (match, user_id)
);
create index if not exists ranked_matches_user_time on public.ranked_matches (user_id, opened_at desc);

-- ---------- game history: the last 100 games of every account ----------
create table if not exists public.game_history (
  id        bigint generated always as identity primary key,
  user_id   uuid not null references auth.users(id) on delete cascade,
  match     text not null,
  kind      text not null check (kind in ('ranked', 'classic', 'custom', 'duel')),
  result    text not null check (result in ('win', 'loss', 'draw')),
  left_early boolean not null default false,
  delta     integer not null default 0,
  map       text,
  mode      text,
  size      integer not null default 1,
  kills     integer not null default 0,
  deaths    integer not null default 0,
  assists   integer not null default 0,
  damage    integer not null default 0,
  perf      text,
  played_at timestamptz not null default now(),
  unique (user_id, match)
);
create index if not exists game_history_user_time on public.game_history (user_id, played_at desc);
create index if not exists game_history_user_kind on public.game_history (user_id, kind, played_at desc);

-- keep only the newest 100 rows of one player
create or replace function public.trim_history(p_uid uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.game_history g where g.user_id = p_uid and g.id not in (
    select h.id from public.game_history h where h.user_id = p_uid order by h.played_at desc, h.id desc limit 100);
$$;

create or replace function public.perf_name(p numeric) returns text
language sql immutable set search_path = '' as $$
  select case when p >= .75 then 'Excellent' when p >= .55 then 'Good' when p >= .35 then 'Average' else 'Poor' end;
$$;

-- ---------- a ranked match starts ----------
create or replace function public.ranked_open(p_match text, p_size integer) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in.'; end if;
  if public.is_banned(uid) then raise exception 'This account is banned.'; end if;
  if (select count(*) from public.ranked_matches where user_id = uid and opened_at > now() - interval '1 hour') >= 40 then
    raise exception 'Too many matches. Take a break.';
  end if;
  insert into public.ranked_matches (match, user_id, size) values (p_match, uid, least(greatest(coalesce(p_size, 5), 1), 5)) on conflict do nothing;
end $$;

-- ---------- a ranked match ends, or you leave it ----------
--  p_left = true  -> you quit / went AFK: always a loss with the worst performance, and the
--                    90-second minimum does not apply (so leaving early still costs points).
drop function if exists public.record_ranked(text, text, numeric, integer, integer, integer, integer, integer, integer);
create or replace function public.record_ranked(
  p_match text, p_result text, p_perf numeric, p_team_mmr integer, p_opp_mmr integer,
  p_kills integer, p_deaths integer, p_assists integer, p_damage integer,
  p_map text default null, p_mode text default null, p_left boolean default false
) returns table(points integer, mmr integer)
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid(); m public.ranked_matches; s public.ranked_stats;
  base integer; bonus integer; d integer := 0; dm integer; e numeric; sc numeric; perf numeric; opp integer; n integer; nm text;
  res text := p_result; cnt boolean := false; k integer; de integer; asst integer; dmg integer;
begin
  if uid is null then raise exception 'Not signed in.'; end if;
  if p_result not in ('win', 'loss', 'draw') then raise exception 'Bad result.'; end if;
  if coalesce(p_left, false) then res := 'loss'; end if;
  select * into m from public.ranked_matches where match = p_match and user_id = uid for update;
  if m.match is null then raise exception 'No such match.'; end if;
  select p.username into nm from public.profiles p where p.id = uid;
  insert into public.ranked_stats (id, name) values (uid, coalesce(nm, 'Player')) on conflict (id) do nothing;
  select * into s from public.ranked_stats where id = uid for update;
  if m.reported_at is not null then return query select s.points, s.mmr; return; end if;
  update public.ranked_matches set result = res, reported_at = now() where match = p_match and user_id = uid;

  select count(*) into n from public.ranked_matches t where t.user_id = uid and t.counted and t.opened_at > now() - interval '1 day';
  if (now() - m.opened_at >= interval '90 seconds' or coalesce(p_left, false)) and n < 30 then cnt := true; end if;

  perf := case when coalesce(p_left, false) then 0 else least(greatest(coalesce(p_perf, 0), 0), 1) end;
  k := least(greatest(coalesce(p_kills, 0), 0), 80); de := least(greatest(coalesce(p_deaths, 0), 0), 80);
  asst := least(greatest(coalesce(p_assists, 0), 0), 80); dmg := least(greatest(coalesce(p_damage, 0), 0), 20000);

  if cnt then
    base  := case res when 'win' then 15 when 'loss' then -10 else 0 end;
    bonus := case when perf >= .75 then 5 when perf >= .55 then 3 when perf >= .35 then 0 else -2 end;
    d := greatest(0, s.points + base + bonus) - s.points;   -- the real change (points never go below 0)
    opp := least(greatest(coalesce(p_opp_mmr, s.mmr), s.mmr - 500), s.mmr + 500);
    e  := 1 / (1 + power(10::numeric, (opp - s.mmr)::numeric / 400));
    sc := case res when 'win' then 1 when 'draw' then .5 else 0 end;
    dm := round(24 * (sc - e) + (perf - .5) * 8);
    update public.ranked_stats r set
      points = r.points + d, mmr = greatest(100, r.mmr + dm),
      wins = r.wins + (res = 'win')::int, losses = r.losses + (res = 'loss')::int, draws = r.draws + (res = 'draw')::int,
      peak = greatest(r.peak, r.points + d),
      streak = case when res = 'win' then r.streak + 1 else 0 end,
      best_streak = greatest(r.best_streak, case when res = 'win' then r.streak + 1 else 0 end),
      leaves = r.leaves + (coalesce(p_left, false))::int,
      kills = r.kills + k, deaths = r.deaths + de, assists = r.assists + asst, damage = r.damage + dmg,
      name = coalesce(nm, r.name), updated_at = now()
    where r.id = uid;
    update public.ranked_matches set counted = true, delta = d where match = p_match and user_id = uid;
  end if;

  insert into public.game_history (user_id, match, kind, result, left_early, delta, map, mode, size, kills, deaths, assists, damage, perf)
  values (uid, p_match, 'ranked', res, coalesce(p_left, false), d, left(p_map, 40), left(p_mode, 24), m.size, k, de, asst, dmg,
          case when coalesce(p_left, false) then 'Left' else public.perf_name(perf) end)
  on conflict (user_id, match) do nothing;
  perform public.trim_history(uid);
  return query select r.points, r.mmr from public.ranked_stats r where r.id = uid;
end $$;

-- a ranked match whose tab was closed before the result could be sent: settle it as "left" next time you sign in
create or replace function public.ranked_settle() returns integer
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); r record; c integer := 0;
begin
  if uid is null then return 0; end if;
  for r in select match from public.ranked_matches where user_id = uid and reported_at is null and opened_at < now() - interval '20 minutes' order by opened_at limit 5 loop
    perform public.record_ranked(r.match, 'loss', 0, 800, 800, 0, 0, 0, 0, null, null, true);
    c := c + 1;
  end loop;
  return c;
end $$;

-- ---------- Classic, Custom and 1v1 duels write one history row ----------
create or replace function public.record_history(
  p_match text, p_kind text, p_result text, p_map text, p_mode text, p_size integer,
  p_kills integer, p_deaths integer, p_assists integer, p_damage integer, p_perf text, p_left boolean default false
) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in.'; end if;
  if p_kind not in ('classic', 'custom', 'duel') then raise exception 'Bad kind.'; end if;
  if p_result not in ('win', 'loss', 'draw') then raise exception 'Bad result.'; end if;
  if p_match is null or p_match !~ '^[A-Za-z0-9-]{4,60}$' then raise exception 'Bad match.'; end if;
  insert into public.game_history (user_id, match, kind, result, left_early, delta, map, mode, size, kills, deaths, assists, damage, perf)
  values (uid, p_match, p_kind, p_result, coalesce(p_left, false), 0, left(p_map, 40), left(p_mode, 24),
          least(greatest(coalesce(p_size, 1), 1), 5), least(greatest(coalesce(p_kills, 0), 0), 80), least(greatest(coalesce(p_deaths, 0), 0), 80),
          least(greatest(coalesce(p_assists, 0), 0), 80), least(greatest(coalesce(p_damage, 0), 0), 20000),
          case when p_left then 'Left' else left(p_perf, 12) end)
  on conflict (user_id, match) do nothing;
  perform public.trim_history(uid);
end $$;

-- ---------- Top 10 and player look-up ----------
drop view if exists public.ranked_board;
create view public.ranked_board as
  select r.id, r.name, r.points, r.wins, r.losses, r.draws, r.peak
  from public.ranked_stats r
  where lower(r.name) <> 'admin' and not public.is_banned(r.id)
  order by r.points desc, r.wins desc, r.name asc limit 100;

-- one player's public profile (rank, win rate numbers, totals). Works for any account, even with no games yet.
create or replace function public.player_profile(p_user uuid) returns table(
  id uuid, name text, points integer, peak integer, wins integer, losses integer, draws integer,
  kills integer, deaths integer, assists integer, damage bigint, best_streak integer, leaves integer, place integer
) language sql stable security definer set search_path = '' as $$
  select p.id, p.username::text, coalesce(r.points, 0), coalesce(r.peak, 0), coalesce(r.wins, 0), coalesce(r.losses, 0), coalesce(r.draws, 0),
         coalesce(r.kills, 0), coalesce(r.deaths, 0), coalesce(r.assists, 0), coalesce(r.damage, 0), coalesce(r.best_streak, 0), coalesce(r.leaves, 0),
         case when r.id is null then null else (select count(*)::int + 1 from public.ranked_stats o where o.points > r.points and lower(o.name) <> 'admin') end
  from public.profiles p left join public.ranked_stats r on r.id = p.id
  where p.id = p_user and lower(p.username) <> 'admin' and auth.uid() is not null;
$$;

-- find players by name to look at their profile
create or replace function public.find_players(p_q text) returns table(id uuid, name text, points integer)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username::text, coalesce(r.points, 0)
  from public.profiles p left join public.ranked_stats r on r.id = p.id
  where auth.uid() is not null and lower(p.username) <> 'admin' and not public.is_banned(p.id)
    and length(trim(coalesce(p_q, ''))) >= 2 and p.username ilike '%' || replace(replace(trim(p_q), '%', ''), '_', '\_') || '%'
  order by (lower(p.username) = lower(trim(p_q))) desc, coalesce(r.points, 0) desc, p.username limit 10;
$$;

-- a player's last games. Ranked games are public. Everything else is only returned for yourself.
create or replace function public.player_history(p_user uuid, p_kind text default null) returns setof public.game_history
language sql stable security definer set search_path = '' as $$
  select g.* from public.game_history g
  where g.user_id = p_user and auth.uid() is not null
    and (g.kind = 'ranked' or p_user = auth.uid())
    and (p_kind is null or g.kind = p_kind)
  order by g.played_at desc, g.id desc limit 100;
$$;

-- ---------- permissions ----------
alter table public.ranked_stats enable row level security;
alter table public.ranked_matches enable row level security;
alter table public.game_history enable row level security;
drop policy if exists ranked_stats_own on public.ranked_stats;
create policy ranked_stats_own on public.ranked_stats for select to authenticated using (id = auth.uid());
drop policy if exists game_history_own on public.game_history;
create policy game_history_own on public.game_history for select to authenticated using (user_id = auth.uid());
revoke all on public.ranked_stats, public.ranked_matches, public.game_history from anon, authenticated;
grant select on public.ranked_stats to authenticated;
grant select on public.game_history to authenticated;
revoke all on public.ranked_board from anon, authenticated;
grant select on public.ranked_board to authenticated;

revoke all on function
  public.ranked_open(text, integer),
  public.record_ranked(text, text, numeric, integer, integer, integer, integer, integer, integer, text, text, boolean),
  public.ranked_settle(),
  public.record_history(text, text, text, text, text, integer, integer, integer, integer, integer, text, boolean),
  public.player_profile(uuid), public.find_players(text), public.player_history(uuid, text),
  public.trim_history(uuid)
  from public, anon, authenticated;
grant execute on function
  public.ranked_open(text, integer),
  public.record_ranked(text, text, numeric, integer, integer, integer, integer, integer, integer, text, text, boolean),
  public.ranked_settle(),
  public.record_history(text, text, text, text, text, integer, integer, integer, integer, integer, text, boolean),
  public.player_profile(uuid), public.find_players(text), public.player_history(uuid, text)
  to authenticated;
