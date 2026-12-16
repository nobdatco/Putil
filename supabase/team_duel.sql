-- =====================================================================
--  Jay Bohol · Team duels (1v1 to 5v5 against computer bots)
--  Adds team wins and losses to the Duels leaderboard.
--  Run supabase/setup.sql and supabase/duel.sql first, then paste this whole file
--  into Supabase > SQL Editor > New query > Run. Safe to run again.
--
--  How it is protected: the match runs in the player's browser against bots, so the server cannot see it.
--  It only accepts a result for a match that was opened at least 40 seconds earlier, only once, and only
--  20 team matches per player per day count. Kills and deaths per match are capped.
-- =====================================================================

create table if not exists public.team_duels (
  match       text not null check (match ~ '^[A-Za-z0-9-]{8,40}$'),
  user_id     uuid not null references auth.users(id) on delete cascade,
  size        integer not null check (size between 1 and 5),
  mode        text not null check (mode in ('elim', 'tdm')),
  opened_at   timestamptz not null default now(),
  result      text check (result in ('win', 'loss')),
  reported_at timestamptz,
  counted     boolean not null default false,
  primary key (match, user_id)
);
create index if not exists team_duels_user_time on public.team_duels (user_id, opened_at desc);

-- a team match starts
create or replace function public.team_duel_open(p_match text, p_size integer, p_mode text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in.'; end if;
  if public.is_banned(uid) then raise exception 'This account is banned.'; end if;
  if p_size is null or p_size < 1 or p_size > 5 then raise exception 'Bad team size.'; end if;
  if p_mode not in ('elim', 'tdm') then raise exception 'Bad mode.'; end if;
  if (select count(*) from public.team_duels where user_id = uid and opened_at > now() - interval '1 hour') >= 60 then
    raise exception 'Too many matches. Take a break.';
  end if;
  insert into public.team_duels (match, user_id, size, mode) values (p_match, uid, p_size, p_mode) on conflict do nothing;
end $$;

-- a team match ends (or the player quits): add it to the Duels leaderboard
create or replace function public.record_team_duel(p_match text, p_result text, p_kills integer, p_deaths integer) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); me public.team_duels; n integer; k integer; d integer;
begin
  if uid is null then raise exception 'Not signed in.'; end if;
  if p_result not in ('win', 'loss') then raise exception 'Bad result.'; end if;
  select * into me from public.team_duels where match = p_match and user_id = uid for update;
  if me.match is null then raise exception 'No such match.'; end if;
  if me.reported_at is not null then return; end if;
  update public.team_duels set result = p_result, reported_at = now() where match = p_match and user_id = uid;
  if now() - me.opened_at < interval '40 seconds' then return; end if;      -- too short to be a real match
  select count(*) into n from public.team_duels t
   where t.user_id = uid and t.counted and t.opened_at > now() - interval '1 day';
  if n >= 20 then return; end if;                                           -- daily limit
  update public.team_duels set counted = true where match = p_match and user_id = uid;
  k := least(greatest(coalesce(p_kills, 0), 0), 60);
  d := least(greatest(coalesce(p_deaths, 0), 0), 30);
  insert into public.duel_stats as s (id, name, wins, losses, kills, deaths)
    select p.id, p.username, (p_result = 'win')::int, (p_result = 'loss')::int, k, d
      from public.profiles p where p.id = uid and lower(p.username) <> 'admin'
  on conflict (id) do update set name = excluded.name,
    wins = s.wins + excluded.wins, losses = s.losses + excluded.losses,
    kills = s.kills + excluded.kills, deaths = s.deaths + excluded.deaths, updated_at = now();
end $$;

alter table public.team_duels enable row level security;
-- team_duels has no policies: only the functions above can touch it.
revoke all on public.team_duels from anon, authenticated;
revoke all on function public.team_duel_open(text, integer, text), public.record_team_duel(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.team_duel_open(text, integer, text), public.record_team_duel(text, text, integer, integer) to authenticated;
