// KI-Auslese von Spielplänen (Text, Foto, Screenshot, PDF) für den Kalender-Import.
// Nur für angemeldete Konten. Braucht die Vercel-Umgebungsvariable ANTHROPIC_API_KEY.
// Es wird nichts gespeichert; Text/Bild gehen nur zur Auslese an den KI-Dienst.
const SUPABASE_URL = 'https://vgfboblfpulgvqiotlog.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZnZmJvYmxmcHVsZ3ZxaW90bG9nIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NTU5NjcsImV4cCI6MjA5NzQzMTk2N30.MPukjA0GXbBH3KVfUCeD6wuK1MuDUjsJbeykfTc5Vyg';
const MODEL = 'claude-haiku-5-5';
const MIMES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf'];
const hits = new Map(); // einfache Begrenzung pro Konto (best effort, pro Server-Instanz)

const PROMPT = 'Lies aus dem Spielplan alle Spiele und Turniere der Mannschaft. Antworte NUR mit JSON in der Form {"games":[{"date":"TT.MM.JJJJ","time":"HH:MM","home":"","away":"","venue":"","comp":"","kind":"Spiel"|"Turnier","id":""}]}. '
  + 'Bei Turnieren steht der Turniername in "home", "away" leer. Fehlende Angaben als leeren Text. Erfinde nichts. Kein Text außerhalb des JSON.';

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Nur POST erlaubt.' });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(503).json({ error: 'Die KI-Auslese ist noch nicht eingerichtet.' });
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Bitte anmelden.' });
  let user;
  try {
    const r = await fetch(SUPABASE_URL + '/auth/v1/user', { headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token } });
    if (!r.ok) return res.status(401).json({ error: 'Bitte erneut anmelden.' });
    user = await r.json();
  } catch (e) { return res.status(502).json({ error: 'Anmeldung konnte nicht geprüft werden.' }); }
  const now = Date.now(), list = (hits.get(user.id) || []).filter(t => now - t < 3600e3);
  if (list.length >= 20) return res.status(429).json({ error: 'Zu viele Anfragen. Bitte in einer Stunde erneut versuchen.' });
  list.push(now); hits.set(user.id, list);

  let body = req.body; if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};
  let content;
  if (typeof body.text === 'string' && body.text.trim()) {
    content = [{ type: 'text', text: PROMPT + '\n\nSpielplan:\n' + body.text.slice(0, 20000) }];
  } else if (typeof body.data === 'string' && MIMES.includes(body.mime)) {
    if (body.data.length > 4.4e6) return res.status(413).json({ error: 'Die Datei ist zu groß.' });
    const block = body.mime === 'application/pdf'
      ? { type: 'document', source: { type: 'base64', media_type: body.mime, data: body.data } }
      : { type: 'image', source: { type: 'base64', media_type: body.mime, data: body.data } };
    content = [block, { type: 'text', text: PROMPT }];
  } else return res.status(400).json({ error: 'Kein Text oder Bild übergeben.' });

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 4000, messages: [{ role: 'user', content }] })
    });
    if (!r.ok) return res.status(502).json({ error: 'Der KI-Dienst hat nicht geantwortet (' + r.status + ').' });
    const j = await r.json();
    const txt = ((j.content || []).find(c => c.type === 'text') || {}).text || '';
    const m = /\{[\s\S]*\}/.exec(txt);
    const out = m ? JSON.parse(m[0]) : { games: [] };
    const games = (Array.isArray(out.games) ? out.games : []).slice(0, 200).map(g => ({
      date: String(g.date || ''), time: String(g.time || ''), home: String(g.home || '').slice(0, 120), away: String(g.away || '').slice(0, 120),
      venue: String(g.venue || '').slice(0, 160), comp: String(g.comp || '').slice(0, 120), kind: g.kind === 'Turnier' ? 'Turnier' : 'Spiel', id: String(g.id || '').slice(0, 40)
    }));
    return res.status(200).json({ games });
  } catch (e) { return res.status(502).json({ error: 'Die Auslese hat nicht geklappt.' }); }
};
