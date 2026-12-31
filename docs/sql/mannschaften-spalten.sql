-- Reparatur: legt die Spalten für Mannschaften an, ohne Zusatzregeln, die einen Fehler auslösen könnten.
-- Mehrfach ausführbar. Danach mannschaften.sql und mannschaften-admin-rechte.sql erneut ausführen.
alter table public.club_slots add column if not exists name text;
alter table public.club_slots add column if not exists age_group text;
alter table public.club_slots add column if not exists second_user_id uuid;
alter table public.club_slots add column if not exists second_token text not null default gen_random_uuid()::text;
alter table public.club_slots add column if not exists tier text not null default 'basic_plus';
alter table public.club_slots add column if not exists last_swapped_at timestamptz;
alter table public.players add column if not exists slot_id uuid;

-- Schnittstelle der Datenbank neu laden, sonst kennt die App die neuen Spalten noch nicht
notify pgrst, 'reload schema';

-- Kontrolle: muss die Zeilen name, age_group, second_user_id, second_token (club_slots) und slot_id (players) zeigen
select table_name, column_name, data_type from information_schema.columns
where table_schema = 'public' and (
  (table_name = 'club_slots' and column_name in ('id','club_id','name','age_group','second_user_id','second_token','tier'))
  or (table_name = 'players' and column_name in ('id','owner_id','slot_id')))
order by table_name, column_name;
