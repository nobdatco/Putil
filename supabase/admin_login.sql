-- Jay Bohol · lets the owner's Admin login be a real online account.
-- Paste into Supabase > SQL Editor > New query > Run.
-- Then create the Admin user ONCE in Supabase > Authentication > Users > Add user:
--   email: admin@<your project host, e.g. abcd.supabase.co>   password: a long, private password
--   (tick Auto Confirm User). The password is never stored in the game's code.
-- Create it right away, before anyone else can sign up as 'Admin'.

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare uname text := coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1));
begin
  if uname is null or uname !~ '^[A-Za-z0-9_]{3,16}$' then
    raise exception 'Use 3 to 16 letters, numbers or _ for the username.';
  end if;
  -- 'Admin' is allowed here so the owner can create it from the Supabase dashboard. It gets no special
  -- rights until the owner adds it to public.admins.
  insert into public.profiles (id, username) values (new.id, uname);
  return new;
end $$;

