-- Kalender-Abo für Trainer:innen (ergänzt termine-zusage.sql und termine-kalender-abo.sql). Idempotent.
-- Jede:r Trainer:in kann freiwillig einen eigenen geheimen Kalender-Link (ICS) für alle eigenen Termine einschalten
-- und jederzeit abschalten (Zeile löschen). Ohne Einschalten gibt es keinen Feed.

create table if not exists public.trainer_ics (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  token text not null unique default ('t' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')),
  created_at timestamptz not null default now()
);
alter table public.trainer_ics enable row level security;

drop policy if exists trainer_ics_owner on public.trainer_ics;
create policy trainer_ics_owner on public.trainer_ics for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Feed-Daten für /kalender/<token>.ics (ab 14 Tage zurück), nur Zähler, keine Namen
create or replace function public.trainer_ics_feed(p_ics text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t public.trainer_ics; res jsonb;
begin
  if p_ics is null or length(p_ics) < 33 then return null; end if;
  select * into t from public.trainer_ics where token = p_ics;
  if not found then return null; end if;
  select jsonb_build_object(
    'trainer', true,
    'events', coalesce(jsonb_agg(jsonb_build_object(
      'id', e.id, 'kind', e.kind, 'title', e.title, 'day', e.day,
      'start_time', e.start_time, 'end_time', e.end_time, 'meet_time', e.meet_time,
      'location', e.location, 'note', e.note,
      'yes', (select count(*) from public.event_responses x where x.event_id = e.id and x.status = 'yes'),
      'no', (select count(*) from public.event_responses x where x.event_id = e.id and x.status = 'no'),
      'maybe', (select count(*) from public.event_responses x where x.event_id = e.id and x.status = 'maybe')
    ) order by e.day, e.start_time), '[]'::jsonb)
  ) into res
  from public.team_events e
  where e.owner_id = t.owner_id and e.day >= current_date - 14;
  return res;
end $$;

revoke all on function public.trainer_ics_feed(text) from public;
grant execute on function public.trainer_ics_feed(text) to anon, authenticated;
