/* Iconos de items dibujados con canvas (abonos/macetas para plantas, herramientas/frascos para zombis) */
(function (G) {
'use strict';
const D = G.Data;
const I = {};
const OUT = '#2a1608';

function shade(hex, k) { // k>0 aclara, k<0 oscurece
  const s = hex.replace('#', ''); const v = [0, 2, 4].map(i => parseInt(s.substr(i, 2), 16));
  return 'rgb(' + v.map(x => Math.max(0, Math.min(255, Math.round(k > 0 ? x + (255 - x) * k : x * (1 + k))))).join(',') + ')';
}
function grad(c, x0, y0, x1, y1, col) { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, shade(col, .35)); g.addColorStop(.5, col); g.addColorStop(1, shade(col, -.35)); return g; }
function fs(c, col, lw) { c.fillStyle = col; c.fill(); c.lineWidth = lw || .07; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); }

/* adornos (glifo) dibujados en el centro (0,0) con radio ~.22 */
function glyph(c, g, col) {
  c.save(); c.fillStyle = col; c.strokeStyle = OUT; c.lineWidth = .045; c.lineJoin = 'round';
  c.beginPath();
  if (g === 'star') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .1 : .22; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); }
  else if (g === 'heart') { c.moveTo(0, .2); c.bezierCurveTo(-.3, -.02, -.18, -.26, 0, -.1); c.bezierCurveTo(.18, -.26, .3, -.02, 0, .2); }
  else if (g === 'bolt') { c.moveTo(.06, -.24); c.lineTo(-.14, .04); c.lineTo(-.01, .04); c.lineTo(-.07, .24); c.lineTo(.15, -.06); c.lineTo(.02, -.06); c.closePath(); }
  else if (g === 'plus') { const a = .06, b = .2; c.moveTo(-a, -b); c.lineTo(a, -b); c.lineTo(a, -a); c.lineTo(b, -a); c.lineTo(b, a); c.lineTo(a, a); c.lineTo(a, b); c.lineTo(-a, b); c.lineTo(-a, a); c.lineTo(-b, a); c.lineTo(-b, -a); c.lineTo(-a, -a); c.closePath(); }
  else if (g === 'drop') { c.moveTo(0, -.24); c.bezierCurveTo(.2, -.02, .2, .2, 0, .2); c.bezierCurveTo(-.2, .2, -.2, -.02, 0, -.24); }
  else if (g === 'flame') { c.moveTo(0, -.26); c.bezierCurveTo(.1, -.1, .24, -.02, .16, .12); c.bezierCurveTo(.1, .26, -.1, .26, -.16, .12); c.bezierCurveTo(-.2, 0, -.06, -.06, 0, -.26); }
  else if (g === 'skull') { c.arc(0, -.03, .17, 0, 6.3); c.rect(-.09, .08, .18, .13); c.fill(); c.stroke(); c.beginPath(); c.fillStyle = OUT; c.arc(-.065, -.03, .045, 0, 6.3); c.arc(.065, -.03, .045, 0, 6.3); c.fill(); c.restore(); return; }
  else if (g === 'dice') { c.rect(-.17, -.17, .34, .34); c.fill(); c.stroke(); c.beginPath(); c.fillStyle = OUT; for (const [x, y] of [[-.08, -.08], [.08, .08], [0, 0], [.08, -.08], [-.08, .08]]) { c.moveTo(x + .035, y); c.arc(x, y, .035, 0, 6.3); } c.fill(); c.restore(); return; }
  else if (g === 'cactus') { c.moveTo(-.04, .22); c.lineTo(-.04, -.2); c.arc(0, -.2, .04, Math.PI, 0); c.lineTo(.04, .22); c.closePath(); }
  c.fill(); c.stroke(); c.restore();
}

const SH = {
  sack(c, a, g) {
    c.beginPath(); c.moveTo(-.34, .62); c.bezierCurveTo(-.5, .2, -.42, -.2, -.22, -.34); c.lineTo(-.18, -.5); c.lineTo(.18, -.5); c.lineTo(.22, -.34);
    c.bezierCurveTo(.42, -.2, .5, .2, .34, .62); c.closePath(); fs(c, grad(c, -.4, -.4, .4, .6, a[1]));
    c.beginPath(); c.moveTo(-.24, -.4); c.quadraticCurveTo(0, -.3, .24, -.4); c.lineTo(.3, -.58); c.quadraticCurveTo(0, -.5, -.3, -.58); c.closePath(); fs(c, shade(a[1], .25), .06);
    c.beginPath(); c.ellipse(0, .14, .25, .26, 0, 0, 6.3); fs(c, '#fff3cf', .05);
    c.beginPath(); c.arc(0, .14, .17, 0, 6.3); c.fillStyle = a[2]; c.fill();
    c.save(); c.translate(0, .14); glyph(c, g || 'plus', '#fff3cf'); c.restore();
  },
  pot(c, a, g) {
    // planta
    if (g === 'cactus') { c.beginPath(); c.roundRect(-.1, -.5, .2, .55, .1); fs(c, grad(c, -.1, 0, .1, 0, a[2])); c.beginPath(); c.roundRect(.08, -.3, .2, .12, .06); c.roundRect(.2, -.42, .1, .22, .05); fs(c, a[2], .05); c.beginPath(); c.roundRect(-.28, -.22, .2, .12, .06); c.roundRect(-.3, -.34, .1, .22, .05); fs(c, a[2], .05); }
    else { for (const [x, y, r] of [[-.2, -.3, .17], [.2, -.32, .17], [0, -.45, .2]]) { c.beginPath(); c.ellipse(x, y, r, r * 1.3, x * 2, 0, 6.3); fs(c, grad(c, x - r, y - r, x + r, y + r, a[2]), .06); } }
    c.beginPath(); c.moveTo(-.46, -.02); c.lineTo(-.4, .1); c.lineTo(.4, .1); c.lineTo(.46, -.02); c.closePath(); fs(c, shade(a[1], .2), .06);
    c.beginPath(); c.moveTo(-.38, .1); c.lineTo(-.3, .6); c.quadraticCurveTo(0, .68, .3, .6); c.lineTo(.38, .1); c.closePath(); fs(c, grad(c, -.4, 0, .4, 0, a[1]));
    c.beginPath(); c.ellipse(0, .0, .42, .07, 0, 0, 6.3); c.fillStyle = '#4a2a12'; c.fill();
    if (g && g !== 'cactus') { c.save(); c.translate(0, .36); c.scale(.8, .8); glyph(c, g, '#fff3cf'); c.restore(); }
  },
  jug(c, a, g) {
    c.beginPath(); c.roundRect(-.34, -.18, .68, .8, .16); fs(c, grad(c, -.4, 0, .4, 0, a[1]));
    c.beginPath(); c.moveTo(-.2, -.18); c.lineTo(-.14, -.46); c.lineTo(.14, -.46); c.lineTo(.2, -.18); c.closePath(); fs(c, grad(c, -.2, 0, .2, 0, a[1]), .06);
    c.beginPath(); c.roundRect(-.17, -.62, .34, .18, .05); fs(c, a[2], .06);
    c.beginPath(); c.moveTo(.3, -.05); c.quadraticCurveTo(.58, -.1, .5, .2); c.quadraticCurveTo(.46, .32, .3, .3); c.lineWidth = .07; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.roundRect(-.24, .04, .48, .42, .08); fs(c, '#fff3cf', .05);
    c.save(); c.translate(0, .25); c.scale(.9, .9); glyph(c, g || 'plus', a[2]); c.restore();
  },
  can(c, a) {
    c.beginPath(); c.moveTo(.2, .1); c.lineTo(.62, -.34); c.lineTo(.7, -.28); c.lineTo(.28, .22); c.closePath(); fs(c, grad(c, 0, 0, 1, 0, a[2]), .06);
    c.beginPath(); c.ellipse(.7, -.34, .1, .06, -.8, 0, 6.3); fs(c, a[2], .05);
    c.beginPath(); c.roundRect(-.38, -.16, .62, .72, .12); fs(c, grad(c, -.4, 0, .3, 0, a[1]));
    c.beginPath(); c.moveTo(-.34, -.1); c.bezierCurveTo(-.62, -.2, -.64, .3, -.34, .34); c.lineWidth = .08; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.arc(-.07, -.4, .26, Math.PI, 0); c.lineWidth = .07; c.stroke();
    c.beginPath(); c.ellipse(-.07, -.16, .3, .06, 0, 0, 6.3); fs(c, shade(a[1], .3), .05);
    c.beginPath(); c.arc(-.07, .22, .11, 0, 6.3); c.fillStyle = a[2]; c.fill();
  },
  tray(c, a) {
    c.beginPath(); c.moveTo(-.56, .0); c.lineTo(-.46, .5); c.lineTo(.46, .5); c.lineTo(.56, .0); c.closePath(); fs(c, grad(c, 0, 0, 0, .5, a[1]));
    for (let i = 0; i < 3; i++) {
      const x = -.3 + i * .3; c.beginPath(); c.ellipse(x, .0, .12, .05, 0, 0, 6.3); c.fillStyle = '#3a2210'; c.fill();
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, -.22); c.lineWidth = .06; c.strokeStyle = '#2f8a22'; c.stroke();
      c.beginPath(); c.ellipse(x - .08, -.26, .1, .06, .5, 0, 6.3); c.ellipse(x + .08, -.3, .1, .06, -.5, 0, 6.3); fs(c, a[2], .04);
    }
    c.beginPath(); c.ellipse(0, -.54, .1, .1, 0, 0, 6.3); fs(c, '#ffe14a', .05);
  },
  shovel(c, a) {
    c.save(); c.rotate(.6);
    c.beginPath(); c.roundRect(-.05, -.7, .1, .78, .05); fs(c, grad(c, -.1, 0, .1, 0, a[1]), .06);
    c.beginPath(); c.roundRect(-.15, -.78, .3, .1, .05); fs(c, a[1], .06);
    c.beginPath(); c.moveTo(-.2, .05); c.lineTo(.2, .05); c.lineTo(.24, .38); c.quadraticCurveTo(0, .78, -.24, .38); c.closePath(); fs(c, grad(c, -.2, 0, .2, .6, a[2]));
    c.restore();
  },
  hammer(c, a, g) {
    c.save(); c.rotate(.65);
    c.beginPath(); c.roundRect(-.06, -.4, .12, 1.05, .05); fs(c, grad(c, -.1, 0, .1, 0, a[1]), .06);
    c.beginPath(); c.roundRect(-.34, -.62, .68, .34, .08); fs(c, grad(c, 0, -.6, 0, -.28, a[2]));
    c.save(); c.translate(0, -.45); c.scale(.8, .8); if (g) glyph(c, g, '#d8321a'); c.restore();
    c.restore();
  },
  saw(c, a, g) {
    c.save(); c.rotate(-.2);
    c.beginPath(); c.roundRect(-.62, .0, .32, .34, .1); fs(c, grad(c, 0, 0, 0, .34, a[2]), .06);
    c.beginPath(); c.moveTo(-.3, .02); c.lineTo(.62, -.06); c.lineTo(.62, .3);
    for (let i = 0; i < 9; i++) { c.lineTo(.62 - i * .1 - .05, .42); c.lineTo(.62 - (i + 1) * .1, .3); }
    c.lineTo(-.3, .3); c.closePath(); fs(c, grad(c, 0, 0, 0, .4, a[1]));
    c.save(); c.translate(.1, .12); c.scale(.55, .55); if (g) glyph(c, g, '#d8321a'); c.restore();
    c.restore();
  },
  gear(c, a) {
    c.beginPath(); const N = 10; for (let i = 0; i < N * 2; i++) { const ang = i * Math.PI / N, r = i % 2 ? .4 : .55; c.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } c.closePath();
    fs(c, grad(c, -.5, -.5, .5, .5, a[1]));
    c.beginPath(); c.arc(0, 0, .22, 0, 6.3); fs(c, shade(a[1], -.5), .06);
    c.beginPath(); c.arc(0, 0, .08, 0, 6.3); c.fillStyle = a[2]; c.fill();
  },
  lid(c, a) {
    c.beginPath(); c.ellipse(0, .05, .62, .56, 0, 0, 6.3); fs(c, grad(c, -.5, -.5, .5, .5, a[1]));
    c.beginPath(); c.ellipse(0, .05, .46, .4, 0, 0, 6.3); c.lineWidth = .06; c.strokeStyle = OUT; c.stroke();
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(-.4, .05 + i * .14); c.lineTo(.4, .05 + i * .14); c.lineWidth = .05; c.strokeStyle = a[2]; c.stroke(); }
  },
  toolbox(c, a, g) {
    c.beginPath(); c.arc(0, -.12, .3, Math.PI, 0); c.lineWidth = .1; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.roundRect(-.6, -.12, 1.2, .72, .1); fs(c, grad(c, 0, -.12, 0, .6, a[1]));
    c.beginPath(); c.rect(-.6, .12, 1.2, .06); c.fillStyle = shade(a[1], -.5); c.fill();
    c.beginPath(); c.roundRect(-.12, .06, .24, .18, .04); fs(c, a[2], .05);
    if (g) { c.save(); c.translate(0, .42); c.scale(.55, .55); glyph(c, g, a[2]); c.restore(); }
  },
  flask(c, a, g) {
    c.beginPath(); c.moveTo(-.14, -.6); c.lineTo(.14, -.6); c.lineTo(.14, -.22); c.lineTo(.5, .42); c.quadraticCurveTo(.58, .62, .36, .62); c.lineTo(-.36, .62); c.quadraticCurveTo(-.58, .62, -.5, .42); c.lineTo(-.14, -.22); c.closePath();
    c.fillStyle = 'rgba(215,240,255,.85)'; c.fill();
    c.save(); c.clip(); c.beginPath(); c.moveTo(-.7, .06); c.quadraticCurveTo(-.3, -.04, 0, .06); c.quadraticCurveTo(.3, .16, .7, .06); c.lineTo(.7, .8); c.lineTo(-.7, .8); c.closePath(); c.fillStyle = grad(c, 0, 0, 0, .7, a[2]); c.fill(); c.restore();
    c.beginPath(); c.moveTo(-.14, -.6); c.lineTo(.14, -.6); c.lineTo(.14, -.22); c.lineTo(.5, .42); c.quadraticCurveTo(.58, .62, .36, .62); c.lineTo(-.36, .62); c.quadraticCurveTo(-.58, .62, -.5, .42); c.lineTo(-.14, -.22); c.closePath(); c.lineWidth = .07; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.roundRect(-.2, -.7, .4, .14, .05); fs(c, a[1], .06);
    c.beginPath(); c.arc(-.18, .0, .05, 0, 6.3); c.arc(.1, .2, .04, 0, 6.3); c.fillStyle = 'rgba(255,255,255,.8)'; c.fill();
    if (g) { c.save(); c.translate(0, .34); c.scale(.7, .7); glyph(c, g, '#fff3cf'); c.restore(); }
  },
  tube(c, a, g) {
    c.save(); c.rotate(.5);
    c.beginPath(); c.moveTo(-.16, -.6); c.lineTo(.16, -.6); c.lineTo(.16, .4); c.arc(0, .4, .16, 0, Math.PI); c.lineTo(-.16, -.6); c.closePath(); c.fillStyle = 'rgba(215,240,255,.85)'; c.fill();
    c.save(); c.clip(); c.fillStyle = grad(c, 0, -.1, 0, .6, a[2]); c.fillRect(-.3, -.15, .6, 1); c.restore();
    c.beginPath(); c.moveTo(-.16, -.6); c.lineTo(.16, -.6); c.lineTo(.16, .4); c.arc(0, .4, .16, 0, Math.PI); c.lineTo(-.16, -.6); c.closePath(); c.lineWidth = .07; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.roundRect(-.2, -.68, .4, .12, .05); fs(c, a[1], .06);
    c.save(); c.translate(0, .15); c.scale(.55, .55); c.rotate(-.5); if (g) glyph(c, g, '#fff3cf'); c.restore();
    c.restore();
  },
  beaker(c, a, g) {
    c.beginPath(); c.moveTo(-.34, -.5); c.lineTo(.34, -.5); c.lineTo(.3, .5); c.quadraticCurveTo(0, .66, -.3, .5); c.closePath(); c.fillStyle = 'rgba(215,240,255,.85)'; c.fill();
    c.save(); c.clip(); c.fillStyle = grad(c, 0, -.1, 0, .6, a[2]); c.fillRect(-.4, -.12, .8, 1); c.restore();
    c.beginPath(); c.moveTo(-.34, -.5); c.lineTo(.34, -.5); c.lineTo(.3, .5); c.quadraticCurveTo(0, .66, -.3, .5); c.closePath(); c.lineWidth = .07; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.moveTo(-.4, -.52); c.lineTo(.4, -.52); c.lineWidth = .09; c.stroke();
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-.34 + .02, -.3 + i * .22); c.lineTo(-.18, -.3 + i * .22); c.lineWidth = .04; c.strokeStyle = 'rgba(40,20,10,.6)'; c.stroke(); }
    c.save(); c.translate(0, .22); c.scale(.7, .7); if (g) glyph(c, g, '#fff3cf'); c.restore();
  },
  jar(c, a, g) {
    c.beginPath(); c.roundRect(-.4, -.38, .8, .98, .2); c.fillStyle = 'rgba(215,240,255,.85)'; c.fill();
    c.save(); c.clip(); c.fillStyle = grad(c, 0, -.1, 0, .6, a[1]); c.fillRect(-.5, -.1, 1, 1); c.restore();
    c.beginPath(); c.roundRect(-.4, -.38, .8, .98, .2); c.lineWidth = .07; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.roundRect(-.3, -.6, .6, .26, .07); fs(c, a[2], .06);
    c.save(); c.translate(0, .18); c.scale(.85, .85); if (g) glyph(c, g, '#fff3cf'); c.restore();
  }
};

/* dibuja solo la figura del item centrada en (x,y) con tamaño `s` (lado del recuadro) */
I.shape = function (c, id, x, y, s) {
  const it = D.ITEMS[id]; if (!it) return;
  c.save(); c.translate(x, y); c.scale(s * .5, s * .5);
  c.save(); c.translate(.04, .06); c.globalAlpha = .25; c.fillStyle = '#000'; c.beginPath(); c.ellipse(0, .66, .5, .1, 0, 0, 6.3); c.fill(); c.restore();
  const fn = SH[it.ic[0]]; if (fn) fn(c, it.ic, it.ic[3]);
  c.restore();
};
/* icono completo con marco de rareza */
I.icon = function (c, id, x, y, s, t, o) {
  o = o || {};
  const it = D.ITEMS[id]; if (!it) return;
  const R = D.RAR[it.rar], r = s * .2;
  c.save(); c.translate(x, y);
  if (it.rar === 3) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .35 + .2 * Math.sin((t || 0) * 4); c.fillStyle = '#ffb62e'; c.beginPath(); c.roundRect(-s * .6, -s * .6, s * 1.2, s * 1.2, r * 1.6); c.fill(); c.restore(); }
  else if (it.rar === 2) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .18 + .1 * Math.sin((t || 0) * 3); c.fillStyle = '#b45cff'; c.beginPath(); c.roundRect(-s * .58, -s * .58, s * 1.16, s * 1.16, r * 1.5); c.fill(); c.restore(); }
  const g = c.createLinearGradient(0, -s / 2, 0, s / 2);
  const bgc = it.rar === 3 ? ['#fff1b0', '#ff9a3a'] : it.rar === 2 ? ['#e6c8ff', '#9a5ae0'] : it.rar === 1 ? ['#c8e8ff', '#5aaaf0'] : ['#d8f5b0', '#6ccc4a'];
  g.addColorStop(0, bgc[0]); g.addColorStop(1, bgc[1]);
  c.fillStyle = g; c.strokeStyle = it.rar === 3 ? '#8a3a08' : R.dark; c.lineWidth = Math.max(2, s * .06);
  c.beginPath(); c.roundRect(-s / 2, -s / 2, s, s, r); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.roundRect(-s / 2 + s * .06, -s / 2 + s * .05, s * .88, s * .24, r * .6); c.fill();
  I.shape(c, id, 0, s * .02, s * .96);
  c.restore();
};
G.Items = I;
})(window);
