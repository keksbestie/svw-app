// Übersetzungen von Impressum, Datenschutzerklärung und AGB.
// Die deutsche Fassung steht in index.html und ist rechtlich maßgeblich.
// Für en/es/fr/tr lädt die App legal/<sprache>.html und tauscht den Inhalt aus.
// Jede Übersetzung zeigt oben einen Hinweis mit Knopf zur deutschen Fassung.
// Die Anschrift (.ac-addr) wird immer aus der deutschen Fassung übernommen,
// damit sie nur an einer Stelle gepflegt werden muss.
(function () {
  const LANGS = ['en', 'es', 'fr', 'tr'];
  const BACK_TO = {
    en: 'Show English version',
    es: 'Ver versión en español',
    fr: 'Afficher la version française',
    tr: 'Türkçe sürümü göster'
  };
  const GERMAN_NOTE = {
    en: 'You are viewing the legally binding German version.',
    es: 'Está viendo la versión en alemán, jurídicamente vinculante.',
    fr: 'Vous consultez la version allemande, qui fait foi juridiquement.',
    tr: 'Hukuken bağlayıcı olan Almanca sürümü görüntülüyorsunuz.'
  };
  const de = {};        // deutsches HTML je Seite
  const files = {};     // Sprache -> Promise<Document|null>
  const forceDe = {};   // Seite -> deutsche Fassung trotz anderer Sprache
  let addr = null;

  function bodies() { return document.querySelectorAll('.legal-body[data-legal]'); }

  function lang() {
    try { return (typeof currentLang === 'string' && currentLang) || 'de'; } catch (e) { return 'de'; }
  }

  function load(l) {
    if (!files[l]) {
      files[l] = fetch('legal/' + l + '.html')
        .then(r => r.ok ? r.text() : Promise.reject(new Error('legal ' + r.status)))
        .then(t => new DOMParser().parseFromString('<!doctype html><body>' + t, 'text/html'))
        .catch(() => { delete files[l]; return null; });
    }
    return files[l];
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  function showGerman(el, pid, l) {
    const bar = LANGS.includes(l)
      ? '<div class="legal-note" style="background:var(--surface);border-left:3px solid var(--accent);border-radius:12px;padding:12px 16px;box-shadow:var(--sh);margin-bottom:18px;font-size:13px;line-height:1.5;color:var(--gd2);">'
        + esc(GERMAN_NOTE[l]) + ' <button type="button" onclick="legalShowTranslation(\'' + pid + '\')" style="background:none;border:none;padding:0;color:var(--accent);font-weight:600;font-size:13px;cursor:pointer;text-decoration:underline;font-family:inherit;">'
        + esc(BACK_TO[l]) + '</button></div>'
      : '';
    el.innerHTML = bar + de[pid];
    el.lang = 'de';
  }

  function apply() {
    const l = lang();
    bodies().forEach(el => {
      const pid = el.getAttribute('data-legal');
      if (de[pid] === undefined) return;
      if (!LANGS.includes(l) || forceDe[pid]) { showGerman(el, pid, l); return; }
      load(l).then(doc => {
        if (lang() !== l || forceDe[pid]) return; // inzwischen umgeschaltet
        const sec = doc && doc.querySelector('section[data-legal="' + pid + '"]');
        if (!sec) { showGerman(el, pid, ''); return; } // Übersetzung fehlt: deutsch zeigen
        el.innerHTML = sec.innerHTML;
        el.lang = l;
        if (addr) el.querySelectorAll('.ac-addr').forEach(a => { a.textContent = addr; });
      });
    });
  }

  function init() {
    bodies().forEach(el => { de[el.getAttribute('data-legal')] = el.innerHTML; });
    const a = document.querySelector('.legal-body .ac-addr');
    if (a) addr = a.textContent;
    apply();
  }

  window.legalShowGerman = function (pid) { forceDe[pid] = true; apply(); };
  window.legalShowTranslation = function (pid) { forceDe[pid] = false; apply(); };

  document.addEventListener('langchange', () => {
    Object.keys(forceDe).forEach(k => { forceDe[k] = false; });
    apply();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
