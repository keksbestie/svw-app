// ══════════════════════════════════════════════════════════════════
// MODUL: TERMINE UND ZU-/ABSAGE
// Trainer legen Termine an (Training, Spiel, Turnier, Sonstiges). Jeder Spieler bekommt einen persönlichen Link
// (?z=...) und sagt dort ohne Konto zu oder ab. Der Zugriff der Spieler läuft nur über die Datenbankfunktionen
// player_view / player_respond (docs/sql/termine-zusage.sql). Ohne dieses SQL bleibt alles unsichtbar.
// ══════════════════════════════════════════════════════════════════
let teamEvents = [];        // Termine des Trainers
let teamResp = {};          // eventId -> { playerId: {status, reason, by_trainer} }
let playerLinks = {};       // playerId -> token
let termineReady = true;    // false, wenn die Tabellen fehlen (SQL noch nicht ausgeführt)
const TERM_KINDS = { training: 'Training', spiel: 'Spiel', turnier: 'Turnier', sonstiges: 'Sonstiges' };
const TERM_STATUS = { yes: 'Zusage', no: 'Absage', maybe: 'Vielleicht' };
const TERM_COL = { yes: '#2e9e5b', no: '#e53935', maybe: '#e5a028', open: '#8a8f98' };
const TERM_WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

function _tHm(t) { return t ? String(t).slice(0, 5) : ''; }
function _tDay(iso) { const d = new Date(iso + 'T12:00:00'); return TERM_WD[d.getDay()] + ', ' + _calDe(iso); }
function _tTimeText(e) { const s = _tHm(e.start_time), en = _tHm(e.end_time); return s ? s + (en ? '–' + en : '') + ' Uhr' : ''; }
function _tSquad() { return (typeof squadAll !== 'undefined' ? squadAll : []).filter(p => (p.sport || 'fussball') === _curSportId()); }
function _tAudience(e) { const sq = (typeof squadAll !== 'undefined' ? squadAll : []); return e.player_ids ? sq.filter(p => e.player_ids.includes(p.id)) : sq.filter(p => (p.sport || 'fussball') === (e.sport || 'fussball')); }

async function termineLoad() {
  if (!currentUser || !_supabase) { teamEvents = []; teamResp = {}; playerLinks = {}; return false; }
  try { await _supabase.rpc('purge_old_team_events'); } catch {} // Aufbewahrung: nach 1 Jahr löschen
  const ev = await _supabase.from('team_events').select('*').eq('owner_id', currentUser.id).order('day', { ascending: true });
  if (ev.error) { termineReady = false; teamEvents = []; return false; }
  termineReady = true; teamEvents = ev.data || [];
  teamResp = {};
  if (teamEvents.length) {
    const r = await _supabase.from('event_responses').select('event_id,player_id,status,reason,by_trainer').in('event_id', teamEvents.map(e => e.id));
    (r.data || []).forEach(x => { (teamResp[x.event_id] = teamResp[x.event_id] || {})[x.player_id] = x; });
  }
  const pl = await _supabase.from('player_links').select('token,player_id').eq('owner_id', currentUser.id);
  playerLinks = {}; (pl.data || []).forEach(x => { playerLinks[x.player_id] = x.token; });
  return true;
}

function termineOn(iso) { return teamEvents.filter(e => e.day === iso && (e.sport || 'fussball') === _curSportId()); }
function termineCountOn(iso) { return termineOn(iso).length; }

function _tCounts(e) {
  const aud = _tAudience(e), r = teamResp[e.id] || {};
  const c = { yes: 0, no: 0, maybe: 0, open: 0, total: aud.length };
  aud.forEach(p => { const s = r[p.id] && r[p.id].status; if (s) c[s]++; else c.open++; });
  return c;
}

// Tagesliste im Kalender
function termineDayHtml(iso) {
  if (!currentUser) return '';
  const list = termineOn(iso);
  const cards = list.map(e => {
    const c = _tCounts(e), low = e.min_players && c.yes < e.min_players;
    return '<div class="cal-entry" onclick="termineOpenDetail(\'' + escJs(e.id) + '\')" style="border-left:3px solid #1e88e5;">'
      + '<div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:calc(14px*var(--fs,1));">' + esc(TERM_KINDS[e.kind] || 'Termin') + ': ' + esc(e.title) + '</div>'
      + '<div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:2px;">' + esc(_tTimeText(e)) + (e.location ? ' · ' + esc(e.location) : '') + '</div>'
      + (e.changed_from ? '<div style="font-size:calc(11px*var(--fs,1));color:#e65100;font-weight:700;margin-top:2px;">Verschoben, vorher: ' + esc(e.changed_from) + '</div>' : '')
      + '<div style="font-size:calc(12px*var(--fs,1));margin-top:4px;"><b style="color:' + TERM_COL.yes + ';">' + c.yes + ' Zusagen</b> · <span style="color:' + TERM_COL.no + ';">' + c.no + ' Absagen</span>'
      + (c.maybe ? ' · <span style="color:' + TERM_COL.maybe + ';">' + c.maybe + ' vielleicht</span>' : '') + ' · ' + c.open + ' offen'
      + (low ? ' · <b style="color:' + TERM_COL.no + ';">zu wenige (Ziel ' + e.min_players + ')</b>' : '') + '</div></div>'
      + '<div style="color:var(--text-3);">›</div></div>';
  }).join('');
  const hint = termineReady ? '' : '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);margin-top:6px;">Termine sind noch nicht freigeschaltet (Datenbank-Update fehlt).</div>';
  return cards + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">'
    + '<button type="button" class="bsc" onclick="termineOpenEditor(\'' + iso + '\')">+ Termin</button>'
    + '<button type="button" class="bsc" onclick="termineOpenLinks()">Links für Spieler:innen</button>'
    + '<button type="button" class="bsc" onclick="termineOpenAbo()">In meinen privaten Kalender übernehmen</button></div>' + hint;
}

function _tModal(id, html) {
  document.getElementById(id)?.remove();
  const m = document.createElement('div'); m.id = id;
  m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
  m.onclick = ev => { if (ev.target === m) m.remove(); };
  m.innerHTML = '<div style="background:var(--surface);border-radius:16px;max-width:560px;width:100%;max-height:calc(88*var(--vh,1vh));overflow-y:auto;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.5);">' + html + '</div>';
  document.body.appendChild(m); return m;
}
function _tLabel(t) { return '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-2);margin:10px 0 4px;">' + t + '</div>'; }

// ── Termin anlegen ───────────────────────────────────────────────
function termineOpenEditor(iso) {
  if (!currentUser) { openLoginMod(); return; }
  const sq = _tSquad();
  const kinds = Object.keys(TERM_KINDS).map(k => '<option value="' + k + '">' + TERM_KINDS[k] + '</option>').join('');
  const m = _tModal('termModal',
    '<div style="display:flex;justify-content:space-between;"><div style="font-family:Barlow Condensed,sans-serif;font-size:calc(22px*var(--fs,1));font-weight:900;">Neuer Termin</div>'
    + '<button type="button" data-act="close" style="background:none;border:none;font-size:calc(20px*var(--fs,1));cursor:pointer;color:var(--text-3);">✕</button></div>'
    + _tLabel('Art') + '<select id="tKind" class="fc">' + kinds + '</select>'
    + _tLabel('Titel') + '<input id="tTitle" class="fc" maxlength="80" placeholder="z. B. Training oder Heimspiel gegen …" value="Training">'
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;"><div style="flex:1 1 140px;">' + _tLabel('Tag') + '<input id="tDay" type="date" class="fc" value="' + iso + '"></div>'
    + '<div style="flex:1 1 90px;">' + _tLabel('Beginn') + '<input id="tStart" type="time" class="fc"></div>'
    + '<div style="flex:1 1 90px;">' + _tLabel('Ende') + '<input id="tEnd" type="time" class="fc"></div>'
    + '<div style="flex:1 1 90px;">' + _tLabel('Treffen') + '<input id="tMeet" type="time" class="fc"></div></div>'
    + _tLabel('Ort / Treffpunkt') + '<input id="tLoc" class="fc" maxlength="120">'
    + _tLabel('Hinweis für die Spieler:innen') + '<textarea id="tNote" class="fc" rows="2" maxlength="500"></textarea>'
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;"><div style="flex:1 1 180px;">' + _tLabel('Zusagen bis (optional)') + '<input id="tBy" type="datetime-local" class="fc"></div>'
    + '<div style="flex:1 1 120px;">' + _tLabel('Mindestens (optional)') + '<input id="tMin" type="number" min="1" max="99" class="fc"></div></div>'
    + _tLabel('Wiederholen (optional)') + '<div style="display:flex;gap:8px;align-items:center;font-size:calc(13px*var(--fs,1));"><select id="tRep" class="fc" style="flex:1;"><option value="0">Einmalig</option><option value="7">Jede Woche</option></select>'
    + '<span>bis</span><input id="tRepEnd" type="date" class="fc" style="flex:1;"></div>'
    + _tLabel('Wer ist eingeladen?') + '<label style="display:block;font-size:calc(13px*var(--fs,1));margin-bottom:4px;"><input type="checkbox" id="tAll" checked> Alle Spieler:innen im Kader (' + sq.length + ')</label>'
    + '<div id="tPick" style="display:none;max-height:160px;overflow:auto;border:1px solid var(--border);border-radius:8px;padding:6px 10px;">'
    + sq.map(p => '<label style="display:block;font-size:calc(13px*var(--fs,1));padding:2px 0;"><input type="checkbox" data-pid="' + esc(p.id) + '" checked> ' + esc(p.name) + '</label>').join('') + '</div>'
    + '<label style="display:block;font-size:calc(13px*var(--fs,1));margin-top:10px;"><input type="checkbox" id="tNames"> Spieler:innen sehen die Namen der Zusagen</label>'
    + '<div id="tErr" style="color:#e53935;font-size:calc(12px*var(--fs,1));margin-top:8px;"></div>'
    + '<div style="display:flex;gap:8px;margin-top:14px;"><button type="button" class="bpr" data-act="save" style="flex:1;">Speichern</button></div>');
  m.querySelector('[data-act=close]').onclick = () => m.remove();
  m.querySelector('#tAll').onchange = e => { m.querySelector('#tPick').style.display = e.target.checked ? 'none' : ''; };
  m.querySelector('#tKind').onchange = e => { const t = m.querySelector('#tTitle'); if (Object.values(TERM_KINDS).includes(t.value) || !t.value) t.value = TERM_KINDS[e.target.value]; };
  m.querySelector('[data-act=save]').onclick = () => termineSave(m);
}

async function termineSave(m) {
  const g = id => m.querySelector('#' + id).value.trim();
  const err = t => { m.querySelector('#tErr').textContent = t; };
  const title = g('tTitle'), day = g('tDay');
  if (!title) return err('Bitte einen Titel eingeben.');
  if (!day) return err('Bitte einen Tag wählen.');
  let ids = null;
  if (!m.querySelector('#tAll').checked) {
    ids = [...m.querySelectorAll('#tPick input:checked')].map(i => i.dataset.pid);
    if (!ids.length) return err('Bitte mindestens eine Spielerin oder einen Spieler auswählen.');
  }
  const days = [day];
  if (g('tRep') === '7') {
    const end = g('tRepEnd'); if (!end || end < day) return err('Bitte ein Enddatum für die Wiederholung wählen.');
    let d = new Date(day + 'T12:00:00');
    for (let i = 0; i < 60; i++) { d = new Date(d.getTime() + 7 * 86400000); const iso = _calISO(d); if (iso > end) break; days.push(iso); }
  }
  const series = days.length > 1 ? crypto.randomUUID() : null;
  const by = g('tBy') ? new Date(g('tBy')).toISOString() : null;
  const rows = days.map(d => ({
    owner_id: currentUser.id, sport: _curSportId(), kind: g('tKind'), title, day: d,
    start_time: g('tStart') || null, end_time: g('tEnd') || null, meet_time: g('tMeet') || null,
    location: g('tLoc') || null, note: g('tNote') || null, respond_by: by, min_players: parseInt(g('tMin')) || null,
    show_names: m.querySelector('#tNames').checked, player_ids: ids, series_id: series
  }));
  const btn = m.querySelector('[data-act=save]'); btn.disabled = true;
  const r = await _supabase.from('team_events').insert(rows);
  btn.disabled = false;
  if (r.error) return err('Speichern nicht möglich. Ist das Datenbank-Update eingespielt?');
  m.remove(); showToast(days.length > 1 ? days.length + ' Termine angelegt' : 'Termin angelegt');
  await termineLoad(); calSelDay = day; calMonth = new Date(day + 'T12:00:00'); if (typeof paintCalendar === 'function') paintCalendar();
}

// ── Detail mit Antworten ─────────────────────────────────────────
function termineOpenDetail(id) {
  const e = teamEvents.find(x => x.id === id); if (!e) return;
  const aud = _tAudience(e), r = teamResp[id] || {}, c = _tCounts(e);
  const group = (st, label) => {
    const ps = aud.filter(p => (r[p.id] ? r[p.id].status : 'open') === st); if (!ps.length) return '';
    return '<div style="margin-top:12px;"><div style="font-size:calc(12px*var(--fs,1));font-weight:800;color:' + TERM_COL[st] + ';text-transform:uppercase;">' + label + ' (' + ps.length + ')</div>'
      + ps.map(p => '<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--border);font-size:calc(13px*var(--fs,1));">'
        + '<div style="flex:1;min-width:0;">' + esc(p.name) + (r[p.id] && r[p.id].reason ? '<div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);">' + esc(r[p.id].reason) + '</div>' : '') + (r[p.id] && r[p.id].by_trainer ? '<div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);">von Trainer:in eingetragen</div>' : '') + '</div>'
        + ['yes', 'maybe', 'no'].map(s => '<button type="button" onclick="termineSetResp(\'' + escJs(id) + '\',\'' + escJs(p.id) + '\',\'' + s + '\')" title="' + TERM_STATUS[s] + '" style="border:1.5px solid ' + TERM_COL[s] + ';background:' + (st === s ? TERM_COL[s] : 'none') + ';color:' + (st === s ? '#fff' : TERM_COL[s]) + ';border-radius:8px;padding:3px 8px;font-size:calc(11px*var(--fs,1));font-weight:700;cursor:pointer;">' + (s === 'yes' ? 'Ja' : s === 'no' ? 'Nein' : '?') + '</button>').join('') + '</div>').join('') + '</div>';
  };
  const m = _tModal('termDetail',
    '<div style="display:flex;justify-content:space-between;gap:10px;"><div><div style="font-family:Barlow Condensed,sans-serif;font-size:calc(22px*var(--fs,1));font-weight:900;">' + esc(e.title) + '</div>'
    + '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);margin:2px 0;">' + esc(TERM_KINDS[e.kind]) + ' · ' + esc(_tDay(e.day)) + ' · ' + esc(_tTimeText(e)) + (e.meet_time ? ' · Treffen ' + esc(_tHm(e.meet_time)) : '') + '</div>'
    + (e.location ? '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);">' + esc(e.location) + '</div>' : '') + (e.changed_from ? '<div style="font-size:calc(12px*var(--fs,1));color:#e65100;font-weight:700;">Verschoben, vorher: ' + esc(e.changed_from) + '</div>' : '') + '</div>'
    + '<button type="button" data-act="close" style="background:none;border:none;font-size:calc(20px*var(--fs,1));cursor:pointer;color:var(--text-3);">✕</button></div>'
    + (e.note ? '<div style="font-size:calc(13px*var(--fs,1));margin-top:8px;">' + esc(e.note) + '</div>' : '')
    + '<div style="font-size:calc(14px*var(--fs,1));margin-top:12px;"><b style="color:' + TERM_COL.yes + ';">' + c.yes + ' Zusagen</b> von ' + c.total + (e.min_players ? ' (Ziel ' + e.min_players + ')' : '') + (e.min_players && c.yes < e.min_players ? ' <b style="color:' + TERM_COL.no + ';">· zu wenige</b>' : '') + '</div>'
    + group('yes', 'Zugesagt') + group('maybe', 'Vielleicht') + group('no', 'Abgesagt') + group('open', 'Noch keine Antwort')
    + '<div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap;"><button type="button" data-act="del" style="flex:1;padding:8px;background:none;border:1.5px solid #e53935;color:#e53935;border-radius:8px;cursor:pointer;font-weight:700;">Löschen</button>'
    + (e.series_id ? '<button type="button" data-act="delseries" style="flex:1;padding:8px;background:none;border:1.5px solid #e53935;color:#e53935;border-radius:8px;cursor:pointer;font-weight:700;">Ganze Reihe löschen</button>' : '') + '</div>');
  m.querySelector('[data-act=close]').onclick = () => m.remove();
  m.querySelector('[data-act=del]').onclick = () => termineDelete(id, false, m);
  const ds = m.querySelector('[data-act=delseries]'); if (ds) ds.onclick = () => termineDelete(id, true, m);
}

async function termineSetResp(eventId, playerId, status) {
  const r = await _supabase.from('event_responses').upsert({ event_id: eventId, player_id: playerId, status, by_trainer: true, answered_at: new Date().toISOString() });
  if (r.error) { showToast('Konnte nicht gespeichert werden', 'err'); return; }
  (teamResp[eventId] = teamResp[eventId] || {})[playerId] = { status, reason: null, by_trainer: true };
  termineOpenDetail(eventId); if (typeof paintCalendar === 'function') paintCalendar();
}

async function termineDelete(id, series, m) {
  const e = teamEvents.find(x => x.id === id); if (!e) return;
  if (!confirm(series ? 'Alle Termine dieser Reihe löschen?' : 'Termin löschen?')) return;
  const q = _supabase.from('team_events').delete().eq('owner_id', currentUser.id);
  const r = await (series ? q.eq('series_id', e.series_id) : q.eq('id', id));
  if (r.error) { showToast('Löschen nicht möglich', 'err'); return; }
  m.remove(); await termineLoad(); if (typeof paintCalendar === 'function') paintCalendar();
}

// ── Spieler-Links ────────────────────────────────────────────────
function _tLink(tok) { return location.origin + location.pathname + '?z=' + encodeURIComponent(tok); }

function termineOpenLinks() {
  if (!currentUser) { openLoginMod(); return; }
  const sq = _tSquad();
  const rows = sq.map(p => {
    const tok = playerLinks[p.id];
    return '<div style="display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--border);font-size:calc(13px*var(--fs,1));"><div style="flex:1;min-width:0;">' + esc(p.name) + '</div>'
      + (tok ? '<button type="button" class="bsc" onclick="termineCopyLink(\'' + escJs(p.id) + '\')">Link kopieren</button><button type="button" class="bsc" onclick="termineRenewLink(\'' + escJs(p.id) + '\')" title="Alten Link ungültig machen">Erneuern</button>'
        : '<button type="button" class="bsc" onclick="termineMakeLinks([\'' + escJs(p.id) + '\'])">Link erstellen</button>') + '</div>';
  }).join('');
  const m = _tModal('termLinks',
    '<div style="display:flex;justify-content:space-between;"><div style="font-family:Barlow Condensed,sans-serif;font-size:calc(22px*var(--fs,1));font-weight:900;">Links für Spieler:innen</div>'
    + '<button type="button" data-act="close" style="background:none;border:none;font-size:calc(20px*var(--fs,1));cursor:pointer;color:var(--text-3);">✕</button></div>'
    + '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);margin:4px 0 10px;">Jede:r Spieler:in (oder ein Elternteil) bekommt einen eigenen Link, z. B. per WhatsApp. Damit sieht die Person die Termine und sagt zu oder ab, ohne Konto. Bei Spieler:innen unter 16 Jahren den Link bitte an ein Elternteil schicken. Die Erziehungsberechtigten übernehmen damit die Verantwortung. Termine und Antworten werden spätestens nach einem Jahr automatisch gelöscht. Wurde ein Link weitergeleitet, erneuere ihn: der alte funktioniert dann nicht mehr.</div>'
    + (sq.length ? '<button type="button" class="bpr" onclick="termineMakeLinks()" style="margin-bottom:8px;">Links für alle fehlenden Spieler:innen erstellen</button>' + rows : '<div style="font-size:calc(13px*var(--fs,1));color:var(--text-3);">Dein Kader ist leer. Lege zuerst Spieler:innen unter „Mein Kader“ an.</div>'));
  m.querySelector('[data-act=close]').onclick = () => m.remove();
}

async function termineMakeLinks(ids) {
  const sq = _tSquad().filter(p => (ids ? ids.includes(p.id) : !playerLinks[p.id]));
  if (!sq.length) { showToast('Alle Spieler:innen haben schon einen Link'); return; }
  const r = await _supabase.from('player_links').insert(sq.map(p => ({ owner_id: currentUser.id, player_id: p.id, player_name: p.name })));
  if (r.error) { showToast('Konnte nicht erstellt werden (Datenbank-Update eingespielt?)', 'err'); return; }
  await termineLoad(); termineOpenLinks();
}
async function termineRenewLink(pid) {
  if (!confirm('Alten Link ungültig machen und neuen erstellen?')) return;
  const p = _tSquad().find(x => x.id === pid); if (!p) return;
  await _supabase.from('player_links').delete().eq('owner_id', currentUser.id).eq('player_id', pid);
  await _supabase.from('player_links').insert({ owner_id: currentUser.id, player_id: pid, player_name: p.name });
  await termineLoad(); termineOpenLinks();
}
async function termineCopyLink(pid) {
  const tok = playerLinks[pid]; if (!tok) return;
  const url = _tLink(tok);
  try { await navigator.clipboard.writeText(url); showToast('Link kopiert'); } catch { prompt('Link kopieren:', url); }
}

// ── Kalender-Abo für Trainer:innen (freiwillig, abschaltbar) ──────
async function termineOpenAbo() {
  if (!currentUser) { openLoginMod(); return; }
  const r = await _supabase.from('trainer_ics').select('token').eq('owner_id', currentUser.id).maybeSingle();
  if (r.error) { showToast('Kalender-Abo noch nicht freigeschaltet (Datenbank-Update fehlt)', 'err'); return; }
  const tok = r.data && r.data.token;
  const m = _tModal('termAbo', '<div style="display:flex;justify-content:space-between;"><div style="font-family:Barlow Condensed,sans-serif;font-size:calc(22px*var(--fs,1));font-weight:900;">In meinen privaten Kalender</div>'
    + '<button type="button" data-act="close" style="background:none;border:none;font-size:calc(20px*var(--fs,1));cursor:pointer;color:var(--text-3);">✕</button></div>'
    + (tok
      ? '<div style="font-size:calc(13px*var(--fs,1));margin:8px 0 10px;">Das Abo ist an. Alle deine Termine erscheinen in deinem Handy- oder PC-Kalender und aktualisieren sich von selbst (meist nach einigen Stunden). Der Link ist nur für dich, bitte nicht weitergeben.</div>'
        + '<div style="display:flex;gap:8px;flex-wrap:wrap;"><a class="bpr" href="' + esc(_tIcsUrl(tok, 'webcal')) + '" style="text-decoration:none;">Im Kalender öffnen</a>'
        + '<button type="button" class="bsc" data-act="copy">Link kopieren</button><button type="button" data-act="off" style="padding:8px 12px;background:none;border:1.5px solid #e53935;color:#e53935;border-radius:8px;cursor:pointer;font-weight:700;">Abschalten</button></div>'
        + '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);margin-top:12px;line-height:1.6;"><b>iPhone/Mac:</b> „Im Kalender öffnen“ tippen und bestätigen.<br><b>Google Kalender (PC):</b> Link kopieren, bei „Weitere Kalender“ auf „+“, „Per URL“, einfügen.<br><b>Android:</b> in Google Kalender am PC einrichten, dann erscheint er auch auf dem Handy.<br><b>Outlook:</b> „Kalender hinzufügen“, „Aus dem Internet“, Link einfügen.</div>'
      : '<div style="font-size:calc(13px*var(--fs,1));margin:8px 0 12px;">Freiwillig: Deine Termine mit Zu- und Absagen erscheinen in deinem privaten Kalender und aktualisieren sich von selbst. Du kannst es jederzeit wieder abschalten.</div>'
        + '<button type="button" class="bpr" data-act="on">In meinen privaten Kalender übernehmen</button>'));
  m.querySelector('[data-act=close]').onclick = () => m.remove();
  const on = m.querySelector('[data-act=on]'); if (on) on.onclick = async () => {
    const x = await _supabase.from('trainer_ics').insert({ owner_id: currentUser.id });
    if (x.error) { showToast('Konnte nicht eingeschaltet werden', 'err'); return; } m.remove(); termineOpenAbo();
  };
  const off = m.querySelector('[data-act=off]'); if (off) off.onclick = async () => {
    if (!confirm('Kalender-Abo abschalten? Der alte Link funktioniert dann nicht mehr.')) return;
    await _supabase.from('trainer_ics').delete().eq('owner_id', currentUser.id); showToast('Abgeschaltet'); m.remove();
  };
  const cp = m.querySelector('[data-act=copy]'); if (cp) cp.onclick = async () => { const u = _tIcsUrl(tok, 'https'); try { await navigator.clipboard.writeText(u); showToast('Link kopiert'); } catch { prompt('Link kopieren:', u); } };
}

// ══════════════════════════════════════════════════════════════════
// SPIELER-ANSICHT (?z=Link, ohne Konto)
// ══════════════════════════════════════════════════════════════════
function termineBootPlayer() {
  let tok = null;
  try { tok = new URLSearchParams(location.search).get('z'); } catch {}
  // Der Link wird einmal auf dem Gerät gemerkt. Danach öffnet die App ohne Link direkt die Spieler-Ansicht,
  // solange auf diesem Gerät kein Trainer-Konto angemeldet ist.
  if (tok) { try { localStorage.setItem('ac_player_token', tok); } catch {} }
  else {
    let saved = null, hasSession = false;
    try {
      saved = localStorage.getItem('ac_player_token');
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) hasSession = true; }
    } catch {}
    if (!saved || hasSession || new URLSearchParams(location.search).get('app')) return;
    tok = saved;
  }
  const meta = document.createElement('meta'); meta.name = 'robots'; meta.content = 'noindex,nofollow'; document.head.appendChild(meta);
  window._playerTok = tok;
  const ov = document.createElement('div'); ov.id = 'spielerView';
  ov.style.cssText = 'position:fixed;inset:0;z-index:10000;background:var(--bg,#0e1116);color:var(--text,#fff);overflow-y:auto;padding:18px 14px 60px;';
  document.body.appendChild(ov);
  ov.innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-3);">Lädt …</div>';
  const go = async () => {
    if (!(typeof _initSupabase === 'function' && _initSupabase())) { setTimeout(go, 250); return; }
    await playerRefresh();
  };
  go();
}

async function playerRefresh() {
  const ov = document.getElementById('spielerView'); if (!ov) return;
  const { data, error } = await _supabase.rpc('player_view', { p_token: window._playerTok });
  if (error || !data) { ov.innerHTML = '<div style="max-width:520px;margin:60px auto;text-align:center;"><div style="font-family:Barlow Condensed,sans-serif;font-size:calc(24px*var(--fs,1));font-weight:900;">Link nicht gültig</div><div style="font-size:calc(14px*var(--fs,1));color:var(--text-3);margin-top:8px;">Bitte frage deinen Trainer nach einem neuen Link.</div></div>'; return; }
  if (!_playerOk()) { playerConsent(data.player_name); return; }
  const evs = data.events || [];
  let icsTok = null;
  try { const g = await _supabase.rpc('player_ics_get', { p_token: window._playerTok }); icsTok = g && g.data ? g.data : null; } catch {}
  ov.innerHTML = '<div style="max-width:560px;margin:0 auto;">'
    + '<div style="font-family:Barlow Condensed,sans-serif;font-size:calc(26px*var(--fs,1));font-weight:900;">Hallo ' + esc(data.player_name) + '</div>'
    + '<div style="font-size:calc(13px*var(--fs,1));color:var(--text-3);margin:2px 0 14px;">Deine nächsten Termine. Tippe, ob du dabei bist.</div>'
    + (evs.length ? evs.map(playerCard).join('') : '<div style="font-size:calc(14px*var(--fs,1));color:var(--text-3);padding:20px 0;">Aktuell sind keine Termine eingetragen.</div>')
    + playerCalBox(icsTok)
    + '<div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:20px;">AssistCoach · Dein persönlicher Link, bitte nicht weitergeben. Dieses Gerät merkt sich deinen Zugang, du brauchst keinen neuen Link.</div>'
    + '<div style="font-size:calc(12px*var(--fs,1));margin-top:8px;"><a href="#" onclick="playerLegal(\'datenschutz\');return false;" style="color:inherit;">Datenschutz</a> · <a href="#" onclick="playerLegal(\'impressum\');return false;" style="color:inherit;">Impressum</a></div>'
    + '<button type="button" onclick="playerForget()" style="margin-top:10px;padding:8px 12px;border-radius:10px;border:1.5px solid var(--border,#2a2f38);background:none;color:inherit;font-size:calc(12px*var(--fs,1));cursor:pointer;">Zugang von diesem Gerät entfernen (z. B. fremdes Handy)</button></div>';
}

function playerCard(e) {
  const st = e.my_status, closed = e.closed;
  const btn = (s, lab) => '<button type="button" ' + (closed ? 'disabled ' : '') + 'onclick="playerAnswer(\'' + escJs(e.id) + '\',\'' + s + '\')" style="flex:1;padding:10px 6px;border-radius:10px;border:1.5px solid ' + TERM_COL[s] + ';background:' + (st === s ? TERM_COL[s] : 'none') + ';color:' + (st === s ? '#fff' : TERM_COL[s]) + ';font-weight:800;font-size:calc(14px*var(--fs,1));cursor:pointer;opacity:' + (closed ? '.5' : '1') + ';">' + lab + '</button>';
  const t = (e.start_time ? String(e.start_time).slice(0, 5) + (e.end_time ? '–' + String(e.end_time).slice(0, 5) : '') + ' Uhr' : '');
  return '<div style="border:1px solid var(--border,#2a2f38);border-radius:14px;padding:14px;margin-bottom:12px;background:var(--surface,#161a21);">'
    + '<div style="font-size:calc(11px*var(--fs,1));font-weight:800;text-transform:uppercase;color:var(--text-3);">' + esc(TERM_KINDS[e.kind] || '') + '</div>'
    + '<div style="font-weight:800;font-size:calc(17px*var(--fs,1));">' + esc(e.title) + '</div>'
    + '<div style="font-size:calc(13px*var(--fs,1));color:var(--text-2);margin-top:2px;">' + esc(_tDay(e.day)) + (t ? ' · ' + esc(t) : '') + (e.meet_time ? ' · Treffen ' + esc(String(e.meet_time).slice(0, 5)) : '') + '</div>'
    + (e.location ? '<div style="font-size:calc(13px*var(--fs,1));color:var(--text-2);">' + esc(e.location) + '</div>' : '')
    + (e.note ? '<div style="font-size:calc(13px*var(--fs,1));margin-top:6px;">' + esc(e.note) + '</div>' : '')
    + '<div style="display:flex;gap:8px;margin-top:12px;">' + btn('yes', 'Zusage') + btn('maybe', 'Vielleicht') + btn('no', 'Absage') + '</div>'
    + (closed ? '<div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:6px;">Die Frist für Antworten ist abgelaufen.</div>' : (e.respond_by ? '<div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:6px;">Antwort bis ' + esc(new Date(e.respond_by).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })) + '</div>' : ''))
    + (st === 'no' && e.my_reason ? '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);margin-top:6px;">Grund: ' + esc(e.my_reason) + '</div>' : '')
    + '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);margin-top:8px;">' + e.yes + ' Zusagen' + (e.yes_names && e.yes_names.length ? ': ' + esc(e.yes_names.join(', ')) : '') + '</div></div>';
}

// Freiwilliges Kalender-Abo: eigener geheimer Link, jederzeit abschaltbar
function _tIcsUrl(tok, scheme) { return scheme + '://' + location.host + '/kalender/' + encodeURIComponent(tok) + '.ics'; }
function playerCalBox(icsTok) {
  const box = 'border:1px solid var(--border,#2a2f38);border-radius:14px;padding:14px;margin-top:8px;background:var(--surface,#161a21);';
  if (!icsTok) return '<div style="' + box + '"><div style="font-weight:800;font-size:calc(15px*var(--fs,1));">In meinen Handykalender</div>'
    + '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);margin:4px 0 10px;">Freiwillig: Deine Termine erscheinen in deinem Kalender und aktualisieren sich von selbst. Du kannst es jederzeit wieder abschalten.</div>'
    + '<button type="button" onclick="playerCalOn()" style="padding:10px 14px;border-radius:10px;border:none;background:#1e88e5;color:#fff;font-weight:800;cursor:pointer;">In meinen Kalender übernehmen</button></div>';
  return '<div style="' + box + '"><div style="font-weight:800;font-size:calc(15px*var(--fs,1));">Kalender-Abo ist an</div>'
    + '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);margin:4px 0 10px;">Neue Termine, Änderungen und gelöschte Termine kommen automatisch (Handys aktualisieren meist nach einigen Stunden). Der Link ist nur für dich, bitte nicht weitergeben.</div>'
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;"><a href="' + esc(_tIcsUrl(icsTok, 'webcal')) + '" style="padding:10px 14px;border-radius:10px;background:#1e88e5;color:#fff;font-weight:800;text-decoration:none;">Im Kalender öffnen</a>'
    + '<button type="button" onclick="playerCalCopy(\'' + escJs(icsTok) + '\')" style="padding:10px 14px;border-radius:10px;border:1.5px solid var(--border,#2a2f38);background:none;color:inherit;font-weight:700;cursor:pointer;">Link kopieren</button>'
    + '<button type="button" onclick="playerCalOff()" style="padding:10px 14px;border-radius:10px;border:1.5px solid #e53935;background:none;color:#e53935;font-weight:700;cursor:pointer;">Abschalten</button></div></div>';
}
async function playerCalOn() { const { data } = await _supabase.rpc('player_ics_enable', { p_token: window._playerTok }); if (!data) showToast('Konnte nicht eingeschaltet werden', 'err'); await playerRefresh(); }
async function playerCalOff() { if (!confirm('Kalender-Abo abschalten? Der alte Link funktioniert dann nicht mehr.')) return; await _supabase.rpc('player_ics_disable', { p_token: window._playerTok }); showToast('Abgeschaltet'); await playerRefresh(); }
async function playerCalCopy(tok) { const u = _tIcsUrl(tok, 'https'); try { await navigator.clipboard.writeText(u); showToast('Link kopiert'); } catch { prompt('Link kopieren:', u); } }

// Datenschutz/Impressum öffnen und mit einem Knopf zurück zu den Terminen
function playerLegal(page) {
  const ov = document.getElementById('spielerView'); if (ov) ov.style.display = 'none';
  goPage(page); window.scrollTo(0, 0);
  const b = document.createElement('button'); b.id = 'playerBack'; b.type = 'button'; b.textContent = '‹ Zurück zu meinen Terminen';
  b.style.cssText = 'position:fixed;top:10px;left:10px;z-index:10002;padding:10px 14px;border-radius:10px;border:none;background:#1e88e5;color:#fff;font-weight:800;cursor:pointer;';
  b.onclick = () => { b.remove(); if (ov) ov.style.display = ''; };
  document.body.appendChild(b);
}

function playerForget() {
  if (!confirm('Zugang von diesem Gerät entfernen? Du kannst ihn mit deinem Link jederzeit wieder einrichten.')) return;
  try { localStorage.removeItem('ac_player_token'); } catch {}
  location.href = location.pathname + '?app=1';
}

function _playerOk() { try { return localStorage.getItem('ac_player_ok') === '1'; } catch { return true; } }
function playerConsent(name) {
  const ov = document.getElementById('spielerView');
  ov.innerHTML = '<div style="max-width:520px;margin:50px auto;"><div style="font-family:Barlow Condensed,sans-serif;font-size:calc(26px*var(--fs,1));font-weight:900;">Hallo ' + esc(name) + '</div>'
    + '<div style="font-size:calc(14px*var(--fs,1));margin:10px 0;line-height:1.6;">Hier siehst du die Termine deiner Mannschaft und sagst zu oder ab. Gespeichert werden nur dein Name, deine Antwort und ein freiwilliger Grund. Termine und Antworten werden spätestens nach einem Jahr automatisch gelöscht.</div>'
    + '<label style="display:flex;gap:10px;align-items:flex-start;font-size:calc(14px*var(--fs,1));line-height:1.5;margin:14px 0;"><input type="checkbox" id="pOk" style="margin-top:4px;"> <span>Ich bin mindestens 16 Jahre alt, oder ich bin Erziehungsberechtigte:r der Spielerin oder des Spielers und übernehme die Verantwortung für diese Nutzung.</span></label>'
    + '<button type="button" id="pOkBtn" disabled style="padding:12px 16px;border-radius:10px;border:none;background:#1e88e5;color:#fff;font-weight:800;cursor:pointer;opacity:.5;">Weiter</button></div>';
  const cb = ov.querySelector('#pOk'), bt = ov.querySelector('#pOkBtn');
  cb.onchange = () => { bt.disabled = !cb.checked; bt.style.opacity = cb.checked ? '1' : '.5'; };
  bt.onclick = () => { try { localStorage.setItem('ac_player_ok', '1'); } catch {} playerRefresh(); };
}

async function playerAnswer(eventId, status) {
  if (status === 'no') { playerReasonSheet(eventId); return; }
  await playerSend(eventId, status, null);
}
async function playerSend(eventId, status, reason) {
  const { data, error } = await _supabase.rpc('player_respond', { p_token: window._playerTok, p_event: eventId, p_status: status, p_reason: reason });
  if (error || !data) { showToast('Antwort nicht möglich (Frist abgelaufen?)', 'err'); }
  else showToast('Gespeichert');
  await playerRefresh();
}
// Absagegrund: Vorschläge oder Freitext (freiwillig, sieht nur der Trainer)
function playerReasonSheet(eventId) {
  document.getElementById('pReason')?.remove();
  const m = document.createElement('div'); m.id = 'pReason';
  m.style.cssText = 'position:fixed;inset:0;z-index:10001;background:rgba(0,0,0,.65);display:flex;align-items:flex-end;justify-content:center;';
  m.onclick = e => { if (e.target === m) m.remove(); };
  const chip = t => '<button type="button" data-r="' + t + '" style="padding:8px 14px;border-radius:20px;border:1.5px solid var(--border,#2a2f38);background:none;color:inherit;font-weight:700;cursor:pointer;">' + t + '</button>';
  m.innerHTML = '<div style="background:var(--surface,#161a21);color:var(--text,#fff);width:100%;max-width:560px;border-radius:16px 16px 0 0;padding:20px;">'
    + '<div style="font-weight:800;font-size:calc(17px*var(--fs,1));">Warum sagst du ab?</div>'
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">' + chip('Krank') + chip('Urlaub') + chip('Arbeit') + '</div>'
    + '<input id="pReasonTxt" maxlength="200" placeholder="Eigener Grund (optional)" style="width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1.5px solid var(--border,#2a2f38);background:transparent;color:inherit;">'
    + '<div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:4px;">Freiwillig. Sehen nur deine Trainer:innen. Bitte keine Einzelheiten zur Gesundheit.</div>'
    + '<div style="display:flex;gap:8px;margin-top:12px;"><button type="button" data-act="send" style="flex:1;padding:12px;border-radius:10px;border:none;background:#e53935;color:#fff;font-weight:800;cursor:pointer;">Absagen</button>'
    + '<button type="button" data-act="cancel" style="padding:12px 16px;border-radius:10px;border:1.5px solid var(--border,#2a2f38);background:none;color:inherit;cursor:pointer;">Zurück</button></div></div>';
  document.body.appendChild(m);
  const txt = m.querySelector('#pReasonTxt');
  m.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { txt.value = b.dataset.r; });
  m.querySelector('[data-act=cancel]').onclick = () => m.remove();
  m.querySelector('[data-act=send]').onclick = async () => { const r = txt.value.trim() || null; m.remove(); await playerSend(eventId, 'no', r); };
}

termineBootPlayer();

// Direktlinks auf die Rechtstexte (/?p=impressum, /?p=datenschutz, /?p=agb), z. B. aus den öffentlichen Übungsseiten
(function legalDeepLink() {
  try {
    const p = new URLSearchParams(location.search).get('p');
    if (!['impressum', 'datenschutz', 'agb'].includes(p)) return;
    const open = () => setTimeout(() => { if (typeof goPage === 'function' && document.getElementById('page-' + p)) goPage(p, null, true); }, 400);
    if (document.readyState === 'complete') open(); else window.addEventListener('load', open);
  } catch {}
})();
