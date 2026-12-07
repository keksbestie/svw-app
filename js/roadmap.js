/* Roadmap: Übersicht kommender Updates als Zeitstrahl. Abgeschlossenes wird nicht aufgezählt. */
(function () {
  /* status: done | now | next | later */
  var ITEMS = [
    { s: 'now',   t: 'Automatische Übersetzung der Übungen', d: 'Übungen und Tags erscheinen automatisch auf Englisch, Spanisch, Französisch und Türkisch.' },
    { s: 'now',   t: 'Stufen wählen und später bezahlen', d: 'Gast, Basic, Basic+ und Advanced. Die Bezahlung wird danach angeschlossen.' },
    { s: 'next',  t: 'Zu- und Absage für Spieler', d: 'Spieler sagen für Training und Spiel selbst zu oder ab. Trainer sehen sofort, wer kommt.' },
    { s: 'next',  t: 'Bereich für Spieler', d: 'Spieler bekommen eigene Ansichten: Termine, Kader und Zu-/Absage.' },
    { s: 'later', t: 'Alles in einer App', d: 'Trainer, Verantwortliche und Spieler arbeiten zusammen in AssistCoach, ohne zweite App.' },
    { s: 'later', t: 'Mehr Rollen für Vereine', d: 'Verantwortliche im Verein verwalten Teams und Trainer.' }
  ];
  var ST = {
    done:  { n: 'Fertig',       h: 'Schon umgesetzt' },
    now:   { n: 'In Arbeit',    h: 'Daran arbeiten wir gerade' },
    next:  { n: 'Als Nächstes', h: 'Kommt als Nächstes' },
    later: { n: 'Später',       h: 'Auf dem Plan für später' }
  };
  function by(s) { return ITEMS.filter(function (i) { return i.s === s; }); }
  function chip(s) { return '<span class="rm-chip rm-' + s + '">' + ST[s].n + '</span>'; }
  function card(i) { return '<div class="rm-card rm-c-' + i.s + '">' + chip(i.s) + '<h3>' + i.t + '</h3><p>' + i.d + '</p></div>'; }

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
  function render() {
    var el = document.getElementById('roadmapBody'); if (el) el.innerHTML = v1();
  }
  window.renderRoadmap = render;

  /* Mini-Zeitstrahl auf der Startseite: ohne Text, animiert; Maus drüber (oder Tippen) öffnet die kommenden Updates */
  function initMini() {
    var home = document.getElementById('page-home'); if (!home || document.getElementById('rmMini')) return;
    var box = document.createElement('div'); box.id = 'rmMini';
    var h = '<button type="button" class="rm-mt" aria-label="Kommende Updates" aria-expanded="false"><span class="rm-ml"></span>';
    for (var q = 0; q < 12; q++) h += '<span class="rm-md" style="top:' + (q * 100 / 11) + '%"></span>';
    h += '<span class="rm-run"></span></button><div class="rm-mp" role="region" aria-label="Kommende Updates"><div class="rm-mh">Kommende Updates</div>';
    ['now', 'next', 'later'].forEach(function (s) {
      by(s).forEach(function (i) { h += '<div class="rm-mi rm-' + s + '"><i></i><div><b>' + i.t + '</b><span>' + ST[s].n + '</span></div></div>'; });
    });
    h += '<button type="button" class="rm-mm" onclick="goPage(\'roadmap\')">Alles ansehen</button></div>';
    box.innerHTML = h; home.appendChild(box);
    var tg = box.querySelector('.rm-mt');
    tg.onclick = function (e) { var o = box.classList.toggle('open'); tg.setAttribute('aria-expanded', o); e.stopPropagation(); };
    document.addEventListener('click', function (e) { if (!box.contains(e.target)) { box.classList.remove('open'); tg.setAttribute('aria-expanded', 'false'); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initMini); else initMini();
})();
