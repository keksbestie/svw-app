/* Farbpaletten-Vorschau: Leiste unten links, nur mit ?farben in der Adresse (oder wenn schon eine Palette gewählt ist). */
(function () {
  var KEY = 'palette-vorschau', PAL = {"a": {"n": "A Anthrazit + Navy + Neongrün", "c": ["#2a2d32", "#12284b", "#3dff8f"]}, "b": {"n": "B Beige + Burgund + Orange", "c": ["#e9dfcd", "#4a1424", "#ff8a2b"]}, "c": {"n": "C Beige + Navy + Orange", "c": ["#e9dfcd", "#14284b", "#ff8a2b"]}, "d": {"n": "D Anthrazit + Burgund + Neon-Lime", "c": ["#2a2d32", "#4a1424", "#c6ff3d"]}, "e": {"n": "E Beige + Tannengrün + Gelb", "c": ["#e9dfcd", "#14463a", "#ffd23d"]}};
  var h = document.documentElement, cur = '';
  try { cur = localStorage.getItem(KEY) || ''; } catch (e) {}
  var q = location.search.match(/[?&]farben=?([a-e0]?)/);
  if (q && q[1]) cur = q[1] === '0' ? '' : q[1];
  function apply(k) {
    cur = PAL[k] ? k : '';
    if (cur) h.setAttribute('data-palette', cur); else h.removeAttribute('data-palette');
    try { if (cur) localStorage.setItem(KEY, cur); else localStorage.removeItem(KEY); } catch (e) {}
    var b = document.querySelectorAll('#palBar button');
    for (var i = 0; i < b.length; i++) b[i].setAttribute('aria-pressed', b[i].dataset.k === cur);
    if (window.renderTribune && window.initClubLogoBg) { try { initClubLogoBg(window.currentSport && window.currentSport.id || null); } catch (e) {} }
  }
  apply(cur);
  if (!q && !cur) return;
  function build() {
    var bar = document.createElement('div'); bar.id = 'palBar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Farbpalette wählen');
    var off = document.createElement('button'); off.type = 'button'; off.dataset.k = ''; off.innerHTML = '<span class="sw"><i style="background:#05090d"></i><i style="background:#0e161c"></i><i style="background:#2fd08f"></i></span><span class="nm">Aktuell</span>';
    off.onclick = function () { apply(''); }; bar.appendChild(off);
    Object.keys(PAL).forEach(function (k) {
      var b = document.createElement('button'); b.type = 'button'; b.dataset.k = k;
      b.innerHTML = '<span class="sw">' + PAL[k].c.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('') + '</span><span class="nm">' + PAL[k].n + '</span>';
      b.onclick = function () { apply(k); }; bar.appendChild(b);
    });
    document.body.appendChild(bar); apply(cur);
  }
  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();
