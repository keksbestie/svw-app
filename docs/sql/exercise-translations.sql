-- Übersetzungen der Übungen (Name, Beschreibung, Material) je Sprache.
-- Die App zeigt eine Übersetzung nur, wenn source_hash noch zum deutschen Original passt;
-- wurde die Übung geändert, erscheint wieder das Deutsche, bis neu übersetzt wurde.
-- Einmal im Supabase-Dashboard unter "SQL Editor" ausführen.
create table if not exists exercise_translations (
  exercise_id text not null,
  lang text not null check (lang in ('en','es','fr','tr')),
  name text,
  description text,
  material text,
  source_hash text not null,
  updated_at timestamptz not null default now(),
  primary key (exercise_id, lang)
);

alter table exercise_translations enable row level security;

-- Lesen darf jeder (die Übungen selbst sind auch öffentlich lesbar).
drop policy if exists "exercise_translations_read" on exercise_translations;
create policy "exercise_translations_read" on exercise_translations
  for select using (true);

-- Schreiben dürfen nur Admins (die App übersetzt neue Übungen automatisch, sobald ein Admin eingeloggt ist).
drop policy if exists "exercise_translations_admin_write" on exercise_translations;
create policy "exercise_translations_admin_write" on exercise_translations
  for all
  using (exists (select 1 from profiles where id = auth.uid() and role = 'admin'))
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'admin'));
