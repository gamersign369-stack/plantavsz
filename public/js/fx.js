/* Efectos visuales: partículas, anillos, rayos, explosiones, textos flotantes */
(function (G) {
'use strict';
const E = G.Engine;
const FX = { list: [], parts: [], shakeA: 0 };
const rnd = (a, b) => a + Math.random() * (b - a);
let C = null; const core = () => C || (C = G.Core);

FX.reset = function () { FX.list.length = 0; FX.parts.length = 0; FX.shakeA = 0; };
FX.add = function (o) { o.t = 0; FX.list.push(o); return o; };
FX.shake = function (a) { FX.shakeA = Math.max(FX.shakeA, a); };

FX.text = function (x, y, h, str, col, size) {
  FX.add({ kind: 'text', x: x + rnd(-14, 14), y, h, str: String(str), col, size: size || 20, dur: str && String(str).length > 5 ? 1.3 : .9, vx: rnd(-10, 10) });
};
FX.burst = function (x, y, h, n, col, o) {
  o = o || {};
  if (FX.parts.length > 900) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, sp = (o.speed || 60) * rnd(.3, 1);
    FX.parts.push({ x, y, h, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .6, vh: (o.up || 0) + rnd(0, 60) * (o.up === 0 ? 0 : 1), life: 0, max: (o.life || .6) * rnd(.7, 1.2), col: o.col2 && Math.random() < .5 ? o.col2 : col, size: (o.size || 6) * rnd(.7, 1.3), grav: o.grav == null ? 120 : o.grav, glow: o.glow, soft: o.soft });
  }
};
FX.ring = function (x, y, r0, r1, col, dur) { FX.add({ kind: 'ring', x, y, r0, r1, col, dur: dur || .5, ground: true }); };
FX.beam = function (x1, y1, h1, x2, y2, h2, col, dur, w) { FX.add({ kind: 'beam', x1, y1, h1, x2, y2, h2, col, dur: dur || .3, w: w || 8 }); };
FX.spike = function (x, y, ang, len) { FX.add({ kind: 'spike', x, y, ang, len, dur: .35 }); };
FX.explosion = function (x, y, r, col) {
  FX.add({ kind: 'flash', x, y, r, col, dur: .45 });
  FX.ring(x, y, 10, r * 1.1, col, .5); FX.ring(x, y, 10, r * .7, '#fff', .35);
  FX.burst(x, y, 30, 26, col, { speed: 260, size: 14, life: .8, up: 120, glow: 1, col2: '#ffe27a' });
  FX.burst(x, y, 20, 14, '#3a2a30', { speed: 150, size: 24, life: 1.2, up: 90, soft: 1, grav: -20 });
};
FX.rays = function (x, y, col) { FX.burst(x, y, 70, 18, col, { speed: 170, size: 10, life: .8, up: 40, glow: 1, grav: 0 }); };
FX.confetti = function (x, y) {
  for (const c of ['#ff7ab6', '#ffd23a', '#7ad8ff', '#a8ff6a']) FX.burst(x, y, 90, 7, c, { speed: 120, size: 7, life: 1.1, up: 140, grav: 200 });
};

FX.update = function (dt) {
  for (let i = FX.list.length - 1; i >= 0; i--) { const f = FX.list[i]; f.t += dt; if (f.t >= f.dur) FX.list.splice(i, 1); }
  for (let i = FX.parts.length - 1; i >= 0; i--) {
    const p = FX.parts[i]; p.life += dt;
    if (p.life >= p.max) { FX.parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.h += p.vh * dt; p.vh -= p.grav * dt; if (p.h < 0) { p.h = 0; p.vh *= -.3; }
    p.vx *= .97; p.vy *= .97;
  }
  FX.shakeA *= Math.pow(.02, dt);
};

function ellipseOnGround(ctx, x, y, r) {
  const P = core().proj, c = P(x, y, 0), a = P(x, y - r, 0), b = P(x, y + r, 0);
  return { sx: c[0], sy: c[1], rx: r * c[2], ry: Math.max(2, (b[1] - a[1]) / 2) };
}
FX.drawGround = function (ctx) {
  for (const f of FX.list) {
    if (f.kind === 'ring') {
      const k = f.t / f.dur, r = f.r0 + (f.r1 - f.r0) * (1 - Math.pow(1 - k, 2)), e = ellipseOnGround(ctx, f.x, f.y, r);
      ctx.save(); ctx.globalAlpha = (1 - k) * .9; ctx.strokeStyle = f.col; ctx.lineWidth = 7 * (1 - k) + 2; ctx.shadowColor = f.col; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.ellipse(e.sx, e.sy, e.rx, e.ry, 0, 0, 6.283); ctx.stroke();
      ctx.globalAlpha = (1 - k) * .18; ctx.fillStyle = f.col; ctx.fill(); ctx.restore();
    } else if (f.kind === 'flash') {
      const k = f.t / f.dur, e = ellipseOnGround(ctx, f.x, f.y, f.r * (.4 + k * .7));
      ctx.save(); ctx.globalAlpha = (1 - k) * .75; ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(e.sx, e.sy, 0, e.sx, e.sy, e.rx);
      g.addColorStop(0, '#fff'); g.addColorStop(.4, f.col); g.addColorStop(1, 'rgba(255,100,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(e.sx, e.sy, e.rx, e.ry, 0, 0, 6.283); ctx.fill(); ctx.restore();
    }
  }
  // zonas persistentes
  const S = core().S;
  for (const z of S.zones) {
    const e = ellipseOnGround(ctx, z.x, z.y, z.r), fade = Math.min(1, (z.dur - z.t) / .6, z.t / .3 + .3);
    ctx.save(); ctx.globalAlpha = .38 * fade;
    const g = ctx.createRadialGradient(e.sx, e.sy, 0, e.sx, e.sy, e.rx);
    g.addColorStop(0, z.col); g.addColorStop(.7, z.col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(e.sx, e.sy, e.rx, e.ry, 0, 0, 6.283); ctx.fill();
    ctx.globalAlpha = .6 * fade; ctx.strokeStyle = z.col; ctx.lineWidth = 3; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -S.time * 30;
    ctx.beginPath(); ctx.ellipse(e.sx, e.sy, e.rx * .98, e.ry * .98, 0, 0, 6.283); ctx.stroke(); ctx.restore();
  }
};

FX.drawTop = function (ctx) {
  const P = core().proj, S = core().S;
  // partículas
  for (const p of FX.parts) {
    const q = P(p.x, p.y, p.h), k = p.life / p.max, al = (1 - k) * (p.glow ? 1 : .95), r = p.size * q[2] * (p.soft ? (1 + k * 1.2) : (1 - k * .4));
    if (r < .3) continue;
    ctx.globalAlpha = p.soft ? al * .45 : al;
    if (p.glow || p.soft) {
      if (p.glow) ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(E.glowSprite(p.col), q[0] - r * 1.6, q[1] - r * 1.6, r * 3.2, r * 3.2);
      ctx.globalCompositeOperation = 'source-over';
    } else ctx.drawImage(E.sphereSprite(p.col, 0), q[0] - r, q[1] - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
  // proyectiles
  for (const p of S.projs) {
    const q = P(p.x, p.y, p.h), r = p.size * q[2] * 1.15;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < p.trail.length; i++) {
      const t = p.trail[i], tq = P(t[0], t[1], t[2]), f = (i + 1) / p.trail.length;
      ctx.globalAlpha = f * .35; const rr = r * f * .9;
      ctx.drawImage(E.glowSprite(p.col), tq[0] - rr * 1.5, tq[1] - rr * 1.5, rr * 3, rr * 3);
    }
    ctx.globalAlpha = .8; ctx.drawImage(E.glowSprite(p.col), q[0] - r * 2.2, q[1] - r * 2.2, r * 4.4, r * 4.4);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    if (p.kind === 'spike') {
      const q2 = P(p.tx, p.ty, 40), ang = Math.atan2(q2[1] - q[1], q2[0] - q[0]);
      ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(ang); ctx.fillStyle = p.col; ctx.beginPath(); ctx.moveTo(r * 2.4, 0); ctx.lineTo(-r * 1.4, -r * .6); ctx.lineTo(-r * 1.4, r * .6); ctx.fill(); ctx.restore();
    } else if (p.kind === 'bullet') {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q[0], q[1], r * .55, 0, 6.283); ctx.fill();
    } else ctx.drawImage(E.sphereSprite(p.col, 1), q[0] - r, q[1] - r, r * 2, r * 2);
  }
  // rayos / efectos con tiempo
  for (const f of FX.list) {
    const k = f.t / f.dur;
    if (f.kind === 'beam') {
      const a = P(f.x1, f.y1, f.h1), b = P(f.x2, f.y2, f.h2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.strokeStyle = f.col; ctx.lineCap = 'round';
      ctx.shadowColor = f.col; ctx.shadowBlur = 16; ctx.lineWidth = f.w * a[2] * (1 - k * .5);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = f.w * a[2] * .35; ctx.stroke(); ctx.restore();
    } else if (f.kind === 'spike') {
      const hp = Math.min(1, k * 2.2), x2 = f.x + Math.cos(f.ang) * f.len * hp, y2 = f.y + Math.sin(f.ang) * f.len * hp;
      const x0 = f.x + Math.cos(f.ang) * f.len * Math.max(0, hp - .35), y0 = f.y + Math.sin(f.ang) * f.len * Math.max(0, hp - .35);
      const a = P(x0, y0, 70), b = P(x2, y2, 55);
      ctx.save(); ctx.globalAlpha = Math.min(1, 2.5 * (1 - k)); ctx.lineCap = 'round';
      ctx.strokeStyle = '#ff8a2a'; ctx.lineWidth = 16 * a[2]; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      ctx.strokeStyle = '#fff3c0'; ctx.lineWidth = 6 * a[2]; ctx.stroke(); ctx.restore();
    } else if (f.kind === 'text') {
      const q = P(f.x + f.vx * f.t, f.y, f.h + f.t * 70), sz = f.size * Math.max(.8, q[2]) * (k < .12 ? 1 + (.12 - k) * 4 : 1);
      ctx.save(); ctx.globalAlpha = k > .7 ? (1 - k) / .3 : 1; ctx.font = `700 ${sz}px Fredoka, sans-serif`; ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20,10,40,.9)'; ctx.lineJoin = 'round'; ctx.strokeText(f.str, q[0], q[1]);
      ctx.fillStyle = f.col; ctx.fillText(f.str, q[0], q[1]); ctx.restore();
    }
  }
  // láseres de los Zombot
  for (const L of S.lasers) {
    const u = L.owner, a = P(u.x, u.y, 150 * u.d.size / 1.3), tip = { x: u.x + Math.cos(L.ang) * 9 * core().HW, y: u.y + Math.sin(L.ang) * 9 * core().HW };
    const b = P(tip.x, tip.y, 30), f = Math.min(1, L.t / .15, (L.dur - L.t) / .25);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = f; ctx.lineCap = 'round';
    ctx.shadowColor = '#fff35a'; ctx.shadowBlur = 24; ctx.strokeStyle = '#ffe94a'; ctx.lineWidth = 26 * a[2] * (.8 + .2 * Math.sin(S.time * 40));
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 10 * a[2]; ctx.stroke(); ctx.restore();
  }
};

G.FX = FX;
})(window);
