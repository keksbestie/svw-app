// ══════════════════════════════════════════════════════════════════
// MODUL: TRAININGSPLAN SPEICHERN / LADEN
// ══════════════════════════════════════════════════════════════════
// Enthält: Gespeicherte Pläne verwalten (Liste, Laden, Löschen,
// Umbenennen-Konflikt-Dialog).
// ══════════════════════════════════════════════════════════════════
function savePlan(){
  if(!currentUser){showLoginRequired('Pläne speichern');return;}
  const name=document.getElementById('planName').value.trim()||'Unbenannter Plan';
  const tot=currentPlan.lanes.reduce((a,l)=>a+l.length,0);
  if(!tot){showToast('Plan ist leer','err');return;}
  const existing=savedPlans.find(p=>p.name===name);
  if(existing){
    document.getElementById('dupPlanNameDisplay').textContent='"'+name+'"';
    document.getElementById('dupPlanNewName').value=name+' (Kopie)';
    openMod('dupPlanMod');
    return;
  }
  commitSavePlan(name);
}

function dupPlanOverwrite(){
  const name=document.getElementById('planName').value.trim()||'Unbenannter Plan';
  closeMod('dupPlanMod');
  savedPlans=savedPlans.filter(p=>p.name!==name);
  commitSavePlan(name);
}

function dupPlanRename(){
  const newName=document.getElementById('dupPlanNewName').value.trim();
  if(!newName){showToast('Bitte neuen Titel eingeben','err');return;}
  if(savedPlans.find(p=>p.name===newName)){showToast('Dieser Name existiert bereits','err');return;}
  closeMod('dupPlanMod');
  document.getElementById('planName').value=newName;
  commitSavePlan(newName);
}

function commitSavePlan(name){
  const plan={
    id:newUuid(), name, sport:_curSportId(),
    date:new Date().toLocaleDateString('de-DE'),
    lanes:currentPlan.lanes.map(l=>[...l]),
    totals:SECS.map((s,i)=>({name:s.name,count:(currentPlan.lanes[i]||[]).length}))
  };
  savedPlans.unshift(plan);
  if(savedPlans.length>30) savedPlans.pop();
  cacheLocal();
  showToast('✓ Plan gespeichert');
  if(typeof askSaveToCalendar==='function') askSaveToCalendar(plan);
  renderSavedPlans();
  renderLtpDayPlanSelect();
  save();
}
function loadPlan(p){if(!currentUser){showLoginRequired('Gespeicherte Pläne');return;}if(typeof resetPlanPlayerNames==='function')resetPlanPlayerNames();currentPlan={name:p.name,lanes:p.lanes.map(l=>[...l])};document.getElementById('planName').value=p.name;renderPlanner();showToast('Plan geladen');}
function delPlan(id){if(!currentUser){showLoginRequired('Gespeicherte Pläne');return;}if(!confirm('Plan löschen?'))return;savedPlans=savedPlans.filter(p=>p.id!==id);save();renderSavedPlans();}
function renderSavedPlans(){
  const el=document.getElementById('splist');if(!el)return;
  if(!currentUser){
    // Ohne Anmeldung keine (zwischengespeicherten) Pläne anzeigen – sie erscheinen nach der Anmeldung wieder
    el.innerHTML='<div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);padding:6px 2px;line-height:1.5;">Melde dich an, um deine gespeicherten Pläne zu sehen.</div>';
    return;
  }
  // Nur Pläne der aktuell gewählten Sportart
  const shownPlans=savedPlans.filter(p=>!p._dup&&_planSport(p)===_curSportId());
  if(!shownPlans.length){
    el.innerHTML='<div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);padding:6px 2px;">Noch keine gespeicherten Pläne.</div>';
    return;
  }
  const statusBadge=s=>s==='pending'?'<span style="font-size:calc(9px*var(--fs,1));font-weight:800;padding:1px 6px;border-radius:10px;background:#fff8e1;color:#f57f17;border:1px solid #ffe082;">In Prüfung</span>':s==='approved'?'<span style="font-size:calc(9px*var(--fs,1));font-weight:800;padding:1px 6px;border-radius:10px;background:#e8f5e9;color:#1a7f4b;border:1px solid #a5d6a7;">Veröffentlicht</span>':'';
  el.innerHTML=shownPlans.map(p=>`
    <div class="tpl-item" style="flex-direction:column;align-items:flex-start;gap:4px;${currentUser?'':'opacity:.55;'}" onclick="loadPlan(${esc(JSON.stringify(p))})">
      <div style="display:flex;align-items:center;gap:8px;width:100%;">
        <div class="tpl-ico">${currentUser?'📄':'🔒'}</div>
        <div style="flex:1;min-width:0;">
          <div class="tpl-name" style="display:flex;align-items:center;gap:6px;">${esc(p.name)} ${statusBadge(p.status||'private')}</div>
          <div class="tpl-desc">${esc(p.date)} · ${esc((p.totals||[]).filter(t=>t.count>0).map(t=>t.count+' '+t.name).join(', '))}</div>
        </div>
        ${(!p.status||p.status==='private')?`<button onclick="event.stopPropagation();submitPlanForReview('${escJs(p.id)}')" style="background:none;border:1px solid var(--accent);color:var(--accent);border-radius:5px;cursor:pointer;font-size:calc(9px*var(--fs,1));font-weight:800;padding:2px 6px;white-space:nowrap;flex-shrink:0;" title="Plan zur Veröffentlichung einreichen">↑ Veröffentlichen</button>`:''}
        <button onclick="event.stopPropagation();delPlan('${escJs(p.id)}')" style="background:none;border:none;cursor:pointer;color:var(--text-3);font-size:calc(13px*var(--fs,1));padding:2px 4px;border-radius:4px;flex-shrink:0;" title="Löschen">🗑</button>
      </div>
    </div>`).join('');
}

async function submitPlanForReview(id){
  if(!currentUser){showLoginRequired('Pläne veröffentlichen');return;}
  const plan=savedPlans.find(p=>p.id===id);
  if(!plan){showToast('Plan nicht gefunden','err');return;}
  if(plan.status==='pending'){showToast('Plan befindet sich bereits in der Prüfung');return;}
  let fach='';
  if(typeof pickFach==='function'&&typeof fachAktiv==='function'&&fachAktiv('plan')){
    fach=await pickFach({sport:_planSport(plan),preselect:plan.fach||window._newPlanFach||'',title:i18nText('regal.einreichen_titel','Plan einreichen'),text:i18nText('regal.einreichen_text','In welches Fach soll der Plan?'),okLabel:i18nText('regal.einreichen_btn','Einreichen')});
    if(fach===null) return;
    plan.fach=fach; window._newPlanFach=null;
  } else {
    if(!confirm(`Plan "${plan.name}" zur Veröffentlichung einreichen?`)) return;
    fach=plan.fach||window._newPlanFach||''; window._newPlanFach=null; // Fächer erst ab größerer Bibliothek sichtbar, das Feld wird trotzdem mitgeführt
  }
  // Write to submitted_plans table
  const row={
    id:plan.id,
    owner_id:currentUser.id,
    author_name:_publicAuthorName('Trainer:in'),
    name:plan.name,
    date:plan.date,
    lanes:plan.lanes.map(l=>(l||[]).map(r=>{if(r&&typeof r==='object'){const {notes,playerNames,...rest}=r;return rest;}return r;})), // private Notizen nicht veröffentlichen
    totals:plan.totals,
    sport:_planSport(plan),
    status:'pending',
    submitted_at:new Date().toISOString()
  };
  let {error}=await _supabase.from('submitted_plans').upsert(Object.assign({},row,fach?{fach}:{}),{onConflict:'id'});
  if(error&&/fach/i.test(error.message||'')) ({error}=await _supabase.from('submitted_plans').upsert(row,{onConflict:'id'})); // Spalte „fach“ fehlt noch
  if(error){showToast('Fehler beim Einreichen: '+error.message,'err');console.error(error);return;}
  plan.status='pending';
  save();
  renderSavedPlans();
  showToast('✓ Plan eingereicht – das Admin-Team prüft ihn.');
}

async function loadMySubmittedPlans(){
  if(!_supabase||!currentUser) return;
  const {data}=await _supabase.from('submitted_plans').select('*').eq('owner_id',currentUser.id).order('submitted_at',{ascending:false});
  renderMyPlans((data||[]).filter(p=>_planSport(p)===_curSportId()));
}

function renderMyPlans(plans){
  const el=document.getElementById('myPlanList');if(!el)return;
  if(!plans.length){el.innerHTML='<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);padding:8px 0;">Noch keine eingereichten Pläne.</div>';return;}
  const statusLabel={pending:'In Prüfung',approved:'Veröffentlicht',rejected:'Abgelehnt'};
  const statusColor={pending:'#f57f17',approved:'#1a7f4b',rejected:'#c62828'};
  el.innerHTML=plans.map(p=>`
    <div class="sub-item">
      <div class="sub-item-name">📋 ${esc(p.name)}</div>
      <div class="sub-item-meta">
        <span class="sub-status" style="background:${statusColor[p.status]||'#888'}20;color:${statusColor[p.status]||'#888'};border:1px solid ${statusColor[p.status]||'#888'}40;">${esc(statusLabel[p.status]||p.status)}</span>
        <span class="sub-date">${esc(p.date||'')}</span>
        ${p.status==='pending'?`<button class="sub-action-btn sub-withdraw-btn" onclick="withdrawSubmittedPlan('${escJs(p.id)}')">Zurückziehen</button>`:''}
      </div>
    </div>`).join('');
}

async function withdrawSubmittedPlan(id){
  if(!confirm('Einreichung zurückziehen?'))return;
  await _supabase.from('submitted_plans').delete().eq('id',id).eq('owner_id',currentUser.id);
  const plan=savedPlans.find(p=>p.id===id);
  if(plan){plan.status='private';delete plan._src;save();renderSavedPlans();} // wird dadurch wieder ein normaler, zu sichernder Plan
  loadMySubmittedPlans();
  showToast('Einreichung zurückgezogen.');
}

// ── Admin: Plan review queue ────────────────────────
async function loadAdminPlanQueue(){
  if(!_supabase||(!IS_ADMIN&&!IS_REVIEWER))return;
  const {data}=await _supabase.from('submitted_plans').select('*').eq('status','pending').order('submitted_at',{ascending:true});
  renderAdminPlanQueue((data||[]).filter(p=>_planSport(p)===_curSportId()));
}

function renderAdminPlanQueue(plans){
  const el=document.getElementById('adminPlanQueue');if(!el)return;
  if(!plans.length){el.innerHTML='<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);padding:8px 0;">Keine Pläne in der Warteschlange.</div>';return;}
  el.innerHTML=plans.map(p=>`
    <div class="sub-item">
      <div class="sub-item-name">📋 ${esc(p.name)} <span style="font-size:calc(10px*var(--fs,1));color:var(--text-3);font-weight:400;">von ${esc(_safeAuthor(p.author_name,'Unbekannt'))} · ${esc(p.date||'')}</span></div>
      <div class="sub-item-meta" style="gap:6px;">
        ${typeof fachOptionsHtml==='function'&&typeof fachAktiv==='function'&&fachAktiv('plan')?`<select data-fach-for="${esc(p.id)}" title="${esc(i18nText('regal.fach','Fach'))}" style="padding:4px 6px;border-radius:6px;border:1px solid var(--border);background:var(--surface-2,#2a2a2a);color:var(--text-1);font-size:calc(11px*var(--fs,1));">${fachOptionsHtml(_planSport(p),p.fach||'')}</select>`:''}
        <button onclick="previewSubmittedPlan('${escJs(p.id)}')" style="padding:4px 10px;background:var(--surface-2,#2a2a2a);color:var(--text-1);border:1px solid var(--border);border-radius:6px;font-size:calc(11px*var(--fs,1));font-weight:700;cursor:pointer;">👁 Anzeigen</button>
        <button onclick="approvePlan('${escJs(p.id)}')" style="padding:4px 10px;background:#1a7f4b;color:#fff;border:none;border-radius:6px;font-size:calc(11px*var(--fs,1));font-weight:700;cursor:pointer;">✓ Freigeben</button>
        <button onclick="rejectPlan('${escJs(p.id)}')" style="padding:4px 10px;background:#c62828;color:#fff;border:none;border-radius:6px;font-size:calc(11px*var(--fs,1));font-weight:700;cursor:pointer;">✕ Ablehnen</button>
      </div>
    </div>`).join('');
}

let _adminPlanCache=[];
async function previewSubmittedPlan(id){
  if(!_adminPlanCache.length){
    const {data}=await _supabase.from('submitted_plans').select('*').eq('status','pending').order('submitted_at',{ascending:true});
    _adminPlanCache=(data||[]);
  }
  const plan=_adminPlanCache.find(p=>p.id===id);
  if(!plan)return;

  const planLanes=plan.lanes||[];
  // Collect all exercise IDs across all sections
  const allIds=[];
  planLanes.forEach(section=>{
    (section||[]).forEach(raw=>{
      const item=typeof raw==='string'?{id:raw}:raw;
      if(item.id) allIds.push(item.id);
    });
  });

  // Fetch exercise data from Supabase (includes pending/unapproved)
  let exMap={};
  if(allIds.length){
    const {data:exData}=await _supabase.from('exercises').select('id,name,image,duration,players,difficulty,section').in('id',allIds);
    (exData||[]).forEach(e=>{exMap[e.id]=e;});
  }

  const totalCount=allIds.length;
  const secColors=['#e53935','#1e88e5','#43a047','#fb8c00','#8e24aa'];
  const secHtml=planLanes.map((section,si)=>{
    const items=(section||[]).map(raw=>{
      const item=typeof raw==='string'?{id:raw}:raw;
      const ex=exMap[item.id]||{name:'Unbekannte Übung',image:'',duration:'',players:'',difficulty:''};
      const players=item.players!=null?item.players:(ex.players||'');
      const duration=item.duration!=null?item.duration:(ex.duration||'');
      return`<div style="display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--border);">
        ${ex.image?`<img src="${esc(ex.image)}" style="width:56px;height:42px;object-fit:cover;border-radius:6px;flex-shrink:0;">`:`<div style="width:56px;height:42px;background:var(--border);border-radius:6px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:calc(18px*var(--fs,1));">📋</div>`}
        <div style="flex:1;min-width:0;">
          <div style="font-size:calc(13px*var(--fs,1));font-weight:700;line-height:1.3;">${esc(ex.name)}</div>
          <div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:2px;">
            ${duration?`<span style="margin-right:8px;">⏱ ${esc(duration)}</span>`:''}
            ${players?`<span>👥 ${esc(players)}</span>`:''}
          </div>
        </div>
      </div>`;
    }).join('');
    if(!items) return '';
    const sec=SECS&&SECS[si]?SECS[si]:{name:`Abschnitt ${si+1}`,color:secColors[si]||'#888'};
    return`<div style="margin-bottom:12px;">
      <div style="display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:8px;background:${sec.color}18;margin-bottom:4px;">
        <div style="width:10px;height:10px;border-radius:50%;background:${sec.color};flex-shrink:0;"></div>
        <div style="font-size:calc(11px*var(--fs,1));font-weight:800;color:${sec.color};letter-spacing:.5px;text-transform:uppercase;">${esc(sec.name)}</div>
        <div style="font-size:calc(10px*var(--fs,1));color:var(--text-3);margin-left:auto;">${(section||[]).length} Übung${(section||[]).length!==1?'en':''}</div>
      </div>
      ${items}
    </div>`;
  }).join('');

  // Modal öffnen
  let modal=document.getElementById('adminPlanPreviewModal');
  if(!modal){
    modal=document.createElement('div');
    modal.id='adminPlanPreviewModal';
    modal.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
    modal.onclick=e=>{if(e.target===modal)modal.remove();};
    document.body.appendChild(modal);
  }
  modal.innerHTML=`
    <div style="background:var(--bg);border-radius:16px;max-width:560px;width:100%;max-height:calc(85*var(--vh,1vh));overflow-y:auto;padding:24px;box-shadow:0 20px 60px rgba(0,0,0,.5);">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <div style="font-family:'Barlow Condensed',sans-serif;font-size:calc(22px*var(--fs,1));font-weight:900;">${esc(plan.name)}</div>
        <button onclick="document.getElementById('adminPlanPreviewModal').remove()" style="background:none;border:none;font-size:calc(20px*var(--fs,1));cursor:pointer;color:var(--text-3);">✕</button>
      </div>
      <div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-bottom:16px;">von ${esc(_safeAuthor(plan.author_name,'Unbekannt'))} · ${esc(plan.date||'')} · ${totalCount} Übung${totalCount!==1?'en':''}</div>
      <div>${secHtml||'<div style="color:var(--text-3);font-size:calc(13px*var(--fs,1));">Keine Übungen im Plan.</div>'}</div>
      <div style="display:flex;gap:8px;margin-top:20px;">
        <button onclick="approvePlan('${escJs(plan.id)}');document.getElementById('adminPlanPreviewModal').remove()" style="flex:1;padding:10px;background:#1a7f4b;color:#fff;border:none;border-radius:8px;font-weight:800;cursor:pointer;">✓ Freigeben</button>
        <button onclick="rejectPlan('${escJs(plan.id)}');document.getElementById('adminPlanPreviewModal').remove()" style="flex:1;padding:10px;background:#c62828;color:#fff;border:none;border-radius:8px;font-weight:800;cursor:pointer;">✕ Ablehnen</button>
      </div>
    </div>`;
}

async function approvePlan(id){
  const _sel=document.querySelector('[data-fach-for="'+(window.CSS&&CSS.escape?CSS.escape(id):id)+'"]');
  let _r=await _supabase.from('submitted_plans').update(_sel?{status:'approved',fach:_sel.value}:{status:'approved'}).eq('id',id);
  if(_r.error&&_sel&&/fach/i.test(_r.error.message||'')) await _supabase.from('submitted_plans').update({status:'approved'}).eq('id',id); // Spalte „fach“ fehlt noch
  _adminPlanCache=[];
  showToast('Plan freigegeben');
  loadAdminPlanQueue();
}
async function rejectPlan(id){
  if(!confirm('Plan ablehnen?'))return;
  await _supabase.from('submitted_plans').update({status:'rejected'}).eq('id',id);
  _adminPlanCache=[];
  showToast('Plan abgelehnt');
  loadAdminPlanQueue();
}

// ══════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════
// LANGZEIT-PLANER — Neu
// ══════════════════════════════════════════════════════

