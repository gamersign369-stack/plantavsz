/* Render: tablero en perspectiva (cámara TFT), terreno, unidades, barras */
(function (G) {
'use strict';
const C = G.Core, E = G.Engine, S = C.S;
const { BW, BH, HS, HW, COLS, ROWS, proj, unproj, hexXY } = C;
const R = {};
const rig = new E.Rig();
const PITCH = .40;

/* ---------- textura plana del patio (en coordenadas del mundo) ---------- */
const TXM = { x: 330, y: 110 };
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function buildTexture() {
  const W = BW + TXM.x * 2, H = BH + 200;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), r = rng(7);
  const midY = TXM.y + BH / 2;
  // --- césped (mitad inferior) ---
  let g = c.createLinearGradient(0, midY, 0, H);
  g.addColorStop(0, '#58b832'); g.addColorStop(1, '#3f9e26');
  c.fillStyle = g; c.fillRect(0, midY - 60, W, H - midY + 60);
  for (let i = 0; i < 12; i++) { // franjas cortadas
    const y0 = midY + i * 80; c.fillStyle = i % 2 ? 'rgba(255,255,170,.10)' : 'rgba(0,60,0,.10)'; c.fillRect(0, y0, W, 80);
  }
  for (let i = 0; i < 9000; i++) { // briznas
    const x = r() * W, y = midY - 40 + r() * (H - midY + 40), l = 4 + r() * 8;
    c.strokeStyle = r() < .5 ? 'rgba(180,255,120,.35)' : 'rgba(20,90,20,.35)'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * 4, y - l); c.stroke();
  }
  for (let i = 0; i < 90; i++) { // florecillas
    const x = r() * W, y = midY + 40 + r() * (H - midY - 40), col = ['#fff', '#ffe14a', '#ff9ac8', '#c8e8ff'][Math.floor(r() * 4)];
    c.fillStyle = col; for (let k = 0; k < 5; k++) { const a = k * 1.2566; c.beginPath(); c.arc(x + Math.cos(a) * 3.6, y + Math.sin(a) * 3.6, 2.4, 0, 7); c.fill(); }
    c.fillStyle = '#ffb800'; c.beginPath(); c.arc(x, y, 1.9, 0, 7); c.fill();
  }
  // --- calle lúgubre (mitad superior) ---
  g = c.createLinearGradient(0, 0, 0, midY);
  g.addColorStop(0, '#271b3a'); g.addColorStop(1, '#40335a');
  c.fillStyle = g; c.fillRect(0, 0, W, midY + 6);
  // adoquines
  for (let row = 0; row * 38 < midY - 4; row++) {
    const y = row * 38, off = (row % 2) * 34;
    for (let x = -off; x < W; x += 68) {
      const sh = 28 + r() * 20;
      c.fillStyle = `rgb(${sh + 18},${sh + 10},${sh + 44})`;
      c.beginPath(); c.roundRect(x + 2, y + 2, 64, 34, 9); c.fill();
      c.fillStyle = 'rgba(255,255,255,.05)'; c.beginPath(); c.roundRect(x + 5, y + 4, 56, 9, 6); c.fill();
    }
  }
  // grietas y manchas
  for (let i = 0; i < 60; i++) {
    let x = r() * W, y = r() * midY; c.strokeStyle = 'rgba(10,0,25,.55)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (r() - .5) * 34; y += (r() - .2) * 28; c.lineTo(x, y); } c.stroke();
  }
  for (let i = 0; i < 30; i++) { // charcos púrpura
    const x = r() * W, y = r() * (midY - 60), rr = 20 + r() * 50;
    const gg = c.createRadialGradient(x, y, 0, x, y, rr); gg.addColorStop(0, 'rgba(170,80,230,.45)'); gg.addColorStop(1, 'rgba(170,80,230,0)');
    c.fillStyle = gg; c.beginPath(); c.ellipse(x, y, rr * 1.4, rr * .7, 0, 0, 7); c.fill();
  }
  // línea discontinua de la calle
  c.strokeStyle = 'rgba(230,200,90,.35)'; c.lineWidth = 6; c.setLineDash([46, 38]);
  c.beginPath(); c.moveTo(0, midY - 330); c.lineTo(W, midY - 330); c.stroke(); c.setLineDash([]);
  // alcantarilla
  c.fillStyle = '#2a2038'; c.beginPath(); c.ellipse(TXM.x + BW * .18, midY - 520, 46, 26, 0, 0, 7); c.fill();
  c.strokeStyle = '#5a4a78'; c.lineWidth = 4; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(TXM.x + BW * .18 - 36, midY - 520 + k * 8); c.lineTo(TXM.x + BW * .18 + 36, midY - 520 + k * 8); c.stroke(); }
  // bordillo central + hierba manchada de púrpura
  c.fillStyle = '#7d6f96'; c.fillRect(0, midY - 8, W, 16);
  c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(0, midY - 8, W, 4);
  for (let x = 0; x < W; x += 6) { // transición irregular de hierba hacia la calle
    const hh = 18 + Math.sin(x * .05) * 8 + r() * 10; c.fillStyle = '#4ea82c'; c.fillRect(x, midY + 8 - hh * .0, 6, 8);
  }
  for (let i = 0; i < 26; i++) { // manchas púrpura sobre el césped
    const x = r() * W, y = midY + 10 + r() * 260, rr = 40 + r() * 90;
    const gg = c.createRadialGradient(x, y, 0, x, y, rr); gg.addColorStop(0, `rgba(150,60,210,${.28 * (1 - (y - midY) / 280)})`); gg.addColorStop(1, 'rgba(150,60,210,0)');
    c.fillStyle = gg; c.beginPath(); c.arc(x, y, rr, 0, 7); c.fill();
  }
  // márgenes laterales más oscuros
  for (const [x0, x1] of [[0, TXM.x - 20], [TXM.x + BW + 20, W]]) {
    c.fillStyle = 'rgba(0,0,20,.28)'; c.fillRect(x0, 0, x1 - x0, H);
  }
  return cv;
}

function buildBGFrom(tex, flip) {
  const bg = document.createElement('canvas'); bg.width = 1920; bg.height = 1080;
  const c = bg.getContext('2d');
  let g = c.createLinearGradient(0, 0, 0, 1080);
  if (!flip) { g.addColorStop(0, '#150c24'); g.addColorStop(.45, '#241638'); g.addColorStop(.5, '#17381f'); g.addColorStop(1, '#0e2a14'); }
  else { g.addColorStop(0, '#0e2a14'); g.addColorStop(.5, '#17381f'); g.addColorStop(.55, '#241638'); g.addColorStop(1, '#150c24'); }
  c.fillStyle = g; c.fillRect(0, 0, 1920, 1080);
  const yTop = Math.floor(proj(0, -90, 0)[1]), yBot = Math.ceil(proj(0, BH + 80, 0)[1]);
  c.imageSmoothingEnabled = true;
  for (let ys = yTop; ys <= yBot; ys++) {
    const w = unproj(960, ys), sc = proj(0, w.y, 0)[2];
    const srcY = w.y + TXM.y, per = Math.max(1, 1 / (Math.abs(proj(0, w.y + 1, 0)[1] - proj(0, w.y, 0)[1]) || 1));
    if (srcY < 0 || srcY + per > tex.height) continue;
    const left = 960 + (-TXM.x - BW / 2) * sc;
    c.drawImage(tex, 0, srcY, tex.width, per, left, ys, tex.width * sc, 1.2);
  }
  // decoración lateral (vallas, arbustos, lápidas)
  const R1 = rng(11);
  const items = [];
  for (let y = 40; y < BH; y += 120) for (const side of [-1, 1]) items.push({ x: side < 0 ? -48 - R1() * 18 : BW + 48 + R1() * 18, y: y + R1() * 40 });
  items.sort((a, b) => (S.flip ? b.y - a.y : a.y - b.y));
  for (const it of items) {
    const p = proj(it.x, it.y, 0), sc = p[2];
    const green = flip ? it.y < BH / 2 - 30 : it.y > BH / 2 + 30;
    if (green) { // arbustos y flores
      for (let k = 0; k < 4; k++) { const rr = (26 + R1() * 14) * sc; c.drawImage(E.sphereSprite(k % 2 ? '#3f9e2c' : '#52b83a', 0), p[0] + (k - 1.5) * 24 * sc - rr, p[1] - rr * (1.0 + (k % 2) * .5), rr * 2, rr * 2); }
      for (let k = 0; k < 3; k++) { const rr = 7 * sc; c.drawImage(E.sphereSprite(['#ff7ab6', '#ffe14a', '#fff'][k], 1), p[0] + (k - 1) * 28 * sc - rr, p[1] - 44 * sc - k * 8 * sc, rr * 2, rr * 2); }
    } else if (flip ? it.y < BH - 60 : it.y > 60) { // lápidas cuadradas "R.I.P."
      const w = 36 * sc, bh = w * 1.9; c.save(); c.translate(p[0], p[1]);
      c.fillStyle = 'rgba(0,0,0,.38)'; c.beginPath(); c.ellipse(0, 3 * sc, w * 1.25, w * .36, 0, 0, 7); c.fill();
      c.fillStyle = '#4a4262'; c.strokeStyle = '#2a2440'; c.lineWidth = 3 * sc; c.beginPath(); c.roundRect(-w * 1.12, -w * .3, w * 2.24, w * .3, 4 * sc); c.fill(); c.stroke();
      const gr = c.createLinearGradient(-w, 0, w, 0); gr.addColorStop(0, '#a49cb6'); gr.addColorStop(.55, '#847c9a'); gr.addColorStop(1, '#5c5470');
      c.fillStyle = gr; c.beginPath(); c.roundRect(-w, -w * .3 - bh, w * 2, bh, 5 * sc); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.roundRect(-w + 4 * sc, -w * .3 - bh + 4 * sc, w * 2 - 8 * sc, bh * .1, 3 * sc); c.fill();
      c.font = '800 100px Baloo2, Fredoka, sans-serif'; const mw = c.measureText('R.I.P.').width, fz = Math.min(w * .75, w * 1.62 / mw * 100);
      c.font = `800 ${fz}px Baloo2, Fredoka, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      const ty = -w * .3 - bh * .56; c.fillStyle = 'rgba(255,255,255,.35)'; c.fillText('R.I.P.', 0, ty + 1.6 * sc); c.fillStyle = '#2f2848'; c.fillText('R.I.P.', 0, ty);
      c.strokeStyle = 'rgba(30,20,50,.5)'; c.lineWidth = 2 * sc; c.beginPath(); c.moveTo(w * .55, -w * .3 - bh); c.lineTo(w * .4, -w * .3 - bh * .8); c.lineTo(w * .55, -w * .3 - bh * .66); c.stroke();
      c.restore();
    }
  }
  // borde del tablero (marco suave)
  c.save(); c.lineWidth = 6; c.strokeStyle = 'rgba(255,255,255,.2)'; c.beginPath();
  const tl = proj(0, 0, 0), tr = proj(BW, 0, 0), br = proj(BW, BH, 0), bl = proj(0, BH, 0);
  c.moveTo(tl[0], tl[1]); c.lineTo(tr[0], tr[1]); c.lineTo(br[0], br[1]); c.lineTo(bl[0], bl[1]); c.closePath(); c.stroke(); c.restore();
  // mitad superior: viñeta oscura y bruma
  if (!flip) { g = c.createLinearGradient(0, 0, 0, 520); g.addColorStop(0, 'rgba(60,20,90,.55)'); g.addColorStop(1, 'rgba(60,20,90,0)'); c.fillStyle = g; c.fillRect(0, 0, 1920, 520); }
  else { g = c.createLinearGradient(0, 1080, 0, 560); g.addColorStop(0, 'rgba(60,20,90,.55)'); g.addColorStop(1, 'rgba(60,20,90,0)'); c.fillStyle = g; c.fillRect(0, 560, 1920, 520); }
  g = c.createRadialGradient(960, 520, 380, 960, 520, 1100); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,20,.6)');
  c.fillStyle = g; c.fillRect(0, 0, 1920, 1080);
  return bg;
}
R.buildBG = function () {
  const tex = buildTexture();
  R.bg = buildBGFrom(tex, false);
  const ft = document.createElement('canvas'); ft.width = tex.width; ft.height = tex.height;
  const fc = ft.getContext('2d'); fc.translate(0, 2 * (TXM.y + BH / 2)); fc.scale(1, -1); fc.drawImage(tex, 0, 0);
  R.bgFlip = buildBGFrom(ft, true);
};
R.bgFor = side => (side === 'zombie' ? R.bgFlip : R.bg);

/* ---------- niebla animada (mitad zombi) ---------- */
function drawFog(ctx) {
  const t = S.time;
  ctx.save();
  for (let i = 0; i < 9; i++) {
    const wx = (i * 211 + Math.sin(t * .15 + i) * 120) % (BW + 200) - 100, wy = 60 + (i * 97) % (BH / 2 - 40) + Math.cos(t * .12 + i * 2) * 40;
    const p = proj(wx, wy, 14), r = (150 + (i % 3) * 50) * p[2];
    ctx.globalAlpha = .17 + .06 * Math.sin(t * .5 + i);
    ctx.drawImage(E.glowSprite(i % 2 ? '#a24fe0' : '#7a3fc0'), p[0] - r, p[1] - r * .5, r * 2, r);
  }
  ctx.restore();
}

/* ---------- hexágonos ---------- */
function hexPath(ctx, c, r, grow) {
  const p = hexXY(c, r); ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + i * Math.PI / 3, q = proj(p.x + Math.cos(a) * HS * (grow || .96), p.y + Math.sin(a) * HS * (grow || .96), 0);
    i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]);
  }
  ctx.closePath();
}
R.hexPath = hexPath;
function drawHexes(ctx, drag, hover) {
  const prep = S.phase === 'prep';
  if (!drag && !prep) return;
  ctx.save(); ctx.lineJoin = 'round';
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const mine = r >= 9;
    if (!drag && !mine) continue;
    hexPath(ctx, c, r);
    if (drag) {
      if (mine) { ctx.fillStyle = 'rgba(120,255,120,.16)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; }
      else { ctx.fillStyle = 'rgba(160,80,220,.10)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1.5; }
    } else { ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 1.5; }
    ctx.stroke();
  }
  if (drag && hover) {
    const ok = hover.r >= 9; hexPath(ctx, hover.c, hover.r, 1);
    ctx.fillStyle = ok ? 'rgba(255,255,120,.5)' : 'rgba(255,60,60,.45)'; ctx.fill(); ctx.strokeStyle = ok ? '#fff' : '#ff8080'; ctx.lineWidth = 4; ctx.stroke();
  }
  ctx.restore();
}
R.drawHexes = drawHexes;

/* ---------- unidades ---------- */
const BARH = { cone: 2.0, wizard: 2.15, zombot: 2.35, cactus: 1.6, chomper: 1.95, peapod: 1.15, wallnut: 1.35, football: 1.55, pirate: 1.65, zombie: 1.65, newspaper: 1.65, jack: 1.5, cheer: 1.55, medic: 1.6, disco: 1.75,
  peashooter: 1.4, snowpea: 1.4, sunflower: 1.55, aloe: 1.25, potato: 1.35, fume: 1.2, bonk: 1.5, sprout: 1.4, dancer: 1.75, sheep: .9 };
const scratch = document.createElement('canvas'); scratch.width = scratch.height = 720;
const sctx = scratch.getContext('2d');
const scratch2 = document.createElement('canvas'); scratch2.width = scratch2.height = 720; const sctx2 = scratch2.getContext('2d');
const easeBack = k => { const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };

function poseOf(u) {
  const a = { t: S.time, ph: u.ph, mv: u.mvA, at: -1, ab: -1, seed: u.seed, rage: u.rage > 0, mana: u.d.manaMax < 5000 ? u.mana / u.d.manaMax : 0, atSide: u.atSide || 1 };
  if (u.act) { const p = Math.min(1, u.act.t / u.act.dur); if (u.act.kind === 'atk') a.at = p; else a.ab = p; }
  if (u.dash) a.ab = Math.min(1, u.dash.t / u.dash.dur);
  if (u.act && u.d.ab === 'combo' && u.act.kind === 'cast') { a.at = (S.time * 5) % 1; }
  return a;
}
const yawOf = {};
const tm = u => (S.flip ? 1 - u.team : u.team); // equipo visual (el mío siempre abajo)
R.drawUnitAt = function (ctx, u, sx, sy, px, opt) {
  opt = opt || {};
  const a = opt.pose || poseOf(u);
  const model = u.poly > 0 ? 'sheep' : u.d.model;
  const fn = G.Models[model]; if (!fn) return;
  let yaw = opt.yaw != null ? opt.yaw : u.yaw;
  let s = 1, alpha = 1;
  if (u.spawnT > 0) s = Math.max(.05, easeBack(Math.min(1, u.spawnT / .45)));
  if (u.dead) { const k = Math.min(1, u.deadT / .85); s = 1 - k * .5; alpha = 1 - k; }
  const flash = u.hurt > 0 ? Math.min(1, u.hurt / .1) : 0, frozen = u.frozen > 0 ? 1 : 0;
  const fx = flash > 0 || frozen || alpha < 1 || u.vege;
  rig.begin(yaw, PITCH, px);
  if (s !== 1 || u.dead) rig.push({ s });
  if (u.dead) rig.push({ rot: [0, 0, Math.min(1, u.deadT / .4) * (tm(u) === 0 ? .8 : -.8)], piv: [0, 0, 0] });
  fn(rig, a);
  if (fx) {
    sctx.clearRect(0, 0, 720, 720); sctx.globalAlpha = 1;
    rig.flush(sctx, 360, 540, px);
    sctx.globalCompositeOperation = 'source-atop';
    if (frozen) { sctx.fillStyle = 'rgba(120,205,255,.55)'; sctx.fillRect(0, 0, 720, 720); }
    if (flash) { sctx.fillStyle = `rgba(255,255,255,${.6 * flash})`; sctx.fillRect(0, 0, 720, 720); }
    sctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha;
    if (u.vege) {
      ctx.filter = 'grayscale(.85) contrast(1.15) brightness(.9)'; ctx.drawImage(scratch, sx - 360, sy - 540); ctx.filter = 'none';
      sctx2.clearRect(0, 0, 720, 720); sctx2.globalCompositeOperation = 'source-over'; sctx2.drawImage(scratch, 0, 0); sctx2.globalCompositeOperation = 'source-in';
      sctx2.fillStyle = 'rgba(150,60,235,.5)'; sctx2.fillRect(0, 0, 720, 720);
      ctx.drawImage(scratch2, sx - 360, sy - 540);
    } else ctx.drawImage(scratch, sx - 360, sy - 540);
    ctx.globalAlpha = 1;
  } else rig.flush(ctx, sx, sy, px);
};

function drawShadow(ctx, u) {
  const p = proj(u.x, u.y, 0), sc = p[2], a = proj(u.x, u.y - 30, 0), b = proj(u.x, u.y + 30, 0);
  const rx = 42 * u.d.size * sc * (u.jump ? .7 : 1), ry = Math.max(6, (b[1] - a[1]) / 2 * .9) * u.d.size * (u.jump ? .7 : 1);
  ctx.save(); ctx.globalAlpha = (u.dead ? Math.max(0, 1 - u.deadT) : 1) * .38 * (u.jump ? .6 : 1); ctx.fillStyle = '#1a0a2a';
  ctx.beginPath(); ctx.ellipse(p[0], p[1], rx, ry, 0, 0, 6.283); ctx.fill(); ctx.restore();
}
function stars(ctx, x, y, n, sz) {
  ctx.save(); ctx.font = `700 ${sz}px Fredoka, sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#3a2000'; ctx.lineJoin = 'round';
  const s = '★'.repeat(n); ctx.strokeText(s, x, y); ctx.fillStyle = n === 3 ? '#ff7a2a' : n === 2 ? '#ffd23a' : '#f0f0f0'; ctx.fillText(s, x, y); ctx.restore();
}
R.stars = stars;
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
R.rrect = rrect;

function drawBars(ctx, u, full) {
  if (u.dead) return;
  const hgt = (BARH[u.d.model] || 1.5) * 92 * u.d.size * (u.d.minion ? .9 : 1) + 6;
  const p = proj(u.x, u.y, hgt + (u.jump || 0)), sc = Math.max(.75, p[2]);
  const w = (u.d.minion ? 52 : 78) * sc, h = 9 * sc, x = p[0] - w / 2, y = p[1];
  ctx.save();
  ctx.fillStyle = 'rgba(15,5,30,.8)'; rrect(ctx, x - 2, y - 2, w + 4, h + 4 + (u.d.ab && !u.d.minion ? 7 * sc : 0), 5); ctx.fill();
  const k = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = tm(u) === 0 ? '#4ce04a' : '#ee4a4a'; if (k < .3) ctx.fillStyle = '#ffb02a';
  rrect(ctx, x, y, w * k, h, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; rrect(ctx, x, y, w * k, h * .4, 3); ctx.fill();
  if (u.shield > 0) { const sk = Math.min(1, u.shield / u.maxHp); ctx.fillStyle = '#bdeaff'; rrect(ctx, x, y, w * sk, h * .5, 3); ctx.fill(); }
  if (u.d.ab && !u.d.minion) {
    const m = Math.min(1, u.mana / u.d.manaMax), by = y + h + 2 * sc;
    ctx.fillStyle = '#12286a'; rrect(ctx, x, by, w, 5 * sc, 3); ctx.fill();
    ctx.fillStyle = m >= 1 ? '#8fe8ff' : '#2f8cff'; rrect(ctx, x, by, w * m, 5 * sc, 3); ctx.fill();
  }
  if (!u.d.minion) stars(ctx, p[0], y - 4 * sc, u.star, 15 * sc);
  if (u.items && u.items.length) { const n = u.items.length, isz = 27 * sc; u.items.forEach((id, i) => G.Items.icon(ctx, id, p[0] + (i - (n - 1) / 2) * (isz + 4 * sc), y - 22 * sc - isz / 2, isz, S.time)); }
  ctx.restore();
}
function drawStatus(ctx, u) {
  if (u.dead) return;
  const p = proj(u.x, u.y, 0), sc = p[2];
  if (u.shield > 0) {
    const h = (BARH[u.d.model] || 1.4) * 92 * u.d.size * .55, q = proj(u.x, u.y, h);
    ctx.save(); ctx.globalAlpha = .42 + .1 * Math.sin(S.time * 5);
    const g = ctx.createRadialGradient(q[0], q[1], 10, q[0], q[1], h * sc * .8); g.addColorStop(0, 'rgba(150,220,255,.05)'); g.addColorStop(1, 'rgba(150,220,255,.7)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(q[0], q[1], h * sc * .62, h * sc * .78, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#d8f4ff'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
  }
  if (u.inv > 0) {
    const h = (BARH[u.d.model] || 1.4) * 92 * u.d.size * .55, q = proj(u.x, u.y, h);
    ctx.save(); ctx.globalAlpha = .5 + .15 * Math.sin(S.time * 12);
    const g = ctx.createRadialGradient(q[0], q[1], 10, q[0], q[1], h * sc * .8); g.addColorStop(0, 'rgba(255,230,120,.1)'); g.addColorStop(1, 'rgba(255,214,60,.8)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(q[0], q[1], h * sc * .64, h * sc * .8, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#fff3a0'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
  }
  if (u.stun > 0 && u.poly <= 0) {
    const q = proj(u.x, u.y, (BARH[u.d.model] || 1.5) * 92 * u.d.size + 10);
    ctx.save(); ctx.font = `700 ${22 * sc}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe14a'; ctx.strokeStyle = '#6a4a00'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) { const a = S.time * 5 + i * 2.1; ctx.strokeText('★', q[0] + Math.cos(a) * 26 * sc, q[1] + Math.sin(a) * 7 * sc); ctx.fillText('★', q[0] + Math.cos(a) * 26 * sc, q[1] + Math.sin(a) * 7 * sc); }
    ctx.restore();
  }
  if (u.taunt > 0) { ctx.save(); ctx.strokeStyle = 'rgba(255,60,60,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p[0], p[1], 34 * sc, 11 * sc, 0, 0, 6.283); ctx.stroke(); ctx.restore(); }
  if (u.rage > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .4; ctx.drawImage(E.glowSprite('#ff3a2a'), p[0] - 60 * sc, p[1] - 100 * sc, 120 * sc, 120 * sc); ctx.restore(); }
  if (u.buffs.some(b => b.k === 'aps' || b.k === 'dmg')) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .3 + .12 * Math.sin(S.time * 7); ctx.drawImage(E.glowSprite('#ffe14a'), p[0] - 55 * sc, p[1] - 60 * sc, 110 * sc, 70 * sc); ctx.restore(); }
}

/* dibuja todas las unidades del tablero (ordenadas por profundidad) */
R.drawUnits = function (ctx, dt, skip) {
  const list = S.units.filter(u => !(u.dead && u.deadT > .95 && !(S.fallen[u.team] || []).includes(u) && true && false) && u !== skip && !(u.dead && u.deadT > .95));
  list.sort((a, b) => (a.dead ? -1 : 0) - (b.dead ? -1 : 0) || (S.flip ? b.y - a.y : a.y - b.y));
  for (const u of list) drawShadow(ctx, u);
  for (const u of list) {
    // orientación suave hacia donde mira
    let ty;
    const fl = S.flip ? -1 : 1, fx = fl * (u.fdx || 0), fy = u.fdy == null ? (tm(u) === 0 ? -1 : 1) : fl * u.fdy;
    if (Math.abs(fx) < 16) ty = tm(u) === 0 ? .32 : -.32; else ty = Math.max(-1.1, Math.min(1.1, Math.atan2(fx, Math.abs(fy) * .75 + 35)));
    u.yaw += (ty - u.yaw) * Math.min(1, dt * 9);
    const p = proj(u.x, u.y, u.jump || 0), px = 92 * p[2] * u.d.size;
    R.drawUnitAt(ctx, u, p[0], p[1], px);
    drawStatus(ctx, u);
  }
  return list;
};
R.drawBars = function (ctx, list) { for (const u of list) drawBars(ctx, u); };

R.drawModel = function (ctx, name, sx, sy, px, yaw, pose) {
  const fn = G.Models[name]; if (!fn) return;
  rig.begin(yaw, PITCH, px); fn(rig, pose); rig.flush(ctx, sx, sy, px);
};

G.Render = R;
})(window);
