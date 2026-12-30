// ══════════════════════════════════════════════════════════════════
// MODUL: TAG-KATEGORIEN (Admin)
// Admins ordnen Tags von Hand einer Kategorie zu. Die Zuordnung liegt in der Tabelle tag_categories
// (docs/sql/tag-categories.sql) und gilt für jeden Tag mit diesem Namen, auch bei künftigen Übungen.
// Farben und Kategorie-Filter im Katalog lesen sie über getCluster() (js/01-i18n-theme.js).
// ══════════════════════════════════════════════════════════════════
const TAG_CAT_NAMES = Object.keys(DEFAULT_CLUSTERS);

async function loadTagCategories(){
  if(!_supabase) return;
  try{
    const {data,error}=await _supabase.from('tag_categories').select('tag,category');
    if(error||!data) return; // Tabelle fehlt oder offline: Standardlisten bzw. letzter Stand aus dem Speicher
    const m={};
    data.forEach(r=>{ const t=TagCanon.norm(r.tag); if(t&&TAG_CAT_NAMES.includes(r.category)) m[t]=r.category; });
    TAG_CAT_OVERRIDE=m;
    try{ localStorage.setItem('ac_tagcats',JSON.stringify(m)); }catch(e){}
  }catch(e){ console.warn('tag_categories',e); }
}

function openTagCats(){
  if(!IS_ADMIN) return;
  renderTagCats();
  openMod('tagCatMod');
}

function renderTagCats(){
  const el=document.getElementById('tagCatList'); if(!el) return;
  const q=(document.getElementById('tagCatQ')?.value||'').trim().toUpperCase();
  const onlyOpen=!!document.getElementById('tagCatOpen')?.checked; // Standard: nur das, was noch nicht von Hand zugeordnet ist
  const tags=allKnownTags().filter(t=>(!q||t.includes(q))&&(!onlyOpen||!TAG_CAT_OVERRIDE[t]));
  const catOf=t=>getCluster(t).name;
  const rank=n=>TAG_CAT_NAMES.indexOf(n);
  // Nur-Offene-Ansicht alphabetisch (ein Tag springt nach dem Zuordnen nicht), sonst nach Kategorie
  tags.sort((a,b)=>(onlyOpen?0:rank(catOf(a))-rank(catOf(b)))||a.localeCompare(b,'de'));
  el.innerHTML=tags.length?tags.map(t=>{
    const cur=catOf(t), fixed=!!TAG_CAT_OVERRIDE[t];
    return `<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
      <span class="atag" style="${tagStyle(t)};flex:0 1 55%;overflow:hidden;text-overflow:ellipsis;">${esc(t)}</span>
      <select class="fc" style="flex:1;${fixed?'font-weight:700;':''}" onchange="saveTagCat('${escJs(t)}',this.value)">
        ${TAG_CAT_NAMES.map(n=>`<option value="${esc(n)}"${n===cur?' selected':''}>${esc(n)}</option>`).join('')}
        ${fixed?'<option value="">↺ automatisch</option>':''}
      </select></div>`;
  }).join(''):'<div style="font-size:calc(12px*var(--fs,1));color:var(--gm);">'+(onlyOpen&&!q?'Alle Tags sind von Hand zugeordnet. 🎉':'Keine Tags gefunden.')+'</div>';
  const info=document.getElementById('tagCatInfo');
  if(info) info.textContent=Object.keys(TAG_CAT_OVERRIDE).length+' Tags von Hand zugeordnet, der Rest folgt den Standardlisten.';
}

async function saveTagCat(tag,cat){
  if(!IS_ADMIN||!_supabase) return;
  const t=TagCanon.norm(tag); if(!t) return;
  try{
    let error;
    if(cat){ ({error}=await _supabase.from('tag_categories').upsert({tag:t,category:cat,updated_by:currentUser?.id||null,updated_at:new Date().toISOString()},{onConflict:'tag'})); }
    else { ({error}=await _supabase.from('tag_categories').delete().eq('tag',t)); }
    if(error) throw error;
    if(cat) TAG_CAT_OVERRIDE[t]=cat; else delete TAG_CAT_OVERRIDE[t];
    try{ localStorage.setItem('ac_tagcats',JSON.stringify(TAG_CAT_OVERRIDE)); }catch(e){}
    showToast(cat?('„'+t+'“ → '+cat):('„'+t+'“ folgt wieder den Standardlisten'));
    renderTagCats();
    if(typeof renderSection==='function'&&document.getElementById('scontent')) renderSection();
  }catch(e){
    console.error(e);
    showToast('Speichern fehlgeschlagen. Ist docs/sql/tag-categories.sql in Supabase ausgeführt?','err');
    renderTagCats();
  }
}
