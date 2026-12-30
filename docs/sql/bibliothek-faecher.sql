-- Bücherregal in der Trainingsplan-Bibliothek: Fach (Schwerpunkt) je veröffentlichtem Plan.
-- Sicher mehrfach ausführbar. Ohne diese Teile funktioniert die App weiter,
-- die Pläne stehen dann im Fach „Sonstiges“.

-- 1) Spalte für das Fach
alter table public.submitted_plans
  add column if not exists fach text;

-- 2) Kleine Funktion, damit auch Gäste (nicht angemeldet) die Fächer sehen.
--    Gibt nur Plan-Kennung und Fach freigegebener Pläne zurück, keine Übungsdaten.
create or replace function public.public_plan_fach(p_sport text)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(json_agg(json_build_object('id', id, 'fach', fach)), '[]'::json)
  from public.submitted_plans
  where status = 'approved' and sport = p_sport and fach is not null;
$$;
grant execute on function public.public_plan_fach(text) to anon, authenticated;
