// ══════════════════════════════════════════════════════════════════
// MODUL: TPD-IMPORT (nur Admin) – legt die vorbereiteten Übungen nach der
// "Trainingsphilosophie Deutschland" als Einreichungen (Status "pending") an.
// Quelle: data/tpd-uebungen.json + data/tpd/<key>.png (erzeugt mit docs/tpd-import/render.js).
// Nichts wird veröffentlicht; die Übungen erscheinen in der Admin-Warteschlange zur Prüfung.
// ══════════════════════════════════════════════════════════════════
async function tpdImportRun(){
  const log=document.getElementById('tpdImportLog'), btn=document.getElementById('tpdImportBtn');
  const say=t=>{ if(log) log.textContent=t; };
  if(!IS_ADMIN||!currentUser||!_supabase){ showToast('Nur für angemeldete Admins','err'); return; }
  if(window._tpdImporting) return; window._tpdImporting=true; if(btn) btn.disabled=true;
  try{
    say('Lade Übungsliste …');
    const pack=await (await fetch('data/tpd-uebungen.json',{cache:'no-store'})).json();
    const {data:have}=await _supabase.from('exercises').select('name').eq('created_by',currentUser.id).neq('status','deleted');
    const haveNames=new Set((have||[]).map(e=>(e.name||'').trim().toLowerCase()));
    let ok=0, skipped=0, failed=0, i=0, ftFallback=false;
    for(const ex of pack.exercises){
      i++; say(`(${i}/${pack.exercises.length}) ${ex.name} …`);
      if(haveNames.has(ex.name.trim().toLowerCase())){ skipped++; continue; }
      let img=null;
      try{
        const blob=await (await fetch('data/tpd/'+ex.key+'.png')).blob();
        const dataUrl=await new Promise(r=>{const f=new FileReader(); f.onload=()=>r(f.result); f.readAsDataURL(blob);});
        img=(await uploadImageToStorage(dataUrl))||dataUrl;
      }catch(e){ console.warn('Bild fehlt für',ex.key,e); }
      const row={name:ex.name,description:ex.desc,players:ex.players,material:ex.material,section:ex.section,
        difficulty:ex.difficulty,duration:ex.duration,tags:ex.tags,image:img,canvas_objects:ex.canvas_objects,
        created_by:currentUser.id,author_name:_publicAuthorName(null),sport:'fussball',field_type:ex.field_type,
        age_groups:ex.age_groups,status:'pending'};
      let {error}=await _supabase.from('exercises').insert(row);
      if(error&&/field_type/i.test(error.message||'')){ row.field_type='neutral'; ftFallback=true; ({error}=await _supabase.from('exercises').insert(row)); }
      if(error){ console.error('Import-Fehler',ex.name,error); failed++; } else ok++;
    }
    say(`Fertig: ${ok} angelegt, ${skipped} schon vorhanden, ${failed} fehlgeschlagen.`+(ftFallback?' (Feldtyp „Freies Feld“ wurde von der Datenbank abgelehnt, es wurde „Neutrales Feld“ verwendet.)':''));
    showToast(`${ok} Übungen zur Prüfung angelegt`);
    if(typeof loadSubmissions==='function'){ await loadSubmissions(); _renderAdminQueueFromCache(); }
  }catch(e){ console.error(e); say('Fehler: '+(e.message||e)); showToast('Import fehlgeschlagen','err'); }
  finally{ window._tpdImporting=false; if(btn) btn.disabled=false; }
}
