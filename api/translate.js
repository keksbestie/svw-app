// POST /api/translate – übersetzt deutsche Übungstexte automatisch und speichert sie in Supabase.
// Nur für angemeldete Admins. Der DeepL-Schlüssel steht ausschließlich in Vercel (Umgebungsvariable
// DEEPL_API_KEY), nie im Browser oder im Repository.
// Body: { texts: ["…"], langs: ["en","es","fr","tr"] }   Antwort: { translated, skipped, chars } (chars = an DeepL gesendete Zeichen)
// GET /api/translate – Zeichenverbrauch des DeepL-Kontos: { used, limit } (nur Admins)
const crypto = require('crypto');
const L = require('./_lib');

const LANGS = { en: 'EN-GB', es: 'ES', fr: 'FR', tr: 'TR' };
const MAX_TEXTS = 60, MAX_LEN = 4000, MAX_CHARS = 40000;

const norm = t => String(t).replace(/\s+/g, ' ').trim();
const hash = t => crypto.createHash('sha256').update(t).digest('hex');
const hasLetters = t => /[A-Za-zÄÖÜäöüß]{2}/.test(t);

function json(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let s = '';
  for await (const c of req) { s += c; if (s.length > 400000) throw new Error('zu gross'); }
  return JSON.parse(s || '{}');
}

// Prüft mit der Anmeldung des Aufrufers, ob er Admin ist (Supabase entscheidet, nicht der Browser).
async function isAdmin(token) {
  const h = { apikey: L.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token };
  const u = await fetch(L.SUPABASE_URL + '/auth/v1/user', { headers: h });
  if (!u.ok) return false;
  const user = await u.json();
  if (!user || !user.id) return false;
  const p = await fetch(L.SUPABASE_URL + '/rest/v1/profiles?select=role&id=eq.' + encodeURIComponent(user.id), { headers: h });
  if (!p.ok) return false;
  const rows = await p.json();
  return !!(rows && rows[0] && rows[0].role === 'admin');
}

async function deepl(key, texts, lang) {
  const host = key.endsWith(':fx') ? 'api-free.deepl.com' : 'api.deepl.com';
  const r = await fetch('https://' + host + '/v2/translate', {
    method: 'POST',
    headers: { Authorization: 'DeepL-Auth-Key ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: texts, source_lang: 'DE', target_lang: LANGS[lang], preserve_formatting: true })
  });
  if (r.status === 456) { const e = new Error('quota'); e.code = 'quota'; throw e; }
  if (!r.ok) { const e = new Error('deepl ' + r.status); e.code = 'deepl'; throw e; }
  const j = await r.json();
  if (!j.translations || j.translations.length !== texts.length) throw new Error('deepl antwort');
  return j.translations.map(t => t.text);
}

// Texte in Grossbuchstaben (z. B. Tags) bleiben in Grossbuchstaben
function keepCase(src, tr, lang) {
  const isUpper = src === src.toUpperCase() && src !== src.toLowerCase();
  return isUpper ? tr.toLocaleUpperCase(lang === 'tr' ? 'tr' : undefined) : tr;
}

// Verbrauch des DeepL-Kontos (Zeichen im aktuellen Zeitraum und Grenze). Kostet kein Kontingent.
async function deeplUsage(key) {
  const host = key.endsWith(':fx') ? 'api-free.deepl.com' : 'api.deepl.com';
  const r = await fetch('https://' + host + '/v2/usage', { headers: { Authorization: 'DeepL-Auth-Key ' + key } });
  if (!r.ok) { const e = new Error('deepl ' + r.status); e.code = 'deepl'; throw e; }
  const j = await r.json();
  return { used: Number(j.character_count) || 0, limit: Number(j.character_limit) || 0 };
}

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST' && req.method !== 'GET') return json(res, 405, { error: 'method' });
    const key = process.env.DEEPL_API_KEY;
    if (!key) return json(res, 503, { error: 'no_key' });
    const auth = String(req.headers.authorization || '');
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    if (!token) return json(res, 401, { error: 'login' });
    if (!(await isAdmin(token))) return json(res, 403, { error: 'admin' });
    if (req.method === 'GET') return json(res, 200, await deeplUsage(key));

    const body = await readBody(req);
    const langs = (Array.isArray(body.langs) ? body.langs : []).filter(l => LANGS[l]);
    const seen = new Map(); // norm -> Originaltext (mit Zeilenumbrüchen)
    (Array.isArray(body.texts) ? body.texts : []).forEach(t => {
      if (typeof t !== 'string') return;
      const n = norm(t);
      if (n.length < 2 || n.length > MAX_LEN || !hasLetters(n) || seen.has(n)) return;
      seen.set(n, t.trim());
    });
    if (!langs.length || !seen.size) return json(res, 200, { translated: 0, skipped: 0 });
    if (seen.size > MAX_TEXTS) return json(res, 400, { error: 'zu viele Texte' });
    let chars = 0; seen.forEach(t => { chars += t.length * langs.length; });
    if (chars > MAX_CHARS) return json(res, 400, { error: 'zu viel Text' });

    const h = { apikey: L.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
    let translated = 0, skipped = 0, sent = 0;
    for (const lang of langs) {
      // Bereits übersetzte Texte nicht noch einmal an DeepL schicken (spart das Gratis-Kontingent)
      const hashes = [...seen.keys()].map(hash);
      const q = L.SUPABASE_URL + '/rest/v1/content_translations?select=src_hash&lang=eq.' + lang +
        '&src_hash=in.(' + hashes.join(',') + ')';
      const ex = await fetch(q, { headers: h });
      if (!ex.ok) throw new Error('supabase lesen ' + ex.status);
      const have = new Set((await ex.json()).map(r => r.src_hash));
      const todo = [...seen.entries()].filter(([n]) => !have.has(hash(n)));
      skipped += seen.size - todo.length;
      if (!todo.length) continue;
      todo.forEach(([, orig]) => { sent += orig.length; });
      const out = await deepl(key, todo.map(([, orig]) => orig), lang);
      const rows = todo.map(([n], i) => ({ src_hash: hash(n), lang, src: n, tr: keepCase(n, out[i], lang) }));
      const w = await fetch(L.SUPABASE_URL + '/rest/v1/content_translations?on_conflict=src_hash,lang', {
        method: 'POST', headers: Object.assign({ Prefer: 'resolution=merge-duplicates,return=minimal' }, h), body: JSON.stringify(rows)
      });
      if (!w.ok) throw new Error('supabase schreiben ' + w.status);
      translated += rows.length;
    }
    json(res, 200, { translated, skipped, chars: sent });
  } catch (e) {
    json(res, e.code === 'quota' ? 429 : 502, { error: e.code || 'fehler' });
  }
};
