-- Tag-Kategorien: Admins ordnen Tags von Hand einer Kategorie zu (z. B. DRIBBLING → TECHNIK).
-- Die Zuordnung gilt für alle Übungen mit demselben Tag, auch für künftige. Einmal im Supabase SQL Editor ausführen.
create table if not exists public.tag_categories (
  tag        text primary key,            -- Tag in der festen Schreibweise (GROSS, siehe js/tag-canon.js)
  category   text not null,               -- Kategoriename, z. B. TECHNIK
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

alter table public.tag_categories enable row level security;

-- Lesen darf jeder (Farben und Filter im Katalog, auch für Gäste).
drop policy if exists tag_categories_read on public.tag_categories;
create policy tag_categories_read on public.tag_categories
  for select using (true);

-- Schreiben dürfen nur Admins.
drop policy if exists tag_categories_admin_write on public.tag_categories;
create policy tag_categories_admin_write on public.tag_categories
  for all
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));
