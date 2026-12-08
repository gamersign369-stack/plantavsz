/* Interfaz, entrada (arrastrar y soltar), pantallas y bucle principal */
(function (G) {
'use strict';
const C = G.Core, S = C.S, D = G.Data, R = G.Render, E = G.Engine, FX = G.FX, A = G.Audio;
const W = 1920, H = 1080;
const cv = document.getElementById('game'), ctx = cv.getContext('2d');
cv.width = W; cv.height = H;

const input = { x: -99, y: -99, down: false, click: false, rclick: false, up: false };
const ui = { drag: null, dragItem: null, paused: false, hoverCard: -1, fakes: {}, t: 0, tab: 0, pendingSide: 'plant', shopBG: {} };

/* ---------- utilidades de dibujo ---------- */
function txt(s, x, y, o) {
  o = o || {};
  ctx.save();
  ctx.font = `${o.weight || 600} ${o.size || 22}px ${o.font || 'Fredoka'}, sans-serif`;
  ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'alphabetic';
  if (o.stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = o.sw || 6; ctx.strokeStyle = o.stroke; ctx.strokeText(s, x, y); }
  if (o.shadow) { ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2; }
  ctx.fillStyle = o.col || '#fff'; ctx.fillText(s, x, y); ctx.restore();
}
function wrap(s, maxW, size, weight) {
  ctx.save(); ctx.font = `${weight || 400} ${size}px Fredoka, sans-serif`;
  const words = s.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); ctx.restore(); return lines;
}
function para(s, x, y, maxW, size, col, lh) {
  const ls = wrap(s, maxW, size); ls.forEach((l, i) => txt(l, x, y + i * (lh || size * 1.25), { size, col, weight: 400 })); return ls.length * (lh || size * 1.25);
}
function panel(x, y, w, h, o) {
  o = o || {};
  ctx.save();
  ctx.fillStyle = o.fill || 'rgba(24,12,44,.82)'; ctx.strokeStyle = o.stroke || 'rgba(255,255,255,.22)'; ctx.lineWidth = o.lw || 2.5;
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = o.shadow == null ? 18 : o.shadow; ctx.shadowOffsetY = 4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, o.r == null ? 18 : o.r); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.stroke(); ctx.restore();
}
const inRect = (x, y, w, h) => input.x >= x && input.x <= x + w && input.y >= y && input.y <= y + h;
let blocked = false;
function button(x, y, w, h, label, o) {
  o = o || {};
  const hov = !blocked && !o.disabled && inRect(x, y, w, h), press = hov && input.down;
  ctx.save();
  const c1 = o.c1 || '#7ad83a', c2 = o.c2 || '#3f9e1e', dark = o.dark || '#1f5a10';
  const dy = press ? 3 : 0;
  ctx.translate(x + w / 2, y + h / 2 + dy); if (o.wobble) ctx.rotate(Math.sin(ui.t * 3) * .015); if (hov) ctx.scale(1.04, 1.04); ctx.translate(-w / 2, -h / 2);
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
  ctx.fillStyle = o.disabled ? '#555' : dark; ctx.beginPath(); ctx.roundRect(0, 6, w, h, h * .32); ctx.fill(); ctx.shadowColor = 'transparent';
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, o.disabled ? '#888' : c1); g.addColorStop(1, o.disabled ? '#666' : c2);
  ctx.fillStyle = g; ctx.strokeStyle = o.disabled ? '#333' : dark; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.roundRect(0, 0, w, h, h * .32); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.roundRect(8, 6, w - 16, h * .32, h * .2); ctx.fill();
  ctx.restore();
  txt(label, x + w / 2, y + h / 2 + (o.size || 34) * .34 + dy, { size: o.size || 34, weight: 700, align: 'center', stroke: o.disabled ? '#333' : dark, sw: 8, font: o.font || 'Baloo2' });
  if (hov && input.click) { input.click = false; A.sfx('click'); return true; }
  return false;
}
function chip(x, y, label, col, size) {
  size = size || 15; ctx.save(); ctx.font = `700 ${size}px Fredoka, sans-serif`; const w = ctx.measureText(label).width + 18; ctx.restore();
  ctx.save(); ctx.fillStyle = col; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x, y, w, size + 8, (size + 8) / 2); ctx.fill(); ctx.stroke(); ctx.restore();
  txt(label, x + 9, y + size + 1, { size, weight: 700, col: '#fff' }); return w;
}
function fake(id, vege) { const k = vege ? id + '*' : id; return ui.fakes[k] || (ui.fakes[k] = (() => { const u = C.makeUnit(id, 0, vege ? 2 : 1); u.vege = !!vege; return u; })()); }
function showModel(id, x, y, px, yaw, mode, vege) {
  const u = fake(id, vege), t = ui.t;
  const pose = { t, ph: t * 5, mv: mode === 'walk' ? 1 : 0, at: mode === 'atk' ? (t * 1.1) % 1 : -1, ab: mode === 'abil' ? (t * .7) % 1 : -1, seed: 1, mana: .5, atSide: 1 };
  R.drawUnitAt(ctx, u, x, y, px, { pose, yaw });
}
const ROLEC = k => D.ROLES[k].col;
const fmt = n => Math.round(n);
function statsLine(d, star) {
  star = star || 1; const hp = d.hp * Math.pow(1.8, star - 1), dm = d.dmg * Math.pow(1.6, star - 1);
  return [['Vida', fmt(hp)], [d.dmgType === 'heal' ? 'Cura' : 'Daño', fmt(d.dmgType === 'heal' ? d.heal * Math.pow(1.6, star - 1) : dm)], ['Vel.', d.aps.toFixed(2) + '/s'], ['Armad.', d.armor]];
}

/* ---------- tarjeta de unidad ---------- */
function unitCard(id, x, y, w, h, o) {
  o = o || {}; const d = D.U[id], star = o.star || 1;
  panel(x, y, w, h, { fill: 'rgba(30,14,54,.94)', stroke: o.hot ? '#ffe14a' : 'rgba(255,255,255,.35)', lw: o.hot ? 5 : 3 });
  // retrato
  const ph = Math.round(h * (o.small ? .38 : .42));
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 10, y + 10, w - 20, ph, 14); ctx.clip();
  const g = ctx.createLinearGradient(0, y, 0, y + ph); g.addColorStop(0, d.side === 'plant' ? '#d9b5ee' : '#a888d4'); g.addColorStop(1, d.side === 'plant' ? '#bd8fe0' : '#7e5cb4');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, ph + 20);
  const gg = ctx.createRadialGradient(x + w / 2, y + ph * .6, 10, x + w / 2, y + ph * .6, w * .6); gg.addColorStop(0, 'rgba(255,255,255,.4)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gg; ctx.fillRect(x, y, w, ph + 20);
  const pxs = (o.small ? 70 : 96) * (d.size > 1.3 ? .78 : d.size > 1.1 ? .9 : 1) * (id === 'wizard' || id === 'cone' ? .85 : 1);
  ctx.fillStyle = 'rgba(40,10,70,.3)'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + ph - 22, 58, 14, 0, 0, 7); ctx.fill();
  showModel(id, x + w / 2, y + ph - 22, pxs, Math.sin(ui.t * .9) * .75, o.mode || 'idle', o.vege);
  ctx.restore();
  if (o.items && o.items.length) o.items.forEach((iid, k) => { G.Items.icon(ctx, iid, x + w - 52 - k * 62, y + 52, 54, ui.t); });
  if (star > 1) R.stars(ctx, x + w / 2, y + 36, star, 22);
  let cy = y + ph + 34;
  txt(d.name, x + 18, cy, { size: o.small ? 24 : 28, weight: 700 }); cy += 10;
  let cx = x + 18; cx += chip(cx, cy, D.ROLES[d.role].name, ROLEC(d.role)) + 6;
  cx += chip(cx, cy, d.side === 'plant' ? 'Planta' : 'Zombi', d.side === 'plant' ? '#3a9e2a' : '#7a4aa8') + 6;
  if (o.vege) chip(cx, cy, 'Vege-Zombi', '#9a3ad8');
  cy += 36;
  // estadísticas
  const st = statsLine(d, star); const cw = (w - 36) / 4;
  st.forEach((s, i) => { txt(s[0], x + 18 + i * cw, cy, { size: 13, col: '#b9a8d8', weight: 400 }); txt(String(s[1]), x + 18 + i * cw, cy + 20, { size: 19, weight: 700, col: '#fff' }); });
  cy += 42;
  txt('Ataque: ' + (d.dmgType === 'heal' ? 'cura ' : '') + D.rangeName(d.range) + ' (' + d.range + ' hex)', x + 18, cy, { size: 15, col: '#ffe9a8', weight: 600 }); cy += 24;
  txt('★ ' + d.abName, x + 18, cy, { size: 18, col: '#8fe8ff', weight: 700 }); cy += 6;
  txt(d.abRange ? 'Habilidad de distancia ' + D.rangeName(d.abRange) : 'Habilidad en área propia', x + 18, cy + 17, { size: 13, col: '#9ab8ff', weight: 400 }); cy += 24;
  para(d.abDesc, x + 18, cy + 14, w - 36, o.small ? 14 : 15, '#e8e0f8');
}

/* ---------- entrada ---------- */
function setMouse(e) { const r = cv.getBoundingClientRect(); input.x = (e.clientX - r.left) * W / r.width; input.y = (e.clientY - r.top) * H / r.height; }
cv.addEventListener('mousemove', setMouse);
cv.addEventListener('mousedown', e => { setMouse(e); A.init(); input.shift = e.shiftKey; if (e.button === 0) { input.down = true; onDown(); } });
window.addEventListener('mouseup', e => { setMouse(e); if (e.button === 0) { input.down = false; onUp(); input.click = true; } });
cv.addEventListener('contextmenu', e => { e.preventDefault(); setMouse(e); onRight(); });
window.addEventListener('keydown', e => {
  A.init();
  if (S.screen === 'online' && G.MP.textKey(e)) { e.preventDefault(); return; }
  if (e.key === 'm' || e.key === 'M') A.toggleMute();
  else if (e.key === 'Escape') { if (ui.drag || ui.dragItem) { ui.drag = null; ui.dragItem = null; } else if (S.screen === 'game' && !S.mp) ui.paused = !ui.paused; }
  else if (S.screen === 'game' && S.phase === 'select' && S.picksLeft > 0 && !S.vegePick && ['1', '2', '3'].includes(e.key)) C.pickOffer(+e.key - 1);
  else if (e.key === ' ' && S.screen === 'game' && S.phase === 'prep') { e.preventDefault(); if (S.mp) G.MP.ready(); else C.startCombat(); }
  else if (e.key === 'Tab') { e.preventDefault(); S.speed = S.speed % 3 + 1; }
});

const BENCH = { x: 410, y: 930, w: 104, h: 118, gap: 6 };
const slotRect = i => ({ x: BENCH.x + i * (BENCH.w + BENCH.gap), y: BENCH.y, w: BENCH.w, h: BENCH.h });
const SELL = { x: 290, y: 940, w: 100, h: 100 };
const itemRect = i => ({ x: 26, y: 636 + i * 72, w: 62, h: 62 });
function interactive() { return S.screen === 'game' && S.phase === 'prep' && !ui.paused && !S.result; }

function unitAtMouse(team) {
  let best = null, by = -1;
  for (const u of S.units) {
    if (u.dead || (team != null && u.team !== team) || (team === 0 && u.partner)) continue;
    const p = C.proj(u.x, u.y, 0), sc = p[2], hw = 38 * sc * u.d.size, hh = 120 * sc * u.d.size;
    if (Math.abs(input.x - p[0]) < hw && input.y > p[1] - hh && input.y < p[1] + 14 * sc && p[1] > by) { best = u; by = p[1]; }
  }
  return best;
}
function onDown() {
  if (blocked || ui.paused || S.screen !== 'game') return;
  if (S.phase === 'select' && S.picksLeft > 0) return;
  if (S.phase === 'prep' && !S.result) {
    if (input.shift) { // quitar items
      let tu = unitAtMouse(0);
      if (!tu) for (let i = 0; i < 10; i++) { const r = slotRect(i); if (S.bench[i] && inRect(r.x, r.y, r.w, r.h)) tu = S.bench[i]; }
      if (tu) { if (!C.unequipItem(tu)) { C.say('Esa unidad no tiene items.', 1.4); A.sfx('bad'); } return; }
    }
    for (let i = 0; i < S.items.length; i++) { const r = itemRect(i); if (inRect(r.x, r.y, r.w, r.h)) { ui.dragItem = { idx: i, id: S.items[i] }; return; } }
    for (let i = 0; i < 10; i++) { const r = slotRect(i); if (S.bench[i] && inRect(r.x, r.y, r.w, r.h)) { ui.drag = { u: S.bench[i], from: i, sx: input.x, sy: input.y, moved: false }; return; } }
    const u = unitAtMouse(0); if (u) { ui.drag = { u, from: -1, sx: input.x, sy: input.y, moved: false }; return; }
  }
}
function onUp() {
  if (S.screen !== 'game') return;
  if (ui.dragItem) {
    const di = ui.dragItem; ui.dragItem = null;
    if (interactive()) {
      let tu = unitAtMouse(0);
      if (!tu) for (let i = 0; i < 10; i++) { const r = slotRect(i); if (S.bench[i] && inRect(r.x, r.y, r.w, r.h)) tu = S.bench[i]; }
      if (tu) { if (C.equipItem(tu, di.idx)) S.selected = tu; }
    }
    return;
  }
  const d = ui.drag; ui.drag = null;
  if (!d) {
    if (!blocked && !ui.paused && !(S.phase === 'select' && S.picksLeft > 0)) { // seleccionar para ver info
      const u = unitAtMouse(); if (u) { S.selected = u; A.sfx('click'); }
    }
    return;
  }
  if (!d.moved && Math.hypot(input.x - d.sx, input.y - d.sy) < 8) { S.selected = d.u; A.sfx('click'); return; }
  if (!interactive()) return;
  // sobre la banca
  for (let i = 0; i < 10; i++) { const r = slotRect(i); if (inRect(r.x, r.y, r.w, r.h)) { C.dropOnBench(d.u, d.from, i); S.selected = d.u; return; } }
  if (inRect(SELL.x, SELL.y, SELL.w, SELL.h)) { C.sellUnit(d.u); if (S.selected === d.u) S.selected = null; return; }
  const w = C.unproj(input.x, input.y), hx = C.hexAt(w.x, w.y);
  if (hx) { if (C.dropOnBoard(d.u, d.from, hx.c, hx.r)) S.selected = d.u; }
}
function onRight() {
  if (ui.dragItem) { ui.dragItem = null; return; }
  if (!interactive()) return;
  for (let i = 0; i < 10; i++) { const r = slotRect(i); if (S.bench[i] && inRect(r.x, r.y, r.w, r.h)) { if (S.selected === S.bench[i]) S.selected = null; C.sellUnit(S.bench[i]); return; } }
  const u = unitAtMouse(0); if (u) { if (S.selected === u) S.selected = null; C.sellUnit(u); }
}

/* ---------- pantallas ---------- */
function drawBG(dim) {
  ctx.drawImage(R.bg, 0, 0);
  if (dim) { ctx.fillStyle = `rgba(10,4,24,${dim})`; ctx.fillRect(0, 0, W, H); }
}
function titleScreen() {
  drawBG(.35);
  const t = ui.t;
  // desfile de personajes
  const L = [['peashooter', 300, 800, .5], ['sunflower', 520, 850, .35], ['wallnut', 700, 790, .3], ['zombie', 1500, 800, -.5], ['cone', 1300, 850, -.35], ['football', 1180, 790, -.3]];
  for (const [id, x, y, yw] of L) { ctx.fillStyle = 'rgba(10,0,30,.35)'; ctx.beginPath(); ctx.ellipse(x, y, 70, 18, 0, 0, 7); ctx.fill(); showModel(id, x, y, 150, yw + Math.sin(t + x) * .2, 'idle'); }
  txt('PlantaVSZ', 960, 250, { size: 170, font: 'Baloo2', weight: 800, align: 'center', col: '#ffe94a', stroke: '#3a1a00', sw: 22, shadow: 1 });
  txt('Team-fight  PVP  and  PVE', 960, 345, { size: 74, font: 'Baloo2', weight: 800, align: 'center', col: '#9bff5a', stroke: '#124a08', sw: 14 });
  txt('Plantas vs Zombis · Auto Battler táctico · 10 rondas · 22 unidades', 960, 405, { size: 34, align: 'center', col: '#fff', stroke: '#2a1450', sw: 8 });
  if (button(710, 520, 500, 110, '¡JUGAR!', { size: 64, wobble: 1 })) { S.screen = 'side'; }
  if (window.PT_OFFLINE) txt('Modo online: disponible en la versión con servidor', 960, 668, { size: 28, align: 'center', col: '#bfa8ff', weight: 600 });
  else if (button(710, 660, 500, 100, 'JUGAR ONLINE', { size: 48, c1: '#6ad0ff', c2: '#2a7ad0', dark: '#0a2a5a' })) { G.MP.err = ''; S.screen = 'online'; }
  txt('Arrastra unidades · Clic derecho para liberar · M = sonido · Tab = velocidad', 960, 1040, { size: 24, align: 'center', col: '#e8d8ff', weight: 400 });
}
function sideScreen() {
  drawBG(.5);
  txt('ELIGE TU BANDO', 960, 120, { size: 96, font: 'Baloo2', weight: 800, align: 'center', col: '#ffe94a', stroke: '#3a1a00', sw: 18 });
  const sides = [{ k: 'plant', x: 140, name: 'PLANTAS', c: '#5ed63a', dark: '#16500c', units: ['peashooter', 'sunflower', 'wallnut'], desc: 'Defiende el jardín con unidades vivas y resistentes.', bg: ['#2f7a22', '#1b4a14'] },
                 { k: 'zombie', x: 1000, name: 'ZOMBIS', c: '#b070ff', dark: '#3a1a6a', units: ['zombie', 'cone', 'football'], desc: 'Invade el patio con la horda y sus tácticas sucias.', bg: ['#5a3a8a', '#2a1a4a'] }];
  for (const s of sides) {
    const x = s.x, y = 200, w = 780, h = 760, hov = inRect(x, y, w, h);
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); if (hov) ctx.scale(1.025, 1.025); ctx.translate(-w / 2, -h / 2);
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, s.bg[0]); g.addColorStop(1, s.bg[1]);
    ctx.fillStyle = g; ctx.strokeStyle = hov ? '#ffe94a' : s.c; ctx.lineWidth = hov ? 8 : 5; ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.roundRect(0, 0, w, h, 30); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.stroke(); ctx.restore();
    const cx = x + w / 2, sc = hov ? 1.025 : 1;
    s.units.forEach((id, i) => { const ux = x + 170 + i * 220, uy = y + 330; ctx.fillStyle = 'rgba(10,0,30,.35)'; ctx.beginPath(); ctx.ellipse(ux, uy, 70, 17, 0, 0, 7); ctx.fill(); showModel(id, ux, uy, 140, (s.k === 'plant' ? .4 : -.4) + Math.sin(ui.t * 1.3 + i) * .35, hov ? 'walk' : 'idle'); });
    txt(s.name, cx, y + 440, { size: 90, font: 'Baloo2', weight: 800, align: 'center', col: s.c, stroke: s.dark, sw: 16 });
    txt(s.desc, cx, y + 490, { size: 26, align: 'center', col: '#fff', weight: 400 });
    // roster
    const ids = D.ROSTER[s.k]; ids.forEach((id, i) => { const col = i % 2, row = Math.floor(i / 2), bx = x + 50 + col * 360, by = y + 520 + row * 34 + (i === 10 ? 0 : 0); });
    ids.forEach((id, i) => { const col = i < 6 ? 0 : 1, row = i < 6 ? i : i - 6; const bx = x + 50 + col * 370, by = y + 525 + row * 36; txt(D.U[id].name, bx, by + 20, { size: 20, weight: 600 }); chip(bx + (col ? 180 : 185), by + 2, D.ROLES[D.U[id].role].name, ROLEC(D.U[id].role), 13); });
    if (hov && input.click) { input.click = false; A.sfx('click'); ui.pendingSide = s.k; S.screen = 'diff'; }
  }
  if (button(60, 30, 200, 64, '← Volver', { size: 28, c1: '#9a8ad0', c2: '#5a4a90', dark: '#2a1a50' })) S.screen = 'title';
}

/* ---------- HUD de juego ---------- */
function hud() {
  const phaseName = S.phase === 'select' ? 'Selección' : S.phase === 'prep' ? 'Preparación' : S.phase === 'wait' ? 'Esperando al rival…' : '¡Combate!';
  panel(18, 14, 300, 92, { r: 16 });
  txt(S.mp && (S.mp.mode === 'ext' || S.mp.mode === 'coop') ? (S.round > 10 ? 'DESEMPATE' : 'RONDA ' + S.round + ' / 10') : 'RONDA ' + S.round + (S.mp ? '' : ' / ' + D.MAX_ROUND), 36, 56, { size: 34, font: 'Baloo2', weight: 800, col: '#ffe94a', stroke: '#2a1450', sw: 6 });
  txt(phaseName, 36, 90, { size: 22, col: S.phase === 'combat' ? '#ff9a7a' : '#9bff7a', weight: 700 });
  if (S.mp && S.mp.mode === 'ext') txt('TÚ ' + S.mp.myPts + ' pts', 292, 90, { size: 26, font: 'Baloo2', weight: 800, align: 'right', col: '#9bff7a', stroke: '#052', sw: 5 });
  else for (let i = 0; i < S.maxLives; i++) { const hx = 292 - (S.maxLives - 1 - i) * 24 - 24; ctx.fillStyle = i < S.lives ? '#ff4a6a' : 'rgba(255,255,255,.18)'; txt('♥', hx, 90, { size: 30, col: i < S.lives ? '#ff4a6a' : 'rgba(255,255,255,.25)', stroke: '#300' }); }
  // pastillas de ronda
  for (let i = 0; i < (S.mp ? 0 : D.MAX_ROUND); i++) {
    const x = 700 + i * 52 + 20, y = 20, cur = i + 1 === S.round, done = i + 1 < S.round;
    ctx.save(); ctx.fillStyle = done ? '#5ed63a' : cur ? '#ffe94a' : 'rgba(255,255,255,.2)'; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y + 10, cur ? 17 : 13, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore();
    txt(String(i + 1), x, y + 16, { size: cur ? 19 : 15, weight: 700, align: 'center', col: done || cur ? '#1a3a10' : '#d8c8ff' });
  }
  // botones superiores
  if (button(1830, 16, 70, 64, A.isMuted() ? '×' : '♪', { size: 34, c1: '#9a8ad0', c2: '#5a4a90', dark: '#2a1a50' })) A.toggleMute();
  if (!S.mp && button(1750, 16, 70, 64, 'II', { size: 30, c1: '#9a8ad0', c2: '#5a4a90', dark: '#2a1a50' })) ui.paused = true;
  if (S.phase === 'combat' && button(1620, 16, 120, 64, '×' + S.speed, { size: 34, c1: '#ffb84a', c2: '#d9801a', dark: '#6a3a08' })) S.speed = S.speed % 3 + 1;

  // panel izquierdo: campo + sinergias
  panel(18, 120, 320, 440, { r: 18 });
  const bu = C.boardUnits().length; txt('Campo', 36, 158, { size: 24, weight: 700, col: '#d8c8ff' });
  txt(bu + ' / ' + S.cap, 300, 158, { size: 30, font: 'Baloo2', weight: 800, align: 'right', col: bu >= S.cap ? '#ffb84a' : '#9bff7a' });
  txt('Sinergias de rol', 36, 200, { size: 20, weight: 700, col: '#d8c8ff' });
  const cnt = {}; for (const u of C.boardUnits()) cnt[u.d.role] = (cnt[u.d.role] || 0) + 1;
  let y = 222; const roles = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]);
  if (!roles.length) para('Coloca unidades en el campo. Junta 2 o 3 del mismo rol para activar bonos.', 36, y + 16, 270, 16, '#b9a8d8');
  for (const r of roles) {
    if (y > 520) break; const n = cnt[r], tier = n >= 3 ? 2 : n >= 2 ? 1 : 0;
    chip(36, y, D.ROLES[r].name + '  ' + n, tier ? ROLEC(r) : 'rgba(120,100,160,.55)', 15);
    txt(tier ? C.SYN_TEXT[r][tier - 1] : 'necesita 2', 300, y + 17, { size: 15, align: 'right', col: tier ? '#9bff7a' : '#a090c0', weight: 600 }); y += 32;
  }
  // panel derecho: info de unidad
  const sel = S.selected && (S.units.includes(S.selected) || S.bench.includes(S.selected)) ? S.selected : null;
  if (sel) {
    unitCard(sel.id, 1580, 120, 322, 770, { star: sel.star, small: 1, mode: sel.act ? 'atk' : 'idle', vege: sel.vege });
    // estado en vivo
    const y2 = 120 + 770 - 70; txt('Vida ' + fmt(sel.hp) + ' / ' + fmt(sel.maxHp), 1598, y2, { size: 18, col: '#9bff7a', weight: 700 });
    if (sel.items && sel.items.length) sel.items.forEach((iid, k) => { G.Items.icon(ctx, iid, 1620 + k * 70, y2 - 62, 54, ui.t); });
    if (sel.d.ab && !sel.d.minion) txt('Energía ' + fmt(sel.mana) + ' / ' + sel.d.manaMax, 1598, y2 + 26, { size: 18, col: '#8fe8ff', weight: 700 });
  } else {
    panel(1580, 120, 322, 360, { r: 18 });
    txt('Cómo jugar', 1600, 160, { size: 26, weight: 700, col: '#ffe94a' });
    const tips = ['• Arrastra tus unidades a tu mitad del tablero.', '• Haz clic en una unidad para ver sus stats.', '• Clic derecho: liberar unidad.', '• Junta 3 iguales para subirlas de ★.', '• Arrastra items sobre tus unidades (Shift + clic los quita).', '• Pulsa START cuando estés listo.', '• La barra azul se llena al atacar y lanza la habilidad sola.'];
    let ty = 195; for (const t of tips) ty += para(t, 1600, ty, 285, 17, '#e8e0f8') + 8;
  }
  // banca
  panel(BENCH.x - 14, BENCH.y - 12, 10 * (BENCH.w + BENCH.gap) + 22, BENCH.h + 26, { r: 20, fill: 'rgba(24,12,44,.88)' });
  for (let i = 0; i < 10; i++) {
    const r = slotRect(i), hov = interactive() && inRect(r.x, r.y, r.w, r.h), u = S.bench[i];
    ctx.save(); ctx.fillStyle = hov ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.08)'; ctx.strokeStyle = u && S.selected === u ? '#ffe94a' : 'rgba(255,255,255,.25)'; ctx.lineWidth = u && S.selected === u ? 4 : 2;
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 14); ctx.fill(); ctx.stroke(); ctx.restore();
    if (u && !(ui.drag && ui.drag.u === u)) {
      ctx.save(); ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 14); ctx.clip();
      const pxs = 66 * (u.d.size > 1.3 ? .8 : u.d.size > 1.1 ? .92 : 1) * (u.id === 'wizard' || u.id === 'cone' ? .86 : 1);
      showModel(u.id, r.x + r.w / 2, r.y + r.h - 22, pxs, .3, 'idle');
      ctx.restore(); if (u.star > 1) R.stars(ctx, r.x + r.w / 2, r.y + 20, u.star, 18);
      txt(u.d.name.length > 13 ? u.d.name.slice(0, 12) + '…' : u.d.name, r.x + r.w / 2, r.y + r.h - 4, { size: 12, align: 'center', weight: 600, col: '#fff', stroke: '#1a0a30', sw: 4 });
    }
  }
  // zona de liberar
  const sh = ui.drag && inRect(SELL.x, SELL.y, SELL.w, SELL.h);
  ctx.save(); ctx.fillStyle = sh ? 'rgba(255,80,80,.7)' : 'rgba(255,80,80,.22)'; ctx.strokeStyle = '#ff8a8a'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.roundRect(SELL.x, SELL.y, SELL.w, SELL.h, 16); ctx.fill(); ctx.stroke(); ctx.restore();
  txt('LIBERAR', SELL.x + SELL.w / 2, SELL.y + 58, { size: 17, weight: 700, align: 'center' }); txt('(clic der.)', SELL.x + SELL.w / 2, SELL.y + 80, { size: 13, align: 'center', col: '#ffc0c0', weight: 400 });
  // START
  if (S.phase === 'prep') { if (button(1545, 940, 340, 100, S.mp ? '¡LISTO!' : '¡START!', { size: 62, wobble: 1, c1: '#ffd93a', c2: '#f0902a', dark: '#6a3a00' })) { if (S.mp) G.MP.ready(); else C.startCombat(); } }
  else if (S.phase === 'combat') { panel(1545, 940, 340, 100, { r: 24 }); txt(S.result ? (S.result === 'draw' ? 'Empate' : (S.result === 'win') !== !!(S.mp && S.mp.me === 1 && S.mp.mode !== 'coop') ? '¡Ganaste!' : 'Derrota') : 'Combatiendo…', 1715, 1003, { size: 36, font: 'Baloo2', weight: 800, align: 'center', col: '#ffb07a' }); }
  else { button(1545, 940, 340, 100, S.mp && S.phase === 'wait' ? 'Esperando…' : '¡START!', { size: S.mp && S.phase === 'wait' ? 40 : 62, disabled: true }); }
}

function toast() {
  if (S.msgT > 0 && S.msg) {
    const w = Math.min(1100, 40 + S.msg.length * 15), al = Math.min(1, S.msgT / .4);
    const ty = S.phase === 'select' && S.picksLeft > 0 ? 838 : 92; ctx.save(); ctx.globalAlpha = al; panel(960 - w / 2, ty, w, 52, { r: 26, fill: 'rgba(20,8,40,.92)', stroke: '#ffe94a' }); txt(S.msg, 960, ty + 36, { size: 24, weight: 600, align: 'center' }); ctx.restore();
  }
}
function banner() {
  if (S.bannerT > 0 && S.banner) {
    const k = S.bannerT, a = Math.min(1, k / .3, (1.6 - k) / .2 + .0), sc = 1 + (k > 1.3 ? (k - 1.3) * 2 : 0);
    ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.translate(960, 400); ctx.scale(sc, sc);
    txt(S.banner, 0, 0, { size: 150, font: 'Baloo2', weight: 800, align: 'center', col: '#fff', stroke: '#3a1a6a', sw: 24, shadow: 1 }); ctx.restore();
  }
}
function resultBanner() {
  if (S.phase === 'combat' && S.result) {
    let res = S.result; if (S.mp && S.mp.me === 1 && S.mp.mode !== 'coop' && res !== 'draw') res = res === 'win' ? 'lose' : 'win';
    const win = res === 'win', draw = res === 'draw', k = Math.min(1, S.endT / .3);
    ctx.save(); ctx.globalAlpha = k; ctx.translate(960, 420); ctx.scale(.7 + .3 * k, .7 + .3 * k);
    txt(draw ? 'EMPATE' : win ? '¡VICTORIA!' : 'DERROTA', 0, 0, { size: 190, font: 'Baloo2', weight: 800, align: 'center', col: draw ? '#d8c8ff' : win ? '#ffe94a' : '#ff6a6a', stroke: win ? '#6a3a00' : '#4a0010', sw: 30, shadow: 1 }); ctx.restore();
  }
}

/* ---------- pantalla de dificultad ---------- */
function diffScreen() {
  drawBG(.55);
  const side = ui.pendingSide, t = ui.t;
  txt('ELIGE LA DIFICULTAD', 960, 130, { size: 100, font: 'Baloo2', weight: 800, align: 'center', col: '#ffe94a', stroke: '#3a1a00', sw: 18 });
  txt(side === 'plant' ? 'Jugando con las PLANTAS' : 'Jugando con los ZOMBIS', 960, 190, { size: 34, align: 'center', col: '#fff', stroke: '#2a1450', sw: 8 });
  const opts = [
    { k: 'easy', c1: '#9aee48', c2: '#3fa30f', dark: '#1f5a10', n: 1, models: side === 'plant' ? ['sunflower', 'peashooter'] : ['zombie', 'newspaper'] },
    { k: 'normal', c1: '#ffd93a', c2: '#f0902a', dark: '#6a3a00', n: 2, models: side === 'plant' ? ['wallnut', 'snowpea'] : ['cone', 'wizard'] },
    { k: 'hard', c1: '#ff7a6a', c2: '#d02a1a', dark: '#5a0a08', n: 3, models: side === 'plant' ? ['chomper', 'cactus'] : ['football', 'zombot'] }
  ];
  const w = 520, gap = 40, x0 = 960 - (w * 3 + gap * 2) / 2;
  opts.forEach((o, i) => {
    const DF = D.DIFF[o.k], x = x0 + i * (w + gap), y = 235, h = 720, hov = inRect(x, y, w, h);
    const bob = Math.sin(t * 2.2 + i * 1.3) * 6;
    panel(x, y, w, h, { r: 34, fill: 'rgba(24,12,44,.86)', stroke: hov ? '#ffe94a' : o.c1, lw: hov ? 7 : 4 });
    o.models.forEach((id, k) => { const ux = x + 150 + k * 220, uy = y + 330 + bob; ctx.fillStyle = 'rgba(10,0,30,.35)'; ctx.beginPath(); ctx.ellipse(ux, uy, 66, 16, 0, 0, 7); ctx.fill(); showModel(id, ux, uy, 118 + o.n * 8, (k ? -.45 : .45) + Math.sin(t * 1.4 + k) * .25, hov ? 'atk' : 'idle'); });
    for (let k = 0; k < 3; k++) txt('★', x + w / 2 + (k - 1) * 56, y + 410 + bob * .5, { size: 56, align: 'center', col: k < o.n ? '#ffe14a' : 'rgba(255,255,255,.2)', stroke: '#3a2000', sw: 8 });
    const by = y + 450 + bob;
    if (button(x + 30, by, w - 60, 120, DF.name, { size: 66, wobble: 1, c1: o.c1, c2: o.c2, dark: o.dark })) { A.sfx('start'); A.music(true, side); C.newGame(side, o.k); ui.drag = null; ui.dragItem = null; S.selected = null; FX.reset(); }
    for (let k = 0; k < 7; k++) { const ph = (t * .6 + k * .37 + i * .2) % 1, sx = x + 60 + (k * 79) % (w - 120), sy = by + 20 - ph * 70; ctx.save(); ctx.globalAlpha = Math.sin(ph * Math.PI) * (hov ? .95 : .6); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx, sy, 4 + (k % 3) * 2, 0, 7); ctx.fill(); ctx.restore(); }
    DF.desc.forEach((l, k) => txt(l, x + w / 2, y + 616 + k * 30, { size: 22, align: 'center', col: k === 0 ? '#ffe9a8' : '#e8e0f8', weight: k === 0 ? 600 : 400 }));
  });
  if (button(60, 30, 200, 64, '← Volver', { size: 28, c1: '#9a8ad0', c2: '#5a4a90', dark: '#2a1a50' })) S.screen = 'side';
}

/* ---------- panel de items (esquina inferior izquierda) ---------- */
function itemsPanel() {
  const n = S.items.length, m = S.boosts.length;
  panel(14, 586, 98, 52 + (n + m) * 72 + 6, { r: 16, fill: 'rgba(24,12,44,.85)' });
  txt('ITEMS', 63, 618, { size: 20, weight: 700, align: 'center', col: '#ffe94a' });
  let tip = null;
  S.items.forEach((id, i) => {
    if (ui.dragItem && ui.dragItem.idx === i) { ctx.save(); ctx.globalAlpha = .35; G.Items.icon(ctx, id, 57, 667 + i * 72, 62, ui.t); ctx.restore(); return; }
    const r = itemRect(i), hov = !blocked && inRect(r.x, r.y, r.w, r.h);
    G.Items.icon(ctx, id, r.x + 31, r.y + 31 - (hov ? 3 : 0), 62, ui.t);
    if (hov) tip = { id, y: r.y };
  });
  S.boosts.forEach((id, k) => {
    const i = n + k, r = itemRect(i), hov = !blocked && inRect(r.x, r.y, r.w, r.h);
    ctx.save(); ctx.globalAlpha = .85; G.Items.icon(ctx, id, r.x + 31, r.y + 31, 62, ui.t); ctx.restore();
    ctx.save(); ctx.fillStyle = '#ffe14a'; ctx.strokeStyle = '#6a3a00'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(r.x - 4, r.y + 44, 70, 20, 8); ctx.fill(); ctx.stroke(); ctx.restore();
    txt('PRÓXIMA', r.x + 31, r.y + 59, { size: 13, weight: 700, align: 'center', col: '#4a2a00' });
    if (hov) tip = { id, y: r.y, boost: true };
  });
  if (tip && !ui.dragItem) {
    const it = D.ITEMS[tip.id], R_ = D.RAR[it.rar], y = Math.min(tip.y - 10, 1080 - 230);
    panel(122, y, 380, 200, { r: 16, fill: 'rgba(24,12,44,.96)', stroke: R_.col, lw: 3 });
    G.Items.icon(ctx, tip.id, 170, y + 52, 64, ui.t);
    txt(it.name, 214, y + 44, { size: 22, weight: 700 }); chip(214, y + 54, R_.name, R_.col, 14);
    para(it.desc, 140, y + 120, 345, 16, '#e8e0f8');
    if (tip.boost) txt('Se activa en tu próxima selección', 140, y + 186, { size: 14, col: '#ffe14a', weight: 600 });
    else if (!it.sel) txt('Arrástralo sobre una unidad', 140, y + 186, { size: 14, col: '#9bff7a', weight: 600 });
  }
}

/* ---------- selección de unidades (3 cartas) ---------- */
function miniCard(id, x, y, w, h, hov) {
  const d = D.U[id];
  panel(x, y, w, h, { fill: 'rgba(30,14,54,.94)', stroke: hov ? '#ffe14a' : '#b45cff', lw: hov ? 5 : 3 });
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 8, y + 8, w - 16, h * .62, 12); ctx.clip();
  const g = ctx.createLinearGradient(0, y, 0, y + h * .62); g.addColorStop(0, '#9a6ad0'); g.addColorStop(1, '#5a3a90'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  showModel(id, x + w / 2, y + h * .62 - 14, 74 * (d.size > 1.3 ? .8 : 1), Math.sin(ui.t * .9 + x) * .6, hov ? 'abil' : 'idle', true);
  ctx.restore();
  R.stars(ctx, x + w / 2, y + 36, 2, 22);
  txt(d.name, x + w / 2, y + h * .62 + 34, { size: 22, weight: 700, align: 'center' });
  const cw = ctx.measureText ? 0 : 0; chip(x + 14, y + h * .62 + 46, D.ROLES[d.role].name, ROLEC(d.role), 14);
}
function selectOverlay() {
  if (!(S.phase === 'select' && S.picksLeft > 0)) { blocked = false; return; }
  blocked = true;
  ctx.fillStyle = 'rgba(10,4,24,.62)'; ctx.fillRect(0, 0, W, H);
  if (S.vegePick) {
    txt('SEMILLA VEGE-ZOMBI', 960, 120, { size: 84, font: 'Baloo2', weight: 800, align: 'center', col: '#d9a0ff', stroke: '#2a0a4a', sw: 16 });
    txt('Elige una planta ★★ que combatirá como Vege-Zombi', 960, 175, { size: 28, align: 'center', col: '#fff', stroke: '#2a1450', sw: 6 });
    const ids = D.ROSTER.plant, cw = 270, ch = 330, gx = 20;
    ids.forEach((id, i) => {
      const row = i < 6 ? 0 : 1, col = i < 6 ? i : i - 6, n = row ? ids.length - 6 : 6, x0 = 960 - (n * cw + (n - 1) * gx) / 2, x = x0 + col * (cw + gx), y = 215 + row * (ch + 24), hov = inRect(x, y, cw, ch);
      miniCard(id, x, y - (hov ? 8 : 0), cw, ch, hov);
      if (hov && input.click) { input.click = false; C.pickVege(id); }
    });
    blocked = false; return;
  }
  txt('ELIGE UNA UNIDAD', 960, 150, { size: 92, font: 'Baloo2', weight: 800, align: 'center', col: '#ffe94a', stroke: '#3a1a00', sw: 16 });
  txt('Elección ' + (S.pickTotal - S.picksLeft + 1) + ' de ' + S.pickTotal + '   ·   Pulsa 1, 2 o 3', 960, 205, { size: 28, align: 'center', col: '#fff', stroke: '#2a1450', sw: 6 });
  const cw = 380, ch = 590, gap = 50, x0 = 960 - (cw * 3 + gap * 2) / 2;
  for (let i = 0; i < 3; i++) {
    const o = S.offers[i], x = x0 + i * (cw + gap), hov = inRect(x, 240, cw, ch);
    const y = 240 - (hov ? 14 : 0);
    unitCard(o.id, x, y, cw, ch, { hot: hov, mode: hov ? 'abil' : 'idle', star: o.star, items: o.items });
    txt(String(i + 1), x + 30, y + 52, { size: 44, font: 'Baloo2', weight: 800, col: '#ffe94a', stroke: '#2a1450', sw: 8 });
    if (hov && input.click) { input.click = false; C.pickOffer(i); S.offerT = S.time; }
  }
  if (S.selBoost.rerolls > 0) {
    blocked = false;
    if (button(960 - 190, 900, 380, 84, 'REROLL  (' + S.selBoost.rerolls + ')', { size: 40, wobble: 1, c1: '#c58bff', c2: '#7a3ad0', dark: '#2a0a5a' })) C.reroll();
    blocked = true;
  }
  blocked = false;
}

/* ---------- tienda de Dave (día: plantas · noche: zombis) ---------- */
function buildShopBG(night) {
  const cv2 = document.createElement('canvas'); cv2.width = W; cv2.height = H; const c = cv2.getContext('2d');
  let g = c.createLinearGradient(0, 0, 0, H);
  if (night) { g.addColorStop(0, '#040824'); g.addColorStop(.6, '#142a6a'); g.addColorStop(1, '#0c1c40'); } else { g.addColorStop(0, '#4aa8ff'); g.addColorStop(.7, '#bfe8ff'); g.addColorStop(1, '#d8f4ff'); }
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (night) { // luna
    c.fillStyle = 'rgba(255,250,210,.16)'; c.beginPath(); c.arc(1740, 150, 140, 0, 7); c.fill();
    c.fillStyle = '#f6f0d0'; c.beginPath(); c.arc(1740, 150, 78, 0, 7); c.fill();
    c.fillStyle = 'rgba(190,180,140,.5)'; for (const [x, y, r] of [[1715, 130, 16], [1765, 175, 12], [1760, 120, 9]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  } else { // sol y nubes
    const gg = c.createRadialGradient(1740, 150, 20, 1740, 150, 220); gg.addColorStop(0, 'rgba(255,240,150,.9)'); gg.addColorStop(1, 'rgba(255,240,150,0)'); c.fillStyle = gg; c.fillRect(1400, 0, 520, 420);
    c.fillStyle = '#fff6c8'; c.beginPath(); c.arc(1740, 150, 72, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.9)'; for (const [x, y, s] of [[1180, 90, 1], [1500, 300, .8], [300, 70, .7]]) for (const [dx, dy, r] of [[0, 0, 46], [50, 10, 38], [-50, 14, 34], [20, -20, 36]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, 7); c.fill(); }
  }
  // árbol
  c.fillStyle = night ? '#1a1a38' : '#7a5230'; c.beginPath(); c.moveTo(80, 520); c.bezierCurveTo(110, 360, 150, 220, 130, 60); c.lineTo(340, 40); c.bezierCurveTo(300, 200, 330, 380, 420, 520); c.closePath(); c.fill();
  for (let i = 0; i < 26; i++) { const x = 20 + (i * 97) % 520, y = (i * 53) % 250 - 40, r = 70 + (i * 31) % 60; c.fillStyle = night ? (i % 2 ? '#0c2a4a' : '#0a2040') : (i % 2 ? '#3f9a2a' : '#4fb534'); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  // valla (detrás de Dave)
  for (let i = 0; i < 9; i++) {
    const x = i * 70, top = 330 + (i % 3) * 8; const gp = c.createLinearGradient(x, 0, x + 70, 0);
    if (night) { gp.addColorStop(0, '#34509a'); gp.addColorStop(1, '#1c2c66'); } else { gp.addColorStop(0, '#c89a64'); gp.addColorStop(1, '#9a6e3e'); }
    c.fillStyle = gp; c.strokeStyle = night ? '#0a1440' : '#5a3a1a'; c.lineWidth = 4; c.beginPath(); c.moveTo(x + 2, H); c.lineTo(x + 2, top + 24); c.lineTo(x + 35, top - 10); c.lineTo(x + 68, top + 24); c.lineTo(x + 68, H); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 2; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(x + 12 + k * 14, top + 60); c.lineTo(x + 12 + k * 14, H); c.stroke(); }
  }
  // suelo
  g = c.createLinearGradient(0, 900, 0, H); if (night) { g.addColorStop(0, '#12304a'); g.addColorStop(1, '#081a2a'); } else { g.addColorStop(0, '#58b832'); g.addColorStop(1, '#3a8a22'); }
  c.fillStyle = g; c.fillRect(0, 900, W, H - 900);
  // coche: carrocería y maletero abierto
  const body = night ? '#1c6a58' : '#2f9a78', bodyD = night ? '#0e3a30' : '#1c6a52';
  c.fillStyle = bodyD; c.beginPath(); c.moveTo(690, 70); c.lineTo(1500, 70); c.lineTo(1580, 250); c.lineTo(610, 250); c.closePath(); c.fill(); c.strokeStyle = '#0a2a22'; c.lineWidth = 6; c.stroke();
  c.fillStyle = night ? '#0a1a2a' : '#2a5a6a'; c.beginPath(); c.moveTo(740, 110); c.lineTo(1450, 110); c.lineTo(1510, 232); c.lineTo(680, 232); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.moveTo(760, 118); c.lineTo(1000, 118); c.lineTo(960, 228); c.lineTo(700, 228); c.closePath(); c.fill();
  c.fillStyle = body; c.strokeStyle = '#0a2a22'; c.lineWidth = 6; c.beginPath(); c.roundRect(600, 230, 990, 640, 40); c.fill(); c.stroke();
  c.fillStyle = '#23232c'; c.beginPath(); c.roundRect(690, 256, 810, 540, 20); c.fill();
  // fondo de madera de las estanterías
  const wg = c.createLinearGradient(0, 270, 0, 790); wg.addColorStop(0, '#a87438'); wg.addColorStop(1, '#8a5a28'); c.fillStyle = wg; c.beginPath(); c.roundRect(704, 270, 782, 512, 10); c.fill();
  c.strokeStyle = 'rgba(60,30,10,.35)'; c.lineWidth = 3; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(704, 270 + k * 86); c.lineTo(1486, 270 + k * 86); c.stroke(); }
  for (const py of [484, 724]) { c.fillStyle = '#c28a48'; c.strokeStyle = '#4a2a10'; c.lineWidth = 4; c.beginPath(); c.roundRect(696, py, 798, 28, 6); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(702, py + 3, 786, 5); }
  // parachoques y luces
  c.fillStyle = '#2a3238'; c.strokeStyle = '#0a1214'; c.lineWidth = 5; c.beginPath(); c.roundRect(610, 800, 970, 100, 30); c.fill(); c.stroke();
  for (const x of [618, 1470]) { c.fillStyle = '#d82a2a'; c.strokeStyle = '#5a0a0a'; c.beginPath(); c.roundRect(x, 806, 104, 76, 20); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.roundRect(x + 10, 812, 84, 20, 10); c.fill(); }
  c.fillStyle = '#e8e8e8'; c.beginPath(); c.roundRect(1020, 828, 150, 46, 8); c.fill(); c.strokeStyle = '#333'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#223'; c.font = '700 26px Baloo2, sans-serif'; c.textAlign = 'center'; c.fillText('DAVE-01', 1095, 864);
  // ruedas
  for (const x of [760, 1440]) { c.fillStyle = '#14141a'; c.beginPath(); c.arc(x, 1020, 130, 0, 7); c.fill(); c.fillStyle = '#7a7a88'; c.beginPath(); c.arc(x, 1020, 54, 0, 7); c.fill(); }
  // sombra del coche + oscurecer de noche
  if (night) { c.fillStyle = 'rgba(0,10,40,.28)'; c.fillRect(0, 0, W, H); }
  return cv2;
}
const DAVE_LINES = {
  plant: ['¡WABBY WABBO! Elige 2, vecino.', '¡Abono fresco, directo del maletero!', 'Mi olla dice que lleves el brillante...', '¡Ocho cosas, dos manos, cero dudas!'],
  zombie: ['¡Shhh! Herramientas y frascos... de noche.', 'Tengo cosas MUY sospechosas aquí.', 'Dos para ti. ¡Los frascos burbujean solos!', '¡WABBY WABBO! ...pero en silencio.']
};
function shopScreen() {
  const night = S.side === 'zombie', t = ui.t, sh = S.shop; if (!sh) { S.screen = 'game'; return; }
  const key = night ? 'n' : 'd'; if (!ui.shopBG[key]) ui.shopBG[key] = buildShopBG(night);
  ctx.drawImage(ui.shopBG[key], 0, 0);
  if (!sh.line) sh.line = D.ITEMS ? DAVE_LINES[S.side][Math.floor(Math.random() * 4)] : '';
  if (night) { // estrellas y luciérnagas
    for (let i = 0; i < 60; i++) { const x = (i * 331) % 1920, y = (i * 173) % 420; ctx.fillStyle = `rgba(255,255,230,${.25 + .5 * Math.abs(Math.sin(t * 1.5 + i))})`; ctx.fillRect(x, y, 3, 3); }
    for (let i = 0; i < 10; i++) { const x = 100 + (i * 197 + Math.sin(t * .6 + i) * 60) % 1700, y = 560 + (i * 73) % 340 + Math.cos(t * .8 + i * 2) * 30; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .4 + .4 * Math.sin(t * 3 + i); ctx.drawImage(E.glowSprite('#c8ff6a'), x - 20, y - 20, 40, 40); ctx.restore(); }
  }
  // Dave
  ctx.save(); if (night) ctx.filter = 'brightness(.72) saturate(.85) hue-rotate(-10deg)';
  R.drawModel(ctx, 'dave', 300, 1150, 470, .5, { t, ph: 0, mv: 0, at: -1, ab: -1, seed: 1 });
  ctx.restore();
  // bocadillo
  const bl = wrap(sh.line, 300, 25, 600), bh = 36 + bl.length * 32;
  panel(340, 122, 340, bh, { r: 26, fill: 'rgba(255,255,255,.96)', stroke: '#3a2a10', lw: 4 });
  ctx.fillStyle = 'rgba(255,255,255,.96)'; ctx.strokeStyle = '#3a2a10'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(400, 122 + bh - 2); ctx.lineTo(372, 122 + bh + 62); ctx.lineTo(450, 122 + bh - 2); ctx.closePath(); ctx.fill();
  bl.forEach((l, i) => txt(l, 360, 160 + i * 32, { size: 25, weight: 600, col: '#3a2a10' }));
  // cartel de madera
  ctx.save(); const sx = 700, sy = 8, sw = 920, shh = 140;
  ctx.strokeStyle = '#4a3a2a'; ctx.lineWidth = 8; for (const x of [sx + 90, sx + sw - 90]) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, sy + 16); ctx.stroke(); }
  const wg = ctx.createLinearGradient(0, sy, 0, sy + shh); wg.addColorStop(0, '#b8844a'); wg.addColorStop(1, '#8a5a2a'); ctx.fillStyle = wg; ctx.strokeStyle = '#3a2210'; ctx.lineWidth = 7;
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.roundRect(sx, sy, sw, shh, 14); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.stroke();
  ctx.strokeStyle = 'rgba(50,25,8,.35)'; ctx.lineWidth = 3; for (const y of [sy + 46, sy + 92]) { ctx.beginPath(); ctx.moveTo(sx + 8, y); ctx.lineTo(sx + sw - 8, y); ctx.stroke(); }
  ctx.restore();
  txt(night ? 'TIENDA NOCTURNA DE DAVE' : 'TIENDA DE CRAZY DAVE', sx + sw / 2, sy + 66, { size: 62, font: 'Baloo2', weight: 800, align: 'center', col: '#f4e66a', stroke: '#3a2210', sw: 10 });
  txt(night ? 'HERRAMIENTAS Y FRASCOS DE LABORATORIO' : 'ABONOS Y MACETAS DE PRIMERA', sx + sw / 2, sy + 118, { size: 40, font: 'Baloo2', weight: 800, align: 'center', col: '#ffe14a', stroke: '#3a2210', sw: 8 });
  panel(24, 24, 340, 80, { r: 16 }); txt('¡RONDA ' + S.round + ' SUPERADA!', 44, 62, { size: 28, font: 'Baloo2', weight: 800, col: '#9bff7a' }); txt('Elige 2 objetos (' + sh.picked.length + '/2)', 44, 92, { size: 22, col: '#ffe9a8', weight: 600 });
  // objetos en los estantes
  let hovId = null;
  sh.offers.forEach((id, i) => {
    const row = i < 4 ? 0 : 1, col = i % 4, x = 800 + col * 196, iy = row ? 610 : 370, rect = [x - 92, iy - 88, 184, 190];
    const hov = inRect(rect[0], rect[1], rect[2], rect[3]), sel = sh.picked.includes(id), it = D.ITEMS[id], R_ = D.RAR[it.rar];
    if (hov) hovId = id;
    const off = (hov ? -8 : 0) + Math.sin(t * 2 + i) * (sel ? 4 : 0);
    if (sel) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .55 + .2 * Math.sin(t * 6); ctx.fillStyle = '#ffe14a'; ctx.beginPath(); ctx.roundRect(x - 84, iy + off - 84, 168, 168, 30); ctx.fill(); ctx.restore(); }
    G.Items.icon(ctx, id, x, iy + off, 128, t);
    ctx.save(); ctx.fillStyle = '#ffe34a'; ctx.strokeStyle = '#6a4a00'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x - 78, iy + 74, 156, 30, 6); ctx.fill(); ctx.stroke(); ctx.restore();
    txt(R_.name.toUpperCase(), x, iy + 96, { size: 17, weight: 700, align: 'center', col: it.rar === 0 ? '#1f6a12' : it.rar === 1 ? '#14478a' : it.rar === 2 ? '#6a1ab0' : '#b02a0a' });
    if (it.sel) { ctx.save(); ctx.fillStyle = '#ffe14a'; ctx.strokeStyle = '#6a3a00'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x - 52, iy - 106, 104, 22, 10); ctx.fill(); ctx.stroke(); ctx.restore(); txt('PRÓX. SELECCIÓN', x, iy - 90, { size: 12, weight: 700, align: 'center', col: '#4a2a00' }); }
    if (sel) { ctx.save(); ctx.fillStyle = '#3ad03a'; ctx.strokeStyle = '#0a4a0a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x + 62, iy + off - 60, 22, 0, 7); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + 51, iy + off - 59); ctx.lineTo(x + 59, iy + off - 51); ctx.lineTo(x + 74, iy + off - 70); ctx.stroke(); ctx.restore(); }
    if (hov && input.click) { input.click = false; C.toggleShop(id); }
  });
  // ficha del objeto
  const showId = hovId || sh.picked[sh.picked.length - 1] || null;
  panel(1560, 250, 340, 540, { r: 20, fill: 'rgba(24,12,44,.9)', stroke: showId ? D.RAR[D.ITEMS[showId].rar].col : 'rgba(255,255,255,.3)', lw: 4 });
  if (showId) {
    const it = D.ITEMS[showId], R_ = D.RAR[it.rar];
    G.Items.icon(ctx, showId, 1730, 340, 130, t);
    txt(it.name, 1730, 450, { size: 28, weight: 700, align: 'center' });
    const cw = 0; chip(1730 - 60, 466, R_.name, R_.col, 18);
    para(it.desc, 1584, 536, 295, 21, '#e8e0f8', 27);
    if (it.sel) txt('Se activa en tu próxima selección', 1730, 750, { size: 16, align: 'center', col: '#ffe14a', weight: 600 });
    else txt('Se equipa arrastrándolo a una unidad', 1730, 750, { size: 16, align: 'center', col: '#9bff7a', weight: 600 });
  } else para('Pasa el cursor sobre un objeto para ver sus efectos. Elige 2 de los 8.', 1584, 330, 295, 22, '#d8c8ff', 28);
  // confirmar
  if (sh.picked.length === 2) { if (button(740, 920, 440, 110, '¡LLEVAR!', { size: 60, wobble: 1, c1: '#ffd93a', c2: '#f0902a', dark: '#6a3a00' })) C.confirmShop(); }
  else button(740, 920, 440, 110, 'Elige 2 (' + sh.picked.length + '/2)', { size: 40, disabled: true });
}

function pauseOverlay() {
  if (!ui.paused) return;
  blocked = true; ctx.fillStyle = 'rgba(10,4,24,.7)'; ctx.fillRect(0, 0, W, H);
  txt('PAUSA', 960, 300, { size: 130, font: 'Baloo2', weight: 800, align: 'center', col: '#ffe94a', stroke: '#3a1a00', sw: 20 });
  blocked = false;
  if (button(710, 380, 500, 100, 'Continuar', { size: 46 })) ui.paused = false;
  if (button(710, 510, 500, 100, 'Menú principal', { size: 42, c1: '#ff7a5a', c2: '#d03a2a', dark: '#5a1008' })) { ui.paused = false; S.screen = 'title'; A.music(false); }
  txt('Sonido: ' + (A.isMuted() ? 'apagado' : 'encendido') + '  (tecla M)', 960, 680, { size: 26, align: 'center', col: '#d8c8ff', weight: 400 });
}

function endScreen(win) {
  drawBG(.6);
  if (win) {
    txt('¡VICTORIA TOTAL!', 960, 280, { size: 150, font: 'Baloo2', weight: 800, align: 'center', col: '#ffe94a', stroke: '#6a3a00', sw: 24, shadow: 1 });
    txt('Superaste las 10 rondas con ' + (S.side === 'plant' ? 'las Plantas' : 'los Zombis') + '.', 960, 380, { size: 44, align: 'center', stroke: '#2a1450', sw: 8 });
    if (Math.random() < .25) FX.confetti(rndW(), rndH());
  } else {
    txt('FIN DEL JUEGO', 960, 280, { size: 150, font: 'Baloo2', weight: 800, align: 'center', col: '#ff6a6a', stroke: '#4a0010', sw: 24, shadow: 1 });
    txt('Llegaste a la ronda ' + S.round + ' de ' + D.MAX_ROUND + '.', 960, 380, { size: 44, align: 'center', stroke: '#2a1450', sw: 8 });
  }
  txt('Enemigos derrotados: ' + S.stats.kills, 960, 450, { size: 32, align: 'center', col: '#d8c8ff', weight: 400 });
  const ids = D.ROSTER[S.side]; ids.slice(0, 5).forEach((id, i) => showModel(id, 540 + i * 210, 700, 120, Math.sin(ui.t + i) * .5, win ? 'walk' : 'idle'));
  if (button(560, 800, 380, 100, 'Reintentar', { size: 44 })) { A.music(true, S.side); C.newGame(S.side); FX.reset(); }
  if (button(980, 800, 380, 100, 'Menú', { size: 44, c1: '#ff7a5a', c2: '#d03a2a', dark: '#5a1008' })) { S.screen = 'title'; A.music(false); }
  FX.update(.016); ctx.save(); FX.drawTop(ctx); ctx.restore();
}
const rndW = () => Math.random() * W, rndH = () => Math.random() * 300;

function gameScreen(dt) {
  const hover = ui.drag ? (() => { const w = C.unproj(input.x, input.y); return C.hexAt(w.x, w.y); })() : null;
  ctx.save();
  if (FX.shakeA > .3) ctx.translate((Math.random() - .5) * FX.shakeA, (Math.random() - .5) * FX.shakeA);
  ctx.drawImage(R.bgFor(S.side), 0, 0);
  R.drawHexes(ctx, (!!ui.drag || !!ui.dragItem) && interactive() && !ui.dragItem, hover);
  FX.drawGround(ctx);
  const list = R.drawUnits(ctx, dt, ui.drag ? ui.drag.u : null);
  FX.drawTop(ctx);
  if (S.mp && S.mp.mode !== 'coop') drawFog();
  if (S.mp && S.mp.mode === 'coop') for (const g of S.units) if (g.partner && !g.dead) { const q = C.proj(g.x, g.y, 0); ctx.save(); ctx.strokeStyle = '#6ad0ff'; ctx.lineWidth = 4; ctx.shadowColor = '#6ad0ff'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.ellipse(q[0], q[1], 44 * q[2] * g.d.size, 15 * q[2] * g.d.size, 0, 0, 6.283); ctx.stroke(); ctx.restore(); }
  if (!(S.phase === 'select' && S.picksLeft > 0)) R.drawBars(ctx, list);
  if (ui.dragItem) { const tu = unitAtMouse(0); if (tu) { const q = C.proj(tu.x, tu.y, 0); ctx.save(); ctx.strokeStyle = '#ffe14a'; ctx.lineWidth = 5; ctx.shadowColor = '#ffe14a'; ctx.shadowBlur = 16; ctx.beginPath(); ctx.ellipse(q[0], q[1], 46 * q[2] * tu.d.size, 16 * q[2] * tu.d.size, 0, 0, 6.283); ctx.stroke(); ctx.restore(); } }
  // unidad arrastrada
  if (ui.drag) {
    const d = ui.drag; if (Math.hypot(input.x - d.sx, input.y - d.sy) > 6) d.moved = true;
    if (d.moved) { const w = C.unproj(input.x, input.y); const sc = Math.max(.8, C.proj(w.x, w.y, 0)[2]); R.drawUnitAt(ctx, d.u, input.x, input.y + 40, 96 * sc * d.u.d.size, { yaw: .3, pose: { t: ui.t, ph: 0, mv: 0, at: -1, ab: -1, seed: 1, mana: 0 } }); }
  }
  ctx.restore();
  hud(); itemsPanel(); banner(); resultBanner(); selectOverlay(); pauseOverlay(); toast();
  if (ui.dragItem) { ctx.save(); ctx.globalAlpha = .92; G.Items.icon(ctx, ui.dragItem.id, input.x, input.y, 70, ui.t); ctx.restore(); }
}
let fogTex = null;
function drawFog() {
  const a = ui.fogA == null ? 1 : ui.fogA; if (a <= .01) return;
  if (!fogTex) {
    fogTex = document.createElement('canvas'); fogTex.width = W * 2; fogTex.height = 700; const g = fogTex.getContext('2d'); let sd = 7; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    g.fillStyle = '#b8b0d0'; g.fillRect(0, 0, W * 2, 700);
    for (let i = 0; i < 150; i++) { const x = rr() * W * 2, y = rr() * 700, r = 90 + rr() * 140, gr = g.createRadialGradient(x, y, 0, x, y, r); const l = 190 + rr() * 60 | 0; gr.addColorStop(0, `rgba(${l},${l - 6},${l + 14},.85)`); gr.addColorStop(1, `rgba(${l},${l - 6},${l + 14},0)`); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  }
  const cy = C.proj(C.BW_ / 2, C.BH_ / 2, 0)[1] + 12, h = Math.min(700, cy + 20), off = (ui.t * 18) % W;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, cy); ctx.clip(); ctx.globalAlpha = Math.min(1, a) * .97;
  ctx.drawImage(fogTex, off, 0, W, 700, 0, cy - 700, W, 700);
  ctx.globalAlpha = Math.min(1, a) * .55; ctx.drawImage(fogTex, W - off * .6, 120, W, 580, 0, cy - 700 + 100, W, 600);
  ctx.restore();
  // borde inferior difuso
  ctx.save(); ctx.globalAlpha = Math.min(1, a); const gr = ctx.createLinearGradient(0, cy - 10, 0, cy + 90); gr.addColorStop(0, 'rgba(200,190,225,.95)'); gr.addColorStop(1, 'rgba(200,190,225,0)'); ctx.fillStyle = gr; ctx.fillRect(0, cy - 10, W, 100); ctx.restore();
  if (S.phase !== 'combat') { ctx.save(); ctx.globalAlpha = a; txt('¿Qué prepara tu rival…?', 960, cy - 120 + Math.sin(ui.t * 1.5) * 6, { size: 56, font: 'Baloo2', weight: 800, align: 'center', col: '#fff', stroke: '#4a3a7a', sw: 12, shadow: 1 }); ctx.restore(); }
}
function mpTimer() {
  const mp = S.mp; if (!mp) return;
  const tl = G.MP.timeLeft(), shopRound = S.screen === 'shop' || mp.shop;
  const live = S.phase === 'select' || S.phase === 'prep' || S.screen === 'shop';
  panel(830, 14, 260, 84, { r: 18, stroke: live && tl <= 10 ? '#ff6a6a' : '#6ad0ff' });
  if (live) { txt(String(Math.floor(tl / 60)) + ':' + String(tl % 60).padStart(2, '0'), 960, 70, { size: 58, font: 'Baloo2', weight: 800, align: 'center', col: tl <= 10 ? '#ff6a6a' : '#fff', stroke: '#1a0a30', sw: 8 }); }
  else txt(S.phase === 'combat' ? '¡Combate!' : 'Esperando…', 960, 68, { size: 38, font: 'Baloo2', weight: 800, align: 'center', col: '#ffb07a', stroke: '#1a0a30', sw: 7 });
  panel(1110, 14, 270, 84, { r: 18 });
  if (mp.mode === 'coop') {
    txt('COMPAÑERO', 1128, 48, { size: 22, weight: 700, col: '#6ad0ff' });
    txt(S.phase === 'combat' ? '¡Juntos!' : mp.allyReady || S.phase === 'wait' ? '✔ Listo' : 'Colocando…', 1128, 86, { size: 32, font: 'Baloo2', weight: 800, col: mp.allyReady || S.phase === 'wait' ? '#9bff7a' : '#ffe94a', stroke: '#1a0a30', sw: 6 });
    return;
  }
  txt('RIVAL', 1128, 48, { size: 22, weight: 700, col: '#d8c8ff' });
  if (mp.mode === 'ext') txt(mp.oppPts + ' pts', 1128, 88, { size: 36, font: 'Baloo2', weight: 800, col: '#ff9a7a', stroke: '#300', sw: 6 });
  else for (let i = 0; i < S.maxLives; i++) txt('♥', 1128 + i * 36, 86, { size: 34, col: i < mp.oppLives ? '#ff4a6a' : 'rgba(255,255,255,.25)', stroke: '#300' });
  txt(mp.oppSide === 'plant' ? 'Plantas' : 'Zombis', 1360, 48, { size: 20, align: 'right', col: mp.oppSide === 'plant' ? '#9bff7a' : '#c898ff', weight: 700 });
}
/* ---------- pantallas online ---------- */
function field(x, y, w, h, val, focus, ph) {
  const hov = inRect(x, y, w, h); if (hov && input.click) { input.click = false; return true; }
  ctx.save(); ctx.fillStyle = 'rgba(10,4,30,.85)'; ctx.strokeStyle = focus ? '#ffe94a' : 'rgba(255,255,255,.4)'; ctx.lineWidth = focus ? 5 : 3; ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); ctx.stroke(); ctx.restore();
  const cur = focus && Math.floor(ui.t * 2) % 2 ? '|' : ''; blocked = false;
  if (val || focus) txt(val + cur, x + 20, y + h * .68, { size: h * .55, font: 'Baloo2', weight: 800, col: '#fff' }); else txt(ph, x + 20, y + h * .66, { size: h * .4, col: 'rgba(255,255,255,.4)', weight: 400 });
  return false;
}
function onlineScreen() {
  drawBG(.6); const MP = G.MP, inp = MP.input;
  txt('JUGAR ONLINE', 960, 130, { size: 100, font: 'Baloo2', weight: 800, align: 'center', col: '#6ad0ff', stroke: '#0a2a5a', sw: 18 });
  if (button(60, 30, 200, 64, '← Volver', { size: 28, c1: '#9a8ad0', c2: '#5a4a90', dark: '#2a1a50' })) { MP.cancel(); S.screen = 'title'; return; }
  if (MP.status !== 'waiting') {
    for (const [k, x, nm] of [['normal', 280, 'NORMAL'], ['ext', 760, 'EXTENDIDO'], ['coop', 1240, 'CO-OP']]) {
      const on = MP.mode === k;
      if (button(x - 20, 170, 420, 64, nm, { size: 38, c1: on ? '#ffd93a' : '#8a7ab8', c2: on ? '#f0902a' : '#4a3a78', dark: on ? '#6a3a00' : '#1a0a40', wobble: on ? 1 : 0 })) MP.mode = k;
    }
    txt(MP.mode === 'normal' ? 'NORMAL: 3 vidas cada uno; pierdes una vida al perder una ronda.' : MP.mode === 'ext' ? 'EXTENDIDO: 10 rondas, 3 tiendas. 1 punto por ronda ganada (la 10 vale 3). Gana quien tenga más puntos.' : 'CO-OP: los dos juegan juntos en el mismo patio contra la IA. 5 vidas compartidas, 10 rondas, 2 elecciones cada uno.', 960, 805, { size: 26, align: 'center', col: '#ffe94a', stroke: '#2a1450', sw: 6, weight: 600 });
  }
  if (MP.status === 'waiting') {
    panel(460, 260, 1000, 560, { r: 34, fill: 'rgba(24,12,44,.9)', stroke: '#6ad0ff', lw: 5 });
    if (MP.code) { txt('Código de sala', 960, 360, { size: 40, align: 'center', col: '#d8c8ff' }); txt(MP.code, 960, 520, { size: 190, font: 'Baloo2', weight: 800, align: 'center', col: '#ffe94a', stroke: '#3a1a00', sw: 18 }); txt('Pásale este código a tu amigo', 960, 600, { size: 32, align: 'center', col: '#fff', weight: 400 }); }
    txt(MP.info || 'Esperando…', 960, MP.code ? 690 : 480, { size: MP.code ? 36 : 56, font: 'Baloo2', weight: 700, align: 'center', col: '#9bff7a' + (Math.floor(ui.t * 2) % 2 ? '' : 'cc') });
    if (button(710, 720, 500, 80, 'Cancelar', { size: 38, c1: '#ff7a5a', c2: '#d03a2a', dark: '#5a1008' })) MP.cancel();
    return;
  }
  // crear sala
  panel(110, 250, 860, 520, { r: 30, fill: 'rgba(24,12,44,.88)', stroke: '#5ed63a', lw: 4 });
  txt('Crear sala', 540, 320, { size: 56, font: 'Baloo2', weight: 800, align: 'center', col: '#9bff7a' });
  txt('Elige tu bando', 540, 375, { size: 28, align: 'center', col: '#d8c8ff', weight: 400 });
  for (const [k, x, c1, c2, dark, nm] of [['plant', 160, '#9aee48', '#3fa30f', '#1f5a10', 'PLANTAS'], ['zombie', 550, '#c898ff', '#7a3ad0', '#2a1050', 'ZOMBIS']]) {
    if (button(x, 400, 360, 90, nm, { size: 46, c1, c2, dark, wobble: MP.side === k ? 1 : 0 })) MP.side = k;
    if (MP.side === k) { ctx.save(); ctx.strokeStyle = '#ffe94a'; ctx.lineWidth = 7; ctx.beginPath(); ctx.roundRect(x - 6, 394, 372, 102, 24); ctx.stroke(); ctx.restore(); }
  }
  if (button(270, 530, 540, 100, 'CREAR SALA', { size: 52 })) { MP.err = ''; MP.create(MP.side); }
  if (button(270, 650, 540, 90, 'Buscar rival al azar', { size: 38, c1: '#ffb84a', c2: '#d9801a', dark: '#6a3a08' })) { MP.err = ''; MP.queue(); }
  // unirse
  panel(990, 250, 820, 520, { r: 30, fill: 'rgba(24,12,44,.88)', stroke: '#6ad0ff', lw: 4 });
  txt('Unirse con código', 1400, 320, { size: 56, font: 'Baloo2', weight: 800, align: 'center', col: '#6ad0ff' });
  if (field(1180, 380, 440, 120, inp.code, inp.focus === 'code', 'CÓDIGO')) inp.focus = 'code';
  if (button(1220, 560, 360, 100, 'ENTRAR', { size: 52, c1: '#6ad0ff', c2: '#2a7ad0', dark: '#0a2a5a', disabled: inp.code.length !== 4 })) { MP.err = ''; MP.join(inp.code); }
  txt('Escribe las 4 letras y pulsa Enter', 1400, 710, { size: 24, align: 'center', col: '#b9a8d8', weight: 400 });
  // servidor
  if (MP.needsUrl() || inp.showUrl) {
    txt(MP.needsUrl() ? 'Estás abriendo el juego desde un archivo. Mejor abre el enlace https de Jugar_Online.bat. O escribe aquí la dirección del servidor:' : 'Servidor (wss://…)', 110, 835, { size: 24, col: '#ffd0a0', weight: 600 });
    if (field(110, 850, 1000, 70, inp.url, inp.focus === 'url', 'wss://mi-servidor.onrender.com')) inp.focus = 'url';
  } else if (button(110, 860, 330, 56, 'Servidor…', { size: 26, c1: '#9a8ad0', c2: '#5a4a90', dark: '#2a1a50' })) inp.showUrl = true;
  if (MP.status === 'connecting') txt('Conectando…', 960, 980, { size: 40, align: 'center', col: '#ffe94a', weight: 700 });
  else if (MP.err) txt(MP.err, 960, 980, { size: 36, align: 'center', col: '#ff8a8a', stroke: '#300', sw: 6, weight: 700 });
}
function mpEndScreen() {
  drawBG(.6); const k = G.MP.winner, win = k === 'win', draw = k === 'draw';
  txt(draw ? 'EMPATE' : win ? '¡VICTORIA!' : 'DERROTA', 960, 300, { size: 170, font: 'Baloo2', weight: 800, align: 'center', col: draw ? '#d8c8ff' : win ? '#ffe94a' : '#ff6a6a', stroke: win ? '#6a3a00' : '#4a0010', sw: 26, shadow: 1 });
  txt(S.mp && S.mp.mode === 'coop' ? (win ? '¡Superaron las 10 rondas juntos!' : 'Se acabaron las vidas compartidas.') : win ? 'Ganaste el duelo online.' : draw ? 'Nadie ganó el duelo.' : 'Tu rival ganó el duelo.', 960, 400, { size: 44, align: 'center', stroke: '#2a1450', sw: 8 });
  if (G.MP.final) txt('Puntos finales:  ' + G.MP.final.me + '  —  ' + G.MP.final.opp, 960, 520, { size: 52, font: 'Baloo2', weight: 800, align: 'center', col: '#ffe94a', stroke: '#3a1a00', sw: 10 });
  if (G.MP.err) txt(G.MP.err, 960, 470, { size: 32, align: 'center', col: '#ffb0a0', weight: 600 });
  const ids = D.ROSTER[S.side || 'plant']; ids.slice(0, 5).forEach((id, i) => showModel(id, 540 + i * 210, 700, 120, Math.sin(ui.t + i) * .5, win ? 'walk' : 'idle'));
  if (win && Math.random() < .25) FX.confetti(rndW(), rndH());
  if (button(710, 800, 500, 100, 'Menú', { size: 46, c1: '#ff7a5a', c2: '#d03a2a', dark: '#5a1008' })) G.MP.leave();
  FX.update(.016); ctx.save(); FX.drawTop(ctx); ctx.restore();
}

/* ---------- bucle ---------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; ui.t += dt;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
  blocked = false;
  { const want = S.mp && S.mp.mode !== 'coop' && S.screen === 'game' && S.phase !== 'combat' ? 1 : 0; ui.fogA = ui.fogA == null ? 1 : ui.fogA; ui.fogA += Math.max(-.5 * dt, Math.min(1.5 * dt, want - ui.fogA)); }
  if (S.mp) { G.MP.tick(dt); if (S.screen === 'game' || S.screen === 'shop') { if (S.phase === 'combat') G.MP.stepSim(dt); else C.update(dt); } }
  else if (S.screen === 'game' && !ui.paused) { const n = S.phase === 'combat' ? S.speed : 1; for (let i = 0; i < n; i++) C.update(dt); }
  switch (S.screen) {
    case 'title': titleScreen(); break;
    case 'side': sideScreen(); break;
    case 'diff': diffScreen(); break;
    case 'shop': shopScreen(); break;
    case 'game': gameScreen(dt); break;
    case 'over': endScreen(false); break;
    case 'win': endScreen(true); break;
    case 'online': onlineScreen(); break;
    case 'mpend': mpEndScreen(); break;
  }
  if (S.mp && (S.screen === 'game' || S.screen === 'shop')) mpTimer();
  const hand = input.x > -1 && (S.screen !== 'game' ? false : (interactive() && (unitAtMouse(0) || ui.drag)));
  cv.style.cursor = ui.drag || ui.dragItem ? 'grabbing' : hand ? 'grab' : 'default';
  input.click = false; input.rclick = false;
  requestAnimationFrame(frame);
}
function fitCanvas() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  cv.style.width = Math.floor(W * s) + 'px'; cv.style.height = Math.floor(H * s) + 'px';
}
window.addEventListener('resize', fitCanvas); fitCanvas();

G.UI = { ui, input, frame, start() { R.buildBG(); requestAnimationFrame(frame); } };
})(window);
