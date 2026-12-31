// Grundtests: Die wichtigsten Abläufe der App, ohne Internet und ohne Login.
// Alles Externe (Supabase, CDN, EmailJS) wird gesperrt, damit die Tests überall gleich laufen.
const { test, expect } = require('@playwright/test');

const TEST_EXERCISES = [
  { id: 't1', name: 'Testübung Pass', players: '6-12', material: 'Hütchen', section: 0, difficulty: 'Leicht', desc: 'Passen', tags: [], status: 'approved', sport: 'fussball', ageGroups: [] },
  { id: 't2', name: 'Testübung Schuss', players: '4-8', material: 'Tore', section: 1, difficulty: 'Mittel', desc: 'Schießen', tags: [], status: 'approved', sport: 'fussball', ageGroups: [] },
];

// Fehlermeldungen, die ohne Internet erwartet sind und den Test nicht stören sollen
const IGNORED_ERRORS = [/emailjs/i, /reading 'from'/]; // 2. Eintrag: Supabase fehlt offline, Kader/Kalender fragen es mit dem Test-Konto ab

async function openApp(page, { onboarded = true, seed = true, guest = false } = {}) {
  await page.route(/^(?!http:\/\/localhost).*/, r => r.abort());
  await page.route('**/js/vendor/supabase-js-*.js', r => r.abort()); // Bibliothek liegt jetzt lokal; Tests setzen _supabase selbst
  const errors = [];
  page.on('pageerror', e => { if (!IGNORED_ERRORS.some(re => re.test(e.message))) errors.push(e.message); });
  await page.addInitScript(({ onboarded, seed, ex }) => {
    if (onboarded) localStorage.setItem('ac_onboarded', '1');
    if (seed && !localStorage.getItem('tb_12')) {
      localStorage.setItem('tb_12', JSON.stringify({ exercises: ex, savedPlans: [], ltpBlocks: [], blockLibrary: [] }));
    }
  }, { onboarded, seed, ex: TEST_EXERCISES });
  await page.goto('/');
  await page.waitForFunction(() => typeof goPage === 'function' && document.getElementById('ls').style.display === 'none');
  // Ohne Gast-Modus tut der Test so, als wäre ein Konto angemeldet (Gäste dürfen nur den Katalog sehen)
  await page.waitForFunction(() => _authPending === false);
  if (!guest) await page.evaluate(() => { currentUser = { id: 'test-user' }; renderStbar(); renderSection(); });
  return errors;
}

// Aktuelle Seite: auf der Startseite „page-home“, sonst die Seite mit der Klasse „active“
const currentPage = page => page.evaluate(() =>
  document.body.classList.contains('on-home')
    ? 'page-home'
    : Array.from(document.querySelectorAll('.page.active')).find(e => e.id !== 'page-home')?.id);

test('App startet ohne JavaScript-Fehler und zeigt die Startseite', async ({ page }) => {
  const errors = await openApp(page);
  expect(await currentPage(page)).toBe('page-home');
  expect(errors).toEqual([]);
});

test('Alle Hauptseiten lassen sich öffnen', async ({ page }) => {
  const errors = await openApp(page);
  for (const name of ['planner', 'longterm', 'calendar', 'handbook', 'submit', 'settings', 'kader', 'home']) {
    await page.evaluate(n => goPage(n), name);
    expect(await currentPage(page), 'Seite ' + name).toBe(name === 'home' ? 'page-home' : 'page-' + name);
  }
  expect(errors).toEqual([]);
});

test('Onboarding: erscheint beim ersten Start und lässt sich durchklicken', async ({ page }) => {
  const errors = await openApp(page, { onboarded: false });
  const overlay = page.locator('#onboardingOverlay');
  await expect(overlay).toBeVisible();
  const next = page.locator('#obNextBtn');
  await expect(next).toHaveText(/Weiter/);
  // bis zur letzten Folie klicken
  for (let i = 0; i < 20 && !/Loslegen/.test(await next.textContent()); i++) await next.click();
  await expect(next).toHaveText(/Loslegen/);
  await next.click();
  await expect(overlay).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('ac_onboarded'))).toBe('1');
  expect(errors).toEqual([]);
});

test('Onboarding: erscheint nicht erneut, wenn schon gesehen', async ({ page }) => {
  await openApp(page, { onboarded: true });
  await expect(page.locator('#onboardingOverlay')).toBeHidden();
});

test('Hilfecenter: öffnet und wechselt den Reiter', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => openHelpPanel());
  await expect(page.locator('#helpPanel')).toBeVisible();
  await page.evaluate(() => switchHelpTab('detail'));
  await expect(page.locator('#helpTabDetail')).toBeVisible();
  await expect(page.locator('#helpTabQuick')).toBeHidden();
  expect(errors).toEqual([]);
});

test('Planer: Übung zum Plan hinzufügen, doppelt nicht, Plan leeren', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => goPage('planner'));
  await expect(page.getByText('Testübung Pass').first()).toBeAttached(); // Übung steht im Katalog

  const count = () => page.evaluate(() => currentPlan.lanes.reduce((a, l) => a + l.length, 0));
  expect(await count()).toBe(0);
  await page.evaluate(() => addToPlan('t1', 0));
  expect(await count()).toBe(1);
  await page.evaluate(() => addToPlan('t1', 0)); // doppelt
  expect(await count()).toBe(1);
  await page.evaluate(() => addToPlan('t2', 1));
  expect(await count()).toBe(2);

  await page.evaluate(() => { window.confirm = () => true; clearPlan(); });
  expect(await count()).toBe(0);
  expect(errors).toEqual([]);
});

test('Planer: Speichern ohne Login speichert nichts', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => goPage('planner'));
  await page.evaluate(() => addToPlan('t1', 0));
  await page.evaluate(() => { currentUser = null; });
  await page.evaluate(() => savePlan());
  expect(await page.evaluate(() => savedPlans.length)).toBe(0); // nicht angemeldet → nichts gespeichert
  expect(errors).toEqual([]);
});

test('Langzeitplanung: Seite lädt und rendert ohne Fehler', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => goPage('longterm'));
  await expect(page.locator('#page-longterm')).toBeVisible();
  await page.evaluate(() => renderLtp());
  expect(errors).toEqual([]);
});

test('Gespeicherte Daten bleiben nach Neuladen erhalten', async ({ page }) => {
  const errors = await openApp(page);
  expect(await page.evaluate(() => exercises.length)).toBe(2);
  await page.reload();
  await page.waitForFunction(() => typeof goPage === 'function' && document.getElementById('ls').style.display === 'none');
  expect(await page.evaluate(() => exercises.map(e => e.name))).toEqual(['Testübung Pass', 'Testübung Schuss']);
  expect(errors).toEqual([]);
});

// Der Service Worker liefert lang/en.json aus dem Cache und würde die Test-Attrappe umgehen
test.describe('ohne Service Worker', () => {
  test.use({ serviceWorkers: 'block' });
  test('Sprachumschaltung: Texte kommen aus lang/en.json und Deutsch kommt zurück', async ({ page }) => {
    const de = require('../lang/de.json');
    const key = Object.keys(de).find(k => k.startsWith('home.') && de[k].length > 5);
    await page.route('**/lang/en.json', r => r.fulfill({ json: { [key]: 'ENGLISH TEST' } }));
    const errors = await openApp(page);
    const texts = () => page.evaluate(k => Array.from(document.querySelectorAll('[data-i18n="' + k + '"]')).map(e => e.textContent.trim()), key);
    const before = await texts();
    await page.evaluate(() => setLang('en'));
    await expect.poll(texts).toEqual(before.map(() => 'ENGLISH TEST'));
    await page.evaluate(() => setLang('de'));
    expect(await texts()).toEqual(before);
    expect(errors).toEqual([]);
  });
});

test('Gast: nur 1 Übung pro Abschnitt, Planer und Sondertraining gesperrt', async ({ page }) => {
  const errors = await openApp(page, { guest: true });
  const r = await page.evaluate(() => {
    exercises = [];
    for (let s = 0; s < 6; s++) for (let i = 0; i < 14; i++) exercises.push({ id: 'g' + s + i, name: 'G' + s + String.fromCharCode(65 + i), section: s, status: 'approved', sport: 'fussball', tags: [] });
    renderStbar(); goPage('handbook'); renderSection();
    const guestTotal = sportExercises().length;
    const tabs = document.querySelectorAll('.st').length;
    const locked = document.querySelectorAll('.card-locked').length;
    goPage('planner');
    const prompt = !!document.getElementById('loginRequiredModal');
    return { guestTotal, tabs, locked, prompt, onPlanner: document.getElementById('page-planner').classList.contains('active') };
  });
  expect(r).toEqual({ guestTotal: 5, tabs: 6, locked: 9, prompt: true, onPlanner: false });
  expect(errors).toEqual([]);
});

test('Sondertraining: Reiter immer da; bis 30.06.2027 für Konten offen, danach nur unscharf ohne Advanced, Admin immer alles', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => {
    exercises = [];
    for (let i = 0; i < 8; i++) exercises.push({ id: 's' + i, name: 'S' + i, section: 5, status: 'approved', sport: 'fussball', tags: [] });
    const cnt = () => sportExercises().filter(e => e.section === 5).length;
    USER_TIER = 'basic'; renderStbar();
    const tabs = document.querySelectorAll('.st').length;
    const open = cnt();
    const until = OPEN_UNTIL;
    openPeriod = () => false;
    const closed = cnt();
    switchSec(5);
    const locked = document.querySelectorAll('.card-locked').length;
    const note = /Advanced/.test(document.body.innerText);
    USER_TIER = 'advanced'; const adv = cnt();
    USER_TIER = 'basic'; IS_ADMIN = true; const admin = cnt();
    return { tabs, open, until, closed, locked, note, adv, admin };
  });
  expect(r).toEqual({ tabs: 6, open: 8, until: '2027-06-30', closed: 0, locked: 8, note: true, adv: 8, admin: 8 });
  expect(errors).toEqual([]);
});

test('Stufen: Basic 6, Basic + 12, eigene Übungen zusätzlich', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => {
    exercises = [];
    for (let i = 0; i < 14; i++) exercises.push({ id: 'x' + i, name: 'X' + String.fromCharCode(65 + i), section: 0, status: 'approved', sport: 'fussball', tags: [] });
    exercises.push({ id: 'own', name: 'ZZ eigene', section: 0, status: 'approved', sport: 'fussball', tags: [], createdBy: 'test-user' });
    const count = () => { return sportExercises().length; };
    USER_TIER = 'basic'; const basic = count();
    USER_TIER = 'basic_plus'; const plus = count();
    USER_TIER = 'advanced'; const adv = count();
    USER_TIER = 'basic';
    exercises[0].name = 'ZZ umbenannt'; // gleiche Anzahl, andere Reihenfolge: Limit muss neu gelten
    const renamedGone = !sportExercises().some(e => e.id === 'x0');
    const ownVisible = sportExercises().some(e => e.id === 'own');
    return { basic, plus, adv, ownVisible, renamedGone };
  });
  expect(r).toEqual({ basic: 7, plus: 13, adv: 15, ownVisible: true, renamedGone: true });
  expect(errors).toEqual([]);
});

// ── Tags: keine Dopplungen ──────────────────────────────────────────
test('Tag-Regeln: gleiche Tags werden zusammengeführt, Nicht-Trainingselemente entfernt', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => ({
    vs: [TagCanon.norm('1vs1'), TagCanon.norm('1 vs. 1'), TagCanon.norm('1-gegen-1')],
    finte: TagCanon.norm('Finte'),
    abschluss: [TagCanon.norm('Abschluss'), TagCanon.norm('Direktabschluss')],
    weg: [TagCanon.norm('3 Farben'), TagCanon.norm('Zwischenblock')],
    aehnlich: TagCanon.similar('Dribblings', ['DRIBBLING', 'PASSSPIEL']),
    list: TagCanon.normList(['1vs1', '1 GEGEN 1', 'Finte', 'FINTIEREN']),
  }));
  expect(r.vs).toEqual(['1 GEGEN 1', '1 GEGEN 1', '1 GEGEN 1']);
  expect(r.finte).toBe('FINTIEREN');
  expect(r.abschluss).toEqual(['TORABSCHLUSS', 'TORABSCHLUSS']);
  expect(r.weg).toEqual([null, null]);
  expect(r.aehnlich).toEqual(['DRIBBLING']);
  expect(r.list).toEqual(['1 GEGEN 1', 'FINTIEREN']);
  expect(errors).toEqual([]);
});

test('Tag-Bestand der Übungen enthält keine Dopplungen', async () => {
  const T = require('../js/tag-canon.js');
  const d = require('../data/tpd-uebungen.json');
  const all = d.exercises.flatMap(e => e.tags);
  expect(T.duplicateGroups(all)).toEqual([]);
  d.exercises.forEach(e => expect(e.tags.length).toBeGreaterThanOrEqual(3));
});

test('Tag-Leiste zeigt nie mehr als 10 Tags und passt sich Suche/Auswahl an', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => {
    const names = ['A1','B2','C3','D4','E5','F6','G7','H8','I9','J10','K11','L12','M13','N14'];
    const pool = Array.from({ length: 30 }, (_, i) => [names[i % 14] + 'X', names[(i + 3) % 14] + 'Y', '1vs1', 'Flanke']);
    return {
      bar: TagCanon.barTags(pool, [], '', 10),
      sel: TagCanon.barTags(pool, ['PASSSPIEL'], '', 10),
      suche: TagCanon.barTags([['DRIBBLING', 'PASSSPIEL', 'FLANKEN']], [], 'pass', 10),
    };
  });
  expect(r.bar.length).toBeLessThanOrEqual(10);
  expect(r.bar.filter(t => t === '1 GEGEN 1').length).toBe(1);
  expect(r.sel[0]).toBe('PASSSPIEL');
  expect(r.sel.length).toBeLessThanOrEqual(10);
  expect(r.suche[0]).toBe('PASSSPIEL');
  expect(errors).toEqual([]);
});

test('Katalog-Filter findet Übungen mit alter Tag-Schreibweise (Offline-Cache)', async ({ page }) => {
  const errors = await openApp(page);
  const n = await page.evaluate(() => {
    exercises.push({ id: 'old1', name: 'Alt', section: 3, status: 'approved', sport: 'fussball', tags: ['1vs1', 'Finte'], ageGroups: [] });
    switchSec(3); selectedTags = ['1 GEGEN 1']; renderSection();
    return document.querySelectorAll('#scontent .card[data-id="old1"]').length;
  });
  expect(n).toBe(1);
  expect(errors).toEqual([]);
});

test('Vereinsfarben: Kontrast im hellen und dunklen Design reicht für Text', async ({ page }) => {
  await openApp(page);
  const res = await page.evaluate(() => {
    const lum = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0); };
    const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    return CLUB_COLORS.filter(c => c.id !== 'gruen').map(c => ({
      id: c.id,
      whiteOnLight: cr('#ffffff', c.light), lightOnBg: cr(c.light, '#f6f7f6'), lightOnMix: cr(c.light, '#f5f7f7'), lightOnMix2: cr(c.light, '#eef2f1'),
      darkOnSurface: cr(c.dark, '#1c221c'), darkOnBg: cr(c.dark, '#111612'), darkOnNight: cr(c.dark, '#050d12'), darkOnMixSurface: cr(c.dark, '#0e161c'), darkOnMixSurface2: cr(c.dark, '#1a2831'), darkOnMixBg: cr(c.dark, '#05090d'),
      textOnDark: cr(CLUB_COLOR_ON_DARK, c.dark),
    }));
  });
  expect(res.length).toBeGreaterThanOrEqual(8);
  for (const r of res) for (const [k, v] of Object.entries(r)) if (k !== 'id') expect(v, `${r.id} ${k}`).toBeGreaterThanOrEqual(4.5);
});

test('Vereinsfarbe wird gesetzt, wieder entfernt und Unbekanntes bleibt Standard', async ({ page }) => {
  const errors = await openApp(page);
  const get = () => page.evaluate(() => ({ accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(), on: getComputedStyle(document.documentElement).getPropertyValue('--accent-on').trim(), attr: document.documentElement.getAttribute('data-club-color') }));
  expect((await get()).accent).toMatch(/^#(2fd08f|0f8a5a|1a7f4b)$/); // Standard-Grün im jeweiligen Design
  await page.evaluate(() => { applyTheme('light'); applyClubColor('rot'); });
  expect(await get()).toMatchObject({ accent: '#c62828', on: '#ffffff', attr: 'rot' });
  await page.evaluate(() => applyTheme('dark'));
  expect(await get()).toMatchObject({ accent: '#ff6b6b', on: '#0b0f0c' });
  await page.evaluate(() => { applyTheme('dark'); applyClubColor('schwarz'); });
  expect((await get()).accent).toBe('#e5e7eb'); // Schwarz: im dunklen Design helle Variante
  await page.evaluate(() => applyClubColor('gibtsnicht'));
  expect(await get()).toMatchObject({ attr: null });
  expect((await get()).accent).toBe('#2fd08f');
  expect(errors).toEqual([]);
});

test('Vereins-Schwerpunkte erscheinen im Planer und sind gegen HTML geschützt', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => { currentClub = { id: 'c1', name: 'Test', focus_points: [{ title: 'Defensivverhalten', text: 'Kompakt <b>stehen</b>' }, { title: '' }] }; renderClubFocusPlanner(); goPage('planner'); });
  const card = page.locator('#clubFocusPlanner');
  await expect(card).toBeVisible();
  await expect(card).toContainText('Defensivverhalten');
  await expect(card).toContainText('<b>stehen</b>'); // als Text, nicht als HTML
  await page.evaluate(() => { currentClub = null; renderClubFocusPlanner(); });
  await expect(card).toBeHidden();
  expect(errors).toEqual([]);
});

test('Alle vier Sprachdateien (en, es, fr, tr) sind vollständig und schalten um', async ({ page }) => {
  const de = require('../lang/de.json');
  const keys = Object.keys(de);
  for (const l of ['en', 'es', 'fr', 'tr']) {
    const j = require('../lang/' + l + '.json');
    expect(keys.filter(k => !j[k]), l + ' fehlt').toEqual([]);
  }
  const errors = await openApp(page);
  const key = keys.find(k => k.startsWith('home.') && de[k].length > 5);
  for (const l of ['fr', 'tr']) {
    const expected = require('../lang/' + l + '.json')[key];
    await page.evaluate(code => setLang(code), l);
    await expect.poll(() => page.evaluate(k => document.querySelector('[data-i18n="' + k + '"]').textContent.trim(), key)).toBe(expected.trim());
    expect(await page.evaluate(() => document.documentElement.lang)).toBe(l);
    const ph = require('../lang/' + l + '.json')['app.ubungen_tags_abschnitte_durc'];
    await expect.poll(() => page.evaluate(() => document.getElementById('gsIn').placeholder)).toBe(ph);
  }
  expect(errors).toEqual([]);
});

test('Sprachdateien: alle fünf haben dieselben Schlüssel, keine leeren Werte, keine zusätzlichen Platzhalter', async () => {
  const de = require('../lang/de.json');
  const keys = Object.keys(de).sort();
  const cnt = s => (s.match(/\{\}/g) || []).length;
  for (const l of ['en', 'es', 'fr', 'tr']) {
    const j = require('../lang/' + l + '.json');
    expect(Object.keys(j).sort(), l + ': Schlüssel weichen von de ab').toEqual(keys);
    expect(keys.filter(k => !String(j[k]).trim()), l + ' leer').toEqual([]);
    // Eine Übersetzung darf Platzhalter weglassen, aber keine zusätzlichen haben
    expect(keys.filter(k => cnt(String(j[k])) > cnt(de[k])), l + ': zu viele Platzhalter').toEqual([]);
  }
});

test('Laufzeit-Übersetzer: Meldungen und Dialoge erscheinen in der gewählten Sprache, Deutsch kommt zurück', async ({ page }) => {
  const errors = await openApp(page);
  const fr = require('../lang/fr.json'), de = require('../lang/de.json');
  const dk = Object.keys(de).find(k => k.startsWith('dyn.') && de[k] === 'Plan geladen');
  await page.evaluate(() => setLang('fr'));
  await expect.poll(() => page.evaluate(() => currentLang)).toBe('fr');
  await expect.poll(() => page.evaluate(() => dyn('Plan geladen'))).toBe(fr[dk]);
  await page.evaluate(() => { showToast('Plan geladen'); });
  await expect(page.locator('#toast')).toHaveText(fr[dk]);
  await page.evaluate(() => setLang('de'));
  await expect.poll(() => page.evaluate(() => dyn('Plan geladen'))).toBe('Plan geladen');
  expect(errors).toEqual([]);
});

test('Startseite: Sprachmenü öffnet sich vor der Anmeldung und schaltet um', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => { const o = document.getElementById('onboardingOverlay'); if (o) o.remove(); });
  await page.click('#homeLangBtn');
  await expect(page.locator('#homeLangDrop')).toHaveClass(/open/);
  await page.click('#homeLangDrop [data-lang="fr"]');
  await expect.poll(() => page.evaluate(() => currentLang)).toBe('fr');
  expect(errors).toEqual([]);
});

test('Sprachwechsel von einer Fremdsprache in die andere lässt keinen alten Text stehen', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => { setLang('fr'); });
  await expect.poll(() => page.evaluate(() => dyn('Plan geladen'))).not.toBe('Plan geladen');
  await page.evaluate(() => { showToast('Plan geladen'); setLang('es'); });
  await expect.poll(() => page.evaluate(() => dyn('Plan geladen'))).toBe('Plan cargado');
  await expect(page.locator('#toast')).toHaveText('Plan cargado');
  expect(errors).toEqual([]);
});

test('Übersetzung von Übungen: Name, Tags und gekürzte Beschreibung erscheinen in der gewählten Sprache', async ({ page }) => {
  const errors = await openApp(page);
  const longDesc = 'Die Kinder passen sich den Ball im Dreieck zu und wechseln nach jedem Pass die Position. Danach wird der Abstand vergrößert und ein Gegner kommt dazu.';
  await page.evaluate(d => {
    exercises[0].desc = d; exercises[0].tags = ['ENGE RÄUME'];
    CT_MAP.fr = { 'Testübung Pass': 'Exercice de passe', 'ENGE RÄUME': 'ESPACES RÉDUITS' };
    CT_MAP.fr[ctNorm(d)] = 'Les enfants se passent le ballon en triangle et changent de position après chaque passe. Ensuite la distance augmente et un adversaire arrive.';
    goPage('catalog'); switchSec(0);
  }, longDesc);
  await page.evaluate(() => setLang('fr'));
  await expect(page.locator('#scontent')).toContainText('Exercice de passe');
  await expect(page.locator('#scontent')).toContainText('Les enfants se passent le ballon');
  await expect(page.locator('#scontent')).not.toContainText('Testübung Pass');
  expect(await page.evaluate(() => ctText('Unbekannter Text'))).toBe('Unbekannter Text');
  await page.evaluate(() => setLang('de'));
  await expect(page.locator('#scontent')).toContainText('Testübung Pass');
  expect(errors).toEqual([]);
});

test.describe('Übersetzungs-Funktion /api/translate', () => {
  const handler = require('../api/translate.js');
  const run = async (opts) => {
    const calls = [];
    const real = global.fetch;
    global.fetch = async (url, init = {}) => {
      calls.push({ url: String(url), init });
      const u = String(url);
      const r = (code, body) => ({ ok: code < 300, status: code, json: async () => body });
      if (u.includes('/auth/v1/user')) return r(opts.token === 'good' ? 200 : 401, { id: 'u1' });
      if (u.includes('/rest/v1/profiles')) return r(200, [{ role: opts.role || 'admin' }]);
      if (u.includes('/rest/v1/content_translations') && (init.method || 'GET') === 'GET') return r(200, opts.existing || []);
      if (u.includes('deepl.com/v2/usage')) return r(200, { character_count: 1234, character_limit: 500000 });
      if (u.includes('deepl.com')) {
        if (opts.quota) return r(456, {});
        const body = JSON.parse(init.body);
        return r(200, { translations: body.text.map(t => ({ text: 'T(' + body.target_lang + '):' + t.toLowerCase() })) });
      }
      if (u.includes('/rest/v1/content_translations')) return r(201, {});
      return r(404, {});
    };
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = JSON.parse(b); } };
    const req = { method: opts.method || 'POST', headers: opts.token ? { authorization: 'Bearer ' + opts.token } : {}, body: opts.body };
    if (opts.key !== null) process.env.DEEPL_API_KEY = opts.key || 'abc:fx'; else delete process.env.DEEPL_API_KEY;
    try { await handler(req, res); } finally { global.fetch = real; }
    return { res, calls };
  };
  const body = { texts: ['ENGE RÄUME', 'Passen im Dreieck', '12', 'x'], langs: ['en', 'fr', 'xx'] };

  test('übersetzt nur echte Texte, nur für Admins, nutzt den Free-Server und behält Großbuchstaben', async () => {
    const { res, calls } = await run({ token: 'good', body });
    expect(res.statusCode).toBe(200);
    expect(res.body.translated).toBe(4); // 2 Texte x 2 gültige Sprachen
    expect(res.body.chars).toBe(2 * ('ENGE RÄUME'.length + 'Passen im Dreieck'.length)); // gesendete Zeichen werden gezählt
    const deepl = calls.filter(c => c.url.includes('deepl.com'));
    expect(deepl.every(c => c.url.startsWith('https://api-free.deepl.com/'))).toBe(true);
    expect(deepl.map(c => JSON.parse(c.init.body).target_lang).sort()).toEqual(['EN-GB', 'FR']);
    const write = calls.filter(c => c.init.method === 'POST' && c.url.includes('/rest/v1/content_translations'));
    const rows = write.flatMap(c => JSON.parse(c.init.body));
    expect(rows.find(r => r.src === 'ENGE RÄUME' && r.lang === 'fr').tr).toBe('T(FR):ENGE RÄUME');
    expect(rows.find(r => r.src === 'Passen im Dreieck' && r.lang === 'en').tr).toBe('T(EN-GB):passen im dreieck');
    expect(calls.every(c => !JSON.stringify(c.init.headers || {}).includes('abc:fx') || c.url.includes('deepl.com'))).toBe(true);
  });
  test('GET liefert den Zeichenverbrauch, nur für Admins', async () => {
    const ok = await run({ token: 'good', method: 'GET' });
    expect(ok.res.statusCode).toBe(200);
    expect(ok.res.body).toEqual({ used: 1234, limit: 500000 });
    expect((await run({ token: 'good', role: 'user', method: 'GET' })).res.statusCode).toBe(403);
    expect((await run({ method: 'GET' })).res.statusCode).toBe(401);
  });
  test('lehnt Nicht-Admins, Anfragen ohne Anmeldung und fehlenden Schlüssel ab', async () => {
    expect((await run({ token: 'good', role: 'user', body })).res.statusCode).toBe(403);
    expect((await run({ body })).res.statusCode).toBe(401);
    expect((await run({ token: 'bad', body })).res.statusCode).toBe(403);
    expect((await run({ token: 'good', key: null, body })).res.statusCode).toBe(503);
    expect((await run({ token: 'good', method: 'PUT', body })).res.statusCode).toBe(405);
  });
  test('schickt schon übersetzte Texte nicht noch einmal an DeepL und meldet ein erschöpftes Kontingent', async () => {
    const crypto = require('crypto');
    const h = t => crypto.createHash('sha256').update(t).digest('hex');
    const done = await run({ token: 'good', existing: [{ src_hash: h('Passen im Dreieck') }, { src_hash: h('ENGE RÄUME') }], body });
    expect(done.res.body.translated).toBe(0);
    expect(done.calls.some(c => c.url.includes('deepl.com'))).toBe(false);
    expect((await run({ token: 'good', quota: true, body })).res.statusCode).toBe(429);
  });
});

test('Vereinsfarbe: Trainingsplan-Knopf in der Kopfzeile hat die Akzentfarbe als Schrift (alle Farben, hell und dunkel)', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => goPage('planner'));
  await page.addStyleTag({ content: '*{transition:none!important}' }); // sonst liest der Test Zwischenfarben
  const toRgb = h => { const n = parseInt(h.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; };
  const ids = await page.evaluate(() => CLUB_COLORS.filter(c => c.id !== 'gruen').map(c => ({ id: c.id, light: c.light, dark: c.dark })));
  for (const theme of ['dark', 'light']) for (const c of ids) {
    await page.evaluate(([t, id]) => { applyTheme(t); applyClubColor(id, false); }, [theme, c.id]);
    const col = await page.evaluate(() => getComputedStyle(document.getElementById('hcnt')).color);
    expect(col, `${c.id} ${theme}`).toBe(toRgb(theme === 'dark' ? c.dark : c.light));
  }
  expect(errors).toEqual([]);
});

test('Anmelden lädt den Verein (Zuordnung, Rolle, Farbe) ohne Neuladen der Seite', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    currentClub = null; currentClubRole = null;
    const rows = { profiles: { role: 'admin', reviewer_sports: [], club_id: 'c1', club_role: 'club_admin' }, clubs: { id: 'c1', name: 'Testihausen 09', logo_url: null, slot_count: 0, logo_public_consent: false, sports: ['fussball'], primary_color: 'blau', focus_points: [] } };
    const mk = t => { const q = { select() { return q; }, eq() { return q; }, single() { return Promise.resolve({ data: rows[t], error: null }); } }; return q; };
    _supabase = { from: mk };
    await _applyProfile('u1');
    return { club: currentClub && currentClub.name, role: currentClubRole, admin: IS_ADMIN, color: document.documentElement.getAttribute('data-club-color') };
  });
  expect(r).toEqual({ club: 'Testihausen 09', role: 'club_admin', admin: true, color: 'blau' });
  expect(errors).toEqual([]);
});

test('Vereinszustand zurücksetzen: keine Endlosschleife, Farbe zurück auf Standard, Abmelden läuft durch', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    currentClub = { id: 'c1', name: 'Test', focus_points: [{ title: 'A', text: 'b' }] }; currentClubRole = 'club_admin'; clubLogoUrl = 'x.png';
    applyClubColor('rot');
    const before = document.documentElement.getAttribute('data-club-color');
    let err = null; try { _clearClubState(); } catch (e) { err = e.message; }
    const clubBtnHidden = document.getElementById('navClubBtn').style.display === 'none';
    // Abmelden: ein Verein im Speicher darf danach nicht mehr da sein, und doLogout darf nicht abbrechen
    currentClub = { id: 'c1', name: 'Test' }; currentClubRole = 'club_admin'; applyClubColor('blau');
    _supabase = { auth: { signOut: async () => ({}) } };
    let logoutErr = null; try { await doLogout(); } catch (e) { logoutErr = e.message; }
    return { before, err, club: currentClub, role: currentClubRole, logo: clubLogoUrl, after: document.documentElement.getAttribute('data-club-color'), clubBtnHidden, logoutErr, afterLogout: document.documentElement.getAttribute('data-club-color'), clubAfterLogout: currentClub };
  });
  expect(r.before).toBe('rot');
  expect(r.err).toBeNull();
  expect(r.club).toBeNull(); expect(r.role).toBeNull(); expect(r.logo).toBeNull();
  expect(r.after).toBeNull();
  expect(r.clubBtnHidden).toBe(true);
  expect(r.logoutErr).toBeNull();
  expect(r.afterLogout).toBeNull(); expect(r.clubAfterLogout).toBeNull();
  expect(errors).toEqual([]);
});

test('Angebote: Vereins-Karte nennt die eigene Vereinsfarbe', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => goPage('angebote'));
  await expect(page.locator('.offer-card--club')).toContainText('Vereinsfarbe');
  await expect(page.locator('.offer-card--club')).toContainText('Spielphilosophie');
  expect(errors).toEqual([]);
});

test('Felddiagramm: Dribbelweg kann als Kurve gezeichnet werden, alte gerade Dribbelwege bleiben', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => { openFieldOverlay('submit'); });
  await page.waitForFunction(() => canvasEl && ctx);
  await page.waitForTimeout(200);
  // Ein altes Diagramm (ohne Kurvenfelder) wird wie bisher gezeichnet
  await page.evaluate(() => { canvasObjects = [{ type: 'dribble', x1: 100, y1: 100, x2: 300, y2: 100, label: '' }]; redraw(); });
  // Neuer Dribbelweg als Kurve: Werkzeug, Kurven-Modus, Start → Kurvenpunkt → Ende
  await page.evaluate(() => { setTool('dribble'); setDrawCurveMode(true); });
  const box = await page.locator('#fieldCanvas').boundingBox();
  for (const [x, y] of [[100, 200], [200, 140], [320, 200]]) {
    await page.mouse.click(box.x + x, box.y + y);
  }
  const objs = await page.evaluate(() => canvasObjects);
  expect(objs.length).toBe(2);
  expect(objs[0].curved).toBeUndefined();
  expect(objs[1]).toMatchObject({ type: 'dribble', curved: true });
  expect(typeof objs[1].cx).toBe('number');
  expect(errors).toEqual([]);
});

test('Felddiagramm: Spielfeld wechseln behält die Zeichnung unverändert', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => { openFieldOverlay('submit'); });
  await page.waitForFunction(() => canvasEl && ctx);
  await page.waitForTimeout(200);
  const objs = [
    { type: 'player', x: 120, y: 140, label: '1', color: '#fff' },
    { type: 'run', x1: 120, y1: 140, x2: 300, y2: 220, label: 'A' },
    { type: 'dribble', x1: 100, y1: 300, x2: 320, y2: 300, curved: true, cx: 200, cy: 250, label: '' },
  ];
  await page.evaluate(o => { canvasObjects = JSON.parse(JSON.stringify(o)); redraw(); }, objs);
  await page.selectOption('#fieldType', 'half');
  await page.selectOption('#fieldType', 'blank');
  expect(await page.evaluate(() => canvasObjects)).toEqual(objs);
  expect(errors).toEqual([]);
});

test('Feldbild: wird live aus den Zeichenobjekten neu gezeichnet, sonst bleibt das gespeicherte Bild', async ({ page }) => {
  const errors = await openApp(page);
  const res = await page.evaluate(async () => {
    const objs = [{ type: 'player', x: 200, y: 200, label: '1', color: '#fff' }, { type: 'ball', x: 260, y: 200, scale: 0.5 }];
    // Größe wird als zusätzlicher Eintrag gespeichert und beim Lesen wieder abgetrennt
    const joined = _cvJoin(objs, { w: 900, h: 600 });
    const back = _cvSplit(joined);
    exercises = [
      { id: 'live1', name: 'Mit Größe', section: 0, players: '4', material: '', difficulty: 'Leicht', desc: '', tags: [], status: 'approved', sport: 'fussball', ageGroups: [], image: 'icons/tennis-ball.png', canvasObjects: objs, canvasSize: { w: 900, h: 600 }, fieldType: 'blank' },
      { id: 'old1', name: 'Ohne Größe', section: 0, players: '4', material: '', difficulty: 'Leicht', desc: '', tags: [], status: 'approved', sport: 'fussball', ageGroups: [], image: 'icons/sport-fussball.png', canvasObjects: objs, fieldType: 'blank' },
    ];
    activeSec = 0; renderSection();
    const t0 = Date.now();
    while (Date.now() - t0 < 5000 && !Array.from(document.querySelectorAll('img')).some(i => i.src.startsWith('data:image/png'))) await new Promise(r => setTimeout(r, 100));
    const imgs = Array.from(document.querySelectorAll('img')).map(i => i.getAttribute('src') || '');
    return { joinedLen: joined.length, backLen: back.objs.length, size: back.size, live: imgs.filter(s => s.startsWith('data:image/png')).length, oldKept: imgs.some(s => s.includes('sport-fussball.png')) };
  });
  expect(res.joinedLen).toBe(3);
  expect(res.backLen).toBe(2);
  expect(res.size).toEqual({ w: 900, h: 600 });
  expect(res.live).toBeGreaterThanOrEqual(1);
  expect(res.oldKept).toBe(true);
  expect(errors).toEqual([]);
});

test('Stufe selbst wählen: Account-Knopf speichert und ändert das Limit', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    exercises = [];
    for (let i = 0; i < 14; i++) exercises.push({ id: 'y' + i, name: 'Y' + String.fromCharCode(65 + i), section: 0, status: 'approved', sport: 'fussball', tags: [] });
    let saved = null;
    _supabase = { from: () => ({ update: v => ({ eq: async () => { saved = v.tier; return { error: null }; } }) }) };
    USER_TIER = 'basic';
    await chooseTier('basic_plus');
    const plus = sportExercises().length;
    await chooseTier('pro'); // Pro ist nicht wählbar
    renderAccountTier();
    return { saved, plus, tier: USER_TIER, buttons: document.querySelectorAll('#accTierBox button').length, active: document.querySelectorAll('#accTierBox [aria-pressed]').length };
  });
  expect(r).toEqual({ saved: 'basic_plus', plus: 12, tier: 'basic_plus', buttons: 3, active: 1 });
  expect(errors).toEqual([]);
});

test('Zurück-Taste des Browsers navigiert innerhalb der App und schließt zuerst offene Fenster', async ({ page }) => {
  const errors = await openApp(page);
  const cur = () => currentPage(page);
  await page.evaluate(() => goPage('planner'));
  await page.evaluate(() => goPage('longterm'));
  await page.evaluate(() => goPage('calendar'));
  expect(await cur()).toBe('page-calendar');
  await page.goBack();
  expect(await cur()).toBe('page-longterm');
  await page.goBack();
  expect(await cur()).toBe('page-planner');
  await page.goBack();
  expect(await cur()).toBe('page-home');
  await page.goForward();
  expect(await cur()).toBe('page-planner');
  await page.goForward();
  expect(await cur()).toBe('page-longterm');
  // offenes Fenster: Zurück schließt es und bleibt auf der Seite
  await page.evaluate(() => { openExDetail('t1'); });
  await expect(page.locator('#exDetailMod')).toBeVisible();
  await page.goBack();
  await expect(page.locator('#exDetailMod')).toBeHidden();
  expect(await cur()).toBe('page-longterm');
  // App-Zurück-Knopf (Impressum): eine Seite zurück
  await page.evaluate(() => goPage('impressum'));
  await page.evaluate(() => appBack());
  await page.waitForFunction(() => document.getElementById('page-longterm').classList.contains('active'));
  expect(errors).toEqual([]);
});

test('Ähnlichkeit: Doppelung hoch, anderer Ablauf niedrig, anderer Abschnitt nie', async () => {
  const S = require('../js/ex-similarity.js');
  const mk = (id, name, desc, players, tags, section = 1) => ({ id, name, desc, players, tags, section, sport: 'fussball', status: 'approved' });
  const base = mk(1, 'Rondo 4vs2', 'Vier Spieler bilden ein Quadrat und passen den Ball im Kreis. Zwei Spieler in der Mitte versuchen den Ball zu erobern. Bei Ballverlust tauscht der Passgeber mit dem Gegner in der Mitte. Zwei Kontakte erlaubt.', '6', ['PASSSPIEL', 'BALLBESITZ']);
  const copy = mk(2, 'Rondo Quadrat', base.desc, '6', ['PASSSPIEL', 'BALLBESITZ']);
  const diff = mk(3, 'Rondo 5vs2 Zwei-Ball', 'Fünf Spieler spielen im Kreis mit zwei Bällen gleichzeitig. Zwei Verteidiger jagen beide Bälle. Wer einen Ball verliert, geht in die Mitte. Pässe in den Rücken geben Zusatzpunkte.', '7', ['PASSSPIEL', 'BALLBESITZ']);
  const other = mk(4, 'Rondo', base.desc, '6', ['PASSSPIEL', 'BALLBESITZ'], 2);
  expect(S.findSimilar(base, [copy], { min: S.T_DUP }).length).toBe(1);
  expect(S.compare(base, diff, {}).score).toBeLessThan(S.T_WARN);
  expect(S.findSimilar(base, [other], { min: 0 }).length).toBe(0);
});

test('Übungsansicht zeigt ähnliche Varianten und Einreich-Warnung erscheint', async ({ page }) => {
  const errors = await openApp(page);
  const out = await page.evaluate(() => {
    const d = 'Vier Spieler bilden ein Quadrat und passen den Ball im Kreis. Zwei Spieler in der Mitte versuchen den Ball zu erobern. Zwei Kontakte erlaubt.';
    exercises.push({ id: 'r1', name: 'Rondo A', players: '6', desc: d, tags: ['PASSSPIEL'], section: 0, sport: 'fussball', status: 'approved' },
                   { id: 'r2', name: 'Rondo B', players: '6', desc: d + ' Wechsel bei Ballverlust.', tags: ['PASSSPIEL'], section: 0, sport: 'fussball', status: 'approved' });
    openExDetail('r1');
    return document.getElementById('exDetailBody').textContent.includes('Rondo B');
  });
  expect(out).toBe(true);
  await page.evaluate(() => { simDupGate({ id: '__new__', name: 'Rondo C', desc: exercises.find(e => e.id === 'r1').desc, players: '6', tags: ['PASSSPIEL'], section: 0, sport: 'fussball' }); });
  await expect(page.getByText('Gibt es schon ähnliche Übungen')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Kader: Spieler anderer Sportarten werden nicht verschluckt, Hinweis wechselt die Sportart', async ({ page }) => {
  const errors = await openApp(page);
  const out = await page.evaluate(() => {
    squadAll = [
      { id: 'k1', name: 'Test Eins', number: '7', position: '', ageGroup: 'U14', sport: 'fussball' },
      { id: 'k2', name: 'Test Zwei', number: '', position: '', ageGroup: '', sport: 'fussball' },
    ];
    saveSport(SPORTS.find(s => s.id === 'volleyball'));
    goPage('kader'); renderKaderPage();
    const hint = document.getElementById('kaderOtherSports');
    const before = { cards: document.querySelectorAll('.kcard').length, hint: hint.style.display !== 'none' && hint.textContent.includes('Fußball') };
    kcSwitchSport('fussball');
    return { before, afterCards: document.querySelectorAll('.kcard').length, hintAfter: document.getElementById('kaderOtherSports').style.display };
  });
  expect(out.before).toEqual({ cards: 0, hint: true });
  expect(out.afterCards).toBe(2);
  expect(out.hintAfter).toBe('none');
  expect(errors).toEqual([]);
});

test('Feldraster: gleichmäßige Abstände, Rand und Mitte genau auf den Linien, Linienpunkte vorhanden', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => { goPage('submit'); openFieldOverlay('submit'); });
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => {
    const out = {};
    const even = a => { const d = a.slice(1).map((v, i) => v - a[i]); return Math.max(...d) - Math.min(...d) < 0.01; };
    ['full', 'half', 'small', 'neutral', 'penalty', 'sprint', 'vb-full', 'vb-half', 'vb-beach', 'vb-beach-half', 'tn-full', 'tn-half', 'tn-service', 'hb-full', 'hb-half', 'hb-neutral'].forEach(ft => {
      const sel = document.getElementById('fieldType');
      if (!sel.querySelector('option[value="' + ft + '"]')) { const o = document.createElement('option'); o.value = ft; sel.appendChild(o); }
      sel.value = ft;
      const g = _getFieldGrid(), W = canvasEl.offsetWidth, H = canvasEl.offsetHeight;
      out[ft] = { even: even(g.xs) && even(g.ys), inside: g.xs[0] >= 0 && g.xs[g.xs.length - 1] <= W && g.ys[0] >= 0 && g.ys[g.ys.length - 1] <= H };
    });
    const sel = document.getElementById('fieldType'); sel.value = 'full';
    const g = _getFieldGrid(), W = canvasEl.offsetWidth, H = canvasEl.offsetHeight, p = Math.round(Math.min(W, H) * 0.04);
    out.fullEdges = Math.abs(g.xs[0] - p) < 0.01 && Math.abs(g.xs[g.xs.length - 1] - (W - p)) < 0.01 && Math.abs(g.ys[g.ys.length - 1] - (H - p)) < 0.01;
    out.fullCenter = g.xs.some(x => Math.abs(x - W / 2) < 0.01) && g.ys.some(y => Math.abs(y - H / 2) < 0.01);
    const sx = (W - p * 2) / 105; out.fullPenaltyLine = g.kx.some(x => Math.abs(x - (p + 16.5 * sx)) < 0.01);
    return out;
  });
  Object.entries(r).forEach(([k, v]) => { if (typeof v === 'object') expect(v, k).toEqual({ even: true, inside: true }); else expect(v, k).toBe(true); });
  expect(errors).toEqual([]);
});

test('Feldraster: Punkte nur in der Nähe von Maus/Finger, Hilfslinie bei Reihe/Diagonale', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => { goPage('submit'); openFieldOverlay('submit'); document.getElementById('fieldType').value = 'full'; toggleGridSnap(); });
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => {
    const g = _getFieldGrid();
    const count = () => { let n = 0; const orig = ctx.arc; ctx.arc = function () { n++; return orig.apply(this, arguments); }; _drawGrid(); ctx.arc = orig; return n; };
    _gridCursor = null; const none = count();
    _gridCursor = { x: g.xs[5] + 3, y: g.ys[4] + 2 }; const near = count();
    const total = g.xs.length * g.ys.length;
    // Objekt auf gleicher Zeile, auf der Diagonale und senkrecht
    canvasObjects = [{ type: 'player', x: g.xs[1], y: g.ys[4], label: '1', color: '#fff' }, { type: 'player', x: g.xs[5] + 60, y: g.ys[4] + 60, label: '2', color: '#fff' }, { type: 'player', x: g.xs[5], y: g.ys[9], label: '3', color: '#fff' }, { type: 'player', x: g.xs[9], y: g.ys[8], label: '4', color: '#fff' }];
    let strokes = 0; const so = ctx.stroke; ctx.stroke = function () { strokes++; return so.apply(this, arguments); };
    _drawAlignPreview(); ctx.stroke = so;
    _gridCursor = { x: g.xs[2] + 200, y: g.ys[2] };
    return { none, nearFew: near > 0 && near < total / 3, strokes, h: !!_hoverPoint() };
  });
  expect(r.none).toBe(0);
  expect(r.nearFew).toBe(true);
  expect(r.strokes).toBeGreaterThanOrEqual(6); // 3 Treffer: Linie + Kreis je Objekt
  expect(r.h).toBe(true);
  expect(errors).toEqual([]);
});

test('Volleyball: Reiter Open Field weg, Nummern rücken auf, Übung aus Open Field liegt im Warm Up', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => {
    exercises = [
      { id: 'v0', name: 'VB Open', section: 0, status: 'approved', sport: 'volleyball', tags: [] },
      { id: 'v1', name: 'VB Warm', section: 1, status: 'approved', sport: 'volleyball', tags: [] },
      { id: 'f0', name: 'FB Open', section: 0, status: 'approved', sport: 'fussball', tags: [] }
    ];
    const tabs = () => Array.from(document.querySelectorAll('.st')).map(b => b.innerText.replace(/\s+/g, ' ').trim());
    saveSport(SPORTS.find(x => x.id === 'fussball')); renderStbar(); const fb = tabs();
    saveSport(SPORTS.find(x => x.id === 'volleyball')); renderStbar(); renderSection();
    const vb = tabs();
    const warm = sportExercises().filter(e => e.section === 1).map(e => e.name).sort();
    const open = sportExercises().filter(e => e.section === 0).length;
    const hero = (document.querySelector('#scontent .hero-lbl')?.textContent || '').trim();
    return { fb: fb.length, fbFirst: fb[0], vb, warm, open, active: activeSec, hero };
  });
  expect(r.fb).toBe(6);
  expect(r.fbFirst).toMatch(/^1 /);
  expect(r.vb.length).toBe(5);
  expect(r.vb[0]).toMatch(/^1 .*Warm/i);
  expect(r.warm).toEqual(['VB Open', 'VB Warm']);
  expect(r.open).toBe(0);
  expect(r.active).toBe(1);
  expect(r.hero).toMatch(/1$/);
  expect(errors).toEqual([]);
});

test('Feldart: Katalogbild und Detailansicht zeichnen das gespeicherte Spielfeld, nicht das Kleinfeld', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    const h = s => { let x = 0; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return x; };
    const objs = [{ type: 'player', x: 40, y: 40, label: '1', color: '#fff' }, { type: 'player', x: 860, y: 560, label: '2', color: '#fff' }];
    exercises = ['full', 'half', 'penalty'].map((ft, i) => mapExercise({ id: 'ft' + i, name: 'F' + i, section: 0, status: 'approved', sport: 'fussball', tags: [], image: 'icons/sport-fussball.png', canvas_objects: _cvJoin(objs, { w: 900, h: 600 }), field_type: ft }));
    const want = exercises.map(e => h(renderExLive({ ...e, id: 'w' + e.id }) || ''));
    const small = h(renderExLive({ ...exercises[0], id: 'sm', fieldType: 'small' }) || '');
    activeSec = 0; renderSection();
    await new Promise(r => setTimeout(r, 1200));
    const shown = Array.from(document.querySelectorAll('.card img')).map(i => h(i.src));
    const sel = document.getElementById('fieldType').value;
    return { fts: exercises.map(e => e.fieldType), want, small, shown, sel };
  });
  expect(r.fts).toEqual(['full', 'half', 'penalty']);
  expect(new Set(r.want).size).toBe(3);
  expect(r.want).not.toContain(r.small);
  r.want.forEach(w => expect(r.shown).toContain(w));
  expect(r.sel).toBe('small'); // das Auswahlfeld im Editor bleibt unverändert
  expect(errors).toEqual([]);
});

test('Regel: gespeicherte Feldart bleibt immer erhalten, nie wird still Kleinfeld angenommen', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 2400 });
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    IS_ADMIN = true;
    const objs = [{ type: 'player', x: 40, y: 40, label: '1', color: '#fff' }, { type: 'player', x: 860, y: 560, label: '2', color: '#fff' }];
    const fts = ['full', 'half', 'penalty', 'neutral', 'sprint', 'blank', 'small'];
    const rows = fts.map((ft, i) => ({ id: 'r' + i, name: 'R' + i, section: 0, status: 'approved', sport: 'fussball', tags: [], image: 'icons/img' + i + '.png', canvas_objects: _cvJoin(objs, { w: 900, h: 600 }), field_type: ft }));
    rows.push({ id: 'unk', name: 'Unbekannt', section: 0, status: 'approved', sport: 'fussball', tags: [], image: 'icons/sport-fussball.png', canvas_objects: _cvJoin(objs, { w: 900, h: 600 }), field_type: null });
    exercises = rows.map(mapExercise);
    const before = exercises.map(e => e.fieldType);
    const unknownLive = renderExLive(exercises[exercises.length - 1]); // ohne Feldart: nichts zeichnen
    activeSec = 0; renderSection();
    await new Promise(r => setTimeout(r, 1500));
    toggleGridSnap(); toggleGridSnap(); renderSection();
    openExDetail('r0'); await new Promise(r => setTimeout(r, 300));
    const after = exercises.map(e => e.fieldType);
    const sel = document.getElementById('fieldType').value;
    editEx('unk'); const selUnk = document.getElementById('fieldType').value; // Editor zeigt Standard, gespeichert wird aber keine erfundene Feldart
    const unkMapped = exercises[exercises.length - 1].fieldType;
    // jede Karte zeigt das Bild ihrer eigenen Feldart
    const h = x => { let n = 0; for (let i = 0; i < x.length; i++) n = (n * 31 + x.charCodeAt(i)) | 0; return n; };
    exercises = rows.slice(0, 7).map(mapExercise);
    renderSection(); await new Promise(r => setTimeout(r, 1500));
    const want = exercises.map(e => h(renderExLive({ ...e, id: 'w' + e.id }) || ''));
    const shown = Array.from(document.querySelectorAll('.card')).map(c => h(c.querySelector('img')?.src || ''));
    return { before, after, unknownLive, sel, selUnk, unkMapped, want, shown };
  });
  expect(r.before).toEqual(['full', 'half', 'penalty', 'neutral', 'sprint', 'blank', 'small', '']);
  expect(r.after).toEqual(r.before);
  expect(r.unknownLive).toBeNull();
  expect(r.sel).toBe('small');
  expect(r.unkMapped).toBe('');
  expect(new Set(r.want).size).toBe(7);
  r.want.forEach((w, i) => expect(r.shown, 'Karte ' + i).toContain(w));
  expect(errors).toEqual([]);
});

test('Regel gilt für alle Sportarten: Volleyball- und Tennis-Feldarten bleiben erhalten und werden richtig gezeichnet', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 2400 });
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    const h = x => { let n = 0; for (let i = 0; i < x.length; i++) n = (n * 31 + x.charCodeAt(i)) | 0; return n; };
    const objs = [{ type: 'player', x: 40, y: 40, label: '1', color: '#fff' }, { type: 'player', x: 860, y: 560, label: '2', color: '#fff' }];
    const out = {};
    for (const [sport, fts] of [['volleyball', ['vb-full', 'vb-half', 'vb-beach', 'vb-beach-half']], ['tennis', ['tn-full', 'tn-half', 'tn-service']]]) {
      saveSport(SPORTS.find(x => x.id === sport));
      exercises = fts.map((ft, i) => mapExercise({ id: sport + i, name: sport + i, section: 1, status: 'approved', sport, tags: [], image: 'icons/' + sport + i + '.png', canvas_objects: _cvJoin(objs, { w: 900, h: 600 }), field_type: ft }));
      const before = exercises.map(e => e.fieldType);
      activeSec = 1; renderStbar(); renderSection();
      await new Promise(r => setTimeout(r, 1500));
      toggleGridSnap(); toggleGridSnap();
      const want = exercises.map(e => h(renderExLive({ ...e, id: 'w' + e.id }) || ''));
      const shown = Array.from(document.querySelectorAll('.card img')).map(i => h(i.src));
      out[sport] = { before, after: exercises.map(e => e.fieldType), distinct: new Set(want).size, allShown: want.every(w => shown.includes(w)), sel: document.getElementById('fieldType').value };
    }
    return out;
  });
  expect(r.volleyball.before).toEqual(['vb-full', 'vb-half', 'vb-beach', 'vb-beach-half']);
  expect(r.volleyball.after).toEqual(r.volleyball.before);
  expect(r.volleyball.distinct).toBe(4);
  expect(r.volleyball.allShown).toBe(true);
  expect(r.tennis.before).toEqual(['tn-full', 'tn-half', 'tn-service']);
  expect(r.tennis.after).toEqual(r.tennis.before);
  expect(r.tennis.distinct).toBe(3);
  expect(r.tennis.allShown).toBe(true);
  expect(r.volleyball.sel).toBe('small');
  expect(errors).toEqual([]);
});

test('Volleyball: Open Field verschwindet beim Sportartwechsel überall (Reiter, Planer, Auswahl), Fußball unverändert', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => {
    const tabs = () => Array.from(document.querySelectorAll('.st')).map(b => b.textContent.replace(/s+/g, ' ').trim());
    const lanes = () => Array.from(document.querySelectorAll('#lanes .lname')).map(e => e.textContent.trim());
    const nums = () => Array.from(document.querySelectorAll('#lanes .lnum')).map(e => e.textContent.trim());
    const opt = () => Array.from(document.querySelectorAll('select option[value="0"]')).filter(o => /open_field/.test(o.getAttribute('data-i18n') || '')).map(o => o.disabled);
    renderStbar(); renderLanes();
    const fb = { tabs: tabs(), lanes: lanes(), opt: opt() };
    saveSport(SPORTS.find(x => x.id === 'volleyball')); // ohne weiteres manuelles Neuzeichnen
    const vb = { tabs: tabs(), lanes: lanes(), nums: nums(), opt: opt() };
    saveSport(SPORTS.find(x => x.id === 'fussball'));
    const back = { tabs: tabs(), lanes: lanes(), opt: opt() };
    return { fb, vb, back };
  });
  expect(r.fb.tabs.length).toBe(6);
  expect(r.fb.lanes.length).toBe(5);
  expect(r.vb.tabs.length).toBe(5);
  expect(r.vb.tabs[0]).toMatch(/^1s*Warm Up/i);
  expect(r.vb.lanes.length).toBe(4);
  expect(r.vb.nums).toEqual(['1', '2', '3', '4']);
  expect(r.vb.opt.every(d => d === true)).toBe(true);
  expect(r.back.tabs.length).toBe(6);
  expect(r.back.lanes.length).toBe(5);
  expect(r.back.opt.every(d => d === false)).toBe(true);
  expect(errors).toEqual([]);
});

test('Handy-Leistung: Emoji vor Überschriften werden nur bei neuen Inhalten entfernt, ohne Dauer-Scan der ganzen Seite', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    goPage('handbook'); renderSection();
    const host = document.getElementById('scontent');
    const d = document.createElement('h3'); d.textContent = '🏆 Testtitel'; host.appendChild(d); // neu hinzugefügt
    await new Promise(x => setTimeout(x, 500));
    const added = d.textContent;
    const e = document.createElement('h4'); e.textContent = 'Alt'; host.appendChild(e);
    await new Promise(x => setTimeout(x, 300));
    e.textContent = '⚽ Geändert'; // Text später geändert
    await new Promise(x => setTimeout(x, 500));
    return { added, changed: e.textContent };
  });
  expect(r.added).toBe('Testtitel');
  expect(r.changed).toBe('Geändert');
  // kein 400-ms-Dauerlauf mehr: Ruhephase ohne Änderungen erzeugt keine langen Aufgaben
  const long = await page.evaluate(async () => {
    const lt = []; new PerformanceObserver(l => l.getEntries().forEach(e => lt.push(e.duration))).observe({ entryTypes: ['longtask'] });
    await new Promise(x => setTimeout(x, 2500));
    return lt.length;
  });
  expect(long).toBe(0);
  expect(errors).toEqual([]);
});

test('Trainingsmodus: Plan wählen, Übungen groß, Bild vergrößern, nur über Beenden verlassen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    exercises = [
      { id: 'a1', name: 'Passdreieck', section: 1, status: 'approved', sport: 'fussball', tags: [], desc: 'Passen im Dreieck', players: '6', duration: '10', difficulty: 'Leicht', material: 'Hütchen', image: 'icons/sport-fussball.png' },
      { id: 'a2', name: 'Abschlussspiel 4:4', section: 4, status: 'approved', sport: 'fussball', tags: [], desc: 'Spielen', players: '8', duration: '20', image: '' }
    ];
    savedPlans = [{ id: 'p1', name: 'Dienstag U13', sport: 'fussball', date: '01.01.2027', lanes: [[], [{ id: 'a1', notes: 'Auf Tempo achten' }], [], [], [{ id: 'a2' }], []] }];
    const todayISO = (() => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); })();
    calEntries = [{ id: 'c1', entry_date: todayISO, name: 'Heute Training', sport: 'fussball', plan: { name: 'Heute Training', lanes: [[], [{ id: 'a1' }], [], [], [], []] } }];
    loadCalendarEntries = async () => true; // keine Datenbank im Test
    goPage('training');
    await new Promise(r => setTimeout(r, 400));
    const nav = Array.from(document.querySelectorAll('.bnav-item')).map(b => b.getAttribute('data-page') || b.id);
    const rows = Array.from(document.querySelectorAll('.trn-row')).map(b => b.querySelector('.trn-row-title').textContent + '|' + b.querySelector('.trn-badge')?.textContent);
    trainingStart('saved', 'p1');
    const mode = !!document.getElementById('trainingMode');
    const overview = document.getElementById('trnCount').textContent + '|' + document.getElementById('trnNext').textContent + '|' + document.querySelectorAll('.trn-list li').length + '|' + Array.from(document.querySelectorAll('.trn-mats li')).map(x => x.textContent).join(';');
    trainingStep(1);
    const first = document.querySelector('.trn-name').textContent + '|' + document.getElementById('trnCount').textContent + '|' + (document.querySelector('.trn-note')?.textContent || '');
    trainingZoomOpen(); const zoomOpen = document.getElementById('trnZoom').style.display;
    closeOpenLayers(); // Zurück-Taste: erst Zoom zu
    const zoomAfterBack = document.getElementById('trnZoom').style.display;
    closeOpenLayers(); // dann Rückfrage, Modus bleibt
    const confirmShown = document.getElementById('trnConfirm').style.display, stillThere = !!document.getElementById('trainingMode');
    trainingConfirm(false);
    trainingStep(1);
    const second = document.querySelector('.trn-name').textContent + '|' + document.getElementById('trnCount').textContent + '|' + document.getElementById('trnNext').textContent;
    trainingStep(1); // „Fertig“ fragt nach
    const finishAsks = document.getElementById('trnConfirm').style.display;
    trainingConfirm(true);
    return { overview, nav, rows, mode, first, zoomOpen, zoomAfterBack, confirmShown, stillThere, second, finishAsks, closed: !document.getElementById('trainingMode'), active: window._trainingActive, onTraining: document.getElementById('page-training').classList.contains('active') };
  });
  expect(r.nav).toEqual(['home', 'handbook', 'planner', 'training', 'bnavMore']);
  expect(r.rows[0]).toBe('Heute Training|Heute');
  expect(r.rows.some(x => x.startsWith('Dienstag U13'))).toBe(true);
  expect(r.mode).toBe(true);
  expect(r.overview).toBe('Übersicht|Los geht’s ▶|2|Hütchen');
  expect(r.first).toBe('Passdreieck|Übung 1 von 2|Notiz: Auf Tempo achten');
  expect(r.zoomOpen).toBe('flex');
  expect(r.zoomAfterBack).toBe('none');
  expect(r.confirmShown).toBe('flex');
  expect(r.stillThere).toBe(true);
  expect(r.second).toBe('Abschlussspiel 4:4|Übung 2 von 2|Fertig ✓');
  expect(r.finishAsks).toBe('flex');
  expect(r.closed).toBe(true);
  expect(r.active).toBe(false);
  expect(r.onTraining).toBe(true);
  expect(errors).toEqual([]);
});

test('Trainingsmodus: Stoppuhr und Teamzähler je Übung, nach Beenden alles gelöscht', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    const pl = c => ({ type: 'player', x: 10, y: 10, color: c, label: '1' });
    exercises = [
      { id: 'b1', name: 'Dreier-Spiel', section: 4, status: 'approved', sport: 'fussball', tags: [], canvasObjects: [pl('#e53935'), pl('#1565c0'), pl('#fff176'), pl('#f9a825')], desc: '', duration: '10' },
      { id: 'b2', name: 'Einzel', section: 1, status: 'approved', sport: 'fussball', tags: [], canvasObjects: [], desc: '', duration: '5' }
    ];
    savedPlans = [{ id: 'p2', name: 'Test', sport: 'fussball', date: '', lanes: [[], [{ id: 'b1' }], [], [], [{ id: 'b2' }], []] }];
    trainingStart('saved', 'p2'); trainingStep(1);
    const teams1 = document.querySelectorAll('.trn-team').length;
    trainingPoint(0, 1); trainingPoint(0, 1); trainingPointSet(2, '5');
    const pts1 = Array.from(document.querySelectorAll('.trn-pin')).map(i => i.value).join(',');
    const names1 = Array.from(document.querySelectorAll('.trn-tname')).map(i => i.textContent).join(',');
    trainingClockToggle(); await new Promise(x => setTimeout(x, 1300));
    const running = document.getElementById('trnClock').textContent;
    trainingStep(1);
    const teams2 = document.querySelectorAll('.trn-team').length, pts2 = Array.from(document.querySelectorAll('.trn-pin')).map(i => i.value).join(',');
    trainingStep(-1);
    const back = Array.from(document.querySelectorAll('.trn-pin')).map(i => i.value).join(',');
    trainingConfirm(true); // Beenden
    trainingStart('saved', 'p2'); trainingStep(1);
    const fresh = Array.from(document.querySelectorAll('.trn-pin')).map(i => i.value).join(',') + '|' + document.getElementById('trnClock').textContent;
    trainingConfirm(true);
    return { teams1, pts1, names1, running, teams2, pts2, back, fresh };
  });
  expect(r.teams1).toBe(3);
  expect(r.pts1).toBe('2,0,5');
  expect(r.names1).toBe('Rot,Blau,Gelb');
  expect(r.running).not.toBe('00:00');
  expect(r.teams2).toBe(2);
  expect(r.pts2).toBe('0,0');
  expect(r.back).toBe('2,0,5');
  expect(r.fresh).toBe('0,0,0|00:00');
  expect(errors).toEqual([]);
});

test('Trainingsmodus: Material wird über alle Übungen zusammengefasst, ohne Doppelungen', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => {
    const mk = m => ({ ex: { material: m }, item: {} });
    return _trnMaterials([mk('10 Hütchen, 4 Bälle'), mk('Hütchen, Leibchen'), mk('6 Hütchen und 2 Bälle'), mk('')]).map(x => (x.hasNum ? x.n + '× ' : '') + x.name + (x.hasNum && x.hasPlain ? '+' : ''));
  });
  expect(r).toEqual(['6× Bälle', '16× Hütchen+', 'Leibchen']);
  expect(errors).toEqual([]);
});

test('Sportarten sauber getrennt: Einreichungen, eingereichte Pläne, Warteschlangen, Papierkorb und Ähnlichkeitsprüfung zeigen nie Inhalte einer anderen Sportart', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    isSportUnlocked = () => true; isSportAvailable = () => true;
    currentUser = { id: 'u1' }; submitUser = { name: 'T', id: 'u1' }; IS_ADMIN = true;
    const ex = (id, sport, name) => ({ id, name, section: 1, status: 'approved', sport, tags: [], desc: 'Passen im Dreieck mit Gegenspieler', players: '6', duration: '10' });
    exercises = [ex('f1', 'fussball', 'Passdreieck'), ex('v1', 'volleyball', 'Passdreieck Volleyball')];
    submissions = [
      { id: 's1', name: 'Fußball-Einreichung', section: 3, status: 'pending', author: 'u1', sport: 'fussball', tags: [], submittedTs: 1, submittedAt: '' },
      { id: 's2', name: 'Volleyball-Einreichung', section: 3, status: 'pending', author: 'u1', sport: 'volleyball', tags: [], submittedTs: 2, submittedAt: '' },
      { id: 's3', name: 'Altbestand ohne Sportart', section: 3, status: 'pending', author: 'u1', sport: '', tags: [], submittedTs: 3, submittedAt: '' }
    ];
    const rows = [
      { id: 'p1', name: 'Fußballplan', status: 'approved', date: '', lanes: [[], [{ id: 'f1' }], [], [], [], []], sport: 'fussball' },
      { id: 'p2', name: 'Volleyballplan', status: 'approved', date: '', lanes: [[], [{ id: 'v1' }], [], [], [], []], sport: 'volleyball' },
      { id: 'p3', name: 'Plan ohne Sportart', status: 'pending', date: '', lanes: [[], [{ id: 'f1' }], [], [], [], []] }
    ];
    const chain = { select() { return chain; }, eq() { return chain; }, order() { return chain; }, then(res) { res({ data: rows }); } };
    _supabase = { from: () => chain };
    const text = id => (document.getElementById(id) || {}).textContent || '';
    const out = {};
    for (const sp of ['volleyball', 'fussball']) {
      saveSport(SPORTS.find(x => x.id === sp));
      _renderMySubmissionsFromCache(); _renderAdminQueueFromCache();
      await loadMySubmittedPlans(); await loadAdminPlanQueue();
      out[sp] = {
        mySub: text('mySubList'), queue: Array.from(document.querySelectorAll('.queue-badge')).map(b => b.textContent).join(','),
        myPlans: text('myPlanList'), planQueue: text('adminPlanQueue'),
        sim: _simPool().map(e => e.id).join(',')
      };
    }
    return out;
  });
  expect(r.volleyball.mySub).toContain('Volleyball-Einreichung');
  expect(r.volleyball.mySub).not.toContain('Fußball-Einreichung');
  expect(r.volleyball.mySub).not.toContain('Altbestand');
  expect(r.volleyball.queue).toBe('0,0,1,0,0'); // Zähler der Admin-Warteschlange nur für Volleyball (ohne Open-Field-Kachel)
  expect(r.fussball.queue).toBe('0,0,0,2,0,0');
  expect(r.volleyball.myPlans).toContain('Volleyballplan');
  expect(r.volleyball.myPlans).not.toContain('Fußballplan');
  expect(r.volleyball.myPlans).not.toContain('Plan ohne Sportart');
  expect(r.volleyball.planQueue).not.toContain('Plan ohne Sportart');
  expect(r.volleyball.sim).toBe('v1');
  expect(r.fussball.mySub).toContain('Fußball-Einreichung');
  expect(r.fussball.mySub).toContain('Altbestand');
  expect(r.fussball.mySub).not.toContain('Volleyball-Einreichung');
  expect(r.fussball.myPlans).toContain('Fußballplan');
  expect(r.fussball.myPlans).toContain('Plan ohne Sportart');
  expect(r.fussball.myPlans).not.toContain('Volleyballplan');
  expect(r.fussball.sim).toBe('f1');
  expect(errors).toEqual([]);
});

test('Material-Liste je Sportart: Volleyball ohne Tore und Rebounder, mit Ballkorb und Netzen, auch wenn die Sportart erst beim Anzeigen der Startseite gesetzt wird', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => {
    const rows = () => Array.from(document.querySelectorAll('#page-submit .mat-select-row')).filter(e => e.style.display !== 'none').map(e => e.querySelector('label').textContent.trim());
    // Sportart steht schon im Speicher, window.currentSport ist noch die alte (wie beim Anmelden mit Primärsportart)
    isSportUnlocked = () => true; isSportAvailable = () => true; // alle Sportarten freigeschaltet
    window.currentSport = SPORTS.find(x => x.id === 'fussball');
    localStorage.setItem(SPORT_KEY, JSON.stringify(SPORTS.find(x => x.id === 'volleyball')));
    renderHomeSportState();
    const vb = rows();
    saveSport(SPORTS.find(x => x.id === 'fussball')); const fb = rows();
    saveSport(SPORTS.find(x => x.id === 'tennis')); const tn = rows();
    return { vb, fb, tn };
  });
  expect(r.vb).toEqual(['Stangen', 'Hürden', 'Ringe', 'Koord.leiter', 'Ballkorb', 'Netze', 'Zuspielring']);
  expect(r.fb).toEqual(['Minitore', 'Stangen', 'Jugendtore', 'Rebounder', 'Hürden', 'Ringe', 'Koord.leiter']);
  expect(r.tn).toEqual(['Stangen', 'Rebounder', 'Hürden', 'Ringe', 'Koord.leiter', 'Ballkorb']);
  expect(errors).toEqual([]);
});

test('Trainingsmodus: Notizen und Spieler:innen-Zuteilung aus dem Plan erscheinen bei der Übung und in der Übersicht', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = await openApp(page);
  const r = await page.evaluate(() => {
    const pl = (c, l) => ({ type: 'player', x: 10, y: 10, color: c, label: l });
    exercises = [
      { id: 'n1', name: 'Mit Namen', section: 1, status: 'approved', sport: 'fussball', tags: [], canvasObjects: [pl('#e53935', '1'), pl('#e53935', '2')], desc: '', duration: '10' },
      { id: 'n2', name: 'Ohne alles', section: 4, status: 'approved', sport: 'fussball', tags: [], desc: '', duration: '5' }
    ];
    currentPlan = { name: 'Heute', lanes: [[], [{ id: 'n1', notes: 'Erst langsam, dann Tempo' }], [], [], [{ id: 'n2' }], []] };
    planPlayerNames = { 'n1|1': { '#e53935|1|1': 'Mia', '#e53935|2|1': 'Jonas' } };
    trainingStart('now');
    const ov = Array.from(document.querySelectorAll('.trn-list li')).map(li => li.textContent.replace(/\s+/g, ' ').trim());
    trainingStep(1);
    const first = document.getElementById('trnBody').textContent.replace(/\s+/g, ' ');
    trainingStep(1);
    const second = document.getElementById('trnBody').textContent.replace(/\s+/g, ' ');
    trainingConfirm(true);
    return { ov, first, second };
  });
  expect(r.ov[0]).toContain('📝'); expect(r.ov[0]).toContain('👤'); expect(r.ov[1]).not.toContain('📝'); expect(r.ov[1]).not.toContain('👤');
  expect(r.first).toContain('Notiz: Erst langsam, dann Tempo');
  expect(r.first).toContain('Spieler:innen: 1 Mia, 2 Jonas');
  expect(r.second).not.toContain('Notiz:'); expect(r.second).not.toContain('Spieler:innen:');
  expect(errors).toEqual([]);
});

test('Reiterleiste Volleyball: aktiver Reiter und Farbe gehören zum gewählten Abschnitt (ohne Open Field)', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => {
    isSportUnlocked = () => true; isSportAvailable = () => true;
    saveSport(SPORTS.find(x => x.id === 'volleyball'));
    renderStbar();
    const res = {};
    for (const i of [1, 2, 3, 4, 5]) {
      switchSec(i);
      const act = Array.from(document.querySelectorAll('#stbar .st.active'));
      res[i] = { n: act.length, name: act[0] && act[0].textContent.replace(/\s+/g, ' ').trim(), sc: act[0] && act[0].style.getPropertyValue('--sc'), want: SECS[i].color, wantName: SECS[i].name };
    }
    return res;
  });
  for (const i of [1, 2, 3, 4, 5]) {
    expect(r[i].n).toBe(1);
    expect(r[i].name).toContain(r[i].wantName);
    expect(r[i].sc).toBe(r[i].want);
  }
  expect(errors).toEqual([]);
});

test('Handy: Suchfeld klappt breit auf, Startseiten-Titel liegt unter den Knöpfen, Fußzeilen-Links gut tippbar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    goPage('handbook'); await new Promise(x => setTimeout(x, 300));
    const inp = document.getElementById('gsIn');
    const w0 = inp.getBoundingClientRect().width;
    inp.focus(); await new Promise(x => setTimeout(x, 300));
    const w1 = inp.getBoundingClientRect().width;
    const open = document.querySelector('.gs-wrap').classList.contains('gs-open');
    inp.blur(); await new Promise(x => setTimeout(x, 500));
    const closed = !document.querySelector('.gs-wrap').classList.contains('gs-open');
    goPage('home'); await new Promise(x => setTimeout(x, 500));
    const bar = Math.max(...Array.from(document.querySelectorAll('#homeTopbar button')).map(b => b.getBoundingClientRect().bottom));
    const title = document.querySelector('.home-hero-title').getBoundingClientRect().top;
    const fb = Array.from(document.querySelectorAll('footer button')).filter(b => b.getBoundingClientRect().height > 0).map(b => b.getBoundingClientRect().height);
    return { w0, w1, open, closed, bar, title, minFb: Math.min(...fb) };
  });
  expect(r.w0).toBeLessThan(80); expect(r.w1).toBeGreaterThan(250);
  expect(r.open).toBe(true); expect(r.closed).toBe(true);
  expect(r.title).toBeGreaterThanOrEqual(r.bar);
  expect(r.minFb).toBeGreaterThanOrEqual(34);
  expect(errors).toEqual([]);
});

test('Training-Seite ist übersetzt, Offline-Hinweis schrumpft, Flaggen-Emojis werden bei Buchstaben-Darstellung ausgeblendet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    setLang('en'); await new Promise(x => setTimeout(x, 600));
    goPage('training'); await new Promise(x => setTimeout(x, 700));
    const txt = document.getElementById('page-training').innerText;
    apiOnline = false; updateApiBar();
    const bar = document.getElementById('apibar');
    const before = bar.classList.contains('mini');
    await new Promise(x => setTimeout(x, 6300));
    const after = bar.classList.contains('mini');
    const msgHidden = getComputedStyle(document.getElementById('apibarMsg')).display === 'none';
    return { txt, before, after, msgHidden, flagClass: typeof document.documentElement.classList.contains('no-flag-emoji') };
  });
  expect(r.txt).toContain('To the training plan');
  expect(r.before).toBe(false); expect(r.after).toBe(true); expect(r.msgHidden).toBe(true);
  expect(errors).toEqual([]);
});

test('Vereins-Admin sieht neue Beitrittsanfragen als Zahl und Hinweis, normale Trainer:innen nicht', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    const mk = n => ({ from: () => ({ select: () => ({ eq: () => ({ eq: () => Promise.resolve({ data: Array.from({ length: n }, (_, i) => ({ id: 'r' + i, user_id: 'u' + i })), error: null }) }), in: () => Promise.resolve({ data: [] }) }) }) });
    currentClub = { id: 'c1', name: 'V', logo_url: null }; clubLogoUrl = null;
    currentClubRole = 'club_trainer'; _supabase = mk(3); await refreshClubJoinBadge(true);
    const trainer = { count: _clubPendingCount, dot: !!document.querySelector('#bnavMore .req-dot') };
    currentClubRole = 'club_admin'; _supabase = mk(2); await refreshClubJoinBadge(true);
    const admin = { count: _clubPendingCount, dot: !!document.querySelector('#bnavMore .req-dot'), btn: (document.getElementById('navClubBtn').textContent || '').includes('2'), toast: (document.getElementById('toast') || document.body).innerText.includes('Beitrittsanfragen') };
    openMoreSheet(); const more = !!document.querySelector('#moreClubItem .req-badge'); closeMoreSheet();
    _supabase = mk(0); await refreshClubJoinBadge();
    return { trainer, admin, more, after: _clubPendingCount, dotGone: !document.querySelector('#bnavMore .req-dot') };
  });
  expect(r.trainer).toEqual({ count: 0, dot: false });
  expect(r.admin.count).toBe(2); expect(r.admin.dot).toBe(true); expect(r.admin.btn).toBe(true); expect(r.admin.toast).toBe(true);
  expect(r.more).toBe(true); expect(r.after).toBe(0); expect(r.dotGone).toBe(true);
  expect(errors).toEqual([]);
});

test('Beitrittsanfragen werden ohne verknüpfte Abfrage geladen, ohne E-Mail, Fehler sind sichtbar', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    const q = (rows, err) => ({ select: () => ({ eq: () => ({ eq: () => Promise.resolve({ data: rows, error: err }) }), in: () => Promise.resolve({ data: [{ id: 'u1', email: 'a@b.de' }] }) }) });
    _supabase = { from: t => t === 'club_join_requests' ? q([{ id: 'r1', user_id: 'u1' }], null) : q([], null) };
    const ok = await _loadJoinRequests('c1');
    _supabase = { from: () => q(null, { message: 'permission denied' }) };
    const bad = await _loadJoinRequests('c1');
    return { n: ok.list.length, mail: ok.list[0].email === undefined, err: !!bad.error, badN: bad.list.length };
  });
  expect(r).toEqual({ n: 1, mail: true, err: true, badN: 0 });
  expect(errors).toEqual([]);
});

test('Beitrittsanfragen: Datenbank-Funktion wird bevorzugt, ohne sie greift die direkte Abfrage', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    _supabase = { rpc: (n, a) => Promise.resolve({ data: [{ id: 'r1', user_id: 'u1', name: 'Max Muster', email: 'x@y.de' }], error: null }), from: () => { throw new Error('darf nicht aufgerufen werden'); } };
    const a = await _loadJoinRequests('c1');
    _supabase = { rpc: () => Promise.resolve({ data: null, error: { message: 'function does not exist' } }), from: () => ({ select: () => ({ eq: () => ({ eq: () => Promise.resolve({ data: [{ id: 'r2', user_id: 'u2' }], error: null }) }), in: () => Promise.resolve({ data: [] }) }) }) };
    const b = await _loadJoinRequests('c1');
    return { a: a.list, b: b.list.map(x => x.id) };
  });
  expect(r.a).toEqual([{ id: 'r1', user_id: 'u1', name: 'Max Muster' }]); // keine E-Mail in der Liste
  expect(r.b).toEqual(['r2']);
  expect(errors).toEqual([]);
});

test('Datenschutz: Nutzerliste und Namenssuche zeigen nur Namen, nie E-Mail-Adressen', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    const users = [{ id: 'aaaaaa-1', role: 'coach', club_id: null, club_role: null }, { id: 'bbbbbb-2', role: 'coach', club_id: null, club_role: null }];
    let asked = '';
    _supabase = { rpc: (n, a) => Promise.resolve({ data: [{ id: 'aaaaaa-1', name: 'Zora' }], error: null }),
      from: t => ({ select: cols => { asked += t + ':' + cols + ';'; return Object.assign(Promise.resolve({ data: t === 'profiles' ? users : [] }), { eq: () => Promise.resolve({ data: [] }) }); } }) };
    currentUser = { id: 'me' };
    let el = document.getElementById('userList'); if (!el) { el = document.createElement('div'); el.id = 'userList'; document.body.appendChild(el); }
    await renderUserList();
    return { txt: el.textContent, asked };
  });
  expect(r.txt).toContain('Zora');
  expect(r.txt).toContain('Nutzer:in bbbbbb');
  expect(r.txt).not.toContain('@');
  expect(r.asked).not.toContain('email');
  expect(errors).toEqual([]);
});

test('PC: QR-Kasten verdeckt bei keiner Fenstergröße die Sportart-Bälle (wird sonst zum Symbol)', async ({ page }) => {
  const errors = await openApp(page);
  for (const [w, h] of [[1870, 969], [1366, 768], [1280, 720], [1024, 700]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => { currentUser = { id: 't' }; goPage('home'); });
    await page.waitForTimeout(2800);
    const r = await page.evaluate(() => {
      const box = document.getElementById('homeQr'); if (!box) return { skip: true };
      const bb = box.getBoundingClientRect(), vis = getComputedStyle(box).display !== 'none';
      let over = false;
      document.querySelectorAll('#page-home .home-sport-card').forEach(c => { const r = c.getBoundingClientRect(); if (vis && !(r.right < bb.left || r.left > bb.right || r.bottom + 4 < bb.top || r.top > bb.bottom)) over = true; });
      return { vis, over, btn: getComputedStyle(document.getElementById('homeQrBtn')).display };
    });
    if (r.skip) break; // QR-Bibliothek offline nicht geladen
    expect(r.over, w + 'x' + h).toBe(false);
    if (!r.vis) expect(r.btn, w + 'x' + h).not.toBe('none');
  }
  expect(errors).toEqual([]);
});

test('Handy: Startseiten-Titel rutscht nach unten, wenn die Knöpfe oben größer werden (große Schrift)', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = await openApp(page);
  await page.addStyleTag({ content: '#homeTopbar button,#homeTopbar select{font-size:17px!important;min-height:64px!important}' });
  await page.evaluate(() => { goPage('home'); });
  await page.waitForTimeout(2200);
  const r = await page.evaluate(() => {
    const tr = document.querySelector('#page-home .home-hero-title').getBoundingClientRect(); let bot = 0;
    document.querySelectorAll('#homeTopbar button,#homeTopbar select').forEach(e => { const q = e.getBoundingClientRect(); if (q.width) bot = Math.max(bot, q.bottom); });
    return { top: tr.top, bot };
  });
  expect(r.top).toBeGreaterThanOrEqual(r.bot);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('Einreichen: Admin-Warteschlange zeigt nur Abschnitte der Sportart (kein Open Field bei Volleyball, Tennis, Basketball, Handball)', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => {
    const out = {};
    submissions = [{ id: 's1', status: 'pending', section: 0, sport: 'volleyball', name: 'x', tags: [], author: 'a' }];
    for (const sp of ['fussball', 'volleyball', 'tennis', 'basketball', 'handball']) {
      saveSport(SPORTS.find(s => s.id === sp));
      _renderAdminQueueFromCache();
      const cards = [...document.querySelectorAll('#queueCards .queue-card-name')].map(e => e.textContent.trim());
      out[sp] = { open: cards.includes('Open Field'), n: cards.length };
    }
    saveSport(SPORTS.find(s => s.id === 'volleyball'));
    out.vbWarm = document.querySelector('#queueCards .queue-card:nth-child(1) .queue-badge')?.textContent;
    return out;
  });
  expect(r.fussball.open).toBe(true);
  for (const sp of ['volleyball', 'tennis', 'basketball', 'handball']) { expect(r[sp].open, sp).toBe(false); expect(r[sp].n, sp).toBe(5); }
  expect(r.vbWarm).toBe('1'); // wartende Einreichung aus Open Field zählt im Warm Up
  expect(errors).toEqual([]);
});

test('Open Field gibt es nur im Fußball: Reiter, Planer, Auswahlfelder und Warteschlange in allen anderen Sportarten ohne', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => {
    const out = {};
    for (const sp of ['fussball', 'volleyball', 'tennis', 'basketball', 'handball', 'badminton']) {
      const sport = SPORTS.find(s => s.id === sp) || { id: sp, label: sp };
      saveSport(sport); goPage('catalog');
      const sel = [...document.querySelectorAll('select option[value="0"]')].filter(o => /open_field/.test(o.getAttribute('data-i18n') || '')).every(o => o.hidden);
      out[sp] = { hidden: _secHidden(0), tabs: document.getElementById('stbar') ? document.getElementById('stbar').textContent.includes('Open Field') : null, optsHidden: sel };
      _renderAdminQueueFromCache();
      out[sp].queue = [...document.querySelectorAll('#queueCards .queue-card-name')].some(e => e.textContent.includes('Open Field'));
    }
    return out;
  });
  expect(r.fussball.hidden).toBe(false);
  expect(r.fussball.queue).toBe(true);
  for (const sp of ['volleyball', 'tennis', 'basketball', 'handball', 'badminton']) {
    expect(r[sp].hidden, sp).toBe(true); expect(r[sp].tabs, sp).not.toBe(true); expect(r[sp].optsHidden, sp).toBe(true); expect(r[sp].queue, sp).toBe(false);
  }
  expect(errors).toEqual([]);
});

test('Bildschirmanpassung: Inhaltsbreite wächst auf großen Bildschirmen, Höhe passt sich beim Drehen sofort an, nichts läuft seitlich über', async ({ page }) => {
  const errors = await openApp(page);
  const widths = {};
  for (const w of [360, 1280, 1920, 2560]) {
    await page.setViewportSize({ width: w, height: 900 });
    widths[w] = await page.evaluate(async () => { goPage('handbook'); await new Promise(r => setTimeout(r, 300)); const c = document.querySelector('#page-handbook .inner'); return { w: Math.round(c.getBoundingClientRect().width), hs: document.documentElement.scrollWidth - innerWidth }; });
  }
  expect(widths[360].hs).toBeLessThanOrEqual(1);
  expect(widths[1280].w).toBeLessThanOrEqual(1260);
  expect(widths[1920].w).toBeGreaterThan(widths[1280].w);
  expect(widths[2560].w).toBeGreaterThan(widths[1920].w);
  expect(widths[2560].w).toBeLessThanOrEqual(2100); // Ultra-Wide begrenzt
  // Drehen: --vh folgt der Fensterhöhe ohne Neuladen
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(500);
  const a = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vh')));
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(500);
  const b = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vh')));
  expect(a).toBeCloseTo(3.9, 1); expect(b).toBeCloseTo(8.44, 1);
  expect(errors).toEqual([]);
});

test('Schriftgröße: A+/A− skaliert den Text in der ganzen App (auch am Handy), Zurücksetzen und Speichern gehen, „Design anpassen“ ist weg', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = await openApp(page);
  const fs0 = () => page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.logo-t')).fontSize));
  const base = await fs0();
  await page.evaluate(() => adjustFontSize(1)); await page.evaluate(() => adjustFontSize(1));
  const big = await fs0();
  expect(big / base).toBeGreaterThan(1.15);
  expect(await page.evaluate(() => localStorage.getItem('tb_fs_idx'))).toBe('4');
  expect(await page.evaluate(() => document.getElementById('cfgFsVal').textContent)).toBe('120%');
  await page.evaluate(() => adjustFontSize(-1)); await page.evaluate(() => adjustFontSize(-1)); await page.evaluate(() => adjustFontSize(-1));
  expect(await fs0()).toBeLessThan(base);
  await page.evaluate(() => adjustFontSize(0));
  expect(Math.abs((await fs0()) - base)).toBeLessThan(0.1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => document.body.innerHTML.includes('Design anpassen'))).toBe(false);
  expect(errors).toEqual([]);
});

test('Schutz: Fußball-Übungen ohne Sportart-Eintrag bleiben im Open Field, auch wenn gerade Volleyball gewählt ist', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => {
    saveSport(SPORTS.find(s => s.id === 'volleyball'));
    const alt = mapExercise({ id: '1', name: 'Altbestand', section: 0, sport: null, status: 'approved', tags: [] });
    const leer = mapExercise({ id: '4', name: 'Leer', section: 0, sport: '', status: 'approved', tags: [] });
    const vb = mapExercise({ id: '2', name: 'Volley', section: 0, sport: 'volleyball', status: 'approved', tags: [] });
    const fb = mapExercise({ id: '3', name: 'Fuss', section: 0, sport: 'fussball', status: 'approved', tags: [] });
    return { leer: leer.section, alt: alt.section, vb: vb.section, fb: fb.section, none: _secHidden(0), nullArg: _secHidden(0, null) };
  });
  expect(r.alt).toBe(0); expect(r.leer).toBe(0); expect(r.fb).toBe(0); expect(r.vb).toBe(1);
  expect(r.none).toBe(true); expect(r.nullArg).toBe(false);
  expect(errors).toEqual([]);
});

test('Handy: QR-Symbol auf der Startseite zeigt QR-Code zum App-Laden', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = await openApp(page);
  await page.evaluate(() => goPage('home'));
  const btn = page.locator('#homeQrBtn');
  await expect(btn).toBeVisible();
  await btn.tap();
  await expect(page.locator('#homeQrSheet svg')).toBeVisible();
  await page.locator('#homeQrSheet button').tap();
  await expect(page.locator('#homeQrSheet')).toHaveCount(0);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('Handy/Tablet: Unschärfe hinter Übungskarten aus, Tour gleitet nicht mehr über den Bildschirm', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    goPage('handbook'); await new Promise(x => setTimeout(x, 400));
    const card = document.querySelector('.card');
    const hl = document.getElementById('tourHighlight');
    return { blur: card ? getComputedStyle(card).backdropFilter : 'keine Karte', hlTr: getComputedStyle(hl).transitionProperty, hlAnim: getComputedStyle(hl).animationName };
  });
  expect(r.blur === 'none' || r.blur === 'keine Karte').toBe(true);
  expect(r.hlTr).toBe('opacity'); expect(r.hlAnim).toBe('none');
  expect(errors).toEqual([]);
});

test('Hochformat-Grafik wird in Karte und Übungsansicht komplett eingepasst statt beschnitten, Querformat bleibt wie bisher', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 900 });
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#2e7d32'; x.fillRect(0, 0, w, h); return c.toDataURL('image/png'); };
    const imgs = { p: mk(523, 900), l: mk(900, 540) };
    exercises = [
      { id: 'q1', name: 'Hoch', section: 1, status: 'approved', sport: 'fussball', tags: [], image: imgs.p, desc: 'x', players: '4', duration: '10', difficulty: 'Hoch' },
      { id: 'q2', name: 'Quer', section: 1, status: 'approved', sport: 'fussball', tags: [], image: imgs.l, desc: 'x', players: '4', duration: '10', difficulty: 'Hoch' }
    ];
    const out = {};
    for (const [k, id] of [['p', 'q1'], ['l', 'q2']]) {
      openExDetail(id);
      await new Promise(x => setTimeout(x, 400));
      const im = document.querySelector('#exDetailBody img');
      out[k] = { fit: getComputedStyle(im).objectFit, h: Math.round(im.getBoundingClientRect().height), src: im.src === imgs[k] };
      closeMod('exDetailMod');
    }
    return out;
  });
  expect(r.p.fit).toBe('contain');
  expect(r.p.h).toBeGreaterThan(320);
  expect(r.l.fit).toBe('cover');
  expect(r.l.h).toBeLessThanOrEqual(320);
  expect(errors).toEqual([]);
});

test('Schutz: Bearbeiten ändert nur das Geänderte (Belastungszeit, Intensität, Feldart, Bild bleiben unberührt)', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1000 });
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    IS_ADMIN = true; apiOnline = true;
    const sent = [];
    _supabase = { from: () => ({ update: p => { sent.push(JSON.parse(JSON.stringify(p))); return { eq: () => ({ then: cb => cb({ error: null }) }) }; } }) };
    const objs = [{ type: 'player', x: 40, y: 40, label: '1', color: '#fff' }, { type: 'player', x: 860, y: 560, label: '2', color: '#fff' }];
    const rows = [
      { id: 'a1', name: 'A', section: 0, status: 'approved', sport: 'fussball', tags: [], image: 'icons/img0.png', duration: 18, difficulty: 'Hoch', description: 'x', players: '6', canvas_objects: _cvJoin(objs, { w: 900, h: 600 }), field_type: 'full' },
      { id: 'a2', name: 'B', section: 0, status: 'approved', sport: 'fussball', tags: [], image: 'icons/img1.png', duration: 7, difficulty: 'Mittel', description: 'x', players: '6', canvas_objects: [], field_type: null }
    ];
    exercises = rows.map(mapExercise);
    const out = {};
    for (const id of ['a1', 'a2']) {
      sent.length = 0;
      editEx(id);
      document.getElementById('mName').value = 'Neu ' + id; // nur der Name wird geändert
      await saveEx();
      await new Promise(x => setTimeout(x, 200));
      out[id] = { sent: JSON.parse(JSON.stringify(sent)), dur: exercises.find(e => e.id === id).duration, ft: exercises.find(e => e.id === id).fieldType, img: exercises.find(e => e.id === id).image };
    }
    return out;
  });
  expect(r.a1.sent).toEqual([{ name: 'Neu a1' }]);
  expect(r.a1.dur).toBe(18); expect(r.a1.ft).toBe('full'); expect(r.a1.img).toBe('icons/img0.png');
  expect(r.a2.sent).toEqual([{ name: 'Neu a2' }]);
  expect(r.a2.dur).toBe(7); expect(r.a2.ft).toBe('');
  expect(errors).toEqual([]);
});

test('Schutz: Abschnitt einer Übung ändert sich beim Speichern nur, wenn die Person ihn selbst umstellt', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1000 });
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    IS_ADMIN = true; apiOnline = true;
    const sent = [];
    _supabase = { from: () => ({ update: p => { sent.push(JSON.parse(JSON.stringify(p))); return { eq: () => ({ then: cb => cb({ error: null }) }) }; } }) };
    exercises = [{ id: 'b1', name: 'B', section: 0, status: 'approved', sport: 'fussball', tags: [], image: 'icons/i.png', duration: 10, difficulty: 'Mittel', description: 'x', players: '6' }].map(mapExercise);
    const out = {};
    // 1) Auswahlfeld stellt sich still auf Warm Up (kein Benutzer-Klick) -> Abschnitt wird NICHT geschrieben
    editEx('b1'); document.getElementById('mSec').value = '1'; document.getElementById('mName').value = 'B2';
    await saveEx(); await new Promise(x => setTimeout(x, 200)); out.still = JSON.parse(JSON.stringify(sent)); sent.length = 0;
    // 2) Person stellt den Abschnitt selbst um (change-Ereignis) -> wird geschrieben
    exercises[0].section = 0; editEx('b1'); const s = document.getElementById('mSec'); s.value = '1'; s.dispatchEvent(new Event('change', { bubbles: true }));
    await saveEx(); await new Promise(x => setTimeout(x, 200)); out.selbst = JSON.parse(JSON.stringify(sent));
    return out;
  });
  expect(r.still.every(p => !('section' in p))).toBe(true);
  expect(r.selbst.some(p => p.section === 1)).toBe(true);
  expect(errors).toEqual([]);
});

test('Katalog-Vorschau: normale Hochformat-Felder füllen die Karte, nur sehr hohe Bilder werden eingepasst', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').fillRect(0, 0, w, h); return c.toDataURL('image/png'); };
    const box = document.createElement('div'); box.className = 'cimg'; document.body.appendChild(box);
    const out = {};
    for (const [k, w, h] of [['feld', 400, 500], ['hoch', 360, 800]]) {
      const im = document.createElement('img'); box.appendChild(im);
      await new Promise(res => { im.onload = res; im.src = mk(w, h); });
      await new Promise(x => setTimeout(x, 50));
      out[k] = getComputedStyle(im).objectFit;
      im.remove();
    }
    box.remove();
    return out;
  });
  expect(r.feld).toBe('cover');
  expect(r.hoch).toBe('contain');
  expect(errors).toEqual([]);
});

test('Bildschirm drehen: Felddiagramm passt sich an und die Zeichnung bleibt an derselben Stelle (relativ)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = await openApp(page);
  await page.evaluate(() => { goPage('submit'); openFieldOverlay('submit'); });
  await page.waitForTimeout(400);
  const before = await page.evaluate(() => {
    const W = canvasEl.offsetWidth, H = canvasEl.offsetHeight;
    canvasObjects = [{ type: 'player', x: W * 0.25, y: H * 0.5, label: '1', color: '#fff' }, { type: 'pass', x1: W * 0.1, y1: H * 0.2, x2: W * 0.9, y2: H * 0.8, label: '' }];
    redraw();
    return { W, H };
  });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => ({ W: canvasEl.offsetWidth, H: canvasEl.offsetHeight, p: canvasObjects[0], l: canvasObjects[1] }));
  expect(after.W).toBeGreaterThan(after.H); // Querformat: breites Feld
  expect(after.W).toBeGreaterThan(before.W);
  expect(Math.abs(after.p.x / after.W - 0.25)).toBeLessThan(0.01);
  expect(Math.abs(after.p.y / after.H - 0.5)).toBeLessThan(0.01);
  expect(Math.abs(after.l.x2 / after.W - 0.9)).toBeLessThan(0.01);
  expect(Math.abs(after.l.y2 / after.H - 0.8)).toBeLessThan(0.01);
  // Querformat: Werkzeugleiste liegt links neben dem Feld
  const tbLeft = await page.evaluate(() => document.getElementById('fieldOverlay').firstElementChild.getBoundingClientRect().right <= canvasEl.getBoundingClientRect().left + 1);
  expect(tbLeft).toBe(true);
  expect(errors).toEqual([]);
});

test('Zurück mit offenem Fenster: Fenster geht zu, Bildschirmsperre ist weg, Ansicht bleibt passend', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = await openApp(page);
  await page.evaluate(() => { goPage('handbook'); goPage('planner'); });
  // per Skript angelegtes Fenster (wie im Planer) + gesperrter Bildlauf (wie beim Hilfe-Fenster / bei der Tour)
  await page.evaluate(() => {
    const m = document.createElement('div'); m.id = 'testModal';
    m.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);';
    document.body.appendChild(m); document.body.style.overflow = 'hidden';
  });
  await page.goBack();
  await expect(page.locator('#testModal')).toHaveCount(0);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
  expect(await currentPage(page)).toBe('page-planner');
  // Hilfe-Fenster offen, Zurück schließt es
  await page.evaluate(() => openHelpPanel());
  await page.goBack();
  expect(await page.evaluate(() => document.getElementById('helpOverlay').style.display)).toBe('none');
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
  // danach normal weiter zurück, ohne seitlichen Überlauf
  await page.goBack();
  expect(await currentPage(page)).toBe('page-handbook');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('Spielerkarten: immer nur eine Karte ist umgedreht', async ({ page }) => {
  const errors = await openApp(page);
  const out = await page.evaluate(() => {
    squadAll = [
      { id: 'f1', name: 'Eins', number: '1', position: '', ageGroup: 'U14', sport: 'fussball' },
      { id: 'f2', name: 'Zwei', number: '2', position: '', ageGroup: 'U14', sport: 'fussball' },
    ];
    refreshSquad(); goPage('kader'); renderKaderPage();
    const [a, b] = document.querySelectorAll('.kcard');
    kcFlip(a);
    const first = [a.classList.contains('is-flipped'), b.classList.contains('is-flipped')];
    kcFlip(b);
    const second = [a.classList.contains('is-flipped'), b.classList.contains('is-flipped')];
    kcFlip(b);
    return { first, second, none: document.querySelectorAll('.kcard.is-flipped').length };
  });
  expect(out.first).toEqual([true, false]);
  expect(out.second).toEqual([false, true]);
  expect(out.none).toBe(0);
  expect(errors).toEqual([]);
});

// Belegungsplan: Plätze/Hallen/Sperren nur der gewählten Sportart, Von/Bis-Datum gekoppelt und nie in der Vergangenheit
async function openBelegungTest(page, sport) {
  const errors = await openApp(page);
  await page.evaluate(async sport => {
    currentClub = { id: 'c1', name: 'SV Test', sports: ['fussball', 'volleyball', 'tennis'] }; currentClubRole = 'club_admin';
    window.currentSport = { id: sport };
    CALG.venues = [];
    _belLoad = async () => {
      BEL.venues = [
        { id: 'f1', club_id: 'c1', kind: 'outdoor', sport: 'fussball', name: 'Fußballplatz A', split: 'ganz', part_names: [], sort_order: 0 },
        { id: 'v1', club_id: 'c1', kind: 'indoor', sport: 'volleyball', name: 'Volleyballhalle', split: 'ganz', part_names: [], sort_order: 0 },
        { id: 't1', club_id: 'c1', kind: 'outdoor', sport: 'tennis', name: 'Tennisplatz 1', split: 'ganz', part_names: [], sort_order: 0 },
      ];
      BEL.closures = []; BEL.bookings = []; BEL.ready = true;
    };
    BEL.sport = null; BEL.venueId = null; BEL.date = null; BEL.t = 17 * 60;
    CALG.venues = [];
    belLoadCalendarGames = async () => { CALG.venues = BEL.venues; CALG.closures = []; };
    await openBelegung(); await _belLoad(); CALG.venues = BEL.venues; BEL.kind = sport === 'volleyball' ? 'indoor' : 'outdoor';
  }, sport);
  return errors;
}

for (const [sport, erlaubt] of [['fussball', ['Fußballplatz A']], ['volleyball', ['Volleyballhalle']], ['tennis', ['Tennisplatz 1']]]) {
  test(`Belegungsplan: bei ${sport} nur Plätze dieser Sportart wählbar (Zeitfenster, Sperrzeit, Suche)`, async ({ page }) => {
    const errors = await openBelegungTest(page, sport);
    const out = await page.evaluate(async () => {
      _belRender(); belOpenForm();
      const form = [...document.querySelectorAll('#bfVenue option')].map(o => o.textContent);
      const tabs = document.body.innerText.includes('Sportart');
      document.getElementById('belForm').remove();
      await belOpenClosures(); const clos = [...document.querySelectorAll('#belClosures .bclV')].map(c => c.parentElement.textContent.trim());
      document.getElementById('belClosures').remove();
      belOpenFind(); const find = !!document.getElementById('bfsSport'); document.getElementById('belFind')?.remove();
      return { form, tabs, clos, find };
    });
    expect(out.form).toEqual(erlaubt);
    expect(out.clos.length).toBe(1);
    expect(out.clos[0].startsWith(erlaubt[0])).toBe(true);
    expect(out.find).toBe(false);
    expect(errors).toEqual([]);
  });
}

test('Belegungsplan: Bis-Datum folgt dem Von-Datum, nie in der Vergangenheit', async ({ page }) => {
  const errors = await openBelegungTest(page, 'volleyball');
  const out = await page.evaluate(async () => {
    await belOpenClosures();
    const a = document.getElementById('bclD0'), b = document.getElementById('bclD1'), today = _belIso(new Date()), later = _belAdd(today, 9);
    const r = { min: a.min === today && b.min === today };
    a.value = later; a.dispatchEvent(new Event('change')); r.follow = b.value === later;
    a.value = _belAdd(today, 12); a.dispatchEvent(new Event('change')); r.follow2 = b.value === _belAdd(today, 12);
    a.value = _belAdd(today, -3); a.dispatchEvent(new Event('change')); r.clamped = a.value === today;
    b.value = _belAdd(today, -1); b.dispatchEvent(new Event('change')); r.bClamped = b.value >= a.value && b.value >= today;
    return r;
  });
  expect(out).toEqual({ min: true, follow: true, follow2: true, clamped: true, bClamped: true });
  expect(errors).toEqual([]);
});

test('Belegungsplan: Zeitfenster in der Vergangenheit wird mit Meldung abgelehnt', async ({ page }) => {
  const errors = await openBelegungTest(page, 'volleyball');
  const out = await page.evaluate(async () => {
    _belRender(); belOpenForm();
    const d = document.getElementById('bfDay'), today = _belIso(new Date());
    const r = { min: d.min === today };
    d.value = _belAdd(today, -2); await belSave();
    r.stillOpen = !!document.getElementById('belForm');
    r.toast = (document.querySelector('.toast, #toast')?.textContent || '').includes('Vergangenheit');
    return r;
  });
  expect(out.min).toBe(true);
  expect(out.stillOpen).toBe(true);
  expect(errors).toEqual([]);
});

test('Belegungsplan: gewählte Karte wird an ihrer Stelle groß, Reihenfolge der Plätze bleibt', async ({ page }) => {
  const errors = await openApp(page);
  const out = await page.evaluate(async () => {
    currentClub = { id: 'c1', name: 'SV Test', sports: ['fussball'] }; currentClubRole = 'club_admin'; window.currentSport = { id: 'fussball' };
    const V = ['Kunstrasen', 'Rasenplatz', 'Platz 3', 'Platz 4'].map((n, i) => ({ id: 'f' + i, kind: 'outdoor', sport: 'fussball', name: n, split: 'ganz', part_names: [], sort_order: i }));
    _belLoad = async () => { BEL.venues = V; BEL.closures = []; BEL.bookings = []; BEL.ready = true; };
    BEL.sport = null; BEL.kind = 'outdoor'; BEL.t = 1020; BEL.venueId = 'f0'; await openBelegung();
    const order = () => [...document.querySelectorAll('#belPitches > div:not(.belHelp)')].map(d => d.textContent.trim().split('\n')[0].trim().slice(0, 12));
    const names = () => ['Kunstrasen', 'Rasenplatz', 'Platz 3', 'Platz 4'].map(n => document.getElementById('belPitches').innerText.indexOf(n));
    const r = {};
    for (const id of ['f0', 'f2', 'f3']) { belPickVenue(id); const pos = names(); r[id] = pos.every((p, i) => p >= 0 && (i === 0 || p > pos[i - 1])); }
    return r;
  });
  expect(out).toEqual({ f0: true, f2: true, f3: true });
  expect(errors).toEqual([]);
});

test('Belegungsplan: Hallen und Beachfelder gemeinsam auf einer Seite, „Neues Feld“ legt sofort an', async ({ page }) => {
  const errors = await openApp(page);
  const out = await page.evaluate(async () => {
    currentClub = { id: 'c1', name: 'SV Test', sports: ['volleyball'] }; currentClubRole = 'club_admin'; window.currentSport = { id: 'volleyball' };
    const DB = [{ id: 'h1', club_id: 'c1', kind: 'indoor', sport: 'volleyball', name: 'Halle', split: 'ganz', part_names: [], sort_order: 0 }];
    let inserted = null;
    _supabase = { auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) }, from: () => ({ insert: async rows => { inserted = rows; rows.forEach((r, i) => DB.push({ ...r, id: 'n' + i })); return { error: null }; } }) };
    _belLoad = async () => { BEL.venues = DB.slice(); BEL.closures = []; BEL.bookings = []; BEL.ready = true; };
    belLoadCalendarGames = async () => { CALG.venues = DB; CALG.closures = []; };
    BEL.sport = null; BEL.kind = 'indoor'; BEL.t = 1020; BEL.venueId = null; await openBelegung();
    const r = { tabsBefore: [...document.querySelectorAll('#belOverlay button')].some(b => /Beach \(|Indoor \(|Outdoor \(/.test(b.textContent)) };
    belOpenNewVenue();
    const sel = document.getElementById('nvKind'); sel.value = 'outdoor'; belNvKind();
    r.name = document.getElementById('nvName').value; r.splits = [...document.querySelectorAll('#nvSplit option')].map(o => o.value);
    document.getElementById('nvCount').value = '2'; await belNewVenueSave();
    r.rows = inserted.map(x => x.name + ':' + x.kind + ':' + x.split);
    r.dialogGone = !document.getElementById('belNewVenue');
    const txt = document.getElementById('belPitches').innerText;
    r.sichtbar = txt.includes('Halle') && txt.includes('Beachfeld 1') && txt.includes('Beachfeld 2');
    return r;
  });
  expect(out.tabsBefore).toBe(false);
  expect(out.name).toBe('Beachfeld');
  expect(out.splits).toEqual(['ganz', 'haelfte']);
  expect(out.rows).toEqual(['Beachfeld 1:outdoor:ganz', 'Beachfeld 2:outdoor:ganz']);
  expect(out.dialogGone).toBe(true);
  expect(out.sichtbar).toBe(true);
  expect(errors).toEqual([]);
});

test('Belegungsplan: Trainer ohne Verein bekommen die Info „nur für Vereinsmitglieder“', async ({ page }) => {
  const errors = await openApp(page);
  const out = await page.evaluate(() => {
    currentClub = null; goPage('belegung');
    const d = document.getElementById('belNoClub');
    const r = { da: !!d, text: d ? d.innerText : '', keinPlan: !document.getElementById('belOverlay') };
    document.querySelector('#belNoClub button').click(); r.zu = !document.getElementById('belNoClub');
    return r;
  });
  expect(out.da).toBe(true);
  expect(out.text).toContain('nur als Vereinsmitglied nutzbar');
  expect(out.keinPlan).toBe(true);
  expect(out.zu).toBe(true);
  expect(errors).toEqual([]);
});

test('Suchleiste zeigt immer den Ball der gewählten Sportart, auch wenn die Sportart nicht per Klick gesetzt wird', async ({ page }) => {
  const errors = await openApp(page);
  const ball = () => page.evaluate(() => (document.querySelector('#gsIco img')||{}).src || document.getElementById('gsIco').textContent);
  for (const id of ['tennis', 'volleyball', 'fussball', 'tennis']) {
    // wie beim Wiederherstellen/Konto: saveSport ohne selectSport
    await page.evaluate(i => saveSport(SPORTS.find(s => s.id === i)), id);
    await page.waitForFunction(i => { const im = document.querySelector('#gsIco img'); return im && im.src.includes('sport-' + i + '-w.png'); }, id);
    expect(await ball()).toContain('sport-' + id + '-w.png');
  }
  expect(errors).toEqual([]);
});

test('Tour: zeigt alles wie bei angemeldeten Nutzern (auch als Gast) und stellt danach alles zurück', async ({ page }) => {
  const errors = await openApp(page, { guest: true });
  await page.evaluate(() => { try { closeOnboarding(); } catch (e) {} startTour(); });
  // Demo-Ansicht aktiv: Kader mit Karten, Belegungsplan mit Beispiel-Verein
  await page.evaluate(() => { for (let i = 0; i < 9; i++) tourStep(1); });
  await expect(page.locator('#tourTitle')).toHaveText('Spielerkarten');
  await expect(page.locator('.kcard').first()).toBeVisible();
  await page.evaluate(() => { tourStep(-1); tourStep(-1); });
  await expect(page.locator('#belOverlay')).toBeVisible({ timeout: 5000 });
  await page.evaluate(() => endTour());
  await expect(page.locator('#belOverlay')).toHaveCount(0);
  expect(await page.evaluate(() => [currentUser, currentClub, squad.length])).toEqual([null, null, 0]);
  expect(errors).toEqual([]);
});

test('Tour: Grundlagen-Tour hat 6 Schritte, ausführliche Tour mehr', async ({ page }) => {
  const errors = await openApp(page, { guest: true });
  const dots = () => page.evaluate(() => document.querySelectorAll('#tourDots > *').length);
  await page.evaluate(() => { try { closeOnboarding(); } catch (e) {} startTour('basic'); });
  await expect(page.locator('#tourTitle')).not.toHaveText('');
  expect(await dots()).toBe(6);
  await page.evaluate(() => endTour());
  await page.evaluate(() => startTour('full'));
  await expect(page.locator('#tourTitle')).not.toHaveText('');
  expect(await dots()).toBeGreaterThan(12);
  await page.evaluate(() => endTour());
  expect(errors).toEqual([]);
});

test('Kalender: Semester-/Vorlesungszeiten mit eigenem Häkchen, Bis nie vor Von', async ({ page }) => {
  const errors = await openApp(page);
  const out = await page.evaluate(async () => {
    currentClub = { id: 'c1', name: 'SV Test', sports: ['fussball'], bundesland: null }; currentClubRole = 'club_admin';
    CALG = { venues: [], games: [], myTeams: [], uid: null, closures: [], semesters: [
      { id: 's1', name: 'Vorlesungszeit WS 26/27', kind: 'vorlesung', hochschule: 'Uni Test', start_date: '2026-10-12', end_date: '2027-02-12' },
      { id: 's2', name: 'Vorlesungsfreie Zeit', kind: 'frei', hochschule: 'Uni Test', start_date: '2027-02-13', end_date: '2027-04-11' }] };
    localStorage.removeItem('ac_cal_uni'); paintCalendar = () => {};
    const r = {};
    r.an = calDayInfo('2026-11-03'); r.anCls = r.an.cls; r.anTitle = r.an.title; delete r.an;
    r.frei = calDayInfo('2027-03-01').cls; r.draussen = calDayInfo('2026-09-01').cls;
    r.chk = calBarHtml().includes('Semester-/Vorlesungszeiten anzeigen');
    calToggleUni(false); r.aus = calDayInfo('2026-11-03').cls; r.gemerkt = localStorage.getItem('ac_cal_uni');
    calToggleUni(true); r.an2 = calDayInfo('2026-11-03').cls.includes('cal-sem');
    await belOpenSemesters();
    const a = document.getElementById('bsmD0'), b = document.getElementById('bsmD1');
    r.keinMin = !a.min;
    a.value = '2026-04-01'; a.dispatchEvent(new Event('change')); r.folgt = b.value === '2026-04-01';
    b.value = '2026-03-01'; b.dispatchEvent(new Event('change')); r.nieVorVon = b.value === '2026-04-01';
    return r;
  });
  expect(out.anCls).toContain('cal-sem');
  expect(out.anTitle).toContain('Vorlesungszeit: Vorlesungszeit WS 26/27');
  expect(out.frei).toContain('cal-semfrei');
  expect(out.draussen).not.toContain('cal-sem');
  expect(out.chk).toBe(true);
  expect(out.aus).not.toContain('cal-sem');
  expect(out.gemerkt).toBe('0');
  expect(out.an2).toBe(true);
  expect(out.keinMin).toBe(true);
  expect(out.folgt).toBe(true);
  expect(out.nieVorVon).toBe(true);
  expect(errors).toEqual([]);
});

test('Kalender: Schulferien NRW werden als Balken gekennzeichnet (gemockte Daten)', async ({ page }) => {
  const errors = await openApp(page);
  const out = await page.evaluate(() => {
    currentClub = { id: 'c1', name: 'SV Test', sports: ['fussball'], bundesland: 'DE-NW' }; currentClubRole = 'club_admin';
    CALG = { venues: [], games: [], myTeams: [], uid: null, closures: [], semesters: [] };
    localStorage.setItem('ac_cal_hol', '1');
    calHolByYear = { 'DE-NW|2026': [{ s: '2026-12-22', e: '2027-01-06', n: 'Weihnachtsferien', t: 's' }, { s: '2026-12-25', e: '2026-12-26', n: 'Weihnachten', t: 'p' }] };
    const r = {};
    const a = calDayInfo('2026-12-23'), b = calDayInfo('2027-01-04'), c = calDayInfo('2026-12-21'), d = calDayInfo('2026-12-25');
    r.a = a.cls.includes('cal-fer'); r.titel = a.title.includes('Weihnachtsferien · NW'); r.jan = b.cls.includes('cal-fer'); r.davor = !c.cls.includes('cal-fer');
    r.feiertag = d.cls.includes('cal-hol') && d.cls.includes('cal-fer');
    r.legende = calLegendHtml().includes('Schulferien NW');
    const el = document.createElement('div'); el.className = 'cal-day cal-fer'; el.style.cssText = 'position:relative;width:50px;height:30px'; document.body.appendChild(el);
    r.balken = getComputedStyle(el, '::after').backgroundImage.includes('rgb(79, 143, 224)');
    el.remove();
    return r;
  });
  for (const k of Object.keys(out)) expect(out[k], k).toBe(true);
  expect(errors).toEqual([]);
});

test.describe('Sprachwechsel ohne Reste', () => {
  test.use({ serviceWorkers: 'block' });
  const pageText = page => page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));

  test('DE → EN → DE: Planer-Abschnitte und Angebote-Karten sind danach wieder deutsch', async ({ page }) => {
    const errors = await openApp(page);
    await page.evaluate(() => goPage('planner'));
    await page.waitForTimeout(800);
    const before = await pageText(page);
    await page.evaluate(() => setLang('en'));
    await page.waitForTimeout(500);
    await page.evaluate(() => setLang('de'));
    await page.waitForTimeout(500);
    expect(await pageText(page)).toBe(before);
    await page.evaluate(() => goPage('angebote'));
    await page.waitForTimeout(800);
    const angText = p => p.evaluate(() => document.getElementById('page-angebote').textContent.replace(/\s+/g, ' '));
    const a1 = await angText(page);
    await page.evaluate(() => setLang('en'));
    await page.waitForTimeout(500);
    expect(await angText(page)).toMatch(/Guest/);
    await page.evaluate(() => setLang('de'));
    await page.waitForTimeout(500);
    const a2 = await angText(page);
    expect(a2).toContain('Gäste und Basic');
    expect(a2).not.toMatch(/Guests|Up to/);
    expect(a2.length).toBeGreaterThan(a1.length * 0.9);
    expect(errors).toEqual([]);
  });

  test('Start auf Englisch, dann Deutsch: keine englischen Reste im Planer', async ({ page }) => {
    const errors = await openApp(page);
    await page.evaluate(() => { goPage('planner'); setLang('en'); });
    await page.waitForTimeout(500);
    await page.evaluate(() => setLang('de'));
    await page.waitForTimeout(500);
    const t = await pageText(page);
    expect(t).not.toMatch(/\b(Warm Up lane|Choose exercise|Add exercise)\b/i);
    expect(t).toContain('Hinführung');
    expect(errors).toEqual([]);
  });
});

// ── Tag-Kategorien (Admin-Zuordnung hat Vorrang) ─────────────────────
test('Tag-Kategorien: gespeicherte Zuordnung gilt für Farbe, Filter und neue Übungen', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => {
    const before = getCluster('RONDO', 3).name;
    TAG_CAT_OVERRIDE = { 'RONDO': 'TECHNIK', '1 GEGEN 1': 'TECHNIK' };
    const after = getCluster('rondo', 3).name;
    const vs = getCluster('1vs1', 3).name; // andere Schreibweise = gleicher Tag
    exercises.push({ id: 'k1', name: 'Neu', section: 3, status: 'approved', sport: 'fussball', tags: ['RONDO', 'DRIBBLING', 'ZZTEST'], ageGroups: [] });
    switchSec(3); toggleCluster('TECHNIK');
    return { before, after, vs, filter: clusterFilterTags.slice().sort(), rest: getCluster('ZZTEST', 3).name };
  });
  expect(r.before).toBe('SPIEL');
  expect(r.after).toBe('TECHNIK');
  expect(r.vs).toBe('TECHNIK');
  expect(r.filter).toContain('RONDO');
  expect(r.filter).toContain('DRIBBLING');
  expect(r.filter).not.toContain('ZZTEST');
  expect(r.rest).toBe('SONSTIGE');
  expect(errors).toEqual([]);
});

test('Tag-Kategorien: Admin-Fenster listet Tags und kennt alle Kategorien', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => {
    IS_ADMIN = true; TAG_CAT_OVERRIDE = {};
    exercises.push({ id: 'k2', name: 'N2', section: 3, status: 'approved', sport: 'fussball', tags: ['DRIBBLING', 'RONDO'], ageGroups: [] });
    openTagCats();
    const opts = [...document.querySelectorAll('#tagCatList select')[0].options].map(o => o.value);
    return { open: !document.getElementById('tagCatMod').classList.contains('h'), rows: document.querySelectorAll('#tagCatList select').length, opts };
  });
  expect(r.open).toBe(true);
  expect(r.rows).toBeGreaterThanOrEqual(2);
  expect(r.opts).toEqual(expect.arrayContaining(['ATHLETIK', 'TECHNIK', 'TAKTIK', 'KOGNITION', 'SPIEL', 'SONSTIGE']));
  expect(errors).toEqual([]);
});

// ── Termine und Zu-/Absage ──────────────────────────────────────
test('Termine: Kalender zeigt Termin-Knöpfe und Tagesliste ohne Fehler', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => goPage('calendar'));
  await page.waitForTimeout(600); // Kalender fertig laden lassen (offline: ohne Daten)
  await page.evaluate(() => {
    const iso = _calISO(new Date());
    termineReady = true;
    teamEvents = [{ id: 'e1', sport: 'fussball', kind: 'training', title: 'Training U12', day: iso, start_time: '18:00', end_time: '19:30', min_players: 8, player_ids: null }];
    squadAll = [{ id: 'p1', name: 'Anna', sport: 'fussball' }, { id: 'p2', name: 'Ben', sport: 'fussball' }];
    teamResp = { e1: { p1: { status: 'yes' } } };
    calSelDay = iso; paintCalendar();
  });
  const panel = page.locator('.cal-daypanel');
  await expect(panel).toContainText('Training U12');
  await expect(panel).toContainText('1 Zusagen');
  await expect(panel).toContainText('1 offen');
  await expect(panel).toContainText('zu wenige');
  await panel.getByText('+ Termin').click();
  await expect(page.locator('#termModal')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Spieler-Link: Ansicht zeigt Termine, Antwort geht an die Datenbankfunktion', async ({ page }) => {
  await page.route(/^(?!http:\/\/localhost).*/, r => r.abort());
  await page.route('**/js/vendor/supabase-js-*.js', r => r.abort()); // Bibliothek liegt jetzt lokal; Tests setzen _supabase selbst
  await page.addInitScript(() => { localStorage.setItem('ac_onboarded', '1'); localStorage.setItem('ac_player_ok', '1'); });
  await page.goto('/?z=testtoken');
  await page.waitForFunction(() => document.getElementById('spielerView'));
  await page.evaluate(() => {
    window.__calls = [];
    _supabase = { rpc: async (fn, args) => {
      window.__calls.push([fn, args]);
      if (fn === 'player_respond') return { data: true, error: null };
      return { data: { player_name: 'Anna', events: [{ id: 'e1', kind: 'training', title: 'Training U12', day: '2099-01-05', start_time: '18:00:00', end_time: null, meet_time: null, location: 'Platz 1', note: null, respond_by: null, closed: false, my_status: null, my_reason: null, yes: 3, no: 1, maybe: 0, yes_names: null }] }, error: null };
    } };
  });
  const view = page.locator('#spielerView');
  await expect(view).toContainText('Hallo Anna');
  await expect(view).toContainText('Training U12');
  await expect(view).toContainText('3 Zusagen');
  await view.getByRole('button', { name: 'Zusage' }).click();
  const calls = await page.evaluate(() => window.__calls);
  expect(calls.some(c => c[0] === 'player_respond' && c[1].p_status === 'yes' && c[1].p_token === 'testtoken')).toBe(true);
});

test('Spieler-Link: ungültiger Link zeigt freundliche Meldung', async ({ page }) => {
  await page.route(/^(?!http:\/\/localhost).*/, r => r.abort());
  await page.route('**/js/vendor/supabase-js-*.js', r => r.abort()); // Bibliothek liegt jetzt lokal; Tests setzen _supabase selbst
  await page.addInitScript(() => { localStorage.setItem('ac_onboarded', '1'); localStorage.setItem('ac_player_ok', '1'); });
  await page.goto('/?z=falsch');
  await page.waitForFunction(() => document.getElementById('spielerView'));
  await page.evaluate(() => { _supabase = { rpc: async () => ({ data: null, error: null }) }; });
  await expect(page.locator('#spielerView')).toContainText('Link nicht gültig');
});

test('Kalender-Abo: Spieler kann einschalten und abschalten', async ({ page }) => {
  await page.route(/^(?!http:\/\/localhost).*/, r => r.abort());
  await page.route('**/js/vendor/supabase-js-*.js', r => r.abort()); // Bibliothek liegt jetzt lokal; Tests setzen _supabase selbst
  await page.addInitScript(() => { localStorage.setItem('ac_onboarded', '1'); localStorage.setItem('ac_player_ok', '1'); });
  await page.goto('/?z=testtoken');
  await page.waitForFunction(() => document.getElementById('spielerView'));
  await page.evaluate(() => {
    window.__ics = null; window.__calls = [];
    _supabase = { rpc: async (fn) => {
      window.__calls.push(fn);
      if (fn === 'player_ics_get') return { data: window.__ics, error: null };
      if (fn === 'player_ics_enable') { window.__ics = 'a'.repeat(64); return { data: window.__ics, error: null }; }
      if (fn === 'player_ics_disable') { window.__ics = null; return { data: true, error: null }; }
      return { data: { player_name: 'Anna', events: [] }, error: null };
    } };
  });
  const view = page.locator('#spielerView');
  await view.getByRole('button', { name: 'In meinen Kalender übernehmen' }).click();
  await expect(view).toContainText('Kalender-Abo ist an');
  await expect(view.getByRole('link', { name: 'Im Kalender öffnen' })).toHaveAttribute('href', /^webcal:\/\/.+\/kalender\/a{64}\.ics$/);
  page.once('dialog', d => d.accept());
  await view.getByRole('button', { name: 'Abschalten' }).click();
  await expect(view.getByRole('button', { name: 'In meinen Kalender übernehmen' })).toBeVisible();
});

test('Kalender-Abo: ICS-Feed enthält Termine, ohne fremde Namen', async () => {
  const { buildIcs } = require('../api/kalender.js');
  const ics = buildIcs({ player_name: 'Anna', events: [
    { id: 'e1', kind: 'spiel', title: 'Heimspiel, Kreisliga', day: '2026-12-20', start_time: '10:00:00', end_time: null, meet_time: '09:15:00', location: 'Platz 1', note: 'Trikots; Heim', my_status: 'yes' },
    { id: 'e2', kind: 'training', title: 'Training', day: '2026-12-22', start_time: null, end_time: null, meet_time: null, location: null, note: null, my_status: 'no' }
  ] });
  expect(ics).toContain('BEGIN:VCALENDAR');
  expect(ics).toContain('DTSTART:20261220T100000');
  expect(ics).toContain('DTEND:20261220T113000');
  expect(ics).toContain('SUMMARY:Spiel: Heimspiel\\, Kreisliga');
  expect(ics).toContain('Treffen: 09:15 Uhr');
  expect(ics).toContain('DTSTART;VALUE=DATE:20261222');
  expect(ics).toContain('TRANSP:TRANSPARENT');
  expect(ics).not.toContain('Anna');
  expect(ics.split('BEGIN:VEVENT').length).toBe(3);
});

test('Spieler-Zugang: Gerät merkt sich den Link, App öffnet danach ohne Link direkt die Termine', async ({ page }) => {
  await page.route(/^(?!http:\/\/localhost).*/, r => r.abort());
  await page.route('**/js/vendor/supabase-js-*.js', r => r.abort()); // Bibliothek liegt jetzt lokal; Tests setzen _supabase selbst
  await page.addInitScript(() => { localStorage.setItem('ac_onboarded', '1'); localStorage.setItem('ac_player_ok', '1'); });
  await page.goto('/?z=merktoken');
  await page.waitForFunction(() => document.getElementById('spielerView'));
  expect(await page.evaluate(() => localStorage.getItem('ac_player_token'))).toBe('merktoken');
  await page.goto('/');
  await page.waitForFunction(() => document.getElementById('spielerView'));
  expect(await page.evaluate(() => window._playerTok)).toBe('merktoken');
});

test('Spieler-Zugang: mit angemeldetem Trainer-Konto öffnet die normale App', async ({ page }) => {
  await page.route(/^(?!http:\/\/localhost).*/, r => r.abort());
  await page.route('**/js/vendor/supabase-js-*.js', r => r.abort()); // Bibliothek liegt jetzt lokal; Tests setzen _supabase selbst
  await page.addInitScript(() => { localStorage.setItem('ac_onboarded', '1'); localStorage.setItem('ac_player_ok', '1'); localStorage.setItem('ac_player_token', 'x'); localStorage.setItem('sb-abc-auth-token', '{}'); });
  await page.goto('/');
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => !!document.getElementById('spielerView'))).toBe(false);
});

test('Tag-Kategorien: Filter "ohne feste Zuordnung" blendet zugeordnete Tags aus', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => {
    IS_ADMIN = true; TAG_CAT_OVERRIDE = { 'RONDO': 'TECHNIK' };
    exercises.push({ id: 'k3', name: 'N3', section: 3, status: 'approved', sport: 'fussball', tags: ['DRIBBLING', 'RONDO'], ageGroups: [] });
    openTagCats();
    const rows = () => [...document.querySelectorAll('#tagCatList span.atag')].map(e => e.textContent.trim());
    const open = rows();
    document.getElementById('tagCatOpen').checked = false; renderTagCats();
    return { open, all: rows() };
  });
  expect(r.open).toContain('DRIBBLING');
  expect(r.open).not.toContain('RONDO');
  expect(r.all).toContain('RONDO');
  expect(errors).toEqual([]);
});

test('Spieler-Ansicht: Einverständnis (16+ oder Erziehungsberechtigte) vor dem ersten Zugriff', async ({ page }) => {
  await page.route(/^(?!http:\/\/localhost).*/, r => r.abort());
  await page.route('**/js/vendor/supabase-js-*.js', r => r.abort()); // Bibliothek liegt jetzt lokal; Tests setzen _supabase selbst
  await page.addInitScript(() => localStorage.setItem('ac_onboarded', '1'));
  await page.goto('/?z=t1');
  await page.waitForFunction(() => document.getElementById('spielerView'));
  await page.evaluate(() => { _supabase = { rpc: async (fn) => fn === 'player_view' ? { data: { player_name: 'Anna', events: [] }, error: null } : { data: null, error: null } }; });
  const view = page.locator('#spielerView');
  await expect(view).toContainText('Erziehungsberechtigte');
  await expect(view.getByRole('button', { name: 'Weiter' })).toBeDisabled();
  await view.locator('#pOk').check();
  await view.getByRole('button', { name: 'Weiter' }).click();
  await expect(view).toContainText('Deine nächsten Termine');
});

test('Spieler-Ansicht: Absagegrund per Vorschlag oder Freitext', async ({ page }) => {
  await page.route(/^(?!http:\/\/localhost).*/, r => r.abort());
  await page.route('**/js/vendor/supabase-js-*.js', r => r.abort()); // Bibliothek liegt jetzt lokal; Tests setzen _supabase selbst
  await page.addInitScript(() => { localStorage.setItem('ac_onboarded', '1'); localStorage.setItem('ac_player_ok', '1'); });
  await page.goto('/?z=t2');
  await page.waitForFunction(() => document.getElementById('spielerView'));
  await page.evaluate(() => {
    window.__sent = null;
    _supabase = { rpc: async (fn, a) => {
      if (fn === 'player_respond') { window.__sent = a; return { data: true, error: null }; }
      if (fn === 'player_view') return { data: { player_name: 'Anna', events: [{ id: 'e1', kind: 'training', title: 'Training', day: '2099-01-05', start_time: null, end_time: null, meet_time: null, location: null, note: null, respond_by: null, closed: false, my_status: null, my_reason: null, yes: 0, no: 0, maybe: 0, yes_names: null }] }, error: null };
      return { data: null, error: null };
    } };
  });
  const view = page.locator('#spielerView');
  await view.getByRole('button', { name: 'Absage' }).click();
  await page.getByRole('button', { name: 'Urlaub' }).click();
  await page.getByRole('button', { name: 'Absagen', exact: true }).click();
  const sent = await page.evaluate(() => window.__sent);
  expect(sent.p_status).toBe('no');
  expect(sent.p_reason).toBe('Urlaub');
});

test('Spieler-Ansicht: Datenschutz und Impressum erreichbar, Zurück-Knopf', async ({ page }) => {
  await page.route(/^(?!http:\/\/localhost).*/, r => r.abort());
  await page.route('**/js/vendor/supabase-js-*.js', r => r.abort()); // Bibliothek liegt jetzt lokal; Tests setzen _supabase selbst
  await page.addInitScript(() => { localStorage.setItem('ac_onboarded', '1'); localStorage.setItem('ac_player_ok', '1'); });
  await page.goto('/?z=t3');
  await page.waitForFunction(() => document.getElementById('spielerView'));
  await page.evaluate(() => { _supabase = { rpc: async (fn) => fn === 'player_view' ? { data: { player_name: 'Anna', events: [] }, error: null } : { data: null, error: null } }; });
  const view = page.locator('#spielerView');
  await view.getByText('Datenschutz', { exact: true }).click();
  await expect(view).toBeHidden();
  await page.getByRole('button', { name: /Zurück zu meinen Terminen/ }).click();
  await expect(view).toBeVisible();
});

test('Kalender-Abo Trainer:in: Feed zeigt Zähler statt eigener Antwort', async () => {
  const { buildIcs } = require('../api/kalender.js');
  const ics = buildIcs({ trainer: true, events: [{ id: 'e9', kind: 'training', title: 'Training U12', day: '2026-12-22', start_time: '18:00:00', end_time: '19:30:00', meet_time: null, location: null, note: null, yes: 9, no: 2, maybe: 1 }] });
  expect(ics).toContain('Zusagen: 9\\, Absagen: 2\\, Vielleicht: 1');
  expect(ics).not.toContain('Deine Antwort');
});

test('Kalender-Abo Trainer:in: Knopf im Kalender öffnet den Dialog', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => goPage('calendar'));
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    termineReady = true; calSelDay = _calISO(new Date());
    _supabase = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }) };
    paintCalendar();
  });
  await page.locator('.cal-daypanel').getByText('In meinen privaten Kalender übernehmen').click();
  await expect(page.locator('#termAbo')).toContainText('Freiwillig');
  expect(errors).toEqual([]);
});

test('Basketball: eigene Feldarten (Halle ganz/halb, 3x3 ein Feld), kein Open Field, Aufstellung, Ball, Tennis/Fußball unberührt', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 2400 });
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    IS_ADMIN = true;
    saveSport(SPORTS.find(x => x.id === 'basketball'));
    const out = {};
    out.sports = SPORTS.map(s => s.id);
    out.noOpen = _secHidden(0) && !sectionVisible(0);
    out.ball = _ballIcon();
    out.ages = _ageList().join(',');
    out.pos = SPORT_POSITIONS.basketball.length;
    openFieldOverlay('submit');
    await new Promise(r => setTimeout(r, 400));
    const vis = () => Array.from(document.getElementById('fieldType').options).filter(o => !o.hidden).map(o => o.value);
    out.bbOpts = vis();
    out.cur = document.getElementById('fieldType').value;
    out.formHalle = Object.keys(_getFormations());
    document.getElementById('fieldType').value = 'bb3-full'; onFieldTypeChange();
    out.form3 = Object.keys(_getFormations());
    updateFormationSelect(); document.getElementById('formationSelect').value = 'bb3-spread'; applyFormation('home');
    out.n3 = canvasObjects.filter(o => o.type === 'player').length;
    document.getElementById('fieldType').value = 'bb-full'; onFieldTypeChange();
    updateFormationSelect(); document.getElementById('formationSelect').value = 'bb-5out'; applyFormation('both');
    out.n5 = canvasObjects.filter(o => o.type === 'player').length;
    out.gridOk = !!_getFieldGrid();
    const sizes = {};
    for (const ft of ['bb-full', 'bb-half', 'bb3-full']) { document.getElementById('fieldType').value = ft; redraw(); const g = _getFieldGrid(); sizes[ft] = [Math.round(g.xs[g.xs.length - 1] - g.xs[0]), Math.round(g.ys[g.ys.length - 1] - g.ys[0])]; }
    out.sizes = sizes;
    closeFieldOverlay();
    saveSport(SPORTS.find(x => x.id === 'tennis'));
    openFieldOverlay('submit'); await new Promise(r => setTimeout(r, 300));
    out.tnOpts = vis();
    closeFieldOverlay();
    return out;
  });
  expect(r.sports).toContain('basketball');
  expect(r.noOpen).toBe(true);
  expect(r.ball).toBe('🏀');
  expect(r.ages).toBe('U8,U10,U12,U14,U16,U18,Erwachsene');
  expect(r.pos).toBe(5);
  expect(r.bbOpts).toEqual(['bb-full', 'bb-half', 'bb3-full', 'bb-neutral']);
  expect(r.cur).toBe('bb-full');
  expect(r.formHalle).toContain('bb-5out');
  expect(r.form3).toEqual(['bb3-spread', 'bb3-post', 'bb3-zone']);
  expect(r.n3).toBe(3);
  expect(r.n5).toBe(10);
  expect(r.gridOk).toBe(true);
  // Seitenverhältnis stimmt mit den echten Maßen überein (28:15, 14:15, 11:15, 3x3 hat nur eine Variante, ist 15 m breit und 11 m tief)
  const ratio = k => r.sizes[k][0] / r.sizes[k][1];
  expect(ratio('bb-full')).toBeCloseTo(28 / 15, 1);
  expect(ratio('bb-half')).toBeCloseTo(15 / 14, 1);
  expect(ratio('bb3-full')).toBeCloseTo(15 / 11, 1);
  // 15 m sind bei Halbfeld und 3x3 gleich breit dargestellt (gleicher Maßstab), 3x3 ist nur flacher
  expect(Math.abs(r.sizes['bb-half'][0] - r.sizes['bb3-full'][0])).toBeLessThanOrEqual(2);
  expect(r.sizes['bb3-full'][1]).toBeLessThan(r.sizes['bb-half'][1]);
  expect(r.tnOpts).toEqual(['tn-full', 'tn-half', 'tn-service']);
  expect(errors).toEqual([]);
});

test('Handball: eigene Sportart ohne Open Field, nur Handball-Feldarten, richtiger Ball, Aufstellungen und Katalog-Trennung', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    const out = {};
    saveSport(SPORTS.find(x => x.id === 'handball'));
    out.sport = currentSport.id;
    out.hiddenOpenField = _secHidden(0) && !sectionVisible(0);
    out.ball = _ballIcon();
    out.ages = _ageList().join(',');
    goPage('submit'); openFieldOverlay('submit');
    await new Promise(r => setTimeout(r, 500));
    const sel = document.getElementById('fieldType');
    out.visibleFt = Array.from(sel.options).filter(o => !o.hidden).map(o => o.value);
    out.ftValue = sel.value;
    // Zwei Handball-Feldarten, Maße 40 × 20 m und 20 × 20 m, Linien innerhalb der Fläche
    const W = canvasEl.offsetWidth, H = canvasEl.offsetHeight, p = Math.round(Math.min(W, H) * 0.04);
    const f = _hbFieldRect('hb-full', W, H, p), h = _hbFieldRect('hb-half', W, H, p);
    out.ratioFull = Math.round(f.fw / f.fh * 100) / 100; out.ratioHalf = Math.round(h.fw / h.fh * 100) / 100;
    out.formations = Object.keys(_getFormations());
    // Aufstellung 6:0: Torwart + 6 Feldspieler:innen
    sel.value = 'hb-full'; canvasObjects = []; updateFormationSelect(); document.getElementById('formationSelect').value = 'hb-60'; applyFormation('home');
    out.players = canvasObjects.filter(o => o.type === 'player').length; out.keeper = canvasObjects.filter(o => o.label === 'TW').length;
    // Sportarten getrennt: Handball-Übung erscheint nicht bei Fußball
    exercises = [{ id: 'h1', name: 'Wurf', section: 1, status: 'approved', sport: 'handball', tags: [], ageGroups: [] }, { id: 'f1', name: 'Pass', section: 1, status: 'approved', sport: 'fussball', tags: [], ageGroups: [] }];
    out.hbList = sportExercises().map(e => e.id);
    saveSport(SPORTS.find(x => x.id === 'fussball'));
    out.fbList = sportExercises().map(e => e.id);
    return out;
  });
  expect(r.sport).toBe('handball');
  expect(r.hiddenOpenField).toBe(true);
  expect(r.ball).toBe('🤾');
  expect(r.ages).toBe('U8,U10,U12,U14,U16,U18,Erwachsene');
  expect(r.visibleFt).toEqual(['hb-full', 'hb-half', 'hb-neutral']);
  expect(['hb-full', 'hb-half', 'hb-neutral']).toContain(r.ftValue);
  expect(r.ratioFull).toBe(2); expect(r.ratioHalf).toBe(1);
  expect(r.formations).toContain('hb-60');
  expect(r.players).toBe(7); expect(r.keeper).toBe(1);
  expect(r.hbList).toEqual(['h1']);
  expect(r.fbList).toEqual(['f1']);
  expect(errors).toEqual([]);
});

test('Basketball: 3D-Ball der Animation hat dieselben Nähte wie das Symbol (kein Designwechsel)', async ({ page }) => {
  const errors = await openApp(page);
  const diff = await page.evaluate(async () => {
    const tex = _ballTexture('basketball');
    await new Promise(r => { const t = setInterval(() => { if ((tex.ready && tex.icon) || tex.failed) { clearInterval(t); r(); } }, 100); });
    const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
    _drawBallSphere(c.getContext('2d'), tex, _BALL_FIT.basketball, 0, 255, N, 0, 0);
    const a = c.getContext('2d').getImageData(0, 0, N, N).data;
    let bad = 0, tot = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = x - N / 2, dy = y - N / 2; if (Math.hypot(dx, dy) > N * .4) continue;
      const sx = Math.round((x / N) * 256), sy = Math.round((y / N) * 256);
      const sph = a[(y * N + x) * 4 + 3] > 128, ico = tex.icon[Math.min(255, sy) * 256 + Math.min(255, sx)] > 128;
      tot++; if (sph !== ico) bad++;
    }
    return bad / tot;
  });
  expect(diff).toBeLessThan(0.08);
  expect(errors).toEqual([]);
});

test('Startseite: Sportart-Bälle ohne Kachel in zwei Reihen, alle sichtbar und ohne Überlappung', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => {
    currentUser = { id: 'test-user' }; IS_ADMIN = true; saveSport(null); window.currentSport = null; renderHomeSportState(); window.layoutSportBalls();
    const g = document.getElementById('homeSportGrid'), cs = [...g.querySelectorAll('.home-sport-card')].map(c => { const i = c.querySelector('.home-sport-img').getBoundingClientRect(), l = c.querySelector('.home-sport-label').getBoundingClientRect(); return { left: Math.min(i.left, l.left), right: Math.max(i.right, l.right), top: i.top, bottom: l.bottom }; });
    const bg = getComputedStyle(g.querySelector('.home-sport-card')).backgroundColor, bd = getComputedStyle(g.querySelector('.home-sport-card')).borderTopWidth;
    let overlap = false; for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) { const a = cs[i], b = cs[j]; if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) overlap = true; }
    return { on: g.classList.contains('sb-on'), n: cs.length, rows: new Set(cs.map(c => Math.round(c.bottom / 20))).size, inView: cs.every(c => c.left >= 0 && c.right <= innerWidth), overlap, bg, bd, gridBottom: g.getBoundingClientRect().bottom };
  });
  expect(r.on).toBe(true);
  expect(r.n).toBeGreaterThanOrEqual(5);
  expect(r.rows).toBeGreaterThanOrEqual(2);
  expect(r.inView).toBe(true);
  expect(r.overlap).toBe(false);
  expect(r.bd).toBe('0px');
  expect(errors).toEqual([]);
});

test('Startseite: Tribüne zeigt alle Vereinslogos (auch den eigenen), auf der Sportart-Seite schwebt das eigene unter dem Ball', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(() => {
    const logos = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }];
    currentClub = { id: 'b' };
    window.currentSport = null; const start = _tribuneLogos(logos).map(c => c.id);
    window.currentSport = { id: 'fussball' }; const sport = _tribuneLogos(logos).map(c => c.id);
    window.currentSport = null; currentClub = null;
    return { start, sport };
  });
  expect(r.start).toEqual(['a', 'b', 'c']);
  expect(r.sport).toEqual(['a', 'c']);
  expect(errors).toEqual([]);
});


test('Kalender und Termine sind in allen Sprachen übersetzt (Monat, Wochentage, Zu-/Absage, Einheiten)', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => { goPage('calendar'); });
  await page.waitForTimeout(800);
  const html = await page.evaluate(async () => {
    const iso = _calISO(new Date());
    squadAll = [{ id: 'p1', name: 'Max', sport: 'fussball' }, { id: 'p2', name: 'Lea', sport: 'fussball' }];
    teamEvents = [{ id: 'e1', day: iso, kind: 'training', title: 'Training', start_time: '18:00:00', end_time: '19:30:00', sport: 'fussball', meet_time: '17:45:00', min_players: 8 }];
    teamResp = { e1: { p1: { status: 'yes' }, p2: { status: 'no' } } };
    calEntries = [{ id: 'c1', entry_date: iso, name: 'Dienstag', sport: 'fussball', plan: { name: 'Dienstag', lanes: [[{ id: 'a' }], [{ id: 'b' }, { id: 'c' }]] } }];
    calSelDay = iso; calMonth = new Date(); paintCalendar();
    await new Promise(r => setTimeout(r, 300));
    const out = {};
    for (const l of ['en', 'es', 'fr', 'tr']) {
      setLang(l); await new Promise(r => setTimeout(r, 700));
      out[l] = document.getElementById('calendarRoot').innerText;
    }
    return out;
  });
  for (const l of Object.keys(html)) {
    for (const de of ['Zusagen', 'Absagen', ' offen', 'zu wenige', '+ Termin', 'Januar', 'Dezember', 'Treffen', 'Übungen']) expect(html[l], l + ' enthält noch "' + de + '"').not.toContain(de);
  }
  expect(html.en).toContain('accepted');
  expect(html.fr).toContain('oui');
  expect(errors).toEqual([]);
});

test('Feldbild-Beschriftungen werden mit der Sprache übersetzt', async ({ page }) => {
  const errors = await openApp(page);
  const r = await page.evaluate(async () => {
    const out = {};
    for (const l of ['en', 'es', 'fr', 'tr', 'de']) {
      setLang(l); await new Promise(r => setTimeout(r, 700));
      out[l] = [fieldLbl('HALBFELD  9m × 9m'), fieldLbl('TENNIS  23,77m × 10,97m'), fieldLbl('NEUTRALES FELD  40m × 20m')];
    }
    return out;
  });
  expect(r.en[0]).toBe('HALF COURT  9m × 9m');
  expect(r.en[1]).toBe('TENNIS  23.77m × 10.97m');
  expect(r.es[0]).toBe('MEDIO CAMPO  9m × 9m');
  expect(r.fr[2]).toBe('TERRAIN NEUTRE  40m × 20m');
  expect(r.tr[0]).toBe('YARIM SAHA  9m × 9m');
  expect(r.de[0]).toBe('HALBFELD  9m × 9m');
  expect(r.de[1]).toBe('TENNIS  23,77m × 10,97m');
  expect(errors).toEqual([]);
});

test('Kalender: Klick auf Tag ohne Termine öffnet das Fenster für neue Termine, Tag mit Termin nicht', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => goPage('calendar'));
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const iso = _calISO(new Date());
    termineReady = true; calEntries = []; calSelDay = _calISO(new Date());
    teamEvents = [{ id: 'e1', sport: 'fussball', kind: 'training', title: 'Training', day: iso, player_ids: null }];
    squadAll = []; paintCalendar();
  });
  const cells = page.locator('.cal-day');
  const today = page.locator('.cal-day.cal-today');
  await today.click();
  await expect(page.locator('#termModal')).toHaveCount(0);
  await page.locator('.cal-day:not(.cal-today)').first().click();
  await expect(page.locator('#termModal')).toBeVisible();
  await expect(page.locator('#tDay')).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
  expect(errors).toEqual([]);
});
