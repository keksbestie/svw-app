-- REPARATUR zu club-beitrittsanfragen.sql
-- Ursache: Die dort angelegte Regel "profiles_select_requester_for_club_admin" auf der Tabelle profiles verweist auf
-- club_join_requests. Wenn auf club_join_requests eine ältere Regel wieder auf profiles zurückverweist, entsteht eine
-- Endlosschleife ("infinite recursion detected in policy"), und ALLE Lesezugriffe auf profiles schlagen fehl.
-- Dann lädt die App die Sportarten des Kontos nicht mehr (nur Fußball bleibt).
-- Diese Datei entfernt die Regel. Die Rechte auf club_join_requests bleiben. Mehrfach ausführbar.

-- 1) Die auslösende Regel entfernen (sofortige Reparatur)
drop policy if exists "profiles_select_requester_for_club_admin" on public.profiles;

-- 2) E-Mail-Adressen der Anfragenden stattdessen über eine Funktion liefern (läuft mit erhöhten Rechten,
--    prüft selbst, ob die aufrufende Person Admin dieses Vereins ist) – ohne Regel auf profiles
create or replace function public.club_join_requests_for_admin(cid text)
returns table (id uuid, user_id uuid, email text)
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
    select r.id::uuid, r.user_id::uuid, p.email::text
    from public.club_join_requests r
    left join public.profiles p on p.id = r.user_id
    where r.club_id::text = cid and r.status = 'pending';
end;
$$;
grant execute on function public.club_join_requests_for_admin(text) to authenticated;

-- 3) Kontrolle: muss deine Zeile liefern (Sportarten wieder lesbar)
-- select id, primary_sport, unlocked_sports from public.profiles where id = auth.uid();
