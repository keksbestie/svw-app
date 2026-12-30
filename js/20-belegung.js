// ══════════════════════════════════════════════════════════════════
// BELEGUNGSPLAN (Vereinsbereich): Plätze/Hallen, Zeitfenster, Überschneidungs-Warnung
// Tabellen: club_venues, club_bookings (siehe docs/sql/club-belegungsplan.sql)
// ══════════════════════════════════════════════════════════════════
const BEL = { kind: 'outdoor', sport: null, t: null, view: 'uebersicht', date: null, venueId: null, venues: [], bookings: [], uid: null, ready: true, formWarned: false, editId: null };
const BEL_H0 = 7, BEL_H1 = 23, BEL_HH = 44; // sichtbarer Zeitraum und Höhe pro Stunde (px)
const BEL_KINDS = { training: 'Training', spiel: 'Spiel', sonstiges: 'Sonstiges' };
const BEL_FORMS = { '11er': '11er', '9er': '9er', '7er': '7er', spielfest: 'Spielfest', '5er_twin': '5er-Twin', '7er_twin': '7er-Twin' };
const BEL_SPLITS = { ganz: 'Ganz', haelfte: 'In Hälften', viertel: 'In Vierteln' };
// Wählbare Teilung: Volleyball/Tennis nur ganz oder halb, Fußball zusätzlich Viertel (ein vorhandener anderer Wert bleibt auswählbar)
const _belSplitOpts = (sport, cur) => [...new Set([...Object.keys(BEL_SPLITS).filter(k => sport === 'fussball' || k !== 'viertel'), cur])];
const BEL_WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const BEL_COL = { training: ['rgba(26,127,75,.6)', '#2d9a5c'], spiel: ['rgba(229,160,40,.55)', '#e5a028'], sonstiges: ['rgba(120,130,150,.5)', '#8a96ad'], sperre: ['rgba(229,57,53,.5)', '#e53935'], twin: ['rgba(70,140,230,.55)', '#4f8fe0'], fest: ['rgba(190,90,220,.55)', '#be5adc'] };

const _belIso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const _belParse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const _belWd = d => (d.getDay() + 6) % 7 + 1; // 1 = Montag
const _belMin = t => { const [h, m] = String(t).split(':'); return (+h) * 60 + (+m); };
const _belHm = t => String(t).slice(0, 5);
const _belAdd = (iso, n) => { const d = _belParse(iso); d.setDate(d.getDate() + n); return _belIso(d); };
const _belIsAdmin = () => currentClubRole === 'club_admin';
const _belLabelDate = iso => { const d = _belParse(iso); return `${BEL_WD[_belWd(d) - 1]}, ${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.`; };

// Sportart bestimmt, welche Platzarten es gibt: Fußball = Plätze (Hallen nur, wenn angelegt), Volleyball = Hallen + Beachfelder, Tennis = Plätze + Hallen
const _belNoun = (kind, sport) => kind === 'indoor' ? { one: 'Halle', many: 'Hallen', art: 'Halle' } : sport === 'volleyball' ? { one: 'Beachfeld', many: 'Beachfelder', art: 'Beachfeld' } : sport === 'basketball' ? { one: '3x3-Feld', many: '3x3-Felder', art: '3x3-Feld' } : { one: 'Platz', many: 'Plätze', art: 'Platz' };
const _belKindLabel = (kind, sport) => kind === 'indoor' ? '🏠 Indoor (Hallen)' : sport === 'volleyball' ? '🏖 Beach (Beachfelder)' : sport === 'basketball' ? '🏀 3x3 (Felder)' : '☀ Outdoor (Plätze)';
function _belKinds(sport) {
  if (sport === 'volleyball' || sport === 'basketball') return ['indoor', 'outdoor'];
  if (sport === 'handball') return ['indoor']; // Handball (Halle): nur Hallen
  if (sport === 'fussball') return BEL.venues.some(v => v.kind === 'indoor' && (v.sport || 'fussball') === 'fussball') ? ['outdoor', 'indoor'] : ['outdoor'];
  return ['outdoor', 'indoor'];
}
function _belFixKind() { const ks = _belKinds(BEL.sport); if (!ks.includes(BEL.kind)) BEL.kind = ks[0]; }
const _belVenues = () => BEL.venues.filter(v => (v.sport || 'fussball') === BEL.sport); // alle Plätze und Hallen der Sportart auf einer Seite
const _belNounAll = sport => sport === 'volleyball' ? 'Halle / Beachfeld' : sport === 'basketball' ? 'Halle / 3x3-Feld' : sport === 'handball' ? 'Halle' : 'Platz / Halle';
const _belTypeHint = v => _belNoun(v.kind, v.sport || 'fussball').art;
// Uhrzeit-Auswahl in 15-Minuten-Schritten (Liste statt Durchscrollen aller Minuten); krumme Bestandszeiten (z. B. 17:10) bleiben erhalten
const _belQ = t => { if (!t) return ''; const m = Math.round(_belMin(t) / 15) * 15; return _belT(Math.min(m, 23 * 60 + 45)); };
function _belTsel(id, val, o) {
  o = o || {}; val = val ? _belHm(val) : '';
  const opts = []; for (let m = 0; m < 1440; m += 15) opts.push(_belT(m));
  if (val && !opts.includes(val)) { opts.push(val); opts.sort(); }
  return `<select id="${id}" class="fc" ${o.dis || ''} style="${o.style || ''}" ${o.link ? `onchange="belTimeLink('${o.link[0]}','${o.link[1]}',this.id)"` : ''}>${o.empty ? `<option value=""${val ? '' : ' selected'}>–</option>` : ''}${opts.map(t => `<option value="${t}"${t === val ? ' selected' : ''}>${t}${t === '00:00' ? '' : ''}</option>`).join('')}</select>`;
}
function belSetT(id, val) { const e = document.getElementById(id); if (!e) return; if (val && ![...e.options].some(x => x.value === val)) { const op = new Option(val, val); e.add(op); [...e.options].sort((a, b) => a.value < b.value ? -1 : 1).forEach(x => e.add(x)); } e.value = val || ''; }
// „Bis“ muss nach „Von“ liegen: wird „Von“ später, rückt „Bis“ mit (gleiche Dauer, mindestens 15 Minuten)
function belTimeLink(a, b, changed) {
  const A = document.getElementById(a), B = document.getElementById(b); if (!A || !B || !A.value || !B.value) return;
  if (_belMin(B.value) > _belMin(A.value)) return;
  if (changed === a) belSetT(b, _belT(Math.min(_belMin(A.value) + 60, 23 * 60 + 45)));
  else belSetT(a, _belT(Math.max(0, _belMin(B.value) - 15)));
}
const _belT = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
// Aktuelle Sportart des Belegungsplans: nur sie wird angeboten (Plätze, Hallen, Teilungen, Sperren, Suche)
const _belCurSport = () => BEL.sport || ((currentClub.sports || []).includes(window.currentSport?.id) ? window.currentSport.id : ((currentClub.sports || [])[0] || 'fussball'));
// Von/Bis-Datum koppeln: Von gesetzt oder geändert → Bis zieht auf denselben Tag nach (bzw. nie davor); Vergangenheit nicht wählbar (bestehende, schon vergangene Werte bleiben stehen)
function _belDateLink(id0, id1, noMin) {
  const a = document.getElementById(id0), b = document.getElementById(id1); if (!a || !b) return;
  const today = noMin ? '0000-00-00' : _belIso(new Date()), keep = x => x.value && x.value < today;
  if (!noMin) { if (!keep(a)) a.min = today; if (!keep(b)) b.min = keep(a) ? a.value : (a.value && a.value > today ? a.value : today); }
  let prev = a.value;
  a.addEventListener('change', () => {
    if (!noMin && a.value && a.value < today) a.value = today;
    if (a.value) { if (!b.value || b.value < a.value || b.value === prev) b.value = a.value; b.min = noMin ? a.value : (a.value > today ? a.value : today); }
    prev = a.value;
  });
  b.addEventListener('change', () => { if (!noMin && b.value && b.value < today) b.value = today; if (a.value && b.value && b.value < a.value) b.value = a.value; });
}
const _belSports = () => (currentClub.sports && currentClub.sports.length ? currentClub.sports : ['fussball']);

function _belPartNames(v) {
  const n = v.split === 'viertel' ? 4 : v.split === 'drittel' ? 3 : v.split === 'haelfte' ? 2 : 1;
  const a = Array.isArray(v.part_names) ? v.part_names : [];
  return Array.from({ length: n }, (_, i) => (a[i] && String(a[i]).trim()) || (n === 1 ? v.name : `${v.name} ${'ABCD'[i]}`));
}

// Gemeinsame Gestaltung aller Dialoge im Belegungsplan: luftig, klare Zeilen, große Tippflächen
function _belCss() {
  if (document.getElementById('belCss')) return;
  const s = document.createElement('style'); s.id = 'belCss';
  s.textContent = `.belDlg{margin:auto;background:var(--surface);border-radius:18px;width:100%;max-width:600px;padding:28px 28px 24px;border:1px solid var(--border);box-shadow:0 24px 60px rgba(0,0,0,.45);box-sizing:border-box}
.belT{font-family:'Barlow Condensed',sans-serif;font-size:calc(26px*var(--fs,1));font-weight:900;margin:0 0 6px;line-height:1.1}
.belHelp{font-size:calc(13px*var(--fs,1));color:var(--text-3);line-height:1.55}
.belL{display:block;font-size:calc(13px*var(--fs,1));color:var(--text-2);margin:22px 0 9px;font-weight:700}
.belRow{display:flex;gap:10px;flex-wrap:wrap}
.belDlg .belRow .bpl{padding:11px 18px!important;font-size:calc(13px*var(--fs,1))!important}
.belDlg .fc{margin:0;width:100%;min-height:48px;padding:12px 14px;font-size:calc(15px*var(--fs,1));box-sizing:border-box}
.belGrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px}
.belGrid>div>.belL:first-child{margin-top:0}
.belDlg [style*="display:flex;gap:8px"]{gap:16px!important}
.belAct{display:flex;gap:14px;margin-top:28px}
.belAct .bpl{flex:1;min-height:50px;font-size:calc(13px*var(--fs,1))}
.belHit{display:flex;justify-content:space-between;align-items:center;gap:14px;width:100%;text-align:left;padding:14px 16px!important;margin:0 0 12px;border-left:4px solid #2d9a5c!important;text-transform:none!important;letter-spacing:0!important}
.belHit b{font-size:calc(16px*var(--fs,1));display:block}.belHit small{display:block;font-size:calc(12.5px*var(--fs,1));opacity:.75;margin-top:3px;font-weight:600}
.belHit .r{text-align:right;white-space:nowrap;font-size:calc(14px*var(--fs,1));font-weight:700}
.belHit .ok{display:inline-block;font-size:calc(10px*var(--fs,1));font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#2d9a5c;margin-bottom:3px}
.belFw{display:grid;grid-template-columns:96px minmax(0,1fr) 84px;gap:4px 12px;align-items:center;margin-top:10px}
.belFw .d{font-weight:700;font-size:calc(14px*var(--fs,1))}.belFw .p{grid-column:3;grid-row:1;text-align:right;font-size:calc(13px*var(--fs,1));color:var(--text-2);font-weight:700}
.belFw .s{grid-column:2;grid-row:1;display:flex;gap:2px;height:22px}.belFw .s i{flex:1;border-radius:3px;display:block}
.belFc{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 6px 108px}.belFc .bpl{padding:6px 12px!important;font-size:calc(12px*var(--fs,1))!important;text-transform:none!important;letter-spacing:0!important;border-color:rgba(45,154,92,.6)!important}
.belLg{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}
@media(max-width:520px){.belFw{grid-template-columns:minmax(0,1fr) auto}.belFw .s{grid-column:1/-1;grid-row:2}.belFw .p{grid-column:2;grid-row:1}.belFc{margin-left:0}}
@media(max-width:520px){.belDlg{padding:22px 18px 20px;border-radius:16px}.belGrid.one{grid-template-columns:minmax(0,1fr)}.belT{font-size:calc(23px*var(--fs,1))}.belAct .bpl{min-height:52px}}`;
  document.head.appendChild(s);
}
// Info für Trainer ohne Verein: Der Belegungsplan gehört zum Verein
function belNoClubInfo() {
  document.getElementById('belNoClub')?.remove(); _belCss();
  const m = document.createElement('div'); m.id = 'belNoClub';
  m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9800;display:flex;overflow-y:auto;padding:14px;';
  m.innerHTML = `<div class="belDlg" role="dialog" aria-modal="true" style="text-align:center;">
    <div style="font-size:calc(44px*var(--fs,1));line-height:1;margin-bottom:10px;">🏟️</div>
    <div class="belT">Nur für Vereinsmitglieder</div>
    <div style="font-size:calc(15px*var(--fs,1));line-height:1.55;color:var(--text-2);margin:6px 0 20px;">Der Belegungsplan ist nur als Vereinsmitglied nutzbar. Tritt einem Verein bei oder lass dich von deiner Vereins-Leitung einladen.</div>
    <div class="belAct" style="justify-content:center;"><button type="button" class="bpl gr" style="min-width:160px;" onclick="document.getElementById('belNoClub').remove()">Verstanden</button></div></div>`;
  document.body.appendChild(m);
  m.addEventListener('click', e => { if (e.target === m) m.remove(); });
}
async function openBelegung() {
  if (typeof currentClub === 'undefined' || !currentClub) { belNoClubInfo(); return; }
  _belCss();
  document.getElementById('belOverlay')?.remove();
  BEL.date = BEL.date || _belIso(new Date());
  if (!BEL.sport) BEL.sport = (currentClub.sports || []).includes(window.currentSport?.id) ? window.currentSport.id : ((currentClub.sports || [])[0] || 'fussball');
  if (BEL.t == null) { const n = new Date(); BEL.t = BEL.date === _belIso(n) && n.getHours() >= BEL_H0 && n.getHours() < BEL_H1 ? Math.round((n.getHours() * 60 + n.getMinutes()) / 15) * 15 : 17 * 60; }
  const o = document.createElement('div');
  o.id = 'belOverlay';
  o.style.cssText = 'position:fixed;inset:0;z-index:9000;background:var(--bg);display:flex;flex-direction:column;overflow:hidden;';
  o.innerHTML = '<div style="margin:auto;color:var(--text-2);">Lade Belegungsplan …</div>';
  document.body.appendChild(o);
  try { BEL.uid = (await _supabase.auth.getUser()).data.user?.id || null; } catch (e) { }
  await _belLoad();
  _belRender();
}

function closeBelegung() { document.getElementById('belOverlay')?.remove(); }

async function _belLoad() {
  const [v, b, cl] = await Promise.all([
    _supabase.from('club_venues').select('*').eq('club_id', currentClub.id).order('sort_order').order('created_at'),
    _supabase.from('club_bookings').select('*').eq('club_id', currentClub.id),
    _supabase.from('club_closures').select('*').eq('club_id', currentClub.id)
  ]);
  BEL.closures = cl.error ? [] : (cl.data || []).filter(c => c.start_date && c.end_date); // Sperrzeiten (Tabelle optional)
  BEL.ready = !(v.error || b.error);
  BEL.venues = v.data || [];
  BEL.bookings = (b.data || []).map(x => x.spielform === '9er_twin' ? { ...x, spielform: '9er' } : x); // 9er-Twin gibt es nicht mehr → als 9er behandeln
}

// Alle Zeitfenster eines Tages (einmalige und regelmäßige), für eine Anlage
// Sperrzeiten gelten wie Belegungen (Doppelbelegungs-Warnung, Übersicht, Zeitstrahl, Suche)
function _belClosureBookings(venueId, iso) {
  const v = BEL.venues.find(x => x.id === venueId); if (!v) return [];
  return (BEL.closures || []).filter(c => c.start_date <= iso && iso <= c.end_date && (!(c.venue_ids || []).length || c.venue_ids.includes(venueId)))
    .map(c => ({ id: 'cl_' + c.id, venue_id: venueId, kind: 'sperre', title: 'Gesperrt' + (c.reason ? ': ' + c.reason : ''), team: null, parts: _belPartNames(v).map((_, i) => i), start_time: c.start_time || '00:00', end_time: c.end_time || '23:59', isClosure: true, repeat_weekly: false, day: iso }));
}
function _belOcc(venueId, iso) {
  return _belOccBookings(venueId, iso).concat(_belClosureBookings(venueId, iso));
}
// Freigegebene Tage (z. B. Training fällt aus) gelten als frei: sie zählen nicht als Belegung, werden aber dezent angezeigt
const _belIsRel = (b, iso) => (b.released_dates || []).includes(iso);
const _belOccBookings = (venueId, iso) => _belOccRaw(venueId, iso).filter(b => !_belIsRel(b, iso));
const _belRelBookings = (venueId, iso) => _belOccRaw(venueId, iso).filter(b => _belIsRel(b, iso));
function _belOccRaw(venueId, iso) {
  const d = _belParse(iso), wd = _belWd(d);
  return BEL.bookings.filter(b => b.venue_id === venueId && (b.repeat_weekly
    ? (b.weekdays || []).includes(wd) && (!b.valid_from || b.valid_from <= iso) && (!b.valid_until || b.valid_until >= iso)
    : b.day === iso));
}
const _belOverlap = (a, b) => _belMin(a.start_time) < _belMin(b.end_time) && _belMin(b.start_time) < _belMin(a.end_time) && (a.parts || [0]).some(p => (b.parts || [0]).includes(p));
function _belConflicts(list) {
  const bad = new Set();
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (_belOverlap(list[i], list[j])) { bad.add(list[i].id); bad.add(list[j].id); }
  return bad;
}

function _belBlockColor(b) {
  if (b.kind === 'spiel') return b.spielform === 'spielfest' ? BEL_COL.fest : /twin/.test(b.spielform || '') ? BEL_COL.twin : BEL_COL.spiel;
  return BEL_COL[b.kind] || BEL_COL.sonstiges;
}
const _belTitle = b => (b.kind === 'spiel' ? 'Spiel' : b.kind === 'training' ? 'Training' : (b.title || 'Sonstiges')) + (b.team ? ' ' + b.team : '') + (b.kind === 'spiel' && b.spielform ? ' · ' + BEL_FORMS[b.spielform] : '');

// Eine Spalte (Anlage an einem Tag): Teile als Bahnen nebeneinander
function _belColumn(venue, iso, showHead) {
  const nParts = _belPartNames(venue).length;
  const occ = _belOcc(venue.id, iso);
  const bad = _belConflicts(occ);
  let blocks = '';
  occ.forEach(b => {
    const parts = [...(b.parts || [0])].sort((x, y) => x - y);
    // zusammenhängende Teile → je ein Block
    const runs = []; parts.forEach(p => { const r = runs[runs.length - 1]; if (r && r[r.length - 1] === p - 1) r.push(p); else runs.push([p]); });
    const top = (_belMin(b.start_time) / 60 - BEL_H0) * BEL_HH, h = (_belMin(b.end_time) - _belMin(b.start_time)) / 60 * BEL_HH;
    const [bg, bd] = bad.has(b.id) ? ['repeating-linear-gradient(45deg,rgba(229,57,53,.55),rgba(229,57,53,.55) 6px,rgba(229,57,53,.3) 6px,rgba(229,57,53,.3) 12px)', '#e53935'] : _belBlockColor(b);
    runs.forEach(r => {
      blocks += `<div onclick="belOpenForm('${escJs(b.id)}')" style="position:absolute;top:${top}px;height:${Math.max(h, 18) - 2}px;left:calc(${r[0] / nParts * 100}% + 1px);width:calc(${r.length / nParts * 100}% - 3px);background:${bg};border:1px solid ${bd};border-radius:8px;padding:3px 5px;font-size:calc(10px*var(--fs,1));font-weight:700;line-height:1.25;overflow:hidden;cursor:pointer;color:#fff;-webkit-text-fill-color:#fff;">${bad.has(b.id) ? '⚠ ' : ''}${esc(_belTitle(b))}<div style="font-weight:400;opacity:.9;">${_belHm(b.start_time)}–${_belHm(b.end_time)}${b.kickoff ? ' · Anstoß ' + _belHm(b.kickoff) : ''}</div></div>`;
    });
  });
  _belRelBookings(venue.id, iso).forEach(b => { // freigegeben: gestrichelt, Platz ist frei
    const parts = [...(b.parts || [0])].sort((x, y) => x - y), top = (_belMin(b.start_time) / 60 - BEL_H0) * BEL_HH, h = (_belMin(b.end_time) - _belMin(b.start_time)) / 60 * BEL_HH;
    blocks += `<div title="freigegeben" style="position:absolute;pointer-events:none;top:${top}px;height:${Math.max(h, 18) - 2}px;left:calc(${parts[0] / nParts * 100}% + 1px);width:calc(${parts.length / nParts * 100}% - 3px);border:1px dashed rgba(45,154,92,.8);border-radius:8px;padding:3px 5px;font-size:calc(10px*var(--fs,1));font-weight:700;color:#2d9a5c;overflow:hidden;box-sizing:border-box;">frei · ${esc(b.team || _belTitle(b))} gibt frei</div>`;
  });
  const lanes = nParts > 1 ? Array.from({ length: nParts - 1 }, (_, i) => `<div style="position:absolute;top:0;bottom:0;left:${(i + 1) / nParts * 100}%;border-left:1px dashed rgba(128,128,128,.25);"></div>`).join('') : '';
  const head = showHead ? `<div style="height:40px;text-align:center;font-size:calc(11px*var(--fs,1));font-weight:800;line-height:1.2;padding-top:3px;">${esc(showHead.title)}<div style="font-weight:500;color:var(--text-3);font-size:calc(10px*var(--fs,1));">${esc(showHead.sub)}</div></div>` : '';
  return `<div style="flex:1;min-width:${Math.max(96, nParts * 62)}px;">${head}<div style="position:relative;height:${(BEL_H1 - BEL_H0) * BEL_HH}px;">${lanes}${blocks}</div></div>`;
}

function _belRender() {
  const o = document.getElementById('belOverlay'); if (!o) return;
  _belFixKind();
  const admin = _belIsAdmin();
  const venues = _belVenues();
  if (!venues.find(v => v.id === BEL.venueId)) BEL.venueId = venues[0]?.id || null;
  const tab = (k, l) => `<button onclick="belSet('kind','${k}')" class="${BEL.kind === k ? 'bpl gr' : 'bpl gy'}" style="padding:7px 14px;font-size:calc(12px*var(--fs,1));">${l}</button>`;
  const sw = (k, l) => `<button onclick="belSet('view','${k}')" class="${BEL.view === k ? 'bpl gr' : 'bpl gy'}" style="padding:7px 12px;font-size:calc(12px*var(--fs,1));">${l}</button>`;
  const hours = Array.from({ length: BEL_H1 - BEL_H0 }, (_, i) => `<div style="height:${BEL_HH}px;font-size:calc(10px*var(--fs,1));color:var(--text-3);border-top:1px solid rgba(128,128,128,.18);padding-top:1px;">${String(BEL_H0 + i).padStart(2, '0')}:00</div>`).join('');
  const grid = Array.from({ length: BEL_H1 - BEL_H0 }, (_, i) => `<div style="position:absolute;left:0;right:0;top:${i * BEL_HH}px;border-top:1px solid rgba(128,128,128,.18);"></div>`).join('');
  let cols = '', nav = '';
  if (!BEL.ready) {
    cols = '<div style="padding:30px;color:var(--text-2);text-align:center;">Der Belegungsplan ist noch nicht eingerichtet. Die Datenbank-Tabellen fehlen noch.</div>';
  } else if (!venues.length) {
    cols = `<div style="padding:30px;color:var(--text-2);text-align:center;">Noch kein Platz bzw. keine Halle angelegt.${admin ? '<div style="margin-top:14px;"><button class="bpl gr" onclick="belOpenNewVenue()">＋ Neues Feld anlegen</button></div>' : ' Die Vereins-Leitung kann das mit „Neues Feld“ einrichten.'}</div>`;
  } else if (BEL.view === 'uebersicht') {
    nav = `<button class="bpl gy" onclick="belShift(-1)">◀</button><b style="min-width:110px;text-align:center;">${_belLabelDate(BEL.date)}</b><button class="bpl gy" onclick="belShift(1)">▶</button>`;
  } else if (BEL.view === 'frei') {
    const mon = _belAdd(BEL.date, -(_belWd(_belParse(BEL.date)) - 1));
    nav = `<button class="bpl gy" onclick="belShift(-7)">◀</button><b style="min-width:110px;text-align:center;">${_belLabelDate(mon)} – ${_belLabelDate(_belAdd(mon, 6))}</b><button class="bpl gy" onclick="belShift(7)">▶</button>`;
    cols = _belFreeWeek(venues);
  } else if (BEL.view === 'tag') {
    nav = `<button class="bpl gy" onclick="belShift(-1)">◀</button><b style="min-width:110px;text-align:center;">${_belLabelDate(BEL.date)}</b><button class="bpl gy" onclick="belShift(1)">▶</button>`;
    cols = venues.map(v => _belColumn(v, BEL.date, { title: v.name, sub: _belPartNames(v).length > 1 ? _belPartNames(v).map(n => n.replace(v.name, '').trim() || n).join(' · ') : '' })).join('<div style="width:6px;"></div>');
  } else {
    const mon = _belAdd(BEL.date, -(_belWd(_belParse(BEL.date)) - 1));
    const v = venues.find(x => x.id === BEL.venueId);
    nav = `<button class="bpl gy" onclick="belShift(-7)">◀</button><b style="min-width:110px;text-align:center;">${_belLabelDate(mon)} – ${_belLabelDate(_belAdd(mon, 6))}</b><button class="bpl gy" onclick="belShift(7)">▶</button>
      <select class="fc" style="margin:0;width:auto;" onchange="belSet('venueId',this.value)">${venues.map(x => `<option value="${esc(x.id)}" ${x.id === v.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`;
    cols = Array.from({ length: 7 }, (_, i) => { const iso = _belAdd(mon, i); return _belColumn(v, iso, { title: _belLabelDate(iso), sub: '' }); }).join('<div style="width:6px;"></div>');
  }
  o.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--border);background:var(--surface);flex-wrap:wrap;">
      <button class="bpl gy" onclick="closeBelegung()" style="flex:none;">← Zurück</button>
      <div style="font-family:'Barlow Condensed',sans-serif;font-size:calc(20px*var(--fs,1));font-weight:900;">Belegungsplan</div>
      <div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);">${esc(currentClub.name)}</div>
      <div style="flex:1;"></div>
      ${venues.length ? '<button class="bpl gy" onclick="belOpenFind()">🔍 Freie Plätze</button>' : ''}
      ${admin ? '<button class="bpl gy" onclick="belOpenClosures()">⛔ Sperrzeit</button>' : ''}
      ${admin ? '<button class="bpl gy" onclick="belOpenNewVenue()">＋ Neues Feld</button>' : ''}
      ${admin && venues.length ? '<button class="bpl gy" onclick="belOpenVenues()">⚙ Bearbeiten</button>' : ''}
      ${venues.length ? '<button class="bpl gr" onclick="belOpenForm()">＋ Zeitfenster</button>' : ''}
    </div>
    <div style="display:flex;flex-direction:column;gap:8px;padding:8px 14px;">
     <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
     </div>
     <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:space-between;">
      <div style="display:flex;gap:8px;flex-wrap:wrap;">${sw('uebersicht', 'Übersicht')}${sw('tag', 'Tag')}${sw('woche', 'Woche')}${sw('frei', 'Freie Fläche')}</div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:nowrap;white-space:nowrap;">${nav}</div>
     </div>
    </div>
    <div style="flex:1;overflow:auto;padding:0 14px 20px;">
      ${BEL.view === 'frei' && BEL.ready && venues.length ? cols : BEL.view === 'uebersicht' && BEL.ready && venues.length ? _belOverview(venues) : BEL.view === 'uebersicht' ? cols : `<div style="display:flex;min-width:min-content;"><div style="width:42px;flex:none;padding-top:40px;">${hours}</div><div style="display:flex;flex:1;position:relative;">${cols}</div></div>`}
    </div>
    ${BEL.view === 'uebersicht' && BEL.ready && venues.length ? _belBar(venues) : ''}`;
  // Stundenlinien über alle Spalten legen
  if (BEL.view !== 'uebersicht' && BEL.view !== 'frei') o.querySelectorAll('div[style*="position:relative;height"]').forEach(el => el.insertAdjacentHTML('afterbegin', grid));
}

function belSet(k, v) { BEL[k] = v; _belRender(); }
function belShift(n) { BEL.date = _belAdd(BEL.date, n); _belRender(); }

// ── Zeitfenster anlegen / ändern ──────────────────────────────────
function belOpenForm(id) {
  if (String(id || '').startsWith('cl_')) { belOpenClosures(); return; } // Sperrzeit angetippt
  const venues = _belVenues();
  const b = id ? BEL.bookings.find(x => x.id === id) : null;
  if (!venues.length && !b) return;
  const canEdit = !b || _belIsAdmin() || b.created_by === BEL.uid;
  BEL.editId = b ? b.id : null; BEL.formWarned = false; BEL.editHasCal = !!(b && b.in_calendar !== undefined);
  const v = b ? BEL.venues.find(x => x.id === b.venue_id) : (venues.find(x => x.id === BEL.venueId) || venues[0]);
  const f = b || { kind: 'training', team: '', title: '', spielform: null, start_time: '16:00', end_time: '17:30', kickoff: '', repeat_weekly: false, day: BEL.date, weekdays: [_belWd(_belParse(BEL.date))], valid_from: _belIso(new Date()), valid_until: '', parts: [0], venue_id: v.id, note: '' };
  document.getElementById('belForm')?.remove();
  const m = document.createElement('div');
  m.id = 'belForm';
  m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9500;display:flex;overflow-y:auto;padding:14px;';
  const dis = canEdit ? '' : 'disabled';
  const chip = (name, val, on, fn) => `<button type="button" ${dis} data-v="${esc(val)}" data-sel="${on ? 1 : 0}" onclick="${fn}(this)" class="belchip ${on ? 'bpl gr' : 'bpl gy'}" style="padding:7px 12px;font-size:calc(12px*var(--fs,1));">${name}</button>`;
  const teams = [...new Set(BEL.bookings.filter(x => BEL.venues.some(v => v.id === x.venue_id && (v.sport || 'fussball') === BEL.sport)).map(x => x.team).filter(Boolean))];
  m.innerHTML = `<div class="belDlg">
    <div class="belT">${b ? 'Zeitfenster' : 'Zeitfenster anlegen'}</div>
    ${canEdit ? '' : '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);margin-bottom:8px;">Dieses Zeitfenster hat jemand anderes eingetragen. Du kannst es nur ansehen.</div>'}
    <label class="belL">Art</label><div id="bfKind" class="belRow">${Object.entries(BEL_KINDS).map(([k, l]) => chip(l, k, f.kind === k, 'belPickKind')).join('')}</div>
    <div id="bfFormWrap" style="display:${f.kind === 'spiel' ? 'block' : 'none'};"><div style="display:${BEL.sport === 'fussball' ? 'block' : 'none'};"><label class="belL">Spielform</label><div id="bfForm" class="belRow">${Object.entries(BEL_FORMS).map(([k, l]) => chip(l, k, f.spielform === k, 'belPickForm')).join('')}</div></div>
      <label class="belL">Anstoß (optional)</label>${_belTsel('bfKick', f.kickoff, { dis, empty: true })}
    <label class="belL">Spiel-ID von fussball.de (optional)</label><input ${dis} id="bfFid" class="fc" placeholder="z. B. 02ABC123…" maxlength="60" value="${esc(f.fussball_de_id || '')}">
      <label style="display:flex;align-items:flex-start;gap:9px;margin-top:12px;padding:10px 12px;border:1px solid var(--border);border-radius:10px;cursor:pointer;"><input ${dis} id="bfCal" type="checkbox" style="margin-top:2px;accent-color:var(--accent,#2d9a5c);width:18px;height:18px;flex-shrink:0;" ${f.in_calendar === false ? '' : 'checked'}><span style="font-size:calc(13px*var(--fs,1));line-height:1.35;"><b>Im Kalender eintragen</b><br><span style="font-size:calc(11px*var(--fs,1));color:var(--text-3);">Der Spieltag erscheint automatisch im Kalender der Mannschaft und des Vereins. Häkchen entfernen, wenn er dort nicht stehen soll.</span></span></label></div>
    <label class="belL">Team / Mannschaft</label><input ${dis} id="bfTeam" class="fc" list="bfTeams" placeholder="z. B. U13" value="${esc(f.team || '')}"><datalist id="bfTeams">${teams.map(t => `<option value="${esc(t)}">`).join('')}</datalist>
    <div id="bfTitleWrap" style="display:${f.kind === 'sonstiges' ? 'block' : 'none'};"><label class="belL">Bezeichnung</label><input ${dis} id="bfTitle" class="fc" value="${esc(f.title || '')}"></div>
    <label class="belL">${_belNounAll(BEL.sport)}</label>
    <select ${dis} id="bfVenue" class="fc" onchange="belVenueChanged()">${_belVenues().map(x => `<option value="${esc(x.id)}" ${x.id === f.venue_id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
    <label class="belL">Belegte Fläche (bei Spielen automatisch nach Spielform)</label><div id="bfParts" class="belRow"></div><div id="bfHint" style="font-size:calc(13px*var(--fs,1));color:var(--text-3);margin-top:10px;line-height:1.5;"></div>
    <label class="belL">Wann</label><div id="bfRep" class="belRow">${chip('Einzeltermin', '0', !f.repeat_weekly, 'belPickRep')}${chip('Regelmäßig', '1', f.repeat_weekly, 'belPickRep')}</div>
    <div id="bfOnce" style="display:${f.repeat_weekly ? 'none' : 'block'};"><label class="belL">Datum</label><input ${dis} id="bfDay" type="date" class="fc" value="${esc(f.day || BEL.date)}"></div>
    <div id="bfMulti" style="display:${f.repeat_weekly ? 'block' : 'none'};"><label class="belL">An welchen Tagen</label><div id="bfWd" class="belRow">${BEL_WD.map((l, i) => chip(l, i + 1, (f.weekdays || []).includes(i + 1), 'belToggle')).join('')}</div>
      <div style="display:flex;gap:8px;"><div style="flex:1;"><label class="belL">Gilt ab</label><input ${dis} id="bfFrom" type="date" class="fc" value="${esc(f.valid_from || '')}"></div><div style="flex:1;"><label class="belL">Bis (leer = unbefristet)</label><input ${dis} id="bfUntil" type="date" class="fc" value="${esc(f.valid_until || '')}"></div></div></div>
    <div style="display:flex;gap:8px;"><div style="flex:1;"><label class="belL">Von (Uhrzeit)</label>${_belTsel('bfStart', f.start_time, { dis, link: ['bfStart', 'bfEnd'] })}</div><div style="flex:1;"><label class="belL">Bis (Uhrzeit)</label>${_belTsel('bfEnd', f.end_time, { dis, link: ['bfStart', 'bfEnd'] })}</div></div>
    ${b && canEdit ? _belReleaseHtml(b) : ''}
    <div id="bfWarn" style="display:none;margin-top:10px;background:rgba(229,57,53,.15);border:1px solid #e53935;border-radius:10px;padding:8px 10px;font-size:calc(12px*var(--fs,1));"></div>
    <div class="belAct" style="flex-wrap:wrap;">
      <button class="bpl gy" style="flex:1;" onclick="document.getElementById('belForm').remove()">${canEdit ? 'Abbrechen' : 'Schließen'}</button>
      ${canEdit && b ? '<button class="bpl gy" style="color:#f87171;border-color:rgba(248,113,113,.45);" onclick="belDelete()">Löschen</button>' : ''}
      ${canEdit ? '<button class="bpl gr" id="bfSave" style="flex:1;" onclick="belSave()">Speichern</button>' : ''}
    </div></div>
    `;
  document.body.appendChild(m);
  m.addEventListener('click', e => { if (e.target === m) m.remove(); });
  m._parts = new Set(f.parts || [0]);
  belRenderParts();
  _belDateLink('bfFrom', 'bfUntil');
  { const d = document.getElementById('bfDay'); if (d && !(d.value && d.value < _belIso(new Date()))) d.min = _belIso(new Date()); d?.addEventListener('change', () => { if (d.value && d.value < _belIso(new Date())) { d.value = _belIso(new Date()); showToast('Das Datum liegt in der Vergangenheit – auf heute gesetzt.', 'err'); } }); }
}

function _belOn(c, on) { c.dataset.sel = on ? '1' : '0'; c.classList.toggle('gr', on); c.classList.toggle('gy', !on); }
function _belSel(wrapId, val) { document.querySelectorAll(`#${wrapId} .belchip`).forEach(c => _belOn(c, c.dataset.v === String(val))); }
function belPickKind(c) { _belSel('bfKind', c.dataset.v); setTimeout(belApplyAuto); document.getElementById('bfFormWrap').style.display = c.dataset.v === 'spiel' ? 'block' : 'none'; document.getElementById('bfTitleWrap').style.display = c.dataset.v === 'sonstiges' ? 'block' : 'none'; belHint(); }
function belPickForm(c) { const was = c.dataset.sel === '1'; _belSel('bfForm', was ? '' : c.dataset.v); belHint(); belApplyAuto(); }
function belPickRep(c) { _belSel('bfRep', c.dataset.v); const r = c.dataset.v === '1'; document.getElementById('bfOnce').style.display = r ? 'none' : 'block'; document.getElementById('bfMulti').style.display = r ? 'block' : 'none'; }
function belToggle(c) { _belOn(c, c.dataset.sel !== '1'); }
function belHint() {
  const k = document.querySelector('#bfKind .belchip[data-sel="1"]')?.dataset.v, f = document.querySelector('#bfForm .belchip[data-sel="1"]')?.dataset.v;
  const h = { '11er': 'Ein 11er-Spiel braucht meist den ganzen Platz.', '9er': 'Ein 9er-Spiel (Strafraum zu Strafraum) braucht den ganzen Platz.', '7er': 'Ein 7er-Spiel wird quer auf einer Platzhälfte gespielt.', spielfest: 'Das Spielfest (4 Felder zu je 3 gegen 3) braucht eine Platzhälfte.', '5er_twin': 'Beim 5er-Twin stehen zwei Felder nebeneinander auf einer Platzhälfte.', '7er_twin': 'Beim 7er-Twin ist auf jeder Platzhälfte ein Feld aufgebaut: ganzer Platz.' };
  document.getElementById('bfHint').textContent = k === 'spiel' && f ? h[f] || '' : '';
}
function belVenueChanged() { const m = document.getElementById('belForm'); m._parts = new Set([0]); m._half = undefined; belRenderParts(); belApplyAuto(); }
// Welche Fläche eine Spielform braucht: 'all' = ganzer Platz, 'half' = eine Hälfte
const BEL_NEED = { '11er': 'all', '9er': 'all', '7er_twin': 'all', '7er': 'half', '5er_twin': 'half', spielfest: 'half' };
function _belAutoParts(form, n, half) {
  const need = BEL_NEED[form]; if (!need) return null;
  if (need === 'all' || n === 1) return Array.from({ length: n }, (_, i) => i);
  return n === 4 ? (half ? [2, 3] : [0, 1]) : [half ? 1 : 0];
}
// Belegt die Platzteile automatisch passend zur gewählten Spielform
function belApplyAuto() {
  const m = document.getElementById('belForm'); if (!m) return;
  const v = BEL.venues.find(x => x.id === document.getElementById('bfVenue').value); if (!v) return;
  const kind = document.querySelector('#bfKind .belchip[data-sel="1"]')?.dataset.v, form = document.querySelector('#bfForm .belchip[data-sel="1"]')?.dataset.v;
  const n = _belPartNames(v).length;
  if (kind !== 'spiel' || !form || BEL.sport !== 'fussball' || !BEL_NEED[form]) { m._auto = false; belRenderParts(); return; }
  if (m._half === undefined) { const mn = Math.min(...(m._parts.size ? m._parts : [0])); m._half = n === 4 ? (mn >= 2 ? 1 : 0) : n === 2 ? mn : 0; }
  m._auto = true; m._form = form;
  m._parts = new Set(_belAutoParts(form, n, m._half));
  belRenderParts();
}
function belPickHalf(h) { const m = document.getElementById('belForm'); m._half = h; belApplyAuto(); }
function belRenderParts() {
  const m = document.getElementById('belForm'), v = BEL.venues.find(x => x.id === document.getElementById('bfVenue').value); if (!v) return;
  const names = _belPartNames(v), dis = document.getElementById('bfSave') ? '' : 'disabled';
  const all = names.length > 1 ? `<button type="button" ${dis} onclick="belAllParts()" class="bpl gy" style="padding:7px 12px;font-size:calc(12px*var(--fs,1));border-style:dashed;">Ganzer ${_belNoun(v.kind, BEL.sport).one}</button>` : '';
  if (m._auto) {
    const n = names.length, half = BEL_NEED[m._form] === 'half' && n > 1;
    const lbl = [...m._parts].sort().map(i => names[i]).join(' + ');
    const ch = half ? (n === 4 ? [`${names[0]} + ${names[1]}`, `${names[2]} + ${names[3]}`] : names).map((t, h) => `<button type="button" ${dis} onclick="belPickHalf(${h})" class="${m._half === h ? 'bpl gr' : 'bpl gy'}" style="padding:7px 12px;font-size:calc(12px*var(--fs,1));">${esc(t)}</button>`).join('') : '';
    document.getElementById('bfParts').innerHTML = ch;
    document.getElementById('bfHint').innerHTML = `<b>Automatisch belegt:</b> ${n === 1 ? esc(names[0]) : esc(lbl)}${m._parts.size === n && n > 1 ? ' (ganzer ' + _belNoun(v.kind, BEL.sport).one + ')' : half ? ' (eine Hälfte – oben wählbar)' : ''}`;
    return;
  }
  document.getElementById('bfParts').innerHTML = names.map((n, i) => `<button type="button" ${dis} data-i="${i}" onclick="belTogglePart(${i})" class="${m._parts.has(i) ? 'bpl gr' : 'bpl gy'}" style="padding:7px 12px;font-size:calc(12px*var(--fs,1));">${esc(n)}</button>`).join('') + all;
}
function belTogglePart(i) { if (document.getElementById('belForm')._auto) return; const s = document.getElementById('belForm')._parts; s.has(i) ? s.delete(i) : s.add(i); if (!s.size) s.add(i); belRenderParts(); }
function belAllParts() { if (document.getElementById('belForm')._auto) return; const m = document.getElementById('belForm'), v = BEL.venues.find(x => x.id === document.getElementById('bfVenue').value); m._parts = new Set(_belPartNames(v).map((_, i) => i)); belRenderParts(); }

function _belReadForm() {
  const g = id => document.getElementById(id), sel = w => document.querySelector(`#${w} .belchip[data-sel="1"]`)?.dataset.v;
  const kind = sel('bfKind') || 'training';
  const rep = sel('bfRep') === '1';
  return {
    club_id: currentClub.id, venue_id: g('bfVenue').value, parts: [...g('belForm')._parts].sort(), kind,
    team: g('bfTeam').value.trim() || null, title: kind === 'sonstiges' ? (g('bfTitle').value.trim() || null) : null,
    spielform: kind === 'spiel' ? (sel('bfForm') || null) : null, kickoff: kind === 'spiel' && g('bfKick').value ? g('bfKick').value : null, fussball_de_id: kind === 'spiel' ? (g('bfFid').value.trim() || null) : null,
    ...(kind === 'spiel' && (!g('bfCal').checked || BEL.editHasCal) ? { in_calendar: g('bfCal').checked } : {}), // Spalte nur senden, wenn nötig (läuft auch vor dem SQL-Update)
    start_time: g('bfStart').value, end_time: g('bfEnd').value, repeat_weekly: rep,
    day: rep ? null : g('bfDay').value || null,
    weekdays: rep ? [...document.querySelectorAll('#bfWd .belchip[data-sel="1"]')].map(c => +c.dataset.v) : null,
    valid_from: rep ? (g('bfFrom').value || _belIso(new Date())) : null, valid_until: rep ? (g('bfUntil').value || null) : null
  };
}

// Prüft Überschneidungen für die nächsten 12 Monate (bei regelmäßigen) bzw. den Tag (einmalig)
function _belFindConflicts(row) {
  const others = BEL.bookings.filter(b => b.id !== BEL.editId && b.venue_id === row.venue_id);
  const dates = [];
  if (!row.repeat_weekly) dates.push(row.day);
  else { let d = row.valid_from; const end = row.valid_until || _belAdd(row.valid_from, 365); for (let i = 0; d <= end && i < 400; i++, d = _belAdd(d, 1)) if (row.weekdays.includes(_belWd(_belParse(d)))) dates.push(d); }
  const hits = [];
  dates.forEach(iso => _belOcc(row.venue_id, iso).filter(o => o.id !== BEL.editId).forEach(o => { if (_belOverlap(o, row) && !hits.find(h => h.b.id === o.id)) hits.push({ b: o, iso }); }));
  return hits;
}

async function belSave() {
  const row = _belReadForm(), w = document.getElementById('bfWarn');
  if (!row.start_time || !row.end_time || row.end_time <= row.start_time) { showToast('Bitte Uhrzeit prüfen: „Bis“ muss nach „Von“ liegen.', 'err'); return; }
  if (row.repeat_weekly ? !row.weekdays.length : !row.day) { showToast(row.repeat_weekly ? 'Bitte mindestens einen Wochentag wählen.' : 'Bitte ein Datum wählen.', 'err'); return; }
  { const today = _belIso(new Date()), orig = BEL.editId ? BEL.bookings.find(x => x.id === BEL.editId) : null;
    if (!row.repeat_weekly && row.day < today && (!orig || orig.day !== row.day)) { showToast('Das Datum liegt in der Vergangenheit. Bitte heute oder später wählen.', 'err'); return; }
    if (row.repeat_weekly) {
      if (row.valid_from < today && (!orig || orig.valid_from !== row.valid_from)) { showToast('„Gilt ab“ liegt in der Vergangenheit. Bitte heute oder später wählen.', 'err'); return; }
      if (row.valid_until && row.valid_until < row.valid_from) { showToast('„Bis“ darf nicht vor „Gilt ab“ liegen.', 'err'); return; }
      if (row.valid_until && row.valid_until < today && (!orig || orig.valid_until !== row.valid_until)) { showToast('„Bis“ liegt in der Vergangenheit. Bitte heute oder später wählen.', 'err'); return; }
    } }
  if (row.kind === 'spiel' && BEL.sport === 'fussball' && !row.spielform) { showToast('Bitte die Spielform wählen (11er, 9er, 7er …).', 'err'); return; }
  const hits = _belFindConflicts(row);
  if (hits.length && !BEL.formWarned) {
    BEL.formWarned = true;
    w.style.display = 'block';
    w.innerHTML = '⚠ Überschneidung: ' + hits.slice(0, 3).map(h => `${esc(_belTitle(h.b))} (${_belLabelDate(h.iso)} ${_belHm(h.b.start_time)}–${_belHm(h.b.end_time)})`).join(', ') + (hits.length > 3 ? ` und ${hits.length - 3} weitere` : '') + '. Du kannst trotzdem speichern oder einen anderen Anteil/eine andere Zeit wählen.';
    document.getElementById('bfSave').textContent = 'Trotzdem speichern';
    return;
  }
  const q = BEL.editId ? _supabase.from('club_bookings').update(row).eq('id', BEL.editId) : _supabase.from('club_bookings').insert({ ...row, created_by: BEL.uid });
  const { error } = await q;
  if (error) { showToast('Speichern hat nicht geklappt.', 'err'); console.warn(error); return; }
  document.getElementById('belForm')?.remove();
  showToast('Gespeichert');
  await _belLoad(); _belRender();
}

async function belDelete() {
  const b = BEL.bookings.find(x => x.id === BEL.editId);
  if (!b || !confirm(b.repeat_weekly ? 'Diesen regelmäßigen Termin für alle Wochen löschen?' : 'Dieses Zeitfenster löschen?')) return;
  const { error } = await _supabase.from('club_bookings').delete().eq('id', b.id);
  if (error) { showToast('Löschen hat nicht geklappt.', 'err'); return; }
  document.getElementById('belForm')?.remove();
  await _belLoad(); _belRender();
}

// ── Plätze und Hallen verwalten (nur Vereins-Leitung) ─────────────
// Alle Änderungen (anlegen, umbenennen, Teilung, Teilnamen, Reihenfolge, löschen) werden als Entwurf gesammelt und mit „Fertig“ einmal gespeichert.
let BELV = null; // { items: [...], snap: '...' }
let _belvKey = null;
const _belvN = s => s === 'viertel' ? 4 : s === 'drittel' ? 3 : s === 'haelfte' ? 2 : 0;
function _belvInit() {
  const list = BEL.venues.filter(v => (v.sport || 'fussball') === BEL.sport);
  BELV = { n: 0, items: list.map((v, i) => ({ id: v.id, isNew: false, kind: v.kind, name: v.name, split: v.split, names: _belvN(v.split) ? _belPartNames(v).slice() : [], deleted: false, orig: { name: v.name, split: v.split, pn: JSON.stringify(v.part_names || []), order: v.sort_order ?? i } })) };
  BELV.snap = _belvSnap();
}
const _belvSnap = () => JSON.stringify(BELV.items.map(i => [i.id, i.kind, i.name, i.split, i.names, i.deleted]));
const _belvDirty = () => BELV && BELV.snap !== _belvSnap();
function belOpenVenues(focusId) {
  if (!_belIsAdmin()) return;
  document.getElementById('belVenues')?.remove();
  _belCss(); _belvInit();
  const m = document.createElement('div');
  m.id = 'belVenues';
  m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9500;display:flex;overflow-y:auto;padding:14px;';
  document.body.appendChild(m);
  m.addEventListener('click', e => { if (e.target === m) belvClose(); });
  _belvKey = e => { if (e.key === 'Escape') belvClose(); };
  document.addEventListener('keydown', _belvKey);
  belRenderVenues();
  if (focusId) document.getElementById('belv_' + focusId)?.scrollIntoView({ block: 'center' });
}
// ── Neues Feld: Typ wählen, Name, Anzahl, Teilung – „Anlegen“ speichert sofort ──
const _belNvTypes = sport => sport === 'handball' ? [['indoor', 'Handballhalle', 'Halle']] : sport === 'basketball' ? [['indoor', 'Halle', 'Halle'], ['outdoor', '3x3-Feld', 'Feld']] : sport === 'volleyball' ? [['indoor', 'Halle', 'Halle'], ['outdoor', 'Beachfeld', 'Beachfeld']] : sport === 'tennis' ? [['outdoor', 'Tennisplatz', 'Platz'], ['indoor', 'Tennishalle', 'Halle']] : [['outdoor', 'Fußballplatz', 'Platz'], ['indoor', 'Halle (Fußball)', 'Halle']];
function belOpenNewVenue() {
  if (!_belIsAdmin()) return;
  document.getElementById('belNewVenue')?.remove(); _belCss();
  const sport = BEL.sport, types = _belNvTypes(sport), m = document.createElement('div');
  m.id = 'belNewVenue'; m._def = types[0][2];
  m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9500;display:flex;overflow-y:auto;padding:14px;';
  m.innerHTML = `<div class="belDlg">
    <div class="belT">Neues Feld anlegen</div>
    <div class="belHelp">${esc(_sportLabel(sport))} · wird sofort angelegt und erscheint auf der Übersicht.</div>
    <label class="belL">Typ</label>
    <select class="fc" id="nvKind" onchange="belNvKind()">${types.map(t => `<option value="${t[0]}" data-name="${esc(t[2])}">${esc(t[1])}</option>`).join('')}</select>
    <label class="belL">Name</label>
    <div style="display:flex;gap:12px;"><input class="fc" style="flex:1;" id="nvName" maxlength="60" value="${esc(types[0][2])}"><input class="fc" style="width:80px;" id="nvCount" type="number" min="1" max="12" value="1" title="Anzahl"></div>
    <div class="belHelp" style="margin:10px 0 12px;">Bei mehreren Stück werden sie durchnummeriert (z. B. ${esc(types[0][2])} 1, ${esc(types[0][2])} 2 …).</div>
    <label class="belL">Teilung</label>
    <select class="fc" id="nvSplit">${_belSplitOpts(sport, 'ganz').map(k => `<option value="${k}">${BEL_SPLITS[k]}</option>`).join('')}</select>
    <div class="belAct"><button type="button" class="bpl gy" onclick="document.getElementById('belNewVenue').remove()">Abbrechen</button><button type="button" class="bpl gr" id="nvSave" onclick="belNewVenueSave()">Anlegen</button></div></div>`;
  document.body.appendChild(m);
  m.addEventListener('click', e => { if (e.target === m) m.remove(); });
}
function belNvKind() { // Standardname folgt dem Typ, solange er nicht selbst geändert wurde
  const m = document.getElementById('belNewVenue'), sel = document.getElementById('nvKind'), nm = document.getElementById('nvName'), def = sel.selectedOptions[0].dataset.name;
  if (nm.value.trim() === m._def) nm.value = def; m._def = def;
}
async function belNewVenueSave() {
  const g = id => document.getElementById(id), m = g('belNewVenue'); if (!m) return;
  const kind = g('nvKind').value, name = g('nvName').value.trim(), cnt = Math.max(1, Math.min(12, +g('nvCount').value || 1)), split = g('nvSplit').value, sport = BEL.sport;
  if (!name) { showToast('Bitte einen Namen eingeben.', 'err'); return; }
  const n = _belvN(split), base = Math.max(-1, ...BEL.venues.filter(v => (v.sport || 'fussball') === sport).map(v => v.sort_order ?? 0)) + 1;
  const rows = Array.from({ length: cnt }, (_, i) => { const nm = cnt > 1 ? `${name} ${i + 1}` : name; return { club_id: currentClub.id, kind, sport, name: nm, split, part_names: n ? Array.from({ length: n }, (_, k) => `${nm} ${'ABCD'[k]}`) : [], sort_order: base + i }; });
  const btn = g('nvSave'); if (btn) { btn.disabled = true; btn.textContent = 'Lege an …'; }
  const r = await _supabase.from('club_venues').insert(rows);
  if (r.error) { if (btn) { btn.disabled = false; btn.textContent = 'Anlegen'; } showToast('Anlegen hat nicht geklappt: ' + (r.error.message || 'Fehler'), 'err'); return; }
  m.remove(); await _belLoad();
  const first = BEL.venues.find(v => (v.sport || 'fussball') === sport && v.name === rows[0].name); if (first) { BEL.venueId = first.id; BEL.kind = first.kind; }
  _belRender(); showToast(cnt > 1 ? cnt + ' Felder angelegt' : 'Feld angelegt');
}
function belvClose(force) {
  if (!force && _belvDirty() && !confirm('Es gibt ungespeicherte Änderungen. Wirklich verwerfen?')) return;
  document.getElementById('belVenues')?.remove();
  if (_belvKey) document.removeEventListener('keydown', _belvKey); _belvKey = null; BELV = null;
}
function belRenderVenues() {
  const m = document.getElementById('belVenues'); if (!m || !BELV) return;
  const kinds = BEL.sport === 'handball' ? ['indoor'] : (BEL.sport === 'volleyball' || BEL.sport === 'basketball') ? ['indoor', 'outdoor'] : ['outdoor', 'indoor'];
  const card = it => {
    const nn = _belNoun(it.kind, BEL.sport), pn = _belvN(it.split), pnames = pn ? _belPartNames({ name: it.name, split: it.split, part_names: it.names }) : [];
    const sameKind = BELV.items.filter(x => x.kind === it.kind), idx = sameKind.indexOf(it);
    return `<div id="belv_${esc(it.id)}" style="border:1px solid ${it.isNew ? 'rgba(45,154,92,.7)' : 'var(--border)'};border-radius:14px;padding:16px;margin-bottom:14px;${it.deleted ? 'opacity:.45;' : ''}">
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
        <input class="fc" style="flex:1;min-width:140px;" value="${esc(it.name)}" maxlength="60" ${it.deleted ? 'disabled' : ''} oninput="belvSet('${escJs(it.id)}','name',this.value)">
        <select class="fc" style="width:auto;" ${it.deleted ? 'disabled' : ''} onchange="belvSplit('${escJs(it.id)}',this.value)">${_belSplitOpts(BEL.sport, it.split).map(k => `<option value="${k}" ${it.split === k ? 'selected' : ''}>${BEL_SPLITS[k] || 'In Dritteln'}</option>`).join('')}</select>
        <button type="button" class="bpl gy" style="padding:10px 12px;" ${idx === 0 ? 'disabled' : ''} onclick="belvMove('${escJs(it.id)}',-1)" title="Nach oben">▲</button>
        <button type="button" class="bpl gy" style="padding:10px 12px;" ${idx === sameKind.length - 1 ? 'disabled' : ''} onclick="belvMove('${escJs(it.id)}',1)" title="Nach unten">▼</button>
        <button type="button" class="bpl gy" style="padding:10px 12px;color:#f87171;border-color:rgba(248,113,113,.45);" onclick="belvDel('${escJs(it.id)}')" title="${it.deleted ? 'Löschen rückgängig' : 'Löschen'}">${it.deleted ? '↩' : '✕'}</button></div>
      ${pn && !it.deleted ? `<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:12px;">${pnames.map((n, i) => `<input class="fc" style="width:calc(50% - 6px);" value="${esc(n)}" maxlength="40" placeholder="Name Teil ${i + 1}" oninput="belvPart('${escJs(it.id)}',${i},this.value)">`).join('')}</div>` : ''}
      ${it.deleted ? '<div class="belHelp" style="margin-top:8px;">Wird beim Speichern gelöscht (samt aller Zeitfenster darauf).</div>' : it.isNew ? '<div class="belHelp" style="margin-top:8px;color:#2d9a5c;">Neu – wird mit „Fertig“ angelegt.</div>' : ''}
    </div>`;
  };
  const sections = kinds.map(k => { const its = BELV.items.filter(i => i.kind === k); return its.length ? `<div class="belL" style="margin-top:6px;">${_belNoun(k, BEL.sport).many}</div>${its.map(card).join('')}` : ''; }).join('');
  const nk = BEL.kind, kindSel = `<select class="fc" id="nvKind" style="margin:0 0 12px;">${kinds.map(k => `<option value="${k}" ${k === nk ? 'selected' : ''}>${BEL.sport === 'fussball' && k === 'outdoor' ? 'Fußballplatz' : BEL.sport === 'fussball' ? 'Halle (Fußball)' : _belNoun(k, BEL.sport).art}</option>`).join('')}</select>`;
  const one = _belNoun(nk, BEL.sport).one, dirty = _belvDirty();
  m.innerHTML = `<div class="belDlg">
    <div class="belT" style="margin-bottom:6px;">Plätze und Hallen bearbeiten</div>
    <div class="belHelp">${esc(_sportLabel(BEL.sport))} · Änderungen werden gesammelt und mit „Fertig“ einmal gespeichert.</div>
    ${sections || '<div class="belHelp" style="margin:18px 0;">Noch nichts angelegt.</div>'}
    <div class="belAct"><button type="button" class="bpl gy" onclick="belvClose()">Abbrechen</button><button type="button" class="bpl gr" id="belvDone" style="border-radius:999px;" onclick="belvSave()">Fertig${dirty ? ' – speichern' : ''}</button></div></div>`;
}
function _belvItem(id) { return BELV.items.find(i => i.id === id); }
function belvSet(id, field, val) {
  const it = _belvItem(id); if (!it) return;
  if (field === 'name') { // Standard-Teilnamen („<Name> A …“) folgen dem Namen, selbst vergebene bleiben
    const n = _belvN(it.split);
    if (n && it.names.length === n && it.names.every((x, i) => x === `${it.name} ${'ABCD'[i]}`)) it.names = Array.from({ length: n }, (_, i) => `${val} ${'ABCD'[i]}`);
    it.name = val;
    if (n) { const m = document.getElementById('belv_' + id); if (m) [...m.querySelectorAll('input[placeholder^="Name Teil"]')].forEach((inp, i) => { inp.value = it.names[i] || ''; }); }
  } else it[field] = val;
  const b = document.getElementById('belvDone'); if (b) b.textContent = 'Fertig' + (_belvDirty() ? ' – speichern' : '');
}
function belvPart(id, i, val) { const it = _belvItem(id); if (!it) return; while (it.names.length <= i) it.names.push(''); it.names[i] = val; const b = document.getElementById('belvDone'); if (b) b.textContent = 'Fertig – speichern'; }
function belvSplit(id, val) { const it = _belvItem(id); if (!it) return; it.split = val; it.names = Array.from({ length: _belvN(val) }, (_, i) => `${it.name} ${'ABCD'[i]}`); belRenderVenues(); }
function belvMove(id, dir) {
  const it = _belvItem(id), same = BELV.items.filter(x => x.kind === it.kind), j = same.indexOf(it) + dir; if (j < 0 || j >= same.length) return;
  const a = BELV.items.indexOf(it), b = BELV.items.indexOf(same[j]); [BELV.items[a], BELV.items[b]] = [BELV.items[b], BELV.items[a]]; belRenderVenues();
}
function belvDel(id) { const it = _belvItem(id); if (!it) return; if (it.isNew) BELV.items = BELV.items.filter(x => x !== it); else it.deleted = !it.deleted; belRenderVenues(); }
function belvAdd() {
  const name = document.getElementById('nvName').value.trim(), cnt = Math.max(1, Math.min(12, +document.getElementById('nvCount').value || 1)), split = document.getElementById('nvSplit').value, kind = document.getElementById('nvKind').value;
  if (!name) { showToast('Bitte einen Namen eingeben.', 'err'); return; }
  for (let i = 0; i < cnt; i++) { const nm = cnt > 1 ? `${name} ${i + 1}` : name; BELV.items.push({ id: 'new' + (++BELV.n), isNew: true, kind, name: nm, split, names: Array.from({ length: _belvN(split) }, (_, k) => `${nm} ${'ABCD'[k]}`), deleted: false, orig: null }); }
  belRenderVenues();
}
async function belvSave() {
  if (!BELV) return;
  const items = BELV.items, btn = document.getElementById('belvDone');
  if (items.some(i => !i.deleted && !i.name.trim())) { showToast('Ein Name fehlt.', 'err'); return; }
  const live = items.filter(i => !i.deleted), order = i => live.indexOf(i);
  const pnOf = i => _belvN(i.split) ? i.names.map(x => (x || '').trim()) : [];
  const dels = items.filter(i => i.deleted && !i.isNew), news = live.filter(i => i.isNew);
  const ups = live.filter(i => !i.isNew && (i.name.trim() !== i.orig.name || i.split !== i.orig.split || JSON.stringify(pnOf(i)) !== i.orig.pn || order(i) !== i.orig.order));
  const trims = ups.filter(i => { const v = BEL.venues.find(x => x.id === i.id), oldN = _belvN(v.split) || 1, newN = _belvN(i.split) || 1; return newN < oldN && BEL.bookings.some(b => b.venue_id === i.id && (b.parts || []).some(p => p >= newN)); });
  const delBk = dels.reduce((a, i) => a + BEL.bookings.filter(b => b.venue_id === i.id).length, 0);
  if (!news.length && !dels.length && !ups.length) { belvClose(true); return; }
  if ((dels.length || trims.length) && !confirm([dels.length ? `${dels.length} Eintrag/Einträge und ${delBk} Zeitfenster darauf werden unwiderruflich gelöscht.` : '', trims.length ? 'Zeitfenster auf wegfallenden Teilen werden auf den Rest gekürzt.' : '', 'Jetzt speichern?'].filter(Boolean).join('\n'))) return;
  const total = dels.length + (news.length ? 1 : 0) + ups.length + trims.length; let step = 0, doing = '';
  const tick = what => { doing = what; if (btn) btn.textContent = `Speichere … (${++step}/${total})`; };
  if (btn) btn.disabled = true;
  try {
    for (const i of dels) { tick('Löschen'); const r = await _supabase.from('club_venues').delete().eq('id', i.id); if (r.error) throw r.error; }
    if (news.length) { tick('Anlegen'); const r = await _supabase.from('club_venues').insert(news.map(i => ({ club_id: currentClub.id, kind: i.kind, sport: BEL.sport, name: i.name.trim(), split: i.split, part_names: pnOf(i), sort_order: order(i) }))); if (r.error) throw r.error; }
    for (const i of ups) { tick('Speichern von „' + i.name + '“'); const r = await _supabase.from('club_venues').update({ name: i.name.trim(), split: i.split, part_names: pnOf(i), sort_order: order(i) }).eq('id', i.id); if (r.error) throw r.error; }
    for (const i of trims) { tick('Zeitfenster kürzen'); const newN = _belvN(i.split) || 1; for (const b of BEL.bookings.filter(b => b.venue_id === i.id && (b.parts || []).some(p => p >= newN))) { const keep = (b.parts || []).filter(p => p < newN); const r = await _supabase.from('club_bookings').update({ parts: keep.length ? keep : [0] }).eq('id', b.id); if (r.error) throw r.error; } }
  } catch (e) {
    console.warn(e); showToast(`Speichern abgebrochen bei Schritt ${step} von ${total} (${doing}). Bereits gespeicherte Änderungen bleiben, bitte „Fertig“ erneut tippen.`, 'err');
    await _belLoad(); _belvInit(); belRenderVenues(); _belRender(); return;
  }
  if (news.length) BEL.kind = news[0].kind;
  await _belLoad(); belvClose(true); _belRender(); showToast('Gespeichert');
}

// Einstiegs-Kachel für den Vereins-Tab (Leitung und Trainer)
function belegungCardHtml() {
  return `<div style="background:var(--surface);border-radius:12px;padding:20px;box-shadow:var(--sh);margin-bottom:14px;">
    <div class="club-section-label">Belegungsplan</div>
    <div style="font-size:calc(12px*var(--fs,1));color:var(--gd2);margin-bottom:12px;">Wer trainiert oder spielt wann auf welchem Platz oder in welcher Halle.</div>
    <button class="bpl gr" style="width:100%;" onclick="openBelegung()">📅 Belegungsplan öffnen</button>
  </div>`;
}

// ── Übersicht: Plätze/Hallen als Grafik + Zeitstrahl ──────────────
function _belAt(venue, iso, minute) { // Belegung je Teil zu einer Uhrzeit
  const n = _belPartNames(venue).length, res = Array.from({ length: n }, () => []);
  _belOcc(venue.id, iso).forEach(b => { if (_belMin(b.start_time) <= minute && minute < _belMin(b.end_time)) (b.parts || [0]).forEach(p => { if (res[p]) res[p].push(b); }); });
  return res;
}
// Spielfeld je Wettkampfform, maßstabsgetreu auf dem Normalfeld 105 × 68 m (Hochformat).
// Quellen: Spielfeldgrößen D9/D7/E/F/Bambini (Verbandsvorgaben, PDF vom Verein) und DFB-Poster „Kleinspielfelder im Kinderfußball“ 2023
//   9er (D9, Strafraum zu Strafraum): ca. 70 × 50 m · 7er D: 65 × 45 m (Halbfeld) · 7er E: 55 × 35 m · 7er F: 40 × 35 m · Bambini: 35 × 25 m
//   Strafraum 12 m, Strafstoß 8 m, Mittelkreis 7 m (7er) bzw. 9,15 m (9er). Spielfest: vier 3er-Felder 25 × 20 m (DFB-Poster).
//   Twin: zwei vollständige Felder mit 8 m Abstand (im PDF kein Maß genannt, Auslauf/Fanzone). Anordnung wie in den PDF-Grafiken (Hochformat-Großfeld): je Hälfte ein Feld, übereinander. Kinderfelder: einfache Rechtecke (Markierung laut PDF nicht erforderlich).
//   Zuordnung: 7er richtet sich nach der Mannschaft (U12/U13/D = 65 × 45, U10/U11/E = 55 × 35, U8/U9/F = 40 × 35, sonst E); 5er-Twin = Bambini.
// L = Länge zwischen den Toren, W = Breite; o: 'v' Tore oben/unten, 'h' Tore links/rechts.
const BEL_FLD = {
  g11: { L: 105, W: 68, pd: 16.5, pw: 40.3, cr: 9.15 },
  d9: { L: 72, W: 50, pd: 12, pw: 30, cr: 9.15 }, // L = 105 − 2 × 16,5 m: Grundlinien liegen exakt auf den vorderen Strafraumkanten des Großfelds (PDF: ca. 70 m)
  d7: { L: 65, W: 45, pd: 12, pw: 27, cr: 7 },
  e7: { L: 55, W: 35, pd: 12, pw: 21, cr: 7 },
  f7: { L: 40, W: 35, pd: 12, pw: 21, cr: 7 },
  b7: { L: 35, W: 25, pd: 8, pw: 15, cr: 5 },
  k5: { L: 40, W: 25, pd: 6, pw: 15, cr: 4 },
  k3: { L: 25, W: 20, pd: 4, pw: 11, cr: 3 }
};
// Altersklasse aus der Mannschaft (U13, D-Jugend, …); ohne Angabe E-Jugend
function _belAgeKey(team) {
  const t = String(team || '').toUpperCase(), m = t.match(/U\s?(\d{1,2})/);
  if (m) { const n = +m[1]; return n >= 12 ? 'd7' : n >= 10 ? 'e7' : n >= 8 ? 'f7' : 'b7'; }
  if (/BAMBINI|MINI|\bG\b|\bG-?(JUGEND|JUNIOREN)/.test(t)) return 'b7';
  if (/\bF\b|\bF-?(JUGEND|JUNIOREN)/.test(t)) return 'f7';
  if (/\bD\b|\bD-?(JUGEND|JUNIOREN)/.test(t)) return 'd7';
  return 'e7';
}
function _belLayout(form, team) {
  const F = (k, x, y, o) => ({ x, y, ...BEL_FLD[k], o, kid: ['d7', 'e7', 'f7', 'b7'].includes(k) });
  if (form === '11er') return { w: 68, h: 105, f: [F('g11', 0, 0, 'v')] };
  if (form === '9er') return { w: 50, h: 72, f: [F('d9', 0, 0, 'v')] };
  if (form === '7er' || form === '7er_twin') {
    const k = _belAgeKey(team), d = BEL_FLD[k];
    // 7er wird quer auf einer Platzhälfte (52,5 m) aufgebaut, die andere Hälfte bleibt frei; Twin: je Hälfte ein Feld
    // Feldlänge = volle Platzbreite von Auslinie zu Auslinie (68 m), Tiefe = Breite der Altersstufe, zentriert in der Hälfte
    const y0 = (52.5 - d.W) / 2, G = (k2, y) => ({ ...F(k2, 0, y, 'h'), L: 68, L0: d.L, full: true });
    if (form === '7er') return { w: 68, h: 52.5, half: true, f: [G(k, y0)] };
    return { w: 68, h: 105, f: [G(k, y0), G(k, 52.5 + y0)] };
  }
  if (form === '5er_twin') return { w: 68, h: 52.5, half: true, f: [F('b7', 5, 8.75, 'v'), F('b7', 38, 8.75, 'v')] }; // Bambini 35 × 25 m hochkant, zwei Felder nebeneinander (8 m Abstand) auf EINER Platzhälfte
  if (form === 'spielfest') return { w: 40, h: 50, f: [0, 1].flatMap(r => [0, 1].map(c => F('k3', c * 20, r * 25, 'v'))) }; // vier 3-gegen-3-Felder
  return null;
}
function _belDimText(b) {
  const lay = b && b.kind === 'spiel' ? _belLayout(b.spielform, b.team) : null;
  if (!lay) return '';
  const f = lay.f[0], n = lay.f.length;
  return `${n > 1 ? n + ' × ' : ''}${f.full ? 'bis zu ' : ''}${f.L} × ${f.W} m`;
}
function _belFieldSvg(lay, fill) {
  const st = 'fill="none" stroke="rgba(255,255,255,.7)" stroke-width="1.5" vector-effect="non-scaling-stroke"';
  const one = f => {
    const W = f.W, L = f.L, gw = L > 90 ? 7.32 : L < 30 ? 2 : 5, kid = f.kid;
    const gl = e => `<line x1="${(W - gw) / 2}" y1="${e ? L : 0}" x2="${(W + gw) / 2}" y2="${e ? L : 0}" stroke="#fff" stroke-width="4" vector-effect="non-scaling-stroke"/>`;
    let loc = `<rect x="0" y="0" width="${W}" height="${L}" ${st.replace('fill="none"', `fill="${fill}"`)}/>`;
    { // jedes Feld mit eigener Mittellinie, Mittelkreis und Strafräumen
      const ce = L > 90 ? 2.2 : L > 50 ? 1.8 : 1.3;
      loc += `<line x1="0" y1="${L / 2}" x2="${W}" y2="${L / 2}" ${st}/><circle cx="${W / 2}" cy="${L / 2}" r="${Math.min(f.cr, W * 0.2)}" ${st}/>`
        + (L > 90 ? `<path d="M${ce},0 A${ce},${ce} 0 0 1 0,${ce} M${W - ce},0 A${ce},${ce} 0 0 0 ${W},${ce} M0,${L - ce} A${ce},${ce} 0 0 1 ${ce},${L} M${W},${L - ce} A${ce},${ce} 0 0 0 ${W - ce},${L}" ${st}/>` : '')
        + (f.pd ? [0, 1].map(e => `<rect x="${(W - f.pw) / 2}" y="${e ? L - f.pd : 0}" width="${f.pw}" height="${f.pd}" ${st}/>`).join('') : '');
    }
    loc += gl(0) + gl(1);
    const g = f.o === 'v' ? `<g transform="translate(${f.x},${f.y})">${loc}</g>` : `<g transform="translate(${f.x},${f.y}) matrix(0,1,1,0,0,0)">${loc}</g>`;
    const bw = f.o === 'v' ? W : L, fsz = Math.min(3.4, bw / 8);
    const label = false ? `<text x="${f.x + 1.2}" y="${f.y + fsz + 0.6}" font-size="${fsz}" fill="#fff" fill-opacity=".9" font-weight="700">${L} × ${W} m</text>` : '';
    return g + label;
  };
  return `<svg viewBox="0 0 ${lay.w} ${lay.h}" preserveAspectRatio="xMidYMid meet" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;">${lay.f.map(one).join('')}</svg>`;
}
// Zeichnet für Spiele zur gewählten Uhrzeit das passende Spielfeld auf die belegten Platzteile
function _belFieldsOverlay(v, at, cols, rows, gh) {
  const seen = new Set(), out = [];
  const put = (b, lay, bx0, bx1, by0, by1) => {
    const lw = lay.w / 68, lh = lay.h / 105 * gh;
    const fit = Math.min((bx1 - bx0) / lw, (by1 - by0) * gh / lh), sc = fit >= 0.999 ? 1 : fit * 0.94, fw = lw * sc, fh = lh * sc / gh;
    const left = ((bx0 + bx1) / 2 - fw / 2) * 100, top = ((by0 + by1) / 2 - fh / 2) * 100;
    out.push(`<div style="position:absolute;left:${left}%;top:${top}%;width:${fw * 100}%;height:${fh * 100}%;pointer-events:none;z-index:0;">${_belFieldSvg(lay, _belBlockColor(b)[0])}</div>`);
  };
  at.forEach(o => o.forEach(b => {
    if (seen.has(b.id) || b.kind !== 'spiel' || !_belLayout(b.spielform, b.team)) return; seen.add(b.id);
    const ps = (b.parts || [0]).filter(i => i < at.length), c = ps.map(i => i % cols), r = ps.map(i => Math.floor(i / cols));
    if (!ps.length) return;
    if (b.spielform === '5er_twin') {
      const R = [...new Set(r)].sort(), h = rows === 1 ? 0 : R[0];
      put(b, _belLayout('5er_twin', b.team), 0, 1, h * 0.5, h * 0.5 + 0.5);
      return;
    }
    if (b.spielform === '7er' || b.spielform === '7er_twin') {
      // 7er liegt immer quer über die volle Platzbreite (Auslinie zu Auslinie) auf einer Platzhälfte, Twin: je Hälfte ein Feld
      const half = _belLayout('7er', b.team), R = [...new Set(r)].sort();
      const halves = rows === 1 ? (b.spielform === '7er_twin' ? [0, 1] : [0]) : (b.spielform === '7er_twin' ? R : [R[0]]);
      halves.forEach(h => put(b, half, 0, 1, h * 0.5, h * 0.5 + 0.5));
      return;
    }
    const lay = _belLayout(b.spielform, b.team);
    put(b, lay, Math.min(...c) / cols, (Math.max(...c) + 1) / cols, Math.min(...r) / rows, (Math.max(...r) + 1) / rows);
  }));
  return out.join('');
}
function _belPitchHtml(v, mini) {
  const names = _belPartNames(v), at = _belAt(v, BEL.date, BEL.t), out = v.kind === 'outdoor';
  const rel = names.map((_, i) => _belRelBookings(v.id, BEL.date).find(b => _belMin(b.start_time) <= BEL.t && BEL.t < _belMin(b.end_time) && (b.parts || [0]).includes(i)));
  const sport = v.sport || 'fussball', spec = _belCourtSpec(v), mode = spec ? 'courts' : 'pitch', nP = names.length;
  const geo = spec && mode !== 'pitch' ? _belHallGeo(spec, nP) : null, cols = mode === 'pitch' ? (v.split === 'viertel' ? 2 : 1) : (nP === 4 ? 2 : 1), rows = mode === 'pitch' ? (v.split === 'ganz' ? 1 : 2) : Math.ceil(nP / (nP === 4 ? 2 : 1)); // Halle: je Teil ein volles Feld, 2–3 Felder untereinander, 4 als 2 × 2
  const floor = out ? 'linear-gradient(135deg,#1f6f3f,#2a8a50)' : 'linear-gradient(135deg,#6b7a99,#8795b3)';
  const tag = (n, i) => mini ? '' : `<div style="position:absolute;${rows > 1 && Math.floor(i / cols) === rows - 1 ? 'bottom' : 'top'}:3px;${cols > 1 && i % cols === cols - 1 ? 'right' : 'left'}:5px;font-size:calc(11px*var(--fs,1));font-weight:700;opacity:.8;color:#fff;-webkit-text-fill-color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.8);pointer-events:none;">${esc(n)}</div>`;
  // EIN Beschriftungskasten je Buchung, mittig über der belegten Fläche (Teilnamen bleiben klein in den Ecken)
  const bookLabels = () => {
    if (mini) return '';
    const seen = new Set(), out2 = [];
    at.forEach(o => o.forEach(b => {
      if (seen.has(b.id)) return; seen.add(b.id);
      const ps = at.map((x, i) => (x.length === 1 && x[0].id === b.id ? i : -1)).filter(i => i >= 0); if (!ps.length) return;
      if (geo) { // Halle/Beach/Tennis: Kasten in der Feldhälfte links vom Netz bzw. der Mittellinie, über der belegten Fläche
        const rs = ps.map(i => geo.rect(i)), x0 = Math.min(...rs.map(q => q.x)), x1 = Math.max(...rs.map(q => q.x + q.w)), top = Math.min(...rs.map(q => q.y)), bot = Math.max(...rs.map(q => q.y + q.h)), cx = (x0 + x1) / 2, cyy = top + (bot - top) * 0.3;
        out2.push(`<div style="position:absolute;left:${cx / geo.W * 100}%;top:${cyy / geo.H * 100}%;transform:translate(-50%,-50%);width:max-content;max-width:${(x1 - x0) / geo.W * 100 - 2}%;z-index:3;pointer-events:none;text-align:center;background:rgba(0,0,0,.6);border-radius:8px;padding:${names.length >= 4 ? '2px 4px' : '3px 8px'};color:#fff;-webkit-text-fill-color:#fff;"><div style="font-size:${names.length >= 4 ? 'clamp(11px,1.1vw,15px)' : 'clamp(13px,1.5vw,18px)'};font-weight:800;line-height:1.15;">${esc(_belTitle(b))}</div><div style="font-size:${names.length >= 4 ? '10px' : '12px'};opacity:.95;">${_belHm(b.start_time)}–${_belHm(b.end_time)}</div></div>`);
        return;
      }
      const c = ps.map(i => i % cols), r = ps.map(i => Math.floor(i / cols)), x0 = Math.min(...c), x1 = Math.max(...c) + 1, y0 = Math.min(...r), y1 = Math.max(...r) + 1;
      const dim = sport === 'fussball' && out ? _belDimText(b) : '';
      out2.push(`<div style="position:absolute;left:${(x0 + x1) / 2 / cols * 100}%;top:${(y0 + y1) / 2 / rows * 100}%;transform:translate(-50%,-50%);width:max-content;max-width:${(x1 - x0) / cols * 100 - 4}%;z-index:3;pointer-events:none;text-align:center;background:rgba(0,0,0,.6);border-radius:8px;padding:3px 8px;color:#fff;-webkit-text-fill-color:#fff;">
        <div style="font-size:clamp(14px,1.6vw,18px);font-weight:800;line-height:1.2;">${esc(_belTitle(b))}</div><div style="font-size:calc(12px*var(--fs,1));opacity:.95;">${_belHm(b.start_time)}–${_belHm(b.end_time)}</div>${dim ? `<div style="font-size:calc(11px*var(--fs,1));opacity:.8;">Feld ${dim}</div>` : ''}</div>`);
    }));
    return out2.join('');
  };
  // Zelle ohne eigene Buchung bzw. mit Konflikt zeigt den Text selbst, belegte Zellen nur den kleinen Teilnamen
  const cellText = (n, i) => {
    const o = at[i], first = o[0], bad = o.length > 1;
    if (mini) return '';
    if (first && !bad) return tag(n, i);
    return `<div style="${bad ? 'background:rgba(0,0,0,.55);border-radius:8px;padding:3px 8px;max-width:94%;' : ''}text-align:center;color:#fff;-webkit-text-fill-color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.7);">
      <div style="font-size:calc(12px*var(--fs,1));opacity:.9;font-weight:700;">${esc(n)}</div>
      <div style="font-size:clamp(14px,1.6vw,18px);font-weight:800;line-height:1.2;">${bad ? '⚠ ' + esc(o.map(_belTitle).join(' / ')) : '<span style="opacity:.55;font-weight:600;">frei</span>'}</div>
      ${bad ? `<div style="font-size:calc(12px*var(--fs,1));">${_belHm(first.start_time)}–${_belHm(first.end_time)}</div>` : rel[i] ? `<div style="font-size:calc(11px*var(--fs,1));opacity:.85;color:#9be8bd;">freigegeben von ${esc(rel[i].team || _belTitle(rel[i]))}</div>` : ''}</div>`;
  };
  const hallHtml = isMini => {
    const colors = names.map((n, i) => { const o = at[i], first = o[0]; return first ? (o.length > 1 ? 'rgba(229,57,53,.7)' : _belBlockColor(first)[0]) : null; });
    const cl = names.map((n, i) => { const r = geo.rect(i); return `<div onclick="belPartTap('${escJs(v.id)}',${i})" style="position:absolute;left:${r.x / geo.W * 100}%;top:${r.y / geo.H * 100}%;width:${r.w / geo.W * 100}%;height:${r.h / geo.H * 100}%;display:flex;align-items:center;justify-content:center;cursor:pointer;">${cellText(n, i)}</div>`; }).join('');
    return `<div style="position:relative;width:min(100%,${(58 * geo.W / geo.H).toFixed(1)}vh);aspect-ratio:${geo.W}/${geo.H};margin:0 auto;border-radius:8px;overflow:hidden;border:1px solid rgba(255,255,255,.2);">${_belHallSvg(spec, geo, names.length, colors)}${cl}${isMini ? '' : bookLabels()}</div>`;
  };
  const cells = mode !== 'pitch' ? '' : names.map((n, i) => {
    const o = at[i], first = o[0], bad = o.length > 1, c = first ? (bad ? ['rgba(229,57,53,.75)', '#ff6b66'] : _belBlockColor(first)) : null, own = first && !bad && out && first.kind === 'spiel' && _belLayout(first.spielform, first.team);
    return `<div onclick="belPartTap('${escJs(v.id)}',${i})" style="position:relative;z-index:1;border:1px dashed rgba(255,255,255,.35);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:4px;min-height:44px;cursor:pointer;background:${c && !own ? c[0] : 'transparent'};">${cellText(n, i)}</div>`;
  }).join('');
  const corner = (v, h) => `<div style="position:absolute;${v}:0;${h}:0;width:5%;aspect-ratio:1;border:2px solid rgba(255,255,255,.4);border-${v}-${h}-radius:0;border-${v === 'top' ? 'top' : 'bottom'}:0;border-${h}:0;border-radius:${v === 'top' ? (h === 'left' ? '0 0 100% 0' : '0 0 0 100%') : (h === 'left' ? '0 100% 0 0' : '100% 0 0 0')};"></div>`;
  const decoPitch = out && sport === 'fussball' ? `<div style="position:absolute;inset:0;pointer-events:none;">${corner('top', 'left')}${corner('top', 'right')}${corner('bottom', 'left')}${corner('bottom', 'right')}<div style="position:absolute;top:50%;left:0;right:0;border-top:2px solid rgba(255,255,255,.3);"></div><div style="position:absolute;left:50%;top:50%;width:26.9%;aspect-ratio:1;transform:translate(-50%,-50%);border:2px solid rgba(255,255,255,.3);border-radius:50%;"></div>${[0, 1].map(i => `<div style="position:absolute;left:20.35%;right:20.35%;${i ? 'bottom' : 'top'}:0;height:15.71%;border:2px solid rgba(255,255,255,.3);${i ? 'border-bottom' : 'border-top'}:0;"></div><div style="position:absolute;left:36.55%;right:36.55%;${i ? 'bottom' : 'top'}:0;height:5.24%;border:2px solid rgba(255,255,255,.3);${i ? 'border-bottom' : 'border-top'}:0;"></div>`).join('')}</div>` : '';
  const deco = mode === 'pitch' ? decoPitch : '';
  const sel = v.id === BEL.venueId;
  if (mini) { // kleine Vorschau: Name + Zustand zur gewählten Uhrzeit, Tippen macht sie zum großen Hauptfeld
    const n = at.length, used = at.filter(o => o.length).length, closed = at.some(o => o.some(b => b.isClosure)), bad2 = at.some(o => o.length > 1);
    const st = closed ? ['gesperrt', '#ef5350'] : bad2 ? ['Konflikt', '#ef5350'] : used === 0 ? ['frei', '#2d9a5c'] : used === n ? ['belegt', '#e5a028'] : ['teils belegt', '#e5a028'];
    return `<div onclick="belPickVenue('${escJs(v.id)}')" style="flex:none;width:${innerWidth < 700 ? 112 : 128}px;cursor:pointer;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:8px;">
      <div style="font-size:calc(13px*var(--fs,1));font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:5px;">${esc(v.name)}</div><div style="font-size:calc(10px*var(--fs,1));color:var(--text-3);margin:-4px 0 5px;">${esc(_belTypeHint(v))}</div>
      <div style="${mode === 'pitch' ? 'pointer-events:none;' : 'pointer-events:none;'}">${mode !== 'pitch' ? hallHtml(true) : `<div style="position:relative;border:1px solid rgba(255,255,255,.5);border-radius:6px;background:${floor};overflow:hidden;">${deco}<div style="position:relative;display:grid;grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${rows},1fr);aspect-ratio:68/105;">${cells}${out && sport === 'fussball' ? _belFieldsOverlay(v, at, cols, rows, 105 / 68) : ''}</div></div>`}</div>
      <div style="display:flex;align-items:center;gap:5px;margin-top:6px;font-size:calc(11px*var(--fs,1));color:var(--text-2);"><i style="width:8px;height:8px;border-radius:50%;background:${st[1]};display:inline-block;"></i>${st[0]}</div></div>`;
  }
  return `<div style="background:var(--surface);border:1px solid ${sel ? 'var(--accent)' : 'var(--border)'};${sel ? 'box-shadow:0 0 0 1px var(--accent),0 0 16px rgba(47,208,143,.2);' : ''}border-radius:14px;padding:10px;width:100%;">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;"><b style="font-size:calc(16px*var(--fs,1));cursor:pointer;flex:1;" onclick="belPickVenue('${escJs(v.id)}')" title="Für den Zeitstrahl auswählen">${esc(v.name)} <span style="font-size:calc(11px*var(--fs,1));font-weight:600;color:var(--text-3);">${esc(_belTypeHint(v))}</span></b>${_belIsAdmin() ? '<button class="bpl gy" style="padding:4px 10px;" onclick="belOpenVenues(&quot;'+escJs(v.id)+'&quot;)" title="Beschriften">Beschriften</button>' : ''}</div>
    ${mode !== 'pitch' ? hallHtml(false) : `<div style="position:relative;border:2px solid rgba(255,255,255,.55);border-radius:8px;background:${floor};overflow:hidden;">
      ${deco}<div style="position:relative;display:grid;grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${rows},minmax(84px,1fr));aspect-ratio:68/105;">${cells}${out && sport === 'fussball' ? _belFieldsOverlay(v, at, cols, rows, 105 / 68) : ''}${bookLabels()}</div>
    </div>`}</div>`;
}
function _belPitches(venues) {
  const main = venues.find(x => x.id === BEL.venueId) || venues[0], wide = innerWidth >= 900;
  const big = _belCourtSpec(main) ? 560 : Math.round(Math.max(250, Math.min(400, (innerHeight - (_belBarOpen() ? 230 : 90) - 250) * 68 / 105))); // Hauptplatz passt möglichst ohne Scrollen
  // Feste Reihenfolge: die gewählte Karte wird an ihrer Stelle groß, alle anderen bleiben klein drumherum und rutschen nicht mehr um
  return `<div id="belPitches" style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start;">
    ${venues.length > 1 ? `<div class="belHelp" style="width:100%;">Antippen zum Vergrößern</div>` : ''}
    ${venues.map(x => x === main ? `<div style="width:${wide ? big + 'px' : '100%'};max-width:100%;flex:none;">${_belPitchHtml(x)}</div>` : _belPitchHtml(x, true)).join('')}</div>`;
}
// Zeitstrahl der Übersicht: Standard Mo–Fr 16–22 Uhr, Sa/So 8–22 Uhr; erweitert sich automatisch um Zeitfenster außerhalb
function _belSetRange(venues) {
  const wd = _belWd(_belParse(BEL.date));
  let lo = (wd >= 6 ? 8 : 16) * 60, hi = 22 * 60;
  venues.forEach(v => _belOcc(v.id, BEL.date).forEach(b => { lo = Math.min(lo, _belMin(b.start_time)); hi = Math.max(hi, _belMin(b.end_time)); }));
  lo = Math.min(lo, BEL.t); hi = Math.max(hi, BEL.t + 15);
  BEL.h0 = Math.max(BEL_H0, Math.floor(lo / 60)); BEL.h1 = Math.min(BEL_H1, Math.max(BEL.h0 + 1, Math.ceil(hi / 60)));
}
function belPickVenue(id) { BEL.venueId = id; _belRender(); }
function _belOverview(venues) {
  const selV = venues.find(x => x.id === BEL.venueId) || venues[0];
  _belSetRange(selV ? [selV] : []);
  const span = (BEL.h1 - BEL.h0) * 60, pct = m => ((m - BEL.h0 * 60) / span * 100);
  const rows = (selV ? [selV] : []).flatMap(v => _belPartNames(v).map((n, i) => {
    const bl = _belOcc(v.id, BEL.date).filter(b => (b.parts || [0]).includes(i)).map(b => {
      const l = pct(_belMin(b.start_time)), w = pct(_belMin(b.end_time)) - l, bad = _belConflicts(_belOcc(v.id, BEL.date)).has(b.id);
      return `<div style="position:absolute;left:${l}%;width:${w}%;top:1px;bottom:1px;border-radius:3px;background:${bad ? '#e53935' : _belBlockColor(b)[1]};"></div>`;
    }).join('');
    return `<div style="display:flex;align-items:center;gap:6px;height:16px;"><div style="width:84px;flex:none;font-size:calc(10px*var(--fs,1));color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:right;">${esc(n)}</div><div style="position:relative;flex:1;height:12px;background:rgba(128,128,128,.14);border-radius:3px;">${bl}</div></div>`;
  })).join('');
  const ticks = []; for (let h = BEL.h0; h <= BEL.h1; h += 2) ticks.push(`<span style="position:absolute;left:${pct(h * 60)}%;transform:translateX(-50%);">${String(h).padStart(2, '0')}</span>`);
  const legend = [['training', 'Training'], ['spiel', 'Spiel'], ['twin', 'Twin'], ['fest', 'Spielfest']].map(([k, l]) => `<span style="display:inline-flex;align-items:center;gap:4px;font-size:calc(10px*var(--fs,1));color:var(--text-2);"><i style="width:10px;height:10px;border-radius:3px;background:${BEL_COL[k][1]};display:inline-block;"></i>${l}</span>`).join('');
  return _belPitches(venues);
}
// Untere Leiste (Zeitstrahl + Schieber): feste Fußzeile unter den Feldern, einklappbar (Zustand wird gemerkt)
const _belBarOpen = () => { const v = localStorage.getItem('ac_bel_bar'); return v === null ? innerWidth >= 700 : v === '1'; };
function belToggleBar() { localStorage.setItem('ac_bel_bar', _belBarOpen() ? '0' : '1'); _belRender(); }
function _belBar(venues) {
  const selV = venues.find(x => x.id === BEL.venueId) || venues[0];
  _belSetRange(selV ? [selV] : []);
  const span = (BEL.h1 - BEL.h0) * 60, pct = m => ((m - BEL.h0 * 60) / span * 100);
  const slider = `<div style="display:flex;align-items:center;gap:10px;"><b id="belTimeLbl" style="font-size:calc(20px*var(--fs,1));font-family:'Barlow Condensed',sans-serif;min-width:62px;">${_belT(BEL.t)}</b><input type="range" id="belRange" min="${BEL.h0 * 60}" max="${BEL.h1 * 60 - 15}" step="15" value="${BEL.t}" oninput="belSetTime(this.value)" style="flex:1;accent-color:var(--accent);"><button class="bpl gy" onclick="belNow()">Jetzt</button>${_belBarOpen() ? '' : '<button class="bpl gy" onclick="belToggleBar()" title="Ausklappen" aria-label="Leiste ausklappen">▲</button>'}</div>`;
  if (!_belBarOpen()) return `<div id="belBar" style="flex:none;background:var(--surface);border-top:1px solid var(--border);padding:8px 14px;">${slider}</div>`;
  const rows = (selV ? [selV] : []).flatMap(v => _belPartNames(v).map((n, i) => {
    const bl = _belOcc(v.id, BEL.date).filter(b => (b.parts || [0]).includes(i)).map(b => {
      const l = pct(_belMin(b.start_time)), w = pct(_belMin(b.end_time)) - l, bad = _belConflicts(_belOcc(v.id, BEL.date)).has(b.id);
      return `<div style="position:absolute;left:${l}%;width:${w}%;top:1px;bottom:1px;border-radius:3px;background:${bad ? '#e53935' : _belBlockColor(b)[1]};"></div>`;
    }).join('');
    return `<div style="display:flex;align-items:center;gap:6px;height:16px;"><div style="width:84px;flex:none;font-size:calc(10px*var(--fs,1));color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:right;">${esc(n)}</div><div style="position:relative;flex:1;height:12px;background:rgba(128,128,128,.14);border-radius:3px;">${bl}</div></div>`;
  })).join('');
  const ticks = []; for (let h = BEL.h0; h <= BEL.h1; h += 2) ticks.push(`<span style="position:absolute;left:${pct(h * 60)}%;transform:translateX(-50%);">${String(h).padStart(2, '0')}</span>`);
  const legend = [['training', 'Training'], ['spiel', 'Spiel'], ['twin', 'Twin'], ['fest', 'Spielfest']].map(([k, l]) => `<span style="display:inline-flex;align-items:center;gap:4px;font-size:calc(10px*var(--fs,1));color:var(--text-2);"><i style="width:10px;height:10px;border-radius:3px;background:${BEL_COL[k][1]};display:inline-block;"></i>${l}</span>`).join('');
  return `<div id="belBar" style="flex:none;background:var(--surface);border-top:1px solid var(--border);padding:10px 14px;box-shadow:0 -6px 20px rgba(0,0,0,.25);">
    <div style="display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:8px;"><b style="font-size:calc(13px*var(--fs,1));">Belegung am ${_belLabelDate(BEL.date)}<span>${selV ? ' · ' + esc(selV.name) : ''}</span></b><div style="display:flex;gap:10px;align-items:center;">${legend}<button class="bpl gy" style="padding:4px 10px;" onclick="belToggleBar()" title="Einklappen" aria-label="Leiste einklappen">▼</button></div></div>
    <div style="position:relative;" id="belTrack">
      <div style="position:relative;" id="belMini" onclick="belMiniTap(event)">${rows || '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);">Noch nichts eingetragen.</div>'}
        <div id="belCursor" style="position:absolute;top:-3px;bottom:-3px;left:calc(90px + (100% - 90px) * ${(BEL.t - BEL.h0 * 60) / span});width:2px;background:#fff;box-shadow:0 0 6px rgba(0,0,0,.6);pointer-events:none;"></div></div>
      <div style="margin:4px 0 0 90px;position:relative;height:14px;font-size:calc(10px*var(--fs,1));color:var(--text-3);">${ticks.join('')}</div>
    </div>
    ${slider}
  </div>`;
}
function belSetTime(v) {
  BEL.t = +v;
  const venues = _belVenues(), span = (BEL.h1 - BEL.h0) * 60;
  const pit = document.getElementById('belPitches'); if (pit) pit.outerHTML = _belPitches(venues);
  const cur = document.getElementById('belCursor'); if (cur) cur.style.left = `calc(90px + (100% - 90px) * ${(BEL.t - BEL.h0 * 60) / span})`;
  const lbl = document.getElementById('belTimeLbl'); if (lbl) lbl.textContent = _belT(BEL.t);
  const r = document.getElementById('belRange'); if (r && +r.value !== BEL.t) r.value = BEL.t;
}
function belMiniTap(e) {
  const m = document.getElementById('belMini').getBoundingClientRect(), x = e.clientX - m.left - 90;
  if (x < 0) return;
  const span = (BEL.h1 - BEL.h0) * 60;
  belSetTime(Math.max(BEL.h0 * 60, Math.min(BEL.h1 * 60 - 15, Math.round((BEL.h0 * 60 + x / (m.width - 90) * span) / 15) * 15)));
}
function belNow() { const n = new Date(); BEL.date = _belIso(n); BEL.t = Math.max(BEL_H0 * 60, Math.min(BEL_H1 * 60 - 15, Math.round((n.getHours() * 60 + n.getMinutes()) / 15) * 15)); _belRender(); }
function belPartTap(venueId, i) {
  if (BEL.venueId !== venueId) { BEL.venueId = venueId; _belRender(); } // Tipp auf einen Platzteil: vorhandenes Zeitfenster öffnen, sonst neues für diesen Teil
  const v = BEL.venues.find(x => x.id === venueId), b = _belAt(v, BEL.date, BEL.t)[i][0];
  if (b) { belOpenForm(b.id); return; }
  BEL.venueId = venueId; belOpenForm();
  const m = document.getElementById('belForm'); if (!m) return;
  m._parts = new Set([i]); document.getElementById('bfVenue').value = venueId; belRenderParts();
  const h = _belQ(_belT(BEL.t)); belSetT('bfStart', h); belSetT('bfEnd', _belQ(_belT(Math.min(BEL.t + 90, 23 * 60 + 45)))); document.getElementById('bfDay').value = BEL.date;
}

// ── Spieltage im Kalender ─────────────────────────────────────────
// Spiele aus dem Belegungsplan (Häkchen „Im Kalender eintragen“, Standard an) werden dynamisch im Kalender eingeblendet:
// nichts wird doppelt gespeichert, Änderungen und Löschungen im Belegungsplan gelten sofort auch im Kalender.
// Sichtbarkeit: Vereins-Leitung (club_admin) sieht die Spiele aller Mannschaften (Vereinskalender). Trainer:innen sehen nur ihre Mannschaften:
// die Mannschaften, für die sie selbst Zeitfenster eingetragen haben (es gibt keine feste Zuordnung Trainer:in → Mannschaft), plus ihre eigenen Spiele.
let CALG = { venues: [], games: [], myTeams: [], uid: null, closures: [], semesters: [] };
async function belLoadCalendarGames() {
  CALG = { venues: [], games: [], myTeams: [], uid: null, closures: [], semesters: [] };
  if (!currentClub || !_supabase) return;
  try {
    CALG.uid = (await _supabase.auth.getUser()).data.user?.id || null;
    if (!_belIsAdmin() && CALG.uid) { const mine = await _supabase.from('club_bookings').select('team').eq('club_id', currentClub.id).eq('created_by', CALG.uid); CALG.myTeams = [...new Set((mine.data || []).map(x => x.team).filter(Boolean))]; }
    const [v, b, cl, sm] = await Promise.all([
      _supabase.from('club_venues').select('id,name,sport,kind').eq('club_id', currentClub.id),
      _supabase.from('club_bookings').select('*').eq('club_id', currentClub.id).eq('kind', 'spiel'),
      _supabase.from('club_closures').select('*').eq('club_id', currentClub.id),
      _supabase.from('club_semesters').select('*').eq('club_id', currentClub.id)
    ]);
    CALG.semesters = sm.error ? [] : (sm.data || []).filter(x => x.start_date && x.end_date).sort((x, y) => x.start_date.localeCompare(y.start_date)); // Tabelle optional
    CALG.closures = cl.error ? [] : (cl.data || []).filter(c => c.start_date && c.end_date).sort((x, y) => x.start_date.localeCompare(y.start_date));
    if (v.error || b.error) return;
    CALG.venues = v.data || [];
    CALG.games = (b.data || []).filter(x => x.in_calendar !== false).map(x => x.spielform === '9er_twin' ? { ...x, spielform: '9er' } : x);
  } catch (e) { console.warn('Spieltage laden fehlgeschlagen', e); }
}
// Spiele eines Tages (einmalige und regelmäßige) für die angegebene Sportart, nach Uhrzeit sortiert
const belCalendarIsClubView = () => _belIsAdmin();
const _belCalVisible = b => _belIsAdmin() || b.created_by === CALG.uid || (b.team && CALG.myTeams.includes(b.team));
function belCalendarTeams() { return [...new Set(CALG.games.filter(_belCalVisible).map(b => b.team).filter(Boolean))].sort(); }
function belCalendarGamesOn(iso, sport) {
  const wd = _belWd(_belParse(iso));
  return CALG.games.filter(b => {
    if (!_belCalVisible(b) || (b.released_dates || []).includes(iso)) return false;
    const v = CALG.venues.find(x => x.id === b.venue_id);
    if (!v || (v.sport || 'fussball') !== sport) return false;
    return b.repeat_weekly ? (b.weekdays || []).includes(wd) && (!b.valid_from || b.valid_from <= iso) && (!b.valid_until || b.valid_until >= iso) : b.day === iso;
  }).map(b => ({ b, venue: CALG.venues.find(x => x.id === b.venue_id) })).sort((x, y) => _belMin(x.b.start_time) - _belMin(y.b.start_time));
}

// ── Freie Plätze finden ───────────────────────────────────────────
// Sucht Plätze/Platzteile, die im gewünschten Zeitraum frei sind (einmalige und regelmäßige Termine werden berücksichtigt).
const BEL_FIND_NEED = { any: 'Egal (kleinste Einheit)', quarter: 'Ein Viertel', half: 'Eine Hälfte', all: 'Ganzer Platz / ganze Halle', '11er': '11er', '9er': '9er', '7er': '7er', '5er_twin': '5er-Twin', '7er_twin': '7er-Twin', spielfest: 'Spielfest' };
function belOpenFind() {
  document.getElementById('belFind')?.remove();
  const m = document.createElement('div'); m.id = 'belFind';
  m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9600;display:flex;overflow-y:auto;padding:14px;';
  const today = _belIso(new Date());
  m.innerHTML = `<div class="belDlg">
    <div class="belT">Freie Plätze finden</div>
    <div class="belHelp">Zeigt, wo im gewählten Zeitraum noch Platz ist. Einmalige und regelmäßige Termine werden berücksichtigt.</div>
    <label class="belL">Zeitraum (Datum)</label>
    <div class="belGrid one"><div><span class="belHelp">Von</span><input id="bfsD0" type="date" class="fc" style="margin-top:6px;" value="${esc(BEL.date || today)}"></div><div><span class="belHelp">Bis</span><input id="bfsD1" type="date" class="fc" style="margin-top:6px;" value="${esc(BEL.date || today)}"></div></div>
    <label class="belL">Uhrzeit</label>
    <div class="belGrid"><div><span class="belHelp">Von</span>${_belTsel('bfsT0', '16:00', { style: 'margin-top:6px;', link: ['bfsT0', 'bfsT1'] })}</div><div><span class="belHelp">Bis</span>${_belTsel('bfsT1', '18:00', { style: 'margin-top:6px;', link: ['bfsT0', 'bfsT1'] })}</div></div>
    <label class="belL">Benötigte Fläche oder Spielform</label>
    <select id="bfsNeed" class="fc"></select>
    <div class="belAct"><button class="bpl gy" onclick="document.getElementById('belFind').remove()">Schließen</button><button class="bpl gr" onclick="belRunFind()">🔍 Suchen</button></div>
    <div id="bfsRes" style="margin-top:22px;"></div></div>`;
  document.body.appendChild(m);
  m.addEventListener('click', e => { if (e.target === m) m.remove(); });
  _belDateLink('bfsD0', 'bfsD1');
  belFindSport(BEL.kind);
}
// Fläche/Art passend zur Sportart (nur Fußball hat Spielformen)
function belFindSport(keepKind) {
  const sp = BEL.sport;
  document.getElementById('bfsNeed').innerHTML = Object.entries(BEL_FIND_NEED).filter(([k]) => sp === 'fussball' || ['any', 'quarter', 'half', 'all'].includes(k)).map(([k, l]) => `<option value="${k}">${k === 'all' ? (sp === 'fussball' ? l : 'Ganze Anlage') : l}</option>`).join('');
}
// Teile-Gruppen, die für den gewünschten Bedarf in Frage kommen
function _belFindGroups(n, need) {
  const all = Array.from({ length: n }, (_, i) => i);
  const forms = BEL_NEED[need];
  const k = forms || (need === 'all' ? 'all' : need === 'half' ? 'half' : 'one');
  if (k === 'all' || n === 1) return [all];
  if (k === 'half') return n === 4 ? [[0, 1], [2, 3]] : all.map(i => [i]);
  return all.map(i => [i]);
}
function _belFree(v, iso, t0, t1, group) { // frei, wenn kein Termin den Zeitraum auf einem dieser Teile berührt
  return !_belOcc(v.id, iso).some(b => _belMin(b.start_time) < t1 && t0 < _belMin(b.end_time) && (b.parts || [0]).some(p => group.includes(p)));
}
function _belSearch(d0, d1, t0, t1, need, kind, sport, limit) {
  const venues = BEL.venues.filter(v => (kind === 'any' || v.kind === kind) && (v.sport || 'fussball') === sport), res = [];
  for (let d = d0, i = 0; d <= d1 && i < 62 && res.length < limit; d = _belAdd(d, 1), i++)
    venues.forEach(v => { const names = _belPartNames(v); _belFindGroups(names.length, need).forEach(g => { if (_belFree(v, d, t0, t1, g)) res.push({ v, iso: d, g, label: names.length === 1 ? v.name : g.map(x => names[x]).join(' + '), rel: _belRelBookings(v.id, d).filter(b => _belMin(b.start_time) < t1 && t0 < _belMin(b.end_time) && (b.parts || [0]).some(p => g.includes(p))).map(b => b.team || _belTitle(b))[0] || '' }); }); });
  return res;
}
function belRunFind() {
  const g = id => document.getElementById(id), out = g('bfsRes');
  const d0 = g('bfsD0').value, d1 = g('bfsD1').value || d0, t0s = g('bfsT0').value, t1s = g('bfsT1').value;
  if (!d0 || !t0s || !t1s || d1 < d0 || t1s <= t0s) { out.innerHTML = '<div style="color:#f87171;font-size:calc(13px*var(--fs,1));">Bitte Datum und Uhrzeit prüfen („Bis“ muss nach „Von“ liegen).</div>'; return; }
  const kind = 'any', sport = BEL.sport, need = g('bfsNeed').value, t0 = _belMin(t0s), t1 = _belMin(t1s);
  if (!BEL.venues.some(v => (v.sport || 'fussball') === sport)) { out.innerHTML = '<div style="font-size:calc(13px*var(--fs,1));color:var(--text-2);">Dafür ist noch kein Platz bzw. keine Halle angelegt.</div>'; return; }
  const res = _belSearch(d0, d1, t0, t1, need, kind, sport, 40);
  BEL._find = { res, t0s, t1s, kind, sport };
  if (!res.length) {
    const nx = _belSearch(_belAdd(d1, 1), _belAdd(d1, 60), t0, t1, need, kind, sport, 1)[0];
    out.innerHTML = `<div style="background:rgba(229,57,53,.12);border:1px solid #e53935;border-radius:12px;padding:16px 18px;font-size:calc(14px*var(--fs,1));line-height:1.6;"><b>Nichts frei</b> von ${t0s} bis ${t1s} im gewählten Zeitraum.${nx ? `<br>Nächster freier Termin: <a style="cursor:pointer;text-decoration:underline;" onclick="belFindPick(-1)"><b>${_belLabelDate(nx.iso)} · ${esc(nx.label)}</b></a>` : '<br>In den nächsten 60 Tagen ist ebenfalls nichts frei.'}</div>`;
    BEL._find.next = nx; return;
  }
  out.innerHTML = `<div class="belHelp" style="margin-bottom:12px;"><b>${res.length >= 40 ? 'Die ersten 40 Treffer' : res.length + (res.length === 1 ? ' Treffer' : ' Treffer')}</b> – antippen, um ein Zeitfenster anzulegen:</div>` + res.map((r, i) => `<button type="button" class="bpl gy belHit" onclick="belFindPick(${i})"><span><span class="ok">● frei</span><b>${esc(r.label)}</b><small>${esc(r.v.name)}</small>${r.rel ? `<small style="color:#2d9a5c;opacity:1;">freigegeben von ${esc(r.rel)}</small>` : ''}</span><span class="r">${_belLabelDate(r.iso)}<small>${t0s}–${t1s} Uhr</small></span></button>`).join('');
}
function belFindPick(i) {
  const f = BEL._find; if (!f) return; const r = i < 0 ? f.next : f.res[i]; if (!r) return;
  document.getElementById('belFind')?.remove();
  BEL.kind = r.v.kind; BEL.sport = f.sport; BEL.venueId = r.v.id; BEL.date = r.iso; _belRender();
  belOpenForm();
  const m = document.getElementById('belForm'); if (!m) return;
  document.getElementById('bfVenue').value = r.v.id; m._parts = new Set(r.g); m._half = undefined; belRenderParts();
  belSetT('bfStart', f.t0s); belSetT('bfEnd', f.t1s); document.getElementById('bfDay').value = r.iso;
}

// ── Sperrzeiten (nur Vereins-Leitung trägt ein; alle Mitglieder sehen sie im Kalender und im Belegungsplan) ──
const _belDe = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
function belClosureScope(c) { // lesbare Angabe, was gesperrt ist
  const ids = c.venue_ids || [], all = (CALG.venues.length ? CALG.venues : BEL.venues);
  if (!ids.length) return 'Ganze Anlage';
  return ids.map(id => all.find(v => v.id === id)?.name).filter(Boolean).join(', ') || 'Einzelne Plätze';
}
async function belOpenClosures() {
  if (!currentClub) return;
  if (!CALG.venues.length) await belLoadCalendarGames();
  document.getElementById('belClosures')?.remove();
  _belCss();
  const admin = _belIsAdmin(), m = document.createElement('div'); m.id = 'belClosures';
  m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9700;display:flex;overflow-y:auto;padding:14px;';
  const today = _belIso(new Date()), sport = _belCurSport(), sIds = (CALG.venues || []).filter(v => (v.sport || 'fussball') === sport).map(v => v.id), list = (CALG.closures || []).filter(c => c.end_date >= today && (!(c.venue_ids || []).length || c.venue_ids.some(id => sIds.includes(id))));
  const rows = list.length ? list.map(c => `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;border:1px solid var(--border);border-left:4px solid #e53935;border-radius:12px;padding:12px 14px;margin-bottom:10px;">
      <div style="min-width:0;"><b>${esc(belClosureScope(c))}</b><div class="belHelp">${_belDe(c.start_date)}${c.end_date !== c.start_date ? ' – ' + _belDe(c.end_date) : ''}${c.start_time ? ' · ' + _belHm(c.start_time) + '–' + _belHm(c.end_time || '23:59') : ''}${c.reason ? ' · ' + esc(c.reason) : ''}</div></div>
      ${admin ? `<button class="bpl gy" style="color:#f87171;border-color:rgba(248,113,113,.45);padding:8px 14px;" onclick="belDeleteClosure('${escJs(c.id)}')">Löschen</button>` : ''}</div>`).join('') : '<div class="belHelp">Aktuell sind keine Sperrzeiten eingetragen.</div>';
  const venues = (CALG.venues || []).filter(v => (v.sport || 'fussball') === sport).sort((a, b) => (a.sport || 'fussball').localeCompare(b.sport || 'fussball') || (a.kind || '').localeCompare(b.kind || '') || a.name.localeCompare(b.name));
  m.innerHTML = `<div class="belDlg">
    <div class="belT">Sperrzeiten</div>
    <div class="belHelp">Ist ein Platz oder die ganze Anlage gesperrt (Ferien, Unwetter, Platzpflege), sehen das alle Trainer:innen im Kalender und im Belegungsplan.</div>
    <label class="belL">Eingetragen</label>${rows}
    ${admin ? `<div style="border-top:1px solid var(--border);margin-top:18px;"></div>
    <div class="belT" style="font-size:calc(20px*var(--fs,1));margin-top:20px;">Neue Sperrzeit</div>
    <label class="belL">Zeitraum</label>
    <div class="belGrid one"><div><span class="belHelp">Von</span><input id="bclD0" type="date" class="fc" style="margin-top:6px;" value="${today}"></div><div><span class="belHelp">Bis</span><input id="bclD1" type="date" class="fc" style="margin-top:6px;" value="${today}"></div></div>
    <label class="belL">Uhrzeit (optional, leer = ganztägig)</label>
    <div class="belGrid"><div><span class="belHelp">Von</span>${_belTsel('bclT0', '', { style: 'margin-top:6px;', empty: true })}</div><div><span class="belHelp">Bis</span>${_belTsel('bclT1', '', { style: 'margin-top:6px;', empty: true })}</div></div>
    <label class="belL">Was ist gesperrt?</label>
    <label style="display:flex;align-items:center;gap:10px;padding:12px 14px;border:1px solid var(--border);border-radius:12px;cursor:pointer;margin-bottom:8px;"><input id="bclAll" type="checkbox" checked onchange="document.querySelectorAll('.bclV').forEach(c=>{c.disabled=this.checked;if(this.checked)c.checked=false})" style="width:18px;height:18px;accent-color:#2d9a5c;"><b>Ganze Anlage</b> <span class="belHelp">(alle ${esc(_sportLabel(sport))}-Plätze und -Hallen)</span></label>
    ${venues.map((v, i) => (i === 0 || (venues[i - 1].sport || 'fussball') !== (v.sport || 'fussball') ? `<div class="belHelp" style="margin:14px 0 2px;font-weight:700;">${esc(_sportLabel(v.sport || 'fussball'))}</div>` : '') + `<label style="display:flex;align-items:center;gap:10px;padding:10px 14px;cursor:pointer;"><input class="bclV" type="checkbox" value="${esc(v.id)}" disabled style="width:18px;height:18px;accent-color:#2d9a5c;">${esc(v.name)} <span class="belHelp">${_belNoun(v.kind, v.sport).art}</span></label>`).join('')}
    <label class="belL">Grund (optional)</label><input id="bclWhy" class="fc" list="bclWhyL" maxlength="80" placeholder="z. B. Winterpause, Unwetter, Platzpflege"><datalist id="bclWhyL"><option value="Ferien"><option value="Winterpause"><option value="Unwetter"><option value="Platzpflege"></datalist>` : ''}
    <div class="belAct"><button class="bpl gy" onclick="document.getElementById('belClosures').remove()">${admin ? 'Abbrechen' : 'Schließen'}</button>${admin ? '<button class="bpl gr" onclick="belSaveClosure()">Sperrzeit eintragen</button>' : ''}</div></div>`;
  document.body.appendChild(m);
  m.addEventListener('click', e => { if (e.target === m) m.remove(); });
  _belDateLink('bclD0', 'bclD1');
}
async function _belAfterClosureChange() {
  document.getElementById('belClosures')?.remove();
  await belLoadCalendarGames();
  if (document.getElementById('belOverlay')) { await _belLoad(); _belRender(); }
  if (document.getElementById('page-calendar')?.classList.contains('active') && typeof paintCalendar === 'function') paintCalendar();
}
// ── Semester-/Vorlesungszeiten (Vereins-Leitung trägt die Zeiten ihrer Hochschule selbst ein) ──
async function belOpenSemesters() {
  if (!currentClub) return;
  if (!CALG.venues.length && !(CALG.semesters || []).length) await belLoadCalendarGames();
  document.getElementById('belSemesters')?.remove(); _belCss();
  const admin = _belIsAdmin(), list = CALG.semesters || [], lastHs = (list[list.length - 1] || {}).hochschule || '';
  const m = document.createElement('div'); m.id = 'belSemesters';
  m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9700;display:flex;overflow-y:auto;padding:14px;';
  const rows = list.length ? list.map(x => `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;border:1px solid var(--border);border-left:4px solid ${x.kind === 'frei' ? 'rgba(142,99,217,.55)' : '#8e63d9'};border-radius:12px;padding:12px 14px;margin-bottom:10px;">
      <div style="min-width:0;"><b>${esc(x.name)}</b><div class="belHelp">${x.hochschule ? esc(x.hochschule) + ' · ' : ''}${x.kind === 'frei' ? 'vorlesungsfrei' : 'Vorlesungszeit'} · ${_belDe(x.start_date)} – ${_belDe(x.end_date)}</div></div>
      ${admin ? `<button class="bpl gy" style="color:#f87171;border-color:rgba(248,113,113,.45);padding:8px 14px;" onclick="belDeleteSemester('${escJs(x.id)}')">Löschen</button>` : ''}</div>`).join('') : '<div class="belHelp">Noch keine Semesterzeiten eingetragen.</div>';
  m.innerHTML = `<div class="belDlg">
    <div class="belT">Semester- und Vorlesungszeiten</div>
    <div class="belHelp">Termine bitte von der Seite deiner Hochschule übernehmen. Alle Vereinsmitglieder sehen sie im Kalender, wenn das Häkchen „Semester-/Vorlesungszeiten anzeigen“ gesetzt ist.</div>
    <label class="belL">Eingetragen</label>${rows}
    ${admin ? `<div style="border-top:1px solid var(--border);margin-top:18px;"></div>
    <div class="belT" style="font-size:calc(20px*var(--fs,1));margin-top:20px;">Neuer Zeitraum</div>
    <label class="belL">Hochschule (optional)</label><input id="bsmHs" class="fc" maxlength="80" placeholder="z. B. Universität Musterstadt" value="${esc(lastHs)}">
    <label class="belL">Bezeichnung</label><input id="bsmName" class="fc" maxlength="80" placeholder="z. B. Vorlesungszeit WS 26/27">
    <label class="belL">Art</label><select id="bsmKind" class="fc"><option value="vorlesung">Vorlesungszeit</option><option value="frei">Vorlesungsfreie Zeit</option></select>
    <label class="belL">Zeitraum</label>
    <div class="belGrid one"><div><span class="belHelp">Von</span><input id="bsmD0" type="date" class="fc" style="margin-top:6px;"></div><div><span class="belHelp">Bis</span><input id="bsmD1" type="date" class="fc" style="margin-top:6px;"></div></div>` : ''}
    <div class="belAct"><button class="bpl gy" onclick="document.getElementById('belSemesters').remove()">${admin ? 'Abbrechen' : 'Schließen'}</button>${admin ? '<button class="bpl gr" id="bsmSave" onclick="belSaveSemester()">Eintragen</button>' : ''}</div></div>`;
  document.body.appendChild(m);
  m.addEventListener('click', e => { if (e.target === m) m.remove(); });
  _belDateLink('bsmD0', 'bsmD1', true); // Semester laufen: Von darf auch in der Vergangenheit liegen, Bis nie vor Von
}
async function belSaveSemester() {
  if (!_belIsAdmin()) return;
  const g = id => document.getElementById(id), name = g('bsmName').value.trim(), d0 = g('bsmD0').value, d1 = g('bsmD1').value || d0;
  if (!name) { showToast('Bitte eine Bezeichnung eingeben (z. B. Vorlesungszeit WS 26/27).', 'err'); return; }
  if (!d0) { showToast('Bitte ein Von-Datum wählen.', 'err'); return; }
  if (d1 < d0) { showToast('„Bis“ darf nicht vor „Von“ liegen.', 'err'); return; }
  const btn = g('bsmSave'); if (btn) { btn.disabled = true; btn.textContent = 'Speichere …'; }
  const { error } = await _supabase.from('club_semesters').insert({ club_id: currentClub.id, hochschule: g('bsmHs').value.trim() || null, name, kind: g('bsmKind').value, start_date: d0, end_date: d1 });
  if (error) { if (btn) { btn.disabled = false; btn.textContent = 'Eintragen'; } showToast('Speichern hat nicht geklappt (ist die Datenbank aktualisiert?).', 'err'); console.warn(error); return; }
  showToast('Zeitraum eingetragen'); await _belAfterSemesterChange();
}
async function belDeleteSemester(id) {
  if (!_belIsAdmin() || !confirm('Diesen Zeitraum löschen?')) return;
  const { error } = await _supabase.from('club_semesters').delete().eq('id', id);
  if (error) { showToast('Löschen hat nicht geklappt.', 'err'); return; }
  showToast('Gelöscht'); await _belAfterSemesterChange();
}
async function _belAfterSemesterChange() {
  document.getElementById('belSemesters')?.remove();
  await belLoadCalendarGames();
  if (document.getElementById('page-calendar')?.classList.contains('active') && typeof paintCalendar === 'function') paintCalendar();
}
async function belSaveClosure() {
  const g = id => document.getElementById(id), d0 = g('bclD0').value, d1 = g('bclD1').value || d0, t0 = g('bclT0').value, t1 = g('bclT1').value;
  if (!d0 || d1 < d0) { showToast('Bitte den Zeitraum prüfen (Bis nicht vor Von).', 'err'); return; }
  if (d0 < _belIso(new Date())) { showToast('Eine Sperrzeit kann nicht in der Vergangenheit beginnen. Bitte heute oder später wählen.', 'err'); return; }
  if ((t0 || t1) && (!t0 || !t1 || t1 <= t0)) { showToast('Bitte beide Uhrzeiten angeben („Bis“ nach „Von“) oder beide leer lassen.', 'err'); return; }
  const sport = _belCurSport(), mine = (CALG.venues || []).filter(v => (v.sport || 'fussball') === sport).map(v => v.id), multi = new Set((CALG.venues || []).map(v => v.sport || 'fussball')).size > 1;
  const ids = g('bclAll').checked ? (multi ? mine : []) : [...document.querySelectorAll('.bclV:checked')].map(c => c.value);
  if (!g('bclAll').checked && !ids.length) { showToast('Bitte „Ganze Anlage“ oder mindestens einen Platz wählen.', 'err'); return; }
  const { error } = await _supabase.from('club_closures').insert({ club_id: currentClub.id, venue_ids: ids, start_date: d0, end_date: d1, start_time: t0 || null, end_time: t1 || null, reason: g('bclWhy').value.trim() || null });
  if (error) { showToast('Speichern hat nicht geklappt (ist die Datenbank aktualisiert?).', 'err'); console.warn(error); return; }
  showToast('Sperrzeit eingetragen');
  await _belAfterClosureChange();
}
async function belDeleteClosure(id) {
  if (!confirm('Diese Sperrzeit löschen?')) return;
  const { error } = await _supabase.from('club_closures').delete().eq('id', id);
  if (error) { showToast('Löschen hat nicht geklappt.', 'err'); return; }
  showToast('Sperrzeit gelöscht');
  await _belAfterClosureChange();
}

// ── Termin freigeben (z. B. Training fällt aus) ───────────────────
// Einzelne Tage eines Zeitfensters werden freigegeben (Spalte released_dates), die Serie bleibt. Freigegebene Zeiten gelten überall als frei.
function _belIsOccurrence(b, iso) {
  return b.repeat_weekly ? (b.weekdays || []).includes(_belWd(_belParse(iso))) && (!b.valid_from || b.valid_from <= iso) && (!b.valid_until || b.valid_until >= iso) : b.day === iso;
}
function _belReleaseHtml(b) {
  const rel = [...(b.released_dates || [])].sort(), def = _belIsOccurrence(b, BEL.date) ? BEL.date : (b.repeat_weekly ? (() => { let d = _belIso(new Date()); for (let i = 0; i < 8 && !_belIsOccurrence(b, d); i++) d = _belAdd(d, 1); return d; })() : (b.day || BEL.date));
  return `<label class="belL">Termin freigeben (z. B. Training fällt aus)</label>
    <div class="belHelp">Die Zeit erscheint dann für alle als frei und taucht bei „Freie Plätze“ auf. ${b.repeat_weekly ? 'Die Serie bleibt bestehen.' : ''}</div>
    <div style="display:flex;gap:12px;margin-top:12px;"><input id="bfRelDay" type="date" class="fc" style="flex:1;" value="${esc(def)}"><button type="button" class="bpl gy" style="flex:none;" onclick="belRelease('${escJs(b.id)}')">Freigeben</button></div>
    ${rel.length ? `<div class="belRow" style="margin-top:12px;">${rel.map(d => `<span style="display:inline-flex;align-items:center;gap:8px;border:1px dashed rgba(45,154,92,.8);border-radius:10px;padding:6px 10px;font-size:calc(13px*var(--fs,1));">freigegeben ${_belDe(d)} <a style="cursor:pointer;text-decoration:underline;" onclick="belUnrelease('${escJs(b.id)}','${d}')">zurücknehmen</a></span>`).join('')}</div>` : ''}`;
}
async function _belSaveReleased(b, arr) {
  const { error } = await _supabase.from('club_bookings').update({ released_dates: arr }).eq('id', b.id);
  if (error) { showToast('Speichern hat nicht geklappt (ist die Datenbank aktualisiert?).', 'err'); console.warn(error); return false; }
  await _belLoad(); _belRender(); belOpenForm(b.id); return true;
}
async function belRelease(id) {
  const b = BEL.bookings.find(x => x.id === id), iso = document.getElementById('bfRelDay').value; if (!b) return;
  if (!iso || !_belIsOccurrence(b, iso)) { showToast('An diesem Tag findet das Zeitfenster nicht statt.', 'err'); return; }
  if ((b.released_dates || []).includes(iso)) { showToast('Dieser Tag ist schon freigegeben.'); return; }
  if (await _belSaveReleased(b, [...(b.released_dates || []), iso])) showToast('Freigegeben am ' + _belDe(iso));
}
async function belUnrelease(id, iso) {
  const b = BEL.bookings.find(x => x.id === id); if (!b) return;
  const clash = _belOcc(b.venue_id, iso).filter(o => o.id !== b.id && _belOverlap(o, b));
  if (clash.length && !confirm('Die Zeit ist inzwischen belegt (' + clash.map(c => _belTitle(c)).join(', ') + '). Trotzdem zurücknehmen? Dann gibt es eine Doppelbelegung.')) return;
  if (await _belSaveReleased(b, (b.released_dates || []).filter(d => d !== iso))) showToast('Freigabe zurückgenommen');
}

// ── Wochenübersicht „Freie Fläche“ ────────────────────────────────
// Je Platz und Tag: Streifen in 30-Minuten-Schritten (grün = ganz frei, gelb = teilweise, rot = belegt/gesperrt), Prozent frei und große freie Fenster.
function _belRuns(flags, t0, step, minMin) {
  const res = []; let s = null;
  flags.forEach((f, i) => { if (f && s === null) s = i; if ((!f || i === flags.length - 1) && s !== null) { const e = f ? i + 1 : i; if ((e - s) * step >= minMin) res.push({ s: t0 + s * step, e: t0 + e * step }); s = null; } });
  return res;
}
function _belFreeWeek(venues) {
  const mon = _belAdd(BEL.date, -(_belWd(_belParse(BEL.date)) - 1)), STEP = 30;
  const cards = venues.map(v => {
    const n = _belPartNames(v).length, names = _belPartNames(v), halves = n === 4 ? [[0, 1], [2, 3]] : n === 2 ? [[0], [1]] : [], rowsHtml = [];
    let freeSum = 0, allSum = 0;
    for (let i = 0; i < 7; i++) {
      const iso = _belAdd(mon, i), wk = i >= 5, w0 = (wk ? 8 : 16) * 60, w1 = 22 * 60, occ = _belOcc(v.id, iso), cells = [];
      for (let t = w0; t < w1; t += STEP) {
        const busy = new Set(); occ.forEach(b => { if (_belMin(b.start_time) < t + STEP && t < _belMin(b.end_time)) (b.parts || [0]).forEach(p => busy.add(p)); });
        cells.push(Array.from({ length: n }, (_, p) => !busy.has(p)));
      }
      const free = cells.reduce((a, c) => a + c.filter(Boolean).length, 0), all = cells.length * n; freeSum += free; allSum += all;
      const strip = cells.map(c => { const k = c.filter(Boolean).length; return `<i style="background:${k === n ? 'rgba(45,154,92,.85)' : k === 0 ? 'rgba(229,57,53,.6)' : '#e5a028'};"></i>`; }).join('');
      const chips = [];
      _belRuns(cells.map(c => c.every(Boolean)), w0, STEP, 60).forEach(r => chips.push({ g: [...names.keys()], r, l: n > 1 ? 'ganzer Platz' : 'frei' }));
      halves.forEach(h => _belRuns(cells.map(c => h.every(p => c[p]) && !c.every(Boolean)), w0, STEP, 60).forEach(r => chips.push({ g: h, r, l: h.map(p => names[p].replace(v.name, '').trim() || names[p]).join('+') })));
      rowsHtml.push(`<div class="belFw"><div class="d">${_belLabelDate(iso)}</div><div class="p">${all ? Math.round(free / all * 100) : 0} % frei</div><div class="s">${strip}</div></div>
        ${chips.length ? `<div class="belFc">${chips.sort((a, b) => a.r.s - b.r.s).map(c => `<button type="button" class="bpl gy" onclick="belFreePick('${escJs(v.id)}','${iso}','${c.g.join(',')}','${_belT(c.r.s)}','${_belT(c.r.e)}')">${esc(c.l)} · ${_belT(c.r.s)}–${_belT(c.r.e)}</button>`).join('')}</div>` : ''}`);
    }
    return `<div style="background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:18px 18px 8px;margin-bottom:16px;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;margin-bottom:10px;"><b style="font-size:calc(18px*var(--fs,1));">${esc(v.name)}</b><span class="belHelp"><b style="color:#2d9a5c;font-size:calc(15px*var(--fs,1));">${allSum ? Math.round(freeSum / allSum * 100) : 0} % frei</b> in dieser Woche</span></div>${rowsHtml.join('')}</div>`;
  }).join('');
  return `<div style="max-width:880px;margin:0 auto;"><div class="belHelp" style="margin:6px 0 14px;display:flex;gap:16px;flex-wrap:wrap;"><span><i class="belLg" style="background:rgba(45,154,92,.85);"></i>frei</span><span><i class="belLg" style="background:#e5a028;"></i>teilweise frei</span><span><i class="belLg" style="background:rgba(229,57,53,.6);"></i>belegt oder gesperrt</span><span>Werktags 16–22 Uhr, am Wochenende 8–22 Uhr. Freie Fenster antippen, um ein Zeitfenster anzulegen.</span></div>${cards}</div>`;
}
function belFreePick(venueId, iso, partsCsv, t0s, t1s) {
  const v = BEL.venues.find(x => x.id === venueId); if (!v) return;
  BEL.kind = v.kind; BEL.sport = v.sport || BEL.sport; BEL.venueId = venueId; BEL.date = iso; BEL.view = 'frei'; _belRender();
  belOpenForm();
  const m = document.getElementById('belForm'); if (!m) return;
  document.getElementById('bfVenue').value = venueId; m._parts = new Set(partsCsv.split(',').map(Number)); m._half = undefined; belRenderParts();
  belSetT('bfStart', t0s); belSetT('bfEnd', t1s); document.getElementById('bfDay').value = iso;
}

// ── Spielfeld-Grafiken für Hallen, Beach und Tennis (maßstabsgetreu, in Metern gezeichnet) ──
// Jeder Teil einer Halle ist ein vollständiges Spielfeld. Alle Maße in Metern, cw × ch = Spielfeld, m = Auslauf rundum.
// Volleyball-Halle: 18 × 9 m, Netz nur über die Feldbreite (Mitte), Angriffslinien 3 m vom Netz · Beach: 16 × 8 m Sand, blaue Bänder
// Futsal: 40 × 20 m, Mittellinie, Mittelkreis r = 3 m, Strafraum 6 m · Tennis: 23,77 × 10,97 m, Einzelfeld 8,23 m, Aufschlaglinien 6,40 m vom Netz
const _bL = 'stroke="rgba(255,255,255,.55)" stroke-width="1" fill="none" vector-effect="non-scaling-stroke"';
const _bNet = 'stroke="rgba(255,255,255,.9)" stroke-width="2" vector-effect="non-scaling-stroke"';
const _bPost = (x, y) => `<circle cx="${x}" cy="${y}" r=".3" fill="#d8dde6"/>`;
const BEL_CT = {
  vbHall: { cw: 18, ch: 9, m: 3, floor: '#0f1923', court: '#1f2e3f', lines: (x, y) =>
    `<rect x="${x}" y="${y}" width="18" height="9" ${_bL}/><line x1="${x + 6}" y1="${y}" x2="${x + 6}" y2="${y + 9}" ${_bL}/><line x1="${x + 12}" y1="${y}" x2="${x + 12}" y2="${y + 9}" ${_bL}/><line x1="${x + 9}" y1="${y - .5}" x2="${x + 9}" y2="${y + 9.5}" ${_bNet}/>${_bPost(x + 9, y - .5)}${_bPost(x + 9, y + 9.5)}` },
  beach: { cw: 16, ch: 8, m: 3, floor: '#a8964f', court: '#d9c27a', lines: (x, y) =>
    `<rect x="${x}" y="${y}" width="16" height="8" stroke="rgba(110,160,235,.85)" stroke-width="1.6" fill="none" vector-effect="non-scaling-stroke"/><line x1="${x + 8}" y1="${y - .5}" x2="${x + 8}" y2="${y + 8.5}" ${_bNet}/>${_bPost(x + 8, y - .5)}${_bPost(x + 8, y + 8.5)}` },
  futsal: { cw: 40, ch: 20, m: 2, floor: '#0f1923', court: '#1f2e3f', lines: (x, y) =>
    `<rect x="${x}" y="${y}" width="40" height="20" ${_bL}/><line x1="${x + 20}" y1="${y}" x2="${x + 20}" y2="${y + 20}" ${_bL}/><circle cx="${x + 20}" cy="${y + 10}" r="3" ${_bL}/>
    <path d="M${x} ${y + 4}A6 6 0 0 1 ${x + 6} ${y + 10}A6 6 0 0 1 ${x} ${y + 16}" ${_bL}/><path d="M${x + 40} ${y + 4}A6 6 0 0 0 ${x + 34} ${y + 10}A6 6 0 0 0 ${x + 40} ${y + 16}" ${_bL}/>
    <rect x="${x - 1}" y="${y + 8.5}" width="1" height="3" ${_bL}/><rect x="${x + 40}" y="${y + 8.5}" width="1" height="3" ${_bL}/>` },
  bbHall: { cw: 28, ch: 15, m: 2, floor: '#0f1923', court: '#76433f', lines: (x, y) => _bBasket(x, y, 28, 15, 'full') },
  bb3: { cw: 11, ch: 15, m: 2, floor: '#0f1923', court: '#27506f', lines: (x, y) => _bBasket(x, y, 11, 15, '3x3') }, // 3x3: 15 m breit, 11 m tief
  handball: { cw: 40, ch: 20, m: 2, floor: '#0f1923', court: '#1f2e3f', lines: (x, y) => _bHandball(x, y) },
  tennis: { cw: 23.77, ch: 10.97, m: 4, floor: '#0f1923', court: '#1f2e3f', lines: (x, y) => _bTennis(x, y) },
  tennisIn: { cw: 23.77, ch: 10.97, m: 4, floor: '#0f1923', court: '#1f2e3f', lines: (x, y) => _bTennis(x, y) }
};
// Basketball (FIBA): Zone 4,90 × 5,80 m, Freiwurfkreis r 1,80 m, Dreierlinie r 6,75 m (Ecken 0,90 m von der Seitenlinie), Korb 1,575 m vor der Grundlinie
function _bBasketHalf(x0, y0, H, mir, L, three) {
  const f = (m) => mir ? x0 + L - m : x0 + m, cy = y0 + H / 2, sw = mir ? 0 : 1, bx = 1.575, dy = H / 2 - .9, dx = Math.sqrt(6.75 * 6.75 - dy * dy), kw = three ? 4.85 : 4.9;
  return `<rect x="${mir ? x0 + L - 5.8 : x0}" y="${cy - kw / 2}" width="5.8" height="${kw}" ${_bL}/>
    ${three ? '' : `<path d="M${f(5.8)} ${cy - 1.8}A1.8 1.8 0 0 ${sw} ${f(5.8 + 1.8)} ${cy}A1.8 1.8 0 0 ${sw} ${f(5.8)} ${cy + 1.8}" ${_bL}/>`}
    <path d="M${f(0)} ${y0 + .9}L${f(bx + dx)} ${y0 + .9}A6.75 6.75 0 0 ${sw} ${f(bx + dx)} ${y0 + H - .9}L${f(0)} ${y0 + H - .9}" ${_bL}/>
    <path d="M${f(1.2)} ${cy - 1.25}L${f(bx)} ${cy - 1.25}A1.25 1.25 0 0 ${sw} ${f(bx)} ${cy + 1.25}L${f(1.2)} ${cy + 1.25}" ${_bL}/>
    <line x1="${f(1.2)}" y1="${cy - .9}" x2="${f(1.2)}" y2="${cy + .9}" ${_bNet}/><circle cx="${f(bx)}" cy="${cy}" r=".225" stroke="#ffd54f" stroke-width="1.4" fill="none" vector-effect="non-scaling-stroke"/>`;
}
function _bBasket(x0, y0, L, H, mode) {
  let o = `<rect x="${x0}" y="${y0}" width="${L}" height="${H}" ${_bL}/>` + _bBasketHalf(x0, y0, H, false, L, mode === '3x3');
  if (mode === 'full') o += `<line x1="${x0 + L / 2}" y1="${y0}" x2="${x0 + L / 2}" y2="${y0 + H}" ${_bL}/><circle cx="${x0 + L / 2}" cy="${y0 + H / 2}" r="1.8" ${_bL}/>` + _bBasketHalf(x0, y0, H, true, L);
  return o;
}
// Handball-Halle 40 × 20 m: Mittellinie, Torraumlinie 6 m, Freiwurflinie 9 m (gestrichelt), 7-m-Linie, 4-m-Linie, Tore 3 m
function _bHandball(x0, y0) {
  const arcs = (gx, d) => {
    const t = y0 + 8.5, b = y0 + 11.5, s6 = gx + d * 6, s9 = gx + d * 9, sw = d > 0 ? 1 : 0;
    return `<path d="M${gx} ${t - 6}A6 6 0 0 ${sw} ${s6} ${t}L${s6} ${b}A6 6 0 0 ${sw} ${gx} ${b + 6}" ${_bL}/>` +
      `<path clip-path="url(#hbClip)" d="M${gx} ${t - 9}A9 9 0 0 ${sw} ${s9} ${t}L${s9} ${b}A9 9 0 0 ${sw} ${gx} ${b + 9}" ${_bL} stroke-dasharray="0.45 0.45"/>` +
      `<line x1="${gx + d * 7}" y1="${y0 + 9.5}" x2="${gx + d * 7}" y2="${y0 + 10.5}" ${_bL}/><line x1="${gx + d * 4}" y1="${y0 + 9.92}" x2="${gx + d * 4}" y2="${y0 + 10.08}" ${_bL}/>` +
      `<rect x="${d > 0 ? gx - 1 : gx}" y="${t}" width="1" height="3" ${_bL}/>`;
  };
  return `<defs><clipPath id="hbClip"><rect x="${x0}" y="${y0}" width="40" height="20"/></clipPath></defs><rect x="${x0}" y="${y0}" width="40" height="20" ${_bL}/><line x1="${x0 + 20}" y1="${y0}" x2="${x0 + 20}" y2="${y0 + 20}" ${_bL}/>` + arcs(x0, 1) + arcs(x0 + 40, -1);
}
function _bTennis(x0, y0) {
  const L = 23.77, W = 10.97, mx = x0 + L / 2, a = 1.37;
  return `<rect x="${x0}" y="${y0}" width="${L}" height="${W}" ${_bL}/><line x1="${x0}" y1="${y0 + a}" x2="${x0 + L}" y2="${y0 + a}" ${_bL}/><line x1="${x0}" y1="${y0 + W - a}" x2="${x0 + L}" y2="${y0 + W - a}" ${_bL}/>
    <line x1="${mx - 6.4}" y1="${y0 + a}" x2="${mx - 6.4}" y2="${y0 + W - a}" ${_bL}/><line x1="${mx + 6.4}" y1="${y0 + a}" x2="${mx + 6.4}" y2="${y0 + W - a}" ${_bL}/>
    <line x1="${mx - 6.4}" y1="${y0 + W / 2}" x2="${mx + 6.4}" y2="${y0 + W / 2}" ${_bL}/><line x1="${mx}" y1="${y0 - .6}" x2="${mx}" y2="${y0 + W + .6}" ${_bNet}/>`;
}
// Ein Feld, hochkant (Netz quer): Teile sind Abschnitte dieses Feldes – 2 = obere/untere Hälfte, 3 = Streifen, 4 = 2 × 2. Das Feld füllt die Fläche (1 m Rand).
function _belHallGeo(spec, n) {
  const m = 0.8, pw = spec.ch, ph = spec.cw, cols = n === 4 ? 2 : 1, rows = n === 4 ? 2 : n;
  return { W: pw + 2 * m, H: ph + 2 * m, cols, rows, pw, ph, m, rect: i => ({ x: m + (i % cols) * pw / cols, y: m + Math.floor(i / cols) * ph / rows, w: pw / cols, h: ph / rows }) };
}
// colors[i] = Belegungsfarbe des Teils i (färbt nur das Spielfeld, der Hallenboden bleibt neutral)
function _belHallSvg(spec, geo, n, colors) {
  let b = `<rect width="${geo.W}" height="${geo.H}" fill="${spec.floor}"/><rect x="${geo.m}" y="${geo.m}" width="${geo.pw}" height="${geo.ph}" fill="${spec.court}"/>`;
  for (let i = 0; i < n; i++) { const r = geo.rect(i), c = colors && colors[i]; if (c) b += `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${c}"/>`; }
  b += `<g transform="translate(${geo.m},${geo.m}) matrix(0,1,1,0,0,0)">${spec.lines(0, 0)}</g>`;
  return `<svg viewBox="0 0 ${geo.W} ${geo.H}" preserveAspectRatio="none" style="position:absolute;inset:0;display:block;width:100%;height:100%;" aria-hidden="true">${b}</svg>`;
}
function _belCourtSpec(v) {
  const sp = v.sport || 'fussball';
  if (sp === 'volleyball') return v.kind === 'indoor' ? BEL_CT.vbHall : BEL_CT.beach;
  if (sp === 'tennis') return v.kind === 'indoor' ? BEL_CT.tennisIn : BEL_CT.tennis;
  if (sp === 'basketball') return v.kind === 'indoor' ? BEL_CT.bbHall : BEL_CT.bb3;
  if (sp === 'handball') return BEL_CT.handball;
  if (sp === 'fussball' && v.kind === 'indoor') return BEL_CT.futsal;
  return null; // Fußballplatz: eigene Darstellung
}
