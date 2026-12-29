-- KONTROLLE (nur Lesen, ändert nichts): Warum erscheinen Beitrittsanfragen nicht?
-- Im Supabase-Dashboard unter „SQL Editor“ nacheinander ausführen und die Ergebnisse (Screenshot) schicken.
-- Hinweis: Im SQL Editor läuft alles mit Admin-Rechten, die Ergebnisse zeigen also, was wirklich gespeichert ist.

-- 1) Sind überhaupt Anfragen gespeichert? (alle Zeilen, neueste zuerst)
select r.*, p.email as anfragende_email, c.name as verein
from public.club_join_requests r
left join public.profiles p on p.id = r.user_id
left join public.clubs c on c.id::text = r.club_id::text
order by 1 desc
limit 20;

-- 2) Wer ist Vereins-Admin, und in welchem Verein? (muss zu club_id aus Abfrage 1 passen)
select p.id, p.email, p.club_id, p.club_role, c.name as verein
from public.profiles p
left join public.clubs c on c.id::text = p.club_id::text
where p.club_role = 'club_admin';

-- 3) Welche Regeln (Policies) gelten auf den beiden Tabellen?
select tablename, policyname, cmd, qual, with_check
from pg_policies
where tablename in ('club_join_requests', 'profiles')
order by tablename, policyname;

-- 4) Spaltentypen (club_id muss in beiden Tabellen vergleichbar sein)
select table_name, column_name, data_type
from information_schema.columns
where table_name in ('club_join_requests', 'profiles', 'clubs')
  and column_name in ('id', 'club_id', 'user_id', 'status', 'club_role');
