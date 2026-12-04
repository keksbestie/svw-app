// Findet deutsche Texte, die in einer anderen Sprache sichtbar bleiben.
// Aufruf: node tools/i18n_audit.js [fr] (Server muss auf Port 3000 laufen: python3 -m http.server 3000)
const { chromium } = require('playwright');
const lang = process.argv[2] || 'fr';
const GER = /[äöüÄÖÜß]|\b(und|oder|nicht|bitte|wurde|wird|Fehler|gespeichert|löschen|Speichern|Abbrechen|keine|noch|Übung|Plan|Verein|Trainer|werden|kann|Alle|Zurück|Weiter|Titel|Katalog|Saison|Training|Spieler|Mannschaft|Woche|Ziel|Datum|Neu|Anmelden|Hilfe|Einstellungen)\b/;
(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1200, height: 900 } });
  await page.route(/^(?!http:\/\/localhost).*/, r => r.abort());
  await page.addInitScript(() => {
    localStorage.setItem('ac_onboarded', '1');
    localStorage.setItem('tb_12', JSON.stringify({ exercises: [{ id: 't1', name: 'Testübung', players: '6-12', material: 'Hütchen', section: 0, difficulty: 'Leicht', desc: 'Passen', tags: [], status: 'approved', sport: 'fussball' }], savedPlans: [], ltpBlocks: [], blockLibrary: [] }));
  });
  await page.goto('http://localhost:3000/');
  await page.waitForFunction(() => typeof goPage === 'function' && document.getElementById('ls').style.display === 'none');
  await page.waitForFunction(() => _authPending === false);
  await page.evaluate(() => { currentUser = { id: 'test-user' }; renderStbar(); renderSection(); });
  await page.evaluate(l => setLang(l), lang);
  await page.waitForTimeout(500);
  const pages = ['home','handbook','planner','longterm','calendar','submit','settings','account','kader','angebote','about'];
  const found = {};
  for (const p of pages) {
    await page.evaluate(n => { try { goPage(n); } catch (e) {} }, p);
    await page.waitForTimeout(400);
    const res = await page.evaluate(() => {
      const out = [];
      const skip = el => el.closest('script,style,#page-impressum,#page-datenschutz,#page-agb');
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = w.nextNode())) {
        const t = n.textContent.trim();
        if (t.length < 2 || skip(n.parentElement)) continue;
        out.push(t.replace(/\s+/g,' '));
      }
      document.querySelectorAll('[placeholder],[title],[aria-label]').forEach(e => {
        if (skip(e)) return;
        ['placeholder','title','aria-label'].forEach(a => { const v = e.getAttribute(a); if (v && v.length > 1) out.push('@' + a + ': ' + v); });
      });
      return out;
    });
    for (const t of res) if (GER.test(t)) (found[p] = found[p] || new Set()).add(process.env.FULL ? t : t.slice(0, 110));
  }
  if (process.env.JSON) { const all = new Set(); for (const p in found) found[p].forEach(t => all.add(t)); console.log(JSON.stringify([...all], null, 0)); await b.close(); return; }
  for (const p in found) { console.log('\n== ' + p + ' (' + found[p].size + ')'); [...found[p]].forEach(t => console.log('  ' + t)); }
  await b.close();
})();
