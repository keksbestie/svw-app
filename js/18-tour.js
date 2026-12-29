// ════════════════════════════════════════════════════════════
// MODUL: GEFÜHRTE TOUR
// (aus index.html ausgelagert, Inhalt unverändert)
// ════════════════════════════════════════════════════════════
(function(){
  const ALL_STEPS=[
    {
      page:null,basic:true,target:null,
      title:'Geführte Tour',
      text:'Wir gehen jetzt die wichtigsten Bereiche gemeinsam durch. Du kannst jederzeit mit ✕ abbrechen.'
    },
    {
      page:'handbook',basic:true,target:'[data-page="handbook"]',pos:'top',
      mob:{target:'.bnav-item[data-page="handbook"]'},
      title:'Übungskatalog',
      text:'Nutze Filter, Tags und die Suche, um schnell die passende Übung zu finden.'
    },
    {
      page:'handbook',basic:true,target:'[onclick*="addToPlanOrPick"]',pos:'top',
      title:'Übung zum Plan hinzufügen',
      text:'Mit dem <strong>+ Plan</strong>-Button auf jeder Übungskarte fügst du sie direkt deinem Trainingsplan hinzu.',
      fallbackTarget:'.card-collapsed, .card',
      mob:{text:'Mit dem <strong>+ Plan</strong>-Button auf jeder Übungskarte fügst du sie direkt deinem Trainingsplan hinzu. Tippe auf eine Karte, um die Details zu sehen.'}
    },
    {
      page:'planner',basic:true,target:'[data-page="planner"]',pos:'top',
      mob:{target:'.bnav-item[data-page="planner"]',text:'Alle hinzugefügten Übungen erscheinen hier. Reihenfolge per Ziehen ändern, Zeit mit − / + anpassen und eine Zieldauer setzen.'},
      title:'Trainingsplan',
      text:'Alle hinzugefügten Übungen erscheinen hier. Reihenfolge per Drag & Drop ändern, Zeit mit − / + anpassen und eine Zieldauer setzen.'
    },
    {
      page:'planner',basic:true,target:'#planSaveBtn, .plan-save, [onclick*="savePlan"]',pos:'bottom',
      title:'Plan speichern & drucken',
      text:'Gespeicherte Pläne bleiben in deinem Konto. Das Drucksymbol exportiert den fertigen Plan als PDF – inklusive Materialliste.',
      fallbackTarget:'.plan-toolbar, #plannerToolbar, .planner-header',
      mob:{target:'#page-planner .bpl.gr, #page-planner .bpl'}
    },
    {
      page:'calendar',target:'.mb[data-page="calendar"]',pos:'bottom',
      title:'Kalender',
      text:'Beim Speichern eines Plans kannst du die Einheit im <strong>Kalender</strong> ablegen. Dort siehst du später, was du an welchem Tag trainiert hast, öffnest den ganzen Plan und kopierst ihn auf einen neuen Tag.',
      mob:{target:'#bnavMore',pos:'top',text:'Beim Speichern eines Plans kannst du die Einheit im <strong>Kalender</strong> ablegen (unter <strong>Mehr</strong>). Dort siehst du später, was du an welchem Tag trainiert hast, öffnest den ganzen Plan und kopierst ihn auf einen neuen Tag.'}
    },
    {
      page:'calendar',target:'.cal-entry[onclick*="termineOpenDetail"]',pos:'top',
      title:'Termine und Zu-/Absage',
      text:'Im Kalender legst du Termine an. Jede:r Spieler:in bekommt einen eigenen Link und sagt ohne Konto zu oder ab. Du siehst sofort, wer dabei ist.',
      fallbackTarget:'button[onclick*="termineOpenEditor"]'
    },
    {
      page:'belegung',align:'right',delay:900,target:'#belOverlay > div:first-child',pos:'bottom',
      title:'Platzbelegung',
      text:'Im Verein siehst du hier, wer wann auf welchem Platz oder in welcher Halle trainiert oder spielt. Du findest freie Zeiten und trägst eigene Zeitfenster ein.'
    },
    {
      page:'kader',target:'#navKaderBtn',pos:'bottom',
      title:'Mein Kader',
      text:'Mit Konto findest du <strong>Mein Kader</strong> oben bzw. im Einstellungsmenü: Dort legst du Spieler:innen (mit Notizen in einer eigenen Kartei) und dein Trainerteam an und wählst vor dem Training aus, wer heute dabei ist.',
      fallbackTarget:'#cfgBtn, .topbar .cfg-row',
      mob:{target:'#bnavMore',pos:'top',text:'Unter <strong>Mehr</strong> findest du <strong>Mein Kader</strong>: Dort legst du Spieler:innen (mit Notizen in einer eigenen Kartei) und dein Trainerteam an und wählst vor dem Training aus, wer heute dabei ist.'}
    },
    {
      page:'kader',target:'.kcard',pos:'bottom',
      title:'Spielerkarten',
      text:'In Mein Kader sehen deine Spieler:innen wie Sammelkarten aus. Tippe eine Karte an: Sie dreht sich um und zeigt die Notizen. Dort kannst du die Karte auch drucken.',
      fallbackTarget:'#kaderList'
    },
    {
      page:'training',mobOnly:true,target:'.bnav-item[data-page="training"]',pos:'top',
      title:'Trainingsmodus',
      text:'Am Handy führt dich der Trainingsmodus auf dem Platz durch die Übungen: eine Übung pro Seite, mit Material, Stoppuhr und Teamzähler, auch ohne Internet.'
    },
    {
      page:'longterm',target:'.mb[data-page="longterm"]',pos:'bottom',
      title:'Langzeitplanung',
      text:'Plane die ganze Saison in Blöcken und Wochen und behalte die Belastung im Blick.',
      mob:{target:'#bnavMore',pos:'top'}
    },
    {
      page:'submit',target:'.mb[data-page="submit"]',pos:'bottom',
      title:'Eigene Übungen einreichen',
      text:'Hast du eine gute Übung? Reiche sie ein. Die App prüft, ob es sie schon ähnlich gibt, und nach der Prüfung ist sie im Katalog sichtbar.',
      mob:{target:'#bnavMore',pos:'top'}
    },
    {
      page:'home',target:'#langBtn, #homeLangSel .lang-btn',pos:'bottom',
      title:'Sprache',
      text:'Hier änderst du die Sprache der App: Deutsch, Englisch, Spanisch, Französisch oder Türkisch.',
      fallbackTarget:'#homeLangSel'
    },
    {
      page:'home',ring:true,target:'#offersBtn, .home-card--offers',pos:'bottom',
      title:'Angebote',
      text:'Hier findest du die <strong>Angebote</strong> (auch über das Zahnrad oben rechts): Gäste, Basic, Basic +, Advanced, Pro und Verein. Gäste und Basic sind immer kostenlos, Basic +, Advanced und Verein bis 30.06.2027.',
      fallbackTarget:'#cfgBtn',
      mob:{target:'#offersBtn, .home-card--offers',fallbackTarget:'#bnavMore',text:'Hier findest du die <strong>Angebote</strong> (auch unter <strong>Mehr</strong>): Gäste, Basic, Basic +, Advanced, Pro und Verein. Gäste und Basic sind immer kostenlos, Basic +, Advanced und Verein bis 30.06.2027.'}
    },
    {
      page:'handbook',basic:true,help:true,delay:700,target:'#helpTab-quick',pos:'bottom',
      title:'Hilfe jederzeit abrufbar',
      text:'Das <strong>?</strong>-Symbol öffnet das Hilfe-Center mit Detailanleitung zu allen Funktionen – jederzeit erreichbar.',
      fallbackTarget:'#helpPanel',
      mob:{text:'Unter <strong>Mehr</strong> öffnet <strong>Hilfe</strong> das Hilfe-Center mit Detailanleitungen zu allen Funktionen – jederzeit erreichbar.'}
    }
  ];
  // Je nach Wahl beim Einstieg: kurze Tour (Grundlagen) oder ausführliche Tour (alle Funktionen)
  let STEPS=ALL_STEPS.slice();

  function _mobile(){return window.innerWidth<768;}
  // Nur sichtbare Elemente zählen (versteckte Desktop-Elemente würden sonst oben links hervorgehoben)
  function _visible(el){
    if(!el||!el.getClientRects().length)return false;
    const r=el.getBoundingClientRect(), cs=getComputedStyle(el);
    return r.width>0&&r.height>0&&cs.visibility!=='hidden';
  }
  function _eff(s){return (_mobile()&&s.mob)?Object.assign({},s,s.mob):s;}

  let _step=0, _tok=0;

  // ── Demo-Ansicht: Die Tour zeigt alles so, als wäre man angemeldet (auch Gäste, auch ohne Verein, Kader oder Plan).
  // Beim Beenden wird alles zurückgesetzt, danach sieht die Person nur das, was sie wirklich freigeschaltet hat.
  let _demo=null, _shield=null;
  function _isoD(off){const d=new Date();d.setDate(d.getDate()+off);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function _demoOn(){
    if(_demo)return;
    const sid=(window.currentSport&&window.currentSport.id)||'fussball';
    _demo={user:currentUser,club:currentClub,role:currentClubRole,squad:squad,squadAll:squadAll,lanes:currentPlan&&currentPlan.lanes,
      cal:calEntries,ev:teamEvents,resp:teamResp,evReady:termineReady,evLoad:window.termineLoad,subs:window.loadSubmissions,loadCal:window.loadCalendarEntries,calGames:window.belLoadCalendarGames,belLoad:window._belLoad,
      bel:{sport:BEL.sport,kind:BEL.kind,view:BEL.view,venues:BEL.venues,bookings:BEL.bookings,closures:BEL.closures,ready:BEL.ready,venueId:BEL.venueId,t:BEL.t}};
    if(!currentUser) currentUser={id:'tour-demo',email:'',user_metadata:{}};
    if(!currentClub){
      currentClub={id:'tour-demo',name:'Dein Verein',sports:[sid]};
      currentClubRole='trainer';
      const out=sid!=='volleyball'&&sid!=='basketball'&&sid!=='handball';
      const V=[{id:'tv1',kind:out?'outdoor':'indoor',sport:sid,name:out?'Platz 1':'Halle 1',split:'haelfte',part_names:out?['Platz 1 links','Platz 1 rechts']:['Halle links','Halle rechts'],sort_order:1},
               {id:'tv2',kind:out?'outdoor':'indoor',sport:sid,name:out?'Platz 2':'Halle 2',split:'ganz',part_names:[out?'Platz 2':'Halle 2'],sort_order:2}];
      const mk=(id,v,parts,team,a,b,days)=>({id:id,club_id:'tour-demo',venue_id:v,parts:parts,kind:'training',team:team,title:null,spielform:null,start_time:a,end_time:b,repeat_weekly:true,weekdays:days,valid_from:_isoD(-60),valid_until:null,created_by:'x',released_dates:[]});
      const B=[mk('tb1','tv1',[0],'U13','16:30','18:00',[1,2,3,4,5,6,7]),mk('tb2','tv1',[1],'U11','17:00','18:30',[1,2,3,4,5,6,7]),mk('tb3','tv2',[0],'U15','18:00','19:30',[1,2,3,4,5,6,7])];
      window._belLoad=async function(){BEL.closures=[];BEL.ready=true;BEL.venues=V;BEL.bookings=B;};
      BEL.sport=null;BEL.kind=out?'outdoor':'indoor';BEL.view='uebersicht';BEL.venueId=null;
    }
    if(!squad.length){
      squadAll=squad=[{id:'d1',name:'Mia Beispiel',number:'7',position:'Mittelfeld',ageGroup:'U13',sport:sid},
                      {id:'d2',name:'Jonas Muster',number:'1',position:'Torwart',ageGroup:'U13',sport:sid},
                      {id:'d3',name:'Lena Demo',number:'10',position:'Sturm',ageGroup:'U13',sport:sid}];
    }
    if(currentPlan&&!currentPlan.lanes.some(function(l){return l&&l.length;})){
      const pool=(typeof sportExercises==='function'?sportExercises():exercises);
      currentPlan.lanes=currentPlan.lanes.map(function(_,i){const e=pool.find(function(x){return x.section===i;});return e?[{id:e.id}]:[];});
    }
    if(!calEntries.length){
      window.loadCalendarEntries=async function(){calEntries=[{id:'dc1',entry_date:_isoD(-2),name:'Training U13',sport:sid,plan:{name:'Training U13',lanes:[[],[],[],[],[]]}},{id:'dc2',entry_date:_isoD(-5),name:'Passspiel und Torschuss',sport:sid,plan:{name:'Passspiel und Torschuss',lanes:[[],[],[],[],[]]}}];return true;};
      window.belLoadCalendarGames=async function(){};
    }
    if(!teamEvents.length){
      teamEvents=[{id:'dt1',kind:'training',title:'Training U13',day:_isoD(0),start_time:'17:00:00',end_time:'18:30:00',location:'Platz 1',sport:sid,min_players:8,player_ids:null}];
      teamResp={dt1:{d1:{status:'yes'},d2:{status:'no',reason:'krank'},d3:{status:'maybe'}}};
      termineReady=true;
      window.termineLoad=async function(){return true;};
    }
    window.loadSubmissions=async function(){};
    _shield=document.createElement('div');
    _shield.style.cssText='position:fixed;inset:0;z-index:9050;background:transparent;';
    document.body.appendChild(_shield);
  }
  function _demoOff(){
    if(!_demo)return;
    const d=_demo; _demo=null;
    try{ if(typeof closeBelegung==='function')closeBelegung(); if(typeof closeHelpPanel==='function')closeHelpPanel(); }catch(e){}
    currentUser=d.user; currentClub=d.club; currentClubRole=d.role;
    squad=d.squad; squadAll=d.squadAll; if(currentPlan&&d.lanes)currentPlan.lanes=d.lanes;
    teamEvents=d.ev; teamResp=d.resp; termineReady=d.evReady; window.termineLoad=d.evLoad; window.loadSubmissions=d.subs;
    calEntries=d.cal; window.loadCalendarEntries=d.loadCal; window.belLoadCalendarGames=d.calGames; window._belLoad=d.belLoad;
    Object.assign(BEL,d.bel);
    if(_shield){_shield.remove();_shield=null;}
  }

  function _firstVisible(list){
    for(const sel of list.split(',')){
      const els=document.querySelectorAll(sel.trim());
      for(const el of els) if(_visible(el)) return el;
    }
    return null;
  }
  function _getTarget(s){
    s=_eff(s);
    if(!s.target)return null;
    return _firstVisible(s.target)||(s.fallbackTarget?_firstVisible(s.fallbackTarget):null);
  }

  function _positionBubble(target, onDone, step){
    const bubble=document.getElementById('tourBubble');
    const hl=document.getElementById('tourHighlight');
    const arrow=document.getElementById('tourArrow');
    if(!bubble)return;
    if(!target){
      hl.style.display='none';
      bubble.style.left='50%'; bubble.style.top='50%';
      bubble.style.bottom='auto'; bubble.style.transform='translate(-50%,-50%)';
      if(arrow)arrow.style.display='none';
      if(onDone)onDone();
      return;
    }
    // Hohe Ziele (z. B. Angebotskarten am Handy) oben ausrichten, damit die Sprechblase darunter Platz hat
    const _tall=target.getBoundingClientRect().height>window.innerHeight*0.4;
    target.scrollIntoView({behavior:'auto',block:_tall?'start':'center'});
    if(_tall) window.scrollBy(0,-(_mobile()?72:110));
    const _touch=window.matchMedia('(max-width:1024px),(hover:none) and (pointer:coarse)').matches;
    setTimeout(function(){
      const r=target.getBoundingClientRect();
      const vw=window.innerWidth, vh=window.innerHeight;
      const pad=8;
      // Handy/Tablet: Rahmen springt unsichtbar an die neue Stelle und blendet weich ein (flüssiger als Gleiten über den ganzen Bildschirm)
      if(_touch){hl.style.opacity='0';}
      hl.style.display='block';
      hl.style.left=(r.left-pad)+'px'; hl.style.top=(r.top-pad)+'px';
      hl.style.width=(r.width+pad*2)+'px'; hl.style.height=(r.height+pad*2)+'px';
      if(_touch){void hl.offsetWidth; requestAnimationFrame(function(){hl.style.opacity='1';});}
      bubble.style.transform='none';
      const bw=Math.min(bubble.offsetWidth||300,vw-24);
      const spaceBelow=vh-r.bottom, spaceAbove=r.top;
      const bh=bubble.offsetHeight||200;
      let left=Math.max(12,Math.min(r.left,vw-bw-12));
      if(step&&step.align==='right'&&!_mobile()) left=vw-bw-12;
      bubble.style.bottom='auto'; bubble.style.left=left+'px';
      if(spaceBelow>bh+30||spaceBelow>spaceAbove){
        bubble.style.top=Math.max(8,Math.min(r.bottom+14,vh-bh-8))+'px';
        if(arrow){arrow.style.display='block';arrow.style.top='-6px';arrow.style.left=(r.left+r.width/2-left-6)+'px';arrow.style.bottom='auto';}
      } else {
        bubble.style.top=Math.max(8,r.top-14-bh)+'px';
        if(arrow){arrow.style.display='block';arrow.style.bottom='-6px';arrow.style.top='auto';arrow.style.left=(r.left+r.width/2-left-6)+'px';}
      }
      // Passt die Sprechblase nicht neben das Ziel (z. B. sehr hohes Ziel), sitzt sie am unteren Bildschirmrand
      const br0=bubble.getBoundingClientRect();
      if(br0.bottom>vh-8&&spaceBelow<=bh+30&&spaceAbove<=bh+30){
        bubble.style.left=Math.max(12,(vw-bw)/2)+'px';
        bubble.style.top=Math.max(8,vh-bh-(_mobile()?76:16))+'px';
        if(arrow)arrow.style.display='none';
      }
      if(onDone)onDone();
    },_touch?160:300);
  }

  function _updateContent(){
    const s=STEPS[_step];
    document.getElementById('tourStepLabel').textContent='Schritt '+(_step+1)+' / '+STEPS.length;
    const es=_eff(s);
    document.getElementById('tourTitle').textContent=es.title;
    document.getElementById('tourText').innerHTML=es.text;
    const dc=document.getElementById('tourDots');
    if(dc)dc.innerHTML=STEPS.map(function(_,i){return '<span style="width:'+(i===_step?'16':'7')+'px;height:7px;border-radius:4px;background:'+(i===_step?'var(--accent)':'var(--border)')+';display:inline-block;transition:all .2s;"></span>';}).join('');
    const prev=document.getElementById('tourPrevBtn');
    const next=document.getElementById('tourNextBtn');
    if(prev)prev.style.visibility=_step===0?'hidden':'visible';
    if(next)next.textContent=_step===STEPS.length-1?'Fertig ✓':'Weiter →';
  }

  function _renderStep(){
    const s=STEPS[_step];
    const tok=++_tok;
    const bubble=document.getElementById('tourBubble');
    const inner=bubble.firstElementChild;
    // Inhalt kurz ausblenden, Blase und Hervorhebung gleiten danach gemeinsam zum neuen Ziel
    if(inner){inner.style.transition='opacity .16s ease';inner.style.opacity='0';}
    setTimeout(function(){
      if(tok!==_tok)return;
      _updateContent();
      // Hintergrund passend zum Schritt: Belegungsplan und Hilfe nur dort offen, wo sie gebraucht werden
      if(s.page!=='belegung'&&typeof closeBelegung==='function') closeBelegung();
      const _hp=document.getElementById('helpPanel'), _hOpen=!!(_hp&&_hp.classList.contains('open'));
      if(s.help&&!_hOpen&&typeof openHelpPanel==='function') openHelpPanel();
      if(!s.help&&_hOpen&&typeof closeHelpPanel==='function') closeHelpPanel();
      if(s.page&&typeof goPage==='function') goPage(s.page);
      document.body.style.overflow='hidden';
      // Gäste: Das „Bitte zuerst anmelden“-Fenster, das beim Wechsel zum Trainingsplan aufgeht, würde die Tour verdecken
      var _lr=document.getElementById('loginRequiredModal'); if(_lr)_lr.remove();
      const _ring=(s.page==='home'&&s.ring&&window._ringFocus&&window._ringFocus('.home-card--offers'));
      const t0=Date.now();
      (function wait(){
        if(tok!==_tok)return;
        const ready=_ring?(window._ringSettled&&window._ringSettled()||Date.now()-t0>5000):(Date.now()-t0>(s.delay||(s.page?500:0))&&(!s.target||!!_getTarget(s)||Date.now()-t0>2500));
        if(!ready){setTimeout(wait,80);return;}
        _positionBubble(_getTarget(s), function(){ if(inner)inner.style.opacity='1'; }, s);
      })();
    },170);
  }

  window.startTour=function(mode){
    STEPS=ALL_STEPS.filter(function(st){return (mode==='basic'?st.basic:true)&&!(st.mobOnly&&!_mobile());});
    _demoOn();
    document.body.style.overflow='hidden';
    _step=0;
    const bubble=document.getElementById('tourBubble');
    const hl=document.getElementById('tourHighlight');
    bubble.style.transition='none';
    bubble.style.display='block'; bubble.style.opacity='1';
    hl.style.display='block';
    _updateContent();
    _positionBubble(_getTarget(STEPS[0]), function(){
      requestAnimationFrame(function(){ bubble.style.transition='opacity .25s ease'; });
    });
  };
  window.tourStep=function(dir){
    const next=_step+dir;
    if(next>=STEPS.length){endTour();return;}
    if(next<0)return;
    _step=next;
    _renderStep();
  };
  window.addEventListener('resize',function(){
    const b=document.getElementById('tourBubble');
    if(b&&b.style.display==='block') _positionBubble(_getTarget(STEPS[_step]),function(){});
  });
  window.endTour=function(){
    const _wasDemo=!!_demo;
    _demoOff();
    if(_wasDemo&&typeof goPage==='function'){ try{ goPage('home'); if(typeof renderKaderPage==='function')renderKaderPage(); }catch(e){} }
    document.body.style.overflow='';
    document.getElementById('tourBubble').style.display='none';
    document.getElementById('tourHighlight').style.display='none';
  };
})();
