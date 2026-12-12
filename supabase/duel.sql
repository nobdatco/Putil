-- =====================================================================
--  Sarhad Siege · 1v1 Duel results and the Duels leaderboard tab
--  Paste this whole file into Supabase > SQL Editor > New query > Run.
--  Safe to run again.
-- =====================================================================

-- one row per player per duel
create table if not exists public.duels (
  duel        text not null check (duel ~ '^[0-9a-f-]{36}:[0-9a-f-]{36}:[a-z0-9]{4,24}$'),
  user_id     uuid not null references auth.users(id) on delete cascade,
  opp         uuid not null references auth.users(id) on delete cascade,
  opened_at   timestamptz not null default now(),
  result      text check (result in ('win', 'loss')),
  my          integer,
  their       integer,
  reported_at timestamptz,
  counted     boolean not null default false,
  primary key (duel, user_id)
);
create index if not exists duels_user_time on public.duels (user_id, opened_at desc);

-- totals shown on the Duels tab
create table if not exists public.duel_stats (
  id         uuid primary key references public.profiles(id) on delete cascade,
  name       text not null,
  wins       integer not null default 0,
  losses     integer not null default 0,
  kills      integer not null default 0,
  deaths     integer not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists duel_stats_wins on public.duel_stats (wins desc, kills desc);

-- a duel starts: both players call this
create or replace function public.duel_open(p_duel text, p_opp uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in.'; end if;
  if public.is_banned(uid) then raise exception 'This account is banned.'; end if;
  if p_opp is null or p_opp = uid then raise exception 'Bad opponent.'; end if;
  if split_part(p_duel, ':', 1) <> least(uid, p_opp)::text or split_part(p_duel, ':', 2) <> greatest(uid, p_opp)::text then
    raise exception 'Bad duel id.';
  end if;
  if (select count(*) from public.duels where user_id = uid and opened_at > now() - interval '1 hour') >= 60 then
    raise exception 'Too many duels. Take a break.';
  end if;
  insert into public.duels (duel, user_id, opp) values (p_duel, uid, p_opp) on conflict do nothing;
end $$;

-- add one finished duel to both players' totals
create or replace function public.duel_count(p_duel text, winner uuid, loser uuid, wk integer, lk integer) returns void
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  -- the same two players only count 5 times a day
  select count(*) into n from public.duels d
   where d.counted and d.user_id = least(winner, loser) and d.opp = greatest(winner, loser)
     and d.opened_at > now() - interval '1 day';
  update public.duels set counted = true where duel = p_duel;
  if n >= 5 then return; end if;
  wk := least(greatest(coalesce(wk, 0), 0), 5); lk := least(greatest(coalesce(lk, 0), 0), 4);
  insert into public.duel_stats as s (id, name, wins, kills, deaths)
    select p.id, p.username, 1, wk, lk from public.profiles p where p.id = winner and lower(p.username) <> 'admin'
  on conflict (id) do update set name = excluded.name, wins = s.wins + 1, kills = s.kills + excluded.kills,
    deaths = s.deaths + excluded.deaths, updated_at = now();
  insert into public.duel_stats as s (id, name, losses, kills, deaths)
    select p.id, p.username, 1, lk, wk from public.profiles p where p.id = loser and lower(p.username) <> 'admin'
  on conflict (id) do update set name = excluded.name, losses = s.losses + 1, kills = s.kills + excluded.kills,
    deaths = s.deaths + excluded.deaths, updated_at = now();
end $$;

-- a duel ends (or a player quits): each player reports their own result.
-- It counts when both reports agree, or straight away when a player reports that they lost.
create or replace function public.record_duel(p_duel text, p_result text, p_my integer, p_their integer) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); me public.duels; o public.duels;
begin
  if uid is null then raise exception 'Not signed in.'; end if;
  if p_result not in ('win', 'loss') then raise exception 'Bad result.'; end if;
  select * into me from public.duels where duel = p_duel and user_id = uid for update;
  if me.duel is null then raise exception 'No such duel.'; end if;
  if me.reported_at is not null then return; end if;
  p_my := least(greatest(coalesce(p_my, 0), 0), 5); p_their := least(greatest(coalesce(p_their, 0), 0), 5);
  update public.duels set result = p_result, my = p_my, their = p_their, reported_at = now() where duel = p_duel and user_id = uid;
  if me.counted then return; end if;
  select * into o from public.duels where duel = p_duel and user_id = me.opp for update;
  if o.duel is null then return; end if;                       -- the other player never joined
  if now() - least(me.opened_at, o.opened_at) < interval '15 seconds' then return; end if;
  if p_result = 'loss' then
    perform public.duel_count(p_duel, me.opp, uid, p_their, p_my);
  elsif o.reported_at is not null and o.result = 'loss' and not o.counted then
    perform public.duel_count(p_duel, uid, me.opp, o.their, o.my);
  end if;
end $$;

alter table public.duels      enable row level security;
alter table public.duel_stats enable row level security;
drop policy if exists "everyone reads duel board" on public.duel_stats;
create policy "everyone reads duel board" on public.duel_stats for select to anon, authenticated
  using (not public.is_banned(id) or public.is_admin());
drop policy if exists "admin removes duel scores" on public.duel_stats;
create policy "admin removes duel scores" on public.duel_stats for delete to authenticated
  using (public.is_admin());
-- duels has no policies: only the functions above can touch it.

revoke all on public.duels, public.duel_stats from anon, authenticated;
grant select on public.duel_stats to anon, authenticated;
grant delete on public.duel_stats to authenticated;

revoke all on function public.duel_open(text, uuid), public.record_duel(text, text, integer, integer),
  public.duel_count(text, uuid, uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.duel_open(text, uuid), public.record_duel(text, text, integer, integer) to authenticated;
