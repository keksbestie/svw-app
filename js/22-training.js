// ═════════════════════════════════════════════════════
// TRAININGSMODUS (Handy auf dem Platz)
// Seite „Training“: geplante Trainings (Kalender), aktueller Plan und gespeicherte Pläne zur Auswahl.
// Trainingsmodus: Vollbild, eine Übung pro Seite, Bilder per Tipp vergrößerbar, nur über „Beenden“ verlassbar.
// Funktioniert auch ohne Internet (Pläne, Übungen und Bilder werden vorab zwischengespeichert).
// ═════════════════════════════════════════════════════
var _trn = null;          // laufendes Training: {name, items:[{ex,item,si}], i}
window._trainingActive = false;
var _trnWake = null;
var TRN_CAL_KEY = 'ac_trn_cal';
var TRN_IMG_CACHE = 'ac-trn-img';

function _trnEsc(s) { return (typeof esc === 'function') ? esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function _trnISO(d) { const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
function _trnLaneItem(raw) { return typeof raw === 'string' ? { id: raw } : (raw || {}); }

// Übungsfolge eines Plans (Abschnitte 1 bis 5, ohne Sondertraining-Bahn, wie im Planer)
function _trnBuild(lanes) {
  const out = [];
  (lanes || []).slice(0, 5).forEach((lane, si) => {
    (lane || []).forEach(raw => {
      const item = _trnLaneItem(raw);
      const ex = (typeof exercises !== 'undefined' ? exercises : []).find(e => String(e.id) === String(item.id));
      if (ex) out.push({ ex, item, si });
    });
  });
  return out;
}
function _trnMinutes(items) {
  return items.reduce((s, x) => s + (parseInt(x.item.duration != null ? x.item.duration : x.ex.duration, 10) || 0), 0);
}
function _trnPlanLine(lanes) {
  const items = _trnBuild(lanes), n = items.length, min = _trnMinutes(items);
  return n + (n === 1 ? ' Übung' : ' Übungen') + (min ? ' · ca. ' + min + ' Min.' : '');
}

// ── geplante Trainings (Kalender), auch offline aus dem Zwischenspeicher ──
function _trnCalCacheWrite() {
  try {
    const today = _trnISO(new Date());
    const list = (typeof calEntries !== 'undefined' ? calEntries : []).filter(e => e.entry_date >= today)
      .slice(0, 40).map(e => ({ id: e.id, entry_date: e.entry_date, name: e.name, sport: e.sport, plan: e.plan }));
    localStorage.setItem(TRN_CAL_KEY, JSON.stringify({ uid: currentUser && currentUser.id, list }));
  } catch (e) { /* Speicher voll: Anzeige bleibt */ }
}
function _trnCalCacheRead() {
  try {
    const c = JSON.parse(localStorage.getItem(TRN_CAL_KEY) || 'null');
    if (c && currentUser && c.uid === currentUser.id) return c.list || [];
  } catch (e) { /* leer */ }
  return [];
}
async function _trnCalEntries() {
  let list = null;
  if (navigator.onLine && currentUser && typeof loadCalendarEntries === 'function') {
    try { if (await loadCalendarEntries()) { list = calEntries; _trnCalCacheWrite(); } } catch (e) { /* offline */ }
  }
  if (!list) list = _trnCalCacheRead();
  const today = _trnISO(new Date()), sp = _curSportId(), limit = _trnISO(new Date(Date.now() + 14 * 86400000));
  return list.filter(e => e.entry_date >= today && e.entry_date <= limit && (e.sport || 'fussball') === sp)
    .sort((a, b) => a.entry_date.localeCompare(b.entry_date));
}
function _trnDayLabel(iso) {
  const t = _trnISO(new Date()), m = _trnISO(new Date(Date.now() + 86400000));
  if (iso === t) return 'Heute';
  if (iso === m) return 'Morgen';
  const d = new Date(iso + 'T12:00:00');
  return d.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
}

// ── Seite „Training“ ──
async function renderTrainingPage() {
  const root = document.getElementById('trainingRoot'); if (!root) return;
  root.innerHTML = '<div class="trn-empty">Lade …</div>';
  const entries = await _trnCalEntries();
  const planNow = (typeof currentPlan !== 'undefined' && currentPlan && currentPlan.lanes) ? currentPlan : null;
  const planNowItems = planNow ? _trnBuild(planNow.lanes) : [];
  const saved = (typeof savedPlans !== 'undefined' ? savedPlans : []).filter(p => !p._dup && (typeof _planSport !== 'function' || _planSport(p) === _curSportId()));
  const row = (title, sub, badge, call, hot) =>
    '<button type="button" class="trn-row' + (hot ? ' hot' : '') + '" onclick="' + call + '">' +
    '<span class="trn-row-main"><span class="trn-row-title">' + _trnEsc(title) + '</span><span class="trn-row-sub">' + _trnEsc(sub) + '</span></span>' +
    (badge ? '<span class="trn-badge">' + _trnEsc(badge) + '</span>' : '') + '<span class="trn-play" aria-hidden="true">▶</span></button>';
  let h = '';
  if (!navigator.onLine) h += '<div class="trn-offline">Kein Internet: Es werden die zuletzt geladenen Pläne gezeigt.</div>';
  if (entries.length) {
    h += '<h2 class="trn-h">Geplante Trainings</h2>';
    entries.forEach(e => {
      const lanes = (e.plan && e.plan.lanes) || [];
      h += row(e.name || (e.plan && e.plan.name) || 'Training', _trnPlanLine(lanes), _trnDayLabel(e.entry_date), "trainingStart('cal','" + _trnEsc(e.id) + "')", e.entry_date === _trnISO(new Date()));
    });
  }
  if (planNowItems.length) {
    h += '<h2 class="trn-h">Aktueller Plan im Planer</h2>';
    h += row(planNow.name || 'Aktueller Plan', _trnPlanLine(planNow.lanes), '', "trainingStart('now')");
  }
  if (saved.length) {
    h += '<h2 class="trn-h">Gespeicherte Pläne</h2>';
    saved.forEach(p => { h += row(p.name || 'Plan', _trnPlanLine(p.lanes), p.date || '', "trainingStart('saved','" + _trnEsc(p.id) + "')"); });
  }
  if (!h || (!entries.length && !planNowItems.length && !saved.length)) {
    h += '<div class="trn-empty"><strong>Noch kein Plan vorhanden.</strong><br>Stelle im Trainingsplan eine Einheit zusammen und speichere sie, dann kannst du sie hier starten.' +
      '<br><button type="button" class="trn-link" onclick="goPage(\'planner\')">Zum Trainingsplan</button></div>';
  }
  root.innerHTML = h;
  // Bilder der angezeigten Pläne vorab ablegen, damit der Modus auch ohne Internet funktioniert
  if (navigator.onLine) {
    const lanesAll = [].concat(entries.map(e => (e.plan && e.plan.lanes) || []), planNowItems.length ? [planNow.lanes] : [], saved.slice(0, 5).map(p => p.lanes));
    _trnPrefetch(lanesAll.reduce((acc, l) => acc.concat(_trnBuild(l)), []));
  }
}

// ── Bilder offline verfügbar machen ──
function _trnImgUrl(ex) {
  let live = null;
  try { if (typeof renderExLive === 'function') live = renderExLive(ex); } catch (e) { live = null; }
  return live || ex.image || '';
}
async function _trnPrefetch(items) {
  if (!('caches' in window)) return;
  try {
    const c = await caches.open(TRN_IMG_CACHE);
    const urls = Array.from(new Set(items.map(x => x.ex.image).filter(u => u && !u.startsWith('data:')))).slice(0, 80);
    for (const u of urls) {
      if (await c.match(u)) continue;
      try { const r = await fetch(u, { mode: 'cors' }); if (r && r.ok) await c.put(u, r); } catch (e) { /* ohne Verbindung / blockiert */ }
    }
  } catch (e) { /* kein Cache verfügbar */ }
}
function _trnLoadImg(img, url) {
  if (!img) return;
  let tried = false;
  img.onerror = async () => { // ohne Internet: Kopie aus dem Zwischenspeicher
    if (tried) return; tried = true;
    try { const c = await caches.open(TRN_IMG_CACHE), r = await c.match(url); if (r) img.src = URL.createObjectURL(await r.blob()); } catch (e) { /* kein Bild */ }
  };
  img.src = url;
}

// ── Training starten ──
function trainingStart(kind, id) {
  let name = '', lanes = null;
  if (kind === 'now') { name = currentPlan.name || 'Aktueller Plan'; lanes = currentPlan.lanes; }
  else if (kind === 'saved') { const p = (savedPlans || []).find(x => String(x.id) === String(id)); if (p) { name = p.name; lanes = p.lanes; } }
  else if (kind === 'cal') {
    const list = (typeof calEntries !== 'undefined' && calEntries.length ? calEntries : []).concat(_trnCalCacheRead());
    const e = list.find(x => String(x.id) === String(id));
    if (e) { name = e.name || (e.plan && e.plan.name) || 'Training'; lanes = (e.plan && e.plan.lanes) || []; }
  }
  const items = _trnBuild(lanes);
  // Namen der Spieler:innen gibt es nur im Arbeitsspeicher des aktuellen Plans im Planer (aus Datenschutzgründen nie gespeichert)
  if (kind === 'now' && typeof _playerNamesText === 'function') items.forEach(x => { x.names = _playerNamesText(x.ex.id, x.si, x.ex); });
  if (!items.length) { if (typeof showToast === 'function') showToast('In diesem Plan sind keine Übungen.', 'err'); return; }
  _trn = { name: name || 'Training', items, i: -1 }; // -1 = Übersichtsseite vor der ersten Übung
  _trnOpen();
}

function _trnOpen() {
  const old = document.getElementById('trainingMode'); if (old) old.remove();
  const el = document.createElement('div');
  el.id = 'trainingMode'; el.className = 'trn'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Trainingsmodus');
  el.innerHTML =
    '<div class="trn-top"><button type="button" class="trn-exit" onclick="trainingExit()">✕ Beenden</button>' +
    '<div class="trn-title" id="trnTitle"></div><div class="trn-count" id="trnCount"></div></div>' +
    '<div class="trn-bar"><i id="trnBar"></i></div>' +
    '<div class="trn-body" id="trnBody"></div>' +
    '<div class="trn-tools" id="trnTools"></div>' +
    '<div class="trn-nav"><button type="button" class="trn-btn" id="trnPrev" onclick="trainingStep(-1)">◀ Zurück</button>' +
    '<button type="button" class="trn-btn trn-primary" id="trnNext" onclick="trainingStep(1)">Weiter ▶</button></div>' +
    '<div class="trn-zoom" id="trnZoom" style="display:none"><button type="button" class="trn-zoom-x" onclick="trainingZoomClose()" aria-label="Schließen">✕</button><img alt=""><div class="trn-zoom-hint">Mit zwei Fingern zoomen, doppelt tippen zum Zurücksetzen</div></div>' +
    '<div class="trn-confirm" id="trnConfirm" style="display:none"><div class="trn-confirm-box"><strong>Training beenden?</strong><p>Du kommst dann zurück in die App.</p>' +
    '<button type="button" class="trn-btn" onclick="trainingConfirm(false)">Weiter trainieren</button>' +
    '<button type="button" class="trn-btn trn-danger" onclick="trainingConfirm(true)">Beenden</button></div></div>';
  document.body.appendChild(el);
  document.body.style.overflow = 'hidden';
  window._trainingActive = true;
  try { history.pushState({ ac: _navCur, trn: 1 }, ''); } catch (e) { /* ohne Verlauf */ }
  _trnSwipe(el.querySelector('#trnBody'));
  _trnWakeOn();
  _trnRender();
  if (typeof trainingToolsInit === 'function') trainingToolsInit();
}

function _trnRender() {
  if (!_trn) return;
  if (_trn.i < 0) { _trnRenderOverview(); return; }
  const x = _trn.items[_trn.i], ex = x.ex, item = x.item, n = _trn.items.length;
  const sec = (typeof SECS !== 'undefined' && SECS[x.si]) || { name: '', color: '#1a7f4b' };
  const dur = item.duration != null ? item.duration : ex.duration, pl = item.players != null ? item.players : ex.players, dif = item.difficulty != null ? item.difficulty : ex.difficulty;
  document.getElementById('trnTitle').textContent = _trn.name;
  document.getElementById('trnCount').textContent = 'Übung ' + (_trn.i + 1) + ' von ' + n;
  document.getElementById('trnBar').style.width = Math.round(((_trn.i + 1) / n) * 100) + '%';
  const body = document.getElementById('trnBody');
  body.innerHTML =
    '<div class="trn-sec" style="--c:' + sec.color + '">' + _trnEsc(sec.name) + '</div>' +
    '<h1 class="trn-name">' + _trnEsc(ex.name) + '</h1>' +
    '<div class="trn-meta">' + (dur ? '<span>⏱ ' + _trnEsc(dur) + (/^\d+$/.test(String(dur)) ? ' Min.' : '') + '</span>' : '') + (pl ? '<span>👥 ' + _trnEsc(pl) + '</span>' : '') + (dif ? '<span>' + _trnEsc(dif) + '</span>' : '') + '</div>' +
    (_trnImgUrl(ex) ? '<button type="button" class="trn-img" onclick="trainingZoomOpen()" aria-label="Bild vergrößern"><img alt="' + _trnEsc(ex.name) + '"><span class="trn-img-hint">Tippen zum Vergrößern</span></button>' : '') +
    (item.notes ? '<div class="trn-note"><strong>Notiz:</strong> ' + _trnEsc(item.notes).replace(/\n/g, '<br>') + '</div>' : '') +
    (x.names ? '<div class="trn-note trn-pl"><strong>Spieler:innen:</strong> ' + _trnEsc(x.names) + '</div>' : '') +
    (ex.desc ? '<div class="trn-desc">' + _trnEsc(ex.desc).replace(/\n/g, '<br>') + '</div>' : '') +
    (ex.material ? '<div class="trn-mat"><strong>Material:</strong> ' + _trnEsc(ex.material) + '</div>' : '');
  const im = body.querySelector('.trn-img img'); if (im) _trnLoadImg(im, _trnImgUrl(ex));
  body.scrollTop = 0;
  document.getElementById('trnPrev').disabled = false;
  const nx = document.getElementById('trnNext');
  nx.textContent = _trn.i === n - 1 ? 'Fertig ✓' : 'Weiter ▶';
  if (typeof trainingToolsRender === 'function') trainingToolsRender();
}
function trainingStep(d) {
  if (!_trn) return;
  const n = _trn.items.length;
  if (d > 0 && _trn.i === n - 1) { trainingExit(); return; }
  _trnPauseAll();
  _trn.i = Math.max(-1, Math.min(n - 1, _trn.i + d));
  _trnRender();
}

// ── Übersicht vor der ersten Übung: Material gesamt + Kurzübersicht ──
function _trnMatParse(txt) {
  const out = [];
  String(txt || '').split(/[,;\n]+|\s+und\s+/i).forEach(part => {
    let t = part.replace(/^[\s\-•*]+/, '').trim(); if (!t) return;
    let n = null; const m = t.match(/^(\d+)\s*(?:x|×)?\s*(.+)$/i);
    if (m) { n = parseInt(m[1], 10); t = m[2].trim(); }
    if (!t) return;
    out.push({ name: t, n });
  });
  return out;
}
function _trnMaterials(items) {
  const map = new Map();
  items.forEach(x => {
    _trnMatParse(x.ex.material).forEach(m => {
      const key = m.name.toLowerCase().replace(/\s+/g, ' ');
      const e = map.get(key) || { name: m.name, n: 0, hasNum: false, hasPlain: false };
      if (m.n != null) { e.n += m.n; e.hasNum = true; } else e.hasPlain = true;
      map.set(key, e);
    });
  });
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'de'));
}
function _trnRenderOverview() {
  const n = _trn.items.length, min = _trnMinutes(_trn.items);
  document.getElementById('trnTitle').textContent = _trn.name;
  document.getElementById('trnCount').textContent = 'Übersicht';
  document.getElementById('trnBar').style.width = '0%';
  const mats = _trnMaterials(_trn.items);
  const body = document.getElementById('trnBody');
  body.innerHTML =
    '<div class="trn-sec" style="--c:#1a7f4b">Übersicht</div>' +
    '<h1 class="trn-name">' + _trnEsc(_trn.name) + '</h1>' +
    '<div class="trn-meta"><span>' + n + (n === 1 ? ' Übung' : ' Übungen') + '</span>' + (min ? '<span>⏱ ca. ' + min + ' Min.</span>' : '') + '</div>' +
    '<h2 class="trn-oh">Material für das ganze Training</h2>' +
    (mats.length ? '<ul class="trn-mats">' + mats.map(m => '<li>' + (m.hasNum && m.n ? '<b>' + m.n + '×</b> ' : '') + _trnEsc(m.name) + (m.hasNum && m.hasPlain ? ' <i>(+ weitere)</i>' : '') + '</li>').join('') + '</ul>' : '<div class="trn-mat">Kein besonderes Material angegeben.</div>') +
    '<h2 class="trn-oh">Geplante Übungen</h2>' +
    '<ol class="trn-list">' + _trn.items.map((x, i) => {
      const d = x.item.duration != null ? x.item.duration : x.ex.duration;
      return '<li><button type="button" onclick="trainingGoTo(' + i + ')"><span class="trn-li-n">' + (i + 1) + '</span><span class="trn-li-t">' + _trnEsc(x.ex.name) + (x.item.notes ? ' <span class="trn-li-i" title="Notiz vorhanden">📝</span>' : '') + (x.names ? ' <span class="trn-li-i" title="Spieler:innen eingeteilt">👤</span>' : '') + '</span>' + (d ? '<span class="trn-li-d">' + _trnEsc(d) + (/^\d+$/.test(String(d)) ? ' Min.' : '') + '</span>' : '') + '</button></li>';
    }).join('') + '</ol>';
  body.scrollTop = 0;
  document.getElementById('trnPrev').disabled = true;
  document.getElementById('trnNext').textContent = 'Los geht’s ▶';
  if (typeof trainingToolsRender === 'function') trainingToolsRender();
}
function trainingGoTo(i) { if (!_trn) return; _trnPauseAll(); _trn.i = Math.max(0, Math.min(_trn.items.length - 1, i)); _trnRender(); }

// ── Wischen links/rechts ──
function _trnSwipe(el) {
  let sx = 0, sy = 0, t0 = 0;
  el.addEventListener('touchstart', e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; t0 = Date.now(); }, { passive: true });
  el.addEventListener('touchend', e => {
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 55 && Date.now() - t0 < 700) trainingStep(dx < 0 ? 1 : -1);
  }, { passive: true });
}

// ── Bild vergrößern (Tippen, Zwei-Finger-Zoom, Verschieben) ──
var _trnZ = { s: 1, x: 0, y: 0 };
function trainingZoomOpen() {
  if (!_trn) return;
  const z = document.getElementById('trnZoom'), img = z.querySelector('img');
  _trnZ = { s: 1, x: 0, y: 0 }; _trnZApply(img);
  _trnLoadImg(img, _trnImgUrl(_trn.items[_trn.i].ex));
  z.style.display = 'flex';
  if (!z._wired) {
    z._wired = true;
    let d0 = 0, s0 = 1, px = 0, py = 0, last = 0;
    const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    img.addEventListener('touchstart', e => {
      if (e.touches.length === 2) { d0 = dist(e.touches); s0 = _trnZ.s; }
      else if (e.touches.length === 1) { px = e.touches[0].clientX - _trnZ.x; py = e.touches[0].clientY - _trnZ.y; const now = Date.now(); if (now - last < 300) { _trnZ = { s: 1, x: 0, y: 0 }; _trnZApply(img); } last = now; }
    }, { passive: true });
    img.addEventListener('touchmove', e => {
      e.preventDefault();
      if (e.touches.length === 2 && d0) { _trnZ.s = Math.max(1, Math.min(6, s0 * dist(e.touches) / d0)); }
      else if (e.touches.length === 1 && _trnZ.s > 1) { _trnZ.x = e.touches[0].clientX - px; _trnZ.y = e.touches[0].clientY - py; }
      _trnZApply(img);
    }, { passive: false });
    img.addEventListener('dblclick', () => { _trnZ = { s: 1, x: 0, y: 0 }; _trnZApply(img); });
  }
}
function _trnZApply(img) { img.style.transform = 'translate(' + _trnZ.x + 'px,' + _trnZ.y + 'px) scale(' + _trnZ.s + ')'; }
function trainingZoomClose() { const z = document.getElementById('trnZoom'); if (z) z.style.display = 'none'; }

// ── Verlassen nur bewusst ──
function trainingExit() { const c = document.getElementById('trnConfirm'); if (c) c.style.display = 'flex'; }
function trainingConfirm(yes) {
  const c = document.getElementById('trnConfirm'); if (c) c.style.display = 'none';
  if (yes) _trnClose();
}
// Handy-Zurück-Taste: erst Bildvergrößerung schließen, sonst nach dem Beenden fragen (nie still verlassen)
function trainingBackAttempt() {
  const z = document.getElementById('trnZoom'), c = document.getElementById('trnConfirm');
  if (z && z.style.display !== 'none') { trainingZoomClose(); return; }
  if (c && c.style.display !== 'none') { c.style.display = 'none'; return; }
  trainingExit();
}
function _trnClose(silent) {
  const el = document.getElementById('trainingMode'); if (el) el.remove();
  window._trainingActive = false; _trn = null;
  document.body.style.overflow = '';
  _trnWakeOff();
  if (typeof trainingToolsStop === 'function') trainingToolsStop();
  if (!silent && typeof goPage === 'function') goPage('training');
}

// ── Bildschirm anlassen ──
async function _trnWakeOn() {
  try { if ('wakeLock' in navigator && !_trnWake) { _trnWake = await navigator.wakeLock.request('screen'); _trnWake.addEventListener('release', () => { _trnWake = null; }); } } catch (e) { /* nicht unterstützt */ }
}
function _trnWakeOff() { try { if (_trnWake) _trnWake.release(); } catch (e) { /* egal */ } _trnWake = null; }
document.addEventListener('visibilitychange', () => { if (!document.hidden && window._trainingActive) _trnWakeOn(); });

// ═════════════════════════════════════════════════════
// STOPPUHR UND PUNKTESTAND (Fußball, Volleyball, Basketball und Handball, nur im Trainingsmodus)
// Gilt je Übung für sich. Beim Beenden des Trainings wird alles gelöscht (nichts wird gespeichert).
// Teams einer Übung = die verschiedenen Spielerfarben im Felddiagramm (Torwart/Libero zählt nicht mit), mindestens 2.
// ═════════════════════════════════════════════════════
var _trnTick = null;
var TRN_COLOR_NAMES = { '#ffffff': 'Weiß', '#e0e0e0': 'Grau', '#fff176': 'Gelb', '#fdd835': 'Gelb', '#ffeb3b': 'Gelb', '#e53935': 'Rot', '#b71c1c': 'Rot', '#c62828': 'Rot', '#1565c0': 'Blau', '#1e88e5': 'Blau', '#2196f3': 'Blau', '#43a047': 'Grün', '#2e7d32': 'Grün', '#4caf50': 'Grün', '#ff9800': 'Orange', '#fb8c00': 'Orange', '#f57c00': 'Orange', '#212121': 'Schwarz', '#000000': 'Schwarz', '#111111': 'Schwarz', '#9c27b0': 'Lila', '#7b1fa2': 'Lila', '#e91e63': 'Pink' };
function _trnToolsOn() { const s = (typeof _curSportId === 'function') ? _curSportId() : 'fussball'; return s === 'fussball' || s === 'volleyball' || s === 'basketball' || s === 'handball'; }
function _trnTeams(ex) {
  const seen = [], out = [];
  ((ex && ex.canvasObjects) || []).forEach(o => {
    if (!o || o.type !== 'player' || !o.color) return;
    const c = String(o.color).toLowerCase();
    if (c === '#f9a825' || seen.includes(c)) return;
    seen.push(c);
    out.push({ color: c, name: TRN_COLOR_NAMES[c] || 'Team ' + (out.length + 1) });
  });
  const defs = [{ color: '#ffffff', name: 'Weiß' }, { color: '#e53935', name: 'Rot' }];
  for (let i = 0; out.length < 2; i++) { if (!out.some(t => t.color === defs[i].color)) out.push(defs[i]); else if (i > 1) break; }
  return out.slice(0, 6);
}
function _trnSt() {
  if (!_trn) return null;
  _trn.st = _trn.st || {};
  const k = _trn.i;
  if (!_trn.st[k]) _trn.st[k] = { ms: 0, run: false, t0: 0, pts: _trnTeams(_trn.items[k].ex).map(t => ({ color: t.color, name: t.name, n: 0 })) };
  return _trn.st[k];
}
function _trnMs(s) { return s.ms + (s.run ? Date.now() - s.t0 : 0); }
function _trnFmt(ms) { const t = Math.floor(ms / 1000), m = Math.floor(t / 60), s = t % 60; return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); }
function trainingToolsInit() { if (!_trnTick) _trnTick = setInterval(_trnTickUpdate, 250); trainingToolsRender(); }
function trainingToolsStop() { if (_trnTick) { clearInterval(_trnTick); _trnTick = null; } }
function _trnTickUpdate() {
  const el = document.getElementById('trnClock'), s = _trnSt(); if (!el || !s) return;
  el.textContent = _trnFmt(_trnMs(s));
}
function trainingToolsRender() {
  const box = document.getElementById('trnTools'); if (!box) return;
  if (!_trn || _trn.i < 0 || !_trnToolsOn()) { box.innerHTML = ''; return; }
  const s = _trnSt();
  box.innerHTML =
    '<div class="trn-clockrow"><span class="trn-clock" id="trnClock">' + _trnFmt(_trnMs(s)) + '</span>' +
    '<button type="button" class="trn-tbtn trn-tgo' + (s.run ? ' on' : '') + '" onclick="trainingClockToggle()">' + (s.run ? '⏸ Stopp' : '▶ Start') + '</button>' +
    '<button type="button" class="trn-tbtn" onclick="trainingClockReset()">↺ Null</button></div>' +
    '<div class="trn-score">' + s.pts.map((t, i) =>
      '<div class="trn-team"><span class="trn-dot" style="background:' + _trnEsc(t.color) + '"></span><span class="trn-tname">' + _trnEsc(t.name) + '</span>' +
      '<button type="button" class="trn-pm" onclick="trainingPoint(' + i + ',-1)" aria-label="Punkt abziehen">−</button>' +
      '<input class="trn-pin" type="number" inputmode="numeric" min="0" value="' + t.n + '" onchange="trainingPointSet(' + i + ',this.value)" aria-label="Punkte ' + _trnEsc(t.name) + '">' +
      '<button type="button" class="trn-pm trn-pp" onclick="trainingPoint(' + i + ',1)" aria-label="Punkt hinzufügen">+</button></div>').join('') + '</div>';
}
function trainingClockToggle() {
  const s = _trnSt(); if (!s) return;
  if (s.run) { s.ms += Date.now() - s.t0; s.run = false; } else { s.t0 = Date.now(); s.run = true; }
  trainingToolsRender();
}
function trainingClockReset() { const s = _trnSt(); if (!s) return; s.ms = 0; s.run = false; trainingToolsRender(); }
function trainingPoint(i, d) { const s = _trnSt(); if (!s || !s.pts[i]) return; s.pts[i].n = Math.max(0, s.pts[i].n + d); trainingToolsRender(); }
function trainingPointSet(i, v) { const s = _trnSt(); if (!s || !s.pts[i]) return; s.pts[i].n = Math.max(0, parseInt(v, 10) || 0); trainingToolsRender(); }
// Beim Übungswechsel läuft die Stoppuhr der verlassenen Übung nicht weiter
function _trnPauseAll() { if (!_trn || !_trn.st) return; Object.values(_trn.st).forEach(s => { if (s.run) { s.ms += Date.now() - s.t0; s.run = false; } }); }
