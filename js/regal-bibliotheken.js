/* Bibliotheken als Bücherregal: Fächer (Schwerpunkte), Bücher = Pläne bzw. Blöcke, leeres Buch am Ende jedes Fachs.
   Das Fach steht bei Plänen in submitted_plans.fach (optional), bei Blöcken im gespeicherten Eintrag (blk.fach).
   Fehlt die Spalte oder das Feld, landet alles im Fach „Sonstiges“ – nichts geht kaputt. */
(function () {
  var T = function (k, de) { return typeof i18nText === 'function' ? i18nText(k, de) : de; };
  // Erst ab so vielen Einträgen (pro Bibliothek und Sportart) erscheinen die Fächer; darunter gibt es ein einziges Regal.
  var FACH_SCHWELLE = 12;
  window.FACH_SCHWELLE = FACH_SCHWELLE;
  var BASE = ['vorbereitung', 'technik', 'taktik', 'schnelligkeit', 'kraft', 'reha'];
  var EXTRA = { handball: ['wurf', 'abwehr'], basketball: ['wurf', 'abwehr'], volleyball: ['angriff', 'abwehr'], tennis: ['aufschlag'] };
  var DE = { vorbereitung: 'Vorbereitung', technik: 'Technik', taktik: 'Taktik', schnelligkeit: 'Schnelligkeit', kraft: 'Kraft und Athletik', reha: 'Reha und Regeneration',
    wurf: 'Wurf und Abschluss', abwehr: 'Abwehr und Verteidigung', angriff: 'Angriff und Spielaufbau', aufschlag: 'Aufschlag und Return', sonstiges: 'Sonstiges' };
  function sportId() { return (typeof _curSportId === 'function' && _curSportId()) || 'fussball'; }
  function keys(sport) { var e = EXTRA[sport] || []; return BASE.slice(0, 2).concat(e, BASE.slice(2)); }
  function label(k) { return T('fach.' + k, DE[k] || k); }
  function norm(k, sport) { return keys(sport).indexOf(k) >= 0 ? k : 'sonstiges'; }
  function sections(items, sport, getFach) {
    var ks = keys(sport), map = {}; ks.concat('sonstiges').forEach(function (k) { map[k] = []; });
    items.forEach(function (it) { map[norm(getFach(it), sport)].push(it); });
    var out = ks.map(function (k) { return { key: k, name: label(k), books: map[k] }; });
    if (map.sonstiges.length) out.push({ key: 'sonstiges', name: label('sonstiges'), books: map.sonstiges });
    return out;
  }
  function chips(sport, sel) {
    return keys(sport).concat('sonstiges').map(function (k) { return '<button type="button" class="rg-chip" data-f="' + k + '" aria-pressed="' + (k === sel) + '">' + esc(label(k)) + '</button>'; }).join('');
  }
  // Fach-Auswahl als kleines Fenster; liefert Promise mit dem Schlüssel oder null bei Abbruch
  window.pickFach = function (o) {
    return new Promise(function (resolve) {
      var sport = o.sport || sportId(), sel = norm(o.preselect || '', sport);
      var ov = document.createElement('div'); ov.className = 'rg-ov s6'; ov.style.zIndex = 9999; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
      ov.innerHTML = '<div class="rg-card" data-k="0"><div class="k">' + esc(T('regal.fach', 'Fach')) + '</div><h3>' + esc(o.title) + '</h3>' + (o.text ? '<p>' + esc(o.text) + '</p>' : '') +
        '<div class="rg-chips">' + chips(sport, sel) + '</div><div class="rg-act"><button type="button" class="pri" data-ok>' + esc(o.okLabel || T('regal.ok', 'OK')) + '</button><button type="button" data-no>' + esc(T('regal.abbrechen', 'Abbrechen')) + '</button></div></div>';
      document.body.appendChild(ov);
      requestAnimationFrame(function () { requestAnimationFrame(function () { ov.classList.add('on'); }); });
      function done(v) { document.removeEventListener('keydown', key); ov.classList.remove('on'); setTimeout(function () { ov.remove(); }, 300); resolve(v); }
      function key(e) { if (e.key === 'Escape') done(null); }
      document.addEventListener('keydown', key);
      ov.addEventListener('click', function (e) {
        if (e.target === ov || e.target.closest('[data-no]')) return done(null);
        var c = e.target.closest('[data-f]'); if (c) { sel = c.dataset.f; ov.querySelectorAll('[data-f]').forEach(function (x) { x.setAttribute('aria-pressed', x === c); }); return; }
        if (e.target.closest('[data-ok]')) done(sel);
      });
      var f = ov.querySelector('[data-ok]'); if (f) f.focus();
    });
  };
  window.fachAktiv = function (kind) {
    var n = 0;
    if (kind === 'plan') n = (typeof _ltpPublicPlans !== 'undefined' && _ltpPublicPlans) ? _ltpPublicPlans.length : 0;
    else n = (blockLibrary || []).filter(function (b) { return _blockSport(b) === sportId(); }).length;
    return n >= FACH_SCHWELLE;
  };
  window.fachOptionsHtml = function (sport, sel) { sel = sel || 'sonstiges'; return keys(sport || sportId()).concat('sonstiges').map(function (k) { return '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + esc(label(k)) + '</option>'; }).join(''); };
  window.fachLabel = label;

  // ── Trainingsplan-Bibliothek (öffentliche, freigegebene Pläne) ──
  window.renderPlanShelf = function (plans, el) {
    var sport = sportId();
    var items = plans.map(function (p) { return { id: p.id, title: p.name || 'Plan', fach: p.fach }; });
    var secs = items.length >= FACH_SCHWELLE ? sections(items, sport, function (x) { return x.fach; }) : [{ key: '', name: '', books: items }];
    Regal.render(el, secs, { style: 's6', kind: T('regal.plan', 'Plan'),
      newLabel: T('regal.neu_plan', 'Neuen Plan erstellen'), closeLabel: T('regal.schliessen', 'Schließen'),
      onOpen: function (b) { if (typeof openLtpPlanPreview === 'function') openLtpPlanPreview(String(b.id)); },
      onNew: function (k) {
        window._newPlanFach = k;
        if (typeof goPage === 'function') goPage('planner');
        showToast(k ? T('regal.hint_plan', 'Plan zusammenstellen, speichern und einreichen. Das Fach „{}“ ist vorgewählt.').replace('{}', label(k)) : T('regal.hint_plan_ohne', 'Plan zusammenstellen, speichern und einreichen.'));
      } });
  };

  // ── Block-Bibliothek (eigene gespeicherte Blöcke) ──
  window.renderBlockShelf = function (el) {
    var sport = sportId();
    var items = [];
    (blockLibrary || []).forEach(function (b, i) { if (_blockSport(b) === sport) items.push({ id: 'b' + i, idx: i, blk: b, title: b.name || 'Block', fach: b.fach }); });
    var grouped = items.length >= FACH_SCHWELLE;
    var secs = grouped ? sections(items, sport, function (x) { return x.fach; }) : [{ key: '', name: '', books: items }];
    secs.forEach(function (s) {
      s.books = s.books.map(function (x) {
        var b = x.blk, w = (b.weeks && b.weeks.length) || 0;
        return { id: x.id, title: x.title, idx: x.idx,
          meta: w + ' ' + T('regal.wochen', 'Wochen') + ' · ' + T('regal.gespeichert', 'Gespeichert') + ' ' + (b.savedAt || b.createdAt || ''),
          text: b.notes || '', rows: grouped ? [[T('regal.fach', 'Fach'), label(norm(b.fach, sport))]] : [] };
      });
    });
    var actions = [{ label: T('regal.laden', 'Laden'), cls: 'pri', fn: function (b) { loadBlockFromLib(b.idx); } }];
    if (grouped) actions.push({ label: T('regal.fach_wechseln', 'Fach wechseln'), fn: function (b) { changeBlockFach(b.idx); } });
    actions.push({ label: T('regal.loeschen', 'Löschen'), cls: 'del', fn: function (b) { deleteBlockLib(b.idx); } });
    Regal.render(el, secs, { style: 's6', kind: T('regal.block', 'Block'), actions: actions,
      newLabel: T('regal.neu_block', 'Neuen Block erstellen'), closeLabel: T('regal.schliessen', 'Schließen'),
      onNew: function (k) {
        window._newBlockFach = k;
        if (typeof switchLtpTab === 'function') switchLtpTab(0);
        if (typeof openNewBlockWizard === 'function') openNewBlockWizard();
        showToast(k ? T('regal.hint_block', 'Block anlegen und mit „Bibliothek“ speichern. Das Fach „{}“ ist vorgewählt.').replace('{}', label(k)) : T('regal.hint_block_ohne', 'Block anlegen und mit „Bibliothek“ speichern.'));
      } });
  };
  window.changeBlockFach = async function (idx) {
    var b = blockLibrary[idx]; if (!b) return;
    var k = await pickFach({ sport: _blockSport(b), preselect: b.fach, title: T('regal.fach_waehlen', 'Fach wählen'), okLabel: T('regal.ok', 'OK') });
    if (k === null) return;
    b.fach = k; save();
    if (b._dbId && _supabase && currentUser) { try { await _supabase.from('block_library').update({ data: _libData(b) }).eq('id', b._dbId).eq('owner_id', currentUser.id); } catch (e) {} }
    showToast(T('regal.fach_geaendert', 'Fach geändert'));
    if (typeof renderLibrary === 'function') renderLibrary();
  };
})();
