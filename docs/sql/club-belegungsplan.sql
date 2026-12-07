-- Belegungsplan für Vereine (idempotent: kann beliebig oft ausgeführt werden).
-- club_venues  : Plätze (Outdoor) und Hallen (Indoor) eines Vereins, mit Teilung (ganz / Hälften / Viertel) und Namen der Teile
-- club_bookings: Zeitfenster (Training, Spiel, Sonstiges), einmalig oder regelmäßig an bestimmten Wochentagen
-- Rechte: alle Vereinsmitglieder lesen; Vereins-Leitung (club_admin) verwaltet Plätze und darf alle Zeitfenster ändern;
--         Trainer tragen eigene Zeitfenster ein und ändern/löschen nur diese.

create table if not exists public.club_venues (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  kind text not null check (kind in ('outdoor','indoor')),
  name text not null check (char_length(name) between 1 and 60),
  split text not null default 'ganz' check (split in ('ganz','haelfte','viertel')),
  part_names jsonb not null default '[]'::jsonb check (jsonb_typeof(part_names) = 'array' and jsonb_array_length(part_names) <= 4),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.club_bookings (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  venue_id uuid not null references public.club_venues(id) on delete cascade,
  parts smallint[] not null default '{0}',
  kind text not null default 'training' check (kind in ('training','spiel','sonstiges')),
  team text,
  title text,
  spielform text check (spielform is null or spielform in ('11er','9er','7er','spielfest','5er_twin','7er_twin')),
  start_time time not null,
  end_time time not null,
  kickoff time,
  repeat_weekly boolean not null default false,
  day date,                       -- Einzeltermin
  weekdays smallint[],            -- regelmäßig: 1 = Montag ... 7 = Sonntag
  valid_from date,
  valid_until date,
  note text,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  check (end_time > start_time),
  check ((repeat_weekly and weekdays is not null and array_length(weekdays,1) > 0) or (not repeat_weekly and day is not null))
);

-- Spiel-ID von fussball.de (Verknüpfung der Ansetzung mit dem Zeitfenster; wird später für den automatischen Abgleich genutzt)
alter table public.club_bookings add column if not exists fussball_de_id text;

-- Sportart des Platzes/der Halle (z. B. fussball, volleyball, tennis)
alter table public.club_venues add column if not exists sport text not null default 'fussball';

create index if not exists club_venues_club_idx on public.club_venues(club_id);
create index if not exists club_bookings_club_idx on public.club_bookings(club_id);
create index if not exists club_bookings_venue_idx on public.club_bookings(venue_id);

alter table public.club_venues enable row level security;
alter table public.club_bookings enable row level security;

drop policy if exists club_venues_select on public.club_venues;
create policy club_venues_select on public.club_venues for select
  using (club_id in (select club_id from public.profiles where id = auth.uid()));

drop policy if exists club_venues_admin_write on public.club_venues;
create policy club_venues_admin_write on public.club_venues for all
  using (club_id in (select club_id from public.profiles where id = auth.uid() and club_role = 'club_admin'))
  with check (club_id in (select club_id from public.profiles where id = auth.uid() and club_role = 'club_admin'));

drop policy if exists club_bookings_select on public.club_bookings;
create policy club_bookings_select on public.club_bookings for select
  using (club_id in (select club_id from public.profiles where id = auth.uid()));

drop policy if exists club_bookings_insert on public.club_bookings;
create policy club_bookings_insert on public.club_bookings for insert
  with check (created_by = auth.uid()
    and club_id in (select club_id from public.profiles where id = auth.uid())
    and exists (select 1 from public.club_venues v where v.id = venue_id and v.club_id = club_bookings.club_id));

drop policy if exists club_bookings_update on public.club_bookings;
create policy club_bookings_update on public.club_bookings for update
  using (club_id in (select club_id from public.profiles where id = auth.uid())
    and (created_by = auth.uid()
      or club_id in (select club_id from public.profiles where id = auth.uid() and club_role = 'club_admin')))
  with check (club_id in (select club_id from public.profiles where id = auth.uid()));

drop policy if exists club_bookings_delete on public.club_bookings;
create policy club_bookings_delete on public.club_bookings for delete
  using (club_id in (select club_id from public.profiles where id = auth.uid())
    and (created_by = auth.uid()
      or club_id in (select club_id from public.profiles where id = auth.uid() and club_role = 'club_admin')));

-- Spielform „9er-Twin“ gibt es nicht mehr: vorhandene Zeilen auf 9er umstellen und Check-Constraint neu anlegen (mehrfach ausführbar)
update public.club_bookings set spielform = '9er' where spielform = '9er_twin';
alter table public.club_bookings drop constraint if exists club_bookings_spielform_check;
alter table public.club_bookings add constraint club_bookings_spielform_check
  check (spielform is null or spielform in ('11er','9er','7er','spielfest','5er_twin','7er_twin'));

-- Spieltage im Kalender: Spiele erscheinen automatisch im Vereins-/Mannschaftskalender, solange das Häkchen gesetzt ist (Standard: an; bestehende Zeilen zählen als „an“)
alter table public.club_bookings add column if not exists in_calendar boolean not null default true;
