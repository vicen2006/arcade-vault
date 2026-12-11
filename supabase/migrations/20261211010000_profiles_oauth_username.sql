-- SPEC 12: username derivado para usuarios OAuth (Google/GitHub), saneado y con sufijo si está ocupado.
-- create or replace conserva el revoke de execute y el trigger on_auth_user_created.

create or replace function public.handle_new_user() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare
  base      text;
  candidate text;
  n         int := 0;
begin
  base := coalesce(
    new.raw_user_meta_data ->> 'username',            -- registro con email
    new.raw_user_meta_data ->> 'user_name',           -- GitHub
    new.raw_user_meta_data ->> 'preferred_username',
    new.raw_user_meta_data ->> 'name',                -- Google
    split_part(new.email, '@', 1)
  );
  base := left(regexp_replace(coalesce(base, ''), '[^A-Za-z0-9_]', '', 'g'), 12);
  if char_length(base) < 3 then
    base := 'jugador';
  end if;

  candidate := base;
  while exists (select 1 from public.profiles where lower(username) = lower(candidate)) loop
    n := n + 1;
    candidate := left(base, 12 - char_length(n::text)) || n::text;
  end loop;

  insert into public.profiles (id, username) values (new.id, candidate);
  return new;
end;
$$;
