-- Übungen mit LEERER Sportart (der Wert ist leer, nicht „fussball“). Die App behandelt sie wie Fußball.
-- TEIL 1 ist nur zum Ansehen. TEIL 2 ändert Daten und wird erst ausgeführt, wenn du „ja“ gesagt hast.

-- TEIL 1 (nur Lesen): Wie liegen die Übungen ohne Sportart auf die Abschnitte verteilt? (0 Open Field, 1 Warm Up, 2 Hinführung, 3 Hauptteil, 4 Abschlussspiel, 5 Sondertraining)
select e.section as abschnitt, e.status, count(*) as anzahl
from public.exercises e
where e.sport is null or e.sport = ''
group by 1, 2
order by 1, 2;

-- Die Übungen einzeln, nach Abschnitt sortiert
select e.id, e.name, e.section as abschnitt, e.status, to_jsonb(e) ->> 'updated_at' as zuletzt_geaendert
from public.exercises e
where e.sport is null or e.sport = ''
order by e.status, e.section, e.name;

-- TEIL 2 (ändert Daten, nur auf „ja“): setzt die Sportart sauber auf „fussball“. Abschnitte und alles andere bleiben unberührt.
-- update public.exercises set sport = 'fussball' where sport is null or sport = '';
