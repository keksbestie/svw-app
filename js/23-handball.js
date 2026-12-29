// ══════════════════════════════════════════════════════════════════
// MODUL: HANDBALL (Halle)
// Spielfeld nach den Internationalen Hallenhandball-Regeln (IHF/DHB, Regel 1):
// 40 m × 20 m, Tor 3 m × 2 m, Torraumlinie (6 m), Freiwurflinie (9 m, gestrichelt), 7-m-Linie, 4-m-Torwartlinie,
// Mittellinie, Wechselbereich 4,5 m beidseits der Mittellinie. Ball: Größe 1–3 (Umfang 50–60 cm, 290–475 g).
// Handball hat keinen Abschnitt „Open Field“ (wie Volleyball).
// ══════════════════════════════════════════════════════════════════

const HB_FIELD_TYPES = ['hb-full', 'hb-half', 'hb-neutral'];
const HB_DIMS = { 'hb-full': [40, 20], 'hb-half': [20, 20], 'hb-neutral': [40, 20] }; // Neutralfeld: Hallenboden ohne Handball-Linien

function _isHandballFt(ft) { return HB_FIELD_TYPES.includes(ft); }
function _isHandballSport() {
  const ft = document.getElementById('fieldType')?.value || '';
  return _isHandballFt(ft) || (window.currentSport && window.currentSport.id === 'handball');
}

// Gibt {ox,oy,fw,fh,s} zurück (s = Pixel pro Meter). Rand für Tor und Auslauf ist eingerechnet.
function _hbFieldRect(ft, W, H, p) {
  const [wm, hm] = HB_DIMS[ft] || HB_DIMS['hb-full'];
  const m = ft === 'hb-neutral' ? 0 : 2.2; // Meter Platz für das Tor hinter der Torlinie
  const goalsOnBothSides = ft === 'hb-full';
  const sx = (W - p * 2) / (wm + (goalsOnBothSides ? 2 * m : m));
  const sy = (H - p * 2) / hm;
  const s = Math.min(sx, sy);
  const fw = wm * s, fh = hm * s;
  const total = fw + (goalsOnBothSides ? 2 * m : m) * s;
  const left = (W - total) / 2 + (goalsOnBothSides ? m * s : 0);
  return { ox: left, oy: (H - fh) / 2, fw, fh, s };
}

// Linien eines Tors (links oder rechts), Koordinaten in Pixeln. dir = +1: Tor am linken Ende, -1: am rechten Ende
function _hbDrawGoalEnd(ox, oy, fw, fh, s, side) {
  const dir = side === 'left' ? 1 : -1;
  const gx = side === 'left' ? ox : ox + fw;     // x der Torlinie
  const cy = oy + fh / 2;
  const yTop = cy - 1.5 * s, yBot = cy + 1.5 * s; // Pfosten (3 m breit)
  const a0 = dir > 0 ? 0 : Math.PI;               // Winkel des Linienendes auf Höhe der Pfosten
  // Torraum als Fläche (zwischen Torlinie, 3-m-Linie und Viertelkreisen)
  ctx.save();
  ctx.fillStyle = 'rgba(217,130,43,.30)';
  ctx.beginPath();
  ctx.moveTo(gx, yTop - 6 * s);
  ctx.arc(gx, yTop, 6 * s, -Math.PI / 2, a0, dir < 0);
  ctx.lineTo(gx + dir * 6 * s, yBot);
  ctx.arc(gx, yBot, 6 * s, a0, Math.PI / 2, dir < 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.setLineDash([]); ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 2;
  // Torraumlinie: 3 m gerade + zwei Viertelkreise (Radius 6 m um die Pfostenhinterkanten)
  ctx.beginPath();
  ctx.moveTo(gx, yTop - 6 * s);
  ctx.arc(gx, yTop, 6 * s, -Math.PI / 2, a0, dir < 0);
  ctx.lineTo(gx + dir * 6 * s, yBot);
  ctx.arc(gx, yBot, 6 * s, a0, Math.PI / 2, dir < 0);
  ctx.stroke();
  // Freiwurflinie (9 m): gestrichelt, 3 m gerade + Viertelkreise Radius 9 m; endet an der Seitenlinie (Bogen reicht über das Feld hinaus)
  ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, fw, fh); ctx.clip();
  ctx.setLineDash([Math.max(3, .45 * s), Math.max(3, .45 * s)]); ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(gx, yTop - 9 * s);
  ctx.arc(gx, yTop, 9 * s, -Math.PI / 2, a0, dir < 0);
  ctx.lineTo(gx + dir * 9 * s, yBot);
  ctx.arc(gx, yBot, 9 * s, a0, Math.PI / 2, dir < 0);
  ctx.stroke();
  ctx.restore();
  ctx.setLineDash([]); ctx.lineWidth = 2.2;
  // 7-m-Linie (1 m lang) und 4-m-Torwartlinie (15 cm)
  sl(gx + dir * 7 * s, cy - .5 * s, gx + dir * 7 * s, cy + .5 * s);
  sl(gx + dir * 4 * s, cy - .075 * s, gx + dir * 4 * s, cy + .075 * s);
  // Torlinie zwischen den Pfosten kräftiger (8 cm)
  ctx.lineWidth = 3.5; sl(gx, yTop, gx, yBot);
  ctx.restore();
  // Tor hinter der Torlinie (3 m × 2 m, maßstabsgetreu)
  drawGoal(gx, cy, 'hb', false, dir > 0 ? -Math.PI / 2 : Math.PI / 2, s / 10);
}

function _hbDrawCourt(ft, W, H, p) {
  const { ox, oy, fw, fh, s } = _hbFieldRect(ft, W, H, p);
  const full = ft === 'hb-full';
  // Hallenboden: dunkler Auslauf, Spielfeld heller
  ctx.fillStyle = '#183a40'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, oy, 0, oy + fh);
  g.addColorStop(0, '#2c6f6a'); g.addColorStop(.5, '#327a73'); g.addColorStop(1, '#2c6f6a');
  ctx.fillStyle = g; ctx.fillRect(ox, oy, fw, fh);
  const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,.18)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 2.2; ctx.setLineDash([]); ctx.lineCap = 'butt';
  sr(ox, oy, fw, fh);
  if (ft === 'hb-neutral') {
    // Neutrales Feld: nur Spielfläche mit Mittellinie und Mittelpunkt, keine Tore und keine Torraumlinien
    sl(ox + fw / 2, oy, ox + fw / 2, oy + fh); sl(ox, oy + fh / 2, ox + fw, oy + fh / 2); dot(ox + fw / 2, oy + fh / 2, 4);
  } else if (full) {
    sl(ox + fw / 2, oy, ox + fw / 2, oy + fh);               // Mittellinie
    // Wechselbereich: 4,5 m beidseits der Mittellinie an der Seitenlinie (Markierungen 15 cm nach außen)
    [-4.5, 4.5].forEach(d => { const x = ox + fw / 2 + d * s; sl(x, oy - .15 * s, x, oy); sl(x, oy + fh, x, oy + fh + .15 * s); });
    _hbDrawGoalEnd(ox, oy, fw, fh, s, 'left');
    _hbDrawGoalEnd(ox, oy, fw, fh, s, 'right');
  } else {
    // Halbfeld: Mittellinie links, Tor rechts
    _hbDrawGoalEnd(ox, oy, fw, fh, s, 'right');
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 2.2;
    sl(ox, oy, ox, oy + fh);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.font = 'bold 10px "Barlow Condensed",sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  ctx.fillText(fieldLbl(ft === 'hb-neutral' ? 'NEUTRALES FELD  40m × 20m' : full ? 'HANDBALL  40m × 20m' : 'HALBFELD  20m × 20m'), ox + fw / 2, oy - 4);
}
function drawHbFull(W, H, p) { _hbDrawCourt('hb-full', W, H, p); }
function drawHbHalf(W, H, p) { _hbDrawCourt('hb-half', W, H, p); }

// Raster-Linien (Meter von der linken Kante): Torraum-/Freiwurflinie, Mitte
function _hbGridSpec(ft, W, H, p, uni) {
  const r = _hbFieldRect(ft, W, H, p), [wm, hm] = HB_DIMS[ft];
  const yk = [10 - 1.5, 10 + 1.5];
  if (ft === 'hb-neutral') return uni(r.ox, r.oy, r.fw, r.fh, wm, hm, 2, true, true, [], []);
  if (ft === 'hb-full') return uni(r.ox, r.oy, r.fw, r.fh, wm, hm, 2, true, true, [6, 9, 20, 31, 34], yk);
  return uni(r.ox, r.oy, r.fw, r.fh, wm, hm, 2, false, true, [11, 14], yk);
}

// ── Aufstellungen ──
// Meter vom eigenen Tor (x) bzw. vom Angriffstor (x) und von der oberen Seitenlinie (y), Spielfeldbreite 20 m.
// kind 'def': Abwehr am eigenen Tor · 'att': Angriff auf das gegnerische Tor (ohne Torwart)
const FORMATIONS_HB = {
  'hb-60':   { name: 'Abwehr 6:0', kind: 'def', positions: [[.8,10],[3.8,3],[5.9,5.3],[6.7,8],[6.7,12],[5.9,14.7],[3.8,17]] },
  'hb-51':   { name: 'Abwehr 5:1', kind: 'def', positions: [[.8,10],[3.8,3],[6.0,6],[6.7,10],[6.0,14],[3.8,17],[9.7,10]] },
  'hb-321':  { name: 'Abwehr 3:2:1', kind: 'def', positions: [[.8,10],[5,4],[6.7,10],[5,16],[8.5,7],[8.5,13],[11.5,10]] },
  'hb-33':   { name: 'Abwehr 3:3', kind: 'def', positions: [[.8,10],[5,4],[6.7,10],[5,16],[9.2,5.5],[9.7,10],[9.2,14.5]] },
  'hb-att33':{ name: 'Angriff 3:3 (Kreis, 3 Rückraum, 2 Außen)', kind: 'att', positions: [[1.6,1.5],[10,5],[10.5,10],[10,15],[1.6,18.5],[6.7,10]] },
  'hb-att24':{ name: 'Angriff 2:4 (zwei Kreisläufer:innen)', kind: 'att', positions: [[1.6,1.5],[10.2,6.5],[10.2,13.5],[1.6,18.5],[6.7,8],[6.7,12]] }
};

function _hbApplyFormation(form, side, ft, W, H, p) {
  const { ox, oy, fw, fh } = _hbFieldRect(ft, W, H, p);
  const s = fw / HB_DIMS[ft][0];
  const full = ft === 'hb-full';
  const sides = side === 'both' ? ['home', 'away'] : [side];
  const colorMap = { home: '#1565c0', away: '#b71c1c' };
  sides.forEach(t => {
    const away = t === 'away';
    form.positions.forEach((pos, idx) => {
      const isGK = form.kind === 'def' && idx === 0;
      // Heim verteidigt das linke Tor und greift das rechte an, Gast umgekehrt. Halbfeld: ein Tor (rechts).
      const goalRight = !full ? true : (form.kind === 'def' ? away : !away);
      const cx = goalRight ? ox + fw - pos[0] * s : ox + pos[0] * s;
      const yFrac = pos[1] / HB_DIMS[ft][1];
      const cy = oy + (full && form.kind === 'att' && away ? 1 - yFrac : yFrac) * fh;
      canvasObjects.push({ type: 'player', x: cx, y: cy, color: isGK ? '#f9a825' : colorMap[t], label: isGK ? 'TW' : String(form.kind === 'def' ? idx : idx + 1), name: '', angle: 0, team: t });
    });
  });
}

// ── Ball: Handball-Symbol aus den Sport-Bildern ──
var _hbBallImg = new Image(); _hbBallImg.src = '/icons/sport-handball.png';
function drawHandball(x, y, sel, sc) { _drawSportBall(x, y, sel, sc, _hbBallImg); }

// ── Handballtor (Draufsicht, 3 m × 2 m): schwarz-weiß gestreifter Rahmen, Netz mit Tiefe, Bodenrahmen ──
// Lokale Maße in Pixeln bei Maßstab 1: Torbreite 30 px = 3 m; Tortiefe ca. 1 m (oben 0,8 m, am Boden 1 m)
function drawHandballGoal(sel) {
  const hw = 15, dB = 10, dT = 8, tin = 1.6; // halbe Breite, Tiefe am Boden/oben, Einzug des oberen Rahmens
  const hi = sel ? '#ffe082' : null;
  ctx.save();
  // weicher Schatten unter dem Tor
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.fillRect(-hw - 1.5, -dB - 1.5, hw * 2 + 3, dB + 3.5);
  // Netz: Seiten- und Rückwand als Fläche, Maschen als feines Gitter
  ctx.fillStyle = sel ? 'rgba(255,224,130,.16)' : 'rgba(255,255,255,.12)';
  ctx.beginPath(); ctx.moveTo(-hw, 0); ctx.lineTo(-hw + tin, -dT); ctx.lineTo(hw - tin, -dT); ctx.lineTo(hw, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = sel ? 'rgba(255,224,130,.10)' : 'rgba(255,255,255,.06)';
  ctx.fillRect(-hw, -dB, hw * 2, dB - 0);
  ctx.strokeStyle = sel ? 'rgba(255,224,130,.55)' : 'rgba(255,255,255,.38)'; ctx.lineWidth = .45; ctx.setLineDash([]);
  ctx.beginPath();
  for (let x = -hw + 1.5; x < hw; x += 1.5) { ctx.moveTo(x, 0); ctx.lineTo(x * (hw - tin) / hw, -dT); }
  for (let y = 1.5; y < dT; y += 1.5) { const k = y / dT, xx = hw - tin * k; ctx.moveTo(-xx, -y); ctx.lineTo(xx, -y); }
  ctx.stroke();
  // Bodenrahmen (Stahlrohr hinten und seitlich, dünn, dunkel)
  ctx.strokeStyle = sel ? 'rgba(255,224,130,.9)' : 'rgba(235,238,245,.85)'; ctx.lineWidth = 1.1; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-hw, 0); ctx.lineTo(-hw, -dB); ctx.lineTo(hw, -dB); ctx.lineTo(hw, 0); ctx.stroke();
  // oberer Rahmen (Netzbügel) nach hinten
  ctx.lineWidth = .9;
  ctx.beginPath(); ctx.moveTo(-hw, 0); ctx.lineTo(-hw + tin, -dT); ctx.lineTo(hw - tin, -dT); ctx.lineTo(hw, 0); ctx.stroke();
  // Streben vom oberen zum unteren Rahmen
  ctx.lineWidth = .7;
  ctx.beginPath(); ctx.moveTo(-hw + tin, -dT); ctx.lineTo(-hw, -dB); ctx.moveTo(hw - tin, -dT); ctx.lineTo(hw, -dB); ctx.stroke();
  // Front: Latte (schwarz-weiß in 20-cm-Abschnitten) und Pfosten
  const seg = 2, n = Math.round(hw * 2 / seg);
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = hi || (i % 2 === 0 ? '#111111' : '#ffffff');
    ctx.fillRect(-hw + i * seg, -1.3, seg, 2.6);
  }
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  [-hw, hw].forEach(px => {
    ctx.fillStyle = hi || '#111111'; ctx.fillRect(px - 1.8, -1.8, 3.6, 3.6);
    ctx.fillStyle = hi || '#ffffff'; ctx.fillRect(px - 1.8, -1.8, 3.6, 1.8);
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = .5; ctx.strokeRect(px - 1.8, -1.8, 3.6, 3.6);
  });
  if (sel) { ctx.strokeStyle = 'rgba(255,224,130,.55)'; ctx.lineWidth = 1; ctx.setLineDash([2.5, 2.5]); ctx.strokeRect(-hw - 5, -dB - 5, hw * 2 + 10, dB + 10); ctx.setLineDash([]); }
  ctx.restore();
}
