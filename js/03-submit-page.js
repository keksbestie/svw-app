// ══════════════════════════════════════════════════════════════════
// MODUL: ÜBUNG EINREICHEN (SUBMIT-SEITE)
// ══════════════════════════════════════════════════════════════════
// Enthält: Login (Demo), Formular zum Einreichen neuer Übungen,
// Felddiagramm-Editor für die Submit-Seite, Admin-Prüf-Workflow
// (Freigeben / Zurückweisen / Löschen von Einreichungen).
// ══════════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════
// SUBMIT PAGE — Übung einreichen
// ══════════════════════════════════════════════════════

let submitUser = null; // {name, isDemo}
let submitTags = [];
let submitCanvasData = null; // base64 from canvas
let submitFieldType = null;  // Feldtyp zum übernommenen Bild
let submitReplacesId = null; // beim Bearbeiten einer Einreichung: alte Version erst nach erfolgreichem Neu-Einreichen löschen
let submitCanvasSize = null; // Größe des Zeichenfelds beim Übernehmen (optional, für das Live-Zeichnen des Feldbilds)
let submitCanvasObjs = null; // Zeichenobjekte zum übernommenen Bild (Stand beim Übernehmen; unabhängig vom Editor, der beim Öffnen leert)
// Kopie einer Katalog-Übung zum Erweitern: Einreichen erst, wenn Felddiagramm, Titel und Beschreibung vom Original abweichen
let submitCopyOf = null;
let submissions = []; // array of submission objects
let reviewingId = null;

async function _applyProfile(userId){
  const {data:profile}=await _supabase.from('profiles').select('role,reviewer_sports').eq('id',userId).single();
  IS_ADMIN=profile?.role==='admin';
  IS_REVIEWER=profile?.role==='reviewer';
  REVIEWER_SPORTS=profile?.reviewer_sports||[];
  document.body.classList.toggle('admin',IS_ADMIN);
  document.body.classList.toggle('reviewer',IS_REVIEWER);
  if(typeof loadUserSports==='function') await loadUserSports(userId);
  // Verein (Zuordnung, Farbe, Schwerpunkte) mitladen, sonst fehlt er nach dem Anmelden bis zum Neuladen der Seite
  if(typeof loadClubData==='function') await loadClubData(userId);
}

async function loadSubmissions(){
  if(!currentUser){submissions=[];return;}
  let q=_supabase.from('exercises').select('*').neq('status','approved');
  if(IS_ADMIN){
    // sees everything
  } else if(IS_REVIEWER&&REVIEWER_SPORTS.length){
    q=q.in('sport',REVIEWER_SPORTS);
  } else {
    q=q.eq('created_by',currentUser.id);
  }
  const {data,error}=await q;
if(error){console.error('loadSubmissions error:',error);submissions=[];return;}
  submissions=(data||[]).map(e=>({
    id:e.id,name:e.name,desc:e.description,players:e.players,
    duration:e.duration,material:e.material,section:e.section,
    intensity:e.difficulty,tags:TagCanon.normList(e.tags),diagram:e.image,
    canvasObjects:_cvSplit(e.canvas_objects).objs,canvasSize:_cvSplit(e.canvas_objects).size,fieldType:e.field_type||'small',material:e.material||'',
    author:e.author_name||e.created_by,status:e.status,variantReason:e.variant_reason||'',similarTo:e.similar_to||null,sport:e.sport||'',ageGroups:e.age_groups||[],
    submittedAt:new Date(e.created_at).toLocaleDateString('de-DE'),
    submittedTs:new Date(e.created_at).getTime()
  }));
}
function saveSubmissions(){}

function updateSignInBtn(){
  const btn=document.getElementById('authBtn');
  const drop=document.getElementById('authDrop');
  const nameEl=document.getElementById('authDropName');
  const homeBtn=document.getElementById('homeSignInBtn');
  const navKaderBtn=document.getElementById('navKaderBtn');
  // submitUser may not be set yet on init — fall back to currentUser
  const loggedIn=submitUser||(typeof currentUser!=='undefined'&&currentUser);
  if(loggedIn){
    const name=submitUser?submitUser.name:(currentUser.user_metadata?.username||currentUser.email);
    if(btn){btn.textContent='Abmelden';btn.style.background='rgba(255,255,255,.15)';btn.style.color='var(--text-1)';btn.onclick=doLogout;}
    if(drop)drop.style.display='none';
    if(nameEl)nameEl.textContent=name;
    if(homeBtn){homeBtn.textContent='Abmelden';homeBtn.onclick=doLogout;}
    if(navKaderBtn)navKaderBtn.style.display='';
  } else {
    if(btn){btn.textContent='Anmelden';btn.style.background='#fff';btn.style.color='#1a2b1c';btn.onclick=openLoginMod;}
    if(drop)drop.style.display='none';
    if(homeBtn){homeBtn.textContent='Anmelden';homeBtn.onclick=openLoginMod;}
    if(navKaderBtn)navKaderBtn.style.display='none';
  }
}
function toggleAuthDrop(){
  if(!submitUser){goPage('submit');return;}
  const d=document.getElementById('authDrop');
  if(d)d.style.display=d.style.display==='none'?'block':'none';
}
function closeAuthDrop(){
  const d=document.getElementById('authDrop');if(d)d.style.display='none';
}
document.addEventListener('click',e=>{if(!e.target.closest('#authBtnWrap'))closeAuthDrop();});
async function renderSubmitPage(){
  // Restore submitUser from existing Supabase session if not set
  if(!submitUser && currentUser){
    const displayName=currentUser.user_metadata?.username||currentUser.email;
    submitUser={name:displayName,isDemo:false,id:currentUser.id};
  }
  await loadSubmissions();
  if(!submitUser){
    document.getElementById('submitLoginWrap').style.display='block';
    document.getElementById('submitLoggedWrap').style.display='none';
    document.getElementById('loginEmail').value='';
    document.getElementById('loginPass').value='';
  } else {
    document.getElementById('submitLoginWrap').style.display='none';
    document.getElementById('submitLoggedWrap').style.display='block';
    document.getElementById('submitUserTag').textContent = submitUser.name;
    document.getElementById('sAuthorPreview').textContent = submitUser.name;
    renderSubmitChecklist_init();
    _renderMySubmissionsFromCache();
    loadMySubmittedPlans();
    const canReview=IS_ADMIN||IS_REVIEWER;
    if(canReview){ _renderAdminQueueFromCache(); loadAdminPlanQueue(); if(typeof loadAdminBlockQueue==='function') loadAdminBlockQueue(); }
    document.getElementById('adminQueueWrap').style.display = canReview ? 'block' : 'none';
    document.getElementById('adminPlanQueueWrap').style.display = canReview ? 'block' : 'none';
    { const bw=document.getElementById('adminBlockQueueWrap'); if(bw) bw.style.display = canReview ? 'block' : 'none'; }
    // Canvas wird per Button im fieldOverlay geöffnet
  }
  if(typeof _updateFieldTypeOptions==='function') _updateFieldTypeOptions();
}

async function doLogin(){
  const email=(document.getElementById('loginEmail').value||'').trim();
  const pass=document.getElementById('loginPass').value||'';
  if(!email||!pass){showToast('E-Mail und Passwort eingeben','err');return;}
  const btn=document.getElementById('loginBtn');
  if(btn){btn.disabled=true;btn.textContent='Anmelden…';}
  const {data,error}=await _supabase.auth.signInWithPassword({email,password:pass});
  if(error){
    if(btn){btn.disabled=false;btn.textContent='Anmelden';}
    showToast('Login fehlgeschlagen: '+error.message,'err');return;
  }
  currentUser=data.user;
  await _applyProfile(data.user.id);
  const displayName=data.user.user_metadata?.username||data.user.email;
  submitUser={name:displayName,isDemo:false,id:data.user.id};
  renderSubmitPage(); // show page immediately
  updateSignInBtn();
  silentSync();       // sync data in background
  if(typeof loadSquad==='function') loadSquad();
}

function toggleRegisterMode(){
  const usernameField=document.getElementById('loginUsername');
  const agbWrap=document.getElementById('agbWrap');
  const loginBtn=document.getElementById('loginBtn');
  const registerBtn=document.getElementById('registerBtn');
  const isRegMode=usernameField.style.display!=='none';
  if(isRegMode){
    usernameField.style.display='none';
    if(agbWrap)agbWrap.style.display='none';
    document.getElementById('regSportWrap').style.display='none';
    loginBtn.textContent='Anmelden';
    loginBtn.onclick=doLogin;
    registerBtn.textContent='Neu registrieren';
  } else {
    usernameField.style.display='block';
    if(agbWrap)agbWrap.style.display='flex';
    document.getElementById('regSportWrap').style.display='block';
    loginBtn.textContent='Registrieren';
    loginBtn.onclick=doRegister;
    registerBtn.textContent='Zurück zum Login';
  }
}

// Fassung von AGB und Datenschutzerklärung, der bei der Registrierung zugestimmt wird.
// Bei jeder inhaltlichen Änderung der Texte hochsetzen.
const LEGAL_VERSION='2027-01';

async function doRegister(){
  const email=(document.getElementById('loginEmail').value||'').trim();
  const pass=document.getElementById('loginPass').value||'';
  const username=(document.getElementById('loginUsername').value||'').trim();
  if(!email||!pass||!username){showToast('Alle Felder ausfüllen','err');return;}
  if(!document.getElementById('agbCheck')?.checked){showToast('Bitte AGB und Datenschutzerklärung bestätigen','err');return;}
  if(!_regSport){showToast('Bitte eine Sportart wählen','err');return;}
  const {error}=await _supabase.auth.signUp({email,password:pass,options:{data:{username,primary_sport:_regSport,terms_version:LEGAL_VERSION,terms_accepted_at:new Date().toISOString()}}});
  if(error){showToast('Registrierung fehlgeschlagen: '+error.message,'err');return;}
  // Show confirmation pending screen instead of toast
  document.getElementById('loginForm').style.display='none';
  document.getElementById('forgotForm').style.display='none';
  document.getElementById('confirmPendingMsg').style.display='block';
}

function showForgotPassword(){
  document.getElementById('loginForm').style.display='none';
  document.getElementById('forgotForm').style.display='block';
  document.getElementById('confirmPendingMsg').style.display='none';
  document.getElementById('resetEmail').value=document.getElementById('loginEmail').value||'';
}

function hideForgotPassword(){
  document.getElementById('forgotForm').style.display='none';
  document.getElementById('loginForm').style.display='block';
}

function backToLogin(){
  document.getElementById('confirmPendingMsg').style.display='none';
  document.getElementById('loginForm').style.display='block';
  // Reset to login mode (not register)
  document.getElementById('loginUsername').style.display='none';
  document.getElementById('loginBtn').textContent='Anmelden';
  document.getElementById('loginBtn').onclick=doLogin;
  document.getElementById('registerBtn').textContent='Neu registrieren';
}

async function doResetPassword(){
  const email=(document.getElementById('resetEmail').value||'').trim();
  if(!email){showToast('E-Mail-Adresse eingeben','err');return;}
  const redirectUrl=window.location.origin+window.location.pathname;
  const {error}=await _supabase.auth.resetPasswordForEmail(email,{redirectTo:redirectUrl});
  if(error){showToast('Fehler: '+error.message,'err');return;}
  showToast('Reset-Link gesendet – bitte E-Mail prüfen');
  hideForgotPassword();
}

function showSetNewPasswordDialog(){
  // Navigate to submit page so the dialog is visible
  goPage('submit');
  document.getElementById('submitLoginWrap').style.display='block';
  document.getElementById('submitLoggedWrap').style.display='none';
  document.getElementById('loginForm').style.display='none';
  document.getElementById('forgotForm').style.display='none';
  document.getElementById('confirmPendingMsg').style.display='none';
  document.getElementById('setNewPasswordForm').style.display='block';
  document.getElementById('newPassword1').value='';
  document.getElementById('newPassword2').value='';
}

async function doSetNewPassword(){
  const p1=(document.getElementById('newPassword1').value||'');
  const p2=(document.getElementById('newPassword2').value||'');
  if(!p1||!p2){showToast('Beide Felder ausfüllen','err');return;}
  if(p1.length<6){showToast('Passwort muss mindestens 6 Zeichen haben','err');return;}
  if(p1!==p2){showToast('Passwörter stimmen nicht überein','err');return;}
  const {error}=await _supabase.auth.updateUser({password:p1});
  if(error){showToast('Fehler: '+error.message,'err');return;}
  showToast('Passwort erfolgreich gesetzt – du bist jetzt angemeldet');
  document.getElementById('setNewPasswordForm').style.display='none';
  // Session is now active — reload submit page
  const {data:{user}}=await _supabase.auth.getUser();
  if(user){
    currentUser=user;
    await _applyProfile(user.id);
    const displayName=user.user_metadata?.username||user.email;
    submitUser={name:displayName,isDemo:false,id:user.id};
  }
  renderSubmitPage();
  updateSignInBtn();
}

function deleteAccount(){
  if(!currentUser) return;
  if(IS_ADMIN){ showToast('App-Admin:innen können ihr Konto nicht selbst löschen.','err'); return; }
  if(typeof currentClubRole!=='undefined'&&currentClubRole==='club_admin'){
    showToast('Du bist Vereinsadmin: Übergib zuerst die Admin-Rolle oder lösche den Verein.','err'); return;
  }
  _showDeleteAccountModal();
}

function _showDeleteAccountModal(){
  document.getElementById('deleteAccountModal')?.remove();
  const modal=document.createElement('div');
  modal.id='deleteAccountModal';
  modal.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:9999;display:flex;overflow-y:auto;padding:16px;';
  modal.innerHTML=`
    <div style="margin:auto;background:var(--bg);border-radius:16px;max-width:500px;width:100%;padding:28px;box-shadow:0 20px 60px rgba(0,0,0,.6);border:1px solid rgba(229,57,53,.4);">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:18px;">
        <span style="font-size:calc(26px*var(--fs,1));">⚠️</span>
        <div style="font-family:'Barlow Condensed',sans-serif;font-size:calc(20px*var(--fs,1));font-weight:900;color:#e53935;">Konto löschen – bitte lies das sorgfältig</div>
      </div>
      <div style="background:rgba(229,57,53,.08);border:1px solid rgba(229,57,53,.3);border-radius:10px;padding:16px;margin-bottom:20px;font-size:calc(13px*var(--fs,1));line-height:1.7;color:var(--text-1);">
        <div>Du bist dabei, dein Konto <strong>${_escUser(currentUser.email||'')}</strong> dauerhaft zu löschen. Diese Aktion <strong>kann nicht rückgängig gemacht werden</strong> – auch nicht durch den Support.</div>
        <div style="margin-top:12px;font-weight:700;font-size:calc(12px*var(--fs,1));color:#e53935;text-transform:uppercase;letter-spacing:.5px;">Folgendes wird unwiderruflich gelöscht:</div>
        <ul style="margin:6px 0 0 16px;padding:0;">
          <li>Dein Login (E-Mail, Benutzername, Passwort)</li>
          <li>Dein Kader mit allen Spieler:innen</li>
          <li>Deine gespeicherten Trainingspläne und Langzeit-Blöcke</li>
          <li>Deine Bewertungen und offene Beitrittsanfragen</li>
        </ul>
        <div style="margin-top:12px;font-weight:700;font-size:calc(12px*var(--fs,1));color:#e53935;text-transform:uppercase;letter-spacing:.5px;">Außerdem gilt:</div>
        <ul style="margin:6px 0 0 16px;padding:0;">
          <li><strong>Von dir eingereichte Übungen und Trainingspläne bleiben bestehen</strong> (im Katalog, in der Bibliothek bzw. in der Prüfung), werden aber anonymisiert – ohne deinen Namen. Sie verschwinden nur, wenn sie manuell gelöscht werden</li>
          <li>Ein belegter Vereins-Slot wird freigegeben</li>
        </ul>
      </div>
      <label style="display:flex;align-items:flex-start;gap:12px;cursor:pointer;padding:14px;border:2px solid rgba(229,57,53,.3);border-radius:10px;background:rgba(229,57,53,.05);">
        <input type="checkbox" id="deleteAccountConsent" onchange="
          const btn=document.getElementById('deleteAccountConfirmBtn');
          btn.style.display=this.checked?'block':'none';
          btn.style.color='#fff';
          btn.style.webkitTextFillColor='#fff';
        " style="width:18px;height:18px;margin-top:2px;flex-shrink:0;accent-color:#e53935;cursor:pointer;">
        <span style="font-size:calc(13px*var(--fs,1));font-weight:700;line-height:1.5;">Ich verstehe, dass mein Konto und alle zugehörigen Daten <span style="color:#e53935;">dauerhaft und unwiderruflich gelöscht</span> werden und nicht wiederhergestellt werden können.</span>
      </label>
      <div style="display:flex;gap:10px;margin-top:18px;align-items:center;">
        <button onclick="document.getElementById('deleteAccountModal').remove()" style="flex:1;padding:11px;background:var(--surface-2);color:var(--text-1);border:1px solid var(--border);border-radius:8px;font-family:'Barlow Condensed',sans-serif;font-size:calc(14px*var(--fs,1));font-weight:800;cursor:pointer;">Abbrechen</button>
        <button id="deleteAccountConfirmBtn" onclick="_executeDeleteAccount()" style="display:none;flex:1;padding:11px;background:#c62828;color:#fff;-webkit-text-fill-color:#fff;border:none;border-radius:8px;font-family:'Barlow Condensed',sans-serif;font-size:calc(14px*var(--fs,1));font-weight:900;cursor:pointer;letter-spacing:.3px;text-shadow:none;filter:none;">🗑 Konto final löschen</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  modal.addEventListener('click',e=>{ if(e.target===modal) modal.remove(); });
}

async function _executeDeleteAccount(){
  const btn=document.getElementById('deleteAccountConfirmBtn');
  if(btn){ btn.disabled=true; btn.textContent='Wird gelöscht …'; }
  const {error}=await _supabase.rpc('delete_my_account');
  if(error){
    if(btn){ btn.disabled=false; btn.textContent='🗑 Konto final löschen'; }
    showToast('Konto konnte nicht gelöscht werden: '+error.message,'err');
    return;
  }
  document.getElementById('deleteAccountModal')?.remove();
  await doLogout();
  goPage('home');
  showToast('Dein Konto wurde dauerhaft gelöscht.');
}

async function doLogout(){
  await _supabase.auth.signOut();
  try{ localStorage.removeItem('ac_squad'); localStorage.removeItem('ac_coaches'); }catch(e){}
  if(typeof squad!=='undefined') squad=[];
  if(typeof squadAll!=='undefined') squadAll=[];
  if(typeof coaches!=='undefined') coaches=[];
  if(typeof playerNotes!=='undefined') playerNotes=[];
  if(typeof calEntries!=='undefined') calEntries=[];
  if(typeof _pubBlocks!=='undefined') _pubBlocks=[];
  if(typeof resetPlanPlayerNames==='function') resetPlanPlayerNames();
  if(typeof blockLibrary!=='undefined') blockLibrary=blockLibrary.filter(b=>!b._dbId); // nur lokal noch nicht gesicherte Einträge behalten
  currentUser=null; IS_ADMIN=false; IS_REVIEWER=false; REVIEWER_SPORTS=[]; USER_TIER='basic'; try{localStorage.removeItem('ac_tier');}catch(e){}
  if(typeof _clearClubState==='function') _clearClubState(); // Verein, Vereinsfarbe und Schwerpunkte zurücksetzen
  if(typeof clearUserSports==='function') clearUserSports();
  if(typeof renderSavedPlans==='function') renderSavedPlans();
  if(typeof renderLtp==='function') renderLtp();
  if(typeof renderLibrary==='function'&&typeof activeLtpTab!=='undefined'&&activeLtpTab===1) renderLibrary();
  document.body.classList.remove('admin');
  document.body.classList.remove('reviewer');
  if(typeof refreshSportAvailability==='function') refreshSportAvailability();
  submitUser=null; submitTags=[]; submitCanvasData=null; submitCanvasObjs=null; submitCanvasSize=null; submitCopyOf=null;
  renderSubmitPage();
  updateSignInBtn();
}

// ── Material builder for submit form ────────────────
function updateSMatField(){
  const sels = document.querySelectorAll('.mat-sel[data-smat]');
  const counted = [];
  sels.forEach(s=>{ if(s.closest('.mat-select-row')?.style.display==='none') return; const v=parseInt(s.value)||0; if(v>0) counted.push(v+'× '+s.dataset.smat); });
  const free = (document.getElementById('sMatFree')||{value:''}).value.trim();
  const parts = [...counted];
  if(free) parts.push(...free.split(',').map(x=>x.trim()).filter(Boolean));
  const f = document.getElementById('sMat'); if(f) f.value = parts.join(', ');
}

// ── Checklist logic ──────────────────────────────────
function renderSubmitChecklist_init(){
  submitTags = [];
  renderSTagDisplay();
  document.getElementById('sName').value='';
  document.getElementById('sDesc').value='';
  document.getElementById('sPlayers').value='';
  document.getElementById('sDuration').value='';
  document.getElementById('sSec').value='';
  document.getElementById('sIntensity').value='';
  document.getElementById('sMat').value='';
  document.getElementById('sDescCount').textContent='0 Zeichen';
  renderAgePicker('sAgePick',[],{required:true,onChange:updateSubmitChecklist});
  const pv=document.getElementById('sPreviewWrap'); if(pv) pv.style.display='none';
  submitCanvasData=null; submitCanvasObjs=null; submitCanvasSize=null; submitFieldType=null; submitReplacesId=null;
  if(submitCopyOf) _applySubmitCopy();
  _syncSubmitCopyUI();
  updateSubmitChecklist();
}

// ── Übung aus dem Katalog kopieren und erweitern ─────
function copyExToSubmit(id){
  if(isGuest()){showLoginRequired('Das Kopieren von Übungen');return;}
  const e=exercises.find(x=>x.id===id); if(!e) return;
  if(typeof closeMod==='function') closeMod('exDetailMod');
  submitCopyOf={id:e.id,name:e.name||'',desc:e.desc||'',objs:JSON.parse(JSON.stringify(e.canvasObjects||[])),
    fieldType:e.fieldType||'small',curObjs:null,players:e.players||'',duration:e.duration||'',
    difficulty:e.difficulty||'',section:e.section,tags:[...(e.tags||[])],ageGroups:[...(e.ageGroups||[])],material:e.material||''};
  submitCanvasData=null;
  goPage('submit');
  showToast('Kopie angelegt – Felddiagramm, Titel und Beschreibung anpassen.');
}
function _applySubmitCopy(){
  const c=submitCopyOf; if(!c) return;
  const set=(i,v)=>{const el=document.getElementById(i); if(el) el.value=v;};
  set('sName',c.name); set('sDesc',c.desc); set('sPlayers',c.players); set('sDuration',c.duration||'');
  set('sIntensity',c.difficulty); set('sSec',c.section??''); set('sMatFree',c.material);
  if(typeof updateSMatField==='function') updateSMatField();
  submitTags=[...c.tags]; renderSTagDisplay(); renderSTagSuggestions();
  renderAgePicker('sAgePick',c.ageGroups,{required:true,onChange:updateSubmitChecklist});
}
function discardSubmitCopy(){
  submitCopyOf=null; submitCanvasData=null; submitCanvasObjs=null; submitCanvasSize=null;
  renderSubmitChecklist_init();
}
function _syncSubmitCopyUI(){
  const b=document.getElementById('submitCopyBanner');
  if(b) b.style.display=submitCopyOf?'flex':'none';
  const n=document.getElementById('submitCopyName'); if(n&&submitCopyOf) n.textContent=submitCopyOf.name;
  ['chk-cp-canvas','chk-cp-name','chk-cp-desc'].forEach(i=>{const el=document.getElementById(i); if(el) el.style.display=submitCopyOf?'':'none';});
}
const _normTxt=s=>(s||'').replace(/s+/g,' ').trim().toLowerCase();

function updateSubmitChecklist(){
  const name = (document.getElementById('sName')||{value:''}).value.trim();
  const desc = (document.getElementById('sDesc')||{value:''}).value.trim();
  const players = (document.getElementById('sPlayers')||{value:''}).value.trim();
  const duration = (document.getElementById('sDuration')||{value:''}).value.trim();
  const sec = (document.getElementById('sSec')||{value:''}).value;
  const intensity = (document.getElementById('sIntensity')||{value:''}).value;
  const dc = document.getElementById('sDescCount');
  if(dc) dc.textContent = desc.length + ' Zeichen';

  const checks = {
    'chk-name': name.length >= 2,
    'chk-desc': desc.length >= 20,
    'chk-players': players.length > 0,
    'chk-duration': duration.length > 0 && parseInt(duration) > 0,
    'chk-intensity': intensity !== '',
    'chk-section': sec !== '',
    'chk-age': getAgeSel('sAgePick').length > 0,
    'chk-tags': submitTags.length >= 3,
    'chk-canvas': !!submitCanvasData && !!(submitCanvasObjs&&submitCanvasObjs.length),
  };
  if(submitCopyOf){
    checks['chk-cp-canvas'] = !!submitCanvasData && JSON.stringify(submitCanvasObjs||[])!==JSON.stringify(submitCopyOf.objs);
    checks['chk-cp-name'] = _normTxt(name)!==_normTxt(submitCopyOf.name);
    checks['chk-cp-desc'] = _normTxt(desc)!==_normTxt(submitCopyOf.desc);
  }

  let allOk = true;
  Object.entries(checks).forEach(([id,ok])=>{
    const el = document.getElementById(id);
    if(!el) return;
    if(!ok) allOk = false;
    el.classList.toggle('ok', ok);
    const dot = el.querySelector('.chk-dot');
    if(dot) dot.textContent = ok ? '✓' : '';
  });

  const btn = document.getElementById('submitBtn');
  if(btn) btn.disabled = !allOk;
  const pbtn = document.getElementById('submitPlanBtn');
  if(pbtn) pbtn.disabled = !allOk;
}

// ── Tags for submit form ─────────────────────────────
async function addSTag(val){
  const inp = document.getElementById('sTagIn');
  const raw = (val || (inp&&inp.value)||'');
  if(inp&&!val) inp.value='';
  const v = await tagGate(raw);
  if(v && !submitTags.includes(v)){ submitTags.push(v); renderSTagDisplay(); updateSubmitChecklist(); renderSTagSuggestions(); }
}
function removeSTag(t){ submitTags = submitTags.filter(x=>x!==t); renderSTagDisplay(); updateSubmitChecklist(); renderSTagSuggestions(); }
function renderSTagDisplay(){
  const el = document.getElementById('sAtags'); if(!el) return;
  el.innerHTML = submitTags.map(t=>`<span class="atag" style="${tagStyle(t)}">${esc(t)}<button onclick="removeSTag('${escJs(t)}')" style="color:inherit;background:none;border:none;cursor:pointer;margin-left:3px;font-size:calc(11px*var(--fs,1));">×</button></span>`).join('');
}

function renderSTagSuggestions(){
  const el = document.getElementById('sStags'); if(!el) return;
  const query = (document.getElementById('sTagIn')?.value||'').trim().toUpperCase();
  const sec = parseInt(document.getElementById('sSec')?.value);

  // Vorschläge nur aus den Übungen der AKTUELLEN Sportart und desselben Abschnitts (jede Sportart baut ihre Tags neu auf)
  const freq = {};
  sportExercises().forEach(e=>{
    if(!isNaN(sec) && e.section !== sec) return;
    (e.tags||[]).forEach(t=>{ freq[t]=(freq[t]||0)+1; });
  });

  // Filter: not already added, optionally matching typed text
  let suggestions = Object.entries(freq)
    .filter(([t])=>!submitTags.includes(t) && (!query || t.includes(query)))
    .sort((a,b)=>b[1]-a[1])
    .slice(0,12)
    .map(([t])=>t);

  if(!suggestions.length){ el.innerHTML=''; return; }

  el.innerHTML = `<div style="font-size:calc(9px*var(--fs,1));font-weight:800;letter-spacing:.5px;text-transform:uppercase;color:var(--text-3);margin-bottom:5px;">Vorschläge</div>`
    + suggestions.map(t=>`<button class="tag-suggest-chip" onclick="addSTag('${escJs(t)}')" style="${tagStyle(t)}">${esc(t)}</button>`).join('');
}

// ── Submit exercise ──────────────────────────────────
async function submitExercise(alsoPlan){
  if(!submitUser||!currentUser)return;
  if(window._submittingEx) return; window._submittingEx=true;
  try{ await _submitExerciseInner(alsoPlan===true); } finally { window._submittingEx=false; }
}
async function _submitExerciseInner(alsoPlan){
  if(!getAgeSel('sAgePick').length){showToast('Bitte mindestens eine Altersstufe wählen','err');return;}
  // Doppelungs-Kontrolle: ähnliche Übungen zeigen, bei „ist etwas anderes“ Begründung verlangen
  const _dup=await simDupGate(simCandidateFromForm(),[submitReplacesId,submitCopyOf&&submitCopyOf.id].filter(Boolean));
  if(!_dup.go)return;
  const sec=parseInt(document.getElementById('sSec').value);
  // Upload image to Storage (avoid storing large base64 in DB)
  let imageUrl=submitCanvasData||null;
  if(submitCanvasData){
    showToast('Bild wird hochgeladen…','');
    const uploaded=await uploadImageToStorage(submitCanvasData);
    if(uploaded)imageUrl=uploaded;
  }
  const _row={
    name:document.getElementById('sName').value.trim(),
    description:document.getElementById('sDesc').value.trim(),
    players:document.getElementById('sPlayers').value.trim(),
    material:document.getElementById('sMat').value.trim(),
    section:sec,
    difficulty:document.getElementById('sIntensity').value,
    duration:parseInt(document.getElementById('sDuration')?.value)||null,
    tags:submitTags,
    image:imageUrl,
    canvas_objects:(submitCanvasObjs&&submitCanvasObjs.length)?_cvJoin(submitCanvasObjs,submitCanvasSize):null,
    created_by:currentUser.id,
    author_name:_publicAuthorName(null),
    sport:_curSportId(), // nie leer: jede Übung gehört einer Sportart
    field_type:submitFieldType||'small',
    age_groups:getAgeSel('sAgePick'),
    status:'pending'
  };
  if(_dup.reason){_row.variant_reason=_dup.reason;_row.similar_to=_dup.similarTo;}
  let {data:_ins,error}=await _supabase.from('exercises').insert(_row).select('id,canvas_objects').single();
  if(error&&/variant_reason|similar_to/.test(error.message||'')){ // Spalten noch nicht angelegt: ohne Begründung einreichen, damit nichts verloren geht
    delete _row.variant_reason;delete _row.similar_to;
    ({data:_ins,error}=await _supabase.from('exercises').insert(_row).select('id,canvas_objects').single());
  }
  // Sicherheitsnetz: die Zeichnung muss wirklich in der Datenbank angekommen sein, sonst ist die Übung später nicht bearbeitbar
  if(!error && _ins && (submitCanvasObjs||[]).length && _cvSplit(_ins.canvas_objects).objs.length!==submitCanvasObjs.length){
    await _supabase.from('exercises').delete().eq('id',_ins.id).eq('created_by',currentUser.id);
    showToast('Die Zeichnung konnte nicht gesichert werden – bitte erneut einreichen','err');return;
  }
  if(error){showToast(/age_groups/.test(error.message||'')?'Fehler: Datenbank-Spalte age_groups fehlt (Admin informieren)':'Fehler beim Einreichen','err');return;}
  if(submitReplacesId){ await _supabase.from('exercises').delete().eq('id',submitReplacesId).eq('created_by',currentUser.id); submitReplacesId=null; }
  if(alsoPlan && _ins){
    // Übung sofort nutzbar machen: lokal als "in Prüfung" führen und in den aktuellen Plan legen
    const _loc={id:_ins.id,name:document.getElementById('sName').value.trim(),players:document.getElementById('sPlayers').value.trim(),material:document.getElementById('sMat').value.trim(),section:sec,difficulty:document.getElementById('sIntensity').value,desc:document.getElementById('sDesc').value.trim(),tags:[...submitTags],image:imageUrl,duration:parseInt(document.getElementById('sDuration')?.value)||null,canvasObjects:(submitCanvasObjs&&submitCanvasObjs.length)?JSON.parse(JSON.stringify(submitCanvasObjs)):[],fieldType:submitFieldType||'small',sport:window.currentSport?.id||'fussball',ageGroups:getAgeSel('sAgePick'),status:'pending'};
    if(!exercises.some(e=>e.id===_loc.id)) exercises.push(_loc);
    if(typeof addToPlanOrPick==='function') addToPlanOrPick(_loc.id,sec); else addToPlan(_loc.id,Math.min(sec,4));
    save();
    showToast('✓ Übung eingereicht und in den Plan eingefügt.');
  } else
  showToast('✓ Übung eingereicht! Das Admin-Team prüft sie.');
  submitCopyOf=null;
  renderSubmitChecklist_init();
  submitCanvasData=null; submitCanvasObjs=null; submitCanvasSize=null;
  const sPreview=document.getElementById('sPreviewWrap');
  if(sPreview) sPreview.style.display='none';
  canvasObjects=[];playerCounters={};undoStack=[];selectedObjIdx=null;linePhase=0;lineStart=null;
  const ftSel=document.getElementById('fieldType');if(ftSel)ftSel.value='small';
  if(typeof redraw==='function')redraw();
  await loadSubmissions();
  _renderMySubmissionsFromCache();
  if(IS_ADMIN||IS_REVIEWER) _renderAdminQueueFromCache();
}

// ── My Submissions ───────────────────────────────────
function _renderMySubmissionsFromCache(){
  if(!submitUser) return;
  const el = document.getElementById('mySubList'); if(!el) return;
  const mine = submissions.filter(s => _inCurSport(s) && s.author === currentUser?.id && (s.status==='pending'||s.status==='review'))
                          .sort((a,b)=>b.submittedTs-a.submittedTs);
  if(!mine.length){ el.innerHTML='<div style="font-size:calc(12px*var(--fs,1));color:var(--text-3);padding:8px 0;">Noch keine Einreichungen.</div>'; return; }
  const statusLabel = {pending:'Ausstehend', review:'In Review', approved:'Freigegeben', rejected:'Abgelehnt'};
  el.innerHTML = mine.map(s=>`
    <div class="sub-item">
      <div class="sub-item-name">${esc(s.name)}</div>
      <div class="sub-item-meta">
        <span class="sub-status ${esc(s.status)}">${esc(statusLabel[s.status]||s.status)}</span>
        <span class="sub-date">${esc(s.submittedAt)}</span>
        ${s.status==='pending'?`
          <button class="sub-action-btn sub-edit-btn" onclick="editSubmission('${escJs(s.id)}')">Bearbeiten</button>
          <button class="sub-action-btn sub-withdraw-btn" onclick="withdrawSubmission('${escJs(s.id)}')">Zurückziehen</button>
        `:''}
      </div>
    </div>`).join('');
}
async function withdrawSubmission(id){
  if(!confirm('Einreichung wirklich zurückziehen?')) return;
  const {error}=await _supabase.from('exercises').delete().eq('id',id).eq('created_by',currentUser.id);
  if(error){showToast('Fehler beim Zurückziehen','err');return;}
  showToast('Einreichung zurückgezogen.');
  await loadSubmissions();
  _renderMySubmissionsFromCache();
  if(IS_ADMIN||IS_REVIEWER) _renderAdminQueueFromCache();
}
async function editSubmission(id){
  const s=submissions.find(x=>x.id===id); if(!s) return;
  // Formular vorausfüllen; die alte Version wird erst nach erfolgreichem Neu-Einreichen ersetzt (nichts geht verloren)
  document.getElementById('sPreviewWrap')&&(document.getElementById('sPreviewWrap').style.display='none');
  document.getElementById('sName').value=s.name||'';
  document.getElementById('sDesc').value=s.desc||'';
  document.getElementById('sPlayers').value=s.players||'';
  document.getElementById('sDuration').value=s.duration||'';
  document.getElementById('sIntensity').value=s.intensity||'';
  document.getElementById('sSec').value=s.section??'';
  submitTags=s.tags||[];
  renderSTagDisplay();
  { const mf=document.getElementById('sMatFree'); if(mf) mf.value=s.material||''; if(typeof updateSMatField==='function') updateSMatField(); }
  renderAgePicker('sAgePick',s.ageGroups||[],{required:true,onChange:updateSubmitChecklist});
  submitReplacesId=id; submitFieldType=s.fieldType||'small';
  submitCanvasObjs=(s.canvasObjects&&s.canvasObjects.length)?JSON.parse(JSON.stringify(s.canvasObjects)):null; submitCanvasSize=s.canvasSize||null;
  if(s.diagram){submitCanvasData=s.diagram;const p=document.getElementById('sPreviewWrap');const img=document.getElementById('sPreviewImg');if(p&&img){img.src=s.diagram;p.style.display='block';}}
  updateSubmitChecklist();
  document.querySelector('.submit-form-wrap')?.scrollIntoView({behavior:'smooth',block:'start'});
  showToast(submitCanvasObjs?'Übung zum Bearbeiten geladen – nach Änderung erneut einreichen.':'Übung geladen – die Zeichnung ist nicht gespeichert, bitte das Felddiagramm neu zeichnen.');
}
async function renderMySubmissions(){
  await loadSubmissions();
  _renderMySubmissionsFromCache();
}

// ── Admin Queue ──────────────────────────────────────
// Einreichung im ausgeblendeten Abschnitt (Open Field in Sportarten ohne ihn) zählt zum ersten sichtbaren (Warm Up)
function _subSecIs(sub,i){const sec=(sub.section===0&&typeof _secHidden==='function'&&_secHidden(0))?1:sub.section;return sec===i;}
function _renderAdminQueueFromCache(){
  const el = document.getElementById('queueCards'); if(!el) return;
  const pending = submissions.filter(s=>_inCurSport(s)&&(s.status==='pending'||s.status==='review')); // nur die gewählte Sportart
  el.innerHTML = SECS.map((s,i)=>{
    if(typeof sectionVisible==='function'&&!sectionVisible(i)) return ''; // Sportart ohne diesen Abschnitt (z. B. kein Open Field)
    const count = pending.filter(sub=>_subSecIs(sub,i)).length;
    return `<div class="queue-card" onclick="openQueueSection(${i})" style="--sc:${s.color}">
      <div class="queue-card-top">
        <div class="queue-card-dot" style="background:${s.color}"></div>
        <span class="queue-badge ${count===0?'zero':''}">${count}</span>
      </div>
      <div class="queue-card-name">${s.name}</div>
      <div class="queue-card-desc">${count===0?'Keine offenen Einreichungen':count+' Übung'+(count!==1?'en':'')+' warten auf Prüfung'}</div>
    </div>`;
  }).join('');
}
async function renderAdminQueue(){
  await loadSubmissions();
  _renderAdminQueueFromCache();
}

async function openQueueSection(secIdx){
  await loadSubmissions();
  const subs = submissions.filter(s=>_inCurSport(s) && (s.status==='pending'||s.status==='review') && _subSecIs(s,secIdx))
                          .sort((a,b)=>a.submittedTs-b.submittedTs); // älteste zuerst
  const el = document.getElementById('subListContent'); if(!el) return;
  document.getElementById('subListModTit').textContent = SECS[secIdx].name + ' – Einreichungen';
  if(!subs.length){
    el.innerHTML='<div style="font-size:calc(13px*var(--fs,1));color:var(--text-3);padding:12px;">Keine offenen Einreichungen für diesen Abschnitt.</div>';
  } else {
    el.innerHTML = subs.map(s=>`
      <div class="sub-list-item" onclick="openReviewMod('${escJs(s.id)}')">
        <div class="sub-list-thumb">${s.diagram?`<img src="${esc(s.diagram)}" style="width:100%;height:100%;object-fit:cover;">`:_ballIcon()}</div>
        <div class="sub-list-info">
          <div class="sub-list-name">${esc(s.name)}${simBadge(s)}</div>
          <div class="sub-list-meta">👤 ${esc(s.author)} · ${SECS[s.section].name}${s.sport?' · '+esc(s.sport):''} · ${esc(s.tags.slice(0,3).join(', '))}</div>
        </div>
        <div class="sub-list-date">${esc(s.submittedAt)}</div>
      </div>`).join('');
  }
  openMod('subListMod');
}

function openReviewMod(id){
  const s = submissions.find(x=>x.id===id); if(!s) return;
  reviewingId = id;
  document.getElementById('reviewModTit').textContent = s.name;
  document.getElementById('reviewAuthorName').textContent = s.author;
  document.getElementById('reviewDate').textContent = 'Eingereicht: ' + s.submittedAt;
  document.getElementById('rv-name').value = s.name;
  document.getElementById('rv-desc').value = s.desc;
  document.getElementById('rv-players').value = s.players||'';
  document.getElementById('rv-duration').value = s.duration||'';
  document.getElementById('rv-mat').value = s.material||'';
  document.getElementById('rv-sec').value = s.section; window._rvSecUser = false;
  document.getElementById('rv-intensity').value = s.intensity||'Leicht';
  document.getElementById('rv-tags').value = (s.tags||[]).join(', ');
  renderAgePicker('rvAgePick', s.ageGroups||[], {sport:s.sport||undefined});
  window._simVariantOf=null; simReviewPanel(id);
  // Show diagram
  const cw = document.getElementById('rv-canvas-wrap');
  if(s.diagram){ cw.innerHTML=`<img src="${esc(s.diagram)}" style="width:100%;display:block;border-radius:6px;">`; }
  else { cw.innerHTML='<div style="padding:20px;text-align:center;color:var(--text-3);">Kein Diagramm</div>'; }
  closeMod('subListMod');
  openMod('reviewMod');
}

const _ALL_SPORTS=[{id:'fussball',label:'Fußball'},{id:'volleyball',label:'Volleyball'},{id:'tennis',label:'Tennis'},{id:'basketball',label:'Basketball'},{id:'handball',label:'Handball'}];

function _roleLabel(u){
  if(u.role==='admin') return 'Admin';
  if(u.role==='reviewer'){
    const sports=(u.reviewer_sports||[]).map(s=>_ALL_SPORTS.find(x=>x.id===s)?.label||s).join(', ');
    return 'Reviewer'+(sports?` (${sports})`:'');
  }
  return 'Trainer:in';
}

function _userActions(u){
  if(u.id===currentUser?.id) return '<span style="font-size:calc(11px*var(--fs,1));color:var(--text-3);">Du</span>';
  const btnStyle='padding:5px 10px;border-radius:7px;font-size:calc(11px*var(--fs,1));font-weight:700;cursor:pointer;border:none;';
  if(u.role==='admin') return `<button onclick="setUserRole('${escJs(u.id)}','coach')" style="${btnStyle}background:var(--surface-2);border:1px solid var(--border);color:var(--text-1);">Admin entziehen</button>`;

  const sportChecks=_ALL_SPORTS.map(s=>{
    const checked=(u.reviewer_sports||[]).includes(s.id)?'checked':'';
    return `<label style="display:flex;align-items:center;gap:4px;font-size:calc(11px*var(--fs,1));cursor:pointer;"><input type="checkbox" data-uid="${esc(u.id)}" data-sport="${esc(s.id)}" ${checked} onchange="_toggleReviewerSport(this)" style="cursor:pointer;">${esc(s.label)}</label>`;
  }).join('');

  const reviewerActive=u.role==='reviewer';
  return `<div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end;">
    <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">${sportChecks}</div>
    <div style="display:flex;gap:6px;">
      <button onclick="setUserRole('${escJs(u.id)}','${reviewerActive?'coach':'reviewer'}')" style="${btnStyle}background:${reviewerActive?'var(--surface-2)':'#1565c0'};${reviewerActive?'border:1px solid var(--border);color:var(--text-1);':'color:#fff;'}">
        ${reviewerActive?'Reviewer entziehen':'Reviewer machen'}
      </button>
      <button onclick="setUserRole('${escJs(u.id)}','admin')" style="${btnStyle}background:var(--accent);color:#fff;">Admin machen</button>
    </div>
  </div>`;
}

let _adminUsers=[], _clubNames={}, _userFilter='all', _userQuery='', _userListOpen=true;
const _USER_FILTERS=[
  {id:'all',label:'Alle',test:()=>true},
  {id:'admin',label:'Admin:innen',test:u=>u.role==='admin'},
  {id:'reviewer',label:'Reviewer',test:u=>u.role==='reviewer'},
  {id:'clubadmin',label:'Vereinsadmin:innen',test:u=>u.club_role==='club_admin'},
  {id:'coach',label:'Trainer:innen',test:u=>u.role!=='admin'&&u.role!=='reviewer'&&u.club_role!=='club_admin'}
];

function _escUser(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

function _clubLabel(u){
  if(!u.club_role) return '';
  const name=_clubNames[u.club_id]?` (${_escUser(_clubNames[u.club_id])})`:'';
  return u.club_role==='club_admin'?` · Vereinsadmin${name}`:` · Vereinstrainer:in${name}`;
}

function toggleUserList(){
  _userListOpen=!_userListOpen;
  const b=document.getElementById('userListBody'), c=document.getElementById('userListChevron');
  if(b) b.style.display=_userListOpen?'':'none';
  if(c) c.textContent=_userListOpen?'▾':'▸';
}

function setUserFilter(id){ _userFilter=id; renderUserListView(); }

async function renderUserList(){
  const el=document.getElementById('userList');if(!el)return;
  const {data:users}=await _supabase.from('profiles').select('id,role,reviewer_sports,club_id,club_role');
  const {data:clubs}=await _supabase.from('clubs').select('id,name');
  _clubNames={}; (clubs||[]).forEach(c=>{_clubNames[c.id]=c.name;});
  const nm=await _loadNames((users||[]).map(u=>u.id));
  _adminUsers=(users||[]).map(u=>({...u,name:nm[u.id]||('Nutzer:in '+String(u.id).slice(0,6))})).sort((a,b)=>a.name.localeCompare(b.name));
  renderUserListView();
}

function renderUserListView(){
  const el=document.getElementById('userList');if(!el)return;
  const q=_userQuery.trim().toLowerCase();
  const filt=_USER_FILTERS.find(f=>f.id===_userFilter)||_USER_FILTERS[0];
  const list=_adminUsers.filter(u=>filt.test(u)&&(!q||(u.name||'').toLowerCase().includes(q)));
  const chips=document.getElementById('userFilterChips');
  if(chips) chips.innerHTML=_USER_FILTERS.map(f=>{
    const n=_adminUsers.filter(f.test).length, on=f.id===_userFilter;
    return `<button onclick="setUserFilter('${f.id}')" style="padding:5px 11px;border-radius:16px;border:1.5px solid ${on?'var(--accent)':'var(--border)'};background:${on?'var(--accent)':'none'};color:${on?'#fff':'var(--text-2)'};font-size:calc(12px*var(--fs,1));font-weight:700;cursor:pointer;">${f.label} (${n})</button>`;
  }).join('');
  const cnt=document.getElementById('userCount');
  if(cnt) cnt.textContent=(list.length===_adminUsers.length)?`${_adminUsers.length} Nutzer:innen`:`${list.length} von ${_adminUsers.length} Nutzer:innen`;
  if(!list.length){el.innerHTML='<div style="font-size:calc(13px*var(--fs,1));color:var(--text-3);padding:6px 0;">Keine Nutzer:innen gefunden.</div>';return;}
  el.innerHTML=list.map(u=>`
    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:12px 14px;background:var(--surface-2);border-radius:9px;border:1px solid var(--border);">
      <div style="min-width:0;">
        <div style="font-size:calc(13px*var(--fs,1));font-weight:700;color:var(--text-1);word-break:break-all;">${_escUser(u.name||u.id)}</div>
        <div style="font-size:calc(11px*var(--fs,1));color:var(--text-3);margin-top:2px;">${esc(_roleLabel(u))}${_clubLabel(u)}</div>
      </div>
      <div>${_userActions(u)}</div>
    </div>`).join('');
}

async function _toggleReviewerSport(cb){
  const userId=cb.dataset.uid, sport=cb.dataset.sport;
  const {data:p}=await _supabase.from('profiles').select('reviewer_sports').eq('id',userId).single();
  let sports=p?.reviewer_sports||[];
  if(cb.checked) sports=[...new Set([...sports,sport])];
  else sports=sports.filter(s=>s!==sport);
  await _supabase.from('profiles').update({reviewer_sports:sports}).eq('id',userId);
  const cu=_adminUsers.find(u=>u.id===userId); if(cu) cu.reviewer_sports=sports;
  showToast('Sportarten aktualisiert');
}

async function setUserRole(userId,role){
  await _supabase.from('profiles').update({role}).eq('id',userId);
  renderUserList();
  const labels={admin:'Admin-Rechte vergeben',reviewer:'Reviewer-Rechte vergeben',coach:'Rechte entzogen'};
  showToast(labels[role]||'Rolle aktualisiert');
}

async function reviewAction(action){
  const updates={
    name:document.getElementById('rv-name').value.trim(),
    description:document.getElementById('rv-desc').value.trim(),
    players:document.getElementById('rv-players').value.trim(),
    material:document.getElementById('rv-mat').value.trim(),
    section:parseInt(document.getElementById('rv-sec').value),
    difficulty:document.getElementById('rv-intensity').value,
    sport:((submissions.find(x=>x.id===reviewingId)||{}).sport)||_curSportId(), // Einreichung ohne Sportart bekommt beim Prüfen die aktuelle
    duration:parseInt(document.getElementById('rv-duration').value)||null, // Belastungszeit wurde beim Freigeben bisher nie gespeichert
    tags:[]
  };
  { const _o=submissions.find(x=>x.id===reviewingId); if(_o&&!window._rvSecUser) delete updates.section; } // Abschnitt unverändert: nicht mitschreiben
  { const _t=[]; if(action!=='delete') for(const raw of document.getElementById('rv-tags').value.split(',')){ if(!raw.trim()) continue; const v=await tagGate(raw); if(v&&!_t.includes(v)) _t.push(v); } updates.tags=_t; }
  { const _ra=getAgeSel('rvAgePick'),_prev=((submissions.find(x=>x.id===reviewingId)||{}).ageGroups||[]);
    if(_ra.length||_prev.length) updates.age_groups=_ra.length?_ra:null; }
  if(action==='delete'){
    await _supabase.from('exercises').delete().eq('id',reviewingId);
    showToast('Übung abgelehnt');
  } else if(action==='review'){
    await _supabase.from('exercises').update({...updates,status:'review'}).eq('id',reviewingId);
    showToast('In Review markiert');
  } else if(action==='approve'){
    const _upd={...updates,status:'approved'};
    if(window._simVariantOf){_upd.similar_to=window._simVariantOf;}
    let _r=await _supabase.from('exercises').update(_upd).eq('id',reviewingId);
    if(_r.error&&_upd.similar_to){delete _upd.similar_to;_r=await _supabase.from('exercises').update(_upd).eq('id',reviewingId);if(!_r.error)showToast('Freigegeben, aber Variante-Verweis fehlt: SQL für similar_to ausführen','err');}
    if(_r.error){console.warn('Freigabe fehlgeschlagen:',_r.error);showToast('Freigabe nicht gespeichert – bitte erneut versuchen ('+(_r.error.message||'Fehler')+')','err');return;} // Fenster bleibt offen, Änderungen gehen nicht verloren
    window._simVariantOf=null;
    const {data}=await _supabase.from('exercises').select('*').eq('id',reviewingId);
    if(data&&data[0])exercises.push(mapExercise(data[0]));
    showToast('✓ Übung in den Katalog übernommen!');
  }
  await loadSubmissions();
  closeMod('reviewMod');
  if(IS_ADMIN||IS_REVIEWER) renderAdminQueue();
  renderMySubmissions();
}


// ══════════════════════════════════════════════════════
// GEAR DROPDOWN (Einstellungen-Menü oben rechts)
// ══════════════════════════════════════════════════════

function toggleCfgDrop(){
  const drop=document.getElementById('cfgDrop');
  const isOpen=drop.classList.contains('open');
  if(!isOpen) updateCfgDropHeader();
  drop.classList.toggle('open',!isOpen);
}

function closeCfgDrop(){
  document.getElementById('cfgDrop')?.classList.remove('open');
}

function updateCfgDropHeader(){
  const uname=document.getElementById('cfgUname');
  const email=document.getElementById('cfgEmail');
  const avatar=document.getElementById('cfgAvatar');
  if(currentUser){
    const name=currentUser.user_metadata?.username||currentUser.email;
    uname.textContent=name;
    email.textContent=currentUser.email;
    avatar.textContent=(name[0]||'?').toUpperCase();
  } else {
    uname.textContent='Nicht angemeldet';
    email.textContent='';
    avatar.textContent='?';
  }
}

document.addEventListener('click',e=>{
  const sel=document.getElementById('cfgSel');
  if(sel&&!sel.contains(e.target)) closeCfgDrop();
});

// ══════════════════════════════════════════════════════
// ACCOUNT PAGE
// ══════════════════════════════════════════════════════

function switchAccTab(tab){
  document.getElementById('accPanelProfile').style.display=tab==='profile'?'':'none';
  document.getElementById('accPanelPlans').style.display=tab==='plans'?'':'none';
  document.getElementById('accPanelClub').style.display=tab==='club'?'':'none';
  document.getElementById('accPanelUsers').style.display=tab==='users'?'':'none';
  document.getElementById('accTabProfile').classList.toggle('acc-tab--active',tab==='profile');
  document.getElementById('accTabPlans').classList.toggle('acc-tab--active',tab==='plans');
  document.getElementById('accTabClub').classList.toggle('acc-tab--active',tab==='club');
  document.getElementById('accTabUsers').classList.toggle('acc-tab--active',tab==='users');
  if(tab==='users'&&IS_ADMIN) renderUserList();
  if(tab==='plans') renderMyAccPlans();
  if(tab==='club'&&typeof renderClubTab==='function') renderClubTab();
}

function renderAccountPage(){
  if(!currentUser) return;
  if(typeof renderAccountTier==='function') renderAccountTier();
  const usersTab=document.getElementById('accTabUsers');
  if(usersTab) usersTab.style.display=IS_ADMIN?'':'none';
  const revCard=document.getElementById('accReviewerCard');
  if(revCard){
    revCard.style.display=IS_REVIEWER?'':'none';
    const sp=document.getElementById('accReviewerSports');
    if(sp){
      sp.textContent=REVIEWER_SPORTS.length?REVIEWER_SPORTS.map(s=>_ALL_SPORTS.find(x=>x.id===s)?.label||s).join(', '):tt('rev_none');
    }
  }
  const name=currentUser.user_metadata?.username||'';
  document.getElementById('accUsernameIn').value=name;
  document.getElementById('accEmailIn').value=currentUser.email||'';
  document.getElementById('accDisplayName').textContent=name||currentUser.email;
  document.getElementById('accDisplayEmail').textContent=currentUser.email;
  const avatar=document.getElementById('accAvatarBig');
  if(avatar) avatar.textContent=(name[0]||currentUser.email[0]||'?').toUpperCase();
  // public flag from metadata
  const pub=currentUser.user_metadata?.publicName===true;
  document.getElementById('accPublicName').checked=pub;
  if(typeof renderAccountSports==='function') renderAccountSports();
}

async function saveAccountProfile(){
  if(!currentUser){showToast('Nicht angemeldet','err');return;}
  const username=document.getElementById('accUsernameIn').value.trim();
  const email=document.getElementById('accEmailIn').value.trim();
  if(!username){showToast('Benutzername darf nicht leer sein','err');return;}
  const updates={data:{...currentUser.user_metadata,username}};
  if(email&&email!==currentUser.email) updates.email=email;
  const {data,error}=await _supabase.auth.updateUser(updates);
  if(error){showToast('Fehler: '+error.message,'err');return;}
  currentUser=data.user;
  if(submitUser) submitUser.name=username;
  renderAccountPage();
  updateCfgDropHeader();
  showToast('Profil gespeichert ✓');
}

async function saveAccountVisibility(){
  if(!currentUser){showToast('Nicht angemeldet','err');return;}
  const pub=document.getElementById('accPublicName').checked;
  const {data,error}=await _supabase.auth.updateUser({data:{...currentUser.user_metadata,publicName:pub}});
  if(error){showToast('Fehler: '+error.message,'err');return;}
  currentUser=data.user;
  showToast('Einstellung gespeichert ✓');
}

function renderMyAccPlans(){
  const list=document.getElementById('accPlansList');
  if(!list) return;
  if(!savedPlans||!savedPlans.filter(p=>!p._dup).length){
    list.innerHTML='<div style="text-align:center;color:var(--gd2);font-size:calc(14px*var(--fs,1));padding:40px 0;">Keine gespeicherten Pläne vorhanden.</div>';
    return;
  }
  const statusBadge=s=>{
    if(s==='pending') return '<span style="font-size:calc(10px*var(--fs,1));font-weight:800;padding:2px 8px;border-radius:10px;background:#fff8e1;color:#f57f17;border:1px solid #ffe082;">In Prüfung</span>';
    if(s==='approved') return '<span style="font-size:calc(10px*var(--fs,1));font-weight:800;padding:2px 8px;border-radius:10px;background:#e8f5e9;color:#1a7f4b;border:1px solid #a5d6a7;">Veröffentlicht</span>';
    if(s==='rejected') return '<span style="font-size:calc(10px*var(--fs,1));font-weight:800;padding:2px 8px;border-radius:10px;background:#ffebee;color:#c62828;border:1px solid #ef9a9a;">Abgelehnt</span>';
    return '';
  };
  list.innerHTML=savedPlans.map((p,i)=>p._dup?'':`
    <div style="background:var(--surface);border-radius:10px;padding:14px 18px;box-shadow:var(--sh);display:flex;align-items:center;gap:12px;">
      <div style="flex:1;min-width:0;">
        <div style="font-weight:700;font-size:calc(15px*var(--fs,1));display:flex;align-items:center;gap:8px;flex-wrap:wrap;">${esc(p.name||'Plan '+(i+1))} ${statusBadge(p.status)}</div>
        <div style="font-size:calc(11px*var(--fs,1));color:var(--gd2);margin-top:2px;">${esc(p.date||'')}</div>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button onclick="loadPlan(savedPlans[${i}]);goPage('planner')" style="padding:7px 12px;background:var(--accent);color:#fff;border:none;border-radius:7px;font-family:'Barlow Condensed',sans-serif;font-size:calc(12px*var(--fs,1));font-weight:800;cursor:pointer;">Öffnen</button>
        ${p.status==='pending'?`<button onclick="withdrawSubmittedPlan('${escJs(p.id)}').then(()=>renderMyAccPlans())" style="padding:7px 10px;background:none;border:1px solid #c62828;color:#c62828;border-radius:7px;font-size:calc(11px*var(--fs,1));font-weight:700;cursor:pointer;">Zurückziehen</button>`:''}
        ${(!p.status||p.status==='private'||p.status==='rejected')?`<button onclick="if(confirm('Plan löschen?')){delPlan('${escJs(p.id)}');renderMyAccPlans()}" style="padding:7px 10px;background:none;border:1px solid var(--border);color:var(--gd2);border-radius:7px;font-size:calc(11px*var(--fs,1));font-weight:700;cursor:pointer;">Löschen</button>`:''}
      </div>
    </div>
  `).join('');
}

// ══════════════════════════════════════════════════════
// HELP PANEL
// ══════════════════════════════════════════════════════

function toggleHelpPanel(){
  const panel=document.getElementById('helpPanel');
  const overlay=document.getElementById('helpOverlay');
  const isOpen=panel.classList.contains('open');
  if(isOpen){ closeHelpPanel(); } else { openHelpPanel(); }
}

function openHelpPanel(){
  const panel=document.getElementById('helpPanel');
  const overlay=document.getElementById('helpOverlay');
  panel.style.display='flex';
  overlay.style.display='block';
  document.body.style.overflow='hidden';
  requestAnimationFrame(()=>panel.classList.add('open'));
  closeCfgDrop();
}

function closeHelpPanel(){
  const panel=document.getElementById('helpPanel');
  const overlay=document.getElementById('helpOverlay');
  panel.classList.remove('open');
  overlay.style.display='none';
  document.body.style.overflow='';
  setTimeout(()=>{ if(!panel.classList.contains('open')) panel.style.display='none'; },300);
}

// ── LOGIN MODAL (Header-Button) ──────────────────────
function openLoginMod(){
  document.getElementById('loginModEmail').value='';
  document.getElementById('loginModPass').value='';
  document.getElementById('loginModUsername').value='';
  const _agbM=document.getElementById('loginModAgbCheck'); if(_agbM) _agbM.checked=false;
  document.getElementById('loginModUsernameWrap').style.display='none';
  document.getElementById('loginModAgbWrap').style.display='none';
  document.getElementById('loginModBtn').textContent='Anmelden';
  window._loginModAct=doLoginMod;
  document.getElementById('loginModPass').autocomplete='current-password';
  document.getElementById('loginModToggle').textContent='Neu registrieren';
  document.getElementById('loginModTitle').textContent='Anmelden';
  document.getElementById('loginModErr').style.display='none';
  document.getElementById('loginMod').classList.remove('h');
  setTimeout(()=>document.getElementById('loginModEmail').focus(),100);
}
async function doLoginMod(){
  const email=(document.getElementById('loginModEmail').value||'').trim();
  const pass=document.getElementById('loginModPass').value||'';
  const errEl=document.getElementById('loginModErr');
  const btn=document.getElementById('loginModBtn');
  if(!email||!pass){errEl.textContent='E-Mail und Passwort eingeben.';errEl.style.display='block';return;}
  btn.disabled=true;btn.textContent='Anmelden…';
  const {data,error}=await _supabase.auth.signInWithPassword({email,password:pass});
  btn.disabled=false;btn.textContent='Anmelden';
  if(error){errEl.textContent=error.message;errEl.style.display='block';return;}
  currentUser=data.user;
  await _applyProfile(data.user.id);
  const displayName=data.user.user_metadata?.username||data.user.email;
  submitUser={name:displayName,isDemo:false,id:data.user.id};
  closeMod('loginMod');
  updateSignInBtn();
  renderSubmitPage();
  silentSync();
  showToast('Willkommen, '+displayName+'!');
}
async function doRegisterMod(){
  const email=(document.getElementById('loginModEmail').value||'').trim();
  const pass=document.getElementById('loginModPass').value||'';
  const username=(document.getElementById('loginModUsername').value||'').trim();
  const errEl=document.getElementById('loginModErr');
  const btn=document.getElementById('loginModBtn');
  if(!email||!pass||!username){errEl.textContent='Alle Felder ausfüllen.';errEl.style.display='block';return;}
  if(!_regSport){errEl.textContent='Bitte eine Sportart wählen.';errEl.style.display='block';return;}
  if(!document.getElementById('loginModAgbCheck')?.checked){errEl.style.color='';errEl.textContent='Bitte AGB und Datenschutzerklärung bestätigen.';errEl.style.display='block';return;}
  btn.disabled=true;btn.textContent='Registrieren…';
  const {error}=await _supabase.auth.signUp({email,password:pass,options:{data:{username,primary_sport:_regSport,terms_version:LEGAL_VERSION,terms_accepted_at:new Date().toISOString()}}});
  btn.disabled=false;btn.textContent='Registrieren';
  if(error){errEl.textContent=error.message;errEl.style.display='block';return;}
  errEl.style.color='#a5d6a7';errEl.textContent='Bestätigungs-E-Mail gesendet. Bitte E-Mail-Adresse bestätigen.';errEl.style.display='block';
}
function toggleLoginModMode(){
  const wrap=document.getElementById('loginModUsernameWrap');
  const btn=document.getElementById('loginModBtn');
  const toggle=document.getElementById('loginModToggle');
  const title=document.getElementById('loginModTitle');
  const isReg=wrap.style.display!=='none';
  if(isReg){
    wrap.style.display='none';document.getElementById('loginModAgbWrap').style.display='none';btn.textContent='Anmelden';window._loginModAct=doLoginMod;document.getElementById('loginModPass').autocomplete='current-password';
    toggle.textContent='Neu registrieren';title.textContent='Anmelden';
  } else {
    wrap.style.display='block';document.getElementById('loginModAgbWrap').style.display='block';btn.textContent='Registrieren';window._loginModAct=doRegisterMod;document.getElementById('loginModPass').autocomplete='new-password';
    toggle.textContent='Zurück zum Login';title.textContent='Registrieren';
  }
  document.getElementById('loginModErr').style.display='none';
}
