// ══════════════════════════════════════════════════════════════════
// MODUL: TAG-KANONISIERUNG
// Eine einzige Form pro Trainingselement. Gleiche oder gleichbedeutende Tags werden zusammengeführt
// ("1vs1" = "1 gegen 1", "Finte" = "Fintieren"), Tags, die keine Trainingselemente sind, fliegen raus.
// Läuft im Browser (global TagCanon) und in Node (docs/tpd-import, Tests).
// Neue Zusammenführungen: in ALIAS eintragen (ALT → NEU, jeweils GROSS). Nicht mehr gewollte Tags: REMOVE.
// ══════════════════════════════════════════════════════════════════
(function(root){
  // Von Niklas bestätigt bzw. eindeutig gleichbedeutend
  const ALIAS={
    'FINTE':'FINTIEREN','FINTEN':'FINTIEREN',
    'DIREKTABSCHLUSS':'TORABSCHLUSS','ABSCHLUSS':'TORABSCHLUSS','TORSCHUSS':'TORABSCHLUSS',
    'FLANKE':'FLANKEN',
    'KLEINE SPIELFORM':'SPIELFORM','KLEINE SPIELFORMEN':'SPIELFORM','SPIELFORMEN':'SPIELFORM',
    'ENTSCHEIDUNGEN':'ENTSCHEIDUNG','BALLBEHERRSCHUNG':'BALLBEHANDLUNG','PASSEN':'PASSSPIEL','PASS-SPIEL':'PASSSPIEL',
    'ABSEITSLINIE':'ABSEITS','FLANKENGEBER':'FLANKEN','WANDSPIELER':'ANSPIELER'
  };
  // Keine Trainingselemente (Organisation, Abschnitt, Material, Altersstufe)
  const REMOVE=new Set(['3 FARBEN','ZWISCHENBLOCK','MEHRERE FELDER','VERSCHIEDENE TORE','WECHSELMODUS','DOPPELTE TORE','NEUTRALER','MINITORE','SECHSECK','HYBRIDFELD','TURNIER','KINDERFUSSBALL','BAMBINI','ERÖFFNUNGSZONE','AUFBAU STEIGERN','ASYMMETRISCH','2 KONTAKTE','RÜCKPASSREGEL','SPIELERISCH']);
  // Vorschläge, die erst nach Rückfrage bei Niklas gelten (siehe Thread): bleiben bis dahin unverändert.
  const PENDING_SUGGESTIONS={};

  function base(t){ return String(t==null?'':t).replace(/\s+/g,' ').trim().toUpperCase(); }
  // "1vs1", "1 vs 1", "1-gegen-1", "1 gegen 1" → "1 GEGEN 1"
  function normVs(t){ return t.replace(/^(\d)\s*[- ]?\s*(?:VS\.?|GEGEN|:)\s*[- ]?\s*(\d)$/,'$1 GEGEN $2'); }
  // Liefert die gültige Form oder null, wenn der Tag entfallen soll
  function norm(t){
    let v=normVs(base(t)); if(!v) return null;
    if(ALIAS[v]) v=ALIAS[v];
    if(REMOVE.has(v)) return null;
    return v;
  }
  function normList(arr){
    const out=[]; (arr||[]).forEach(t=>{ const v=norm(t); if(v&&!out.includes(v)) out.push(v); }); return out;
  }
  // Vergleichsschlüssel für "ähnlich": ohne Umlaute/Sonderzeichen, ohne Mehrzahl-Endung
  function key(t){
    let k=base(t).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/SS/g,'S').replace(/[^A-Z0-9]/g,'');
    return k.replace(/(EN|N|E|S)$/,'');
  }
  function lev(a,b){
    const m=a.length,n=b.length; if(!m) return n; if(!n) return m;
    let prev=Array.from({length:n+1},(_,j)=>j);
    for(let i=1;i<=m;i++){ const cur=[i]; for(let j=1;j<=n;j++) cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1)); prev=cur; }
    return prev[n];
  }
  // Bereits vorhandene Tags, die dem neuen Tag gleichen oder ähneln (der gleiche Text selbst zählt nicht)
  function similar(tag,existing){
    const t=norm(tag); if(!t) return [];
    const kt=key(t), out=[];
    new Set(normList(existing)).forEach(e=>{
      if(e===t) return;
      const ke=key(e);
      if(!ke||!kt) return;
      const near = ke===kt
        || (Math.min(ke.length,kt.length)>=5&&(ke.startsWith(kt)||kt.startsWith(ke)))
        || (Math.min(ke.length,kt.length)>=6&&lev(ke,kt)<=2);
      if(near) out.push(e);
    });
    return out;
  }
  // Doppelte in einer Gesamtliste (für Tests): Gruppen von Tags mit gleichem Schlüssel
  function duplicateGroups(all){
    const g={}; normList(all).forEach(t=>{ (g[key(t)]=g[key(t)]||[]).push(t); });
    return Object.values(g).filter(a=>a.length>1);
  }
  // Tags für die Filterleiste: nie mehr als max (Standard 10). Gewählte zuerst, dann die häufigsten der
// gerade passenden Übungen; Treffer zum Suchbegriff haben Vorrang; ähnliche Tags erscheinen nicht doppelt.
function barTags(pool,selected,query,max){
  max=max||10; const q=String(query||'').trim().toUpperCase(); const out=[];
  const sel=normList(selected); sel.forEach(t=>{ if(out.length<max) out.push(t); });
  const freq={}; (pool||[]).forEach(tags=>{ normList(tags).forEach(t=>{ freq[t]=(freq[t]||0)+1; }); });
  Object.keys(freq).filter(t=>!sel.includes(t))
    .sort((a,b)=>((q&&b.includes(q)?1:0)-(q&&a.includes(q)?1:0))||(freq[b]-freq[a])||a.localeCompare(b,'de'))
    .forEach(t=>{ if(out.length<max && !similar(t,out).length) out.push(t); });
  return out;
}
const api={barTags,norm,normList,similar,key,duplicateGroups,ALIAS,REMOVE};
  if(typeof module!=='undefined'&&module.exports) module.exports=api; else root.TagCanon=api;
})(typeof window!=='undefined'?window:globalThis);
