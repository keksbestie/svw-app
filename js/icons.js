/* Ersetzt Emojis durch schlichte Linien-Icons.
   - Emoji mit Text daneben ("📋 Plan") wird einfach entfernt.
   - Emoji allein (Knopf, Kachel) wird zu einem Linien-Icon.
   - In Texten ohne HTML (Titel, Hinweise, Auswahlfelder) wird es entfernt. */
(function () {
  var P = {
    list: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c1-3.5 3.5-5 7-5s6 1.5 7 5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .7 3.5 2.2 4 5"/>',
    coach: '<circle cx="12" cy="7" r="3.5"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6M9 15l3 3 3-3"/>',
    swap: '<path d="M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4"/>',
    pencil: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
    book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
    home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
    warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/>',
    trophy: '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4v2a4 4 0 0 0 4 4M16 6h4v2a4 4 0 0 1-4 4M12 14v4M8 21h8M10 18h4"/>',
    cup: '<path d="M5 8h11v6a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5zM16 10h2a2.5 2.5 0 0 1 0 5h-2M8 3v2M12 3v2"/>',
    stadium: '<path d="M3 18V9l9-5 9 5v9z"/><path d="M3 13h18M9 18v-5M15 18v-5"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 7 9-7"/>',
    img: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
    phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17v.5"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
    arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M12 8l3.5 2.5-1.3 4h-4.4l-1.3-4zM12 8V3M15.5 10.5L20 9M14.2 14.5l2.8 3.5M9.8 14.5L7 18M8.5 10.5L4 9"/>',
    vball: '<circle cx="12" cy="12" r="9"/><path d="M12 3c-1 5 1 10 7 12M3.5 14c6 0 9-3 10-8.5M7 19.5c1-4 4-7 9.500-8"/>',
    tball: '<circle cx="12" cy="12" r="9"/><path d="M5.5 5.5c4 3 4 10 0 13M18.500 5.500c-4 3-4 10 0 13"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    cards: '<rect x="4" y="6" width="11" height="15" rx="2"/><path d="M9 3h8a3 3 0 0 1 3 3v11"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.500 8.500l-2 5-5 2 2-5z"/>',
    dot: '<circle cx="12" cy="12" r="5"/>',
    bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
    pin: '<path d="M12 21s7-6.500 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12z"/><circle cx="12" cy="9" r="2.500"/>',
    box: '<rect x="4" y="4" width="16" height="16" rx="2"/>',
    check: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 12l3 3 5-6"/>',
    download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
    send: '<path d="M21 3L3 11l7 3 3 7z"/>',
    cart: '<path d="M3 4h3l2.500 11h10l2-8H7"/><circle cx="10" cy="19" r="1.500"/><circle cx="17" cy="19" r="1.500"/>',
    camera: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7l1.500-3h5L16 7"/><circle cx="12" cy="13.500" r="3.500"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.500 0 2-1 1.500-2s0-2.500 1.500-2.500H17a4 4 0 0 0 4-4C21 6 17 3 12 3z"/><circle cx="8" cy="11" r="1"/><circle cx="12" cy="7.500" r="1"/><circle cx="16" cy="11" r="1"/>',
    hourglass: '<path d="M6 3h12M6 21h12M7 3c0 6 5 6 5 9s-5 3-5 9M17 3c0 6-5 6-5 9s5 3 5 9"/>',
    bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>',
    goal: '<path d="M3 18V7h18v11M3 7l2.500 11M21 7l-2.500 11M8 7l1 11M16 7l-1 11"/>'
  };
  var MAP = {
    '📋': 'list', '📝': 'list', '📄': 'doc', '📅': 'cal', '🗓': 'cal', '👤': 'user', '👥': 'users', '🧑': 'user',
    '🧑‍🏫': 'coach', '🏫': 'coach', '✏': 'pencil', '🔀': 'swap', '🗑': 'trash', '🔒': 'lock', '🔐': 'lock', '🔑': 'key', '🔍': 'search', '🔎': 'search', '🌐': 'globe', '🃏': 'cards', '🧭': 'compass',
    '📚': 'book', '📖': 'book', '🏠': 'home', '⏱': 'clock', '⏰': 'clock', '⏳': 'hourglass', '💾': 'save', '⚠': 'warn',
    '⭐': 'star', '🏷': 'tag', '💬': 'chat', '⚙': 'gear', '🌙': 'moon', '☀': 'sun', '🏆': 'trophy', '🏅': 'trophy',
    '☕': 'cup', '🏟': 'stadium', '🏗': 'stadium', '🎯': 'target', '📬': 'mail', '🖼': 'img', '📲': 'phone', '📱': 'phone',
    '❓': 'help', '➜': 'arrow', '⚽': 'ball', '🏐': 'vball', '🎾': 'tball', '🏀': 'bball', '🤾': 'hball', '🟠': 'dot', '🟡': 'dot', '🔵': 'dot', '🔴': 'dot',
    '🟢': 'dot', '⚪': 'dot', '⚡': 'bolt', '📌': 'pin', '📤': 'send', '⬇': 'download', '☐': 'box', '☑': 'check',
    '🛒': 'cart', '📷': 'camera', '🎨': 'palette', '🥅': 'goal', '🏢': 'stadium', '👁': 'user', '🔔': 'bell'
  };
  /* Zeichen zuerst einlesen (längste zuerst, damit 🧑‍🏫 vor 🧑 greift) */
  var keys = Object.keys(MAP).sort(function (a, b) { return b.length - a.length; });
  var VS = '️?';
  var EM = '(?:' + keys.map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')' + VS;
  var RE = new RegExp(EM, 'g');
  /* bleibt stehen: Sterne, Menü-Zeichen, Haken, Kreuz (Bedienzeichen, keine Emojis) */
  var RE_ANY = /(?![\u2605\u2606\u2630\u26F6\u2713-\u2717])[\u{1F300}-\u{1FAFF}\u2600-\u26FF\u2700-\u27BF\u2B05-\u2B07\u2B50\u23F0-\u23F3\u231B]\uFE0F?/gu;
  var RE_LEAD = new RegExp('^\\s*(?:' + EM + '\\s*)+$');
  var BALLS = { ball: 'fussball', vball: 'volleyball', tball: 'tennis', bball: 'basketball', hball: 'handball' };
  function svg(name) {
    if (BALLS[name]) return '<img class="ic ic-ball" src="icons/sport-' + BALLS[name] + '-w.png" alt="" width="24" height="24">';
    return '<svg class="ic" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || P.dot) + '</svg>';
  }
  function key(s) { return s.replace(/️/g, ''); }
  function clean(node) {
    var t = node.nodeValue;
    if (!t || !RE_ANY.test(t)) { RE_ANY.lastIndex = 0; return; }
    RE_ANY.lastIndex = 0;
    var p = node.parentNode;
    if (!p || /^(SCRIPT|STYLE|TEXTAREA|OPTION|TITLE)$/.test(p.nodeName)) { if (p && p.nodeName === 'OPTION') node.nodeValue = t.replace(RE_ANY, '').replace(/^\s+/, ''); return; }
    var alone = t.replace(RE_ANY, '').replace(/[\s\u200d]/g, '') === '';
    if (alone) {
      var holder = document.createElement('span');
      holder.className = 'ic-wrap';
      holder.innerHTML = t.replace(RE, function (m) { return svg(MAP[key(m)]); }).replace(RE_ANY, '');
      node.parentNode.replaceChild(holder, node);
    } else {
      node.nodeValue = t.replace(RE_ANY, '').replace(/‍/g, '').replace(/^\s+(?=\S)/, function (s) { return s; }).replace(/ {2,}/g, ' ').replace(/^ /, function () { return t.charAt(0) === ' ' || t.charAt(0) === '\n' ? ' ' : ''; });
    }
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { clean(root); return; }
    if (root.nodeType !== 1) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var list = [], n;
    while ((n = w.nextNode())) list.push(n);
    list.forEach(clean);
    var attrs = root.querySelectorAll ? root.querySelectorAll('[title],[placeholder],[aria-label]') : [];
    for (var i = 0; i < attrs.length; i++) ['title', 'placeholder', 'aria-label'].forEach(function (a) {
      var v = attrs[i].getAttribute(a);
      if (v && RE_ANY.test(v)) { attrs[i].setAttribute(a, v.replace(RE_ANY, '').replace(/\s{2,}/g, ' ').trim()); }
      RE_ANY.lastIndex = 0;
    });
  }
  var style = document.createElement('style');
  style.textContent = '.ic{display:inline-block;width:1.3em;height:1.3em;vertical-align:-.28em;flex-shrink:0}.ic-wrap{display:inline-flex;align-items:center;justify-content:center;line-height:1}.ic-wrap>.ic{min-width:20px;min-height:20px}button>.ic-wrap>.ic,.bnav-icon .ic{min-width:22px;min-height:22px}.ic-ball{object-fit:contain}html[data-theme="light"] .ic-ball{filter:invert(1)}.gs-ico{opacity:1!important}.gs-ico .ic-ball{min-width:22px;min-height:22px}';
  document.head.appendChild(style);
  var busy = false;
  var mo = new MutationObserver(function (muts) {
    if (busy) return;
    busy = true;
    try {
      muts.forEach(function (m) {
        if (m.type === 'characterData') walk(m.target);
        else m.addedNodes.forEach(function (n) { walk(n); });
      });
    } finally { busy = false; }
  });
  function start() {
    walk(document.body);
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.acIconsClean = function (s) { return String(s == null ? '' : s).replace(RE_ANY, '').replace(/‍/g, '').replace(/\s{2,}/g, ' ').trim(); };
})();
