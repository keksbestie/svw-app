/* Preise und Konfigurator für die Angebote-Seite. Alle Preise stehen nur hier (AC_PRICING).
   Zahlung ist noch nicht eingebaut: bis 30.06.2027 ist alles kostenlos nutzbar. */
(function () {
  var P = {
    plans: { 'BASIC +': { m: 3.99, y: 39.90 }, 'ADVANCED': { m: 6.99, y: 67.10 } },
    minTeams: 2,  // ein Verein braucht mindestens 2 Teams, vorher keine Grundgebühr
    freeFrom: 10,  // ab dem 10. Team: keine Grundgebühr
    verein: { base: 5.99, baseY: 59.90, teamBasicPlus: 3.00, teamAdvanced: 6.00, highlights: 4 },
    tiers: [[20, 40], [15, 30], [10, 20], [5, 10], [1, 0]]  // ab Teams gesamt -> Rabatt %
  };
  window.AC_PRICING = P;
  var yearly = true, cfg = { bp: 5, adv: 0, qt: 'bp' }, built = false, box = null, toggle = null;

  function eur(n) { return n.toFixed(2).replace('.', ',') + ' €'; }
  function pct(a, b) { return Math.round((a - b) / a * 100); }
  function disc(n) { for (var i = 0; i < P.tiers.length; i++) if (n >= P.tiers[i][0]) return P.tiers[i][1]; return 0; }
  function nextTier(n) { for (var i = P.tiers.length - 1; i >= 0; i--) if (P.tiers[i][0] > n && P.tiers[i][1] > disc(n)) return P.tiers[i]; return null; }
  function round2(x) { return Math.round(x * 100) / 100; }

  function priceHtml(key) {
    var d = P.plans[key]; if (!d) return '';
    var full = round2(d.m * 12), save = round2(full - d.y), p = pct(full, d.y);
    if (yearly) return '<div class="pr-pre">voraussichtlich</div><div class="pr-big">~' + eur(d.y) + '<small> / Jahr</small></div><div class="pr-note">entspricht ' + eur(d.y / 12) + ' im Monat</div>' +
      '<div class="pr-save"><b>' + p + ' % günstiger</b> · du sparst ' + eur(save) + ' gegenüber Monatszahlung (' + eur(full) + ')</div>';
    return '<div class="pr-pre">voraussichtlich</div><div class="pr-big">~' + eur(d.m) + '<small> / Monat</small></div><div class="pr-note">monatlich kündbar</div>' +
      '<div class="pr-save pr-hint">Jährlich zahlen: ' + eur(d.y) + ' · <b>' + p + ' % günstiger</b>, du sparst ' + eur(save) + '</div>';
  }
  function veinCardHtml() {
    var v = P.verein, base = yearly ? v.baseY : v.base;
    return '<div class="pr-pre">voraussichtlich</div><div class="pr-big">ab ~' + eur(base) + '<small> / ' + (yearly ? 'Jahr' : 'Monat') + '</small></div>' +
      '<div class="pr-note">Grundgebühr (ab ' + P.minTeams + ' Teams), dazu Teams ab ' + eur(v.teamBasicPlus) + ' im Monat · Basic +: 1 Trainerzugang, Advanced: 2 pro Team</div>' +
      '<div class="pr-save"><b>Bis zu 40 % Staffelrabatt</b>' + (yearly ? ' · 2 Monate gratis bei Jahreszahlung' : '') + ' · unten selbst zusammenstellen</div>';
  }
  function decorate() {
    var cards = document.querySelectorAll('#agVar .ag-sc');
    cards.forEach(function (c) {
      var name = (c.querySelector('.ag-name') || {}).textContent || '';
      var key = c.getAttribute('data-plan') || name.trim().toUpperCase(); // data-plan: sprachunabhaengig (Verein heisst im Englischen Club)
      var slot = c.querySelector('.pr-slot');
      if (!slot) {
        var anchor = c.querySelector('.offer-badge') || c.querySelector('.ag-sub');
        if (!anchor || (key !== 'BASIC +' && key !== 'ADVANCED' && key !== 'VEREIN')) return;
        slot = document.createElement('div'); slot.className = 'pr-slot';
        anchor.parentNode.insertBefore(slot, anchor.nextSibling);
      }
      slot.innerHTML = key === 'VEREIN' ? veinCardHtml() : priceHtml(key);
      if (key === 'VEREIN' && !c.querySelector('.pr-ribbon')) {
        var rb = document.createElement('div'); rb.className = 'pr-ribbon-box';
        rb.innerHTML = '<div class="pr-ribbon"><span>Ab ' + P.freeFrom + ' Teams</span><small>keine Grundgebühr</small></div>';
        c.appendChild(rb);
      }
      if (key === 'VEREIN' && !c.querySelector('.pr-more-btn')) {
        var lis = c.querySelectorAll('.ag-list li');
        if (lis.length > P.verein.highlights) {
          for (var i = P.verein.highlights; i < lis.length; i++) lis[i].classList.add('pr-more');
          var mb = document.createElement('button'); mb.type = 'button'; mb.className = 'ag-link pr-more-btn';
          mb.textContent = 'Vollständige Liste anzeigen ▾';
          c.querySelector('.ag-list').insertAdjacentElement('afterend', mb);
          mb.addEventListener('click', function (e) {
            e.stopPropagation();
            var open = c.classList.toggle('pr-open');
            mb.textContent = open ? 'Liste einklappen ▴' : 'Vollständige Liste anzeigen ▾';
            window.dispatchEvent(new Event('resize'));
          });
        }
        var cta = c.querySelector('.ag-ctas');
        if (cta && !cta.querySelector('.pr-down')) {
          var dn = document.createElement('button'); dn.type = 'button'; dn.className = 'ag-link pr-down';
          dn.textContent = 'So legst du einen Verein an ↓';
          dn.addEventListener('click', function (e) { e.stopPropagation(); var t = document.getElementById('prClubCta'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
          cta.appendChild(dn);
        }
      }
    });
  }
  function quote(nBp, nAdv) {
    var v = P.verein, n = nBp + nAdv, d = disc(n), baseList = n >= P.minTeams ? v.base : 0, base = (n >= P.minTeams && n < P.freeFrom) ? v.base : 0;
    var list = round2(nBp * v.teamBasicPlus + nAdv * v.teamAdvanced), after = round2(list * (100 - d) / 100);
    var monthly = round2(base + after);
    return { base: base, n: n, d: d, bp: nBp, adv: nAdv, list: list, after: after, monthly: monthly,
      yearTotal: round2(10 * monthly),  // Jahr = 10 Monate zahlen
      fullMonth12: round2(12 * (baseList + list)) };  // Monatszahlung ohne Staffel, 12 Monate
  }
  P.quote = quote; P.eur = eur;
  function calc() { return quote(cfg.bp, cfg.adv); }
  function stepper(id, label, val) {
    var minDis = (cfg.bp + cfg.adv <= P.minTeams || val <= 0) ? ' disabled' : '';
    return '<div class="pr-row"><span>' + label + '</span><span class="pr-step"><button type="button" data-k="' + id + '" data-st="-1" aria-label="weniger"' + minDis + '>−</button><b>' + val + '</b><button type="button" data-k="' + id + '" data-st="1" aria-label="mehr">+</button></span></div>';
  }
  function renderCfg() {
    if (!box) return;
    var v = P.verein, c = calc(), nt = nextTier(c.n);
    var h = '<div class="pr-cfg-h">Verein zusammenstellen</div><div class="pr-pre">alle Preise geplant (voraussichtlich), Änderungen vorbehalten</div>' +
      '<div class="pr-cfg-sub">Grundgebühr plus die Teams, die du brauchst. Je mehr Teams, desto günstiger wird jedes einzelne. Ein Verein besteht aus mindestens ' + P.minTeams + ' Teams (z. B. 1 × Basic + und 1 × Advanced).</div>' +
      stepper('bp', 'Teams mit Basic + <i>(' + eur(v.teamBasicPlus) + ' je Team/Monat, 1 Trainerzugang)</i>', cfg.bp) +
      stepper('adv', 'Teams mit Advanced <i>(' + eur(v.teamAdvanced) + ' je Team/Monat, 2 Trainerzugänge)</i>', cfg.adv) +
      '<div class="pr-quick"><span>Schnellwahl für</span><button type="button" data-qt="bp" aria-pressed="' + (cfg.qt === 'bp') + '">Basic +</button><button type="button" data-qt="adv" aria-pressed="' + (cfg.qt === 'adv') + '">Advanced</button><span class="pr-sp"></span>' + [2, 5, 10, 15, 20].map(function (n) { return '<button type="button" data-q="' + n + '">' + n + ' Teams</button>'; }).join('') + '</div>' +
      '<div class="pr-sum">' +
      (c.base ? '<div><span>Grundgebühr</span><span>' + eur(c.base) + '</span></div>' : (c.n < P.minTeams ? '<div><span>Grundgebühr (erst ab ' + P.minTeams + ' Teams)</span><span>' + eur(0) + '</span></div>' : '<div class="pr-good"><span>Grundgebühr entfällt (ab ' + P.freeFrom + ' Teams)</span><span>− ' + eur(v.base) + '</span></div>')) +
      '<div><span>Teams (' + c.n + ')</span><span>' + eur(c.list) + '</span></div>' +
      (c.d ? '<div class="pr-good"><span>Staffelrabatt ' + c.d + ' %</span><span>− ' + eur(round2(c.list - c.after)) + '</span></div>' : '') +
      '<div class="pr-tot"><span>Pro Monat</span><span>' + eur(c.monthly) + '</span></div>' +
      (yearly ? '<div class="pr-tot"><span>Bei Jahreszahlung (10 Monate zahlen)</span><span>' + eur(c.yearTotal) + ' / Jahr</span></div>' : '') +
      '</div>';
    var listAll = round2(12 * (v.base + c.list));
    var base12 = yearly ? c.yearTotal : round2(c.monthly * 12);
    h += '<div class="pr-save pr-big-save"><b>' + pct(listAll, base12) + ' % günstiger</b> · du sparst ' + eur(round2(listAll - base12)) +
      ' im Jahr (' + (c.d ? 'Staffel ' + c.d + ' %' : 'ohne Staffel') + (yearly ? ' + Jahreszahlung' : '') + ')</div>';
    if (!yearly) h += '<div class="pr-hint">Mit Jahreszahlung sparst du noch mehr: ' + eur(c.yearTotal) + ' statt ' + eur(round2(c.monthly * 12)) + ' (' + pct(round2(c.monthly * 12), c.yearTotal) + ' % günstiger).</div>';
    if (c.n < P.minTeams) h += '<div class="pr-hint">Ein Verein braucht mindestens ' + P.minTeams + ' Teams, vorher wird keine Grundgebühr erhoben.</div>';
    if (c.n >= P.minTeams && c.n < P.freeFrom) h += '<div class="pr-hint">Ab ' + P.freeFrom + ' Teams entfällt die Grundgebühr (' + eur(v.base) + ' im Monat).</div>';
    if (nt) h += '<div class="pr-hint">Noch ' + (nt[0] - c.n) + ' Team' + (nt[0] - c.n > 1 ? 's' : '') + ' bis ' + nt[1] + ' % Rabatt.</div>';
    h += '<button type="button" class="ag-cta hero" data-club="1">Verein anlegen</button>';
    box.innerHTML = h;
  }
  function renderToggle() {
    if (!toggle) return;
    var y = yearly;
    toggle.innerHTML = '<div class="pr-plan">Alle Preise sind geplant und voraussichtlich. Änderungen vorbehalten, bis 30.06.2027 ist alles kostenlos.</div><button type="button" data-m="m" aria-pressed="' + !y + '">Monatlich</button><button type="button" data-m="y" aria-pressed="' + y + '">Jährlich <i>2 Monate gratis</i></button>';
  }
  function refresh() { renderToggle(); decorate(); renderCfg(); setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 50); }
  function build() {
    var root = document.getElementById('agVar'); if (!root || built) return;
    var stage = root.querySelector('.ag-stage'); if (!stage || !stage.querySelector('.ag-sc')) return;
    built = true;
    toggle = document.createElement('div'); toggle.className = 'pr-toggle';
    root.insertBefore(toggle, stage);
    box = document.createElement('div'); box.className = 'pr-cfg'; box.id = 'prCfg';
    root.appendChild(box);
    var cs = document.createElement('div'); cs.className = 'pr-club-cta'; cs.id = 'prClubCta';
    cs.innerHTML = '<div class="pr-cc-h">Verein anlegen – so geht\'s</div>' +
      '<ol class="pr-cc-steps"><li><b>1</b><span>Konto mit <strong>Basic +</strong> oder höher (bis 30.06.2027 kostenlos)</span></li>' +
      '<li><b>2</b><span><strong>Verein anlegen</strong>: Name und Sportarten wählen, du wirst Vereinsadmin</span></li>' +
      '<li><b>3</b><span><strong>Mannschaften buchen</strong>, Trainer:innen per Link einladen (Basic +: 1 Zugang, Advanced: 2), Platzbelegung einrichten. Die Kosten siehst du jederzeit im Vereinsbereich.</span></li></ol>' +
      '<button type="button" class="ag-cta hero" data-club="1">Jetzt Verein anlegen</button>';
    root.appendChild(cs);
    cs.addEventListener('click', function (e) { e.stopPropagation(); if (e.target.closest('[data-club]') && typeof offerClubAction === 'function') offerClubAction(true); });
    toggle.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; yearly = b.dataset.m === 'y'; refresh(); });
    box.addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.k) {
        var nv = Math.max(0, Math.min(99, cfg[b.dataset.k] + +b.dataset.st)), other = b.dataset.k === 'bp' ? cfg.adv : cfg.bp;
        if (nv + other >= P.minTeams) cfg[b.dataset.k] = nv;  // ein Verein besteht aus mindestens 2 Teams
      }
      else if (b.dataset.qt) cfg.qt = b.dataset.qt;
      else if (b.dataset.q) { cfg.bp = 0; cfg.adv = 0; cfg[cfg.qt] = +b.dataset.q; }
      else if (b.dataset.club) { if (typeof offerClubAction === 'function') offerClubAction(true); return; }
      renderCfg();
    });
    refresh();
  }
  document.addEventListener('agcards', function () { if (built) refresh(); }); // Karten wurden nach Sprachwechsel neu gefuellt
  var wasActive = false;
  setInterval(function () {
    if (!built) build();
    var pg = document.getElementById('page-angebote'), act = !!(pg && pg.classList.contains('active'));
    if (act && !wasActive) setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 150);  // Kartenhöhe neu messen
    wasActive = act;
  }, 400);
})();
