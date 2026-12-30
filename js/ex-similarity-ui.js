// Oberfläche zur Ähnlichkeits-Prüfung (Berechnung steckt in ex-similarity.js):
//  1. Warnung beim Einreichen (bis zu 3 ähnlichste Übungen, Begründung bei „ist etwas anderes“)
//  2. „Ähnliche Übungen“ in der Übungsansicht (wie beim Online-Shopping)
//  3. Admin: Gegenüberstellung, Variante freigeben, zusammenführen, einmalige Aufräum-Liste

// Vergleich nur innerhalb einer Sportart (Fußballübungen sind nie „ähnlich“ zu Volleyballübungen)
function _simPool(sport){const sp=sport||_curSportId();return exercises.filter(e=>(e.status==='approved'||!e.status)&&(e.sport||'fussball')===sp);}
function _simVisibleIds(){ return new Set(sportExercises().map(e=>String(e.id))); }
function _simPct(n){return n+' %';}
function _simColor(n){return n>=80?'#e5484d':n>=55?'#f5a524':'#3ecf8e';}

function _simOverlay(inner,opts){
  const ov=document.createElement('div');
  ov.style.cssText='position:fixed;inset:0;z-index:99998;background:rgba(0,0,0,.65);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto;';
  const box=document.createElement('div');
  box.style.cssText='background:var(--card,#1b1f27);color:var(--text-1,#fff);border:1px solid var(--border,#2a2f3a);border-radius:16px;padding:18px;width:100%;max-width:'+((opts&&opts.w)||460)+'px;max-height:calc(92*var(--vh,1vh));overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.5);';
  box.innerHTML=inner;ov.appendChild(box);document.body.appendChild(ov);
  return {ov:ov,box:box,close:()=>ov.remove()};
}
function _simBtn(label,primary){
  return `<button type="button" style="display:block;width:100%;margin-top:8px;padding:11px 14px;border-radius:10px;font-weight:700;font-size:calc(13px*var(--fs,1));cursor:pointer;border:1px solid var(--border,#2a2f3a);${primary?'background:var(--accent,#3ecf8e);color:#0b0f14;border-color:transparent;':'background:rgba(255,255,255,.04);color:inherit;'}">${label}</button>`;
}

// Eingabe-Daten der Einreich-Maske als Übung
function simCandidateFromForm(){
  return {
    id:'__new__',
    name:(document.getElementById('sName')||{}).value||'',
    desc:(document.getElementById('sDesc')||{}).value||'',
    players:(document.getElementById('sPlayers')||{}).value||'',
    tags:[...(typeof submitTags!=='undefined'?submitTags:[])],
    section:parseInt((document.getElementById('sSec')||{}).value)||0,
    sport:(window.currentSport&&window.currentSport.id)||'fussball',
    canvasObjects:(typeof submitCanvasObjs!=='undefined'&&submitCanvasObjs)||[],
    fieldType:(typeof submitFieldType!=='undefined'&&submitFieldType)||'small'
  };
}

// Prüft vor dem Einreichen. Ergebnis: {go:false} (abgebrochen) oder {go:true, reason, similarTo, similarity}
function simDupGate(cand,excludeIds){
  return new Promise(resolve=>{
    let hits=[];
    try{ hits=ExSim.findSimilar(cand,_simPool(cand&&cand.sport),{min:ExSim.T_WARN,limit:3,excludeIds:(excludeIds||[]).map(String)}); }catch(err){ console.error('simDupGate',err); }
    if(!hits.length){resolve({go:true});return;}
    const vis=_simVisibleIds();
    const rows=hits.map((h,i)=>`<div style="display:flex;gap:10px;align-items:center;padding:10px;border:1px solid var(--border,#2a2f3a);border-radius:10px;margin-top:8px;background:rgba(255,255,255,.03);">
      <div style="min-width:54px;text-align:center;font-weight:800;font-size:calc(15px*var(--fs,1));color:${_simColor(h.score)};">${_simPct(h.score)}</div>
      <div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:calc(13px*var(--fs,1));overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(h.ex.name)}</div>
      <div style="font-size:calc(11px*var(--fs,1));opacity:.65;">${esc(h.ex.players||'')}${(h.ex.tags||[]).length?' · '+esc(h.ex.tags.slice(0,3).join(', ')):''}</div></div>
      ${vis.has(String(h.ex.id))||IS_ADMIN?`<button type="button" data-view="${i}" style="background:none;border:1px solid var(--border,#2a2f3a);color:inherit;border-radius:8px;padding:6px 10px;font-size:calc(12px*var(--fs,1));cursor:pointer;">Ansehen</button>`:''}
    </div>`).join('');
    const m=_simOverlay(`<div style="font-weight:800;font-size:calc(16px*var(--fs,1));margin-bottom:4px;">Gibt es schon ähnliche Übungen</div>
      <div style="font-size:calc(13px*var(--fs,1));opacity:.75;line-height:1.5;">Deine Übung ähnelt diesen Übungen im Katalog (Ablauf, Tags, Spielerzahl, Feld). Bitte prüfe kurz, ob du eine davon nutzen oder verbessern kannst.</div>
      ${rows}
      <div id="simReasonWrap" style="display:none;margin-top:12px;"><label style="font-size:calc(12px*var(--fs,1));font-weight:700;">Was ist anders? (Pflicht)</label>
        <textarea id="simReason" rows="3" placeholder="z. B. anderer Ablauf: zwei Bälle, Überzahl-Wechsel …" style="width:100%;margin-top:6px;padding:10px;border-radius:10px;border:1px solid var(--border,#2a2f3a);background:rgba(255,255,255,.04);color:inherit;font:inherit;resize:vertical;"></textarea>
        <button type="button" id="simSend" style="display:block;width:100%;margin-top:8px;padding:11px 14px;border-radius:10px;font-weight:800;font-size:calc(13px*var(--fs,1));cursor:pointer;border:none;background:var(--accent,#3ecf8e);color:#0b0f14;">Trotzdem einreichen</button></div>
      <div id="simMain">${_simBtn('Meine Übung verbessern (zurück zur Maske)',true)}${_simBtn('Ist etwas anderes, weil …',false)}${_simBtn('Abbrechen',false)}</div>`);
    const q=s=>m.box.querySelector(s);
    m.box.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{ const id=hits[+b.dataset.view].ex.id; m.close(); resolve({go:false}); openExDetail(id); });
    const mainBtns=q('#simMain').querySelectorAll('button');
    mainBtns[0].onclick=()=>{m.close();resolve({go:false});};
    mainBtns[1].onclick=()=>{q('#simReasonWrap').style.display='block';q('#simMain').style.display='none';q('#simReason').focus();};
    mainBtns[2].onclick=()=>{m.close();resolve({go:false});};
    q('#simSend').onclick=()=>{
      const r=q('#simReason').value.trim();
      if(r.length<8){showToast('Bitte kurz erklären, was anders ist','err');return;}
      m.close();resolve({go:true,reason:r,similarTo:String(hits[0].ex.id),similarity:hits[0].score});
    };
  });
}

// ── „Ähnliche Übungen“ in der Übungsansicht ──
function simRelatedHTML(e){
  let hits=[];
  try{
    const vis=_simVisibleIds();
    const pool=_simPool(e&&e.sport).filter(x=>vis.has(String(x.id))||IS_ADMIN);
    hits=ExSim.findSimilar(e,pool,{min:ExSim.T_RELATED,limit:3});
  }catch(err){console.error('simRelated',err);}
  let head='';
  if(e.similarTo){
    const o=exercises.find(x=>String(x.id)===String(e.similarTo));
    if(o) head=`<div style="font-size:calc(12px*var(--fs,1));margin-bottom:8px;opacity:.85;">Variante von <a href="#" onclick="openExDetail('${escJs(o.id)}');return false;" style="font-weight:800;color:inherit;">${esc(o.name)}</a></div>`;
  }
  if(!hits.length&&!head)return '';
  const cards=hits.map(h=>`<div onclick="openExDetail('${escJs(h.ex.id)}')" style="cursor:pointer;display:flex;gap:10px;align-items:center;padding:9px 10px;border:1px solid var(--border);border-radius:10px;margin-bottom:6px;background:var(--surface-2);">
      <div style="flex:1;min-width:0;"><div style="font-size:calc(13px*var(--fs,1));font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(h.ex.name)}</div>
      <div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);">${esc(h.ex.players||'')}${h.ex.players?' Spieler:innen':''}${(h.ex.tags||[]).length?' · '+esc(h.ex.tags.slice(0,2).join(', ')):''}</div></div>
      <div style="font-size:calc(11px*var(--fs,1));font-weight:800;color:var(--text-2);white-space:nowrap;">${h.score} % ähnlich</div></div>`).join('');
  return `<div style="margin-bottom:16px;">
    <div style="font-size:calc(10px*var(--fs,1));font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--text-3);margin-bottom:6px;">Ähnliche Übungen &amp; Varianten</div>${head}${cards}</div>`;
}

// ── Gegenüberstellung (Admin) ──
// actions: [{label, cls, run:()=>…}]
function simCompareView(a,b,score,actions,title){
  const col=(e,other)=>{
    const ot=new Set((other.tags||[]).map(t=>String(t).toUpperCase()));
    const tags=(e.tags||[]).map(t=>`<span style="font-size:calc(10px*var(--fs,1));font-weight:800;padding:2px 8px;border-radius:12px;display:inline-block;margin:2px;${ot.has(String(t).toUpperCase())?'background:rgba(255,255,255,.08);':'background:rgba(245,165,36,.25);'}">${esc(t)}</span>`).join('');
    const img=e.image||e.diagram;
    return `<div style="flex:1;min-width:230px;"><div style="font-weight:800;font-size:calc(14px*var(--fs,1));margin-bottom:4px;">${esc(e.name)}</div>
      <div style="font-size:calc(11px*var(--fs,1));opacity:.65;margin-bottom:6px;">${esc(e.players||'–')} Spieler:innen${e.duration?' · '+esc(e.duration)+' min':''}${e.author?' · '+esc(e.author):''}</div>
      ${img?`<img src="${esc(img)}" style="width:100%;border-radius:8px;border:1px solid var(--border,#2a2f3a);margin-bottom:8px;">`:''}
      <div style="margin-bottom:6px;">${tags||'<span style="opacity:.5;font-size:calc(11px*var(--fs,1));">keine Tags</span>'}</div>
      <div style="font-size:calc(12px*var(--fs,1));line-height:1.55;white-space:pre-wrap;opacity:.9;">${esc(e.desc||'')}</div></div>`;
  };
  const m=_simOverlay(`<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;"><div style="font-weight:800;font-size:calc(16px*var(--fs,1));flex:1;">${esc(title||'Gegenüberstellung')}</div>
      <div style="font-weight:800;color:${_simColor(score)};">${_simPct(score)} ähnlich</div><button type="button" id="simX" style="background:none;border:none;color:inherit;font-size:calc(18px*var(--fs,1));cursor:pointer;">✕</button></div>
    <div style="display:flex;gap:16px;flex-wrap:wrap;">${col(a,b)}${col(b,a)}</div>
    <div id="simActs" style="margin-top:12px;"></div>`,{w:860});
  m.box.querySelector('#simX').onclick=m.close;
  const wrap=m.box.querySelector('#simActs');
  (actions||[]).forEach(ac=>{
    wrap.insertAdjacentHTML('beforeend',_simBtn(ac.label,ac.primary));
    wrap.lastElementChild.onclick=async()=>{ if(ac.confirm&&!confirm(ac.confirm))return; m.close(); await ac.run(); };
  });
  return m;
}

// ── Admin: Prüf-Maske einer Einreichung ──
function simReviewPanel(subId){
  const el=document.getElementById('rvSimilar'); if(!el)return;
  el.innerHTML='';
  const s=submissions.find(x=>x.id===subId); if(!s)return;
  let h='';
  if(s.variantReason) h+=`<div style="font-size:calc(12px*var(--fs,1));padding:9px 11px;border-radius:10px;background:rgba(245,165,36,.12);border:1px solid rgba(245,165,36,.4);margin-bottom:8px;"><strong>Begründung der Person:</strong> ${esc(s.variantReason)}</div>`;
  let hits=[];
  try{ hits=ExSim.findSimilar({...s,id:s.id,desc:s.desc},_simPool(s.sport),{min:ExSim.T_WARN,limit:3,excludeIds:[]}); }catch(err){console.error(err);}
  if(hits.length){
    h+=`<div style="font-size:calc(10px*var(--fs,1));font-weight:800;letter-spacing:1px;text-transform:uppercase;opacity:.6;margin-bottom:6px;">Ähnliche Übungen im Katalog</div>`+hits.map((x,i)=>`<div style="display:flex;gap:10px;align-items:center;padding:9px 10px;border:1px solid var(--border);border-radius:10px;margin-bottom:6px;">
      <div style="min-width:48px;font-weight:800;color:${_simColor(x.score)};">${_simPct(x.score)}</div>
      <div style="flex:1;min-width:0;font-size:calc(13px*var(--fs,1));font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(x.ex.name)}</div>
      <button type="button" class="btn" data-sim="${i}" style="font-size:calc(12px*var(--fs,1));padding:6px 10px;">Gegenüberstellen</button></div>`).join('');
  }
  el.innerHTML=h;
  el.querySelectorAll('[data-sim]').forEach(b=>b.onclick=()=>{
    const x=hits[+b.dataset.sim];
    simCompareView(s,x.ex,x.score,[
      {label:'Als Variante freigeben (mit Verweis auf „'+x.ex.name+'“)',primary:true,run:()=>simApproveAsVariant(s.id,x.ex.id)},
      {label:'Zusammenführen: fehlende Tags ins Original, Einreichung löschen',run:()=>simMerge(s.id,x.ex.id),confirm:'Einreichung löschen und Tags ins Original übernehmen?'},
      {label:'Ablehnen (löschen)',run:()=>{ reviewingId=s.id; return reviewAction('delete'); }}
    ],'Einreichung vs. Katalog');
  });
}
async function simApproveAsVariant(subId,origId){
  reviewingId=subId;
  window._simVariantOf=String(origId);
  await reviewAction('approve');
}
async function simMerge(subId,origId){
  const s=submissions.find(x=>x.id===subId),o=exercises.find(x=>String(x.id)===String(origId));
  if(!s||!o)return;
  const tags=[...new Set([...(o.tags||[]),...(s.tags||[])])];
  if(tags.length>(o.tags||[]).length){
    const {error}=await _supabase.from('exercises').update({tags}).eq('id',o.id);
    if(error){showToast('Zusammenführen fehlgeschlagen','err');return;}
    o.tags=tags;
  }
  reviewingId=subId;
  await reviewAction('delete');
  showToast('Zusammengeführt: Tags ins Original übernommen');
}
// Ähnlichkeit pro Einreichung für die Liste (Merker)
function simBadge(s){
  try{
    const h=ExSim.findSimilar(s,_simPool(s.sport),{min:ExSim.T_DUP,limit:1});
    return h.length?`<span style="font-size:calc(10px*var(--fs,1));font-weight:800;padding:2px 7px;border-radius:10px;background:rgba(229,72,77,.2);color:#ff8a8d;margin-left:6px;">≈ ${h[0].score} % wie „${esc(h[0].ex.name)}“</span>`:'';
  }catch(e){return '';}
}

// ── Admin: einmalige Aufräum-Liste für den bestehenden Katalog ──
function openSimCleanup(){
  const pairs=ExSim.findPairs(_simPool(),ExSim.T_DUP);
  const rows=pairs.map((p,i)=>`<div style="display:flex;gap:10px;align-items:center;padding:9px 10px;border:1px solid var(--border,#2a2f3a);border-radius:10px;margin-bottom:6px;">
    <div style="min-width:48px;font-weight:800;color:${_simColor(p.score)};">${_simPct(p.score)}</div>
    <div style="flex:1;min-width:0;font-size:calc(13px*var(--fs,1));"><div style="font-weight:700;">${esc(p.a.name)}</div><div style="opacity:.8;">${esc(p.b.name)}</div></div>
    <button type="button" data-p="${i}" style="background:none;border:1px solid var(--border,#2a2f3a);color:inherit;border-radius:8px;padding:6px 10px;font-size:calc(12px*var(--fs,1));cursor:pointer;">Gegenüberstellen</button></div>`).join('');
  const m=_simOverlay(`<div style="display:flex;align-items:center;margin-bottom:8px;"><div style="font-weight:800;font-size:calc(16px*var(--fs,1));flex:1;">Ähnliche Übungen im Katalog</div><button type="button" id="simX" style="background:none;border:none;color:inherit;font-size:calc(18px*var(--fs,1));cursor:pointer;">✕</button></div>
    <div style="font-size:calc(12px*var(--fs,1));opacity:.7;margin-bottom:10px;">Paare ab ${ExSim.T_DUP} % Ähnlichkeit (gleiche Sportart und Abschnitt).</div>${rows||'<div style="opacity:.7;font-size:calc(13px*var(--fs,1));">Keine Doppelungen gefunden.</div>'}`,{w:560});
  m.box.querySelector('#simX').onclick=m.close;
  m.box.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{
    const p=pairs[+b.dataset.p];
    m.close();
    const del=(x)=>async()=>{
      const {error}=await _supabase.from('exercises').delete().eq('id',x.id);
      if(error){showToast('Löschen fehlgeschlagen','err');return;}
      exercises=exercises.filter(e=>String(e.id)!==String(x.id)); showToast('Gelöscht: '+x.name); renderSection(); openSimCleanup();
    };
    const variant=(x,o)=>async()=>{
      const {error}=await _supabase.from('exercises').update({similar_to:String(o.id)}).eq('id',x.id);
      if(error){showToast('Dafür fehlt die Datenbank-Spalte similar_to (SQL ausführen)','err');return;}
      x.similarTo=String(o.id); showToast('Als Variante markiert'); openSimCleanup();
    };
    simCompareView(p.a,p.b,p.score,[
      {label:'„'+p.b.name+'“ als Variante von „'+p.a.name+'“ markieren',primary:true,run:variant(p.b,p.a)},
      {label:'„'+p.a.name+'“ als Variante von „'+p.b.name+'“ markieren',run:variant(p.a,p.b)},
      {label:'Links löschen („'+p.a.name+'“)',run:del(p.a),confirm:'Wirklich löschen?'},
      {label:'Rechts löschen („'+p.b.name+'“)',run:del(p.b),confirm:'Wirklich löschen?'}
    ],'Doppelung prüfen');
  });
}
