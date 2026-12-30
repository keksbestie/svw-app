/* Bücherregal: Regal.render(el, bücher, optionen)
   bücher: [{id, title, meta, text, rows:[[label,wert]], kind}] – optionen: {kind:'Plan'|'Block', empty:{art,title,text}, actions:[{label,cls,fn(buch)}]} */
(function () {
  var COL = ['#2fd08f', '#4f8bff', '#a874ff', '#ff6a9a', '#e9a23b', '#27b5c9'];
  function h(s) { var n = 0; s = String(s); for (var i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0; return n; }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function dims(b) { var n = Math.imul(h(b.id || b.title) ^ 0x9e3779b9, 2654435761) >>> 0; return { w: 34 + n % 20, h: 128 + (n >>> 4) % 62, c: COL[(n >>> 9) % COL.length] }; }
  function layout(el, books, o, rowH) {
    var inner = el.clientWidth - 48, perRow = 0, w = 0, rows = [[]];
    books.forEach(function (b) {
      var d = dims(b), need = d.w + 5;
      if (w + need > inner && rows[rows.length - 1].length) { rows.push([]); w = 0; }
      rows[rows.length - 1].push(b); w += need;
    });
    var n = Math.max(3, rows.length + (books.length ? 1 : 0));
    var html = '';
    for (var r = 0; r < n; r++) {
      html += '<div class="rg-shelf">';
      (rows[r] || []).forEach(function (b) {
        var d = dims(b);
        html += '<button type="button" class="rg-book" data-id="' + esc(b.id) + '" style="--w:' + d.w + 'px;--h:' + d.h + 'px;--c:' + d.c + '" title="' + esc(b.title) + '" aria-label="' + esc(o.kind + ': ' + b.title) + '"><span class="t">' + esc(b.title) + '</span></button>';
      });
      html += '</div>';
    }
    if (!books.length && o.empty) html += '<div class="rg-empty">' + (window.emptyArt ? window.emptyArt(o.empty.art, o.empty.variant) : '') + '<h3>' + esc(o.empty.title) + '</h3><p>' + esc(o.empty.text) + '</p></div>';
    el.innerHTML = html;
  }
  function open(el, books, o, btn) {
    var b = books.filter(function (x) { return String(x.id) === btn.dataset.id; })[0]; if (!b) return;
    var d = dims(b);
    btn.classList.add('out');
    var ov = document.createElement('div'); ov.className = 'rg-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', b.title);
    var rows = (b.rows || []).map(function (r) { return '<li><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></li>'; }).join('');
    var acts = (o.actions || []).map(function (a, i) { return '<button type="button" class="' + (a.cls || '') + '" data-i="' + i + '">' + esc(a.label) + '</button>'; }).join('');
    ov.innerHTML = '<div class="rg-card" style="--c:' + d.c + '"><button type="button" class="rg-x" aria-label="Schließen">×</button><div class="k">' + esc(o.kind) + '</div><h3>' + esc(b.title) + '</h3><div class="m">' + esc(b.meta || '') + '</div>' + (b.text ? '<p>' + esc(b.text) + '</p>' : '') + (rows ? '<ul>' + rows + '</ul>' : '') + '<div class="rg-act">' + acts + '</div></div>';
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
    render: function (el, books, o) {
      o = o || {}; el.classList.add('rg');
      var ro = el._rgRO; if (ro) ro.disconnect();
      function go() { layout(el, books, o); }
      go();
      el.onclick = function (e) { var b = e.target.closest('.rg-book'); if (b) open(el, books, o, b); };
      if (window.ResizeObserver) { var last = el.clientWidth; el._rgRO = new ResizeObserver(function () { if (Math.abs(el.clientWidth - last) > 8) { last = el.clientWidth; go(); } }); el._rgRO.observe(el); }
    }
  };
})();
