-- Volleyball hat keinen Abschnitt "Open Field" (0): vorhandene Volleyball-Übungen aus Open Field wandern ins Warm Up (1).
-- Die App zeigt sie auch ohne dieses SQL schon im Warm Up; das SQL macht es in der Datenbank dauerhaft. Gefahrlos mehrfach ausführbar.
update public.exercises set section = 1 where sport = 'volleyball' and section = 0;
