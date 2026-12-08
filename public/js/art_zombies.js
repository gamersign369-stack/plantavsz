/* ===========================================================
   MODELOS DE ZOMBIES (arcilla 2.5D) — rig compartido + accesorios
   =========================================================== */
(function (G) {
'use strict';
const E = G.Engine, H = G.ArtHelpers, M = G.Models;
const S = Math.sin, C = Math.cos, PI = Math.PI;
const { lit, dk, pulse, strike, onSurf, smile } = H;

const SKIN = '#8fb58a', SKIND = '#78a075';

function legs(r, a, o) {
  for (const sx of [-1, 1]) {
    const phs = a.ph + (sx > 0 ? 0 : PI);
    const sw = S(phs) * a.mv, lift = Math.max(0, C(phs)) * .09 * a.mv;
    const hip = [sx * .11, .44, 0], kn = [sx * .12, .25 + lift * .6, sw * .1 + .02], ft = [sx * .12, .09 + lift, sw * .2 + .04];
    r.limb(hip, kn, .105, .095, o.pants);
    r.limb(kn, ft, .095, .085, o.pants);
    r.ell(ft[0], ft[1] + .09, ft[2] + .02, .105, .05, .105, lit(o.pants, .12));   // dobladillo
    r.ell(ft[0], ft[1] - .015, ft[2] + .07, .125, .075, .18, o.shoe);
    r.ell(ft[0], ft[1] + .03, ft[2] + .12, .09, .05, .1, lit(o.shoe, .2), { a: .6 });
  }
}

function head(r, a, o, accessory) {
  const bite = strike(a.at), mo = (o.mouth == null ? .05 : o.mouth) + bite * .1 + (a.ab >= 0 ? pulse(a.ab) * .05 : 0);
  r.push({ pos: [0, 0, bite * .12 + (o.headZ || 0)], rot: [bite * .28 + .1 + S(a.t * 2 + a.seed) * .035, S(a.t * 1.3 + a.seed) * .1, S(a.t * 1.7 + a.seed) * .05], piv: [0, .86, 0], s: o.headS || 1.1 });
  const sk = o.skin || SKIN;
  r.ell(0, 1.04, 0, .31, .28, .29, sk);
  r.ell(0, 1.09, -.1, .26, .23, .2, sk);
  r.ell(-.09, 1.18, .12, .15, .08, .1, lit(sk, .28), { a: .5 });
  r.ell(0, .9, .1, .22, .12, .2, sk);                                // mandíbula
  if (!o.noEyes) {
    const red = o.redEyes;
    r.eye(-.15, 1.09, .22, .125, { white: red ? '#ffb0a0' : '#f7efb4', look: [.25, -.1], pupil: red ? .35 : .3, iris: red ? '#c41010' : '#111' });
    r.eye(.145, 1.12, .21, .1, { white: red ? '#ffb0a0' : '#f7efb4', look: [-.2, -.1], pupil: red ? .4 : .35, iris: red ? '#c41010' : '#111' });
  }
  r.ell(0, .985, .27, .045, .04, .035, SKIND);
  if (!o.noMouth) {
    r.ell(0, .88 - mo * .15, .245, .1, .03 + mo * .8, .05, '#43102a');
    r.ell(0, .85 - mo * .45, .26, .06, .02 + mo * .3, .03, '#e66a8a', { a: .9 });
    r.ell(-.04, .915 - mo * .05, .28, .02, .026, .015, '#f4e8b0'); r.ell(.035, .915 - mo * .05, .28, .018, .024, .015, '#f4e8b0');
    if (mo > .08) r.ell(.0, .82 - mo * .5, .27, .026, .022, .015, '#f4e8b0');
  }
  if (accessory) accessory(r);
  r.pop();
}

function torso(r, a, o) {
  const bob = Math.abs(S(a.ph)) * .02 * a.mv;
  r.ell(0, .65 + bob, 0, .27, .3, .19, o.jacket);
  r.ell(-.08, .78 + bob, .1, .13, .13, .1, lit(o.jacket, .22), { a: .45 });
  if (o.shirt !== false) r.ell(0, .66 + bob, .13, .11, .22, .09, o.shirt || '#efe7d2');
  if (o.tie !== false) {
    const cols = o.tieCols || ['#d9382b', '#fff0d8'];
    for (let i = 0; i < 5; i++) r.ell(0, .78 - i * .06 + bob, .2 + i * .004, .06 - i * .004, .033, .035, cols[i % 2], { f: 1 });
  }
  if (o.hem !== false) for (let i = 0; i < 5; i++) { const x = -.2 + i * .1; r.limb([x, .46, .0], [x + (i % 2 ? .02 : -.02), .36 - (i % 2) * .03, .02], .05, .012, o.jacket); }
  r.ell(0, .46, 0, .22, .06, .17, '#4a3016');
}

function hand(r, h, sk, open) {
  r.ell(h[0], h[1], h[2], .085, .075, .09, sk);
  for (let i = -1; i <= 1; i++) r.limb([h[0] + i * .035, h[1] - .01, h[2] + .04], [h[0] + i * .04, h[1] - .06 - (open ? .02 : 0), h[2] + .13], .028, .02, sk);
}

function arms(r, a, o, pose) {
  pose = pose || {};
  const atk = strike(a.at);
  for (const sx of [-1, 1]) {
    const phs = a.ph + (sx > 0 ? PI : 0);
    const sway = S(phs) * .05 * a.mv;
    const sh = [sx * .28, .8, 0];
    const reach = (pose.reach == null ? .34 : pose.reach) + atk * .1;
    const lift = (pose.lift == null ? 0 : pose.lift) + sway - atk * .3 + (a.ab >= 0 ? pulse(a.ab) * .15 : 0);
    const hd = pose.hands ? pose.hands(sx) : [sx * .27 + (pose.spread || 0) * sx, .6 + lift, reach];
    const el = [(sh[0] + hd[0]) / 2 + sx * .06, (sh[1] + hd[1]) / 2 - .09, (sh[2] + hd[2]) / 2 - .02];
    r.limb(sh, el, .09, .08, o.sleeve || o.jacket);
    r.limb(el, hd, .075, .065, (o.sleeveFull ? (o.sleeve || o.jacket) : (o.skin || SKIN)));
    if (!pose.noHands) hand(r, hd, o.skin || SKIN);
  }
}

function base(r, a, o, accessory, ahead, apose) {
  o = Object.assign({ skin: SKIN, jacket: '#b8702d', pants: '#2d4aa0', shoe: '#7a4a22' }, o);
  const hop = Math.abs(S(a.ph)) * .03 * a.mv;
  r.push({ pos: [0, hop, 0], rot: [.06 + a.mv * .08 + strike(a.at) * .1, S(a.ph) * .05 * a.mv, 0], piv: [0, .3, 0] });
  legs(r, a, o);
  torso(r, a, o);
  arms(r, a, o, apose);
  head(r, a, o, accessory);
  if (ahead) ahead(r);
  r.pop();
}

/* ---------- ZOMBI COMÚN (atacante) ---------- */
M.zombie = function (r, a) {
  base(r, a, {}, hd => {
    for (const [x, dx] of [[-.05, -.05], [.03, .02], [.1, .1]]) hd.limb([x, 1.3, 0], [x + dx, 1.46, -.04], .018, .006, '#2e2a20');
    hd.ell(.02, 1.27, -.02, .09, .05, .08, '#2e2a20');
  });
};

/* ---------- ZOMBI CONO (tanque) ---------- */
M.cone = function (r, a) {
  const ab = a.ab >= 0 ? pulse(a.ab) : 0;
  base(r, a, {}, hd => {
    hd.ell(0, 1.25, .0, .35, .05, .34, '#f0912a');
    hd.limb([0, 1.27, 0], [0, 1.78, 0], .27, .06, '#f39a2e');
    hd.ell(0, 1.52, 0, .17, .035, .17, '#f6f0df', { f: 1 });
    hd.ell(0, 1.62, 0, .125, .03, .125, '#f6f0df', { f: 1 });
    hd.ell(0, 1.78, 0, .05, .03, .05, '#c26f12');
  });
  if (ab > 0) r.glow(0, .9, .2, 1.1 * ab, '#ffc060', .55);
};

/* ---------- ZOMBI FUTBOLISTA (asesino) ---------- */
M.football = function (r, a) {
  const RED = '#dc3b3b', WH = '#f3e9d6';
  const o = { jacket: RED, pants: WH, shoe: '#55483f', tie: false, shirt: false, sleeve: RED, hem: false };
  r.push({ rot: [.08, 0, 0], piv: [0, 0, 0] });
  base(r, a, o, hd => {
    // casco
    hd.ell(0, 1.16, -.05, .35, .27, .3, RED);
    hd.ell(-.1, 1.27, .04, .2, .1, .14, '#f06a6a', { a: .5 });
    onSurf(hd, [0, 1.16, -.05], [.35, .27, .3], [.0, .8, .6], () => { hd.ell(0, 0, 0, .09, .08, .02, '#fff', { f: 1 }); hd.ell(-.03, 0, .01, .02, .025, .01, '#222', { f: 1 }); hd.ell(.03, 0, .01, .02, .025, .01, '#222', { f: 1 }); });
    onSurf(hd, [0, 1.16, -.05], [.35, .27, .3], [-.95, .1, .1], () => { hd.ell(0, 0, 0, .09, .08, .02, '#fff', { f: 1 }); });
    onSurf(hd, [0, 1.16, -.05], [.35, .27, .3], [.95, .1, .1], () => { hd.ell(0, 0, 0, .09, .08, .02, '#fff', { f: 1 }); });
    // rejilla
    for (let i = 0; i < 3; i++) hd.limb([-.28, .92 + i * .09, .27], [.28, .92 + i * .09, .27], .02, .02, '#f4f1ea');
    hd.limb([-.28, 1.1, .24], [-.25, .88, .28], .02, .02, '#f4f1ea'); hd.limb([.28, 1.1, .24], [.25, .88, .28], .02, .02, '#f4f1ea');
    hd.limb([0, 1.1, .3], [0, .88, .32], .02, .02, '#f4f1ea');
  }, () => {
    // hombreras
    for (const sx of [-1, 1]) { r.push({ pos: [sx * .38, .92, 0], rot: [0, 0, sx * .45] }); r.ell(0, 0, 0, .27, .09, .22, WH); r.ell(0, .05, 0, .22, .04, .17, '#fff', { a: .5 }); r.pop(); }
    onSurf(r, [0, .66, 0], [.27, .3, .19], [0, .1, 1], () => { r.ell(0, 0, 0, .1, .09, .02, '#fff', { f: 1 }); r.ell(-.035, 0, .01, .022, .028, .01, '#c33', { f: 1 }); r.ell(.035, 0, .01, .022, .028, .01, '#c33', { f: 1 }); });
    for (const sx of [-1, 1]) r.ell(sx * .12, .24, .03, .1, .09, .1, RED);
  }, { reach: .3, lift: .08, spread: .02 });
  r.pop();
};

/* ---------- ZOMBI CAJA SORPRESA (kamikaze) ---------- */
M.jack = function (r, a) {
  const arm = a.mana || 0, ab = a.ab >= 0 ? pulse(a.ab) : 0;
  const o = { jacket: '#7b46ad', pants: '#d9b43a', shoe: '#c43c3c', tie: false, shirt: '#f3e9d6', hem: false, skin: '#a4b89a' };
  base(r, a, o, hd => {
    for (const sx of [-1, 1]) { hd.sph(sx * .3, 1.12, -.02, .1, '#ff7a2a'); hd.sph(sx * .34, 1.2, -.04, .08, '#ff9a3a'); }
    hd.ell(0, .99, .29, .06, .055, .05, '#e83a3a', { g: 1 });  // nariz de payaso
  }, () => {
    // volantes del cuello
    for (let i = 0; i < 9; i++) { const g = i / 9 * 2 * PI; r.sph(S(g) * .2, .86, C(g) * .15, .07, i % 2 ? '#fff4d8' : '#ffd23a'); }
    // caja sorpresa
    const k = a.t * (6 + arm * 14);
    r.ell(0, .46, .4, .3, .2, .25, '#d9433b'); r.ell(0, .5, .4, .31, .06, .26, '#f2c230'); r.ell(0, .66, .4, .32, .05, .27, '#b8322d');
    for (const [x, y] of [[-.15, .4], [.12, .5], [0, .34], [-.2, .56]]) r.ell(x, y, .62, .05, .05, .02, '#ffe27a', { f: 1 });
    r.limb([.3, .46, .4], [.46, .46, .4], .025, .025, '#999');
    r.sph(.46, .46 + S(k) * .1, .4 + C(k) * .1, .04, '#f2c230');
    // resorte + payaso
    const h = .1 + ab * .5 + S(a.t * 5) * .015 * (1 + arm * 3);
    for (let i = 0; i < 5; i++) r.ell(0, .72 + i * h / 5, .4, .08, .02, .08, i % 2 ? '#c8c8d0' : '#8a8a96');
    r.sph(0, .76 + h + .08, .4, .12 + ab * .1, '#ff5a3a', { g: 1 });
    r.limb([.07, .82 + h, .4], [.12, .98 + h + ab * .1, .4], .012, .005, '#f2c230');
    if (arm > .5 || ab > 0) r.glow(0, .85 + h, .45, .5 + ab, '#ff6a3a', .5 + .3 * S(a.t * 16));
  }, { reach: .38, lift: -.06, spread: -.08 });
};

/* ---------- ZOMBI PIRATA PISTOLERO (pistolero) ---------- */
M.pirate = function (r, a) {
  const kick = strike(a.at);
  const o = { jacket: '#7a4a2a', pants: '#26264a', shoe: '#2a1a12', tie: false, shirt: '#f3e9d6', hem: true };
  base(r, a, o, hd => {
    hd.ell(0, 1.3, 0, .42, .06, .36, '#1e1e26');
    hd.ell(0, 1.38, -.02, .3, .14, .26, '#272732');
    hd.ell(0, 1.34, .24, .22, .12, .06, '#272732');
    hd.ell(0, 1.34, .29, .06, .06, .03, '#f2e8c0', { f: 1 });
    hd.ell(-.15, 1.09, .27, .12, .1, .04, '#111', { g: 1 });
    hd.limb([-.3, 1.2, .1], [.28, 1.24, .22], .012, .012, '#111');
    hd.limb([.0, .84, .27], [.0, .72, .28], .06, .04, '#3a2a1a');
  }, () => {
    for (let i = 0; i < 4; i += 2) r.ell(0, .8 - i * .08, .2, .2, .03, .03, '#d9382b', { f: 1 });
    r.ell(0, .5, .02, .26, .06, .2, '#d9382b');
    // gancho en la mano izquierda: reemplaza
  }, {
    reach: .3, lift: .02, noHands: true,
    hands: sx => sx > 0 ? [.3, .78 - kick * .0, .5 - kick * .18] : [-.3, .5, .3]
  });
  // pistola
  const g = [.3, .78, .5 - kick * .18];
  r.limb([g[0], g[1], g[2]], [g[0], g[1] + .0, g[2] + .36], .035, .03, '#3b3b44');
  r.limb([g[0], g[1] - .02, g[2] - .03], [g[0], g[1] - .15, g[2] - .06], .045, .05, '#b3742e');
  r.sph(g[0], g[1], g[2], .07, '#8fb58a'); r.ell(g[0], g[1] + .02, g[2] + .03, .055, .05, .05, '#8fb58a');
  if (kick > 0) r.glow(g[0], g[1], g[2] + .45, .5 * kick, '#ffd36a', .95);
  // garfio
  r.limb([-.3, .5, .3], [-.3, .5, .4], .04, .035, '#c8c8d0'); r.limb([-.3, .5, .4], [-.3, .38, .5], .03, .008, '#c8c8d0');
};

/* ---------- ZOMBI MAGO (mago) ---------- */
M.wizard = function (r, a) {
  const ab = a.ab >= 0 ? pulse(a.ab) : 0, at = strike(a.at);
  const ROBE = '#5a3aa8';
  r.push({ pos: [0, Math.abs(S(a.ph)) * .03 * a.mv, 0], rot: [.05 + a.mv * .06, 0, 0] });
  // túnica
  r.limb([0, .95, 0], [0, .16, .0], .27, .4, ROBE);
  r.ell(0, .62, .1, .3, .42, .24, '#6a48be', { a: .6 });
  r.ell(0, .56, .02, .3, .05, .3, '#f0c63a');
  for (const sx of [-1, 1]) r.ell(sx * .14, .08 + Math.max(0, S(a.ph + (sx > 0 ? 0 : PI))) * .05 * a.mv, .26, .1, .06, .15, '#3a2a60');
  for (const [x, y] of [[-.15, .7], [.14, .5], [-.08, .35], [.1, .78]]) r.ell(x, y, .3 - Math.abs(x) * .6, .035, .035, .02, '#ffe27a', { f: 1 });
  // brazos
  const staff = [.46, .75 + at * .05, .22 + at * .25];
  r.limb([-.28, .82, 0], [-.4, .62, .22], .085, .08, ROBE); r.limb([-.4, .62, .22], [-.2, .58, .36], .08, .075, ROBE); hand(r, [-.2, .58, .36], SKIN);
  r.limb([.28, .82, 0], [.4, .72, .1], .085, .08, ROBE); r.limb([.4, .72, .1], staff, .08, .075, ROBE); hand(r, staff, SKIN);
  // bastón
  r.limb([.46, 0, .22 + at * .25], [.46, 1.38, .22 + at * .25], .03, .03, '#6b4423');
  r.sph(.46, 1.46, .22 + at * .25, .1 + ab * .05, '#7fe8ff', { g: 1 });
  r.glow(.46, 1.46, .22 + at * .25, .4 + ab * .8 + at * .4, '#7fe8ff', .7);
  head(r, a, { skin: SKIN }, hd => {
    hd.ell(0, 1.29, 0, .43, .05, .4, '#4a2f94');
    hd.limb([0, 1.3, 0], [.06, 1.9, -.12], .29, .03, '#5a3aa8');
    hd.limb([.06, 1.9, -.12], [.2, 2.0, -.12], .035, .01, '#5a3aa8');
    hd.ell(0, 1.34, .02, .3, .035, .28, '#f0c63a');
    onSurf(hd, [0, 1.52, 0], [.2, .22, .2], [0, .1, 1], () => hd.ell(0, 0, 0, .07, .07, .02, '#ffe27a', { f: 1 }));
    for (let i = 0; i < 5; i++) hd.sph(S(i * .3 - .6) * .05, .84 - i * .07, .24 - i * .004, .08 - i * .01, '#f4f4f4');
  });
  r.pop();
};

/* ---------- ZOMBI ANIMADOR (apoyo) ---------- */
M.cheer = function (r, a) {
  const ab = a.ab >= 0 ? pulse(a.ab) : 0;
  const bounce = (Math.abs(S(a.t * 6 + a.seed)) * .06 * (1 + ab)) + Math.abs(S(a.ph)) * .03 * a.mv;
  const o = { jacket: '#ff5fa2', pants: '#f4f1e6', shoe: '#ff5fa2', skin: '#9ec29a', tie: false, shirt: false, hem: false };
  r.push({ pos: [0, bounce, 0] });
  // piernas (delgadas)
  for (const sx of [-1, 1]) {
    const sw = S(a.ph + (sx > 0 ? 0 : PI)) * a.mv;
    r.limb([sx * .1, .42, 0], [sx * .12, .09, sw * .15], .07, .06, o.skin);
    r.ell(sx * .12, .1, sw * .15 + .0, .075, .06, .075, '#fff');
    r.ell(sx * .12, .045, sw * .15 + .06, .09, .05, .15, '#ff5fa2');
  }
  r.ell(0, .62, 0, .22, .25, .16, '#ff5fa2');
  onSurf(r, [0, .66, 0], [.22, .25, .16], [0, .1, 1], () => { r.line([[-.05, .06, 0], [.05, .06, 0], [-.05, -.06, 0], [.05, -.06, 0]], .018, '#fff'); });
  r.ell(0, .45, 0, .3, .13, .3, '#ffd23a');
  r.ell(0, .4, 0, .32, .04, .32, '#ffe27a', { a: .8 });
  // pompones
  for (const sx of [-1, 1]) {
    const up = .45 + S(a.t * 6 + sx * 1.3) * .06 + ab * .25;
    const sh = [sx * .24, .78, 0], hd = [sx * .42, .6 + up * .6, .12];
    r.limb(sh, [sx * .38, .8 + up * .25, .04], .07, .065, o.skin); r.limb([sx * .38, .8 + up * .25, .04], hd, .065, .06, o.skin);
    for (let k = 0; k < 9; k++) { const g = k / 9 * 2 * PI; r.sph(hd[0] + S(g) * .09, hd[1] + .08 + C(g * 2) * .06, hd[2] + C(g) * .08, .075, k % 2 ? '#ffd23a' : '#ff5fa2', { g: 1 }); }
    r.sph(hd[0], hd[1] + .1, hd[2], .09, '#ffe27a');
  }
  head(r, a, { skin: o.skin, mouth: .09 }, hd => {
    hd.ell(0, 1.22, -.07, .33, .17, .29, '#f4d03f');
    hd.ell(-.1, 1.3, .0, .18, .07, .13, '#fff0a0', { a: .5 });
    hd.limb([0, 1.18, -.25], [0, .92, -.42], .08, .09, '#f4d03f');
    hd.sph(0, .84, -.42, .11, '#f4d03f');
    hd.limb([-.05, 1.28, .18], [.18, 1.18, .3], .12, .04, '#f4d03f');
    hd.limb([.08, 1.32, .0], [.2, 1.22, .05], .09, .035, '#ff5fa2');
  });
  r.pop();
};

/* ---------- ZOMBI MÉDICO (médico) ---------- */
M.medic = function (r, a) {
  const at = strike(a.at), ab = a.ab >= 0 ? pulse(a.ab) : 0;
  const o = { jacket: '#f2f3f7', pants: '#4fc0a0', shoe: '#e8e8ee', tie: false, shirt: '#4fc0a0', hem: true, skin: '#98bc94' };
  base(r, a, o, hd => {
    hd.ell(0, .91, .22, .17, .1, .1, '#9fd8f0');                    // mascarilla
    hd.limb([-.28, 1.0, .08], [-.15, .92, .2], .01, .01, '#9fd8f0'); hd.limb([.28, 1.0, .08], [.15, .92, .2], .01, .01, '#9fd8f0');
    hd.limb([-.28, 1.3, .0], [.28, 1.3, .0], .035, .035, '#d8dde5');
    hd.ell(0, 1.3, .12, .1, .1, .03, '#d0d8e0', { g: 1 }); hd.ell(0, 1.3, .15, .04, .04, .02, '#444', {});
    hd.limb([-.05, 1.3, -.1], [-.05, 1.4, -.06], .015, .006, '#bbb');
    hd.ell(0, 1.28, -.05, .26, .08, .24, '#e6eef2');
  }, () => {
    onSurf(r, [0, .66, 0], [.27, .3, .19], [-.45, .35, 1], () => { r.ell(0, 0, 0, .06, .018, .02, '#e23b3b', { f: 1 }); r.ell(0, 0, 0, .018, .06, .02, '#e23b3b', { f: 1 }); });
    r.ell(-.3, .35, .08, .1, .13, .1, '#dd3b3b'); r.ell(-.3, .35, .17, .05, .06, .02, '#fff', { f: 1 });  // bolso
  }, {
    reach: .3, noHands: true,
    hands: sx => sx > 0 ? [.28, .72 + at * .05, .42 + at * .2] : [-.27, .5, .22]
  });
  const g = [.28, .72 + at * .05, .42 + at * .2];
  hand(r, g, '#98bc94');
  r.limb([g[0], g[1] + .02, g[2]], [g[0], g[1] + .02, g[2] + .4], .045, .045, '#e3f2f8', { a: .85, g: 1 });
  r.limb([g[0], g[1] + .02, g[2] + .06], [g[0], g[1] + .02, g[2] + .34], .033, .033, '#4cff9a', { g: 1 });
  r.limb([g[0], g[1] + .02, g[2] + .4], [g[0], g[1] + .02, g[2] + .56], .01, .004, '#d0d0d8');
  r.glow(g[0], g[1] + .02, g[2] + .22, .22 + ab * .5, '#4cff9a', .45);
};

/* ---------- ZOMBOT (daño de área) ---------- */
M.zombot = function (r, a) {
  const at = strike(a.at), ab = a.ab >= 0 ? pulse(a.ab) : 0;
  const walk = S(a.ph) * a.mv, hop = Math.abs(S(a.ph)) * .04 * a.mv;
  const PANT = '#37479a', GREY = '#86a283', BODY = '#7b3f3f';
  r.push({ pos: [0, hop, 0], rot: [at * .22, S(a.ph) * .05 * a.mv, 0], piv: [0, .3, 0] });
  for (const sx of [-1, 1]) {
    const w = S(a.ph + (sx > 0 ? 0 : PI)) * a.mv;
    r.limb([sx * .22, .72, 0], [sx * .24, .16, w * .12], .2, .18, PANT);
    r.ell(sx * .24, .08, w * .12 + .1, .21, .1, .28, '#3a2418');
  }
  r.ell(0, 1.04, 0, .62, .6, .42, BODY);
  r.ell(-.18, 1.3, .12, .3, .2, .25, '#a05858', { a: .5 });
  r.ell(0, 1.34, .08, .5, .38, .34, '#7a9a78');
  // brazos
  for (const sx of [-1, 1]) {
    const hit = at * (sx > 0 ? 1 : .5);
    const sh = [sx * .68, 1.2, 0], el = [sx * .82, .88, .06], hd = [sx * .76, .42 - hit * .0 + ab * .6, .18 + hit * .5];
    r.limb(sh, el, .23, .2, GREY); r.limb(el, hd, .2, .17, GREY);
    r.sph(hd[0], hd[1] - .03, hd[2], .16, '#8fb085');
    for (let i = -1; i <= 1; i++) r.limb([hd[0] + i * .06, hd[1] - .08, hd[2] + .05], [hd[0] + i * .07, hd[1] - .22, hd[2] + .12], .045, .032, '#8fb085');
    for (const [k, c] of [[0, '#e23b3b'], [1, '#3b8ee2'], [2, '#3be27a']]) r.sph(sh[0] + sx * .13, 1.34 - k * .12, .12, .05, c, { g: 1 });
  }
  // cara
  r.ell(0, 1.34, .32, .4, .3, .1, '#86a283');
  const gl = .55 + ab * .8 + .15 * S(a.t * 5);
  for (const sx of [-1, 1]) {
    r.push({ pos: [sx * .19, 1.42, .4], rot: [0, 0, -sx * .35] });
    r.ell(0, 0, 0, .13, .08, .04, '#fff48a', { g: 1 });
    r.glow(0, 0, .05, gl * .2, '#fff060', .8);
    r.pop();
  }
  r.ell(0, 1.12, .4, .29, .075, .035, '#2a1410');
  for (let i = 0; i < 7; i++) r.ell(-.22 + i * .075, 1.115 + (i % 2) * .03, .43, .028, .035, .015, '#e8d070');
  // tubos de escape
  for (const sx of [-1, 1]) { r.limb([sx * .38, 1.5, -.14], [sx * .42, 1.74, -.12], .06, .06, '#c2c8d2'); r.limb([sx * .42, 1.74, -.12], [sx * .3, 1.84, -.04], .055, .05, '#c2c8d2'); }
  // piloto: mini zombi
  r.ell(0, 1.62, -.04, .22, .09, .2, '#9aa4b0');
  r.push({ pos: [0, 1.58, -.02], s: .42, rot: [0, 0, 0] });
  const wv = S(a.t * 4);
  r.ell(0, .62, 0, .22, .26, .16, '#7a7a88');
  r.ell(0, 1.0, 0, .3, .26, .27, '#e8b8a0');
  r.eye(-.13, 1.04, .2, .1, { white: '#fff6c0', look: [0, 0] }); r.eye(.13, 1.04, .2, .1, { white: '#fff6c0', look: [0, 0] });
  r.limb([.2, .74, 0], [.4, .95 + wv * .2, .1], .07, .06, '#e8b8a0'); r.limb([-.2, .74, 0], [-.4, .6, .1], .07, .06, '#e8b8a0');
  r.pop();
  r.pop();
};

/* ---------- ZOMBI DISCO (múltiples tropas) ---------- */
function disco(r, a, o) {
  o = Object.assign({ suit: '#f2c230', suit2: '#e8a21d', hair: '#5b3418', skin: '#9bbd95', scale: 1 }, o || {});
  const ab = a.ab >= 0 ? pulse(a.ab) : 0, at = strike(a.at);
  const dance = S(a.t * 5 + (a.seed || 0)) * .1;
  r.push({ pos: [0, Math.abs(S(a.t * 5 + a.seed)) * .04, 0], rot: [.04, dance * .5, dance * .3], piv: [0, .3, 0] });
  for (const sx of [-1, 1]) {
    const w = S(a.ph + (sx > 0 ? 0 : PI)) * a.mv;
    r.limb([sx * .1, .44, 0], [sx * .14, .12, w * .15], .1, .15, o.suit2);
    r.ell(sx * .14, .07, w * .15 + .06, .13, .07, .18, '#f4f1e6');
  }
  r.ell(0, .65, 0, .27, .3, .19, o.suit);
  r.ell(0, .68, .12, .13, .22, .1, '#f6f0df');
  for (let i = 0; i < 6; i++) { const t = i / 5; r.sph(S(t * PI - PI / 2) * .1, .78 - C(t * PI - PI / 2) * .12 * .6 - .0, .21, .018, '#ffd84a', { g: 1 }); }
  for (const sx of [-1, 1]) r.ell(sx * .1, .8, .16, .08, .09, .06, o.suit);
  // brazos: uno señala al cielo, otro en la cadera
  const up = ab + at;
  r.limb([.28, .8, 0], [.42, .98 + up * .1, .06], .09, .08, o.suit); r.limb([.42, .98 + up * .1, .06], [.5, 1.3 + up * .1, .12], .08, .06, o.skin); hand(r, [.5, 1.3 + up * .1, .12], o.skin);
  r.limb([-.28, .8, 0], [-.44, .58, .04], .09, .08, o.suit); r.limb([-.44, .58, .04], [-.28, .48, .1], .08, .07, o.skin); r.sph(-.27, .48, .1, .08, o.skin);
  head(r, a, { skin: o.skin, mouth: .07 }, hd => {
    // afro
    for (let i = 0; i < 16; i++) {
      const g = i / 16 * 2 * PI, ring = i % 2;
      hd.sph(S(g) * .3, 1.18 + ring * .06, C(g) * .26 - .05, .13, ring ? lit(o.hair, .08) : o.hair);
    }
    for (let i = 0; i < 6; i++) { const g = i / 6 * 2 * PI; hd.sph(S(g) * .15, 1.38, C(g) * .12 - .05, .13, lit(o.hair, .12)); }
    // gafas
    for (const sx of [-1, 1]) { hd.ell(sx * .15, 1.1, .26, .1, .075, .04, '#14141c', { g: 1 }); hd.ell(sx * .15, 1.1, .24, .115, .09, .03, '#e8b82a'); }
    hd.limb([-.05, 1.1, .27], [.05, 1.1, .27], .012, .012, '#e8b82a');
    hd.limb([-.0, .95, .27], [.0, .95, .27], .01, .01, o.hair);
    hd.ell(0, .945, .27, .09, .02, .02, o.hair);
  });
  if (ab > 0) r.glow(0, .8, .3, 1.0 * ab, '#ffe27a', .55);
  r.pop();
}
M.disco = function (r, a) { disco(r, a); };
M.dancer = function (r, a) { r.push({ s: .62 }); disco(r, a, { suit: '#e84a9a', suit2: '#b8307a', hair: '#2a1a40', skin: '#a8c4a0' }); r.pop(); };

/* ---------- ZOMBI PERIÓDICO (atacante, furia) ---------- */
M.newspaper = function (r, a) {
  const rage = a.rage ? 1 : 0, at = strike(a.at);
  const o = { jacket: rage ? '#e8e2d2' : '#6e7f9a', pants: '#5b6b45', shoe: '#4a3020', tie: false, shirt: false, hem: !rage, skin: SKIN, redEyes: rage, sleeve: rage ? '#e8e2d2' : '#6e7f9a' };
  base(r, a, o, hd => {
    if (!rage) {
      for (const sx of [-1, 1]) { const ring = []; for (let i = 0; i <= 12; i++) { const g = i / 12 * 2 * PI; ring.push([sx * .15 + S(g) * .1, 1.1 + C(g) * .095, .3]); } hd.line(ring, .014, '#3a3a44'); }
      hd.limb([-.05, 1.1, .3], [.05, 1.1, .3], .014, .014, '#3a3a44');
    }
    hd.limb([-.05, 1.3, 0], [-.02, 1.42, -.02], .016, .006, '#bbb'); hd.limb([.05, 1.3, 0], [.08, 1.4, -.02], .016, .006, '#bbb');
  }, null, rage ? { reach: .32, lift: .04, spread: .02 } : {
    reach: .3, noHands: true,
    hands: sx => [sx * .3, .62 + at * .1, .42]
  });
  if (!rage) {
    // el periódico
    r.ell(0, .72, .38, .4, .38, .04, '#ece6d2');
    r.ell(0, .72, .405, .37, .35, .02, '#f6f1e0');
    r.ell(0, .96, .42, .3, .05, .02, '#2b2b34', { f: 1 });
    for (let i = 0; i < 5; i++) { r.ell(-.18, .84 - i * .09, .425, .14, .014, .01, '#6a6a74', { f: 1 }); r.ell(.2, .84 - i * .09, .425, .13, .014, .01, '#6a6a74', { f: 1 }); }
    r.ell(0, .6, .425, .08, .08, .01, '#b8b8c0', { f: 1 });
    for (const sx of [-1, 1]) hand(r, [sx * .32, .56, .42], SKIN);
  } else {
    // restos del periódico rasgado a los lados
    r.ell(-.46, .22, .15, .14, .02, .1, '#ece6d2'); r.ell(.5, .18, .1, .12, .02, .09, '#ece6d2');
    r.glow(0, 1.1, .3, .5, '#ff3a2a', .35);
  }
};

/* ---------- OVEJA (hechizo del mago) ---------- */
M.sheep = function (r, a) {
  const hop = Math.abs(S(a.t * 7)) * .05;
  r.push({ pos: [0, hop, 0] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) r.limb([sx * .14, .2, sz * .15], [sx * .14, .02, sz * .15], .035, .03, '#2a2428');
  r.ell(0, .38, 0, .3, .24, .34, '#f6f1ea');
  for (let i = 0; i < 12; i++) { const g = i / 12 * 2 * PI; r.sph(S(g) * .24, .38 + C(g * 2) * .1, C(g) * .27, .13, i % 2 ? '#fff' : '#f0e8de'); }
  r.sph(0, .62, -.05, .14, '#fff');
  r.ell(0, .5, .38, .13, .15, .15, '#2a2428');
  for (const sx of [-1, 1]) { r.ell(sx * .15, .52, .34, .07, .035, .04, '#2a2428'); r.eye(sx * .06, .54, .5, .04, { white: '#fff', iris: '#111' }); }
  r.pop();
};

})(window);
