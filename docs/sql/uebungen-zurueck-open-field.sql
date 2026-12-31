-- Nur ausführen, wenn du diese Fußball-Übungen wirklich zurück in „Open Field“ haben willst.
-- Lösche vorher die Zeilen (Namen) der Übungen, die im Warm Up bleiben sollen.
-- Ändert nur den Abschnitt (0 = Open Field) und sonst nichts.

update public.exercises
set section = 0
where id::text in (
  'b63a19ba-a826-4ccc-b6b6-ff8004422c86', -- Fangspiel „Weißer Hai“
  'e6b15919-0d81-4999-82c7-2741f8f09a13', -- Pac-Man
  'b1dbb752-22c5-4f7e-a7d3-b9208b835d8b', -- Fangen m. Ball
  '19dc60de-d8ae-4c79-bafe-da6df7c1e2c3', -- Ballraub
  'f3ef565d-cf88-4eb2-a919-93d320cd4f16', -- Schatzjäger (Fangspiel mit Ball)
  '8bfaf018-47f8-45bf-a20f-3f5bb30e1096', -- Achten dribbeln
  'f55eadcf-5cd9-490c-b945-818b424832c4'  -- Ballgeschicklichkeit mit Lauf-ABC
)
and coalesce(nullif(sport, ''), 'fussball') = 'fussball' and section = 1;
