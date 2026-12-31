// ══════════════════════════════════════════════════════════════════
// MODUL: CORE / STATE / API
// ══════════════════════════════════════════════════════════════════
// Enthält: globaler Anwendungs-State (exercises, savedPlans, ltpBlocks
// etc.), API-Anbindung (loadAPI/saveAPI), localStorage-Caching,
// Seitennavigation (goPage), Globale Suche.
// WICHTIG: Dieses Modul muss nach data/exercises.default.js und vor
// allen anderen js/-Modulen geladen werden (definiert globalen State).
// ══════════════════════════════════════════════════════════════════
let IS_ADMIN=false, IS_REVIEWER=false, REVIEWER_SPORTS=[], apiOnline=false, syncTO=null;

// ══════════════════════════════════════════════════════
// INIT
// ══════════════════════════════════════════════════════
async function init(){
  applyTheme(savedTheme()); applyI18n(); applyFontSize(currentFsIdx);
  applyTheme(savedTheme()); loadClubTheme();
  if(typeof handleInviteToken==='function') handleInviteToken();
  // Show app instantly from local cache
  loadLocal();
  hideLS(); renderStbar(); renderSection(); renderSavedPlans(); renderLtp(); goPage('home');
  setupGS();
  // Sync with API in background — no blocking, no re-navigating
  setStat('loading');
  const ok=await loadAPI();
  _authPending=false; if(typeof renderStbar==='function'){renderStbar();renderSection();}
  if(ok){ renderStbar(); renderSection(); renderSavedPlans(); renderLtp(); }
  updateApiBar();
  if(typeof updateSignInBtn==='function') updateSignInBtn();
  if(typeof loadSquad==='function') loadSquad();
  // Hintergrund-Abgleich: jede Minute, aber nur solange der Tab sichtbar ist.
  // Beim Zurückkehren in den Tab wird sofort nachgeholt, wenn der letzte Abgleich älter als eine Minute ist.
  // Verbindung verloren → Offline-Modus; Verbindung wieder da → neu verbinden (auch wenn der Start offline war)
  window.addEventListener('offline',()=>{apiOnline=false; setStat('err'); updateApiBar();});
  window.addEventListener('online',()=>{reconnectAPI();});
  setInterval(()=>{if(document.hidden)return; if(apiOnline)silentSync(); else if(navigator.onLine!==false)reconnectAPI();},SYNC_INTERVAL_MS);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&apiOnline&&Date.now()-_lastSyncAt>=SYNC_INTERVAL_MS) silentSync();
  });
}
// Stellt die Verbindung wieder her. Lädt bei Bedarf die Supabase-Bibliothek nach (CDN war blockiert/offline)
// und lädt Änderungen hoch, die offline gemacht wurden.
let _reconnecting=false;
async function reconnectAPI(){
  if(_reconnecting) return apiOnline;
  _reconnecting=true;
  try{
    if(!(await ensureSupabase())) return false;
    // War diese Sitzung schon einmal verbunden, ist der Stand der Datenbank bekannt:
    // dann zuerst die offline gemachten Änderungen hochladen, danach neu laden.
    if(currentUser&&_planIdsInDb!==null){
      apiOnline=true; await saveAPI();
      if(apiOnline) await silentSync();
    } else {
      setStat('loading');
      const ok=await loadAPI();
      if(ok){ renderStbar(); renderSection(); renderSavedPlans(); renderLtp(); }
      if(typeof updateSignInBtn==='function') updateSignInBtn();
      if(ok&&typeof loadSquad==='function') loadSquad();
    }
    return apiOnline;
  }finally{ _reconnecting=false; updateApiBar(); }
}
function hideLS(){const l=document.getElementById('ls');l.classList.add('fade');setTimeout(()=>l.style.display='none',400);}

// ══════════════════════════════════════════════════════
// SUPABASE API
// ══════════════════════════════════════════════════════
function mapExercise(e){
  return {id:e.id,name:e.name,players:e.players,material:e.material,section:(_secHidden(0,e.sport)&&e.section===0)?1:e.section,
    difficulty:e.difficulty,desc:e.description,tags:TagCanon.normList(e.tags),image:e.image,status:e.status,duration:e.duration,
    canvasObjects:_cvSplit(e.canvas_objects).objs,canvasSize:_cvSplit(e.canvas_objects).size,fieldType:e.field_type||'',sport:e.sport||'fussball',ageGroups:e.age_groups||[],createdBy:e.created_by||null,similarTo:e.similar_to||null};
}
// Größe des Zeichenfelds (optional) wird als zusätzlicher Eintrag {type:'_canvas',w,h} am Ende von canvas_objects gespeichert; ältere Übungen haben ihn nicht
function _cvSplit(arr){
  const a=Array.isArray(arr)?arr:[]; let size=null;
  const objs=a.filter(o=>{ if(o&&o.type==='_canvas'){ if(o.w>0&&o.h>0) size={w:o.w,h:o.h}; return false; } return true; });
  return {objs,size};
}
function _cvJoin(objs,size){
  const a=Array.isArray(objs)?objs:[];
  return (a.length&&size&&size.w>0&&size.h>0)?a.concat([{type:'_canvas',w:Math.round(size.w),h:Math.round(size.h)}]):a;
}
// Sportartfilter: Übungen ohne sport-Angabe gelten als Fußball
function _curSportId(){return (window.currentSport&&window.currentSport.id)||'fussball';}
// Gehört ein Eintrag (Übung, Einreichung, Plan, Block …) zur gerade gewählten Sportart? Ohne Angabe gilt Fußball (Altbestand).
function _inCurSport(x){return ((x&&x.sport)||'fussball')===_curSportId();}
function _ballIcon(){const s=_curSportId();return s==='volleyball'?'🏐':s==='tennis'?'🎾':s==='basketball'?'🏀':s==='handball'?'🤾':'⚽';}
// ── Zugriffsstufen ──
// Übungen pro Abschnitt: Gast 1, Basic 6, Basic + 12, Advanced 20, Pro und Admin alle. Selbst eingereichte (freigegebene)
// Übungen kommen immer zusätzlich dazu. Die Auswahl ist fest: zuerst die Ids aus GUEST_FIXED_IDS, danach nach Namen.
// So enthält jede höhere Stufe alle Übungen der niedrigeren.
const TIER_LIMITS={guest:1,basic:6,basic_plus:12,advanced:20,pro:Infinity};
const TIER_NAMES={guest:'Gast',basic:'Basic',basic_plus:'Basic +',advanced:'Advanced',pro:'Pro'};
const GUEST_FIXED_IDS=[];
const SEC_SONDER=5; // Reiter „Sondertraining“: immer sichtbar; ohne Advanced nur unscharfe Karten
const OPEN_UNTIL='2027-06-30'; // Bis einschließlich diesem Tag sehen angemeldete Konten das Sondertraining komplett (danach greifen die Stufen). Nur hier ändern.
function openPeriod(){const d=new Date(),p=n=>String(n).padStart(2,'0');return (d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()))<=OPEN_UNTIL;}
let USER_TIER=(()=>{try{return localStorage.getItem('ac_tier')||'basic';}catch(e){return 'basic';}})(); // Stufe des angemeldeten Kontos (profiles.tier); ohne Spalte in der Datenbank bleibt es Basic
let _authPending=true; // true, bis init() den Anmeldestatus geklärt hat
function _likelyMember(){ // Es liegt eine gespeicherte Sitzung vor: nicht kurz als Gast anzeigen
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^sb-.*-auth-token$/.test(k||''))return true;}}catch(e){}
  return false;
}
function isGuest(){return !currentUser&&!(_authPending&&_likelyMember());}
let CLUB_TEAM=null; // Meine Mannschaft im Verein {id,tier,name,age_group}: ihre Stufe gilt für alle Trainer der Mannschaft
function currentTier(){if(isGuest())return 'guest';const t=CLUB_TEAM&&CLUB_TEAM.tier&&TIER_LIMITS[CLUB_TEAM.tier]!==undefined?CLUB_TEAM.tier:USER_TIER;return TIER_LIMITS[t]!==undefined?t:'basic';}
function exLimitPerSec(sec){
  if(IS_ADMIN)return Infinity;
  if(sec===SEC_SONDER){if(hasAdvanced())return TIER_LIMITS[currentTier()];return (!isGuest()&&openPeriod())?Infinity:0;}
  return TIER_LIMITS[currentTier()];
}
function _ownEx(e){return !!(currentUser&&e.createdBy&&e.createdBy===currentUser.id);}
function hasAdvanced(){return !!(IS_ADMIN||USER_TIER==='advanced'||USER_TIER==='pro')&&!isGuest();}
// Sportarten ohne „Open Field“: dessen Übungen liegen im Warm Up, die Nummern der Reiter rücken auf
// Open Field gibt es NUR im Fußball (Positivliste): jede andere und jede künftige Sportart hat ihn automatisch nicht
const SPORTS_WITH_OPENFIELD=['fussball'];
// Ohne Angabe gilt die gerade gewählte Sportart. Wird eine Sportart ÜBERGEBEN (auch leer/null bei Altbestand), gilt sie: leer = Fußball.
// Sonst wurden Fußball-Übungen ohne Sportart-Eintrag beim Laden als „Volleyball“ gewertet und rutschten aus Open Field ins Warm Up.
function _secHidden(i,sport){return i===0&&!SPORTS_WITH_OPENFIELD.includes(arguments.length>1?(sport||'fussball'):_curSportId());}
function sectionVisible(i){return !_secHidden(i);} // sonst alle Reiter sichtbar; Sperren laufen über exLimitPerSec
function _firstVisibleSec(){for(let i=0;i<SECS.length;i++)if(sectionVisible(i))return i;return 0;}
function _secNum(i){let n=0;for(let k=0;k<=i;k++)if(sectionVisible(k))n++;return n;}
function _normVbSections(){(typeof exercises!=='undefined'?exercises:[]).forEach(e=>{if(_secHidden(0,e.sport)&&e.section===0)e.section=1;});}
// Ids der Übungen, die das Konto laut Stufe sehen darf (ohne die eigenen, die immer zusätzlich sichtbar sind)
function tierAllowedIds(){
  _normVbSections();
  const fixed=new Set(GUEST_FIXED_IDS.map(String)),bySec={};
  exercises.filter(e=>(e.status==='approved'||!e.status)&&!_ownEx(e)).forEach(e=>{const k=(e.sport||'fussball')+'|'+e.section;(bySec[k]=bySec[k]||[]).push(e);});
  const ids=new Set();
  Object.values(bySec).forEach(l=>{const lim=exLimitPerSec(l[0].section);if(lim===Infinity){l.forEach(e=>ids.add(String(e.id)));return;}l.sort((a,b)=>(fixed.has(String(b.id))-fixed.has(String(a.id)))||String(a.name).localeCompare(String(b.name),'de')).slice(0,lim).forEach(e=>ids.add(String(e.id)));});
  return ids;
}
function sportExercises(){
  _normVbSections();
  const s=_curSportId();
  let l=exercises.filter(e=>(e.sport||'fussball')===s&&sectionVisible(e.section));
  const ok=tierAllowedIds();
  if(ok)l=l.filter(e=>ok.has(String(e.id))||_ownEx(e));
  return l;
}
// Gäste dürfen nur den Katalog ansehen; alles andere verlangt die Anmeldung
const GUEST_PAGES={planner:'Den Trainingsplan',longterm:'Die Langzeitplanung',calendar:'Den Kalender',submit:'Das Einreichen von Übungen',kader:'Den Kader',training:'Den Trainingsmodus'};

// ── Altersstufen ──
// Altersstufen je Sportart: Volleyball hat eigene Jahrgänge (U12/14/16/18/20), Fußball und Tennis die ungeraden
const AGE_GROUPS_BASE=['U7','U9','U11','U13','U15','U17','U19','Erwachsene'];
const AGE_GROUPS_VB=['U12','U14','U16','U18','U20','Erwachsene'];
// Handball: Jugendklassen nach DHB (E-Jugend U10, D U12, C U14, B U16, A U18) plus Minis (U8)
const AGE_GROUPS_HB=['U8','U10','U12','U14','U16','U18','Erwachsene'];
// Basketball: Jahrgänge wie im Jugendbasketball (U8 bis U18)
const AGE_GROUPS_BB=['U8','U10','U12','U14','U16','U18','Erwachsene'];
function _ageList(sport){const s=sport||_curSportId();return s==='volleyball'?AGE_GROUPS_VB:s==='basketball'?AGE_GROUPS_BB:s==='handball'?AGE_GROUPS_HB:AGE_GROUPS_BASE;}
let ageFilter=null;
const _agePickState={};
function ageLabel(arr,sport){
  if(!arr||!arr.length) return '';
  // Liste nach den Werten wählen (U12/14/… = Volleyball), sonst nach Sportart
  const own=_ageList(sport);
  const AGE_GROUPS=arr.every(a=>own.includes(a))?own:([AGE_GROUPS_VB,AGE_GROUPS_BB,AGE_GROUPS_HB,AGE_GROUPS_BASE].find(l=>arr.every(a=>l.includes(a)))||own);
  const idx=arr.map(a=>AGE_GROUPS.indexOf(a)).filter(i=>i>=0).sort((a,b)=>a-b);
  if(!idx.length) return ''; // nur bekannte Altersstufen anzeigen, nie Rohtext aus der Datenbank
  const contiguous=idx.every((v,i)=>i===0||v===idx[i-1]+1);
  if(contiguous){const a=AGE_GROUPS[idx[0]],b=AGE_GROUPS[idx[idx.length-1]];return a===b?a:a+'–'+b;}
  return idx.map(i=>AGE_GROUPS[i]).join(', ');
}
function _ageChip(label,on,fn,small){
  const pad=small?'4px 10px':'6px 12px', fs=small?'11px':'12px';
  return '<button type="button" class="age-chip" onclick="'+fn+'" style="padding:'+pad+';border-radius:16px;border:1.5px solid '+(on?'var(--accent)':'var(--border)')+';background:'+(on?'var(--accent)':'var(--surface-2)')+';color:'+(on?'#fff':'var(--text-2)')+';font-size:'+fs+';font-weight:700;cursor:pointer;">'+label+'</button>';
}
function renderAgePicker(id,sel,opts){
  const el=document.getElementById(id);if(!el)return;
  const list=_ageList(opts&&opts.sport);
  _agePickState[id]={list,sel:list.filter(a=>(sel||[]).includes(a)),anchor:null,required:!!(opts&&opts.required),onChange:(opts&&opts.onChange)||null};
  _paintAgePicker(id);
}
function getAgeSel(id){return (_agePickState[id]&&_agePickState[id].sel)||[];}
function _paintAgePicker(id){
  const el=document.getElementById(id),st=_agePickState[id];if(!el||!st)return;
  let hint;
  if(st.anchor) hint='Jetzt den zweiten Jahrgang antippen – alles dazwischen wird mitgewählt.';
  else if(st.required) hint='Pflichtfeld: Mindestens einen Jahrgang wählen. Zwei Jahrgänge antippen wählt alles dazwischen.';
  else hint='Tipp: Zwei Jahrgänge antippen wählt alles dazwischen. Ohne Auswahl gilt „Alle Altersstufen“.';
  const first=st.required
    ?_ageChip('Alle auswählen',st.sel.length===st.list.length,"selectAllAges('"+id+"')")
    :_ageChip('Alle',!st.sel.length,"clearAgePicker('"+id+"')");
  el.innerHTML='<div style="display:flex;flex-wrap:wrap;gap:6px;">'
    +first
    +st.list.map(a=>_ageChip(a,st.sel.includes(a),"toggleAgeChip('"+id+"','"+a+"')")).join('')
    +'</div><div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:6px;">'+hint+'</div>';
}
function _ageChanged(id){const st=_agePickState[id];_paintAgePicker(id);if(st&&st.onChange)st.onChange();}
function clearAgePicker(id){const st=_agePickState[id];if(!st)return;st.sel=[];st.anchor=null;_ageChanged(id);}
function selectAllAges(id){const st=_agePickState[id];if(!st)return;st.sel=st.list.slice();st.anchor=null;_ageChanged(id);}
function toggleAgeChip(id,a){
  const st=_agePickState[id];if(!st)return;
  if(st.anchor&&st.anchor!==a){
    const i1=st.list.indexOf(st.anchor),i2=st.list.indexOf(a);
    const lo=Math.min(i1,i2),hi=Math.max(i1,i2);
    st.list.slice(lo,hi+1).forEach(x=>{if(!st.sel.includes(x))st.sel.push(x);});
    st.anchor=null;
  } else if(st.sel.includes(a)){
    st.sel=st.sel.filter(x=>x!==a);st.anchor=null;
  } else {st.sel.push(a);st.anchor=a;}
  st.sel=st.list.filter(x=>st.sel.includes(x));
  _ageChanged(id);
}
function setAgeFilter(a){ageFilter=(ageFilter===a)?null:a;renderSection();}
function ageFilterHTML(){
  return _ageChip('Alle',!ageFilter,"setAgeFilter(ageFilter)",true)
    +_ageList().map(a=>_ageChip(a,ageFilter===a,"setAgeFilter('"+a+"')",true)).join('');
}
// ══════════════════════════════════════════════════════
// PLÄNE & LANGZEITBLÖCKE – sichere Synchronisation mit Supabase
// Grundregeln: nie löschen, was dieses Gerät nicht sicher kennt; Fehler nie ignorieren;
// lokale, noch nicht gesicherte Einträge bleiben erhalten und werden erneut versucht.
// ══════════════════════════════════════════════════════
const _UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function newUuid(){
  if(window.crypto&&crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c==='x'?r:(r&3|8)).toString(16);});
}
let _planIdsInDb=null, _ltpIdsInDb=null; // null = Zustand der Datenbank unbekannt → nichts löschen/überschreiben
const _syncSnap={plans:new Map(),ltp:new Map()};
let _syncRunning=false, _syncAgain=false, _syncWarned=false;
// Sportart eines Plans: gespeicherter Wert, sonst aus den enthaltenen Übungen abgeleitet (ältere Pläne), sonst Fußball
function _planSport(p){
  if(p&&p.sport) return p.sport;
  const cnt={};
  ((p&&p.lanes)||[]).forEach(l=>(l||[]).forEach(raw=>{const id=typeof raw==='string'?raw:(raw&&raw.id);const e=exercises.find(x=>x.id===id);if(e){const s=e.sport||'fussball';cnt[s]=(cnt[s]||0)+1;}}));
  const best=Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0];
  return best?best[0]:'fussball';
}
let _plansHaveSport=false; // erst true, wenn die Spalte plans.sport in der Datenbank existiert
// Spielernamen sind nie Teil gespeicherter Pläne (Sicherheitsnetz gegen Altstände)
function _stripPN(lanes){return (lanes||[]).map(l=>(l||[]).map(r=>{if(r&&typeof r==='object'&&'playerNames' in r){const {playerNames,...rest}=r;return rest;}return r;}));}
function _planPayload(p){const o={name:p.name||'Plan',date:p.date||'',lanes:_stripPN(p.lanes),totals:p.totals||[]};if(_plansHaveSport)o.sport=_planSport(p);return o;}
function _ltpPayload(b){const c=Object.assign({},b);delete c._dbId;return {name:b.name||'Block',weeks:c};}

// Lädt Pläne + Blöcke des Kontos. Bei JEDEM Fehler bleibt der lokale Zustand unverändert.
async function _loadOwnedData(userId){
  if(_syncRunning) return;
  const [rp,rb,rs,rsp]=await Promise.all([
    _supabase.from('plans').select('*').eq('owner_id',userId),
    _supabase.from('ltp_blocks').select('*').eq('owner_id',userId),
    _supabase.from('submitted_plans').select('*').eq('owner_id',userId),
    _supabase.from('plans').select('sport').limit(1)
  ]);
  _plansHaveSport=!rsp.error;
  if(rp.error||rb.error||rs.error){console.warn('Pläne laden fehlgeschlagen',rp.error||rb.error||rs.error);return;}
  if(_syncRunning) return;
  let owner=null; try{owner=localStorage.getItem('ac_sync_owner');}catch(e){}
  const mayKeep=!owner||owner===userId; // lokale Einträge eines anderen Kontos nie übernehmen
  const subById=new Map((rs.data||[]).map(p=>[p.id,p]));
  const remotePlans=(rp.data||[]).map(p=>{
    const o={id:p.id,_dbId:p.id,name:p.name||'Plan',date:p.date||'',lanes:p.lanes,totals:p.totals||[],sport:p.sport||undefined};
    const sub=subById.get(p.id); if(sub) o.status=sub.status;
    return o;
  });
  const remoteIds=new Set(remotePlans.map(p=>p._dbId));
  const submittedOnly=(rs.data||[]).filter(p=>!remoteIds.has(p.id)).map(p=>({id:p.id,name:p.name||'Plan',date:p.date||'',lanes:p.lanes,totals:p.totals||[],status:p.status,sport:p.sport||undefined,_src:'submitted'}));
  // Doppelte vermeiden: Ein privater Plan mit gleichem Namen und gleichen Übungen wie eine eingereichte/veröffentlichte Version wird nicht mehr angezeigt – es zählt die veröffentlichte Version.
  // Datenbank-Einträge bleiben dabei unangetastet (nur ausgeblendet, damit der Abgleich nichts löscht); lokale, nie gesicherte Kopien werden verworfen.
  const _pk=p=>(p.name||'')+'|'+JSON.stringify(p.lanes||[]);
  const pubKeys=new Set(submittedOnly.filter(s=>s.status==='approved'||s.status==='pending').map(_pk));
  remotePlans.forEach(p=>{ if(!p.status&&pubKeys.has(_pk(p))) p._dup=true; });
  const localUnsynced=mayKeep?savedPlans.filter(p=>!p._dbId&&p._src!=='submitted'&&!remoteIds.has(p.id)&&!subById.has(p.id)&&!pubKeys.has(_pk(p))):[];
  savedPlans=[...localUnsynced,...remotePlans,...submittedOnly].sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  _planIdsInDb=new Set(remoteIds);
  _syncSnap.plans=new Map(remotePlans.map(p=>[p._dbId,JSON.stringify(_planPayload(p))]));
  // Altlasten: enthält ein gespeicherter Plan noch Spielernamen, beim nächsten Abgleich bereinigt zurückschreiben
  remotePlans.forEach(p=>{ if(JSON.stringify(p.lanes)!==JSON.stringify(_stripPN(p.lanes))){ _syncSnap.plans.set(p._dbId,'__bereinigen__'); p.lanes=_stripPN(p.lanes); } });
  const remoteBlocks=(rb.data||[]).map(r=>Object.assign({},r.weeks,{_dbId:r.id}));
  // Lokale Blöcke ohne Kennung, die schon in der Datenbank liegen (Zwischenspeicher aus der Zeit vor der Umstellung), nicht doppelt führen
  const _bk=b=>b.id||('n:'+(b.name||'')+'|'+(b.createdAt||''));
  const remoteBlockKeys=new Set(remoteBlocks.map(_bk));
  const localBlocks=mayKeep?ltpBlocks.filter(b=>!b._dbId&&!remoteBlockKeys.has(_bk(b))):[];
  ltpBlocks=[...localBlocks,...remoteBlocks];
  _ltpIdsInDb=new Set(remoteBlocks.map(b=>b._dbId));
  _syncSnap.ltp=new Map(remoteBlocks.map(b=>[b._dbId,JSON.stringify(_ltpPayload(b))]));
  try{localStorage.setItem('ac_sync_owner',userId);}catch(e){}
}

// Gleicht Pläne ('plans') oder Blöcke ('ltp') ab: neue anlegen, geänderte aktualisieren, entfernte löschen.
async function _syncOwned(kind){
  const isPlans=kind==='plans';
  const table=isPlans?'plans':'ltp_blocks';
  const known=isPlans?_planIdsInDb:_ltpIdsInDb;
  if(known===null) return true; // Laden war nicht erfolgreich → nichts anfassen
  const list=isPlans?savedPlans.filter(p=>p._src!=='submitted'):ltpBlocks;
  const snap=_syncSnap[kind];
  const payloadOf=isPlans?_planPayload:_ltpPayload;
  const nowKnown=new Set(known);
  let ok=true;
  for(const item of list){ // 1) neue anlegen
    if(item._dbId) continue;
    const payload=Object.assign({owner_id:currentUser.id},payloadOf(item));
    if(isPlans&&_UUID_RE.test(item.id)) payload.id=item.id;
    const {data,error}=await _supabase.from(table).insert(payload).select('id').single();
    if(error||!data){ok=false;console.warn('Anlegen fehlgeschlagen ('+table+')',error);continue;}
    item._dbId=data.id; nowKnown.add(data.id); snap.set(data.id,JSON.stringify(payloadOf(item)));
  }
  for(const item of list){ // 2) geänderte aktualisieren
    if(!item._dbId) continue;
    const json=JSON.stringify(payloadOf(item));
    if(snap.get(item._dbId)===json) continue;
    const {error}=await _supabase.from(table).update(payloadOf(item)).eq('id',item._dbId).eq('owner_id',currentUser.id);
    if(error){ok=false;console.warn('Aktualisieren fehlgeschlagen ('+table+')',error);continue;}
    snap.set(item._dbId,json);
  }
  const present=new Set(list.map(i=>i._dbId).filter(Boolean)); // 3) entfernte löschen – nur IDs, die dieses Gerät kannte
  const toDelete=[...known].filter(id=>!present.has(id));
  if(toDelete.length>=2&&toDelete.length===known.size&&list.length===0){
    console.warn('Verdacht auf Massenlöschung ('+table+') – übersprungen');
  } else if(toDelete.length){
    const {error}=await _supabase.from(table).delete().in('id',toDelete).eq('owner_id',currentUser.id);
    if(error){ok=false;console.warn('Löschen fehlgeschlagen ('+table+')',error);}
    else toDelete.forEach(id=>{nowKnown.delete(id);snap.delete(id);});
  }
  if(isPlans) _planIdsInDb=nowKnown; else _ltpIdsInDb=nowKnown;
  return ok;
}

// Eigene, noch nicht freigegebene Übungen bleiben im Plan nutzbar (nicht im Katalog sichtbar, siehe renderSection)
async function _mergeOwnPending(user){
  if(!user||!_supabase) return;
  try{
    const {data}=await _supabase.from('exercises').select('*').eq('created_by',user.id).in('status',['pending','review']);
    (data||[]).forEach(r=>{ if(!exercises.some(e=>e.id===r.id)) exercises.push(mapExercise(r)); });
  }catch(e){}
}
// Netzwerkfehler (offline, Server/CDN nicht erreichbar) – im Gegensatz zu „nicht angemeldet“
function _isNetErr(e){
  if(!e) return false;
  if(typeof navigator!=='undefined'&&navigator.onLine===false) return true;
  return e.name==='AuthRetryableFetchError'||e.name==='TypeError'||!e.status||e.status>=500;
}
async function loadAPI(){
  if(!_supabase)return false;
  try{
    const res=await _supabase.auth.getUser();
    let user=res.data&&res.data.user;
    if(!user&&res.error&&_isNetErr(res.error)){
      // Server nicht erreichbar: angemeldet bleiben (Sitzung aus dem lokalen Speicher), aber offline arbeiten
      currentUser=await _offlineSessionUser();
      if(currentUser&&typeof _restoreCachedSports==='function'){ _restoreCachedSports(currentUser.id); if(typeof _enforceSport==='function') _enforceSport(); }
      throw res.error;
    }
    currentUser=user; IS_ADMIN=false;
    if(user){
      const {data:profile}=await _supabase.from('profiles').select('role,reviewer_sports,club_id,club_role').eq('id',user.id).single();
      IS_ADMIN=profile?.role==='admin';
      try{ // Stufe: Spalte profiles.tier ist neu; fehlt sie, bleibt es bei Basic
        const {data:tr,error:te}=await _supabase.from('profiles').select('tier').eq('id',user.id).single();
        if(!te&&tr&&tr.tier){USER_TIER=tr.tier;try{localStorage.setItem('ac_tier',tr.tier);}catch(e){}}
        else if(te){try{USER_TIER=localStorage.getItem('ac_tier')||'basic';}catch(e){}}
      }catch(e){}
      IS_REVIEWER=profile?.role==='reviewer';
      REVIEWER_SPORTS=profile?.reviewer_sports||[];
      if(typeof loadUserSports==='function') await loadUserSports(user.id);
      if(typeof loadClubData==='function') await loadClubData(user.id);
      if(typeof checkPendingToken==='function') await checkPendingToken(user.id);
    }
    document.body.classList.toggle('admin',IS_ADMIN);
    document.body.classList.toggle('reviewer',IS_REVIEWER);
    const {data:exData,error:exErr}=await _supabase.from('exercises').select('*').eq('status','approved');
    if(exErr)throw exErr;
    // Only overwrite local exercises if Supabase actually has data
    if(exData&&exData.length>0){ exercises=exData.map(mapExercise); _rememberExStamps(exData); }
    await _mergeOwnPending(user);
    if(typeof loadTagCategories==='function') await loadTagCategories();
    const {data:descData}=await _supabase.from('section_descs').select('*');
    if(descData&&descData.length>0){
      descData.forEach(r=>{if(r.section_idx>=0&&r.section_idx<6)sectionDescs[r.section_idx]=r.description||'';});
    }
    if(user){
      await _loadOwnedData(user.id);
      if(typeof syncBlockLibrary==='function') await syncBlockLibrary();
    }
    if(typeof loadRatings==='function') await loadRatings();
    apiOnline=true; setStat('ok'); cacheLocal(); _lastSyncAt=Date.now();
    if(typeof ctAfterLoad==='function') ctAfterLoad();
    // Rolle (Admin/Reviewer) und Übungen sind jetzt bekannt → Sportkarten sofort neu bewerten
    if(typeof refreshSportAvailability==='function') refreshSportAvailability();
    return true;
  }catch(e){apiOnline=false; setStat('err'); return false;}
}
// ── Inkrementeller Katalog-Abgleich ──
// Statt jede Minute den kompletten Katalog inkl. Bilder und Felddiagramme (select('*')) zu laden,
// holt silentSync nur die Liste „id + updated_at“ der freigegebenen Übungen. Vollständige Zeilen
// werden nur für neue oder geänderte Übungen nachgeladen; nicht mehr freigegebene fallen weg.
// Fehlt die Spalte updated_at in der Datenbank, wird wie bisher der ganze Katalog geladen.
const SYNC_INTERVAL_MS=60000;
let _exStamps=new Map();   // id → {at: updated_at vom Server, obj: zugehöriges Objekt in exercises}
let _exStampsSupported=true, _lastSyncAt=0, _silentRunning=false;
function _rememberExStamps(rows){
  const byId=new Map(exercises.map(e=>[e.id,e]));
  _exStamps=new Map();
  rows.forEach(r=>{ if(r.updated_at) _exStamps.set(r.id,{at:r.updated_at,obj:byId.get(r.id)}); });
}
async function _syncCatalog(){
  if(_exStampsSupported){
    const {data:list,error}=await _supabase.from('exercises').select('id,updated_at').eq('status','approved');
    if(!error&&list){
      if(!list.length) return false; // wie bisher: leere Antwort überschreibt den lokalen Katalog nicht
      const local=new Map(exercises.map(e=>[e.id,e]));
      // neu oder geändert: unbekannter Zeitstempel, anderer Zeitstempel oder lokal ersetztes Objekt
      const stale=list.filter(r=>{const k=_exStamps.get(r.id);return !k||!r.updated_at||k.at!==r.updated_at||!local.has(r.id)||local.get(r.id)!==k.obj;}).map(r=>r.id);
      const fresh=new Map();
      for(let i=0;i<stale.length;i+=100){ // in Paketen, damit die URL nicht zu lang wird
        const {data:rows,error:e2}=await _supabase.from('exercises').select('*').eq('status','approved').in('id',stale.slice(i,i+100));
        if(e2) throw e2;
        (rows||[]).forEach(r=>fresh.set(r.id,r));
      }
      const ids=new Set(list.map(r=>r.id));
      const removed=exercises.some(e=>!ids.has(e.id));
      if(!fresh.size&&!removed&&exercises.length===list.length) return false; // nichts geändert
      // Reihenfolge der Server-Liste beibehalten; unveränderte Übungen behalten ihr bestehendes Objekt
      exercises=list.map(r=>fresh.has(r.id)?mapExercise(fresh.get(r.id)):local.get(r.id)).filter(Boolean);
      const byId=new Map(exercises.map(e=>[e.id,e]));
      list.forEach(r=>{
        if(fresh.has(r.id)) r=fresh.get(r.id);
        if(r.updated_at) _exStamps.set(r.id,{at:r.updated_at,obj:byId.get(r.id)}); else _exStamps.delete(r.id);
      });
      [..._exStamps.keys()].forEach(id=>{if(!ids.has(id))_exStamps.delete(id);});
      return true;
    }
    if(error&&/updated_at/.test(error.message||'')){
      _exStampsSupported=false;
      console.warn('exercises.updated_at fehlt – Katalog wird vollständig geladen. Siehe docs/sql/exercises-updated-at.sql');
    } else if(error) throw error;
  }
  const {data:exData}=await _supabase.from('exercises').select('*').eq('status','approved');
  if(exData&&exData.length>0){ exercises=exData.map(mapExercise); return true; }
  return false;
}
async function silentSync(){
  if(!_supabase||_silentRunning)return;
  _silentRunning=true; _lastSyncAt=Date.now();
  try{
    await _syncCatalog();
    await _mergeOwnPending(currentUser);
    const {data:descData}=await _supabase.from('section_descs').select('*');
    if(descData&&descData.length>0){
      descData.forEach(r=>{if(r.section_idx>=0&&r.section_idx<6)sectionDescs[r.section_idx]=r.description||'';});
    }
    if(currentUser){
      await _loadOwnedData(currentUser.id);
    }
    if(typeof loadRatings==='function') await loadRatings();
    apiOnline=true; setStat('ok'); updateCnt(); renderSection(); cacheLocal();
    if(typeof renderSavedPlans==='function') renderSavedPlans();
    if(typeof renderLtp==='function'&&typeof activeLtpTab!=='undefined'&&activeLtpTab===0) renderLtp();
    if(typeof refreshSportAvailability==='function') refreshSportAvailability();
  }catch{apiOnline=false; setStat('err'); updateApiBar();}
  finally{_silentRunning=false;}
}
async function saveAPI(){
  if(!_supabase||!currentUser||!apiOnline)return;
  if(_syncRunning){_syncAgain=true;return;}
  _syncRunning=true; setStat('sync');
  try{
    let allOk=await _syncOwned('plans');
    allOk=(await _syncOwned('ltp'))&&allOk;
    if(IS_ADMIN){
      const rows=sectionDescs.map((description,section_idx)=>({section_idx,description:description||''}));
      const {error}=await _supabase.from('section_descs').upsert(rows,{onConflict:'section_idx'});
      if(error){allOk=false;console.warn('Abschnittsbeschreibungen speichern fehlgeschlagen',error);}
    }
    if(allOk){apiOnline=true; setStat('ok'); cacheLocal();}
    else{
      setStat('err'); cacheLocal();
      if(!_syncWarned){_syncWarned=true; showToast('Pläne konnten nicht in der Cloud gespeichert werden – sie bleiben lokal erhalten','warn');}
    }
  }catch(e){apiOnline=false; setStat('err'); showToast('Speichern fehlgeschlagen','warn');}
  finally{_syncRunning=false; if(_syncAgain){_syncAgain=false; setTimeout(saveAPI,300);}}
}
async function retryConn(){const ok=await reconnectAPI();if(ok)showToast('Verbunden');else showToast('Verbindung fehlgeschlagen','err');}
function applyData(d){
  exercises=d.exercises||[];sectionDescs=d.sectionDescs||defaultDescs();
  sectionCustomTags=d.sectionCustomTags||[[],[],[],[],[],[]];savedPlans=(d.savedPlans||[]).map(p=>Object.assign({},p,{lanes:_stripPN(p.lanes)}));
  ltpBlocks=d.ltpBlocks||defaultLtp();
  if(d.sectionClusters)SECTION_CLUSTERS=d.sectionClusters;
  else if(d.tagClusters)SECTION_CLUSTERS=Array.from({length:6},()=>JSON.parse(JSON.stringify(d.tagClusters)));
  TAG_CLUSTERS=SECTION_CLUSTERS[activeSec]||SECTION_CLUSTERS[0];
  if(d.blockLibrary)blockLibrary=d.blockLibrary;
}
function cacheLocal(){
  try{
    // Strip large image data from exercises to keep cache small (images load from Supabase)
    const exLean=exercises.map(({image,...rest})=>rest);
    localStorage.setItem(SK,JSON.stringify({exercises:exLean,sectionDescs,sectionCustomTags,savedPlans:savedPlans.map(p=>Object.assign({},p,{lanes:_stripPN(p.lanes)})),ltpBlocks,blockLibrary,sectionClusters:SECTION_CLUSTERS}));
  }catch(e){console.warn('localStorage voll – Cache übersprungen:',e);}
}
function loadLocal(){
  try{
    const r=localStorage.getItem(SK);
    if(r){
      // Current key exists — load normally
      const d=JSON.parse(r);
      applyData(d);
      // Still merge any new default exercises silently
      const added=mergeNewDefaultExercises();
      if(added>0) save();
    } else {
      // Try to migrate from older versions
      const migrated=migrateFromOldKeys();
      if(migrated){
        // Migrated old data — now merge new exercises on top
        const added=mergeNewDefaultExercises();
        // Ensure desc/ltp defaults if empty
        if(!sectionDescs.filter(Boolean).length) sectionDescs=defaultDescs();
        if(!ltpBlocks.length) ltpBlocks=defaultLtp();
        save();
        console.log('Migration complete. Added '+added+' new exercises.');
      } else {
        // Fresh install — load all defaults
        exercises=defaultData();
        sectionDescs=defaultDescs();
        ltpBlocks=defaultLtp();
        save();
      }
    }
  }catch(e){
    console.warn('Load error, using defaults:',e);
    exercises=defaultData();
    sectionDescs=defaultDescs();
    ltpBlocks=defaultLtp();
  }
}
function save(){updateCnt();cacheLocal();if(syncTO)clearTimeout(syncTO);syncTO=setTimeout(()=>saveAPI(),800);}
function updateCnt(){
  // exercise count handled in header badge
}
function setStat(s){const d=document.getElementById('sdot');if(d)d.className='sdot '+(s==='ok'?'ok':s==='err'?'err':s==='sync'?'sync':'');}
function updateApiBar(){
  const b=document.getElementById('apibar');const m=document.getElementById('apibarMsg');if(!b||!m)return;
  if(apiOnline){b.className='apibar h';}
  else{b.className='apibar err';m.textContent='Server nicht erreichbar – Offline-Modus.';b.classList.remove('h');
    // Nach kurzer Zeit nur noch kleiner Verbinden-Knopf, damit der Hinweis das Seitenende nicht dauerhaft verdeckt
    clearTimeout(window._apiMiniT);window._apiMiniT=setTimeout(()=>b.classList.add('mini'),6000);}
}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,5);}

// ── Maskierung fremder Eingaben (Schutz vor eingeschleustem Code, „XSS“) ──
// esc():   für Text und für Werte in HTML-Attributen:  <div title="${esc(x)}">${esc(x)}</div>
// escJs(): für Werte in JavaScript-Zeichenketten innerhalb von HTML-Attributen:  onclick="foo('${escJs(x)}')"
function esc(s){
  return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function escJs(s){
  return esc(String(s==null?'':s).replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/\r?\n/g,' '));
}

// Öffentlich sichtbarer Autorenname: nur der Benutzername UND nur mit Einwilligung (Mein Account → „Name öffentlich anzeigen“).
// Nie die E-Mail-Adresse.
function _publicAuthorName(fallback){
  const m=(currentUser&&currentUser.user_metadata)||{};
  return (m.publicName===true&&m.username&&!String(m.username).includes('@'))?m.username:fallback;
}
// Zeigt niemals eine E-Mail-Adresse an (auch nicht bei Altdaten, die noch eine enthalten)
function _safeAuthor(n,fallback){
  if(!n) return fallback||'';
  return String(n).includes('@')?'Trainer:in':n;
}

async function uploadImageToStorage(dataUrl){
  if(!_supabase||!dataUrl||!dataUrl.startsWith('data:'))return null;
  try{
    const res=await fetch(dataUrl);
    const blob=await res.blob();
    const filename=uid()+'.png';
    const {error}=await _supabase.storage.from('exercise-images').upload(filename,blob,{contentType:'image/png'});
    if(error)throw error;
    const {data:{publicUrl}}=_supabase.storage.from('exercise-images').getPublicUrl(filename);
    return publicUrl;
  }catch(e){console.warn('Bild-Upload fehlgeschlagen:',e);return null;}
}

async function migrateImagesToStorage(){
  if(!_supabase||!IS_ADMIN){showToast('Nur für Admin:innen','err');return;}
  const {data:exData}=await _supabase.from('exercises').select('id,image').neq('status','deleted');
  if(!exData){showToast('Keine Übungen gefunden','err');return;}
  const toMigrate=exData.filter(e=>e.image&&e.image.startsWith('data:'));
  if(!toMigrate.length){showToast('Nichts zu migrieren');return;}
  showToast(`Migriere ${toMigrate.length} Bilder…`,'');
  let done=0,failed=0;
  for(const ex of toMigrate){
    const url=await uploadImageToStorage(ex.image);
    if(url){
      await _supabase.from('exercises').update({image:url}).eq('id',ex.id);
      done++;
    } else failed++;
  }
  showToast(`Migration abgeschlossen: ${done} ✓, ${failed} fehlgeschlagen`);
  silentSync();
}

// ══════════════════════════════════════════════════════
// PAGE NAV
// ══════════════════════════════════════════════════════
// Browser-Verlauf: Jede Seite bekommt einen Eintrag, damit die Zurück-Taste innerhalb der App navigiert
let _navCur='home';
try{history.scrollRestoration='manual';}catch(e){}
try{history.replaceState({ac:'home'},'');}catch(e){}
function _navPush(name){
  try{
    if(_navCur!==name){history.pushState({ac:name},'');}
  }catch(e){}
  _navCur=name;
}
// Zurück-Knopf der App: eine Seite zurück, ohne Verlauf (z. B. direkt aufgerufen) → Startseite
function appBack(){
  if(_navDepth>0){history.back();}
  else goPage('home');
}
let _navDepth=0;
// Alles, was beim Start schon im Dokument steht (Kopfzeile, Navigation, feste Fenster). Was später dazukommt, sind Fenster, die per Skript geöffnet wurden.
const _navStaticBody=new Set(Array.from(document.body.children));
// Schließt alles Offene (Fenster, Menüs, Tour) und gibt die Bildschirmsperren frei. Liefert true, wenn etwas offen war.
function closeOpenLayers(){
  // Läuft der Trainingsmodus, schließt die Zurück-Taste ihn nie: erst Zoom zu, sonst Rückfrage „Beenden?“
  if(window._trainingActive&&typeof trainingBackAttempt==='function'){trainingBackAttempt();return true;}
  let closed=false;
  const shown=id=>{const el=document.getElementById(id);return !!el&&el.isConnected&&getComputedStyle(el).display!=='none';};
  try{
    if(shown('fieldOverlay')&&typeof closeFieldOverlay==='function'){closeFieldOverlay();closed=true;}
    if(shown('helpOverlay')&&typeof closeHelpPanel==='function'){closeHelpPanel();closed=true;}
    if(shown('imgLightbox')&&typeof closeImgLightbox==='function'){closeImgLightbox();closed=true;}
    if(shown('tourBubble')&&typeof endTour==='function'){endTour();closed=true;}
    if(document.getElementById('moreSheet')){closeMoreSheet();closed=true;}
    document.querySelectorAll('.mbg:not(.h)').forEach(m=>{if(m.id&&typeof closeMod==='function')closeMod(m.id);else m.remove();closed=true;});
    // Fenster, die per Skript angelegt wurden (Planer, Langzeitplanung, Kalender …)
    Array.from(document.body.children).forEach(el=>{
      if(_navStaticBody.has(el)||!el.isConnected) return;
      const cs=getComputedStyle(el);
      if(cs.position==='fixed'&&el.offsetWidth>=window.innerWidth*0.9&&el.offsetHeight>=window.innerHeight*0.9&&!el.classList.contains('toast')&&el.id!=='toast'){el.remove();closed=true;}
    });
  }catch(_){}
  // Gesperrtes Scrollen und verschobene Ansicht zurücksetzen
  document.body.style.overflow='';
  document.documentElement.style.overflow='';
  return closed;
}
window.addEventListener('popstate',function(e){
  // Offene Fenster zuerst schließen und auf der Seite bleiben
  if(closeOpenLayers()){try{history.pushState({ac:_navCur},'');}catch(_){}return;}
  const p=e.state&&e.state.ac;
  if(!p)return;
  _navDepth=Math.max(0,_navDepth-1);
  goPage(p,null,true);
  _navCur=p;
  // Ansicht nach dem Zurückgehen sauber ausrichten (Bildlauf, Zoom, Größe)
  window.scrollTo(0,0);
  setTimeout(()=>window.dispatchEvent(new Event('resize')),50);
});
// Seite kommt aus dem Zwischenspeicher des Browsers zurück (Wischgeste „zurück“): alles Offene schließen, Größe neu berechnen
window.addEventListener('pageshow',function(e){
  if(e.persisted){ closeOpenLayers(); setTimeout(()=>window.dispatchEvent(new Event('resize')),50); }
});
function goPage(name,btn,noPush){
  if(name==='belegung'){ // Platzbelegung öffnet den Belegungsplan des Vereins (Vollbild-Ansicht)
    if(typeof openBelegung!=='function'){showToast('Die Platzbelegung ist gerade nicht verfügbar.','err');return;}
    openBelegung();return; // ohne Verein zeigt openBelegung eine Info „nur für Vereinsmitglieder“
  }
  const homeEl=document.getElementById('page-home');
  if(GUEST_PAGES[name]&&isGuest()){showLoginRequired(GUEST_PAGES[name]);return;}
  if(!noPush){if(_navCur!==name)_navDepth++;_navPush(name);}
  else _navCur=name;

  // ── Go Home ──────────────────────────────────────────
  if(name==='home'){
    document.body.classList.add('on-home');
    homeEl.classList.remove('hidden','fading-out');
    document.querySelectorAll('#homeCards .home-card').forEach(c=>c.classList.remove('flying'));
    document.querySelector('.home-hero')?.classList.remove('flying');
    document.querySelectorAll('.mb,.bnav-item').forEach(b=>b.classList.remove('active'));
    const hb=btn||document.querySelector('.mb[data-page="home"]');if(hb)hb.classList.add('active');
    if(typeof initSportSelection==='function') initSportSelection();
    return;
  }

  // ── Navigate to any other page ────────────────────────
  const fromHome=document.body.classList.contains('on-home');

  // 1. Update state immediately — no waiting for animation
  document.body.classList.remove('on-home');
  document.querySelectorAll('.page').forEach(p=>{if(p!==homeEl)p.classList.remove('active');});
  const pg=document.getElementById('page-'+name);
  if(pg)pg.classList.add('active');
  document.querySelectorAll('.mb,.bnav-item').forEach(b=>b.classList.remove('active'));
  const nb=btn||document.querySelector(`.mb[data-page="${name}"]`);if(nb)nb.classList.add('active');
  const bb=document.querySelector(`.bnav-item[data-page="${name}"]`);if(bb)bb.classList.add('active');

  // 2. Render page content
  if(name==='planner')renderPlanner();
  if(name==='handbook')renderSection();
  if(name==='longterm')renderLtp();
  if(name==='submit')renderSubmitPage();
  if(name==='account')renderAccountPage();
  if(name==='roadmap'&&typeof renderRoadmap==='function')renderRoadmap();
  if(name==='angebote'&&typeof renderAngebote==='function')renderAngebote();
  if(name==='calendar'&&typeof renderCalendar==='function')renderCalendar();
  if(name==='kader'&&typeof renderKaderPage==='function')renderKaderPage();
  if(name==='training'&&typeof renderTrainingPage==='function')renderTrainingPage();

  // 3. Scroll to top
  document.documentElement.scrollTop=0; document.body.scrollTop=0;

  // 4. Animate home overlay out (purely visual — state already updated above)
  if(fromHome){
    document.querySelectorAll('#homeCards .home-card').forEach(c=>c.classList.add('flying'));
    document.querySelector('.home-hero')?.classList.add('flying');
    setTimeout(()=>homeEl.classList.add('fading-out'),200);
    setTimeout(()=>{homeEl.classList.add('hidden');homeEl.classList.remove('fading-out');},950);
  } else {
    homeEl.classList.add('hidden');
    if(pg){pg.classList.add('page-enter');setTimeout(()=>pg.classList.remove('page-enter'),420);}
  }
}

// ══════════════════════════════════════════════════════
// GLOBAL SEARCH
// ══════════════════════════════════════════════════════
function setupGS(){
  const wrap=()=>document.querySelector('.gs-wrap');
  document.addEventListener('click',e=>{if(!e.target.closest('.gs-wrap')){closeGS();const w=wrap();if(w)w.classList.remove('gs-open');}});
  // Handy: Suchfeld klappt über die ganze Kopfzeile auf, solange man es benutzt
  const inp=document.getElementById('gsIn');
  if(inp){
    inp.addEventListener('focus',()=>{const w=wrap();if(w)w.classList.add('gs-open');});
    inp.addEventListener('blur',()=>setTimeout(()=>{const w=wrap();if(w&&!inp.value.trim())w.classList.remove('gs-open');},200));
  }
}
function onGS(){
  const q=document.getElementById('gsIn').value.trim();
  document.getElementById('gsX').style.display=q?'block':'none';
  if(!q){closeGS();return;}
  const ql=q.toLowerCase();
  const res=sportExercises().filter(e=>[e.name,e.desc||'',...(e.tags||[]),SECS[e.section]?.name||''].join(' ').toLowerCase().includes(ql));
  const el=document.getElementById('gsRes');
  if(!res.length){el.innerHTML=`<div class="gs-empty">Keine Treffer für „${esc(q)}"</div>`;el.classList.add('open');return;}
  const byS={};res.forEach(e=>{if(!byS[e.section])byS[e.section]=[];byS[e.section].push(e);});
  let html='';
  Object.keys(byS).sort().forEach(si=>{
    const s=SECS[si];
    html+=`<div class="grl"><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${s.color};margin-right:5px;vertical-align:middle;"></span>${s.name}</div>`;
    byS[si].forEach(e=>{html+=`<div class="gri" onclick="jumpTo(${+e.section},'${escJs(e.id)}')">
      <div class="gri-th">${e.image?`<img src="${esc(e.image)}" alt="">`:_ballIcon()}</div>
      <div><div class="gri-n">${esc(e.name)}</div><div class="gri-m">${e.players?'👥 '+esc(e.players):''}</div></div>
    </div>`;});
  });
  el.innerHTML=html;el.classList.add('open');
}
function closeGS(){document.getElementById('gsRes').classList.remove('open');}
function clearGS(){document.getElementById('gsIn').value='';document.getElementById('gsX').style.display='none';closeGS();const w=document.querySelector('.gs-wrap');if(w&&document.activeElement!==document.getElementById('gsIn'))w.classList.remove('gs-open');}
function jumpTo(si,id){clearGS();activeSec=si;selectedTags=[];activeCluster=null;clusterFilterTags=[];goPage('handbook');renderStbar();renderSection();setTimeout(()=>{const c=document.querySelector(`.card[data-id="${CSS.escape(String(id))}"]`);if(c){c.scrollIntoView({behavior:'smooth',block:'center'});c.classList.add('hi');setTimeout(()=>c.classList.remove('hi'),2000);}},150);}

// ══════════════════════════════════════════════════════
