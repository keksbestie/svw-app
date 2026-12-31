-- SCHUTZ: Jede Änderung des Abschnitts einer Übung wird protokolliert (wer, wann, von wo nach wo).
-- Ändert nichts an den Übungen selbst. Mehrfach ausführbar. Im Supabase SQL Editor ausführen.
-- Auswerten: select * from public.exercise_section_log order by changed_at desc limit 200;

create table if not exists public.exercise_section_log (
  id bigserial primary key,
  exercise_id text,
  name text,
  sport text,
  old_section int,
  new_section int,
  changed_by uuid default auth.uid(),
  changed_at timestamptz not null default now()
);
alter table public.exercise_section_log enable row level security; -- keine Regel = nur im SQL Editor lesbar

create or replace function public.log_exercise_section()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin -- das Protokoll darf nie ein Speichern der Übung verhindern
    if new.section is distinct from old.section then
      insert into public.exercise_section_log (exercise_id, name, sport, old_section, new_section)
      values (new.id::text, new.name, new.sport, old.section, new.section);
    end if;
  exception when others then
    null;
  end;
  return new;
end;
$$;

drop trigger if exists exercises_log_section on public.exercises;
create trigger exercises_log_section
  after update of section on public.exercises
  for each row execute function public.log_exercise_section();
