// ══════════════════════════════════════════════════════════════════
// MODUL: APP-START
// ══════════════════════════════════════════════════════════════════
// Diese Datei muss als LETZTES <script> im HTML eingebunden werden,
// nachdem alle anderen Module (und data/exercises.default.js) geladen
// wurden. init() startet die App (lädt Daten, rendert die erste Seite).
// ══════════════════════════════════════════════════════════════════
init();

// PWA Install
let _pwaPrompt = null;
const _isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const _isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
const _isMobile = /iphone|ipad|ipod|android/i.test(navigator.userAgent);

(function initPWAUI() {
  const section = document.getElementById('pwaInstallSection');
  if (!section) return;

  // Desktop: Banner komplett ausblenden
  if (!_isMobile) { section.style.setProperty('display','none','important'); return; }

  // Bereits als App installiert → Abschnitt dauerhaft ausblenden
  if (_isStandalone) { section.style.setProperty('display','none','important'); return; }

  // Plattform-spezifische Hinweise
  if (_isIOS) {
    const a = document.getElementById('pwaHintAndroid');
    if (a) a.style.display = 'none';
  } else {
    const i = document.getElementById('pwaHintIOS');
    if (i) i.style.display = 'none';
  }
})();

// QR-Code auf der Startseite (nur Desktop; Bibliothek wird erst dann nachgeladen)
(function initHomeQr() {
  const box = document.getElementById('homeQr');
  if (!box) return;
  const isTouch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  // Handy/Tablet: kleines QR-Symbol oben (auch in der installierten App), Tippen zeigt den QR-Code zum Scannen
  if (_isMobile || _isStandalone || isTouch) {
    box.remove();
    const b = document.getElementById('homeQrBtn');
    if (b) b.style.display = 'inline-flex';
    return;
  }
  _loadQr(svg => { const target = document.getElementById('homeQrCode'); target.innerHTML = svg; const el = target.querySelector('svg'); if (el) { el.style.width = '100%'; el.style.height = '100%'; el.style.display = 'block'; } box.style.display = 'flex'; fitHomeQr(); }, () => box.remove());
  // Passt der Kasten nicht unter die Sport-Bälle (kleines Fenster), wird er durch das QR-Symbol oben ersetzt – nie verdeckt er etwas
  let _qrT = null;
  const again = () => { clearTimeout(_qrT); _qrT = setTimeout(fitHomeQr, 120); };
  window.addEventListener('resize', again);
  [400, 1200, 2500].forEach(ms => setTimeout(fitHomeQr, ms));
  let _wasHome = false;
  new MutationObserver(() => { const h = document.body.classList.contains('on-home'); if (h && !_wasHome) { [100, 900, 2200].forEach(ms => setTimeout(fitHomeQr, ms)); } _wasHome = h; }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
})();
// Startseite rutscht bei Bedarf nach unten, damit die Knöpfe oben (Sprache, Design, QR, Anmelden) die Überschrift nie überdecken
// (große Schrift am Handy, Statusleiste, Knöpfe in zwei Zeilen)
function fitHomeTop() {
  const bar = document.getElementById('homeTopbar'), hero = document.querySelector('#page-home .home-hero');
  if (!bar || !hero || !document.body.classList.contains('on-home')) return;
  const title = hero.querySelector('.home-hero-title'); if (!title) return;
  hero.style.removeProperty('margin-top');
  let bottom = 0;
  bar.querySelectorAll('button, select, a').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.height) bottom = Math.max(bottom, r.bottom); });
  const need = bottom + 12 - title.getBoundingClientRect().top;
  if (need > 0) hero.style.setProperty('margin-top', Math.ceil(need) + 'px', 'important');
}
(function () {
  let tm = null;
  const again = () => { clearTimeout(tm); tm = setTimeout(fitHomeTop, 100); };
  window.addEventListener('resize', again); window.addEventListener('orientationchange', again);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
  new MutationObserver(() => { if (document.body.classList.contains('on-home')) { [60, 500, 1500].forEach(ms => setTimeout(fitHomeTop, ms)); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  [300, 1200].forEach(ms => setTimeout(fitHomeTop, ms));
})();
function fitHomeQr() {
  const box = document.getElementById('homeQr'), btn = document.getElementById('homeQrBtn');
  if (!box || !document.body.classList.contains('on-home')) return;
  box.style.visibility = 'hidden'; box.style.display = 'flex'; // zum Messen kurz anzeigen
  const top = box.getBoundingClientRect().top;
  let lowest = 0;
  document.querySelectorAll('#page-home .home-sport-card, #page-home .home-sport-grid, #page-home .home-hero').forEach(e => { const r = e.getBoundingClientRect(); if (r.height > 0) lowest = Math.max(lowest, e.classList.contains('home-sport-card') ? r.bottom : 0); });
  const vh = window.innerHeight, h = box.getBoundingClientRect().height;
  const fits = top >= lowest + 16 && top + h <= vh + 400; // unter den Bällen und nicht unsinnig weit unten
  box.style.display = fits ? 'flex' : 'none';
  box.style.visibility = '';
  if (btn) btn.style.display = fits ? 'none' : 'inline-flex';
}

// QR-Code-Bibliothek erst bei Bedarf laden und SVG für die App-Adresse liefern
function _loadQr(ok, fail) {
  const make = () => { try { const qr = qrcode(0, 'M'); qr.addData(location.origin + '/'); qr.make(); ok(qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true })); } catch (e) { fail && fail(); } };
  if (typeof qrcode === 'function') { make(); return; }
  const s = document.createElement('script');
  s.src = 'js/vendor/qrcode-generator.js';
  s.onload = make;
  s.onerror = () => fail && fail();
  document.head.appendChild(s);
}
function openHomeQr() {
  if (document.getElementById('homeQrSheet')) return;
  const m = document.createElement('div');
  m.id = 'homeQrSheet';
  m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
  m.onclick = e => { if (e.target === m) m.remove(); };
  m.innerHTML = '<div style="background:#fff;color:#0d1613;border-radius:18px;max-width:320px;width:100%;padding:20px;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.4);">'
    + '<div style="font-family:Barlow Condensed,sans-serif;font-size:calc(20px*var(--fs,1));font-weight:900;margin-bottom:10px;" data-i18n="home.auch_auf_dem_handy">📲 Auch auf dem Handy</div>'
    + '<div id="homeQrSheetCode" role="img" data-i18n-aria-label="home.qr_code_zur_seite" aria-label="QR-Code zur Seite" style="width:240px;height:240px;margin:0 auto 12px;"></div>'
    + '<div style="font-size:calc(13px*var(--fs,1));line-height:1.5;color:#3a4a43;" data-i18n="home.qr_code_mit_der_handykamera">QR-Code mit der Handykamera scannen und AssistCoach als App speichern.</div>'
    + '<div style="font-size:calc(12px*var(--fs,1));line-height:1.5;color:#6b7a73;margin-top:6px;"><span data-i18n="home.ios_hint">iPhone: Teilen ↗ → Zum Home-Bildschirm</span><br><span data-i18n="home.android_hint">Android: Menü ⋮ → App installieren</span></div>'
    + '<button type="button" style="margin-top:14px;min-height:44px;padding:0 22px;border:none;border-radius:12px;background:#0d1613;color:#fff;font-weight:700;font-size:calc(14px*var(--fs,1));" onclick="document.getElementById(\'homeQrSheet\').remove()">✕</button>'
    + '</div>';
  document.body.appendChild(m);
  if (typeof applyI18n === 'function') applyI18n();
  _loadQr(svg => { const t = document.getElementById('homeQrSheetCode'); if (t) { t.innerHTML = svg; const el = t.querySelector('svg'); if (el) { el.style.width = '100%'; el.style.height = '100%'; el.style.display = 'block'; } } }, () => m.remove());
}

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  _pwaPrompt = e;
  if (!_isMobile) return; // Desktop: Banner nie anzeigen
  const btn = document.getElementById('pwaInstallBtn');
  const fb = document.getElementById('pwaFallback');
  if (btn) { btn.style.display = 'inline-block'; }
  if (fb) { fb.style.display = 'none'; }
});

window.addEventListener('appinstalled', () => {
  const section = document.getElementById('pwaInstallSection');
  if (section) section.style.display = 'none';
});

function triggerPWAInstall() {
  if (_pwaPrompt) {
    _pwaPrompt.prompt();
    _pwaPrompt.userChoice.then(() => { _pwaPrompt = null; });
  }
}
