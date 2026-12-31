-- KONTROLLE: Sind Fußball-Übungen wirklich aus „Open Field“ ins „Warm Up“ gerutscht? (nur Lesen, ändert nichts)
-- Im Supabase-Dashboard unter „SQL Editor“ nacheinander ausführen und die Ergebnisse (Screenshot) schicken.
-- Abschnitte: 0 = Open Field, 1 = Warm Up, 2 = Hinführung, 3 = Hauptteil, 4 = Abschlussspiel, 5 = Sondertraining

-- 1) Wie viele Übungen liegen je Sportart und Abschnitt? (Fußball sollte Einträge in Abschnitt 0 haben)
select coalesce(nullif(sport, ''), '(leer = Fußball)') as sportart, section as abschnitt, count(*) as anzahl
from public.exercises
where status in ('approved', 'review', 'pending')
group by 1, 2
order by 1, 2;

-- 2) Fußball-Übungen im Warm Up, zuletzt geändert zuerst (hier siehst du, was zuletzt verschoben wurde)
select e.id, e.name, e.section as abschnitt,
       to_jsonb(e) ->> 'updated_at' as zuletzt_geaendert,
       to_jsonb(e) ->> 'created_at' as erstellt
from public.exercises e
where coalesce(nullif(e.sport, ''), 'fussball') = 'fussball' and e.status = 'approved' and e.section = 1
order by 4 desc nulls last, 5 desc nulls last;
