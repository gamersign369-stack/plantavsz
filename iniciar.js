/* Inicia el servidor + un enlace HTTPS publico (tunel gratuito de Cloudflare), todo automatico. */
'use strict';
const fs = require('fs'), path = require('path'), https = require('https'), os = require('os'), { spawn, exec } = require('child_process');
process.env.PORT = process.env.PORT || '8080';
const PORT = process.env.PORT;
const isWin = process.platform === 'win32';
const BIN = process.env.CF_BIN || path.join(__dirname, isWin ? 'cloudflared.exe' : 'cloudflared');
const URL_DL = 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe';
const say = (...a) => console.log(...a);

function download(url, dest, redirects = 0) {
  return new Promise((res, rej) => {
    https.get(url, { headers: { 'user-agent': 'patio-tactico' } }, r => {
      if ([301, 302, 303, 307, 308].includes(r.statusCode) && r.headers.location && redirects < 6) { r.resume(); return download(r.headers.location, dest, redirects + 1).then(res, rej); }
      if (r.statusCode !== 200) { r.resume(); return rej(new Error('HTTP ' + r.statusCode)); }
      const tmp = dest + '.part', f = fs.createWriteStream(tmp); let got = 0, last = 0; const total = +r.headers['content-length'] || 0;
      r.on('data', c => { got += c.length; if (total && got - last > 4e6) { last = got; process.stdout.write('\r   descargando… ' + Math.round(got * 100 / total) + '%  '); } });
      r.pipe(f); f.on('finish', () => f.close(() => { fs.renameSync(tmp, dest); say('\r   descarga completa.        '); res(); })); f.on('error', rej); r.on('error', rej);
    }).on('error', rej);
  });
}
function lan() { for (const l of Object.values(os.networkInterfaces())) for (const i of l) if (i.family === 'IPv4' && !i.internal) return i.address; return null; }
function banner(url, dnsOk) {
  const line = '='.repeat(64);
  say('\n' + line + '\n  ¡LISTO!\n\n  TÚ juega aquí (siempre funciona):   http://localhost:' + PORT + '\n\n  Pásale a tu AMIGO este enlace:\n\n      ' + url + '\n\n  Luego: JUGAR ONLINE -> uno CREA SALA, el otro escribe el código.\n  No cierres esta ventana mientras juegan.' + (dnsOk ? '' : '\n\n  (Si a tu amigo le dice "no se puede acceder", que espere 1 minuto y\n   recargue; si sigue igual, que cambie su DNS a 1.1.1.1)') + '\n' + line + '\n');
  if (isWin) { exec('echo|set /p="' + url + '"|clip'); exec('start "" "http://localhost:' + PORT + '"'); }
}
const dns = require('dns');
async function waitDns(host, tries) { for (let i = 0; i < tries; i++) { const ok = await new Promise(r => dns.lookup(host, e => r(!e))); if (ok) return true; await new Promise(r => setTimeout(r, 2000)); } return false; }

(async () => {
  say('\n  PlantaVSZ Team-fight PVP and PVE - ONLINE\n');
  require('./server.js'); // arranca el servidor del juego
  await new Promise(r => setTimeout(r, 600));
  say('  Servidor listo en http://localhost:' + PORT + (lan() ? '   (misma red: http://' + lan() + ':' + PORT + ')' : ''));
  if (!fs.existsSync(BIN)) {
    if (!isWin) { say('  (Sin cloudflared: solo juego local/red).'); return; }
    say('  Primera vez: descargando el túnel HTTPS gratuito (unos 30 MB)…');
    try { await download(URL_DL, BIN); } catch (e) { say('  No se pudo descargar el túnel (' + e.message + '). Revisa tu internet/antivirus.\n  Puedes jugar igual por la red local con la dirección de arriba.'); return; }
  }
  let url = null, reg = false, shown = false, tail = [], tries = 0, child = null;
  const logf = path.join(__dirname, 'tunel_log.txt');
  const tryShow = async () => {
    if (!url || !reg || shown) return; shown = true; banner(url, true);
    say('  Comprobando que el enlace ya responde para tu amigo (puede tardar hasta 1 minuto)…');
    const ok = await waitDns(url.replace('https://', ''), +process.env.DNS_TRIES || 30);
    say(ok ? '  ✔ El enlace ya está activo: tu amigo ya puede entrar.' : '  ⚠ El enlace aún no responde desde tu PC. Espera 1 minuto; si tu amigo no entra, que cambie su DNS a 1.1.1.1.');
  };
  const onData = d => {
    const t = d.toString(); tail.push(...t.split(/\r?\n/).filter(Boolean)); tail = tail.slice(-25); try { fs.appendFileSync(logf, t); } catch (e) {}
    const m = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(t); if (m && !url) url = m[0];
    if (/registered tunnel connection|Registered tunnel/i.test(t)) reg = true; tryShow();
  };
  const maxTries = +process.env.TUNNEL_TRIES || 6;
  const start = async () => {
    tries++; url = null; reg = false; shown = false; tail = [];
    say(tries === 1 ? '  Creando tu enlace HTTPS…' : '  Reintentando crear el enlace (' + tries + '/' + maxTries + ')…');
    child = spawn(BIN, ['tunnel', '--no-autoupdate', '--url', 'http://localhost:' + PORT], { stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', onData); child.stderr.on('data', onData);
    child.on('error', e => { say('  No se pudo iniciar el túnel: ' + e.message); });
    child.on('exit', async code => {
      if (shown) { say('  El túnel se cerró (código ' + code + '). Cierra esta ventana y vuelve a abrir Jugar_Online.bat.'); process.exit(1); }
      say('  El túnel falló (código ' + code + '). Motivo:'); tail.slice(-6).forEach(l => say('     ' + l.slice(0, 200)));
      let size = 0; try { size = fs.statSync(BIN).size; } catch (e) {}
      if (isWin && !process.env.CF_BIN && size < 15e6) { say('  El programa del túnel parece incompleto/dañado: lo vuelvo a descargar…'); try { fs.unlinkSync(BIN); await download(URL_DL, BIN); } catch (e) { say('  No se pudo descargar: ' + e.message); } }
      if (tries >= maxTries) { say('\n  No se logró crear el enlace. Qué puedes hacer:\n   1) Espera unos minutos y abre Jugar_Online.bat de nuevo (Cloudflare a veces está saturado).\n   2) Revisa tu internet / que el antivirus o el firewall no bloqueen cloudflared.exe.\n   3) Mientras tanto puedes jugar en tu red local: http://localhost:' + PORT + (lan() ? '  o  http://' + lan() + ':' + PORT : '') + '\n  (El detalle quedó en tunel_log.txt)'); return; }
      const wait = 4 + tries * 3; say('  Esperando ' + wait + ' s…'); setTimeout(start, wait * 1000);
    });
  };
  start();
  setTimeout(() => { if (!shown) say('  …sigue intentando conectar (puede tardar unos segundos).'); }, 20000);
  setTimeout(() => { if (url && !shown) { reg = true; tryShow(); } }, 45000);
  process.on('SIGINT', () => { try { child && child.kill(); } catch (e) {} process.exit(0); });
})();
