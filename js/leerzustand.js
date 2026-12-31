/* Leerzustände: Linien-Zeichen und drei Entwürfe (Vorschau). window.emptyArt(art, variante) liefert das HTML. */
(function () {
  var G = {
    bib:  '<rect x="9" y="26" width="30" height="8" rx="2.5"/><rect x="13" y="16" width="22" height="8" rx="2.5"/><rect class="a" x="17" y="6" width="14" height="8" rx="2.5"/>',
    block:'<path d="M6 24h36"/><rect x="8" y="15" width="12" height="18" rx="3"/><rect class="a" x="24" y="15" width="16" height="18" rx="3"/><circle class="f" cx="14" cy="9" r="1.6"/>',
    ueb:  '<circle cx="14" cy="32" r="4.5"/><path d="M18 29c6-10 12-10 18-14"/><path class="a" d="M31 13l6 1-2 6"/><path d="M8 40h32" opacity=".5"/>',
    kal:  '<rect x="7" y="9" width="34" height="32" rx="6"/><path d="M7 19h34M16 5v8M32 5v8"/><circle cx="17" cy="28" r="1.8" class="f"/><circle cx="24" cy="28" r="1.8" class="f" opacity=".5"/><circle class="a" cx="31" cy="28" r="3.2"/><circle cx="17" cy="35" r="1.8" class="f" opacity=".5"/>',
    lock: '<rect x="10" y="21" width="28" height="20" rx="5"/><path class="a" d="M16 21v-5a8 8 0 0 1 16 0v5"/><circle class="f" cx="24" cy="31" r="2.2"/>',
    feld: '<rect x="5" y="10" width="38" height="28" rx="4"/><path d="M24 10v28"/><circle class="a" cx="24" cy="24" r="6"/><path d="M5 19h6v10H5M43 19h-6v10h6" opacity=".6"/>',
    mail: '<rect x="6" y="12" width="36" height="26" rx="5"/><path class="a" d="M8 16l16 12 16-12"/>'
  };
  function glyph(k) { return '<svg class="gl" viewBox="0 0 48 48" width="42" height="42" aria-hidden="true">' + (G[k] || G.bib) + '</svg>'; }
  window.emptyArt = function (art, v) {
    var g = glyph(art);
    if (v === 2) return '<div class="la la-v2" aria-hidden="true"><svg class="pitch" viewBox="0 0 168 112"><rect x="6" y="6" width="156" height="100" rx="10"/><path d="M84 6v100"/><circle cx="84" cy="56" r="20"/><path d="M6 36h22v40H6M162 36h-22v40h22"/><path class="dr" d="M20 82C60 20 110 20 148 40"/></svg><span class="ball"></span><div class="tile" style="width:64px;height:64px;display:grid;place-items:center;border-radius:16px;background:color-mix(in srgb,var(--surface,#0e161c) 82%,transparent);border:1px solid color-mix(in srgb,var(--text-1,#fff) 18%,transparent);backdrop-filter:blur(6px)">' + g + '</div></div>';
    if (v === 3) return '<div class="la la-v3" aria-hidden="true"><span class="glow"></span><div class="tile">' + g.replace('width="42" height="42"', 'width="56" height="56"') + '</div></div>';
    return '<div class="la la-v1" aria-hidden="true"><span class="rg r1"></span><span class="rg r2"></span><span class="orb"></span><span class="orb o2"></span><div class="tile">' + g + '</div></div>';
  };
})();
