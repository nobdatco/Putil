-- Sarhad Siege · lets the owner give weapons to players from the Control panel.
-- Paste into Supabase > SQL Editor > New query > Run. Safe to run again.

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
