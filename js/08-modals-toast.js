// ══════════════════════════════════════════════════════════════════
// MODUL: MODALS & TOAST-BENACHRICHTIGUNGEN
// ══════════════════════════════════════════════════════════════════
// Kleine Helfer zum Öffnen/Schließen von Dialogen und Toast-Meldungen.
// ══════════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════
// MODALS
// ══════════════════════════════════════════════════════
function openMod(id){document.getElementById(id).classList.remove('h');}
function closeMod(id){document.getElementById(id).classList.add('h');}
document.querySelectorAll('.mbg').forEach(b=>b.addEventListener('click',e=>{if(e.target===b)b.classList.add('h');}));

// ══════════════════════════════════════════════════════
// TOAST
// ══════════════════════════════════════════════════════
function showToast(msg,type=''){const t=document.getElementById('toast');t.textContent=msg;t.className='toast show'+(type?' '+type:'');setTimeout(()=>t.className='toast',3200);}

// EmailJS wird erst beim Absenden geladen: So bremst oder blockiert es den App-Start nicht,
// und ohne Feedback wird gar keine Verbindung zu EmailJS/jsDelivr aufgebaut.
const EMAILJS_URL='/js/vendor/emailjs-4.4.1.min.js';
let _emailjsReady=null;
function loadEmailJS(){
  if(!_emailjsReady){
    _emailjsReady=(window.emailjs?Promise.resolve():_loadScript(EMAILJS_URL))
      .then(()=>{if(!window.emailjs)throw new Error('EmailJS fehlt');emailjs.init('Gdp0v57LwSddbt-GE');})
      .catch(e=>{_emailjsReady=null;throw e;});
  }
  return _emailjsReady;
}
// ── Bilder im Feedback ──
// Bilder werden im Browser verkleinert (max. 1600 px, JPEG) und beim Absenden in Supabase abgelegt;
// in die Mail kommt nur der Link (EmailJS erlaubt in der kostenlosen Stufe keine Anhänge).
const FB_MAX_IMAGES=3, FB_MAX_INPUT=15*1024*1024, FB_MAX_SIDE=1600;
let _fbImages=[]; // {blob, url}
function fbRenderPrev(){
  const box=document.getElementById('fbPrev');if(!box)return;
  box.innerHTML='';
  _fbImages.forEach((im,i)=>{
    const w=document.createElement('div');w.style.cssText='position:relative;width:96px;height:96px;';
    const img=document.createElement('img');img.src=im.url;img.alt='';
    img.style.cssText='width:100%;height:100%;object-fit:cover;border-radius:8px;border:1px solid var(--border);';
    const x=document.createElement('button');x.type='button';x.textContent='✕';x.title='Bild entfernen';x.setAttribute('aria-label','Bild entfernen');
    x.style.cssText='position:absolute;top:-8px;right:-8px;width:26px;height:26px;border-radius:50%;border:none;background:#c0392b;color:#fff;cursor:pointer;font-size:calc(13px*var(--fs,1));line-height:1;';
    x.onclick=()=>{URL.revokeObjectURL(im.url);_fbImages.splice(i,1);fbRenderPrev();};
    w.append(img,x);box.appendChild(w);
  });
  const btn=document.getElementById('fbAddBtn');if(btn)btn.style.display=_fbImages.length>=FB_MAX_IMAGES?'none':'';
}
function fbShrink(file){
  return new Promise((resolve,reject)=>{
    const u=URL.createObjectURL(file),img=new Image();
    img.onload=()=>{
      URL.revokeObjectURL(u);
      const sc=Math.min(1,FB_MAX_SIDE/Math.max(img.width,img.height));
      const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*sc));c.height=Math.max(1,Math.round(img.height*sc));
      const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
      c.toBlob(b=>b?resolve(b):reject(new Error('toBlob')),'image/jpeg',0.82);
    };
    img.onerror=()=>{URL.revokeObjectURL(u);reject(new Error('read'));};
    img.src=u;
  });
}
function fbPick(){if(!currentUser){showToast('Bilder anhängen geht nur mit Anmeldung','err');return;}document.getElementById('fbFiles').click();}
async function fbAddFiles(files){
  if(!currentUser){showToast('Bilder anhängen geht nur mit Anmeldung','err');return;}
  for(const f of Array.from(files||[])){
    if(_fbImages.length>=FB_MAX_IMAGES){showToast('Maximal 3 Bilder möglich','err');break;}
    if(!/^image\/(png|jpeg|webp)$/.test(f.type)){showToast('Nur PNG-, JPG- oder WebP-Bilder möglich','err');continue;}
    if(f.size>FB_MAX_INPUT){showToast('Bild ist zu groß (max. 15 MB)','err');continue;}
    try{const b=await fbShrink(f);_fbImages.push({blob:b,url:URL.createObjectURL(b)});}
    catch(e){showToast('Bild konnte nicht gelesen werden','err');}
  }
  fbRenderPrev();
}
function fbClearImages(){_fbImages.forEach(im=>URL.revokeObjectURL(im.url));_fbImages=[];fbRenderPrev();}
// Strg+V / Einfügen eines Screenshots, solange das Feedback-Fenster offen ist
document.addEventListener('paste',e=>{
  const m=document.getElementById('feedbackMod');if(!m||m.classList.contains('h'))return;
  const imgs=Array.from((e.clipboardData&&e.clipboardData.files)||[]).filter(f=>/^image\//.test(f.type));
  if(imgs.length){e.preventDefault();fbAddFiles(imgs);}
});
async function fbUpload(){
  if(!_fbImages.length)return [];
  if(!(await ensureSupabase()))throw new Error('Supabase');
  const urls=[];
  for(const im of _fbImages){
    const id=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2));
    const path=currentUser.id+'/'+id+'.jpg';
    const {error}=await _supabase.storage.from('feedback-images').upload(path,im.blob,{contentType:'image/jpeg'});
    if(error)throw error;
    const {data,error:e2}=await _supabase.storage.from('feedback-images').createSignedUrl(path,7*24*3600);
    if(e2)throw e2;
    urls.push(data.signedUrl);
  }
  return urls;
}
async function sendFeedback(){
  const name=(document.getElementById('fbName').value||'').trim();
  const email=(document.getElementById('fbEmail').value||'').trim();
  let message=(document.getElementById('fbMessage').value||'').trim();
  if(!name){showToast('Bitte Namen eingeben','err');return;}
  if(!message){showToast('Bitte Nachricht eingeben','err');return;}
  if(navigator.onLine===false){showToast('Keine Internetverbindung – Feedback bitte später senden','err');return;}
  const btn=document.querySelector('#feedbackMod .bpr');
  btn.textContent='Wird gesendet…';btn.disabled=true;
  try{
    if(_fbImages.length){
      btn.textContent='Bilder werden hochgeladen…';
      let urls;
      try{urls=await fbUpload();}
      catch(e){showToast('Bild-Upload fehlgeschlagen – bitte nochmal versuchen oder ohne Bild senden','err');return;}
      message+='\n\nAnhänge ('+urls.length+', Links 7 Tage gültig, danach automatisch gelöscht):\n'+urls.join('\n');
      btn.textContent='Wird gesendet…';
    }
    await loadEmailJS();
    await emailjs.send('service_7flvj0n','zadbnkd',{name,email:email||'Keine Angabe',message});
    showToast('Feedback gesendet – danke!');
    closeMod('feedbackMod');
    document.getElementById('fbName').value='';
    document.getElementById('fbEmail').value='';
    document.getElementById('fbMessage').value='';
    fbClearImages();
  }catch(e){
    showToast('Fehler beim Senden – bitte nochmal versuchen','err');
  }finally{
    btn.textContent='Feedback absenden';btn.disabled=false;
  }
}

// ── Mobiles „Mehr“-Menü (Header-Menüs sind auf dem Handy ausgeblendet) ──
// Hinweis für Gäste: Funktion erst nach Anmeldung nutzbar, mit Verweis auf die Angebote
function showLoginRequired(what){
  document.getElementById('loginRequiredModal')?.remove();
  const m=document.createElement('div');
  m.id='loginRequiredModal';
  m.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
  m.onclick=e=>{if(e.target===m)m.remove();};
  m.innerHTML='<div style="background:var(--surface);border-radius:16px;max-width:380px;width:100%;padding:24px;box-shadow:0 20px 60px rgba(0,0,0,.4);text-align:center;">'
    +'<div style="font-size:calc(34px*var(--fs,1));margin-bottom:8px;">🔒</div>'
    +'<div style="font-family:Barlow Condensed,sans-serif;font-size:calc(21px*var(--fs,1));font-weight:900;margin-bottom:8px;">Bitte zuerst anmelden</div>'
    +'<div style="font-size:calc(13px*var(--fs,1));color:var(--text-2);line-height:1.6;margin-bottom:18px;">'+esc(what||'Diese Funktion')+' kannst du nach der kostenlosen Anmeldung nutzen. Was dich sonst noch erwartet, findest du bei den Angeboten.</div>'
    +'<div style="display:flex;flex-direction:column;gap:8px;">'
    +'<button class="bpr" data-act="login">Anmelden oder registrieren</button>'
    +'<button class="bsc" data-act="offers">Zu den Angeboten</button>'
    +'</div></div>';
  m.querySelector('[data-act=login]').onclick=()=>{m.remove();openLoginMod();};
  m.querySelector('[data-act=offers]').onclick=()=>{m.remove();goPage('angebote');};
  document.body.appendChild(m);
}
function closeMoreSheet(){document.getElementById('moreSheet')?.remove();}
function openMoreSheet(){
  closeMoreSheet();
  const loggedIn=!!(typeof currentUser!=='undefined'&&currentUser);
  const items=[['✏️','Übung einreichen',"goPage('submit')"]];
  if(loggedIn){
    items.push(['👤','Mein Account',"goPage('account')"]);
    items.push(['👥','Mein Kader',"goPage('kader')"]);
    if(typeof currentClub!=='undefined'&&currentClub) items.push(['🏟️','Mein Verein',"goPage('account');setTimeout(()=>switchAccTab('club'),50)",'moreClubItem']);
  } else items.push(['🔑','Anmelden',"openLoginMod()"]);
  items.push(['📅','Kalender',"goPage('calendar')"]);
  items.push(['🗓️','Blöcke',"goPage('longterm')"]);
  items.push(['🏟️','Platzbelegung',"goPage('belegung')"]);
  items.push(['🏷️','Angebote',"goPage('angebote')"]);
  items.push(['❓','Hilfe',"toggleHelpPanel()"]);
  items.push(['💬','Feedback senden',"openMod('feedbackMod')"]);
  const sheet=document.createElement('div');
  sheet.id='moreSheet';
  sheet.className='more-sheet';
  sheet.innerHTML='<div class="more-panel">'
    +items.map(i=>'<button class="more-item"'+(i[3]?' id="'+i[3]+'"':'')+' onclick="closeMoreSheet();'+i[2]+'"><span class="more-ico">'+i[0]+'</span>'+i[1]+(i[3]&&_clubPendingCount>0?'<span class="req-badge">'+_clubPendingCount+'</span>':'')+'</button>').join('')
    +'<div class="more-links"><a onclick="closeMoreSheet();goPage(\'impressum\')">Impressum</a><a onclick="closeMoreSheet();goPage(\'datenschutz\')">Datenschutz</a><a onclick="closeMoreSheet();goPage(\'agb\')">AGB</a></div>'
    +'</div>';
  sheet.addEventListener('click',e=>{if(e.target===sheet)closeMoreSheet();});
  document.body.appendChild(sheet);
}

// ══════════════════════════════════════════════════════
// DEFAULT DATA
// ══════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════
// TAG-WÄCHTER: ein Trainingselement gibt es nur in EINER Form
// Prüft jeden neuen Tag gegen alle vorhandenen. Gleiche Tags werden still zusammengeführt,
// ähnliche werden zur Auswahl vorgeschlagen. Liefert den endgültigen Tag oder '' (verworfen).
// ══════════════════════════════════════════════════════
function allKnownTags(){
  const s=(typeof _curSportId==='function')?_curSportId():'fussball';
  const out=new Set();
  [].concat(typeof exercises!=='undefined'?exercises:[], typeof submissions!=='undefined'?submissions:[])
    .filter(e=>(e.sport||'fussball')===s).forEach(e=>(e.tags||[]).forEach(t=>out.add(t)));
  return [...out];
}
function tagGate(raw){
  return new Promise(resolve=>{
    const cleaned=String(raw||'').replace(/^#/,'').trim();
    if(!cleaned){resolve('');return;}
    const v=TagCanon.norm(cleaned);
    if(!v){showToast('„'+cleaned.toUpperCase()+'“ ist kein Trainingselement und wurde nicht übernommen');resolve('');return;}
    if(v!==cleaned.toUpperCase()) showToast('„'+cleaned.toUpperCase()+'“ → „'+v+'“ (gleiche Bedeutung)');
    const known=allKnownTags();
    if(known.includes(v)){resolve(v);return;}
    const sim=TagCanon.similar(v,known);
    if(!sim.length){resolve(v);return;}
    const ov=document.createElement('div');
    ov.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px;';
    const done=r=>{ov.remove();resolve(r);};
    const box=document.createElement('div');
    box.style.cssText='background:var(--card,#1b1f27);color:var(--text,#fff);border-radius:14px;padding:18px;max-width:380px;width:100%;box-shadow:0 10px 40px rgba(0,0,0,.5);';
    box.innerHTML='<div style="font-weight:700;margin-bottom:6px;">Gibt es schon in ähnlicher Form</div><div style="font-size:calc(13px*var(--fs,1));opacity:.8;margin-bottom:12px;">Du möchtest „'+esc(v)+'“ anlegen. Meinst du eins davon?</div>';
    sim.forEach(s=>{const b=document.createElement('button');b.className='btn';b.style.cssText='display:block;width:100%;margin-bottom:8px;';b.textContent='Vorhandenen nehmen: '+s;b.onclick=()=>done(s);box.appendChild(b);});
    const nb=document.createElement('button');nb.className='btn';nb.style.cssText='display:block;width:100%;margin-bottom:8px;opacity:.75;';nb.textContent='Neu anlegen: '+v;nb.onclick=()=>done(v);box.appendChild(nb);
    const cb=document.createElement('button');cb.style.cssText='background:none;border:none;color:inherit;opacity:.6;width:100%;cursor:pointer;';cb.textContent='Abbrechen';cb.onclick=()=>done('');box.appendChild(cb);
    ov.appendChild(box);document.body.appendChild(ov);
  });
}
