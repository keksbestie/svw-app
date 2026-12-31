// ══════════════════════════════════════════════════════════════════
// MODUL: VEREINS-ACCOUNTS
// ══════════════════════════════════════════════════════════════════

let currentClub = null;
let currentClubRole = null;
let clubLogoUrl = null;
const CLUB_BASE_COLS = 'id, name, logo_url, slot_count, logo_public_consent, sports';
const CLUB_FOCUS_MAX = 8;

// ── Vereinslogo-Hintergrund Startseite ────────────────────────────
let _bgLogos = [];
let _bgInterval = null;

// sportId: null = alle Vereine, string = nur Vereine mit dieser Sportart
// Logos auf der Tribüne: Auf der Startseite (keine Sportart gewählt) sitzen alle Vereine. Auf der Sportart-Seite schwebt das eigene Vereinslogo unter dem Ball, deshalb fehlt es dort auf der Tribüne.
function _tribuneLogos(logos) {
  const own = window.currentSport && typeof currentClub !== 'undefined' && currentClub ? currentClub.id : null;
  return logos.filter(c => !(own && c.id === own));
}

async function initClubLogoBg(sportId) {
  if (window.innerWidth < 768) return;
  const wrap = document.getElementById('clubLogoBg');
  if (!wrap || !_supabase) return;

  // Immer neu rendern wenn Sportart wechselt
  wrap.innerHTML = '';

  let query = _supabase.from('clubs').select('id,name,logo_url,sports').eq('logo_public_consent', true).not('logo_url', 'is', null);
  const { data } = await query;
  let logos = (data || []).filter(c => c.logo_url);

  // Auf Sport-Startseite: nur Vereine mit dieser Sportart
  if (sportId) {
    logos = logos.filter(c => (c.sports || []).includes(sportId));
  }

  if (document.documentElement.hasAttribute('data-mix') && window.renderTribune) { window.renderTribune(wrap, _tribuneLogos(logos)); return; }
  if (!logos.length) return;
  const W = window.innerWidth;
  const H = window.innerHeight;
  // Seitenrand-Breite: Bereich links und rechts vom zentrierten Content
  // Content ist max ~760px breit, zentriert → Ränder je (W-760)/2, min 60px
  // Im Rad-Look ist der Inhalt breiter (Rad ca. 1060 px), die Logos bleiben im freien Raum daneben
  const mix = document.documentElement.hasAttribute('data-mix');
  const sideW = mix ? (W - 1060) / 2 : Math.max(60, (W - 760) / 2);
  if (sideW < 64) { wrap.innerHTML = ''; return; }
  wrap.innerHTML = logos.map(c => {
    const size = mix ? Math.min((34 + Math.random() * 10) | 0, Math.max(34, sideW - 12)) : Math.min((44 + Math.random() * 28) | 0, Math.max(40, sideW - 12));
    // Zufällig links oder rechts platzieren
    let px;
    if (Math.random() < 0.5) {
      // linker Rand: 0 bis sideW-size
      px = (Math.random() * Math.max(0, sideW - size)) | 0;
    } else {
      // rechter Rand: W-sideW bis W-size
      px = ((W - sideW) + Math.random() * Math.max(0, sideW - size)) | 0;
    }
    const py = (Math.random() * Math.max(0, H - size)) | 0;
    const op = (0.55 + Math.random() * 0.25).toFixed(2);
    if (mix) {
      return `<span class="club-chip" title="${esc(c.name)}" style="position:absolute;left:0;top:0;width:${size}px;height:${size}px;opacity:${(0.6 + Math.random() * 0.25).toFixed(2)};transform:translate(${px}px,${py}px);"><img src="${esc(c.logo_url)}" alt="${esc(c.name)}" loading="lazy"></span>`;
    }
    return `<img src="${esc(c.logo_url)}" alt="${esc(c.name)}" loading="lazy"
      style="position:absolute;left:0;top:0;
        width:${size}px;height:${size}px;object-fit:contain;
        opacity:${op};
        transform:translate(${px}px,${py}px);
        filter:grayscale(20%);">`;
  }).join('');
}

function stopClubLogoBg() {
  const wrap = document.getElementById('clubLogoBg');
  if (wrap) wrap.innerHTML = '';
}

// ── Init nach Auth ────────────────────────────────────────────────
async function loadClubData(userId) {
  if (!_supabase || !userId) return;
  try {
    const { data: profile } = await _supabase
      .from('profiles').select('club_id, club_role').eq('id', userId).single();
    if (!profile?.club_id) { _clearClubState(); return; }
    currentClubRole = profile.club_role;
    await _loadMyTeam(userId);
    // Neue Spalten (Farbe, Schwerpunkte) zuerst mitladen; fehlen sie noch in der Datenbank, ohne sie laden
    let res = await _supabase.from('clubs').select(CLUB_BASE_COLS + ', primary_color, focus_points').eq('id', profile.club_id).single();
    if (res.error) res = await _supabase.from('clubs').select(CLUB_BASE_COLS).eq('id', profile.club_id).single();
    const club = res.data;
    currentClub = club || null;
    clubLogoUrl = club?.logo_url || null;
    applyClubColor(club?.primary_color || null);
    _renderClubBtn();
    if (typeof initClubLogoBg === 'function' && document.getElementById('page-home')?.classList.contains('active')) initClubLogoBg(window.currentSport?.id || null);
    renderClubFocusPlanner();
    refreshClubJoinBadge(true);
  } catch(e) { console.warn('Club load error', e); }
}

// Anzeigename einer Mannschaft: Name und Jahrgang, sonst „Mannschaft N"
function teamLabel(t) {
  const base = (t.name && t.name.trim()) || ('Mannschaft ' + t.slot_index);
  return t.age_group ? base + ' (' + t.age_group + ')' : base;
}
// Admin: Name, Jahrgang oder ganze Mannschaft in einen anderen Jahrgang verschieben (Spieler:innen bleiben bei der Trainer:in)
async function setSlotMeta(slotId, field, value) {
  if (field !== 'name' && field !== 'age_group') return;
  const { error } = await _supabase.from('club_slots').update({ [field]: value.trim() || null }).eq('id', slotId);
  if (error) { console.warn('Mannschaft speichern:', error); showToast('Konnte nicht gespeichert werden: ' + (error.message || error.code || 'unbekannter Fehler'), 'err'); renderClubTab(); return; }
  showToast(field === 'age_group' ? 'Mannschaft in neuen Jahrgang verschoben.' : 'Name gespeichert.');
  renderClubTab();
}
async function removeSecondTrainer(slotId) {
  const { data: slot } = await _supabase.from('club_slots').select('second_user_id').eq('id', slotId).single();
  if (!slot?.second_user_id) return;
  await _supabase.from('profiles').update({ club_id: null, club_role: null }).eq('id', slot.second_user_id);
  await _supabase.from('club_slots').update({ second_user_id: null, second_token: crypto.randomUUID() }).eq('id', slotId);
  showToast('Zweite:r Trainer:in entfernt.');
  renderClubTab();
}

// Meine Mannschaft (Trainer eines Platzes, erster oder zweiter Zugang): ihre Stufe gilt für mich
async function _loadMyTeam(userId) {
  CLUB_TEAM = null;
  try {
    const { data } = await _supabase.from('club_slots').select('id, tier, name, age_group, sport').or(`user_id.eq.${userId},second_user_id.eq.${userId}`).limit(1);
    if (data && data[0]) CLUB_TEAM = data[0];
  } catch (e) {}
  if (typeof renderStbar === 'function') try { renderStbar(); } catch (e) {}
}

// Verein weg (Logout, Austritt, gelöscht): Zustand und Vereinsfarbe zurücksetzen
function _clearClubState() {
  CLUB_TEAM = null;
  currentClub = null; currentClubRole = null; clubLogoUrl = null;
  applyClubColor(null);
  _renderClubBtn();
  renderClubFocusPlanner();
}

// ── Hinweis auf neue Beitrittsanfragen (nur Vereins-Admin:in) ──
let _clubPendingCount = 0;
function _setJoinBadge(n) {
  _clubPendingCount = n;
  const txt = n > 99 ? '99+' : String(n);
  const mark = (el, cls) => { if (!el) return; el.querySelectorAll('.' + cls).forEach(x => x.remove()); if (n > 0) { const s = document.createElement('span'); s.className = cls; s.textContent = cls === 'req-dot' ? '' : txt; el.appendChild(s); } };
  mark(document.getElementById('bnavMore'), 'req-dot');
  mark(document.getElementById('accTabClub'), 'req-badge');
  mark(document.getElementById('moreClubItem'), 'req-badge');
  _renderClubBtn();
}
async function refreshClubJoinBadge(announce) {
  if (!_supabase || !currentClub || currentClubRole !== 'club_admin') { if (_clubPendingCount) _setJoinBadge(0); return; }
  try {
    const lr = await _loadJoinRequests(currentClub.id);
    if (lr.error) return;
    const n = lr.list.length, prev = _clubPendingCount;
    _setJoinBadge(n);
    if (n > 0 && (announce === true && !window._joinAnnounced || n > prev && window._joinAnnounced)) {
      window._joinAnnounced = true;
      showToast(n + (n === 1 ? ' neue Beitrittsanfrage' : ' neue Beitrittsanfragen'));
    } else if (announce === true) window._joinAnnounced = true;
  } catch (e) { /* ohne Verbindung kein Hinweis */ }
}
setInterval(() => { if (!document.hidden) refreshClubJoinBadge(); }, 90000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshClubJoinBadge(); });

function _renderClubBtn() {
  const btn = document.getElementById('navClubBtn');
  if (!btn) return;
  if (currentClub) {
    const logoHtml = clubLogoUrl
      ? `<img src="${esc(clubLogoUrl)}" alt="" style="height:20px;max-width:48px;object-fit:contain;border-radius:3px;vertical-align:middle;margin-right:5px;">`
      : '';
    btn.innerHTML = `${logoHtml}Mein Verein${_clubPendingCount > 0 ? ` <span class="req-badge">${_clubPendingCount}</span>` : ''}`;
    btn.style.display = 'inline-flex';
  } else {
    btn.style.display = 'none';
  }
}

// ── Invite-Token-Flow ─────────────────────────────────────────────
// Einladungslink: erster Trainer-Zugang (token) oder zweiter Zugang bei Advanced (second_token)
async function _findSlotByToken(token) {
  let { data: slot } = await _supabase.from('club_slots').select('id, club_id, user_id').eq('token', token).maybeSingle();
  if (slot) return { ...slot, second: false, taken: !!slot.user_id };
  const r = await _supabase.from('club_slots').select('id, club_id, second_user_id, tier').eq('second_token', token).maybeSingle();
  if (r.data) return { id: r.data.id, club_id: r.data.club_id, second: true, taken: !!r.data.second_user_id || r.data.tier !== 'advanced' };
  return null;
}
async function handleInviteToken() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token');
  if (!token || !_supabase) return;
  const slot = await _findSlotByToken(token);
  if (!slot || slot.taken) { showToast(slot ? 'Dieser Trainerzugang ist bereits vergeben.' : 'Einlade-Link ungültig.', 'err'); return; }
  const { data: { user } } = await _supabase.auth.getUser();
  if (!user) {
    try { localStorage.setItem('ac_pending_token', token); } catch {}
    showToast('Bitte erst anmelden – Zugang wird dann automatisch aktiviert.');
    return;
  }
  await _claimSlot(slot, user.id);
}

async function _claimSlot(slot, userId) {
  const upd = slot.second ? { second_user_id: userId } : { user_id: userId };
  const { error } = await _supabase.from('club_slots').update(upd).eq('id', slot.id);
  if (error) { showToast('Zugang konnte nicht aktiviert werden: ' + (error.message || ''), 'err'); return; }
  await _supabase.from('profiles').update({ club_id: slot.club_id, club_role: 'club_trainer' }).eq('id', userId);
  try { window.history.replaceState({}, '', window.location.pathname); } catch {}
  try { localStorage.removeItem('ac_pending_token'); } catch {}
  showToast('Vereinszugang aktiviert! Willkommen.');
  await loadClubData(userId);
}

async function checkPendingToken(userId) {
  let token; try { token = localStorage.getItem('ac_pending_token'); } catch {}
  if (!token || !_supabase) return;
  const slot = await _findSlotByToken(token);
  if (slot && !slot.taken) await _claimSlot(slot, userId);
  else { try { localStorage.removeItem('ac_pending_token'); } catch {} }
}

// ══════════════════════════════════════════════════════════════════
// ACCOUNT-TAB: MEIN VEREIN
// ══════════════════════════════════════════════════════════════════
async function renderClubTab() {
  const wrap = document.getElementById('accPanelClub');
  if (!wrap) return;

  // Kein Verein → Optionen anzeigen
  if (!currentClub) {
    wrap.innerHTML = `
      <div class="club-no-club">
        <div class="club-section-label">Du bist noch keinem Verein zugeordnet.</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:24px;">
          <button class="bpr" style="flex:1;min-width:160px;" onclick="showCreateClub()">＋ Verein anlegen</button>
          <button class="bsec" style="flex:1;min-width:160px;" onclick="showSearchClub()">🔍 Verein suchen</button>
        </div>
        <div id="clubFormArea"></div>
      </div>`;
    return;
  }

  // Verein vorhanden
  if (currentClubRole === 'club_admin') {
    await _renderAdminView(wrap);
  } else {
    await _renderTrainerView(wrap);
  }
}

// ── Angebote-Seite: Buttons je nach Anmeldestatus ─────────────────
function renderAngebote() {
  const guest = !currentUser, t = currentTier();
  const set = (id, tier, free, own) => {
    const b = document.getElementById(id); if (!b) return;
    b.textContent = guest ? free : (t === tier ? 'Deine Stufe' : own);
    b.classList.toggle('offer-btn--current', !guest && t === tier);
  };
  set('offerTrainerBtn', 'basic', 'Kostenlos registrieren', 'Basic wählen');
  set('offerPlusBtn', 'basic_plus', 'Basic + kostenlos sichern', 'Basic + wählen');
  set('offerAdvBtn', 'advanced', 'Advanced kostenlos sichern', 'Advanced wählen');
}
// Stufe selbst wählen (Basic, Basic +, Advanced). Ohne Konto: erst registrieren.
const SELECTABLE_TIERS = ['basic', 'basic_plus', 'advanced'];
async function chooseTier(tier) {
  if (!SELECTABLE_TIERS.includes(tier)) return;
  if (!currentUser) { offerTrainerAction(); return; }
  if (currentTier() === tier) return;
  const { error } = await _supabase.from('profiles').update({ tier }).eq('id', currentUser.id);
  if (error) { showToast('Stufe konnte nicht gespeichert werden', 'err'); return; }
  USER_TIER = tier;
  try { localStorage.setItem('ac_tier', tier); } catch (e) {}
  renderStbar(); renderSection(); renderAngebote();
  if (typeof renderAccountTier === 'function') renderAccountTier();
  showToast('Deine Stufe: ' + TIER_NAMES[tier] + ' ✓');
}
function renderAccountTier() {
  const box = document.getElementById('accTierBox'); if (!box) return;
  const t = currentTier();
  box.innerHTML = SELECTABLE_TIERS.map(k => {
    const on = k === t, n = TIER_LIMITS[k];
    return `<button class="bsc${on ? ' bpr' : ''}" ${on ? 'aria-pressed="true"' : ''} onclick="chooseTier('${k}')">${TIER_NAMES[k]} · ${n} Übungen pro Abschnitt${on ? ' (aktiv)' : ''}</button>`;
  }).join('');
}
function offerTrainerAction() {
  if (currentUser) { goPage('submit'); return; }
  openLoginMod();
  if (typeof toggleLoginModMode === 'function') toggleLoginModMode();
}
function offerClubAction(direct) {
  // Noch kein Verein: erst zum Abschnitt "Verein anlegen – so geht's" weiter unten auf der Angebote-Seite
  const guide = document.getElementById('prClubCta');
  if (!direct && !currentClub && guide) { guide.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (!currentUser) { showToast('Bitte zuerst registrieren oder anmelden', ''); openLoginMod(); return; }
  goPage('account');
  setTimeout(() => { if (typeof switchAccTab === 'function') switchAccTab('club'); }, 50);
}

// ── Sportarten-Helper ─────────────────────────────────────────────
function _availableSports() {
  return (typeof SPORTS !== 'undefined' ? SPORTS : []).filter(s =>
    typeof SPORTS_ENABLED === 'undefined' || SPORTS_ENABLED.includes(s.id)
  );
}
function _sportLabel(id) {
  return _availableSports().find(s => s.id === id)?.label || id;
}
function _sportCheckboxes(selectedIds = []) {
  return _availableSports().map(s => `
    <label style="display:flex;align-items:center;gap:8px;padding:7px 10px;background:var(--surface-2);border-radius:8px;cursor:pointer;border:1.5px solid ${selectedIds.includes(s.id)?'var(--accent)':'var(--border)'};transition:border-color .15s;" id="sportLabel_${s.id}">
      <input type="checkbox" value="${s.id}" class="club-sport-check" ${selectedIds.includes(s.id)?'checked':''}
        onchange="document.getElementById('sportLabel_${s.id}').style.borderColor=this.checked?'var(--accent)':'var(--border)'"
        style="width:15px;height:15px;accent-color:var(--accent);cursor:pointer;">
      <span style="font-size:calc(13px*var(--fs,1));font-weight:700;">${s.label}</span>
    </label>`).join('');
}
function _getCheckedSports() {
  return [...document.querySelectorAll('.club-sport-check:checked')].map(c => c.value);
}

// ── Verein anlegen ────────────────────────────────────────────────
function showCreateClub() {
  const area = document.getElementById('clubFormArea');
  if (!area) return;
  area.innerHTML = `
    <div style="background:var(--surface);border-radius:12px;padding:20px;box-shadow:var(--sh);">
      <div class="fsec" style="margin-top:0;">Neuen Verein anlegen</div>
      <label class="club-section-label">Vereinsname</label>
      <input type="text" id="createClubName" class="fc" placeholder="z.B. FC Beispielhausen 09" style="margin-bottom:16px;">
      <label class="club-section-label">Sportarten (mind. 1 auswählen)</label>
      <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:16px;">${_sportCheckboxes()}</div>
      <label class="club-section-label">Logo (optional)</label>
      <input type="file" id="createClubLogo" accept="image/png,image/jpeg,image/webp" style="margin-bottom:16px;font-size:calc(13px*var(--fs,1));">
      <button class="bpr" style="width:100%;" onclick="submitCreateClub()">Verein anlegen</button>
    </div>`;
}

async function submitCreateClub() {
  const name = document.getElementById('createClubName')?.value.trim();
  if (!name) { showToast('Bitte einen Vereinsnamen eingeben.', 'err'); return; }
  const sports = _getCheckedSports();
  if (!sports.length) { showToast('Bitte mind. eine Sportart auswählen.', 'err'); return; }
  const { data: { user } } = await _supabase.auth.getUser();
  if (!user) { showToast('Nicht eingeloggt.', 'err'); return; }

  const { data: club, error } = await _supabase.from('clubs').insert({ name, slot_count: 0, sports }).select().single();
  if (error) { showToast('Fehler beim Anlegen.', 'err'); return; }

  const logoInput = document.getElementById('createClubLogo');
  if (logoInput?.files?.[0]) {
    const file = logoInput.files[0];
    if (!_logoOk(file)) { showToast('Logo nicht gespeichert: nur PNG, JPG oder WebP bis 2 MB.', 'err'); } else {
    const ext = _LOGO_TYPES[file.type];
    const path = `club-logos/${club.id}.${ext}`;
    const { error: upErr } = await _supabase.storage.from('exercise-images').upload(path, file, { upsert: true, contentType: file.type });
    if (!upErr) {
      const { data: { publicUrl } } = _supabase.storage.from('exercise-images').getPublicUrl(path);
      await _supabase.from('clubs').update({ logo_url: publicUrl }).eq('id', club.id);
      club.logo_url = publicUrl;
    }
    }
  }

  await _supabase.from('profiles').update({ club_id: club.id, club_role: 'club_admin' }).eq('id', user.id);
  currentClub = club;
  currentClubRole = 'club_admin';
  clubLogoUrl = club.logo_url || null;
  _renderClubBtn();
  showToast(`Verein „${name}" angelegt!`);
  renderClubTab();
}

// ── Verein suchen ─────────────────────────────────────────────────
function showSearchClub() {
  const area = document.getElementById('clubFormArea');
  if (!area) return;
  area.innerHTML = `
    <div style="background:var(--surface);border-radius:12px;padding:20px;box-shadow:var(--sh);">
      <div class="fsec" style="margin-top:0;">Verein suchen</div>
      <div style="display:flex;gap:8px;margin-bottom:12px;">
        <input type="text" id="clubSearchIn" class="fc" placeholder="Vereinsname eingeben…" style="margin:0;flex:1;" oninput="searchClubs()">
      </div>
      <div id="clubSearchResults"></div>
    </div>`;
}

async function searchClubs() {
  const q = document.getElementById('clubSearchIn')?.value.trim();
  const res = document.getElementById('clubSearchResults');
  if (!res) return;
  if (!q || q.length < 2) { res.innerHTML = ''; return; }

  const { data: clubs } = await _supabase.from('clubs').select('id, name, logo_url').ilike('name', `%${q}%`).limit(10);
  if (!clubs?.length) { res.innerHTML = '<div class="slot-free" style="padding:8px 0;">Kein Verein gefunden.</div>'; return; }

  res.innerHTML = clubs.map(c => `
    <div class="club-slot-row" style="margin-bottom:6px;">
      ${c.logo_url ? `<img src="${esc(c.logo_url)}" style="height:24px;max-width:40px;object-fit:contain;border-radius:3px;">` : '<span style="width:40px;display:inline-block;"></span>'}
      <span style="flex:1;font-size:calc(13px*var(--fs,1));font-weight:600;">${esc(c.name)}</span>
      <button class="slot-btn slot-btn-copy" onclick="requestJoinClub('${escJs(c.id)}','${escJs(c.name)}')">Anfragen</button>
    </div>`).join('');
}

async function requestJoinClub(clubId, clubName) {
  const { data: { user } } = await _supabase.auth.getUser();
  if (!user) { showToast('Nicht eingeloggt.', 'err'); return; }

  const { error } = await _supabase.from('club_join_requests').insert({ club_id: clubId, user_id: user.id, status: 'pending' });
  if (error) {
    console.warn('Anfrage senden:', error);
    if (error.code === '23505') showToast('Du hast bereits eine Anfrage gestellt.', 'err');
    else showToast('Fehler beim Anfragen: ' + (error.message || error.code || ''), 'err');
    return;
  }
  showToast(`Anfrage an „${clubName}" gesendet!`);
  document.getElementById('clubFormArea').innerHTML = `<div style="padding:12px 0;font-size:calc(13px*var(--fs,1));color:var(--gd2);">✓ Deine Anfrage wurde gesendet. Der:die Vereins-Admin:in muss sie bestätigen.</div>`;
}

// ── Admin-Ansicht ─────────────────────────────────────────────────
// Offene Beitrittsanfragen laden: ohne verknüpfte Abfrage (ein Fehler dort ließ die Liste still leer erscheinen), E-Mail-Adressen separat
async function _loadJoinRequests(clubId) {
  // Datenschutz: Anfragen zeigen nur den Namen (Benutzername), nie die E-Mail-Adresse.
  // 1) neue Funktion mit Namen, 2) direkte Abfrage ohne Namen (Funktion fehlt noch). Die alte E-Mail-Funktion wird nicht mehr benutzt.
  try {
    const rp = await _supabase.rpc('club_join_requests_names', { cid: String(clubId) });
    if (!rp.error && Array.isArray(rp.data)) return { list: rp.data.map(x => ({ id: x.id, user_id: x.user_id, name: (x.name || '').trim() })), error: null };
  } catch (e) { /* Funktion fehlt: direkte Abfrage */ }
  const res = await _supabase.from('club_join_requests').select('id, user_id').eq('club_id', clubId).eq('status', 'pending');
  if (res.error) { console.warn('Beitrittsanfragen:', res.error); return { list: [], error: res.error }; }
  return { list: (res.data || []).map(x => ({ id: x.id, user_id: x.user_id, name: '' })), error: null };
}
// Namen (nie E-Mail-Adressen) für Listen; Datenbank-Funktion people_names, ohne sie: leere Liste (Platzhalter-Text)
async function _loadNames(ids) {
  const map = {}; const list = [...new Set((ids || []).filter(Boolean))];
  if (!list.length || !_supabase) return map;
  try { const r = await _supabase.rpc('people_names', { ids: list }); if (!r.error && Array.isArray(r.data)) r.data.forEach(x => { if (x.name) map[x.id] = x.name; }); } catch (e) { /* Funktion fehlt */ }
  return map;
}
async function _renderAdminView(wrap) {
  const [slotsRes, reqRes] = await Promise.all([
    _supabase.from('club_slots').select('*').eq('club_id', currentClub.id).order('slot_index'),
    _loadJoinRequests(currentClub.id)
  ]);

  const slots = slotsRes.data || [];
  const { data: members } = await _supabase.from('profiles').select('id').eq('club_id', currentClub.id).eq('club_role', 'club_trainer');
  const nameMap = await _loadNames([...slots.map(x => x.user_id), ...slots.map(x => x.second_user_id), ...(members || []).map(m => m.id)]);
  window._clubSlotsCache = slots;
  const requests = reqRes.list;
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${now.getMonth()}`;
  const clubSports = currentClub.sports || [];
  const availSports = _availableSports();

  // Slots gruppiert nach Sportart
  const slotsBySport = {};
  clubSports.forEach(sp => { slotsBySport[sp] = []; });
  slots.forEach(s => {
    const sp = s.sport || 'fussball';
    if (!slotsBySport[sp]) slotsBySport[sp] = [];
    slotsBySport[sp].push(s);
  });

  const sportSlotsHtml = clubSports.map(sp => {
    const spSlots = slotsBySport[sp] || [];
    const sportObj = availSports.find(s => s.id === sp) || { label: sp };
    const rows = spSlots.map(s => {
      const swappedMonth = s.last_swapped_at ? (() => { const d = new Date(s.last_swapped_at); return `${d.getFullYear()}-${d.getMonth()}`; })() : null;
      const canSwap = swappedMonth !== thisMonth;
      const email = s.user_id ? (nameMap[s.user_id] || 'Trainer:in') : null;
      const inviteUrl = `${window.location.origin}${window.location.pathname}?token=${encodeURIComponent(s.token)}`;
      const ageOpts = ['', ...kaderAgeList(sp)].map(a => `<option value="${esc(a)}"${(s.age_group || '') === a ? ' selected' : ''}>${a ? esc(a) : 'Jahrgang'}</option>`).join('');
      const isAdv = s.tier === 'advanced';
      const email2 = s.second_user_id ? (nameMap[s.second_user_id] || 'zweite:r Trainer:in') : null;
      const invite2 = `${window.location.origin}${window.location.pathname}?token=${encodeURIComponent(s.second_token || '')}`;
      const second = isAdv ? `<div class="club-slot-row" style="margin-left:18px;">
          <span class="slot-idx">2. Zugang</span>
          ${email2 ? `<span class="slot-email">${esc(email2)}</span><button class="slot-btn slot-btn-remove" onclick="removeSecondTrainer('${escJs(s.id)}')">Entfernen</button>`
            : (s.second_token ? `<span class="slot-free">frei</span><button class="slot-btn slot-btn-copy" onclick="copyInviteLink('${escJs(invite2)}')">Link kopieren</button>` : '<span class="slot-free">frei (SQL mannschaften.sql fehlt)</span>')}
        </div>` : '';
      return `<div class="club-slot-row" style="flex-wrap:wrap;">
        <input class="fc" style="margin:0;width:130px;padding:2px 6px;font-size:calc(12px*var(--fs,1));" value="${esc(s.name || '')}" placeholder="Mannschaft ${esc(s.slot_index)}" maxlength="40" onchange="setSlotMeta('${escJs(s.id)}','name',this.value)" title="Name der Mannschaft">
        <select class="fc" style="margin:0;width:auto;padding:2px 6px;font-size:calc(11px*var(--fs,1));" onchange="setSlotMeta('${escJs(s.id)}','age_group',this.value)" title="Jahrgang – ändern verschiebt die ganze Mannschaft">${ageOpts}</select>
        <select class="fc" style="margin:0;width:auto;padding:2px 6px;font-size:calc(11px*var(--fs,1));" onchange="setSlotTier('${escJs(s.id)}',this.value)" title="Stufe dieser Mannschaft (gilt für alle Trainer)">
          <option value="basic_plus"${isAdv ? '' : ' selected'}>Basic + (1 Trainer:in)</option><option value="advanced"${isAdv ? ' selected' : ''}>Advanced (2 Trainer:innen)</option></select>
        ${email
          ? `<span class="slot-email">${esc(email)}</span>
             ${canSwap ? `<button class="slot-btn slot-btn-remove" onclick="removeTrainerFromSlot('${escJs(s.id)}')">Entfernen</button>` : `<span class="slot-locked">🔒 bis nächsten Monat</span>`}`
          : `<span class="slot-free">frei</span><button class="slot-btn slot-btn-copy" onclick="copyInviteLink('${escJs(inviteUrl)}')">Link kopieren</button>`}
      </div>${second}`;
    }).join('');
    return `<div style="margin-bottom:14px;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
        <div style="font-size:calc(12px*var(--fs,1));font-weight:800;color:var(--accent);text-transform:uppercase;letter-spacing:.5px;">${esc(sportObj.label)} (${spSlots.filter(s=>s.user_id).length}/${spSlots.length} belegt)</div>
        <button class="slot-btn slot-btn-copy" onclick="openAddSlotDialog('${escJs(sp)}')">+ Mannschaft</button>
      </div>
      <div class="club-slots-list">${rows || '<div class="slot-free">Noch keine Mannschaften – klicke auf "+ Mannschaft".</div>'}</div>
    </div>`;
  }).join('');

  const requestRows = requests.length ? requests.map(r => `
    <div class="club-slot-row">
      <span class="slot-email" style="flex:1;">${esc(r.name || 'Neue Anfrage')}</span>
      <button class="slot-btn slot-btn-copy" onclick="approveJoinRequest('${escJs(r.id)}','${escJs(r.user_id)}')">Annehmen</button>
      <button class="slot-btn slot-btn-remove" onclick="rejectJoinRequest('${escJs(r.id)}')">Ablehnen</button>
    </div>`).join('') : (reqRes.error ? '<div class="slot-free" style="color:#e53935;">Anfragen konnten nicht geladen werden (' + esc(reqRes.error.message || reqRes.error.code || 'Fehler') + '). SQL docs/sql/club-beitrittsanfragen.sql ausführen.</div>' : '<div class="slot-free">Keine offenen Anfragen.</div>');

  const consentChecked = currentClub?.logo_public_consent ? 'checked' : '';
  const memberOpts = (members || []).map((m, i) => `<option value="${esc(m.id)}">${esc(nameMap[m.id] || ('Trainer:in ' + (i + 1)))}</option>`).join('');

  // Sportarten die noch nicht aktiv sind (zum Hinzufügen)
  const addableSports = availSports.filter(s => !clubSports.includes(s.id));
  const addSportHtml = addableSports.length ? `
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
      ${addableSports.map(s => `<button class="slot-btn slot-btn-copy" onclick="addSportToClub('${escJs(s.id)}')">+ ${esc(s.label)}</button>`).join('')}
    </div>` : '';

  wrap.innerHTML = `
    <div style="background:var(--surface);border-radius:12px;padding:20px;box-shadow:var(--sh);margin-bottom:14px;">
      <div class="club-admin-header">
        <span class="club-admin-title">${esc(currentClub.name)}</span>
        <span style="font-size:calc(11px*var(--fs,1));color:var(--gd2);font-weight:600;">Club-Admin</span>
      </div>
      <div class="club-logo-section">
        <label class="club-section-label">Vereinslogo</label>
        ${clubLogoUrl ? `<img src="${esc(clubLogoUrl)}" class="club-logo-preview" alt="Logo">` : '<span class="slot-free">Kein Logo</span>'}
        <input type="file" id="clubLogoInput" accept="image/png,image/jpeg,image/webp" style="display:none" onchange="uploadClubLogo(this)">
        <button class="slot-btn" onclick="document.getElementById('clubLogoInput').click()">Logo hochladen</button>
      </div>
      <div style="font-size:calc(11px*var(--fs,1));color:var(--gd2);margin-top:4px;">PNG mit transparentem Hintergrund, min. 300×300 px empfohlen.</div>
      <label class="club-consent-label">
        <input type="checkbox" id="clubLogoConsent" ${consentChecked} onchange="saveLogoConsent(this.checked)">
        <span>Als autorisierte:r Vertreter:in meines Vereins erkläre ich mich damit einverstanden, dass AssistCoach das Vereinslogo unentgeltlich und nicht-kommerziell auf der Webseite assistcoach.app zur Darstellung teilnehmender Vereine verwenden darf. Diese Einwilligung kann jederzeit durch Entfernen des Hakens widerrufen werden.</span>
      </label>
    </div>

    ${_clubColorCardHtml()}
    ${_focusAdminCardHtml()}

    <div style="background:var(--surface);border-radius:12px;padding:20px;box-shadow:var(--sh);margin-bottom:14px;">
      <div class="club-section-label">Aktive Sportarten</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:4px;">
        ${clubSports.map(sp=>`<span style="display:inline-flex;align-items:center;gap:5px;padding:4px 10px;background:var(--accent);color:#fff;border-radius:20px;font-size:calc(11px*var(--fs,1));font-weight:800;">
          ${esc(_sportLabel(sp))}
          <button onclick="removeSportFromClub('${escJs(sp)}')" style="background:none;border:none;color:#fff;cursor:pointer;font-size:calc(13px*var(--fs,1));line-height:1;padding:0;opacity:.8;" title="${esc(_sportLabel(sp))} entfernen">×</button>
        </span>`).join('') || '<span style="font-size:calc(12px*var(--fs,1));color:var(--gd2);">Noch keine Sportart aktiv.</span>'}
      </div>
      ${addSportHtml}
    </div>

    <div style="background:var(--surface);border-radius:12px;padding:20px;box-shadow:var(--sh);margin-bottom:14px;">
      <div class="club-section-label">Beitrittsanfragen (${requests.length})</div>
      <div class="club-slots-list">${requestRows}</div>
    </div>

    ${belegungCardHtml()}

    ${_clubCostCardHtml(slots)}

    <div style="background:var(--surface);border-radius:12px;padding:20px;box-shadow:var(--sh);margin-bottom:14px;">
      <div class="club-section-label">Mannschaften</div>
      ${sportSlotsHtml || '<div class="slot-free">Noch keine Sportart aktiv.</div>'}
    </div>

    ${memberOpts ? `
    <div style="background:var(--surface);border-radius:12px;padding:20px;box-shadow:var(--sh);margin-bottom:14px;">
      <div class="club-section-label">Admin-Rolle übergeben</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <select id="transferAdminSel" class="fc" style="margin:0;flex:1;">${memberOpts}</select>
        <button class="slot-btn slot-btn-remove" onclick="transferAdminRole()">Übergeben</button>
      </div>
    </div>` : ''}

    <div style="background:var(--surface);border-radius:12px;padding:20px;box-shadow:var(--sh);border:1px solid rgba(229,57,53,.25);">
      <div class="club-section-label" style="color:#e53935;">Verein löschen</div>
      <div style="font-size:calc(12px*var(--fs,1));color:var(--gd2);margin-bottom:12px;">Löscht den Verein dauerhaft. Alle Mitglieder werden automatisch ausgetragen.</div>
      <button class="slot-btn slot-btn-remove" style="width:100%;" onclick="deleteClub()">🗑 Verein dauerhaft löschen</button>
    </div>`;
}

async function removeSportFromClub(sportId) {
  if (!currentClub) return;
  // Prüfen ob noch belegte Slots für diese Sportart existieren
  const { data: occupied } = await _supabase.from('club_slots').select('id').eq('club_id', currentClub.id).eq('sport', sportId).not('user_id', 'is', null);
  if (occupied?.length) {
    showToast(`Es gibt noch ${occupied.length} aktive Trainer:in(nen) für ${_sportLabel(sportId)} – erst entfernen.`, 'err');
    return;
  }
  // Leere Slots dieser Sportart löschen
  await _supabase.from('club_slots').delete().eq('club_id', currentClub.id).eq('sport', sportId).is('user_id', null);
  const sports = (currentClub.sports || []).filter(s => s !== sportId);
  if (!sports.length) { showToast('Mind. eine Sportart muss aktiv bleiben.', 'err'); return; }
  await _supabase.from('clubs').update({ sports }).eq('id', currentClub.id);
  currentClub.sports = sports;
  showToast(`${_sportLabel(sportId)} entfernt.`);
  renderClubTab();
}

async function addSportToClub(sportId) {
  if (!currentClub) return;
  const sports = [...(currentClub.sports || [])];
  if (sports.includes(sportId)) return;
  sports.push(sportId);
  await _supabase.from('clubs').update({ sports }).eq('id', currentClub.id);
  currentClub.sports = sports;
  showToast(`${_sportLabel(sportId)} hinzugefügt.`);
  renderClubTab();
}

// ── Tarif und Kosten (voraussichtlich; Zahlung noch nicht eingebaut) ──
function _slotCounts(slots) {
  const adv = slots.filter(s => s.tier === 'advanced').length;
  return { bp: slots.length - adv, adv };
}
function _quoteTableHtml(q) {
  const P = window.AC_PRICING, v = P.verein, e = P.eur;
  const rows = [];
  rows.push(q.base ? `<div class="pr-line"><span>Grundgebühr</span><span>${e(q.base)}</span></div>` : (q.n < P.minTeams
    ? `<div class="pr-line"><span>Grundgebühr (erst ab ${P.minTeams} Mannschaften)</span><span>${e(0)}</span></div>`
    : `<div class="pr-line pr-good"><span>Grundgebühr entfällt (ab ${P.freeFrom} Mannschaften)</span><span>0,00 € statt ${e(v.base)}</span></div>`));
  if (q.bp) rows.push(`<div class="pr-line"><span>${q.bp} × Basic + à ${e(v.teamBasicPlus)}</span><span>${e(q.bp * v.teamBasicPlus)}</span></div>`);
  if (q.adv) rows.push(`<div class="pr-line"><span>${q.adv} × Advanced à ${e(v.teamAdvanced)}</span><span>${e(q.adv * v.teamAdvanced)}</span></div>`);
  if (q.d) rows.push(`<div class="pr-line pr-good"><span>Staffelrabatt ${q.d} % (${q.n} Mannschaften)</span><span>− ${e(q.list - q.after)}</span></div>`);
  rows.push(`<div class="pr-line pr-total"><span>Summe pro Monat</span><span>${e(q.monthly)}</span></div>`);
  rows.push(`<div class="pr-line"><span>Bei Jahreszahlung (10 Monate zahlen)</span><span>${e(q.yearTotal)} / Jahr</span></div>`);
  const full = q.fullMonth12, save = Math.round((full - q.yearTotal) * 100) / 100;
  if (full > 0) rows.push(`<div class="pr-line pr-good"><span>Du sparst im Jahr</span><span>${e(save)} (${Math.round(save / full * 100)} % günstiger)</span></div>`);
  return rows.join('');
}
function _clubCostCardHtml(slots) {
  if (!window.AC_PRICING) return '';
  const c = _slotCounts(slots), q = window.AC_PRICING.quote(c.bp, c.adv);
  return `<div style="background:var(--surface);border-radius:12px;padding:20px;box-shadow:var(--sh);margin-bottom:14px;">
    <div class="club-section-label">Tarif und Kosten <span style="font-weight:600;color:var(--gd2);">(voraussichtlich)</span></div>
    <div style="font-size:calc(12px*var(--fs,1));color:var(--gd2);margin-bottom:10px;">Dein Verein hat ${slots.length} Mannschaft${slots.length === 1 ? '' : 'en'} (${c.bp} Basic +, ${c.adv} Advanced). Bis 30.06.2027 ist alles kostenlos, danach gelten diese Preise. Weitere Slots werden automatisch nach der Staffel berechnet. Ein Verein braucht mindestens ${window.AC_PRICING.minTeams} Teams, vorher wird keine Grundgebühr erhoben.</div>
    <div class="pr-lines">${_quoteTableHtml(q)}</div>
  </div>`;
}
async function setSlotTier(slotId, tier) {
  const cur = (window._clubSlotsCache || []).find(x => x.id === slotId);
  if (tier !== 'advanced' && cur && cur.second_user_id) {
    showToast('Erst die:den zweite:n Trainer:in entfernen: Basic + hat nur einen Trainer:innen-Zugang.', 'err'); renderClubTab(); return;
  }
  const { error } = await _supabase.from('club_slots').update({ tier }).eq('id', slotId);
  if (error) { showToast('Stufe konnte nicht gespeichert werden (SQL docs/sql/club-slot-tier.sql fehlt?).', 'err'); }
  renderClubTab();
}
function openAddSlotDialog(sportId) {
  if (!currentClub || !window.AC_PRICING) { addSlotForSport(sportId, 'basic_plus'); return; }
  const slots = window._clubSlotsCache || [];
  const old = document.getElementById('addSlotDlg'); if (old) old.remove();
  const dlg = document.createElement('div'); dlg.id = 'addSlotDlg';
  dlg.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px;';
  dlg.innerHTML = `<div style="background:var(--surface);border-radius:14px;padding:22px;max-width:460px;width:100%;max-height:calc(90*var(--vh,1vh));overflow:auto;">
    <div class="club-section-label">Neue Mannschaft für ${esc(_sportLabel(sportId))}</div>
    <div style="font-size:calc(12px*var(--fs,1));color:var(--gd2);margin-bottom:8px;">Basic + hat 1 Trainerzugang, Advanced 2.</div>
    <label style="font-size:calc(12px*var(--fs,1));color:var(--gd2);">Stufe</label>
    <select id="addSlotTier" class="fc" style="margin:4px 0 14px;"><option value="basic_plus">Basic +</option><option value="advanced">Advanced</option></select>
    <div id="addSlotCmp"></div>
    <div style="display:flex;gap:8px;margin-top:16px;">
      <button class="slot-btn" style="flex:1;" onclick="document.getElementById('addSlotDlg').remove()">Abbrechen</button>
      <button class="slot-btn slot-btn-copy" style="flex:1;" id="addSlotOk">Mannschaft hinzufügen</button>
    </div></div>`;
  document.body.appendChild(dlg);
  const sel = dlg.querySelector('#addSlotTier');
  const render = () => {
    const c = _slotCounts(slots), P = window.AC_PRICING;
    const before = P.quote(c.bp, c.adv), after = P.quote(c.bp + (sel.value === 'basic_plus' ? 1 : 0), c.adv + (sel.value === 'advanced' ? 1 : 0));
    const diff = Math.round((after.monthly - before.monthly) * 100) / 100;
    dlg.querySelector('#addSlotCmp').innerHTML = `
      <div style="font-size:calc(11px*var(--fs,1));font-weight:800;text-transform:uppercase;color:var(--gd2);margin-bottom:4px;">Jetzt (${before.n} Mannschaften)</div>
      <div class="pr-lines">${_quoteTableHtml(before)}</div>
      <div style="font-size:calc(11px*var(--fs,1));font-weight:800;text-transform:uppercase;color:var(--accent);margin:14px 0 4px;">Danach (${after.n} Mannschaften)</div>
      <div class="pr-lines">${_quoteTableHtml(after)}</div>
      <div class="pr-line pr-total" style="margin-top:8px;"><span>${diff >= 0 ? 'Mehrkosten' : 'Ersparnis'} pro Monat</span><span>${diff >= 0 ? '+ ' : '− '}${P.eur(Math.abs(diff))}</span></div>`;
  };
  sel.onchange = render; render();
  dlg.querySelector('#addSlotOk').onclick = () => { dlg.remove(); addSlotForSport(sportId, sel.value); };
}
async function addSlotForSport(sportId, tier) {
  if (!currentClub) return;
  const nextIndex = (currentClub.slot_count || 0) + 1;
  const row = { club_id: currentClub.id, slot_index: nextIndex, token: crypto.randomUUID(), sport: sportId };
  let res = await _supabase.from('club_slots').insert({ ...row, tier: tier || 'basic_plus' });
  if (res.error) res = await _supabase.from('club_slots').insert(row);  // Spalte tier fehlt noch (SQL)
  await _supabase.from('clubs').update({ slot_count: nextIndex }).eq('id', currentClub.id);
  currentClub.slot_count = nextIndex;
  showToast(`Mannschaft für ${_sportLabel(sportId)} erstellt.`);
  renderClubTab();
}

// ── Trainer-Ansicht ───────────────────────────────────────────────
async function _renderTrainerView(wrap) {
  const { data: { user } } = await _supabase.auth.getUser();
  let mySport = '';
  if (user) {
    const { data: slot } = await _supabase.from('club_slots').select('sport').eq('club_id', currentClub.id).eq('user_id', user.id).single();
    mySport = slot?.sport || '';
  }
  wrap.innerHTML = `
    <div style="background:var(--surface);border-radius:12px;padding:20px;box-shadow:var(--sh);">
      <div class="club-admin-header">
        ${clubLogoUrl ? `<img src="${esc(clubLogoUrl)}" style="height:36px;max-width:80px;object-fit:contain;border-radius:4px;">` : ''}
        <span class="club-admin-title">${esc(currentClub.name)}</span>
      </div>
      <div style="font-size:calc(13px*var(--fs,1));color:var(--gd2);margin-bottom:8px;">Du bist Trainer:in in diesem Verein.</div>
      ${CLUB_TEAM ? `<div style="font-size:calc(13px*var(--fs,1));margin-bottom:8px;"><b>Deine Mannschaft:</b> ${esc(teamLabel({ ...CLUB_TEAM, slot_index: '' }).trim())} · Stufe ${esc(TIER_NAMES[CLUB_TEAM.tier] || '')}</div>` : ''}
      ${mySport ? `<div style="display:inline-block;padding:4px 12px;background:var(--accent);color:#fff;border-radius:20px;font-size:calc(12px*var(--fs,1));font-weight:800;margin-bottom:14px;">Sportart: ${esc(_sportLabel(mySport))}</div>` : ''}
      <button class="slot-btn slot-btn-remove" style="margin-top:8px;" onclick="leaveClub()">Verein verlassen</button>
    </div>
    <div style="margin-top:14px;">${belegungCardHtml()}</div>
    <div style="margin-top:14px;">${_focusCardHtml(_clubFocusItems(), false)}</div>`;
}

// ── Aktionen ──────────────────────────────────────────────────────
function approveJoinRequest(requestId, userId) {
  if (!currentClub) return;
  const clubSports = currentClub.sports || [];
  if (clubSports.length === 1) {
    _doApproveJoinRequest(requestId, userId, clubSports[0]);
    return;
  }
  // Sportart wählen
  const opts = clubSports.map(sp => `<option value="${esc(sp)}">${esc(_sportLabel(sp))}</option>`).join('');
  const modal = document.createElement('div');
  modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
  modal.innerHTML = `<div style="background:var(--bg);border-radius:14px;padding:24px;max-width:340px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.5);">
    <div style="font-family:'Barlow Condensed',sans-serif;font-size:calc(18px*var(--fs,1));font-weight:900;margin-bottom:14px;">Für welche Sportart?</div>
    <select id="_approveSpSel" class="fc" style="margin-bottom:16px;">${opts}</select>
    <div style="display:flex;gap:8px;">
      <button onclick="this.closest('div[style]').remove()" class="slot-btn" style="flex:1;">Abbrechen</button>
      <button onclick="_doApproveJoinRequest('${escJs(requestId)}','${escJs(userId)}',document.getElementById('_approveSpSel').value);this.closest('[style*=fixed]').remove();" class="slot-btn slot-btn-copy" style="flex:1;">Annehmen</button>
    </div>
  </div>`;
  document.body.appendChild(modal);
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
}

async function _doApproveJoinRequest(requestId, userId, sport) {
  const nextIndex = (currentClub.slot_count || 0) + 1;
  await _supabase.from('club_slots').insert({ club_id: currentClub.id, slot_index: nextIndex, token: crypto.randomUUID(), user_id: userId, sport });
  await _supabase.from('clubs').update({ slot_count: nextIndex }).eq('id', currentClub.id);
  await _supabase.from('profiles').update({ club_id: currentClub.id, club_role: 'club_trainer' }).eq('id', userId);
  await _supabase.from('club_join_requests').update({ status: 'approved' }).eq('id', requestId);
  currentClub.slot_count = nextIndex;
  showToast('Mitglied aufgenommen.');
  renderClubTab();
  refreshClubJoinBadge();
}

async function rejectJoinRequest(requestId) {
  await _supabase.from('club_join_requests').update({ status: 'rejected' }).eq('id', requestId);
  showToast('Anfrage abgelehnt.');
  renderClubTab();
  refreshClubJoinBadge();
}

async function removeTrainerFromSlot(slotId) {
  const { data: slot } = await _supabase.from('club_slots').select('user_id').eq('id', slotId).single();
  if (!slot?.user_id) return;
  await _supabase.from('profiles').update({ club_id: null, club_role: null }).eq('id', slot.user_id);
  await _supabase.from('club_slots').update({ user_id: null, token: crypto.randomUUID(), last_swapped_at: new Date().toISOString() }).eq('id', slotId);
  showToast('Trainer:in entfernt.');
  renderClubTab();
}

async function transferAdminRole() {
  const sel = document.getElementById('transferAdminSel');
  if (!sel?.value || !currentClub) return;
  const { data: { user } } = await _supabase.auth.getUser();
  // Neuer Admin
  await _supabase.from('profiles').update({ club_role: 'club_admin' }).eq('id', sel.value);
  // Alter Admin wird Trainer
  await _supabase.from('profiles').update({ club_role: 'club_trainer' }).eq('id', user.id);
  currentClubRole = 'club_trainer';
  showToast('Admin-Rolle übergeben.');
  renderClubTab();
}

function deleteClub() {
  if (!currentClub) return;
  _showDeleteClubModal(currentClub.id, currentClub.name, false);
}

async function _executeDeleteClub(clubId, clubName) {
  await _supabase.from('profiles').update({ club_id: null, club_role: null }).eq('club_id', clubId);
  await _supabase.from('club_slots').delete().eq('club_id', clubId);
  await _supabase.from('club_join_requests').delete().eq('club_id', clubId);
  const { error } = await _supabase.from('clubs').delete().eq('id', clubId);
  if (error) { showToast('Fehler beim Löschen: ' + error.message, 'err'); return; }
  if (currentClub?.id === clubId) _clearClubState();
  document.getElementById('deleteClubModal')?.remove();
  showToast(`Verein „${clubName}" wurde gelöscht.`);
  if (typeof IS_ADMIN !== 'undefined' && IS_ADMIN) { renderClubAdminPanel(); renderClubTab(); }
  else renderClubTab();
}

function _showDeleteClubModal(clubId, clubName, isAdmin) {
  let modal = document.getElementById('deleteClubModal');
  if (modal) modal.remove();
  modal = document.createElement('div');
  modal.id = 'deleteClubModal';
  modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:9999;display:flex;overflow-y:auto;padding:16px;';
  modal.innerHTML = `
    <div style="margin:auto;background:var(--bg);border-radius:16px;max-width:500px;width:100%;padding:28px;box-shadow:0 20px 60px rgba(0,0,0,.6);border:1px solid rgba(229,57,53,.4);">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:18px;">
        <span style="font-size:calc(26px*var(--fs,1));">⚠️</span>
        <div style="font-family:'Barlow Condensed',sans-serif;font-size:calc(20px*var(--fs,1));font-weight:900;color:#e53935;">Verein löschen – bitte lies das sorgfältig</div>
      </div>
      <div style="background:rgba(229,57,53,.08);border:1px solid rgba(229,57,53,.3);border-radius:10px;padding:16px;margin-bottom:20px;font-size:calc(13px*var(--fs,1));line-height:1.7;color:var(--text-1);">
        <div>Du bist dabei, <strong>${esc(clubName)}</strong> dauerhaft zu löschen. Diese Aktion <strong>kann nicht rückgängig gemacht werden</strong> – auch nicht durch den Support.</div>
        <div style="margin-top:12px;font-weight:700;font-size:calc(12px*var(--fs,1));color:#e53935;text-transform:uppercase;letter-spacing:.5px;">Folgendes wird unwiderruflich gelöscht:</div>
        <ul style="margin:6px 0 0 16px;padding:0;">
          <li>Alle Vereinsinformationen (Name, Logo, Einstellungen)</li>
          <li>Alle Vereinsdaten und Mitgliederlisten</li>
          <li>Alle offenen Beitrittsanfragen</li>
        </ul>
        <div style="margin-top:12px;font-weight:700;font-size:calc(12px*var(--fs,1));color:#e53935;text-transform:uppercase;letter-spacing:.5px;">Für alle Vereinsmitglieder gilt:</div>
        <ul style="margin:6px 0 0 16px;padding:0;">
          <li>Trainer:innen ohne eigenen Account verlieren ihren Zugang vollständig</li>
          <li>Trainer:innen mit eigenem Account werden automatisch auf ihren persönlich gebuchten Plan zurückgestuft</li>
        </ul>
      </div>
      <label style="display:flex;align-items:flex-start;gap:12px;cursor:pointer;padding:14px;border:2px solid rgba(229,57,53,.3);border-radius:10px;background:rgba(229,57,53,.05);transition:border-color .2s;" id="deleteClubConsentLabel">
        <input type="checkbox" id="deleteClubConsent" onchange="
          const btn=document.getElementById('deleteClubConfirmBtn');
          btn.style.display=this.checked?'block':'none';
          btn.style.color='#fff';
          btn.style.webkitTextFillColor='#fff';
        " style="width:18px;height:18px;margin-top:2px;flex-shrink:0;accent-color:#e53935;cursor:pointer;">
        <span style="font-size:calc(13px*var(--fs,1));font-weight:700;line-height:1.5;">Ich verstehe, dass der Verein und alle zugehörigen Daten <span style="color:#e53935;">dauerhaft und unwiderruflich gelöscht</span> werden und diese Daten auch durch den Support nicht wiederhergestellt werden können.</span>
      </label>
      <div style="display:flex;gap:10px;margin-top:18px;align-items:center;">
        <button onclick="document.getElementById('deleteClubModal').remove()" style="flex:1;padding:11px;background:var(--surface-2);color:var(--text-1);border:1px solid var(--border);border-radius:8px;font-family:'Barlow Condensed',sans-serif;font-size:calc(14px*var(--fs,1));font-weight:800;cursor:pointer;">Abbrechen</button>
        <button id="deleteClubConfirmBtn" onclick="_executeDeleteClub('${escJs(clubId)}','${escJs(clubName)}')" style="display:none;flex:1;padding:11px;background:#c62828;color:#fff;-webkit-text-fill-color:#fff;border:none;border-radius:8px;font-family:'Barlow Condensed',sans-serif;font-size:calc(14px*var(--fs,1));font-weight:900;cursor:pointer;letter-spacing:.3px;text-shadow:none;filter:none;">🗑 Verein final löschen</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
}

async function leaveClub() {
  const { data: { user } } = await _supabase.auth.getUser();
  if (!user) return;
  await _supabase.from('profiles').update({ club_id: null, club_role: null }).eq('id', user.id);
  // Slot freigeben
  await _supabase.from('club_slots').update({ user_id: null, token: crypto.randomUUID(), last_swapped_at: new Date().toISOString() }).eq('user_id', user.id);
  _clearClubState();
  showToast('Du hast den Verein verlassen.');
  renderClubTab();
}

async function uploadClubLogo(input) {
  if (!input.files?.[0] || !_supabase || !currentClub) return;
  const file = input.files[0];
  if (!_logoOk(file)) { showToast('Nur PNG, JPG oder WebP bis 2 MB erlaubt', 'err'); return; }
  const ext = _LOGO_TYPES[file.type];
  const path = `club-logos/${currentClub.id}.${ext}`;
  const { error } = await _supabase.storage.from('exercise-images').upload(path, file, { upsert: true, contentType: file.type });
  if (error) { showToast('Upload fehlgeschlagen', 'err'); return; }
  const { data: { publicUrl } } = _supabase.storage.from('exercise-images').getPublicUrl(path);
  await _supabase.from('clubs').update({ logo_url: publicUrl }).eq('id', currentClub.id);
  clubLogoUrl = publicUrl;
  if (currentClub) currentClub.logo_url = publicUrl;
  _renderClubBtn();
  showToast('Logo gespeichert.');
  renderClubTab();
}

async function saveLogoConsent(checked) {
  if (!_supabase || !currentClub) return;
  await _supabase.from('clubs').update({ logo_public_consent: checked }).eq('id', currentClub.id);
  if (currentClub) currentClub.logo_public_consent = checked;
  showToast(checked ? 'Einverständnis gespeichert.' : 'Einverständnis zurückgezogen.');
}

function copyInviteLink(url) {
  navigator.clipboard.writeText(url).then(() => showToast('Invite-Link kopiert!')).catch(() => {
    const inp = document.createElement('input');
    inp.value = url; document.body.appendChild(inp); inp.select();
    document.execCommand('copy'); document.body.removeChild(inp);
    showToast('Invite-Link kopiert!');
  });
}

function adminDeleteClub(clubId, clubName) {
  if (!IS_ADMIN) return;
  _showDeleteClubModal(clubId, clubName, true);
}

// ── AssistCoach-Admin: alle Vereine ──────────────────────────────
async function renderClubAdminPanel() {
  const wrap = document.getElementById('clubAdminWrap');
  if (!wrap) return;
  if (typeof IS_ADMIN === 'undefined' || !IS_ADMIN) { wrap.style.display = 'none'; return; }

  const { data: clubs } = await _supabase.from('clubs').select('id, name, slot_count, logo_url, created_at').order('created_at', { ascending: false });
  wrap.style.display = '';
  wrap.innerHTML = `
    <div class="club-admin-header"><span class="club-admin-title">🏢 Alle Vereine (${(clubs||[]).length})</span></div>
    <div class="club-slots-list">
      ${(clubs||[]).map(c => `
        <div class="club-slot-row">
          ${c.logo_url ? `<img src="${esc(c.logo_url)}" style="height:24px;max-width:40px;object-fit:contain;border-radius:3px;">` : '<span style="width:40px;display:inline-block;"></span>'}
          <span style="flex:1;font-size:calc(13px*var(--fs,1));font-weight:600;">${esc(c.name)}</span>
          <span class="slot-idx">${esc(c.slot_count)} Slots</span>
          <button class="slot-btn slot-btn-remove" onclick="adminDeleteClub('${escJs(c.id)}','${escJs(c.name)}')">Löschen</button>
        </div>`).join('') || '<div class="slot-free">Noch keine Vereine.</div>'}
    </div>`;
}

// ══════════════════════════════════════════════════════════════════
// VEREINSFARBE + VEREINS-SCHWERPUNKTE
// Bearbeiten darf nur die Vereins-Leitung (club_admin); alle angebundenen Trainer:innen sehen es.
// Fehlen die Datenbank-Spalten noch (docs/sql/club-schwerpunkte-farbe.sql), bleibt alles still bei den Standardwerten.
// ══════════════════════════════════════════════════════════════════
function _clubFocusItems() {
  const fp = currentClub?.focus_points;
  if (!Array.isArray(fp)) return [];
  return fp.filter(i => i && typeof i === 'object' && String(i.title || '').trim()).map(i => ({ title: String(i.title), text: String(i.text || '') }));
}

function _focusItemHtml(i) {
  return `<div class="focus-item"><div class="focus-item-title">${esc(i.title)}</div>${i.text ? `<div class="focus-item-text">${esc(i.text)}</div>` : ''}</div>`;
}

function _focusCardHtml(items, withIntro = true) {
  const body = items.length
    ? items.map(_focusItemHtml).join('')
    : `<div class="focus-empty">${esc(tt('club_focus_empty'))}</div>`;
  return `<div class="focus-card"><div class="focus-card-title">${esc(tt('club_focus_title'))}</div>${withIntro ? `<p class="focus-card-intro">${esc(tt('club_focus_intro_trainer'))}</p>` : ''}${body}</div>`;
}

// Kompakte, einklappbare Karte oben im Planer (nur für Trainer:innen mit Verein und mindestens einem Schwerpunkt)
function renderClubFocusPlanner() {
  const el = document.getElementById('clubFocusPlanner');
  if (!el) return;
  const items = currentClub ? _clubFocusItems() : [];
  if (!items.length) { el.style.display = 'none'; el.innerHTML = ''; return; }
  const open = el.querySelector('details')?.open ?? true;
  el.style.display = '';
  el.innerHTML = `<details class="focus-card focus-card--planner" ${open ? 'open' : ''}><summary><span class="focus-card-title">${esc(tt('club_focus_planner'))}</span><span class="focus-count">${items.length}</span></summary>${items.map(_focusItemHtml).join('')}</details>`;
}

function _clubColorCardHtml() {
  const cur = currentClub?.primary_color || 'gruen';
  const sw = CLUB_COLORS.map(c => `<button type="button" class="cc-opt${c.id === cur ? ' sel' : ''}" aria-pressed="${c.id === cur}" onclick="saveClubColor('${c.id}')" style="--sw-l:${c.light};--sw-d:${c.dark}"><span class="cc-sw"></span><span class="cc-name">${esc(tt(c.key))}</span></button>`).join('');
  return `<div style="background:var(--surface);border-radius:12px;padding:20px;box-shadow:var(--sh);margin-bottom:14px;">
      <div class="club-section-label">${esc(tt('club_color_title'))}</div>
      <div style="font-size:calc(12px*var(--fs,1));color:var(--gd2);margin-bottom:10px;">${esc(tt('club_color_hint'))}</div>
      <div class="cc-grid">${sw}</div>
    </div>`;
}

async function saveClubColor(id) {
  if (!_supabase || !currentClub || currentClubRole !== 'club_admin') return;
  if (!CLUB_COLORS.some(c => c.id === id)) return;
  const val = id === 'gruen' ? null : id;
  const { error } = await _supabase.from('clubs').update({ primary_color: val }).eq('id', currentClub.id);
  if (error) { showToast(tt('club_db_missing'), 'err'); return; }
  currentClub.primary_color = val;
  applyClubColor(val);
  showToast(tt('club_color_saved'));
  renderClubTab();
}

let _focusDraft = [];
function _focusAdminCardHtml() {
  _focusDraft = _clubFocusItems();
  return `<div style="background:var(--surface);border-radius:12px;padding:20px;box-shadow:var(--sh);margin-bottom:14px;">
      <div class="club-section-label">${esc(tt('club_focus_title'))}</div>
      <div style="font-size:calc(12px*var(--fs,1));color:var(--gd2);margin-bottom:10px;">${esc(tt('club_focus_intro_admin'))}</div>
      <div id="clubFocusEdit">${_focusEditRowsHtml()}</div>
    </div>`;
}

function _focusEditRowsHtml() {
  const rows = _focusDraft.map((it, i) => `<div class="focus-edit-row">
      <input class="fc" maxlength="60" value="${esc(it.title)}" placeholder="${esc(tt('club_focus_name_ph'))}" oninput="_focusDraft[${i}].title=this.value">
      <textarea class="fc" rows="3" maxlength="600" placeholder="${esc(tt('club_focus_text_ph'))}" oninput="_focusDraft[${i}].text=this.value">${esc(it.text)}</textarea>
      <button type="button" class="slot-btn slot-btn-remove" onclick="focusRemove(${i})">${esc(tt('club_focus_remove'))}</button>
    </div>`).join('');
  const add = _focusDraft.length < CLUB_FOCUS_MAX ? `<button type="button" class="slot-btn" onclick="focusAdd()">+ ${esc(tt('club_focus_add'))}</button>` : '';
  return rows + `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">${add}<button type="button" class="slot-btn slot-btn-copy" onclick="saveClubFocus()">${esc(tt('club_focus_save'))}</button></div>`;
}

function focusAdd() { _focusDraft.push({ title: '', text: '' }); document.getElementById('clubFocusEdit').innerHTML = _focusEditRowsHtml(); }
function focusRemove(i) { _focusDraft.splice(i, 1); document.getElementById('clubFocusEdit').innerHTML = _focusEditRowsHtml(); }

async function saveClubFocus() {
  if (!_supabase || !currentClub || currentClubRole !== 'club_admin') return;
  const items = _focusDraft.map(i => ({ title: i.title.trim().slice(0, 60), text: i.text.trim().slice(0, 600) })).filter(i => i.title).slice(0, CLUB_FOCUS_MAX);
  const { error } = await _supabase.from('clubs').update({ focus_points: items }).eq('id', currentClub.id);
  if (error) { showToast(tt('club_db_missing'), 'err'); return; }
  currentClub.focus_points = items;
  renderClubFocusPlanner();
  showToast(tt('club_focus_saved'));
  renderClubTab();
}

// Logo-Upload: nur PNG, JPG, WebP bis 2 MB (SVG und andere Typen können Code enthalten)
const _LOGO_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
function _logoOk(file) { return !!(file && _LOGO_TYPES[file.type] && file.size <= 2 * 1024 * 1024); }
