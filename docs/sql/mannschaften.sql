-- Mannschaften: Stufe und Trainerzugänge gehören zur Mannschaft (= bisheriger Vereins-Platz), nicht zum Trainer.
-- Im Supabase SQL-Editor einmal ausführen. Läuft mehrfach ohne Schaden. Setzt club-slot-tier.sql voraus.
--
-- Trainerzugänge pro Mannschaft: Basic + 1, Advanced 2 (Pro später 4).
-- Vereinsadmin sieht alle Mannschaften seines Vereins, aber KEINE Spieler (dafür gibt es hier bewusst keine Admin-Regel).

alter table public.club_slots add column if not exists name text;
alter table public.club_slots add column if not exists age_group text;
alter table public.club_slots add column if not exists second_user_id uuid references auth.users(id) on delete set null;
alter table public.club_slots add column if not exists second_token text not null default gen_random_uuid()::text;
alter table public.players add column if not exists slot_id uuid references public.club_slots(id) on delete set null;

-- Server-Regel: zweiter Trainer nur bei Advanced (Basic + hat genau einen Zugang).
create or replace function public.club_slots_check_trainers() returns trigger language plpgsql as $$
begin
  if new.second_user_id is not null and coalesce(new.tier, 'basic_plus') <> 'advanced' then
    raise exception 'Ein zweiter Trainerzugang ist erst ab Advanced möglich.';
  end if;
  if new.second_user_id is not null and new.second_user_id = new.user_id then
    raise exception 'Derselbe Trainer kann nicht zweimal in einer Mannschaft sein.';
  end if;
  return new;
end $$;
drop trigger if exists club_slots_check_trainers on public.club_slots;
create trigger club_slots_check_trainers before insert or update on public.club_slots
  for each row execute function public.club_slots_check_trainers();

-- Hilfsfunktion: Mannschaften, in denen der angemeldete Nutzer Trainer ist (ohne Rechte-Schleife).
create or replace function public.my_slot_ids() returns setof uuid language sql stable security definer set search_path = public as $$
  select id from public.club_slots where user_id = auth.uid() or second_user_id = auth.uid();
$$;

-- Trainer einer Mannschaft sehen und pflegen deren Spieler (beide Trainer, nicht der Vereinsadmin).
drop policy if exists "players team trainers select" on public.players;
create policy "players team trainers select" on public.players for select using (slot_id in (select public.my_slot_ids()));
drop policy if exists "players team trainers update" on public.players;
create policy "players team trainers update" on public.players for update
  using (slot_id in (select public.my_slot_ids())) with check (slot_id in (select public.my_slot_ids()));
drop policy if exists "players team trainers insert" on public.players;
create policy "players team trainers insert" on public.players for insert with check (slot_id in (select public.my_slot_ids()));
drop policy if exists "players team trainers delete" on public.players;
create policy "players team trainers delete" on public.players for delete using (slot_id in (select public.my_slot_ids()));

-- Spieler in eine andere Mannschaft desselben Vereins verschieben. Danach sieht nur noch die Ziel-Mannschaft den Spieler.
-- Läuft serverseitig, damit niemand fremde Spieler oder Mannschaften anderer Vereine erreicht.
drop function if exists public.move_player(uuid, uuid);  -- ältere Fassung (players.id ist Text, keine uuid)
create or replace function public.move_player(p_player text, p_slot uuid) returns void language plpgsql security definer set search_path = public as $$
declare src record; dst record; allowed boolean;
begin
  select * into dst from public.club_slots where id = p_slot;
  if dst.id is null then raise exception 'Mannschaft nicht gefunden.'; end if;
  if dst.user_id is null then raise exception 'Die Ziel-Mannschaft hat noch keinen Trainer.'; end if;
  select * into src from public.players where id = p_player;
  if src.id is null then raise exception 'Spieler nicht gefunden.'; end if;
  select exists (
    select 1 from public.club_slots s
    where s.club_id = dst.club_id and (s.user_id = auth.uid() or s.second_user_id = auth.uid())
      and (src.owner_id = auth.uid() or src.slot_id = s.id)
  ) into allowed;
  if not allowed then raise exception 'Keine Berechtigung.'; end if;
  update public.players set slot_id = dst.id, owner_id = dst.user_id where id = p_player;
end $$;
grant execute on function public.move_player(text, uuid) to authenticated;
