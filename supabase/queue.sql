-- Ranked queue guard + credit score. Run AFTER ranked.sql and history_ranks.sql. Safe to run again.
create table if not exists public.player_credit (id uuid primary key references auth.users(id) on delete cascade, credit int not null default 100);
create table if not exists public.ranked_queue (user_id uuid primary key references auth.users(id) on delete cascade,
  device text not null, joined_at timestamptz not null default now(), seen_at timestamptz not null default now(), match text);
alter table public.player_credit enable row level security;
alter table public.ranked_queue enable row level security;
revoke all on public.player_credit, public.ranked_queue from anon, authenticated;

create or replace function public.credit_cut(p uuid) returns void language sql security definer set search_path = '' as $$
  insert into public.player_credit as c (id, credit) values (p, 95) on conflict (id) do update set credit = greatest(0, c.credit - 5) $$;

-- away for over 1 minute while queued: cancel and cut credit. Returns current credit.
create or replace function public.queue_settle() returns int language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); n int;
begin
  delete from public.ranked_queue where user_id = uid and match is null and seen_at < now() - interval '60 seconds';
  get diagnostics n = row_count;
  if n > 0 then perform public.credit_cut(uid); end if;
  return coalesce((select credit from public.player_credit where id = uid), 100);
end $$;

-- one queue per account; coming back within 1 minute keeps your place
create or replace function public.queue_join(p_device text) returns bigint language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); q public.ranked_queue;
begin
  if uid is null then raise exception 'Not signed in.'; end if;
  perform public.queue_settle();
  delete from public.ranked_queue where user_id = uid and match is not null;
  insert into public.ranked_queue (user_id, device) values (uid, p_device) on conflict do nothing;
  select * into q from public.ranked_queue where user_id = uid for update;
  if q.device <> p_device and q.seen_at > now() - interval '12 seconds' then raise exception 'Already searching on another device.'; end if;
  update public.ranked_queue set device = p_device, seen_at = now() where user_id = uid;
  return (extract(epoch from q.joined_at) * 1000)::bigint;
end $$;

create or replace function public.queue_beat() returns void language sql security definer set search_path = '' as $$
  update public.ranked_queue set seen_at = now() where user_id = auth.uid() and seen_at > now() - interval '60 seconds' $$;
create or replace function public.queue_leave() returns void language sql security definer set search_path = '' as $$
  delete from public.ranked_queue where user_id = auth.uid() $$;

-- all players are reserved together or none are: no duplicate matches
create or replace function public.queue_claim(p_match text, p_uids uuid[]) returns boolean language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not (auth.uid() = any(p_uids)) or cardinality(p_uids) > 10 then return false; end if;
  perform 1 from public.ranked_queue where user_id = any(p_uids) order by user_id for update;
  select count(*) into n from public.ranked_queue where user_id = any(p_uids) and match is null;
  if n <> cardinality(p_uids) then return false; end if;
  update public.ranked_queue set match = p_match where user_id = any(p_uids);
  return true;
end $$;

-- leaving a ranked match early also costs credit
create or replace function public.credit_on_leave() returns trigger language plpgsql security definer set search_path = '' as $$
begin if new.left_early and new.kind = 'ranked' then perform public.credit_cut(new.user_id); end if; return new; end $$;
drop trigger if exists credit_on_leave on public.game_history;
create trigger credit_on_leave after insert on public.game_history for each row execute function public.credit_on_leave();

revoke all on function public.credit_cut(uuid), public.queue_settle(), public.queue_join(text), public.queue_beat(), public.queue_leave(), public.queue_claim(text, uuid[]) from public, anon, authenticated;
grant execute on function public.queue_settle(), public.queue_join(text), public.queue_beat(), public.queue_leave(), public.queue_claim(text, uuid[]) to authenticated;
