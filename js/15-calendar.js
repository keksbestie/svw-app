// ══════════════════════════════════════════════════════════════════
// MODUL: TRAINER-KALENDER
// Gespeicherte Trainingseinheiten pro Tag nachschlagen, ansehen und als Kopie auf einen neuen Tag legen.
// Jeder Eintrag ist eine eigene Kopie (Snapshot) des Plans zum Zeitpunkt des Speicherns.
// Liegt nur in der Datenbank (Tabelle calendar_entries, nur für das eigene Konto lesbar), nie im lokalen Speicher.
// ══════════════════════════════════════════════════════════════════
let calEntries = [];          // alle Einträge des Kontos
let calMonth = new Date();    // angezeigter Monat
let calTeam = '';             // Mannschafts-Filter für Spieltage aus dem Belegungsplan ('' = alle sichtbaren)
let calSelDay = null;         // gewählter Tag (YYYY-MM-DD)
const CAL_MONTHS = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];

function _calISO(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function _calDe(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; }
function _calSportEntries() { const s = _curSportId(); return calEntries.filter(e => (e.sport || 'fussball') === s); }
function _calDeepCopy(o) { return JSON.parse(JSON.stringify(o)); }
// Spielernamen gehören nie in gespeicherte Daten (Sicherheitsnetz, falls ältere Stände sie enthalten)
function _stripLaneNames(lanes) { return (lanes || []).map(l => (l || []).map(r => { if (r && typeof r === 'object') { const { playerNames, ...rest } = r; return rest; } return r; })); }

async function loadCalendarEntries() {
  if (!currentUser || !_supabase) { calEntries = []; return false; }
  const { data, error } = await _supabase.from('calendar_entries')
    .select('id,entry_date,name,sport,plan,source_plan_id,created_at')
    .eq('owner_id', currentUser.id).order('entry_date', { ascending: true });
  if (error) { console.warn('Kalender laden fehlgeschlagen', error); calEntries = []; return false; }
  calEntries = data || [];
  return true;
}

async function renderCalendar() {
  const root = document.getElementById('calendarRoot'); if (!root) return;
  if (!currentUser) {
    root.innerHTML = '<div style="text-align:center;padding:60px 20px;color:var(--text-3);">'
      + '<div style="font-size:calc(40px*var(--fs,1));margin-bottom:10px;">🔒</div>'
      + '<div style="font-family:\'Barlow Condensed\',sans-serif;font-size:calc(18px*var(--fs,1));font-weight:900;margin-bottom:8px;">Den Kalender gibt es mit Konto</div>'
      + '<div style="font-size:calc(13px*var(--fs,1));margin-bottom:16px;">Melde dich kostenlos an, um deine durchgeführten Trainingseinheiten im Kalender zu speichern.</div>'
      + '<button class="bpr" onclick="openLoginMod()">Anmelden oder registrieren</button></div>';
    return;
  }
  root.innerHTML = '<div style="font-size:calc(13px*var(--fs,1));color:var(--text-3);padding:30px 0;text-align:center;">Lädt …</div>';
  await calEnsureHol(calMonth.getFullYear(), true);
  const ok = await loadCalendarEntries();
  if (typeof termineLoad === 'function') await termineLoad(); // Termine mit Zu-/Absage
  if (typeof belLoadCalendarGames === 'function') await belLoadCalendarGames(); // Spieltage aus dem Belegungsplan
  if (!ok) {
    root.innerHTML = '<div style="text-align:center;padding:40px 20px;color:var(--text-3);font-size:calc(13px*var(--fs,1));">Der Kalender ist noch nicht verfügbar. Bitte später erneut versuchen.</div>';
    return;
  }
  if (!calSelDay) calSelDay = _calISO(new Date());
  paintCalendar();
}

function paintCalendar() {
  const root = document.getElementById('calendarRoot'); if (!root) return;
  const y = calMonth.getFullYear(), m = calMonth.getMonth();
  const offset = (new Date(y, m, 1).getDay() + 6) % 7; // Montag zuerst
  const days = new Date(y, m + 1, 0).getDate();
  const byDay = {};
  _calSportEntries().forEach(e => { (byDay[e.entry_date] = byDay[e.entry_date] || []).push(e); });
  const today = _calISO(new Date());
  const gamesOn = iso => (typeof belCalendarGamesOn === 'function' ? belCalendarGamesOn(iso, _curSportId()) : []).filter(g => !calTeam || (g.b.team || '') === calTeam);
  const teams = typeof belCalendarTeams === 'function' ? belCalendarTeams() : [];
  let cells = '';
  for (let i = 0; i < offset; i++) cells += '<div class="cal-cell cal-empty"></div>';
  for (let d = 1; d <= days; d++) {
    const iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    const gl = gamesOn(iso), gm = gl.length, ne = (byDay[iso] || []).length, hi = calDayInfo(iso), ns = hi.closures.length, nt = typeof termineCountOn === 'function' ? termineCountOn(iso) : 0, n = ne + gm + ns + nt;
    const MAXD = 12, dots = Array.from({ length: ne }, () => '#e65100').concat(gl.map(g => _belBlockColor(g.b)[1]), Array.from({ length: ns }, () => '#e53935'), Array.from({ length: nt }, () => '#1e88e5')).slice(0, MAXD); // je Eintrag/Spiel ein Punkt, Farbe nach Kategorie
    cells += '<button type="button" class="cal-cell cal-day' + (iso === today ? ' cal-today' : '') + (iso === calSelDay ? ' cal-sel' : '') + hi.cls + '" title="' + esc(hi.title) + '" onclick="calSelect(\'' + iso + '\')" aria-label="' + esc(hi.title) + ' ' + _calDe(iso) + (n ? ', ' + n + ' Einheit' + (n > 1 ? 'en' : '') : '') + '">'
      + '<span class="cal-num">' + d + '</span>' + (n ? '<span class="cal-dots">' + dots.map(c => '<i style="background:' + c + ';"></i>').join('') + (n > MAXD ? '<b>+' + (n - MAXD) + '</b>' : '') + '</span>' : '') + '</button>';
  }
  const di = calDayInfo(calSelDay);
  const semHTML = (di.sem || []).map(x => '<div class="cal-entry" ' + (typeof _belIsAdmin === 'function' && _belIsAdmin() ? 'onclick="belOpenSemesters()" ' : '') + 'style="border-left:3px solid ' + (x.kind === 'frei' ? 'rgba(142,99,217,.55)' : '#8e63d9') + ';"><div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:calc(14px*var(--fs,1));">🎓 ' + (x.kind === 'frei' ? 'Vorlesungsfreie Zeit: ' : 'Vorlesungszeit: ') + esc(x.name) + '</div><div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:2px;">' + (x.hochschule ? esc(x.hochschule) + ' · ' : '') + _calDe(x.start_date) + ' – ' + _calDe(x.end_date) + '</div></div></div>').join('');
  const infoHTML = semHTML + di.hol.map(h => '<div class="cal-entry" style="cursor:default;border-left:3px solid ' + (h.t === 'p' ? '#e53935' : '#4f8fe0') + ';"><div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:calc(14px*var(--fs,1));">' + (h.t === 'p' ? '🎉 Feiertag: ' : '🏖 Schulferien: ') + esc(h.n) + (h.t === 's' && calState() ? ' · ' + esc(calState().replace('DE-', '')) : '') + '</div>' + (h.t === 's' ? '<div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:2px;">' + esc(CAL_STATES[calState()] || '') + ' · ' + _calDe(h.s) + ' – ' + _calDe(h.e) + '</div>' : '') + '</div></div>').join('')
    + di.closures.map(c => '<div class="cal-entry" onclick="belOpenClosures()" style="border-left:3px solid #e53935;background:repeating-linear-gradient(135deg,rgba(229,57,53,.10) 0 8px,transparent 8px 16px);"><div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:calc(14px*var(--fs,1));">⛔ Gesperrt: ' + esc(belClosureScope(c)) + (c.reason ? ' – ' + esc(c.reason) : '') + '</div><div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:2px;">' + _calDe(c.start_date) + (c.end_date !== c.start_date ? ' – ' + _calDe(c.end_date) : '') + (c.start_time ? ' · ' + esc(_belHm(c.start_time)) + '–' + esc(_belHm(c.end_time || '23:59')) : '') + '</div></div><div style="color:var(--text-3);">›</div></div>').join('');
  const dayGames = gamesOn(calSelDay);
  const gameHTML = dayGames.map(g => '<div class="cal-entry" onclick="openBelegung()" style="border-left:3px solid #e5a028;">'
    + '<div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:calc(14px*var(--fs,1));">🏆 ' + esc(_belTitle(g.b)) + '</div>'
    + '<div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:2px;">' + esc(_belHm(g.b.start_time)) + '–' + esc(_belHm(g.b.end_time)) + (g.b.kickoff ? ' · Anstoß ' + esc(_belHm(g.b.kickoff)) : '') + ' · ' + esc(g.venue.name) + ' · aus der Platzbelegung</div></div>'
    + '<div style="color:var(--text-3);">›</div></div>').join('');
  const dayList = (byDay[calSelDay] || []);
  const listHTML = dayList.length
    ? dayList.map(e => {
      const p = e.plan || {}; const mins = _calTotalMin(p);
      const cnt = (p.lanes || []).reduce((a, l) => a + (l || []).length, 0);
      if (p.kind === 'day') {
        const es = p.entries || [], ts = es.map(x => x.startTime).filter(Boolean).sort();
        return '<div class="cal-entry" onclick="openCalEntry(\'' + escJs(e.id) + '\')">'
          + '<div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:calc(14px*var(--fs,1));">📅 ' + esc(e.name || 'Tag') + '</div>'
          + '<div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:2px;">' + es.length + (es.length !== 1 ? ' Einträge' : ' Eintrag') + (ts.length ? ' · ' + esc(ts[0]) + (ts.length > 1 ? ' – ' + esc(ts[ts.length - 1]) : '') : '') + '</div></div>'
          + '<div style="color:var(--text-3);">›</div></div>';
      }
      return '<div class="cal-entry" onclick="openCalEntry(\'' + escJs(e.id) + '\')">'
        + '<div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:calc(14px*var(--fs,1));">' + esc(e.name || p.name || 'Trainingseinheit') + '</div>'
        + '<div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:2px;">' + cnt + ' Übung' + (cnt !== 1 ? 'en' : '') + (mins ? ' · ca. ' + mins + ' min' : '') + '</div></div>'
        + '<div style="color:var(--text-3);">›</div></div>';
    }).join('')
    : ((dayGames.length || infoHTML) ? '' : '<div style="font-size:calc(13px*var(--fs,1));color:var(--text-3);padding:10px 0;">Keine Einheit an diesem Tag.</div>');
  const teamBar = (teams.length > 1 || (teams.length && belCalendarIsClubView())) ? '<div style="display:flex;align-items:center;gap:8px;margin:0 0 12px;font-size:calc(12px*var(--fs,1));color:var(--text-3);flex-wrap:wrap;">' + (belCalendarIsClubView() ? 'Vereinskalender – Spieltage aller Mannschaften:' : 'Spieltage deiner Mannschaften:') + ' <select class="fc" style="max-width:200px;padding:6px 8px;font-size:calc(12px*var(--fs,1));" onchange="calTeam=this.value;paintCalendar()"><option value="">Alle Mannschaften</option>' + teams.map(t => '<option value="' + esc(t) + '"' + (t === calTeam ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></div>' : '';
  root.innerHTML = calBarHtml() + teamBar + (typeof spBarHtml === 'function' ? spBarHtml() : '') + '<div class="cal-head">'
    + '<button type="button" class="cal-nav" onclick="calShift(-1)" aria-label="Vorheriger Monat">‹</button>'
    + '<div class="cal-title">' + CAL_MONTHS[m] + ' ' + y + '</div>'
    + '<button type="button" class="cal-nav" onclick="calShift(1)" aria-label="Nächster Monat">›</button>'
    + '<button type="button" class="bsc cal-todaybtn" onclick="calToday()">Heute</button></div>'
    + '<div class="cal-grid">' + ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(d => '<div class="cal-wd">' + d + '</div>').join('') + cells + '</div>'
    + '<div class="cal-daypanel"><div class="cal-daytitle">' + _calDe(calSelDay) + '</div>' + infoHTML + gameHTML + listHTML + (typeof termineDayHtml === 'function' ? termineDayHtml(calSelDay) : '') + calSourceNote() + '</div>';
}

function calShift(delta) { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + delta, 1); paintCalendar(); calEnsureHol(calMonth.getFullYear()).then(ch => { if (ch) paintCalendar(); }); }
function calToday() { calMonth = new Date(); calSelDay = _calISO(new Date()); paintCalendar(); }
function calSelect(iso) {
  calSelDay = iso; paintCalendar();
  // Tag ohne Einheit, Termin und Spiel: gleich das Fenster für einen neuen Termin öffnen
  if (currentUser && typeof termineOpenEditor === 'function' && typeof termineReady !== 'undefined' && termineReady) {
    const nPlans = _calSportEntries().filter(e => e.entry_date === iso).length;
    const nGames = typeof belCalendarGamesOn === 'function' ? belCalendarGamesOn(iso, _curSportId()).filter(g => !calTeam || (g.b.team || '') === calTeam).length : 0;
    if (!nPlans && !nGames && !termineCountOn(iso)) termineOpenEditor(iso);
  }
}

function _calTotalMin(p) {
  let t = 0;
  (p.lanes || []).forEach(l => (l || []).forEach(raw => {
    const it = typeof raw === 'string' ? { id: raw } : raw;
    const ex = exercises.find(e => e.id === it.id) || {};
    const d = parseInt(it.duration != null ? it.duration : ex.duration) || 0; t += d;
  }));
  return t;
}

// ── Detailansicht einer Einheit ─────────────────────────────────
function openCalEntry(id) {
  const e = calEntries.find(x => x.id === id); if (!e) return;
  const p = e.plan || {};
  if (p.kind === 'day') { openCalDayEntry(e); return; }
  const names = p.exNames || {};
  const sections = (p.lanes || []).map((lane, si) => {
    const items = (lane || []).map(raw => {
      const it = typeof raw === 'string' ? { id: raw } : raw;
      const ex = exercises.find(x => x.id === it.id);
      const name = ex ? ex.name : (names[it.id] || 'Übung nicht mehr verfügbar');
      const dur = it.duration != null ? it.duration : (ex && ex.duration) || '';
      const pl = it.players != null ? it.players : (ex && ex.players) || '';
      const tr = (typeof coachNames === 'function') ? coachNames(it.coachIds) : [];
      return '<div style="padding:8px 0;border-bottom:1px solid var(--border);">'
        + '<div style="font-size:calc(13px*var(--fs,1));font-weight:700;">' + esc(name) + '</div>'
        + '<div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:2px;">' + (dur ? '⏱ ' + esc(dur) + ' min ' : '') + (pl ? '· 👥 ' + esc(pl) + ' ' : '') + (tr.length ? '· 🧑‍🏫 ' + esc(tr.join(', ')) : '') + '</div>'
        + (it.notes ? '<div class="pi-note-prev" style="max-height:none;">' + esc(it.notes) + '</div>' : '') + '</div>';
    }).join('');
    if (!items) return '';
    const sec = (typeof SECS !== 'undefined' && SECS[si]) || { name: 'Abschnitt ' + (si + 1), color: '#888' };
    return '<div style="margin-bottom:12px;"><div style="display:flex;align-items:center;gap:8px;padding:5px 10px;border-radius:8px;background:' + sec.color + '18;margin-bottom:4px;">'
      + '<div style="width:9px;height:9px;border-radius:50%;background:' + sec.color + ';flex-shrink:0;"></div>'
      + '<div style="font-size:calc(11px*var(--fs,1));font-weight:800;color:' + sec.color + ';text-transform:uppercase;letter-spacing:.5px;">' + esc(sec.name) + '</div></div>' + items + '</div>';
  }).join('');
  const mins = _calTotalMin(p);
  document.getElementById('calEntryModal')?.remove();
  const m = document.createElement('div');
  m.id = 'calEntryModal';
  m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
  m.onclick = ev => { if (ev.target === m) m.remove(); };
  m.innerHTML = '<div style="background:var(--surface);border-radius:16px;max-width:560px;width:100%;max-height:calc(88*var(--vh,1vh));overflow-y:auto;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.5);">'
    + '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;"><div>'
    + '<div style="font-family:Barlow Condensed,sans-serif;font-size:calc(22px*var(--fs,1));font-weight:900;">' + esc(e.name || p.name || 'Trainingseinheit') + '</div>'
    + '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);margin:2px 0 12px;">' + _calDe(e.entry_date) + (mins ? ' · ca. ' + mins + ' min' : '') + '</div></div>'
    + '<button type="button" data-act="close" style="background:none;border:none;font-size:calc(20px*var(--fs,1));cursor:pointer;color:var(--text-3);">✕</button></div>'
    + (sections || '<div style="color:var(--text-3);font-size:calc(13px*var(--fs,1));">Keine Übungen.</div>')
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px;">'
    + '<button type="button" class="bpr" data-act="open" style="flex:1 1 100%;">Im Trainingsplan öffnen</button>'
    + '<button type="button" class="bsc" data-act="copy" style="flex:1;">Kopie für neuen Tag</button>'
    + '<button type="button" data-act="del" style="flex:1;padding:8px;background:none;border:1.5px solid #e53935;color:#e53935;border-radius:8px;cursor:pointer;font-weight:700;">Löschen</button></div>'
    + '<div id="calCopyBox" style="display:none;margin-top:12px;padding:12px;border:1px solid var(--border);border-radius:10px;background:var(--surface-2);">'
    + '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-2);margin-bottom:8px;">Neuer Tag für die Kopie:</div>'
    + '<div style="display:flex;gap:8px;"><input type="date" id="calCopyDate" class="fc" style="flex:1;"><button type="button" class="bpr" data-act="copysave">Kopie speichern</button></div></div>'
    + '</div>';
  document.body.appendChild(m);
  m.querySelector('[data-act=close]').onclick = () => m.remove();
  m.querySelector('[data-act=open]').onclick = () => { m.remove(); openCalEntryInPlanner(id); };
  m.querySelector('[data-act=copy]').onclick = () => { const b = m.querySelector('#calCopyBox'); b.style.display = ''; m.querySelector('#calCopyDate').value = _calISO(new Date()); };
  m.querySelector('[data-act=copysave]').onclick = () => copyCalEntry(id, m.querySelector('#calCopyDate').value, m);
  m.querySelector('[data-act=del]').onclick = () => deleteCalEntry(id, m);
}

// Tagesplan aus einem Block: Zeitfenster und verknüpfte Trainingspläne
function openCalDayEntry(e) {
  const p = e.plan || {};
  const ico = t => t === 'training' ? _ballIcon() : t === 'game' ? '🏆' : '☕';
  document.getElementById('calEntryModal')?.remove();
  const m = document.createElement('div');
  m.id = 'calEntryModal';
  m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
  m.onclick = ev => { if (ev.target === m) m.remove(); };
  m.innerHTML = '<div style="background:var(--surface);border-radius:16px;max-width:560px;width:100%;max-height:calc(88*var(--vh,1vh));overflow-y:auto;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.5);">'
    + '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;"><div>'
    + '<div id="cdTitle" style="font-family:Barlow Condensed,sans-serif;font-size:calc(22px*var(--fs,1));font-weight:900;"></div>'
    + '<div id="cdMeta" style="font-size:calc(12px*var(--fs,1));color:var(--text-3);margin:2px 0 12px;"></div></div>'
    + '<button type="button" data-act="close" style="background:none;border:none;font-size:calc(20px*var(--fs,1));cursor:pointer;color:var(--text-3);">✕</button></div>'
    + '<div id="cdList"></div>'
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px;">'
    + '<button type="button" class="bsc" data-act="copy" style="flex:1;">Kopie für neuen Tag</button>'
    + '<button type="button" data-act="del" style="flex:1;padding:8px;background:none;border:1.5px solid #e53935;color:#e53935;border-radius:8px;cursor:pointer;font-weight:700;">Löschen</button></div>'
    + '<div id="calCopyBox" style="display:none;margin-top:12px;padding:12px;border:1px solid var(--border);border-radius:10px;background:var(--surface-2);">'
    + '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-2);margin-bottom:8px;">Neuer Tag für die Kopie:</div>'
    + '<div style="display:flex;gap:8px;"><input type="date" id="calCopyDate" class="fc" style="flex:1;"><button type="button" class="bpr" data-act="copysave">Kopie speichern</button></div></div></div>';
  document.body.appendChild(m);
  m.querySelector('#cdTitle').textContent = e.name || 'Tag';
  m.querySelector('#cdMeta').textContent = _calDe(e.entry_date) + (p.weekLabel ? ' · ' + p.weekLabel : '');
  const list = m.querySelector('#cdList');
  [...(p.entries || [])].sort((a, b) => (a.startTime || '00:00').localeCompare(b.startTime || '00:00')).forEach(en => {
    const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:10px;padding:8px 0;border-bottom:1px solid var(--border);align-items:flex-start;';
    const t = document.createElement('div'); t.style.cssText = 'width:96px;flex-shrink:0;font-size:calc(12px*var(--fs,1));color:var(--text-3);'; t.textContent = (en.startTime || '–') + (en.endTime ? ' – ' + en.endTime : ''); row.appendChild(t);
    const b = document.createElement('div'); b.style.cssText = 'flex:1;min-width:0;';
    const h = document.createElement('div'); h.style.cssText = 'font-size:calc(13px*var(--fs,1));font-weight:700;'; h.textContent = ico(en.type) + ' ' + (en.title || ''); b.appendChild(h);
    if (en.notes) { const n = document.createElement('div'); n.className = 'pi-note-prev'; n.style.maxHeight = 'none'; n.textContent = en.notes; b.appendChild(n); }
    const snap = en.planId && (p.plans || {})[en.planId];
    if (snap) { const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'bsc'; btn.style.cssText = 'margin-top:6px;padding:5px 10px;font-size:calc(12px*var(--fs,1));'; btn.textContent = '📋 ' + snap.name + ' im Trainingsplan öffnen';
      btn.onclick = () => { m.remove(); if (typeof resetPlanPlayerNames === 'function') resetPlanPlayerNames(); currentPlan = { name: snap.name || '', lanes: _calDeepCopy(snap.lanes || [[], [], [], [], [], []]) }; const n = document.getElementById('planName'); if (n) n.value = currentPlan.name; goPage('planner'); setTimeout(() => { const d = document.getElementById('planDate'); if (d) d.value = e.entry_date; }, 50); showToast('Plan im Trainingsplan geöffnet'); };
      b.appendChild(btn); }
    row.appendChild(b); list.appendChild(row);
  });
  if (!list.children.length) list.innerHTML = '<div style="color:var(--text-3);font-size:calc(13px*var(--fs,1));">Keine Einträge.</div>';
  m.querySelector('[data-act=close]').onclick = () => m.remove();
  m.querySelector('[data-act=copy]').onclick = () => { m.querySelector('#calCopyBox').style.display = ''; m.querySelector('#calCopyDate').value = _calISO(new Date()); };
  m.querySelector('[data-act=copysave]').onclick = () => copyCalEntry(e.id, m.querySelector('#calCopyDate').value, m);
  m.querySelector('[data-act=del]').onclick = () => deleteCalEntry(e.id, m);
}

function openCalEntryInPlanner(id) {
  const e = calEntries.find(x => x.id === id); if (!e) return;
  const p = e.plan || {};
  if (typeof resetPlanPlayerNames === 'function') resetPlanPlayerNames();
  currentPlan = { name: e.name || p.name || '', lanes: _stripLaneNames(_calDeepCopy(p.lanes || [[], [], [], [], [], []])) };
  const n = document.getElementById('planName'); if (n) n.value = currentPlan.name;
  goPage('planner');
  setTimeout(() => { const d = document.getElementById('planDate'); if (d) d.value = e.entry_date; }, 50);
  showToast('Einheit im Trainingsplan geöffnet');
}

async function copyCalEntry(id, dateISO, modal) {
  const e = calEntries.find(x => x.id === id); if (!e) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO || '')) { showToast('Bitte ein Datum wählen', 'err'); return; }
  const { error } = await _supabase.from('calendar_entries').insert({
    owner_id: currentUser.id, entry_date: dateISO, name: e.name, sport: e.sport || _curSportId(), plan: _calDeepCopy(e.plan || {}), source_plan_id: null
  });
  if (error) { showToast('Kopie konnte nicht gespeichert werden', 'err'); console.warn(error); return; }
  modal.remove();
  calSelDay = dateISO; calMonth = new Date(dateISO + 'T12:00:00');
  await loadCalendarEntries(); paintCalendar();
  showToast('Kopie am ' + _calDe(dateISO) + ' gespeichert');
}

async function deleteCalEntry(id, modal) {
  if (!confirm('Diese Einheit aus dem Kalender löschen?')) return;
  const { error } = await _supabase.from('calendar_entries').delete().eq('id', id).eq('owner_id', currentUser.id);
  if (error) { showToast('Löschen fehlgeschlagen', 'err'); return; }
  calEntries = calEntries.filter(x => x.id !== id);
  modal.remove(); paintCalendar(); showToast('Einheit gelöscht');
}

// ── Beim Speichern eines Plans: im Kalender speichern? ───────────
function askSaveToCalendar(plan) {
  if (!currentUser || !plan) return;
  const raw = document.getElementById('planDate')?.value;
  const dateISO = /^\d{4}-\d{2}-\d{2}$/.test(raw || '') ? raw : _calISO(new Date());
  document.getElementById('calAskModal')?.remove();
  const m = document.createElement('div');
  m.id = 'calAskModal';
  m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
  m.innerHTML = '<div style="background:var(--surface);border-radius:16px;max-width:380px;width:100%;padding:24px;box-shadow:0 20px 60px rgba(0,0,0,.4);text-align:center;">'
    + '<div style="font-size:calc(34px*var(--fs,1));margin-bottom:8px;">📅</div>'
    + '<div style="font-family:Barlow Condensed,sans-serif;font-size:calc(21px*var(--fs,1));font-weight:900;margin-bottom:8px;">Im Kalender speichern?</div>'
    + '<div id="calAskText" style="font-size:calc(13px*var(--fs,1));color:var(--text-2);line-height:1.6;margin-bottom:18px;"></div>'
    + '<div style="display:flex;gap:8px;"><button type="button" class="bsc" data-act="no" style="flex:1;">Nein</button><button type="button" class="bpr" data-act="yes" style="flex:2;">Ja, speichern</button></div></div>';
  document.body.appendChild(m);
  m.querySelector('#calAskText').textContent = 'Soll die Einheit „' + (plan.name || 'Trainingseinheit') + '“ am ' + _calDe(dateISO) + ' im Kalender gespeichert werden?';
  m.querySelector('[data-act=no]').onclick = () => m.remove();
  m.querySelector('[data-act=yes]').onclick = async () => { m.remove(); await saveCalendarEntry(plan, dateISO); };
}

async function saveCalendarEntry(plan, dateISO) {
  if (!currentUser || !_supabase) return;
  const exNames = {};
  (plan.lanes || []).forEach(l => (l || []).forEach(raw => { const id = typeof raw === 'string' ? raw : raw.id; const ex = exercises.find(e => e.id === id); if (ex) exNames[id] = ex.name; }));
  const snapshot = { name: plan.name, lanes: _stripLaneNames(_calDeepCopy(plan.lanes || [])), totals: plan.totals || [], exNames };
  const sport = plan.sport || _curSportId();
  // Gleicher Plan am gleichen Tag: vorhandenen Eintrag aktualisieren statt doppelt anzulegen
  const found = await _supabase.from('calendar_entries').select('id').eq('owner_id', currentUser.id).eq('source_plan_id', plan.id).eq('entry_date', dateISO);
  if (found.error) { showToast('Kalender noch nicht verfügbar', 'err'); console.warn(found.error); return; }
  let error;
  if (found.data && found.data.length) {
    ({ error } = await _supabase.from('calendar_entries').update({ name: plan.name, plan: snapshot, sport }).eq('id', found.data[0].id).eq('owner_id', currentUser.id));
  } else {
    ({ error } = await _supabase.from('calendar_entries').insert({ owner_id: currentUser.id, entry_date: dateISO, name: plan.name, sport, plan: snapshot, source_plan_id: plan.id }));
  }
  if (error) { showToast('Im Kalender speichern fehlgeschlagen', 'err'); console.warn(error); return; }
  showToast('✓ Im Kalender am ' + _calDe(dateISO) + ' gespeichert');
}

// ── Feiertage und Schulferien (automatisch, nur Anzeige) ───────────
// Quelle: OpenHolidays API (openholidaysapi.org, ohne Schlüssel, Antworten im Browser 7 Tage zwischengespeichert).
// Das Bundesland kommt aus dem Verein (Vereins-Leitung wählt es), ohne Verein aus einer persönlichen Auswahl. Nichts wird in der Datenbank gespeichert.
const CAL_STATES = { 'DE-BW': 'Baden-Württemberg', 'DE-BY': 'Bayern', 'DE-BE': 'Berlin', 'DE-BB': 'Brandenburg', 'DE-HB': 'Bremen', 'DE-HH': 'Hamburg', 'DE-HE': 'Hessen', 'DE-MV': 'Mecklenburg-Vorpommern', 'DE-NI': 'Niedersachsen', 'DE-NW': 'Nordrhein-Westfalen', 'DE-RP': 'Rheinland-Pfalz', 'DE-SL': 'Saarland', 'DE-SN': 'Sachsen', 'DE-ST': 'Sachsen-Anhalt', 'DE-SH': 'Schleswig-Holstein', 'DE-TH': 'Thüringen' };
let calHolByYear = {}; // 'DE-NW|2026' → [{s,e,n,t:'p'|'s'}]
const _calLs = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } } };
const calHolOn = () => _calLs.get('ac_cal_hol') !== '0';
const calUniOn = () => _calLs.get('ac_cal_uni') !== '0'; // Semester-/Vorlesungszeiten: Häkchen wird pro Nutzer gemerkt
function calState() { return (currentClub && currentClub.bundesland) || (!currentClub ? (_calLs.get('ac_bundesland') || '') : ''); }
async function calEnsureHol(year, quiet) { // true, wenn neue Daten geladen wurden
  const st = calState(); if (!st || !calHolOn() || calHolByYear[st + '|' + year]) return false;
  if (currentClub && currentClub.bundesland === undefined) { try { const r = await _supabase.from('clubs').select('bundesland').eq('id', currentClub.id).single(); currentClub.bundesland = r.data?.bundesland || null; } catch (e) { currentClub.bundesland = null; } if (!currentClub.bundesland) return false; return calEnsureHol(year, quiet); }
  const key = 'ac_hol_' + st + '_' + year; let c = null; try { c = JSON.parse(_calLs.get(key) || 'null'); } catch (e) { }
  if (c && Date.now() - c.t < 7 * 864e5) { calHolByYear[st + '|' + year] = c.d; return true; }
  try {
    const q = 'countryIsoCode=DE&languageIsoCode=DE&subdivisionCode=' + st + '&validFrom=' + year + '-01-01&validTo=' + year + '-12-31';
    const [p, s] = await Promise.all(['PublicHolidays', 'SchoolHolidays'].map(ep => fetch('https://openholidaysapi.org/' + ep + '?' + q).then(r => r.ok ? r.json() : Promise.reject(new Error(ep)))));
    const nm = x => (x.name.find(n => n.language === 'DE') || x.name[0] || {}).text || '';
    const d = p.map(x => ({ s: x.startDate, e: x.endDate, n: nm(x), t: 'p' })).concat(s.map(x => ({ s: x.startDate, e: x.endDate, n: nm(x), t: 's' })));
    _calLs.set(key, JSON.stringify({ t: Date.now(), d })); calHolByYear[st + '|' + year] = d; return true;
  } catch (e) { console.warn('Feiertage nicht ladbar', e); if (c) { calHolByYear[st + '|' + year] = c.d; return true; } return false; } // offline: ältere Daten, sonst nichts
}
function calDayInfo(iso) {
  const st = calState(), y = +iso.slice(0, 4), hol = [];
  if (st && calHolOn()) [y - 1, y].forEach(yy => (calHolByYear[st + '|' + yy] || []).forEach(h => { if (h.s <= iso && iso <= h.e && !hol.some(x => x.n === h.n && x.s === h.s)) hol.push(h); }));
  const closures = (typeof CALG !== 'undefined' && CALG.closures || []).filter(c => c.start_date <= iso && iso <= c.end_date);
  const sem = calUniOn() ? (typeof CALG !== 'undefined' && CALG.semesters || []).filter(x => x.start_date <= iso && iso <= x.end_date) : [];
  const cls = (sem.some(x => x.kind !== 'frei') ? ' cal-sem' : sem.length ? ' cal-semfrei' : '') + (hol.some(h => h.t === 'p') ? ' cal-hol' : '') + (hol.some(h => h.t === 's') ? ' cal-fer' : '') + (closures.length ? ' cal-sperr' : '');
  const title = hol.map(h => (h.t === 'p' ? 'Feiertag: ' : 'Schulferien: ') + h.n + (h.t === 's' && st ? ' · ' + st.replace('DE-', '') : '')).concat(sem.map(x => (x.kind === 'frei' ? 'Vorlesungsfrei: ' : 'Vorlesungszeit: ') + x.name)).concat(closures.map(c => 'Gesperrt: ' + (typeof belClosureScope === 'function' ? belClosureScope(c) : '') + (c.reason ? ' – ' + c.reason : ''))).join(' · ');
  return { hol, closures, sem, cls, title };
}
function calSetState(v) { if (currentClub) { _supabase.from('clubs').update({ bundesland: v || null }).eq('id', currentClub.id).then(r => { if (r.error) { showToast('Bundesland konnte nicht gespeichert werden (Datenbank aktualisiert?).', 'err'); return; } currentClub.bundesland = v || null; calEnsureHol(calMonth.getFullYear()).then(() => paintCalendar()); }); } else { _calLs.set('ac_bundesland', v); calEnsureHol(calMonth.getFullYear()).then(() => paintCalendar()); } }
function calToggleUni(on) { _calLs.set('ac_cal_uni', on ? '1' : '0'); paintCalendar(); }
function calToggleHol(on) { _calLs.set('ac_cal_hol', on ? '1' : '0'); calEnsureHol(calMonth.getFullYear()).then(() => paintCalendar()); }
function calBarHtml() {
  const canPick = !currentClub || (typeof _belIsAdmin === 'function' && _belIsAdmin()), st = calState();
  const sel = canPick ? '<select class="fc" style="max-width:220px;padding:6px 8px;font-size:calc(12px*var(--fs,1));" onchange="calSetState(this.value)"><option value="">Bundesland wählen …</option>' + Object.entries(CAL_STATES).map(([k, l]) => '<option value="' + k + '"' + (k === st ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>' : (st ? '<span>' + esc(CAL_STATES[st] || '') + '</span>' : '');
  const closeBtn = currentClub && typeof _belIsAdmin === 'function' && _belIsAdmin() ? '<button type="button" class="bsc" style="padding:6px 12px;font-size:calc(12px*var(--fs,1));" onclick="belOpenClosures()">⛔ Sperrzeit eintragen</button>' : (currentClub && (CALG.closures || []).length ? '<button type="button" class="bsc" style="padding:6px 12px;font-size:calc(12px*var(--fs,1));" onclick="belOpenClosures()">⛔ Sperrzeiten ansehen</button>' : '');
  const semBtn = currentClub && typeof _belIsAdmin === 'function' && _belIsAdmin() ? '<button type="button" class="bsc" style="padding:6px 12px;font-size:calc(12px*var(--fs,1));" onclick="belOpenSemesters()">🎓 Semesterzeiten eintragen</button>' : '';
  const uniChk = currentClub && (semBtn || (CALG.semesters || []).length) ? '<label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" ' + (calUniOn() ? 'checked' : '') + ' onchange="calToggleUni(this.checked)" style="accent-color:#8e63d9;width:16px;height:16px;"> Semester-/Vorlesungszeiten anzeigen</label>' : '';
  return '<div style="display:flex;align-items:center;gap:12px;margin:0 0 14px;font-size:calc(12px*var(--fs,1));color:var(--text-3);flex-wrap:wrap;">'
    + '<label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" ' + (calHolOn() ? 'checked' : '') + ' onchange="calToggleHol(this.checked)" style="accent-color:#2d9a5c;width:16px;height:16px;"> Feiertage &amp; Schulferien anzeigen</label>' + uniChk + sel + closeBtn + semBtn + '</div>';
}
function calLegendHtml() {
  const it = (c, t, l) => '<span style="display:inline-flex;align-items:center;gap:5px;"><i style="display:inline-block;width:' + (l ? '16px' : '10px') + ';height:' + (l ? '4px' : '10px') + ';border-radius:' + (l ? '2px' : '50%') + ';background:' + c + ';"></i>' + t + '</span>';
  const a = [];
  if (calState() && calHolOn()) a.push(it('#e53935', 'Feiertag'), it('#4f8fe0', 'Schulferien ' + (calState() || '').replace('DE-', ''), 1));
  if (calUniOn() && (CALG.semesters || []).length) a.push(it('#8e63d9', 'Vorlesungszeit', 1));
  if ((CALG.closures || []).length) a.push(it('#e53935', 'Sperrzeit'));
  return a.length ? '<div style="display:flex;gap:14px;flex-wrap:wrap;font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:12px;">' + a.join('') + '</div>' : '';
}
function calSourceNote() { return calLegendHtml() + (calState() && calHolOn() ? '<div style="font-size:calc(10px*var(--fs,1));color:var(--text-3);margin-top:14px;">Feiertage und Schulferien: OpenHolidays API (openholidaysapi.org)</div>' : ''); }
