-- Bücherregal in der Trainingsplan-Bibliothek: Fach (Schwerpunkt) je veröffentlichtem Plan.
-- Sicher mehrfach ausführbar. Ohne diese Spalte funktioniert die App weiter,
-- alle Pläne stehen dann im Fach „Sonstiges“.
alter table public.submitted_plans
  add column if not exists fach text;

-- Erlaubte Werte (leer = Sonstiges). Neue Fächer lassen sich später ohne weitere Änderung ergänzen.
-- Bereits veröffentlichte Pläne behalten fach = null und stehen unter „Sonstiges“.
-- Für Gäste (Funktion public_plan_list) ist optional anzupassen, damit sie die Fächer ebenfalls sehen:
-- die Funktion um die Spalte „fach“ in ihrer Ausgabe erweitern.
