-- PROTOKOLL AUSWERTEN (nur Lesen): Welche Übungen haben ihren Abschnitt geändert, wann und von wo nach wo?
-- Setzt voraus, dass uebungen-abschnitt-schutz.sql ausgeführt wurde. Abschnitte: 0 Open Field, 1 Warm Up, 2 Hinführung,
-- 3 Hauptteil, 4 Abschlussspiel, 5 Sondertraining. Bitte beide Ergebnisse als Screenshot schicken.

-- 1) Alle Änderungen, neueste zuerst
select l.changed_at as zeitpunkt, l.name, l.sport as sportart, l.old_section as von, l.new_section as nach, l.changed_by as geaendert_von
from public.exercise_section_log l
order by l.changed_at desc
limit 200;

-- 2) Zusammenfassung: wie oft wurde von wo nach wo verschoben?
select coalesce(nullif(sport, ''), 'fussball') as sportart, old_section as von, new_section as nach, count(*) as anzahl,
       min(changed_at) as erste, max(changed_at) as letzte
from public.exercise_section_log
group by 1, 2, 3
order by anzahl desc;
