-- Gendern der Beschreibungen (Doppelpunkt-Schreibweise): Trainer:in, Spieler:innen, Torhüter:in ...
-- Ändert NUR die Beschreibungen (Spalte description), nicht die Übungsnamen.
-- Reihenfolge: 1) Datei vorschau-gendern.sql ausführen und das Ergebnis ansehen. 2) Erst danach aendern-gendern.sql.
-- Hilfsfunktion (wird in beiden Dateien angelegt, ändert selbst nichts):
create or replace function public.gender_de(t text) returns text language plpgsql immutable as $f$
begin
  if t is null then return null; end if;
  t := regexp_replace(t, '\yFlügelspieler, Außenverteidiger und Torhüter\y', 'Flügelspieler:innen, Außenverteidiger:innen und Torhüter:innen', 'g');
  t := regexp_replace(t, '\yRichtung der (Trainer|Torhüter|Verteidiger|Anspieler|Angreifer|Passgeber|Gegner|Spieler|Flankengeber)\y(?!:)', 'Richtung der \1:innen', 'g');
  t := regexp_replace(t, '\y([Dd])es ((?:[\w-]+ )?)(Trainer|Torhüter|Verteidiger|Anspieler|Angreifer|Passgeber|Gegner|Spieler|Flankengeber)s\y(?!:)', '\1er:des \2\3:in', 'g');
  t := regexp_replace(t, '\y([Dd])er ((?:[\w-]+ )?)(Trainer|Torhüter|Verteidiger|Anspieler|Angreifer|Passgeber|Gegner|Spieler|Flankengeber)\y(?!:|n\y)', '\1ie:der \2\3:in', 'g');
  t := regexp_replace(t, '\y([Zz])um ((?:[\w-]+ )?)(Trainer|Torhüter|Verteidiger|Anspieler|Angreifer|Passgeber|Gegner|Spieler|Flankengeber)\y(?!:|n\y)', '\1ur:zum \2\3:in', 'g');
  t := regexp_replace(t, '\yvom ((?:[\w-]+ )?)(Trainer|Torhüter|Verteidiger|Anspieler|Angreifer|Passgeber|Gegner|Spieler|Flankengeber)\y(?!:|n\y)', 'von der:dem \1\2:in', 'g');
  t := regexp_replace(t, '\ydem ((?:[\w-]+ )?)(Trainer|Torhüter|Verteidiger|Anspieler|Angreifer|Passgeber|Gegner|Spieler|Flankengeber)\y(?!:|n\y)', 'der:dem \1\2:in', 'g');
  t := regexp_replace(t, '\y([Dd])en ((?:[\w-]+ )?)(Trainer|Torhüter|Verteidiger|Anspieler|Angreifer|Passgeber|Gegner|Spieler|Flankengeber)\y(?!:|n\y)', '\1ie:den \2\3:in', 'g');
  t := regexp_replace(t, '\y([Ee])inen ((?:[\w-]+ )?)(Trainer|Torhüter|Verteidiger|Anspieler|Angreifer|Passgeber|Gegner|Spieler|Flankengeber)\y(?!:|n\y)', '\1ine:n \2\3:in', 'g');
  t := regexp_replace(t, '\y([Ee])in ((?:[\w-]+ )?)(Trainer|Torhüter|Verteidiger|Anspieler|Angreifer|Passgeber|Gegner|Spieler|Flankengeber)\y(?!:|n\y)', '\1in:e \2\3:in', 'g');
  t := regexp_replace(t, '\y([Jj])eder ((?:[\w-]+ )?)(Trainer|Torhüter|Verteidiger|Anspieler|Angreifer|Passgeber|Gegner|Spieler|Flankengeber)\y(?!:|n\y)', '\1ede:r \2\3:in', 'g');
  t := regexp_replace(t, '\y(Trainer|Torhüter|Verteidiger|Anspieler|Angreifer|Passgeber|Gegner|Spieler|Flankengeber)n\y(?!:)', '\1:innen', 'g');
  t := regexp_replace(t, '\y(die|Die|alle|Alle|beide|zwei|Zwei|meisten|andere|anderen|\d) ((?:[\w-]+ )?)(Trainer|Torhüter|Verteidiger|Anspieler|Angreifer|Passgeber|Gegner|Spieler|Flankengeber)\y(?!:)', '\1 \2\3:innen', 'g');
  t := regexp_replace(t, '\y(Trainer|Torhüter|Verteidiger|Anspieler|Angreifer|Passgeber|Gegner|Spieler|Flankengeber)\y(?= (?:müssen|dürfen|sollen|können|spielen|agieren|reagieren|tauschen|wechseln|rotieren|stehen|halten|starten|binden)\y)', '\1:innen', 'g');
  t := regexp_replace(t, '\ySpieler\y(?!:)', 'Spieler:innen', 'g');
  t := regexp_replace(t, '\y(Trainer|Torhüter|Verteidiger|Anspieler|Angreifer|Passgeber|Gegner|Spieler|Flankengeber)\y(?!:)', '\1:in', 'g');
  return t;
end;
$f$;

-- ÄNDERUNG: erst nach Ansicht der Vorschau ausführen.
-- Sicherung: alte Texte bleiben in den Tabellen *_backup_gendern und lassen sich zurückspielen.
create table if not exists public.exercises_backup_gendern as select id, description from public.exercises;
create table if not exists public.section_descs_backup_gendern as select section_idx, description from public.section_descs;

update public.exercises set description = public.gender_de(description)
where public.gender_de(description) is distinct from description;

update public.section_descs set description = public.gender_de(description)
where public.gender_de(description) is distinct from description;

-- Rückgängig machen (nur falls nötig):
-- update public.exercises e set description = b.description from public.exercises_backup_gendern b where b.id = e.id;
-- update public.section_descs s set description = b.description from public.section_descs_backup_gendern b where b.section_idx = s.section_idx;
