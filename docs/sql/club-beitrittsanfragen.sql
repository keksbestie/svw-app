-- Beitrittsanfragen an einen Verein: Rechte so setzen, dass die Vereins-Admin:in die Anfragen sehen,
-- annehmen und ablehnen kann und die anfragende Person ihre eigene Anfrage stellen und sehen kann.
-- Mehrfach ausführbar (löscht nur die hier benannten Regeln und legt sie neu an).
-- Im Supabase-Dashboard unter „SQL Editor“ einfügen und ausführen.

-- 1) Prüfung: Ist die angemeldete Person Admin dieses Vereins? (läuft mit erhöhten Rechten, damit keine Endlosschleife
--    mit den Regeln der Tabelle „profiles“ entsteht)
create or replace function public.is_club_admin_of(cid text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.club_id::text = cid and p.club_role = 'club_admin'
  );
$$;
grant execute on function public.is_club_admin_of(text) to authenticated;

-- 2) Tabelle club_join_requests
alter table public.club_join_requests enable row level security;

drop policy if exists "jr_select" on public.club_join_requests;
create policy "jr_select" on public.club_join_requests for select to authenticated
  using (user_id = auth.uid() or public.is_club_admin_of(club_id::text));

drop policy if exists "jr_insert" on public.club_join_requests;
create policy "jr_insert" on public.club_join_requests for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "jr_update" on public.club_join_requests;
create policy "jr_update" on public.club_join_requests for update to authenticated
  using (public.is_club_admin_of(club_id::text))
  with check (public.is_club_admin_of(club_id::text));

drop policy if exists "jr_delete" on public.club_join_requests;
create policy "jr_delete" on public.club_join_requests for delete to authenticated
  using (public.is_club_admin_of(club_id::text));

-- 3) Die Vereins-Admin:in darf die E-Mail-Adresse von Personen sehen, die bei ihrem Verein angefragt haben
drop policy if exists "profiles_select_requester_for_club_admin" on public.profiles;
create policy "profiles_select_requester_for_club_admin" on public.profiles for select to authenticated
  using (exists (
    select 1 from public.club_join_requests r
    where r.user_id = profiles.id and r.status = 'pending' and public.is_club_admin_of(r.club_id::text)
  ));

-- 4) Kontrolle (Ergebnis ansehen): offene Anfragen je Verein
-- select club_id, count(*) from public.club_join_requests where status = 'pending' group by club_id;
