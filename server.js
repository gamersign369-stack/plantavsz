/* PlantaVSZ Team-fight PVP and PVE — servidor online
   - Sirve el juego por HTTP(S) desde ./public
   - Empareja jugadores por WebSocket (sala con código o cola rápida)
   - Ejecuta la MISMA simulación determinista del juego (data.js + core.js) para dar el veredicto de cada ronda */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;
const ROOT = fs.existsSync(path.join(__dirname, 'public')) ? path.join(__dirname, 'public') : path.join(__dirname, '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };

/* ---------- simulación (Core del juego dentro de un contexto vm) ---------- */
const SRC = ['data.js', 'core.js'].map(f => fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'));
function makeCore() {
  const noop = new Proxy(function () {}, { get: () => noop, apply: () => undefined });
  const stub = new Proxy({}, { get: () => noop });
  const sb = { Math, console }; sb.window = sb; sb.FX = stub; sb.Audio = stub; sb.Models = {}; sb.Engine = {}; sb.Items = {};
  vm.createContext(sb);
  for (const code of SRC) vm.runInContext(code, sb, { timeout: 5000 });
  return sb.Core;
}
const D = makeCore().D; // datos para validar
function simulateCoop(host, guest, enemy, seed) {
  const C = makeCore(), S = C.S; C.mpBuildCoop(host.concat(guest), enemy, seed);
  for (let i = 0; i < 3300 && !S.result; i++) C.update(.05);
  return S.result || 'draw';
}
const enemyFor = (round, side) => makeCore().mpCoopEnemy(round, side);
function simulate(host, guest, seed) {
  const C = makeCore(), S = C.S;
  C.mpBuild(host, guest, seed);
  for (let i = 0; i < 3300 && !S.result; i++) C.update(.05);
  return S.result || 'draw';
}

/* ---------- validación de tableros ---------- */
const num = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(+v) ? +v : 0));
function sanitize(list, side, round, taken) {
  const out = [], seen = new Set(taken || []), cap = D.cap(round);
  if (!Array.isArray(list)) return out;
  const roster = D.ROSTER[side], itemOk = new Set(D.ITEM_IDS[side]);
  for (const d of list) {
    if (out.length >= cap) break;
    if (!d || !roster.includes(d.id)) continue;
    const c = Math.round(+d.c), r = Math.round(+d.r), key = c + ',' + r;
    if (!(c >= 0 && c <= 8 && r >= 9 && r <= 17) || seen.has(key)) continue;
    seen.add(key);
    const items = (Array.isArray(d.items) ? d.items : []).filter(i => itemOk.has(i) && !D.ITEMS[i].sel).slice(0, 2);
    const b = d.bonus || {};
    out.push({ id: d.id, star: Math.round(num(d.star, 1, 3)) || 1, items, vege: !!d.vege, bonus: { hp: Math.round(num(b.hp, 0, 3000)), dmg: +num(b.dmg, 0, 6).toFixed(2) }, c, r });
  }
  return out;
}

/* ---------- salas ---------- */
const rooms = new Map(); let queue = [];
const EXT_ROUNDS = 10, EXT_MAX = 13; // extendido: 10 rondas (+ hasta 3 de desempate)
const modeOf = m => (m === 'ext' ? 'ext' : m === 'coop' ? 'coop' : 'normal');
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () => { for (;;) { let c = ''; for (let i = 0; i < 4; i++) c += LETTERS[Math.floor(Math.random() * LETTERS.length)]; if (!rooms.has(c)) return c; } };
const send = (ws, o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
const cellsOf = l => (l || []).map(d => d.c + ',' + d.r);
const opp = (room, ws) => room.players[0] === ws ? room.players[1] : room.players[0];

function beginMatch(room) {
  room.started = true; room.lives = room.mode === 'coop' ? [5, 5] : [3, 3]; room.points = [0, 0]; room.round = 0;
  room.players.forEach((ws, i) => send(ws, { t: 'start', you: i, side: room.sides[i], oppSide: room.mode === 'coop' ? (room.sides[i] === 'plant' ? 'zombie' : 'plant') : room.sides[1 - i], lives: room.lives[0], mode: room.mode, rounds: room.mode === 'ext' ? EXT_ROUNDS : 0 }));
  nextRound(room);
}
function nextRound(room) {
  clearTimeout(room.timer); room.round++; room.boards = [null, null]; room.places = [[], []]; if (room.mode === 'coop') room.enemy = enemyFor(room.round, room.sides[0]); room.done = [false, false]; room.state = 'prep';
  const shop = room.round > 1 && room.round <= 10 && (room.round - 1) % 3 === 0, dur = shop ? 180 : 60;
  room.worth = room.mode === 'ext' ? (room.round === EXT_ROUNDS ? 3 : 1) : 0;
  room.players.forEach(ws => send(ws, { t: 'round', round: room.round, dur, shop, worth: room.worth, final: room.mode === 'ext' && room.round === EXT_ROUNDS, extra: room.mode === 'ext' && room.round > EXT_ROUNDS, enemy: room.mode === 'coop' ? room.enemy : undefined }));
  room.timer = setTimeout(() => { for (let i = 0; i < 2; i++) if (!room.boards[i]) room.boards[i] = room.mode === 'coop' ? (room.places[i] || []) : []; runCombat(room); }, (dur + 8) * 1000);
}
function runCombat(room) {
  if (room.state !== 'prep') return; room.state = 'combat'; clearTimeout(room.timer);
  const seed = (Math.random() * 2 ** 31) | 0, [host, guest] = room.boards;
  if (room.mode === 'coop') {
    let v; try { v = simulateCoop(host, guest, room.enemy, seed); } catch (e) { console.error('sim error', e); v = 'lose'; }
    v = v === 'win' ? 'win' : 'lose'; room.lastWin = v === 'win'; if (!room.lastWin) room.lives[0]--; room.lives[1] = room.lives[0];
    room.players.forEach(ws => send(ws, { t: 'combat', mode: 'coop', host, guest, enemy: room.enemy, seed, verdict: v, lives: room.lives.slice() }));
    room.timer = setTimeout(() => finishRound(room), 240000); return;
  }
  let verdict; try { verdict = simulate(host, guest, seed); } catch (e) { console.error('sim error', e); verdict = 'draw'; }
  if (room.mode === 'ext') { if (verdict === 'win') room.points[0] += room.worth; else if (verdict === 'lose') room.points[1] += room.worth; }
  else if (verdict === 'win') room.lives[1]--; else if (verdict === 'lose') room.lives[0]--;
  room.players.forEach(ws => send(ws, { t: 'combat', host, guest, seed, verdict, lives: room.lives.slice(), points: room.points.slice(), worth: room.worth }));
  room.timer = setTimeout(() => finishRound(room), 240000); // por si un cliente no responde
}
function finishRound(room) {
  if (room.state !== 'combat') return; clearTimeout(room.timer); room.state = 'between';
  let over = false, winner = -1;
  if (room.mode === 'coop') {
    const lost = room.lives[0] <= 0, won = room.lastWin && room.round >= 10;
    if (lost || won) { room.players.forEach(ws => send(ws, { t: 'gameover', coop: true, win: !lost && won })); room.state = 'over'; setTimeout(() => closeRoom(room), 60000); return; }
    return nextRound(room);
  }
  if (room.mode === 'ext') {
    if (room.round >= EXT_ROUNDS && (room.points[0] !== room.points[1] || room.round >= EXT_MAX)) { over = true; winner = room.points[0] > room.points[1] ? 0 : room.points[1] > room.points[0] ? 1 : -1; }
  } else if (room.lives[0] <= 0 || room.lives[1] <= 0) { over = true; winner = room.lives[0] > 0 ? 0 : room.lives[1] > 0 ? 1 : -1; }
  if (over) { room.players.forEach(ws => send(ws, { t: 'gameover', winner, points: room.points.slice() })); room.state = 'over'; setTimeout(() => closeRoom(room), 60000); return; }
  nextRound(room);
}
function closeRoom(room) { clearTimeout(room.timer); for (const [k, r] of rooms) if (r === room) rooms.delete(k); for (const ws of room.players) if (ws) ws.room = null; }
function leave(ws) {
  queue = queue.filter(q => q !== ws);
  const room = ws.room; if (!room) return; ws.room = null;
  const o = opp(room, ws); if (o) { send(o, { t: 'oppleft' }); o.room = null; }
  closeRoom(room);
}

function onMsg(ws, m) {
  switch (m.t) {
    case 'create': {
      leave(ws); const side = m.side === 'zombie' ? 'zombie' : 'plant', code = newCode();
      const mode = modeOf(m.mode), room = { code, mode, players: [ws, null], sides: [side, mode === 'coop' ? side : side === 'plant' ? 'zombie' : 'plant'], started: false };
      rooms.set(code, room); ws.room = room; send(ws, { t: 'created', code }); break;
    }
    case 'join': {
      leave(ws); const room = rooms.get(String(m.code || '').toUpperCase());
      if (!room || room.started || room.players[1]) return send(ws, { t: 'error', msg: 'La sala no existe o ya está llena.' });
      room.players[1] = ws; ws.room = room; beginMatch(room); break;
    }
    case 'queue': {
      leave(ws); const mode = modeOf(m.mode); ws.qmode = mode; const other = queue.find(q => q.readyState === 1 && q.qmode === mode);
      if (!other) { queue.push(ws); break; }
      queue = queue.filter(q => q !== other);
      const s0 = Math.random() < .5 ? 'plant' : 'zombie', room = { code: newCode(), mode, players: [other, ws], sides: [s0, mode === 'coop' ? s0 : s0 === 'plant' ? 'zombie' : 'plant'], started: false };
      rooms.set(room.code, room); other.room = ws.room = room; beginMatch(room); break;
    }
    case 'leave': leave(ws); break;
    case 'board': {
      const room = ws.room; if (!room || room.state !== 'prep') return;
      const i = room.players.indexOf(ws); if (i < 0 || room.boards[i]) return;
      const taken = room.mode === 'coop' ? cellsOf(room.boards[1 - i] || room.places[1 - i]) : null;
      room.boards[i] = sanitize(m.units, room.sides[i], room.round, taken);
      if (room.mode === 'coop') { room.places[i] = room.boards[i]; const o = room.players[1 - i]; send(o, { t: 'ally', units: room.boards[i] }); send(o, { t: 'allyready' }); }
      if (room.boards[0] && room.boards[1]) runCombat(room); break;
    }
    case 'place': { // CO-OP: colocación en vivo sobre el mismo patio
      const room = ws.room; if (!room || room.mode !== 'coop' || room.state !== 'prep') return;
      const i = room.players.indexOf(ws); if (i < 0 || room.boards[i]) return;
      const free = sanitize(m.units, room.sides[i], room.round), ok = sanitize(m.units, room.sides[i], room.round, cellsOf(room.boards[1 - i] || room.places[1 - i]));
      room.places[i] = ok; send(room.players[1 - i], { t: 'ally', units: ok }); if (ok.length < free.length) send(ws, { t: 'fix' }); break;
    }
    case 'done': {
      const room = ws.room; if (!room || room.state !== 'combat') return;
      const i = room.players.indexOf(ws); room.done[i] = true;
      if (room.done[0] && room.done[1]) finishRound(room); break;
    }
  }
}

/* ---------- HTTP + WebSocket ---------- */
const server = http.createServer((req, res) => {
  let u = decodeURIComponent((req.url || '/').split('?')[0]);
  if (u === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ok: true, rooms: rooms.size, waiting: queue.length })); }
  if (u === '/') u = '/index.html';
  const f = path.normalize(path.join(ROOT, u));
  if (!f.startsWith(ROOT) || /[\\/](server|node_modules)[\\/]/.test(f.slice(ROOT.length))) { res.writeHead(403); return res.end('403'); }
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache' }); res.end(data);
  });
});
const wss = new WebSocketServer({ server, maxPayload: 64 * 1024 });
wss.on('connection', ws => {
  ws.alive = true; ws.on('pong', () => { ws.alive = true; });
  ws.on('message', buf => { let m; try { m = JSON.parse(buf.toString()); } catch (e) { return; } if (m && typeof m === 'object') { try { onMsg(ws, m); } catch (e) { console.error(e); } } });
  ws.on('close', () => leave(ws)); ws.on('error', () => {});
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; try { ws.ping(); } catch (e) {} } }, 25000);
server.listen(PORT, () => console.log('PlantaVSZ Team-fight PVP and PVE online escuchando en el puerto ' + PORT));
module.exports = { simulate, sanitize };
