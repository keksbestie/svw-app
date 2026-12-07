/* Roadmap: Übersicht kommender Updates. Drei Darstellungen zur Auswahl (Vorschau), Umschalter nur mit ?roadmap in der Adresse. */
(function () {
  /* status: done | now | next | later */
  var ITEMS = [
    { s: 'now',   t: 'Automatische Übersetzung der Übungen', d: 'Übungen und Tags erscheinen automatisch auf Englisch, Spanisch, Französisch und Türkisch.' },
    { s: 'now',   t: 'Stufen wählen und später bezahlen', d: 'Gast, Basic, Basic+ und Advanced. Die Bezahlung wird danach angeschlossen.' },
    { s: 'next',  t: 'Zu- und Absage für Spieler', d: 'Spieler sagen für Training und Spiel selbst zu oder ab. Trainer sehen sofort, wer kommt.' },
    { s: 'next',  t: 'Bereich für Spieler', d: 'Spieler bekommen eigene Ansichten: Termine, Kader und Zu-/Absage.' },
    { s: 'later', t: 'Alles in einer App', d: 'Trainer, Verantwortliche und Spieler arbeiten zusammen in AssistCoach, ohne zweite App.' },
    { s: 'later', t: 'Mehr Rollen für Vereine', d: 'Verantwortliche im Verein verwalten Teams und Trainer.' },
    { s: 'done',  t: 'Neues Design mit Rad und Ball', d: 'Dunkler Look mit Glas-Karten, Rad und Sportball.' },
    { s: 'done',  t: 'Dunkel als Standard', d: 'Die Seite startet dunkel, hell ist mit einem Klick möglich.' },
    { s: 'done',  t: 'Vier weitere Sprachen', d: 'Englisch, Spanisch, Französisch und Türkisch.' },
    { s: 'done',  t: 'Vereine mit Logo', d: 'Dein Verein mit Logo und die Tribüne mit anderen Vereinen.' }
  ];
  var ST = {
    done:  { n: 'Fertig',       h: 'Schon umgesetzt' },
    now:   { n: 'In Arbeit',    h: 'Daran arbeiten wir gerade' },
    next:  { n: 'Als Nächstes', h: 'Kommt als Nächstes' },
    later: { n: 'Später',       h: 'Auf dem Plan für später' }
  };
  var cur = '1';
  try { var m = location.search.match(/[?&]roadmap=?([1-3])/); if (m) cur = m[1]; else cur = localStorage.getItem('roadmap-var') || '1'; } catch (e) {}
  var showBar = /[?&]roadmap/.test(location.search);
  function by(s) { return ITEMS.filter(function (i) { return i.s === s; }); }
  function chip(s) { return '<span class="rm-chip rm-' + s + '">' + ST[s].n + '</span>'; }
  function card(i) { return '<div class="rm-card rm-c-' + i.s + '">' + chip(i.s) + '<h3>' + i.t + '</h3><p>' + i.d + '</p></div>'; }

  /* 1 Zeitleiste: oben was kommt, unten was fertig ist */
  function v1() {
    var h = '<div class="rm-tl">';
    ['now', 'next', 'later', 'done'].forEach(function (s) {
      h += '<div class="rm-grp"><div class="rm-gh rm-' + s + '"><i></i>' + ST[s].h + '</div>';
      by(s).forEach(function (i) { h += '<div class="rm-it"><span class="rm-dot rm-' + s + '"></span>' + card(i) + '</div>'; });
      h += '</div>';
    });
    return h + '</div>';
  }
  /* 2 Spalten */
  function v2() {
    var h = '<div class="rm-cols">';
    ['now', 'next', 'later'].forEach(function (s) {
      h += '<div class="rm-col"><div class="rm-gh rm-' + s + '"><i></i>' + ST[s].n + '</div>';
      by(s).forEach(function (i) { h += card(i); });
      h += '</div>';
    });
    h += '</div><div class="rm-done"><div class="rm-gh rm-done"><i></i>Schon fertig</div><div class="rm-pills">';
    by('done').forEach(function (i) { h += '<span class="rm-pill" title="' + i.d + '">✓ ' + i.t + '</span>'; });
    return h + '</div></div>';
  }
  /* 3 Große Vision mit Weg */
  function v3() {
    var steps = [
      { n: 'Trainer', p: 100, t: 'Übungen, Plan, Kader, Verein' },
      { n: 'Verantwortliche', p: 25, t: 'Teams und Trainer im Verein' },
      { n: 'Spieler', p: 10, t: 'Termine, Zu- und Absage' }
    ];
    var h = '<div class="rm-vis"><div class="rm-vk">Unser Ziel</div><h2>Eine App für alle im Verein</h2><p>Trainer, Verantwortliche und Spieler arbeiten an einem Ort. So kommen wir dahin:</p><div class="rm-path">';
    steps.forEach(function (x) {
      h += '<div class="rm-step"><div class="rm-sn">' + x.n + '</div><div class="rm-bar"><b style="width:' + x.p + '%"></b></div><div class="rm-st">' + x.t + '</div></div>';
    });
    h += '</div></div><div class="rm-mini">';
    ['now', 'next', 'later'].forEach(function (s) {
      by(s).forEach(function (i) { h += '<div class="rm-row rm-c-' + s + '">' + chip(s) + '<div><b>' + i.t + '</b><span>' + i.d + '</span></div></div>'; });
    });
    h += '</div><div class="rm-pills">';
    by('done').forEach(function (i) { h += '<span class="rm-pill">✓ ' + i.t + '</span>'; });
    return h + '</div>';
  }
  var V = { '1': v1, '2': v2, '3': v3 };
  var NAMES = { '1': 'Zeitleiste', '2': 'Drei Spalten', '3': 'Ziel und Weg' };

  function render() {
    var el = document.getElementById('roadmapBody'); if (!el) return;
    var bar = '';
    if (showBar) {
      bar = '<div class="rm-bar2" role="group" aria-label="Darstellung">';
      Object.keys(V).forEach(function (k) { bar += '<button type="button" data-k="' + k + '" aria-pressed="' + (k === cur) + '">' + k + ' · ' + NAMES[k] + '</button>'; });
      bar += '</div>';
    }
    el.innerHTML = bar + V[cur]();
    var b = el.querySelectorAll('.rm-bar2 button');
    for (var i = 0; i < b.length; i++) b[i].onclick = function () { cur = this.dataset.k; try { localStorage.setItem('roadmap-var', cur); } catch (e) {} render(); };
  }
  window.renderRoadmap = render;
})();
