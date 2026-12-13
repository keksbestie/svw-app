-- Kalender-Abo für Spieler (ergänzt termine-zusage.sql; zuerst jene Datei ausführen). Idempotent.
-- Jeder Spieler kann freiwillig einen eigenen geheimen Kalender-Link (ICS) einschalten und jederzeit wieder abschalten.
-- Ohne Einschalten ist ics_token leer und es gibt keinen Feed. Der Feed enthält nur Termine dieses Spielers, nie Namen anderer.

alter table public.player_links add column if not exists ics_token text unique;

create or replace function public.player_ics_get(p_token text)
returns text language sql security definer set search_path = public as $$
  select ics_token from public.player_links where token = p_token;
$$;

create or replace function public.player_ics_enable(p_token text)
returns text language plpgsql security definer set search_path = public as $$
declare t text;
begin
  update public.player_links
     set ics_token = coalesce(ics_token, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
   where token = p_token returning ics_token into t;
  return t;
end $$;

create or replace function public.player_ics_disable(p_token text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.player_links set ics_token = null where token = p_token;
  return found;
end $$;

-- Feed-Daten für die Webseite /kalender/<ics_token>.ics (ab 14 Tage zurück)
create or replace function public.player_ics_feed(p_ics text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare l public.player_links; res jsonb;
begin
  if p_ics is null or length(p_ics) < 32 then return null; end if;
  select * into l from public.player_links where ics_token = p_ics;
  if not found then return null; end if;
  select jsonb_build_object(
    'player_name', l.player_name,
    'events', coalesce(jsonb_agg(jsonb_build_object(
      'id', e.id, 'kind', e.kind, 'title', e.title, 'day', e.day,
      'start_time', e.start_time, 'end_time', e.end_time, 'meet_time', e.meet_time,
      'location', e.location, 'note', e.note, 'my_status', r.status
    ) order by e.day, e.start_time), '[]'::jsonb)
  ) into res
  from public.team_events e
  left join public.event_responses r on r.event_id = e.id and r.player_id = l.player_id
  where e.owner_id = l.owner_id and e.day >= current_date - 14
    and (e.player_ids is null or l.player_id = any(e.player_ids));
  return res;
end $$;

revoke all on function public.player_ics_get(text) from public;
revoke all on function public.player_ics_enable(text) from public;
revoke all on function public.player_ics_disable(text) from public;
revoke all on function public.player_ics_feed(text) from public;
grant execute on function public.player_ics_get(text) to anon, authenticated;
grant execute on function public.player_ics_enable(text) to anon, authenticated;
grant execute on function public.player_ics_disable(text) to anon, authenticated;
grant execute on function public.player_ics_feed(text) to anon, authenticated;
