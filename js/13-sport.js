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
let _ballTex = {};
// Ball-Textur (das Sport-Symbol) einmal laden und als Pixel merken, damit sie auf eine Kugel gelegt werden kann
function _ballTexture(sportId) {
  if (_ballTex[sportId]) return _ballTex[sportId];
  const N = 256, o = { ready: false, data: null, N };
  _ballTex[sportId] = o;
  const im = new Image();
  im.onload = () => {
    try {
      const c = document.createElement('canvas'); c.width = c.height = N;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0, N, N);
      o.data = g.getImageData(0, 0, N, N).data;
      // Radius des Balls im Bild bestimmen (außen ist ein transparenter Rand)
      let mr = 0;
      for (let y = 0; y < N; y += 2) for (let x = 0; x < N; x += 2) {
        if (o.data[(y * N + x) * 4 + 3] > 20) mr = Math.max(mr, Math.hypot(x - N / 2, y - N / 2) / (N / 2));
      }
      o.rho = Math.min(1, Math.max(.6, mr)); o.ready = true;
    } catch (e) { o.failed = true; }
  };
  im.onerror = () => { o.failed = true; };
  im.src = 'icons/sport-' + sportId + '-w.png';
  return o;
}

// 3x3-Drehmatrix um eine Achse (Rodrigues)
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

// Zeichnet den Ball als Kugel: Symbol auf der Kugel, gedreht, mit Licht und Schatten (flach = 0, voll räumlich = 1)
function _drawBallSphere(ctx, tex, R, depth, ink, N) {
  const img = ctx.createImageData(N, N), d = img.data, T = tex.N, td = tex.data, rho = tex.rho || .89;
  const L = [-0.42, -0.5, 0.76];
  for (let py = 0; py < N; py++) {
    const y = ((py + .5) / N * 2 - 1) / rho;
    for (let px = 0; px < N; px++) {
      const x = ((px + .5) / N * 2 - 1) / rho, r2 = x*x + y*y;
      if (r2 > 1) continue;
      const z = Math.sqrt(1 - r2);
      // Punkt der Kugel -> Punkt im Symbol (Gegendrehung)
      const tx = R[0]*x + R[3]*y + R[6]*z, ty = R[1]*x + R[4]*y + R[7]*z, tz = R[2]*x + R[5]*y + R[8]*z;
      // Mit Räumlichkeit wird das Bild gleichmäßig über die Kugel gelegt (kein leerer Rand), ohne: genau wie das flache Symbol
      const th = Math.acos(Math.min(1, Math.abs(tz))), sn = Math.sin(th) || 1;
      const rr = (1 - depth) * sn + depth * (th / (Math.PI / 2));
      const k = sn > 1e-4 ? rr / sn : 1;
      const u = (tz >= 0 ? tx : -tx) * k, v = ty * k;
      const sx = Math.min(T - 1, Math.max(0, ((u * rho + 1) / 2 * T) | 0));
      const sy = Math.min(T - 1, Math.max(0, ((v * rho + 1) / 2 * T) | 0));
      const a = td[(sy * T + sx) * 4 + 3] / 255;
      const lam = Math.max(0, x*L[0] + y*L[1] + z*L[2]);
      const shade = 1 - depth * (0.62 - 0.62 * lam);          // Lichtseite hell, Schattenseite dunkel
      const rim = depth * Math.pow(1 - z, 3) * 0.3;             // heller Rand
      const i = (py * N + px) * 4;
      // Körper der Kugel: leicht getönt, damit man die Rundung sieht
      const body = depth * (0.1 + 0.12 * (1 - lam));
      const ia = a + (1 - a) * body;
      const col = a * (ink * shade + rim * 255) + (1 - a) * body * (ink ? 255 : 30);
      const val = ia > 0 ? Math.min(255, col / ia) : 0;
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
  const tex = _ballTexture(sport.id);
  if (!tex.ready) return false; // Textur noch nicht da: ohne Animation wechseln
  _ballRolling = true;

  const size0 = r0.width;
  const light = document.documentElement.getAttribute('data-theme') === 'light';
  const ink = light ? 0 : 255;
  const N = 200;                                   // Auflösung der Kugel (wird auf die Ballgröße skaliert)
  const PAD = 1.0;                                 // Platz für Schatten rund um den Ball (Faktor der Ballgröße)
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const ctx = cv.getContext('2d');
  const ball = cv;
  ball.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;pointer-events:none;will-change:transform;transform-origin:50% 50%;';
  const f0 = getComputedStyle(src).filter;
  ball.style.filter = (f0 && f0 !== 'none') ? f0 : 'drop-shadow(0 10px 18px rgba(0,0,0,.45))';
  document.body.appendChild(ball);
  // Bodenschatten
  const sh = document.createElement('div');
  sh.style.cssText = 'position:fixed;left:0;top:0;z-index:99998;pointer-events:none;border-radius:50%;will-change:transform,opacity;' +
    'background:radial-gradient(closest-side,rgba(' + (light ? '0,0,0,.45' : '0,0,0,.7') + '),rgba(0,0,0,0));';
  document.body.appendChild(sh);
  src.style.visibility = 'hidden';

  // Hilfswerte
  const cx0 = r0.left + size0 / 2, cy0 = r0.top + size0 / 2;
  const floor = Math.max(70, Math.min(window.innerHeight - r0.bottom - 20, 170)); // Fallhöhe
  const VX = 55;                                   // Ball driftet beim Fallen leicht nach rechts (px/s*10)
  const heightsA = [{ t: 380 }, { t: 300, h: .34 }, { t: 220, h: .13 }, { t: 160, h: .04 }];
  const TA = heightsA.reduce((s, p) => s + p.t, 0);
  let phaseB = false, tB = 0, DB = 1250;
  let tgt = null, bx0 = 0, by0 = 0, bs0 = 0, bvx = 0, bRoll = 0, axis = [0, 0, 1], rollLen = 1;
  let rb = null, disc = null, realImg = null;

  const ease = t => t * t * (3 - 2 * t);
  const angleOf = el => { const m = getComputedStyle(el).transform; if (!m || m === 'none') return 0; const v = m.match(/matrix\(([^)]+)\)/); if (!v) return 0; const a = v[1].split(',').map(parseFloat); return Math.atan2(a[1], a[0]); };
  const hermite = (p0, m0, p1, m1, t) => {
    const t2 = t*t, t3 = t2*t;
    return (2*t3 - 3*t2 + 1)*p0 + (t3 - 2*t2 + t)*m0 + (-2*t3 + 3*t2)*p1 + (t3 - t2)*m1;
  };

  let done = false;
  const cleanup = () => {
    if (done) return; done = true;
    ball.remove(); sh.remove(); src.style.visibility = '';
    if (rb) { rb.style.transition = ''; rb.style.opacity = ''; }
    resetFade();
    _ballRolling = false;
  };

  // Rest der Seite blendet sanft aus, während der Ball fällt
  const grid = document.getElementById('homeSportGrid');
  const heroEls = [grid, document.getElementById('homeHeroSub'), document.getElementById('homeHeroBtns')].filter(Boolean);
  heroEls.forEach(el => { el.style.transition = 'opacity .55s ease'; });
  if (card.parentElement) Array.from(card.parentElement.children).forEach(c => { c.style.transition = 'opacity .55s ease, transform .55s ease'; c.style.opacity = '0'; });
  function resetFade() {
    heroEls.forEach(el => { el.style.transition = ''; el.style.opacity = ''; });
    if (card.parentElement) Array.from(card.parentElement.children).forEach(c => { c.style.transition = ''; c.style.opacity = ''; c.style.transform = ''; });
  }

  // Zeichnet Ball + Schatten an der Mitte (cx, cy) mit Durchmesser s, Drehung R, Räumlichkeit depth, Höhe über dem Boden hgt (0..1)
  function place(cx, cy, s, R, depth, hgt, shadowCx, shadowCy, shadowAlpha) {
    _drawBallSphere(ctx, tex, R, depth, ink, N);
    const cs = s / N;
    ball.style.transform = 'translate(' + (cx - N / 2) + 'px,' + (cy - N / 2) + 'px) scale(' + cs + ')';
    const sw = s * (1.05 - .25 * hgt), shh = s * (.34 - .1 * hgt);
    sh.style.width = sw + 'px'; sh.style.height = shh + 'px';
    sh.style.transform = 'translate(' + (shadowCx - sw / 2) + 'px,' + (shadowCy - shh / 2) + 'px)';
    sh.style.opacity = shadowAlpha;
  }

  const startT = performance.now();
  let tumble = 0;
  const stepInner = now => {
    if (done) return;
    const t = now - startT;
    if (!phaseB) {
      // Phase A: Ball fällt aus der Karte und springt dreimal immer niedriger
      let acc = 0, y = 0, hgt = 0, k = 0;
      for (let i = 0; i < heightsA.length; i++) {
        const p = heightsA[i];
        if (t < acc + p.t || i === heightsA.length - 1) {
          const u = Math.min(1, (t - acc) / p.t);
          if (i === 0) { y = floor * u * u; hgt = 1 - u * u; }
          else { const h = p.h * floor; y = floor - h * (1 - Math.pow(2 * u - 1, 2)); hgt = (1 - Math.pow(2 * u - 1, 2)) * p.h * 3; }
          break;
        }
        acc += p.t;
      }
      const x = VX * Math.min(t, TA) / 1000 * 1.0;
      // Kippen/Rollen beim Fallen: Ball dreht sich in alle Richtungen
      const ang = t / 1000 * 3.2;
      const R = _mulM(_rotAxis(.35, .8, .5, ang), _rotAxis(0, 0, 1, 0));
      place(cx0 + x, cy0 + y, size0, R, 1, Math.min(1, hgt), cx0 + x, cy0 + floor + size0 * .42, .55 * (1 - Math.min(1, hgt) * .6));
      if (t >= TA) {
        // Umschalten auf die Sportart-Startseite; der echte Ball bleibt bis zur Ankunft unsichtbar
        saveSport(sport);
        renderHomeSportState();
        resetFade();
        const hc = document.getElementById('homeCards');
        if (hc) { hc.style.opacity = '0'; hc.getBoundingClientRect(); hc.style.transition = 'opacity .7s ease'; hc.style.opacity = '1'; setTimeout(() => { hc.style.transition = ''; hc.style.opacity = ''; }, 800); }
        phaseB = true; tB = now; bx0 = cx0 + VX * TA / 1000; by0 = cy0 + floor; bs0 = size0; bvx = VX;
        tumble = ang;
      }
    } else {
      if (typeof window._ensureRingBall === 'function') window._ensureRingBall();
      rb = document.getElementById('ringBall');
      disc = rb && (rb.querySelector('.rb-disc') || rb.querySelector('img'));
      realImg = rb && rb.querySelector('img');
      const tr = disc && disc.getBoundingClientRect();
      if (!tr || !tr.width) { if (now - tB > 1500) return cleanup(); return requestAnimationFrame(step); }
      rb.style.opacity = '0';
      if (!tgt) {
        tgt = true;
        const dx = tr.left + tr.width / 2 - bx0, dy = tr.top + tr.height / 2 - by0;
        const len = Math.hypot(dx, dy) || 1;
        DB = Math.max(1000, Math.min(1500, 700 + len * 1.4));
        ball.style.transition = 'filter ' + DB + 'ms ease, opacity .3s ease';
        ball.style.filter = getComputedStyle(realImg).filter;
        // Rollachse: senkrecht zur Laufrichtung (auf dem Boden), leicht zum Betrachter geneigt -> räumliche Drehung
        const ux = dx / len, uy = dy / len;
        axis = [-uy, -0.5 * Math.abs(ux) - .15, ux >= 0 ? Math.max(.25, Math.abs(ux)) : -Math.max(.25, Math.abs(ux))];
        rollLen = len;
      }
      const e = Math.min(1, (now - tB) / DB);
      const tcx = tr.left + tr.width / 2, tcy = tr.top + tr.height / 2;
      const m = DB / 1000; // Anfangsgeschwindigkeit aus Phase A weiterführen: Ball verliert beim Rollen keinen Schwung
      const cx = hermite(bx0, bvx * m, tcx, 0, e);
      const cy = hermite(by0, 0, tcy, 0, e);
      const s = bs0 + (tr.width - bs0) * ease(e);
      // Abrollen: die Drehung hängt am noch zurückzulegenden Weg, am Ziel steht der Ball genau "von vorne"
      const remaining = Math.hypot(tcx - cx, tcy - cy) + (1 - e) * 0.25 * rollLen;
      const theta = remaining / (s / 2);
      const gamma = (angleOf(realImg)) * ease(e);
      const R = _mulM(_rotAxis(0, 0, 1, gamma), _rotAxis(axis[0], axis[1], axis[2], theta + tumble * (1 - e)));
      const depth = 1 - ease(Math.max(0, (e - .55) / .45));
      const hgtB = 0;
      place(cx, cy, s, R, depth, hgtB, cx + s * .04, cy + s * .5, .5 * (1 - ease(e)));
      if (e >= 1) {
        rb.style.transition = 'opacity .3s ease'; rb.style.opacity = '1';
        ball.style.opacity = '0'; sh.style.opacity = '0';
        setTimeout(cleanup, 340);
        return;
      }
    }
    requestAnimationFrame(step);
  };
  // Sicherheitsnetz: bei einem Fehler oder Hängen Ball entfernen und normal zur Sportart wechseln
  const step = now => {
    try { stepInner(now); } catch (e) { bail(); }
  };
  const bail = () => {
    const wasDone = done;
    cleanup();
    if (!phaseB && !wasDone) { try { saveSport(sport); renderHomeSportState(); } catch (e) {} }
  };
  setTimeout(() => { if (!done) bail(); }, 6000);
  requestAnimationFrame(step);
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
  try { SPORTS.forEach(s => _ballTexture(s.id)); } catch (e) {} // Ball-Bilder für die Animation vorladen
  const saved = getSavedSport();
  if (saved) window.currentSport = saved;
  renderHomeSportState();
}

// Direkt beim Laden ausführen (goPage('home') läuft vor diesem Script)
initSportSelection();
