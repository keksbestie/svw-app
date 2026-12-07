// Erzeugt data/tpd-uebungen.json und data/tpd/<key>.png aus spec.js mit dem echten Zeichencode der App.
// Aufruf: node docs/tpd-import/render.js   (Server auf Port 3000 muss laufen: npx serve -l 3000 .)
const {chromium}=require('playwright');

// Tags der eigenen Übungen: gemeinsame Regeln (js/tag-canon.js) + Organisations-/Material-Tags, die keine Trainingselemente sind
const TagCanon=require('../../js/tag-canon.js');
const OWN_DROP=new Set(['MEHRERE FELDER','VERSCHIEDENE TORE','WECHSELMODUS','DOPPELTE TORE','NEUTRALER','MINITORE','SECHSECK','HYBRIDFELD','TURNIER','KINDERFUSSBALL','BAMBINI','ERÖFFNUNGSZONE','AUFBAU STEIGERN','ASYMMETRISCH','2 KONTAKTE','RÜCKPASSREGEL','SPIELERISCH','ABSEITSLINIE','BALLBEHERRSCHUNG','FLANKENGEBER','WANDSPIELER']);
const OWN_MAP={'KLEINE SPIELFORM':'SPIELFORM','PASSEN':'PASSSPIEL'};
function cleanTags(a){ return TagCanon.normList((a||[]).map(t=>OWN_MAP[String(t).toUpperCase()]||t).filter(t=>!OWN_DROP.has(String(t).toUpperCase()))); }
const fs=require('fs'), path=require('path');
const {EX}=require('./spec.js');
const OUT=path.join(__dirname,'..','..','data'); fs.mkdirSync(path.join(OUT,'tpd'),{recursive:true});
(async()=>{
  const b=await chromium.launch(); const pg=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
  await pg.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
  await pg.goto('http://localhost:3000/',{waitUntil:'domcontentloaded'}); await pg.waitForTimeout(1500);
  await pg.evaluate(()=>{document.getElementById('ls')?.remove(); openFieldOverlay('edit');}); await pg.waitForTimeout(400);
  const size=await pg.evaluate(()=>({w:canvasEl.offsetWidth,h:canvasEl.offsetHeight})); console.log('canvas',size);
  const result=[];
  for(const e of EX){
    const fw=e.diagram.w, fh=e.diagram.h;
    const out=await pg.evaluate(({e,fw,fh})=>{
      const W=canvasEl.offsetWidth,H=canvasEl.offsetHeight;
      const s=Math.min(W*0.84/fw,H*0.74/fh,19), ox=(W-fw*s)/2, oy=(H-fh*s)/2;
      const X=x=>Math.round((ox+x*s)*10)/10, Y=y=>Math.round((oy+y*s)*10)/10;
      const sc=Math.max(0.8,Math.min(1.5,s/16));
      const objs=[]; let cnt={};
      for(const it of e.diagram.items){
        if(it.t==='player'){objs.push({type:'player',x:X(it.x),y:Y(it.y),color:it.color,label:it.label,name:'',angle:0});}
        else if(it.t==='ball'){objs.push({type:'ball',x:X(it.x),y:Y(it.y),scale:0.5});}
        else if(it.t==='coach'){objs.push({type:'coach',x:X(it.x),y:Y(it.y)});}
        else if(it.t==='equip'){objs.push({type:'equip',subtype:it.sub,x:X(it.x),y:Y(it.y),angle:0,scale:1});}
        else if(it.t==='goal'){const ang={T:0,B:Math.PI,L:-Math.PI/2,R:Math.PI/2}[it.side]; objs.push({type:'goal',subtype:it.sub,x:X(it.x),y:Y(it.y),angle:ang,scale:Math.round(sc*10)/10*(it.scale||1)});}
        else {const o={type:it.t,x1:X(it.x1),y1:Y(it.y1),x2:X(it.x2),y2:Y(it.y2)}; if(it.label) o.label=it.label; objs.push(o);}
      }
      document.getElementById('fieldType').value='blank';
      initCanvas(true); canvasObjects=objs; selectedObjIdx=null; selectedIndices=[]; redraw();
      const bnd=_getCropBounds(); const dpr=window.devicePixelRatio||1;
      const off=document.createElement('canvas'); off.width=Math.round(bnd.w*dpr); off.height=Math.round(bnd.h*dpr);
      off.getContext('2d').drawImage(canvasEl,Math.round(bnd.x*dpr),Math.round(bnd.y*dpr),off.width,off.height,0,0,off.width,off.height);
      return {objs,png:off.toDataURL('image/png')};
    },{e,fw,fh});
    fs.writeFileSync(path.join(OUT,'tpd',e.key+'.png'),Buffer.from(out.png.split(',')[1],'base64'));
    result.push({key:e.key,name:e.name,desc:e.desc,players:e.players,material:e.material,section:e.section,difficulty:e.difficulty,duration:e.duration,tags:cleanTags(e.tags),age_groups:e.ageGroups,field_type:'blank',canvas_objects:out.objs,page:e.page});
  }
  fs.writeFileSync(path.join(OUT,'tpd-uebungen.json'),JSON.stringify({canvas:size,exercises:result},null,1));
  console.log('fertig',result.length); await b.close();
})();
