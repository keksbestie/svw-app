-- Reviewer: Die Primärsportart ist immer eine ihrer Reviewer-Sportarten (die erste, wenn die bisherige nicht dazugehört).
-- Gilt automatisch, sobald jemand Reviewer wird oder seine Reviewer-Sportarten geändert werden. Reviewer-Sportarten sind immer freigeschaltet.
-- Einmal im Supabase SQL-Editor ausführen (nach profiles-sportarten.sql), mehrfach ausführbar.

create or replace function public.profiles_reviewer_primary_sport()
returns trigger
language plpgsql
as $$
begin
  if new.role = 'reviewer' and coalesce(array_length(new.reviewer_sports, 1), 0) > 0 then
    if new.primary_sport is null or not (new.primary_sport = any(new.reviewer_sports)) then
      new.primary_sport := new.reviewer_sports[1];
    end if;
    new.unlocked_sports := (
      select array_agg(distinct s)
      from unnest(coalesce(new.unlocked_sports, '{}') || new.reviewer_sports) as s
    );
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_reviewer_primary_sport on public.profiles;
create trigger profiles_reviewer_primary_sport
  before insert or update on public.profiles
  for each row execute function public.profiles_reviewer_primary_sport();

-- Bestehende Reviewer einmalig angleichen (löst den Trigger aus)
update public.profiles
set reviewer_sports = reviewer_sports
where role = 'reviewer' and coalesce(array_length(reviewer_sports, 1), 0) > 0;
