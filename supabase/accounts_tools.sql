-- Jay Bohol · account tools: shared character faces, owner money gifts, password recovery and owner password reset.
-- Paste into Supabase > SQL Editor > New query > Run. Safe to run again.
-- (Run supabase/setup.sql first if you have not already.)

create extension if not exists pgcrypto with schema extensions;

-- =====================================================================
--  1. Character faces. The owner adds them; every player can pick one.
--     Pictures are small (about 160x160) and stored right in the table.
-- =====================================================================
create table if not exists public.faces (
  id         text primary key check (id ~ '^[a-z0-9_]{2,24}$'),
  name       text not null check (char_length(name) between 1 and 16),
  note       text not null default '' check (char_length(note) <= 24),
  img        text not null check (char_length(img) < 120000
                                  and img ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'),
  created_at timestamptz not null default now()
);
alter table public.faces enable row level security;

drop policy if exists "everyone sees faces" on public.faces;
drop policy if exists "admin adds faces"    on public.faces;
drop policy if exists "admin removes faces" on public.faces;
create policy "everyone sees faces" on public.faces for select to anon, authenticated using (true);
create policy "admin adds faces"    on public.faces for insert to authenticated with check (public.is_admin());
create policy "admin removes faces" on public.faces for delete to authenticated using (public.is_admin());

revoke all on public.faces from anon, authenticated;
grant select on public.faces to anon, authenticated;
grant insert, delete on public.faces to authenticated;

-- =====================================================================
--  2. Money from the owner. The owner queues a gift; the player's game
--     collects it the next time they open the menu or sign in (so it never
--     gets overwritten by the player's own save).
-- =====================================================================
create table if not exists public.money_gifts (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  amount     bigint not null check (amount > 0 and amount <= 10000000),
  created_at timestamptz not null default now()
);
alter table public.money_gifts enable row level security;
revoke all on public.money_gifts from anon, authenticated;   -- no policies: only the functions below can touch it

create or replace function public.admin_give_money(p_user uuid, p_amount bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Only the owner can give money.'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 10000000 then
    raise exception 'Amount must be from 1 to 10,000,000.';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'No such player.'; end if;
  insert into public.money_gifts (user_id, amount) values (p_user, p_amount);
end $$;

create or replace function public.claim_money() returns bigint
language plpgsql security definer set search_path = '' as $$
declare total bigint;
begin
  if auth.uid() is null then raise exception 'Not signed in.'; end if;
  if public.is_banned(auth.uid()) then return 0; end if;
  with d as (delete from public.money_gifts where user_id = auth.uid() returning amount)
  select coalesce(sum(amount), 0) into total from d;
  return total;
end $$;

-- =====================================================================
--  3. Passwords.
--     a) a player saves a recovery code in Account
--     b) "Forgot password?" on the sign-in screen: username + recovery code + new password
--     c) the owner can set a new password for any player (except Admin) from the Control panel
-- =====================================================================
create table if not exists public.recovery (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  code_hash    text not null,
  fails        int  not null default 0,
  locked_until timestamptz
);
alter table public.recovery enable row level security;
revoke all on public.recovery from anon, authenticated;   -- no policies: only the functions below can touch it

create or replace function public.set_recovery_code(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in.'; end if;
  p_code := btrim(coalesce(p_code, ''));
  if char_length(p_code) < 6 or char_length(p_code) > 64 then
    raise exception 'The recovery code needs 6 to 64 characters.';
  end if;
  if exists (select 1 from public.profiles where id = auth.uid() and lower(username) = 'admin') then
    raise exception 'The Admin account does not use a recovery code.';
  end if;
  insert into public.recovery (user_id, code_hash)
  values (auth.uid(), extensions.crypt(p_code, extensions.gen_salt('bf')))
  on conflict (user_id) do update set code_hash = excluded.code_hash, fails = 0, locked_until = null;
end $$;

-- Returns null when the password was changed, otherwise a message to show the player.
-- (A wrong code is returned, not raised, so the failed-try counter is really saved.)
create or replace function public.reset_password_with_code(p_username text, p_code text, p_new text) returns text
language plpgsql security definer set search_path = '' as $$
declare uid uuid; r public.recovery;
begin
  p_username := btrim(coalesce(p_username, ''));
  p_code := btrim(coalesce(p_code, ''));
  if char_length(coalesce(p_new, '')) < 6 or char_length(p_new) > 72 then
    return 'The new password needs 6 to 72 characters.';
  end if;
  select p.id into uid from public.profiles p
   where lower(p.username) = lower(p_username) and lower(p.username) <> 'admin';
  if uid is not null then select * into r from public.recovery where user_id = uid; end if;
  if uid is null or r.user_id is null then return 'Wrong username or recovery code.'; end if;

  if r.locked_until is not null and r.locked_until > now() then
    return 'Too many wrong tries. Wait 15 minutes, or ask the game owner to reset your password.';
  end if;
  if r.locked_until is not null then
    update public.recovery set fails = 0, locked_until = null where user_id = uid;
    r.fails := 0;
  end if;

  if r.code_hash <> extensions.crypt(p_code, r.code_hash) then
    update public.recovery
       set fails = r.fails + 1,
           locked_until = case when r.fails + 1 >= 5 then now() + interval '15 minutes' else null end
     where user_id = uid;
    return 'Wrong username or recovery code.';
  end if;

  update auth.users
     set encrypted_password = extensions.crypt(p_new, extensions.gen_salt('bf')), updated_at = now()
   where id = uid;
  update public.recovery set fails = 0, locked_until = null where user_id = uid;
  begin delete from auth.sessions where user_id = uid; exception when others then null; end;
  return null;
end $$;

create or replace function public.admin_reset_password(p_user uuid, p_new text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Only the owner can reset passwords.'; end if;
  if char_length(coalesce(p_new, '')) < 6 or char_length(p_new) > 72 then
    raise exception 'The new password needs 6 to 72 characters.';
  end if;
  if exists (select 1 from public.profiles where id = p_user and lower(username) = 'admin') then
    raise exception 'The Admin password is set in the game files, not here.';
  end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_new, extensions.gen_salt('bf')), updated_at = now()
   where id = p_user;
  if not found then raise exception 'No such player.'; end if;
  begin delete from auth.sessions where user_id = p_user; exception when others then null; end;
end $$;

-- ---------- who may call what ----------
revoke all on function public.admin_give_money(uuid, bigint), public.claim_money(), public.set_recovery_code(text),
  public.reset_password_with_code(text, text, text), public.admin_reset_password(uuid, text)
  from public, anon, authenticated;
grant execute on function public.admin_give_money(uuid, bigint), public.claim_money(), public.set_recovery_code(text),
  public.admin_reset_password(uuid, text) to authenticated;
grant execute on function public.reset_password_with_code(text, text, text) to anon, authenticated;
