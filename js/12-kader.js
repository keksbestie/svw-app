// ══════════════════════════════════════════════════════════════════
// MODUL: KADER-VERWALTUNG + TRAININGSPLAN-KADER
// ══════════════════════════════════════════════════════════════════
let squadAll = [];     // alle Spieler des Kontos: [{id, name, number, position, ageGroup, sport}]
let squad = [];        // nur die Spieler der aktuell gewählten Sportart (siehe refreshSquad)

// Jahrgänge je Sportart (Volleyball: U12–U20 wie beim Erstellen der Übungen)
const KADER_AGES_DEFAULT=['U7','U8','U9','U10','U11','U12','U13','U14','U15','U16','U17','U18','U19','U20','U21','U23','Senioren','Seniorinnen'];
function kaderAgeList(sp){ sp=sp||currentSportId(); return sp==='volleyball' ? AGE_GROUPS_VB.slice() : sp==='basketball' ? AGE_GROUPS_BB.slice() : sp==='handball' ? AGE_GROUPS_HB.slice() : KADER_AGES_DEFAULT.slice(); }
function fillAgeSelect(selected){
  const sel=document.getElementById('pAge'); if(!sel) return;
  const opts=kaderAgeList();
  if(selected && !opts.includes(selected)) opts.push(selected); // alter Wert bleibt sichtbar
  sel.innerHTML='<option value="">-- wählen --</option>'+opts.map(o=>`<option>${esc(o)}</option>`).join('');
  sel.value=selected||'';
}

// Positionen je Sportart (Tennis: keine Positionen)
const SPORT_POSITIONS = {
  fussball: ['Torwart','Innenverteidiger','Außenverteidiger','Defensives Mittelfeld','Zentrales Mittelfeld','Offensives Mittelfeld','Außensturm','Mittelstürmer'],
  volleyball: ['Außen','Diagonal','Mitte','Libero/Libera','Zuspiel','Universal'],
  basketball: ['Point Guard','Shooting Guard','Small Forward','Power Forward','Center'],
  tennis: [],
  handball: ['Torwart','Linksaußen','Rückraum links','Rückraum Mitte','Rückraum rechts','Rechtsaußen','Kreis']
};
function currentSportId() {
  if (window.currentSport && window.currentSport.id) return window.currentSport.id;
  try { const g = typeof getSavedSport === 'function' && getSavedSport(); if (g) return g.id; } catch {}
  return 'fussball';
}
function refreshSquad() {
  const sp = currentSportId();
  squad = squadAll.filter(p => (p.sport || 'fussball') === sp);
}
let editPlayerId = null;
let coaches = [];       // Trainerteam: [{id, name, role}] – pro Übung im Plan einplanbar
let editCoachId = null;
const COACH_ROLES = ['Cheftrainer:in','Co-Trainer:in','Torwarttrainer:in','Athletiktrainer:in','Betreuer:in'];

// IDs der Spieler, die heute beim Training dabei sind (null = ganzer Kader)
let planSquadAbsent = new Set(); // IDs der Abwesenden

// ── Trainingsplan-Kader ───────────────────────────────────────────
function squadForPlan() {
  if (!squad.length) return [];
  return squad.filter(p => !planSquadAbsent.has(p.id));
}

function initPlanSquad() {
  const wrap = document.getElementById('planSquadWrap');
  if (wrap) wrap.style.display = squad.length ? '' : 'none';
  renderSquadDrop();
}

function renderSquadDrop() {
  const list = document.getElementById('squadPlayerList');
  if (!list) return;
  list.innerHTML = squad.map(p => `
    <label style="display:flex;align-items:center;gap:10px;padding:6px 14px;cursor:pointer;font-size:calc(13px*var(--fs,1));" onclick="toggleSquadPlayer(event,'${escJs(p.id)}')">
      <input type="checkbox" data-pid="${esc(p.id)}" ${planSquadAbsent.has(p.id)?'':'checked'} style="accent-color:var(--accent);width:15px;height:15px;">
      <span>${escH(p.name)}${p.ageGroup?` <span style="font-size:calc(10px*var(--fs,1));color:var(--gd2);">${esc(p.ageGroup)}</span>`:''}</span>
    </label>
  `).join('');
  updateSquadLabel();
}

function toggleSquadDrop() {
  const drop = document.getElementById('planSquadDrop');
  if (!drop) return;
  const open = drop.style.display !== 'none';
  drop.style.display = open ? 'none' : 'block';
  if (!open) renderSquadDrop();
}

function toggleAllSquad(e) {
  e.stopPropagation();
  const allChk = document.getElementById('squadAllChk');
  // Let the checkbox toggle first
  setTimeout(() => {
    if (allChk.checked) {
      planSquadAbsent.clear();
    } else {
      squad.forEach(p => planSquadAbsent.add(p.id));
    }
    renderSquadDrop();
    renderLanes();
  }, 0);
}

function toggleSquadPlayer(e, id) {
  e.stopPropagation();
  const chk = e.currentTarget.querySelector('input');
  setTimeout(() => {
    if (chk.checked) {
      planSquadAbsent.delete(id);
    } else {
      planSquadAbsent.add(id);
    }
    updateSquadLabel();
    const allChk = document.getElementById('squadAllChk');
    if (allChk) allChk.checked = planSquadAbsent.size === 0;
    renderLanes();
  }, 0);
}

function updateSquadLabel() {
  const label = document.getElementById('planSquadLabel');
  if (!label) return;
  const present = squad.length - planSquadAbsent.size;
  label.textContent = planSquadAbsent.size === 0
    ? 'Ganzer Kader'
    : `${present} von ${squad.length} Spieler:innen`;
}

// Schließt Squad-Dropdown wenn außerhalb geklickt
document.addEventListener('click', e => {
  if (!e.target.closest('#planSquadWrap')) {
    const drop = document.getElementById('planSquadDrop');
    if (drop) drop.style.display = 'none';
  }
});

// ── Ausschluss-Dropdown pro Übung ────────────────────────────────
let _excDropTarget = null; // {exId, si}

function toggleExcludeDrop(exId, si, btn) {
  // Altes Dropdown entfernen
  const existing = document.getElementById('excDrop');
  if (existing) {
    const same = _excDropTarget && _excDropTarget.exId === exId && _excDropTarget.si === si;
    existing.remove();
    _excDropTarget = null;
    if (same) return;
  }

  _excDropTarget = {exId, si};
  const lane = currentPlan.lanes[si] || [];
  const item = lane.map(r => typeof r === 'string' ? {id:r} : r).find(r => r.id === exId);
  const excluded = new Set(item?.excludedIds || []);
  const present = squadForPlan();

  const drop = document.createElement('div');
  drop.id = 'excDrop';
  drop.style.cssText = 'position:fixed;min-width:200px;background:var(--surface);border:1.5px solid var(--border);border-radius:10px;box-shadow:var(--shadow-lg);z-index:500;padding:8px 0;max-height:280px;overflow-y:auto;';

  const rect = btn.getBoundingClientRect();
  drop.style.top = (rect.bottom + 6) + 'px';
  drop.style.left = Math.max(8, rect.left - 120) + 'px';

  drop.innerHTML = `<div style="padding:5px 12px 4px;font-size:calc(9px*var(--fs,1));font-weight:800;letter-spacing:2px;text-transform:uppercase;color:var(--gd2);">Nicht dabei bei dieser Übung</div>` +
    present.map(p => `
      <label style="display:flex;align-items:center;gap:9px;padding:6px 12px;cursor:pointer;font-size:calc(12px*var(--fs,1));" onclick="event.stopPropagation()">
        <input type="checkbox" data-pid="${esc(p.id)}" ${excluded.has(p.id)?'checked':''} style="accent-color:#e53935;width:14px;height:14px;"
          onchange="setExclude('${escJs(exId)}',${Number(si)||0},'${escJs(p.id)}',this.checked)">
        ${escH(p.name)}
      </label>
    `).join('');

  document.body.appendChild(drop);
}

function setExclude(exId, si, pid, excluded) {
  const lane = currentPlan.lanes[si] || [];
  const idx = lane.findIndex(r => (typeof r === 'string' ? r : r.id) === exId);
  if (idx < 0) return;
  const item = typeof lane[idx] === 'string' ? {id: lane[idx]} : {...lane[idx]};
  const set = new Set(item.excludedIds || []);
  excluded ? set.add(pid) : set.delete(pid);
  item.excludedIds = [...set];
  lane[idx] = item;
  currentPlan.lanes[si] = lane;
  save();
  renderLanes();
}

document.addEventListener('click', e => {
  if (!e.target.closest('#excDrop') && !e.target.closest('.pi-squad-btn')) {
    const drop = document.getElementById('excDrop');
    if (drop) { drop.remove(); _excDropTarget = null; }
  }
});

// ── Init ──────────────────────────────────────────────────────────
async function loadSquad() {
  const menuBtn = document.getElementById('menuKaderBtn');
  if (menuBtn) menuBtn.style.display = currentUser ? '' : 'none';
  const navBtn = document.getElementById('navKaderBtn');
  if (navBtn) navBtn.style.display = currentUser ? '' : 'none';

  if (!_supabase || !currentUser) { loadSquadLocal(); return; }
  try {
    // Eigene Spieler plus die Spieler meiner Mannschaft (zweite:r Trainer:in sieht dieselben)
    let q = _supabase.from('players').select('*');
    q = (typeof CLUB_TEAM !== 'undefined' && CLUB_TEAM && CLUB_TEAM.id)
      ? q.or(`owner_id.eq.${currentUser.id},slot_id.eq.${CLUB_TEAM.id}`) : q.eq('owner_id', currentUser.id);
    const { data, error } = await q.order('name');
    if (error) throw error;
    squadAll = (data || []).map(r => ({
      id: r.id, name: r.name,
      number: r.number || '', position: r.position || '', ageGroup: r.age_group || '',
      sport: r.sport || 'fussball'
    }));
    cacheSquadLocal();
    refreshSquad();
  } catch (e) {
    console.warn('Kader laden fehlgeschlagen, nutze Cache:', e);
    loadSquadLocal();
  }
  await loadCoaches();
}

async function loadCoaches() {
  loadCoachesLocal();
  if (!_supabase || !currentUser) return;
  try {
    const { data, error } = await _supabase.from('coaches').select('*').eq('owner_id', currentUser.id).order('name');
    if (error) throw error;
    if (data && data.length) {
      coaches = data.map(r => ({ id: r.id, name: r.name, role: r.role || '' }));
      cacheCoachesLocal();
    } else if (coaches.length) {
      // Nur lokal vorhandene Einträge (Tabelle war noch nicht da) einmalig sichern
      await _supabase.from('coaches').insert(coaches.map(c => ({ id: c.id, owner_id: currentUser.id, name: c.name, role: c.role || null })));
    }
  } catch (e) {
    console.warn('Trainerteam laden fehlgeschlagen, nutze lokalen Stand:', e);
  }
}
function loadCoachesLocal() {
  try { const raw = localStorage.getItem('ac_coaches'); coaches = raw ? JSON.parse(raw) : []; } catch { coaches = []; }
}
function cacheCoachesLocal() {
  try { localStorage.setItem('ac_coaches', JSON.stringify(coaches)); } catch {}
}

function loadSquadLocal() {
  try {
    const raw = localStorage.getItem('ac_squad');
    if (raw) squadAll = JSON.parse(raw);
  } catch {}
  refreshSquad();
}

function cacheSquadLocal() {
  try { localStorage.setItem('ac_squad', JSON.stringify(squadAll)); } catch {}
}

// ── Render ────────────────────────────────────────────────────────
function renderKaderPage() {
  const list = document.getElementById('kaderList');
  const empty = document.getElementById('kaderEmpty');
  const menuBtn = document.getElementById('menuKaderBtn');
  const navBtn2 = document.getElementById('navKaderBtn');

  // Show menu/nav entry only when logged in
  if (menuBtn) menuBtn.style.display = currentUser ? '' : 'none';
  if (navBtn2) navBtn2.style.display = currentUser ? '' : 'none';

  if (!currentUser) {
    list.innerHTML = '<div style="text-align:center;padding:48px 24px;color:var(--gd2);"><div style="font-size:calc(13px*var(--fs,1));">Bitte melde dich an, um deinen Kader zu verwalten.</div></div>';
    if (empty) empty.style.display = 'none';
    return;
  }

  renderCoachList();
  renderOtherSportsHint();
  if (!squad.length) {
    list.innerHTML = '';
    if (empty) empty.style.display = '';
    return;
  }
  if (empty) empty.style.display = 'none';

  // Group by ageGroup
  const groups = {};
  squad.forEach(p => {
    const g = p.ageGroup || 'Ohne Jahrgang';
    if (!groups[g]) groups[g] = [];
    groups[g].push(p);
  });

  const AGE_ORDER = ['U7','U8','U9','U10','U11','U12','U13','U14','U15','U16','U17','U18','U19','U20','U21','U23','Senioren','Seniorinnen','Erwachsene','Ohne Jahrgang'];
  const sortedGroups = Object.keys(groups).sort((a, b) => {
    const ai = AGE_ORDER.indexOf(a), bi = AGE_ORDER.indexOf(b);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });

  list.innerHTML = sortedGroups.map(g => `
    <div style="margin-bottom:24px;">
      <div class="fsec" style="margin-top:0;">${esc(g)} &mdash; ${groups[g].length} Spieler:innen</div>
      <div class="kc-grid">${groups[g].map(kcardHTML).join('')}</div>
    </div>
  `).join('');
  kcLoadCounts();
}

// ── Spielerkarten (Sammelkarten-Look): Vorderseite = Infos, Klick dreht die Karte, hinten stehen die Notizen ──
const KC_POS_ABBR = {
  'Torwart':'TW','Innenverteidiger':'IV','Außenverteidiger':'AV','Defensives Mittelfeld':'DM','Zentrales Mittelfeld':'ZM',
  'Offensives Mittelfeld':'OM','Außensturm':'AS','Mittelstürmer':'MS',
  'Außen':'AU','Diagonal':'DI','Mitte':'MI','Libero/Libera':'LI','Zuspiel':'ZU','Universal':'UN'
};
function kcPosAbbr(pos) { return pos ? (KC_POS_ABBR[pos] || pos.replace(/[^A-Za-zÄÖÜäöü]/g, '').slice(0, 3).toUpperCase()) : ''; }
function kcSport(p) { return (p.sport || 'fussball'); }
function kcSportLabel(id) { const s = (typeof SPORTS !== 'undefined' ? SPORTS : []).find(x => x.id === id); return s ? s.label : id; }

// Felder der Kartenvorderseite: neue Spielerinfos (z. B. Trainingsbeteiligung, Diagnostikdaten) hier als Eintrag ergänzen.
// value liefert den Text oder null (dann bleibt das Feld weg, nichts wird erfunden). Mehr als 3 Felder laufen automatisch in eine neue Zeile.
const KC_FIELDS = [
  { label: 'Jahrgang', value: p => p.ageGroup || '–' },
  { label: 'Sportart', value: p => kcSportLabel(kcSport(p)) },
  { label: 'Notizen', value: () => '–', cls: 'kc-ncount' } // Zahl wird nachgeladen (kcLoadCounts)
];
function kcFields(p) {
  return KC_FIELDS.map(f => ({ label: f.label, value: f.value(p), cls: f.cls })).filter(f => f.value !== null && f.value !== undefined);
}

function kcardHTML(p) {
  const sp = kcSport(p), pid = esc(p.id), pj = escJs(p.id);
  const pencil = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  return `<div class="kc-wrap"><div class="kcard" data-sport="${esc(sp)}" data-pid="${pid}" role="button" tabindex="0" aria-pressed="false" aria-label="${esc(p.name)}"
      onclick="kcFlip(this)" onkeydown="if((event.key==='Enter'||event.key===' ')&&event.target===this){event.preventDefault();kcFlip(this)}">
    <div class="kc-in">
      <div class="kc-face kc-front">
        <div class="kc-top">
          <div class="kc-id">
            <div class="kc-num">${p.number ? esc(p.number) : '–'}</div>
            <div class="kc-pos">${esc(kcPosAbbr(p.position) || kcSportLabel(sp))}</div>
          </div>
          <button type="button" class="kc-edit" title="Spieler:in bearbeiten" aria-label="Spieler:in bearbeiten" onclick="event.stopPropagation();openPlayerModal('${pj}')">${pencil}</button>
        </div>
        <div class="kc-ball"><img src="icons/sport-${esc(sp)}-w.png" alt="" draggable="false"></div>
        <div class="kc-name"><span>${escH(p.name)}</span></div>
        <div class="kc-line"></div>
        <div class="kc-stats">${kcFields(p).map(f => `<div><b${f.cls ? ` class="${f.cls}" data-pid="${pid}"` : ''}>${esc(f.value)}</b><span>${esc(f.label)}</span></div>`).join('')}</div>
        <div class="kc-posfull">${p.position ? escH(p.position) : ''}</div>
      </div>
      <div class="kc-face kc-back" inert>
        <div class="kc-bhead"><span class="kc-bnum">${p.number ? esc(p.number) : '–'}</span><span class="kc-bname">${escH(p.name)}</span></div>
        <div class="kc-btitle">Notizen</div>
        <div class="kc-notes" data-pid="${pid}"></div>
        <div class="kc-bfoot">
          <button type="button" class="kc-bbtn" onclick="event.stopPropagation();openPlayerModal('${pj}')">Bearbeiten</button>
          <button type="button" class="kc-bbtn kc-bprint" title="Karte drucken" aria-label="Karte drucken" onclick="event.stopPropagation();kcPrint('${pj}')"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V3h12v6"/><path d="M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><rect x="6" y="14" width="12" height="7"/></svg></button>
          <button type="button" class="kc-bbtn" onclick="event.stopPropagation();kcFlip(this.closest('.kcard'))">Zurück</button>
        </div>
      </div>
    </div>
  </div></div>`;
}

// ── Karte drucken: Vorder- und Rückseite in Kartengröße (63 × 88 mm) nebeneinander zum Ausschneiden.
// Helle, tintensparende Fassung (dunkle Flächen würden beim Drucken viel Tinte kosten und grau werden).
async function kcPrint(id) {
  const p = squad.find(x => x.id === id); if (!p) return;
  let notes = [];
  if (_supabase && currentUser) {
    try {
      const { data } = await _supabase.from('player_notes').select('note_date,text,created_at')
        .eq('player_id', id).eq('owner_id', currentUser.id)
        .order('note_date', { ascending: false }).order('created_at', { ascending: false });
      notes = data || [];
    } catch (e) { console.warn('Notizen für Druck nicht verfügbar', e); }
  }
  const sp = kcSport(p);
  const ball = new URL('icons/sport-' + sp + '-w.png', location.href).href;
  const stats = kcFields(p).filter(f => !f.cls).map(f => `<div><b>${esc(f.value)}</b><span>${esc(f.label)}</span></div>`).join('')
    + `<div><b>${notes.length}</b><span>Notizen</span></div>`;
  const noteHtml = notes.length ? notes.map(n => `<div class="n"><time>${esc(_noteDateLabel(n.note_date))}</time><p>${esc(n.text)}</p></div>`).join('') : '<p class="e">Noch keine Notizen.</p>';
  const w = window.open('', '_blank', 'width=760,height=620');
  if (!w) { showToast('Pop-ups sind blockiert – bitte erlauben', 'err'); return; }
  w.document.write(`<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${esc(p.name)}</title><style>
@page{size:A4;margin:14mm}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font-family:'Segoe UI',Arial,sans-serif;color:#111}
.row{display:flex;gap:6mm;align-items:flex-start}
.c{--cut:9mm;width:63mm;height:88mm;padding:.5mm;background:linear-gradient(135deg,#0f8a5a,#9fe9c6 50%,#0f8a5a);
  clip-path:polygon(0 0,calc(100% - var(--cut)) 0,100% var(--cut),100% 100%,var(--cut) 100%,0 calc(100% - var(--cut)))}
.ci{width:100%;height:100%;padding:4mm;display:flex;flex-direction:column;
  clip-path:polygon(0 0,calc(100% - var(--cut) + .4mm) 0,100% calc(var(--cut) - .4mm),100% 100%,calc(var(--cut) - .4mm) 100%,0 calc(100% - var(--cut) + .4mm));
  background:repeating-linear-gradient(135deg,transparent 0 2.5mm,rgba(15,138,90,.06) 2.5mm 2.8mm),linear-gradient(160deg,#e6f6ee,#fff 60%)}
.num{font-size:26pt;font-weight:800;line-height:1;color:#0b6e48}
.pos{font-size:9pt;font-weight:700;letter-spacing:.12em;color:#0f8a5a;margin-top:1mm}
.ball{flex:1;display:flex;align-items:center;justify-content:center}.ball img{width:30mm;filter:brightness(0) opacity(.85)}
.nm{text-align:center;font-size:12pt;font-weight:800;margin-bottom:2mm;word-break:break-word}
.st{display:grid;grid-template-columns:repeat(3,1fr);gap:1mm;text-align:center;border-top:.3mm solid #0f8a5a;padding-top:2mm}
.st b{display:block;font-size:9pt}.st span{font-size:6pt;letter-spacing:.1em;text-transform:uppercase;color:#0b6e48}
.bk h3{margin:0 0 1mm;font-size:11pt}.bk .hd{display:flex;gap:2mm;align-items:baseline;border-bottom:.3mm solid #0f8a5a;padding-bottom:1.5mm;margin-bottom:2mm}
.bk .hd b{font-size:15pt;color:#0b6e48}.bk .hd span{font-size:10pt;font-weight:700}
.bk .t{font-size:6.5pt;letter-spacing:.14em;text-transform:uppercase;color:#0b6e48;font-weight:700;margin-bottom:1.5mm}
.n{border:.2mm solid #b9d8c9;border-radius:1.5mm;padding:1.5mm 2mm;margin-bottom:1.5mm;break-inside:avoid}
.n time{display:block;font-size:6.5pt;font-weight:700;color:#0b6e48}.n p{margin:0;font-size:7.5pt;line-height:1.35;white-space:pre-wrap;word-break:break-word}
.e{font-size:8pt;color:#555}.bk{overflow:hidden}
.hint{font-size:9pt;color:#666;margin:0 0 5mm}@media print{.hint{display:none}}
</style></head><body>
<p class="hint">Karte ausdrucken (Strg+P), ausschneiden und falten oder beidseitig drucken.</p>
<div class="row">
 <div class="c"><div class="ci"><div><div class="num">${p.number ? esc(p.number) : '–'}</div><div class="pos">${esc(kcPosAbbr(p.position) || kcSportLabel(sp))}</div></div>
  <div class="ball"><img src="${esc(ball)}" alt=""></div><div class="nm">${escH(p.name)}</div><div class="st">${stats}</div></div></div>
 <div class="c bk"><div class="ci"><div class="hd"><b>${p.number ? esc(p.number) : '–'}</b><span>${escH(p.name)}</span></div><div class="t">Notizen</div>${noteHtml}</div></div>
</div>
<script>window.addEventListener('load',function(){setTimeout(function(){window.print()},300)})<\/script>
</body></html>`);
  w.document.close();
}

// Anzahl der Notizen je Spieler (nur Zahlen; die Texte liegen nur in der Datenbank und werden erst beim Umdrehen geladen)
async function kcLoadCounts() {
  if (!_supabase || !currentUser) return;
  try {
    const { data, error } = await _supabase.from('player_notes').select('player_id').eq('owner_id', currentUser.id);
    if (error) throw error;
    const counts = {};
    (data || []).forEach(r => { counts[r.player_id] = (counts[r.player_id] || 0) + 1; });
    document.querySelectorAll('.kc-ncount').forEach(el => { el.textContent = counts[el.dataset.pid] || 0; });
  } catch (e) { console.warn('Notizen-Anzahl nicht verfügbar', e); }
}

function kcFlip(card) {
  if (!card) return;
  const on = !card.classList.contains('is-flipped');
  // Es ist immer nur eine Karte umgedreht: andere drehen zurück
  if (on) document.querySelectorAll('.kcard.is-flipped').forEach(c => { if (c !== card) kcFlip(c); });
  card.classList.toggle('is-flipped', on);
  card.setAttribute('aria-pressed', on ? 'true' : 'false');
  const front = card.querySelector('.kc-front'), back = card.querySelector('.kc-back');
  if (on) { front.setAttribute('inert', ''); back.removeAttribute('inert'); kcLoadNotes(card); }
  else {
    back.setAttribute('inert', ''); front.removeAttribute('inert');
    setTimeout(() => { if (!card.classList.contains('is-flipped')) { const n = card.querySelector('.kc-notes'); if (n) n.innerHTML = ''; } }, 750); // Notizen nicht im Seitentext liegen lassen
  }
}

async function kcLoadNotes(card) {
  const box = card.querySelector('.kc-notes'); if (!box) return;
  const pid = card.dataset.pid;
  if (!pid || !_supabase || !currentUser) { box.innerHTML = '<div class="kc-empty">Notizen sind noch nicht verfügbar.</div>'; return; }
  box.innerHTML = '<div class="kc-empty">Lädt …</div>';
  const { data, error } = await _supabase.from('player_notes').select('id,note_date,text,created_at')
    .eq('player_id', pid).eq('owner_id', currentUser.id)
    .order('note_date', { ascending: false }).order('created_at', { ascending: false });
  if (!card.classList.contains('is-flipped')) return; // inzwischen wieder umgedreht
  if (error) { box.innerHTML = '<div class="kc-empty">Notizen sind noch nicht verfügbar.</div>'; console.warn('Notizen laden fehlgeschlagen', error); return; }
  box.innerHTML = (data && data.length)
    ? data.map(n => `<div class="kc-note"><time>${esc(_noteDateLabel(n.note_date))}</time><p>${esc(n.text)}</p></div>`).join('')
    : '<div class="kc-empty">Noch keine Notizen.</div>';
}

// Nach dem Schließen des Bearbeiten-Fensters: Notizen-Zahl und aufgeklappte Rückseiten auffrischen
function kcRefreshAfterModal() {
  if (!document.querySelector('.kcard')) return;
  kcLoadCounts();
  document.querySelectorAll('.kcard.is-flipped').forEach(kcLoadNotes);
}

// Spieler gehören zu einer Sportart. Hat das Konto Spieler:innen in anderen Sportarten, zeigt ein Hinweis, wo sie stehen (mit Wechsel-Knopf).
function renderOtherSportsHint() {
  const box = document.getElementById('kaderOtherSports'); if (!box) return;
  const sp = currentSportId(), counts = {};
  squadAll.forEach(p => { const k = p.sport || 'fussball'; if (k !== sp) counts[k] = (counts[k] || 0) + 1; });
  const ids = Object.keys(counts);
  if (!ids.length || !currentUser) { box.style.display = 'none'; box.innerHTML = ''; return; }
  box.style.display = '';
  box.innerHTML = '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-2);margin-bottom:8px;">Weitere Spieler:innen gehören zu anderen Sportarten:</div><div style="display:flex;flex-wrap:wrap;gap:8px;">'
    + ids.map(id => `<button type="button" class="bsc" onclick="kcSwitchSport('${escJs(id)}')" style="padding:7px 14px;">${esc(kcSportLabel(id))} <span style="opacity:.7;">${counts[id]}</span></button>`).join('') + '</div>';
}
function kcSwitchSport(id) {
  const sport = (typeof SPORTS !== 'undefined' ? SPORTS : []).find(x => x.id === id);
  if (!sport) return;
  if (typeof isSportAvailable === 'function' && typeof isSportUnlocked === 'function' && isSportAvailable(id) && isSportUnlocked(id)) {
    saveSport(sport); renderHomeSportState(); renderKaderPage();
  } else if (typeof selectSport === 'function') selectSport(id); // zeigt den passenden Hinweis (bald verfügbar / im Konto freischalten)
}

function renderCoachList() {
  const el = document.getElementById('coachList'); if (!el) return;
  if (!coaches.length) { el.innerHTML = '<div style="font-size:calc(13px*var(--fs,1));color:var(--gd2);padding:6px 0;">Noch keine Trainer:innen angelegt.</div>'; return; }
  el.innerHTML = coaches.map(c => `
    <div style="background:var(--surface);border-radius:10px;padding:12px 16px;box-shadow:var(--sh);display:flex;align-items:center;gap:14px;cursor:pointer;" onclick="openCoachModal('${escJs(c.id)}')">
      <div style="width:36px;height:36px;border-radius:50%;background:#e8f0fe;color:#1a56c4;display:flex;align-items:center;justify-content:center;font-size:calc(16px*var(--fs,1));flex-shrink:0;">🧑‍🏫</div>
      <div style="flex:1;min-width:0;">
        <div style="font-weight:700;font-size:calc(14px*var(--fs,1));white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(c.name)}</div>
        ${c.role ? `<div style="font-size:calc(11px*var(--fs,1));color:var(--gd2);">${esc(c.role)}</div>` : ''}
      </div>
      <div style="font-size:calc(11px*var(--fs,1));color:var(--gd2);flex-shrink:0;">&#9998;</div>
    </div>`).join('');
}

// ── Trainerteam: Modal + Speichern ───────────────────────────────
function openCoachModal(id) {
  editCoachId = id || null;
  const c = id ? coaches.find(x => x.id === id) : null;
  if (id && !c) return;
  document.getElementById('cName').value = c ? c.name : '';
  document.getElementById('cRole').value = c ? (c.role || '') : '';
  document.getElementById('coachModalTitle').textContent = c ? 'Trainer:in bearbeiten' : 'Trainer:in anlegen';
  document.getElementById('coachDeleteBtn').style.display = c ? '' : 'none';
  document.getElementById('coachModal').classList.remove('h');
  setTimeout(() => document.getElementById('cName').focus(), 50);
}
function closeCoachModal() { document.getElementById('coachModal').classList.add('h'); editCoachId = null; }

async function saveCoach() {
  if (!currentUser) { showToast('Bitte zuerst anmelden', 'err'); return; }
  const name = document.getElementById('cName').value.trim();
  const role = document.getElementById('cRole').value;
  if (!name) { showToast('Bitte einen Namen eingeben', 'err'); return; }
  if (coaches.some(c => c.name.toLowerCase() === name.toLowerCase() && c.id !== editCoachId)) { showToast(`„${name}" ist bereits im Trainerteam`, 'err'); return; }
  const btn = document.getElementById('coachSaveBtn'); btn.disabled = true;
  let dbErr = null;
  try {
    if (editCoachId) {
      const i = coaches.findIndex(c => c.id === editCoachId);
      if (i !== -1) coaches[i] = { ...coaches[i], name, role };
      if (_supabase) { const r = await _supabase.from('coaches').update({ name, role: role || null }).eq('id', editCoachId).eq('owner_id', currentUser.id); dbErr = r.error; }
    } else {
      const c = { id: uid(), name, role };
      coaches.push(c);
      if (_supabase) { const r = await _supabase.from('coaches').insert({ id: c.id, owner_id: currentUser.id, name, role: role || null }); dbErr = r.error; }
    }
    coaches.sort((a, b) => a.name.localeCompare(b.name, 'de'));
    cacheCoachesLocal();
    showToast(dbErr ? 'Nur auf diesem Gerät gespeichert' : (editCoachId ? 'Trainer:in aktualisiert' : 'Trainer:in angelegt'), dbErr ? 'err' : '');
    closeCoachModal();
    renderKaderPage();
    if (typeof renderLanes === 'function') renderLanes();
  } finally { btn.disabled = false; }
}

async function deleteCoach() {
  if (!editCoachId) return;
  if (!confirm('Trainer:in wirklich löschen? Sie wird auch aus den Übungen im aktuellen Plan entfernt.')) return;
  const id = editCoachId;
  coaches = coaches.filter(c => c.id !== id);
  // aus dem aktuellen Plan entfernen
  try {
    (currentPlan.lanes || []).forEach((lane, si) => {
      currentPlan.lanes[si] = (lane || []).map(r => (typeof r === 'object' && r.coachIds) ? { ...r, coachIds: r.coachIds.filter(x => x !== id) } : r);
    });
    save();
  } catch (e) {}
  if (_supabase && currentUser) await _supabase.from('coaches').delete().eq('id', id).eq('owner_id', currentUser.id);
  cacheCoachesLocal();
  showToast('Trainer:in gelöscht');
  closeCoachModal();
  renderKaderPage();
  if (typeof renderLanes === 'function') renderLanes();
}

// ── Trainer:in pro Übung im Plan einplanen ───────────────────────
function coachNames(ids) {
  const set = new Set(ids || []);
  return coaches.filter(c => set.has(c.id)).map(c => c.name);
}
function toggleCoachDrop(exId, si, btn) {
  const existing = document.getElementById('coachDrop');
  if (existing) { existing.remove(); if (existing.dataset.key === exId + '|' + si) return; }
  const lane = currentPlan.lanes[si] || [];
  const item = lane.map(r => typeof r === 'string' ? { id: r } : r).find(r => r.id === exId);
  const chosen = new Set(item?.coachIds || []);
  const drop = document.createElement('div');
  drop.id = 'coachDrop'; drop.dataset.key = exId + '|' + si;
  drop.style.cssText = 'position:fixed;min-width:210px;background:var(--surface);border:1.5px solid var(--border);border-radius:10px;box-shadow:var(--shadow-lg);z-index:500;padding:8px 0;max-height:280px;overflow-y:auto;';
  const rect = btn.getBoundingClientRect();
  drop.style.top = (rect.bottom + 6) + 'px';
  drop.style.left = Math.max(8, Math.min(rect.left - 120, window.innerWidth - 226)) + 'px';
  drop.innerHTML = '<div style="padding:5px 12px 4px;font-size:calc(9px*var(--fs,1));font-weight:800;letter-spacing:2px;text-transform:uppercase;color:var(--gd2);">Trainer:in bei dieser Übung</div>'
    + coaches.map(c => `
      <label style="display:flex;align-items:center;gap:9px;padding:6px 12px;cursor:pointer;font-size:calc(12px*var(--fs,1));" onclick="event.stopPropagation()">
        <input type="checkbox" ${chosen.has(c.id) ? 'checked' : ''} style="accent-color:#1a56c4;width:14px;height:14px;"
          onchange="setLaneCoach('${escJs(exId)}',${Number(si) || 0},'${escJs(c.id)}',this.checked)">
        ${esc(c.name)}${c.role ? ` <span style="font-size:calc(10px*var(--fs,1));color:var(--gd2);">${esc(c.role)}</span>` : ''}
      </label>`).join('');
  document.body.appendChild(drop);
}
function setLaneCoach(exId, si, cid, on) {
  const lane = currentPlan.lanes[si] || [];
  const idx = lane.findIndex(r => (typeof r === 'string' ? r : r.id) === exId);
  if (idx < 0) return;
  const item = typeof lane[idx] === 'string' ? { id: lane[idx] } : { ...lane[idx] };
  const set = new Set(item.coachIds || []);
  on ? set.add(cid) : set.delete(cid);
  item.coachIds = [...set];
  lane[idx] = item; currentPlan.lanes[si] = lane;
  save();
  renderLanes();
}
document.addEventListener('click', e => {
  if (!e.target.closest('#coachDrop') && !e.target.closest('.pi-coach-btn')) { const d = document.getElementById('coachDrop'); if (d) d.remove(); }
});

function escH(s) {
  return esc(s);
}

// Positionsliste passend zur Sportart füllen; bei Tennis das Feld ausblenden
function fillPositionSelect(selected) {
  const sel = document.getElementById('pPosition'); if (!sel) return;
  const list = SPORT_POSITIONS[currentSportId()] || [];
  const opts = list.slice();
  if (selected && !opts.includes(selected)) opts.push(selected);
  sel.innerHTML = '<option value="">-- wählen --</option>' + opts.map(o => `<option>${esc(o)}</option>`).join('');
  sel.value = selected || '';
  const fg = sel.closest('.fg'); if (fg) fg.style.display = list.length ? '' : 'none';
}

// ── Modal ─────────────────────────────────────────────────────────
function openPlayerModal(id) {
  editPlayerId = id || null;
  const modal = document.getElementById('playerModal');
  const title = document.getElementById('playerModalTitle');
  const delBtn = document.getElementById('playerDeleteBtn');

  if (id) {
    const p = squad.find(x => x.id === id);
    if (!p) return;
    document.getElementById('pName').value = p.name;
    document.getElementById('pNumber').value = p.number || '';
    fillAgeSelect(p.ageGroup || '');
    fillPositionSelect(p.position || '');
    title.textContent = 'Spieler:in bearbeiten';
    delBtn.style.display = '';
    loadPlayerNotes(id);
    fillMoveTeams();
  } else {
    { const mw = document.getElementById('playerMoveWrap'); if (mw) mw.style.display = 'none'; }
    document.getElementById('pName').value = '';
    document.getElementById('pNumber').value = '';
    fillAgeSelect('');
    fillPositionSelect('');
    title.textContent = 'Spieler:in anlegen';
    delBtn.style.display = 'none';
    { const w = document.getElementById('playerNotesWrap'); if (w) w.style.display = 'none'; }
  }

  modal.classList.remove('h');
  setTimeout(() => document.getElementById('pName').focus(), 50);
}

// Spieler in eine andere Mannschaft des Vereins verschieben (serverseitig geprüft: SQL move_player)
async function fillMoveTeams() {
  const wrap = document.getElementById('playerMoveWrap'), sel = document.getElementById('playerMoveSel');
  if (!wrap || !sel) return;
  wrap.style.display = 'none';
  if (!_supabase || !currentUser || !currentClub || !CLUB_TEAM) return;
  const { data } = await _supabase.from('club_slots').select('id, name, age_group, slot_index, sport, user_id').eq('club_id', currentClub.id).order('slot_index');
  const sp = currentSportId();
  const opts = (data || []).filter(t => t.id !== CLUB_TEAM.id && t.user_id && (t.sport || 'fussball') === sp);
  if (!opts.length) return;
  sel.innerHTML = opts.map(t => `<option value="${esc(t.id)}">${esc(teamLabel(t))}</option>`).join('');
  wrap.style.display = '';
}
async function movePlayerToTeam() {
  const sel = document.getElementById('playerMoveSel');
  if (!editPlayerId || !sel || !sel.value) return;
  const p = squad.find(x => x.id === editPlayerId);
  if (!confirm(`„${p ? p.name : 'Spieler'}" in die Mannschaft „${sel.options[sel.selectedIndex].text}" verschieben? Du siehst diese:n Spieler:in danach nicht mehr.`)) return;
  const { error } = await _supabase.rpc('move_player', { p_player: editPlayerId, p_slot: sel.value });
  if (error) { showToast('Verschieben nicht möglich: ' + (error.message || ''), 'err'); return; }
  squadAll = squadAll.filter(x => x.id !== editPlayerId);
  cacheSquadLocal(); refreshSquad();
  showToast('Spieler:in verschoben.');
  closePlayerModal(); renderKaderPage();
}

function closePlayerModal() {
  document.getElementById('playerModal').classList.add('h');
  editPlayerId = null;
  playerNotes = []; // Notizen nie im Speicher behalten
  kcRefreshAfterModal();
}

// ── Kartei: Notizen zur Person ────────────────────────────────────
// Liegen nur in der Datenbank (Tabelle player_notes, nur für das Konto lesbar/schreibbar), nie im lokalen Speicher.
let playerNotes = [];
let _openNoteIds = new Set();
function _todayISO() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function _noteDateLabel(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; }

async function loadPlayerNotes(playerId) {
  const wrap = document.getElementById('playerNotesWrap');
  if (!wrap) return;
  playerNotes = []; _openNoteIds = new Set();
  if (!playerId || !_supabase || !currentUser) { wrap.style.display = 'none'; return; }
  wrap.style.display = '';
  document.getElementById('pnDate').value = _todayISO();
  document.getElementById('pnText').value = '';
  document.getElementById('playerNotesList').innerHTML = '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);">Lädt …</div>';
  const { data, error } = await _supabase.from('player_notes').select('id,note_date,text,created_at')
    .eq('player_id', playerId).eq('owner_id', currentUser.id)
    .order('note_date', { ascending: false }).order('created_at', { ascending: false });
  if (editPlayerId !== playerId) return; // Fenster wurde inzwischen gewechselt/geschlossen
  if (error) {
    document.getElementById('playerNotesList').innerHTML = '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);">Notizen sind noch nicht verfügbar.</div>';
    console.warn('Notizen laden fehlgeschlagen', error);
    return;
  }
  playerNotes = data || [];
  renderPlayerNotes();
}

function renderPlayerNotes() {
  const el = document.getElementById('playerNotesList'); if (!el) return;
  if (!playerNotes.length) { el.innerHTML = '<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);">Noch keine Notizen.</div>'; return; }
  el.innerHTML = playerNotes.map(n => {
    const open = _openNoteIds.has(n.id);
    return `<div style="background:var(--surface-2);border:1px solid var(--border);border-radius:10px;padding:10px 12px;">
      <div style="display:flex;align-items:center;gap:8px;">
        <div style="flex:1;min-width:0;cursor:pointer;" onclick="togglePlayerNote('${escJs(n.id)}')">
          <div style="font-size:calc(11px*var(--fs,1));font-weight:800;color:var(--accent);">${esc(_noteDateLabel(n.note_date))}</div>
          <div style="font-size:calc(13px*var(--fs,1));color:var(--text-1);line-height:1.5;white-space:pre-wrap;word-break:break-word;${open ? '' : 'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;'}">${esc(n.text)}</div>
        </div>
        <button type="button" onclick="deletePlayerNote('${escJs(n.id)}')" title="Notiz löschen" aria-label="Notiz löschen" style="background:none;border:none;cursor:pointer;color:var(--text-3);font-size:calc(15px*var(--fs,1));padding:4px 6px;flex-shrink:0;">🗑</button>
      </div>
    </div>`;
  }).join('');
}

function togglePlayerNote(id) { _openNoteIds.has(id) ? _openNoteIds.delete(id) : _openNoteIds.add(id); renderPlayerNotes(); }

async function addPlayerNote(silentEmpty) {
  if (!editPlayerId || !currentUser) return false;
  const text = (document.getElementById('pnText').value || '').trim();
  const date = document.getElementById('pnDate').value || _todayISO();
  if (!text) { if (!silentEmpty) showToast('Bitte eine Notiz eingeben', 'err'); return !!silentEmpty; }
  const btn = document.getElementById('pnAddBtn'); btn.disabled = true;
  const { data, error } = await _supabase.from('player_notes')
    .insert({ player_id: editPlayerId, owner_id: currentUser.id, note_date: date, text })
    .select('id,note_date,text,created_at').single();
  btn.disabled = false;
  if (error || !data) { showToast('Notiz konnte nicht gespeichert werden', 'err'); console.warn(error); return false; }
  playerNotes.unshift(data);
  playerNotes.sort((a, b) => (b.note_date || '').localeCompare(a.note_date || '') || (b.created_at || '').localeCompare(a.created_at || ''));
  document.getElementById('pnText').value = '';
  renderPlayerNotes();
  showToast('Notiz gespeichert');
  return true;
}

async function deletePlayerNote(id) {
  if (!confirm('Notiz wirklich löschen?')) return;
  const { error } = await _supabase.from('player_notes').delete().eq('id', id).eq('owner_id', currentUser.id);
  if (error) { showToast('Notiz konnte nicht gelöscht werden', 'err'); return; }
  playerNotes = playerNotes.filter(n => n.id !== id);
  _openNoteIds.delete(id);
  renderPlayerNotes();
}

async function savePlayer() {
  if (!currentUser) { showToast('Bitte zuerst anmelden', 'err'); return; }
  const name = document.getElementById('pName').value.trim();
  if (!name) { showToast('Bitte einen Namen eingeben', 'err'); return; }

  const data = {
    name,
    number: document.getElementById('pNumber').value.trim(),
    ageGroup: document.getElementById('pAge').value,
    position: SPORT_POSITIONS[currentSportId()].length ? document.getElementById('pPosition').value : ''
  };

  // Duplikatsprüfung: gleicher Name (case-insensitiv), anderer Eintrag
  const nameLower = name.toLowerCase();
  const duplicate = squad.find(p => p.name.toLowerCase() === nameLower && p.id !== editPlayerId);
  if (duplicate) {
    showToast(`„${duplicate.name}" ist bereits im Kader`, 'err');
    return;
  }

  const btn = document.getElementById('playerSaveBtn');
  btn.disabled = true;

  try {
    // Text im Notizfeld wird beim Speichern mitgesichert (kein Verlust, wenn "Notiz hinzufügen" nicht gedrückt wurde)
    if (editPlayerId && !(await addPlayerNote(true))) return;
    if (editPlayerId) {
      // Update
      const idx = squadAll.findIndex(p => p.id === editPlayerId);
      if (idx !== -1) squadAll[idx] = { ...squadAll[idx], ...data };
      if (_supabase && currentUser) {
        await _supabase.from('players').update({
          name: data.name, number: data.number || null,
          age_group: data.ageGroup || null, position: data.position || null
        }).eq('id', editPlayerId);
      }
    } else {
      // Insert
      const newPlayer = { id: uid(), ...data, sport: currentSportId() };
      squadAll.push(newPlayer);
      if (_supabase && currentUser) {
        const row = {
          id: newPlayer.id, owner_id: currentUser.id,
          name: data.name, number: data.number || null,
          age_group: data.ageGroup || null, position: data.position || null,
          sport: newPlayer.sport
        };
        if (typeof CLUB_TEAM !== 'undefined' && CLUB_TEAM && CLUB_TEAM.id) row.slot_id = CLUB_TEAM.id;
        const r = await _supabase.from('players').insert(row);
        if (r.error) { delete row.sport; await _supabase.from('players').insert(row); } // Spalte "sport" noch nicht angelegt
      }
    }
    refreshSquad();
    cacheSquadLocal();
    showToast(editPlayerId ? 'Spieler:in aktualisiert' : 'Spieler:in angelegt');
    closePlayerModal();
    renderKaderPage();
  } catch (e) {
    console.error(e);
    showToast('Fehler beim Speichern', 'err');
  } finally {
    btn.disabled = false;
  }
}

async function deletePlayer() {
  if (!editPlayerId) return;
  if (!confirm('Spieler:in wirklich löschen?')) return;

  squadAll = squadAll.filter(p => p.id !== editPlayerId);
  refreshSquad();
  if (_supabase && currentUser) {
    await _supabase.from('players').delete()
      .eq('id', editPlayerId);
  }
  cacheSquadLocal();
  showToast('Spieler:in gelöscht');
  closePlayerModal();
  renderKaderPage();
}
