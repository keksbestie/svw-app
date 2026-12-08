-- Stufe je Trainer-Slot (Basic + oder Advanced), für die Preisberechnung des Vereins.
-- Im Supabase SQL-Editor ausführen. Bestehende Slots zählen als Basic +.
alter table public.club_slots
  add column if not exists tier text not null default 'basic_plus'
  check (tier in ('basic_plus','advanced'));
