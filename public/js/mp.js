/* Cliente multijugador online (VS): WebSocket + simulación determinista compartida */
(function (G) {
'use strict';
const C = G.Core, S = C.S, D = C.D;
const MP = { ws: null, status: 'idle', code: '', err: '', input: { code: '', url: '', focus: 'code' }, side: 'plant', mode: 'normal', info: '', winner: null };
const now = () => performance.now();

MP.defaultUrl = function () {
  try { const v = localStorage.getItem('pt_server'); if (v) return v; } catch (e) {}
  return location.protocol === 'file:' ? '' : (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
};
MP.input.url = MP.defaultUrl();
MP.needsUrl = () => location.protocol === 'file:';

function send(o) { if (MP.ws && MP.ws.readyState === 1) MP.ws.send(JSON.stringify(o)); }
MP.send = send;

MP.connect = function (then) {
  if (MP.ws && MP.ws.readyState === 1) { then(); return; }
  let url = MP.input.url.trim();
  if (!url || /^wss?:\/\/?$/.test(url)) { MP.status = 'idle'; MP.err = MP.needsUrl() ? 'Abre el juego desde el enlace https que muestra Jugar_Online.bat (no desde el archivo).' : 'Dirección de servidor vacía.'; return; }
  if (!/^wss?:\/\//.test(url)) url = (/^localhost|^127\.|^192\.168\./.test(url) ? 'ws://' : 'wss://') + url;
  MP.err = ''; MP.status = 'connecting'; MP.info = 'Conectando con el servidor…';
  try { localStorage.setItem('pt_server', MP.input.url.trim()); } catch (e) {}
  let ws; try { ws = new WebSocket(url); } catch (e) { MP.status = 'idle'; MP.err = 'Dirección de servidor no válida.'; return; }
  MP.ws = ws; let opened = false;
  ws.onopen = () => { opened = true; MP.status = 'lobby'; MP.info = ''; then(); };
  ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } handle(m); };
  ws.onerror = () => { if (!opened) { MP.err = 'No se pudo conectar con el servidor.'; MP.status = 'idle'; } };
  ws.onclose = () => {
    if (MP.status === 'playing') { MP.err = 'Se perdió la conexión con el servidor.'; endGame('lost'); }
    else if (opened && MP.status !== 'idle') { MP.status = 'idle'; if (!MP.err) MP.err = 'Conexión cerrada.'; }
    MP.ws = null;
  };
};
MP.create = side => MP.connect(() => { MP.side = side; send({ t: 'create', side, mode: MP.mode }); MP.status = 'waiting'; MP.info = 'Creando sala…'; });
MP.join = code => MP.connect(() => { send({ t: 'join', code: code.toUpperCase() }); MP.info = 'Entrando a la sala…'; });
MP.queue = () => MP.connect(() => { send({ t: 'queue', mode: MP.mode }); MP.status = 'waiting'; MP.code = ''; MP.info = 'Buscando rival…'; });
MP.cancel = () => { send({ t: 'leave' }); MP.status = MP.ws ? 'lobby' : 'idle'; MP.code = ''; MP.info = ''; };
MP.leave = () => { send({ t: 'leave' }); try { MP.ws && MP.ws.close(); } catch (e) {} MP.ws = null; MP.status = 'idle'; S.mp = null; S.flip = false; S.mpSim = false; C.seedRng(null); S.screen = 'title'; G.Audio.music(false); };

MP.final = null;
function endGame(kind) { if (S.mp && S.mp.mode === 'ext') MP.final = { me: S.mp.myPts, opp: S.mp.oppPts }; else MP.final = null; S.mpSim = false; S.flip = false; C.seedRng(null); S.screen = 'mpend'; MP.winner = kind; G.Audio.music(false); G.Audio.sfx(kind === 'win' ? 'win' : 'lose'); }

function handle(m) {
  switch (m.t) {
    case 'created': MP.code = m.code; MP.status = 'waiting'; MP.info = 'Sala ' + m.code + ': esperando al rival…'; break;
    case 'error': MP.err = m.msg || 'Error'; if (MP.status === 'waiting') MP.status = 'lobby'; break;
    case 'start': {
      S.mp = { mode: m.mode || 'normal', rounds: m.rounds || 0, myPts: 0, oppPts: 0, worth: 0, me: m.you, oppSide: m.oppSide, oppLives: m.lives, locked: false, timerEnd: 0, dur: 60, simGo: false, pending: null, oppName: 'Rival' };
      MP.status = 'playing'; MP.err = ''; S.flip = false; ui().fogA = S.mp.mode === 'coop' ? 0 : 1;
      C.newGame(m.side, 'mp'); if (S.mp.mode === 'coop') { S.maxLives = S.lives = m.lives; } G.Audio.music(true, m.side); S.picksLeft = 0;
      break;
    }
    case 'round': beginRound(m); break;
    case 'combat': startSim(m); break;
    case 'ally': if (S.mp) { C.mpGhosts(m.units); fixConflicts(); } break;
    case 'fix': fixConflicts(); break;
    case 'allyready': if (S.mp) S.mp.allyReady = true; break;
    case 'gameover': if (S.mp) { S.mp.over = { winner: m.winner, points: m.points, coop: m.coop, win: m.win }; if (!S.mp.pending && S.phase !== 'combat') endGame(overKind(S.mp.over)); } break;
    case 'oppleft': if (MP.status === 'playing') { if (S.mp.mode === 'coop') { MP.err = 'Tu compañero abandonó la partida.'; endGame('lose'); } else { MP.err = 'Tu rival abandonó la partida.'; endGame('win'); } } break;
  }
}
const ui = () => G.UI.ui;
const overKind = o => (o.coop ? (o.win ? 'win' : 'lose') : o.winner === S.mp.me ? 'win' : o.winner === -1 ? 'draw' : 'lose');
function fixConflicts() { // mis unidades que chocan con las del compañero se mueven a una casilla libre
  for (const u of C.boardUnits()) if (S.units.some(g => g.partner && g.c === u.c && g.r === u.r)) {
    const spot = C.freeHex(); if (!spot) continue; const p = C.hexXY(spot.c, spot.r); u.c = spot.c; u.r = spot.r; u.x = p.x; u.y = p.y; u.home = { c: spot.c, r: spot.r };
  }
}

function beginRound(m) {
  const mp = S.mp; if (!mp) return;
  S.round = m.round; mp.dur = m.dur; mp.timerEnd = now() + m.dur * 1000; mp.locked = false; mp.sentList = null; mp.pending = null; mp.simGo = false; mp.shop = !!m.shop; mp.worth = m.worth || 0; mp.final = !!m.final; mp.extra = !!m.extra;
  S.units = S.units.filter(u => u.team === 0 && !u.temp && !u.partner); S.screen = 'game'; S.result = null; mp.allyReady = false; mp.lastSig = null;
  if (m.shop) { S.shop = { offers: C.rollShop(), picked: [] }; S.screen = 'shop'; S.phase = 'shop'; S.selected = null; }
  else C.startSelect();
  if (mp.mode === 'coop' && m.enemy) C.mpShowEnemy(m.enemy);
  S.banner = m.shop ? 'TIENDA' : m.final ? '¡RONDA FINAL!' : m.extra ? 'DESEMPATE' : 'RONDA ' + S.round; S.bannerT = 1.4;
  if (m.final) C.say('¡La ronda final vale 3 puntos!', 3.5); else if (m.extra) C.say('Empate: ronda de desempate (1 punto).', 3.5);
}
/* colocación automática (por rol) cuando se acaba el tiempo */
const PREF = { tanque: 9, kamikaze: 9.5, atacante: 10, asesino: 10.5, area: 12, tropas: 13, pistolero: 15, mago: 16, apoyo: 16.5, medico: 17 };
function autoPlace() {
  for (let i = 0; i < 10; i++) {
    const u = S.bench[i]; if (!u) continue; if (C.boardUnits().length >= S.cap) break;
    const rr = Math.round(PREF[u.d.role] || 12);
    outer: for (let dr = 0; dr < 9; dr++) for (const r of [rr + dr, rr - dr]) { if (r < 9 || r > 17) continue; for (const c of (S.mp && S.mp.mode === 'coop' && S.mp.me === 1 ? [5, 3, 7, 1, 4, 2, 6, 0, 8] : [4, 2, 6, 0, 8, 3, 5, 1, 7])) if (!C.unitAtHex(c, r, 0)) { C.dropOnBoard(u, i, c, r); break outer; } }
  }
}
MP.autoFinish = function () {
  const mp = S.mp; if (!mp || mp.locked) return;
  if (S.screen === 'shop' && S.shop) { const o = S.shop.offers; let g = 0; while (S.shop.picked.length < 2 && g++ < 30) { const id = o[Math.floor(Math.random() * o.length)]; if (!S.shop.picked.includes(id)) S.shop.picked.push(id); } C.confirmShop(); }
  if (S.phase === 'select') {
    if (S.vegePick) C.pickVege(D.ROSTER.plant[Math.floor(Math.random() * 11)]);
    let g = 0; while (S.picksLeft > 0 && g++ < 6) { if (!C.pickOffer(Math.floor(Math.random() * 3))) break; }
    if (S.picksLeft > 0) { S.picksLeft = 0; S.phase = 'prep'; }
  }
  autoPlace(); MP.sendBoard();
};
MP.sendBoard = function () {
  const mp = S.mp; if (!mp || mp.locked) return;
  mp.locked = true; mp.sentList = C.boardUnits(); S.phase = 'wait'; S.screen = 'game'; S.selected = null;
  send({ t: 'board', units: C.mpDescribe() });
};
MP.ready = function () { if (S.phase === 'prep') MP.sendBoard(); };
MP.timeLeft = () => (S.mp && S.mp.timerEnd ? Math.max(0, Math.ceil((S.mp.timerEnd - now()) / 1000)) : 0);
MP.tick = function (dt) {
  const mp = S.mp; if (!mp || MP.status !== 'playing') return;
  if (mp.mode === 'coop' && !mp.locked && (S.phase === 'select' || S.phase === 'prep' || S.screen === 'shop')) {
    const d = C.mpDescribe(), sig = JSON.stringify(d); if (sig !== mp.lastSig) { mp.lastSig = sig; send({ t: 'place', units: d }); }
  }
  if (!mp.locked && mp.timerEnd && now() >= mp.timerEnd && (S.phase === 'select' || S.phase === 'prep' || S.screen === 'shop')) MP.autoFinish();
};

function startSim(m) {
  const mp = S.mp; if (!mp) return;
  if (!mp.locked) { mp.sentList = C.boardUnits(); mp.locked = true; }
  mp.stash = S.units.filter(u => u.team === 0 && !u.temp && !u.partner); mp.pending = m; mp.simGo = false; mp.acc = 0;
  mp.myLives = m.lives[mp.me]; mp.oppLives = m.lives[1 - mp.me];
  if (m.points) { mp.myPts = m.points[mp.me]; mp.oppPts = m.points[1 - mp.me]; }
  if (mp.mode === 'coop') { mp.off = mp.me === 0 ? 0 : m.host.length; mp.mine = mp.me === 0 ? m.host : m.guest; C.mpBuildCoop(m.host.concat(m.guest), m.enemy, m.seed); S.flip = false; }
  else { C.mpBuild(m.host, m.guest, m.seed); S.flip = mp.me === 1; } S.speed = 1; S.selected = null;
  S.banner = '¡COMBATE!'; S.bannerT = 1.6; S.msgT = 0; G.Audio.sfx('start');
}
/* paso fijo de simulación (idéntico en ambos clientes y en el servidor) */
MP.stepSim = function (dt) {
  const mp = S.mp; if (!mp || S.phase !== 'combat') return;
  if (!mp.simGo) { if (ui().fogA <= .06) mp.simGo = true; else return; }
  mp.acc += dt * S.speed; let n = 0;
  while (mp.acc >= .05 && n++ < 8) { mp.acc -= .05; C.update(.05); if (S.phase !== 'combat') break; }
};
G.MPHook = {
  combatEnded() {
    const mp = S.mp; if (!mp || !mp.pending) return;
    const pc = mp.pending, v = pc.verdict, mine = mp.mode === 'coop' ? v : mp.me === 0 ? v : (v === 'win' ? 'lose' : v === 'lose' ? 'win' : 'draw');
    let gone;
    if (mp.mode === 'coop') { const al = mp.mine.map(d => mp.sentList.find(u => u.c === d.c && u.r === d.r) || null); gone = C.mpApplyEventsCoop(al, mp.off, S.mpEvents || []); }
    else gone = C.mpApplyEvents(mp.sentList, mp.me, S.mpEvents || []);
    C.mpEnd(); C.mpRestore(mp.stash, gone); S.lives = mp.myLives; mp.pending = null; mp.locked = true;
    S.banner = mine === 'win' ? '¡RONDA GANADA!' : mine === 'lose' ? 'RONDA PERDIDA' : 'EMPATE'; S.bannerT = 2;
    if (mp.mode === 'ext') { if (mine === 'win') C.say('+' + pc.worth + (pc.worth > 1 ? ' puntos' : ' punto') + ' para ti', 3); else if (mine === 'lose') C.say('El rival suma +' + pc.worth + (pc.worth > 1 ? ' puntos' : ' punto'), 3); }
    else if (mine === 'lose') C.say((mp.mode === 'coop' ? 'Pierden una vida (' : 'Pierdes una vida (') + mp.myLives + ' restantes)', 3);
    send({ t: 'done' });
    if (mp.over) endGame(overKind(mp.over));
  }
};
/* texto del teclado en la pantalla online */
MP.textKey = function (e) {
  const inp = MP.input, f = inp.focus; if (f !== 'code' && f !== 'url') return false;
  if (e.key === 'Backspace') { inp[f] = inp[f].slice(0, -1); return true; }
  if (e.key === 'Enter') { if (f === 'code' && inp.code.length === 4) MP.join(inp.code); return true; }
  if (e.key === 'Tab') { if (MP.needsUrl()) inp.focus = f === 'code' ? 'url' : 'code'; return true; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') { navigator.clipboard && navigator.clipboard.readText().then(t => { inp[f] = f === 'code' ? t.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) : t.trim().slice(0, 120); }).catch(() => {}); return true; }
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
    if (f === 'code') { const ch = e.key.toUpperCase(); if (/[A-Z]/.test(ch) && inp.code.length < 4) inp.code += ch; } else if (inp.url.length < 120) inp.url += e.key;
    return true;
  }
  return false;
};
G.MP = MP;
})(window);
