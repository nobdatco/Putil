-- Sarhad Siege · lets the game's Admin login become a real online account.
-- Paste into Supabase > SQL Editor > New query > Run. Then sign in to the game as Admin.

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

