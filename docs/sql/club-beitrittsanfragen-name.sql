-- Beitrittsanfragen: nur den NAMEN der anfragenden Person anzeigen, nie die E-Mail-Adresse (Datenschutz).
-- Der Name ist der Benutzername aus dem Konto (auth.users, Feld "username"). Mehrfach ausführbar.
-- Im Supabase-Dashboard unter „SQL Editor“ einfügen und ausführen.

create or replace function public.club_join_requests_names(cid text)
returns table (id uuid, user_id uuid, name text)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if not public.is_club_admin_of(cid) then
    return;
  end if;
  return query
    select r.id::uuid, r.user_id::uuid, nullif(btrim(coalesce(u.raw_user_meta_data ->> 'username', '')), '')::text
    from public.club_join_requests r
    left join auth.users u on u.id = r.user_id
    where r.club_id::text = cid and r.status = 'pending';
end;
$$;
grant execute on function public.club_join_requests_names(text) to authenticated;

-- Die ältere Funktion, die die E-Mail lieferte, wird nicht mehr gebraucht und entfernt
drop function if exists public.club_join_requests_for_admin(text);

-- Namen (nie E-Mail) für Listen in der App: Trainer:innen der Mannschaften, Mitglieder, Nutzerliste der App-Admins.
-- Liefert nur Namen, die die aufrufende Person sehen darf: eigener Name, Mitglieder/Anfragende des eigenen Vereins
-- (als Vereinsadmin) oder alle (als App-Admin).
create or replace function public.people_names(ids uuid[])
returns table (id uuid, name text)
language sql
security definer
set search_path = public
stable
as $$
  select u.id, nullif(btrim(coalesce(u.raw_user_meta_data ->> 'username', '')), '')::text
  from auth.users u
  where u.id = any(ids)
    and (
      u.id = auth.uid()
      or public.is_admin()
      or exists (select 1 from public.profiles p where p.id = u.id and p.club_id is not null and public.is_club_admin_of(p.club_id::text))
      or exists (select 1 from public.club_join_requests r where r.user_id = u.id and r.status = 'pending' and public.is_club_admin_of(r.club_id::text))
    );
$$;
grant execute on function public.people_names(uuid[]) to authenticated;
