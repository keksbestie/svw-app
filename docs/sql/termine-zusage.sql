-- Termine und Zu-/Absage (idempotent: kann beliebig oft ausgeführt werden).
-- team_events    : Termine eines Trainers (Training, Spiel, Turnier, Sonstiges)
-- player_links   : persönlicher Geheim-Link je Spieler (kein Konto nötig)
-- event_responses: Zu-/Absagen
-- Rechte: Der Trainer (owner_id) liest und ändert nur seine eigenen Daten (Row Level Security).
--         Spieler greifen NUR über die beiden Funktionen player_view / player_respond mit ihrem Link zu.
--         Die Funktionen liefern nie Daten anderer Trainer und nie Namen anderer Spieler, außer der Trainer gibt sie frei (show_names).

create table if not exists public.team_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sport text not null default 'fussball',
  kind text not null default 'training' check (kind in ('training','spiel','turnier','sonstiges')),
  title text not null check (char_length(title) between 1 and 80),
  day date not null,
  start_time time,
  end_time time,
  meet_time time,
  location text check (location is null or char_length(location) <= 120),
  note text check (note is null or char_length(note) <= 500),
  respond_by timestamptz,
  min_players int check (min_players is null or min_players between 1 and 99),
  show_names boolean not null default false,
  player_ids text[],          -- null = alle Spieler des Trainers
  series_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists team_events_owner_day_idx on public.team_events(owner_id, day);

create table if not exists public.player_links (
  token text primary key default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  player_id text not null,
  player_name text not null check (char_length(player_name) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (owner_id, player_id)
);

create table if not exists public.event_responses (
  event_id uuid not null references public.team_events(id) on delete cascade,
  player_id text not null,
  status text not null check (status in ('yes','no','maybe')),
  reason text check (reason is null or char_length(reason) <= 200),
  by_trainer boolean not null default false,
  answered_at timestamptz not null default now(),
  primary key (event_id, player_id)
);

alter table public.team_events enable row level security;
alter table public.player_links enable row level security;
alter table public.event_responses enable row level security;

drop policy if exists team_events_owner on public.team_events;
create policy team_events_owner on public.team_events for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists player_links_owner on public.player_links;
create policy player_links_owner on public.player_links for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists event_responses_owner on public.event_responses;
create policy event_responses_owner on public.event_responses for all
  using (exists (select 1 from public.team_events e where e.id = event_id and e.owner_id = auth.uid()))
  with check (exists (select 1 from public.team_events e where e.id = event_id and e.owner_id = auth.uid()));

-- Spieler-Ansicht: alle kommenden Termine des Trainers, die diesen Spieler betreffen
create or replace function public.player_view(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare l public.player_links; res jsonb;
begin
  select * into l from public.player_links where token = p_token;
  if not found then return null; end if;
  select jsonb_build_object(
    'player_name', l.player_name,
    'events', coalesce(jsonb_agg(jsonb_build_object(
      'id', e.id, 'kind', e.kind, 'title', e.title, 'day', e.day,
      'start_time', e.start_time, 'end_time', e.end_time, 'meet_time', e.meet_time,
      'location', e.location, 'note', e.note, 'respond_by', e.respond_by,
      'closed', (e.respond_by is not null and e.respond_by < now()),
      'my_status', r.status, 'my_reason', r.reason,
      'yes', (select count(*) from public.event_responses x where x.event_id = e.id and x.status = 'yes'),
      'no', (select count(*) from public.event_responses x where x.event_id = e.id and x.status = 'no'),
      'maybe', (select count(*) from public.event_responses x where x.event_id = e.id and x.status = 'maybe'),
      'yes_names', case when e.show_names then
        (select coalesce(jsonb_agg(pl.player_name order by pl.player_name), '[]'::jsonb)
           from public.event_responses x join public.player_links pl on pl.player_id = x.player_id and pl.owner_id = e.owner_id
          where x.event_id = e.id and x.status = 'yes') else null end
    ) order by e.day, e.start_time), '[]'::jsonb)
  ) into res
  from public.team_events e
  left join public.event_responses r on r.event_id = e.id and r.player_id = l.player_id
  where e.owner_id = l.owner_id and e.day >= current_date
    and (e.player_ids is null or l.player_id = any(e.player_ids));
  return res;
end $$;

-- Zu-/Absage setzen (nur eigener Termin, nur vor Ablauf der Frist)
create or replace function public.player_respond(p_token text, p_event uuid, p_status text, p_reason text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare l public.player_links; e public.team_events;
begin
  if p_status not in ('yes','no','maybe') then return false; end if;
  select * into l from public.player_links where token = p_token;
  if not found then return false; end if;
  select * into e from public.team_events where id = p_event and owner_id = l.owner_id;
  if not found then return false; end if;
  if e.player_ids is not null and not (l.player_id = any(e.player_ids)) then return false; end if;
  if e.day < current_date then return false; end if;
  if e.respond_by is not null and e.respond_by < now() then return false; end if;
  insert into public.event_responses(event_id, player_id, status, reason, by_trainer, answered_at)
  values (p_event, l.player_id, p_status, left(nullif(trim(p_reason), ''), 200), false, now())
  on conflict (event_id, player_id) do update
    set status = excluded.status, reason = excluded.reason, by_trainer = false, answered_at = now();
  return true;
end $$;

revoke all on function public.player_view(text) from public;
revoke all on function public.player_respond(text, uuid, text, text) from public;
grant execute on function public.player_view(text) to anon, authenticated;
grant execute on function public.player_respond(text, uuid, text, text) to anon, authenticated;
