// ══════════════════════════════════════════════════════════════════
// MODUL: ÜBUNGSKATALOG (HANDBOOK)
// ══════════════════════════════════════════════════════════════════
// Enthält: Katalog-Ansicht rendern, Übungen filtern/suchen nach Tag,
// Übungs-Detailansicht, Material-Baukasten, Übung anlegen/bearbeiten/
// löschen (Admin), Materialfeld-Builder.
// ══════════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════
// BEWERTUNGSSYSTEM
// ══════════════════════════════════════════════════════
// ratings: { [exerciseId]: { sum, count, userRating } }
let _ratings = {};

async function loadRatings(){
  if(!_supabase) return;
  const {data} = await _supabase.from('ratings').select('exercise_id,stars,user_id');
  if(!data) return;
  _ratings = {};
  data.forEach(r=>{
    if(!_ratings[r.exercise_id]) _ratings[r.exercise_id]={sum:0,count:0,userRating:0};
    _ratings[r.exercise_id].sum += r.stars;
    _ratings[r.exercise_id].count += 1;
    if(currentUser && r.user_id===currentUser.id) _ratings[r.exercise_id].userRating=r.stars;
  });
}

async function rateExercise(exId, stars, event){
  if(event) event.stopPropagation();
  if(!currentUser){showToast('Bitte anmelden um zu bewerten','err');return;}
  const {error}=await _supabase.from('ratings').upsert(
    {exercise_id:exId, user_id:currentUser.id, stars},
    {onConflict:'exercise_id,user_id'}
  );
  if(error){showToast('Fehler beim Speichern','err');return;}
  await loadRatings();
  renderSection();
  // Update detail modal if open
  const det=document.getElementById('exDetailBody');
  if(det) _updateDetailRating(exId);
}

function _ratingHTML(exId, inModal=false){
  const r=_ratings[exId]||{sum:0,count:0,userRating:0};
  const avg = r.count>=5 ? (r.sum/r.count) : null;
  const userR = r.userRating;
  const size = inModal ? '20px' : '14px';
  const stars = [1,2,3,4,5].map(i=>`
    <span class="star-btn" data-star="${i}" onclick="rateExercise('${escJs(exId)}',${i},event)"
      style="font-size:${size};cursor:pointer;color:${i<=(userR||Math.round(avg||0))?'#f59e0b':'var(--text-3)'};"
      onmouseenter="this.parentElement.querySelectorAll('.star-btn').forEach((s,j)=>s.style.color=j<${i}?'#fbbf24':'var(--text-3)')"
      onmouseleave="_resetStars('${escJs(exId)}',this.parentElement)">★</span>`).join('');
  const countLabel = r.count>=5
    ? `<span style="font-size:calc(10px*var(--fs,1));color:var(--text-3);margin-left:4px;">${avg.toFixed(1)} (${r.count})</span>`
    : r.count>0
      ? `<span style="font-size:calc(10px*var(--fs,1));color:var(--text-3);margin-left:4px;">(${r.count}/5 Bewertungen)</span>`
      : '';
  return`<div class="rating-row" onclick="event.stopPropagation()" style="display:flex;align-items:center;gap:2px;margin-top:4px;">${stars}${countLabel}</div>`;
}

function _resetStars(exId, container){
  const r=_ratings[exId]||{sum:0,count:0,userRating:0};
  const avg=r.count>=5?(r.sum/r.count):null;
  const active=r.userRating||Math.round(avg||0);
  container.querySelectorAll('.star-btn').forEach((s,i)=>s.style.color=i<active?'#f59e0b':'var(--text-3)');
}

function _updateDetailRating(exId){
  const wrap=document.getElementById(`detail-rating-${exId}`);
  if(wrap) wrap.outerHTML=_ratingHTML(exId,true);
}

// ── Top-5 + Random-5 ordering ────────────────────────
function _applyRatingOrder(arr){
  if(arr.length<=10) return arr;
  const qualified=arr.filter(e=>(_ratings[e.id]?.count||0)>=5);
  const top5=[...qualified].sort((a,b)=>{
    const ra=_ratings[a.id], rb=_ratings[b.id];
    return (rb.sum/rb.count)-(ra.sum/ra.count);
  }).slice(0,5);
  const top5ids=new Set(top5.map(e=>e.id));
  const rest=arr.filter(e=>!top5ids.has(e.id));
  // Fisher-Yates shuffle for random 5
  const shuffled=[...rest];
  for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
  const rand5=shuffled.slice(0,5);
  const rand5ids=new Set(rand5.map(e=>e.id));
  const remaining=rest.filter(e=>!rand5ids.has(e.id));
  return[...top5,...rand5,...remaining];
}

// 'expanded' | 'collapsed'
let _catalogView = localStorage.getItem('catalogView') || 'expanded';
function setCatalogView(v){ _catalogView=v; localStorage.setItem('catalogView',v); renderSection(); }

function renderStbar(){
  if(!sectionVisible(activeSec))activeSec=_firstVisibleSec();
  document.querySelectorAll('option[value="5"]').forEach(o=>{{o.hidden=!hasAdvanced();o.disabled=!hasAdvanced();}});
  document.getElementById('stbar').innerHTML=SECS.map((s,i)=>!sectionVisible(i)?'':`
    <button class="st ${i===activeSec?'active':''}" data-sec="${i}" style="--sc:${s.color}" onclick="switchSec(${i})">
      <span class="sn">${_secNum(i)}</span>${s.name}
    </button>`).join('');
}
// Persistent cart target duration (minutes, 0 = not set)
let _cartTargetMin = 0;
// Parallel item ids (set of exId strings)
let _cartParallel = new Set();

function setCartTarget(val){
  _cartTargetMin = Math.max(0, parseInt(val)||0);
  updatePlanCart();
}
function toggleCartParallel(exId){
  if(_cartParallel.has(exId)) _cartParallel.delete(exId);
  else _cartParallel.add(exId);
  updatePlanCart();
}

function renderPlanCart(){
  if(isGuest())return '';
  const allItems = currentPlan.lanes.flat();
  const secNames = SECS.map(s=>s.name);
  const secColors = SECS.map(s=>s.color);

  if(!allItems.length){
    return`<div class="plan-cart">
      <div class="plan-cart-title">🛒 Trainingsplan</div>
      <div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);padding:12px 0;text-align:center;font-style:italic;">Noch keine Übungen im Plan.<br>Klicke „+ Plan" auf einer Übung.</div>
    </div>`;
  }

  const _li=raw=>typeof raw==='string'?{id:raw}:raw;

  // Build per-section summary
  const sections = currentPlan.lanes.map((lane, si)=>{
    const exs = lane.map(raw=>{
      const it=_li(raw);const e=exercises.find(x=>x.id===it.id);
      return e?{...e,players:it.players??e.players,duration:it.duration??e.duration,difficulty:it.difficulty??e.difficulty}:null;
    }).filter(Boolean);
    const totalMin = exs.reduce((a,e)=>a+(parseInt(e.duration)||0),0);
    return {si, exs, totalMin, name:secNames[si], color:secColors[si]};
  }).filter(s=>s.exs.length>0);

  // Count only non-parallel items for total
  const totalMin = sections.reduce((a,s)=>a+s.exs.reduce((b,e)=>b+(_cartParallel.has(e.id)?0:parseInt(e.duration)||0),0),0);
  const parallelMin = sections.reduce((a,s)=>a+s.exs.reduce((b,e)=>b+(_cartParallel.has(e.id)?parseInt(e.duration)||0:0),0),0);

  const over = _cartTargetMin>0 && totalMin>_cartTargetMin;
  const overBy = over ? totalMin-_cartTargetMin : 0;

  // Intensity distribution (non-parallel only)
  const intens = {Leicht:0, Mittel:0, Schwer:0};
  allItems.forEach(raw=>{ const it=_li(raw); const e=exercises.find(x=>x.id===it.id); if(e&&!_cartParallel.has(it.id||it)){const diff=it.difficulty??e.difficulty;const dur=parseInt(it.duration??e.duration)||0;if(diff)intens[diff]=(intens[diff]||0)+dur;} });
  const intensColors = {Leicht:'#1a7f4b', Mittel:'#e65100', Schwer:'#880e4f'};

  const intensBars = Object.entries(intens).filter(([,m])=>m>0).map(([label,min])=>{
    const pct = totalMin>0 ? Math.round(min/totalMin*100) : 0;
    return`<div style="margin-bottom:6px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">
        <span style="font-size:calc(10px*var(--fs,1));font-weight:700;color:var(--text-2);">${esc(label)}</span>
        <span style="font-size:calc(10px*var(--fs,1));color:var(--text-3);">${min} min · ${pct}%</span>
      </div>
      <div style="height:6px;background:var(--border);border-radius:3px;overflow:hidden;">
        <div style="height:100%;width:${pct}%;background:${intensColors[label]};border-radius:3px;transition:width .3s;"></div>
      </div>
    </div>`;
  }).join('');

  const sectionList = sections.map(s=>`
    <div style="margin-bottom:8px;">
      <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
        <div style="width:8px;height:8px;border-radius:50%;background:${s.color};flex-shrink:0;"></div>
        <span style="font-size:calc(10px*var(--fs,1));font-weight:800;color:var(--text-1);text-transform:uppercase;letter-spacing:.5px;">${s.name}</span>
        <span style="margin-left:auto;font-size:calc(10px*var(--fs,1));color:var(--text-3);">${s.totalMin>0?s.totalMin+' min':s.exs.length+' Übg.'}</span>
      </div>
      ${s.exs.map(e=>{
        const isPar=_cartParallel.has(e.id);
        return`<div style="display:flex;align-items:center;gap:5px;padding:4px 6px;border-radius:6px;background:var(--surface-2);margin-bottom:3px;${isPar?'border-left:3px solid #555;':'border-left:3px solid transparent;'}">
          <span style="font-size:calc(10px*var(--fs,1));color:${isPar?'var(--text-3)':'var(--text-1)'};flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(e.name)}</span>
          ${e.duration?`<span style="font-size:calc(9px*var(--fs,1));color:var(--text-3);white-space:nowrap;">${isPar?'(∥) ':'' }${esc(e.duration)}min</span>`:''}
          <button onclick="toggleCartParallel('${escJs(e.id)}')" title="${isPar?'Parallel aufheben':'Als parallel markieren (zählt nicht zur Gesamtzeit)'}" style="background:${isPar?'rgba(100,100,100,.2)':'none'};border:none;cursor:pointer;color:${isPar?'#aaa':'var(--text-3)'};font-size:calc(9px*var(--fs,1));padding:1px 3px;border-radius:3px;flex-shrink:0;font-weight:900;line-height:1;">∥</button>
          <button onclick="removePlanItem('${escJs(e.id)}')" style="background:none;border:none;cursor:pointer;color:var(--text-3);font-size:calc(10px*var(--fs,1));padding:0;flex-shrink:0;">✕</button>
        </div>`;
      }).join('')}
    </div>`).join('');

  const targetRow=`<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;padding:7px 10px;border-radius:8px;background:var(--surface-2);border:1px solid var(--border);">
    <span style="font-size:calc(10px*var(--fs,1));font-weight:800;letter-spacing:.5px;text-transform:uppercase;color:var(--text-2);white-space:nowrap;">⏳ Zieldauer</span>
    <input id="cartTargetInput" type="number" min="0" max="300" value="${_cartTargetMin||''}" placeholder="z. B. 90"
      onchange="setCartTarget(this.value)"
      style="flex:1;min-width:0;padding:5px 8px;border-radius:6px;border:1px solid var(--border);background:var(--card);color:var(--text-1);font-size:calc(13px*var(--fs,1));font-weight:700;outline:none;text-align:center;-moz-appearance:textfield;">
    <span style="font-size:calc(10px*var(--fs,1));font-weight:700;color:var(--text-3);">min</span>
  </div>`;

  const overWarn = over ? `<div style="display:flex;align-items:center;gap:5px;padding:5px 8px;border-radius:6px;background:#ffebee;border:1px solid #ef9a9a;margin-bottom:8px;">
    <span style="font-size:calc(13px*var(--fs,1));">⚠️</span>
    <span style="font-size:calc(10px*var(--fs,1));font-weight:700;color:#c62828;">+${overBy} min über Zieldauer</span>
  </div>` : '';

  const totalColor = over ? '#c62828' : 'var(--text-1)';
  const totalBg = over ? 'rgba(198,40,40,.07)' : 'transparent';

  return`<div class="plan-cart" style="${over?'border-color:#ef9a9a;':''}">
    <div class="plan-cart-title" style="color:${totalColor};">🛒 Trainingsplan
      <span style="font-size:calc(11px*var(--fs,1));font-weight:600;color:${over?'#c62828':'var(--text-3)'};">
        (${allItems.length} Übungen${totalMin>0?' · '+totalMin+' min':''}${parallelMin>0?' +'+parallelMin+' min parallel':''})
      </span>
    </div>
    ${targetRow}
    ${overWarn}
    <div style="margin-bottom:12px;${over?'background:'+totalBg+';border-radius:6px;padding:4px;':''}">${sectionList}</div>
    <div style="border-top:1px solid var(--border);padding-top:10px;margin-top:4px;">
      <div style="font-size:calc(9px*var(--fs,1));font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--text-3);margin-bottom:8px;">Belastungsverteilung</div>
      ${totalMin>0?intensBars:`<div style="font-size:calc(10px*var(--fs,1));color:var(--text-3);">Keine Zeitangaben vorhanden</div>`}
    </div>
    <button onclick="goPage('planner')" style="width:100%;margin-top:12px;padding:9px;background:var(--accent);color:#fff;border:none;border-radius:8px;font-family:'Barlow Condensed',sans-serif;font-size:calc(12px*var(--fs,1));font-weight:900;letter-spacing:.5px;text-transform:uppercase;cursor:pointer;">Zum Trainingsplan →</button>
  </div>`;
}

function updatePlanCart(){
  const el=document.getElementById('planCartSidebar');
  if(el) el.innerHTML=renderPlanCart();
}

function removePlanItem(exId){
  const _li=raw=>typeof raw==='string'?{id:raw}:raw;
  currentPlan.lanes=currentPlan.lanes.map(lane=>lane.filter(raw=>_li(raw).id!==exId));
  updatePlanCart();
  renderPlanner();
}

// ── Exercise detail view ──────────────────────────────
function openExDetail(id){
  const e=exercises.find(x=>x.id===id); if(!e)return;
  const s=SECS[e.section]||SECS[0];
  const dc=e.difficulty==='Leicht'?'#1a7f4b':e.difficulty==='Mittel'?'#e65100':'#880e4f';
  const diffLbl=e.difficulty==='Schwer'?'Hoch':e.difficulty;
  const tags=(e.tags||[]).map(t=>`<span style="font-size:calc(11px*var(--fs,1));font-weight:800;padding:3px 10px;border-radius:20px;${tagStyle(t)};display:inline-block;margin:2px;">${esc(t)}</span>`).join('');
  const matPills=(e.material||'').split(',').filter(Boolean).map(m=>`<span style="font-size:calc(11px*var(--fs,1));padding:3px 10px;border-radius:6px;background:var(--surface-2);border:1px solid var(--border);display:inline-block;margin:2px;">${esc(m.trim())}</span>`).join('');

  document.getElementById('exDetailBody').innerHTML=`
    <div style="background:linear-gradient(135deg,${s.color}e0,${s.color});padding:16px 20px;margin:-20px -20px 20px;border-radius:8px 8px 0 0;">
      <div style="font-size:calc(10px*var(--fs,1));font-weight:800;letter-spacing:1px;text-transform:uppercase;color:rgba(255,255,255,.7);margin-bottom:4px;">${s.name}</div>
      <div style="font-family:'Barlow Condensed',sans-serif;font-size:calc(24px*var(--fs,1));font-weight:900;color:#fff;letter-spacing:.5px;">${esc(e.name)}</div>
      ${e.author?`<div style="font-size:calc(10px*var(--fs,1));color:rgba(255,255,255,.6);margin-top:4px;font-style:italic;">erstellt von ${esc(e.author)}</div>`:''}
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px;">
      ${e.players?`<span style="display:flex;align-items:center;gap:4px;font-size:calc(12px*var(--fs,1));font-weight:700;padding:5px 10px;border-radius:8px;background:#e8f5e9;color:#1a7f4b;">👥 ${esc(e.players)} Spieler:innen</span>`:''}
      ${e.duration?`<span style="display:flex;align-items:center;gap:4px;font-size:calc(12px*var(--fs,1));font-weight:700;padding:5px 10px;border-radius:8px;background:#e8f0fe;color:#1a56c4;">⏱ ${esc(e.duration)} min</span>`:''}
      ${e.ageGroups&&e.ageGroups.length?`<span style="display:flex;align-items:center;gap:4px;font-size:calc(12px*var(--fs,1));font-weight:700;padding:5px 10px;border-radius:8px;background:#e6f4ea;color:#1b6b3a;">${esc(ageLabel(e.ageGroups,e.sport))}</span>`:''}
      ${e.difficulty?`<span style="display:flex;align-items:center;gap:4px;font-size:calc(12px*var(--fs,1));font-weight:700;padding:5px 10px;border-radius:8px;background:${dc}20;color:${dc};">◉ ${esc(diffLbl)}</span>`:''}
    </div>
    ${e.image?`<div style="margin-bottom:16px;border-radius:10px;overflow:hidden;border:1px solid var(--border);cursor:zoom-in;" onclick="openImgLightbox('${escJs(e.image)}')"><img src="${esc(e.image)}" style="width:100%;display:block;max-height:320px;object-fit:cover;"></div>`:''}
    ${e.desc?`<div style="margin-bottom:16px;">
      <div style="font-size:calc(10px*var(--fs,1));font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--text-3);margin-bottom:6px;">Beschreibung</div>
      <div style="font-size:calc(13px*var(--fs,1));color:var(--text-1);line-height:1.7;white-space:pre-wrap;">${esc(e.desc)}</div>
    </div>`:''}
    ${e.material?`<div style="margin-bottom:16px;">
      <div style="font-size:calc(10px*var(--fs,1));font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--text-3);margin-bottom:6px;">Material</div>
      <div>${matPills}</div>
    </div>`:''}
    ${tags?`<div style="margin-bottom:16px;">
      <div style="font-size:calc(10px*var(--fs,1));font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--text-3);margin-bottom:6px;">Tags</div>
      <div>${tags}</div>
    </div>`:''}
    ${typeof simRelatedHTML==='function'?simRelatedHTML(e):''}
    <div id="detail-rating-${esc(e.id)}" style="margin-bottom:16px;">${_ratingHTML(e.id,true)}</div>
    <div style="display:flex;gap:8px;padding-top:12px;border-top:1px solid var(--border);">
      <button onclick="addToPlanOrPick('${escJs(e.id)}',${e.section},true)" style="flex:1;padding:12px;background:${s.color};color:#fff;border:none;border-radius:9px;font-family:'Barlow Condensed',sans-serif;font-size:calc(13px*var(--fs,1));font-weight:900;letter-spacing:.5px;text-transform:uppercase;cursor:pointer;">+ Zum Plan hinzufügen</button>
      <button onclick="copyExToSubmit('${escJs(e.id)}')" title="Kopieren und erweitern" style="padding:12px 14px;border:1px solid var(--border);background:none;border-radius:9px;font-size:calc(13px*var(--fs,1));font-weight:700;cursor:pointer;color:var(--text-2);">📋 Kopieren</button>
      ${IS_ADMIN?`<button onclick="closeMod('exDetailMod');openCatalogFieldEdit('${escJs(e.id)}')" title="Felddiagramm bearbeiten" style="padding:12px 14px;border:1px solid var(--border);background:none;border-radius:9px;font-size:calc(15px*var(--fs,1));cursor:pointer;color:var(--text-2);">🎨</button><button onclick="closeMod('exDetailMod');openCopyToSport('${escJs(e.id)}')" title="In andere Sportart kopieren" style="padding:12px 14px;border:1px solid var(--border);background:none;border-radius:9px;font-size:calc(13px*var(--fs,1));cursor:pointer;color:var(--text-2);">🔀</button><button onclick="closeMod('exDetailMod');editEx('${escJs(e.id)}')" title="Übung bearbeiten" style="padding:12px 14px;border:1px solid var(--border);background:none;border-radius:9px;font-size:calc(13px*var(--fs,1));cursor:pointer;color:var(--text-2);">✏️</button>`:''}
    </div>`;
  openMod('exDetailMod');
}

// Karten über dem Limit der Stufe: unscharfe Platzhalter ohne echte Inhalte (Klick führt zu Anmeldung bzw. Angebote)
function _tierLockedCount(sec){
  _normVbSections();
  const lim=exLimitPerSec(sec);if(lim===Infinity)return 0;
  const s=_curSportId();
  const total=exercises.filter(e=>(e.sport||'fussball')===s&&e.section===sec&&(e.status==='approved'||!e.status)&&!_ownEx(e)).length;
  return Math.max(total-lim,0);
}
function _lockedCardsHTML(sec,noFilter){
  if(!noFilter)return '';
  const n=Math.min(_tierLockedCount(sec),9),guest=isGuest();
  const act=guest?"showLoginRequired('Alle Übungen')":"goPage('angebote')";
  let h='';
  for(let i=0;i<n;i++)h+=`<div class="card card-locked" aria-hidden="true" onclick="${act}"><div class="cimg"><div class="cimg-field"><div class="cimg-field-lines"></div></div></div><div class="cbody"><div class="cname">Übung gesperrt</div><div class="cdesc">${guest?'Melde dich an, um diese Übung zu sehen und alle Funktionen zu nutzen.':'Mit einer höheren Stufe siehst du mehr Übungen.'}</div></div></div>`;
  return h;
}
function _tierNoteHTML(sec){
  if(!_tierLockedCount(sec))return '';
  const lim=exLimitPerSec(sec),guest=isGuest(),name=TIER_NAMES[currentTier()];
  if(sec===SEC_SONDER&&lim===0)return `<div class="guest-note" style="margin-bottom:12px;padding:12px 14px;border:1px solid var(--border);border-radius:10px;font-size:calc(13px*var(--fs,1));line-height:1.5;color:var(--text-2);"><strong style="color:var(--text-1);">Sondertraining gibt es ab der Stufe Advanced.</strong> ${guest?'<a href="#" onclick="openLoginMod();return false;" style="font-weight:800;color:inherit;">Anmelden</a> · ':''}<a href="#" onclick="goPage('angebote');return false;" style="font-weight:800;color:inherit;">Angebote</a></div>`;
  const head=guest?`Du siehst ${lim} ${lim===1?'Übung':'Übungen'} pro Abschnitt.`:`Mit ${name} siehst du ${lim} Übungen pro Abschnitt, eigene Übungen immer zusätzlich.`;
  const tail=guest?'Melde dich kostenlos an, um mehr Übungen und alle Funktionen zu nutzen. <a href="#" onclick="openLoginMod();return false;" style="font-weight:800;color:inherit;">Anmelden</a> · ':'Mehr Übungen gibt es mit einer höheren Stufe. ';
  return `<div class="guest-note" style="margin-bottom:12px;padding:12px 14px;border:1px solid var(--border);border-radius:10px;font-size:calc(13px*var(--fs,1));line-height:1.5;color:var(--text-2);"><strong style="color:var(--text-1);">${head}</strong> ${tail}<a href="#" onclick="goPage('angebote');return false;" style="font-weight:800;color:inherit;">Angebote</a></div>`;
}
function switchSec(idx){if(!sectionVisible(idx))idx=_firstVisibleSec();activeSec=idx;selectedTags=[];activeCluster=null;clusterFilterTags=[];TAG_CLUSTERS=SECTION_CLUSTERS[idx]||SECTION_CLUSTERS[0];document.querySelectorAll('.st[data-sec]').forEach(b=>b.classList.toggle('active',+b.dataset.sec===idx));renderSection();}

function openDescMod(si){
  descIdx=si;
  document.getElementById('descModTit').textContent='Beschreibung – '+SECS[si].name;
  document.getElementById('descTa').value=sectionDescs[si]||'';
  openMod('descMod');
}
function saveDesc(){
  if(descIdx==null)return;
  sectionDescs[descIdx]=document.getElementById('descTa').value.trim();
  closeMod('descMod');
  save();
  renderSection();
}

function renderSection(){
  _normVbSections();
  if(!sectionVisible(activeSec))activeSec=_firstVisibleSec();
  const s=SECS[activeSec];const col=s.color;

  const sEx=sportExercises().filter(e=>e.section===activeSec&&e.status!=='pending'&&e.status!=='review');
  const q=(document.getElementById(`ss${activeSec}`)||{value:''}).value||'';

  // ── FILTER: cluster (OR) + individual tags (AND) + text ──
  const filtered=sEx.filter(e=>{
    const exTags=TagCanon.normList(e.tags); // auch ältere Schreibweisen aus dem Offline-Cache gelten
    const tm=!q||[e.name,e.desc||'',...exTags].join(' ').toLowerCase().includes(q.toLowerCase());
    // cluster filter: OR — exercise must have AT LEAST ONE tag from cluster
    const cf=clusterFilterTags.length===0||clusterFilterTags.some(t=>exTags.includes(t.toUpperCase()));
    // individual tag filter: AND — exercise must have ALL selected tags
    const tg=selectedTags.length===0||selectedTags.every(t=>exTags.includes(t.toUpperCase()));
    const ag=!ageFilter||!(e.ageGroups&&e.ageGroups.length)||e.ageGroups.includes(ageFilter);
    return tm&&cf&&tg&&ag;
  });

  // ── BUILD CLUSTER LEGEND from tags that actually exist on exercises in this section ──
  const allTagsInSec=new Set();
  sEx.forEach(e=>(e.tags||[]).forEach(t=>allTagsInSec.add(t.toUpperCase())));
  if(_curSportId()==='fussball') (sectionCustomTags[activeSec]||[]).forEach(t=>allTagsInSec.add(t.toUpperCase())); // alte, nur für Fußball angelegte Zusatz-Tags nicht in andere Sportarten übertragen

  const clusterCounts={};
  sEx.forEach(e=>{const seen=new Set();(e.tags||[]).forEach(t=>{const cl=getCluster(t.toUpperCase(),activeSec).name;if(!seen.has(cl)){seen.add(cl);clusterCounts[cl]=(clusterCounts[cl]||0)+1;}});});

  const clusterLegend=Object.entries(clusterCounts).filter(([,c])=>c>0).map(([name])=>{
    const cl=(SECTION_CLUSTERS[activeSec]||SECTION_CLUSTERS[0])[name]||(SECTION_CLUSTERS[activeSec]||SECTION_CLUSTERS[0])['SONSTIGE'];
    const isAct=activeCluster===name;
    return`<span class="cpill ${isAct?'act':''}" style="background:${cl.bg};color:${cl.color};" onclick="toggleCluster('${escJs(name)}')">
      <span class="cd"></span>${esc(name)}<span class="cnt">(${clusterCounts[name]})</span>
    </span>`;
  }).join('');

  const desc=sectionDescs[activeSec]||'';
  // Filterleiste: nie mehr als 10 Tags, angepasst an Kategorie, Suche, Alter und schon gewählte Tags
  const _clU=clusterFilterTags.map(t=>t.toUpperCase());
  const _pool=filtered.map(e=>(e.tags||[]).map(t=>t.toUpperCase()).filter(t=>!_clU.length||_clU.includes(t)));
  const allTags=TagCanon.barTags(_pool,selectedTags,q,10);

  document.getElementById('scontent').innerHTML=`
  <div style="--sc:${col}">
    <div class="hero" style="background:linear-gradient(135deg,${col}f0,${col})">
      <div class="hero-in">
        <div class="hero-num">${_secNum(activeSec)}</div>
        <div class="hero-body">
          <div class="hero-lbl">${i18nText("cat.section","Abschnitt")} ${_secNum(activeSec)}</div>
          <div class="hero-title">${s.name}</div>
          <div class="hero-desc" id="heroDesc">${desc?esc(desc):`<em style="opacity:.45">${esc(i18nText("cat.no_text","Noch kein Text. Admin:innen können diesen über „Bearbeiten“ hinzufügen."))}</em>`}</div>
          <button class="hero-tog" id="heroTog" onclick="toggleDesc()" style="display:none;">${i18nText("cat.more","▼ Mehr")}</button>
        </div>
        <button class="hero-edit-btn" onclick="openDescMod(${activeSec})">${i18nText("cat.edit","✏️ Bearbeiten")}</button>
      </div>
    </div>
    <div class="inner" style="padding-top:0;">
      ${clusterLegend?`<div class="cleg">
        <span class="cleg-t">Kategorien:</span>
        ${clusterLegend}
        ${activeCluster?`<span onclick="toggleCluster(null)" style="font-size:calc(10px*var(--fs,1));font-weight:700;color:var(--gm);cursor:pointer;margin-left:2px;">✕ Alle</span>`:''}
      </div>`:''}
      <div id="catalogLayout" class="catalog-layout">
        <div>
          <div class="fbar">
            <div class="ftop">
              <input class="fin" id="ss${activeSec}" type="text" placeholder="${esc(i18nText("cat.search_in","In {s} suchen…").replace("{s}",s.name))}" value="${esc(q)}" oninput="renderSection()">
              <button class="gbtn" onclick="selectedTags=[];activeCluster=null;clusterFilterTags=[];ageFilter=null;renderSection()">✕ Reset</button>
              <div class="view-toggle">
                <button class="view-toggle-btn ${_catalogView==='expanded'?'active':''}" onclick="setCatalogView('expanded')" title="Ausgeklappt">☰☰</button>
                <button class="view-toggle-btn ${_catalogView==='collapsed'?'active':''}" onclick="setCatalogView('collapsed')" title="Eingeklappt">≡</button>
              </div>
              ${IS_ADMIN?`<button class="gbtn" onclick="openTagCats()" title="Tags einer Kategorie zuordnen">🏷 Kategorien</button><button class="gbtn" onclick="openNewEx(${activeSec})">+ Übung</button>`:''}
            </div>
          </div>
          <div class="tag-bar" style="margin-bottom:6px;">
            <span class="tlbl">Altersstufe:</span>
            ${ageFilterHTML()}
          </div>
          <div class="tag-bar">
            <span class="tlbl">Tags:</span>
            ${allTags.map(t=>{const sel=selectedTags.map(x=>x.toUpperCase()).includes(t.toUpperCase());
              return`<span class="tchip ${sel?'sel':''}" style="${tagStyle(t,sel)}" onclick="toggleTag('${escJs(t)}')">${esc(t)}</span>`;
            }).join('')}
            ${!allTags.length?'<span style="font-size:calc(10px*var(--fs,1));color:var(--gm);">Noch keine Tags</span>':''}
          </div>
          ${_tierNoteHTML(activeSec)}
          <div style="font-size:calc(9px*var(--fs,1));font-weight:800;letter-spacing:2px;text-transform:uppercase;color:var(--gm);margin-bottom:11px;">${filtered.length} von ${sEx.length} Übungen</div>
          <div class="exgrid${_catalogView==='collapsed'?' collapsed':''}">
            ${filtered.length===0
              ?(sEx.length===0&&_curSportId()!=='fussball'
                ?`<div class="empty-grid"><div class="ei">${window.currentSport&&window.currentSport.icon?`<img src="${window.currentSport.icon}" style="width:48px;opacity:.4;">`:'🏗️'}</div><h3>Noch keine Inhalte</h3><p>Für <strong>${window.currentSport?window.currentSport.label:''}</strong> werden hier bald Übungen verfügbar sein.</p></div>`
                :`<div class="empty-grid"><div class="ei">${window.currentSport&&window.currentSport.icon?`<img src="${window.currentSport.icon}" style="width:48px;opacity:.4;">`:'⚽'}</div><h3>Keine Übungen gefunden</h3><p>${IS_ADMIN?'Über „+ Übung" hinzufügen.':'Filter anpassen.'}</p></div>`)
              :_applyRatingOrder(filtered).map(e=>cardHTML(e,col)).join('')
            }${(isGuest()||activeSec===SEC_SONDER)?_lockedCardsHTML(activeSec,filtered.length===sEx.length):''}
            ${''            }
          </div>
        </div>
        <div id="planCartSidebar" style="position:sticky;top:calc(var(--header-h) + var(--nav-h) + 52px);">
          ${renderPlanCart()}
        </div>
      </div>
    </div>
  </div>`;

  document.querySelectorAll('.card[data-id]').forEach(c=>{
    c.setAttribute('draggable','true');
    c.addEventListener('dragstart',e=>{dragItem={exerciseId:c.dataset.id};c.classList.add('dragging');e.dataTransfer.effectAllowed='copy';});
    c.addEventListener('dragend',()=>c.classList.remove('dragging'));
  });
  requestAnimationFrame(()=>{ checkHeroDesc(); document.fonts.ready.then(checkHeroDesc); });
  save();
}

function checkHeroDesc(){
  const d=document.getElementById('heroDesc');
  const btn=document.getElementById('heroTog');
  if(!d||!btn) return;
  // Temporarily remove collapse to measure true height
  d.classList.remove('collapsed','expanded');
  d.style.maxHeight='';
  const fullH=d.scrollHeight;
  if(fullH>66){
    d.classList.add('collapsed');
    btn.style.display='inline-flex';
  } else {
    btn.style.display='none';
  }
}

function toggleDesc(){
  const d=document.getElementById('heroDesc');const t=document.getElementById('heroTog');
  if(!d||!t)return;
  const exp=d.classList.contains('expanded');
  d.classList.toggle('collapsed',exp);d.classList.toggle('expanded',!exp);
  t.textContent=exp?i18nText('cat.more','▼ Mehr'):'▲ '+(({en:'Less',es:'Menos',fr:'Moins',tr:'Daha az'})[currentLang]||'Weniger');
}

// ── CLUSTER TOGGLE — filter by tags that exist on exercises ──
function toggleCluster(name){
  if(activeCluster===name){activeCluster=null;clusterFilterTags=[];}
  else{
    activeCluster=name;
    // Tags der Kategorie: gespeicherte Admin-Zuordnung zuerst, sonst Standardlisten (getCluster)
    clusterFilterTags=name?getSecTags(activeSec).filter(t=>getCluster(t,activeSec).name===name):[];
  }
  renderSection();
}

function getSecTags(idx){
  const s=new Set();
  sportExercises().filter(e=>e.section===idx).forEach(e=>(e.tags||[]).forEach(t=>s.add(t.toUpperCase())));
  if(_curSportId()==='fussball') (sectionCustomTags[idx]||[]).forEach(t=>s.add(t.toUpperCase()));
  return[...s].sort();
}
function toggleTag(tag){
  const tu=tag.toUpperCase();
  const existing=selectedTags.map(t=>t.toUpperCase());
  if(existing.includes(tu)){selectedTags=selectedTags.filter(t=>t.toUpperCase()!==tu);}
  else{selectedTags=[...selectedTags,tu];}
  activeCluster=null;clusterFilterTags=[];renderSection();
}
function filterByTag(tag){if(!selectedTags.map(t=>t.toUpperCase()).includes(tag.toUpperCase()))selectedTags=[...selectedTags,tag.toUpperCase()];renderSection();}

function cardHTML(e,col){
  const dc=e.difficulty==='Leicht'?'dl':e.difficulty==='Mittel'?'dm':e.difficulty==='Schwer'?'ds':'';
  const diffLabel=e.difficulty==='Schwer'?'Hoch':e.difficulty;
  const mats=e.material?e.material.split(',').map(m=>`<span class="matpill">${esc(m.trim())}</span>`).join(''):'';
  const tags=(e.tags||[]).map(t=>`<span class="ctag" style="${tagStyle(t)}" onclick="event.stopPropagation();filterByTag('${escJs(t)}')">${esc(t)}</span>`).join('');
  const authorLine = e.author ? `<div class="card-author">erstellt von ${esc(e.author)}</div>` : '';
  const imgHtml = e.image
    ? `<img src="${esc(e.image)}" alt="${esc(e.name)}">`
    : `<div class="cimg-field"><div class="cimg-field-lines"></div><div class="cimg-ico">${_ballIcon()}</div></div>`;

  if(_catalogView==='collapsed'){
    return`<div class="card card-collapsed" data-id="${esc(e.id)}" onclick="openExDetail('${escJs(e.id)}')">
      <div class="cbody">
        <div class="cname">${esc(e.name)}</div>
        ${_ratingHTML(e.id)}
      </div>
      <button class="card-collapsed-add" onclick="event.stopPropagation();addToPlanOrPick('${escJs(e.id)}',${e.section},false)">+ Plan</button>
      ${IS_ADMIN?`<button onclick="event.stopPropagation();editEx('${escJs(e.id)}')" style="background:none;border:none;cursor:pointer;font-size:calc(13px*var(--fs,1));color:var(--text-3);">✏️</button>`:''}
    </div>`;
  }

  return`<div class="card" data-id="${esc(e.id)}" onclick="openExDetail('${escJs(e.id)}')">
    <div class="dh" onclick="event.stopPropagation()">⠿</div>
    <div class="cimg">${imgHtml}</div>
    <div class="cbody">
      ${authorLine}
      <div class="cname">${esc(e.name)}</div>
      ${_ratingHTML(e.id)}
      <div class="cmeta">
        ${e.players?`<span class="mbadge p">👥 ${esc(e.players)}</span>`:''}
        ${e.difficulty?`<span class="mbadge ${dc}">${esc(diffLabel)}</span>`:''}
        ${e.duration?`<span class="mbadge" style="background:#e8f0fe;color:#1a56c4;">⏱ ${esc(e.duration)} min</span>`:''}
        ${e.ageGroups&&e.ageGroups.length?`<span class="mbadge" style="background:#e6f4ea;color:#1b6b3a;">${esc(ageLabel(e.ageGroups,e.sport))}</span>`:''}
      </div>
      ${mats?`<div class="matlist">${mats}</div>`:''}
      ${e.desc?`<div class="cdesc">${esc((d=>d.length>110?d.slice(0,110)+'…':d)(ctText(e.desc)))}</div>`:''}
      <div class="ctags">${tags}</div>
      <div class="cfoot" onclick="event.stopPropagation()">
        <button class="bcrd ap" style="background:${col}" onclick="addToPlanOrPick('${escJs(e.id)}',${e.section},false)">+ Plan</button>
        <button class="bcrd" onclick="copyExToSubmit('${escJs(e.id)}')" title="Kopieren und erweitern" aria-label="Übung kopieren und erweitern">📋</button>
        ${IS_ADMIN?`<button class="bcrd" onclick="openCopyToSport('${escJs(e.id)}')" title="In andere Sportart kopieren">🔀</button><button class="bcrd" onclick="editEx('${escJs(e.id)}')">✏️</button><button class="bcrd rd" onclick="delEx('${escJs(e.id)}')">🗑</button>`:''}
      </div>
    </div>
  </div>`;
}

// ══════════════════════════════════════════════════════
// MATERIAL BUILDER
// ══════════════════════════════════════════════════════
function updateMatField(){
  const sels=document.querySelectorAll('.mat-sel');
  const counted=[];
  sels.forEach(s=>{if(s.closest('.mat-select-row')?.style.display==='none')return;const v=parseInt(s.value)||0;if(v>0)counted.push(v+'x '+s.dataset.mat);});
  const free=(document.getElementById('mMatFree')||{value:''}).value.trim();
  const parts=[...counted];
  if(free)parts.push(...free.split(',').map(x=>x.trim()).filter(Boolean));
  const f=document.getElementById('mMat');if(f)f.value=parts.join(', ');
}
function loadMatIntoBuilder(matStr){
  // reset all selects
  document.querySelectorAll('.mat-sel').forEach(s=>{s.value='0';});
  if(document.getElementById('mMatFree'))document.getElementById('mMatFree').value='';
  if(!matStr)return;
  const COUNTED_MATS=['Minitore','Stangen','Jugendtore','Rebounder','Hürden','Ringe','Koordinationsleiter','Ballkorb','Zuspielring','Netze','Handballtore','Kästen','Mobile Körbe'];
  const parts=matStr.split(',').map(x=>x.trim()).filter(Boolean);
  const freeItems=[];
  parts.forEach(p=>{
    // match "Nx Name" or "N× Name" pattern (x or × separator)
    const m=p.match(/^(\d+)\s*[x×]\s+(.+)$/i);
    if(m){const num=m[1];const name=m[2].trim();
      const sel=document.querySelector(`.mat-sel[data-mat="${CSS.escape(name)}"]`);
      // Only set if not already set — first occurrence wins, duplicates ignored
      if(sel){if(sel.value==='0')sel.value=num;return;}
    }
    // check if it's a counted mat without number
    const found=COUNTED_MATS.find(cm=>p.toLowerCase().includes(cm.toLowerCase()));
    if(found){const s=document.querySelector(`.mat-sel[data-mat="${CSS.escape(found)}"]`);if(s&&s.value==='0')s.value='1';return;}
    freeItems.push(p);
  });
  if(document.getElementById('mMatFree'))document.getElementById('mMatFree').value=freeItems.join(', ');
}

// ══════════════════════════════════════════════════════
// EXERCISE CRUD
// ══════════════════════════════════════════════════════
function openImgLightbox(src){const lb=document.getElementById('imgLightbox');const img=document.getElementById('imgLightboxImg');if(!lb||!img)return;img.src=src;lb.style.display='flex';}
function closeImgLightbox(){const lb=document.getElementById('imgLightbox');if(lb)lb.style.display='none';}
function openNewEx(si){if(!IS_ADMIN)return;editingId=null;window._ftKeep='';_keepSelVal('mDur','');_keepSelVal('mDif','');formTags=[];formImg=null;canvasObjects=[];playerCounters={};undoStack=[];selectedObjIdx=null;selectedIndices=[];['mName','mPl','mMat','mTagIn','mMatFree'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});document.querySelectorAll('.mat-sel').forEach(s=>s.value='0');document.getElementById('mDesc').value='';document.getElementById('mDif').value='';if(document.getElementById('mDur'))document.getElementById('mDur').value='';document.getElementById('mSec').value=si||activeSec;document.getElementById('mId').value='';document.getElementById('mTit').textContent='Neue Übung';document.getElementById('mIco').style.background=SECS[si||activeSec].color+'22';renderIZ();renderMTags();renderAgePicker('mAgePick',[]);{const _ft=document.getElementById('fieldType');if(_ft){_ft.value='small';if(typeof _updateFieldTypeOptions==='function')_updateFieldTypeOptions();}}openMod('exMod');}
// Feldart der Übung beim Öffnen des Bearbeiten-Fensters: ohne gespeicherte Feldart wird beim Speichern keine erfunden
let _editFtOrig='',_editFtSet='';
// Wert einer Auswahlliste behalten, auch wenn er nicht in der Standardliste steht (sonst würde Speichern ihn leeren)
function _keepSelVal(id,val){
  const s=document.getElementById(id); if(!s) return;
  s.querySelectorAll('option[data-extra]').forEach(o=>o.remove());
  if(val==null||val==='') return;
  const v=String(val);
  if(!Array.from(s.options).some(o=>o.value===v)){const o=document.createElement('option');o.value=v;o.textContent=(id==='mDur')?v+' min':v;o.dataset.extra='1';s.appendChild(o);}
  s.value=v;
}
// Hat die Person den Abschnitt im Bearbeiten-Fenster selbst umgestellt? Nur dann wird er beim Speichern überhaupt geschrieben.
document.addEventListener('change',ev=>{ if(ev.target&&(ev.target.id==='mSec'||ev.target.id==='rv-sec')) window[ev.target.id==='mSec'?'_mSecUser':'_rvSecUser']=true; });
function editEx(id){if(!IS_ADMIN)return;const e=exercises.find(x=>x.id===id);if(!e)return;editingId=e.id;formTags=[...(e.tags||[]).map(t=>t.toUpperCase())];formImg=e.image||null;canvasObjects=[];playerCounters={};undoStack=[];selectedObjIdx=null;selectedIndices=[];document.getElementById('mName').value=e.name;document.getElementById('mPl').value=e.players||'';document.getElementById('mDesc').value=e.desc||'';document.getElementById('mDif').value=e.difficulty||'';if(document.getElementById('mDur'))document.getElementById('mDur').value=e.duration||'';_keepSelVal('mDur',e.duration);_keepSelVal('mDif',e.difficulty);loadMatIntoBuilder(e.material||'');document.getElementById('mSec').value=e.section||0;window._mSecUser=false;document.getElementById('mId').value=e.id;document.getElementById('mTit').textContent='Übung bearbeiten';renderIZ();renderMTags();renderAgePicker('mAgePick',e.ageGroups||[],{sport:e.sport});openMod('exMod');
  // Feldtyp der Übung einstellen (sonst bleibt das Editor-Dropdown auf dem Wert der letzten Übung)
  {const _ft=document.getElementById('fieldType');if(_ft){_ft.value=e.fieldType||'small';_editFtOrig=e.fieldType||'';window._ftKeep=e.fieldType||'';if(typeof _updateFieldTypeOptions==='function')_updateFieldTypeOptions();if(e.fieldType&&_ft.value!==e.fieldType)_ft.value=e.fieldType;_editFtSet=_ft.value;}}
  // Restore canvas objects if saved
  if(e.canvasObjects&&e.canvasObjects.length){
    canvasObjects=JSON.parse(JSON.stringify(e.canvasObjects)); // sofort laden (kein Wettlauf mit dem Speichern)
    setTimeout(()=>{redraw();},120);
  }
}
// Neue Katalog-Übung dauerhaft in Supabase speichern (für alle sichtbar). Gibt {id,image} oder null zurück.
async function _persistNewExercise(ex){
  if(!_supabase||!currentUser) return null;
  let img=ex.image||null;
  if(img&&img.startsWith('data:')){const up=await uploadImageToStorage(img);if(up) img=up;}
  const {data,error}=await _supabase.from('exercises').insert({
    name:ex.name,description:ex.desc||'',players:ex.players||'',material:ex.material||'',
    section:ex.section,difficulty:ex.difficulty||'',duration:ex.duration||null,
    tags:ex.tags||[],image:img,
    canvas_objects:(ex.canvasObjects&&ex.canvasObjects.length)?_cvJoin(ex.canvasObjects,ex.canvasSize):null,
    field_type:ex.fieldType||document.getElementById('fieldType')?.value||'small',
    created_by:currentUser.id,author_name:null,sport:ex.sport||_curSportId(),status:'approved',
    ...((ex.ageGroups&&ex.ageGroups.length)?{age_groups:ex.ageGroups}:{})
  }).select().single();
  if(error){console.warn('Übung speichern fehlgeschlagen:',error);return null;}
  // Sicherheitsnetz: Zeichnung muss angekommen sein, sonst ist die Übung später nicht bearbeitbar
  const want=(ex.canvasObjects||[]).length;
  if(want&&_cvSplit(data.canvas_objects).objs.length!==want){
    await _supabase.from('exercises').delete().eq('id',data.id).eq('created_by',currentUser.id);
    console.warn('Zeichnung nicht gespeichert, Übung zurückgenommen');return null;
  }
  return {id:data.id,image:img,sport:data.sport};
}
let _savingEx=false;
async function saveEx(){
  if(_savingEx) return;
  const name=document.getElementById('mName').value.trim();if(!name){showToast('Bitte Name eingeben','err');return;}
  const si=parseInt(document.getElementById('mSec').value);
  // Zeichnung als Bild neu erzeugen – bei einer bestehenden Übung nur, wenn die Zeichnung oder die Feldart wirklich geändert wurde (sonst bleibt das gespeicherte Bild unberührt)
  const _pe0=editingId?exercises.find(e=>e.id===editingId):null;
  if(canvasObjects.length>0&&(!_pe0||JSON.stringify(canvasObjects)!==JSON.stringify(_pe0.canvasObjects||[])||(document.getElementById('fieldType')?.value||'')!==_editFtSet)){
    const c=document.getElementById('feldCanvas');
    if(c) formImg=c.toDataURL('image/png');
  }
  updateMatField();const ex={id:editingId||uid(),name,players:document.getElementById('mPl').value.trim(),material:document.getElementById('mMat').value.trim(),section:si,difficulty:document.getElementById('mDif').value,duration:document.getElementById('mDur')?parseInt(document.getElementById('mDur').value)||null:null,desc:document.getElementById('mDesc').value.trim(),tags:[...formTags],image:formImg,canvasObjects:[...canvasObjects]};
  const _prevEx=exercises.find(e=>e.id===editingId)||{};
  const _prevAges=_prevEx.ageGroups||[];
  ex.ageGroups=getAgeSel('mAgePick');
  ex.sport=editingId?(_prevEx.sport||_curSportId()):_curSportId();
  // Feldtyp: Dropdown (wurde beim Öffnen auf die Übung gesetzt, spiegelt auch eine Änderung im Editor); Status beibehalten
  {const _sv=document.getElementById('fieldType')?.value||'';ex.fieldType=(editingId&&!_editFtOrig&&_sv===_editFtSet&&!_prevEx.fieldType)?'':(_sv||_prevEx.fieldType||'');}
  if(!editingId&&!ex.fieldType)ex.fieldType='small'; // neue Übung
  if(editingId){ex.status=_prevEx.status||'approved';}
  // Schutz: eine vorhandene Zeichnung nie durch eine leere überschreiben
  if(editingId&&!(ex.canvasObjects&&ex.canvasObjects.length)&&_prevEx.canvasObjects&&_prevEx.canvasObjects.length){
    ex.canvasObjects=JSON.parse(JSON.stringify(_prevEx.canvasObjects));
  }
  // Größe des Zeichenfelds merken (damit das Feldbild später live neu gezeichnet werden kann): unveränderte Zeichnung behält die alte Größe
  if(ex.canvasObjects&&ex.canvasObjects.length){
    ex.canvasSize=(_prevEx.canvasSize&&JSON.stringify(_prevEx.canvasObjects)===JSON.stringify(ex.canvasObjects))?_prevEx.canvasSize:(canvasEl&&canvasEl.offsetWidth>0?{w:canvasEl.offsetWidth,h:canvasEl.offsetHeight}:null);
  }
  // Neue Übung: ZUERST in Supabase speichern, sonst wäre sie nur lokal vorhanden und für andere unsichtbar
  if(!editingId){
    if(!_supabase||!apiOnline){showToast('Keine Verbindung – Übung kann nicht für alle gespeichert werden','err');return;}
    _savingEx=true;
    const saved=await _persistNewExercise(ex);
    _savingEx=false;
    if(!saved){showToast('Speichern fehlgeschlagen – bitte erneut versuchen','err');return;}
    ex.id=saved.id; ex.image=saved.image;
  }
  if(editingId)exercises=exercises.map(e=>e.id===editingId?ex:e);else exercises.push(ex);
  save();activeSec=si;renderStbar();renderSection();closeMod('exMod');showToast(editingId?'Übung aktualisiert':'Übung gespeichert');
  // Änderungen an bestehenden Übungen dauerhaft in Supabase speichern
  if(editingId&&_supabase&&apiOnline){
    let img=ex.image||null;
    if(img&&img.startsWith('data:')){const up=await uploadImageToStorage(img);if(up){img=up;ex.image=up;}}
    // Nur Felder schicken, die sich wirklich geändert haben – alles andere bleibt in der Datenbank unberührt
    const _same=(a,b)=>JSON.stringify(a==null||a===''?null:a)===JSON.stringify(b==null||b===''?null:b);
    const _pl={};
    if(!_same(ex.name,_prevEx.name)) _pl.name=ex.name;
    if(!_same(ex.players,_prevEx.players)) _pl.players=ex.players;
    if(!_same(ex.material,_prevEx.material)) _pl.material=ex.material;
    // Abschnitt nur schreiben, wenn er im Fenster wirklich geändert wurde (nicht still durch ein Auswahlfeld, das sich selbst umgestellt hat)
    if(!_same(ex.section,_prevEx.section)&&window._mSecUser) _pl.section=ex.section;
    if(!_same(ex.difficulty,_prevEx.difficulty)) _pl.difficulty=ex.difficulty;
    if(!_same(ex.duration,_prevEx.duration)) _pl.duration=ex.duration;
    if(!_same(ex.desc,_prevEx.desc)) _pl.description=ex.desc;
    if(!_same(ex.tags,_prevEx.tags)) _pl.tags=ex.tags;
    if(!_same(img,_prevEx.image||null)) _pl.image=img;
    if(!_same(ex.canvasObjects||[],_prevEx.canvasObjects||[])||!_same(ex.canvasSize,_prevEx.canvasSize)) _pl.canvas_objects=_cvJoin(ex.canvasObjects||[],ex.canvasSize);
    if(ex.fieldType&&!_same(ex.fieldType,_prevEx.fieldType)) _pl.field_type=ex.fieldType;
    if(!_same(ex.ageGroups,_prevEx.ageGroups||[])&&(_prevAges.length||ex.ageGroups.length)) _pl.age_groups=ex.ageGroups.length?ex.ageGroups:null;
    if(!Object.keys(_pl).length) return;
    _supabase.from('exercises').update(_pl).eq('id',editingId).then(({error})=>{
      if(error)showToast('Speichern fehlgeschlagen – bitte neu versuchen','err');
    });
  } else if(editingId){
    showToast('Keine Verbindung – Änderung nur lokal gespeichert, nicht für alle','err');
  }
}
async function delEx(id){
  if(!IS_ADMIN||!confirm('Übung in den Papierkorb verschieben?'))return;
  if(_supabase&&apiOnline){
    const{error}=await _supabase.from('exercises').update({status:'deleted'}).eq('id',id);
    if(error){showToast('Löschen fehlgeschlagen','err');return;}
  }
  exercises=exercises.filter(e=>e.id!==id);
  const _li=raw=>typeof raw==='string'?{id:raw}:raw;
  currentPlan.lanes=currentPlan.lanes.map(l=>l.filter(raw=>_li(raw).id!==id));
  save();renderSection();showToast('In Papierkorb verschoben');
}
async function restoreEx(id){
  const{error}=await _supabase.from('exercises').update({status:'approved'}).eq('id',id);
  if(error){showToast('Fehler beim Wiederherstellen','err');return;}
  showToast('Übung wiederhergestellt');
  await loadTrash();renderTrash();
  const ok=await loadAPI();if(ok)renderSection();
}
async function permDeleteEx(id){
  if(!confirm('Übung endgültig löschen? Das kann nicht rückgängig gemacht werden.'))return;
  const{error}=await _supabase.from('exercises').delete().eq('id',id);
  if(error){showToast('Fehler','err');return;}
  showToast('Endgültig gelöscht');
  await loadTrash();renderTrash();
}
let trashItems=[];
async function loadTrash(){
  if(!_supabase||!IS_ADMIN){trashItems=[];return;}
  const{data}=await _supabase.from('exercises').select('*').eq('status','deleted');
  trashItems=(data||[]).filter(e=>(e.sport||'fussball')===_curSportId()).map(e=>({id:e.id,name:e.name,section:e.section,players:e.players,difficulty:e.difficulty,image:e.image}));
}
async function openTrash(){
  await loadTrash();renderTrash();openMod('trashMod');
}
function renderTrash(){
  const el=document.getElementById('trashList');if(!el)return;
  if(!trashItems.length){el.innerHTML='<div style="font-size:calc(13px*var(--fs,1));color:var(--text-3);padding:16px 0;text-align:center;">Papierkorb ist leer.</div>';return;}
  el.innerHTML=trashItems.map(e=>`
    <div class="trash-item">
      <div class="trash-thumb">${e.image?`<img src="${esc(e.image)}" style="width:100%;height:100%;object-fit:cover;">`:_ballIcon()}</div>
      <div class="trash-info">
        <div class="trash-name">${esc(e.name)}</div>
        <div class="trash-meta">${SECS[e.section]?.name||''} · ${esc(e.players||'')} · ${esc(e.difficulty||'')}</div>
      </div>
      <div class="trash-actions">
        <button class="trash-btn restore" onclick="restoreEx('${escJs(e.id)}')">↩ Wiederherstellen</button>
        <button class="trash-btn perm" onclick="permDeleteEx('${escJs(e.id)}')">🗑 Endgültig löschen</button>
      </div>
    </div>`).join('');
}
async function addMTag(){const raw=document.getElementById('mTagIn').value;document.getElementById('mTagIn').value='';const v=await tagGate(raw);if(v&&!formTags.includes(v)){formTags.push(v);renderMTags();}}
function removeMTag(t){formTags=formTags.filter(x=>x!==t);renderMTags();}
function renderMTags(){
  document.getElementById('mAtags').innerHTML=formTags.map(t=>`<span class="atag" style="${tagStyle(t)}">${esc(t)}<button onclick="removeMTag('${escJs(t)}')" style="color:inherit;">×</button></span>`).join('');
  const si=parseInt(document.getElementById('mSec').value||activeSec);
  const sug=getSecTags(si).filter(t=>!formTags.includes(t));
  document.getElementById('mStags').innerHTML=sug.length?'<span style="font-size:calc(9px*var(--fs,1));font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--gm);margin-right:3px;">Vorhandene:</span>'+sug.map(t=>`<span class="ctag" style="${tagStyle(t)};cursor:pointer" onclick="addSugTag('${escJs(t)}')">${esc(t)}</span>`).join(''):'';
}
function addSugTag(t){if(!formTags.includes(t)){formTags.push(t);renderMTags();}}
function handleImg(){} // removed
function renderIZ(){} // no image upload
// iz removed
// iz listeners removed

// ── Sondertraining: Abschnitt wählen beim Hinzufügen zum Plan ──
let _pendingSonderExId = null;

function addToPlanOrPick(id, fromSec, closeDetailFirst) {
  if (isGuest()) { showLoginRequired('Das Einplanen von Übungen'); return; }
  if (fromSec === 5) {
    _pendingSonderExId = id;
    if (closeDetailFirst) closeMod('exDetailMod');
    // Render section buttons (only sections 0–4)
    document.getElementById('sectionPickBtns').innerHTML = SECS.slice(0,5).map((s,i) =>
      `<button onclick="confirmSectionPick(${i})" style="display:flex;align-items:center;gap:12px;padding:13px 16px;background:var(--surface-2);border:1.5px solid var(--border);border-radius:10px;cursor:pointer;font-family:'Barlow Condensed',sans-serif;font-size:calc(15px*var(--fs,1));font-weight:700;color:var(--text-1);text-align:left;">
        <span style="width:10px;height:10px;border-radius:50%;background:${s.color};flex-shrink:0;display:inline-block;"></span>
        ${i+1}. ${s.name}
      </button>`
    ).join('');
    openMod('sectionPickMod');
  } else {
    addToPlan(id, fromSec);
    updatePlanCart();
  }
}

function confirmSectionPick(targetSec) {
  if (_pendingSonderExId !== null) {
    addToPlan(_pendingSonderExId, targetSec);
    updatePlanCart();
    _pendingSonderExId = null;
  }
  closeMod('sectionPickMod');
}

function openCatalogFieldEdit(id){
  if(!IS_ADMIN) return;
  const e=exercises.find(x=>x.id===id); if(!e) return;
  if(!(e.canvasObjects&&e.canvasObjects.length)&&e.image) showToast('Für diese Übung ist keine Zeichnung gespeichert – bitte das Felddiagramm neu zeichnen.','err');
  _catalogEditExId=id;
  if(e.canvasObjects&&e.canvasObjects.length){
    canvasObjects=JSON.parse(JSON.stringify(e.canvasObjects));
  } else {
    canvasObjects=[];
  }
  const ftSel=document.getElementById('fieldType');
  window._ftKeep=e.fieldType||'';
  if(ftSel) ftSel.value=e.fieldType||'small';
  playerCounters={}; undoStack=[]; selectedObjIdx=null; selectedIndices=[];
  openFieldOverlay('catalog-edit');
  window._catEditFtSet=ftSel?ftSel.value:'';
}


// ── Hochformat-Grafiken (z. B. am Handy angelegt) nie abschneiden ─────────────────────────────
// Im Katalog und in der Übungsansicht werden Bilder sonst mit „cover“ ins Querformat gezogen und beschnitten.
// Ist ein Bild höher als breit, wird es komplett eingepasst (contain) und in der Übungsansicht höher angezeigt. Das gespeicherte Bild und die Feldform bleiben unverändert.
function _fitPortraitImg(im){
  if(!im||!im.naturalWidth) return;
  const inDetail=!!im.closest('#exDetailBody');
  // Katalog-Vorschau: nur sehr hohe Bilder (z. B. Handy-Hochformat) einpassen; normale Felder füllen die Karte wie bisher
  const portrait=im.naturalHeight>im.naturalWidth*(inDetail?1.08:1.45);
  if(portrait){
    im.style.objectFit='contain'; im.style.background='#0d140e';
    if(inDetail) im.style.maxHeight='min(calc(70*var(--vh,1vh)),560px)';
  } else if(im.style.objectFit==='contain'){ // Bild wurde ersetzt (z. B. durch die frisch gezeichnete Fassung)
    im.style.objectFit=''; im.style.background=''; if(inDetail) im.style.maxHeight='320px';
  }
}
document.addEventListener('load',e=>{
  const im=e.target;
  if(im&&im.tagName==='IMG'&&im.closest&&im.closest('.cimg, #exDetailBody')) _fitPortraitImg(im);
},true);
