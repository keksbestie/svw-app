// ══════════════════════════════════════════════════════════════════
// MODUL: i18n & THEME
// ══════════════════════════════════════════════════════════════════
// Enthält: Sprachumschaltung (DE/EN/ES), Hell-/Dunkel-Theme,
// Vereinsfarben-Anpassung, Tag-Cluster-Konfiguration für Filter.
// Abhängig von: keine anderen Module (kann zuerst geladen werden)
// ══════════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════════════════
// I18N – Internationalisierung (DE / EN / ES)
// ══════════════════════════════════════════════════════════════════
const TRANSLATIONS = {
  de: {
    nav_home:'Start', nav_catalog:'Katalog', nav_plan:'Planer', nav_longterm:'Blöcke',
    home_eyebrow:'Nachwuchs',
    home_title:'AssistCoach',
    home_sub:'Übungen planen, strukturieren und langfristig periodisieren – alles an einem Ort.',
    home_card_catalog:'Übungskatalog', home_card_catalog_desc:'Alle Übungen nach Abschnitt, Thema und Schwierigkeitsgrad durchsuchen und filtern.',
    home_card_plan:'Trainingsplan', home_card_plan_desc:'Einzelne Trainingseinheiten zusammenstellen, speichern und ausdrucken.',
    home_card_blocks:'Langzeitplanung', home_card_blocks_desc:'Mehrwöchige Trainingsblöcke erstellen, verwalten und in die Saison einbinden.',
    home_card_templates:'Vorlagen', home_card_templates_desc:'Fertige Trainings- und Periodisierungsvorlagen direkt laden und anpassen.',
    search_placeholder:'Übung suchen…',
    reviewer_flag:'Reviewer',
    rev_title:'Du bist Reviewer',
    rev_intro:'Das Admin-Team hat dir Reviewer-Rechte gegeben. Du hilfst mit, eingereichte Inhalte zu prüfen, bevor sie für alle sichtbar werden.',
    rev_sports_label:'Deine Sportarten',
    rev_can_label:'Das kannst du',
    rev_can_1:'Eingereichte Übungen deiner Sportarten ansehen: Auf der Seite „Übung einreichen“ erscheint dafür die Prüf-Warteschlange, sortiert nach Abschnitt.',
    rev_can_2:'Jede Einreichung vor der Entscheidung bearbeiten, dann freigeben (sie kommt in den Katalog), als „In Review“ markieren oder ablehnen (sie wird gelöscht).',
    rev_can_3:'Eingereichte Trainingspläne und Langzeitplanungs-Blöcke ansehen und freigeben oder ablehnen.',
    rev_can_4:'Deine Sportarten nutzen, auch wenn sie für andere noch gesperrt sind, weil im Katalog noch Übungen fehlen.',
    rev_cant_label:'Das gehört nicht dazu',
    rev_cant:'Übungen direkt im Katalog anlegen, ändern oder löschen sowie Rollen vergeben können nur Admin:innen.',
    rev_none:'Dir ist noch keine Sportart zugewiesen. Bitte das Admin-Team, dir Sportarten zu geben – ohne Sportart siehst du keine fremden Einreichungen.',

    cc_gruen:'Grün (Standard)',
    cc_rot:'Rot',
    cc_blau:'Blau',
    cc_lila:'Lila',
    cc_orange:'Orange',
    cc_gelb:'Gelb',
    cc_tuerkis:'Türkis',
    cc_pink:'Pink',
    cc_schwarz:'Schwarz',
    club_color_title:'Vereinsfarbe',
    club_color_hint:'Alle Trainer:innen deines Vereins sehen die App in dieser Akzentfarbe.',
    club_color_saved:'Vereinsfarbe gespeichert.',
    club_focus_title:'Vereins-Schwerpunkte',
    club_focus_intro_admin:'Lege fest, worauf dein Verein im Training Wert legt. Alle angebundenen Trainer:innen sehen diese Punkte.',
    club_focus_intro_trainer:'Darauf legt dein Verein im Training Wert:',
    club_focus_add:'Schwerpunkt hinzufügen',
    club_focus_name_ph:'Titel, z. B. Defensivverhalten',
    club_focus_text_ph:'Beschreibung…',
    club_focus_save:'Schwerpunkte speichern',
    club_focus_remove:'Entfernen',
    club_focus_empty:'Dein Verein hat noch keine Schwerpunkte festgelegt.',
    club_focus_saved:'Schwerpunkte gespeichert.',
    club_db_missing:'Speichern nicht möglich: Die Datenbank wurde noch nicht aktualisiert.',
    club_focus_planner:'Schwerpunkte deines Vereins',
    offer_club_color:'Eigene Vereinsfarbe: Die Primärfarbe der App passt sich für alle Vereinsmitglieder an',
    offer_club_focus:'Schwerpunkte und Spielphilosophie: Trainer:innen im Verein sehen sie direkt im Planer',
  }
};

const LANG_META = {
  de: { flag: '🇩🇪', code: 'DE' },
  en: { flag: '🇬🇧', code: 'EN' },
  es: { flag: '🇪🇸', code: 'ES' },
  fr: { flag: '🇫🇷', code: 'FR' },
  tr: { flag: '🇹🇷', code: 'TR' }
};

let currentLang = localStorage.getItem('tb_lang') || localStorage.getItem('svw_lang') || 'de';

// Zusaetzliche Sprachdateien (lang/en.json, lang/es.json) werden bei Bedarf geladen.
// Deutsch ist der Originaltext im HTML; er wird beim ersten Umschalten gemerkt.
const LANG_FILES = {};
function loadLangFile(lang) {
  if (lang === 'de') return;
  loadDeDict();
  if (LANG_FILES[lang] !== undefined) return;
  LANG_FILES[lang] = null; // laedt gerade
  // Bei einem Fehler wird die Datei nach 10 Sekunden erneut versucht (nicht endgueltig leer merken).
  const fail = () => { LANG_FILES[lang] = {}; setTimeout(() => { delete LANG_FILES[lang]; }, 10000); };
  fetch('lang/' + lang + '.json').then(r => r.ok ? r.json() : Promise.reject(new Error('lang'))).then(j => {
    LANG_FILES[lang] = j || {};
    if (currentLang === lang) { applyI18n(); rerenderDynamicTexts(); }
    if (typeof ctLoad === 'function') ctLoad(lang);
  }).catch(fail);
}
function i18nText(key, fallback) {
  const f = LANG_FILES[currentLang];
  return (f && f[key]) || (currentLang === 'de' ? TRANSLATIONS.de[key] : '') || fallback;
}

// ── Laufzeit-Uebersetzer: Texte, die das Programm selbst erzeugt (Meldungen, Karten, Dialoge) ──
// Die deutschen Originale stehen in lang/de.json; passende Texte werden Wort fuer Wort ersetzt.
// Platzhalter {} in Vorlagen stehen fuer wechselnde Teile (Zahlen, Namen).
let DE_DICT = null;      // normalisierter deutscher Text -> Schluessel
let DE_DICT_NE = null;   // dasselbe ohne fuehrendes Symbol/Emoji (icons.js macht daraus ein Bild und laesst den Rest als eigenen Text stehen)
const LEAD_SYM = /^[^\p{L}\p{N}{(„“"'’‘]+/u;
let DE_TEMPLATES = [];   // Vorlagen mit {}: { re, key }
let DE_LOADING = false;
function dynNorm(t) { return t.replace(/\s+/g, ' ').trim(); }
function loadDeDict() {
  if (DE_DICT || DE_LOADING) return;
  DE_LOADING = true;
  const fail = () => { DE_LOADING = false; setTimeout(() => { if (!DE_DICT) loadDeDict(); }, 10000); };
  fetch('lang/de.json').then(r => r.ok ? r.json() : Promise.reject(new Error('de'))).then(j => {
    const dict = Object.create(null), dictNe = Object.create(null), tpl = [];
    Object.keys(j).forEach(k => {
      const v = dynNorm(String(j[k]));
      if (!v) return;
      if (v.includes('{}')) {
        const parts = v.split('{}').map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
        tpl.push({ key: k, re: new RegExp('^' + parts.join('(.+?)') + '$'), lit: v.replace(/\{\}/g, '').length });
        const vn = v.replace(LEAD_SYM, '');
        if (vn !== v && vn.length > 5) { const pn = vn.split('{}').map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); tpl.push({ key: k, ne: true, re: new RegExp('^' + pn.join('(.+?)') + '$'), lit: vn.replace(/\{\}/g, '').length }); }
      } else if (!(v in dict)) {
        dict[v] = k;
        const ne = v.replace(LEAD_SYM, '');
        if (ne && ne !== v && ne.length > 3 && !(ne in dictNe)) dictNe[ne] = k;
      }
    });
    tpl.sort((a, b) => b.lit - a.lit);
    DE_TEMPLATES = tpl; DE_DICT_NE = dictNe; DE_DICT = dict; DE_LOADING = false;
    if (currentLang !== 'de') { applyI18n(); rerenderDynamicTexts(); }
  }).catch(fail);
}
// Liefert die Uebersetzung eines deutschen Textes oder null (kein Treffer)
function dynLookup(text, depth) {
  const f = LANG_FILES[currentLang];
  if (!DE_DICT || !f) return null;
  const n = dynNorm(text);
  if (n.length < 2) return null;
  const k = DE_DICT[n];
  if (k !== undefined) return f[k] || null;
  const kn = DE_DICT_NE && DE_DICT_NE[n];
  if (kn !== undefined && f[kn]) return f[kn].replace(LEAD_SYM, '');
  // Inhalte aus der Datenbank (Uebungen, Tags, Abschnittsbeschreibungen): automatische Uebersetzungen
  if (typeof CT_MAP !== 'undefined' && CT_MAP[currentLang] && CT_MAP[currentLang][n]) return CT_MAP[currentLang][n];
  if ((depth || 0) > 2) return null;
  for (let i = 0; i < DE_TEMPLATES.length; i++) {
    const m = n.match(DE_TEMPLATES[i].re);
    if (!m) continue;
    let tr = f[DE_TEMPLATES[i].key];
    if (!tr) return null;
    if (DE_TEMPLATES[i].ne) tr = tr.replace(LEAD_SYM, '');
    // Ein Platzhalter darf nur wechselnde Teile (Zahlen, Namen, kurze Woerter) fassen. Greift er einen ganzen
    // unuebersetzten deutschen Satzteil, wuerde ein Mischtext entstehen: dann diese Vorlage nicht verwenden.
    const parts = m.slice(1).map(g => { const r = dynLookup(g, (depth || 0) + 1); return { g, r }; });
    if (parts.some(x => x.r === null && x.g.trim().split(/\s+/).filter(w => /[A-Za-zÄÖÜäöüß]{3,}/.test(w)).length >= 3)) continue;
    let gi = 0;
    return tr.replace(/\{\}/g, () => { const x = parts[gi++]; if (x === undefined) return ''; return x.r || x.g; });
  }
  // Zusammengesetzte Zeilen ("Training · Di, 29.12. · 18:00 Uhr"): die Teile zwischen den Trennpunkten einzeln uebersetzen
  if ((depth || 0) < 2 && (n.indexOf('·') >= 0 || n.indexOf(' – ') >= 0)) {
    let hit = false;
    const out = n.split(/(\s*·\s*|\s+–\s+)/).map((seg, i) => {
      if (i % 2 || !seg.trim()) return seg;
      const r = dynLookup(seg, (depth || 0) + 1);
      if (r === null) return seg;
      hit = true; return r;
    });
    if (hit) return out.join('');
  }
  return null;
}
// Text mit fuehrenden/folgenden Leerzeichen des Originals
function dynTranslate(text) {
  const tr = dynLookup(text);
  if (tr === null) return null;
  const lead = text.match(/^\s*/)[0], trail = text.match(/\s*$/)[0];
  return lead + tr + trail;
}
// Fuer native Dialoge (alert/confirm/prompt) und Texte, die nicht im DOM landen
function dyn(text) { if (currentLang === 'de' || typeof text !== 'string') return text; const r = dynTranslate(text); return r === null ? text : r; }
const DYN_SKIP = 'script,style,textarea,[data-no-i18n],#page-impressum,#page-datenschutz,#page-agb';
const DYN_ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
const DYN_TEXT = new WeakMap(); // Textknoten -> { orig, shown }
const DYN_ATTR = new WeakMap(); // Element -> { attr: { orig, shown } }
function dynTextNode(n) {
  const p = n.parentElement;
  if (!p || p.closest(DYN_SKIP)) return;
  const rec = DYN_TEXT.get(n), cur = n.nodeValue;
  if (rec && rec.shown === cur) return;       // schon uebersetzt
  const tr = dynTranslate(cur);
  if (tr === null || tr === cur) { if (rec) DYN_TEXT.delete(n); return; }
  DYN_TEXT.set(n, { orig: cur, shown: tr });
  n.nodeValue = tr;
}
function dynAttrs(el) {
  if (!el.getAttribute || el.closest(DYN_SKIP)) return;
  DYN_ATTRS.forEach(a => {
    const v = el.getAttribute(a);
    if (!v) return;
    let m = DYN_ATTR.get(el); if (!m) { m = {}; DYN_ATTR.set(el, m); }
    if (m[a] && m[a].shown === v) return;
    const tr = dynTranslate(v);
    if (tr === null || tr === v) { delete m[a]; return; }
    m[a] = { orig: v, shown: tr };
    el.setAttribute(a, tr);
  });
}
function dynWalk(root) {
  if (root.nodeType === 3) { dynTextNode(root); return; }
  if (root.nodeType !== 1) return;
  if (root.matches && root.matches('script,style,textarea')) return;
  dynAttrs(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) { if (n.nodeType === 3) dynTextNode(n); else dynAttrs(n); }
}
function dynRestore() {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    if (n.nodeType === 3) {
      const rec = DYN_TEXT.get(n);
      if (rec && rec.shown === n.nodeValue) n.nodeValue = rec.orig;
      DYN_TEXT.delete(n);
    } else {
      const m = DYN_ATTR.get(n);
      if (m) { for (const a in m) if (n.getAttribute(a) === m[a].shown) n.setAttribute(a, m[a].orig); DYN_ATTR.delete(n); }
    }
  }
}
let dynObserver = null, dynBusy = false;
function dynStartObserver() {
  if (dynObserver || typeof MutationObserver === 'undefined') return;
  dynObserver = new MutationObserver(recs => {
    if (currentLang === 'de' || !DE_DICT || dynBusy) return;
    dynBusy = true;
    try {
      recs.forEach(r => {
        if (r.type === 'characterData') dynTextNode(r.target);
        else if (r.type === 'attributes') dynAttrs(r.target);
        else r.addedNodes.forEach(n => dynWalk(n));
      });
    } finally { dynBusy = false; }
  });
  dynObserver.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: DYN_ATTRS });
}
let dynShownLang = 'de';
function dynApply() {
  if (currentLang === 'de') { dynRestore(); dynShownLang = 'de'; return; }
  if (!DE_DICT || !LANG_FILES[currentLang]) return;
  dynStartObserver();
  dynBusy = true;
  try {
    // Sprachwechsel zwischen zwei Fremdsprachen: erst zurueck auf Deutsch, sonst bleibt der alte Text stehen
    if (dynShownLang !== currentLang) dynRestore();
    dynShownLang = currentLang;
    dynWalk(document.body);
  } finally { dynBusy = false; }
}
// Native Dialoge mit uebersetztem Text
['alert', 'confirm', 'prompt'].forEach(fn => {
  const orig = window[fn];
  window[fn] = function (msg, def) { return orig.call(window, dyn(msg), def); };
});
const I18N_ATTRS = ['placeholder', 'title', 'aria-label'];
function applyI18n(root) {
  loadLangFile(currentLang);
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.de;
  const f = LANG_FILES[currentLang] || {};
  (root || document).querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (el._de === undefined) el._de = el.textContent;
    const val = currentLang === 'de' ? el._de : (f[key] || t[key] || el._de);
    if (el.textContent !== val) el.textContent = val;
  });
  I18N_ATTRS.forEach(attr => {
    (root || document).querySelectorAll('[data-i18n-' + attr + ']').forEach(el => {
      const key = el.getAttribute('data-i18n-' + attr);
      const cur = el.getAttribute(attr);
      if (el['_de_' + attr] === undefined || (el['_shown_' + attr] !== undefined && cur !== el['_shown_' + attr])) el['_de_' + attr] = cur; // vom Programm neu gesetzt = neues deutsches Original
      const val = currentLang === 'de' ? el['_de_' + attr] : (f[key] || t[key] || el['_de_' + attr]);
      if (val != null) el.setAttribute(attr, val);
      el['_shown_' + attr] = el.getAttribute(attr);
    });
  });
  // search placeholder
  const si = document.querySelector('.gs-in');
  if (si && !si.hasAttribute('data-i18n-placeholder') && t.search_placeholder) si.placeholder = t.search_placeholder;
  // update lang button (both header and home topbar)
  const meta = LANG_META[currentLang];
  const flagEl = document.getElementById('langFlag');
  const codeEl = document.getElementById('langCode');
  if (flagEl) flagEl.textContent = meta.flag;
  if (codeEl) codeEl.textContent = meta.code;
  const homeFlagEl = document.getElementById('homeLangFlag');
  const homeCodeEl = document.getElementById('homeLangCode');
  if (homeFlagEl) homeFlagEl.textContent = meta.flag;
  if (homeCodeEl) homeCodeEl.textContent = meta.code;
  // mark active in dropdown
  document.querySelectorAll('.lang-opt').forEach(o => {
    o.classList.toggle('active', o.dataset.lang === currentLang);
  });
  document.documentElement.lang = currentLang;
  dynApply();
}

// dynamisch erzeugte Texte (Abschnitts-Leiste, Banner) neu zeichnen
function rerenderDynamicTexts() {
  try { if (typeof renderStbar === 'function' && document.getElementById('stbar')) { renderStbar(); renderSection(); } } catch (e) {}
  try { if (typeof renderHomeSportState === 'function') renderHomeSportState(); } catch (e) {}
  try { document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: currentLang } })); } catch (e) {}
  try { const b = document.getElementById('stilAnim'); if (b) b.textContent = document.documentElement.getAttribute('data-anim') === 'off' ? i18nText('home.motion_off', 'Bewegung: aus') : i18nText('home.motion_on', 'Bewegung: an'); } catch (e) {}
}

function setLang(lang) {
  currentLang = lang;
  localStorage.setItem('tb_lang', lang);
  applyI18n();
  rerenderDynamicTexts();

  closeLangDrop();
}

function toggleLangDrop(which) {
  const id = which==='home' ? 'homeLangDrop' : 'langDrop';
  const other = which==='home' ? 'langDrop' : 'homeLangDrop';
  document.getElementById(id).classList.toggle('open');
  document.getElementById(other)?.classList.remove('open');
}

function closeLangDrop() {
  document.getElementById('langDrop')?.classList.remove('open');
  document.getElementById('homeLangDrop')?.classList.remove('open');
}

document.addEventListener('click', e => {
  if (!e.target.closest('#langSel, #homeLangSel')) closeLangDrop();
});

// ══════════════════════════════════════════════════════════════════
// THEME – Light / Dark Mode
// ══════════════════════════════════════════════════════════════════
// Standard ist dunkel; nur eine bewusste Wahl (Hell/Dunkel-Knopf) wird gemerkt
function savedTheme() { try { return localStorage.getItem('tb_theme_choice') === 'light' ? 'light' : 'dark'; } catch (e) { return 'dark'; } }
let currentTheme = savedTheme();

function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  const btn = document.getElementById('themeBtn');
  if (btn) btn.textContent = t === 'dark' ? '☀️' : '🌙';
  const homeBtn = document.getElementById('homeThemeBtn');
  if (homeBtn) homeBtn.textContent = t === 'dark' ? '☀️' : '🌙';
  currentTheme = t;
}

function toggleTheme() {
  const t = currentTheme === 'dark' ? 'light' : 'dark';
  applyTheme(t);
  try { localStorage.setItem('tb_theme_choice', t); } catch (e) {}
}

// ── Font Size ──────────────────────────────────────────
const FS_STEPS = [80, 90, 100, 110, 120, 135];
let currentFsIdx = parseInt(localStorage.getItem('tb_fs_idx') ?? localStorage.getItem('svw_fs_idx') ?? '2');

function applyFontSize(idx) {
  currentFsIdx = Math.max(0, Math.min(FS_STEPS.length - 1, idx));
  const pct = FS_STEPS[currentFsIdx];
  // Alle Schriftgrößen der App hängen an --fs (font-size: calc(Npx*var(--fs))): skaliert Text überall, auch am Handy, ohne das Layout zu verschieben
  document.documentElement.style.setProperty('--fs', String(pct / 100));
  document.documentElement.style.fontSize = '';
  document.body && (document.body.style.zoom = '');
  localStorage.setItem('tb_fs_idx', currentFsIdx);
  const el = document.getElementById('cfgFsVal');
  if (el) el.textContent = pct + '%';
}

function adjustFontSize(dir) {
  if (dir === 0) applyFontSize(2); // reset to 100%
  else applyFontSize(currentFsIdx + dir);
}



// ══════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════════════════
// VEREINSFARBE (Akzentfarbe der App je Verein)
// ══════════════════════════════════════════════════════════════════
// Kuratierte Palette, keine freie Farbwahl. Je Farbe zwei Töne:
//   light  = Füllfarbe im hellen Design (weiße Schrift darauf, Farbe selbst als Text auf Weiß lesbar)
//   dark   = hellerer Ton für den dunklen Glas-Look (Farbe als Text auf Dunkel lesbar, dunkle Schrift darauf)
// 'gruen' ist der Standard und ändert nichts. Schwarz bekommt im dunklen Design einen hellen Ton.
const CLUB_COLORS = [
  { id:'gruen',   key:'cc_gruen',   light:'#1a7f4b', dark:'#22d38c' },
  { id:'rot',     key:'cc_rot',     light:'#c62828', dark:'#ff6b6b' },
  { id:'blau',    key:'cc_blau',    light:'#1565c0', dark:'#6aa9ff' },
  { id:'lila',    key:'cc_lila',    light:'#7b1fa2', dark:'#c58bff' },
  { id:'orange',  key:'cc_orange',  light:'#c2410c', dark:'#ff9d4d' },
  { id:'gelb',    key:'cc_gelb',    light:'#965a06', dark:'#facc15' },
  { id:'tuerkis', key:'cc_tuerkis', light:'#00796b', dark:'#2dd4bf' },
  { id:'pink',    key:'cc_pink',    light:'#c2185b', dark:'#ff7eb0' },
  { id:'schwarz', key:'cc_schwarz', light:'#1a1a1a', dark:'#e5e7eb' },
];
const CLUB_COLOR_ON_DARK = '#0b0f0c'; // Schrift auf den hellen Tönen
let currentClubColor = null;

function clubColorById(id) { return CLUB_COLORS.find(c => c.id === id && c.id !== 'gruen') || null; }

function _mixHex(a, b, p) { // p = Anteil von a (0..1)
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  const ch = s => Math.round(((x >> s) & 255) * p + ((y >> s) & 255) * (1 - p));
  return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('');
}

// Setzt die Vereinsfarbe (id aus der Palette) oder entfernt sie (null / 'gruen' / unbekannt = Standard-Grün)
function applyClubColor(id, remember = true) {
  const c = clubColorById(id);
  const root = document.documentElement;
  let st = document.getElementById('clubColorStyle');
  if (!c) {
    if (st) st.remove();
    root.removeAttribute('data-club-color');
    currentClubColor = null;
    if (remember) { try { localStorage.removeItem('tb_club_color'); } catch (e) {} }
    return;
  }
  if (!st) { st = document.createElement('style'); st.id = 'clubColorStyle'; document.head.appendChild(st); }
  const soft = _mixHex(c.dark, '#ffffff', .55);
  st.textContent =
    'html[data-club-color]:root{--accent:' + c.light + ';--accent-d:' + _mixHex(c.light, '#000000', .8) + ';--accent-mid:' + _mixHex(c.light, '#ffffff', .85) + ';--accent-l:' + _mixHex(c.light, '#ffffff', .1) + ';--accent-on:#ffffff;--ac-lt:' + c.light + ';--ac-glow:' + c.dark + ';--ac-soft:' + soft + ';}' +
    'html[data-club-color][data-theme="dark"]{--accent:' + c.dark + ';--accent-d:' + _mixHex(c.dark, '#ffffff', .82) + ';--accent-mid:' + _mixHex(c.dark, '#000000', .9) + ';--accent-l:' + _mixHex(c.dark, '#1c221c', .16) + ';--accent-on:' + CLUB_COLOR_ON_DARK + ';}';
  root.setAttribute('data-club-color', c.id);
  currentClubColor = c.id;
  if (remember) { try { localStorage.setItem('tb_club_color', c.id); } catch (e) {} }
}

function resetClubTheme() { applyClubColor(null); }

// Beim Start: zuletzt bekannte Vereinsfarbe sofort anwenden (kein Aufblitzen), wird nach dem Login geprüft
function loadClubTheme() {
  try { localStorage.removeItem('tb_club_theme'); localStorage.removeItem('svw_club_theme'); } catch (e) {}
  let id = null; try { id = localStorage.getItem('tb_club_color'); } catch (e) {}
  if (id) applyClubColor(id, false);
}

// Übersetzung für Texte, die per JavaScript erzeugt werden
// tt() liefert immer den deutschen Originaltext. Im DOM uebersetzt ihn der Laufzeit-Uebersetzer und stellt ihn beim Zurueckwechseln
// wieder her; Texte, die nur einmal gerendert werden, bleiben so nie in der falschen Sprache haengen.
function tt(key) { return TRANSLATIONS.de[key] || key; }

// TAG CLUSTERS — editable at runtime
// ══════════════════════════════════════════════════════
const DEFAULT_CLUSTERS = {
  'ATHLETIK':  {color:'#c62828', bg:'#fdecea', tags:['SPRINT','KOORDINATION','MOBILITY','SPRUNGKRAFT','STABILITÄT','COD','KRAFT','REAKTION','AUSDAUER']},
  'TECHNIK':   {color:'#1565c0', bg:'#e3f0fd', tags:['BALLBEHANDLUNG','PASSSPIEL','DRIBBLING','TORABSCHLUSS','FLANKEN','HEREINGABE','SCHUSSTECHNIK','PASSTECHNIK','FIRST-TOUCH','TWO-TOUCH','FUSSBALLTENNIS']},
  'TAKTIK':    {color:'#6a1b9a', bg:'#f3e5f5', tags:['1 GEGEN 1','2 GEGEN 2','ZWEIKAMPF','ÜBERZAHL','UMSCHALTEN','PRESSING','VORORIENTIERUNG','HINTERLAUFEN','BALLABSCHIRMEN']},
  'KOGNITION': {color:'#e65100', bg:'#fff3e0', tags:['KOGNITION','ENTSCHEIDUNG','ÜBERSICHT']},
  'POLYSPORT': {color:'#2e7d32', bg:'#e8f5e9', tags:['VOLLEYBALL','HANDBALL','HOCKEY','TCHOUKBALL','SPIKEBALL','POLYSPORT']},
  'SPIEL':     {color:'#ad1457', bg:'#fce4ec', tags:['SPIELFORM','FANGENSPIELE','KLEINFELD','FREIESPIEL','RONDO']},
  'SONSTIGE':  {color:'#455a64', bg:'#eceff1', tags:[]},
};

// Per-section clusters — each section has its own independent cluster config
let SECTION_CLUSTERS = Array.from({length:6}, ()=>JSON.parse(JSON.stringify(DEFAULT_CLUSTERS)));
// Keep TAG_CLUSTERS as alias for global tagStyle lookups (uses active section)
let TAG_CLUSTERS = SECTION_CLUSTERS[0];

// Von Admins gespeicherte Zuordnung Tag → Kategorie (Tabelle tag_categories). Hat Vorrang vor den Standardlisten oben.
let TAG_CAT_OVERRIDE = {};
try{ const _c=JSON.parse(localStorage.getItem('ac_tagcats')||'null'); if(_c&&typeof _c==='object') TAG_CAT_OVERRIDE=_c; }catch(e){}

function getSecClusters(secIdx){ return SECTION_CLUSTERS[secIdx]||SECTION_CLUSTERS[0]; }

function getCluster(tag, secIdx){
  const clusters = secIdx!=null ? getSecClusters(secIdx) : getSecClusters(activeSec);
  const t=TagCanon.norm(tag)||tag.toUpperCase(); // gleiche Schreibweise wie im Katalog (z. B. 1VS1 = 1 GEGEN 1)
  const ov=TAG_CAT_OVERRIDE[t];
  if(ov&&clusters[ov]) return{name:ov,...clusters[ov]};
  const has=cl=>cl.tags.some(x=>(TagCanon.norm(x)||x.toUpperCase())===t);
  for(const [name,cl] of Object.entries(clusters)){
    if(has(cl)) return{name,...cl};
  }
  // Fallback: check all sections
  for(const sc of SECTION_CLUSTERS){
    for(const [name,cl] of Object.entries(sc)){
      if(has(cl)) return{name,...cl};
    }
  }
  return{name:'SONSTIGE',...clusters['SONSTIGE']};
}

function tagStyle(tag,sel=false){
  const cl=getCluster(tag);
  return`background:${cl.bg};color:${cl.color};${sel?`outline:2px solid ${cl.color};outline-offset:1px;`:''}`;
}

// ══════════════════════════════════════════════════════
// STATE
// ══════════════════════════════════════════════════════
const SECS=[
  {id:0,get name(){return i18nText('submit.open_field','Open Field');},nameDe:'Open Field',color:'#008149'},
  {id:1,get name(){return i18nText('submit.warm_up','Warm Up');},nameDe:'Warm Up',color:'#1565c0'},
  {id:2,get name(){return i18nText('submit.hinfuhrung','Hinführung');},nameDe:'Hinführung',color:'#e65100'},
  {id:3,get name(){return i18nText('submit.hauptteil','Hauptteil');},nameDe:'Hauptteil',color:'#6a1b9a'},
  {id:4,get name(){return i18nText('submit.abschlussspiel','Abschlussspiel');},nameDe:'Abschlussspiel',color:'#ad1457'},
  {id:5,get name(){return i18nText('submit.sondertraining','Sondertraining');},nameDe:'Sondertraining',color:'#00695c'},
];
const SK='tb_12';
const ALL_PREV_KEYS=['svw_tb11','svw_tb10','svw_tb9','svw_tb8','svw_tb7','svw_tb6','svw_tb5','svw_tb4','svw_tb_local','svw_tb3','svw_tb2'];

// ── MIGRATION: load from old key if new key is empty ──
function migrateFromOldKeys(){
  // Already have data under current key? nothing to do
  if(localStorage.getItem(SK)) return false;
  // Try each old key newest-first
  for(const oldKey of ALL_PREV_KEYS){
    const raw=localStorage.getItem(oldKey);
    if(!raw) continue;
    try{
      const old=JSON.parse(raw);
      // Migrate: copy exercises, plans, descs, tags, blocks
      exercises=old.exercises||[];
      sectionDescs=old.sectionDescs||['','','','','',''];
      sectionCustomTags=old.sectionCustomTags||[[],[],[],[],[],[]];
      savedPlans=old.savedPlans||[];
      ltpBlocks=old.ltpBlocks||[];
      blockLibrary=old.blockLibrary||[];
      if(old.sectionClusters)SECTION_CLUSTERS=old.sectionClusters;
      else if(old.tagClusters)SECTION_CLUSTERS=Array.from({length:6},()=>JSON.parse(JSON.stringify(old.tagClusters)));
      TAG_CLUSTERS=SECTION_CLUSTERS[activeSec]||SECTION_CLUSTERS[0];
      console.log('Migrated from '+oldKey+': '+exercises.length+' exercises, '+savedPlans.length+' plans');
      return true;
    }catch(e){continue;}
  }
  return false;
}

// ── MERGE: add new default exercises that don't exist yet ──
function mergeNewDefaultExercises(){
  const defaults=defaultData();
  const existingNames=new Set(exercises.map(e=>e.name.toLowerCase().trim()));
  let added=0;
  defaults.forEach(def=>{
    if(!existingNames.has(def.name.toLowerCase().trim())){
      exercises.push(def);
      added++;
    }
  });
  if(added>0) console.log('Added '+added+' new default exercises');
  return added;
}
const DEFAULT_API='https://EURE-IT-URL-HIER/api/trainingsbuch';

let exercises=[], sectionDescs=['','','','','',''], sectionCustomTags=[[],[],[],[],[],[]];
let savedPlans=[], currentPlan={name:'',lanes:[[],[],[],[],[]]};
let ltpBlocks=[];
let activeSec=0, selectedTags=[], activeCluster=null, clusterFilterTags=[];
let formTags=[], formImg=null, editingId=null, descIdx=null, tagIdx=null, dragItem=null;
// Flaggen-Emojis: Windows zeigt sie nur als Buchstaben – dann Flaggen ausblenden (siehe .no-flag-emoji)
(function(){try{const c=document.createElement('canvas');c.width=40;c.height=24;const x=c.getContext('2d');x.font='20px sans-serif';x.fillText('\uD83C\uDDE9\uD83C\uDDEA',2,20);const d=x.getImageData(0,0,40,24).data;let col=false;for(let i=0;i<d.length;i+=4){if(d[i+3]>0&&(Math.abs(d[i]-d[i+1])>40||Math.abs(d[i+1]-d[i+2])>40)){col=true;break;}}if(!col)document.documentElement.classList.add('no-flag-emoji');}catch(e){}})();