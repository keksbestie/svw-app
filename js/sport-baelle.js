/* Startseite: Sportart-Bälle mit Namen, ohne Kachel, in einer oder zwei Reihen auf den Stadionlinien des Hintergrunds.
   Am PC (ab 900 px) sitzen sie auf den echten Tribünenlinien (gleiche Rechnung wie js/tribuene-vorschau.js), am Handy in leichten Bögen. */
(function () {
  var V = { a: 70, b: 84, n: 2.05, rise: 0.3, off: 1.5, ex: 3.1 };
  function sp(v, e) { return (v < 0 ? -1 : 1) * Math.pow(Math.abs(v), e); }
  /* Höhe (Pixel) der Tribünenreihe k an der Stelle x, genau wie im Hintergrund gezeichnet */
  function rowY(k, x, W, H) {
    var d = V.off + k * 0.45 + k * k * 0.06, sc = 1 + d / V.a, scz = 1 + d / V.b, h = 0.5 + k * V.rise + k * k * 0.004;
    var e = 2 / V.n, cx = W / 2, hz = H * 0.66, F = W * 0.36, best = null;
    for (var ph = -1.6; ph <= 1.6; ph += 0.002) {
      var X = V.a * sc * sp(Math.sin(ph), e), Z = V.b * scz * sp(Math.cos(ph), e);
      if (Z < 7) continue;
      var px = cx + X * F / Z, py = hz - (h - 1.7) * F * V.ex / Z;
      if (!best || Math.abs(px - x) < Math.abs(best[0] - x)) best = [px, py];
    }
    return best ? best[1] : H * 0.7;
  }
  function layout() {
    var grid = document.getElementById('homeSportGrid');
    if (!grid) return;
    var on = document.documentElement.hasAttribute('data-mix');
    grid.classList.toggle('sb-on', on);
    if (!on || grid.style.display === 'none') return;
    var cards = Array.prototype.filter.call(grid.children, function (c) { return c.classList && c.classList.contains('home-sport-card'); });
    var n = cards.length; if (!n) return;
    var W = window.innerWidth, H = window.innerHeight, desktop = W >= 900;
    var topN = n <= 3 ? 0 : Math.floor(n / 2), botN = n - topN;
    var step = desktop ? 290 : Math.min(112, (W - 20) / Math.max(botN, 1));
    var ball = desktop ? 84 : 52, cw = desktop ? 170 : Math.min(108, step - 2);
    grid.style.setProperty('--sb-ball', ball + 'px'); grid.style.setProperty('--sb-w', cw + 'px'); grid.style.setProperty('--sb-font', desktop ? '13px' : '10.5px');
    var gtop = grid.getBoundingClientRect().top + window.scrollY;
    var pts = [];
    for (var i = 0; i < n; i++) {
      var inTop = i >= botN, idx = inTop ? i - botN : i, cnt = inTop ? topN : botN;
      var x = W / 2 + (idx - (cnt - 1) / 2) * step, y;
      if (desktop) y = rowY(inTop ? 22 : 0, x, W, H) - 10;
      else { var u = cnt > 1 ? (idx - (cnt - 1) / 2) / ((cnt - 1) / 2) : 0; y = (inTop ? 120 : 270) + 12 * u * u; y += gtop; }
      pts.push([x, y - gtop]);
    }
    var maxY = 0;
    cards.forEach(function (c, i) { c.style.left = pts[i][0] + 'px'; c.style.top = pts[i][1] + 'px'; if (pts[i][1] > maxY) maxY = pts[i][1]; });
    grid.style.setProperty('--sb-h', Math.round(maxY + 50) + 'px');
    cards.forEach(function (c) { var s = c.querySelector('.home-sport-soon'); if (s && s.textContent) c.title = s.textContent; });
  }
  window.layoutSportBalls = layout;
  var t = null;
  window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(layout, 120); });
  window.addEventListener('load', function () { setTimeout(layout, 50); if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout); });
  /* Das Raster wird von renderHomeSportState gezeigt/versteckt: bei jeder Änderung neu setzen */
  var g = document.getElementById('homeSportGrid');
  if (g && window.MutationObserver) new MutationObserver(function () { clearTimeout(t); t = setTimeout(layout, 30); }).observe(g, { attributes: true, attributeFilter: ['style'], childList: true, subtree: true, characterData: true });
  layout();
})();
