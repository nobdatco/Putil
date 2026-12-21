-- =====================================================================
--  Combat Arena · Ranked 5v5
--  Rank points, hidden MMR and ranked match results.
--  Run supabase/setup.sql and supabase/duel.sql first, then paste this whole file into
--  Supabase > SQL Editor > New query > Run. Safe to run again.
--
--  Rank points per match = result points + performance adjustment (never below 0):
--     Victory +15, Defeat -10, Draw 0.   Performance: Excellent +5, Good +3, Average 0, Poor -2.
--  Hidden MMR uses an Elo style update (K = 24) and is only used for matchmaking.
--  The server works out the points itself. The game only sends the result and a 0 to 1 performance number.
--  A result is only accepted once per match, for a match opened at least 90 seconds earlier, 30 counted per day.
-- =====================================================================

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

-- a ranked match starts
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

-- a ranked match ends (or the player leaves it): update rank points and MMR
create or replace function public.record_ranked(
  p_match text, p_result text, p_perf numeric, p_team_mmr integer, p_opp_mmr integer,
  p_kills integer, p_deaths integer, p_assists integer, p_damage integer
) returns table(points integer, mmr integer)
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid(); m public.ranked_matches; s public.ranked_stats;
  base integer; bonus integer; d integer; dm integer; e numeric; sc numeric; perf numeric; opp integer; n integer; nm text;
begin
  if uid is null then raise exception 'Not signed in.'; end if;
  if p_result not in ('win', 'loss', 'draw') then raise exception 'Bad result.'; end if;
  select * into m from public.ranked_matches where match = p_match and user_id = uid for update;
  if m.match is null then raise exception 'No such match.'; end if;
  select p.username into nm from public.profiles p where p.id = uid;
  insert into public.ranked_stats (id, name) values (uid, coalesce(nm, 'Player')) on conflict (id) do nothing;
  select * into s from public.ranked_stats where id = uid for update;
  if m.reported_at is not null then return query select s.points, s.mmr; return; end if;
  update public.ranked_matches set result = p_result, reported_at = now() where match = p_match and user_id = uid;
  if now() - m.opened_at < interval '90 seconds' then return query select s.points, s.mmr; return; end if;   -- too short to be a real match
  select count(*) into n from public.ranked_matches t where t.user_id = uid and t.counted and t.opened_at > now() - interval '1 day';
  if n >= 30 then return query select s.points, s.mmr; return; end if;                                    -- daily limit
  perf := least(greatest(coalesce(p_perf, 0), 0), 1);
  base  := case p_result when 'win' then 15 when 'loss' then -10 else 0 end;
  bonus := case when perf >= .75 then 5 when perf >= .55 then 3 when perf >= .35 then 0 else -2 end;
  d := base + bonus;
  opp := least(greatest(coalesce(p_opp_mmr, s.mmr), s.mmr - 500), s.mmr + 500);
  e  := 1 / (1 + power(10::numeric, (opp - s.mmr)::numeric / 400));
  sc := case p_result when 'win' then 1 when 'draw' then .5 else 0 end;
  dm := round(24 * (sc - e) + (perf - .5) * 8);
  update public.ranked_stats set
    points = greatest(0, points + d), mmr = greatest(100, mmr + dm),
    wins = wins + (p_result = 'win')::int, losses = losses + (p_result = 'loss')::int, draws = draws + (p_result = 'draw')::int,
    peak = greatest(peak, greatest(0, points + d)),
    kills = kills + least(greatest(coalesce(p_kills, 0), 0), 80), deaths = deaths + least(greatest(coalesce(p_deaths, 0), 0), 80),
    assists = assists + least(greatest(coalesce(p_assists, 0), 0), 80), damage = damage + least(greatest(coalesce(p_damage, 0), 0), 20000),
    name = coalesce(nm, name), updated_at = now()
  where id = uid;
  update public.ranked_matches set counted = true, delta = d where match = p_match and user_id = uid;
  return query select r.points, r.mmr from public.ranked_stats r where r.id = uid;
end $$;

-- everybody can see rank points on the board; MMR stays hidden in the table
create or replace view public.ranked_board as
  select r.id, r.name, r.points, r.wins, r.losses, r.draws from public.ranked_stats r
  where lower(r.name) <> 'admin' order by r.points desc, r.wins desc limit 100;

alter table public.ranked_stats enable row level security;
alter table public.ranked_matches enable row level security;
drop policy if exists ranked_stats_own on public.ranked_stats;
create policy ranked_stats_own on public.ranked_stats for select to authenticated using (id = auth.uid());
revoke all on public.ranked_stats, public.ranked_matches from anon, authenticated;
grant select on public.ranked_stats to authenticated;
grant select on public.ranked_board to authenticated;
revoke all on function public.ranked_open(text, integer), public.record_ranked(text, text, numeric, integer, integer, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.ranked_open(text, integer), public.record_ranked(text, text, numeric, integer, integer, integer, integer, integer, integer) to authenticated;
