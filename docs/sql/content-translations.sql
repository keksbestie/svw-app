-- Automatische Übersetzung von Übungen, Tags und Abschnittsbeschreibungen.
-- Einmal im Supabase SQL Editor ausführen. Jeder deutsche Text wird nur einmal pro Sprache gespeichert.
-- Ändert sich ein deutscher Text, ist es ein neuer Eintrag und wird automatisch neu übersetzt.
create table if not exists content_translations (
  src_hash   text not null,                 -- SHA-256 des deutschen Textes (Leerzeichen vereinheitlicht)
  lang       text not null check (lang in ('en','es','fr','tr')),
  src        text not null,                 -- deutscher Text, Leerzeichen vereinheitlicht
  tr         text not null,                 -- Übersetzung
  updated_at timestamptz not null default now(),
  primary key (src_hash, lang)
);

alter table content_translations enable row level security;

-- Lesen darf jeder (die App zeigt die Übersetzungen auch Gästen).
drop policy if exists content_translations_read on content_translations;
create policy content_translations_read on content_translations
  for select using (true);

-- Schreiben dürfen nur Admins (die Vercel-Funktion schreibt mit der Anmeldung des Admins).
drop policy if exists content_translations_admin_write on content_translations;
create policy content_translations_admin_write on content_translations
  for all
  using (exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'admin'))
  with check (exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'admin'));
