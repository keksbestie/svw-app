// /kalender/<geheimer-schlüssel>.ics – persönlicher Kalender-Abo-Feed eines Spielers (freiwillig, abschaltbar).
// Daten kommen nur über die Datenbankfunktion player_ics_feed (docs/sql/termine-kalender-abo.sql).
const L = require('./_lib');

const KIND = { training: 'Training', spiel: 'Spiel', turnier: 'Turnier', sonstiges: 'Termin' };
const ANSWER = { yes: 'Zusage', no: 'Absage', maybe: 'Vielleicht' };

function icsEsc(s) { return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
// Zeilen höchstens 75 Zeichen, Fortsetzung mit Leerzeichen (RFC 5545)
function fold(line) { const out = []; let s = line; while (s.length > 74) { out.push(s.slice(0, 74)); s = ' ' + s.slice(74); } out.push(s); return out.join('\r\n'); }
function ymd(d) { return String(d).replace(/-/g, ''); }
function hms(t) { return String(t).slice(0, 5).replace(':', '') + '00'; }
function addMin(day, t, min) {
  const d = new Date(day + 'T' + String(t).slice(0, 5) + ':00Z'); d.setUTCMinutes(d.getUTCMinutes() + min);
  return d.toISOString().slice(0, 10).replace(/-/g, '') + 'T' + d.toISOString().slice(11, 16).replace(':', '') + '00';
}

function buildIcs(feed) {
  const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AssistCoach//Termine//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:AssistCoach Termine', 'X-WR-TIMEZONE:Europe/Berlin', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'];
  (feed.events || []).forEach(e => {
    const desc = [];
    if (e.meet_time) desc.push('Treffen: ' + String(e.meet_time).slice(0, 5) + ' Uhr');
    if (e.note) desc.push(e.note);
    if (feed.trainer) desc.push('Zusagen: ' + (e.yes || 0) + ', Absagen: ' + (e.no || 0) + ', Vielleicht: ' + (e.maybe || 0));
    else desc.push('Deine Antwort: ' + (ANSWER[e.my_status] || 'noch offen'));
    lines.push('BEGIN:VEVENT', 'UID:' + e.id + '@assistcoach', 'DTSTAMP:' + now);
    if (e.start_time) {
      lines.push('DTSTART:' + ymd(e.day) + 'T' + hms(e.start_time));
      lines.push('DTEND:' + (e.end_time ? ymd(e.day) + 'T' + hms(e.end_time) : addMin(e.day, e.start_time, 90)));
    } else {
      const n = new Date(e.day + 'T00:00:00Z'); n.setUTCDate(n.getUTCDate() + 1);
      lines.push('DTSTART;VALUE=DATE:' + ymd(e.day), 'DTEND;VALUE=DATE:' + n.toISOString().slice(0, 10).replace(/-/g, ''));
    }
    lines.push('SUMMARY:' + icsEsc((KIND[e.kind] && e.title.indexOf(KIND[e.kind]) !== 0 ? KIND[e.kind] + ': ' : '') + e.title));
    if (e.location) lines.push('LOCATION:' + icsEsc(e.location));
    lines.push('DESCRIPTION:' + icsEsc(desc.join('\n')));
    if (!feed.trainer && e.my_status === 'no') lines.push('TRANSP:TRANSPARENT');
    lines.push('END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

module.exports = async (req, res) => {
  const tok = String((req.query && req.query.tok) || '').replace(/\.ics$/i, '');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (!/^t?[a-f0-9]{32,64}$/i.test(tok)) { L.send(res, 404, 'text/plain; charset=utf-8', 'Nicht gefunden', 'no-store'); return; }
  try {
    const r = await fetch(L.SUPABASE_URL + '/rest/v1/rpc/' + (tok[0] === 't' ? 'trainer_ics_feed' : 'player_ics_feed'), {
      method: 'POST',
      headers: { apikey: L.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + L.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_ics: tok })
    });
    const feed = r.ok ? await r.json() : null;
    if (!feed) { L.send(res, 404, 'text/plain; charset=utf-8', 'Nicht gefunden', 'no-store'); return; }
    L.send(res, 200, 'text/calendar; charset=utf-8', buildIcs(feed), 'private, max-age=300');
  } catch (e) { L.send(res, 502, 'text/plain; charset=utf-8', 'Kalender gerade nicht erreichbar', 'no-store'); }
};
module.exports.buildIcs = buildIcs;
