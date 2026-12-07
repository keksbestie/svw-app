-- Stufe pro Konto: jeder Trainer wählt sie selbst (Account oder Angebote-Seite).
-- basic 6, basic_plus 12, advanced 20 Übungen pro Abschnitt, pro alle; Gäste sehen 1. Sondertraining gibt es ab advanced.
-- Ohne dieses SQL bleibt jedes angemeldete Konto bei Basic.
alter table profiles add column if not exists tier text not null default 'basic'
  check (tier in ('basic','basic_plus','advanced','pro'));

-- Falls die frühere Fassung dieses SQL schon lief: den Schutz entfernen, damit Nutzer ihre Stufe selbst ändern können.
drop trigger if exists profiles_protect_tier on profiles;
drop function if exists profiles_protect_tier();
