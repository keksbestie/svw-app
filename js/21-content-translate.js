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
  let translated = 0, chars = 0;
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
          return { translated, chars, error: e.error || String(r.status) };
        }
        const rj = await r.json();
        translated += rj.translated || 0; chars += rj.chars || 0;
      }
    }
    for (const l of CT_LANGS) await ctLoad(l, true);
    return { translated, chars };
  } catch (e) {
    return { translated, chars, error: 'netz' };
  } finally { _ctSyncing = false; }
}

// Nach dem Laden der Übungen (Admin): im Hintergrund prüfen, ob etwas fehlt
async function ctAfterLoad() {
  if (typeof currentLang !== 'undefined' && currentLang !== 'de') ctLoad(currentLang);
  if (!(typeof IS_ADMIN !== 'undefined' && IS_ADMIN)) return;
  const r = await ctSync(false);
  if (r && r.translated && typeof showToast === 'function') showToast(r.translated + ' Übersetzungen ergänzt (' + (r.chars || 0).toLocaleString('de-DE') + ' Zeichen)');
  else if (r && r.error === 'no_key') console.info('Übersetzung: DEEPL_API_KEY fehlt in Vercel');
}

// ── Zeichenverbrauch des DeepL-Kontos (nur Admins, Karte unter Einstellungen) ──
async function ctUsage() {
  if (typeof _supabase === 'undefined' || !_supabase) return { error: 'netz' };
  const { data } = await _supabase.auth.getSession();
  const token = data && data.session && data.session.access_token;
  if (!token) return { error: 'login' };
  try {
    const r = await fetch('/api/translate', { headers: { Authorization: 'Bearer ' + token } });
    const j = await r.json().catch(() => ({}));
    return r.ok ? j : { error: j.error || String(r.status) };
  } catch (e) { return { error: 'netz' }; }
}

async function ctRenderUsage() {
  const box = document.getElementById('ctUsageBox');
  if (!box || !(typeof IS_ADMIN !== 'undefined' && IS_ADMIN)) return;
  box.textContent = 'Verbrauch wird geladen …';
  const u = await ctUsage();
  if (u.error === 'no_key') { box.textContent = 'Noch kein DeepL-Schlüssel hinterlegt (Vercel: DEEPL_API_KEY). Bis dahin bleibt die automatische Übersetzung aus.'; return; }
  if (u.error) { box.textContent = 'Verbrauch nicht abrufbar (' + u.error + ').'; return; }
  const f = n => Number(n).toLocaleString('de-DE');
  const pct = u.limit ? Math.min(100, Math.round(u.used / u.limit * 100)) : 0;
  box.innerHTML = '<div style="font-weight:800;">' + f(u.used) + ' von ' + f(u.limit) + ' Zeichen verbraucht (' + pct + ' %)</div>' +
    '<div style="height:8px;border-radius:4px;background:var(--gray);margin-top:6px;overflow:hidden;"><div style="height:100%;width:' + pct + '%;background:' + (pct >= 90 ? '#c62828' : 'var(--green, #008149)') + ';"></div></div>' +
    '<div style="margin-top:6px;">Noch ' + f(Math.max(0, u.limit - u.used)) + ' Zeichen frei.</div>';
}

async function ctSyncNow() {
  const box = document.getElementById('ctUsageBox');
  if (box) box.textContent = 'Übersetze …';
  const r = await ctSync(true);
  if (typeof showToast === 'function') {
    if (r && r.error) showToast('Übersetzung: ' + (r.error === 'no_key' ? 'DeepL-Schlüssel fehlt' : r.error === 'quota' ? 'Kontingent aufgebraucht' : r.error));
    else showToast(((r && r.translated) || 0) + ' Übersetzungen ergänzt (' + ((r && r.chars) || 0).toLocaleString('de-DE') + ' Zeichen)');
  }
  ctRenderUsage();
}
