/* Audio sintetizado (sin archivos): efectos y música de fondo */
(function (G) {
'use strict';
let ac = null, master = null, sfxG = null, musG = null, muted = false, musicOn = false, noiseBuf = null;
const Audio = {};

function init() {
  if (ac) return;
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = .8; master.connect(ac.destination);
    sfxG = ac.createGain(); sfxG.gain.value = .55; sfxG.connect(master);
    musG = ac.createGain(); musG.gain.value = .16; musG.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { ac = null; }
}
Audio.init = function () { init(); if (ac && ac.state === 'suspended') ac.resume(); };

function tone(freq, dur, type, vol, slide, when) {
  if (!ac || muted) return;
  const t = ac.currentTime + (when || 0);
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(vol || .3, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g); g.connect(sfxG); o.start(t); o.stop(t + dur + .02);
}
function noise(dur, vol, freq, when, q) {
  if (!ac || muted) return;
  const t = ac.currentTime + (when || 0);
  const s = ac.createBufferSource(); s.buffer = noiseBuf;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 1200; if (q) f.Q.value = q;
  const g = ac.createGain(); g.gain.setValueAtTime(vol || .3, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfxG); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}
let lastHit = 0;
Audio.sfx = function (n) {
  if (!ac || muted) return;
  const now = ac.currentTime;
  switch (n) {
    case 'click': tone(660, .08, 'triangle', .25, 1.4); break;
    case 'pick': tone(520, .1, 'triangle', .3, 1.5); tone(780, .14, 'triangle', .3, 1.3, .08); break;
    case 'drop': tone(300, .09, 'sine', .35, .6); break;
    case 'bad': tone(180, .18, 'sawtooth', .22, .7); break;
    case 'start': [392, 523, 659, 784].forEach((f, i) => tone(f, .2, 'square', .16, 1, i * .07)); break;
    case 'hit': if (now - lastHit < .045) return; lastHit = now; noise(.07, .22, 900); tone(160, .07, 'square', .12, .6); break;
    case 'pea': tone(520, .07, 'sine', .14, 1.8); break;
    case 'shoot': tone(300, .09, 'square', .12, .5); noise(.05, .1, 2500); break;
    case 'ice': tone(1200, .15, 'sine', .13, .5); tone(1800, .1, 'sine', .08, .6, .03); break;
    case 'magic': tone(400, .25, 'sine', .15, 2.2); tone(600, .25, 'triangle', .1, 2, .05); break;
    case 'heal': tone(660, .12, 'sine', .18, 1); tone(880, .16, 'sine', .18, 1, .1); tone(1100, .2, 'sine', .15, 1, .2); break;
    case 'boom': noise(.6, .7, 500); tone(70, .5, 'sawtooth', .4, .3); break;
    case 'slam': noise(.4, .5, 300); tone(55, .35, 'sine', .5, .5); break;
    case 'cast': tone(300, .3, 'sawtooth', .12, 3); tone(450, .3, 'triangle', .12, 3, .05); break;
    case 'bite': noise(.08, .3, 1800); tone(220, .1, 'square', .15, .5); tone(140, .12, 'square', .15, .5, .08); break;
    case 'die': tone(260, .3, 'triangle', .2, .3); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(f, .28, 'triangle', .22, 1, i * .13)); break;
    case 'lose': [392, 330, 262, 196].forEach((f, i) => tone(f, .3, 'sawtooth', .16, .95, i * .17)); break;
    case 'shield': tone(500, .25, 'triangle', .18, 1.6); break;
    case 'summon': tone(250, .2, 'square', .13, 2); tone(400, .25, 'square', .13, 2, .1); break;
    case 'laser': tone(900, .5, 'sawtooth', .1, .4); break;
    case 'poof': noise(.2, .2, 700); break;
  }
};

/* música: arpegio alegre + bajo, dos "ambientes" */
const SCALE_P = [0, 4, 7, 9, 12, 9, 7, 4], SCALE_Z = [0, 3, 7, 10, 12, 10, 7, 3];
let step = 0, timer = null, mood = 'plant';
function tick() {
  if (!ac || muted || !musicOn) return;
  const sc = mood === 'zombie' ? SCALE_Z : SCALE_P;
  const root = mood === 'zombie' ? 146.8 : 196;
  const bar = Math.floor(step / 8) % 4, prog = [0, 5, 3, 7][bar] * (mood === 'zombie' ? 0 : 1) + (mood === 'zombie' ? [0, -2, -4, -2][bar] : 0);
  const f = root * Math.pow(2, (sc[step % 8] + prog) / 12);
  const t = ac.currentTime;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = mood === 'zombie' ? 'sawtooth' : 'triangle'; o.frequency.value = f;
  g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + .28);
  o.connect(g); g.connect(musG); o.start(t); o.stop(t + .3);
  if (step % 4 === 0) {
    const b = ac.createOscillator(), bg = ac.createGain();
    b.type = 'sine'; b.frequency.value = root / 2 * Math.pow(2, prog / 12);
    bg.gain.setValueAtTime(.7, t); bg.gain.exponentialRampToValueAtTime(.001, t + .5);
    b.connect(bg); bg.connect(musG); b.start(t); b.stop(t + .52);
  }
  step++;
}
Audio.music = function (on, m) {
  init(); musicOn = on; if (m) mood = m;
  if (timer) { clearInterval(timer); timer = null; }
  if (on && ac) timer = setInterval(tick, 230);
};
Audio.setMood = m => { mood = m; };
Audio.toggleMute = function () { muted = !muted; return muted; };
Audio.isMuted = () => muted;

G.Audio = Audio;
})(window);
