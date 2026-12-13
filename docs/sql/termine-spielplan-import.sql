-- Spielplan-Import in die Termine (idempotent: kann beliebig oft ausgeführt werden).
-- team        : Mannschaft, für die der Spielplan importiert wurde
-- ext_key     : Schlüssel des importierten Spiels (Spielkennung oder Heim|Gast), damit ein erneuter Import Änderungen erkennt
-- changed_from: früherer Termin als Text (z. B. "06.03.2027 11:00"), wenn ein Spiel verschoben wurde
alter table public.team_events add column if not exists team text check (team is null or char_length(team) <= 60);
alter table public.team_events add column if not exists ext_key text check (ext_key is null or char_length(ext_key) <= 120);
alter table public.team_events add column if not exists changed_from text check (changed_from is null or char_length(changed_from) <= 40);
create index if not exists team_events_owner_ext_idx on public.team_events(owner_id, team, ext_key);
