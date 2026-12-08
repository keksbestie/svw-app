# Belegungsplan – Konzept (Entwurf)

**Wo:** Neuer Bereich im Vereins-Tab ("Belegungsplan"), eigenes Modul `js/20-belegung.js`. Spätere Bereiche (z. B. Leistungsdiagnostik) hängen sich als weitere Kacheln im Vereinsbereich an.

## Datenmodell (Supabase)
- `club_venues` (Anlage): id, club_id, art (`outdoor` Platz | `indoor` Halle), name/Nummer, sortierung, aktiv
- `club_venue_parts` (Teilflächen): id, venue_id, name (z. B. "2 A"), position. Teilungsart je Anlage: ganz / Hälften (2) / Viertel (4); jede Teilfläche frei benennbar.
- `club_bookings` (Zeitfenster): id, club_id, art (`training` | `spiel` | `sonstiges`), team (aus Kader/Team), titel, start, ende, wiederholung (wöchentlich bis Datum), spielform (`11er` | `9er` | `7er` | `spielfest` | `5er_twin` | `7er_twin` | `9er_twin`, nur bei Spiel), anstoss (optional), notiz
- `club_booking_parts`: booking_id, part_id → welche Teilflächen belegt sind (Viertel = 1, Hälfte = 2, ganz = 4 Teile)

## Ansicht
- Tag- und Wochenansicht, Spalten = Plätze/Teilflächen, Zeilen = Uhrzeit. Farben: Training grün, Spiel orange, Twin blau, Spielfest lila.
- Umschalter Outdoor (Plätze) / Indoor (Hallen). Filter nach Team.
- Zeitfenster anlegen im Seitenfenster (Querformat) bzw. Bottom-Sheet (Hochformat): Art, Spielform, Team, Datum, Von–Bis, Platz, Anteil (¼ / ½ / ganz), Wiederholen.
- Spielform schlägt Platzanteil vor (11er = ganz, 9er = ½, 7er = ¼, Twins = 2 Felder je Anteil, Spielfest = ganzer Platz).

## Überschneidungen
- Sobald sich zwei Zeitfenster in derselben Teilfläche überlappen, wird das rot markiert und beim Speichern gewarnt ("trotzdem speichern" oder anderen Teil wählen). Nicht hart gesperrt, weil Vereine manchmal bewusst doppelt belegen.

## Rechte
- Vereins-Leitung (`club_admin`): Plätze, Teilungen und Zeitfenster anlegen, ändern, löschen.
- Vereinstrainer: Plan ansehen; eigene Team-Zeitfenster anlegen/ändern (offen: nur ansehen oder auch eintragen?).
- Mitglieder anderer Vereine: kein Zugriff (RLS über `club_id` wie bei `clubs`).

## Offene Fragen an Niklas
1. Dürfen Trainer ihre Zeiten selbst eintragen, oder nur die Leitung?
2. Überschneidung nur warnen (Vorschlag) oder verbieten?
3. Wiederkehrende Termine (jede Woche) von Anfang an dabei?
4. Sollen Spiele später mit fussball.de-Ansetzungen verknüpft werden (Spiel anlegen = Platzbuchung)?
