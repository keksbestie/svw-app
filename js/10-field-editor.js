// ══════════════════════════════════════════════════════════════════
// MODUL: FELDDIAGRAMM-EDITOR (HAUPT-CANVAS)
// ══════════════════════════════════════════════════════════════════
// Enthält: den Canvas-basierten Editor zum Zeichnen von taktischen
// Felddiagrammen (Spieler:innen, Bälle, Pfeile, Tore, Material-Symbole) -
// genutzt im Übung-Anlegen-Modal.
// ══════════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════
// FELD-EDITOR
// ══════════════════════════════════════════════════════
const _tennisBallImg = new Image();
_tennisBallImg.src = 'icons/tennis-ball.png';
const _dumbbellImg = new Image();
_dumbbellImg.src = 'icons/equip-dumbbell.png';
const _bikeImg = new Image();
_bikeImg.src = 'icons/equip-bike.png';
const _yogamatImg = new Image();
_yogamatImg.src = 'icons/equip-yogamat.png';
let currentTool='player', canvasObjects=[], undoStack=[], lineCounter=0;
let playerCounters={}, selectedObjIdx=null;
let isDraggingObj=false, dragOffX=0, dragOffY=0;
let isResizing=false, resizeObjIdx=null;
let _lineCurveMode=false, lineCtrl=null, isCtrlDrag=false;
const _LINE_TYPES=['pass','run','dribble','shot'];
let linePhase=0, lineStart=null;
// dribblePoints / isDribbling entfernt (nie genutzt)
let canvasEl=null, ctx=null, _cvInited=false;
let _cvMode='edit'; // 'edit' | 'submit' | 'catalog-edit'
// Multi-select & lasso
let selectedIndices=[], isLasso=false, lassoStart=null, lassoRect=null;
let dragAnchor=null;
// Copy/Paste
let clipboardObjects=[];
// Catalog-edit mode
let _catalogEditExId=null;
// Snap / alignment
let _snapEnabled=false, _gridSize=40;
let _activeSnapLines=[];
// Auto-numbering
let _autoNumber=true;

// ── AUTO-NUMBERING ────────────────────────────────────
function toggleAutoNumber(){
  _autoNumber=!_autoNumber;
  const btn=document.getElementById('tb_autonum');
  if(btn){
    btn.style.background=_autoNumber?'#1a7f4b':'#344736';
    btn.style.color=_autoNumber?'#fff':'#888';
    btn.title=_autoNumber?'Autonummerierung aktiv – klicken zum Deaktivieren':'Autonummerierung aus – klicken zum Aktivieren';
  }
}

function renumberPlayers(){
  if(!_autoNumber) return;
  // Group players by color in canvas order
  const colorGroups={};
  canvasObjects.forEach((o,i)=>{
    if(o.type==='player'){
      if(!colorGroups[o.color]) colorGroups[o.color]=[];
      colorGroups[o.color].push(i);
    }
  });
  // Renumber numeric labels sequentially per color group
  Object.entries(colorGroups).forEach(([col,indices])=>{
    if(col==='#f9a825'&&!_isBasketballSport()) return; // TW/Libero stays special (Basketball hat keinen Sonderspieler)
    let n=1;
    indices.forEach(idx=>{
      const o=canvasObjects[idx];
      if(/^\d+$/.test((o.label||'').trim())) o.label=String(n);
      n++;
    });
    playerCounters[col]=indices.length+1;
  });
}

// Update the selected player's label (in circle) from the context-bar input
function updateSelPlayerLabel(val){
  const idx=selectedIndices.length===1?selectedIndices[0]:selectedObjIdx;
  if(idx===null||idx<0||!canvasObjects[idx]||canvasObjects[idx].type!=='player') return;
  canvasObjects[idx].label=val;
  redraw();
}

// Farbe des ausgewählten Spielers ändern (auch nach dem Setzen)
function updateSelPlayerColor(col){
  const idx=selectedIndices.length===1?selectedIndices[0]:selectedObjIdx;
  if(idx===null||idx<0||!canvasObjects[idx]||canvasObjects[idx].type!=='player'||!col) return;
  const o=canvasObjects[idx];
  if(o.color===col) return;
  pushUndo();
  const bbSp=_isBasketballSport(), wasKeeper=o.color==='#f9a825'&&!bbSp, special=_isVolleyballSport()?'L':'TW';
  o.color=col;
  if(col==='#f9a825'&&!bbSp){ if(/^\d*$/.test((o.label||'').trim())) o.label=special; }
  else if(wasKeeper&&['TW','L'].includes(o.label)) o.label=_autoNumber?'0':'';
  if(_autoNumber) renumberPlayers();
  redraw();
}

// Update the selected player's name (below circle)
// Spieler werden im Editor nicht mehr benannt (keine Namen in Katalog-Übungen); Namen vergibt man im Trainingsplan.
function updateSelPlayerName(val){ /* bewusst ohne Wirkung */ }

// Update the selected line's label
function updateSelLineLabel(val){
  const idx=selectedIndices.length===1?selectedIndices[0]:selectedObjIdx;
  if(idx===null||idx<0) return;
  const o=canvasObjects[idx];
  if(!_LINE_TYPES.includes(o.type)) return;
  o.label=val;
  redraw();
}

// Show/hide label editors in ctx_select based on current selection
function _updatePlayerEdit(){
  const editEl=document.getElementById('ctx_player_edit');
  const lineEditEl=document.getElementById('ctx_line_edit');
  const hintEl=document.getElementById('ctx_sel_hint');
  if(!editEl) return;
  const idx=selectedIndices.length===1?selectedIndices[0]:(selectedObjIdx!==null&&selectedObjIdx>=0?selectedObjIdx:null);
  const o=idx!==null?canvasObjects[idx]:null;
  const isPlayer=o?.type==='player';
  const isLine=!!o&&_LINE_TYPES.includes(o.type);
  editEl.style.display=isPlayer?'flex':'none';
  if(lineEditEl) lineEditEl.style.display=isLine?'flex':'none';
  if(hintEl) hintEl.style.display=(isPlayer||isLine)?'none':'inline';
  if(isPlayer){
    const inp=document.getElementById('playerLabelInput');
    if(inp) inp.value=o.label||'';
    const nameInp=document.getElementById('playerNameInput');
    if(nameInp) nameInp.value=o.name||'';
    const colSel=document.getElementById('playerColorEdit');
    if(colSel) colSel.value=o.color||'';
  }
  if(isLine){
    const inp=document.getElementById('lineLabelInput');
    if(inp) inp.value=o.label||'';
    const cs=document.getElementById('lineCurveSel');
    if(cs) cs.style.display='flex';
    _setCurveBtns('curveSel',!!o.curved);
  }
}

// ── Kurven (quadratische Bezier-Kurve, Kurvenpunkt wirkt als Magnet) ──
function _setCurveBtns(prefix,curved){
  const on='#1a7f4b', off='#344736';
  const a=document.getElementById(prefix+'Straight'), b=document.getElementById(prefix+'Curved');
  if(a){a.style.background=curved?off:on;a.style.color=curved?'#aaa':'#fff';a.textContent=(curved?'\u2610':'\u2611')+' Gerade';}
  if(b){b.style.background=curved?on:off;b.style.color=curved?'#fff':'#aaa';b.textContent=(curved?'\u2611':'\u2610')+' Geschwungen';}
}
function setDrawCurveMode(curved){
  _lineCurveMode=curved; linePhase=0; lineStart=null; lineCtrl=null;
  _syncCurveUI(); redraw();
}
function _syncCurveUI(){
  _setCurveBtns('drawCurve',_lineCurveMode);
  const h=document.getElementById('lineHint');
  if(h) h.textContent=_lineCurveMode?'1. Startpunkt \u2192 2. Kurvenpunkt (zieht die Linie an) \u2192 3. Endpunkt':'1. Startpunkt klicken \u2192 2. Endpunkt klicken';
  const w=document.getElementById('drawCurveWrap');
  if(w) w.style.display='flex';
  _renderLineLegend();
}

// ── Legende der Linien (je Sportart; die aktive Linie ist hervorgehoben) ──
const _LEGEND_ICONS={
  pass:'<svg width="28" height="11" viewBox="0 0 32 12"><line x1="2" y1="6" x2="23" y2="6" stroke="white" stroke-width="2" stroke-linecap="round"/><polygon points="22,2 30,6 22,10" fill="white"/></svg>',
  run:'<svg width="28" height="11" viewBox="0 0 32 12"><line x1="2" y1="6" x2="23" y2="6" stroke="#ffe082" stroke-width="2" stroke-linecap="round" stroke-dasharray="5,3"/><polygon points="22,2 30,6 22,10" fill="#ffe082"/></svg>',
  dribble:'<svg width="28" height="11" viewBox="0 0 32 12"><path d="M2,6 Q5,1 8,6 Q11,11 14,6 Q17,1 20,6" stroke="#81c784" stroke-width="2" fill="none" stroke-linecap="round"/><polygon points="19,2 27,6 19,10" fill="#81c784"/></svg>',
  shot:'<svg width="28" height="11" viewBox="0 0 32 12"><line x1="2" y1="4" x2="22" y2="4" stroke="#ef5350" stroke-width="1.5" stroke-linecap="round"/><line x1="2" y1="8" x2="22" y2="8" stroke="#ef5350" stroke-width="1.5" stroke-linecap="round"/><polygon points="21,1 30,6 21,11" fill="#ef5350"/></svg>'
};
function _lineLegendItems(){
  const sp=(window.currentSport&&window.currentSport.id)||'fussball';
  if(sp==='tennis') return [['run','Laufweg','Bewegung der Spieler:in'],['shot','Angriff','Schlag / Angriffsball']];
  if(sp==='basketball') return [['pass','Pass','Ball wird gepasst'],['run','Laufweg','Lauf ohne Ball'],['dribble','Dribbling','Lauf mit Ball'],['shot','Wurf','Wurf auf den Korb']];
  if(sp==='handball') return [['pass','Pass','Ball wird gespielt'],['run','Laufweg','Lauf ohne Ball'],['dribble','Prellen','Lauf mit Ball (Dribbling)'],['shot','Wurf','Wurf aufs Tor']];
  if(sp==='volleyball') return [['pass','Pass / Zuspiel','Ball wird gespielt'],['run','Laufweg','Lauf ohne Ball'],['shot','Angriff','Angriffsschlag']];
  return [['pass','Passweg','Ball wird gespielt'],['run','Laufweg','Lauf ohne Ball'],['dribble','Dribbling','Lauf mit Ball'],['shot','Schuss','Torschuss']];
}
function _renderLineLegend(){
  const el=document.getElementById('lineLegend'); if(!el) return;
  el.innerHTML=_lineLegendItems().map(([t,name,desc])=>'<span class="ll-item'+(currentTool===t?' ll-on':'')+'" title="'+desc+'">'+_LEGEND_ICONS[t]+'<b>'+name+'</b><i>'+desc+'</i></span>').join('');
}
function setSelLineCurve(curved){
  const idx=selectedIndices.length===1?selectedIndices[0]:selectedObjIdx;
  if(idx===null||idx<0) return;
  const o=canvasObjects[idx];
  if(!o||!_LINE_TYPES.includes(o.type)) return;
  if(!!o.curved===curved) return;
  pushUndo();
  if(curved){
    const mx=(o.x1+o.x2)/2, my=(o.y1+o.y2)/2;
    const dx=o.x2-o.x1, dy=o.y2-o.y1, len=Math.hypot(dx,dy)||1;
    const off=Math.max(24,len*0.25);
    o.curved=true; o.cx=mx-dy/len*off; o.cy=my+dx/len*off;
  } else { o.curved=false; delete o.cx; delete o.cy; }
  _setCurveBtns('curveSel',curved);
  redraw();
}
function _ctrlOf(o){ return (o.curved&&o.cx!==undefined)?{x:o.cx,y:o.cy}:null; }
function _curvePts(x1,y1,cx,cy,x2,y2,n){
  const pts=[]; n=n||40;
  for(let i=0;i<=n;i++){
    const t=i/n,u=1-t;
    pts.push({x:u*u*x1+2*u*t*cx+t*t*x2, y:u*u*y1+2*u*t*cy+t*t*y2});
  }
  return pts;
}
function _trimPts(pts,dist){
  let acc=0;
  for(let i=pts.length-1;i>0;i--){
    const d=Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y);
    if(acc+d>=dist){
      const f=(dist-acc)/d;
      const q={x:pts[i].x+(pts[i-1].x-pts[i].x)*f,y:pts[i].y+(pts[i-1].y-pts[i].y)*f};
      return pts.slice(0,i).concat([q]);
    }
    acc+=d;
  }
  return pts.slice(0,1);
}
function _drawCtrlHandle(o){
  const c=_ctrlOf(o); if(!c) return;
  ctx.save();
  ctx.setLineDash([3,3]); ctx.strokeStyle='rgba(255,224,130,.8)'; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(o.x1,o.y1); ctx.lineTo(c.x,c.y); ctx.lineTo(o.x2,o.y2); ctx.stroke();
  ctx.setLineDash([]); ctx.fillStyle='#ffe082'; ctx.strokeStyle='#333'; ctx.lineWidth=1.5;
  ctx.beginPath(); ctx.arc(c.x,c.y,8,0,Math.PI*2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// ── SNAP / ALIGNMENT ──────────────────────────────────
function toggleGridSnap(){
  _snapEnabled=!_snapEnabled;
  const btn=document.getElementById('tb_snap');
  if(btn){btn.style.background=_snapEnabled?'#1a7f4b':'#344736';btn.style.color=_snapEnabled?'#fff':'#aaa';}
  redraw();
}

function _snapPoint(x,y,excludeIndices){
  const THRESH=14;
  let sx=x, sy=y;
  _activeSnapLines=[];

  if(_snapEnabled){
    // 1. Field-line grid snap (replaces fixed 40px grid)
    const fg=_snapToFieldGrid(x,y);
    if(fg){
      if(fg.snapX) sx=fg.x;
      if(fg.snapY) sy=fg.y;
    } else {
      // Fallback fixed grid
      const gx=Math.round(x/_gridSize)*_gridSize;
      const gy=Math.round(y/_gridSize)*_gridSize;
      if(Math.abs(x-gx)<THRESH) sx=gx;
      if(Math.abs(y-gy)<THRESH) sy=gy;
    }

    // 2. Alignment to other objects (overrides grid snap if closer)
    const others=canvasObjects.filter((_,i)=>!excludeIndices.includes(i)&&canvasObjects[i]?.x!==undefined);
    let bestDX=THRESH, bestDY=THRESH;
    others.forEach(o=>{
      const dx=Math.abs(x-o.x), dy=Math.abs(y-o.y);
      if(dx<bestDX){bestDX=dx;sx=o.x;_activeSnapLines=_activeSnapLines.filter(l=>l.type!=='v');_activeSnapLines.push({type:'v',x:o.x});}
      if(dy<bestDY){bestDY=dy;sy=o.y;_activeSnapLines=_activeSnapLines.filter(l=>l.type!=='h');_activeSnapLines.push({type:'h',y:o.y});}
    });

    // 3. Equal spacing detection (horizontal & vertical)
    // For each pair of objects, if dragged position is at dist*2 from one of them → snap
    for(let a=0;a<others.length;a++){
      for(let b=a+1;b<others.length;b++){
        const oa=others[a], ob=others[b];
        // Horizontal spacing
        const hdist=ob.x-oa.x;
        if(Math.abs(hdist)>8){
          const cand1=ob.x+hdist, cand2=oa.x-hdist;
          if(Math.abs(x-cand1)<THRESH&&Math.abs(y-oa.y)<THRESH*2){sx=cand1;sy=oa.y;_activeSnapLines.push({type:'spacing',x1:oa.x,y1:oa.y,x2:cand1,y2:oa.y,gap:hdist});}
          if(Math.abs(x-cand2)<THRESH&&Math.abs(y-oa.y)<THRESH*2){sx=cand2;sy=oa.y;_activeSnapLines.push({type:'spacing',x1:cand2,y1:oa.y,x2:ob.x,y2:ob.y,gap:-hdist});}
        }
        // Vertical spacing
        const vdist=ob.y-oa.y;
        if(Math.abs(vdist)>8){
          const cand1=ob.y+vdist, cand2=oa.y-vdist;
          if(Math.abs(y-cand1)<THRESH&&Math.abs(x-oa.x)<THRESH*2){sy=cand1;sx=oa.x;_activeSnapLines.push({type:'spacing',x1:oa.x,y1:oa.y,x2:oa.x,y2:cand1,gap:vdist});}
          if(Math.abs(y-cand2)<THRESH&&Math.abs(x-oa.x)<THRESH*2){sy=cand2;sx=oa.x;_activeSnapLines.push({type:'spacing',x1:oa.x,y1:cand2,x2:ob.x,y2:ob.y,gap:-vdist});}
        }
      }
    }
  } else {
    _activeSnapLines=[];
  }
  return{x:sx,y:sy};
}

// Raster: gleichmäßig verteilt, genau auf Spielfeld-Rand und Mittellinie. Zusätzlich liegen Punkte auf den
// Strafraum-/Torraum-/Service-Linien (hellere Punkte), damit Objekte exakt auf den Linien einrasten.
function _gridSpec(ft,W,H,p){
  const uni=(ox,oy,fw,fh,wm,hm,step,cx,cy,kx,ky)=>({ox,oy,fw,fh,wm,hm,step,cx,cy,kx:kx||[],ky:ky||[]});
  if(ft==='full')return uni(p,p,W-p*2,H-p*2,105,68,5,true,true,[5.5,11,16.5,105-16.5,105-11,105-5.5],[34-20.16,34-9.16,34+9.16,34+20.16]);
  if(ft==='half'){
    const s=Math.min((W-p*2)/68,(H-p*2)/52.5),fw=68*s,fh=52.5*s;
    return uni((W-fw)/2,(H-fh)/2,fw,fh,68,52.5,5,true,false,[34-20.16,34-9.16,34+9.16,34+20.16],[52.5-16.5,52.5-11,52.5-5.5]);
  }
  if(ft==='small')return uni(p,p,W-p*2,H-p*2,30,20,2,true,true,[3,27],[6,14]);
  if(ft==='penalty'){
    const s=Math.min((W-p*2)/40.32,(H-p*2)/21),fw=40.32*s,fh=21*s;
    return uni((W-fw)/2,p+(H-p*2-fh)/2,fw,fh,40.32,21,4,true,false,[11,40.32-11],[5.5,11,16.5]);
  }
  if(ft==='sprint'){const fw=W-p*2,fh=H-p*2;return uni(p,p,fw,fh,30,fh/(fw/30),5,false,false);}
  if(_isHandballFt(ft)) return _hbGridSpec(ft,W,H,p,uni);
  if(ft==='vb-full'||ft==='vb-half'||ft==='vb-beach'||ft==='vb-beach-half'){
    const dims={'vb-full':[18,9],'vb-half':[9,9],'vb-beach':[16,8],'vb-beach-half':[8,8]},[wm,hm]=dims[ft];
    const r=_vbFieldRect(ft,W,H,p);
    return uni(r.ox,r.oy,r.fw,r.fh,wm,hm,1,false,false);
  }
  if(_isBbFt(ft)){
    const r=_bbRect(ft,W,H,p),dm=BB_DIMS[ft];
    const three=ft==='bb3-full',kw=three?4.85:4.9,cyg=dm[1]/2;
    const kx=_bbRot(ft)?[7.5-kw/2,7.5+kw/2]:ft==='bb-full'?[5.8,14,22.2]:null,ky=_bbRot(ft)?[dm[1]-5.8]:ft==='bb-full'?[cyg-kw/2,cyg+kw/2]:null;
    return uni(r.ox,r.oy,r.fw,r.fh,dm[0],dm[1],1,false,false,kx,ky);
  }
  if(ft==='tn-full'||ft==='tn-half'||ft==='tn-service'){
    const d={'tn-full':[23.77,10.97],'tn-half':[11.885,10.97],'tn-service':[12.80,8.23]}[ft];
    const b=_tnBase(W,H,p,d[0],d[1]);
    if(ft==='tn-full')return uni(b.ox,b.oy,b.fw,b.fh,d[0],d[1],2,true,true,[11.885-6.4,11.885+6.4],[1.37,d[1]-1.37]);
    if(ft==='tn-half')return uni(b.ox,b.oy,b.fw,b.fh,d[0],d[1],2,false,true,[d[0]-6.4],[1.37,d[1]-1.37]);
    return uni(b.ox,b.oy,b.fw,b.fh,d[0],d[1],2,true,true);
  }
  return uni(p,p,W-p*2,H-p*2,40,25,5,true,true); // neutral / blank
}
// Returns {xs, ys, kx, ky}: xs/ys = gleichmäßiges Raster von Rand zu Rand, kx/ky = Linien des Spielfelds (Pixel)
function _getFieldGrid(){
  if(!canvasEl) return null;
  const W=canvasEl.offsetWidth, H=canvasEl.offsetHeight;
  const ft=document.getElementById('fieldType')?.value||'small';
  const p=Math.round(Math.min(W,H)*0.04);
  const g=_gridSpec(ft,W,H,p);
  const cnt=(m,c)=>{let n=Math.max(2,Math.round(m/g.step));if(c&&n%2)n+=1;return n;};
  const nx=cnt(g.wm,g.cx), ny=cnt(g.hm,g.cy);
  const xs=[], ys=[];
  for(let i=0;i<=nx;i++) xs.push(g.ox+g.fw*i/nx);
  for(let j=0;j<=ny;j++) ys.push(g.oy+g.fh*j/ny);
  const kx=g.kx.map(m=>g.ox+g.fw*m/g.wm), ky=g.ky.map(m=>g.oy+g.fh*m/g.hm);
  return {xs, ys, kx, ky};
}

// Snap x/y to nearest field grid point
function _snapToFieldGrid(x, y){
  const g=_getFieldGrid();
  if(!g) return null;
  const snap=20; // px tolerance
  let sx=null, sy=null, dx=snap, dy=snap;
  g.xs.concat(g.kx).forEach(gx=>{const d=Math.abs(x-gx);if(d<dx){dx=d;sx=gx;}});
  g.ys.concat(g.ky).forEach(gy=>{const d=Math.abs(y-gy);if(d<dy){dy=d;sy=gy;}});
  if(sx===null&&sy===null) return null;
  return {x: sx!==null?sx:x, y: sy!==null?sy:y, snapX:sx!==null, snapY:sy!==null};
}

// Raster nur in der Umgebung von Maus bzw. Finger zeigen (Rest bleibt unsichtbar, Einrasten läuft weiter)
let _gridCursor=null;
const _GRID_R=110;
function _setGridCursor(p){
  if(!_snapEnabled){if(_gridCursor){_gridCursor=null;}return;}
  _gridCursor=p;
  redraw();
}
function _hoverPoint(){
  if(!_gridCursor) return null;
  let x=_gridCursor.x,y=_gridCursor.y,ex=-1;
  if(isDraggingObj&&selectedIndices.length===1&&selectedObjIdx!==null){
    const o=canvasObjects[selectedObjIdx];
    if(o&&o.x!==undefined){x=o.x;y=o.y;ex=selectedObjIdx;}
  } else {
    const sn=_snapToFieldGrid(x,y);
    if(sn){x=sn.x;y=sn.y;}
  }
  return {x,y,ex};
}
function _drawGrid(){
  if(!_snapEnabled||!canvasEl||!ctx||!_gridCursor) return;
  const g=_getFieldGrid(); if(!g) return;
  const c=_gridCursor,R=_GRID_R;
  ctx.save();
  const dot=(x,y,col,r)=>{
    const d=Math.hypot(x-c.x,y-c.y); if(d>R) return;
    ctx.globalAlpha=0.3+0.7*Math.max(0,1-d/R);ctx.fillStyle=col;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  };
  g.xs.forEach(x=>{if(Math.abs(x-c.x)<=R)g.ys.forEach(y=>dot(x,y,'#fff',2.3));});
  ctx.fillStyle='#ffeb78';
  g.kx.forEach(x=>{if(Math.abs(x-c.x)<=R)g.ys.concat(g.ky).forEach(y=>dot(x,y,'#ffeb78',2.6));});
  g.ky.forEach(y=>{if(Math.abs(y-c.y)<=R)g.xs.forEach(x=>dot(x,y,'#ffeb78',2.6));});
  // Der Punkt, auf den gerade eingerastet wird
  const h=_hoverPoint();
  if(h){ctx.globalAlpha=1;ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(h.x,h.y,5,0,Math.PI*2);ctx.stroke();}
  ctx.restore();
}
// Hilfslinie: liegt der Punkt unter Maus/Finger waagerecht, senkrecht oder diagonal in einer Reihe mit Objekten, wird eine Linie gezeigt
function _drawAlignPreview(){
  if(!_snapEnabled||!ctx||!_gridCursor) return;
  const h=_hoverPoint(); if(!h) return;
  const T=2,pts=[];
  canvasObjects.forEach((o,i)=>{
    if(i===h.ex||selectedIndices.includes(i)&&isDraggingObj) return;
    if(o.x!==undefined&&o.y!==undefined) pts.push({x:o.x,y:o.y});
    if(o.x1!==undefined){pts.push({x:o.x1,y:o.y1});pts.push({x:o.x2,y:o.y2});}
    if(o.pts)o.pts.forEach(p=>pts.push({x:p.x,y:p.y}));
  });
  ctx.save();ctx.strokeStyle='rgba(255,224,130,.95)';ctx.fillStyle='rgba(255,224,130,.95)';ctx.lineWidth=1.5;ctx.setLineDash([6,4]);
  let n=0;
  pts.sort((a,b)=>Math.hypot(a.x-h.x,a.y-h.y)-Math.hypot(b.x-h.x,b.y-h.y)).forEach(p=>{
    const dx=p.x-h.x,dy=p.y-h.y; if(Math.hypot(dx,dy)<8||n>=4) return;
    const dir=Math.abs(dy)<T?'h':Math.abs(dx)<T?'v':Math.abs(Math.abs(dx)-Math.abs(dy))<T?'d':null;
    if(!dir) return;
    n++;
    ctx.beginPath();ctx.moveTo(h.x,h.y);ctx.lineTo(p.x,p.y);ctx.stroke();
    ctx.setLineDash([]);ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.stroke();ctx.setLineDash([6,4]);
  });
  ctx.restore();
}

function _drawSnapLines(){
  if(!_activeSnapLines.length||!ctx||!canvasEl) return;
  const W=canvasEl.offsetWidth, H=canvasEl.offsetHeight;
  ctx.save();
  ctx.strokeStyle='rgba(0,200,255,0.85)';
  ctx.lineWidth=1;
  ctx.setLineDash([4,3]);
  _activeSnapLines.forEach(l=>{
    if(l.type==='h'){ctx.beginPath();ctx.moveTo(0,l.y);ctx.lineTo(W,l.y);ctx.stroke();}
    else if(l.type==='v'){ctx.beginPath();ctx.moveTo(l.x,0);ctx.lineTo(l.x,H);ctx.stroke();}
    else if(l.type==='spacing'){
      ctx.setLineDash([]);
      ctx.strokeStyle='rgba(255,200,0,0.9)';
      ctx.beginPath();ctx.moveTo(l.x1,l.y1);ctx.lineTo(l.x2,l.y2);ctx.stroke();
      // Tick marks at ends
      const ang=Math.atan2(l.y2-l.y1,l.x2-l.x1)+Math.PI/2;
      [[l.x1,l.y1],[l.x2,l.y2]].forEach(([tx,ty])=>{
        ctx.beginPath();ctx.moveTo(tx+Math.cos(ang)*5,ty+Math.sin(ang)*5);ctx.lineTo(tx-Math.cos(ang)*5,ty-Math.sin(ang)*5);ctx.stroke();
      });
      ctx.strokeStyle='rgba(0,200,255,0.85)';
      ctx.setLineDash([4,3]);
    }
  });
  ctx.setLineDash([]);
  ctx.restore();
}

function switchImgTab(tab){
  const u=tab==='upload';
  document.getElementById('imgPanelUpload').style.display=u?'block':'none';
  document.getElementById('imgPanelDraw').style.display=u?'none':'block';
  document.getElementById('imgTabUpload').style.background=u?'var(--g)':'none';
  document.getElementById('imgTabUpload').style.color=u?'#fff':'var(--gd2)';
  document.getElementById('imgTabDraw').style.background=u?'none':'var(--g)';
  document.getElementById('imgTabDraw').style.color=u?'var(--gd2)':'#fff';
}

function _updateFieldTypeOptions(){
  const sel=document.getElementById('fieldType');
  if(!sel) return;
  const sport=window.currentSport&&window.currentSport.id;
  const isVb=sport==='volleyball';
  const isTn=sport==='tennis';
  const isBb=sport==='basketball';
  const isHb=sport==='handball';
  // Show/hide options based on sport
  const hbOpts=HB_FIELD_TYPES;
  const vbOpts=['vb-full','vb-half','vb-beach','vb-beach-half'];
  const tnOpts=['tn-full','tn-half','tn-service'];
  const bbOpts=['bb-full','bb-half','bb3-full','bb-neutral'];
  const fbOpts=['full','half','small','neutral','blank','penalty','sprint'];
  const own=isHb?hbOpts:isVb?vbOpts:isTn?tnOpts:isBb?bbOpts:fbOpts; // jede Sportart zeigt nur ihre eigenen Feldarten
  Array.from(sel.options).forEach(opt=>{ opt.hidden=!own.includes(opt.value); });
  // Update Gelb/TW → Gelb/Libero label
  const gelbOpt=document.getElementById('playerColorGelb');
  if(gelbOpt) gelbOpt.textContent=isVb?'● Gelb / Libero':isBb?'● Gelb':'● Gelb / TW';
  // Arrow button visibility: Tennis hides dribble+shot, renames pass→Angriff; Fb/Vb show shot
  const dribbleBtn=document.getElementById('tb_dribble');
  const shotBtn=document.getElementById('tb_shot');
  const passBtn=document.getElementById('tb_pass');
  if(isBb){
    if(dribbleBtn){ dribbleBtn.style.display=''; dribbleBtn.title='Dribbling (2× klicken)'; }
    if(passBtn){ passBtn.style.display=''; passBtn.title='Pass (2× klicken)'; }
    if(shotBtn){ shotBtn.style.display=''; shotBtn.title='Wurf (2× klicken)'; }
  } else if(isTn){
    if(dribbleBtn) dribbleBtn.style.display='none';
    if(passBtn) passBtn.style.display='none';
    if(shotBtn){ shotBtn.style.display=''; shotBtn.title='Angriff (2× klicken)'; }
  } else if(isVb){
    if(dribbleBtn) dribbleBtn.style.display='none';
    if(passBtn){ passBtn.style.display=''; passBtn.title='Passweg (2× klicken)'; }
    if(shotBtn){ shotBtn.style.display=''; shotBtn.title='Angriff (2× klicken)'; }
  } else {
    if(dribbleBtn){ dribbleBtn.style.display=''; dribbleBtn.title='Dribbelweg (2× klicken)'; }
    if(passBtn){ passBtn.style.display=''; passBtn.title='Passweg (2× klicken)'; }
    if(shotBtn){ shotBtn.style.display=''; shotBtn.title='Schuss (2× klicken)'; }
  }
  // Formation buttons: Heim=Weiß/Gast=Rot bei VB, sonst Blau/DunkelRot
  const btnHome=document.getElementById('formationBtnHome');
  const btnAway2=document.getElementById('formationBtnAway');
  if(btnHome){ btnHome.style.background=(isVb||isBb)?'#ffffff':'#1565c0'; btnHome.style.color=(isVb||isBb)?'#111':'#fff'; }
  if(btnAway2){ btnAway2.style.background=(isVb||isBb)?'#e53935':'#b71c1c'; }
  // Hide goal button for volleyball and tennis
  const goalBtn=document.getElementById('tb_goal');
  const goalCtx=document.getElementById('ctx_goal');
  if(goalBtn) goalBtn.style.display=(isVb||isTn||isBb)?'none':'';
  if(goalCtx) goalCtx.style.display=(isVb||isTn||isBb)?'none':'';
  // Torgrößen je Sportart: Handball nur das Handballtor (3 × 2 m), Fußball nur Fußballtore
  const goalSel=document.getElementById('goalType');
  if(goalSel){
    Array.from(goalSel.options).forEach(o=>{o.hidden=isHb?o.value!=='hb':o.value==='hb';});
    const gc=goalSel.options[goalSel.selectedIndex];
    if(gc&&gc.hidden){const fo=Array.from(goalSel.options).find(o=>!o.hidden);if(fo)goalSel.value=fo.value;}
  }
  // Update sport icons
  const ballIcon=isVb?'🏐':isTn?'🎾':isBb?'🏀':isHb?'🤾':'⚽';
  const ballBtn=document.getElementById('tb_ball');
  if(ballBtn) ballBtn.innerHTML=ballIcon;
  const stfIco=document.getElementById('stfIco');
  if(stfIco) stfIco.textContent=ballIcon;
  const submitFieldBtn=document.getElementById('submitFieldBtn');
  if(submitFieldBtn) submitFieldBtn.textContent=ballIcon+' Felddiagramm zeichnen / bearbeiten';
  const exFieldBtn=document.getElementById('exFieldBtn');
  if(exFieldBtn) exFieldBtn.textContent=ballIcon+' Felddiagramm zeichnen / bearbeiten';
  const imgTabDraw=document.getElementById('imgTabDraw');
  if(imgTabDraw) imgTabDraw.textContent=ballIcon+' Felddiagramm';
  const gsIco=document.getElementById('gsIco');
  if(gsIco) gsIco.textContent=ballIcon;
  // If current value is now hidden, switch to first valid option
  const cur=sel.options[sel.selectedIndex];
  if(cur&&cur.hidden&&!(window._ftKeep&&sel.value===window._ftKeep)){ // die eigene Feldart einer bestehenden Übung nie still wechseln
    const first=Array.from(sel.options).find(o=>!o.hidden);
    if(first) sel.value=first.value;
  }
}

function openFieldOverlay(mode){
  _cvMode=mode||'edit';
  // Nur beim Einreichen leeren; im Bearbeiten-Fenster (✏️) und catalog-edit (🎨) sind die Objekte der Übung bereits geladen
  if(mode==='submit'){
    canvasObjects=[]; playerCounters={}; undoStack=[]; linePhase=0; lineStart=null; window._ftKeep='';
    selectedObjIdx=null; selectedIndices=[];
    // Kopie einer Katalog-Übung: Diagramm der Vorlage (bzw. zuletzt übernommene Fassung) zum Weiterzeichnen laden
    // Bereits übernommene Zeichnung (oder Vorlage einer Kopie) wieder laden, damit nichts verloren geht
    if(typeof submitFieldType!=='undefined'&&submitFieldType&&!(typeof submitCopyOf!=='undefined'&&submitCopyOf)){setTimeout(()=>{const ft=document.getElementById('fieldType');if(ft)ft.value=submitFieldType;},0);}
    const _keep=(typeof submitCopyOf!=='undefined'&&submitCopyOf)?(submitCopyOf.curObjs||submitCopyOf.objs):(typeof submitCanvasObjs!=='undefined'?submitCanvasObjs:null);
    if(_keep&&_keep.length) canvasObjects=JSON.parse(JSON.stringify(_keep));
  }
  const ov=document.getElementById('fieldOverlay');
  if(ov) ov.style.display='flex';
  _updateFieldTypeOptions();
  if(mode==='submit' && typeof submitCopyOf!=='undefined' && submitCopyOf){const ft=document.getElementById('fieldType'); if(ft) ft.value=submitCopyOf.fieldType;}
  _cvInited=false;
  setTimeout(()=>initCanvas(false),80);
}

function closeFieldOverlay(){
  const ov=document.getElementById('fieldOverlay');
  if(ov) ov.style.display='none';
}

// Bildschirm gedreht oder Größe geändert: Zeichnung proportional mitnehmen, damit nichts verrutscht
let _cvLastW=0, _cvLastH=0;
function _cvScaleObjs(objs,sx,sy){
  (objs||[]).forEach(o=>{
    ['x','x1','x2','cx'].forEach(k=>{ if(typeof o[k]==='number') o[k]*=sx; });
    ['y','y1','y2','cy'].forEach(k=>{ if(typeof o[k]==='number') o[k]*=sy; });
  });
}
function _cvRelayout(){
  const ov=document.getElementById('fieldOverlay');
  if(!ov||getComputedStyle(ov).display==='none'||!canvasEl||!_cvLastW) return;
  const W=canvasEl.offsetWidth, H=canvasEl.offsetHeight;
  if(!W||!H||(Math.abs(W-_cvLastW)<2&&Math.abs(H-_cvLastH)<2)) return;
  const sx=W/_cvLastW, sy=H/_cvLastH;
  _cvScaleObjs(canvasObjects,sx,sy);
  undoStack=undoStack.map(j=>{ try{ const a=JSON.parse(j); _cvScaleObjs(a,sx,sy); return JSON.stringify(a); }catch(e){ return j; } });
  linePhase=0; lineStart=null; lineCtrl=null; isDribbling=false; dribblePoints=[];
  initCanvas(false);
}
let _cvRelayoutT=null;
['resize','orientationchange'].forEach(ev=>window.addEventListener(ev,()=>{ clearTimeout(_cvRelayoutT); _cvRelayoutT=setTimeout(_cvRelayout,200); }));

function initCanvas(reset){
  canvasEl=document.getElementById('fieldCanvas');
  if(!canvasEl) return;
  const dpr=window.devicePixelRatio||1;
  const W=canvasEl.offsetWidth||800;
  const H=canvasEl.offsetHeight||Math.round(W*0.6);
  canvasEl.width=W*dpr; canvasEl.height=H*dpr;
  _cvLastW=W; _cvLastH=H;
  ctx=canvasEl.getContext('2d');
  ctx.scale(dpr,dpr);
  if(reset){canvasObjects=[];playerCounters={};undoStack=[];selectedObjIdx=null;linePhase=0;lineStart=null;lineCounter=0;}
  redraw();
  if(!_cvInited){attachCvEvents();_cvInited=true;}
}

function cvPos(e){
  const r=canvasEl.getBoundingClientRect();
  return{x:(e.clientX-r.left),y:(e.clientY-r.top)};
}
function cvPosT(t){
  const r=canvasEl.getBoundingClientRect();
  return{x:(t.clientX-r.left),y:(t.clientY-r.top)};
}

// cvMove zeichnet bei Zieh-Vorgängen selbst neu; sonst übernimmt das die Raster-Anzeige
function _cvBusy(){return isResizing||isCtrlDrag||isLasso||isDraggingObj||(linePhase&&lineStart);}
function attachCvEvents(){
  ['mousedown','mousemove','mouseleave','mouseup','contextmenu','dblclick',
   'touchstart','touchmove','touchend'].forEach(ev=>{
    canvasEl.removeEventListener(ev,_cvH[ev]);
    canvasEl.addEventListener(ev,_cvH[ev],{passive:false});
  });
}
const _cvH={
  mousedown: e=>{e.preventDefault();cvDown(cvPos(e));},
  mousemove: e=>{const p=cvPos(e);_gridCursor=_snapEnabled?p:null;cvMove(p);if(_snapEnabled&&!_cvBusy())redraw();},
  mouseleave: e=>{if(_gridCursor){_gridCursor=null;redraw();}},
  mouseup:   e=>cvUp(cvPos(e)),
  contextmenu: e=>{e.preventDefault(); cvRightClick(cvPos(e));},
  dblclick: e=>{linePhase=0;lineStart=null;selectedObjIdx=null;isDribbling=false;dribblePoints=[];redraw();},
  touchstart: e=>{e.preventDefault();const p=cvPosT(e.touches[0]);_gridCursor=_snapEnabled?p:null;cvDown(p);if(_snapEnabled&&!_cvBusy())redraw();},
  touchmove:  e=>{e.preventDefault();const p=cvPosT(e.touches[0]);_gridCursor=_snapEnabled?p:null;cvMove(p);if(_snapEnabled&&!_cvBusy())redraw();},
  touchend:   e=>{e.preventDefault();cvUp(cvPosT(e.changedTouches[0]));if(_gridCursor){_gridCursor=null;redraw();}}
};

// ── HIT TEST ──
function _baseR(o){
  if(o.type==='ball') return 13;
  if(o.type==='goal') return o.subtype==='full'?42:o.subtype==='youth'?28:o.subtype==='hb'?20:18;
  return 14; // equip
}
function _objSc(o){return o.scale||1;}
function _resizeHandlePos(o){
  const sc=_objSc(o), br=_baseR(o);
  return {x:o.x+(br*sc+7), y:o.y};
}
function hitAt(x,y){
  for(let i=canvasObjects.length-1;i>=0;i--){
    const o=canvasObjects[i];
    if((o.type==='player'||o.type==='coach'||o.type==='ball'||o.type==='equip'||o.type==='goal')&&Math.hypot(x-o.x,y-o.y)<22*_objSc(o)) return i;
    if(_LINE_TYPES.includes(o.type)&&_hitLine(o,x,y)) return i;
  }
  return -1;
}
function objectsInRect(rx1,ry1,rx2,ry2){
  const minX=Math.min(rx1,rx2),maxX=Math.max(rx1,rx2);
  const minY=Math.min(ry1,ry2),maxY=Math.max(ry1,ry2);
  const result=[];
  canvasObjects.forEach((o,i)=>{
    if(o.x!==undefined){if(o.x>=minX&&o.x<=maxX&&o.y>=minY&&o.y<=maxY)result.push(i);}
    else if(o.x1!==undefined){const mx=(o.x1+o.x2)/2,my=(o.y1+o.y2)/2;if(mx>=minX&&mx<=maxX&&my>=minY&&my<=maxY)result.push(i);}
  });
  return result;
}
function _hitLine(o,x,y){
  const c=_ctrlOf(o);
  if(!c) return ptNearSeg(x,y,o.x1,o.y1,o.x2,o.y2,12);
  const p=_curvePts(o.x1,o.y1,c.x,c.y,o.x2,o.y2,30);
  for(let i=1;i<p.length;i++) if(ptNearSeg(x,y,p[i-1].x,p[i-1].y,p[i].x,p[i].y,12)) return true;
  return false;
}
function ptNearSeg(px,py,x1,y1,x2,y2,t){
  const dx=x2-x1,dy=y2-y1,l2=dx*dx+dy*dy;
  if(!l2) return Math.hypot(px-x1,py-y1)<t;
  const u=Math.max(0,Math.min(1,((px-x1)*dx+(py-y1)*dy)/l2));
  return Math.hypot(px-x1-u*dx,py-y1-u*dy)<t;
}

// ── EVENTS ──
function cvDown({x,y}){
  const t=currentTool;
  if(t==='select'){
    // Check resize handle first (only for single selection)
    if(selectedIndices.length===1){
      const o=canvasObjects[selectedIndices[0]];
      if(o&&(o.type==='ball'||o.type==='equip'||o.type==='goal')){
        const h=_resizeHandlePos(o);
        if(Math.hypot(x-h.x,y-h.y)<10){
          pushUndo();isResizing=true;resizeObjIdx=selectedIndices[0];selectedObjIdx=selectedIndices[0];return;
        }
      }
    }
    if(selectedIndices.length===1){
      const co=canvasObjects[selectedIndices[0]], cc=co&&_ctrlOf(co);
      if(cc&&Math.hypot(x-cc.x,y-cc.y)<20){ pushUndo(); isCtrlDrag=true; selectedObjIdx=selectedIndices[0]; return; }
    }
    const i=hitAt(x,y);
    if(i>=0){
      // Click on already-selected group → drag whole group
      if(!selectedIndices.includes(i)){
        selectedIndices=[i]; selectedObjIdx=i;
      }
      isDraggingObj=true;
      dragAnchor={x,y};
      const o=canvasObjects[i];
      dragOffX=x-(o.x??o.x1??o.pts?.[0]?.x??0);
      dragOffY=y-(o.y??o.y1??o.pts?.[0]?.y??0);
    } else {
      // Start lasso
      selectedObjIdx=null; selectedIndices=[];
      isLasso=true; lassoStart={x,y}; lassoRect=null;
    }
    redraw(); updateRotCtrl(); return;
  }
  if(t==='erase'){pushUndo();const i=hitAt(x,y);if(i>=0){canvasObjects.splice(i,1);renumberPlayers();redraw();} return;}
  if(t==='pass'||t==='run'||t==='shot'||t==='dribble'){
    if(!linePhase){pushUndo();linePhase=1;lineStart={x,y};}
    else if(_lineCurveMode&&linePhase===1){lineCtrl={x,y};linePhase=2;redraw();}
    else{
      const ob={type:t,x1:lineStart.x,y1:lineStart.y,x2:x,y2:y,label:''};
      if(_lineCurveMode&&lineCtrl){ob.curved=true;ob.cx=lineCtrl.x;ob.cy=lineCtrl.y;}
      canvasObjects.push(ob);linePhase=0;lineStart=null;lineCtrl=null;redraw();
    }
    return;
  }
  const sp=_snapPoint(x,y,[]);
  pushUndo(); placeObj(t,sp.x,sp.y);
}
function cvMove({x,y}){
  if(isResizing&&resizeObjIdx!==null){
    const o=canvasObjects[resizeObjIdx];
    const d=Math.hypot(x-o.x,y-o.y);
    o.scale=Math.max(0.2,Math.min(6,d/_baseR(o)));
    redraw();return;
  }
  // Lasso: update rect
  if(isCtrlDrag&&selectedObjIdx!==null){
    const o=canvasObjects[selectedObjIdx];
    if(o){o.cx=x;o.cy=y;}
    redraw();return;
  }
  if(isLasso&&lassoStart){
    lassoRect={x1:Math.min(lassoStart.x,x),y1:Math.min(lassoStart.y,y),x2:Math.max(lassoStart.x,x),y2:Math.max(lassoStart.y,y)};
    redraw(); return;
  }
  if(isDraggingObj&&selectedIndices.length>0&&dragAnchor){
    if(selectedIndices.length>1){
      // Delta-based multi-drag
      const dX=x-dragAnchor.x, dY=y-dragAnchor.y;
      selectedIndices.forEach(i=>{
        const o=canvasObjects[i]; if(!o)return;
        if(o.x!==undefined){o.x+=dX;o.y+=dY;}
        else if(o.x1!==undefined){o.x1+=dX;o.y1+=dY;o.x2+=dX;o.y2+=dY;if(o.cx!==undefined){o.cx+=dX;o.cy+=dY;}}
        else if(o.pts){o.pts=o.pts.map(p=>({x:p.x+dX,y:p.y+dY}));}
      });
      dragAnchor={x,y};
    } else if(selectedObjIdx!==null){
      // Single-object absolute drag with snap
      const o=canvasObjects[selectedObjIdx];
      if(o.x!==undefined){
        const raw={x:x-dragOffX,y:y-dragOffY};
        const sn=_snapPoint(raw.x,raw.y,[selectedObjIdx]);
        o.x=sn.x;o.y=sn.y;
      }
      else if(o.x1!==undefined&&o.x2!==undefined){const dx=x-dragOffX-o.x1,dy=y-dragOffY-o.y1;o.x1+=dx;o.y1+=dy;o.x2+=dx;o.y2+=dy;if(o.cx!==undefined){o.cx+=dx;o.cy+=dy;}}
      else if(o.pts){const dx=x-dragOffX-(o.pts[0].x||0),dy=y-dragOffY-(o.pts[0].y||0);o.pts=o.pts.map(p=>({x:p.x+dx,y:p.y+dy}));}
    }
    redraw(); return;
  }
  if((currentTool==='pass'||currentTool==='run'||currentTool==='shot'||currentTool==='dribble')&&linePhase&&lineStart){
    redraw();
    if(_lineCurveMode&&linePhase===1){
      ctx.save();ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=1.5;ctx.setLineDash([4,4]);
      ctx.beginPath();ctx.moveTo(lineStart.x,lineStart.y);ctx.lineTo(x,y);ctx.stroke();
      ctx.setLineDash([]);ctx.fillStyle='rgba(255,224,130,.9)';ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();ctx.restore();
      return;
    }
    const cc=(_lineCurveMode&&lineCtrl)?lineCtrl:null;
    ctx.save(); ctx.globalAlpha=0.6;
    if(currentTool==='dribble') drawSnakeLine(lineStart.x,lineStart.y,x,y,false,cc?cc.x:undefined,cc?cc.y:undefined);
    else if(currentTool==='shot') drawDoubleArrowLine(lineStart.x,lineStart.y,x,y,false,cc?cc.x:undefined,cc?cc.y:undefined);
    else drawArrowLine(lineStart.x,lineStart.y,x,y,currentTool,false,cc?cc.x:undefined,cc?cc.y:undefined);
    ctx.restore();
  }
}
function cvUp({x,y}){
  if(isCtrlDrag){isCtrlDrag=false;redraw();return;}
  if(isResizing){isResizing=false;resizeObjIdx=null;redraw();return;}
  if(isDraggingObj){isDraggingObj=false;dragAnchor=null;_activeSnapLines=[];redraw();return;}
  if(isLasso){
    isLasso=false;
    if(lassoRect&&(lassoRect.x2-lassoRect.x1>5||lassoRect.y2-lassoRect.y1>5)){
      selectedIndices=objectsInRect(lassoRect.x1,lassoRect.y1,lassoRect.x2,lassoRect.y2);
      selectedObjIdx=selectedIndices.length===1?selectedIndices[0]:null;
      if(selectedIndices.length>0) showToast(selectedIndices.length+' Objekt'+( selectedIndices.length>1?'e':'')+' ausgewählt');
    }
    lassoRect=null; lassoStart=null;
    redraw(); updateRotCtrl(); return;
  }
}
function cvRightClick({x,y}){
  // Right-click: rotate hit object 22.5° (or currently selected)
  let i=hitAt(x,y);
  if(i<0) i=selectedObjIdx;
  if(i!==null&&i>=0&&canvasObjects[i]){
    const o=canvasObjects[i];
    if(o.angle!==undefined){
      pushUndo();
      o.angle=(o.angle||0)+Math.PI/8; // 22.5°
      selectedObjIdx=i;
      redraw(); updateRotCtrl();
    }
  }
}

// ── PLACE ──
function placeObj(t,x,y){
  if(t==='player'){
    const col=document.getElementById('playerColor')?.value||'#1565c0';
    if(!playerCounters[col])playerCounters[col]=1;
    let lbl;
    if(col==='#f9a825'&&!_isBasketballSport()) lbl=_isVolleyballSport()?'L':'TW';
    else if(_autoNumber) lbl=String(playerCounters[col]++);
    else { lbl=''; playerCounters[col]++; }
    canvasObjects.push({type:'player',x,y,color:col,label:lbl,name:'',angle:0});
  } else if(t==='coach'){
    canvasObjects.push({type:'coach',x,y});
  } else if(t==='ball'){
    canvasObjects.push({type:'ball',x,y,scale:0.5});
  } else if(t==='equip'){
    canvasObjects.push({type:'equip',subtype:document.getElementById('equipType')?.value||'cone',x,y,angle:0,scale:1});
  } else if(t==='goal'){
    const gsub=document.getElementById('goalType')?.value||'mini';
    let gsc=1;
    if(gsub==='hb'&&canvasEl){const ft0=document.getElementById('fieldType')?.value||'hb-full';const hr=_hbFieldRect(_isHandballFt(ft0)?ft0:'hb-full',canvasEl.offsetWidth,canvasEl.offsetHeight,Math.round(Math.min(canvasEl.offsetWidth,canvasEl.offsetHeight)*0.04));gsc=hr.s/10;} // Handballtor 3 m × 2 m im Maßstab des Felds
    canvasObjects.push({type:'goal',subtype:gsub,x,y,angle:0,scale:gsc});
  }
  redraw();
}

// ── TOOLS ──
function setTool(t){
  currentTool=t; linePhase=0; lineStart=null; isDribbling=false; dribblePoints=[];
  document.querySelectorAll('.tb').forEach(b=>b.classList.remove('active'));
  const btn=document.getElementById('tb_'+t); if(btn)btn.classList.add('active');
  updatePlayerColorBtn();
  if(canvasEl)canvasEl.style.cursor=t==='select'?'default':t==='erase'?'cell':'crosshair';
  _updateCtxBar(t);
}

function _updateCtxBar(t){
  const ctxIds=['ctx_player','ctx_equip','ctx_goal','ctx_line','ctx_select'];
  ctxIds.forEach(id=>{const el=document.getElementById(id);if(el)el.style.display='none';});
  const map={player:'ctx_player',ball:null,equip:'ctx_equip',goal:'ctx_goal',
             pass:'ctx_line',run:'ctx_line',dribble:'ctx_line',shot:'ctx_line',select:'ctx_select',erase:null};
  const target=map[t];
  if(target){const el=document.getElementById(target);if(el)el.style.display='flex';}
  if(target==='ctx_line') _syncCurveUI();
  // Rotation bleibt sichtbar wenn bereits aktiv – updateRotCtrl steuert das
}

function updatePlayerColorBtn(){
  const col=document.getElementById('playerColor')?.value||'#1565c0';
  const pc=document.getElementById('tb_player');
  if(pc){
    pc.style.background=col;
    const bright=['#f9a825','#ffffff','#fff176','#e0e0e0'].includes(col);
    const iconCol=bright?'#1a1a1a':'#ffffff';
    pc.querySelectorAll('svg [fill="white"], svg [fill="#1a1a1a"]').forEach(el=>el.setAttribute('fill',iconCol));
    // fallback: set fill on svg directly
    const svg=pc.querySelector('svg');
    if(svg)svg.setAttribute('fill',iconCol);
  }
}

// ── RESAMPLE dribble path ──
function resample(pts,step){
  const out=[pts[0]]; let acc=0;
  for(let i=1;i<pts.length;i++){
    const d=Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y); acc+=d;
    while(acc>=step){acc-=step;const t=acc/d;out.push({x:pts[i].x-t*(pts[i].x-pts[i-1].x),y:pts[i].y-t*(pts[i].y-pts[i-1].y)});}
  }
  return out;
}

// ── REDRAW ──

// ── KEYBOARD DELETE ──────────────────────────────────
document.addEventListener('keydown', function(e){
  const tag = document.activeElement.tagName;
  if(tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  // Delete / Backspace
  if(e.key === 'Delete' || e.key === 'Backspace'){
    const toDelete = selectedIndices.length > 0 ? [...selectedIndices] : (selectedObjIdx !== null && selectedObjIdx >= 0 ? [selectedObjIdx] : []);
    if(toDelete.length){
      pushUndo();
      toDelete.sort((a,b)=>b-a).forEach(i=>canvasObjects.splice(i,1));
      selectedObjIdx=null; selectedIndices=[];
      renumberPlayers();
      redraw(); _updatePlayerEdit();
      showToast(toDelete.length>1?toDelete.length+' Objekte gelöscht':'Objekt gelöscht');
    }
  }
  // Ctrl/Cmd + C — Copy
  if((e.ctrlKey||e.metaKey)&&e.key==='c'){
    const indices=selectedIndices.length>0?selectedIndices:(selectedObjIdx!==null&&selectedObjIdx>=0?[selectedObjIdx]:[]);
    if(indices.length){
      clipboardObjects=indices.map(i=>JSON.parse(JSON.stringify(canvasObjects[i]))).filter(Boolean);
      showToast(clipboardObjects.length+' Objekt'+(clipboardObjects.length>1?'e':'')+' kopiert');
    }
  }
  // Ctrl/Cmd + V — Paste
  if((e.ctrlKey||e.metaKey)&&e.key==='v'){
    if(!clipboardObjects.length) return;
    pushUndo();
    const off=20;
    const pasted=clipboardObjects.map(o=>{const c=JSON.parse(JSON.stringify(o));
      if(c.x!==undefined){c.x+=off;c.y+=off;}
      else if(c.x1!==undefined){c.x1+=off;c.y1+=off;c.x2+=off;c.y2+=off;if(c.cx!==undefined){c.cx+=off;c.cy+=off;}}
      return c;
    });
    const startIdx=canvasObjects.length;
    pasted.forEach(o=>canvasObjects.push(o));
    selectedIndices=pasted.map((_,i)=>startIdx+i);
    selectedObjIdx=selectedIndices.length===1?selectedIndices[0]:null;
    redraw();
    showToast(pasted.length+' Objekt'+(pasted.length>1?'e':'')+' eingefügt');
  }
  // Escape — deselect
  if(e.key==='Escape'){
    selectedIndices=[]; selectedObjIdx=null; isLasso=false; lassoRect=null; redraw();
  }
});

// ── ROTATION CONTROLS ────────────────────────────────
function updateRotCtrl(){
  const ctrl = document.getElementById('rotCtrl');
  const slider = document.getElementById('angleSlider');
  const valEl = document.getElementById('angleVal');
  if(!ctrl) return;
  const singleIdx = selectedIndices.length===1 ? selectedIndices[0] : selectedObjIdx;
  if(singleIdx !== null && singleIdx >= 0 && canvasObjects[singleIdx] && selectedIndices.length<=1){
    const o = canvasObjects[singleIdx];
    if(o.angle !== undefined){
      const deg = Math.round(((o.angle || 0) * 180 / Math.PI) % 360 + 360) % 360;
      ctrl.style.display = 'flex';
      if(slider) slider.value = deg;
      if(valEl) valEl.textContent = deg + '°';
      _updatePlayerEdit(); return;
    }
  }
  ctrl.style.display = 'none';
  _updatePlayerEdit();
}

function setSelAngle(deg){
  if(selectedObjIdx === null || selectedObjIdx < 0) return;
  const o = canvasObjects[selectedObjIdx];
  if(!o || o.angle === undefined) return;
  pushUndo();
  const step = 45;
  const snapped = Math.round(parseFloat(deg) / step) * step;
  o.angle = snapped * Math.PI / 180;
  const valEl = document.getElementById('angleVal');
  if(valEl) valEl.textContent = snapped + '°';
  const slider = document.getElementById('angleSlider');
  if(slider) slider.value = snapped;
  redraw();
}

function rotateSel(deltaDeg){
  if(selectedObjIdx === null || selectedObjIdx < 0) return;
  const o = canvasObjects[selectedObjIdx];
  if(!o || o.angle === undefined) return;
  pushUndo();
  const step = 45 * Math.PI / 180;
  const raw = (o.angle || 0) + deltaDeg * Math.PI / 180;
  o.angle = Math.round(raw / step) * step;
  updateRotCtrl();
  redraw();
}

// Feldbeschriftung im Bild (Canvas): Name uebersetzen, Masse unveraendert (Dezimalpunkt im Englischen)
function fieldLbl(s){
  const m=s.match(/^(.*?)\s{2,}(.+)$/), name=m?m[1]:s;
  let dim=m?m[2]:'';
  const n=typeof dyn==='function'?dyn(name):name;
  if(typeof currentLang!=='undefined'&&currentLang==='en') dim=dim.replace(/(\d),(\d)/g,'$1.$2');
  return dim?n+'  '+dim:n;
}
document.addEventListener('langchange',()=>{ try { if(canvasEl&&typeof redraw==='function'&&document.getElementById('fieldCanvas')) redraw(); } catch(e){} });
function redraw(){
  if(!ctx||!canvasEl) return;
  drawField();
  _drawGrid();
  canvasObjects.forEach((o,i)=>drawObj(o,selectedIndices.includes(i)||i===selectedObjIdx));
  _drawSnapLines();
  _drawAlignPreview();
  // Resize handle only for single selection
  if(selectedIndices.length===1){
    const o=canvasObjects[selectedIndices[0]];
    if(o&&(o.type==='ball'||o.type==='equip'||o.type==='goal')) _drawResizeHandle(o);
  } else if(selectedIndices.length===0&&selectedObjIdx!==null&&selectedObjIdx>=0){
    const o=canvasObjects[selectedObjIdx];
    if(o&&(o.type==='ball'||o.type==='equip'||o.type==='goal')) _drawResizeHandle(o);
  }
  if(selectedIndices.length===1){const so=canvasObjects[selectedIndices[0]]; if(so) _drawCtrlHandle(so);}
  else if(selectedIndices.length===0&&selectedObjIdx!==null&&selectedObjIdx>=0){const so=canvasObjects[selectedObjIdx]; if(so) _drawCtrlHandle(so);}
  if(linePhase&&lineStart){
    ctx.save();ctx.fillStyle='rgba(255,255,255,.7)';ctx.beginPath();ctx.arc(lineStart.x,lineStart.y,5,0,Math.PI*2);ctx.fill();
    if(linePhase===2&&lineCtrl){ctx.fillStyle='rgba(255,224,130,.9)';ctx.beginPath();ctx.arc(lineCtrl.x,lineCtrl.y,5,0,Math.PI*2);ctx.fill();}
    ctx.restore();
  }
  // Draw lasso rectangle
  if(isLasso&&lassoRect){
    ctx.save();
    ctx.strokeStyle='rgba(255,255,255,.85)'; ctx.lineWidth=1.5; ctx.setLineDash([5,4]);
    ctx.fillStyle='rgba(255,255,255,.06)';
    const r=lassoRect;
    ctx.fillRect(r.x1,r.y1,r.x2-r.x1,r.y2-r.y1);
    ctx.strokeRect(r.x1,r.y1,r.x2-r.x1,r.y2-r.y1);
    ctx.setLineDash([]); ctx.restore();
  }
}

// ── FIELD ──
function drawField(){
  const W=canvasEl.offsetWidth||800;
  const H=canvasEl.offsetHeight||Math.round(W*0.6);
  const ft=document.getElementById('fieldType')?.value||'small';
  if(_isHandballFt(ft)){ const ph=Math.round(Math.min(W,H)*0.04); ctx.lineCap='round';ctx.lineJoin='round'; _hbDrawCourt(ft,W,H,ph); return; }
  // Beach volleyball: sand background
  if(ft==='vb-beach'||ft==='vb-beach-half'){
    const bgGrad=ctx.createLinearGradient(0,0,0,H);
    bgGrad.addColorStop(0,'#c8a86a'); bgGrad.addColorStop(.5,'#d8b87a'); bgGrad.addColorStop(1,'#c8a86a');
    ctx.fillStyle=bgGrad; ctx.fillRect(0,0,W,H);
  } else if(ft==='vb-full'||ft==='vb-half'){
    ctx.fillStyle='#1e3f6e'; ctx.fillRect(0,0,W,H);
  } else if(_isBbFt(ft)){
    // Hallenboden: Standard hellgrau mit dunklen Linien (Varianten in BB_FLOORS)
    const bgGrad=ctx.createLinearGradient(0,0,0,H);
    {const b=_bbPal().bg; bgGrad.addColorStop(0,b[0]); bgGrad.addColorStop(.5,b[1]); bgGrad.addColorStop(1,b[2]);}
    ctx.fillStyle=bgGrad; ctx.fillRect(0,0,W,H);
  } else if(ft==='tn-full'||ft==='tn-half'||ft==='tn-service'){
    // Hard court blue
    const bgGrad=ctx.createLinearGradient(0,0,0,H);
    bgGrad.addColorStop(0,'#1a4a7a'); bgGrad.addColorStop(.5,'#1e5490'); bgGrad.addColorStop(1,'#1a4a7a');
    ctx.fillStyle=bgGrad; ctx.fillRect(0,0,W,H);
  } else {
  // Base grass gradient
  const grassGrad=ctx.createLinearGradient(0,0,0,H);
  grassGrad.addColorStop(0,'#2e7d32');
  grassGrad.addColorStop(.5,'#388e3c');
  grassGrad.addColorStop(1,'#2e7d32');
  ctx.fillStyle=grassGrad; ctx.fillRect(0,0,W,H);
  // Mowing stripes
  const stripeCount=12;
  const stripeVert=(ft==='half'||ft==='penalty');
  for(let i=0;i<stripeCount;i++){
    ctx.fillStyle=i%2===0?'rgba(0,0,0,.06)':'rgba(255,255,255,.045)';
    if(stripeVert){
      ctx.fillRect(0,i*(H/stripeCount),W,H/stripeCount);
    } else {
      ctx.fillRect(i*(W/stripeCount),0,W/stripeCount,H);
    }
  }
  }
  // Subtle vignette around edges
  const vig=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.3,W/2,H/2,Math.max(W,H)*.75);
  vig.addColorStop(0,'rgba(0,0,0,0)');
  vig.addColorStop(1,'rgba(0,0,0,.18)');
  ctx.fillStyle=vig; ctx.fillRect(0,0,W,H);
  // Lines
  ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=1.8;ctx.lineCap='round';ctx.lineJoin='round';ctx.setLineDash([]);
  const p=Math.round(Math.min(W,H)*0.04);
  if(ft==='full')drawFull(W,H,p);
  else if(ft==='half')drawHalf(W,H,p);
  else if(ft==='small')drawSmall(W,H,p);
  else if(ft==='penalty')drawPenaltyBox(W,H,p);
  else if(ft==='sprint')drawSprintLane(W,H,p);
  else if(ft==='blank'){/* Freies Feld: nur Rasen, Spielfeld wird mit Hütchen/Toren markiert */}
  else if(ft==='vb-full')drawVbFull(W,H,p);
  else if(ft==='vb-half')drawVbHalf(W,H,p);
  else if(ft==='vb-beach')drawVbBeach(W,H,p);
  else if(ft==='vb-beach-half')drawVbBeachHalf(W,H,p);
  else if(_isBbFt(ft))drawBasketball(ft,W,H,p);
  else if(ft==='tn-full')drawTennisFull(W,H,p);
  else if(ft==='tn-half')drawTennisHalf(W,H,p);
  else if(ft==='tn-service')drawTennisService(W,H,p);
  else drawNeutral(W,H,p);
}

function sr(x,y,w,h){ctx.strokeRect(x,y,w,h);}
function sl(x1,y1,x2,y2){ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
function sc(cx,cy,r,a1=0,a2=Math.PI*2){ctx.beginPath();ctx.arc(cx,cy,r,a1,a2);ctx.stroke();}
function dot(x,y,r=3){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle='rgba(255,255,255,.88)';ctx.fill();}

function drawFull(W,H,p){
  // FIFA 105m(horiz) × 68m(vert). Canvas W=105m axis, H=68m axis.
  const fw=W-p*2,fh=H-p*2;
  const sx=fw/105; // px per meter horizontally
  const sy=fh/68;  // px per meter vertically
  // Border + halfway line
  sr(p,p,fw,fh);
  sl(W/2,p,W/2,H-p);
  dot(W/2,H/2,3.5);
  // Centre circle r=9.15m (same scale in both dirs, use sy for radius)
  sc(W/2,H/2,9.15*sy);
  // Penalty areas: 40.32m wide (vertical) × 16.5m deep (horizontal)
  const paH=40.32*sy, paW=16.5*sx;
  sr(p,(H-paH)/2,paW,paH);           // left PA
  sr(W-p-paW,(H-paH)/2,paW,paH);     // right PA
  // Goal areas: 18.32m wide (vertical) × 5.5m deep (horizontal)
  const gaH=18.32*sy, gaW=5.5*sx;
  sr(p,(H-gaH)/2,gaW,gaH);
  sr(W-p-gaW,(H-gaH)/2,gaW,gaH);
  // Penalty spots: 11m from goal line (horizontal)
  const ps=11*sx;
  dot(p+ps,H/2,3); dot(W-p-ps,H/2,3);
  // Penalty arcs: r=9.15m — use sx so the arc is correctly sized relative to the 105m axis
  ctx.save();ctx.lineWidth=1.5;ctx.strokeStyle='rgba(255,255,255,.72)';
  const arcR=9.15*sx;
  // Left arc — clip to right of PA line
  ctx.save();ctx.beginPath();ctx.rect(p+paW,0,W,H);ctx.clip();
  sc(p+ps,H/2,arcR);ctx.restore();
  // Right arc — clip to left of PA line
  ctx.save();ctx.beginPath();ctx.rect(0,0,W-p-paW,H);ctx.clip();
  sc(W-p-ps,H/2,arcR);ctx.restore();
  ctx.restore();
  // Goals BEHIND goal line (FIFA 7.32m × 2.44m)
  drawGoal(p, H/2, 'full', false, -Math.PI/2);
  drawGoal(W-p, H/2, 'full', false, Math.PI/2);
  // Corner arcs r=1m
  const ca=1*Math.min(sx,sy);
  sc(p,p,ca,0,Math.PI/2);
  sc(W-p,p,ca,Math.PI/2,Math.PI);
  sc(p,H-p,ca,-Math.PI/2,0);
  sc(W-p,H-p,ca,Math.PI,Math.PI*1.5);
}

function drawHalf(W,H,p){
  // Halbfeld FIFA: 68m breit × 52.5m tief — einheitlicher Maßstab, zentriert
  const s=Math.min((W-p*2)/68,(H-p*2)/52.5); // px pro Meter, uniform
  const fw=68*s, fh=52.5*s;
  const ox=(W-fw)/2, oy=(H-fh)/2; // Zentrierung
  // Außenlinien
  sr(ox,oy,fw,fh);
  // Mittellinie (oben)
  sl(ox,oy,ox+fw,oy);
  dot(ox+fw/2,oy,3.5);
  // Mittelkreis-Halbkreis (nur untere Hälfte sichtbar)
  sc(ox+fw/2,oy,9.15*s,0,Math.PI);
  // Strafraum: 40.32m × 16.5m
  const paW=40.32*s, paH=16.5*s;
  sr(ox+(fw-paW)/2, oy+fh-paH, paW, paH);
  // Torraum: 18.32m × 5.5m
  const gaW=18.32*s, gaH=5.5*s;
  sr(ox+(fw-gaW)/2, oy+fh-gaH, gaW, gaH);
  // Elfmeterpunkt
  const ps=11*s;
  dot(ox+fw/2, oy+fh-ps, 3);
  // Elfmeterbogen — nur außerhalb des Strafraums
  ctx.save();ctx.lineWidth=1.5;ctx.strokeStyle='rgba(255,255,255,.72)';
  ctx.beginPath();ctx.rect(0,0,W,oy+fh-paH);ctx.clip();
  sc(ox+fw/2, oy+fh-ps, 9.15*s, 0, Math.PI*2);
  ctx.restore();
  // Tor hinter der Torlinie
  drawGoal(ox+fw/2, oy+fh, 'full', false, Math.PI);
}

function drawSmall(W,H,p){
  const fw=W-p*2,fh=H-p*2;
  sr(p,p,fw,fh); sl(W/2,p,W/2,H-p); dot(W/2,H/2,4);
  const sx=fw/30,sy=fh/20;
  const gaW=3*sx,gaH=8*sy;
  sr(p,(H-gaH)/2,gaW,gaH); sr(W-p-gaW,(H-gaH)/2,gaW,gaH);
}

function drawNeutral(W,H,p){
  const fw=W-p*2,fh=H-p*2;
  sr(p,p,fw,fh); sl(W/2,p,W/2,H-p); sl(p,H/2,W-p,H/2); dot(W/2,H/2,4);
}

// Nur Strafraum — FIFA: 40.32m breit × 16.5m tief
// Canvas: W-Achse=40.32m, H-Achse=16.5m + Tor-Tiefe
function drawPenaltyBox(W,H,p){
  // Strafraum: 40.32m breit, 16.5m tief + Bogen bis 20.15m → 21m Tiefe
  const fieldW=40.32, fieldH=21;
  const s=Math.min((W-p*2)/fieldW,(H-p*2)/fieldH);
  const fw=fieldW*s, fh=fieldH*s;
  const ox=(W-fw)/2, oy=p+(H-p*2-fh)/2;
  const paH=16.5*s;
  // Grundlinie über volle Canvas-Breite
  ctx.save();ctx.strokeStyle='rgba(255,255,255,.72)';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(p,oy);ctx.lineTo(W-p,oy);ctx.stroke();ctx.restore();
  // Strafraum-Seitenlinien + PA-Linie (ohne Torlinie — schon gezeichnet)
  ctx.save();ctx.strokeStyle='rgba(255,255,255,.72)';ctx.lineWidth=1.5;
  ctx.beginPath();
  ctx.moveTo(ox,oy);ctx.lineTo(ox,oy+paH);ctx.lineTo(ox+fw,oy+paH);ctx.lineTo(ox+fw,oy);
  ctx.stroke();ctx.restore();
  // Torraum (18.32m × 5.5m)
  const gaW=18.32*s, gaH=5.5*s;
  sr(ox+(fw-gaW)/2, oy, gaW, gaH);
  // Elfmeterpunkt (11m von Torlinie)
  const ps=11*s;
  dot(ox+fw/2, oy+ps, 3.5);
  // Elfmeterbogen — nur unterhalb der PA-Linie sichtbar
  ctx.save();
  ctx.beginPath();ctx.rect(0,oy+paH,W,H);ctx.clip();
  ctx.lineWidth=1.5;ctx.strokeStyle='rgba(255,255,255,.72)';
  sc(ox+fw/2, oy+ps, 9.15*s, 0, Math.PI*2);
  ctx.restore();
  // Tor proportional zum Maßstab (7.32m × 2.44m)
  const gw=7.32*s, gh=2.44*s, postR=Math.max(1.5,s*0.12);
  const gx=ox+fw/2, gy=oy;
  ctx.save();ctx.translate(gx,gy);
  // Netz-Fill
  ctx.fillStyle='rgba(255,255,255,.06)';
  ctx.fillRect(-gw/2,-gh,gw,gh);
  // Netz-Linien
  ctx.strokeStyle='rgba(255,255,255,.2)';ctx.lineWidth=.6;
  for(let i=1;i<8;i++){ctx.beginPath();ctx.moveTo(-gw/2+i*gw/8,-gh);ctx.lineTo(-gw/2+i*gw/8,0);ctx.stroke();}
  for(let i=1;i<4;i++){ctx.beginPath();ctx.moveTo(-gw/2,-i*gh/4);ctx.lineTo(gw/2,-i*gh/4);ctx.stroke();}
  // Pfosten & Querlatte
  const pg=ctx.createLinearGradient(-postR,0,postR,0);
  pg.addColorStop(0,'#bdbdbd');pg.addColorStop(.35,'#fff');pg.addColorStop(1,'#9e9e9e');
  ctx.strokeStyle=pg;ctx.lineWidth=postR*2;ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(-gw/2,-gh);ctx.lineTo(-gw/2,0);ctx.stroke();
  ctx.beginPath();ctx.moveTo(gw/2,-gh);ctx.lineTo(gw/2,0);ctx.stroke();
  ctx.beginPath();ctx.moveTo(-gw/2,-gh);ctx.lineTo(gw/2,-gh);ctx.stroke();
  ctx.restore();
}

// Sprintbahn — 30m × 5m mit Abstandsmarkierungen alle 5m
function drawSprintLane(W,H,p){
  const fw=W-p*2, fh=H-p*2;
  const sx=fw/30; // px pro Meter entlang 30m
  // Rahmen
  sr(p,p,fw,fh);
  // Abstandsmarkierungen alle 5m
  for(let m=5;m<30;m+=5){
    const x=p+m*sx;
    ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=1.5;
    ctx.setLineDash([4,4]);
    sl(x,p,x,H-p);
    ctx.setLineDash([]);
    // Meter-Beschriftung
    ctx.fillStyle='rgba(255,255,255,.85)';
    ctx.font='bold 11px "Barlow Condensed",sans-serif';
    ctx.textAlign='center';ctx.textBaseline='top';
    ctx.fillText(m+'m', x, p+4);
    ctx.textBaseline='bottom';
    ctx.fillText(m+'m', x, H-p-4);
  }
  // Start- und Endmarkierungen
  ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=2.5;ctx.setLineDash([]);
  sl(p,p,p,H-p);sl(W-p,p,W-p,H-p);
  // Labels
  ctx.fillStyle='rgba(255,255,255,.9)';ctx.font='bold 11px "Barlow Condensed",sans-serif';
  ctx.textAlign='center';ctx.textBaseline='top';
  ctx.fillText('0m', p, p+4);
  ctx.fillText('30m', W-p, p+4);
  ctx.textBaseline='bottom';
  ctx.fillText('0m', p, H-p-4);
  ctx.fillText('30m', W-p, H-p-4);
  // Feldbreite-Label
  ctx.fillStyle='rgba(255,255,255,.3)';ctx.font='bold 10px "Barlow Condensed",sans-serif';
  ctx.textAlign='right';ctx.textBaseline='middle';
  ctx.fillText('5m', W-p-4, H/2);
  ctx.textAlign='left';
  ctx.fillText(fieldLbl('SPRINTBAHN  30m × 5m'), p+4, H/2);
}

// ── VOLLEYBALL FIELDS ─────────────────────────────────

// Net runs vertically on landscape canvas (across the 9m court width = canvas height)
// centerLine: Bodenlinie unter Netz (nur Indoor). beach: weißes Netz statt dunklem.
function _drawVbNetVertical(cx, top, bottom, centerLine=true, beach=false){
  ctx.save();
  ctx.fillStyle = beach ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.18)';
  ctx.fillRect(cx-3, top, 6, bottom-top);
  ctx.strokeStyle = beach ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.18)';
  ctx.lineWidth=0.8; ctx.setLineDash([]);
  for(let y=top+10; y<bottom; y+=14) sl(cx-3,y,cx+3,y);
  ctx.fillStyle='rgba(255,255,255,.9)';
  ctx.fillRect(cx-3, top, 6, 5);
  ctx.strokeStyle='rgba(255,255,255,.7)'; ctx.lineWidth=3; ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(cx,top-8); ctx.lineTo(cx,top); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx,bottom); ctx.lineTo(cx,bottom+8); ctx.stroke();
  if(centerLine){
    ctx.strokeStyle='rgba(255,255,255,.5)'; ctx.lineWidth=1.5;
    sl(cx, top, cx, bottom);
  }
  ctx.restore();
}

// Gibt {ox,oy,fw,fh,s} für jeden VB-Feldtyp zurück — Single Source of Truth für alle Draw- und Formation-Funktionen
function _vbFieldRect(ft, W, H, p){
  const dims = {
    'vb-full':       [18, 9],
    'vb-half':       [9,  9],
    'vb-beach':      [16, 8],
    'vb-beach-half': [8,  8],
  };
  const [wm, hm] = dims[ft] || [18, 9];
  const s = Math.min((W - p*2) / wm, (H - p*2) / hm);
  const fw = wm*s, fh = hm*s;
  return { ox:(W-fw)/2, oy:(H-fh)/2, fw, fh, s };
}

function drawVbFull(W,H,p){
  const {ox,oy,fw,fh,s} = _vbFieldRect('vb-full',W,H,p);
  ctx.strokeStyle='rgba(255,255,255,.95)'; ctx.lineWidth=3; ctx.setLineDash([]);
  sr(ox,oy,fw,fh);
  const atk=3*s;
  ctx.save(); ctx.strokeStyle='rgba(255,255,255,.8)'; ctx.lineWidth=2; ctx.setLineDash([6,4]);
  sl(ox+fw/2-atk, oy, ox+fw/2-atk, oy+fh);
  sl(ox+fw/2+atk, oy, ox+fw/2+atk, oy+fh);
  ctx.restore();
  _drawVbNetVertical(ox+fw/2, oy, oy+fh);
  ctx.fillStyle='rgba(255,255,255,.4)'; ctx.font='bold 10px "Barlow Condensed",sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='bottom';
  ctx.fillText(fieldLbl('VOLLEYBALL  18m × 9m'), W/2, oy-4);
  ctx.textBaseline='top';
  ctx.fillText('3m', ox+fw/2-atk/2, oy+4);
  ctx.fillText('3m', ox+fw/2+atk/2, oy+4);
}

function drawVbHalf(W,H,p){
  const {ox,oy,fw,fh,s} = _vbFieldRect('vb-half',W,H,p);
  ctx.strokeStyle='rgba(255,255,255,.95)'; ctx.lineWidth=3; ctx.setLineDash([]);
  sr(ox,oy,fw,fh);
  _drawVbNetVertical(ox, oy, oy+fh);
  const atk=3*s;
  ctx.save(); ctx.strokeStyle='rgba(255,255,255,.8)'; ctx.lineWidth=2; ctx.setLineDash([6,4]);
  sl(ox+atk, oy, ox+atk, oy+fh);
  ctx.restore();
  ctx.fillStyle='rgba(255,255,255,.4)'; ctx.font='bold 10px "Barlow Condensed",sans-serif';
  ctx.textAlign='left'; ctx.textBaseline='top';
  ctx.fillText('3m', ox+atk/2-8, oy+4);
  ctx.fillText('6m', ox+atk+(fw-atk)/2-8, oy+4);
  ctx.textAlign='center'; ctx.textBaseline='bottom';
  ctx.fillText(fieldLbl('HALBFELD  9m × 9m'), W/2, oy-4);
}

function drawVbBeach(W,H,p){
  const {ox,oy,fw,fh} = _vbFieldRect('vb-beach',W,H,p);
  ctx.strokeStyle='#e53935'; ctx.lineWidth=3; ctx.setLineDash([]);
  sr(ox,oy,fw,fh);
  _drawVbNetVertical(ox+fw/2, oy, oy+fh, false, true);
  ctx.fillStyle='rgba(255,255,255,.5)'; ctx.font='bold 10px "Barlow Condensed",sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='bottom';
  ctx.fillText(fieldLbl('BEACH  16m × 8m'), W/2, oy-4);
}

function drawVbBeachHalf(W,H,p){
  const {ox,oy,fw,fh} = _vbFieldRect('vb-beach-half',W,H,p);
  // Nur die 3 Außenlinien rot (oben, rechts, unten) — Netzseite (links) bleibt weiß
  ctx.strokeStyle='#e53935'; ctx.lineWidth=3; ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(ox, oy); ctx.lineTo(ox+fw, oy);   // oben
  ctx.lineTo(ox+fw, oy+fh);                     // rechts
  ctx.lineTo(ox, oy+fh);                        // unten
  ctx.stroke();
  _drawVbNetVertical(ox, oy, oy+fh, false, true);
  ctx.fillStyle='rgba(255,255,255,.5)'; ctx.font='bold 10px "Barlow Condensed",sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='bottom';
  ctx.fillText(fieldLbl('HALBFELD BEACH  8m × 8m'), W/2, oy-4);
}

// ── BASKETBALL FIELDS ─────────────────────────────────
// Maße nach FIBA (Offizielle Basketballregeln) und FIBA 3x3: Halle 28 × 15 m, 3x3 15 × 11 m.
// Alles in Metern, ein Korb links (Mittelpunkt 1,575 m vor der Grundlinie), Brett 1,80 m breit, 1,20 m vor der Grundlinie.
// Zone 4,90 × 5,80 m (Freiwurflinie), Freiwurfkreis r = 1,80 m, Zone ohne Rempeln r = 1,25 m, Dreierlinie r = 6,75 m (Ecken 0,90 m von der Seitenlinie).
// Bildschirmmaße in m (Breite, Höhe). 3x3: 15 m breit × 11 m tief, Grundlinie unten, Korb unten in der Mitte
const BB_DIMS={'bb-full':[28,15],'bb-half':[15,14],'bb3-full':[15,11],'bb-neutral':[28,15]};
// Halbfeld und 3x3 liegen quer (Grundlinie unten, Korb unten in der Mitte) – mehr Platz auf dem Bildschirm
function _bbRot(ft){return ft==='bb-half'||ft==='bb3-full';}
const BB_BASKET=1.575;
// Hallenboden-Varianten: bg = Verlauf (oben/mitte/unten), line = Linienfarbe, tint = Farbe der Zone
const BB_FLOORS={dark:{bg:['#6c3a37','#764340','#6c3a37'],line:'rgba(255,255,255,.95)',tint:'rgba(255,255,255,.10)'},
  grau:{bg:['#c3c8cc','#cfd4d8','#c3c8cc'],line:'rgba(30,42,50,.92)',tint:'rgba(30,42,50,.08)'},
  hellblau:{bg:['#b7d2e6','#c4dcee','#b7d2e6'],line:'rgba(255,255,255,.98)',tint:'rgba(30,80,130,.12)'}};
var _bbFloor='grau'; // Standard: heller grauer Hallenboden mit dunklen Linien
function _bbPal(){return BB_FLOORS[_bbFloor]||BB_FLOORS.dark;}
function _isBbFt(ft){return ft==='bb-full'||ft==='bb-half'||ft==='bb3-full'||ft==='bb-neutral';}
function _bbRect(ft,W,H,p){
  const [wm,hm]=BB_DIMS[ft];
  // Halbfeld (15×14 m) und 3x3 (15×11 m) teilen sich denselben Maßstab: 15 m sind überall gleich breit, das 3x3-Feld ist nur flacher
  const rm=_bbRot(ft)?[15,14]:[wm,hm];
  const s=Math.min((W-p*2)/rm[0],(H-p*2)/rm[1]), fw=wm*s, fh=hm*s;
  return {ox:(W-fw)/2,oy:(H-fh)/2,fw,fh,s,wm,hm};
}
// Eine Spielfeldhälfte mit dem Korb links (ox,oy = linke obere Ecke, s = Pixel je Meter, hm = Breite des Feldes in m)
function _bbHalfLines(ox,oy,s,wd,cy,three){
  const X=m=>ox+m*s, Y=m=>oy+m*s, bx=BB_BASKET, kw=three?4.85:4.9;
  ctx.save();
  // Zone (Painted Area) leicht getönt
  ctx.fillStyle=_bbPal().tint; ctx.fillRect(X(0),Y(cy-kw/2),5.8*s,kw*s);
  ctx.strokeRect(X(0),Y(cy-kw/2),5.8*s,kw*s);
  if(!three){
    // Freiwurfkreis: durchgezogene Hälfte zum Spielfeld, gestrichelte Hälfte in der Zone
    ctx.beginPath(); ctx.arc(X(5.8),Y(cy),1.8*s,-Math.PI/2,Math.PI/2); ctx.stroke();
    ctx.setLineDash([4,4]); ctx.beginPath(); ctx.arc(X(5.8),Y(cy),1.8*s,Math.PI/2,Math.PI*1.5); ctx.stroke(); ctx.setLineDash([]);
  }
  // Dreierlinie: gerade Stücke 0,90 m von der Seitenlinie + Bogen r = 6,75 m um den Korb
  const dy=Math.min(cy,wd-cy)-0.9, dx=Math.sqrt(6.75*6.75-dy*dy), ang=Math.atan2(dy,dx);
  ctx.beginPath(); ctx.moveTo(X(0),Y(cy-dy)); ctx.lineTo(X(bx+dx),Y(cy-dy));
  ctx.arc(X(bx),Y(cy),6.75*s,-ang,ang); ctx.lineTo(X(0),Y(cy+dy)); ctx.stroke();
  // Zone ohne Rempeln (Halbkreis r = 1,25 m)
  ctx.beginPath(); ctx.moveTo(X(1.2),Y(cy-1.25)); ctx.lineTo(X(bx),Y(cy-1.25)); ctx.arc(X(bx),Y(cy),1.25*s,-Math.PI/2,Math.PI/2); ctx.lineTo(X(1.2),Y(cy+1.25)); ctx.stroke();
  // Brett und Korb
  ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(X(1.2),Y(cy-0.9)); ctx.lineTo(X(1.2),Y(cy+0.9)); ctx.stroke();
  ctx.lineWidth=1.6; ctx.strokeStyle='#ffd54f'; ctx.beginPath(); ctx.moveTo(X(1.2),Y(cy)); ctx.lineTo(X(bx-0.225),Y(cy)); ctx.stroke();
  ctx.beginPath(); ctx.arc(X(bx),Y(cy),0.225*s,0,Math.PI*2); ctx.stroke();
  ctx.restore();
}
function drawBasketball(ft,W,H,p){
  const {ox,oy,fw,fh,s,wm,hm}=_bbRect(ft,W,H,p);
  const three=ft==='bb3-full', wd=hm, cy=hm/2;
  ctx.strokeStyle=_bbPal().line; ctx.lineWidth=2.4; ctx.setLineDash([]);
  ctx.save(); ctx.beginPath(); ctx.rect(ox-1,oy-1,fw+2,fh+2); ctx.clip();
  if(ft==='bb-full'){
    sr(ox,oy,fw,fh); sl(ox+fw/2,oy,ox+fw/2,oy+fh); sc(ox+fw/2,oy+fh/2,1.8*s);
    _bbHalfLines(ox,oy,s,wd,cy,three);
    ctx.translate(ox+fw,oy); ctx.scale(-1,1); ctx.translate(-ox,-oy); // rechte Hälfte gespiegelt
    _bbHalfLines(ox,oy,s,wd,cy,three);
  } else if(ft==='bb-neutral'){
    sr(ox,oy,fw,fh); // neutrales Feld: nur der Rand, keine Spielfeldlinien
  } else if(ft==='bb-half'){
    // Halbfeld quer: Grundlinie unten, Korb unten in der Mitte, oben der halbe Mittelkreis
    ctx.save(); ctx.translate(ox,oy+fh); ctx.rotate(-Math.PI/2);
    ctx.strokeRect(0,0,fh,fw);
    _bbHalfLines(0,0,s,15,7.5,false);
    ctx.beginPath(); ctx.arc(fh,fw/2,1.8*s,Math.PI/2,Math.PI*1.5); ctx.stroke();
    ctx.restore();
  } else {
    // 3x3: Grundlinie unten (Zeichnung um 90° gedreht), Korb unten in der Mitte
    ctx.save(); ctx.translate(ox,oy+fh); ctx.rotate(-Math.PI/2);
    ctx.strokeRect(0,0,fh,fw);
    _bbHalfLines(0,0,s,15,7.5,true);
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle=_bbFloor==='dark'?'rgba(255,255,255,.5)':'rgba(30,42,50,.6)'; ctx.font='bold 10px "Barlow Condensed",sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='bottom';
  const lbl={'bb-full':'BASKETBALL  28m × 15m','bb-half':'HALBFELD  15m × 14m','bb-neutral':'NEUTRAL  28m × 15m','bb3-full':'3x3  15m × 11m'}[ft];
  ctx.fillText(fieldLbl(lbl),W/2,oy-4);
}

// ── DRAW OBJECTS ──
function _drawLineLabel(x1,y1,x2,y2,label){
  if(!label) return;
  // Place label near the arrow end, slightly offset perpendicular
  const a=Math.atan2(y2-y1,x2-x1);
  const d=18; // distance back from tip
  const lx=x2-Math.cos(a)*d - Math.sin(a)*8;
  const ly=y2-Math.sin(a)*d + Math.cos(a)*8;
  ctx.save();
  ctx.font='bold 11px Barlow Condensed, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillStyle='rgba(255,255,255,.7)';
  ctx.fillText(label,lx+0.5,ly+0.5);
  ctx.fillStyle='#111';
  ctx.fillText(label,lx,ly);
  ctx.restore();
}
function drawObj(o,sel){
  const _c=_ctrlOf(o), _cx=_c?_c.x:undefined, _cy=_c?_c.y:undefined;
  if(o.type==='pass')     {drawArrowLine(o.x1,o.y1,o.x2,o.y2,'pass',sel,_cx,_cy);_drawLineLabel(_c?_c.x:o.x1,_c?_c.y:o.y1,o.x2,o.y2,o.label);}
  else if(o.type==='run') {drawArrowLine(o.x1,o.y1,o.x2,o.y2,'run',sel,_cx,_cy);_drawLineLabel(_c?_c.x:o.x1,_c?_c.y:o.y1,o.x2,o.y2,o.label);}
  else if(o.type==='dribble') {drawSnakeLine(o.x1,o.y1,o.x2,o.y2,sel,_cx,_cy);_drawLineLabel(_c?_c.x:o.x1,_c?_c.y:o.y1,o.x2,o.y2,o.label);}
  else if(o.type==='shot')    {drawDoubleArrowLine(o.x1,o.y1,o.x2,o.y2,sel,_cx,_cy);_drawLineLabel(_c?_c.x:o.x1,_c?_c.y:o.y1,o.x2,o.y2,o.label);}
  else if(o.type==='player')  drawPlayer(o.x,o.y,o.label,o.color,sel,o.angle||0,o.name||'');
  else if(o.type==='coach')   drawCoach(o.x,o.y,sel);
  else if(o.type==='ball')    drawBall(o.x,o.y,sel,_objSc(o));
  else if(o.type==='equip')   drawEquip(o.x,o.y,o.subtype,sel,o.angle||0,_objSc(o));
  else if(o.type==='goal')    drawGoal(o.x,o.y,o.subtype,sel,o.angle||0,_objSc(o));
}
function _drawResizeHandle(o){
  const h=_resizeHandlePos(o);
  ctx.save();
  ctx.fillStyle='#fff'; ctx.strokeStyle='#333'; ctx.lineWidth=1.5;
  ctx.shadowColor='rgba(0,0,0,.3)'; ctx.shadowBlur=3;
  ctx.beginPath();
  // Kleines Quadrat als Resize-Handle
  ctx.rect(h.x-4,h.y-4,8,8);
  ctx.fill(); ctx.stroke();
  // Diagonaler Pfeil-Hinweis
  ctx.shadowBlur=0; ctx.strokeStyle='#555'; ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(h.x-2,h.y+2);ctx.lineTo(h.x+2,h.y-2);ctx.stroke();
  ctx.restore();
}

// ── Arrow lines (pass / run) ──
function drawArrowLine(x1,y1,x2,y2,kind,sel,cx,cy){
  const isRun=kind==='run';
  const col=sel?'#555':'#111';
  const len=Math.hypot(x2-x1,y2-y1);
  if(len<4) return;
  ctx.save();
  // Shadow for depth
  ctx.shadowColor='rgba(0,0,0,.35)'; ctx.shadowBlur=3; ctx.shadowOffsetY=1;
  // Line
  ctx.strokeStyle=col; ctx.lineWidth=isRun?2:2.2;
  ctx.setLineDash(isRun?[9,5]:[]);
  ctx.lineCap='round';
  const curved=cx!==undefined;
  ctx.beginPath(); ctx.moveTo(x1,y1);
  if(curved) ctx.quadraticCurveTo(cx,cy,x2,y2); else ctx.lineTo(x2,y2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Arrowhead — solid filled triangle
  const a=curved?Math.atan2(y2-cy,x2-cx):Math.atan2(y2-y1,x2-x1);
  const aw=isRun?15:12, ah=isRun?0.38:0.38;
  ctx.shadowBlur=0;
  ctx.fillStyle=col;
  ctx.beginPath();
  ctx.moveTo(x2,y2);
  ctx.lineTo(x2-aw*Math.cos(a-ah), y2-aw*Math.sin(a-ah));
  ctx.lineTo(x2-aw*0.4*Math.cos(a), y2-aw*0.4*Math.sin(a));
  ctx.lineTo(x2-aw*Math.cos(a+ah), y2-aw*Math.sin(a+ah));
  ctx.closePath(); ctx.fill();
  // Start dot
  ctx.fillStyle=col; ctx.beginPath(); ctx.arc(x1,y1,2.5,0,Math.PI*2); ctx.fill();
  ctx.restore();
}

// ── Double-arrow line (Schuss / Angriff) ──
function drawDoubleArrowLine(x1,y1,x2,y2,sel,cx,cy){
  const col=sel?'#555':'#111';
  const len=Math.hypot(x2-x1,y2-y1);
  if(len<4) return;
  const curved=cx!==undefined;
  const a=curved?Math.atan2(y2-cy,x2-cx):Math.atan2(y2-y1,x2-x1);
  const off=3, aw=20, ah=0.42;
  let pts=curved?_curvePts(x1,y1,cx,cy,x2,y2,40):[{x:x1,y:y1},{x:x2,y:y2}];
  pts=_trimPts(pts,aw*0.9);
  ctx.save();
  ctx.shadowColor='rgba(0,0,0,.35)'; ctx.shadowBlur=3; ctx.shadowOffsetY=1;
  ctx.strokeStyle=col; ctx.lineWidth=2; ctx.lineCap='round'; ctx.lineJoin='round';
  [1,-1].forEach(sg=>{
    ctx.beginPath();
    pts.forEach((p,i)=>{
      const q=pts[Math.min(i+1,pts.length-1)], r=pts[Math.max(i-1,0)];
      const ta=Math.atan2(q.y-r.y,q.x-r.x);
      const px=p.x-Math.sin(ta)*off*sg, py=p.y+Math.cos(ta)*off*sg;
      if(i===0) ctx.moveTo(px,py); else ctx.lineTo(px,py);
    });
    ctx.stroke();
  });
  ctx.shadowBlur=0; ctx.fillStyle=col;
  ctx.beginPath();
  ctx.moveTo(x2,y2);
  ctx.lineTo(x2-aw*Math.cos(a-ah), y2-aw*Math.sin(a-ah));
  ctx.lineTo(x2-aw*0.4*Math.cos(a), y2-aw*0.4*Math.sin(a));
  ctx.lineTo(x2-aw*Math.cos(a+ah), y2-aw*Math.sin(a+ah));
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ── Dribble / sine wave line ──
function drawSnakeLine(x1,y1,x2,y2,sel,cx,cy){
  if(cx!==undefined) _drawSineCurve(x1,y1,cx,cy,x2,y2,sel?'#555':'#111');
  else _drawSine(x1,y1,x2,y2,sel?'#555':'#111',1);
}
// Dribbelweg als Kurve: Schlangenlinie entlang der Bezier-Kurve (gleiche Welle wie bei der geraden Linie)
function _drawSineCurve(x1,y1,cx,cy,x2,y2,col){
  const base=_curvePts(x1,y1,cx,cy,x2,y2,160);
  const cum=[0];
  for(let i=1;i<base.length;i++) cum.push(cum[i-1]+Math.hypot(base[i].x-base[i-1].x,base[i].y-base[i-1].y));
  const len=cum[cum.length-1]; if(len<4) return;
  const waves=Math.max(2,Math.round(len/28)), amp=4, aw=13, ah=0.35;
  const endS=Math.max(0,len-aw*0.6);
  ctx.save();
  ctx.shadowColor='rgba(0,0,0,.2)'; ctx.shadowBlur=2; ctx.shadowOffsetY=1;
  ctx.strokeStyle=col; ctx.lineWidth=1.2; ctx.lineCap='round'; ctx.lineJoin='round';
  ctx.beginPath();
  let started=false;
  for(let i=0;i<base.length;i++){
    if(cum[i]>endS) break;
    const q=base[Math.min(i+1,base.length-1)], r0=base[Math.max(i-1,0)];
    const ta=Math.atan2(q.y-r0.y,q.x-r0.x);
    const off=amp*Math.sin(cum[i]/len*waves*Math.PI*2);
    const px=base[i].x-Math.sin(ta)*off, py=base[i].y+Math.cos(ta)*off;
    if(!started){ctx.moveTo(px,py);started=true;} else ctx.lineTo(px,py);
  }
  ctx.stroke();
  ctx.shadowBlur=0;
  ctx.fillStyle=col; ctx.beginPath(); ctx.arc(x1,y1,3,0,Math.PI*2); ctx.fill();
  const a=Math.atan2(y2-cy,x2-cx);
  ctx.beginPath();
  ctx.moveTo(x2,y2);
  ctx.lineTo(x2-aw*Math.cos(a-ah), y2-aw*Math.sin(a-ah));
  ctx.lineTo(x2-aw*0.4*Math.cos(a), y2-aw*0.4*Math.sin(a));
  ctx.lineTo(x2-aw*Math.cos(a+ah), y2-aw*Math.sin(a+ah));
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawSinePreview(x1,y1,x2,y2,col){
  _drawSine(x1,y1,x2,y2,'#111',0);
}
function _drawSine(x1,y1,x2,y2,col,solid){
  const len=Math.hypot(x2-x1,y2-y1); if(len<4) return;
  const ang=Math.atan2(y2-y1,x2-x1);
  const waves=Math.max(2,Math.round(len/28));
  const amp=4;
  const steps=150;
  const aw=13, ah=0.35;
  ctx.save();
  ctx.translate(x1,y1); ctx.rotate(ang);
  ctx.shadowColor='rgba(0,0,0,.2)'; ctx.shadowBlur=2; ctx.shadowOffsetY=1;
  ctx.strokeStyle=col; ctx.lineWidth=1.2; ctx.lineCap='round'; ctx.lineJoin='round';
  ctx.beginPath();
  for(let i=0;i<=steps;i++){
    const t=i/steps;
    const px=t*(len-aw*0.6); // Welle endet vor Pfeilspitze
    const py=amp*Math.sin(t*waves*Math.PI*2);
    i===0?ctx.moveTo(px,py):ctx.lineTo(px,py);
  }
  ctx.stroke();
  ctx.shadowBlur=0;
  // Start dot
  ctx.fillStyle=col; ctx.beginPath(); ctx.arc(0,0,3,0,Math.PI*2); ctx.fill();
  // Pfeilspitze immer in Reiserichtung (+x lokal = ang in Weltkoordinaten)
  ctx.fillStyle=col;
  ctx.beginPath();
  ctx.moveTo(len,0);
  ctx.lineTo(len-aw*Math.cos(-ah), -aw*Math.sin(-ah));
  ctx.lineTo(len-aw*0.4, 0);
  ctx.lineTo(len-aw*Math.cos(ah), -aw*Math.sin(ah));
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawRawPath(pts,col){
  if(pts.length<2) return;
  ctx.save();ctx.strokeStyle=col;ctx.lineWidth=2;
  ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();ctx.restore();
}

// ── Player ──
function drawPlayer(x,y,lbl,col,sel,ang,name){
  const R=15;
  ctx.save();
  ctx.translate(x,y); ctx.rotate(ang);

  // Drop shadow
  ctx.shadowColor='rgba(0,0,0,.55)'; ctx.shadowBlur=9; ctx.shadowOffsetY=3;
  ctx.fillStyle=col;
  ctx.beginPath(); ctx.arc(0,0,R,0,Math.PI*2); ctx.fill();
  ctx.shadowBlur=0; ctx.shadowOffsetY=0;

  // Viewing-direction crescent — ring segment at outer edge only (center stays clear)
  const Ri=R*0.62; // inner radius: center bleibt frei, Ring dicker
  const a1=-Math.PI*0.85, a2=-Math.PI*0.15;
  ctx.fillStyle='#111';
  ctx.beginPath();
  ctx.arc(0,0,R,a1,a2);       // äußerer Bogen vorwärts
  ctx.arc(0,0,Ri,a2,a1,true); // innerer Bogen rückwärts
  ctx.closePath();
  ctx.fill();

  // Clean outer border
  ctx.strokeStyle=sel?'#ffe082':'rgba(255,255,255,.92)';
  ctx.lineWidth=sel?2.8:2;
  ctx.beginPath(); ctx.arc(0,0,R,0,Math.PI*2); ctx.stroke();

  // Label — always upright regardless of player rotation
  const bright=['#f9a825','#fff176','#ffffff','#e0e0e0'].includes(col);
  ctx.save(); ctx.rotate(-ang);
  ctx.fillStyle=bright?'#111':'#fff';
  ctx.font=`bold ${lbl&&lbl.length>2?8:11}px "Barlow Condensed",sans-serif`;
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(lbl||'',0,0);
  ctx.restore();

  // Selection halo
  if(sel){
    ctx.strokeStyle='rgba(255,224,130,.55)'; ctx.lineWidth=1.5;
    ctx.setLineDash([3,3]);
    ctx.beginPath(); ctx.arc(0,0,R+5,0,Math.PI*2); ctx.stroke();
    ctx.setLineDash([]);
  }

  // Name below circle (unrotated — always horizontal)
  if(name){
    ctx.restore(); // undo rotation so name stays upright
    ctx.save();
    ctx.translate(x,y);
    ctx.font='bold 10px "Barlow Condensed",sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='top';
    // Readable outline
    ctx.strokeStyle='rgba(255,255,255,0.85)'; ctx.lineWidth=3; ctx.lineJoin='round';
    ctx.strokeText(name,0,R+3);
    ctx.fillStyle='#111';
    ctx.fillText(name,0,R+3);
    ctx.restore();
    return;
  }

  ctx.restore();
}

// ── TENNIS FIELDS ─────────────────────────────────
// Court length 23.77m runs horizontally, width 10.97m vertically.
// Net = vertical line at horizontal center.

function _tnBase(W,H,p,cL,cW){
  const s=Math.min((W-p*2)/cL,(H-p*2)/cW);
  return {s, fw:cL*s, fh:cW*s, ox:(W-cL*s)/2, oy:(H-cW*s)/2};
}

function drawTennisFull(W,H,p){
  const {s,fw,fh,ox,oy}=_tnBase(W,H,p,23.77,10.97);
  const alley=1.37*s, svcD=6.40*s;
  const netX=ox+fw/2, midY=oy+fh/2;
  // Outer border (doubles boundary)
  sr(ox,oy,fw,fh);
  // Singles sidelines (horizontal, parallel to length)
  sl(ox,oy+alley,ox+fw,oy+alley);
  sl(ox,oy+fh-alley,ox+fw,oy+fh-alley);
  // Net (dashed vertical)
  ctx.save();ctx.setLineDash([5,4]);ctx.lineWidth=2.5;
  sl(netX,oy,netX,oy+fh);
  ctx.setLineDash([]);ctx.restore();
  // Service lines (vertical, within singles width)
  sl(netX-svcD,oy+alley,netX-svcD,oy+fh-alley);
  sl(netX+svcD,oy+alley,netX+svcD,oy+fh-alley);
  // Center service lines (horizontal)
  sl(netX-svcD,midY,netX,midY);
  sl(netX,midY,netX+svcD,midY);
  // Center marks on baselines (short horizontal ticks)
  const cm=Math.max(0.15*s,5);
  sl(ox,midY,ox+cm,midY);
  sl(ox+fw-cm,midY,ox+fw,midY);
  ctx.fillStyle='rgba(255,255,255,.4)'; ctx.font='bold 10px "Barlow Condensed",sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='bottom';
  ctx.fillText(fieldLbl('TENNIS  23,77m × 10,97m'), W/2, oy-4);
}

function drawTennisHalf(W,H,p){
  // One side: baseline (left) to net (right), full doubles width
  const {s,fw,fh,ox,oy}=_tnBase(W,H,p,11.885,10.97);
  const alley=1.37*s, svcD=6.40*s;
  const netX=ox+fw, midY=oy+fh/2;
  // Border
  sr(ox,oy,fw,fh);
  // Singles sidelines (horizontal)
  sl(ox,oy+alley,ox+fw,oy+alley);
  sl(ox,oy+fh-alley,ox+fw,oy+fh-alley);
  // Net (dashed, right edge)
  ctx.save();ctx.setLineDash([5,4]);ctx.lineWidth=2.5;
  sl(netX,oy,netX,oy+fh);
  ctx.setLineDash([]);ctx.restore();
  // Service line (vertical)
  sl(netX-svcD,oy+alley,netX-svcD,oy+fh-alley);
  // Center service line (horizontal)
  sl(netX-svcD,midY,netX,midY);
  // Center mark on baseline
  const cm=Math.max(0.15*s,5);
  sl(ox,midY,ox+cm,midY);
  ctx.fillStyle='rgba(255,255,255,.4)'; ctx.font='bold 10px "Barlow Condensed",sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='bottom';
  ctx.fillText(fieldLbl('HALBFELD  11,89m × 10,97m'), W/2, oy-4);
}

function drawTennisService(W,H,p){
  // T-to-T: both service boxes, 12.80m × 8.23m (singles width)
  const {s,fw,fh,ox,oy}=_tnBase(W,H,p,12.80,8.23);
  const netX=ox+fw/2, midY=oy+fh/2;
  // Border (service lines = left/right edges, singles sidelines = top/bottom)
  sr(ox,oy,fw,fh);
  // Net (dashed)
  ctx.save();ctx.setLineDash([5,4]);ctx.lineWidth=2.5;
  sl(netX,oy,netX,oy+fh);
  ctx.setLineDash([]);ctx.restore();
  // Center service lines (horizontal)
  sl(ox,midY,netX,midY);
  sl(netX,midY,ox+fw,midY);
  ctx.fillStyle='rgba(255,255,255,.4)'; ctx.font='bold 10px "Barlow Condensed",sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='bottom';
  ctx.fillText(fieldLbl('T-FELD  12,80m × 8,23m'), W/2, oy-4);
}

// ── Ball ──
function _isVolleyballSport(){
  const ft=document.getElementById('fieldType')?.value||'';
  return ft==='vb-full'||ft==='vb-half'||ft==='vb-beach'||ft==='vb-beach-half'||
    (window.currentSport&&window.currentSport.id==='volleyball');
}
function _isBasketballSport(){
  const ft=document.getElementById('fieldType')?.value||'';
  return _isBbFt(ft)||(window.currentSport&&window.currentSport.id==='basketball');
}
function _isTennisSport(){
  const ft=document.getElementById('fieldType')?.value||'';
  return ft==='tn-full'||ft==='tn-half'||ft==='tn-service'||
    (window.currentSport&&window.currentSport.id==='tennis');
}

function drawTennisBall(x,y,sel,sc){
  const R=13, s=sc||1;
  ctx.save();
  ctx.translate(x,y);
  if(sel){
    ctx.strokeStyle='#ffe082';ctx.lineWidth=2;ctx.setLineDash([3,3]);
    ctx.beginPath();ctx.arc(0,0,(R+4)*s,0,Math.PI*2);ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.shadowColor='rgba(0,0,0,.5)';ctx.shadowBlur=7;ctx.shadowOffsetY=3;
  // Clip to circle to cut out white background from image
  ctx.beginPath();ctx.arc(0,0,R*s,0,Math.PI*2);ctx.clip();
  ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  const d=R*2*s;
  if(_tennisBallImg.complete&&_tennisBallImg.naturalWidth){
    ctx.drawImage(_tennisBallImg,-R*s,-R*s,d,d);
  } else {
    // Fallback while image loads
    ctx.fillStyle='#bcd600';ctx.fill();
    _tennisBallImg.onload=()=>redraw&&redraw();
  }
  ctx.restore();
}

// Trainer:in / Coach: schwarzes Dreieck mit weißem C
function drawCoach(x,y,sel){
  ctx.save();
  ctx.translate(x,y);
  ctx.shadowColor='rgba(0,0,0,.55)'; ctx.shadowBlur=9; ctx.shadowOffsetY=3;
  ctx.fillStyle='#111';
  ctx.beginPath(); ctx.moveTo(0,-17); ctx.lineTo(16,13); ctx.lineTo(-16,13); ctx.closePath(); ctx.fill();
  ctx.shadowBlur=0; ctx.shadowOffsetY=0;
  ctx.strokeStyle=sel?'#ffe082':'rgba(255,255,255,.92)'; ctx.lineWidth=sel?2.5:1.8; ctx.lineJoin='round'; ctx.stroke();
  ctx.fillStyle='#fff'; ctx.font='900 15px Barlow Condensed, Arial, sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText('C',0,4);
  ctx.restore();
}
// Echte Bälle (Fußball, Volleyball) aus den Sport-Bildern – gut erkennbar, mit Rand und Schatten
var _fbBallImg=new Image(); _fbBallImg.src='/icons/sport-fussball.png';
var _vbBallImg=new Image(); _vbBallImg.src='/icons/sport-volleyball.png';
var _bbBallImg=new Image(); _bbBallImg.src='/icons/basketball-ball.png'; // orangener Basketball ohne Schriftzug
function _drawSportBall(x,y,sel,sc,img){
  const R=13, s=sc||1, r=R*s;
  ctx.save();
  ctx.translate(x,y);
  if(sel){
    ctx.strokeStyle='#ffe082'; ctx.lineWidth=2; ctx.setLineDash([3,3]);
    ctx.beginPath(); ctx.arc(0,0,r+4,0,Math.PI*2); ctx.stroke();
    ctx.setLineDash([]);
  }
  // Schatten und weiße Scheibe als Untergrund
  ctx.shadowColor='rgba(0,0,0,.55)'; ctx.shadowBlur=7; ctx.shadowOffsetY=3;
  ctx.fillStyle='#fff';
  ctx.beginPath(); ctx.arc(0,0,r,0,Math.PI*2); ctx.fill();
  ctx.shadowBlur=0; ctx.shadowOffsetY=0; ctx.shadowColor='transparent';
  ctx.save();
  ctx.beginPath(); ctx.arc(0,0,r,0,Math.PI*2); ctx.clip();
  if(img.complete&&img.naturalWidth){
    ctx.drawImage(img,-r,-r,r*2,r*2);
  } else {
    img.onload=()=>{ if(typeof redraw==='function') redraw(); };
  }
  ctx.restore();
  // dunkler Rand für Kontrast
  ctx.strokeStyle='#111'; ctx.lineWidth=1.8;
  ctx.beginPath(); ctx.arc(0,0,r,0,Math.PI*2); ctx.stroke();
  ctx.restore();
}
function drawBall(x,y,sel,sc){
  if(_isVolleyballSport()){ drawVolleyball(x,y,sel,sc); return; }
  if(_isBasketballSport()){ _drawSportBall(x,y,sel,sc,_bbBallImg); return; }
  if(_isTennisSport()){ drawTennisBall(x,y,sel,sc); return; }
  if(_isHandballSport()){ drawHandball(x,y,sel,sc); return; }
  _drawSportBall(x,y,sel,sc,_fbBallImg);
}

function drawVolleyball(x,y,sel,sc){
  _drawSportBall(x,y,sel,sc,_vbBallImg);
}

// ── Equipment ──
function drawEquip(x,y,sub,sel,ang,sc){
  ctx.save();
  ctx.translate(x,y); ctx.rotate(ang||0); ctx.scale(sc||1,sc||1);
  ctx.shadowColor='rgba(0,0,0,.35)'; ctx.shadowBlur=5; ctx.shadowOffsetY=2;

  if(sub==='cone'||sub==='cone-orange'||sub==='cone-yellow'||sub==='cone-blue'||sub==='cone-red'||sub==='cone-green'||sub==='cone-white'){
    const cols={'cone':'#e65100','cone-orange':'#e65100','cone-yellow':'#f9a825','cone-blue':'#1565c0','cone-red':'#c62828','cone-green':'#2e7d32','cone-white':'#eeeeee'};
    const cc=cols[sub]||'#e65100';
    // Flatter cone — top cut off (trapezoid, no sharp tip)
    ctx.fillStyle=cc;
    ctx.beginPath();
    ctx.moveTo(-3,-9); ctx.lineTo(3,-9); // flat top
    ctx.lineTo(8,5); ctx.lineTo(-8,5); ctx.closePath(); ctx.fill();
    // Flat base
    ctx.shadowBlur=0;
    ctx.fillStyle='rgba(0,0,0,.5)';
    ctx.beginPath(); ctx.ellipse(0,7,10,3,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle=cc;
    ctx.beginPath(); ctx.ellipse(0,6.5,9,2.5,0,0,Math.PI*2); ctx.fill();

  } else if(sub==='pole'){
    ctx.strokeStyle='#fdd835'; ctx.lineWidth=3; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(0,-22); ctx.lineTo(0,20); ctx.stroke();
    ctx.shadowBlur=0;
    ctx.fillStyle='#f9a825';
    ctx.beginPath(); ctx.ellipse(0,20,5,2,0,0,Math.PI*2); ctx.fill();

  } else if(sub==='hurdle'){
    ctx.shadowBlur=0;
    ctx.fillStyle='#111';
    ctx.fillRect(-12,-3,2.5,11); ctx.fillRect(9.5,-3,2.5,11);
    ctx.fillRect(-14,8,6,2); ctx.fillRect(8,8,6,2);
    ctx.fillStyle='#fdd835';
    ctx.fillRect(-12,-5,24,4.5);

  } else if(sub==='ladder'){
    const lw=11, lh=52, rungs=7;
    ctx.shadowBlur=0;
    // Rails — uniform color
    ctx.strokeStyle='#fdd835'; ctx.lineWidth=2.5; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(-lw/2,-lh/2); ctx.lineTo(-lw/2,lh/2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(lw/2,-lh/2); ctx.lineTo(lw/2,lh/2); ctx.stroke();
    ctx.lineWidth=2;
    const gap=lh/rungs;
    for(let i=0;i<=rungs;i++){
      const ry=Math.round(-lh/2+i*gap);
      ctx.beginPath(); ctx.moveTo(-lw/2,ry); ctx.lineTo(lw/2,ry); ctx.stroke();
    }

  } else if(sub==='ring'){
    ctx.shadowBlur=0;
    ctx.strokeStyle='#fdd835'; ctx.lineWidth=5;
    ctx.beginPath(); ctx.arc(0,0,12,0,Math.PI*2); ctx.stroke();

  } else if(sub==='dumbbell'){
    ctx.shadowBlur=0;
    const sz=32;
    if(_dumbbellImg.complete&&_dumbbellImg.naturalWidth){
      ctx.drawImage(_dumbbellImg,-sz/2,-sz/2,sz,sz);
    } else { _dumbbellImg.onload=()=>redraw&&redraw(); }

  } else if(sub==='bike'){
    ctx.shadowBlur=0;
    const sz=40;
    if(_bikeImg.complete&&_bikeImg.naturalWidth){
      ctx.drawImage(_bikeImg,-sz/2,-sz/2,sz,sz);
    } else { _bikeImg.onload=()=>redraw&&redraw(); }

  } else if(sub==='yogamat'){
    ctx.shadowBlur=0;
    const sz=44;
    if(_yogamatImg.complete&&_yogamatImg.naturalWidth){
      ctx.drawImage(_yogamatImg,-sz/2,-sz/2,sz,sz);
    } else { _yogamatImg.onload=()=>redraw&&redraw(); }
  }

  if(sel){
    ctx.shadowBlur=0;
    ctx.strokeStyle='rgba(255,224,130,.6)'; ctx.lineWidth=1.2; ctx.setLineDash([3,3]);
    ctx.strokeRect(-18,-26,36,52); ctx.setLineDash([]);
  }
  ctx.restore();
}

// ── Goal with realistic net ──
function drawGoal(x,y,sub,sel,ang,sc){
  ctx.save();
  ctx.translate(x,y); ctx.rotate(ang); ctx.scale(sc||1,sc||1);
  if(sub==='hb'){ drawHandballGoal(sel); ctx.restore(); return; } // Handballtor: eigene, realistische Zeichnung
  // FIFA-Proportionen: Grosstor 7.32m, Jugendtor 5m, Minitor 3m
  // Handballtor 3 m × 2 m: 30 × 20 px bei Maßstab 1 (Feld und Tor werden über sc gemeinsam skaliert)
  const [gw,gh]=sub==='hb'?[30,20]:sub==='mini'?[28,20]:sub==='youth'?[48,28]:[76,36];
  const postR=sub==='full'?3:2;

  // Drop shadow
  ctx.shadowColor='rgba(0,0,0,.5)'; ctx.shadowBlur=10; ctx.shadowOffsetY=4;
  ctx.fillStyle='rgba(0,0,0,.01)'; // trigger shadow
  ctx.fillRect(-gw/2-postR,-gh-postR,gw+postR*2,gh+postR);

  ctx.shadowBlur=0; ctx.shadowOffsetY=0;

  // Net fill
  ctx.fillStyle=sel?'rgba(255,224,130,.07)':'rgba(255,255,255,.06)';
  ctx.beginPath();
  ctx.moveTo(-gw/2+postR,0);
  ctx.lineTo(-gw/2+postR,-gh+postR);
  ctx.lineTo(gw/2-postR,-gh+postR);
  ctx.lineTo(gw/2-postR,0);
  ctx.closePath(); ctx.fill();

  // Net lines — fine grid
  const nc=sel?'rgba(255,224,130,.3)':'rgba(255,255,255,.25)';
  ctx.strokeStyle=nc; ctx.lineWidth=.7; ctx.setLineDash([]);
  const vn=sub==='hb'?6:sub==='mini'?5:sub==='youth'?8:12;
  const hn=sub==='hb'?4:sub==='mini'?4:sub==='youth'?5:7;
  for(let i=1;i<vn;i++){
    const nx=-gw/2+postR+i*((gw-postR*2)/vn);
    ctx.beginPath(); ctx.moveTo(nx,0); ctx.lineTo(nx,-gh+postR); ctx.stroke();
  }
  for(let i=1;i<hn;i++){
    const ny=-i*((gh-postR)/hn);
    ctx.beginPath(); ctx.moveTo(-gw/2+postR,ny); ctx.lineTo(gw/2-postR,ny); ctx.stroke();
  }
  // Diagonal depth lines
  ctx.strokeStyle=sel?'rgba(255,224,130,.1)':'rgba(255,255,255,.08)';
  ctx.lineWidth=.5;
  ctx.beginPath(); ctx.moveTo(-gw/2+postR,0); ctx.lineTo(0,-gh*.55); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(gw/2-postR,0); ctx.lineTo(0,-gh*.55); ctx.stroke();

  // Posts and crossbar — solid white
  ctx.strokeStyle=sel?'#ffe082':'#ffffff';
  ctx.lineWidth=postR*2; ctx.lineCap='round'; ctx.lineJoin='round';
  ctx.shadowColor='rgba(0,0,0,.5)'; ctx.shadowBlur=5; ctx.shadowOffsetY=2;
  // Left post
  ctx.beginPath(); ctx.moveTo(-gw/2,-gh); ctx.lineTo(-gw/2,0); ctx.stroke();
  // Right post
  ctx.beginPath(); ctx.moveTo(gw/2,-gh); ctx.lineTo(gw/2,0); ctx.stroke();
  // Crossbar
  ctx.beginPath(); ctx.moveTo(-gw/2,-gh); ctx.lineTo(gw/2,-gh); ctx.stroke();

  // Post end caps
  ctx.shadowBlur=0; ctx.shadowOffsetY=0;
  ctx.fillStyle=sel?'#ffe082':'#ffffff';
  ctx.beginPath(); ctx.arc(-gw/2,-gh,postR,0,Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(gw/2,-gh,postR,0,Math.PI*2); ctx.fill();

  // Ground line
  ctx.strokeStyle=sel?'rgba(255,224,130,.7)':'rgba(255,255,255,.6)';
  ctx.lineWidth=1.5;
  ctx.beginPath(); ctx.moveTo(-gw/2,0); ctx.lineTo(gw/2,0); ctx.stroke();

  // Selection halo
  if(sel){
    ctx.shadowBlur=0;
    ctx.strokeStyle='rgba(255,224,130,.45)'; ctx.lineWidth=1.2; ctx.setLineDash([4,4]);
    ctx.strokeRect(-gw/2-8,-gh-8,gw+16,gh+16); ctx.setLineDash([]);
  }
  ctx.restore();
}

// ── UNDO/CLEAR/EXPORT ──
function pushUndo(){undoStack.push(JSON.stringify(canvasObjects));if(undoStack.length>40)undoStack.shift();}
function undoDraw(){if(!undoStack.length){showToast('Nichts rückgängig');return;}canvasObjects=JSON.parse(undoStack.pop());redraw();}
function clearCanvas(){if(!confirm('Diagramm leeren?'))return;pushUndo();canvasObjects=[];playerCounters={};lineCounter=0;linePhase=0;lineStart=null;isDribbling=false;dribblePoints=[];selectedObjIdx=null;redraw();}

// ── CROP DIALOG ──────────────────────────────────────
let _cropImg=null, _cropRect={x:0,y:0,w:0,h:0};
let _cropHandle=null, _cropDragStart=null, _cropRectStart=null;
let _cropCallback=null, _cropCvEl=null, _cropCtx2=null, _cropSrcCanvas=null;
const _HSIZE=12;

function _getCropBounds(){
  if(!canvasEl||!canvasObjects.length)return null;
  const W=canvasEl.offsetWidth, H=canvasEl.offsetHeight;
  let x0=W,y0=H,x1=0,y1=0;
  canvasObjects.forEach(o=>{
    if(_LINE_TYPES.includes(o.type)){
      const _cc=_ctrlOf(o);
      const _p=_cc?_curvePts(o.x1,o.y1,_cc.x,_cc.y,o.x2,o.y2,20):[{x:o.x1,y:o.y1},{x:o.x2,y:o.y2}];
      _p.forEach(p=>{x0=Math.min(x0,p.x);y0=Math.min(y0,p.y);x1=Math.max(x1,p.x);y1=Math.max(y1,p.y);});
    } else if(o.x!==undefined){
      const r=_baseR(o)*_objSc(o)+8;
      x0=Math.min(x0,o.x-r);y0=Math.min(y0,o.y-r);
      x1=Math.max(x1,o.x+r);y1=Math.max(y1,o.y+r);
    }
  });
  const pad=48;
  return{
    x:Math.max(0,x0-pad), y:Math.max(0,y0-pad),
    w:Math.min(W,x1+pad)-Math.max(0,x0-pad),
    h:Math.min(H,y1+pad)-Math.max(0,y0-pad),
    origW:W, origH:H
  };
}

function _drawCropOverlay(){
  if(!_cropCtx2||!_cropImg)return;
  const dW=_cropCvEl.offsetWidth, dH=_cropCvEl.offsetHeight;
  _cropCtx2.clearRect(0,0,dW,dH);
  _cropCtx2.drawImage(_cropImg,0,0,dW,dH);
  const{x,y,w,h}=_cropRect;
  _cropCtx2.fillStyle='rgba(0,0,0,.55)';
  _cropCtx2.fillRect(0,0,dW,dH);
  // punch out crop area
  _cropCtx2.save();
  _cropCtx2.globalCompositeOperation='destination-out';
  _cropCtx2.fillStyle='rgba(0,0,0,1)';
  _cropCtx2.fillRect(x,y,w,h);
  _cropCtx2.restore();
  // redraw image in crop area on top
  _cropCtx2.drawImage(_cropImg,
    x/_cropCvEl.offsetWidth*_cropImg.width,
    y/_cropCvEl.offsetHeight*_cropImg.height,
    w/_cropCvEl.offsetWidth*_cropImg.width,
    h/_cropCvEl.offsetHeight*_cropImg.height,
    x,y,w,h);
  // border
  _cropCtx2.strokeStyle='#fff';
  _cropCtx2.lineWidth=2;
  _cropCtx2.strokeRect(x,y,w,h);
  // corner handles
  [[x,y],[x+w,y],[x,y+h],[x+w,y+h]].forEach(([hx,hy])=>{
    _cropCtx2.fillStyle='#fff';
    _cropCtx2.beginPath();
    _cropCtx2.arc(hx,hy,_HSIZE/2,0,Math.PI*2);
    _cropCtx2.fill();
  });
}

function _cropPos(e){
  const r=_cropCvEl.getBoundingClientRect();
  const sx=_cropCvEl.offsetWidth/r.width;
  return{x:(e.clientX-r.left)*sx, y:(e.clientY-r.top)*sx};
}

function _cropHit(px,py){
  const{x,y,w,h}=_cropRect, t=_HSIZE;
  if(Math.hypot(px-x,py-y)<t)return'nw';
  if(Math.hypot(px-(x+w),py-y)<t)return'ne';
  if(Math.hypot(px-x,py-(y+h))<t)return'sw';
  if(Math.hypot(px-(x+w),py-(y+h))<t)return'se';
  if(px>x&&px<x+w&&py>y&&py<y+h)return'move';
  return null;
}

function _openCropDialog(fullDataUrl, autoBounds, callback){
  _cropCallback=callback;
  _cropSrcCanvas=canvasEl;
  openMod('cropMod');
  setTimeout(()=>{
    _cropCvEl=document.getElementById('cropCanvas');
    const img=new Image();
    img.onload=()=>{
      _cropImg=img;
      const dpr=window.devicePixelRatio||1;
      const dW=_cropCvEl.offsetWidth;
      const dH=Math.round(dW*(img.height/img.width));
      _cropCvEl.width=dW*dpr; _cropCvEl.height=dH*dpr;
      _cropCvEl.style.height=dH+'px';
      _cropCtx2=_cropCvEl.getContext('2d');
      _cropCtx2.scale(dpr,dpr);
      if(autoBounds){
        const sx=dW/autoBounds.origW, sy=dH/autoBounds.origH;
        _cropRect={x:autoBounds.x*sx,y:autoBounds.y*sy,w:autoBounds.w*sx,h:autoBounds.h*sy};
      } else {
        _cropRect={x:0,y:0,w:dW,h:dH};
      }
      _drawCropOverlay();
      _cropCvEl.onmousedown=e=>{
        const p=_cropPos(e);
        _cropHandle=_cropHit(p.x,p.y);
        _cropDragStart=p; _cropRectStart={..._cropRect};
      };
      _cropCvEl.onmousemove=e=>{
        const p=_cropPos(e);
        if(!_cropHandle){
          const h=_cropHit(p.x,p.y);
          _cropCvEl.style.cursor=h==='move'?'grab':h?'nwse-resize':'crosshair';
          return;
        }
        const dx=p.x-_cropDragStart.x, dy=p.y-_cropDragStart.y;
        const r={..._cropRectStart};
        const dW2=_cropCvEl.offsetWidth, dH2=_cropCvEl.offsetHeight, MIN=40;
        if(_cropHandle==='move'){
          r.x=Math.max(0,Math.min(dW2-r.w,r.x+dx));
          r.y=Math.max(0,Math.min(dH2-r.h,r.y+dy));
        } else {
          if(_cropHandle==='nw'){r.x+=dx;r.y+=dy;r.w-=dx;r.h-=dy;}
          else if(_cropHandle==='ne'){r.w+=dx;r.y+=dy;r.h-=dy;}
          else if(_cropHandle==='sw'){r.x+=dx;r.w-=dx;r.h+=dy;}
          else if(_cropHandle==='se'){r.w+=dx;r.h+=dy;}
          if(r.w<MIN){r.w=MIN;if(_cropHandle.includes('w'))r.x=_cropRectStart.x+_cropRectStart.w-MIN;}
          if(r.h<MIN){r.h=MIN;if(_cropHandle.includes('n'))r.y=_cropRectStart.y+_cropRectStart.h-MIN;}
          r.x=Math.max(0,r.x); r.y=Math.max(0,r.y);
          if(r.x+r.w>dW2)r.w=dW2-r.x;
          if(r.y+r.h>dH2)r.h=dH2-r.y;
        }
        _cropRect=r; _drawCropOverlay();
      };
      _cropCvEl.onmouseup=()=>{_cropHandle=null;};
      _cropCvEl.ontouchstart=e=>{e.preventDefault();const t=e.touches[0];_cropCvEl.onmousedown({clientX:t.clientX,clientY:t.clientY});};
      _cropCvEl.ontouchmove=e=>{e.preventDefault();const t=e.touches[0];_cropCvEl.onmousemove({clientX:t.clientX,clientY:t.clientY});};
      _cropCvEl.ontouchend=()=>{_cropHandle=null;};
    };
    img.src=fullDataUrl;
  },80);
}

function confirmCrop(){
  if(!_cropCallback)return;
  const dpr=window.devicePixelRatio||1;
  const dW=_cropCvEl.offsetWidth, dH=_cropCvEl.offsetHeight;
  // Map crop rect (in dialog display pixels) → original canvas CSS pixels
  const origW=_cropSrcCanvas?_cropSrcCanvas.offsetWidth:(_cropImg?_cropImg.width/dpr:dW);
  const origH=_cropSrcCanvas?_cropSrcCanvas.offsetHeight:(_cropImg?_cropImg.height/dpr:dH);
  const scaleX=origW/dW, scaleY=origH/dH;
  const cssCropX=_cropRect.x*scaleX, cssCropY=_cropRect.y*scaleY;
  const cssCropW=_cropRect.w*scaleX, cssCropH=_cropRect.h*scaleY;
  // Physical pixels on source canvas (full DPR resolution)
  const sx=Math.round(cssCropX*dpr), sy=Math.round(cssCropY*dpr);
  const sw=Math.round(cssCropW*dpr), sh=Math.round(cssCropH*dpr);
  const off=document.createElement('canvas');
  off.width=sw; off.height=sh;
  const src=_cropSrcCanvas||_cropImg;
  off.getContext('2d').drawImage(src,sx,sy,sw,sh,0,0,sw,sh);
  const croppedUrl=off.toDataURL('image/png');
  closeMod('cropMod');
  _cropCallback(croppedUrl);
}

function exportCanvas(){
  if(!canvasEl){showToast('Kein Feld','err');return;}
  canvasObjects.forEach(o=>{ if(o&&o.type==='player'&&o.name) o.name=''; }); // keine Spielernamen in Übungen
  selectedObjIdx=null; selectedIndices=[]; redraw();
  const fullDataUrl=canvasEl.toDataURL('image/png');
  const autoBounds=canvasObjects.length?_getCropBounds():null;

  _openCropDialog(fullDataUrl, autoBounds, (croppedUrl)=>{
    if(_cvMode==='submit'){
      submitCanvasData=croppedUrl;
      submitCanvasObjs=JSON.parse(JSON.stringify(canvasObjects));
      submitCanvasSize=canvasEl?{w:canvasEl.offsetWidth,h:canvasEl.offsetHeight}:null;
      submitFieldType=document.getElementById('fieldType')?.value||'small';
      if(typeof submitCopyOf!=='undefined' && submitCopyOf) submitCopyOf.curObjs=JSON.parse(JSON.stringify(canvasObjects));
      const wrap=document.getElementById('sPreviewWrap');
      const img=document.getElementById('sPreviewImg');
      if(wrap&&img){img.src=croppedUrl;wrap.style.display='block';}
      if(typeof updateSubmitChecklist==='function') updateSubmitChecklist();
      showToast('Felddiagramm übernommen');
      closeFieldOverlay();
    } else if(_cvMode==='catalog-edit'){
      const e=exercises.find(x=>x.id===_catalogEditExId);
      if(e){
        e.canvasObjects=[...canvasObjects];
        e.canvasSize=canvasEl?{w:canvasEl.offsetWidth,h:canvasEl.offsetHeight}:null;
        const _ftNow=document.getElementById('fieldType')?.value||'';
        const _ftChanged=!!_ftNow&&_ftNow!==window._catEditFtSet; // Feldart nur ändern, wenn sie hier wirklich umgestellt wurde
        if(_ftChanged) e.fieldType=_ftNow;
        e.image=croppedUrl;
        save();
        renderSection();
        // Persist image + canvas_objects to Supabase
        if(_supabase&&apiOnline){
          uploadImageToStorage(croppedUrl).then(url=>{
            const imgUrl=url||croppedUrl;
            e.image=imgUrl;
            _supabase.from('exercises').update({image:imgUrl,canvas_objects:_cvJoin(canvasObjects,e.canvasSize),...(_ftChanged?{field_type:_ftNow}:{})}).eq('id',_catalogEditExId).then(({error})=>{ if(error) showToast('Felddiagramm konnte nicht gespeichert werden – bitte erneut versuchen','err'); });
            renderSection();
          });
        }
        showToast('Felddiagramm gespeichert');
      }
      closeFieldOverlay();
    } else {
      formImg=croppedUrl;
      const prev=document.getElementById('cvPreview');
      const prevImg=document.getElementById('cvPreviewImg');
      if(prev&&prevImg){prevImg.src=formImg;prev.style.display='block';}
      showToast('Felddiagramm übernommen');
      closeFieldOverlay();
    }
  });
}

// ── FORMATIONS ───────────────────────────────────────
// Positionen als [xFrac, yFrac]: x=0 eigenes Tor, x=1 gegnerisches Tor; y=0 oben, y=1 unten
// Index 0 ist immer der Torwart
const FORMATIONS_11 = {
  '442':  { name:'4-4-2', positions:[
    [0.03,0.50],
    [0.18,0.18],[0.18,0.38],[0.18,0.62],[0.18,0.82],
    [0.38,0.18],[0.38,0.38],[0.38,0.62],[0.38,0.82],
    [0.50,0.40],[0.50,0.60]
  ]},
  '433':  { name:'4-3-3', positions:[
    [0.03,0.50],
    [0.18,0.18],[0.18,0.38],[0.18,0.62],[0.18,0.82],
    [0.38,0.28],[0.38,0.50],[0.38,0.72],
    [0.50,0.18],[0.52,0.50],[0.50,0.82]
  ]},
  '4231': { name:'4-2-3-1', positions:[
    [0.03,0.50],
    [0.18,0.18],[0.18,0.38],[0.18,0.62],[0.18,0.82],
    [0.32,0.38],[0.32,0.62],
    [0.44,0.18],[0.44,0.50],[0.44,0.82],
    [0.54,0.50]
  ]},
  '352':  { name:'3-5-2', positions:[
    [0.03,0.50],
    [0.18,0.28],[0.18,0.50],[0.18,0.72],
    [0.32,0.08],[0.38,0.28],[0.38,0.50],[0.38,0.72],[0.32,0.92],
    [0.50,0.40],[0.50,0.60]
  ]},
  '532':  { name:'5-3-2', positions:[
    [0.03,0.50],
    [0.18,0.08],[0.18,0.28],[0.18,0.50],[0.18,0.72],[0.18,0.92],
    [0.38,0.28],[0.38,0.50],[0.38,0.72],
    [0.50,0.40],[0.50,0.60]
  ]}
};

const FORMATIONS_9 = {
  '332': { name:'3-3-2', positions:[
    [0.04,0.50],
    [0.22,0.25],[0.22,0.50],[0.22,0.75],
    [0.44,0.18],[0.44,0.50],[0.44,0.82],
    [0.62,0.38],[0.62,0.62]
  ]},
  '323': { name:'3-2-3', positions:[
    [0.04,0.50],
    [0.22,0.25],[0.22,0.50],[0.22,0.75],
    [0.44,0.35],[0.44,0.65],
    [0.62,0.18],[0.64,0.50],[0.62,0.82]
  ]},
  '242': { name:'2-4-2', positions:[
    [0.04,0.50],
    [0.22,0.32],[0.22,0.68],
    [0.44,0.15],[0.44,0.38],[0.44,0.62],[0.44,0.85],
    [0.62,0.38],[0.62,0.62]
  ]}
};

const FORMATIONS_7 = {
  '231': { name:'2-3-1', positions:[
    [0.04,0.50],
    [0.22,0.33],[0.22,0.67],
    [0.44,0.20],[0.44,0.50],[0.44,0.80],
    [0.64,0.50]
  ]},
  '321': { name:'3-2-1', positions:[
    [0.04,0.50],
    [0.22,0.25],[0.22,0.50],[0.22,0.75],
    [0.44,0.35],[0.44,0.65],
    [0.64,0.50]
  ]},
  '222': { name:'2-2-2', positions:[
    [0.04,0.50],
    [0.22,0.33],[0.22,0.67],
    [0.44,0.33],[0.44,0.67],
    [0.64,0.33],[0.64,0.67]
  ]}
};

// ── VOLLEYBALL FORMATIONS ────────────────────────────
// Positionen [xFrac, yFrac]: x=0 eigene Grundlinie, x=1 Netz; y=0 links, y=1 rechts
// Index 0 = Libero (#f9a825, Label 'L')
// Rotation: Pos 1=rechts hinten, 2=rechts vorne, 3=Mitte vorne, 4=links vorne, 5=links hinten, 6=Mitte hinten
// Koordinaten [xFrac, yFrac]:
//   xFrac: 0 = eigene Grundlinie (weit vom Netz), 1 = Netz (nah am Netz)
//   yFrac: 0 = linke Seitenlinie, 1 = rechte Seitenlinie
// Gilt für alle VB-Feldtypen — applyFormation übersetzt in Canvas-px.
// Index 0 = Libero (gelb, Label L)

const FORMATIONS_VB6 = {
  // ── Grundaufstellungen ──────────────────────────────
  // Standard-Rotation: Pos 4 links, Pos 3 Mitte, Pos 2 rechts (vorne)
  //                    Pos 5 links, Pos 6 Mitte, Pos 1 rechts (hinten)
  'vb-51': { name:'5-1', positions:[
    [0.20,0.50], // L  Libero – Pos 6 Mitte hinten
    [0.20,0.18], // OH – Pos 5 links hinten
    [0.20,0.82], // OH – Pos 1 rechts hinten
    [0.85,0.50], // MB – Pos 3 Mitte vorne
    [0.85,0.18], // OH – Pos 4 links vorne
    [0.85,0.82], // S  – Pos 2 rechts vorne (Zuspieler)
  ]},
  'vb-62': { name:'6-2', positions:[
    [0.20,0.50], // L  Libero – Pos 6 Mitte hinten
    [0.20,0.18], // OH – Pos 5 links hinten
    [0.20,0.82], // S  – Pos 1 rechts hinten (läuft ans Netz)
    [0.85,0.18], // OH – Pos 4 links vorne
    [0.85,0.50], // MB – Pos 3 Mitte vorne
    [0.85,0.82], // OPP – Pos 2 rechts vorne
  ]},
  'vb-42': { name:'4-2', positions:[
    [0.20,0.50], // L  Libero – Pos 6 Mitte hinten
    [0.20,0.18], // OH – Pos 5 links hinten
    [0.20,0.82], // OH – Pos 1 rechts hinten
    [0.85,0.18], // S  – Pos 4 links vorne (Zuspieler)
    [0.85,0.50], // OH – Pos 3 Mitte vorne
    [0.85,0.82], // S  – Pos 2 rechts vorne (Zuspieler)
  ]},
  // ── Annahmeriegel ───────────────────────────────────
  // 4er Annahme: 4 Spieler in Annahme, 2 frei am Netz
  'vb-recv-4w': { name:'4er Annahme', positions:[
    [0.27,0.60], // L  – Libero, mitte-hinten rechts
    [0.26,0.93], // 1  – tief, rechts
    [0.39,0.84], // 2  – mitte-hinten, rechts
    [0.74,0.29], // 3  – Vorderzone, links
    [0.33,0.14], // 4  – hinten, links
    [0.27,0.35], // 5  – tief, mitte-links
  ]},
  // 3er Annahme: L + P1 + P2 in Annahme, P3 + P4 frei vorne, P5 hinten links
  'vb-recv-3u': { name:'3er Annahme', positions:[
    [0.27,0.46], // L  – Libero, mitte-hinten
    [0.28,0.91], // 1  – tief, rechts
    [0.41,0.79], // 2  – mitte-hinten, rechts
    [0.78,0.22], // 3  – Vorderzone, links
    [0.92,0.17], // 4  – am Netz, links
    [0.38,0.16], // 5  – mitte-hinten, links
  ]},
};

const FORMATIONS_VB2 = {
  'vb-block-def': { name:'Block/Defense', positions:[
    [0.90,0.50], // Blocker – direkt am Netz
    [0.25,0.50], // Defender – hinten Mitte
  ]},
  'vb-recv-2': { name:'2er Annahme', positions:[
    [0.28,0.28], // Spieler 1 – hinten links
    [0.28,0.72], // Spieler 2 – hinten rechts
  ]},
};

// ── BASKETBALL AUFSTELLUNGEN ─────────────────────────
// Positionen [Meter von der Grundlinie, Meter von der Feldmitte (Seitenlinie zu Seitenlinie, + = unten)] für den Angriff auf den linken Korb
const FORMATIONS_BB5 = {
  'bb-5out':   { name:'5-Out',        positions:[[9.5,0],[7.0,-5.2],[7.0,5.2],[1.8,-6.9],[1.8,6.9]] },
  'bb-41':     { name:'4-Out 1-In',   positions:[[9.5,0],[7.0,-5.2],[7.0,5.2],[2.0,6.9],[3.2,-1.2]] },
  'bb-32':     { name:'3-Out 2-In',   positions:[[9.5,0],[7.0,-5.2],[7.0,5.2],[4.5,-2.0],[2.5,2.2]] },
  'bb-zone23': { name:'Zone 2-3',     positions:[[4.4,-2.2],[4.4,2.2],[2.2,-4.4],[2.2,4.4],[2.0,0]] },
  'bb-zone32': { name:'Zone 3-2',     positions:[[5.0,-3.6],[5.4,0],[5.0,3.6],[2.2,-2.6],[2.2,2.6]] }
};
const FORMATIONS_BB3 = {
  'bb3-spread': { name:'Spread',          positions:[[8.6,0],[7.2,-5.4],[7.2,5.4]] },
  'bb3-post':   { name:'Mit Spieler:in am Korb', positions:[[8.6,0],[7.4,-5.4],[3.2,1.5]] },
  'bb3-zone':   { name:'Verteidigung eng',      positions:[[3.8,-2.4],[3.8,2.4],[2.2,0]] }
};
const _SUPPORTED_FT = ['full','half','small','vb-full','vb-half','vb-beach','vb-beach-half','bb-full','bb-half','bb3-full','bb-neutral','hb-full','hb-half'];

function _getFormations(format){
  const ft = document.getElementById('fieldType')?.value || 'small';
  if(_isHandballFt(ft)) return FORMATIONS_HB;
  if(ft==='bb-full'||ft==='bb-half'||ft==='bb-neutral') return FORMATIONS_BB5;
  if(ft==='bb3-full') return FORMATIONS_BB3;
  if(ft==='vb-beach'||ft==='vb-beach-half') return FORMATIONS_VB2;
  if(ft==='vb-full'||ft==='vb-half') return FORMATIONS_VB6;
  if(ft === 'small'){
    const fmt = format || document.getElementById('formationFormat')?.value || '9';
    return fmt === '7' ? FORMATIONS_7 : FORMATIONS_9;
  }
  return FORMATIONS_11;
}

function updateFormationSelect(){
  const sel = document.getElementById('formationSelect');
  if(!sel) return;
  const forms = _getFormations();
  const prev = sel.value;
  sel.innerHTML = Object.entries(forms).map(([k,f])=>`<option value="${esc(k)}">${esc(f.name)}</option>`).join('');
  if(forms[prev]) sel.value = prev;
}

function updateFormationBtn(){
  const ft = document.getElementById('fieldType')?.value || 'small';
  const btn = document.getElementById('tb_formation');
  if(btn) btn.style.display = _SUPPORTED_FT.includes(ft) ? '' : 'none';
}

function toggleFormationPanel(e){
  if(e) e.stopPropagation();
  const panel = document.getElementById('formationPanel');
  if(!panel) return;
  if(panel.style.display !== 'none'){ panel.style.display='none'; return; }

  const ft = document.getElementById('fieldType')?.value || 'small';
  const supported = _SUPPORTED_FT.includes(ft);
  document.getElementById('formationUnavail').style.display = supported ? 'none' : 'block';
  document.getElementById('formationControls').style.display = supported ? 'flex' : 'none';
  const fmtRow = document.getElementById('formationFormatRow');
  if(fmtRow) fmtRow.style.display = (ft === 'small') ? 'flex' : 'none';

  // Gast-Button nur auf Vollfeldern sinnvoll
  const isHalf = ft==='vb-half'||ft==='vb-beach-half'||ft==='half'||ft==='hb-half'||ft==='bb-half'||ft==='bb3-full'; // nur ein Korb/Tor: kein Gast-Team
  const btnAway = document.getElementById('formationBtnAway');
  if(btnAway) btnAway.style.display = isHalf ? 'none' : '';

  if(supported) updateFormationSelect();

  const btn = document.getElementById('tb_formation');
  const r = btn.getBoundingClientRect();
  panel.style.top = (r.bottom + 6) + 'px';
  panel.style.left = Math.min(r.left, window.innerWidth - 240) + 'px';
  panel.style.display = 'flex';
}

function applyFormation(side){
  const formKey = document.getElementById('formationSelect')?.value || '442';
  const form = _getFormations()[formKey];
  if(!form || !canvasEl) return;

  const W = canvasEl.offsetWidth;
  const H = canvasEl.offsetHeight;
  const p = Math.round(Math.min(W,H) * 0.04);
  const ft = document.getElementById('fieldType')?.value || 'full';

  pushUndo();
  // Nur Spieler des betroffenen Teams entfernen (bei 'both' alle)
  if(side === 'both'){
    canvasObjects = canvasObjects.filter(o => o.type !== 'player');
    playerCounters = {};
  } else {
    canvasObjects = canvasObjects.filter(o => !(o.type === 'player' && o.team === side));
    // Zähler nur für betroffene Farbe zurücksetzen
    const teamColor = side === 'home' ? '#ffffff' : '#e53935';
    delete playerCounters[teamColor];
    delete playerCounters['#f9a825'];
  }

  // ── Basketball formations ──────────────────────────
  if(_isBbFt(ft)){
    const {ox,oy,fw,fh,s}=_bbRect(ft,W,H,p);
    const sides = side==='both' ? ['home','away'] : [side];
    sides.forEach(sd => {
      const color = sd==='home' ? '#ffffff' : '#e53935', away = sd==='away';
      form.positions.forEach((pos, idx) => {
        const three = _bbRot(ft);
        const cx = three ? ox+fw/2+pos[1]*s : away ? ox+fw-pos[0]*s : ox+pos[0]*s;   // Gast greift den rechten Korb an (gespiegelt); 3x3: Korb unten
        const cy = three ? oy+fh-pos[0]*s : oy+fh/2+(away?-pos[1]:pos[1])*s;
        canvasObjects.push({type:'player', x:cx, y:cy, color, label:String(idx+1), name:'', angle:0, team:sd});
      });
    });
    renumberPlayers();
    redraw();
    document.getElementById('formationPanel').style.display = 'none';
    const label = side==='both' ? ' (beide Teams)' : side==='home' ? ' (Heim)' : ' (Gast)';
    showToast(form.name + label + ' aufgestellt');
    return;
  }

  // ── Handball formations ────────────────────────────
  if(_isHandballFt(ft)){
    _hbApplyFormation(form, side, ft, W, H, p);
    renumberPlayers();
    redraw();
    document.getElementById('formationPanel').style.display = 'none';
    const lbl2 = side==='both' ? ' (beide Teams)' : side==='home' ? ' (Heim)' : ' (Gast)';
    showToast(form.name + lbl2 + ' aufgestellt');
    return;
  }

  // ── Volleyball formations ──────────────────────────
  const isVb = ft==='vb-full'||ft==='vb-half'||ft==='vb-beach'||ft==='vb-beach-half';
  if(isVb){
    const {ox, oy, fw, fh} = _vbFieldRect(ft, W, H, p);

    const sides = side==='both' ? ['home','away'] : [side];
    const colorMap = { home:'#ffffff', away:'#e53935' };
    const liberoColor = '#f9a825';

    sides.forEach(s => {
      const color = colorMap[s];
      const awayMirror = s==='away';
      const isBeach = ft==='vb-beach'||ft==='vb-beach-half';
      form.positions.forEach((pos, idx) => {
        const isLibero = idx===0 && !isBeach;
        const col = isLibero ? liberoColor : color;
        // pos[0]=xFrac: 0=eigene Grundlinie, 1=Netz
        // pos[1]=yFrac: 0=links, 1=rechts
        const xFrac = pos[0]; // direkt verwenden, keine Vor-Invertierung
        const yFrac = pos[1];
        let cx, cy;
        if(ft==='vb-full'||ft==='vb-beach'){
          // Vollfeld: Heim links (ox→ox+fw/2), Gast rechts gespiegelt
          if(awayMirror){
            cx = ox + fw/2 + (1 - xFrac) * fw/2; // xFrac=0(Grundlinie)→ganz rechts, xFrac=1(Netz)→Mitte
          } else {
            cx = ox + xFrac * fw/2; // xFrac=0(Grundlinie)→ganz links, xFrac=1(Netz)→Mitte
          }
          cy = oy + (awayMirror ? (1 - yFrac) : yFrac) * fh;
        } else {
          // Halbfeld: Netz links (ox), Grundlinie rechts (ox+fw)
          cx = ox + (1 - xFrac) * fw;
          cy = oy + yFrac * fh;
        }
        const lbl = isLibero ? 'L' : String(idx + (isBeach ? 1 : 0));
        canvasObjects.push({type:'player', x:cx, y:cy, color:col, label:lbl, name:'', angle:0, team:s});
      });
    });

    renumberPlayers();
    redraw();
    document.getElementById('formationPanel').style.display = 'none';
    const label = side==='both' ? ' (beide Teams)' : side==='home' ? ' (Heim)' : ' (Gast)';
    showToast(form.name + label + ' aufgestellt');
    return;
  }

  // ── Football formations ────────────────────────────
  const isHalf = ft === 'half';
  let ox=p, oy=p, fw=W-p*2, fh=H-p*2;
  if(isHalf){
    const sc = Math.min((W-p*2)/68, (H-p*2)/52.5);
    fw = 68*sc; fh = 52.5*sc;
    ox = (W-fw)/2; oy = (H-fh)/2;
  }

  const sides = side === 'both' ? ['home','away'] : [side];
  const colorMap = { home:'#1565c0', away:'#b71c1c' };

  sides.forEach(s => {
    const color = colorMap[s];
    const awayMirror = s === 'away';
    form.positions.forEach((pos, idx) => {
      const isGK = idx === 0;
      const col = isGK ? '#f9a825' : color;
      let x, y, angle;
      if(isHalf){
        const yFrac = awayMirror ? 1 - pos[1] : pos[1];
        const xScaled = Math.min(1, pos[0] * 2);
        x = ox + yFrac * fw;
        y = oy + (1 - xScaled) * fh;
        angle = 0;
      } else {
        const xFrac = awayMirror ? 1 - pos[0] : pos[0];
        x = ox + xFrac * fw;
        y = oy + pos[1] * fh;
        angle = 0;
      }
      const lbl = isGK ? 'TW' : String(idx);
      canvasObjects.push({type:'player', x, y, color:col, label:lbl, name:'', angle, team:s});
    });
  });

  renumberPlayers();
  redraw();
  document.getElementById('formationPanel').style.display = 'none';
  const label = side==='both' ? ' (beide Teams)' : side==='home' ? ' (Heim)' : ' (Gast)';
  showToast(form.name + label + ' aufgestellt');
}

document.addEventListener('click', e => {
  if(!e.target.closest('#formationPanel') && !e.target.closest('#tb_formation')){
    const panel = document.getElementById('formationPanel');
    if(panel) panel.style.display = 'none';
  }
});

// DeepL integration placeholder:
// async function translateWithDeepL(text, targetLang) {
//   const API_KEY = 'YOUR_DEEPL_API_KEY';
//   const res = await fetch('https://api-free.deepl.com/v2/translate', {
//     method: 'POST', headers: {'Content-Type':'application/x-www-form-urlencoded'},
//     body: new URLSearchParams({ auth_key: API_KEY, text, target_lang: targetLang.toUpperCase() })
//   });
//   const data = await res.json();
//   return data.translations?.[0]?.text || text;

// Spielfeld wechseln: nur der Hintergrund wird neu gezeichnet, die Zeichnung (Positionen, Wege, Beschriftungen) bleibt unverändert
function onFieldTypeChange(){
  linePhase=0; lineStart=null; lineCtrl=null;
  initCanvas(false);
  updateFormationBtn();
}

// ══ Feldbild live neu zeichnen ══════════════════════════════════
// Gespeicherte Feldbilder sind fertige PNGs (mit dem Ball von damals). Ist die Größe des Zeichenfelds bekannt (canvasSize oder
// die vorbereiteten Importe), wird das Bild aus den Zeichenobjekten mit dem aktuellen Zeichencode neu gezeichnet.
// Sonst oder bei einem Fehler bleibt das gespeicherte Bild stehen. Datenformat unverändert.
let _tpdPack=null, _tpdPackLoading=null;
function _loadTpdPack(){
  if(_tpdPack) return Promise.resolve(_tpdPack);
  if(!_tpdPackLoading) _tpdPackLoading=fetch('data/tpd-uebungen.json').then(r=>r.json()).then(p=>(_tpdPack=p)).catch(()=>(_tpdPack={exercises:[]}));
  return _tpdPackLoading;
}
function _liveSizeOf(ex){
  if(ex.canvasSize&&ex.canvasSize.w>0&&ex.canvasSize.h>0) return ex.canvasSize;
  if(_tpdPack&&_tpdPack.canvas&&_tpdPack.exercises){
    const m=_tpdPack.exercises.find(p=>p.name===ex.name);
    if(m&&JSON.stringify(_cvSplit(m.canvas_objects).objs)===JSON.stringify(ex.canvasObjects)) return _tpdPack.canvas;
  }
  return null;
}
const _liveImgCache=new Map();
function renderExLive(ex){
  if(!ex||!ex.canvasObjects||!ex.canvasObjects.length||typeof drawField!=='function') return null;
  if(!ex.fieldType) return null; // Feldart unbekannt: gespeichertes Bild stehen lassen, nie ein Feld erfinden
  const sz=_liveSizeOf(ex); if(!sz) return null;
  const key=ex.id+'|'+sz.w+'x'+sz.h+'|'+(ex.fieldType||'')+'|'+JSON.stringify(ex.canvasObjects).length;
  if(_liveImgCache.has(key)) return _liveImgCache.get(key);
  let out=null;
  const sv={ctx,canvasEl,canvasObjects,selectedIndices,selectedObjIdx,_snapEnabled};
  const sel=document.getElementById('fieldType'), svFt=sel?sel.value:null;
  const host=document.createElement('div');
  try{
    host.style.cssText='position:fixed;left:-99999px;top:0;width:'+sz.w+'px;height:'+sz.h+'px;visibility:hidden;pointer-events:none';
    const cv=document.createElement('canvas'); cv.style.cssText='width:100%;height:100%;display:block'; host.appendChild(cv); document.body.appendChild(host);
    const dpr=Math.min(2,window.devicePixelRatio||1);
    cv.width=Math.round(sz.w*dpr); cv.height=Math.round(sz.h*dpr);
    ctx=cv.getContext('2d'); ctx.scale(dpr,dpr); canvasEl=cv;
    canvasObjects=ex.canvasObjects; selectedIndices=[]; selectedObjIdx=null; _snapEnabled=false;
    if(sel){sel.value=ex.fieldType; if(sel.value!==ex.fieldType) throw new Error('Feldart '+ex.fieldType+' unbekannt');}
    drawField();
    ex.canvasObjects.forEach(o=>drawObj(o,false));
    const b=_getCropBounds();
    if(b&&b.w>8&&b.h>8){
      const off=document.createElement('canvas'); off.width=Math.round(b.w*dpr); off.height=Math.round(b.h*dpr);
      off.getContext('2d').drawImage(cv,Math.round(b.x*dpr),Math.round(b.y*dpr),off.width,off.height,0,0,off.width,off.height);
      out=off.toDataURL('image/png');
    }
  }catch(e){ out=null; console.warn('Feldbild live zeichnen fehlgeschlagen',e); }
  finally{
    ({ctx,canvasEl,canvasObjects,selectedIndices,selectedObjIdx,_snapEnabled}=sv);
    if(sel&&svFt!==null) sel.value=svFt;
    host.remove();
  }
  _liveImgCache.set(key,out);
  return out;
}
// Bilder von Übungen im Katalog, in Plänen und in der Vorschau werden beim Sichtbarwerden einzeln (nacheinander) aufgewertet
(function(){
  if(typeof window==='undefined'||!window.MutationObserver||!window.IntersectionObserver) return;
  const queue=[]; let busy=false;
  // Übung zum Bild: bevorzugt die Karte (data-id), sonst nur wenn genau eine Übung dieses Bild hat – sonst bleibt das gespeicherte Bild (nie die falsche Übung zeichnen)
  const exByUrl=(src,img)=>{
    const list=(typeof exercises!=='undefined'&&exercises)||[];
    const holder=img&&img.closest?img.closest('[data-id]'):null;
    if(holder){
      const e=list.find(x=>x&&String(x.id)===String(holder.dataset.id));
      return (e&&e.image===src&&e.canvasObjects&&e.canvasObjects.length)?e:null;
    }
    const c=list.filter(e=>e&&e.image===src&&e.canvasObjects&&e.canvasObjects.length);
    return c.length===1?c[0]:null;
  };
  async function work(){
    if(busy) return; busy=true;
    while(queue.length){
      const img=queue.shift();
      try{
        const src=img.getAttribute('src'); if(!src||src.startsWith('data:')||img.dataset.liveSrc===src) continue;
        const ex=exByUrl(src,img); if(!ex) continue;
        if(!(ex.canvasSize&&ex.canvasSize.w>0)) await _loadTpdPack();
        const url=renderExLive(ex);
        if(url&&img.getAttribute('src')===src){ img.dataset.liveSrc=url; img.src=url; }
      }catch(e){}
      await new Promise(r=>setTimeout(r,0));
    }
    busy=false;
  }
  const io=new IntersectionObserver(es=>{ es.forEach(en=>{ if(en.isIntersecting){ io.unobserve(en.target); queue.push(en.target); } }); work(); },{rootMargin:'200px'});
  const watch=img=>{ const s=img.getAttribute('src'); if(s&&!s.startsWith('data:')&&img.dataset.liveSrc!==s) io.observe(img); };
  const scan=n=>{ if(n.nodeType!==1) return; if(n.tagName==='IMG') watch(n); else if(n.querySelectorAll) n.querySelectorAll('img').forEach(watch); };
  const mo=new MutationObserver(ms=>ms.forEach(m=>{ if(m.type==='attributes') watch(m.target); else m.addedNodes.forEach(scan); }));
  const start=()=>{ mo.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['src']}); scan(document.body); };
  if(document.body) start(); else document.addEventListener('DOMContentLoaded',start);
})();
