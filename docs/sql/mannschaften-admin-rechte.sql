-- Vereinsadmin darf die Mannschaften (club_slots) seines Vereins sehen, anlegen, ändern und löschen.
-- Behebt: Jahrgang/Name/Stufe einer Mannschaft ließ sich nicht speichern, seit die Rechte am 29.12. geändert wurden.
-- Setzt club-beitrittsanfragen.sql (Funktion is_club_admin_of) voraus. Mehrfach ausführbar.
-- Die Regeln kommen zu den bestehenden dazu (Regeln einer Tabelle wirken zusammen, nichts wird weggenommen).
-- Spieler (Tabelle players) werden hier bewusst NICHT freigegeben: der Admin sieht keine Spieler.
alter table public.club_slots enable row level security;

drop policy if exists "club_slots admin select" on public.club_slots;
create policy "club_slots admin select" on public.club_slots for select
  using (public.is_club_admin_of(club_id::text));

drop policy if exists "club_slots admin insert" on public.club_slots;
create policy "club_slots admin insert" on public.club_slots for insert
  with check (public.is_club_admin_of(club_id::text));

drop policy if exists "club_slots admin update" on public.club_slots;
create policy "club_slots admin update" on public.club_slots for update
  using (public.is_club_admin_of(club_id::text))
  with check (public.is_club_admin_of(club_id::text));

drop policy if exists "club_slots admin delete" on public.club_slots;
create policy "club_slots admin delete" on public.club_slots for delete
  using (public.is_club_admin_of(club_id::text));
