// Vergleicht die Texte der App auf Deutsch mit einer anderen Sprache und meldet, was unuebersetzt bleibt.
// Aufruf: node tools/i18n_diff_audit.js fr   (Server: python3 -m http.server 3000)
const { chromium } = require('playwright');
const lang = process.argv[2] || 'fr';
const SAME_OK = new Set(['Plan','+ Plan','Tennis','Open Field','Warm Up','AssistCoach','Basic','Basic +','Advanced','Pro','Admin','Reviewer','Support','OK','PDF','Team','Fans','Info','Name','Start','Material','Standard','Pills','Slot','Logo','Beach','Libero','Block','Blocks','Feedback','Chips','Tags','Tag','Login']);
const STEPS = [
  p => p.evaluate(() => goPage('home')),
  ...['handbook','planner','longterm','calendar','submit','settings','account','kader','angebote','about'].map(n => p => p.evaluate(n => goPage(n), n)),
  p => p.evaluate(() => openLoginMod && openLoginMod()),
  p => p.evaluate(() => toggleLoginModMode && toggleLoginModMode()),
  p => p.evaluate(() => showForgotPassword && showForgotPassword()),
  p => p.evaluate(() => toggleRegisterMode && toggleRegisterMode()),
  p => p.evaluate(() => { goPage('handbook'); openNewEx && openNewEx(); }),
  p => p.evaluate(() => { openExDetail && openExDetail('t1'); }),
  p => p.evaluate(() => { goPage('planner'); addToPlan && addToPlan('t1'); }),
  p => p.evaluate(() => { openPlanPlayers && openPlanPlayers('t1'); }),
  p => p.evaluate(() => { goPage('kader'); openPlayerModal && openPlayerModal(); }),
  p => p.evaluate(() => { openCoachModal && openCoachModal(); }),
  p => p.evaluate(() => { goPage('longterm'); openNewBlockWizard && openNewBlockWizard(); }),
  p => p.evaluate(() => { showCreateClub && showCreateClub(); }),
  p => p.evaluate(() => { showSearchClub && showSearchClub(); }),
  p => p.evaluate(() => { showLoginRequired && showLoginRequired('Den Kader'); }),
  p => p.evaluate(() => { toggleHelpPanel && toggleHelpPanel(); }),
  p => p.evaluate(() => { openMoreSheet && openMoreSheet(); }),
  p => p.evaluate(() => { showToast && showToast('Plan geladen'); }),
  p => p.evaluate(() => { startTour && startTour(); }),
];
async function collect(lang) {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1200, height: 900 } });
  await page.route(/^(?!http:\/\/localhost).*/, r => r.abort());
  await page.addInitScript(() => {
    localStorage.setItem('ac_onboarded', '1');
    localStorage.setItem('tb_12', JSON.stringify({ exercises: [{ id: 't1', name: 'Testübung', players: '6-12', material: 'Hütchen', section: 1, difficulty: 'Leicht', desc: 'Passen', tags: [], status: 'approved', sport: 'fussball' }], savedPlans: [], ltpBlocks: [], blockLibrary: [] }));
  });
  page.on('dialog', d => d.dismiss().catch(() => {}));
  await page.goto('http://localhost:3000/');
  await page.waitForFunction(() => typeof goPage === 'function' && document.getElementById('ls').style.display === 'none');
  await page.waitForFunction(() => _authPending === false);
  await page.evaluate(() => { currentUser = { id: 'test-user', user_metadata: {} }; renderStbar(); renderSection(); });
  await page.evaluate(l => setLang(l), lang);
  if (lang !== 'de') await page.waitForFunction(l => typeof DE_DICT !== 'undefined' && DE_DICT && LANG_FILES[l] && Object.keys(LANG_FILES[l]).length > 0, lang);
  await page.waitForTimeout(300);
  const seen = new Set();
  const grab = () => page.evaluate(() => {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      if (n.parentElement.closest('script,style,#page-impressum,#page-datenschutz,#page-agb')) continue;
      const t = n.textContent.replace(/\s+/g, ' ').trim();
      if (t.length > 1) out.push(t);
    }
    document.querySelectorAll('[placeholder],[title],[aria-label]').forEach(e => ['placeholder','title','aria-label'].forEach(a => { const v = e.getAttribute(a); if (v && v.length > 1) out.push('@' + a + ': ' + v); }));
    return out;
  });
  for (const s of STEPS) {
    try { await s(page); } catch (e) { /* Schritt nicht verfuegbar */ }
    await page.waitForTimeout(150);
    (await grab()).forEach(t => seen.add(t));
  }
  await b.close();
  return seen;
}
(async () => {
  const de = await collect('de');
  const tr = await collect(lang);
  const left = [...tr].filter(t => de.has(t) && /[A-Za-zÄÖÜäöüß]{3}/.test(t.replace(/^@[a-z-]+: /, '')) && !SAME_OK.has(t));
  console.log(lang + ': ' + left.length + ' Texte unveraendert deutsch (von ' + tr.size + ')');
  left.forEach(t => console.log("  " + t));
})();
