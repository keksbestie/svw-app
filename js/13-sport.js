// ══════════════════════════════════════════════════════════════════
// MODUL: SPORT-AUSWAHL
// ══════════════════════════════════════════════════════════════════
const SPORTS_ENABLED = ['fussball', 'volleyball', 'tennis', 'basketball', 'handball'];
// Sportarten sind für normale Nutzer gesperrt und schalten sich automatisch frei, sobald JEDER Abschnitt
// (Open Field, Warm Up, …) mindestens SPORT_MIN_PER_SECTION freigegebene Übungen hat (Admin:innen/Reviewer sehen sie immer).
// Fußball ist immer offen.
const SPORT_MIN_PER_SECTION = 8;

const SPORTS = [
  { id: 'fussball',   icon: 'icons/sport-fussball.png',   label: 'Fußball' },
  { id: 'volleyball', icon: 'icons/sport-volleyball.png', label: 'Volleyball' },
  { id: 'tennis',     icon: 'icons/sport-tennis.png',     label: 'Tennis' },
  { id: 'basketball', icon: 'icons/sport-basketball.png', label: 'Basketball' },
  { id: 'handball',   icon: 'icons/sport-handball.png',   label: 'Handball' },
].filter(s => SPORTS_ENABLED.includes(s.id));

const SPORT_KEY = 'assistcoach_sport';

// ── Sportarten pro Konto ──
// PRIMARY_SPORT: bei der Anmeldung gewählt (spätere Pakete hängen daran). USER_SPORTS: freigeschaltete Sportarten.
// USER_SPORTS = null bedeutet „unbekannt / nicht angemeldet“ – dann gibt es keine Einschränkung.
let PRIMARY_SPORT = null, USER_SPORTS = null;
let _sportPicking = false;   // Nutzer:in hat „ändern“ gedrückt → nicht automatisch die Primärsportart wählen
let _regSport = null;        // bei der Registrierung gewählte Sportart
const _sportKnown = id => !!SPORTS.find(s => s.id === id);
const _sportCacheKey = uid => 'assistcoach_sports_' + uid;

function isSportUnlocked(id) {
  if (typeof currentUser === 'undefined' || !currentUser || USER_SPORTS === null) return true;
  if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN) return true;
  if (typeof IS_REVIEWER !== 'undefined' && IS_REVIEWER && (REVIEWER_SPORTS || []).includes(id)) return true;
  return USER_SPORTS.includes(id);
}

function _restoreCachedSports(uid) {
  try {
    const c = JSON.parse(localStorage.getItem(_sportCacheKey(uid)));
    if (c && Array.isArray(c.list)) { PRIMARY_SPORT = c.primary || null; USER_SPORTS = c.list; }
  } catch {}
}

async function loadUserSports(userId) {
  if (!_supabase || !userId) return;
  try {
    const { data, error } = await _supabase.from('profiles').select('primary_sport,unlocked_sports').eq('id', userId).single();
    if (error || !data) { _restoreCachedSports(userId); return; }
    let prim = _sportKnown(data.primary_sport) ? data.primary_sport : null;
    const list = (Array.isArray(data.unlocked_sports) ? data.unlocked_sports : []).filter(_sportKnown);
    if (!prim) {
      const m = currentUser && currentUser.user_metadata && currentUser.user_metadata.primary_sport;
      if (_sportKnown(m)) prim = m;
    }
    // Reviewer: Die Primärsportart ist immer ihre (erste) Reviewer-Sportart
    if (typeof IS_REVIEWER !== 'undefined' && IS_REVIEWER && Array.isArray(REVIEWER_SPORTS) && REVIEWER_SPORTS.length) {
      const rs = REVIEWER_SPORTS.filter(_sportKnown);
      if (rs.length && !rs.includes(prim)) prim = rs[0];
      rs.forEach(x => { if (!list.includes(x)) list.push(x); });
    }
    if (prim && !list.includes(prim)) list.push(prim);
    PRIMARY_SPORT = prim; USER_SPORTS = list;
    try { localStorage.setItem(_sportCacheKey(userId), JSON.stringify({ primary: prim, list })); } catch {}
    if (prim && prim !== data.primary_sport) {
      await _supabase.from('profiles').update({ primary_sport: prim, unlocked_sports: list }).eq('id', userId);
    }
    _enforceSport();
    if (!prim) showSportChooser();
  } catch (e) { _restoreCachedSports(userId); }
}

function clearUserSports() {
  PRIMARY_SPORT = null; USER_SPORTS = null; _sportPicking = false;
  const m = document.getElementById('sportChooser'); if (m) m.remove();
}

// Gewählte Sportart muss zum Konto passen
function _enforceSport() {
  if (window.currentSport && !isSportUnlocked(window.currentSport.id)) {
    try { localStorage.removeItem(SPORT_KEY); } catch {}
    window.currentSport = null;
  }
  renderHomeSportState();
  renderAccountSports();
}

// Auswahl bei der Registrierung (nur Text, ohne Symbole)
function renderRegSportPicks() {
  document.querySelectorAll('.reg-sport-pick').forEach(box => {
    box.innerHTML = '<div class="sport-pick-lbl">Für welche Sportart meldest du dich an?</div><div class="sport-pick-row">' +
      SPORTS.map(s => {
        const ok = isSportAvailable(s.id);
        return `<button type="button" class="sport-pick-btn${_regSport === s.id ? ' on' : ''}" ${ok ? '' : 'disabled'} onclick="selectRegSport('${s.id}')">${esc(s.label)}${ok ? '' : '<small>bald</small>'}</button>`;
      }).join('') + '</div>';
  });
}
function selectRegSport(id) { if (_sportKnown(id) && isSportAvailable(id)) { _regSport = id; renderRegSportPicks(); } }

// Nach der Anmeldung ohne Primärsportart (z. B. alte Konten ohne Migration)
function showSportChooser() {
  if (document.getElementById('sportChooser')) return;
  const m = document.createElement('div');
  m.id = 'sportChooser'; m.className = 'mbg';
  m.innerHTML = '<div class="md sm"><div class="mhdr"><div class="mhdr-t">Deine Sportart</div></div><div class="mbd"><p class="sport-chooser-txt">Für welche Sportart meldest du dich an? Weitere Sportarten kannst du später in deinem Konto freischalten.</p><div class="sport-pick-row sport-pick-col" id="sportChooserList"></div></div></div>';
  document.body.appendChild(m);
  renderSportChooser();
}
function renderSportChooser() {
  const l = document.getElementById('sportChooserList'); if (!l) return;
  l.innerHTML = SPORTS.map(s => {
    const ok = isSportAvailable(s.id);
    return `<button type="button" class="sport-pick-btn" ${ok ? '' : 'disabled'} onclick="choosePrimarySport('${s.id}')">${esc(s.label)}${ok ? '' : '<small>bald verfügbar</small>'}</button>`;
  }).join('');
}
async function choosePrimarySport(id) {
  if (!_sportKnown(id) || !currentUser) return;
  const list = [id];
  const { error } = await _supabase.from('profiles').update({ primary_sport: id, unlocked_sports: list }).eq('id', currentUser.id);
  if (error) { if (typeof showToast === 'function') showToast('Speichern fehlgeschlagen: ' + error.message, 'err'); return; }
  PRIMARY_SPORT = id; USER_SPORTS = list;
  try { localStorage.setItem(_sportCacheKey(currentUser.id), JSON.stringify({ primary: id, list })); } catch {}
  const m = document.getElementById('sportChooser'); if (m) m.remove();
  _sportPicking = false;
  _enforceSport();
}

// Konto: weitere Sportarten freischalten
function renderAccountSports() {
  const box = document.getElementById('accSportsList'); if (!box) return;
  if (USER_SPORTS === null) { box.innerHTML = '<div class="acc-sport-note">Sportarten werden geladen, sobald du online bist.</div>'; return; }
  box.innerHTML = SPORTS.map(s => {
    const un = isSportUnlocked(s.id), ok = isSportAvailable(s.id);
    const state = s.id === PRIMARY_SPORT ? 'Primärsportart' : un ? 'Freigeschaltet' : ok ? '' : 'Bald verfügbar';
    const btn = (!un && ok) ? `<button class="acc-sport-btn" onclick="unlockSport('${s.id}')">Freischalten</button>` : '';
    return `<div class="acc-sport-row"><span class="acc-sport-name">${esc(s.label)}</span><span class="acc-sport-state">${state}</span>${btn}</div>`;
  }).join('');
}
async function unlockSport(id) {
  if (!currentUser || USER_SPORTS === null || !_sportKnown(id) || !isSportAvailable(id) || USER_SPORTS.includes(id)) return;
  const list = USER_SPORTS.concat(id);
  const { error } = await _supabase.from('profiles').update({ unlocked_sports: list }).eq('id', currentUser.id);
  if (error) { if (typeof showToast === 'function') showToast('Freischalten fehlgeschlagen: ' + error.message, 'err'); return; }
  USER_SPORTS = list;
  try { localStorage.setItem(_sportCacheKey(currentUser.id), JSON.stringify({ primary: PRIMARY_SPORT, list })); } catch {}
  renderAccountSports(); renderHomeSportState();
  if (typeof showToast === 'function') showToast((SPORTS.find(s => s.id === id) || {}).label + ' freigeschaltet');
}

// Anzahl Abschnitte, die die Mindestmenge erreicht haben (z. B. 3 von 6)
function sportSectionStatus(id) {
  const total0 = (typeof SECS !== 'undefined') ? SECS.length : 6;
  const hidden = _secHidden(0, id) ? 1 : 0; // Volleyball, Basketball und Handball haben keinen Open-Field-Abschnitt
  const total = total0 - hidden;
  const counts = new Array(total0).fill(0);
  (typeof exercises !== 'undefined' ? exercises : []).forEach(e => {
    if (e.status !== 'pending' && e.status !== 'review' && (e.sport || 'fussball') === id && e.section >= 0 && e.section < total0) counts[(hidden && e.section === 0) ? 1 : e.section]++;
  });
  const full = counts.filter((c, i) => !(hidden && i === 0) && c >= SPORT_MIN_PER_SECTION).length;
  return { full, total, counts, ready: full === total };
}

function isSportAvailable(id) {
  if (id === 'fussball') return true;
  if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN) return true;
  if (typeof IS_REVIEWER !== 'undefined' && IS_REVIEWER && (REVIEWER_SPORTS || []).includes(id)) return true;
  return sportSectionStatus(id).ready;
}

function getSavedSport() {
  try {
    const s = JSON.parse(localStorage.getItem(SPORT_KEY));
    // Beschriftung/Symbol immer aus der Konstante nehmen, nie aus dem lokalen Speicher
    const known = s && SPORTS.find(x => x.id === s.id);
    return (known && isSportAvailable(known.id) && isSportUnlocked(known.id)) ? known : null;
  } catch { return null; }
}

let _sportSig = '';
function _sportAvailSig() { return SPORTS.map(s => s.id + ':' + (isSportAvailable(s.id) ? 1 : 0) + (isSportUnlocked(s.id) ? 1 : 0)).join(','); }
function refreshSportAvailability() { if (_sportAvailSig() !== _sportSig) renderHomeSportState(); renderRegSportPicks(); renderSportChooser(); renderAccountSports(); }

function _syncSportCards() {
  document.querySelectorAll('.home-sport-card[data-sport]').forEach(btn => {
    const id = btn.dataset.sport, rel = isSportAvailable(id), unl = isSportUnlocked(id), avail = rel && unl;
    const st = sportSectionStatus(id);
    const notReady = id !== 'fussball' && !st.ready;
    btn.classList.toggle('home-sport-card--locked', !avail);
    btn.setAttribute('aria-disabled', avail ? 'false' : 'true');
    const soon = btn.querySelector('.home-sport-soon');
    if (soon) {
      soon.style.display = (!avail || notReady) ? '' : 'none';
      soon.textContent = !rel ? 'Bald verfügbar' : !unl ? 'Im Konto freischalten'
        : 'Nur Admin · ' + st.full + '/' + st.total + ' Bereiche mit ' + SPORT_MIN_PER_SECTION + '+ Übungen';
    }
  });
}

// Beim Wechsel der Sportart nichts aus der vorherigen Sportart mitnehmen: Tag-Filter und Tag-Entwürfe zurücksetzen
function _resetSportScopedState() {
  try {
    if (typeof ageFilter !== 'undefined') ageFilter = null; // Jahrgänge unterscheiden sich je Sportart
    // Der aktuelle Trainingsplan gehört zur Sportart: beim Wechsel komplett leeren, damit nie Übungen verschiedener Sportarten vermischt werden
    if (typeof currentPlan !== 'undefined') {
      const hadItems = (currentPlan.lanes || []).some(l => (l || []).length);
      currentPlan = { name: '', lanes: [[], [], [], [], [], []] };
      if (typeof _cartParallel !== 'undefined') _cartParallel.clear();
      if (typeof planSquadAbsent !== 'undefined') planSquadAbsent.clear();
      if (typeof resetPlanPlayerNames === 'function') resetPlanPlayerNames();
      const pn = document.getElementById('planName'); if (pn) pn.value = '';
      if (typeof renderLanes === 'function') renderLanes();
      if (typeof updatePlanCart === 'function') updatePlanCart();
      if (hadItems && typeof showToast === 'function') showToast('Trainingsplan geleert – Sportart gewechselt');
    }
    if (typeof selectedTags !== 'undefined') selectedTags = [];
    if (typeof activeCluster !== 'undefined') activeCluster = null;
    if (typeof clusterFilterTags !== 'undefined') clusterFilterTags = [];
    if (typeof formTags !== 'undefined') formTags = [];
    if (typeof submitTags !== 'undefined') {
      submitTags = [];
      if (typeof renderSTagDisplay === 'function') renderSTagDisplay();
      if (typeof renderSTagSuggestions === 'function') renderSTagSuggestions();
      if (typeof updateSubmitChecklist === 'function') updateSubmitChecklist();
    }
  } catch (e) {}
}

// Volleyball hat keinen Abschnitt „Open Field“: Reiterleiste, Abschnittsauswahl und Planer passen sich der Sportart an
function _applySportSections() {
  const vb = typeof _secHidden === 'function' && _secHidden(0); // Volleyball/Basketball/Handball: kein Open Field
  document.querySelectorAll('select option[value="0"]').forEach(o => {
    if (/open_field/.test(o.getAttribute('data-i18n') || '')) { o.hidden = vb; o.disabled = vb; }
  });
  document.querySelectorAll('select').forEach(sel => { // steht ein ausgeblendeter Abschnitt gewählt, auf Warm Up springen
    // NIE bei Auswahlfeldern, in denen eine bestehende Übung bearbeitet/geprüft wird: sonst würde ihr Abschnitt beim Speichern still geändert
    if (sel.id === 'mSec' || sel.id === 'rv-sec') return;
    const o = sel.options[sel.selectedIndex];
    if (vb && o && o.disabled && /open_field/.test(o.getAttribute('data-i18n') || '')) sel.value = '1';
  });
  if (typeof renderStbar === 'function') renderStbar();
  if (typeof renderSection === 'function' && document.getElementById('scontent')) renderSection();
  if (typeof renderLanes === 'function') renderLanes();
  if (typeof _renderAdminQueueFromCache === 'function') { try { _renderAdminQueueFromCache(); } catch (e) { /* Anzeige bleibt */ } }
}

function saveSport(sport) {
  const prevId = window.currentSport && window.currentSport.id;
  try { localStorage.setItem(SPORT_KEY, JSON.stringify(sport)); } catch {}
  window.currentSport = sport;
  // Ball in der Suchleiste und Sport-Symbole sofort passend zur Sportart (egal wie die Sportart gesetzt wurde: Auswahl, Konto, Wiederherstellen)
  try { _updateHelpSport(); } catch (e) { /* Anzeige bleibt */ }
  try { _applySportSections(); } catch (e) { /* Anzeige bleibt */ }
  if (prevId !== (sport && sport.id)) { _resetSportScopedState(); if (typeof refreshSquad === 'function') { refreshSquad(); if (typeof renderKaderPage === 'function') renderKaderPage(); } if (typeof renderSavedPlans === 'function') renderSavedPlans(); }
}

function selectSport(id) {
  const sport = SPORTS.find(s => s.id === id);
  if (!sport) return;
  if (!isSportAvailable(id)) {
    if (typeof showToast === 'function') showToast(sport.label + ' ist bald verfügbar', '');
    return;
  }
  if (!isSportUnlocked(id)) {
    if (typeof showToast === 'function') showToast(sport.label + ' kannst du im Konto freischalten', '');
    if (typeof goPage === 'function') goPage('account');
    return;
  }
  _sportPicking = false;
  // Mit Animation: Ball fällt aus der Karte und rollt zum Ball der Sportart-Startseite
  const card = document.querySelector('.home-sport-card[data-sport="' + id + '"]');
  if (card && _canRollBall() && _rollBall(card, sport)) return;
  saveSport(sport);
  renderHomeSportState();
}

// Animation nur im Mix-Look mit "Bewegung: an" (am Handy und bei "Bewegung reduzieren" ist sie aus)
function _canRollBall() {
  const h = document.documentElement;
  return !!(h.hasAttribute('data-mix') && h.getAttribute('data-anim') === 'on' && h.getAttribute('data-stil') &&
    typeof Element !== 'undefined' && Element.prototype.animate &&
    !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches));
}

let _ballRolling = false;
let _ballTex = {};

// ── kleine Vektor-/Matrix-Helfer ──────────────────────────────────
function _vnorm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
function _vdot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function _vcross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function _vslerp(a, b, t) {
  const th = Math.acos(Math.min(1, Math.max(-1, _vdot(a, b)))); if (th < 1e-6) return a;
  const s = Math.sin(th), wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
  return [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb];
}
function _rotAxis(ax, ay, az, ang) {
  const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l;
  const c = Math.cos(ang), s = Math.sin(ang), t = 1 - c;
  return [t*ax*ax + c, t*ax*ay - s*az, t*ax*az + s*ay,
          t*ax*ay + s*az, t*ay*ay + c, t*ay*az - s*ax,
          t*ax*az - s*ay, t*ay*az + s*ax, t*az*az + c];
}
function _mulM(a, b) {
  const r = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(a[i*3]*b[j] + a[i*3+1]*b[3+j] + a[i*3+2]*b[6+j]);
  return r;
}
function _transM(m) { return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]; }
const _sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ── Ball-Muster als Kugel-Textur (lückenlos rundherum) ────────────
// Ausrichtung je Sportart, bei der das Muster dem flachen Symbol der Startseite entspricht
const _BALL_FIT = {
  fussball:   [-0.9503, -0.0417, -0.3084, 0.0475, 0.9599, -0.2762, 0.3076, -0.2772, -0.9102],
  volleyball: [-0.2327, 0.8494, 0.4737, -0.7191, 0.1777, -0.6718, -0.6548, -0.497, 0.5694],
  tennis:     [-0.9993, -0.0161, 0.0343, 0.0149, -0.9993, -0.0339, 0.0348, -0.0334, 0.9988],
  basketball: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  handball:   [1, 0, 0, 0, 1, 0, 0, 0, 1] // Nahtachsen stehen so im Textur-Raum, dass das Muster dem Symbol entspricht
};
const _TW = 768, _TH = 384;

function _bakeBall(sportId) {
  const ink = new Uint8Array(_TW * _TH).fill(255);
  const texN = (i, j) => {
    const lon = (i + .5) / _TW * 2 * Math.PI - Math.PI, lat = Math.PI / 2 - (j + .5) / _TH * Math.PI, cl = Math.cos(lat);
    return [cl * Math.sin(lon), Math.sin(lat), cl * Math.cos(lon)];
  };
  // Linie/Naht: kleine Scheiben entlang der Kurve auf die Kugel stempeln
  const splat = (p, w) => {
    const lat0 = Math.asin(Math.max(-1, Math.min(1, p[1]))), lon0 = Math.atan2(p[0], p[2]);
    const m = w + .012, j0 = Math.max(0, Math.floor((Math.PI / 2 - lat0 - m) / Math.PI * _TH)), j1 = Math.min(_TH - 1, Math.ceil((Math.PI / 2 - lat0 + m) / Math.PI * _TH));
    const dl = Math.min(Math.PI, m / Math.max(.04, Math.cos(lat0)));
    const cw = Math.cos(w);
    for (let j = j0; j <= j1; j++) {
      const i0 = Math.floor((lon0 - dl + Math.PI) / (2 * Math.PI) * _TW), i1 = Math.ceil((lon0 + dl + Math.PI) / (2 * Math.PI) * _TW);
      for (let ii = i0; ii <= i1; ii++) {
        const i = ((ii % _TW) + _TW) % _TW, n = texN(i, j), d = _vdot(n, p);
        if (d < Math.cos(m)) continue;
        const a = Math.acos(Math.min(1, d)), v = Math.round(255 * _sstep(w * .6, w, a)), k = j * _TW + i;
        if (v < ink[k]) ink[k] = v;
      }
    }
  };
  const arc = (a, b, w) => {
    const th = Math.acos(Math.min(1, Math.max(-1, _vdot(a, b)))), steps = Math.max(2, Math.ceil(th / (w * .6)));
    for (let k = 0; k <= steps; k++) splat(_vslerp(a, b, k / steps), w);
  };

  if (sportId === 'fussball') {
    // Abgeknickter Ikosaeder: 12 dunkle Fünfecke, 20 helle Sechsecke, dazwischen Nähte
    const phi = (1 + Math.sqrt(5)) / 2;
    const V = [[0,1,phi],[0,-1,phi],[0,1,-phi],[0,-1,-phi],[1,phi,0],[-1,phi,0],[1,-phi,0],[-1,-phi,0],[phi,0,1],[-phi,0,1],[phi,0,-1],[-phi,0,-1]].map(_vnorm);
    const nbs = V.map((v, i) => {
      const n = []; V.forEach((u, k) => { if (k !== i && _vdot(u, v) > .4) n.push(k); });
      const e1 = _vnorm(V[n[0]].map((c, q) => c - v[q] * _vdot(V[n[0]], v))), e2 = _vcross(v, e1);
      n.sort((a, b) => Math.atan2(_vdot(V[a], e2), _vdot(V[a], e1)) - Math.atan2(_vdot(V[b], e2), _vdot(V[b], e1)));
      return n;
    });
    const T = (i, k) => _vslerp(V[i], V[k], 1 / 3);
    const pent = V.map((v, i) => {
      const P = nbs[i].map(k => T(i, k)), pl = P.map((p, q) => { let n = _vnorm(_vcross(p, P[(q + 1) % 5])); if (_vdot(n, v) < 0) n = n.map(c => -c); return n; });
      return pl;
    });
    for (let i = 0; i < 12; i++) nbs[i].forEach(k => { if (k > i) arc(T(i, k), T(k, i), .034); });
    for (let j = 0; j < _TH; j++) for (let i = 0; i < _TW; i++) {
      const n = texN(i, j); let bi = 0, bd = -2;
      for (let q = 0; q < 12; q++) { const d = _vdot(n, V[q]); if (d > bd) { bd = d; bi = q; } }
      if (bd < .85) continue;
      let dmin = 9; for (let q = 0; q < 5; q++) dmin = Math.min(dmin, _vdot(n, pent[bi][q]));
      const v = Math.round(255 * (1 - _sstep(-.02, .02, dmin))), k = j * _TW + i;
      if (v < ink[k]) ink[k] = v;
    }
  } else if (sportId === 'basketball') {
    // Basketball (acht Rippen): Äquator und Mittelnaht als Großkreise, dazu zwei gebogene Seitennähte als Kreise um die Kugel (gleiche Geometrie wie das Symbol)
    const A = 23 * Math.PI / 180, CC = .69, nA = [Math.cos(A), 0, Math.sin(A)], nB = [-Math.cos(A), 0, Math.sin(A)], a0 = Math.acos(CC);
    for (let j = 0; j < _TH; j++) for (let i = 0; i < _TW; i++) {
      const n = texN(i, j);
      const dm = Math.min(Math.abs(n[1]), Math.abs(n[0]),
        Math.abs(Math.acos(Math.max(-1, Math.min(1, _vdot(n, nA)))) - a0), Math.abs(Math.acos(Math.max(-1, Math.min(1, _vdot(n, nB)))) - a0));
      const v = Math.round(255 * _sstep(.03, .06, dm)), k = j * _TW + i;
      if (v < ink[k]) ink[k] = v;
    }
  } else if (sportId === 'handball') {
    // Handball: 12 Lederfelder (Fünfecke), jedes mit einer eingesetzten Kontur – gleiches Muster wie das Symbol
    const E = [[0.9533, -0.0504, 0.2978], [0.1912, 0.864, -0.4657], [-0.2338, 0.5009, 0.8333]], phi = (1 + Math.sqrt(5)) / 2, CT = [];
    for (const a of [1, -1]) for (const b of [1, -1]) CT.push(_vnorm([0, a, b * phi]), _vnorm([a, b * phi, 0]), _vnorm([b * phi, 0, a]));
    for (let j = 0; j < _TH; j++) for (let i = 0; i < _TW; i++) {
      const n = texN(i, j), pp = [_vdot(n, E[0]), _vdot(n, E[1]), _vdot(n, E[2])];
      let s1 = -2, s2 = -2;
      for (const c of CT) { const d = _vdot(pp, c); if (d > s1) { s2 = s1; s1 = d; } else if (d > s2) s2 = d; }
      const e = (Math.acos(Math.max(-1, Math.min(1, s2))) - Math.acos(Math.max(-1, Math.min(1, s1)))) / 2;
      const v = Math.round(255 * Math.min(_sstep(.03, .055, e), _sstep(.012, .026, Math.abs(e - .30)))), k = j * _TW + i;
      if (v < ink[k]) ink[k] = v;
    }
  } else if (sportId === 'tennis') {
    // Klassische Tennisball-Naht: eine durchgehende Kurve, die die Kugel in zwei gleiche Hälften teilt
    const a = .72, b = .28, c = 2 * Math.sqrt(a * b), pts = [];
    for (let k = 0; k < 900; k++) { const t = k / 900 * 2 * Math.PI; pts.push(_vnorm([a * Math.cos(t) + b * Math.cos(3 * t), a * Math.sin(t) - b * Math.sin(3 * t), c * Math.sin(2 * t)])); }
    pts.forEach(p => splat(p, .05));
  } else {
    // Volleyball: sechs Felder zu je drei Bahnen, Bahnrichtung wechselt von Feld zu Feld
    for (let j = 0; j < _TH; j++) for (let i = 0; i < _TW; i++) {
      const n = texN(i, j), an = [Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])];
      let f = 0; if (an[1] > an[f]) f = 1; if (an[2] > an[f]) f = 2;
      const u = (f + 1) % 3, w = (f + 2) % 3, sec = Math.max(an[u], an[w]), nf = an[f];
      const gu = n[u] / nf, gw = n[w] / nf, s = ((f + (n[f] > 0 ? 0 : 1)) % 2 === 0) ? gu : gw;
      const dStripe = Math.abs(Math.abs(s) - .36), dEdge = (nf - sec) * 1.3;
      const v = Math.round(255 * Math.min(_sstep(.02, .05, dStripe), _sstep(.025, .06, dEdge))), k = j * _TW + i;
      if (v < ink[k]) ink[k] = v;
    }
  }
  return ink;
}

// Ball-Symbol laden (für die Übergabe an den echten Ball) und Kugel-Muster berechnen
function _ballTexture(sportId) {
  if (_ballTex[sportId]) return _ballTex[sportId];
  const N = 256, o = { ready: false, icon: null, proc: null, N, rho: .89 };
  _ballTex[sportId] = o;
  const im = new Image();
  im.onload = () => {
    try {
      const c = document.createElement('canvas'); c.width = c.height = N;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0, N, N);
      const d = g.getImageData(0, 0, N, N).data; o.icon = new Uint8Array(N * N);
      let mr = 0;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = d[(y * N + x) * 4 + 3]; o.icon[y * N + x] = a; if (a > 20 && !((x | y) & 1)) mr = Math.max(mr, Math.hypot(x - N / 2, y - N / 2) / (N / 2)); }
      o.rho = Math.min(1, Math.max(.6, mr));
      const go = () => { try { o.proc = _bakeBall(sportId); o.ready = true; } catch (e) { o.failed = true; } };
      (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 3000 }) : setTimeout(go, 800));
    } catch (e) { o.failed = true; }
  };
  im.onerror = () => { o.failed = true; };
  im.src = 'icons/sport-' + sportId + '-w.png';
  return o;
}

function _lookup(map, W, H, n) {
  const lon = Math.atan2(n[0], n[2]), lat = Math.asin(Math.max(-1, Math.min(1, n[1])));
  let fx = (lon + Math.PI) / (2 * Math.PI) * W - .5, fy = (Math.PI / 2 - lat) / Math.PI * H - .5;
  fy = Math.max(0, Math.min(H - 1.001, fy));
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, xa = ((x0 % W) + W) % W, xb = (xa + 1) % W;
  const a = map[y0 * W + xa], b = map[y0 * W + xb], c = map[(y0 + 1) * W + xa], d = map[(y0 + 1) * W + xb];
  return ((a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty) / 255;
}

// Zeichnet den Ball als Kugel. R dreht das Muster, depth = Licht/Räumlichkeit (0 = flach), blend = Übergang zum flachen Symbol, gam = Drehung des flachen Symbols
function _drawBallSphere(ctx, tex, R, depth, ink, N, blend, gam) {
  const img = ctx.createImageData(N, N), d = img.data, T = tex.N, rho = tex.rho;
  const L = [-0.42, -0.5, 0.76], cg = Math.cos(gam || 0), sg = Math.sin(gam || 0);
  for (let py = 0; py < N; py++) {
    const y = ((py + .5) / N * 2 - 1) / rho;
    for (let px = 0; px < N; px++) {
      const x = ((px + .5) / N * 2 - 1) / rho, r2 = x*x + y*y;
      if (r2 > 1) continue;
      const z = Math.sqrt(1 - r2);
      const t = [R[0]*x + R[3]*y + R[6]*z, R[1]*x + R[4]*y + R[7]*z, R[2]*x + R[5]*y + R[8]*z];
      let a = _lookup(tex.proc, _TW, _TH, t);
      if (blend > 0) {
        const u = x * cg + y * sg, v = -x * sg + y * cg;
        const sx = Math.min(T - 1, Math.max(0, ((u * rho + 1) / 2 * T) | 0)), sy = Math.min(T - 1, Math.max(0, ((v * rho + 1) / 2 * T) | 0));
        a = a * (1 - blend) + tex.icon[sy * T + sx] / 255 * blend;
      }
      const lam = Math.max(0, x*L[0] + y*L[1] + z*L[2]);
      const shade = 1 - depth * (0.6 - 0.6 * lam);
      const rim = depth * Math.pow(1 - z, 3) * 0.3;
      const body = depth * (0.1 + 0.12 * (1 - lam));
      const ia = a + (1 - a) * body;
      const col = a * (ink * shade + rim * 255) + (1 - a) * body * (ink ? 255 : 30);
      const val = ia > 0 ? Math.min(255, col / ia) : 0, i = (py * N + px) * 4;
      d[i] = d[i+1] = d[i+2] = val;
      const edge = Math.min(1, (1 - Math.sqrt(r2)) * N * .5 * rho);
      d[i+3] = Math.min(1, ia + rim * .6) * edge * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function _rollBall(card, sport) {
  const src = card.querySelector('.home-sport-img');
  if (!src) return false;
  if (_ballRolling) return true;
  const r0 = src.getBoundingClientRect();
  if (!r0.width) return false;
  const tex = _ballTexture(sport.id), fit = _BALL_FIT[sport.id];
  if (!tex.ready || !fit) return false; // Ball noch nicht vorbereitet: ohne Animation wechseln
  _ballRolling = true;

  const size0 = r0.width;
  const light = document.documentElement.getAttribute('data-theme') === 'light';
  const ink = light ? 0 : 255;
  // Rechenfläche passend zur Bildschirmgröße des Balls (weniger Pixel = flüssigere Bewegung)
  const N = Math.max(112, Math.min(176, Math.ceil(size0 * Math.min(2, window.devicePixelRatio || 1) * 1.15 / 8) * 8));
  const ball = document.createElement('canvas'); ball.width = ball.height = N;
  const ctx = ball.getContext('2d');
  ball.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;pointer-events:none;will-change:transform;transform-origin:50% 50%;';
  const f0 = getComputedStyle(src).filter;
  ball.style.filter = (f0 && f0 !== 'none') ? f0 : 'drop-shadow(0 10px 18px rgba(0,0,0,.45))';
  document.body.appendChild(ball);
  // Bodenschatten
  const sh = document.createElement('div');
  sh.style.cssText = 'position:fixed;left:0;top:0;z-index:99998;pointer-events:none;border-radius:50%;will-change:transform,opacity;' +
    'background:radial-gradient(closest-side,rgba(0,0,0,' + (light ? '.5' : '.75') + '),rgba(0,0,0,0));';
  document.body.appendChild(sh);
  // Tiefe: der Hintergrund wird beim Fallen weich unscharf und zum Ankommen wieder scharf
  const dof = document.createElement('div');
  // Abdunkeln statt Unschärfe: ein animierter Vollbild-Weichzeichner ruckelt auf schwächeren Geräten
  dof.style.cssText = 'position:fixed;inset:0;z-index:99990;pointer-events:none;opacity:0;transition:opacity .5s ease;background:rgba(4,8,12,.38);';
  document.body.appendChild(dof);
  requestAnimationFrame(() => { dof.style.opacity = '1'; });
  src.style.visibility = 'hidden';

  const cx0 = r0.left + size0 / 2, cy0 = r0.top + size0 / 2;
  const floor = Math.max(70, Math.min(window.innerHeight - r0.bottom - 20, 170));
  const VX = 55;
  const hA = [{ t: 380 }, { t: 300, h: .34 }, { t: 220, h: .13 }, { t: 160, h: .04 }];
  const TA = hA.reduce((s, p) => s + p.t, 0);
  let phaseB = false, tB = 0, DB = 1250, tgt = false, last = performance.now();
  let bx0 = 0, by0 = 0, bs0 = size0, px = 0, py = 0, ps = size0;
  let rb = null, disc = null, realImg = null, R = fit.slice();

  const ease = t => t * t * (3 - 2 * t);
  const hermite = (p0, m0, p1, m1, t) => { const t2 = t*t, t3 = t2*t; return (2*t3 - 3*t2 + 1)*p0 + (t3 - 2*t2 + t)*m0 + (-2*t3 + 3*t2)*p1 + (t3 - t2)*m1; };
  const angleOf = el => { const m = getComputedStyle(el).transform; if (!m || m === 'none') return 0; const v = m.match(/matrix\(([^)]+)\)/); if (!v) return 0; const a = v[1].split(',').map(parseFloat); return Math.atan2(a[1], a[0]); };
  const rotZ = g => [Math.cos(g), -Math.sin(g), 0, Math.sin(g), Math.cos(g), 0, 0, 0, 1];

  let done = false;
  const grid = document.getElementById('homeSportGrid');
  const heroEls = [grid, document.getElementById('homeHeroSub'), document.getElementById('homeHeroBtns')].filter(Boolean);
  heroEls.forEach(el => { el.style.transition = 'opacity .55s ease'; });
  if (card.parentElement) Array.from(card.parentElement.children).forEach(c => { c.style.transition = 'opacity .55s ease, transform .55s ease'; c.style.opacity = '0'; });
  const resetFade = () => {
    heroEls.forEach(el => { el.style.transition = ''; el.style.opacity = ''; });
    if (card.parentElement) Array.from(card.parentElement.children).forEach(c => { c.style.transition = ''; c.style.opacity = ''; c.style.transform = ''; });
  };
  const cleanup = () => {
    if (done) return; done = true;
    ball.remove(); sh.remove(); dof.remove(); src.style.visibility = '';
    if (rb) { rb.style.transition = ''; rb.style.opacity = ''; }
    resetFade();
    _ballRolling = false;
  };
  const bail = () => {
    const wasDone = done, was = phaseB;
    cleanup();
    if (!was && !wasDone) { try { saveSport(sport); renderHomeSportState(); } catch (e) {} }
  };

  function place(cx, cy, s, depth, blend, gam, shx, shy, shA) {
    _drawBallSphere(ctx, tex, R, depth, ink, N, blend, gam);
    ball.style.transform = 'translate(' + (cx - N / 2) + 'px,' + (cy - N / 2) + 'px) scale(' + (s / N) + ')';
    const sw = s * 1.05, shh = s * .3;
    sh.style.width = sw + 'px'; sh.style.height = shh + 'px';
    sh.style.transform = 'translate(' + (shx - sw / 2) + 'px,' + (shy - shh / 2) + 'px)';
    sh.style.opacity = shA;
  }
  // Eine einzige, gleichbleibende Drehachse für die ganze Bewegung: Der Ball dreht sich am Anfang schnell und läuft gleichmäßig aus,
  // am Ende steht er genau in der Stellung des flachen Startseiten-Balls (keine Richtungs- oder Achsenwechsel)
  const dirX = (window.innerWidth / 2 >= cx0) ? 1 : -1;
  const AX = _vnorm([-0.25, -0.45 * dirX, 0.85 * dirX]), TURNS = 1, TOTAL = TA + 1350;
  let gamNow = 0;
  const setRot = t => {
    const tau = Math.min(1, t / TOTAL), th = 2 * Math.PI * TURNS * Math.pow(1 - tau, 2);
    R = _mulM(_rotAxis(AX[0], AX[1], AX[2], th * dirX), _mulM(rotZ(gamNow), fit));
  };

  const stepInner = now => {
    if (done) return;
    const t = now - startT, dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!phaseB) {
      // Phase A: Fallen und dreimal aufspringen, der Ball kippt dabei
      let acc = 0, y = 0, hgt = 0;
      for (let i = 0; i < hA.length; i++) {
        const p = hA[i];
        if (t < acc + p.t || i === hA.length - 1) {
          const u = Math.min(1, (t - acc) / p.t);
          if (i === 0) { y = floor * u * u; hgt = 1 - u * u; }
          else { const h = p.h * floor; y = floor - h * (1 - Math.pow(2 * u - 1, 2)); hgt = (1 - Math.pow(2 * u - 1, 2)) * p.h * 3; }
          break;
        }
        acc += p.t;
      }
      const x = VX * Math.min(t, TA) / 1000;
      setRot(t);
      const blend = 1 - _sstep(0, 160, t);
      place(cx0 + x, cy0 + y, size0, 1, blend, 0, cx0 + x, cy0 + floor + size0 * .42, .6 * (1 - Math.min(1, hgt) * .6));
      px = cx0 + x; py = cy0 + y; ps = size0;
      if (t >= TA) {
        saveSport(sport);
        renderHomeSportState();
        resetFade();
        const hc = document.getElementById('homeCards');
        if (hc) { hc.style.opacity = '0'; hc.getBoundingClientRect(); hc.style.transition = 'opacity .7s ease'; hc.style.opacity = '1'; setTimeout(() => { hc.style.transition = ''; hc.style.opacity = ''; }, 800); }
        phaseB = true; tB = now; bx0 = cx0 + VX * TA / 1000; by0 = cy0 + floor; bs0 = size0; px = bx0; py = by0; ps = size0;
      }
    } else {
      if (typeof window._ensureRingBall === 'function') window._ensureRingBall();
      rb = document.getElementById('ringBall');
      disc = rb && (rb.querySelector('.rb-disc') || rb.querySelector('img'));
      realImg = rb && rb.querySelector('img');
      const tr = disc && disc.getBoundingClientRect();
      if (!tr || !tr.width) { if (now - tB > 1500) return bail(); return requestAnimationFrame(step); }
      rb.style.opacity = '0';
      if (!tgt) {
        tgt = true;
        const dx = tr.left + tr.width / 2 - bx0, dy = tr.top + tr.height / 2 - by0, len = Math.hypot(dx, dy) || 1;
        DB = 1350;
        // Kein Übergang des Filters: das Überblenden der Schatten-/Leuchtfarben lief über Rot/Gelb und ließ den Ball die Farbe wechseln
        ball.style.transition = 'opacity .3s ease';
        ball.style.filter = getComputedStyle(realImg).filter;
        dof.style.transition = 'opacity ' + DB + 'ms ease'; dof.style.opacity = '0';
      }
      const e = Math.min(1, (now - tB) / DB);
      const tcx = tr.left + tr.width / 2, tcy = tr.top + tr.height / 2;
      const m = DB / 1000;
      const cx = hermite(bx0, VX * m, tcx, 0, e), cy = hermite(by0, 0, tcy, 0, e);
      const s = bs0 + (tr.width - bs0) * ease(e);
      px = cx; py = cy;
      const gam = angleOf(realImg) * ease(e);
      gamNow = gam;
      setRot(Math.min(TOTAL, TA + e * DB));
      const blend = _sstep(.72, 1, e), depth = 1 - ease(Math.max(0, (e - .55) / .45));
      place(cx, cy, s, depth, blend, gam, cx + s * .04, cy + s * .5, .5 * (1 - ease(e)));
      if (e >= 1) {
        rb.style.transition = 'opacity .3s ease'; rb.style.opacity = '1';
        ball.style.opacity = '0'; sh.style.opacity = '0';
        setTimeout(cleanup, 340);
        return;
      }
    }
    requestAnimationFrame(step);
  };
  const step = now => { try { stepInner(now); } catch (e) { bail(); } };
  const startT = performance.now();
  setTimeout(() => { if (!done) bail(); }, 6000);
  requestAnimationFrame(step);
  return true;
}

function changeSport() {
  _sportPicking = true;
  saveSport(null);
  try { localStorage.removeItem(SPORT_KEY); } catch {}
  window.currentSport = null;
  renderHomeSportState();
}

function renderHomeSportState() {
  _sportSig = _sportAvailSig();
  _syncSportCards();
  let sport = getSavedSport();
  // Angemeldet: ohne eigene Wahl gilt die Primärsportart
  if (!sport && !_sportPicking && typeof currentUser !== 'undefined' && currentUser && PRIMARY_SPORT) {
    const p = SPORTS.find(x => x.id === PRIMARY_SPORT);
    if (p && isSportAvailable(p.id) && isSportUnlocked(p.id)) { try { localStorage.setItem(SPORT_KEY, JSON.stringify(p)); } catch {} sport = p; }
  }
  const grid = document.getElementById('homeSportGrid');
  const cards = document.getElementById('homeCards');
  const badge = document.getElementById('homeSportBadge');
  const sub = document.getElementById('homeHeroSub');
  const heroBtns = document.getElementById('homeHeroBtns');

  if (!grid || !cards) return;

  if(typeof _updateFieldTypeOptions==='function') _updateFieldTypeOptions();
  _updateHelpSport();
  const onbSub=document.getElementById('onboardingSubtitle');
  if(onbSub){
    const sportName=sport?{fussball:'(Nachwuchs)Fußball',volleyball:'(Nachwuchs)Volleyball',tennis:'(Nachwuchs)Tennis',basketball:'(Nachwuchs)Basketball',handball:'(Nachwuchs)Handball'}[sport.id]||sport.label:'(Nachwuchs)Sport – Fußball, Volleyball, Tennis, Basketball und Handball';
    onbSub.textContent=`Dein Trainingsassistent für den ${sportName}. Plane Einheiten, verwalte deinen Kader und strukturiere die ganze Saison – alles an einem Ort.`;
  }

  if (sport) {
    grid.style.display = 'none';
    cards.style.display = '';
    if (badge) {
      badge.style.display = 'flex';
      badge.innerHTML = `<img src="${esc(sport.icon)}" style="width:20px;height:20px;object-fit:contain;opacity:.7;"><span>${esc(sport.label)}</span><button onclick="changeSport()" style="background:none;border:none;font-size:calc(11px*var(--fs,1));cursor:pointer;padding:0;margin-left:4px;">ändern</button>`;
    }
    if (sub) sub.textContent = i18nText('home.what_do', 'Was möchtest du tun?');
    if (heroBtns) heroBtns.style.display = 'flex';
    window.currentSport = sport;
    if (typeof refreshSquad === 'function') refreshSquad();
    if (typeof initClubLogoBg === 'function') initClubLogoBg(sport.id);
  } else {
    grid.style.display = 'grid';
    cards.style.display = 'none';
    if (badge) badge.style.display = 'none';
    if (sub) sub.textContent = 'Übungen planen, strukturieren und langfristig periodisieren – alles an einem Ort.';
    if (heroBtns) heroBtns.style.display = 'none';
    window.currentSport = null;
    if (typeof initClubLogoBg === 'function') initClubLogoBg(null);
  }
  try { _applySportSections(); } catch (e) { /* Anzeige bleibt */ } // Reiter und Planer passen zur Sportart (auch beim Start/Wiederherstellen)
  // Hilfe- und Material-Zeilen erst jetzt: window.currentSport ist hier gesetzt (oben lief die Abfrage noch mit der alten Sportart)
  try { _updateHelpSport(); } catch (e) { /* Anzeige bleibt */ }
}

function _updateHelpSport() {
  const sport = window.currentSport && window.currentSport.id;
  const isVb = sport === 'volleyball';
  const isTn = sport === 'tennis';
  const isBb = sport === 'basketball';
  const isHb = sport === 'handball';
  const ballIcon = isVb ? '🏐' : isTn ? '🎾' : isBb ? '🏀' : isHb ? '🤾' : '⚽';

  // Platzhalter-Symbole in Fenstern
  document.querySelectorAll('.sport-ico').forEach(el => el.textContent = ballIcon);

  // Suchleiste Icon
  const gsIco = document.getElementById('gsIco');
  if (gsIco) gsIco.textContent = ballIcon;

  // Filter button label
  const editorBtn = document.querySelector('.haf-btn[onclick*="editor"]');
  if (editorBtn) editorBtn.textContent = ballIcon + ' Feldeditor';

  // Quick overview card
  const qhEditor = document.getElementById('qhEditor');
  if (qhEditor) {
    if (isVb) {
      qhEditor.innerHTML = 'Spieler:innen, Bälle, Material und Wege (Pass, Lauf, Angriff – auch geschwungen) auf dem Volleyballfeld platzieren. Kein Tor – dafür Vollfeld, Halbfeld und Beach. Raster (⛶) für gleichmäßige Abstände.';
    } else if (isBb) {
      qhEditor.innerHTML = 'Spieler:innen, Bälle, Material und Wege (Pass, Lauf, Dribbling, Wurf – auch geschwungen) auf dem Basketballfeld platzieren. Kein Tor – dafür ganzes und halbes Feld in der Halle und das 3x3-Feld. Raster (⛶) für gleichmäßige Abstände.';
    } else if (isHb) {
      qhEditor.innerHTML = 'Spieler:innen, Bälle, Tore, Material und Wege (Pass, Lauf, Prellen, Wurf – auch geschwungen) auf dem Handballfeld platzieren. Vollfeld und Halbfeld mit Torraum, 9-m- und 7-m-Linie. Raster (⛶) für gleichmäßige Abstände.';
    } else if (isTn) {
      qhEditor.innerHTML = 'Spieler:innen, Bälle, Material und Wege (Lauf, Angriff – auch geschwungen) auf dem Tennisplatz platzieren. Raster (⛶) aktivieren für gleichmäßige Abstände.';
    } else {
      qhEditor.innerHTML = 'Spieler:innen, Bälle, Tore, Material und Wege (Pass, Lauf, Dribbling, Schuss – auch geschwungen) auf dem Feld platzieren. Raster (⛶) für gleichmäßige Abstände. Strg+C/V kopieren, Strg+Z rückgängig.';
    }
  }
  const qhEditorIcon = document.getElementById('qhEditorIcon');
  if (qhEditorIcon) qhEditorIcon.textContent = ballIcon;

  // Sport-specific help cards
  document.querySelectorAll('.help-sport-fussball').forEach(el => el.style.display = (isVb || isTn || isBb || isHb) ? 'none' : '');
  document.querySelectorAll('.help-sport-handball').forEach(el => el.style.display = isHb ? '' : 'none');
  document.querySelectorAll('.help-sport-volleyball').forEach(el => el.style.display = isVb ? '' : 'none');
  document.querySelectorAll('.help-sport-tennis').forEach(el => el.style.display = isTn ? '' : 'none');
  document.querySelectorAll('.help-sport-basketball').forEach(el => el.style.display = isBb ? '' : 'none');

  // Sport-specific material rows
  const isFb = !isVb && !isTn && !isBb && !isHb;
  document.querySelectorAll('.mat-sport-fussball').forEach(el => el.style.display = isFb ? '' : 'none');
  document.querySelectorAll('.mat-sport-volleyball').forEach(el => el.style.display = isVb ? '' : 'none');
  document.querySelectorAll('.mat-sport-basketball').forEach(el => el.style.display = isBb ? '' : 'none');
  document.querySelectorAll('.mat-not-fussball').forEach(el => el.style.display = isFb ? 'none' : '');
  document.querySelectorAll('.mat-not-volleyball').forEach(el => el.style.display = (isVb || isBb) ? 'none' : ''); // Rebounder gibt es nur im Fußball und Tennis
  document.querySelectorAll('.mat-sport-handball').forEach(el => el.style.display = isHb ? '' : 'none');
  if (isHb) document.querySelectorAll('.mat-not-handball').forEach(el => el.style.display = 'none'); // (Zeilen mit beiden Klassen werden oben bereits zurückgesetzt)
}

function initSportSelection() {
  try { SPORTS.forEach(s => _ballTexture(s.id)); } catch (e) {} // Ball-Bilder für die Animation vorladen
  const saved = getSavedSport();
  if (saved) window.currentSport = saved;
  renderHomeSportState();
  renderRegSportPicks();
}

// Direkt beim Laden ausführen (goPage('home') läuft vor diesem Script)
initSportSelection();
