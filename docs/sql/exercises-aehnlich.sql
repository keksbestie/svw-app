-- Doppelungs-Kontrolle: Verweis auf die ähnliche Übung und Begründung der Einreichenden.
-- Ohne diese Spalten läuft alles weiter, nur Begründung und "Variante von ..." werden dann nicht gespeichert.
alter table public.exercises add column if not exists similar_to text;
alter table public.exercises add column if not exists variant_reason text;
