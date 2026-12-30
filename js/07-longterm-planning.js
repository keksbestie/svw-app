// ══════════════════════════════════════════════════════════════════
// MODUL: LANGZEITPLANUNG (PERIODISIERUNG)
// ══════════════════════════════════════════════════════════════════
// Enthält: Trainingsblöcke über mehrere Wochen, Block-Bibliothek,
// Wochen-/Tages-Editor, CSV Im-/Export, IT-Dokumentation-Download.
// ══════════════════════════════════════════════════════════════════
let blockLibrary = [];
let activeLtpTab = 0;
let currentBlockId = null; // which block's day editor is open
let currentWeekIdx = null;
let currentDayIdx = null;
let dayEditorEntries = []; // working copy of entries for day editor
let editingEntryIdx = null; // which entry in dayEditorEntries is being edited
let nbMode = 'weeks'; // 'weeks' or 'dates'
let editingBlockLibId = null;
let ltpEditWeekIdx = null;
let ltpEditBlockId = null;

// ── DATA MODEL ──
// ltpBlocks = array of blocks:
// { id, name, notes, startDate, endDate, weeks: [ { id, label, focus, notes, days: [ { id, date?, entries: [...] } ] } ] }
// entry: { id, type:'training'|'free'|'game', title, startTime, endTime, planId?, color?, notes?, tags? }

function defaultLtp(){ return []; }

// Sportart eines Blocks: gespeicherter Wert, sonst aus den verplanten Trainingsplänen abgeleitet (ältere Blöcke), sonst Fußball
function _blockSport(b){
  if(b&&b.sport) return b.sport;
  const cnt={};
  JSON.stringify((b&&b.weeks)||[],(k,v)=>{ if(k==='planId'&&v){const p=savedPlans.find(x=>x.id===v); if(p){const s=_planSport(p);cnt[s]=(cnt[s]||0)+1;}} return v; });
  const best=Object.entries(cnt).sort((a,c)=>c[1]-a[1])[0];
  return best?best[0]:'fussball';
}

function makeFreshBlock(name, numWeeks, notes, startDate){
  const weeks = [];
  for(let i=0;i<numWeeks;i++){
    let label = 'Woche '+(i+1);
    if(startDate){
      const d = new Date(startDate);
      d.setDate(d.getDate() + i*7);
      const kw = getISOWeek(d);
      label = 'KW '+kw;
    }
    weeks.push({id:uid(), label, focus:'', notes:'', days:[]});
  }
  return {id:uid(), name, notes, startDate, weeks, sport:_curSportId(), createdAt:new Date().toLocaleDateString('de-DE')};
}

function getISOWeek(d){
  const date = new Date(d);
  date.setHours(0,0,0,0);
  date.setDate(date.getDate() + 3 - (date.getDay()+6)%7);
  const week1 = new Date(date.getFullYear(),0,4);
  return 1 + Math.round(((date.getTime()-week1.getTime())/86400000 - 3 + (week1.getDay()+6)%7)/7);
}

// ── TABS ──
function switchLtpTab(idx){
  activeLtpTab=idx;
  document.getElementById('ltpView0').style.display=idx===0?'block':'none';
  document.getElementById('ltpView1').style.display=idx===1?'block':'none';
  const v2=document.getElementById('ltpView2');if(v2)v2.style.display=idx===2?'block':'none';
  ['ltpTab0','ltpTab1','ltpTab2'].forEach(id=>{
    const el=document.getElementById(id);if(el)el.classList.remove('active');
  });
  const activeId=['ltpTab0','ltpTab1','ltpTab2'][idx==='0'?0:idx==='1'?1:idx==='2'?2:idx];
  if(document.getElementById('ltpTab'+idx)) document.getElementById('ltpTab'+idx).classList.add('active');
  if(idx===1) renderLibrary();
  if(idx===2) renderLtpPlanLibrary();
}

// ── PLAN-BEWERTUNGSSYSTEM ──
let _planRatings={};

async function loadPlanRatings(){
  if(!_supabase)return;
  const {data}=await _supabase.from('plan_ratings').select('plan_id,stars,user_id');
  if(!data)return;
  _planRatings={};
  data.forEach(r=>{
    if(!_planRatings[r.plan_id])_planRatings[r.plan_id]={sum:0,count:0,userRating:0};
    _planRatings[r.plan_id].sum+=r.stars;
    _planRatings[r.plan_id].count+=1;
    if(currentUser&&r.user_id===currentUser.id)_planRatings[r.plan_id].userRating=r.stars;
  });
}

async function ratePlan(planId,stars,event){
  if(event)event.stopPropagation();
  if(!currentUser){showToast('Bitte anmelden um zu bewerten','err');return;}
  const{error}=await _supabase.from('plan_ratings').upsert(
    {plan_id:planId,user_id:currentUser.id,stars},
    {onConflict:'plan_id,user_id'}
  );
  if(error){showToast('Fehler beim Speichern','err');return;}
  await loadPlanRatings();
  _renderLtpPlanRows(_ltpPublicPlans);
  // update modal if open
  const wrap=document.getElementById(`plan-rating-${planId}`);
  if(wrap)wrap.outerHTML=_planRatingHTML(planId,true);
}

function _planRatingHTML(planId,inModal=false){
  const r=_planRatings[planId]||{sum:0,count:0,userRating:0};
  const avg=r.count>=3?(r.sum/r.count):null;
  const userR=r.userRating;
  const size=inModal?'20px':'13px';
  const stars=[1,2,3,4,5].map(i=>`<span class="plan-star-btn" data-star="${i}" onclick="ratePlan('${escJs(planId)}',${i},event)"
    style="font-size:${size};cursor:pointer;color:${i<=(userR||Math.round(avg||0))?'#f59e0b':'var(--text-3)'};"
    onmouseenter="this.parentElement.querySelectorAll('.plan-star-btn').forEach((s,j)=>s.style.color=j<${i}?'#fbbf24':'var(--text-3)')"
    onmouseleave="_resetPlanStars('${escJs(planId)}',this.parentElement)">★</span>`).join('');
  const countLabel=avg!=null
    ?`<span style="font-size:calc(10px*var(--fs,1));color:var(--text-3);margin-left:4px;">${avg.toFixed(1)} (${r.count})</span>`
    :r.count>0
      ?`<span style="font-size:calc(10px*var(--fs,1));color:var(--text-3);margin-left:4px;">(${r.count}/3 Bewertungen)</span>`
      :'';
  return`<div id="plan-rating-${esc(planId)}" class="rating-row" onclick="event.stopPropagation()" style="display:flex;align-items:center;gap:2px;margin-top:3px;">${stars}${countLabel}</div>`;
}

function _resetPlanStars(planId,container){
  const r=_planRatings[planId]||{sum:0,count:0,userRating:0};
  const avg=r.count>=3?(r.sum/r.count):null;
  const active=r.userRating||Math.round(avg||0);
  container.querySelectorAll('.plan-star-btn').forEach((s,i)=>s.style.color=i<active?'#f59e0b':'var(--text-3)');
}

let _ltpPublicPlans=[];
let _ltpListIsGuest=false; // Gäste bekommen nur die Liste ohne Übungsdaten
async function renderLtpPlanLibrary(){
  const el=document.getElementById('ltpPlanList');if(!el)return;
  el.innerHTML='<div style="font-size:calc(13px*var(--fs,1));color:var(--text-3);padding:20px 0;text-align:center;">Lädt …</div>';
  const sport=window.currentSport?.id||'fussball';
  // Always reload when sport may have changed
  {
    _ltpListIsGuest=!currentUser;
    let data=null;
    if(currentUser){
      const q=cols=>_supabase.from('submitted_plans').select(cols).eq('status','approved').eq('sport',sport).order('submitted_at',{ascending:false});
      let r0=await q('id,name,date,author_name,lanes,totals,sport,fach');
      if(r0.error) r0=await q('id,name,date,author_name,lanes,totals,sport'); // Spalte „fach“ noch nicht angelegt: alles landet im Fach „Sonstiges“
      data=r0.data;
    } else {
      // Gäste: nur Name, Autor:in, Datum, Zusammenfassung (Datenbankfunktion ohne Übungsdaten)
      const r=await _supabase.rpc('public_plan_list',{p_sport:sport});
      if(r.error) console.warn('public_plan_list nicht verfügbar:',r.error.message);
      data=r.data;
      // Fächer für Gäste: eigene kleine Funktion (optional, wenn nicht vorhanden bleibt alles in „Sonstiges“)
      try{
        const fr=await _supabase.rpc('public_plan_fach',{p_sport:sport});
        if(!fr.error&&Array.isArray(fr.data)){const fm={};fr.data.forEach(x=>{fm[String(x.id)]=x.fach;});(data||[]).forEach(x=>{if(fm[String(x.id)])x.fach=fm[String(x.id)];});}
      }catch(e){}
    }
    _ltpPublicPlans=data||[];
  }
  await loadPlanRatings();
  _renderLtpPlanRows(_ltpPublicPlans);
}

function filterLtpPlans(q){
  const filtered=q?_ltpPublicPlans.filter(p=>(p.name||'').toLowerCase().includes(q.toLowerCase())):_ltpPublicPlans;
  _renderLtpPlanRows(filtered);
}

function _renderLtpPlanRows(plans){
  const el=document.getElementById('ltpPlanList');if(!el)return;
  if(typeof renderPlanShelf==='function'&&window.Regal){renderPlanShelf(plans,el);return;}
  if(!plans.length){el.innerHTML='<div style="font-size:calc(13px*var(--fs,1));color:var(--text-3);padding:20px 0;text-align:center;">Keine Pläne gefunden.</div>';return;}
  el.innerHTML=plans.map((p,i)=>`<div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:14px 18px;margin-bottom:10px;cursor:pointer;" onclick="openLtpPlanPreview(${i})"><div style="font-weight:700;font-size:calc(15px*var(--fs,1));">${esc(p.name||'Plan')}</div></div>`).join('');
}

async function openLtpPlanPreview(idx){
  if(!currentUser){showLoginRequired('Trainingspläne aus der Bibliothek');return;}
  if(_ltpListIsGuest){await renderLtpPlanLibrary();showToast('Liste aktualisiert – bitte den Plan erneut öffnen');return;} // Liste stammt noch aus der Gast-Ansicht (ohne Übungen)
  const plans=document.getElementById('ltpPlanSearch')?.value
    ?_ltpPublicPlans.filter(p=>(p.name||'').toLowerCase().includes(document.getElementById('ltpPlanSearch').value.toLowerCase()))
    :_ltpPublicPlans;
  const p=typeof idx==='string'?_ltpPublicPlans.find(x=>String(x.id)===idx):plans[idx];if(!p)return;

  // Fetch exercise data for all IDs in lanes
  const allIds=[];
  (p.lanes||[]).forEach(sec=>(sec||[]).forEach(raw=>{const id=typeof raw==='string'?raw:(raw.id||'');if(id)allIds.push(id);}));
  let exMap={};
  if(allIds.length){
    const {data}=await _supabase.from('exercises').select('id,name,image,duration,players,section').in('id',allIds);
    (data||[]).forEach(e=>{exMap[e.id]=e;});
  }

  const secColors=['#e53935','#1e88e5','#43a047','#fb8c00','#8e24aa'];
  let totalMin=0;
  const secHtml=(p.lanes||[]).map((sec,si)=>{
    const items=(sec||[]).map(raw=>{
      const item=typeof raw==='string'?{id:raw}:raw;
      const ex=exMap[item.id]||{name:'Unbekannte Übung',image:'',duration:'',players:''};
      const dur=item.duration!=null?item.duration:(ex.duration||'');
      const pl=item.players!=null?item.players:(ex.players||'');
      if(dur&&!isNaN(parseInt(dur))) totalMin+=parseInt(dur);
      return`<div style="display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--border);">
        ${ex.image?`<img src="${esc(ex.image)}" style="width:52px;height:40px;object-fit:cover;border-radius:6px;flex-shrink:0;">`:`<div style="width:52px;height:40px;background:var(--border);border-radius:6px;flex-shrink:0;"></div>`}
        <div style="flex:1;min-width:0;">
          <div style="font-size:calc(13px*var(--fs,1));font-weight:700;">${esc(ex.name)}</div>
          <div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:2px;">${dur?'⏱ '+esc(dur)+' min ':''} ${pl?'· 👥 '+esc(pl):''}</div>
        </div>
      </div>`;
    }).join('');
    if(!items)return'';
    const sec2=SECS&&SECS[si]?SECS[si]:{name:'Abschnitt '+(si+1),color:secColors[si]||'#888'};
    return`<div style="margin-bottom:12px;">
      <div style="display:flex;align-items:center;gap:8px;padding:5px 10px;border-radius:8px;background:${sec2.color}18;margin-bottom:4px;">
        <div style="width:9px;height:9px;border-radius:50%;background:${sec2.color};flex-shrink:0;"></div>
        <div style="font-size:calc(11px*var(--fs,1));font-weight:800;color:${sec2.color};text-transform:uppercase;letter-spacing:.5px;">${sec2.name}</div>
        <div style="font-size:calc(10px*var(--fs,1));color:var(--text-3);margin-left:auto;">${(sec||[]).length} Übung${(sec||[]).length!==1?'en':''}</div>
      </div>${items}</div>`;
  }).join('');

  let modal=document.getElementById('ltpPlanPreviewModal');
  if(!modal){modal=document.createElement('div');modal.id='ltpPlanPreviewModal';modal.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';modal.onclick=e=>{if(e.target===modal)modal.remove();};document.body.appendChild(modal);}
  modal.innerHTML=`
    <div style="background:var(--bg);border-radius:16px;max-width:560px;width:100%;max-height:calc(88*var(--vh,1vh));overflow-y:auto;padding:24px;box-shadow:0 20px 60px rgba(0,0,0,.5);">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <div style="font-family:'Barlow Condensed',sans-serif;font-size:calc(22px*var(--fs,1));font-weight:900;">${esc(p.name)}</div>
        <button onclick="document.getElementById('ltpPlanPreviewModal').remove()" style="background:none;border:none;font-size:calc(20px*var(--fs,1));cursor:pointer;color:var(--text-3);">✕</button>
      </div>
      <div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-bottom:6px;">von ${esc(_safeAuthor(p.author_name,'Unbekannt'))} · ${esc(p.date||'')}</div>
      ${_planRatingHTML(p.id,true)}
      ${totalMin?`<div style="font-size:calc(12px*var(--fs,1));font-weight:700;color:var(--accent);margin-top:8px;margin-bottom:16px;">⏱ ca. ${totalMin} min Gesamtbelastung</div>`:'<div style="margin-bottom:16px;"></div>'}
      <div>${secHtml||'<div style="color:var(--text-3);font-size:calc(13px*var(--fs,1));">Keine Übungen.</div>'}</div>
      <button onclick="loadLtpPlanIntoPlanner(_ltpPublicPlans.find(x=>x.id==='${escJs(p.id)}'))" style="width:100%;margin-top:20px;padding:12px;background:var(--accent);color:#fff;border:none;border-radius:8px;font-family:'Barlow Condensed',sans-serif;font-size:calc(15px*var(--fs,1));font-weight:800;cursor:pointer;">→ In Trainingsplan laden</button>
    </div>`;
}

function loadLtpPlanIntoPlanner(p){
  if(!p||!p.lanes)return;
  if(typeof resetPlanPlayerNames==='function') resetPlanPlayerNames();
  currentPlan={name:p.name,lanes:(p.lanes||[]).map(l=>[...l])};
  const inp=document.getElementById('planName');if(inp)inp.value=p.name;
  if(typeof renderPlanner==='function') renderPlanner();
  const m=document.getElementById('ltpPlanPreviewModal');if(m)m.remove();
  goPage('planner');
  showToast('✓ Plan geladen');
}

// ── RENDER ACTIVE BLOCKS ──
function renderLtp(){
  // Ensure active tab is shown
  const v0=document.getElementById('ltpView0');
  const v1=document.getElementById('ltpView1');
  const v2=document.getElementById('ltpView2');
  if(v0) v0.style.display='block';
  if(v1) v1.style.display='none';
  if(v2) v2.style.display='none';
  document.getElementById('ltpTab0')?.classList.add('active');
  document.getElementById('ltpTab1')?.classList.remove('active');
  document.getElementById('ltpTab2')?.classList.remove('active');
  activeLtpTab=0;

  const el=document.getElementById('ltpBlockList'); if(!el)return;
  if(!currentUser){
    // Ohne Anmeldung keine (zwischengespeicherten) Blöcke anzeigen – sie erscheinen nach der Anmeldung wieder
    el.innerHTML=`<div style="text-align:center;padding:60px 20px;color:var(--text-3);">
      <div style="font-size:calc(40px*var(--fs,1));margin-bottom:10px;">🔒</div>
      <div style="font-family:'Barlow Condensed',sans-serif;font-size:calc(18px*var(--fs,1));font-weight:900;margin-bottom:8px;">Trainingsblöcke gibt es mit Konto</div>
      <div style="font-size:calc(13px*var(--fs,1));margin-bottom:16px;">Melde dich kostenlos an, um Blöcke anzulegen. Sie werden wie deine Trainingspläne in deinem Konto gespeichert.</div>
      <button class="bpr" onclick="openLoginMod()">Anmelden oder registrieren</button>
    </div>`;
    return;
  }

  // Filter out old-format blocks (without .weeks array)
  if(ltpBlocks && ltpBlocks.length){
    ltpBlocks = ltpBlocks.filter(b=>b.weeks && Array.isArray(b.weeks));
  }

  // Nur Blöcke der aktuell gewählten Sportart (Index im Gesamtbestand bleibt erhalten)
  const _shownBlocks=(ltpBlocks||[]).map((b,i)=>[b,i]).filter(([b])=>_blockSport(b)===_curSportId());
  if(!_shownBlocks.length){
    el.innerHTML=`<div style="text-align:center;padding:60px 20px;color:var(--text-3);">
      <div style="font-size:calc(48px*var(--fs,1));margin-bottom:12px;">📅</div>
      <div style="font-family:'Barlow Condensed',sans-serif;font-size:calc(18px*var(--fs,1));font-weight:900;margin-bottom:8px;">Noch kein Block erstellt</div>
      <div style="font-size:calc(13px*var(--fs,1));margin-bottom:20px;">Klicke auf "+ Neuer Block" um zu starten.</div>
    </div>`;
    return;
  }
  el.innerHTML = _shownBlocks.map(([blk,bi])=>renderBlockCard(blk,bi)).join('');
}

function renderBlockCard(blk,bi){
  const totalDays = blk.weeks.reduce((a,w)=>a+w.days.length,0);
  const totalEntries = blk.weeks.reduce((a,w)=>a+w.days.reduce((b,d)=>b+(d.entries||[]).length,0),0);
  return `<div class="ltp-block-card" id="blkcard-${esc(blk.id)}">
    <div class="ltp-block-hdr">
      <div class="ltp-block-hdr-left">
        <div class="ltp-block-title">${esc(blk.name)}</div>
        <div class="ltp-block-meta">${blk.weeks.length} Wochen · ${totalDays} Tage · ${totalEntries} Einheiten${blk.startDate?' · ab '+new Date(blk.startDate).toLocaleDateString('de-DE'):''}</div>
        ${blk.notes?`<div class="ltp-block-notes">${esc(blk.notes)}</div>`:''}
      </div>
      <div class="ltp-hbtns">
        <button class="ltp-hbtn ltp-hbtn--accent" onclick="openFixedEntries('${escJs(blk.id)}')" title="Feste Termine für alle Tage">⏰ Feste Termine</button>
        <button class="ltp-hbtn" onclick="openBlockCalendar('${escJs(blk.id)}')" title="Block im Kalender speichern">📅 Kalender</button>
        <button class="ltp-hbtn" onclick="openBlockSubmit('${escJs(blk.id)}')" title="Block einreichen (anonymisiert)">📤 Einreichen</button>
        <button class="ltp-hbtn" onclick="openSaveBlockLib('${escJs(blk.id)}')" title="Block in der Bibliothek speichern">💾 Bibliothek</button>
        <button class="ltp-hbtn ltp-hbtn--danger" onclick="deleteActiveBlock('${escJs(blk.id)}')" title="Block löschen" aria-label="Block löschen">✕</button>
      </div>
    </div>
    <div class="ltp-weeks-wrap">
      ${blk.weeks.map((w,wi)=>renderWeekRow(blk.id,w,wi)).join('')}
      <button onclick="addWeekToBlock('${escJs(blk.id)}')" class="ltp-add-week-btn">+ Woche hinzufügen</button>
    </div>
  </div>`;
}

function renderWeekRow(blockId, week, wi){
  const blk = ltpBlocks.find(b=>b.id===blockId);
  return `<div class="ltp-week-row">
    <div class="ltp-week-row-hdr">
      <div class="ltp-week-badge">${wi+1}</div>
      <div class="ltp-week-row-info">
        <span class="ltp-week-row-label">${esc(week.label||'Woche '+(wi+1))}</span>
        ${week.focus?`<span class="ltp-week-row-focus">${esc(week.focus)}</span>`:''}
      </div>
      <div style="margin-left:auto;display:flex;gap:5px;">
        <button onclick="openWeekEdit('${escJs(blockId)}',${wi})" style="padding:4px 8px;font-size:calc(10px*var(--fs,1));font-weight:700;border:1px solid var(--border);background:var(--surface-2);border-radius:5px;cursor:pointer;color:var(--text-2);">✏️ Woche</button>
        <button onclick="printLtpWeek('${escJs(blockId)}',${wi})" style="padding:4px 8px;font-size:calc(10px*var(--fs,1));font-weight:700;border:none;background:#1565c0;color:#fff;border-radius:5px;cursor:pointer;">Woche drucken</button>
        <button onclick="addDayToWeek('${escJs(blockId)}',${wi})" style="padding:4px 8px;font-size:calc(10px*var(--fs,1));font-weight:800;border:none;background:var(--accent);color:#fff;border-radius:5px;cursor:pointer;">+ Tag</button>
        <button onclick="deleteWeek('${escJs(blockId)}',${wi})" style="padding:4px 6px;font-size:calc(10px*var(--fs,1));border:1px solid var(--border);background:none;border-radius:5px;cursor:pointer;color:var(--text-3);">✕</button>
      </div>
    </div>
    <div class="ltp-days-row">
      ${(week.days||[]).map((day,di)=>renderDayCard(blockId,wi,day,di)).join('')}
      ${!week.days.length?`<div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);padding:12px;font-style:italic;">Noch keine Tage — klicke "+ Tag"</div>`:''}
    </div>
  </div>`;
}

function renderDayCard(blockId,wi,day,di){
  const entries = day.entries||[];
  const entryColors = {training:'#1a7f4b',free:'#1565c0',game:'#e65100'};
  const entryIcos = {training:_ballIcon(),free:'☕',game:'🏆'};
  return `<div class="ltp-day-card" onclick="openDayEditor('${escJs(blockId)}',${wi},${di})">
    <div class="ltp-day-card-hdr">
      <span class="ltp-day-card-label">${esc(day.label||'Tag '+(di+1))}</span>
      <div style="display:flex;gap:3px;">
        <button onclick="event.stopPropagation();printLtpDay('${escJs(blockId)}',${wi},${di})" style="background:#1565c0;border:none;cursor:pointer;color:#fff;font-size:calc(9px*var(--fs,1));padding:2px 6px;border-radius:4px;font-weight:800;">Drucken</button>
        <button onclick="event.stopPropagation();deleteDay('${escJs(blockId)}',${wi},${di})" style="background:none;border:none;cursor:pointer;color:var(--text-3);font-size:calc(11px*var(--fs,1));padding:0 2px;">✕</button>
      </div>
    </div>
    ${entries.length
      ? entries.slice(0,3).map(e=>`<div class="ltp-entry-pill" style="background:${entryColors[e.type]||'#666'}20;border-left:3px solid ${entryColors[e.type]||'#666'};">
          <span style="font-size:calc(9px*var(--fs,1));">${entryIcos[e.type]||'•'}</span>
          <span class="ltp-entry-pill-title">${esc(e.title||e.type)}</span>
          ${e.startTime?`<span class="ltp-entry-pill-time">${esc(e.startTime)}</span>`:''}
        </div>`).join('')
      : `<div style="font-size:calc(10px*var(--fs,1));color:var(--text-3);padding:6px 0;font-style:italic;">Tippen zum Füllen</div>`
    }
    ${entries.length>3?`<div style="font-size:calc(9px*var(--fs,1));color:var(--text-3);">+${entries.length-3} weitere</div>`:''}
  </div>`;
}

// ── NEW BLOCK WIZARD ──
function openNewBlockWizard(){
  if(!currentUser){showLoginRequired('Trainingsblöcke');return;}
  document.getElementById('nb-name').value='';
  document.getElementById('nb-notes').value='';
  document.getElementById('nb-weeks').value=4;
  setNbMode('weeks');
  openMod('newBlockMod');
  setTimeout(()=>document.getElementById('nb-name').focus(),100);
}

function setNbMode(mode){
  nbMode=mode;
  document.getElementById('nb-weeks-wrap').style.display=mode==='weeks'?'block':'none';
  document.getElementById('nb-dates-wrap').style.display=mode==='dates'?'block':'none';
  const wBtn=document.getElementById('nb-mode-weeks'), dBtn=document.getElementById('nb-mode-dates');
  wBtn.style.background=mode==='weeks'?'var(--accent)':'var(--surface-2)';
  wBtn.style.color=mode==='weeks'?'#fff':'var(--text-2)';
  wBtn.style.borderColor=mode==='weeks'?'var(--accent)':'var(--border)';
  dBtn.style.background=mode==='dates'?'var(--accent)':'var(--surface-2)';
  dBtn.style.color=mode==='dates'?'#fff':'var(--text-2)';
  dBtn.style.borderColor=mode==='dates'?'var(--accent)':'var(--border)';
}

function createNewBlock(){
  try {
  const name=(document.getElementById('nb-name').value||'').trim();
  if(!name){showToast('Bitte Namen eingeben','err');return;}
  let numWeeks=4, startDate='';
  if(nbMode==='weeks'){
    numWeeks=parseInt(document.getElementById('nb-weeks').value)||4;
  } else {
    const from=document.getElementById('nb-from').value;
    const to=document.getElementById('nb-to').value;
    if(!from||!to){showToast('Bitte Zeitraum angeben','err');return;}
    startDate=from;
    const diff=Math.ceil((new Date(to)-new Date(from))/(7*24*3600*1000));
    numWeeks=Math.max(1,diff);
  }
  const notes=(document.getElementById('nb-notes').value||'').trim();
  const block=makeFreshBlock(name,numWeeks,notes,startDate);
  if(!ltpBlocks) ltpBlocks=[];
  ltpBlocks.unshift(block);
  save();
  closeMod('newBlockMod');
  goPage('longterm');
  setTimeout(()=>{ renderLtp(); showToast('Block erstellt – Wochen und Tage jetzt füllen'); }, 50);
  } catch(err) {
    showToast('Fehler: '+err.message, 'err');
    console.error('createNewBlock error:', err);
    alert('Fehler beim Erstellen: ' + err.message + '\n\n' + err.stack);
  }
}

// ── WEEK MANAGEMENT ──
function openWeekEdit(blockId, wi){
  ltpEditBlockId=blockId; ltpEditWeekIdx=wi;
  const blk=ltpBlocks.find(b=>b.id===blockId); if(!blk)return;
  const week=blk.weeks[wi];
  document.getElementById('ltpWeekModTit').textContent='Woche '+(wi+1)+' bearbeiten';
  document.getElementById('ltpWLabel').value=week.label||'';
  document.getElementById('ltpWFocus').value=week.focus||'';
  document.getElementById('ltpWNotes').value=week.notes||'';
  // Copy from another week
  const otherWeeks=blk.weeks.map((w,i)=>i!==wi?`<option value="${i}">Woche ${i+1}: ${esc(w.label||'')}</option>`:'').filter(Boolean).join('');
  document.getElementById('ltpWeekCopyWrap').innerHTML=otherWeeks?`
    <div style="display:flex;gap:8px;align-items:center;margin-top:8px;">
      <select class="fc" id="copyWeekSrc" style="flex:1;font-size:calc(12px*var(--fs,1));">${otherWeeks}</select>
      <button onclick="copyWeek()" style="padding:7px 12px;background:var(--surface-2);border:1px solid var(--border);border-radius:7px;font-size:calc(11px*var(--fs,1));font-weight:800;cursor:pointer;white-space:nowrap;">Woche übernehmen</button>
    </div>`:'';
  openMod('ltpWeekMod');
}

function saveLtpWeek(){
  const blk=ltpBlocks.find(b=>b.id===ltpEditBlockId); if(!blk)return;
  blk.weeks[ltpEditWeekIdx].label=document.getElementById('ltpWLabel').value.trim();
  blk.weeks[ltpEditWeekIdx].focus=document.getElementById('ltpWFocus').value.trim();
  blk.weeks[ltpEditWeekIdx].notes=document.getElementById('ltpWNotes').value.trim();
  save(); renderLtp(); closeMod('ltpWeekMod'); showToast('Woche gespeichert');
}

function copyWeek(){
  const blk=ltpBlocks.find(b=>b.id===ltpEditBlockId); if(!blk)return;
  const srcIdx=parseInt(document.getElementById('copyWeekSrc').value);
  const src=blk.weeks[srcIdx];
  blk.weeks[ltpEditWeekIdx].days=JSON.parse(JSON.stringify(src.days));
  blk.weeks[ltpEditWeekIdx].focus=src.focus;
  blk.weeks[ltpEditWeekIdx].notes=src.notes;
  save(); renderLtp(); closeMod('ltpWeekMod'); showToast('Woche übernommen');
}

function addWeekToBlock(blockId){
  const blk=ltpBlocks.find(b=>b.id===blockId); if(!blk)return;
  blk.weeks.push({id:uid(),label:'Woche '+(blk.weeks.length+1),focus:'',notes:'',days:[]});
  save(); renderLtp();
}

function deleteWeek(blockId,wi){
  if(!confirm('Woche löschen?'))return;
  const blk=ltpBlocks.find(b=>b.id===blockId); if(!blk)return;
  blk.weeks.splice(wi,1); save(); renderLtp();
}

function deleteActiveBlock(blockId){
  if(!confirm('Block löschen?'))return;
  ltpBlocks=ltpBlocks.filter(b=>b.id!==blockId); save(); renderLtp();
}

// ── DAY MANAGEMENT ──
function addDayToWeek(blockId,wi){
  const blk=ltpBlocks.find(b=>b.id===blockId); if(!blk)return;
  const dayNames=['Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag','Sonntag'];
  const existing=(blk.weeks[wi].days||[]).map(d=>d.label);
  document.getElementById('dayPickModal')?.remove();
  const m=document.createElement('div');
  m.id='dayPickModal';
  m.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
  m.onclick=ev=>{if(ev.target===m)m.remove();};
  m.innerHTML='<div style="background:var(--surface);border-radius:16px;max-width:400px;width:100%;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.4);">'
    +'<div style="font-family:Barlow Condensed,sans-serif;font-size:calc(22px*var(--fs,1));font-weight:900;margin-bottom:2px;">Tage auswählen</div>'
    +'<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);margin-bottom:14px;">Du kannst mehrere Tage auf einmal wählen.</div>'
    +'<div id="dpGrid" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px;"></div>'
    +'<button type="button" class="bpr" data-act="ok" style="width:100%;" disabled>Tage hinzufügen</button>'
    +'<button type="button" class="bsc" data-act="cancel" style="width:100%;margin-top:8px;">Abbrechen</button></div>';
  document.body.appendChild(m);
  const grid=m.querySelector('#dpGrid'), okBtn=m.querySelector('[data-act=ok]'), chosen=new Set();
  const refresh=()=>{ okBtn.disabled=!chosen.size; okBtn.textContent=chosen.size?(chosen.size===1?'1 Tag hinzufügen':chosen.size+' Tage hinzufügen'):'Tage hinzufügen'; };
  dayNames.forEach(d=>{
    const b=document.createElement('button'); b.type='button'; b.textContent=d;
    const taken=existing.includes(d);
    const paint=()=>{ const on=chosen.has(d);
      b.style.cssText='padding:11px 8px;border-radius:10px;font-family:inherit;font-size:calc(14px*var(--fs,1));font-weight:700;cursor:'+(taken?'not-allowed':'pointer')+';border:1.5px solid '+(on?'var(--accent)':'var(--border)')+';background:'+(on?'var(--accent)':'var(--surface-2)')+';color:'+(on?'#fff':taken?'var(--text-3)':'var(--text-1)')+';opacity:'+(taken?'.45':'1')+';'; };
    if(taken){ b.disabled=true; b.title='Dieser Tag ist schon vorhanden'; }
    else b.onclick=()=>{ chosen.has(d)?chosen.delete(d):chosen.add(d); paint(); refresh(); };
    paint(); grid.appendChild(b);
  });
  m.querySelector('[data-act=cancel]').onclick=()=>m.remove();
  okBtn.onclick=()=>{ const names=dayNames.filter(d=>chosen.has(d)); m.remove(); _addDaysFlow(blk,wi,names); };
}

// ── FESTE TERMINE (pro Block) ─────────────────────────
// Wiederkehrende Einträge (z. B. Frühstück 8:30–9:30, Bettruhe 22:00), die in die Tage des Blocks übernommen werden.
// Die übernommenen Einträge sind normale Einträge: an einzelnen Tagen frei änderbar oder löschbar.
const _LTP_DAYS=['Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag','Sonntag'];
function _fixedMatches(f,dayLabel){ return !f.days||!f.days.length||f.days.includes(dayLabel); }
function _fixedToEntry(f){ return {id:uid(),type:'free',title:f.title,startTime:f.startTime||'',endTime:f.endTime||'',notes:f.notes||'',planId:'',tags:[],color:'#1565c0',gameFormat:'',fixedId:f.id}; }
// Ergänzt fehlende feste Termine in einem Tag; gibt die Anzahl neuer Einträge zurück
function _applyFixedToDay(blk,day,refresh){
  let n=0; day.entries=day.entries||[];
  (blk.fixedEntries||[]).forEach(f=>{
    if(!_fixedMatches(f,day.label)) return;
    const ex=day.entries.find(e=>e.fixedId===f.id);
    if(ex){ if(refresh){ ex.title=f.title; ex.startTime=f.startTime||''; ex.endTime=f.endTime||''; ex.notes=f.notes||''; n++; } return; }
    day.entries.push(_fixedToEntry(f)); n++;
  });
  return n;
}
function _pushDay(blk,wi,day){ _applyFixedToDay(blk,day,false); blk.weeks[wi].days.push(day); }

let _fixedEditId=null;
function openFixedEntries(blockId){
  const blk=ltpBlocks.find(b=>b.id===blockId); if(!blk)return;
  if(!blk.fixedEntries) blk.fixedEntries=[];
  _fixedEditId=null;
  document.getElementById('fixedModal')?.remove();
  const m=document.createElement('div');
  m.id='fixedModal';
  m.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
  m.onclick=ev=>{if(ev.target===m)m.remove();};
  m.innerHTML='<div style="background:var(--surface);border-radius:16px;max-width:520px;width:100%;max-height:calc(90*var(--vh,1vh));overflow-y:auto;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.4);">'
    +'<div style="font-family:Barlow Condensed,sans-serif;font-size:calc(22px*var(--fs,1));font-weight:900;margin-bottom:2px;">⏰ Feste Termine</div>'
    +'<div id="fxSub" style="font-size:calc(12px*var(--fs,1));color:var(--text-3);margin-bottom:6px;"></div>'
    +'<div style="font-size:calc(12px*var(--fs,1));color:var(--text-2);line-height:1.5;margin-bottom:14px;">Termine, die jeden Tag gelten (z. B. Frühstück, Bettruhe). Nach dem Übernehmen kannst du jeden Eintrag an einzelnen Tagen ändern oder löschen.</div>'
    +'<div id="fxList" style="display:grid;gap:8px;margin-bottom:14px;"></div>'
    +'<div style="border:1px solid var(--border);border-radius:12px;padding:14px;background:var(--surface-2);">'
    +'<div id="fxFormTitle" style="font-weight:800;font-size:calc(13px*var(--fs,1));margin-bottom:10px;">Neuer fester Termin</div>'
    +'<input id="fxTitle" class="fc" type="text" maxlength="60" placeholder="Titel, z. B. Frühstück" style="width:100%;box-sizing:border-box;margin-bottom:8px;">'
    +'<div style="display:flex;gap:8px;margin-bottom:8px;"><div style="flex:1;"><label style="font-size:calc(11px*var(--fs,1));color:var(--text-3);">Von</label><input id="fxStart" class="fc" type="time" style="width:100%;box-sizing:border-box;"></div><div style="flex:1;"><label style="font-size:calc(11px*var(--fs,1));color:var(--text-3);">Bis (optional)</label><input id="fxEnd" class="fc" type="time" style="width:100%;box-sizing:border-box;"></div></div>'
    +'<div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-bottom:4px;">Wochentage</div><div id="fxDays" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;"></div>'
    +'<input id="fxNotes" class="fc" type="text" maxlength="200" placeholder="Notiz (optional)" style="width:100%;box-sizing:border-box;margin-bottom:10px;">'
    +'<div style="display:flex;gap:8px;"><button type="button" class="bsc" data-act="fxreset" style="flex:1;display:none;">Abbrechen</button><button type="button" class="bpr" data-act="fxsave" style="flex:2;">Termin hinzufügen</button></div></div>'
    +'<label style="display:flex;gap:8px;align-items:flex-start;font-size:calc(12px*var(--fs,1));color:var(--text-2);margin:14px 0 8px;line-height:1.4;cursor:pointer;"><input type="checkbox" id="fxRefresh" style="margin-top:2px;"> Bereits übernommene Einträge ebenfalls an die Zeiten oben anpassen (überschreibt Einzeländerungen)</label>'
    +'<div id="fxStatus" role="status" style="display:none;font-size:calc(13px*var(--fs,1));font-weight:700;margin:0 0 8px;"></div>'
    +'<button type="button" class="bpr" data-act="apply" style="width:100%;">Auf alle Tage übernehmen</button>'
    +'<button type="button" class="bsc" data-act="close" style="width:100%;margin-top:8px;">Schließen</button></div>';
  document.body.appendChild(m);
  m.querySelector('#fxSub').textContent='Block: '+(blk.name||'');
  const daySel=new Set(_LTP_DAYS);
  const dayBox=m.querySelector('#fxDays');
  const paintDays=()=>{ dayBox.innerHTML=''; _LTP_DAYS.forEach(d=>{ const b=document.createElement('button'); b.type='button'; const on=daySel.has(d); b.textContent=d.slice(0,2);
    b.style.cssText='padding:6px 10px;border-radius:8px;font-size:calc(12px*var(--fs,1));font-weight:700;cursor:pointer;font-family:inherit;border:1.5px solid '+(on?'var(--accent)':'var(--border)')+';background:'+(on?'var(--accent)':'var(--surface)')+';color:'+(on?'#fff':'var(--text-2)')+';';
    b.title=d; b.onclick=()=>{ on?daySel.delete(d):daySel.add(d); paintDays(); }; dayBox.appendChild(b); }); };
  const daysText=f=>{ if(!f.days||!f.days.length||f.days.length===7) return 'Alle Tage'; return _LTP_DAYS.filter(d=>f.days.includes(d)).map(d=>d.slice(0,2)).join(', '); };
  const resetForm=()=>{ _fixedEditId=null; m.querySelector('#fxTitle').value=''; m.querySelector('#fxStart').value=''; m.querySelector('#fxEnd').value=''; m.querySelector('#fxNotes').value=''; daySel.clear(); _LTP_DAYS.forEach(d=>daySel.add(d)); paintDays();
    m.querySelector('#fxFormTitle').textContent='Neuer fester Termin'; m.querySelector('[data-act=fxsave]').textContent='Termin hinzufügen'; m.querySelector('[data-act=fxreset]').style.display='none'; };
  const paintList=()=>{
    const list=m.querySelector('#fxList'); list.innerHTML='';
    if(!blk.fixedEntries.length){ list.innerHTML='<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);">Noch keine festen Termine.</div>'; return; }
    blk.fixedEntries.forEach(f=>{
      const row=document.createElement('div'); row.style.cssText='display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--surface-2);';
      const body=document.createElement('div'); body.style.cssText='flex:1;min-width:0;';
      const h=document.createElement('div'); h.style.cssText='font-weight:800;font-size:calc(14px*var(--fs,1));'; h.textContent=f.title; body.appendChild(h);
      const s=document.createElement('div'); s.style.cssText='font-size:calc(12px*var(--fs,1));color:var(--text-3);margin-top:2px;'; s.textContent=(f.startTime||'?')+(f.endTime?' – '+f.endTime:'')+' · '+daysText(f); body.appendChild(s);
      const ed=document.createElement('button'); ed.type='button'; ed.textContent='✏️'; ed.title='Bearbeiten'; ed.style.cssText='border:1px solid var(--border);background:var(--surface);border-radius:6px;padding:4px 8px;cursor:pointer;';
      ed.onclick=()=>{ _fixedEditId=f.id; m.querySelector('#fxTitle').value=f.title; m.querySelector('#fxStart').value=f.startTime||''; m.querySelector('#fxEnd').value=f.endTime||''; m.querySelector('#fxNotes').value=f.notes||''; daySel.clear(); (f.days&&f.days.length?f.days:_LTP_DAYS).forEach(d=>daySel.add(d)); paintDays();
        m.querySelector('#fxFormTitle').textContent='Termin bearbeiten'; m.querySelector('[data-act=fxsave]').textContent='Änderung speichern'; m.querySelector('[data-act=fxreset]').style.display=''; m.querySelector('#fxTitle').focus(); };
      const del=document.createElement('button'); del.type='button'; del.textContent='🗑'; del.title='Löschen'; del.style.cssText='border:none;background:none;cursor:pointer;color:#880e4f;padding:4px 6px;';
      del.onclick=()=>{ if(!confirm('Diesen festen Termin löschen? Bereits in Tage übernommene Einträge bleiben bestehen.')) return; blk.fixedEntries=blk.fixedEntries.filter(x=>x.id!==f.id); save(); if(_fixedEditId===f.id) resetForm(); paintList(); };
      row.appendChild(body); row.appendChild(ed); row.appendChild(del); list.appendChild(row);
    });
  };
  m.querySelector('[data-act=fxreset]').onclick=resetForm;
  const status=(msg,err)=>{ const s=m.querySelector('#fxStatus'); s.textContent=msg; s.style.color=err?'#c62828':'var(--accent)'; s.style.display=''; showToast(msg,err?'err':''); };
  const saveForm=()=>{
    const title=m.querySelector('#fxTitle').value.trim(), start=m.querySelector('#fxStart').value, end=m.querySelector('#fxEnd').value, notes=m.querySelector('#fxNotes').value.trim();
    if(!title){ status('Bitte einen Titel eingeben',true); return false; }
    if(!start){ status('Bitte eine Uhrzeit eingeben',true); return false; }
    if(!daySel.size){ status('Bitte mindestens einen Wochentag wählen',true); return false; }
    const days=daySel.size===7?[]:_LTP_DAYS.filter(d=>daySel.has(d)); // leer = alle Tage
    if(_fixedEditId){ const f=blk.fixedEntries.find(x=>x.id===_fixedEditId); if(f){ Object.assign(f,{title,startTime:start,endTime:end,notes,days}); } }
    else blk.fixedEntries.push({id:uid(),title,startTime:start,endTime:end,notes,days});
    save(); status(_fixedEditId?'Termin geändert':'Termin hinzugefügt – mit „Auf alle Tage übernehmen“ eintragen'); resetForm(); paintList();
    return true;
  };
  m.querySelector('[data-act=fxsave]').onclick=saveForm;
  m.querySelector('[data-act=apply]').onclick=()=>{
    // Ist im Formular ein Termin eingetragen, der noch nicht gespeichert wurde, wird er zuerst hinzugefügt
    if(m.querySelector('#fxTitle').value.trim()||m.querySelector('#fxStart').value){ if(!saveForm()) return; }
    if(!blk.fixedEntries.length){ status('Lege zuerst einen festen Termin an (Titel und Uhrzeit)',true); return; }
    const refresh=m.querySelector('#fxRefresh').checked; let added=0, days=0;
    blk.weeks.forEach(w=>(w.days||[]).forEach(d=>{ const n=_applyFixedToDay(blk,d,refresh); if(n){ added+=n; days++; } }));
    save(); renderLtp();
    const totalDays=blk.weeks.reduce((a,w)=>a+(w.days||[]).length,0);
    status(added?('✓ '+added+' Einträge in '+days+' Tagen übernommen'):(totalDays?'Alles schon übernommen – nichts zu ergänzen':'Der Block hat noch keine Tage – lege zuerst Tage an'),!added&&!totalDays);
  };
  m.querySelector('[data-act=close]').onclick=()=>m.remove();
  resetForm(); paintList();
}

// Gewählte Tage anlegen. Erste Woche: ohne Nachfrage. Ab der zweiten Woche: pro Tag Schritt für Schritt wählen
// (leerer Tag oder Vorlage aus einer früheren Woche), mit Zurück-Möglichkeit. Angelegt wird erst am Ende.
function _addDaysFlow(blk,wi,names){
  if(!names||!names.length) return;
  // Vorlagen: leere Tage entfallen (dafür gibt es „Leerer Tag“), inhaltlich identische Tage erscheinen nur einmal
  const sources=[], bySig=new Map();
  const sigOf=d=>JSON.stringify((d.entries||[]).map(e=>{const c=Object.assign({},e);delete c.id;return c;}));
  blk.weeks.forEach((w,wi2)=>{ if(wi2<wi) (w.days||[]).forEach(d=>{
    if(!(d.entries||[]).length) return;
    const wk=w.label||('Woche '+(wi2+1)), sig=sigOf(d);
    if(bySig.has(sig)){ const s=bySig.get(sig); if(!s.also.includes(wk)&&wk!==s.wk) s.also.push(wk); return; }
    const s={d,wk,also:[]}; bySig.set(sig,s); sources.push(s);
  }); });
  const finish=()=>{ save(); renderLtp(); };
  if(wi===0||!sources.length){ names.forEach(n=>_pushDay(blk,wi,{id:uid(),label:n,entries:[]})); finish(); return; }
  const choices=new Array(names.length).fill(null); // null = noch nicht gewählt, 'empty' oder Quelltag
  const apply=()=>{
    names.forEach((n,k)=>{
      const c=choices[k];
      if(c&&c!=='empty'){ const cp=JSON.parse(JSON.stringify(c)); cp.id=uid(); cp.label=n; _pushDay(blk,wi,cp); }
      else _pushDay(blk,wi,{id:uid(),label:n,entries:[]});
    });
    finish();
  };
  const show=i=>{
    _openDayTemplateChooser(names[i],sources,{
      pos:i+1,total:names.length,selected:choices[i],
      onNext:c=>{ choices[i]=c; if(i+1<names.length) show(i+1); else apply(); },
      onBack:i>0?c=>{ if(c) choices[i]=c; show(i-1); }:null,
      onAllEmpty:i+1<names.length?c=>{ choices[i]=c||'empty'; for(let k=i+1;k<names.length;k++) choices[k]='empty'; apply(); }:null
    });
  };
  show(0);
}

function pickDay(blockId,wi,dayName){
  const blk=ltpBlocks.find(b=>b.id===blockId); if(!blk)return;
  _addDaysFlow(blk,wi,[dayName]);
}

// Auswahl für einen neuen Tag: leerer Tag oder Tag aus einer früheren Woche als Vorlage.
// Die gewählte Karte wird farbig markiert; "Weiter" bestätigt, "Zurück" geht zum vorigen Tag.
function _openDayTemplateChooser(dayName,sources,opt){
  opt=opt||{};
  document.getElementById('dayTplModal')?.remove();
  const m=document.createElement('div');
  m.id='dayTplModal';
  m.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
  m.onclick=ev=>{if(ev.target===m)m.remove();};
  m.innerHTML='<div style="background:var(--surface);border-radius:16px;max-width:460px;width:100%;max-height:calc(88*var(--vh,1vh));overflow-y:auto;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.4);">'
    +'<div id="dtStep" style="font-size:calc(11px*var(--fs,1));font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--text-3);margin-bottom:2px;"></div>'
    +'<div style="font-family:Barlow Condensed,sans-serif;font-size:calc(22px*var(--fs,1));font-weight:900;margin-bottom:2px;" id="dtTitle"></div>'
    +'<div style="font-size:calc(13px*var(--fs,1));color:var(--text-2);margin-bottom:14px;line-height:1.5;">Wie soll der Tag angelegt werden? Leer oder aus einem Tag einer früheren Woche übernehmen.</div>'
    +'<div id="dtList" style="display:grid;gap:8px;margin-bottom:14px;"></div>'
    +'<div style="display:flex;gap:8px;"><button type="button" class="bsc" data-act="back" style="flex:1;display:none;">‹ Zurück</button><button type="button" class="bpr" data-act="next" style="flex:2;" disabled>Weiter</button></div>'
    +'<button type="button" class="bsc" data-act="allempty" style="width:100%;margin-top:8px;display:none;">Alle übrigen Tage leer anlegen</button>'
    +'<button type="button" class="bsc" data-act="cancel" style="width:100%;margin-top:8px;">Abbrechen</button></div>';
  document.body.appendChild(m);
  const total=opt.total||1, pos=opt.pos||1;
  m.querySelector('#dtTitle').textContent=dayName+' hinzufügen';
  if(total>1) m.querySelector('#dtStep').textContent='Tag '+pos+' von '+total;
  const nextBtn=m.querySelector('[data-act=next]');
  nextBtn.textContent=pos<total?'Weiter ›':(total>1?'Tage anlegen':'Tag anlegen');
  let chosen=opt.selected||null;
  const cards=[];
  const paint=()=>{
    cards.forEach(({b,val,chk})=>{
      const on=(chosen===val);
      b.style.border=on?'2px solid var(--accent)':'1px solid var(--border)';
      b.style.background=on?'rgba(26,127,75,.18)':'var(--surface-2)';
      b.style.padding=on?'9px 11px':'10px 12px';
      chk.style.display=on?'':'none';
    });
    nextBtn.disabled=!chosen;
  };
  const addCard=(val,title,subText)=>{
    const b=document.createElement('button'); b.type='button';
    b.style.cssText='text-align:left;border-radius:10px;color:var(--text-1);cursor:pointer;font-family:inherit;display:flex;align-items:center;gap:10px;';
    const body=document.createElement('div'); body.style.cssText='flex:1;min-width:0;';
    const h=document.createElement('div'); h.style.cssText='font-weight:800;font-size:calc(14px*var(--fs,1));'; h.textContent=title; body.appendChild(h);
    const sub=document.createElement('div'); sub.style.cssText='font-size:calc(12px*var(--fs,1));color:var(--text-3);margin-top:2px;'; sub.textContent=subText; body.appendChild(sub);
    const chk=document.createElement('div'); chk.textContent='✓'; chk.style.cssText='font-size:calc(18px*var(--fs,1));font-weight:900;color:var(--accent);flex-shrink:0;';
    b.appendChild(body); b.appendChild(chk);
    b.onclick=()=>{ chosen=val; paint(); };
    m.querySelector('#dtList').appendChild(b); cards.push({b,val,chk});
  };
  addCard('empty','Leerer Tag','Ohne Einträge starten');
  sources.forEach(({d,wk,also})=>{
    const n=(d.entries||[]).length;
    const titles=(d.entries||[]).slice(0,3).map(x=>x.title||'Eintrag').join(' · ');
    addCard(d,d.label+' · '+wk+(also&&also.length?' (auch '+also.join(', ')+')':''),n?(n===1?'1 Eintrag':n+' Einträge')+(titles?': '+titles:''):'Noch keine Einträge');
  });
  paint();
  nextBtn.onclick=()=>{ if(!chosen) return; m.remove(); opt.onNext&&opt.onNext(chosen); };
  if(opt.onBack){ const bb=m.querySelector('[data-act=back]'); bb.style.display=''; bb.onclick=()=>{ m.remove(); opt.onBack(chosen); }; }
  if(opt.onAllEmpty){ const ae=m.querySelector('[data-act=allempty]'); ae.style.display=''; ae.onclick=()=>{ m.remove(); opt.onAllEmpty(chosen&&chosen!=='empty'?chosen:'empty'); }; }
  m.querySelector('[data-act=cancel]').onclick=()=>m.remove();
}

function deleteDay(blockId,wi,di){
  if(!confirm('Tag löschen?'))return;
  const blk=ltpBlocks.find(b=>b.id===blockId); if(!blk)return;
  blk.weeks[wi].days.splice(di,1); save(); renderLtp();
}

// ── DAY EDITOR (calendar view) ──
function openDayEditor(blockId,wi,di){
  const blk=ltpBlocks.find(b=>b.id===blockId); if(!blk)return;
  const day=blk.weeks[wi].days[di]; if(!day)return;
  currentBlockId=blockId; currentWeekIdx=wi; currentDayIdx=di;
  dayEditorEntries=JSON.parse(JSON.stringify(day.entries||[]));
  document.getElementById('dayEditorTitle').textContent=day.label+' – '+blk.weeks[wi].label;
  document.getElementById('dayShowTime').checked=false;
  renderDayEditor();
  openMod('dayEditorMod');
}

function renderDayEditor(){
  const el=document.getElementById('dayEditorBody'); if(!el)return;
  const showTime=document.getElementById('dayShowTime')?.checked;
  if(!dayEditorEntries.length){
    el.innerHTML=`<div style="text-align:center;padding:40px 20px;color:var(--text-3);">
      <div style="font-size:calc(36px*var(--fs,1));margin-bottom:8px;">🗓</div>
      <div style="font-size:calc(13px*var(--fs,1));">Noch keine Einträge. Oben hinzufügen.</div>
    </div>`; return;
  }
  if(showTime){
    renderTimeGrid(el);
  } else {
    renderEntryList(el);
  }
}

function renderEntryList(el){
  const typeColors={training:'#1a7f4b',free:'#1565c0',game:'#e65100'};
  const typeIcos={training:_ballIcon(),free:'☕',game:'🏆'};
  const typeLabels={training:'Trainingseinheit',free:'Freier Block',game:'Spieltag'};
  // Sort by start time
  const sorted=[...dayEditorEntries].sort((a,b)=>(a.startTime||'00:00').localeCompare(b.startTime||'00:00'));
  el.innerHTML=sorted.map((e,i)=>{
    const realIdx=dayEditorEntries.indexOf(e);
    const plan=savedPlans.find(p=>p.id===e.planId);
    return`<div style="display:flex;gap:10px;padding:10px 12px;border-radius:10px;border:1.5px solid ${typeColors[e.type]||'#666'}30;background:${typeColors[e.type]||'#666'}10;margin-bottom:8px;align-items:flex-start;">
      <div style="font-size:calc(20px*var(--fs,1));flex-shrink:0;">${typeIcos[e.type]||'•'}</div>
      <div style="flex:1;min-width:0;">
        <div style="font-family:'Barlow Condensed',sans-serif;font-size:calc(14px*var(--fs,1));font-weight:900;color:var(--text-1);">${esc(e.title||typeLabels[e.type])}</div>
        ${e.startTime||e.endTime?`<div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:2px;">⏱ ${esc(e.startTime||'?')}${e.endTime?' – '+esc(e.endTime):''}</div>`:''}
        ${e.fixedId?`<div style="font-size:calc(10px*var(--fs,1));color:var(--text-3);margin-top:2px;">📌 fester Termin</div>`:''}
        ${plan?`<div style="font-size:calc(11px*var(--fs,1));color:var(--accent);margin-top:2px;">📋 ${esc(plan.name)}</div>`:''}
        ${e.notes?`<div style="font-size:calc(11px*var(--fs,1));color:var(--text-2);margin-top:3px;font-style:italic;">${esc(e.notes)}</div>`:''}
        ${(e.tags||[]).length?`<div style="margin-top:4px;">${e.tags.map(t=>`<span style="font-size:calc(9px*var(--fs,1));font-weight:800;padding:2px 6px;border-radius:5px;${tagStyle(t)};display:inline-block;margin:1px;">${esc(t)}</span>`).join('')}</div>`:''}
      </div>
      <div style="display:flex;flex-direction:column;gap:4px;flex-shrink:0;">
        <button onclick="editEntry(${realIdx})" style="padding:4px 8px;font-size:calc(10px*var(--fs,1));border:1px solid var(--border);background:var(--surface);border-radius:5px;cursor:pointer;">✏️</button>
        <button onclick="deleteEntry(${realIdx})" style="padding:4px 8px;font-size:calc(10px*var(--fs,1));border:none;background:none;cursor:pointer;color:#880e4f;">✕</button>
      </div>
    </div>`;
  }).join('');
}

function renderTimeGrid(el){
  // Collect hour range
  const times=dayEditorEntries.filter(e=>e.startTime).map(e=>parseInt(e.startTime.split(':')[0]));
  const minH=times.length?Math.min(...times):6;
  const maxH=times.length?Math.max(...times)+2:22;
  const typeColors={training:'#1a7f4b',free:'#1565c0',game:'#e65100'};
  const typeIcos={training:_ballIcon(),free:'☕',game:'🏆'};
  const hourH=60; // px per hour
  const totalH=(maxH-minH)*hourH;

  let html=`<div style="position:relative;min-height:${totalH}px;margin-left:48px;">`;
  // Hour lines
  for(let h=minH;h<=maxH;h++){
    const top=(h-minH)*hourH;
    html+=`<div style="position:absolute;top:${top}px;left:0;right:0;border-top:1px solid var(--border);opacity:.5;"></div>
      <div style="position:absolute;top:${top-8}px;left:-44px;font-size:calc(10px*var(--fs,1));color:var(--text-3);font-weight:700;">${String(h).padStart(2,'0')}:00</div>`;
  }
  // Entry blocks
  dayEditorEntries.filter(e=>e.startTime).forEach((e,i)=>{
    const [sh,sm]=e.startTime.split(':').map(Number);
    const startMin=(sh-minH)*60+sm;
    const endMin=e.endTime?((e=>{const[eh,em]=e.endTime.split(':').map(Number);return(eh-minH)*60+em;})(e)):startMin+60;
    const dur=Math.max(30,endMin-startMin);
    const topPx=startMin*(hourH/60);
    const heightPx=dur*(hourH/60);
    const realIdx=dayEditorEntries.indexOf(e);
    html+=`<div onclick="editEntry(${realIdx})" style="position:absolute;top:${topPx}px;height:${heightPx}px;left:4px;right:4px;background:${typeColors[e.type]||'#666'};border-radius:6px;padding:4px 7px;cursor:pointer;overflow:hidden;box-shadow:0 2px 6px rgba(0,0,0,.2);">
      <div style="font-size:calc(10px*var(--fs,1));font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${typeIcos[e.type]||''} ${esc(e.title||e.type)}</div>
      <div style="font-size:calc(9px*var(--fs,1));color:rgba(255,255,255,.8);">${esc(e.startTime)}${e.endTime?' – '+esc(e.endTime):''}</div>
    </div>`;
  });
  html+='</div>';
  el.innerHTML=html;
}

// ── ENTRY EDITING ──
function openEntryEdit(type, editIdx){
  editingEntryIdx = (editIdx!==undefined) ? editIdx : null;
  const isEdit = editIdx!==undefined;
  const e = isEdit ? dayEditorEntries[editIdx] : {type, title:'', startTime:'', endTime:'', planId:'', notes:'', tags:[], color:'#1565c0'};
  const typeLabels={training:'Trainingseinheit',free:'Freier Block',game:'Spieltag'};
  const typeColors={training:'#1a7f4b',free:'#1565c0',game:'#e65100'};
  document.getElementById('entryEditIco').textContent=type==='training'?_ballIcon():type==='game'?'🏆':'☕';
  document.getElementById('entryEditTitle').textContent=(isEdit?'Bearbeiten: ':'')+typeLabels[type||e.type];

  const planOpts='<option value="">– Kein Plan –</option>'+savedPlans.filter(p=>!p._dup&&_planSport(p)===_curSportId()).map(p=>`<option value="${esc(p.id)}" ${e.planId===p.id?'selected':''}>${esc(p.name)}</option>`).join('');
  const freeColors=['#1565c0','#6d28d9','#b71c1c','#e65100','#1a7f4b','#37474f'];

  let bodyHtml='';
  const t=e.type||type;
  if(t==='training'){
    bodyHtml=`
      <div class="fg"><label>Titel</label><input class="fc" id="ee-title" value="${esc(e.title||'')}" placeholder="z.B. Haupttraining"></div>
      <div class="fr">
        <div class="fg"><label>Von</label><input class="fc" id="ee-start" type="time" value="${esc(e.startTime||'')}"></div>
        <div class="fg"><label>Bis</label><input class="fc" id="ee-end" type="time" value="${esc(e.endTime||'')}"></div>
      </div>
      <div class="fg"><label>Trainingsplan verknüpfen</label><select class="fc" id="ee-plan">${planOpts}</select></div>
      <div style="margin-bottom:12px;">
        <button onclick="openNewPlanFromBlock()" style="padding:7px 12px;background:var(--surface-2);border:1px solid var(--border);border-radius:7px;font-size:calc(11px*var(--fs,1));font-weight:700;cursor:pointer;color:var(--text-2);">+ Neue Trainingseinheit erstellen</button>
      </div>
      <div class="fg"><label>Tags (kommagetrennt)</label><input class="fc" id="ee-tags" value="${esc((e.tags||[]).join(', '))}" placeholder="z.B. PRESSING, PASSSPIEL"></div>
      <div class="fg"><label>Notizen</label><textarea class="fc dta" id="ee-notes" rows="2" style="resize:vertical;">${esc(e.notes||'')}</textarea></div>`;
  } else if(t==='free'){
    bodyHtml=`
      <div class="fg"><label>Titel *</label><input class="fc" id="ee-title" value="${esc(e.title||'')}" placeholder="z.B. Frühstück, Freizeit, Schlafen…"></div>
      <div class="fr">
        <div class="fg"><label>Von</label><input class="fc" id="ee-start" type="time" value="${esc(e.startTime||'')}"></div>
        <div class="fg"><label>Bis</label><input class="fc" id="ee-end" type="time" value="${esc(e.endTime||'')}"></div>
      </div>
      <div class="fg"><label>Farbe</label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;" id="ee-colors">
          ${freeColors.map(c=>`<div onclick="document.querySelectorAll('.color-dot').forEach(d=>d.classList.remove('sel'));this.classList.add('sel')" class="color-dot ${(e.color||'#1565c0')===c?'sel':''}" data-color="${c}" style="width:26px;height:26px;border-radius:50%;background:${c};cursor:pointer;border:3px solid ${(e.color||'#1565c0')===c?'#fff':'transparent'};transition:border .15s;"></div>`).join('')}
        </div>
      </div>
      <div class="fg"><label>Notizen</label><textarea class="fc dta" id="ee-notes" rows="2" style="resize:vertical;">${esc(e.notes||'')}</textarea></div>`;
  } else if(t==='game'){
    bodyHtml=`
      <div class="fg"><label>Titel / Gegner:in</label><input class="fc" id="ee-title" value="${esc(e.title||'')}" placeholder="z.B. Heimspiel, Turnier oder Gegnername"></div>
      <div class="fr">
        <div class="fg"><label>Von</label><input class="fc" id="ee-start" type="time" value="${esc(e.startTime||'')}"></div>
        <div class="fg"><label>Bis</label><input class="fc" id="ee-end" type="time" value="${esc(e.endTime||'')}"></div>
      </div>
      <div class="fg"><label>Spielformat</label><input class="fc" id="ee-format" value="${esc(e.gameFormat||'')}" placeholder="z.B. Turnier, Freundschaftsspiel, 4 gegen 4"></div>
      <div class="fg"><label>Notizen</label><textarea class="fc dta" id="ee-notes" rows="2" style="resize:vertical;">${esc(e.notes||'')}</textarea></div>`;
  }

  bodyHtml+=`<div class="macts">
    <button class="bpr" onclick="saveEntry('${escJs(t)}')">Speichern</button>
    <button class="bsc" onclick="closeMod('entryEditMod')">Abbrechen</button>
    ${isEdit?`<button onclick="deleteEntry(${editIdx});closeMod('entryEditMod')" style="padding:9px 14px;border:1px solid #880e4f;color:#880e4f;background:none;border-radius:8px;font-weight:800;cursor:pointer;font-size:calc(12px*var(--fs,1));">Löschen</button>`:''}
  </div>`;

  document.getElementById('entryEditBody').innerHTML=bodyHtml;
  openMod('entryEditMod');
}

function saveEntry(type){
  const title=(document.getElementById('ee-title')?.value||'').trim();
  const startTime=document.getElementById('ee-start')?.value||'';
  const endTime=document.getElementById('ee-end')?.value||'';
  const notes=document.getElementById('ee-notes')?.value||'';
  const planId=document.getElementById('ee-plan')?.value||'';
  const tagsRaw=document.getElementById('ee-tags')?.value||'';
  const tags=tagsRaw.split(',').map(t=>t.trim().toUpperCase()).filter(Boolean);
  const colorDot=document.querySelector('.color-dot.sel');
  const color=colorDot?colorDot.dataset.color:'#1565c0';
  const gameFormat=document.getElementById('ee-format')?.value||'';
  const entry={id:uid(),type,title,startTime,endTime,notes,planId,tags,color,gameFormat};
  if(editingEntryIdx!==null){
    entry.id=dayEditorEntries[editingEntryIdx].id;
    if(dayEditorEntries[editingEntryIdx].fixedId) entry.fixedId=dayEditorEntries[editingEntryIdx].fixedId;
    dayEditorEntries[editingEntryIdx]=entry;
  } else {
    dayEditorEntries.push(entry);
  }
  editingEntryIdx=null;
  closeMod('entryEditMod');
  renderDayEditor();
}

function editEntry(idx){ openEntryEdit(dayEditorEntries[idx].type, idx); }
function deleteEntry(idx){ dayEditorEntries.splice(idx,1); renderDayEditor(); }

function saveDayEditor(){
  const blk=ltpBlocks.find(b=>b.id===currentBlockId); if(!blk)return;
  blk.weeks[currentWeekIdx].days[currentDayIdx].entries=[...dayEditorEntries];
  save(); renderLtp(); closeMod('dayEditorMod'); showToast('Tag gespeichert');
}

// ── NEW PLAN FROM BLOCK ──
function openNewPlanFromBlock(){
  closeMod('entryEditMod');
  closeMod('dayEditorMod');
  goPage('planner');
  showToast('Trainingseinheit erstellen, dann Blockplanung zurückkehren');
}

// ── BLOCK LIBRARY ──
function openSaveBlockLib(blockId){
  if(!currentUser){showLoginRequired('Die Block-Bibliothek');return;}
  const blk=ltpBlocks.find(b=>b.id===blockId); if(!blk)return;
  editingBlockLibId=blockId;
  document.getElementById('sbl-name').value=blk.name;
  document.getElementById('sbl-desc').value=blk.notes||'';
  const _fs=document.getElementById('sbl-fach');
  if(_fs&&typeof fachOptionsHtml==='function'){_fs.innerHTML=fachOptionsHtml(_blockSport(blk),window._newBlockFach||blk.fach||'');}
  if(_fs&&_fs.closest('.fg')) _fs.closest('.fg').style.display=(typeof fachAktiv==='function'&&fachAktiv('block'))?'':'none';
  openMod('saveBlockLibMod');
}

function commitSaveBlockLib(){
  const name=(document.getElementById('sbl-name').value||'').trim();
  if(!name){showToast('Bitte Namen eingeben','err');return;}
  const blk=ltpBlocks.find(b=>b.id===editingBlockLibId); if(!blk)return;
  const libEntry=JSON.parse(JSON.stringify(blk));
  libEntry.id=uid();
  libEntry.sport=_blockSport(blk);
  delete libEntry._dbId; // nie die Datenbank-Kennung eines anderen Eintrags mitnehmen
  libEntry.name=name;
  libEntry.notes=document.getElementById('sbl-desc').value||'';
  const _fs2=document.getElementById('sbl-fach'); if(_fs2&&_fs2.value) libEntry.fach=_fs2.value==='sonstiges'?'':_fs2.value;
  window._newBlockFach=null;
  libEntry.savedAt=new Date().toLocaleDateString('de-DE');
  if(!blockLibrary) blockLibrary=[];
  blockLibrary.unshift(libEntry);
  save(); _persistLibEntry(libEntry); closeMod('saveBlockLibMod');
  showToast('Block in Bibliothek gespeichert');
  if(activeLtpTab===1) renderLibrary();
}

function renderLibrary(){
  const el=document.getElementById('ltpLibGrid'); if(!el)return;
  if(typeof renderPublicBlocks==='function') renderPublicBlocks();
  if(!currentUser){
    el.innerHTML=`<div style="text-align:center;padding:40px 20px;color:var(--text-3);">
      <div style="font-size:calc(36px*var(--fs,1));margin-bottom:8px;">🔒</div>
      <div style="font-size:calc(13px*var(--fs,1));margin-bottom:14px;">Die Block-Bibliothek gibt es mit Konto.</div>
      <button class="bpr" onclick="openLoginMod()">Anmelden oder registrieren</button>
    </div>`; return;
  }
  const _shownLib=(blockLibrary||[]).map((b,i)=>[b,i]).filter(([b])=>_blockSport(b)===_curSportId());
  if(typeof renderBlockShelf==='function'&&window.Regal){renderBlockShelf(el);return;}
  el.innerHTML=_shownLib.map(([blk,i])=>`<div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:16px;margin-bottom:10px;display:flex;gap:12px;"><div style="flex:1;font-weight:900;">${esc(blk.name)}</div><button onclick="loadBlockFromLib(${i})">Laden</button><button onclick="deleteBlockLib(${i})">✕</button></div>`).join('');
}

function loadBlockFromLib(idx){
  if(!currentUser){showLoginRequired('Die Block-Bibliothek');return;}
  const blk=JSON.parse(JSON.stringify(blockLibrary[idx]));
  delete blk._dbId;
  blk.sport=_blockSport(blockLibrary[idx]);
  blk.id=uid(); blk.createdAt=new Date().toLocaleDateString('de-DE');
  if(!ltpBlocks) ltpBlocks=[];
  ltpBlocks.unshift(blk);
  save(); switchLtpTab(0); renderLtp();
  showToast('Block geladen');
}

async function deleteBlockLib(idx){
  if(!confirm('Aus Bibliothek löschen?'))return;
  const blk=blockLibrary[idx];
  if(blk&&blk._dbId&&_supabase&&currentUser){
    const {error}=await _supabase.from('block_library').delete().eq('id',blk._dbId).eq('owner_id',currentUser.id);
    if(error){showToast('Löschen fehlgeschlagen – bitte erneut versuchen','err');return;}
  }
  blockLibrary.splice(idx,1); save(); renderLibrary();
}

// ── Block-Bibliothek in Supabase (Tabelle block_library) ──
function _libData(b){const c=Object.assign({},b);delete c._dbId;return c;}

async function _persistLibEntry(entry){
  if(!_supabase||!currentUser||!apiOnline) return;
  const {data,error}=await _supabase.from('block_library').insert({owner_id:currentUser.id,data:_libData(entry)}).select('id').single();
  if(error||!data){showToast('Bibliothek: nur lokal gespeichert (Datenbank nicht erreichbar)','err');return;}
  entry._dbId=data.id; cacheLocal();
}

// Lädt die Bibliothek des Kontos. Lokale Einträge ohne Datenbank-Kennung werden einmalig hochgeladen, nie verworfen.
async function syncBlockLibrary(){
  if(!_supabase||!currentUser) return;
  try{
    const {data,error}=await _supabase.from('block_library').select('id,data,created_at').eq('owner_id',currentUser.id).order('created_at',{ascending:false});
    if(error) return; // Tabelle fehlt oder Fehler: lokale Bibliothek unverändert lassen
    const remote=(data||[]).map(r=>Object.assign({},r.data,{_dbId:r.id}));
    const known=new Set(remote.map(b=>b.id));
    let owner=null; try{owner=localStorage.getItem('ac_lib_owner');}catch(e){}
    // Einträge eines anderen Kontos auf demselben Gerät nie in dieses Konto übernehmen
    const mayMigrate=!owner||owner===currentUser.id;
    const local=(blockLibrary||[]).filter(b=>!b._dbId&&!known.has(b.id));
    const kept=[];
    if(mayMigrate){
      for(const b of local){
        const {data:ins,error:e2}=await _supabase.from('block_library').insert({owner_id:currentUser.id,data:_libData(b)}).select('id').single();
        if(!e2&&ins) b._dbId=ins.id;
        kept.push(b); // bleibt in jedem Fall erhalten
      }
    }
    try{localStorage.setItem('ac_lib_owner',currentUser.id);}catch(e){}
    blockLibrary=[...kept,...remote];
  }catch(e){}
}

function saveLibrary(){save();}
function renderLtpDayPlanSelect(){} // kept for compat
function printLtp(){window.print();}

// ── PRINT HELPERS ──────────────────────────────────────
function _ltpPrintCSS(){
  return`*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Helvetica Neue',Arial,sans-serif;color:#111;background:#fff;padding:14mm 16mm;}
.brand{text-align:center;margin-bottom:5mm;}
.brand-name{font-size:18pt;font-weight:900;letter-spacing:2px;text-transform:uppercase;color:#1a7f4b;}
.brand-sub{font-size:7pt;letter-spacing:3px;text-transform:uppercase;color:#888;margin-top:1px;}
.doc-header{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:5mm;padding-bottom:3mm;border-bottom:2px solid #111;}
.doc-title{font-size:15pt;font-weight:900;}
.doc-sub{font-size:9pt;color:#666;text-align:right;}
.day-section{margin-bottom:8mm;page-break-before:auto;}
.day-section+.day-section{page-break-before:always;}
.day-hdr{font-size:13pt;font-weight:900;margin-bottom:4mm;padding-bottom:2mm;border-bottom:2px solid #111;}
.entry-block{margin-bottom:5mm;padding:8px 10px;border-radius:6px;border-left:4px solid #ccc;}
.entry-block.training{border-left-color:#1a7f4b;background:#f0faf4;}
.entry-block.game{border-left-color:#e65100;background:#fff8f5;}
.entry-block.free{border-left-color:#1565c0;background:#f0f4ff;}
.entry-title{font-size:11pt;font-weight:900;margin-bottom:3px;}
.entry-meta{font-size:8.5pt;color:#555;margin-bottom:4px;}
.entry-notes{font-size:8.5pt;color:#333;line-height:1.5;}
.mat-box{background:#f5f5f5;border-radius:5px;padding:5px 10px;margin-bottom:5mm;display:flex;align-items:center;gap:10px;flex-wrap:wrap;}
.mat-box-title{font-size:7pt;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#666;white-space:nowrap;}
.mat-pill{font-size:8pt;padding:2px 9px;border-radius:20px;background:#fff;border:1px solid #ccc;font-weight:600;}
.ex-card{display:flex;gap:12px;align-items:flex-start;padding:7px 0;border-bottom:1px solid #e8e8e8;page-break-inside:avoid;}
.ex-num{flex-shrink:0;width:18px;height:18px;border-radius:50%;color:#fff;font-size:7pt;font-weight:900;display:flex;align-items:center;justify-content:center;margin-top:2px;}
.ex-img{flex-shrink:0;width:200px;height:140px;border-radius:5px;overflow:hidden;border:1px solid #e0e0e0;}
.ex-img img{width:100%;height:100%;object-fit:contain;background:#f0f4f0;}
.ex-sec{font-size:7pt;font-weight:800;text-transform:uppercase;letter-spacing:1px;margin-bottom:2px;}
.ex-name{font-size:11pt;font-weight:900;margin-bottom:3px;}
.ex-meta{display:flex;gap:8px;flex-wrap:wrap;font-size:8pt;color:#444;font-weight:600;margin-bottom:4px;}
.ex-desc{font-size:8.5pt;color:#333;line-height:1.55;white-space:pre-wrap;}
.total-box{margin-top:5mm;padding:7px 0;border-top:2px solid #111;display:flex;justify-content:space-between;align-items:center;gap:12px;}
.total-label{font-size:9pt;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#555;margin-bottom:3px;}
.total-breakdown{display:flex;flex-wrap:wrap;gap:5px;}
.diff-pill{font-size:8pt;font-weight:700;padding:2px 8px;border-radius:20px;}
.total-val{font-size:15pt;font-weight:900;white-space:nowrap;}
.plan-label{font-size:8pt;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#1a7f4b;margin:4mm 0 2mm;}
@media print{body{padding:0;}@page{margin:14mm;}}`;
}

function _ltpPlanHTML(plan){
  if(!plan) return '';
  const items=[];
  (plan.lanes||[]).forEach((lane,si)=>{
    (lane||[]).forEach(raw=>{
      const item=typeof raw==='string'?{id:raw}:raw;
      const ex=exercises.find(e=>e.id===item.id);
      if(ex) items.push({item,ex,si});
    });
  });
  if(!items.length) return '';
  const SECS_=typeof SECS!=='undefined'?SECS:[];
  const secColor=si=>SECS_[si]?.color||'#333';
  const secName=si=>SECS_[si]?.name||'';
  const matSet=new Set();
  items.forEach(({ex})=>(ex.material||'').split(',').map(m=>m.trim()).filter(Boolean).forEach(m=>matSet.add(m)));
  const byDiff={Leicht:0,Mittel:0,Schwer:0,'':0};
  items.forEach(({item,ex})=>{const d=parseInt(item.duration??ex.duration??0)||0;const diff=item.difficulty??ex.difficulty??'';byDiff[diff in byDiff?diff:'']+=d;});
  const totalMin=Object.values(byDiff).reduce((a,b)=>a+b,0);
  const matHTML=[...matSet].length?`<div class="mat-box"><div class="mat-box-title">Material</div><div style="display:flex;flex-wrap:wrap;gap:5px;">${[...matSet].map(m=>`<span class="mat-pill">${esc(m)}</span>`).join('')}</div></div>`:'';
  const diffRows=[{label:'Leicht',color:'#1a7f4b',min:byDiff['Leicht']},{label:'Mittel',color:'#e65100',min:byDiff['Mittel']},{label:'Hoch',color:'#880e4f',min:byDiff['Schwer']}].filter(r=>r.min>0);
  const totalHTML=totalMin?`<div class="total-box"><div><div class="total-label">Gesamtbelastung</div><div class="total-breakdown">${diffRows.map(r=>`<span class="diff-pill" style="background:${r.color}18;color:${r.color};border:1px solid ${r.color}40;">${r.label}: ${r.min} min</span>`).join('')}${byDiff['']>0?`<span class="diff-pill" style="background:#f5f5f5;color:#555;border:1px solid #ccc;">Ohne Angabe: ${byDiff['']} min</span>`:''}</div></div><span class="total-val">${totalMin} min</span></div>`:'';
  const cardsHTML=items.map(({item,ex,si},idx)=>{
    const players=item.players??ex.players??'';const duration=item.duration??ex.duration??'';const difficulty=item.difficulty??ex.difficulty??'';const col=secColor(si);
    return`<div class="ex-card"><div class="ex-num" style="background:${col}">${idx+1}</div><div class="ex-img">${ex.image?`<img src="${esc(ex.image)}" alt="${esc(ex.name)}">`:'<div style="width:200px;height:140px;background:#f0f4f0;border-radius:5px;"></div>'}</div><div style="flex:1;min-width:0;"><div class="ex-sec" style="color:${col}">${secName(si)}</div><div class="ex-name">${esc(ex.name)}</div><div class="ex-meta">${players?`<span>👥 ${esc(players)}</span>`:''}${duration?`<span>⏱ ${esc(duration)} min</span>`:''}${difficulty?`<span>◉ ${esc(difficulty)}</span>`:''}</div>${ex.desc?`<div class="ex-desc">${esc(ex.desc)}</div>`:''}</div></div>`;
  }).join('');
  return matHTML+cardsHTML+totalHTML;
}

function _ltpDayHTML(blk, week, day){
  const typeColors={training:'#1a7f4b',free:'#1565c0',game:'#e65100'};
  const typeLabels={training:'Trainingseinheit',free:'Freier Block',game:'Spieltag'};
  const typeIcos={training:_ballIcon(),free:'☕',game:'🏆'};
  const entries=day.entries||[];
  let html=`<div class="day-hdr">${esc(day.label||'Tag')}</div>`;
  if(!entries.length){html+=`<div style="color:#999;font-size:9pt;font-style:italic;">Keine Einträge</div>`;return html;}
  entries.forEach(e=>{
    const col=typeColors[e.type]||'#666';
    html+=`<div class="entry-block ${esc(e.type)}">
      <div class="entry-title">${typeIcos[e.type]||'•'} ${esc(e.title||typeLabels[e.type]||e.type)}</div>
      <div class="entry-meta">${e.startTime||e.endTime?`⏱ ${esc(e.startTime||'?')}${e.endTime?' – '+esc(e.endTime):''} &nbsp;`:''}${e.gameFormat?`📋 ${esc(e.gameFormat)} &nbsp;`:''}</div>
      ${e.notes?`<div class="entry-notes">${esc(e.notes)}</div>`:''}
    </div>`;
    if(e.type==='training'&&e.planId){
      const plan=savedPlans.find(p=>p.id===e.planId);
      if(plan){
        html+=`<div class="plan-label">📋 ${esc(plan.name)}</div>`;
        html+=_ltpPlanHTML(plan);
      }
    }
  });
  return html;
}

function printLtpDay(blockId,wi,di){
  const blk=ltpBlocks.find(b=>b.id===blockId); if(!blk)return;
  const week=blk.weeks[wi]; const day=week.days[di];
  const today=new Date().toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'});
  const html=`<!DOCTYPE html><html lang="de"><head><meta charset="UTF-8"><title>${esc(day.label)}</title>
<style>${_ltpPrintCSS()}</style></head><body>
<div class="brand"><div class="brand-name">AssistCoach</div><div class="brand-sub">Trainingsplanung</div></div>
<div class="doc-header">
  <div class="doc-title">${esc(blk.name)}</div>
  <div class="doc-sub">${esc(week.label||'Woche '+(wi+1))}<br>${today}</div>
</div>
<div class="day-section">${_ltpDayHTML(blk,week,day)}</div>
<script>window.onload=function(){window.print();}<\/script>
</body></html>`;
  const w=window.open('','_blank'); w.document.write(html); w.document.close();
}

function printLtpWeek(blockId,wi){
  const blk=ltpBlocks.find(b=>b.id===blockId); if(!blk)return;
  const week=blk.weeks[wi];
  if(!week.days.length){showToast('Woche hat keine Tage','err');return;}
  const today=new Date().toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'});
  const daysHTML=week.days.map(day=>`<div class="day-section">${_ltpDayHTML(blk,week,day)}</div>`).join('');
  const html=`<!DOCTYPE html><html lang="de"><head><meta charset="UTF-8"><title>${esc(week.label||'Woche '+(wi+1))}</title>
<style>${_ltpPrintCSS()}</style></head><body>
<div class="brand"><div class="brand-name">AssistCoach</div><div class="brand-sub">Trainingsplanung</div></div>
<div class="doc-header">
  <div class="doc-title">${esc(blk.name)} – ${esc(week.label||'Woche '+(wi+1))}</div>
  <div class="doc-sub">${week.focus?esc(week.focus)+'<br>':''}${today}</div>
</div>
${daysHTML}
<script>window.onload=function(){window.print();}<\/script>
</body></html>`;
  const w=window.open('','_blank'); w.document.write(html); w.document.close();
}
function addLtpBlock(){openNewBlockWizard();}

function exportCSV(){const h='Name,Spieleranzahl,Material,Abschnitt,Schwierigkeit,Beschreibung,Tags';const rows=exercises.map(e=>[e.name,e.players||'',e.material||'',e.section,e.difficulty||'',e.desc||'',(e.tags||[]).join('|')].map(v=>`"${String(v).replace(/"/g,'""')}"`).join(','));dl('trainingsbuch.csv',[h,...rows].join('\n'),'text/csv');showToast('CSV exportiert');}
function downloadTemplate(){dl('vorlage.csv','Name,Spieleranzahl,Material,Abschnitt,Schwierigkeit,Beschreibung,Tags\n"Beispiel",6,"Hütchen, Bälle",1,"Mittel","Beschreibung.","TAG1|TAG2"','text/csv');}
function importCSV(inp){
  const f=inp.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=async e=>{
    try{
      const ls=e.target.result.split('\n').filter(l=>l.trim());
      const list=[];
      ls.slice(1).forEach(line=>{
        const cols=parseCSV(line);if(!cols[0])return;
        list.push({id:uid(),name:cols[0],players:cols[1]||'',material:cols[2]||'',section:Math.min(4,Math.max(0,parseInt(cols[3])||0)),difficulty:cols[4]||'',desc:cols[5]||'',tags:cols[6]?cols[6].split('|').map(t=>t.trim().toUpperCase()).filter(Boolean):[],image:null,canvasObjects:[],fieldType:'small',sport:_curSportId()});
      });
      if(!list.length){showToast('Keine Übungen in der Datei gefunden','err');return;}
      if(!(_supabase&&apiOnline&&IS_ADMIN)){showToast('Import nur online als Admin möglich – sonst wären die Übungen nicht für alle sichtbar','err');return;}
      let c=0;
      for(const ex of list){const saved=await _persistNewExercise(ex);if(saved){ex.id=saved.id;exercises.push(ex);c++;}}
      save();renderSection();
      showToast(c+' von '+list.length+' Übungen importiert'+(c<list.length?' (Rest fehlgeschlagen)':''),c<list.length?'err':'');
    }catch{showToast('Import-Fehler','err');}
  };
  r.readAsText(f);inp.value='';
}
function parseCSV(l){const r=[];let c='',q=false;for(let i=0;i<l.length;i++){const ch=l[i];if(ch==='"'){if(q&&l[i+1]==='"'){c+='"';i++;}else q=!q;}else if(ch===','&&!q){r.push(c.trim());c='';}else c+=ch;}r.push(c.trim());return r;}
function dl(n,cnt,t){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF'+cnt],{type:t}));a.download=n;a.click();}
function downloadITDoc(){dl('SVW_IT.txt','SVW Trainingsbuch — IT\n\nGET /data → JSON zurückgeben\nPOST /data → JSON speichern\nCORS: Access-Control-Allow-Origin: *\nHeader: Content-Type, X-API-Key\n\nNode.js:\nconst e=require("express"),f=require("fs"),a=e();a.use(e.json({limit:"20mb"}));a.use((q,r,n)=>{r.header("Access-Control-Allow-Origin","*");r.header("Access-Control-Allow-Headers","Content-Type,X-API-Key");r.header("Access-Control-Allow-Methods","GET,POST,OPTIONS");n();});a.get("/api/trainingsbuch/data",(q,r)=>r.json(JSON.parse(f.existsSync("data.json")?f.readFileSync("data.json"):"{}")));a.post("/api/trainingsbuch/data",(q,r)=>{f.writeFileSync("data.json",JSON.stringify(q.body));r.sendStatus(200);});a.listen(3000);','text/plain');showToast('IT-Dokument heruntergeladen');}

