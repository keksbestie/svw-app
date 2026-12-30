/* Bücherregal: Regal.render(el, bücher, optionen)
   bücher: [{id, title, meta, text, rows:[[label,wert]], kind}] – optionen: {kind:'Plan'|'Block', empty:{art,title,text}, actions:[{label,cls,fn(buch)}]} */
(function () {
  var COL = ['#3d8f75', '#566f9e', '#7b66a3', '#a35d78', '#a8844a', '#3f8794'];
  function h(s) { var n = 0; s = String(s); for (var i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0; return n; }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function dims(b) { var n = Math.imul(h(b.id || b.title) ^ 0x9e3779b9, 2654435761) >>> 0; return { w: 30 + n % 30, h: 118 + (n >>> 4) % 34, k: (n >>> 9) % 6, tilt: (n >>> 13) % 11 === 0 ? ((n >>> 17) % 2 ? 4 : -3.5) : 0 }; }
  function shelves(books, o, inner) {
    var rows = [[]], w = 0;
    books.forEach(function (b) {
      var need = (b.__new ? 40 : dims(b).w) + 5;
      if (w + need > inner && rows[rows.length - 1].length) { rows.push([]); w = 0; }
      rows[rows.length - 1].push(b); w += need;
    });
    return rows.map(function (r) {
      return '<div class="rg-shelf">' + r.map(function (b) {
        if (b.__new) return '<button type="button" class="rg-book rg-new" data-new="' + esc(b.sec) + '" aria-label="' + esc((o.newLabel || 'New') + ' · ' + (b.secName || b.sec)) + '" title="' + esc(o.newLabel || 'New') + '"><span class="p">+</span></button>';
        var d = dims(b);
        return '<button type="button" class="rg-book" data-id="' + esc(b.id) + '" data-k="' + d.k + '" style="--w:' + d.w + 'px;--h:' + d.h + 'px;--tilt:' + d.tilt + 'deg' + (d.tilt ? ';margin-left:' + Math.abs(d.tilt) * 2 + 'px;margin-right:' + Math.abs(d.tilt) * 2 + 'px;transform-origin:' + (d.tilt > 0 ? '100%' : '0') + ' 100%' : '') + '" title="' + esc(b.title) + '" aria-label="' + esc(o.kind + ': ' + b.title) + '"><i class="x1"></i><i class="x2"></i><span class="t">' + esc(b.title) + '</span></button>';
      }).join('') + '</div>';
    }).join('');
  }
  function layout(el, secs, o) {
    var cols = o.style === 's6' && secs.length > 1 ? Math.max(1, Math.floor((el.clientWidth - 12) / 448)) : 1;
    el.style.setProperty('--cols', cols);
    var inner = (el.clientWidth - 48 - (cols - 1) * 28) / cols, html = '';
    secs.forEach(function (s) {
      var list = s.books.concat([{ __new: 1, sec: s.key || s.name, secName: s.name }]);
      html += '<section class="rg-sec' + (s.books.length ? '' : ' rg-sec-empty') + '">' + (s.name ? '<h4 class="rg-lab">' + esc(s.name) + '<small>' + s.books.length + '</small></h4>' : '') + shelves(list, o, inner) + '</section>';
    });
    el.innerHTML = html;
  }
  function open(el, books, o, btn) {
    var b = books.filter(function (x) { return String(x.id) === btn.dataset.id; })[0]; if (!b) return;
    btn.blur();
    var d = dims(b);
    btn.classList.add('out');
    var ov = document.createElement('div'); ov.className = 'rg-ov ' + (el.dataset.rgs || ''); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', b.title);
    var rows = (b.rows || []).map(function (r) { return '<li><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></li>'; }).join('');
    var acts = (o.actions || []).map(function (a, i) { return '<button type="button" class="' + (a.cls || '') + '" data-i="' + i + '">' + esc(a.label) + '</button>'; }).join('');
    ov.innerHTML = '<div class="rg-card" data-k="' + d.k + '"><button type="button" class="rg-x" aria-label="' + esc(o.closeLabel || 'Close') + '">×</button><div class="k">' + esc(o.kind) + '</div><h3>' + esc(b.title) + '</h3><div class="m">' + esc(b.meta || '') + '</div>' + (b.text ? '<p>' + esc(b.text) + '</p>' : '') + (rows ? '<ul>' + rows + '</ul>' : '') + '<div class="rg-act">' + acts + '</div></div>';
    document.body.appendChild(ov);
    requestAnimationFrame(function () { requestAnimationFrame(function () { ov.classList.add('on'); }); });
    function close() { ov.classList.remove('on'); btn.classList.remove('out'); document.removeEventListener('keydown', key); setTimeout(function () { ov.remove(); btn.focus(); }, 320); }
    function key(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', key);
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('.rg-x')) return close();
      var a = e.target.closest('[data-i]'); if (a) { var act = o.actions[+a.dataset.i]; close(); if (act && act.fn) act.fn(b); }
    });
    ov.querySelector('.rg-act button, .rg-x').focus();
  }
  window.Regal = {
    render: function (el, secs, o) {
      var books = []; secs.forEach(function (s) { books = books.concat(s.books); });
      o = o || {}; el.classList.add('rg'); el.dataset.rgs = o.style || 's1';
      var ro = el._rgRO; if (ro) ro.disconnect();
      function go() { layout(el, secs, o); }
      go();
      el.onclick = function (e) { var n = e.target.closest('.rg-new'); if (n) return o.onNew && o.onNew(n.dataset.new); var b = e.target.closest('.rg-book'); if (!b) return; if (o.onOpen) { var bk = books.filter(function (x) { return String(x.id) === b.dataset.id; })[0]; if (bk) o.onOpen(bk); return; } open(el, books, o, b); };
      if (window.ResizeObserver) { var last = el.clientWidth; el._rgRO = new ResizeObserver(function () { if (Math.abs(el.clientWidth - last) > 8) { last = el.clientWidth; go(); } }); el._rgRO.observe(el); }
    }
  };
})();
