// ══════════════════════════════════════════════════════════════════
// MODUL: SPIELPLAN-IMPORT (Spiele und Turniere in den Kalender)
// Der Trainer bringt die Ansetzungen seiner Mannschaft selbst in die App (kein automatischer Abruf von fussball.de):
//   1) Datei (CSV von fussball.de/DFBnet)  2) Text einfügen oder Foto/Screenshot/PDF (kostenlose Texterkennung im Browser)  3) Manuell
// Gespeichert wird in calendar_entries mit plan.kind = 'match' (keine neue Tabelle nötig).
// Beim erneuten Import werden Spiele verglichen: neu / geändert (verschoben) / unverändert / nicht mehr enthalten.
// Erinnerungen: Hinweis im Kalender (nächste 7 Tage) und .ics-Datei mit Alarmen für den Handy-Kalender.
// ══════════════════════════════════════════════════════════════════
let spRows = [];          // Vorschau-Zeilen {on,date,time,home,away,venue,comp,matchId,kind,src}
let spTab = 'csv';
let spRemoveMissing = false;

const _spEsc = s => (typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const _spNorm = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim();
const _spTeam = () => { try { return localStorage.getItem('ac_sp_team') || ''; } catch (e) { return ''; } };

// ── Datum und Uhrzeit erkennen ───────────────────────────────────
function spParseDate(s) {
  s = String(s || '');
  let m = /(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = /(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4}|\d{2})(?!\d)/.exec(s); if (!m) return '';
  const y = m[3].length === 2 ? '20' + m[3] : m[3];
  const d = +m[1], mo = +m[2]; if (d < 1 || d > 31 || mo < 1 || mo > 12) return '';
  return y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
}
function spParseTime(s) {
  s = String(s || '').replace(/\d{4}-\d{2}-\d{2}/g, ' ').replace(/\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4}/g, ' ');
  const m = /(?:^|[^\d])(\d{1,2}):(\d{2})(?!\d)/.exec(s) || /(?:^|[^\d])(\d{1,2})\.(\d{2})\s*(?:Uhr|h)(?![a-z])/i.exec(s);
  if (!m || +m[1] > 23 || +m[2] > 59) return '';
  return String(+m[1]).padStart(2, '0') + ':' + m[2];
}

// ── 1) CSV ───────────────────────────────────────────────────────
function spSplitCsv(text) {
  const first = (text.split(/\r?\n/).find(l => l.trim()) || '');
  const delim = [';', '\t', ','].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else if (c !== '\r') cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => String(x).trim()));
}
function spParseCsv(text) {
  text = String(text || '').replace(/^\uFEFF/, '');
  const rows = spSplitCsv(text); if (rows.length < 2) return [];
  const head = rows[0].map(_spNorm);
  const find = (...keys) => { for (const k of keys) { const i = head.findIndex(h => h === k); if (i >= 0) return i; } for (const k of keys) { const i = head.findIndex(h => h.includes(k)); if (i >= 0) return i; } return -1; };
  const ix = {
    date: find('spieldatum', 'datum', 'termin', 'spieltag'), time: find('uhrzeit', 'anstoss', 'zeit', 'beginn'),
    home: find('heim', 'mannschaft 1', 'heimmannschaft'), away: find('gast', 'mannschaft 2', 'gastmannschaft'),
    id: find('spielkennung', 'spielnummer', 'spiel nr', 'spielnr', 'spiel id', 'kennung'), comp: find('staffel', 'wettbewerb', 'liga', 'spielklasse', 'runde'),
    venue: find('spielort', 'spielstaette', 'platz', 'sportanlage', 'ort'),
  };
  if (ix.date < 0 || ix.home < 0 || ix.away < 0) return [];
  const out = [];
  rows.slice(1).forEach(r => {
    const date = spParseDate(r[ix.date]); if (!date) return;
    const time = (ix.time >= 0 ? spParseTime(r[ix.time]) : '') || spParseTime(r[ix.date]);
    out.push({ date, time, home: (r[ix.home] || '').trim(), away: (r[ix.away] || '').trim(), venue: ix.venue >= 0 ? (r[ix.venue] || '').trim() : '', comp: ix.comp >= 0 ? (r[ix.comp] || '').trim() : '', matchId: ix.id >= 0 ? (r[ix.id] || '').trim() : '', kind: 'Spiel', src: 'csv' });
  });
  return out;
}

// ── 2) Text (eingefügt von fussball.de oder aus einer Mail/Nachricht) ─────
function spParseText(text) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const blocks = []; let cur = null;
  lines.forEach(l => {
    const d = spParseDate(l);
    if (d) { cur = { date: d, lines: [l] }; blocks.push(cur); } else if (cur) cur.lines.push(l);
  });
  const out = [];
  blocks.forEach(b => {
    const time = b.lines.map(spParseTime).find(Boolean) || '';
    let comp = '', home = '', away = '', venue = '';
    const cand = [];
    b.lines.forEach((l, i) => {
      const rest = i === 0 ? l.replace(/\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4}/, '').replace(/\d{4}-\d{2}-\d{2}/, '').replace(/\d{1,2}[:.]\d{2}\s*(Uhr|h)?/, '').replace(/^[\s,\-–|]*(Mo|Di|Mi|Do|Fr|Sa|So)[a-z]*[\s,.\-–|]*/i, '').replace(/^[\s,\-–|]+|[\s,\-–|]+$/g, '') : l;
      if (!rest || /^-?\d*\s*:\s*-?\d*$/.test(rest) || /^[\d\s:.\-–|]+$/.test(rest) || /^(heim|gast|spielplan|ergebnis|details|uhr)$/i.test(rest)) return;
      if (/staffel|liga|kreis|pokal|runde|klasse|meisterschaft|turnier|freundschaft|testspiel/i.test(rest) && !comp && cand.length < 2 && !/\s[-–:]\s|\svs\.?\s/i.test(rest)) { comp = rest; return; }
      if (/^(spielort|ort|platz|sportanlage|spielst[aä]tte)\s*:/i.test(rest)) { venue = rest.replace(/^[^:]+:\s*/, ''); return; }
      cand.push(rest);
    });
    const sep = cand.find(c => /\s[-–]\s|\s:\s|\svs\.?\s/i.test(c));
    if (sep) { const p = sep.split(/\s[-–]\s|\s:\s|\svs\.?\s/i); home = (p[0] || '').trim(); away = (p.slice(1).join(' - ') || '').trim(); }
    else if (cand.length >= 2) { home = cand[0]; away = cand[1]; }
    out.push({ date: b.date, time, home, away, venue, comp, matchId: '', kind: 'Spiel', src: 'text', check: !(home && away) });
  });
  return out;
}

// ── Vergleich mit vorhandenen Terminen ───────────────────────────
function _spExisting(team) { return (typeof calEntries !== 'undefined' ? calEntries : []).filter(e => e.plan && e.plan.kind === 'match' && _spNorm(e.plan.team) === _spNorm(team) && (e.sport || 'fussball') === _curSportId()); }
function _spKey(r) { return _spNorm(r.home) + '|' + _spNorm(r.away); }
function spCompare(rows, team) {
  const ex = _spExisting(team), used = new Set();
  rows.forEach(r => {
    r.match = null; r.status = 'neu';
    const cands = ex.filter(e => !used.has(e.id) && ((r.matchId && e.plan.matchId === r.matchId) || (!r.matchId && _spKey(e.plan) === _spKey(r))));
    cands.sort((a, b) => Math.abs(new Date(a.entry_date) - new Date(r.date)) - Math.abs(new Date(b.entry_date) - new Date(r.date)));
    const hit = cands[0]; if (!hit) return;
    used.add(hit.id); r.match = hit;
    const same = hit.entry_date === r.date && (hit.plan.time || '') === (r.time || '') && (hit.plan.venue || '') === (r.venue || '');
    r.status = same ? 'gleich' : 'geaendert';
  });
  const today = new Date().toISOString().slice(0, 10);
  return ex.filter(e => !used.has(e.id) && e.entry_date >= today && (e.plan.source || '') !== 'manuell');
}
function _spTitle(r, team) {
  const t = _spNorm(team);
  if (t && _spNorm(r.home).includes(t)) return 'Heim: ' + (r.away || '?');
  if (t && _spNorm(r.away).includes(t)) return 'Auswärts: ' + (r.home || '?');
  return (r.home || '?') + ' – ' + (r.away || '?');
}

// ── Speichern ────────────────────────────────────────────────────
async function spApply(team, missingIds) {
  if (!currentUser || !_supabase) return;
  const sport = _curSportId(), now = new Date().toISOString();
  const todo = spRows.filter(r => r.on && r.date && r.status !== 'gleich');
  let n = 0, c = 0, fail = 0;
  for (const r of todo) {
    const plan = { kind: 'match', team, home: r.home, away: r.away, time: r.time || '', venue: r.venue || '', comp: r.comp || '', matchId: r.matchId || '', matchKind: r.kind || 'Spiel', source: r.src || 'csv', updatedAt: now };
    let error;
    if (r.match) {
      const old = r.match.plan || {};
      if (r.match.entry_date !== r.date || (old.time || '') !== (r.time || '')) plan.changed = { fromDate: r.match.entry_date, fromTime: old.time || '', at: now };
      else if (old.changed) plan.changed = old.changed;
      ({ error } = await _supabase.from('calendar_entries').update({ entry_date: r.date, name: _spTitle(r, team), plan, sport }).eq('id', r.match.id).eq('owner_id', currentUser.id)); c++;
    } else {
      ({ error } = await _supabase.from('calendar_entries').insert({ owner_id: currentUser.id, entry_date: r.date, name: _spTitle(r, team), sport, plan, source_plan_id: 'match:' + _spNorm(team) + ':' + (r.matchId || _spKey(r)) })); n++;
    }
    if (error) { fail++; console.warn(error); }
  }
  let del = 0;
  if (missingIds && missingIds.length) { const { error } = await _supabase.from('calendar_entries').delete().in('id', missingIds).eq('owner_id', currentUser.id); if (!error) del = missingIds.length; }
  try { localStorage.setItem('ac_sp_team', team); } catch (e) { }
  document.getElementById('spModal')?.remove();
  await loadCalendarEntries(); if (typeof paintCalendar === 'function') paintCalendar();
  showToast(fail ? 'Einige Termine konnten nicht gespeichert werden' : '✓ ' + n + ' neu, ' + c + ' aktualisiert' + (del ? ', ' + del + ' entfernt' : ''), fail ? 'err' : '');
}

// ── Fenster ──────────────────────────────────────────────────────
function openSpielplanImport() {
  if (!currentUser) { if (typeof openLoginMod === 'function') openLoginMod(); return; }
  spRows = []; spTab = 'csv'; spRemoveMissing = false;
  document.getElementById('spModal')?.remove();
  const m = document.createElement('div');
  m.id = 'spModal';
  m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
  m.onclick = ev => { if (ev.target === m) m.remove(); };
  m.innerHTML = '<div style="background:var(--surface);border-radius:16px;max-width:720px;width:100%;max-height:90vh;overflow-y:auto;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.5);">'
    + '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;"><div style="font-family:Barlow Condensed,sans-serif;font-size:24px;font-weight:900;">Spiele und Turniere eintragen</div>'
    + '<button type="button" onclick="document.getElementById(\'spModal\').remove()" aria-label="Schließen" style="background:none;border:none;font-size:20px;cursor:pointer;color:var(--text-3);">✕</button></div>'
    + '<div style="font-size:12px;color:var(--text-3);margin:4px 0 12px;line-height:1.5;">Du bringst die Ansetzungen deiner Mannschaft selbst in die App. Beim nächsten Import erkennt die App Verschiebungen und aktualisiert den Kalender.</div>'
    + '<label style="font-size:12px;font-weight:700;">Mannschaft</label><input id="spTeam" class="fc" style="width:100%;margin:4px 0 12px;" placeholder="z. B. U12 oder 1. Herren" value="' + _spEsc(_spTeam() || (typeof calTeam !== 'undefined' ? calTeam : '')) + '" oninput="spRefresh()">'
    + '<div id="spTabs" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;"></div><div id="spBody"></div><div id="spPrev"></div></div>';
  document.body.appendChild(m);
  spPaintTabs(); spPaintBody();
}
function spPaintTabs() {
  const tabs = [['csv', '📄 Datei (CSV)'], ['text', '📝 Text / Foto / PDF'], ['manuell', '✍️ Manuell']];
  document.getElementById('spTabs').innerHTML = tabs.map(([k, l]) => '<button type="button" class="' + (spTab === k ? 'bpr' : 'bsc') + '" style="padding:7px 12px;font-size:13px;" onclick="spTab=\'' + k + '\';spRows=[];spPaintTabs();spPaintBody();document.getElementById(\'spPrev\').innerHTML=\'\'">' + l + '</button>').join('');
}
function spPaintBody() {
  const b = document.getElementById('spBody'); if (!b) return;
  if (spTab === 'csv') {
    b.innerHTML = '<div style="font-size:13px;color:var(--text-2);line-height:1.6;margin-bottom:10px;">Lade auf fussball.de (bzw. im DFBnet) den Spielplan deiner Mannschaft als CSV-Datei herunter und wähle sie hier aus.</div>'
      + '<input type="file" id="spFile" accept=".csv,.txt,text/csv,text/plain" class="fc" onchange="spReadFile(this.files[0])">';
  } else if (spTab === 'text') {
    b.innerHTML = '<div style="font-size:13px;color:var(--text-2);line-height:1.6;margin-bottom:10px;">Kopiere den Spielplan-Text (z. B. von fussball.de oder aus einer Nachricht) hier hinein. Oder wähle ein Foto, einen Screenshot oder ein PDF: Die Schrift wird kostenlos direkt auf deinem Gerät erkannt. Du prüfst alles, bevor es gespeichert wird.</div>'
      + '<textarea id="spText" class="fc" rows="6" style="width:100%;font-size:13px;" placeholder="Sa, 07.03.2026 - 11:00 Uhr&#10;FC Beispiel - SV Muster"></textarea>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:center;"><button type="button" class="bpr" onclick="spReadText()">Text einlesen</button>'
      + '<label class="bsc" style="cursor:pointer;display:inline-block;padding:8px 12px;">Foto / Screenshot / PDF wählen<input type="file" id="spImg" accept="image/*,application/pdf" style="display:none;" onchange="spReadImage(this.files[0])"></label></div>'
      + '<div style="font-size:11px;color:var(--text-3);margin-top:8px;">Foto und PDF verlassen dein Gerät nicht. Beim ersten Mal wird die Texterkennung einmalig geladen (einige MB). Screenshots mit klarer Schrift werden am besten erkannt.</div>';
  } else {
    const t = _spEsc(new Date().toISOString().slice(0, 10));
    b.innerHTML = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;">'
      + '<div><label style="font-size:12px;font-weight:700;">Art</label><select id="mnKind" class="fc" style="width:100%;"><option>Spiel</option><option>Turnier</option><option>Freundschaftsspiel</option></select></div>'
      + '<div><label style="font-size:12px;font-weight:700;">Datum</label><input type="date" id="mnDate" class="fc" style="width:100%;" value="' + t + '"></div>'
      + '<div><label style="font-size:12px;font-weight:700;">Uhrzeit (Anstoß)</label><input type="time" id="mnTime" class="fc" style="width:100%;"></div>'
      + '<div><label style="font-size:12px;font-weight:700;">Heim oder Auswärts</label><select id="mnHA" class="fc" style="width:100%;"><option value="h">Heim</option><option value="a">Auswärts</option></select></div>'
      + '<div style="grid-column:1/-1;"><label style="font-size:12px;font-weight:700;">Gegner (bei Turnier: Name des Turniers)</label><input id="mnOpp" class="fc" style="width:100%;"></div>'
      + '<div style="grid-column:1/-1;"><label style="font-size:12px;font-weight:700;">Ort (optional)</label><input id="mnVenue" class="fc" style="width:100%;"></div></div>'
      + '<button type="button" class="bpr" style="margin-top:12px;" onclick="spManual()">Zur Liste hinzufügen</button>';
  }
}
function spRefresh() { if (spRows.length) spPaintPrev(); }

async function spReadFile(f) {
  if (!f) return;
  let txt = await f.text();
  if (/\uFFFD/.test(txt)) { try { txt = new TextDecoder('windows-1252').decode(await f.arrayBuffer()); } catch (e) { } }
  const rows = spParseCsv(txt);
  if (!rows.length) { spRows = []; document.getElementById('spPrev').innerHTML = '<div style="color:#e53935;font-size:13px;margin-top:12px;">Die Datei konnte nicht gelesen werden. Es fehlen Spalten für Datum und Heim/Gast. Probiere „Text / Foto / PDF“ oder trage die Spiele manuell ein.</div>'; return; }
  spRows = rows.map(r => ({ ...r, on: true })); spPaintPrev();
}
function spReadText() {
  const rows = spParseText(document.getElementById('spText').value);
  if (!rows.length) { spRows = []; document.getElementById('spPrev').innerHTML = '<div style="color:#e53935;font-size:13px;margin-top:12px;">Es wurde kein Datum gefunden. Trage die Spiele manuell ein.</div>'; return; }
  spRows = rows.map(r => ({ ...r, on: true })); spPaintPrev();
}
function spManual() {
  const g = id => (document.getElementById(id) || {}).value || '';
  const team = (document.getElementById('spTeam').value || '').trim(), opp = g('mnOpp').trim(), date = g('mnDate');
  if (!date) { showToast('Bitte ein Datum wählen', 'err'); return; }
  if (!opp) { showToast('Bitte einen Gegner bzw. Turniernamen eintragen', 'err'); return; }
  const kind = g('mnKind'), home = g('mnHA') === 'h';
  spRows.push({ on: true, date, time: g('mnTime'), home: kind === 'Turnier' ? opp : (home ? (team || 'Wir') : opp), away: kind === 'Turnier' ? '' : (home ? opp : (team || 'Wir')), venue: g('mnVenue').trim(), comp: '', matchId: '', kind, src: 'manuell' });
  ['mnOpp', 'mnTime', 'mnVenue'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  spPaintPrev();
}

// ── Foto, Screenshot, PDF: kostenlos im Browser lesen ───────────
const _spLoadScript = src => new Promise((res, rej) => { const el = document.createElement('script'); el.src = src; el.crossOrigin = 'anonymous'; el.onload = res; el.onerror = () => rej(new Error('Die Texterkennung konnte nicht geladen werden (Internet prüfen).')); document.head.appendChild(el); });
async function _spPdfText(file) {
  const lib = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');
  lib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
  const pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise, out = [];
  for (let n = 1; n <= Math.min(pdf.numPages, 30); n++) {
    const items = (await (await pdf.getPage(n)).getTextContent()).items, rows = {};
    items.forEach(it => { const y = Math.round(it.transform[5] / 3); (rows[y] = rows[y] || []).push(it); });
    Object.keys(rows).map(Number).sort((a, b) => b - a).forEach(y => out.push(rows[y].sort((a, b) => a.transform[4] - b.transform[4]).map(it => it.str).join(' ').replace(/\s+/g, ' ').trim()));
  }
  return out.filter(Boolean).join('\n');
}
async function _spImageText(file) {
  if (!window.Tesseract) await _spLoadScript('https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js');
  const w = await Tesseract.createWorker('deu');
  try { return (await w.recognize(file)).data.text || ''; } finally { await w.terminate(); }
}
async function spReadImage(f) {
  if (!f) return;
  const prev = document.getElementById('spPrev');
  prev.innerHTML = '<div style="font-size:13px;color:var(--text-3);margin-top:12px;">Text wird erkannt … das kann beim ersten Mal etwas dauern.</div>';
  try {
    const txt = f.type === 'application/pdf' ? await _spPdfText(f) : await _spImageText(f);
    document.getElementById('spText').value = txt;
    const rows = spParseText(txt);
    if (!rows.length) throw new Error('Es wurde kein Datum erkannt. Bei einem gescannten PDF oder unscharfem Foto hilft ein Screenshot oder die CSV-Datei.');
    spRows = rows.map(r => ({ ...r, on: true, check: true, src: 'ocr' })); spPaintPrev();
  } catch (e) { prev.innerHTML = '<div style="color:#e53935;font-size:13px;margin-top:12px;">' + _spEsc(e.message || 'Die Erkennung hat nicht geklappt.') + ' Du kannst Text einfügen, eine CSV-Datei laden oder manuell eintragen.</div>'; }
}

// ── Vorschau mit Status ──────────────────────────────────────────
function spPaintPrev() {
  const el = document.getElementById('spPrev'); if (!el) return;
  const team = (document.getElementById('spTeam').value || '').trim();
  if (!spRows.length) { el.innerHTML = ''; return; }
  const missing = spCompare(spRows, team);
  const lab = { neu: ['Neu', '#2d9a5c'], geaendert: ['Geändert', '#e65100'], gleich: ['Unverändert', '#888'] };
  const inp = (i, f, t, w) => '<input class="fc" type="' + t + '" value="' + _spEsc(spRows[i][f]) + '" style="padding:4px 6px;font-size:12px;width:' + w + ';" onchange="spRows[' + i + '].' + f + '=this.value;spPaintPrev()">';
  const rows = spRows.map((r, i) => {
    const l = lab[r.status];
    const note = r.status === 'geaendert' && r.match ? '<div style="font-size:11px;color:#e65100;">vorher: ' + _spEsc(_calDe(r.match.entry_date) + (r.match.plan.time ? ' ' + r.match.plan.time : '')) + '</div>' : '';
    return '<tr style="border-bottom:1px solid var(--border);' + (r.on ? '' : 'opacity:.5;') + '"><td style="padding:6px 4px;"><input type="checkbox" ' + (r.on ? 'checked' : '') + ' onchange="spRows[' + i + '].on=this.checked;spPaintPrev()" style="accent-color:#2d9a5c;width:16px;height:16px;"></td>'
      + '<td style="padding:6px 4px;">' + inp(i, 'date', 'date', '130px') + '<br>' + inp(i, 'time', 'time', '90px') + note + '</td>'
      + '<td style="padding:6px 4px;">' + inp(i, 'home', 'text', '100%') + '<br>' + inp(i, 'away', 'text', '100%') + (r.check ? '<div style="font-size:11px;color:#e5a028;">bitte prüfen</div>' : '') + '</td>'
      + '<td style="padding:6px 4px;font-size:11px;"><span style="color:' + l[1] + ';font-weight:800;">' + l[0] + '</span><br>' + _spEsc(r.kind === 'Turnier' ? 'Turnier' : (r.comp || '')) + '</td></tr>';
  }).join('');
  const nApply = spRows.filter(r => r.on && r.status !== 'gleich').length;
  const miss = missing.length ? '<label style="display:flex;gap:8px;align-items:flex-start;font-size:12px;margin-top:10px;cursor:pointer;"><input type="checkbox" ' + (spRemoveMissing ? 'checked' : '') + ' onchange="spRemoveMissing=this.checked" style="accent-color:#e53935;width:16px;height:16px;margin-top:2px;"><span>' + missing.length + ' bereits eingetragene(s) Spiel(e) fehlen in dieser Liste (' + _spEsc(missing.slice(0, 3).map(e => _calDe(e.entry_date) + ' ' + (e.name || '')).join(', ')) + (missing.length > 3 ? ' …' : '') + '). Aus dem Kalender entfernen (z. B. abgesagt)?</span></label>' : '';
  el.innerHTML = '<div style="margin-top:16px;font-weight:800;font-size:14px;">Vorschau (' + spRows.length + ' Termine)</div>'
    + '<table style="width:100%;border-collapse:collapse;margin-top:6px;"><tbody>' + rows + '</tbody></table>' + miss
    + '<button type="button" class="bpr" style="width:100%;margin-top:14px;" ' + (team && (nApply || spRemoveMissing) ? '' : 'disabled') + ' onclick="spApply(document.getElementById(\'spTeam\').value.trim(),spRemoveMissing?' + _spEsc(JSON.stringify(missing.map(e => e.id))) + ':[])">Im Kalender speichern (' + nApply + ')</button>'
    + (team ? '' : '<div style="font-size:11px;color:#e53935;margin-top:6px;">Bitte oben die Mannschaft eintragen.</div>');
  window._spMissing = missing;
}

// ── Anzeige im Kalender ──────────────────────────────────────────
function spMatchRowHtml(e) {
  const p = e.plan || {}, ch = p.changed;
  return '<div class="cal-entry" onclick="openMatchEntry(\'' + escJs(e.id) + '\')" style="border-left:3px solid #e5a028;"><div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:14px;">' + (p.matchKind === 'Turnier' ? '🏆 Turnier: ' : '⚽ ') + _spEsc(e.name || '') + '</div>'
    + '<div style="font-size:11px;color:var(--text-3);margin-top:2px;">' + (p.time ? 'Anstoß ' + _spEsc(p.time) + ' Uhr' : 'Uhrzeit offen') + (p.team ? ' · ' + _spEsc(p.team) : '') + (p.venue ? ' · ' + _spEsc(p.venue) : '') + '</div>'
    + (ch ? '<div style="font-size:11px;color:#e65100;font-weight:700;margin-top:2px;">Verschoben, vorher: ' + _spEsc(_calDe(ch.fromDate) + (ch.fromTime ? ' ' + ch.fromTime : '')) + '</div>' : '') + '</div><div style="color:var(--text-3);">›</div></div>';
}
function spUpcomingHtml() {
  const today = _calISO(new Date()), end = _calISO(new Date(Date.now() + 7 * 864e5));
  const list = _calSportEntries().filter(e => e.plan && e.plan.kind === 'match' && e.entry_date >= today && e.entry_date <= end && (!calTeam || e.plan.team === calTeam)).sort((a, b) => (a.entry_date + (a.plan.time || '')).localeCompare(b.entry_date + (b.plan.time || '')));
  const btn = '<button type="button" class="bsc" style="padding:6px 12px;font-size:12px;" onclick="openSpielplanImport()">⚽ Spiele eintragen</button>';
  if (!list.length) return '<div style="margin:0 0 14px;">' + btn + '</div>';
  return '<div style="margin:0 0 14px;padding:12px;border:1px solid var(--border);border-radius:12px;background:var(--surface-2);">'
    + '<div style="font-weight:800;font-size:13px;margin-bottom:6px;">Anstehende Spiele (7 Tage)</div>'
    + list.map(e => '<div style="font-size:13px;padding:3px 0;cursor:pointer;" onclick="openMatchEntry(\'' + escJs(e.id) + '\')">' + (e.entry_date === today ? '<b style="color:#e65100;">Heute</b>' : _calDe(e.entry_date)) + (e.plan.time ? ', ' + _spEsc(e.plan.time) + ' Uhr' : '') + ' · ' + _spEsc(e.name || '') + (e.plan.changed ? ' <span style="color:#e65100;font-size:11px;">(verschoben)</span>' : '') + '</div>').join('')
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">' + btn + '<button type="button" class="bsc" style="padding:6px 12px;font-size:12px;" onclick="spDownloadIcs()">📲 In Handy-Kalender (.ics)</button></div></div>';
}

function openMatchEntry(id) {
  const e = calEntries.find(x => x.id === id); if (!e) return; const p = e.plan || {};
  document.getElementById('calEntryModal')?.remove();
  const m = document.createElement('div'); m.id = 'calEntryModal';
  m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
  m.onclick = ev => { if (ev.target === m) m.remove(); };
  m.innerHTML = '<div style="background:var(--surface);border-radius:16px;max-width:460px;width:100%;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.5);">'
    + '<div style="font-family:Barlow Condensed,sans-serif;font-size:22px;font-weight:900;">' + _spEsc(e.name || '') + '</div>'
    + '<div style="font-size:13px;color:var(--text-2);line-height:1.8;margin:6px 0 14px;">' + _spEsc(_calDe(e.entry_date)) + (p.time ? ', ' + _spEsc(p.time) + ' Uhr' : '') + '<br>' + (p.home && p.away ? _spEsc(p.home) + ' – ' + _spEsc(p.away) + '<br>' : '') + (p.team ? 'Mannschaft: ' + _spEsc(p.team) + '<br>' : '') + (p.comp ? _spEsc(p.comp) + '<br>' : '') + (p.venue ? 'Ort: ' + _spEsc(p.venue) + '<br>' : '')
    + (p.changed ? '<span style="color:#e65100;font-weight:700;">Verschoben, vorher: ' + _spEsc(_calDe(p.changed.fromDate) + (p.changed.fromTime ? ' ' + p.changed.fromTime : '')) + '</span>' : '') + '</div>'
    + '<div style="display:flex;gap:8px;"><button type="button" class="bsc" data-act="close" style="flex:1;">Schließen</button><button type="button" data-act="del" style="flex:1;padding:8px;background:none;border:1.5px solid #e53935;color:#e53935;border-radius:8px;cursor:pointer;font-weight:700;">Löschen</button></div></div>';
  document.body.appendChild(m);
  m.querySelector('[data-act=close]').onclick = () => m.remove();
  m.querySelector('[data-act=del]').onclick = () => deleteCalEntry(id, m);
}

// ── Handy-Kalender-Datei mit Erinnerungen ───────────────────────
function spDownloadIcs() {
  const today = _calISO(new Date());
  const list = _calSportEntries().filter(e => e.plan && e.plan.kind === 'match' && e.entry_date >= today && (!calTeam || e.plan.team === calTeam));
  if (!list.length) { showToast('Keine kommenden Spiele', 'err'); return; }
  const t = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const ev = list.map(e => {
    const p = e.plan, d = e.entry_date.replace(/-/g, ''), hm = (p.time || '').replace(':', '');
    let start, end;
    if (hm) { const mins = +p.time.slice(0, 2) * 60 + +p.time.slice(3) + 90, eh = String(Math.min(23, Math.floor(mins / 60))).padStart(2, '0'), em = String(mins % 60).padStart(2, '0'); start = 'DTSTART:' + d + 'T' + hm + '00'; end = 'DTEND:' + d + 'T' + eh + em + '00'; }
    else { start = 'DTSTART;VALUE=DATE:' + d; end = 'DTEND;VALUE=DATE:' + d; }
    return ['BEGIN:VEVENT', 'UID:' + e.id + '@assistcoach', 'DTSTAMP:' + stamp, start, end, 'SUMMARY:' + t((p.matchKind === 'Turnier' ? 'Turnier: ' : 'Spiel: ') + (p.team ? p.team + ' ' : '') + (e.name || '')), p.venue ? 'LOCATION:' + t(p.venue) : '',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Spiel morgen', 'TRIGGER:-P1D', 'END:VALARM', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Spiel in 2 Stunden', 'TRIGGER:-PT2H', 'END:VALARM', 'END:VEVENT'].filter(Boolean).join('\r\n');
  }).join('\r\n');
  const ics = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//AssistCoach//Spielplan//DE\r\nCALSCALE:GREGORIAN\r\n' + ev + '\r\nEND:VCALENDAR\r\n';
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' })); a.download = 'spielplan.ics'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  showToast('Kalenderdatei geladen. Öffnen, um die Spiele samt Erinnerung zu übernehmen');
}
