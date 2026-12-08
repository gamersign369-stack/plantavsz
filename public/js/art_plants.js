/* ===========================================================
   MODELOS DE PLANTAS (arcilla 2.5D)
   Convención: origen en el suelo, +y arriba, +z hacia el frente.
   a = {t, ph, mv, at, ab, seed, rage}  at/ab: progreso 0..1 o -1
   =========================================================== */
(function (G) {
'use strict';
const E = G.Engine;
const S = Math.sin, C = Math.cos, PI = Math.PI;
const lit = (h, t) => E.mix2hex(h, '#ffffff', t);
const dk = (h, t) => E.mix2hex(h, '#1a0a2e', t);
const M = (G.Models = G.Models || {});
const H = (G.ArtHelpers = {});

H.pulse = p => (p < 0 ? 0 : S(Math.min(p, 1) * PI));
H.strike = p => (p < 0 ? 0 : p < .35 ? p / .35 : Math.max(0, 1 - (p - .35) / .65));
H.lit = lit; H.dk = dk;
const pulse = H.pulse, strike = H.strike;

/* coloca un hijo sobre la superficie de un elipsoide, con z local = normal */
H.onSurf = function (r, c, rad, d, fn, push) {
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  const u = [d[0] / l, d[1] / l, d[2] / l];
  const p = [c[0] + rad[0] * u[0], c[1] + rad[1] * u[1], c[2] + rad[2] * u[2]];
  let n = [u[0] / rad[0], u[1] / rad[1], u[2] / rad[2]];
  const nl = Math.hypot(n[0], n[1], n[2]); n = [n[0] / nl, n[1] / nl, n[2] / nl];
  r.push({ pos: p, rot: [-Math.asin(Math.max(-1, Math.min(1, n[1]))), Math.atan2(n[0], n[2]), 0] });
  fn();
  r.pop();
};
const onSurf = H.onSurf;

function groundLeaves(r, a, col, n, len, wid, droop, y0) {
  for (let i = 0; i < n; i++) {
    const ang = i / n * 2 * PI + .5;
    r.push({ pos: [0, y0 == null ? .07 : y0, 0], rot: [droop + S(a.t * 2 + i * 1.7 + a.seed) * .04, ang, 0] });
    r.ell(0, 0, len * .55, wid, .05, len * .56, col);
    r.limb([0, .05, .06], [0, .05, len * 1.02], .013, .007, dk(col, .22));
    r.pop();
  }
}
H.groundLeaves = groundLeaves;

/* sonrisa/curva sobre la superficie frontal */
function smile(r, cx, cy, z, w, depth, rad, col) {
  const pts = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8 * 2 - 1; pts.push([cx + t * w, cy - (1 - t * t) * depth, z - t * t * w * .25]); }
  r.line(pts, rad, col || '#2b1408');
}
H.smile = smile;

function nozzle(r, x, y, z, rad, len, col, flash) {
  r.limb([x, y, z], [x, y, z + len], rad, rad * 1.12, col);
  r.ell(x, y, z + len + .01, rad * 1.22, rad * 1.22, .07, lit(col, .18));
  r.ell(x, y, z + len + .05, rad * .78, rad * .78, .04, '#14260c');
  if (flash > 0) r.glow(x, y, z + len + .12, rad * 2.6 * flash, '#d6ff7a', .9);
}

/* ---------- LANZAGUISANTES ---------- */
M.peashooter = function (r, a) {
  const bob = S(a.t * 3 + a.seed) * .02, rec = strike(a.at), ab = a.ab >= 0 ? pulse(a.ab) : 0;
  groundLeaves(r, a, '#37a12a', 4, .44, .18, .55);
  r.limb([0, .06, 0], [0, .3, -.04], .09, .08, '#4cbc33');
  r.limb([0, .3, -.04], [0, .56 + bob, -.02], .08, .07, '#4cbc33');
  r.push({ pos: [0, bob, -rec * .14], rot: [-rec * .22, S(a.t * 1.6 + a.seed) * .07, 0], piv: [0, .56, 0] });
  r.ell(0, .84, 0, .41, .38, .39, '#86d93f');
  r.ell(-.12, .98, .1, .14, .1, .1, '#a4ec55', { a: .55 });
  for (let i = -1; i <= 1; i++) {
    r.push({ pos: [i * .1, 1.17, -.12], rot: [-.55, 0, i * .45] });
    r.ell(0, .08, 0, .055, .14, .04, '#52b52b'); r.pop();
  }
  nozzle(r, 0, .74, .36, .16, .17 - rec * .04, '#78cc36', rec);
  for (const sx of [-1, 1]) {
    r.eye(sx * .2, .95, .29, .105, { look: [sx * -.2, -.05] });
    r.limb([sx * .3, 1.05, .27], [sx * .1, 1.08, .34], .024, .018, '#2c7a1c');
  }
  r.pop();
  if (ab > 0) r.glow(0, .8, .5, .7 * ab, '#9aff5a', .5);
};

/* ---------- HIELOGUISANTES (Snow Pea) ---------- */
M.snowpea = function (r, a) {
  const bob = S(a.t * 3 + a.seed) * .02, rec = strike(a.at), ab = a.ab >= 0 ? pulse(a.ab) : 0;
  groundLeaves(r, a, '#37a12a', 4, .44, .18, .55);
  r.limb([0, .06, 0], [0, .3, -.04], .09, .08, '#43b533');
  r.limb([0, .3, -.04], [0, .56 + bob, -.02], .08, .07, '#43b533');
  r.push({ pos: [0, bob, -rec * .14], rot: [-rec * .2, S(a.t * 1.6 + a.seed) * .07, 0], piv: [0, .56, 0] });
  r.ell(0, .85, 0, .42, .38, .4, '#4cc3f5');
  r.ell(-.12, 1.0, .1, .15, .1, .1, '#a5e6ff', { a: .5 });
  // cresta de hielo
  for (let i = 0; i < 5; i++) {
    const ang = -.9 + i * .45;
    r.push({ pos: [0, .92, -.28], rot: [0, 0, 0] });
    r.limb([S(ang) * .1, C(ang) * .14, 0], [S(ang) * .42, C(ang) * .46 + .02, -.08], .1, .02, i % 2 ? '#9fe0ff' : '#7dd2fb', { g: 1 });
    r.pop();
  }
  // trompeta
  r.limb([0, .76, .32], [0, .74, .5], .19, .22, '#35aee8');
  r.limb([0, .74, .5], [0, .73, .62], .22, .27, '#4cc3f5');
  r.ell(0, .73, .65, .29, .28, .06, '#7fd7ff', { g: 1 });
  r.ell(0, .73, .69, .21, .2, .04, '#0b2547');
  if (rec > 0) r.glow(0, .73, .78, .6 * rec, '#bff0ff', .9);
  r.eye(-.17, .96, .3, .11, { look: [.1, -.05] }); r.eye(.17, .96, .3, .11, { look: [-.1, -.05] });
  r.pop();
  if (ab > 0) r.glow(0, .8, .5, .8 * ab, '#8fe5ff', .6);
};

/* ---------- GIRASOL ---------- */
M.sunflower = function (r, a) {
  const sway = S(a.t * 2 + a.seed) * .05, ab = a.ab >= 0 ? pulse(a.ab) : 0, rec = strike(a.at);
  groundLeaves(r, a, '#3a9f2c', 4, .38, .17, .5);
  r.limb([0, .06, 0], [0, .42, 0], .075, .07, '#4cb534');
  r.push({ pos: [sway * .5, 0, 0], rot: [0, S(a.t * 1.3 + a.seed) * .18, sway * .4], piv: [0, .45, 0] });
  const cy = .95, spin = a.t * (1 + ab * 8);
  // pétalos (anillo trasero y delantero)
  for (let ring = 0; ring < 2; ring++) {
    const n = ring ? 11 : 12;
    for (let i = 0; i < n; i++) {
      const ang = i / n * 2 * PI + ring * .26 + spin * .0;
      r.push({ pos: [S(ang) * (.5 - ring * .02), cy + C(ang) * (.5 - ring * .02), -.04 + ring * .05], rot: [0, 0, -ang] });
      r.ell(0, 0, 0, .13 - ring * .01, .2, .075, ring ? '#ffd83c' : '#f6c321');
      r.limb([0, -.05, .06], [0, .16, .06], .012, .008, '#d9a010', { n: 3 });
      r.pop();
    }
  }
  r.ell(0, cy, .07, .4, .39, .24, '#f0902a');
  r.ell(-.1, cy + .12, .2, .2, .15, .08, '#ffb34d', { a: .55 });
  // cara
  r.ell(-.14, cy + .08, .24, .06, .095, .04, '#12121a', { g: 1 });
  r.ell(.14, cy + .08, .24, .06, .095, .04, '#12121a', { g: 1 });
  smile(r, 0, cy - .06, .28, .24, .09, .018);
  if (rec > 0) r.glow(0, cy, .3, .75 * rec, '#fff3a0', .8);
  if (ab > 0) r.glow(0, cy, .3, 1.1 * ab, '#ffe14a', .8);
  r.pop();
  r.ell(-.28, .24, .1, .16, .05, .1, '#4cb534');
};

/* ---------- NUEZ ---------- */
M.wallnut = function (r, a) {
  const bob = S(a.t * 2.2 + a.seed) * .012, rec = strike(a.at), ab = a.ab >= 0 ? pulse(a.ab) : 0;
  const sq = 1 - rec * .06;
  r.push({ pos: [0, 0, rec * .12], rot: [rec * .25 + ab * .1, 0, 0], piv: [0, 0, 0] });
  r.ell(0, .58 + bob, 0, .46, .58 * sq, .43, '#e6a03a');
  // lóbulos (aspecto nuboso)
  const bumps = [];
  for (let la = 0; la < 6; la++) {
    const lat = (-.6 + la * .3), cnt = 7 + (la % 2);
    for (let i = 0; i < cnt; i++) {
      const lon = i / cnt * 2 * PI + (la % 2) * .4;
      bumps.push([S(lon) * C(lat), S(lat), C(lon) * C(lat)]);
    }
  }
  for (const b of bumps) {
    if (b[2] > .15 && b[1] > -.5) continue; // cara lisa
    if (b[1] > .42) continue;
    r.ell(b[0] * .44, .58 + b[1] * .56 + bob, b[2] * .41, .13, .12, .12, (b[1] + b[0]) % .5 > .25 ? '#eaa745' : '#dd9632');
  }
  r.ell(0, .64 + bob, .16, .4, .43, .34, '#e9a640');
  r.ell(-.06, .8 + bob, .3, .22, .17, .1, '#f4bd62', { a: .5 });
  for (const sx of [-1, 1]) {
    r.ell(sx * .17, .68 + bob, .4, .135, .15, .08, '#fff4cf', { g: 1 });
    r.ell(sx * .17 - sx * .02, .67 + bob, .46, .06, .07, .04, '#3a1c08', { g: 1 });
    r.ell(sx * .17 - sx * .03 - .015, .70 + bob, .5, .02, .02, .02, '#fff', { g: 1 });
  }
  smile(r, 0, .5 + bob, .46, .1, .035, .016, '#6b3a12');
  r.pop();
  r.ell(-.22, .06, .22, .14, .08, .16, '#8a5a24');
  r.ell(.22, .06, .22, .14, .08, .16, '#8a5a24');
  if (ab > 0) r.glow(0, .6, .3, 1.0 * ab, '#fff0a0', .7);
};

/* ---------- ALOE (médico) ---------- */
M.aloe = function (r, a) {
  const bob = S(a.t * 2.6 + a.seed) * .02, ab = a.ab >= 0 ? pulse(a.ab) : 0, rec = strike(a.at);
  // maceta
  r.ell(0, .12, 0, .3, .13, .3, '#c76b3a'); r.ell(0, .24, 0, .32, .06, .32, '#d9824a');
  // hojas carnosas
  const n = 9;
  for (let i = 0; i < n; i++) {
    const ang = i / n * 2 * PI, bk = Math.cos(ang) < -.3;
    const front = C(ang) > .3, len = (front ? .4 : .66) + (i % 3) * .06, out = .3 + (i % 2) * .1;
    const wob = S(a.t * 2 + i) * .03 + ab * .12;
    r.limb([S(ang) * .08, .28, C(ang) * .08], [S(ang) * (out + wob + .1), .28 + len * .85 + bob, C(ang) * (out + wob + .1) - .04], .13, .02,
      i % 2 ? '#6ec96e' : '#58bb64', {});
    r.limb([S(ang) * .09, .3, C(ang) * .09 + .06], [S(ang) * (out + wob), .28 + len * .7 + bob, C(ang) * (out + wob) + .06], .03, .01, '#c6f7bd', { a: .5 });
  }
  // cuerpo/rostro
  r.ell(0, .46 + bob, .06, .27, .27, .25, '#7fdc79');
  r.ell(-.08, .56 + bob, .18, .13, .09, .07, '#b8f5b0', { a: .55 });
  for (const sx of [-1, 1]) r.eye(sx * .12, .5 + bob, .24, .075, { look: [0, .05] });
  smile(r, 0, .42 + bob, .3, .09, .03, .014, '#2a6a2a');
  r.ell(.17, .42 + bob, .26, .05, .03, .03, '#ff9aa8', { a: .8 }); r.ell(-.17, .42 + bob, .26, .05, .03, .03, '#ff9aa8', { a: .8 });
  // flor rosa en la cabeza
  r.sph(.0, .98 + bob, .02, .06, '#ff7aa8');
  for (let i = 0; i < 5; i++) { const g = i / 5 * 2 * PI; r.ell(S(g) * .09, .98 + bob + C(g) * .09, .02, .055, .055, .035, '#ffb0cc'); }
  if (rec > 0) r.glow(0, .8, .35, .7 * rec, '#aaffc0', .8);
  if (ab > 0) r.glow(0, .7, .2, 1.3 * ab, '#8affb0', .7);
};

/* ---------- PAPA EXPLOSIVA ---------- */
M.potato = function (r, a) {
  const bob = S(a.t * 5 + a.seed) * .012, rec = strike(a.at), ab = a.ab >= 0 ? pulse(a.ab) : 0;
  const armed = a.mana || 0;
  r.push({ pos: [0, 0, rec * .1], rot: [rec * .2, 0, 0] });
  r.ell(0, .33 + bob, 0, .53, .48, .5, '#f1cd9c');
  r.ell(-.12, .54, .08, .3, .22, .3, '#f9e2bd', { a: .45 });
  // cráteres
  r.ell(-.22, .64, .3, .06, .045, .03, '#d9b07e', { f: 1 }); r.ell(-.36, .42, .3, .05, .04, .03, '#d9b07e', { f: 1 }); r.ell(.2, .68, .2, .04, .03, .03, '#d9b07e', { f: 1 });
  // palo y bola roja
  const k = S(a.t * (3 + armed * 10)) * .02;
  r.limb([.02, .7, -.08], [.0 + k, 1.0, -.08], .05, .05, '#2c2c33');
  r.sph(.0 + k, 1.1, -.08, .17, '#e82a3d', { g: 1 });
  if (armed > .6 || ab > 0) r.glow(0 + k, 1.1, -.08, .45, '#ff5a50', .5 + (S(a.t * 14) * .3 + .3) * armed);
  // ojos
  for (const sx of [-1, 1]) {
    r.ell(sx * .2, .42, .4, .115, .15, .08, '#1b1020', { g: 1 });
    r.ell(sx * .2 + .025, .47, .47, .03, .04, .02, '#fff', { g: 1 });
  }
  // sonrisa y diente
  smile(r, 0, .3, .46, .13, .045, .016);
  r.ell(.04, .245, .49, .03, .036, .02, '#fffaf0');
  r.pop();
  // anillo de rocas
  const n = 11;
  for (let i = 0; i < n; i++) {
    const g = i / n * 2 * PI + .3;
    r.ell(S(g) * .56, .08, C(g) * .52, .15 + (i % 3) * .01, .11, .13, i % 2 ? '#bd6a2c' : '#a95a22');
  }
};

/* ---------- HONGO HUMO (Fume-shroom) ---------- */
M.fume = function (r, a) {
  const bob = S(a.t * 3 + a.seed) * .015, rec = strike(a.at), ab = a.ab >= 0 ? pulse(a.ab) : 0;
  r.push({ pos: [0, 0, -rec * .08], rot: [-rec * .1, 0, 0] });
  // tallo
  r.ell(0, .3, 0, .25, .3, .23, '#c5e46c');
  r.ell(0, .12, 0, .3, .1, .28, '#b9d95e');
  r.ell(0, .3, .1, .22, .22, .16, '#d9f08a', { a: .35 });
  // sombrero
  r.ell(0, .8 + bob, 0, .55, .38, .53, '#b04fe6');
  r.ell(-.12, .98 + bob, .05, .3, .17, .25, '#d58cff', { a: .5 });
  r.ell(0, .62 + bob, 0, .56, .09, .54, '#9a3ad0');
  // manchas en forma de nube
  const blot = (d, s, c) => onSurf(r, [0, .8 + bob, 0], [.55, .38, .53], d, () => {
    for (const [x, y, rr] of [[0, 0, .14], [.13, .04, .115], [-.13, .02, .11], [.03, .12, .1], [.04, -.11, .095]])
      r.ell(x * s, y * s, 0, rr * s, rr * s, .02, c, { f: 1 });
  });
  blot([.5, .8, .5], 1.1, '#8a2fc0'); blot([-.8, .5, .4], 1.0, '#8a2fc0'); blot([.1, .6, .9], .9, '#8a2fc0'); blot([-.2, .9, -.2], 1.1, '#8a2fc0'); blot([.9, .3, -.1], 1, '#8a2fc0');
  // ojos y boquilla
  for (const sx of [-1, 1]) r.ell(sx * .15, .38, .17, .06, .1, .05, '#10101a', { g: 1 });
  r.ell(.12, .27 - rec * .02, .2, .15, .15, .14, '#bce36a');
  r.ell(.12, .27, .33, .14, .14, .07, '#a6d352');
  r.ell(.12, .27, .37, .09, .09, .04, '#243b12');
  if (rec > 0 || ab > 0) r.glow(.12, .27, .45, .5 * Math.max(rec, ab), '#d9a0ff', .8);
  r.pop();
};

/* ---------- PLANTA CARNÍVORA (Chomper) ---------- */
M.chomper = function (r, a) {
  const bob = S(a.t * 2.4 + a.seed) * .02, rec = strike(a.at), ab = a.ab >= 0 ? pulse(a.ab) : 0;
  const open = Math.max(.25 + S(a.t * 2.4) * .06, rec > 0 ? 1 - rec * .85 : 0, ab > 0 ? .3 + ab * .9 : 0) * 1.0;
  groundLeaves(r, a, '#38a62c', 6, .5, .2, .5);
  r.limb([0, .08, 0], [.0, .4, -.1], .13, .12, '#7e2f9e');
  r.limb([0, .4, -.1], [0, .66 + bob, -.12], .12, .17, '#7e2f9e');
  const lunge = rec * .22 + ab * .1;
  r.push({ pos: [0, bob, lunge], rot: [rec * .35, S(a.t * 1.4 + a.seed) * .08, 0], piv: [0, .66, -.1] });
  // cabeza (mandíbula superior)
  r.ell(0, 1.04, -.02, .5, .38, .48, '#a443cc');
  r.ell(-.12, 1.2, .05, .26, .13, .22, '#c981e6', { a: .5 });
  r.ell(0, 1.22, .12, .14, .1, .1, '#ec5fa0'); r.ell(-.26, 1.17, .1, .06, .06, .03, '#ec5fa0'); r.ell(.26, 1.17, .1, .06, .06, .03, '#ec5fa0');
  // cuernos
  r.limb([.22, 1.3, -.05], [.32, 1.7, -.12], .13, .012, '#f6e3b8');
  r.limb([-.1, 1.38, -.16], [-.12, 1.58, -.28], .07, .01, '#f6e3b8');
  r.limb([.02, 1.4, -.12], [.06, 1.6, -.2], .06, .01, '#e9d3a3');
  // interior
  r.ell(0, .96, .2, .38, .27, .24, '#5a1a5e');
  r.ell(0, .86 - open * .05, .22, .22, .12, .16, '#ee5fa0');
  r.ell(.0, .85, .34 + open * .04, .1, .07, .12, '#ff7fb5');
  // labio verde superior
  { const pts = []; for (let i = 0; i <= 12; i++) { const t = (i / 12) * PI; pts.push([-C(t) * .43, .99, .2 + S(t) * .22]); } r.line(pts, .065, '#55c534'); }
  // dientes superiores
  for (let i = 0; i < 6; i++) { const t = (i + .5) / 6 * PI; r.limb([-C(t) * .4, .96, .24 + S(t) * .2], [-C(t) * .4, .8, .26 + S(t) * .22], .05, .008, '#f7e2b4'); }
  r.pop();
  // mandíbula inferior (articulada)
  r.push({ pos: [0, bob, lunge], rot: [rec * .35, S(a.t * 1.4 + a.seed) * .08, 0], piv: [0, .66, -.1] });
  r.push({ rot: [open * .7, 0, 0], piv: [0, .86, -.08] });
  r.ell(0, .74, .1, .44, .2, .38, '#8a33ad');
  { const pts = []; for (let i = 0; i <= 12; i++) { const t = (i / 12) * PI; pts.push([-C(t) * .41, .79, .1 + S(t) * .26]); } r.line(pts, .065, '#55c534'); }
  for (let i = 0; i < 5; i++) { const t = (i + .5) / 5 * PI; r.limb([-C(t) * .38, .81, .14 + S(t) * .24], [-C(t) * .38, .96, .14 + S(t) * .24], .05, .008, '#f7e2b4'); }
  r.pop(); r.pop();
  if (ab > 0) r.glow(0, .9, .5, 1.0 * ab, '#ff7acb', .6);
};

/* ---------- CACTUS (pistolero) ---------- */
M.cactus = function (r, a) {
  const bob = S(a.t * 2.8 + a.seed) * .015, rec = strike(a.at), ab = a.ab >= 0 ? pulse(a.ab) : 0;
  for (let i = 0; i < 7; i++) { const g = i / 7 * 2 * PI; r.ell(S(g) * .38, .06, C(g) * .34, .12, .08, .1, i % 2 ? '#7a5a2c' : '#8c6a36'); }
  r.push({ pos: [0, bob, -rec * .08], rot: [-rec * .08, 0, 0] });
  r.ell(0, .62, 0, .34, .54, .31, '#7dcb3f');
  r.ell(-.08, .78, .1, .2, .3, .2, '#a8e866', { a: .45 });
  // costillas
  for (const x of [-.2, .2]) r.limb([x, .24, .24 - Math.abs(x) * .5], [x, 1.0, .22 - Math.abs(x) * .6], .022, .018, '#62ad2e', { a: .7 });
  // brazos
  for (const sx of [-1, 1]) {
    const up = ab * .25 + S(a.t * 3 + sx) * .02;
    r.limb([sx * .26, .64, 0], [sx * .5, .66, 0], .12, .12, '#7dcb3f');
    r.limb([sx * .5, .66, 0], [sx * .56, .96 + up, 0], .12, .11, '#7dcb3f');
    r.sph(sx * .56, 1.05 + up, 0, .11, '#8bd74a');
    for (const [dx, dy, dz] of [[1, .4, .6], [1, -.2, .8], [1, .9, -.4]]) r.limb([sx * .56 + sx * dx * .08, .9 + up + dy * .1, dz * .1], [sx * .56 + sx * dx * .2, .9 + up + dy * .2, dz * .22], .03, .004, '#e8742a');
  }
  // espinas
  const sp = [[-.22, .42, .24], [.24, .4, .24], [.0, .3, .3], [.3, .7, .1], [-.3, .75, .1], [-.26, 1.0, .1], [.25, 1.02, .1]];
  for (const p of sp) r.limb(p, [p[0] * 1.35, p[1] + .02, p[2] + .13], .035, .004, '#e8742a');
  // flor
  r.ell(0, 1.17, 0, .2, .06, .2, '#c93636');
  for (let i = 0; i < 7; i++) { const g = i / 7 * 2 * PI; r.push({ pos: [S(g) * .12, 1.2, C(g) * .12], rot: [0, g, 0] }); r.ell(0, 0, .06, .08, .04, .12, i % 2 ? '#d94242' : '#b72b2b'); r.pop(); }
  r.limb([-.03, 1.2, 0], [-.07, 1.38, 0], .012, .012, '#8b5a22'); r.sph(-.07, 1.4, 0, .035, '#ffc233');
  r.limb([.03, 1.2, 0], [.08, 1.36, 0], .012, .012, '#8b5a22'); r.sph(.08, 1.38, 0, .035, '#ffc233');
  // cara
  for (const sx of [-1, 1]) {
    r.ell(sx * .14, .84, .25, .09, .06, .05, '#f2e26a', { g: 1 });
    r.ell(sx * .13, .83, .29, .035, .04, .03, '#5a2a10', { g: 1 });
    r.limb([sx * .25, .96, .26], [sx * .05, .9, .3], .026, .02, '#3a7a1c');
  }
  nozzle(r, 0, .64, .28, .12, .1 - rec * .03, '#6fc033', rec);
  r.pop();
};

/* ---------- BONK CHOY (atacante cuerpo a cuerpo) ---------- */
M.bonk = function (r, a) {
  const bob = Math.abs(S(a.t * 3.2 + a.seed)) * .02, rec = strike(a.at), ab = a.ab >= 0 ? pulse(a.ab) : 0;
  const punch = a.at >= 0 ? S(Math.min(1, a.at * 2.2) * PI) : 0;
  const side = a.atSide || 1;
  r.ell(-.17, .06, .08, .15, .07, .2, '#7bc43a'); r.ell(.17, .06, .08, .15, .07, .2, '#7bc43a');
  r.push({ pos: [0, bob, 0], rot: [rec * .12, S(a.t * 1.5) * .04, 0], piv: [0, .2, 0] });
  r.ell(0, .5, 0, .4, .5, .36, '#b9e45e');
  r.ell(-.1, .66, .12, .22, .26, .2, '#d6f58a', { a: .5 });
  // hojas
  for (let i = 0; i < 7; i++) {
    const t = i / 6 * 2 - 1, ang = t * .85;
    r.push({ pos: [S(ang) * .12, .95, -.04 - Math.abs(t) * .06], rot: [-.35, 0, -ang * .9] });
    r.ell(0, .2, 0, .17 - Math.abs(t) * .03, .3 - Math.abs(t) * .06, .08, i % 2 ? '#3da92a' : '#35982a');
    r.limb([0, 0, .07], [0, .42, .07], .015, .008, '#237a1a');
    r.pop();
  }
  r.ell(0, 1.1, -.12, .3, .2, .16, '#2f9a27');
  // cara furiosa
  for (const sx of [-1, 1]) {
    r.ell(sx * .15, .68, .3, .105, .08, .06, '#f0f2c8', { g: 1 });
    r.ell(sx * .14 - sx * .01, .665, .35, .045, .05, .035, '#1b3a12', { g: 1 });
    r.limb([sx * .3, .79, .26], [sx * .04, .72, .34], .032, .022, '#3d8b22');
  }
  r.ell(.0, .47, .34, .05, .065, .03, '#eef0c8');
  r.line([[-.12, .5, .34], [-.06, .53, .36], [.06, .53, .36], [.12, .5, .34]], .016, '#3a5a1a');
  // brazos con guantes
  for (const sx of [-1, 1]) {
    const act = (sx === side) ? punch : 0, other = (sx !== side) ? punch : 0;
    const hand = [sx * (.52 - act * .14 - ab * .0), .62 + S(a.t * 3 + sx) * .02 + ab * .08, .12 + act * .55 + (ab > 0 ? .12 : 0) - other * .04];
    r.limb([sx * .3, .56, 0], [sx * .5, .46 - .05, .08], .09, .09, '#2f9a27');
    r.limb([sx * .5, .46, .08], hand, .09, .1, '#2f9a27');
    r.ell(hand[0], hand[1] + .02, hand[2] + .08, .17, .15, .17, '#2a8f26');
    r.ell(hand[0], hand[1] + .1, hand[2] + .13, .12, .06, .1, '#4cc23f', { a: .6 });
    r.ell(hand[0], hand[1] - .03, hand[2] - .06, .13, .13, .06, '#1f6e1d');
  }
  r.pop();
  if (ab > 0) r.glow(0, .7, .5, 1.0 * ab, '#b6ff6a', .6);
};

/* ---------- VAINA DE GUISANTES (múltiples tropas) ---------- */
M.peapod = function (r, a) {
  const bob = S(a.t * 3 + a.seed) * .02, rec = strike(a.at), ab = a.ab >= 0 ? pulse(a.ab) : 0;
  groundLeaves(r, a, '#37a12a', 4, .46, .19, .5);
  r.ell(0, .3, 0, .62, .2, .3, '#4fae34');
  // vaina abierta (mitades)
  r.ell(0, .46 + bob, -.06, .62, .27, .3, '#6cc23a');
  r.ell(0, .64 + bob, .02, .55, .09, .22, '#2f7a24');
  r.ell(0, .5 + bob, .26, .58, .2, .1, '#79cf45');
  // guisantes
  const pops = [-.3, 0, .3];
  pops.forEach((x, i) => {
    const hop = Math.max(0, S(a.t * 4 + i * 1.5)) * .02 + (ab > 0 ? S(Math.min(1, ab) * PI) * .18 : 0) + (a.at >= 0 && (i === Math.floor(a.at * 3)) ? .08 : 0);
    r.sph(x * 1.0, .78 + bob + hop, .02, .22, '#8be04a', { g: 1 });
    r.ell(x - .07, .86 + bob + hop, .18, .09, .07, .06, '#b9f27a', { a: .5 });
    for (const sx of [-1, 1]) r.eye(x + sx * .08, .82 + bob + hop, .18, .06, { look: [0, 0] });
    smile(r, x, .74 + bob + hop, .21, .05, .02, .01, '#2c5a14');
  });
  // zarcillos
  r.line([[.6, .4, -.1], [.7, .5, -.08], [.72, .62, -.1], [.66, .68, -.1], [.62, .62, -.1]], .025, '#5cb534');
  if (ab > 0) r.glow(0, .8, .2, 1.0 * ab, '#a8ff6a', .6);
};

/* ---------- Mini lanzaguisantes (brote invocado) ---------- */
M.sprout = function (r, a) {
  r.push({ s: .5 });
  M.peashooter(r, a);
  r.pop();
};

})(window);
