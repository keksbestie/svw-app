-- ZURÜCKSPIELEN: stellt die alten Beschreibungen aus der Sicherung wieder her.
-- Nur ausführen, wenn dir das Ergebnis nicht gefällt.
update public.exercises e set description = b.description
from public.exercises_backup_gendern b where b.id = e.id and e.description is distinct from b.description;

update public.section_descs s set description = b.description
from public.section_descs_backup_gendern b where b.section_idx = s.section_idx and s.description is distinct from b.description;
