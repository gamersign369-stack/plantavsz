/* ===========================================================
   NÚCLEO: cámara TFT, tablero hexagonal, unidades, combate,
   IA, habilidades, rondas y flujo del juego
   =========================================================== */
(function (G) {
'use strict';
const D = G.Data, U = D.U;
let rng = Math.random; const rand = () => rng();
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const seedRng = seed => { rng = seed == null ? Math.random : mulberry(seed); };
const rnd = (a, b) => a + rand() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const pick = arr => arr[Math.floor(rand() * arr.length)];

/* ---------- geometría del tablero (9 de ancho x 18 de alto) ---------- */
const COLS = 9, ROWS = 18, HS = 50, HW = Math.sqrt(3) * HS, VS = 1.5 * HS;
const BW = COLS * HW + HW / 2, BH = (ROWS - 1) * VS + 2 * HS;
const hexXY = (c, r) => ({ x: (c + .5 + (r % 2 ? .5 : 0)) * HW, y: HS + r * VS });

/* ---------- cámara cenital fija con inclinación (perspectiva TFT) ---------- */
const CAM = { cx: 960, S: 1.1, k: 0.3, yBot: 888, yTop: 62 };
CAM.A = (CAM.yBot - CAM.yTop) * (1 + CAM.k) / CAM.k; CAM.Yh = CAM.yBot - CAM.A;
function proj(x, y, h) {
  if (S.flip) { x = BW - x; y = BH - y; } // vista girada 180° (jugador 2 en online)
  const u = clamp(y / BH, -.2, 1.2), d = 1 + CAM.k * (1 - u), sc = CAM.S / d;
  return [CAM.cx + (x - BW / 2) * sc, CAM.Yh + CAM.A / d - (h || 0) * sc, sc];
}
function unproj(sx, sy) {
  const d = CAM.A / (sy - CAM.Yh), u = 1 - (d - 1) / CAM.k, sc = CAM.S / d;
  return { x: (sx - CAM.cx) / sc + BW / 2, y: u * BH };
}
function hexAt(wx, wy) { // hexágono más cercano
  let best = null, bd = 1e9;
  const r0 = clamp(Math.round((wy - HS) / VS), 0, ROWS - 1);
  for (let r = Math.max(0, r0 - 1); r <= Math.min(ROWS - 1, r0 + 1); r++)
    for (let c = 0; c < COLS; c++) {
      const p = hexXY(c, r), d = (p.x - wx) ** 2 + (p.y - wy) ** 2;
      if (d < bd) { bd = d; best = { c, r }; }
    }
  return bd < (HS * 1.05) ** 2 ? best : null;
}

/* ---------- estado ---------- */
const S = {
  screen: 'title', side: 'plant', round: 1, lives: 3, phase: 'select',
  bench: new Array(10).fill(null), units: [], projs: [], fxs: [], timers: [], zones: [], lasers: [],
  fallen: [[], []], picksLeft: 0, offers: [], cap: 3, time: 0, combatT: 0, endT: 0,
  result: null, msg: null, msgT: 0, selected: null, speed: 1, enemySpec: null, banner: null, bannerT: 0, stats: { kills: 0 },
  diff: 'hard', maxLives: 3, items: [], boosts: [], shop: null, selBoost: { l2: false, eq: false, rerolls: 0 }, vegePick: false
};
let UID = 1;

/* ---------- creación de unidades ---------- */
function makeUnit(id, team, star, hpS, dmgS) {
  const d = U[id];
  const u = {
    uid: UID++, id, d, team, star: star || 1, hpS: hpS || 1, dmgS: dmgS || 1,
    x: 0, y: 0, home: null, c: -1, r: -1,
    ph: Math.random() * 6, mvA: 0, yaw: team === 0 ? .35 : -.35, tgtYaw: 0, seed: Math.random() * 10,
    spawnT: 0, hurt: 0, deadT: 0, items: [], bonus: { hp: 0, dmg: 0 }, vege: false
  };
  computeBase(u);
  resetCombatState(u);
  return u;
}
function computeBase(u) {
  const st = Math.pow(1.8, u.star - 1), dm = Math.pow(1.6, u.star - 1);
  const vg = u.vege ? 1.2 : 1;
  u.maxHp = Math.round((u.d.hp * st * u.hpS + u.bonus.hp) * vg);
  u.baseDmg = (u.d.dmg * 1.5 * dm * u.dmgS + u.bonus.dmg) * vg;
  u.healAmt = (u.d.heal || 0) * 1.3 * dm * u.dmgS * vg;
}
function resetCombatState(u) {
  u.hp = u.maxHp; u.mana = 0; u.dead = false; u.deadT = 0; u.shield = 0; u.shieldT = 0; u.buffs = []; u.perm = { dmg: 0 };
  u.stun = 0; u.slow = 0; u.slowV = 0; u.poly = 0; u.taunt = 0; u.tauntBy = 0; u.armorShred = 0; u.lifesteal = 0; u.rage = 0;
  u.syn = { dmg: 0, aps: 0, mana: 0, hp: 0, heal: 0, kami: 0, spd: 0, summon: 0 };
  u.act = null; u.cd = rnd(.1, .5); u.target = null; u.retarget = 0; u.dash = null; u.atP = -1; u.abP = -1;
  u.rushT = u.d.rush ? 2.6 : 0; u.leapDone = !u.d.leap; u.kamiArmed = false; u.owner = u.owner || null;
  u.pendingHeal = 0; u.tauntAura = 0;
  u.it = { crit: 0, ls: 0, regen: 0, revive: 0, half: 0, halfAps: 0 }; u.inv = 0; u.reviveT = 0; u.revivedOnce = false; u.halfUsed = false;
}

/* ---------- estadísticas efectivas ---------- */
function buffSum(u, k) { let v = 0; for (const b of u.buffs) if (b.k === k) v += b.v; return v; }
function sAps(u) { let m = 1 + u.syn.aps + buffSum(u, 'aps'); if (u.slow > 0) m *= (1 - u.slowV); return Math.max(.15, u.d.aps * m); }
function sDmg(u) { return u.baseDmg * Math.max(.2, 1 + u.syn.dmg + u.perm.dmg + buffSum(u, 'dmg')) * overtime(); }
function sSpd(u) {
  let m = 1 + u.syn.spd + buffSum(u, 'spd'); if (u.slow > 0) m *= (1 - u.slowV);
  if (u.rushT > 0) m *= 2.2; return u.d.speed * 1.45 * Math.max(.2, m);
}
function sArmor(u) { return Math.max(-30, u.d.armor + buffSum(u, 'armor') - (u.armorShred || 0)); }
function overtime() { return S.combatT > 40 ? 1 + (S.combatT - 40) * .05 : 1; }
const alive = u => !u.dead;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const foes = u => S.units.filter(e => !e.dead && e.team !== u.team);
const friends = u => S.units.filter(e => !e.dead && e.team === u.team);

/* ---------- daño / cura / estados ---------- */
function dealDamage(src, t, amt, o) {
  if (!t || t.dead || amt <= 0) return 0;
  o = o || {};
  if (t.inv > 0) { if (amt >= 6) G.FX.text(t.x, t.y, 100 * t.d.size, '¡INMUNE!', '#ffe14a', 18); return 0; }
  const type = o.type || (src && src.d.dmgType === 'magic' ? 'magic' : 'phys');
  let a = amt;
  if (type === 'phys') a *= 100 / (100 + sArmor(t));
  if (S.combatT > 40) a *= 1 + (S.combatT - 40) * .03;
  if (t.shield > 0) { const s = Math.min(t.shield, a); t.shield -= s; a -= s; }
  t.hp -= a; t.hurt = .16;
  const ls = src ? (src.lifesteal || 0) + (src.it ? src.it.ls : 0) : 0;
  if (ls > 0 && !o.noLeech && src !== t) healUnit(src, src, a * ls, true);
  if (t.it && t.it.half && !t.halfUsed && t.hp > 0 && t.hp <= t.maxHp * .5 && t.d.ab && !t.d.minion) {
    t.halfUsed = true; t.mana = t.d.manaMax; if (t.it.halfAps) addBuff(t, 'aps', t.it.halfAps, 5);
    G.FX.text(t.x, t.y, 130, '¡ENERGÍA AL MÁXIMO!', '#8fe8ff', 20); G.FX.ring(t.x, t.y, 10, 70, '#8fe8ff', .5);
  }
  if (amt >= 6) G.FX.text(t.x, t.y, 90 * t.d.size, Math.round(a + (amt - a > 0 ? 0 : 0)), type === 'magic' ? '#d9a0ff' : (o.crit ? '#ff6a4a' : '#fff'), o.big ? 30 : o.crit ? 26 : 20);
  if (!o.silent) G.Audio.sfx('hit');
  if (t.hp <= 0) kill(t, src);
  return a;
}
function healUnit(src, t, amt, quiet) {
  if (!t || t.dead) return;
  const a = amt * (1 + (src && src.syn ? src.syn.heal : 0));
  const real = Math.min(t.maxHp - t.hp, a);
  t.hp += real;
  if (real >= 4) G.FX.text(t.x, t.y, 95 * t.d.size, '+' + Math.round(real), '#6dff9a', 20);
  if (!quiet) G.FX.burst(t.x, t.y, 60, 5, '#6dff9a', { speed: 40, size: 6, life: .8, up: 60, glow: 1 });
}
function addShield(t, amt, dur) { t.shield = Math.max(t.shield, amt); t.shieldT = dur; G.FX.ring(t.x, t.y, 20, 60, '#8fd8ff', .5); G.Audio.sfx('shield'); }
function addBuff(t, k, v, dur) { t.buffs.push({ k, v, t: dur }); }
function stun(t, d) { if (!t.dead) { t.stun = Math.max(t.stun, d); t.act = null; t.dash = null; } }
function slowUnit(t, v, d) { t.slow = Math.max(t.slow, d); t.slowV = Math.max(t.slowV * (t.slow > 0 ? 1 : 0), v); }
function kill(t, src) {
  if (t.dead) return;
  t.dead = true; t.deadT = 0; t.act = null; t.dash = null;
  G.FX.burst(t.x, t.y, 40, 10, t.team === 0 ? '#8bd04a' : '#9a7ac0', { speed: 90, size: 9, life: .7, up: 70 });
  G.Audio.sfx('die');
  if (t.it && t.it.revive && !t.revivedOnce) { t.revivedOnce = true; t.reviveT = 2.6; }
  if (!t.d.minion) S.fallen[t.team].push(t);
  if (src && src.team === 0 && t.team === 1) S.stats.kills++;
}
const later = (t, fn) => S.timers.push({ t, fn });

/* ---------- proyectiles ---------- */
function shoot(u, t, o) {
  const p = {
    x: u.x, y: u.y, h: 60 * u.d.size, target: t, tx: t.x, ty: t.y, speed: o.speed || 520, col: o.col || u.d.pcol || '#7bdc34', size: o.size || 9,
    kind: o.kind || 'orb', onHit: o.onHit, trail: [], life: 3, spin: 0
  };
  S.projs.push(p); return p;
}
function updateProjs(dt) {
  for (let i = S.projs.length - 1; i >= 0; i--) {
    const p = S.projs[i];
    if (p.target && !p.target.dead) { p.tx = p.target.x; p.ty = p.target.y; }
    const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
    const step = p.speed * dt; p.life -= dt; p.spin += dt * 12;
    p.trail.push([p.x, p.y, p.h]); if (p.trail.length > 7) p.trail.shift();
    p.h += (45 - p.h) * Math.min(1, dt * 6);
    if (d <= step + 14 || p.life <= 0) { if (p.onHit) p.onHit(p.target); S.projs.splice(i, 1); continue; }
    p.x += dx / d * step; p.y += dy / d * step;
  }
}

/* ---------- zonas persistentes (nubes, ventisca) ---------- */
function addZone(o) { o.t = 0; o.tick = 0; S.zones.push(o); return o; }
function updateZones(dt) {
  for (let i = S.zones.length - 1; i >= 0; i--) {
    const z = S.zones[i]; z.t += dt; z.tick -= dt;
    if (z.t >= z.dur) { S.zones.splice(i, 1); continue; }
    if (S.phase !== 'combat') { S.zones.splice(i, 1); continue; }
    if (z.tick <= 0) {
      z.tick = z.every || .5;
      const list = z.owner.team === 0 ? S.units.filter(e => !e.dead && e.team === 1) : S.units.filter(e => !e.dead && e.team === 0);
      for (const e of list) if (Math.hypot(e.x - z.x, e.y - z.y) <= z.r) z.hit(e, z);
    }
    if (Math.random() < dt * (z.dens || 14)) {
      const a = Math.random() * 6.28, rr = Math.sqrt(Math.random()) * z.r;
      G.FX.burst(z.x + Math.cos(a) * rr, z.y + Math.sin(a) * rr, 10, 1, z.col, { speed: 12, size: z.psize || 14, life: 1.1, up: 28, soft: 1 });
    }
  }
}

/* ---------- sinergias por rol ---------- */
function applySynergies() {
  for (const team of [0, 1]) {
    const mine = S.units.filter(u => u.team === team && !u.d.minion);
    const cnt = {}; for (const u of mine) cnt[u.d.role] = (cnt[u.d.role] || 0) + 1;
    const tier = r => (cnt[r] >= 3 ? 2 : cnt[r] >= 2 ? 1 : 0);
    for (const u of mine.concat(S.units.filter(e => e.team === team && e.d.minion))) {
      const s = u.syn;
      if (tier('atacante')) s.dmg += tier('atacante') === 2 ? .35 : .15;
      if (tier('pistolero')) s.aps += tier('pistolero') === 2 ? .4 : .2;
      if (tier('mago')) s.mana += tier('mago') === 2 ? 1 : .5;
      if (tier('apoyo')) u.maxHp = Math.round(u.maxHp * (tier('apoyo') === 2 ? 1.2 : 1.1));
      if (tier('tanque') && u.d.role === 'tanque') u.maxHp = Math.round(u.maxHp * (tier('tanque') === 2 ? 1.4 : 1.2));
      if (tier('medico')) s.heal += tier('medico') === 2 ? .6 : .3;
      if (tier('kamikaze')) s.kami += tier('kamikaze') === 2 ? .6 : .3;
      if (tier('asesino')) s.spd += tier('asesino') === 2 ? .4 : .2;
      if (tier('tropas')) s.summon += tier('tropas');
      if (tier('area') && u.d.role === 'area') s.dmg += tier('area') === 2 ? .3 : .15;
      u.hp = u.maxHp;
    }
  }
}
function synergyList(team) {
  const mine = S.units.filter(u => u.team === team && !u.d.minion && u.c >= 0 || (u.team === team && !u.d.minion && S.phase === 'combat'));
  const cnt = {}; for (const u of mine) cnt[u.d.role] = (cnt[u.d.role] || 0) + 1;
  return cnt;
}
const SYN_TEXT = {
  atacante: ['+15% daño', '+35% daño'], pistolero: ['+20% vel. ataque', '+40% vel. ataque'], mago: ['+50% energía', '+100% energía'],
  tanque: ['+20% vida tanques', '+40% vida tanques'], apoyo: ['+10% vida aliados', '+20% vida aliados'], medico: ['+30% curación', '+60% curación'],
  kamikaze: ['+30% explosión', '+60% explosión'], area: ['+15% daño área', '+30% daño área'], asesino: ['+20% velocidad', '+40% velocidad'],
  tropas: ['+1 invocación', '+2 invocaciones']
};

/* ---------- objetivos ---------- */
const SQUISHY = { pistolero: 1, mago: 1, apoyo: 1, medico: 1, tropas: 1 };
function pickTarget(u) {
  const fl = foes(u); if (!fl.length) return null;
  if (u.taunt > 0) { const tt = S.units.find(e => e.uid === u.tauntBy && !e.dead); if (tt) return tt; }
  if (u.d.dmgType === 'heal') {
    const fr = friends(u).filter(f => f.hp < f.maxHp * .94 && f !== u && dist(u, f) <= (u.d.range + 2.5) * HW);
    if (fr.length) { fr.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp); return fr[0]; }
  }
  if (u.d.role === 'asesino') {
    const sq = fl.filter(e => SQUISHY[e.d.role]);
    const pool = sq.length ? sq : fl;
    pool.sort((a, b) => (a.hp + a.shield) - (b.hp + b.shield));
    if (u.rushT > 0 || dist(u, pool[0]) < 6 * HW) return pool[0];
  }
  let best = null, bd = 1e9;
  for (const e of fl) { const d = dist(u, e) - (e.poly > 0 ? 40 : 0); if (d < bd) { bd = d; best = e; } }
  return best;
}

/* ---------- ataque básico ---------- */
function startAttack(u, t) {
  const aps = sAps(u), dur = Math.min(.6, .95 / aps);
  u.act = { kind: 'atk', t: 0, dur, hitAt: .42, target: t, done: false };
  u.cd = 1 / aps; u.atSide = -(u.atSide || 1);
}
function basicHit(u, t) {
  if (!t || t.dead) { return; }
  const d = u.d, crit = !!(u.it && u.it.crit > 0 && rand() < u.it.crit), dmg = sDmg(u) * (crit ? 2 : 1), K = d.atk;
  const gain = () => { u.mana = Math.min(u.d.manaMax, u.mana + d.manaGain * (1 + u.syn.mana)); };
  if (K === 'heal') {
    if (t.team === u.team) { healUnit(u, t, u.healAmt, false); G.FX.beam(u.x, u.y, 60, t.x, t.y, 50, '#6dff9a', .25, 8); G.Audio.sfx('heal'); }
    else { shoot(u, t, { speed: 520, size: 8, onHit: tt => dealDamage(u, tt, u.baseDmg * 1.0, { type: 'magic' }) }); }
    gain(); return;
  }
  const hasRange = d.range > 2.2;
  if (K === 'slam') {
    const c = t; G.FX.ring(c.x, c.y, 10, HW * 1.5, '#d8c8a0', .45); G.FX.burst(c.x, c.y, 10, 12, '#bda78a', { speed: 120, size: 12, life: .6, soft: 1 });
    G.FX.shake(5); G.Audio.sfx('slam');
    for (const e of foes(u)) if (Math.hypot(e.x - c.x, e.y - c.y) <= HW * 1.35) dealDamage(u, e, dmg, { crit });
    gain(); return;
  }
  if (K === 'fume') {
    const ang = Math.atan2(t.y - u.y, t.x - u.x), len = (d.range + .6) * HW;
    G.Audio.sfx('magic');
    for (let i = 0; i < 8; i++) later(i * .02, () => G.FX.burst(u.x + Math.cos(ang) * (i * len / 8), u.y + Math.sin(ang) * (i * len / 8), 50, 2, '#c98aff', { speed: 25, size: 18, life: .7, soft: 1, up: 20 }));
    for (const e of foes(u)) {
      const rx = e.x - u.x, ry = e.y - u.y, proj = rx * Math.cos(ang) + ry * Math.sin(ang), perp = Math.abs(-rx * Math.sin(ang) + ry * Math.cos(ang));
      if (proj > 0 && proj < len && perp < HW * .85) dealDamage(u, e, dmg, { type: 'magic', silent: true, crit });
    }
    gain(); return;
  }
  if (!hasRange) {
    if (dist(u, t) > (d.range + .9) * HW) { gain(); return; }
    G.FX.burst(t.x, t.y, 50, 4, '#fff', { speed: 70, size: 5, life: .35, glow: 1 });
    if (K === 'bite') G.Audio.sfx('bite');
    dealDamage(u, t, dmg, { crit });
    if (u.d.kami) { /* chispazo */ }
    gain(); return;
  }
  const kind = K === 'spike' ? 'spike' : K === 'bullet' ? 'bullet' : 'orb';
  G.Audio.sfx(K === 'ice' ? 'ice' : K === 'magic' || K === 'sun' ? 'magic' : K === 'bullet' ? 'shoot' : 'pea');
  shoot(u, t, {
    kind, speed: K === 'bullet' ? 900 : K === 'spike' ? 760 : 520, size: K === 'spike' ? 8 : 9,
    onHit: tt => {
      if (tt.dead) return;
      dealDamage(u, tt, dmg, { crit });
      if (K === 'ice') slowUnit(tt, .3, 1.8);
      G.FX.burst(tt.x, tt.y, 50, 5, u.d.pcol || '#fff', { speed: 60, size: 6, life: .4, glow: 1 });
    }
  });
  gain();
}

/* ---------- habilidades ---------- */
const enemiesIn = (u, x, y, r) => foes(u).filter(e => Math.hypot(e.x - x, e.y - y) <= r);
const alliesIn = (u, r) => friends(u).filter(f => dist(u, f) <= r);
const nearestN = (u, n, r) => foes(u).filter(e => dist(u, e) <= r).sort((a, b) => dist(u, a) - dist(u, b)).slice(0, n);
function explode(u, radius, dmg, stunD, col) {
  const k = 1 + u.syn.kami;
  G.FX.explosion(u.x, u.y, radius, col || '#ffb84a'); G.FX.shake(12); G.Audio.sfx('boom');
  for (const e of enemiesIn(u, u.x, u.y, radius)) { dealDamage(u, e, dmg * k, { type: 'true', big: 1 }); stun(e, stunD); }
  u.hp = 0; u.mana = 0; kill(u, u);
}
function summon(u, id, n, max) {
  const have = S.units.filter(m => !m.dead && m.owner === u.uid).length;
  n += u.syn.summon;
  for (let i = 0; i < n && have + i < max; i++) {
    const m = makeUnit(id, u.team, 1, 1, 1);
    m.maxHp = Math.round(u.maxHp * .38); m.hp = m.maxHp; m.baseDmg = u.baseDmg * .75; m.owner = u.uid; m.syn = Object.assign({}, u.syn);
    const a = rand() * 6.28;
    m.x = clamp(u.x + Math.cos(a) * 70, 30, BW - 30); m.y = clamp(u.y + Math.sin(a) * 70, 30, BH - 30); m.spawnT = .01; m.c = -2;
    S.units.push(m);
    G.FX.burst(m.x, m.y, 20, 8, id === 'sprout' ? '#9be34b' : '#ffd23a', { speed: 80, size: 7, life: .6, up: 60, glow: 1 });
  }
  G.Audio.sfx('summon');
}
function dashTo(u, x, y, dur, arc, onEnd) { u.dash = { fx: u.x, fy: u.y, tx: x, ty: y, t: 0, dur, arc: arc || 0, onEnd }; }

const ABIL = {
  rafaga: { wind: .35, fn(u, t) {
    G.Audio.sfx('cast');
    for (let i = 0; i < 8; i++) later(i * .09, () => {
      if (u.dead) return;
      const pool = enemiesIn(u, t.x, t.y, HW * 2.6).concat([t]); const tg = pick(pool.filter(alive));
      if (tg) shoot(u, tg, { speed: 780, size: 8, onHit: tt => { if (!tt.dead) dealDamage(u, tt, sDmg(u) * .62, {}); } });
      G.Audio.sfx('pea');
    });
  } },
  combo: { wind: .2, fn(u, t) {
    const list = nearestN(u, 3, HW * 2.2); if (!list.length) list.push(t);
    for (let i = 0; i < 4; i++) later(i * .1, () => {
      if (u.dead) return; u.atSide = -(u.atSide || 1); u.act && (u.act.punch = i);
      for (const e of list) if (!e.dead) { dealDamage(u, e, sDmg(u) * .95, {}); G.FX.burst(e.x, e.y, 50, 3, '#fff', { speed: 70, size: 6, life: .3, glow: 1 }); }
    });
    later(.45, () => { u.perm.dmg += .5; G.FX.text(u.x, u.y, 120, 'DAÑO +0.5', '#ffe14a', 22); G.FX.ring(u.x, u.y, 10, 70, '#ffe14a', .5); });
  } },
  perforante: { wind: .5, fn(u, t) {
    const ang = Math.atan2(t.y - u.y, t.x - u.x), len = 9 * HW;
    G.Audio.sfx('laser'); G.FX.spike(u.x, u.y, ang, len);
    later(.12, () => { for (const e of foes(u)) {
      const rx = e.x - u.x, ry = e.y - u.y, pr = rx * Math.cos(ang) + ry * Math.sin(ang), pe = Math.abs(-rx * Math.sin(ang) + ry * Math.cos(ang));
      if (pr > 0 && pr < len && pe < HW * .75) { dealDamage(u, e, sDmg(u) * 4, { big: 1, crit: 1 }); G.FX.burst(e.x, e.y, 50, 8, '#ffb347', { speed: 100, size: 6, life: .5, glow: 1 }); }
    } });
  } },
  ventisca: { wind: .45, fn(u, t) {
    const cx = t.x, cy = t.y, R = HW * 2.2;
    G.Audio.sfx('ice'); G.FX.ring(cx, cy, 10, R, '#aeeaff', .6);
    for (const e of enemiesIn(u, cx, cy, R)) { dealDamage(u, e, sDmg(u) * 3.4, { type: 'magic', big: 1 }); slowUnit(e, .5, 4); stun(e, 1.5); e.frozen = 1.5; }
    addZone({ owner: u, x: cx, y: cy, r: R, dur: 3.2, every: .5, col: '#e8faff', psize: 16, dens: 30, hit: e => { dealDamage(u, e, sDmg(u) * .6, { type: 'magic', silent: true }); slowUnit(e, .4, 1); } });
  } },
  caparazon: { wind: .3, fn(u) {
    addShield(u, 450 * Math.pow(1.6, u.star - 1), 6);
    G.FX.ring(u.x, u.y, 10, HW * 3, '#ffd88a', .6);
    for (const e of foes(u)) if (dist(u, e) <= HW * 3.2) { e.taunt = 3; e.tauntBy = u.uid; }
    G.FX.text(u.x, u.y, 130, '¡PROVOCAR!', '#ffd88a', 22);
  } },
  solar: { wind: .4, fn(u) {
    G.Audio.sfx('magic'); G.FX.ring(u.x, u.y, 10, HW * 3.5, '#ffe14a', .7); G.FX.rays(u.x, u.y, '#ffe14a');
    for (const f of alliesIn(u, HW * 3.5)) { addBuff(f, 'aps', 1, 5); f.mana = Math.min(f.d.manaMax - 1, f.mana + 25); healUnit(u, f, 60 * Math.pow(1.6, u.star - 1), true); G.FX.burst(f.x, f.y, 60, 6, '#ffe14a', { speed: 50, size: 7, life: .8, up: 70, glow: 1 }); }
  } },
  gel: { wind: .4, fn(u) {
    G.Audio.sfx('heal'); G.FX.ring(u.x, u.y, 10, HW * 3.5, '#8affb0', .7);
    for (const f of alliesIn(u, HW * 3.5)) { healUnit(u, f, 160 * Math.pow(1.6, u.star - 1)); f.shield = Math.max(f.shield, 80); f.shieldT = 5; }
  } },
  minaatomica: { wind: .35, fn(u) { explode(u, HW * 1.8, u.baseDmg * 11, 1.2, '#ffb84a'); } },
  nube: { wind: .4, fn(u, t) {
    G.Audio.sfx('magic'); G.FX.ring(t.x, t.y, 10, HW * 2.3, '#b05ae6', .6);
    addZone({ owner: u, x: t.x, y: t.y, r: HW * 2.3, dur: 5, every: .5, col: '#a64fe0', psize: 22, dens: 26, hit: e => { dealDamage(u, e, sDmg(u) * .9, { type: 'magic', silent: true }); e.armorShred = 18; e.shredT = 1.2; } });
  } },
  devorar: { wind: .35, fn(u, t) {
    if (t.dead) return;
    G.Audio.sfx('bite'); G.FX.burst(t.x, t.y, 50, 14, '#ff7acb', { speed: 120, size: 8, life: .6, glow: 1 });
    const low = t.hp < t.maxHp * .35;
    const d = low ? t.hp + t.shield + 1 : Math.min(1400, t.maxHp * .45);
    const real = dealDamage(u, t, d, { type: 'true', big: 1, crit: 1, noLeech: true });
    healUnit(u, u, real * .5);
    u.cd = 1.2; if (u.act) u.act.dur += .5;
    if (low) G.FX.text(t.x, t.y, 130, '¡DEVORADO!', '#ff7acb', 24);
  } },
  brotes: { wind: .4, fn(u) { summon(u, 'sprout', 3, 6); } },
  mordisco: { wind: .3, fn(u, t) {
    if (t.dead) return; G.Audio.sfx('bite'); u.lifesteal = 1;
    dealDamage(u, t, sDmg(u) * 2.2, { big: 1, crit: 1 }); u.lifesteal = 0;
    G.FX.burst(t.x, t.y, 60, 10, '#c0102a', { speed: 100, size: 6, life: .5 });
  } },
  furia: { wind: .3, fn(u) {
    u.rage = 6; addBuff(u, 'aps', 2, 6); addBuff(u, 'spd', .5, 6);
    G.FX.ring(u.x, u.y, 10, 90, '#ff4a3a', .6); G.FX.text(u.x, u.y, 130, '¡FURIA!', '#ff6a4a', 24);
    for (let i = 0; i < 12; i++) G.FX.burst(u.x, u.y, 60, 1, '#ece6d2', { speed: 130, size: 9, life: .9, up: 80 });
  } },
  embestida: { wind: .25, fn(u, t) {
    const ang = Math.atan2(t.y - u.y, t.x - u.x), len = Math.min(dist(u, t) + 30, 5 * HW);
    const tx = clamp(u.x + Math.cos(ang) * len, 30, BW - 30), ty = clamp(u.y + Math.sin(ang) * len, 30, BH - 30);
    const hitSet = new Set(); addShield(u, 350 * Math.pow(1.6, u.star - 1), 5);
    u.dash = { fx: u.x, fy: u.y, tx, ty, t: 0, dur: .5, arc: 0, onTick() {
      for (const e of foes(u)) if (!hitSet.has(e.uid) && Math.hypot(e.x - u.x, e.y - u.y) < HW * .95) {
        hitSet.add(e.uid); dealDamage(u, e, 150 * Math.pow(1.6, u.star - 1) + sDmg(u), { big: 1 }); stun(e, 1);
        e.x = clamp(e.x + Math.cos(ang) * 70, 30, BW - 30); e.y = clamp(e.y + Math.sin(ang) * 70, 30, BH - 30);
        G.FX.burst(e.x, e.y, 40, 8, '#f0912a', { speed: 120, size: 7, life: .5 });
      } }, onEnd() { G.FX.ring(u.x, u.y, 10, HW * 1.3, '#f0912a', .4); } };
    G.Audio.sfx('slam');
  } },
  placaje: { wind: .25, fn(u, t) {
    const far = foes(u).filter(e => dist(u, e) <= 7 * HW).sort((a, b) => dist(u, b) - dist(u, a))[0] || t;
    dashTo(u, far.x - 40 * (far.x > u.x ? 1 : -1), far.y, .6, 120, () => {
      G.FX.ring(u.x, u.y, 10, HW * 1.6, '#ff6a4a', .5); G.FX.shake(10); G.Audio.sfx('slam');
      G.FX.burst(u.x, u.y, 10, 16, '#bda78a', { speed: 150, size: 12, life: .6, soft: 1 });
      for (const e of enemiesIn(u, u.x, u.y, HW * 1.6)) { dealDamage(u, e, sDmg(u) * 3.4, { big: 1 }); stun(e, 1.5); }
      u.perm.dmg += .5; G.FX.text(u.x, u.y, 130, 'DAÑO +0.5', '#ffe14a', 22);
    });
  } },
  sorpresa: { wind: .55, fn(u) { explode(u, HW * 2.1, u.baseDmg * 13, 1.5, '#ff6a3a'); } },
  redoble: { wind: .3, fn(u, t) {
    G.Audio.sfx('cast');
    for (let i = 0; i < 6; i++) later(i * .11, () => {
      if (u.dead) return;
      const pool = foes(u).filter(e => dist(u, e) <= 6.8 * HW); const tg = pick(pool.length ? pool : [t]);
      if (tg && !tg.dead) shoot(u, tg, { kind: 'bullet', speed: 1000, size: 7, col: '#ffd36a', onHit: tt => { if (!tt.dead) dealDamage(u, tt, sDmg(u) * 1.25, {}); } });
      G.Audio.sfx('shoot');
    });
  } },
  oveja: { wind: .45, fn(u, t) {
    const pool = foes(u).filter(e => dist(u, e) <= 6.2 * HW && e.poly <= 0).sort((a, b) => b.maxHp - a.maxHp);
    const v = pool[0] || t; if (!v || v.dead) return;
    G.Audio.sfx('magic'); G.FX.burst(v.x, v.y, 60, 18, '#fff', { speed: 120, size: 10, life: .8, soft: 1 });
    G.FX.ring(v.x, v.y, 10, 80, '#c58bff', .5);
    v.poly = 3.5; v.act = null; v.dash = null; dealDamage(u, v, sDmg(u) * 3.7, { type: 'magic', big: 1 });
  } },
  animo: { wind: .4, fn(u) {
    G.Audio.sfx('magic'); G.FX.ring(u.x, u.y, 10, HW * 3.5, '#ff7ab6', .7); G.FX.confetti(u.x, u.y);
    for (const f of alliesIn(u, HW * 3.5)) { addBuff(f, 'dmg', .5, 6); addBuff(f, 'spd', .3, 6); f.shield = Math.max(f.shield, 120); f.shieldT = 6; }
  } },
  cirugia: { wind: .45, fn(u) {
    const list = S.fallen[u.team].filter(f => f.dead && !f.d.minion && f.deadT < 999);
    if (list.length) {
      const f = list[list.length - 1]; S.fallen[u.team] = S.fallen[u.team].filter(x => x !== f);
      f.dead = false; f.deadT = 0; f.hp = f.maxHp * .35; f.mana = 0; f.act = null; f.stun = 0; f.spawnT = .01;
      G.FX.ring(f.x, f.y, 10, 90, '#4cff9a', .8); G.FX.burst(f.x, f.y, 40, 16, '#4cff9a', { speed: 100, size: 8, life: 1, up: 100, glow: 1 });
      G.FX.text(f.x, f.y, 140, '¡REVIVIDO!', '#4cff9a', 24); G.Audio.sfx('heal');
    } else {
      const ws = friends(u).filter(f => f.hp < f.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, 3);
      for (const f of ws) { healUnit(u, f, 200 * Math.pow(1.6, u.star - 1)); G.FX.beam(u.x, u.y, 70, f.x, f.y, 50, '#4cff9a', .4, 8); }
      G.Audio.sfx('heal');
    }
  } },
  rayo: { wind: .45, fn(u, t) {
    G.Audio.sfx('laser'); const L = { owner: u, t: 0, dur: 2, tick: 0, ang: Math.atan2(t.y - u.y, t.x - u.x), target: t };
    S.lasers.push(L);
  } },
  baile: { wind: .4, fn(u) { summon(u, 'dancer', 3, 6); G.FX.confetti(u.x, u.y); } }
};
function updateLasers(dt) {
  for (let i = S.lasers.length - 1; i >= 0; i--) {
    const L = S.lasers[i], u = L.owner; L.t += dt; L.tick -= dt;
    if (L.t >= L.dur || u.dead || u.stun > 0) { S.lasers.splice(i, 1); continue; }
    if (L.target && !L.target.dead) {
      const want = Math.atan2(L.target.y - u.y, L.target.x - u.x); let d = want - L.ang; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283;
      L.ang += clamp(d, -dt * 1.6, dt * 1.6);
    }
    if (L.tick <= 0) {
      L.tick = .25; const len = 9 * HW;
      for (const e of foes(u)) {
        const rx = e.x - u.x, ry = e.y - u.y, pr = rx * Math.cos(L.ang) + ry * Math.sin(L.ang), pe = Math.abs(-rx * Math.sin(L.ang) + ry * Math.cos(L.ang));
        if (pr > 0 && pr < len && pe < HW * .7) dealDamage(u, e, sDmg(u) * .6, { type: 'magic', silent: true });
      }
    }
  }
}

function startCast(u, t) {
  const A = ABIL[u.d.ab], dur = A.wind + .4;
  u.act = { kind: 'cast', t: 0, dur: u.d.ab === 'rayo' ? A.wind + 2.1 : dur, hitAt: A.wind / (u.d.ab === 'rayo' ? A.wind + 2.1 : dur), target: t, done: false };
  u.mana = 0; u.cd = .4;
  G.FX.text(u.x, u.y, 150 * u.d.size, u.d.abName, u.team === 0 ? '#bfff7a' : '#e2a8ff', 18);
}

/* ---------- actualización de una unidad en combate ---------- */
function updateUnit(u, dt) {
  // animación
  u.hurt = Math.max(0, u.hurt - dt); u.spawnT = u.spawnT > 0 ? u.spawnT + dt : 0; if (u.spawnT > .5) u.spawnT = 0;
  if (u.dead) { u.deadT += dt; if (u.reviveT > 0) { u.reviveT -= dt; if (u.reviveT <= 0) reviveUnit(u, .5); } return; }
  // temporizadores de estado
  if (u.shieldT > 0) { u.shieldT -= dt; if (u.shieldT <= 0) u.shield = 0; }
  for (let i = u.buffs.length - 1; i >= 0; i--) { u.buffs[i].t -= dt; if (u.buffs[i].t <= 0) u.buffs.splice(i, 1); }
  if (u.slow > 0) u.slow -= dt; if (u.taunt > 0) u.taunt -= dt; if (u.rage > 0) u.rage -= dt;
  if (u.shredT > 0) { u.shredT -= dt; if (u.shredT <= 0) u.armorShred = 0; }
  if (u.rushT > 0) u.rushT -= dt; if (u.frozen > 0) u.frozen -= dt; if (u.inv > 0) u.inv -= dt;
  if (u.it.regen && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * u.it.regen * dt);
  let moved = 0;
  if (u.stun > 0) { u.stun -= dt; u.act = null; u.mvA *= .8; return; }
  if (u.poly > 0) { // oveja: no ataca, trota
    u.poly -= dt; u.wander = (u.wander || 0) - dt;
    if (u.wander <= 0) { u.wander = rnd(.4, 1); u.wx = u.x + rnd(-120, 120); u.wy = u.y + rnd(-120, 120); }
    moved = stepTo(u, u.wx, u.wy, dt, 4, 90); u.mvA += (Math.min(1, moved / (dt * 80)) - u.mvA) * .2; return;
  }
  // dash (embestida / salto)
  if (u.dash) {
    const d = u.dash; d.t += dt; const k = Math.min(1, d.t / d.dur);
    u.x = d.fx + (d.tx - d.fx) * k; u.y = d.fy + (d.ty - d.fy) * k; u.jump = d.arc ? Math.sin(k * Math.PI) * d.arc : 0;
    if (d.onTick) d.onTick();
    if (k >= 1) { u.jump = 0; const e = d.onEnd; u.dash = null; if (e) e(); }
    u.mvA = 1; return;
  }
  u.jump = 0;
  // acción en curso (ataque o habilidad)
  if (u.act) {
    const a = u.act; a.t += dt;
    if (!a.done && a.t / a.dur >= a.hitAt) {
      a.done = true;
      if (a.kind === 'atk') basicHit(u, a.target); else if (a.kind === 'cast') ABIL[u.d.ab].fn(u, a.target && !a.target.dead ? a.target : pickTarget(u) || u);
    }
    if (a.t >= a.dur) u.act = null;
    u.mvA *= .85; return;
  }
  u.cd -= dt; u.retarget -= dt;
  // kamikaze desesperado
  if (u.d.kami && u.hp < u.maxHp * .2 && foes(u).some(e => dist(u, e) < 2.2 * HW) && !u.act) { startCast(u, pickTarget(u)); return; }
  // salto inicial (planta carnívora)
  if (!u.leapDone && S.combatT > .15) {
    u.leapDone = true; const t = pickTarget(u);
    if (t) { const ang = Math.atan2(u.y - t.y, u.x - t.x); dashTo(u, clamp(t.x + Math.cos(ang) * 60, 30, BW - 30), clamp(t.y + Math.sin(ang) * 60, 30, BH - 30), .75, 140, () => { G.FX.ring(u.x, u.y, 10, HW, '#7ae04a', .4); G.FX.burst(u.x, u.y, 10, 10, '#bda78a', { speed: 100, size: 10, life: .5, soft: 1 }); G.Audio.sfx('slam'); }); return; }
  }
  // objetivo
  const cur = u.target;
  if (!cur || cur.dead || u.retarget <= 0 || (cur.team !== u.team && cur.poly > 0 && false)) {
    const nt = pickTarget(u);
    if (!cur || cur.dead || !nt || (nt !== cur && (cur.team !== nt.team || dist(u, cur) > (u.d.range * 1.15) * HW || u.taunt > 0 || u.d.role === 'asesino'))) u.target = nt;
    u.retarget = .5;
  }
  const t = u.target; if (!t) { u.mvA *= .85; return; }
  const dd = dist(u, t), rng = u.d.range * HW;
  const ready = u.d.ab && u.mana >= u.d.manaMax && !u.d.minion;
  if (ready) {
    const ar = u.d.abRange === 0 ? 7 * HW : u.d.abRange * HW;
    const ft = t.team === u.team ? pickFoe(u) : t;
    if (ft && dist(u, ft) <= ar && u.cd <= .35) { startCast(u, ft); return; }
    if (ft && dist(u, ft) > ar && dist(u, ft) > rng) { moved = stepTo(u, ft.x, ft.y, dt, Math.max(ar * .85, 20), sSpd(u)); face(u, ft); u.mvA += (Math.min(1, moved / (dt * 60)) - u.mvA) * .25; return; }
  }
  if (dd <= rng) {
    face(u, t);
    if (u.cd <= 0) startAttack(u, t);
    u.mvA *= .85;
  } else {
    moved = stepTo(u, t.x, t.y, dt, rng * .9, sSpd(u)); face(u, t);
    u.mvA += (Math.min(1, moved / (dt * 60)) - u.mvA) * .25;
  }
}
function reviveUnit(u, k) {
  if (!u.dead) return;
  S.fallen[u.team] = S.fallen[u.team].filter(x => x !== u);
  u.dead = false; u.deadT = 0; u.hp = u.maxHp * k; u.mana = 0; u.act = null; u.stun = 0; u.spawnT = .01; u.target = null; u.reviveT = 0;
  G.FX.ring(u.x, u.y, 10, 90, '#ff9ac8', .8); G.FX.burst(u.x, u.y, 40, 16, '#ff9ac8', { speed: 100, size: 8, life: 1, up: 100, glow: 1 });
  G.FX.text(u.x, u.y, 140, '¡REVIVIDO!', '#ff9ac8', 24); G.Audio.sfx('heal');
}
function pickFoe(u) { let b = null, bd = 1e9; for (const e of foes(u)) { const d = dist(u, e); if (d < bd) { bd = d; b = e; } } return b; }
function stepTo(u, tx, ty, dt, stop, speed) {
  const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy);
  if (d <= stop) return 0;
  const st = Math.min(speed * dt, d - stop + 1);
  u.x += dx / d * st; u.y += dy / d * st; u.ph += st * .05;
  return st;
}
function face(u, t) { u.fdx = t.x - u.x; u.fdy = t.y - u.y; }
function separate() {
  const L = S.units;
  for (let i = 0; i < L.length; i++) {
    const a = L[i]; if (a.dead || a.dash) continue;
    for (let j = i + 1; j < L.length; j++) {
      const b = L[j]; if (b.dead || b.dash) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, min = (a.d.size + b.d.size) * 36 * .55 + 22;
      if (d2 < min * min && d2 > .01) {
        const d = Math.sqrt(d2), push = (min - d) * .5 * .5; const nx = dx / d, ny = dy / d;
        const wa = a.stun > 0 ? .2 : 1, wb = b.stun > 0 ? .2 : 1;
        a.x -= nx * push * wa; a.y -= ny * push * wa; b.x += nx * push * wb; b.y += ny * push * wb;
      } else if (d2 <= .01) { a.x += rnd(-2, 2); a.y += rnd(-2, 2); }
    }
    a.x = clamp(a.x, 25, BW - 25); a.y = clamp(a.y, 25, BH - 25);
  }
}

/* ---------- ciclo principal ---------- */
function update(dtRaw) {
  const dt = Math.min(.05, dtRaw);
  S.time += dt;
  for (let i = S.timers.length - 1; i >= 0; i--) { const t = S.timers[i]; t.t -= dt; if (t.t <= 0) { S.timers.splice(i, 1); t.fn(); } }
  if (S.msgT > 0) S.msgT -= dt; if (S.bannerT > 0) S.bannerT -= dt;
  if (S.phase === 'combat') {
    S.combatT += dt;
    for (const u of S.units) updateUnit(u, dt);
    separate(); updateProjs(dt); updateZones(dt); updateLasers(dt);
    // limpieza de invocaciones muertas
    for (let i = S.units.length - 1; i >= 0; i--) { const u = S.units[i]; if (u.dead && u.d.minion && u.deadT > 1) S.units.splice(i, 1); }
    if (!S.result) {
      const a0 = S.units.some(u => u.team === 0 && (!u.dead || u.reviveT > 0)), a1 = S.units.some(u => u.team === 1 && (!u.dead || u.reviveT > 0));
      if (!a0 || !a1) { S.result = S.mpSim && !a0 && !a1 ? 'draw' : a0 ? 'win' : 'lose'; S.endT = 0; if (!S.mpSim) G.Audio.sfx(a0 ? 'win' : 'lose'); }
      else if (S.mpSim && S.combatT > 150) { S.result = 'draw'; S.endT = 0; }
    } else {
      S.endT += dt;
      if (S.endT > 2.2) { if (S.mpSim) { if (!S.mpDone) { S.mpDone = true; if (G.MPHook) G.MPHook.combatEnded(S.result); } } else finishCombat(); }
    }
  } else {
    for (const u of S.units) { u.hurt = Math.max(0, u.hurt - dt); if (u.spawnT > 0) { u.spawnT += dt; if (u.spawnT > .5) u.spawnT = 0; } u.mvA *= .9; }
    updateProjs(dt);
  }
  G.FX.update(dt);
}

/* ---------- inventario / banco / mezcla de estrellas ---------- */
function benchFree() { return S.bench.findIndex(b => !b); }
function boardUnits() { return S.units.filter(u => u.team === 0 && !u.d.minion && !u.partner); }
function addToBench(id, star, items, vege) {
  const i = benchFree(); if (i < 0) return null;
  const u = makeUnit(id, 0, star || 1); if (items) u.items = items.slice(); if (vege) { u.vege = true; computeBase(u); u.hp = u.maxHp; } S.bench[i] = u; u.spawnT = .01; return u;
}
function autoMerge() {
  let changed = true, merged = false;
  while (changed) {
    changed = false;
    const all = []; for (const b of S.bench) if (b) all.push(b); for (const u of boardUnits()) all.push(u);
    const groups = {};
    for (const u of all) { const k = u.id + '|' + u.star + '|' + (u.vege ? 1 : 0); (groups[k] = groups[k] || []).push(u); }
    for (const k in groups) {
      const g = groups[k]; if (g.length >= 3 && g[0].star < 3) {
        g.sort((a, b) => (b.c >= 0 ? 1 : 0) - (a.c >= 0 ? 1 : 0));
        const keep = g[0];
        for (const x of [g[1], g[2]]) { while (x.items.length) S.items.push(x.items.pop()); const bi = S.bench.indexOf(x); if (bi >= 0) S.bench[bi] = null; else { const ui = S.units.indexOf(x); if (ui >= 0) S.units.splice(ui, 1); } }
        keep.star++; computeBase(keep); keep.hp = keep.maxHp; keep.spawnT = .01;
        const pos = keep.c >= 0 ? hexXY(keep.c, keep.r) : null;
        if (pos) G.FX.burst(pos.x, pos.y, 60, 20, '#ffe14a', { speed: 140, size: 9, life: .9, up: 90, glow: 1 });
        say('¡' + keep.d.name + ' sube a ' + '★'.repeat(keep.star) + '!', 2.2); G.Audio.sfx('win');
        changed = merged = true; break;
      }
    }
  }
  return merged;
}
function say(m, t) { S.msg = m; S.msgT = t || 2; }
function placeOnBoard(u, c, r) {
  u.c = c; u.r = r; const p = hexXY(c, r); u.x = p.x; u.y = p.y; u.home = { c, r };
  if (!S.units.includes(u)) S.units.push(u);
}
const unitAtHex = (c, r, team) => S.units.find(u => u.team === team && u.c === c && u.r === r && !u.dead);

/* mover/soltar: devuelve true si se hizo */
function dropOnBoard(u, fromBench, c, r) {
  if (r < 9 || r > 17) { say('Solo puedes colocar en tu mitad del tablero (casillas marcadas).', 1.6); G.Audio.sfx('bad'); return false; }
  const other = unitAtHex(c, r, 0);
  if (other && other.partner) { say('Esa casilla la ocupa tu compañero.', 1.6); G.Audio.sfx('bad'); return false; }
  if (fromBench >= 0) {
    if (other) { // intercambia con el del tablero
      S.bench[fromBench] = other; S.units.splice(S.units.indexOf(other), 1); other.c = -1; other.r = -1;
      placeOnBoard(u, c, r); G.Audio.sfx('drop'); autoMerge(); return true;
    }
    if (boardUnits().length >= S.cap) { say('Límite en el campo: ' + S.cap + ' unidades. ¡Sube de ronda para más!', 2); G.Audio.sfx('bad'); return false; }
    S.bench[fromBench] = null; placeOnBoard(u, c, r); G.Audio.sfx('drop'); autoMerge(); return true;
  }
  if (other && other !== u) { other.c = u.c; other.r = u.r; const p = hexXY(other.c, other.r); other.x = p.x; other.y = p.y; other.home = { c: other.c, r: other.r }; }
  placeOnBoard(u, c, r); G.Audio.sfx('drop'); return true;
}
function dropOnBench(u, fromBench, slot) {
  if (fromBench >= 0) { const o = S.bench[slot]; S.bench[slot] = u; S.bench[fromBench] = o; G.Audio.sfx('drop'); return true; }
  const o = S.bench[slot];
  if (o) { // intercambia con el de la banca si cabe en el tablero
    S.bench[slot] = u; S.units.splice(S.units.indexOf(u), 1); const c = u.c, r = u.r; u.c = -1; u.r = -1;
    placeOnBoard(o, c, r);
  } else { S.bench[slot] = u; S.units.splice(S.units.indexOf(u), 1); u.c = -1; u.r = -1; }
  G.Audio.sfx('drop'); return true;
}
function sellUnit(u) {
  while (u.items && u.items.length) S.items.push(u.items.pop());
  const bi = S.bench.indexOf(u);
  if (bi >= 0) S.bench[bi] = null; else { const i = S.units.indexOf(u); if (i >= 0) S.units.splice(i, 1); }
  G.Audio.sfx('poof'); say('Unidad liberada.', 1.2);
}

/* ---------- enemigos ---------- */
function genEnemy(round) {
  const enemySide = S.side === 'plant' ? 'zombie' : 'plant';
  const DF = D.DIFF[S.diff] || D.DIFF.hard;
  const pool = D.ROSTER[enemySide], n = Math.max(1, Math.round(D.cap(round) * (DF.mult || 1)) - DF.enemyCut);
  const ids = [];
  const byRole = r => pool.filter(id => U[id].role === r);
  ids.push(pick(byRole('tanque')));
  if (n >= 5) ids.push(pick(pool.filter(id => ['pistolero', 'mago'].includes(U[id].role))));
  if (n >= 6) ids.push(pick(pool.filter(id => ['atacante', 'asesino', 'area'].includes(U[id].role))));
  if (n >= 7) ids.push(pick(pool.filter(id => ['medico', 'apoyo', 'tropas'].includes(U[id].role))));
  if (n === 1) ids.length = 1;
  while (ids.length < n) ids.push(pick(pool));
  ids.length = n;
  const p2 = clamp((round - 3) * .12, 0, .75) * DF.star, p3 = clamp((round - 7) * .16, 0, .6) * DF.star;
  const sideK = S.side === 'zombie' ? .88 : 1; // los zombis parten con desventaja (deben cruzar el patio)
  const hpS = (round === 1 ? .7 : .8 + .09 * (round - 1)) * DF.hp * sideK, dmgS = (round === 1 ? .7 : .8 + .06 * (round - 1)) * DF.dmg * sideK;
  const smart = clamp((round - 1) / 6, 0, 1);
  const spec = ids.map(id => { const x = Math.random(); return { id, star: x < p3 ? 3 : x < p3 + p2 ? 2 : 1, hpS, dmgS }; });
  // posicionamiento (mejor cuanto más avanzada la ronda)
  const used = new Set();
  const order = spec.slice().sort((a, b) => rowPref(U[a.id]) - rowPref(U[b.id]));
  for (const s of order) {
    const d = U[s.id]; let r, c, tries = 0;
    do {
      if (Math.random() < smart) {
        r = clamp(Math.round(rowPref(d) + rnd(-.8, .8)), 0, 8);
        const mid = 4 + rnd(-2.2, 2.2); c = clamp(Math.round(d.role === 'asesino' ? (Math.random() < .5 ? 0 : 8) : mid), 0, 8);
      } else { r = ri(0, 8); c = ri(0, 8); }
      tries++;
    } while (used.has(c + ',' + r) && tries < 80);
    used.add(c + ',' + r); s.c = c; s.r = r;
  }
  return spec;
}
function rowPref(d) {
  switch (d.role) { case 'tanque': return 8; case 'kamikaze': return 7.5; case 'atacante': return 7; case 'asesino': return 6.5; case 'area': return 5.5; case 'tropas': return 4; case 'pistolero': return 2.5; case 'mago': return 2; case 'apoyo': return 1.5; case 'medico': return 1; }
  return 5;
}
function spawnEnemy(spec) {
  S.units = S.units.filter(u => u.team === 0);
  for (const s of spec) { const u = makeUnit(s.id, 1, s.star, s.hpS, s.dmgS); placeOnBoard(u, s.c, s.r); u.spawnT = .01; u.yaw = -.35; }
}

/* ---------- flujo de rondas ---------- */
function newGame(side, diff) {
  const DF = D.DIFF[diff || 'hard'];
  Object.assign(S, { side, diff: diff || 'hard', round: 1, lives: DF.lives, maxLives: DF.lives, bench: new Array(10).fill(null), units: [], projs: [], zones: [], lasers: [], timers: [], fxs: [], fallen: [[], []], result: null, stats: { kills: 0 },
    items: [], boosts: [], shop: null, vegePick: false, selBoost: { l2: false, eq: false, rerolls: 0 } });
  S.cap = D.cap(1) + DF.capBonus; G.Audio.setMood(side);
  startSelect();
}
const equipPool = () => D.ITEM_IDS[S.side].filter(id => { const it = D.ITEMS[id]; return !it.sel && it.rar <= 2 && !it.fx.sac && !it.fx.summon; });
function randomOffers() {
  const pool = D.ROSTER[S.side].slice(), out = [];
  const first = S.picksLeft === S.pickTotal;
  while (out.length < 3) {
    const id = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    out.push({ id, star: S.selBoost.l2 && first ? 2 : 1, items: S.selBoost.eq ? [pick(equipPool())] : [] });
  }
  return out;
}
function startSelect() {
  S.phase = 'select'; S.screen = 'game'; S.cap = D.cap(S.round) + (D.DIFF[S.diff] || D.DIFF.hard).capBonus;
  S.picksLeft = S.round === 1 && !(S.mp && S.mp.mode === 'coop') ? 3 : 2; S.pickTotal = S.picksLeft;
  // items épicos de "próxima selección"
  S.selBoost = { l2: false, eq: false, rerolls: 0 }; S.vegePick = false; const notes = [];
  for (const id of S.boosts) {
    const k = D.ITEMS[id].sel;
    if (k === 'l2first') { S.selBoost.l2 = true; notes.push('primera elección ★★'); }
    else if (k === 'equipped') { S.selBoost.eq = true; notes.push('unidades con items'); }
    else if (k === 'reroll') { S.selBoost.rerolls = 2; notes.push('2 Reroll'); }
    else if (k === 'vege') { S.vegePick = true; notes.push('Vege-Zombi ★★'); }
  }
  S.boosts = [];
  S.offers = randomOffers();
  if (S.mp) S.units = S.units.filter(u => u.team === 0 && !u.temp); else { S.enemySpec = genEnemy(S.round); spawnEnemy(S.enemySpec); }
  S.banner = 'RONDA ' + S.round; S.bannerT = 1.6;
  if (notes.length) say('¡Bonos de items activos: ' + notes.join(' · ') + '!', 4);
}
function reroll() {
  if (S.selBoost.rerolls <= 0 || S.picksLeft <= 0) return false;
  S.selBoost.rerolls--; S.offers = randomOffers(); G.Audio.sfx('summon'); return true;
}
function giveUnit(o, vege) {
  if (benchFree() >= 0) { addToBench(o.id, o.star, o.items, vege); return true; }
  if (boardUnits().length < S.cap) {
    const u = makeUnit(o.id, 0, o.star || 1); u.items = (o.items || []).slice(); if (vege) { u.vege = true; computeBase(u); u.hp = u.maxHp; }
    const spot = freeHex(); if (spot) placeOnBoard(u, spot.c, spot.r); u.spawnT = .01; return true;
  }
  return false;
}
function pickVege(id) {
  if (!S.vegePick) return false;
  if (!giveUnit({ id, star: 2, items: [] }, true)) { say('¡Banco lleno! Libera una unidad (clic derecho) para elegir.', 2.2); G.Audio.sfx('bad'); return false; }
  S.vegePick = false; G.Audio.sfx('win'); autoMerge(); return true;
}
function pickOffer(i) {
  if (S.vegePick) return false;
  const o = S.offers[i]; if (!o) return false;
  if (!giveUnit(o, false)) { say('¡Banco lleno! Libera una unidad (clic derecho) para elegir.', 2.2); G.Audio.sfx('bad'); return false; }
  G.Audio.sfx('pick'); S.picksLeft--; autoMerge();
  if (S.picksLeft > 0) S.offers = randomOffers(); else { S.phase = 'prep'; say(S.mp && S.mp.mode === 'coop' ? '¡Coloca tus unidades en el patio (lo compartes con tu compañero) y pulsa LISTO!' : S.mp ? '¡Coloca tus unidades en tu mitad del tablero y pulsa LISTO!' : '¡Coloca tus unidades en tu mitad del tablero y pulsa START!', 3.2); }
  return true;
}
function freeHex() { for (let r = 17; r >= 9; r--) for (const c of [4, 3, 5, 2, 6, 1, 7, 0, 8]) if (!unitAtHex(c, r, 0)) return { c, r }; return null; }
function combatInit() {
  S.phase = 'combat'; S.combatT = 0; S.result = null; S.fallen = [[], []]; S.selected = null; S.mpEvents = []; S.mpDone = false;
  for (const u of S.units) { computeBase(u); resetCombatState(u); u.fdx = 0; u.fdy = u.team === 0 ? -1 : 1; u.target = null; }
  const mine = t => S.units.filter(x => x.team === t && !x.temp);
  for (const t of [0, 1]) for (const u of mine(t)) if (S.units.includes(u) && itemFx(u, 'sac')) sacrifice(u);
  for (const t of [0, 1]) for (const u of mine(t)) if (itemFx(u, 'summon')) seedling(u);
  applySynergies();
  for (const u of S.units) if (u.items.length) applyItems(u);
}
function startCombat() {
  if (S.phase !== 'prep') return;
  if (boardUnits().length === 0) { say('¡Coloca al menos una unidad en el campo!', 2); G.Audio.sfx('bad'); return; }
  combatInit();
  G.Audio.sfx('start'); S.banner = '¡COMBATE!'; S.bannerT = 1.2;
}
/* ---------- ITEMS ---------- */
const itemFx = (u, k) => u.items.some(id => D.ITEMS[id].fx[k]);
const frontHexes = (c, r) => r % 2 ? [[c, r - 1], [c + 1, r - 1]] : [[c - 1, r - 1], [c, r - 1]];
function sacrifice(u) {
  const fr = frontHexes(u.c, u.r);
  const ally = S.units.find(a => a.team === u.team && !a.temp && a !== u && fr.some(h => a.c === h[0] && a.r === h[1]));
  if (!ally) { G.FX.text(u.x, u.y, 130, 'Sin aliado enfrente', '#ffb0a0', 18); return; }
  u.bonus.hp += ally.maxHp * .5; u.bonus.dmg += ally.baseDmg * .5;
  if (S.mpSim) S.mpEvents.push({ team: u.team, killer: u.key, ally: ally.key, hp: ally.maxHp * .5, dmg: ally.baseDmg * .5 });
  else while (ally.items.length) S.items.push(ally.items.pop());
  S.units.splice(S.units.indexOf(ally), 1); if (S.selected === ally) S.selected = null;
  G.FX.burst(ally.x, ally.y, 40, 20, '#ff4a3a', { speed: 120, size: 10, life: .9, up: 90, glow: 1 }); G.FX.ring(u.x, u.y, 10, 100, '#ff4a3a', .7);
  G.FX.text(u.x, u.y, 140, '¡DEVORÓ A ' + ally.d.name.toUpperCase() + '!', '#ffb62e', 18); G.Audio.sfx('bite');
  computeBase(u); resetCombatState(u);
}
function seedling(u) {
  const used = new Set(S.units.filter(x => x.team === u.team).map(x => x.c + ',' + x.r)), free = [];
  for (let r = 9; r <= 17; r++) for (let c = 0; c < COLS; c++) if (!used.has(c + ',' + r)) free.push([c, r]);
  for (const star of [2, 1]) {
    if (!free.length) break;
    const [c, r] = free.splice(Math.floor(rand() * free.length), 1)[0];
    const m = makeUnit(pick(D.ROSTER[u.d.side]), u.team, star); m.temp = true; const p = hexXY(c, r);
    m.x = u.team === 1 ? BW - p.x : p.x; m.y = u.team === 1 ? BH - p.y : p.y; m.c = -2; m.r = -2; m.spawnT = .01;
    S.units.push(m); G.FX.burst(m.x, m.y, 30, 14, '#9be34b', { speed: 90, size: 8, life: .8, up: 70, glow: 1 });
  }
}
function applyItems(u) {
  let shield = 0, sm = 0, full = false;
  for (const id of u.items) {
    const f = D.ITEMS[id].fx;
    if (f.hp) u.maxHp = Math.max(50, Math.round(u.maxHp * (1 + f.hp)));
    if (f.dmg) u.baseDmg *= (1 + f.dmg);
    if (f.aps) u.syn.aps += f.aps; if (f.spd) u.syn.spd += f.spd; if (f.mana) u.syn.mana += f.mana;
    if (f.shield) shield += f.shield; if (f.startMana) sm += f.startMana; if (f.full) full = true;
    if (f.crit) u.it.crit += f.crit; if (f.inv) u.inv = Math.max(u.inv, f.inv); if (f.ls) u.it.ls += f.ls; if (f.regen) u.it.regen += f.regen;
    if (f.revive) u.it.revive = 1; if (f.half) { u.it.half = 1; u.it.halfAps = f.halfAps || 0; }
  }
  u.hp = u.maxHp;
  if (shield) { u.shield = shield * u.maxHp; u.shieldT = 999; }
  if (u.d.ab && !u.d.minion) u.mana = full ? u.d.manaMax : Math.min(u.d.manaMax - 1, u.d.manaMax * sm);
}
function equipItem(u, idx) {
  const id = S.items[idx]; if (!u || !id) return false;
  if (u.team !== 0 || u.d.minion) return false;
  if (D.ITEMS[id].sel) { say('Ese item se activa solo en tu próxima selección.', 2); return false; }
  if (u.items.length >= 2) { say('Máximo 2 items por unidad. (Shift + clic para quitar)', 2.2); G.Audio.sfx('bad'); return false; }
  u.items.push(id); S.items.splice(idx, 1); G.Audio.sfx('pick'); say(D.ITEMS[id].name + ' equipado en ' + u.d.name + '.', 1.8);
  const pos = u.c >= 0 ? hexXY(u.c, u.r) : null; if (pos) G.FX.burst(pos.x, pos.y, 70, 14, D.RAR[D.ITEMS[id].rar].col, { speed: 90, size: 8, life: .7, up: 80, glow: 1 });
  return true;
}
function unequipItem(u) {
  if (!u || !u.items.length) return false;
  const id = u.items.pop(); S.items.push(id); G.Audio.sfx('click'); say(D.ITEMS[id].name + ' vuelve a tus items.', 1.6); return true;
}
function rollShop() {
  const pool = D.ITEM_IDS[S.side].slice(), out = [];
  while (out.length < 8) {
    const avail = [0, 1, 2, 3].filter(r => pool.some(id => D.ITEMS[id].rar === r));
    let tot = 0; for (const r of avail) tot += D.RAR[r].w; let x = Math.random() * tot, rar = avail[0];
    for (const r of avail) { x -= D.RAR[r].w; if (x <= 0) { rar = r; break; } }
    const c = pool.filter(id => D.ITEMS[id].rar === rar), id = pick(c); pool.splice(pool.indexOf(id), 1); out.push(id);
  }
  return out.sort((a, b) => D.ITEMS[a].rar - D.ITEMS[b].rar);
}
function toggleShop(id) {
  const p = S.shop.picked, i = p.indexOf(id);
  if (i >= 0) p.splice(i, 1); else if (p.length < 2) p.push(id); else { p.shift(); p.push(id); }
  G.Audio.sfx('click');
}
function confirmShop() {
  if (!S.shop || S.shop.picked.length < 2) return false;
  for (const id of S.shop.picked) { if (D.ITEMS[id].sel) S.boosts.push(id); else S.items.push(id); }
  S.shop = null; if (!S.mp) S.round++; G.Audio.sfx('win'); startSelect(); return true;
}

function resetBoardAfter() {
  S.units = S.units.filter(u => !u.d.minion && !u.temp);
  for (const u of S.units) if (u.team === 0) { resetCombatState(u); const p = hexXY(u.home.c, u.home.r); u.x = p.x; u.y = p.y; u.c = u.home.c; u.r = u.home.r; u.spawnT = 0; u.jump = 0; }
  S.projs = []; S.zones = []; S.lasers = []; S.timers = [];
}
function finishCombat() {
  const win = S.result === 'win';
  resetBoardAfter();
  if (win) {
    if (S.round >= D.MAX_ROUND) { S.screen = 'win'; G.Audio.music(false); return; }
    if (S.round % 3 === 0) { S.shop = { offers: rollShop(), picked: [] }; S.screen = 'shop'; S.phase = 'shop'; S.selected = null; S.result = null; return; }
    S.round++; startSelect();
  } else {
    S.lives--;
    if (S.lives <= 0) { S.screen = 'over'; return; }
    S.phase = 'prep'; S.result = null; spawnEnemy(S.enemySpec); say('Derrota: pierdes una vida. ¡Reorganiza e inténtalo de nuevo! (' + S.lives + ' restantes)', 3.5);
  }
  S.result = null;
}

/* ---------- MULTIJUGADOR: simulación determinista compartida ---------- */
function mpDescribe() { // descriptores de mis unidades del tablero (marco propio)
  return boardUnits().map(u => ({ id: u.id, star: u.star, items: u.items.slice(), vege: !!u.vege, bonus: { hp: Math.round(u.bonus.hp), dmg: +u.bonus.dmg.toFixed(2) }, c: u.c, r: u.r }));
}
function mpBuild(host, guest, seed) {
  seedRng(seed); UID = 1;
  S.mpSim = true; S.units = []; S.projs = []; S.zones = []; S.lasers = []; S.timers = []; S.fxs = [];
  [[0, host], [1, guest]].forEach(([team, list]) => list.forEach((d, i) => {
    const u = makeUnit(d.id, team, d.star, 1, 1); u.key = i; u.items = d.items.slice(); u.vege = !!d.vege; u.bonus = { hp: d.bonus.hp, dmg: d.bonus.dmg };
    computeBase(u); const p = hexXY(d.c, d.r); u.c = d.c; u.r = d.r; u.x = team === 1 ? BW - p.x : p.x; u.y = team === 1 ? BH - p.y : p.y;
    u.yaw = team === 0 ? .35 : -.35; u.spawnT = .01; S.units.push(u);
  }));
  combatInit();
}
function mpRestore(stash, gone) {
  for (const g of gone) while (g.items.length) S.items.push(g.items.pop());
  S.units = stash.filter(u => !gone.includes(u));
  for (const u of S.units) { computeBase(u); resetCombatState(u); const p = hexXY(u.c, u.r); u.x = p.x; u.y = p.y; u.spawnT = 0; u.jump = 0; u.team = 0; u.yaw = .35; u.target = null; u.act = null; }
  S.projs = []; S.zones = []; S.lasers = []; S.timers = []; S.fallen = [[], []]; S.phase = 'wait'; S.result = null; S.selected = null; S.flip = false;
}
function mpBuildCoop(allies, enemies, seed) { // CO-OP: todos los jugadores son el equipo 0, la IA el equipo 1
  seedRng(seed); UID = 1;
  S.mpSim = true; S.units = []; S.projs = []; S.zones = []; S.lasers = []; S.timers = []; S.fxs = [];
  const add = (d, team, key) => {
    const u = makeUnit(d.id, team, d.star, d.hpS || 1, d.dmgS || 1); u.key = key; u.items = (d.items || []).slice(); u.vege = !!d.vege; u.bonus = { hp: d.bonus ? d.bonus.hp : 0, dmg: d.bonus ? d.bonus.dmg : 0 };
    computeBase(u); const p = hexXY(d.c, d.r); u.c = d.c; u.r = d.r; u.x = p.x; u.y = p.y; u.yaw = team === 0 ? .35 : -.35; u.spawnT = .01; S.units.push(u);
  };
  allies.forEach((d, i) => add(d, 0, i)); enemies.forEach((d, i) => add(d, 1, 1000 + i));
  combatInit();
}
function mpCoopEnemy(round, mySide) {
  const sv = { side: S.side, diff: S.diff }; S.side = mySide; S.diff = 'coop';
  const spec = genEnemy(round); S.side = sv.side; S.diff = sv.diff;
  return spec.map(s => ({ id: s.id, star: s.star, items: [], vege: false, bonus: { hp: 0, dmg: 0 }, c: s.c, r: s.r, hpS: s.hpS, dmgS: s.dmgS }));
}
function mpGhosts(list) { // unidades del compañero (solo visibles, no editables)
  S.units = S.units.filter(u => !u.partner);
  for (const d of list) { const u = makeUnit(d.id, 0, d.star || 1); u.partner = true; u.items = (d.items || []).slice(); u.vege = !!d.vege; u.bonus = { hp: d.bonus.hp, dmg: d.bonus.dmg }; computeBase(u); u.hp = u.maxHp; placeOnBoard(u, d.c, d.r); u.spawnT = .01; }
}
function mpShowEnemy(list) {
  S.units = S.units.filter(u => u.team !== 1);
  for (const d of list) { const u = makeUnit(d.id, 1, d.star, d.hpS, d.dmgS); placeOnBoard(u, d.c, d.r); u.spawnT = .01; u.yaw = -.35; }
}
function mpApplyEventsCoop(real, off, events) { // real: mis unidades alineadas con la lista del servidor (puede haber null)
  const gone = [];
  for (const e of events) if (e.team === 0) {
    const k = real[e.killer - off], a = real[e.ally - off];
    if (k) { k.bonus.hp += e.hp; k.bonus.dmg += e.dmg; }
    if (a && !gone.includes(a)) gone.push(a);
  }
  return gone;
}
function mpEnd() { S.mpSim = false; seedRng(null); }
function mpApplyEvents(real, myTeam, events) { // efectos permanentes (Abono Caníbal...) sobre mis unidades reales
  const list = real.slice(), gone = [];
  for (const e of events) if (e.team === myTeam) {
    const k = list[e.killer], a = list[e.ally]; if (!k || !a || gone.includes(a)) continue;
    k.bonus.hp += e.hp; k.bonus.dmg += e.dmg; gone.push(a);
  }
  return gone;
}

G.Core = {
  mpBuildCoop, mpCoopEnemy, mpGhosts, mpShowEnemy, mpApplyEventsCoop, freeHex,
  mpDescribe, mpBuild, mpEnd, mpRestore, mpApplyEvents, seedRng, combatInit, BW_: BW, BH_: BH,
  S, D, COLS, ROWS, HS, HW, VS, BW, BH, CAM, hexXY, proj, unproj, hexAt, makeUnit, update, startCombat, newGame, pickOffer,
  addToBench, autoMerge, dropOnBoard, dropOnBench, sellUnit, boardUnits, unitAtHex, say, synergyList, SYN_TEXT, sAps, sDmg, sSpd, sArmor,
  clamp, rnd, ri, pick, foes, friends, dealDamage, finishCombat, startSelect, benchFree, placeOnBoard, ABIL,
  equipItem, unequipItem, rollShop, toggleShop, confirmShop, reroll, pickVege
};
})(window);
