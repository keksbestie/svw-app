// ══════════════════════════════════════════════════════════════════
// MODUL: SPORT-AUSWAHL
// ══════════════════════════════════════════════════════════════════
const SPORTS_ENABLED = ['fussball', 'volleyball', 'tennis'];
// Sportarten sind für normale Nutzer gesperrt und schalten sich automatisch frei, sobald JEDER Abschnitt
// (Open Field, Warm Up, …) mindestens SPORT_MIN_PER_SECTION freigegebene Übungen hat (Admins/Reviewer sehen sie immer).
// Fußball ist immer offen.
const SPORT_MIN_PER_SECTION = 8;

const SPORTS = [
  { id: 'fussball',   icon: 'icons/sport-fussball.png',   label: 'Fußball' },
  { id: 'volleyball', icon: 'icons/sport-volleyball.png', label: 'Volleyball' },
  { id: 'tennis',     icon: 'icons/sport-tennis.png',     label: 'Tennis' },
].filter(s => SPORTS_ENABLED.includes(s.id));

const SPORT_KEY = 'assistcoach_sport';

// Anzahl Abschnitte, die die Mindestmenge erreicht haben (z. B. 3 von 6)
function sportSectionStatus(id) {
  const total = (typeof SECS !== 'undefined') ? SECS.length : 6;
  const counts = new Array(total).fill(0);
  (typeof exercises !== 'undefined' ? exercises : []).forEach(e => {
    if (e.status !== 'pending' && e.status !== 'review' && (e.sport || 'fussball') === id && e.section >= 0 && e.section < total) counts[e.section]++;
  });
  const full = counts.filter(c => c >= SPORT_MIN_PER_SECTION).length;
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
    return (known && isSportAvailable(known.id)) ? known : null;
  } catch { return null; }
}

let _sportSig = '';
function _sportAvailSig() { return SPORTS.map(s => s.id + ':' + (isSportAvailable(s.id) ? 1 : 0)).join(','); }
function refreshSportAvailability() { if (_sportAvailSig() !== _sportSig) renderHomeSportState(); }

function _syncSportCards() {
  document.querySelectorAll('.home-sport-card[data-sport]').forEach(btn => {
    const id = btn.dataset.sport, avail = isSportAvailable(id);
    const st = sportSectionStatus(id);
    const notReady = id !== 'fussball' && !st.ready;
    btn.classList.toggle('home-sport-card--locked', !avail);
    btn.setAttribute('aria-disabled', avail ? 'false' : 'true');
    const soon = btn.querySelector('.home-sport-soon');
    if (soon) {
      soon.style.display = (!avail || notReady) ? '' : 'none';
      soon.textContent = !avail ? 'Bald verfügbar'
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

function saveSport(sport) {
  const prevId = window.currentSport && window.currentSport.id;
  try { localStorage.setItem(SPORT_KEY, JSON.stringify(sport)); } catch {}
  window.currentSport = sport;
  if (prevId !== (sport && sport.id)) { _resetSportScopedState(); if (typeof refreshSquad === 'function') { refreshSquad(); if (typeof renderKaderPage === 'function') renderKaderPage(); } if (typeof renderSavedPlans === 'function') renderSavedPlans(); }
}

function selectSport(id) {
  const sport = SPORTS.find(s => s.id === id);
  if (!sport) return;
  if (!isSportAvailable(id)) {
    if (typeof showToast === 'function') showToast(sport.label + ' ist bald verfügbar', '');
    return;
  }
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
function _rollBall(card, sport) {
  const src = card.querySelector('.home-sport-img');
  if (!src) return false;
  if (_ballRolling) return true;
  const r0 = src.getBoundingClientRect();
  if (!r0.width) return false;
  _ballRolling = true;
  const size = r0.width;
  const ball = document.createElement('img');
  ball.src = 'icons/sport-' + sport.id + '-w.png';
  ball.alt = '';
  ball.style.cssText = 'position:fixed;left:' + r0.left + 'px;top:' + r0.top + 'px;width:' + size + 'px;height:' + size +
    'px;z-index:99999;pointer-events:none;will-change:transform;transition:filter .9s ease;';
  const f0 = getComputedStyle(src).filter;
  ball.style.filter = (f0 && f0 !== 'none') ? f0 : 'drop-shadow(0 10px 18px rgba(0,0,0,.45))';
  document.body.appendChild(ball);
  src.style.visibility = 'hidden';

  // Rest der Seite blendet sanft aus, während der Ball fällt
  const grid = document.getElementById('homeSportGrid');
  const heroEls = [grid, document.getElementById('homeHeroSub'), document.getElementById('homeHeroBtns')].filter(Boolean);
  heroEls.forEach(el => { el.style.transition = 'opacity .55s ease'; });
  card.parentElement && Array.from(card.parentElement.children).forEach(c => { c.style.transition = 'opacity .55s ease, transform .55s ease'; c.style.opacity = '0'; });
  const resetFade = () => {
    heroEls.forEach(el => { el.style.transition = ''; el.style.opacity = ''; });
    if (card.parentElement) Array.from(card.parentElement.children).forEach(c => { c.style.transition = ''; c.style.opacity = ''; c.style.transform = ''; });
  };

  const floor = Math.max(60, Math.min(window.innerHeight - r0.bottom - 10, 150)); // Fallhöhe
  let done = false;
  const finish = () => {
    if (done) return; done = true;
    ball.remove(); src.style.visibility = '';
    const rb = document.getElementById('ringBall');
    if (rb) { rb.style.transition = 'opacity .25s'; rb.style.opacity = ''; setTimeout(() => { rb.style.transition = ''; }, 300); }
    _ballRolling = false;
  };
  const fail = () => { finish(); resetFade(); saveSport(sport); renderHomeSportState(); };

  // Phase 1: Ball fällt aus der Karte und springt zweimal auf
  const fall = ball.animate([
    { transform: 'translate(0,0) rotate(0deg)', easing: 'cubic-bezier(.5,0,1,.6)' },
    { transform: 'translate(8px,' + floor + 'px) rotate(70deg)', offset: .5, easing: 'cubic-bezier(0,.4,.5,1)' },
    { transform: 'translate(16px,' + (floor * .5) + 'px) rotate(120deg)', offset: .72, easing: 'cubic-bezier(.5,0,1,.6)' },
    { transform: 'translate(22px,' + floor + 'px) rotate(160deg)', offset: .88, easing: 'ease-out' },
    { transform: 'translate(26px,' + (floor * .82) + 'px) rotate(180deg)', offset: .94, easing: 'ease-in' },
    { transform: 'translate(30px,' + floor + 'px) rotate(200deg)' }
  ], { duration: 800, fill: 'forwards' });

  const sx0 = 30, sy0 = floor;
  fall.onfinish = () => {
    // Umschalten auf die Sportart-Startseite; der echte Ball bleibt bis zur Ankunft unsichtbar
    saveSport(sport);
    renderHomeSportState();
    resetFade();
    // Neue Startseite blendet weich ein
    const hc = document.getElementById('homeCards');
    if (hc) { hc.style.opacity = '0'; hc.getBoundingClientRect(); hc.style.transition = 'opacity .7s ease'; hc.style.opacity = '1'; setTimeout(() => { hc.style.transition = ''; hc.style.opacity = ''; }, 800); }
    let tries = 0;
    const go = () => {
      if (typeof window._ensureRingBall === 'function') window._ensureRingBall();
      const rb = document.getElementById('ringBall');
      const img = rb && rb.querySelector('img');
      const rect = img && img.getBoundingClientRect();
      if (!rect || !rect.width) { if (++tries < 15) return setTimeout(go, 60); return fail(); }
      rb.style.opacity = '0';
      // Phase 2: Ball rollt zum Ball der Sportart-Startseite. Das Ziel wird in jedem Bild neu gemessen
      // (der echte Ball schwebt und dreht sich leicht), so landet der Ball ohne Sprung genau darauf.
      const disc = rb.querySelector('.rb-disc') || img;
      const c0x = r0.left + size / 2 + sx0, c0y = r0.top + size / 2 + sy0, rot0 = 200;
      const ccx = r0.left + size / 2, ccy = r0.top + size / 2;
      const t0 = performance.now(), DUR = 1100;
      const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const angleOf = el => { const m = getComputedStyle(el).transform; if (!m || m === 'none') return 0; const v = m.match(/matrix\(([^)]+)\)/); if (!v) return 0; const a = v[1].split(',').map(parseFloat); return Math.atan2(a[1], a[0]) * 180 / Math.PI; };
      const tr = disc.getBoundingClientRect();
      const turns = Math.max(1, Math.round((Math.abs(tr.left - c0x) + Math.abs(tr.top - c0y)) / (Math.PI * size)));
      ball.style.transition = 'filter .9s ease, opacity .25s ease';
      const step = now => {
        const t = Math.min(1, (now - t0) / DUR), e = ease(t);
        const r = disc.getBoundingClientRect();
        const tx = r.left + r.width / 2, ty = r.top + r.height / 2;
        const cx = c0x + (tx - c0x) * e, cy = c0y + (ty - c0y) * e;
        const k = 1 + (r.width / size - 1) * e;
        let fin = angleOf(img); while (fin < rot0 + turns * 360 - 180) fin += 360;
        const rot = rot0 + (fin - rot0) * e;
        ball.style.transform = 'translate(' + (cx - ccx) + 'px,' + (cy - ccy) + 'px) rotate(' + rot + 'deg) scale(' + k + ')';
        if (t < 1) return requestAnimationFrame(step);
        // Weiche Übergabe: echter Ball blendet ein, der fliegende Ball aus
        rb.style.transition = 'opacity .25s ease'; rb.style.opacity = '1';
        ball.style.opacity = '0';
        setTimeout(finish, 280);
      };
      ball.style.transform = 'translate(' + sx0 + 'px,' + sy0 + 'px) rotate(200deg)';
      fall.oncancel = null; fall.onfinish = null;
      ball.getAnimations().forEach(a => a.cancel());
      requestAnimationFrame(step);
    };
    go();
  };
  fall.oncancel = fail;
  return true;
}

function changeSport() {
  saveSport(null);
  try { localStorage.removeItem(SPORT_KEY); } catch {}
  window.currentSport = null;
  renderHomeSportState();
}

function renderHomeSportState() {
  _sportSig = _sportAvailSig();
  _syncSportCards();
  const sport = getSavedSport();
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
    const sportName=sport?{fussball:'(Nachwuchs)Fußball',volleyball:'(Nachwuchs)Volleyball',tennis:'(Nachwuchs)Tennis'}[sport.id]||sport.label:'(Nachwuchs)Sport – Fußball, Volleyball und Tennis';
    onbSub.textContent=`Dein Trainingsassistent für den ${sportName}. Plane Einheiten, verwalte deinen Kader und strukturiere die ganze Saison – alles an einem Ort.`;
  }

  if (sport) {
    grid.style.display = 'none';
    cards.style.display = '';
    if (badge) {
      badge.style.display = 'flex';
      badge.innerHTML = `<img src="${esc(sport.icon)}" style="width:20px;height:20px;object-fit:contain;opacity:.7;"><span>${esc(sport.label)}</span><button onclick="changeSport()" style="background:none;border:none;font-size:11px;cursor:pointer;padding:0;margin-left:4px;">ändern</button>`;
    }
    if (sub) sub.textContent = 'Was möchtest du tun?';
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
}

function _updateHelpSport() {
  const sport = window.currentSport && window.currentSport.id;
  const isVb = sport === 'volleyball';
  const isTn = sport === 'tennis';
  const ballIcon = isVb ? '🏐' : isTn ? '🎾' : '⚽';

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
      qhEditor.innerHTML = 'Spieler, Bälle, Material und Wege (Pass, Lauf, Angriff – auch geschwungen) auf dem Volleyballfeld platzieren. Kein Tor – dafür Vollfeld, Halbfeld und Beach. Raster (⛶) für gleichmäßige Abstände.';
    } else if (isTn) {
      qhEditor.innerHTML = 'Spieler, Bälle, Material und Wege (Lauf, Angriff – auch geschwungen) auf dem Tennisplatz platzieren. Raster (⛶) aktivieren für gleichmäßige Abstände.';
    } else {
      qhEditor.innerHTML = 'Spieler, Bälle, Tore, Material und Wege (Pass, Lauf, Dribbling, Schuss – auch geschwungen) auf dem Feld platzieren. Raster (⛶) für gleichmäßige Abstände. Strg+C/V kopieren, Strg+Z rückgängig.';
    }
  }
  const qhEditorIcon = document.getElementById('qhEditorIcon');
  if (qhEditorIcon) qhEditorIcon.textContent = ballIcon;

  // Sport-specific help cards
  document.querySelectorAll('.help-sport-fussball').forEach(el => el.style.display = (isVb || isTn) ? 'none' : '');
  document.querySelectorAll('.help-sport-volleyball').forEach(el => el.style.display = isVb ? '' : 'none');
  document.querySelectorAll('.help-sport-tennis').forEach(el => el.style.display = isTn ? '' : 'none');

  // Sport-specific material rows
  const isFb = !isVb && !isTn;
  document.querySelectorAll('.mat-sport-fussball').forEach(el => el.style.display = isFb ? '' : 'none');
  document.querySelectorAll('.mat-sport-volleyball').forEach(el => el.style.display = isVb ? '' : 'none');
  document.querySelectorAll('.mat-not-fussball').forEach(el => el.style.display = isFb ? 'none' : '');
}

function initSportSelection() {
  const saved = getSavedSport();
  if (saved) window.currentSport = saved;
  renderHomeSportState();
}

// Direkt beim Laden ausführen (goPage('home') läuft vor diesem Script)
initSportSelection();
