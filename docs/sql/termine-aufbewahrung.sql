-- Aufbewahrung: Termine und Zusagen werden spätestens 1 Jahr nach dem Termintag automatisch gelöscht
-- (Zusagen und Absagegründe verschwinden mit dem Termin). Manuell kann der Trainer Termine jederzeit vorher löschen.
-- Ergänzt termine-zusage.sql (zuerst jene Datei ausführen). Idempotent.
-- Das Aufräumen läuft bei jedem Öffnen der Spieler-Ansicht und des Kalenders, braucht also keine Zusatzdienste.

create or replace function public.purge_old_team_events()
returns void language sql security definer set search_path = public as $$
  delete from public.team_events where day < current_date - 365;
$$;
revoke all on function public.purge_old_team_events() from public;
grant execute on function public.purge_old_team_events() to anon, authenticated;

-- Spieler-Ansicht: alle kommenden Termine des Trainers, die diesen Spieler betreffen
create or replace function public.player_view(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare l public.player_links; res jsonb;
begin
  perform public.purge_old_team_events();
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


-- Optional (wenn die Erweiterung pg_cron in Supabase aktiv ist), zusätzlich jede Nacht:
-- select cron.schedule('purge-team-events', '15 3 * * *', 'select public.purge_old_team_events()');
