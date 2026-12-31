// ══════════════════════════════════════════════════════════════════
// MODUL: ÜBUNG IN ANDERE SPORTART KOPIEREN (nur Admin)
// Gedacht für sportartunabhängige Übungen (Aufwärmen, Koordination, Athletik …): Kopie in die Zielsportart legen, dort nur den Untergrund (Feldart) wählen.
// Regeln: Die Kopie ist eine eigene Übung in der Zielsportart. Übungen bleiben sonst strikt nach Sportart getrennt.
// Tags nur aus der bestehenden Liste der Zielsportart. Das Feldbild wird nur hier, auf Admin-Wunsch, auf die gewählte Feldart gelegt.
// Übersetzungen hängen am deutschen Text: gleiche Texte der Kopie sind schon übersetzt, es wird nichts doppelt übersetzt.
// ══════════════════════════════════════════════════════════════════
const _XC_FIELD_PREFIX = { volleyball: 'vb-', tennis: 'tn-', handball: 'hb-', basketball: 'bb-' };

// Feldarten einer Sportart, aus der Auswahlliste des Feldeditors (Wert + Beschriftung)
function _xcFieldTypes(sportId) {
  const sel = document.getElementById('fieldType');
  if (!sel) return [];
  const prefixes = Object.values(_XC_FIELD_PREFIX);
  return Array.from(sel.options).filter(o => {
    const own = _XC_FIELD_PREFIX[sportId];
    if (own) return o.value.startsWith(own);
    return !prefixes.some(p => o.value.startsWith(p)); // Fußball: alles ohne Sportart-Vorsatz
  }).map(o => ({ value: o.value, label: o.textContent.trim() + (o.value.startsWith('vb-beach') ? '' : '') }));
}

function _xcSportLabel(id) { const s = (typeof SPORTS !== 'undefined' ? SPORTS : []).find(x => x.id === id); return s ? s.label : id; }

// Tags, die in der Zielsportart schon vorkommen (Schlüssel wie bei der Doppelungs-Kontrolle)
function _xcTargetTags(targetId) {
  const key = t => (typeof TagCanon !== 'undefined' && TagCanon.key) ? TagCanon.key(t) : String(t).trim().toUpperCase();
  const m = new Map();
  exercises.forEach(e => {
    if ((e.sport || 'fussball') !== targetId) return;
    (e.tags || []).forEach(t => { const k = key(t); if (!m.has(k)) m.set(k, String(t).toUpperCase()); });
  });
  return { key, map: m };
}

// Altersstufen übernehmen; hat die Zielsportart andere Stufen (z. B. Volleyball U12 statt U11), wird auf die nächsthöhere gleichwertige Stufe gesetzt
function _xcMapAges(ages, target) {
  const list = (typeof _ageList === 'function') ? _ageList(target) : [];
  if (!ages || !ages.length || !list.length) return ages ? [...ages] : [];
  const num = a => { const m = /^U(\d+)$/.exec(a); return m ? +m[1] : 99; };
  const out = [];
  ages.forEach(a => {
    const hit = list.includes(a) ? a : (list.find(x => num(x) >= num(a)) || list[list.length - 1]);
    if (!out.includes(hit)) out.push(hit);
  });
  return out;
}

function openCopyToSport(id) {
  if (!IS_ADMIN) return;
  const e = exercises.find(x => x.id === id);
  if (!e) return;
  const from = e.sport || 'fussball';
  const targets = (typeof SPORTS !== 'undefined' ? SPORTS : []).filter(s => s.id !== from);
  let host = document.getElementById('copySportMod');
  if (!host) {
    host = document.createElement('div');
    host.className = 'mbg h'; host.id = 'copySportMod';
    host.innerHTML = '<div class="md" style="max-width:520px;max-height:calc(90*var(--vh,1vh));overflow-y:auto;"><div class="mhdr"><div class="mtit">In andere Sportart kopieren</div><button class="mcl" onclick="closeMod(\'copySportMod\')">✕</button></div><div class="mbody" id="copySportBody"></div></div>';
    document.body.appendChild(host);
  }
  const body = document.getElementById('copySportBody');
  const esc2 = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  if (!targets.length) { body.innerHTML = '<p>Es gibt keine andere Sportart.</p>'; openMod('copySportMod'); return; }
  body.innerHTML = `
    <p style="margin:0 0 12px;color:var(--text-2);font-size:calc(14px*var(--fs,1));">„${esc2(e.name)}“ als eigene Übung in andere Sportarten kopieren. Wähle dort nur den Untergrund; alles andere bleibt, du kannst es danach wie gewohnt bearbeiten.</p>
    ${targets.map(s => {
      const fts = _xcFieldTypes(s.id);
      return `<div style="display:flex;align-items:center;gap:10px;margin:8px 0;">
        <label style="display:flex;align-items:center;gap:8px;flex:1;font-weight:700;"><input type="checkbox" class="xc-sport" value="${esc2(s.id)}"> ${esc2(s.label)}</label>
        <select class="xc-ft" data-sport="${esc2(s.id)}" style="padding:6px 8px;border-radius:8px;border:1px solid var(--border);">${fts.length ? fts.map(f => `<option value="${esc2(f.value)}">${esc2(f.label)}</option>`).join('') : '<option value="">Untergrund später wählen</option>'}</select>
      </div>`;
    }).join('')}
    <div id="xcMsg" style="margin:10px 0;font-size:calc(13px*var(--fs,1));color:var(--text-2);"></div>
    <button class="gbtn" id="xcGo" onclick="copyExToSports('${escJs(e.id)}')" style="width:100%;padding:12px;">Kopieren</button>`;
  openMod('copySportMod');
}

async function copyExToSports(id) {
  if (!IS_ADMIN) return;
  const e = exercises.find(x => x.id === id);
  if (!e) return;
  if (!_supabase || !apiOnline) { showToast('Keine Verbindung – Kopie kann nicht für alle gespeichert werden', 'err'); return; }
  const picks = Array.from(document.querySelectorAll('#copySportBody .xc-sport:checked')).map(c => c.value);
  if (!picks.length) { showToast('Bitte mindestens eine Sportart wählen', 'err'); return; }
  const btn = document.getElementById('xcGo'); if (btn) { btn.disabled = true; btn.textContent = 'Kopiere …'; }
  const report = [];
  for (const target of picks) {
    const label = _xcSportLabel(target);
    const ftSel = document.querySelector('#copySportBody .xc-ft[data-sport="' + target + '"]');
    const fieldType = (ftSel && ftSel.value) || null;
    // Doppelung: gleicher Name im gleichen Abschnitt der Zielsportart
    const section = (e.section === 0 && typeof _secHidden === 'function' && _secHidden(0, target)) ? 1 : e.section; // Zielsport ohne Open Field
    const dup = exercises.find(x => (x.sport || 'fussball') === target && x.section === section && ctNorm(x.name).toLowerCase() === ctNorm(e.name).toLowerCase() && x.status !== 'deleted');
    if (dup) { report.push(label + ': gibt es schon, nicht noch einmal kopiert'); continue; }
    // Tags nur aus der Liste der Zielsportart
    const tt = _xcTargetTags(target);
    const tags = [], dropped = [];
    (e.tags || []).forEach(t => { const hit = tt.map.get(tt.key(t)); if (hit) { if (!tags.includes(hit)) tags.push(hit); } else dropped.push(t); });
    // Kopie ohne Datenbank-Speicherung aufbauen
    const copy = { ...JSON.parse(JSON.stringify({ name: e.name, desc: e.desc || '', players: e.players || '', material: e.material || '', difficulty: e.difficulty || '', duration: e.duration || null, canvasObjects: e.canvasObjects || [], canvasSize: e.canvasSize || null })),
      section, tags, sport: target, ageGroups: _xcMapAges(e.ageGroups, target), fieldType: fieldType || '', image: null };
    const hasDraw = copy.canvasObjects.length > 0;
    let note = '';
    if (hasDraw && fieldType && typeof renderExLive === 'function') {
      copy.id = 'xc-' + uid();
      const url = renderExLive(copy);
      if (url) copy.image = url; else note = ' (Zeichnung konnte nicht auf den neuen Untergrund gelegt werden: in der Kopie mit 🎨 neu speichern)';
    } else if (!hasDraw) {
      copy.image = e.image || null; // reines Bild ohne Zeichnung (z. B. Foto): unverändert übernehmen
    }
    const saved = await _persistNewExercise(copy);
    if (!saved) { report.push(label + ': Speichern fehlgeschlagen'); continue; }
    if (saved.sport !== target) { report.push(label + ': Sportart wurde nicht gespeichert, bitte Kopie prüfen'); }
    copy.id = saved.id; copy.image = saved.image; copy.status = 'approved';
    exercises.push(copy);
    report.push(label + ': kopiert' + (dropped.length ? ' (Tags nicht in ' + label + ', weggelassen: ' + dropped.join(', ') + ')' : '') + (section !== e.section ? ' (als Warm Up, weil ' + label + ' kein Open Field hat)' : '') + (JSON.stringify(copy.ageGroups) !== JSON.stringify(e.ageGroups || []) ? ' (Altersstufen auf ' + label + ' angepasst: ' + copy.ageGroups.join(', ') + ')' : '') + note);
  }
  save();
  try { renderStbar(); renderSection(); } catch (x) { /* Anzeige */ }
  const msg = document.getElementById('xcMsg');
  if (msg) msg.innerHTML = report.map(r => '• ' + r.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))).join('<br>');
  if (btn) { btn.disabled = false; btn.textContent = 'Fertig – weitere kopieren'; }
  showToast('Kopieren abgeschlossen');
}
