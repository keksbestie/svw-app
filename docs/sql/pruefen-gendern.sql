-- PRÜFEN: ändert nichts.
-- 1) Wie viele Texte würden noch geändert? Sollte 0 und 0 sein.
select 'exercises' as tabelle, count(*) as noch_offen from public.exercises where public.gender_de(description) is distinct from description
union all
select 'section_descs', count(*) from public.section_descs where public.gender_de(description) is distinct from description;

-- 2) Wie viele Texte wurden durch die Änderung tatsächlich anders (Vergleich mit der Sicherung)?
select count(*) as geaendert from public.exercises e join public.exercises_backup_gendern b on b.id = e.id where e.description is distinct from b.description;

-- 3) Stichprobe: 15 geänderte Übungen, vorher/nachher
select e.name, left(b.description, 140) as vorher, left(e.description, 140) as nachher
from public.exercises e join public.exercises_backup_gendern b on b.id = e.id
where e.description is distinct from b.description
order by e.name limit 15;
