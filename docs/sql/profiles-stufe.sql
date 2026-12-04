-- Stufe pro Konto: bestimmt, wie viele Übungen pro Abschnitt sichtbar sind
-- (basic 6, basic_plus 12, advanced 20, pro alle; Gäste sehen 1). Sondertraining gibt es ab advanced.
-- Ohne dieses SQL bleibt jedes angemeldete Konto bei Basic.
alter table profiles add column if not exists tier text not null default 'basic'
  check (tier in ('basic','basic_plus','advanced','pro'));

-- Nutzer dürfen ihre eigene Stufe nicht selbst ändern; im SQL-Editor und für Admins geht es weiter.
create or replace function profiles_protect_tier() returns trigger
language plpgsql security definer as $$
begin
  if new.tier is distinct from old.tier
     and auth.uid() is not null
     and not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then
    new.tier := old.tier;
  end if;
  return new;
end $$;

drop trigger if exists profiles_protect_tier on profiles;
create trigger profiles_protect_tier before update on profiles
  for each row execute function profiles_protect_tier();

-- Beispiel: ein Konto auf Basic + setzen
-- update profiles set tier = 'basic_plus' where email = 'name@example.de';
