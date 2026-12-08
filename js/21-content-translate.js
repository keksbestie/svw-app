// Übersetzungen von Übungen, Tags und Abschnittsbeschreibungen (aus der Tabelle content_translations).
// Anzeige: Der Laufzeit-Übersetzer in 01-i18n-theme.js schaut hier nach, wenn ein Text nicht in lang/*.json steht.
// Admins: fehlende Übersetzungen werden automatisch über /api/translate (DeepL) erzeugt.
const CT_MAP = {};            // Sprache -> { deutscher Text (Leerzeichen vereinheitlicht): Übersetzung }
const CT_LANGS = ['en', 'es', 'fr', 'tr'];
const CT_CACHE_KEY = l => 'ct_v1_' + l;
let _ctLoaded = {}, _ctSyncing = false, _ctSyncedAt = 0;

function ctNorm(t) { return String(t).replace(/\s+/g, ' ').trim(); }

// Übersetzung eines Textes in der aktuellen Sprache, sonst der Originaltext (z. B. für gekürzte Vorschauen)
function ctText(t) {
  if (!t || typeof currentLang === 'undefined' || currentLang === 'de') return t;
  const m = CT_MAP[currentLang];
  const r = m && m[ctNorm(t)];
  return r || t;
}

function _ctRefresh() {
  try { if (typeof dynApply === 'function') dynApply(); if (typeof rerenderDynamicTexts === 'function') rerenderDynamicTexts(); } catch (e) { /* Anzeige bleibt deutsch */ }
}

function _ctStore(lang, rows) {
  const m = {};
  (rows || []).forEach(r => { if (r && r.src && r.tr) m[r.src] = r.tr; });
  CT_MAP[lang] = m;
}

async function _ctFetch(lang) {
  const rows = [];
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await _supabase.from('content_translations').select('src,tr').eq('lang', lang).range(from, from + 999);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

// Lädt die Übersetzungen einer Sprache: erst aus dem Zwischenspeicher (sofort, auch offline), dann frisch aus der Datenbank
async function ctLoad(lang, force) {
  if (!lang || lang === 'de' || !CT_LANGS.includes(lang)) return;
  if (!CT_MAP[lang]) {
    try { const c = localStorage.getItem(CT_CACHE_KEY(lang)); if (c) _ctStore(lang, JSON.parse(c)); } catch (e) { /* ohne Zwischenspeicher weiter */ }
    if (CT_MAP[lang] && currentLang === lang) _ctRefresh();
  }
  if (!force && _ctLoaded[lang]) return;
  if (typeof _supabase === 'undefined' || !_supabase) return;
  _ctLoaded[lang] = true;
  try {
    const rows = await _ctFetch(lang);
    _ctStore(lang, rows);
    try { localStorage.setItem(CT_CACHE_KEY(lang), JSON.stringify(rows)); } catch (e) { /* voll: egal */ }
    if (currentLang === lang) _ctRefresh();
  } catch (e) { _ctLoaded[lang] = false; }
}

// Alle deutschen Texte der Übungen und Abschnittsbeschreibungen, die übersetzt werden sollen
function ctCollectTexts() {
  const set = new Set();
  const add = t => { if (typeof t === 'string' && /[A-Za-zÄÖÜäöüß]{2}/.test(t) && ctNorm(t).length >= 2) set.add(t.trim()); };
  (typeof exercises !== 'undefined' ? exercises : []).forEach(e => {
    add(e.name); add(e.desc); add(e.material);
    (e.tags || []).forEach(add);
  });
  (typeof sectionDescs !== 'undefined' ? sectionDescs : []).forEach(add);
  return [...set];
}

// Welche Texte fehlen in welcher Sprache?
function ctMissing(texts) {
  const out = [];
  texts.forEach(t => {
    const n = ctNorm(t);
    const langs = CT_LANGS.filter(l => !(CT_MAP[l] && CT_MAP[l][n]) && !(typeof DE_DICT !== 'undefined' && DE_DICT && DE_DICT[n] !== undefined));
    if (langs.length) out.push({ t, langs });
  });
  return out;
}

// Nur für Admins: fehlende Übersetzungen erzeugen lassen (höchstens alle 5 Minuten, in kleinen Paketen)
async function ctSync(force) {
  if (_ctSyncing || !(typeof IS_ADMIN !== 'undefined' && IS_ADMIN) || typeof _supabase === 'undefined' || !_supabase) return { translated: 0 };
  if (!force && Date.now() - _ctSyncedAt < 5 * 60 * 1000) return { translated: 0 };
  _ctSyncing = true; _ctSyncedAt = Date.now();
  let translated = 0;
  try {
    for (const l of CT_LANGS) { if (!CT_MAP[l]) { try { _ctStore(l, await _ctFetch(l)); } catch (e) { return { translated: 0, error: 'lesen' }; } } }
    const missing = ctMissing(ctCollectTexts());
    if (!missing.length) return { translated: 0 };
    const { data } = await _supabase.auth.getSession();
    const token = data && data.session && data.session.access_token;
    if (!token) return { translated: 0, error: 'login' };
    // gleiche Sprachen zusammen schicken
    const groups = {};
    missing.forEach(m => { const k = m.langs.join(','); (groups[k] = groups[k] || []).push(m.t); });
    for (const k of Object.keys(groups)) {
      const list = groups[k];
      for (let i = 0; i < list.length; i += 20) {
        const r = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify({ texts: list.slice(i, i + 20), langs: k.split(',') })
        });
        if (!r.ok) {
          const e = await r.json().catch(() => ({}));
          return { translated, error: e.error || String(r.status) };
        }
        translated += (await r.json()).translated || 0;
      }
    }
    for (const l of CT_LANGS) await ctLoad(l, true);
    return { translated };
  } catch (e) {
    return { translated, error: 'netz' };
  } finally { _ctSyncing = false; }
}

// Nach dem Laden der Übungen (Admin): im Hintergrund prüfen, ob etwas fehlt
async function ctAfterLoad() {
  if (typeof currentLang !== 'undefined' && currentLang !== 'de') ctLoad(currentLang);
  if (!(typeof IS_ADMIN !== 'undefined' && IS_ADMIN)) return;
  const r = await ctSync(false);
  if (r && r.translated && typeof showToast === 'function') showToast(r.translated + ' Übersetzungen ergänzt');
  else if (r && r.error === 'no_key') console.info('Übersetzung: DEEPL_API_KEY fehlt in Vercel');
}
