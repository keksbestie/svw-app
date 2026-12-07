/* Roadmap: Übersicht kommender Updates als Zeitstrahl. Abgeschlossenes wird nicht aufgezählt. */
(function () {
  /* status: done | now | next | later */
  var ITEMS = []; /* kommt aus data/roadmap.json; Einträge mit Status done werden nicht angezeigt */
  function esc(x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var ST = {
    done:  { n: 'Fertig',       h: 'Schon umgesetzt' },
    now:   { n: 'In Arbeit',    h: 'Daran arbeiten wir gerade' },
    next:  { n: 'Als Nächstes', h: 'Kommt als Nächstes' },
    later: { n: 'Später',       h: 'Auf dem Plan für später' }
  };
  function by(s) { return ITEMS.filter(function (i) { return i.s === s; }); }
  function chip(s) { return '<span class="rm-chip rm-' + s + '">' + ST[s].n + '</span>'; }
  function card(i) { return '<div class="rm-card rm-c-' + i.s + '">' + chip(i.s) + '<h3>' + esc(i.t) + '</h3>' + (i.d ? '<p>' + esc(i.d) + '</p>' : '') + '</div>'; }

  /* 1 Zeitleiste: oben was kommt, unten was fertig ist */
  function v1() {
    var h = '<div class="rm-tl">';
    ['now', 'next', 'later'].forEach(function (s) {
      h += '<div class="rm-grp"><div class="rm-gh rm-' + s + '"><i></i>' + ST[s].h + '</div>';
      by(s).forEach(function (i) { h += '<div class="rm-it"><span class="rm-dot rm-' + s + '"></span>' + card(i) + '</div>'; });
      h += '</div>';
    });
    return h + '</div>';
  }
  var loaded = null;
  function load() {
    if (loaded) return loaded;
    loaded = fetch('data/roadmap.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (j) {
      ITEMS = (j.items || []).filter(function (i) { return ST[i.status] && i.status !== 'done'; }).map(function (i) { return { s: i.status, t: i.title, d: i.text }; });
    }).catch(function () { ITEMS = []; loaded = null; });
    return loaded;
  }
  function render() {
    var el = document.getElementById('roadmapBody'); if (!el) return;
    load().then(function () { el.innerHTML = ITEMS.length ? v1() : '<p class="rm-lead">Gerade ist nichts Neues angekündigt.</p>'; });
  }
  window.renderRoadmap = render;

  /* Mini-Zeitstrahl auf der Startseite: ohne Text, animiert; Maus drüber (oder Tippen) öffnet die kommenden Updates */
  function initMini() {
    var home = document.getElementById('page-home'); if (!home || document.getElementById('rmMini')) return;
    load().then(function () { if (document.getElementById('rmMini') || !ITEMS.length) return; buildMini(home); });
  }
  function buildMini(home) {
    var box = document.createElement('div'); box.id = 'rmMini';
    var h = '<button type="button" class="rm-mt" aria-label="Kommende Updates" aria-expanded="false"><span class="rm-ml"></span>';
    for (var q = 0; q < 5; q++) h += '<span class="rm-md" style="top:' + (q * 100 / 4) + '%"></span>';
    h += '<span class="rm-run"><img alt=""></span></button><div class="rm-mp" role="region" aria-label="Kommende Updates"><div class="rm-mh">Kommende Updates</div>';
    ['now', 'next', 'later'].forEach(function (s) {
      by(s).forEach(function (i) { h += '<div class="rm-mi rm-' + s + '"><i></i><div><b>' + i.t + '</b><span>' + ST[s].n + '</span></div></div>'; });
    });
    h += '<button type="button" class="rm-mm" onclick="goPage(\'roadmap\')">Alles ansehen</button></div>';
    box.innerHTML = h; home.appendChild(box);
    var tg = box.querySelector('.rm-mt');
    var rimg = box.querySelector('.rm-run img'), last = '';
    function ball() { var id = (window.currentSport && window.currentSport.id) || 'fussball'; if (id !== last) { last = id; rimg.src = 'icons/sport-' + id + '-w.png'; } }
    ball(); setInterval(ball, 1500);
    tg.onclick = function (e) { var o = box.classList.toggle('open'); tg.setAttribute('aria-expanded', o); e.stopPropagation(); };
    document.addEventListener('click', function (e) { if (!box.contains(e.target)) { box.classList.remove('open'); tg.setAttribute('aria-expanded', 'false'); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initMini); else initMini();
})();
