/* ===========================================================
   MOTOR 2.5D "ARCILLA" — figuras con volumen real, rotación,
   perspectiva y sombreado suave (sin cubos, sin polígonos)
   Cada parte es un elipsoide proyectado con su silueta exacta.
   =========================================================== */
(function (G) {
'use strict';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- color ---------- */
const rgbCache = {};
function rgb(h) {
  if (rgbCache[h]) return rgbCache[h];
  let s = h.replace('#', '');
  if (s.length === 3) s = s.split('').map(c => c + c).join('');
  const v = [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  return (rgbCache[h] = v);
}
function mix(h1, h2, t) {
  const a = rgb(h1), b = rgb(h2);
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}
function rgba(h, al) { const c = rgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${al})`; }
const SHADOW_TONE = '#2a1450', LIGHT_TONE = '#fff3cf';

/* ---------- esfera de arcilla prerenderizada ---------- */
const sphereCache = new Map();
function sphereSprite(col, gloss) {
  const key = col + '|' + gloss;
  let cv = sphereCache.get(key);
  if (cv) return cv;
  const S = 192;
  cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c = cv.getContext('2d');
  const base = rgb(col);
  const hex = '#' + base.map(v => v.toString(16).padStart(2, '0')).join('');
  if (gloss === 2) { // calcomanía plana (manchas, estampados)
    const g = c.createRadialGradient(S * .4, S * .35, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, mix(hex, LIGHT_TONE, .12)); g.addColorStop(.8, hex); g.addColorStop(1, mix(hex, SHADOW_TONE, .12));
    c.fillStyle = g; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - .5, 0, 6.2832); c.fill();
    sphereCache.set(key, cv); return cv;
  }
  // cuerpo
  let g = c.createRadialGradient(S * .36, S * .30, S * .03, S * .5, S * .5, S * .52);
  g.addColorStop(0, mix(hex, LIGHT_TONE, .30));
  g.addColorStop(.30, mix(hex, LIGHT_TONE, .10));
  g.addColorStop(.62, hex);
  g.addColorStop(.88, mix(hex, SHADOW_TONE, .30));
  g.addColorStop(1, mix(hex, SHADOW_TONE, .50));
  c.fillStyle = g; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - .5, 0, 6.2832); c.fill();
  c.save(); c.beginPath(); c.arc(S / 2, S / 2, S / 2 - .5, 0, 6.2832); c.clip();
  // luz de rebote (abajo-derecha)
  g = c.createRadialGradient(S * .70, S * .96, 0, S * .70, S * .96, S * .55);
  g.addColorStop(0, rgba(mix2hex(hex, '#ffe9b0', .55), .42)); g.addColorStop(1, rgba(hex, 0));
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  // brillo especular
  const sp = gloss ? .95 : .22;
  g = c.createRadialGradient(S * .33, S * .27, 0, S * .33, S * .27, S * (gloss ? .17 : .26));
  g.addColorStop(0, `rgba(255,255,255,${sp})`); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  if (gloss) { // segundo destello pequeño
    g = c.createRadialGradient(S * .66, S * .70, 0, S * .66, S * .70, S * .09);
    g.addColorStop(0, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, S, S);
  }
  c.restore();
  sphereCache.set(key, cv);
  return cv;
}
function mix2hex(h1, h2, t) { const a = rgb(h1), b = rgb(h2); return '#' + [0, 1, 2].map(i => Math.round(lerp(a[i], b[i], t)).toString(16).padStart(2, '0')).join(''); }

const glowCache = new Map();
function glowSprite(col) {
  let cv = glowCache.get(col); if (cv) return cv;
  const S = 96; cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, rgba(col, 1)); g.addColorStop(.35, rgba(col, .45)); g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  glowCache.set(col, cv); return cv;
}
function ensureHex(h) { return h; }

/* ---------- matrices 3x3 (arrays de 9) ---------- */
const I3 = () => [1, 0, 0, 0, 1, 0, 0, 0, 1];
function mm(a, b) {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8]];
}
function mv(a, v) {
  return [a[0] * v[0] + a[1] * v[1] + a[2] * v[2], a[3] * v[0] + a[4] * v[1] + a[5] * v[2], a[6] * v[0] + a[7] * v[1] + a[8] * v[2]];
}
function rotX(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }
function rotY(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }
function rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; }

/* ---------- Rig: constructor de figuras ---------- */
class Rig {
  constructor() { this.items = []; this.n = 0; this.stack = []; this.V = I3(); this.R = I3(); this.t = [0, 0, 0]; this.sc = 1; this.px = 100; }
  begin(yaw, pitch, px) {
    this.V = mm(rotX(pitch), rotY(yaw));
    this.n = 0; this.R = I3(); this.t = [0, 0, 0]; this.sc = 1; this.stack.length = 0; this.px = px;
  }
  /* transformación jerárquica: o = {pos:[x,y,z], rot:[rx,ry,rz], piv:[x,y,z], s} */
  push(o) {
    this.stack.push([this.R, this.t, this.sc]);
    const rot = o.rot || [0, 0, 0], piv = o.piv || [0, 0, 0], pos = o.pos || [0, 0, 0], s = o.s == null ? 1 : o.s;
    let Rl = I3();
    if (rot[2]) Rl = mm(rotZ(rot[2]), Rl);
    if (rot[0]) Rl = mm(rotX(rot[0]), Rl);
    if (rot[1]) Rl = mm(rotY(rot[1]), Rl);
    if (s !== 1) Rl = Rl.map(v => v * s);
    const rp = mv(Rl, piv);
    const off = [piv[0] - rp[0] + pos[0], piv[1] - rp[1] + pos[1], piv[2] - rp[2] + pos[2]];
    const w = mv(this.R, off);
    this.t = [this.t[0] + w[0], this.t[1] + w[1], this.t[2] + w[2]];
    this.R = mm(this.R, Rl);
    this.sc *= s;
  }
  pop() { const s = this.stack.pop(); this.R = s[0]; this.t = s[1]; this.sc = s[2]; }

  /* elipsoide con radios (rx,ry,rz) */
  ell(x, y, z, rx, ry, rz, col, o) {
    o = o || {};
    const p = mv(this.R, [x, y, z]);
    const w = [p[0] + this.t[0], p[1] + this.t[1], p[2] + this.t[2]];
    const c = mv(this.V, w);
    const VR = mm(this.V, this.R);
    // A = VR * diag(r²) * VR^T  (solo necesitamos xx, xy, yy)
    const r2x = rx * rx, r2y = ry * ry, r2z = rz * rz;
    const axx = VR[0] * VR[0] * r2x + VR[1] * VR[1] * r2y + VR[2] * VR[2] * r2z;
    const axy = VR[0] * VR[3] * r2x + VR[1] * VR[4] * r2y + VR[2] * VR[5] * r2z;
    const ayy = VR[3] * VR[3] * r2x + VR[4] * VR[4] * r2y + VR[5] * VR[5] * r2z;
    this.add(c[0], -c[1], c[2], axx, -axy, ayy, col, o.f ? 2 : (o.g ? 1 : 0), o.a == null ? 1 : o.a, 0);
  }
  /* resplandor aditivo (ojos brillantes, chispas) */
  glow(x, y, z, rad, col, al) {
    const p = mv(this.R, [x, y, z]);
    const c = mv(this.V, [p[0] + this.t[0], p[1] + this.t[1], p[2] + this.t[2]]);
    const rr = rad * this.sc;
    this.add(c[0], -c[1], c[2] + .001, rr * rr, 0, rr * rr, col, 0, al == null ? 1 : al, 1);
  }
  sph(x, y, z, r, col, o) { this.ell(x, y, z, r, r, r, col, o); }
  add(x, y, d, a, b, c, col, gloss, alpha, kind) {
    let it = this.items[this.n];
    if (!it) it = this.items[this.n] = {};
    it.x = x; it.y = y; it.d = d; it.a = a; it.b = b; it.c = c; it.col = col; it.g = gloss; it.al = alpha; it.k = kind || 0;
    this.n++;
  }
  /* miembro cónico/tubo: cápsulas elipsoidales continuas entre a y b */
  limb(a, b, r0, r1, col, o) {
    o = o || {};
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len < 1e-4) { this.ell(a[0], a[1], a[2], r0, r0, r0, col, o); return; }
    const nx = dx / len, ny = dy / len, nz = dz / len;
    const rot = [-Math.asin(clamp(ny, -1, 1)), Math.atan2(nx, nz), 0];
    const rmax = Math.max(r0, r1, .001);
    let segs = o.n ? 1 : 1;
    if (Math.abs(r0 - r1) > .2 * rmax) segs = clamp(Math.round(len / (rmax * 1.6)), 2, 6);
    else if (len > rmax * 12) segs = Math.ceil(len / (rmax * 12));
    const ov = segs > 1 ? 1.25 : 1;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const ra = lerp(r0, r1, t0), rb = lerp(r0, r1, t1), rm = (ra + rb) / 2;
      const s0 = t0 * len - (i === 0 ? ra * .75 : len / segs * (ov - 1) / 2);
      const s1 = t1 * len + (i === segs - 1 ? rb * .75 : len / segs * (ov - 1) / 2);
      const mid = (s0 + s1) / 2, half = Math.max((s1 - s0) / 2, rm * .6);
      this.push({ pos: [a[0] + nx * mid, a[1] + ny * mid, a[2] + nz * mid], rot });
      this.ell(0, 0, 0, Math.max(rm, .003), Math.max(rm, .003) * (o.flat || 1), half, col, o);
      this.pop();
    }
  }
  /* polilínea suave (sonrisas, cejas, venas) */
  line(pts, rad, col, o) {
    for (let i = 0; i < pts.length - 1; i++) this.limb(pts[i], pts[i + 1], rad, rad, col, o);
  }
  /* ojo con pupila que mira */
  eye(x, y, z, r, o) {
    o = o || {};
    const lk = o.look || [0, 0], sx = o.sx || 1, sy = o.sy || 1;
    this.ell(x, y, z, r * sx, r * sy, r * .8, o.white || '#fffbe8', { g: 1 });
    const pr = r * (o.pupil || .55);
    this.ell(x + lk[0] * r * .35, y + lk[1] * r * .35, z + r * .55, pr * sx, pr * sy, pr * .6, o.iris || '#111', { g: 1 });
    if (!o.noGlare) this.ell(x + lk[0] * r * .35 - r * .16, y + lk[1] * r * .35 + r * .2, z + r * 1.0, pr * .32, pr * .32, pr * .2, '#fff', { g: 1 });
  }
  /* dibuja todo ordenado por profundidad */
  flush(ctx, ox, oy, scale, tint) {
    const arr = this.items; const n = this.n;
    const list = arr.slice(0, n).sort((p, q) => p.d - q.d);
    for (let i = 0; i < n; i++) {
      const it = list[i];
      const a = it.a * scale * scale, b = it.b * scale * scale, c = it.c * scale * scale;
      const det = a * c - b * b;
      const s = Math.sqrt(det > 0 ? det : 0);
      const tt = Math.sqrt(a + c + 2 * s);
      if (tt < .02) continue;
      const m00 = (a + s) / tt, m01 = b / tt, m11 = (c + s) / tt;
      ctx.setTransform(m00, m01, m01, m11, ox + it.x * scale, oy + it.y * scale);
      if (it.al !== 1) ctx.globalAlpha = it.al;
      if (it.k === 1) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(glowSprite(it.col), -1, -1, 2, 2);
        ctx.globalCompositeOperation = 'source-over';
      } else ctx.drawImage(sphereSprite(it.col, it.g), -1, -1, 2, 2);
      if (it.al !== 1) ctx.globalAlpha = 1;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}

G.Engine = { Rig, clamp, lerp, mix, rgba, sphereSprite, glowSprite, rgb, mix2hex, rotX, rotY, rotZ, mm, mv };
})(window);
