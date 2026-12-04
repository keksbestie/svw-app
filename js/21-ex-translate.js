// ══════════════════════════════════════════════════════════════════
// MODUL: ÜBUNGEN ÜBERSETZEN
// ══════════════════════════════════════════════════════════════════
// Anzeige: Name, Beschreibung und Material einer Übung erscheinen in der gewählten Sprache,
// wenn in der Tabelle exercise_translations eine passende Übersetzung liegt (source_hash = Hash
// des deutschen Originals). Tags und Material-Wörter kommen aus den Sprachdateien (tag.*, mat.*).
// Automatik: Ist ein Admin angemeldet, übersetzt die App fehlende/veraltete Übungen im Hintergrund
// mit dem kostenlosen Dienst MyMemory (kein Schlüssel) und speichert sie in der Tabelle.
// ══════════════════════════════════════════════════════════════════
const EX_TR_LANGS = ['en', 'es', 'fr', 'tr'];
const EX_TR = {};          // lang -> { exerciseId -> {name, description, material, source_hash} }
let _exTrLoading = {};
let _exTrTableMissing = false;

function exHash(e) {
  const s = [e.name || '', e.desc || e.description || '', e.material || ''].join('\u0001');
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return String(h >>> 0);
}
function _exTr(e) {
  if (typeof currentLang === 'undefined' || currentLang === 'de') return null;
  const t = (EX_TR[currentLang] || {})[e.id];
  return t && t.source_hash === exHash(e) ? t : null;
}
function exName(e) { const t = _exTr(e); return (t && t.name) || e.name; }
function exDesc(e) { const t = _exTr(e); return (t && t.description) || e.desc; }
function exMaterial(e) {
  const t = _exTr(e);
  if (t && t.material != null && t.material !== '') return t.material;
  const m = e.material || '';
  if (typeof currentLang === 'undefined' || currentLang === 'de' || !m) return m;
  // Wörter der Materialliste (Bälle, Hütchen …) aus der Sprachdatei übersetzen
  return m.replace(/[A-Za-zÄÖÜäöüß]+/g, w => i18nText('mat.' + w, w));
}
function tagLabel(t) {
  if (typeof currentLang === 'undefined' || currentLang === 'de') return t;
  return i18nText('tag.' + String(t).toUpperCase(), t);
}

async function loadExTranslations(lang) {
  if (!lang || lang === 'de' || typeof _supabase === 'undefined' || !_supabase || _exTrTableMissing) return;
  if (_exTrLoading[lang]) return;
  _exTrLoading[lang] = true;
  try {
    const { data, error } = await _supabase.from('exercise_translations')
      .select('exercise_id,name,description,material,source_hash').eq('lang', lang);
    if (error) { if (/exercise_translations/.test(error.message || '')) _exTrTableMissing = true; return; }
    const m = {};
    (data || []).forEach(r => { m[r.exercise_id] = r; });
    EX_TR[lang] = m;
    if (currentLang === lang && typeof rerenderDynamicTexts === 'function') rerenderDynamicTexts();
  } catch (e) { /* offline: Deutsch bleibt */ }
  finally { _exTrLoading[lang] = false; }
}

// ── Automatische Übersetzung (nur Admin) ──
const MYMEMORY_URL = 'https://api.mymemory.translated.net/get';
let _exTrBusy = false, _exTrQuotaHit = false;
function _chunkText(text, max) {
  const parts = [];
  let rest = String(text);
  while (rest.length > max) {
    let cut = Math.max(rest.lastIndexOf('. ', max), rest.lastIndexOf('\n', max));
    if (cut < max * 0.4) cut = rest.lastIndexOf(' ', max);
    if (cut <= 0) cut = max;
    parts.push(rest.slice(0, cut + 1));
    rest = rest.slice(cut + 1);
  }
  if (rest) parts.push(rest);
  return parts;
}
async function _mmTranslate(text, lang) {
  if (!text || !String(text).trim()) return '';
  const out = [];
  for (const part of _chunkText(text, 450)) {
    const r = await fetch(MYMEMORY_URL + '?q=' + encodeURIComponent(part) + '&langpair=de|' + lang);
    if (!r.ok) throw new Error('mm ' + r.status);
    const j = await r.json();
    const t = j && j.responseData && j.responseData.translatedText;
    if (!t || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(t) || j.responseStatus == 429) { _exTrQuotaHit = true; throw new Error('quota'); }
    out.push(t);
  }
  return out.join('');
}
// Übersetzt bis zu `limit` fehlende/veraltete Übungen (alle Sprachen). Aufruf im Hintergrund.
async function autoTranslateExercises(limit) {
  if (!IS_ADMIN || _exTrBusy || _exTrQuotaHit || _exTrTableMissing || !navigator.onLine) return;
  _exTrBusy = true;
  try {
    for (const lang of EX_TR_LANGS) if (!EX_TR[lang]) await loadExTranslations(lang);
    if (_exTrTableMissing) return;
    let done = 0;
    for (const e of exercises) {
      if (e.status && e.status !== 'approved') continue;
      const h = exHash(e);
      for (const lang of EX_TR_LANGS) {
        if (done >= (limit || 3)) return;
        const cur = (EX_TR[lang] || {})[e.id];
        if (cur && cur.source_hash === h) continue;
        const row = { exercise_id: e.id, lang, source_hash: h, updated_at: new Date().toISOString(),
          name: await _mmTranslate(e.name, lang), description: await _mmTranslate(e.desc || '', lang), material: null };
        const { error } = await _supabase.from('exercise_translations').upsert(row, { onConflict: 'exercise_id,lang' });
        if (error) { if (/exercise_translations/.test(error.message || '')) _exTrTableMissing = true; return; }
        (EX_TR[lang] = EX_TR[lang] || {})[e.id] = row;
        done++;
      }
    }
  } catch (e) { /* Limit erreicht oder offline: nächster Versuch später */ }
  finally { _exTrBusy = false; if (currentLang !== 'de' && typeof rerenderDynamicTexts === 'function') rerenderDynamicTexts(); }
}
setInterval(() => { if (!document.hidden && typeof IS_ADMIN !== 'undefined' && IS_ADMIN) autoTranslateExercises(3); }, 90000);
