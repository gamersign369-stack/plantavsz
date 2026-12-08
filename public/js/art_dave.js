/* Dave el Loco (tendero): olla en la cabeza, barba, camisa blanca */
(function (G) {
'use strict';
const M = G.Models, S = Math.sin, C = Math.cos, PI = Math.PI;
const SKIN = '#f0b08a', SKIND = '#d98f6a', BEARD = '#b4631a', BEARDL = '#d98a38', SHIRT = '#eceef2';
function hand(r, h, wave) {
  r.ell(h[0], h[1], h[2], .1, .09, .11, SKIN);
  for (let i = 0; i < 4; i++) { const sp = (i - 1.5) * .045; r.limb([h[0] + sp, h[1] + .05, h[2]], [h[0] + sp * 1.8 + wave * .02, h[1] + .17 + (i === 1 || i === 2 ? .03 : 0), h[2] + .03], .03, .022, SKIN); }
  r.limb([h[0] - .08, h[1] - .01, h[2] + .03], [h[0] - .17, h[1] + .06, h[2] + .07], .035, .026, SKIN);
}
M.dave = function (r, a) {
  const t = a.t, bob = S(t * 2) * .012;
  r.push({ pos: [0, bob, 0] });
  // piernas / pantalón
  for (const sx of [-1, 1]) { r.limb([sx * .14, .5, 0], [sx * .15, .1, 0], .14, .12, '#5a6a8a'); r.ell(sx * .15, .05, .06, .14, .06, .2, '#4a3220'); }
  // torso
  r.ell(0, .82, 0, .42, .42, .27, SHIRT);
  r.ell(-.12, 1.0, .12, .2, .16, .14, '#ffffff', { a: .45 });
  r.ell(0, .96, .24, .17, .06, .06, '#d8dce4');
  for (let i = 0; i < 3; i++) r.ell(0, .94 - i * .1, .265, .03, .03, .02, '#9aa2b0', { f: 1 });
  // brazos
  const w1 = S(t * 3.2) * .1, w2 = S(t * 2.4 + 1) * .06;
  r.limb([-.38, 1.05, 0], [-.6, .78, .1], .13, .12, SHIRT); r.limb([-.6, .78, .1], [-.52, .52 + w2, .38], .11, .1, SKIN); hand(r, [-.52, .5 + w2, .42], w2 * 6);
  r.limb([.38, 1.05, 0], [.64, .95, .12], .13, .12, SHIRT); r.limb([.64, .95, .12], [.62, 1.3 + w1, .3], .11, .1, SKIN); hand(r, [.62, 1.36 + w1, .33], w1 * 6);
  // cuello y cabeza
  r.push({ pos: [0, 0, 0], rot: [.04 + S(t * 1.3) * .03, S(t * .9) * .12, S(t * 1.1) * .04], piv: [0, 1.15, 0] });
  r.ell(0, 1.3, 0, .38, .36, .35, SKIN);
  r.ell(-.12, 1.45, .14, .16, .08, .1, '#ffd8b8', { a: .5 });
  // pelo/patillas
  r.ell(-.36, 1.3, -.02, .1, .2, .17, BEARD); r.ell(.36, 1.3, -.02, .1, .2, .17, BEARD);
  // ojos enormes con pupila diminuta
  for (const sx of [-1, 1]) { r.ell(sx * .16, 1.38, .3, .15, .15, .08, '#ffffff'); r.ell(sx * .14, 1.37, .37, .05, .05, .03, '#1a1a1a'); }
  r.limb([-.3, 1.55, .27], [-.05, 1.5, .33], .035, .03, BEARD); r.limb([.3, 1.55, .27], [.05, 1.5, .33], .035, .03, BEARD);
  // nariz
  r.ell(0, 1.24, .35, .1, .11, .1, '#f4a07c'); r.ell(-.03, 1.27, .42, .035, .035, .02, '#ffd8c0', { a: .8 });
  // barba grande
  r.ell(0, 1.02, .16, .36, .3, .27, BEARD);
  r.ell(0, .86, .2, .26, .22, .24, BEARD);
  r.ell(-.14, 1.08, .3, .12, .1, .1, BEARDL, { a: .6 }); r.ell(.12, .94, .36, .1, .12, .08, BEARDL, { a: .5 });
  r.ell(0, 1.13, .38, .24, .06, .08, BEARD);                 // bigote
  r.ell(0, 1.07, .4, .09, .035, .03, '#7a2a1a');             // boca
  // olla
  r.ell(0, 1.62, 0, .39, .27, .37, '#aab4c4');
  r.ell(-.1, 1.76, .14, .2, .1, .14, '#dbe4f2', { a: .6 });
  r.ell(0, 1.46, .02, .4, .05, .38, '#8892a4');
  r.limb([-.1, 1.62, .3], [.6, 1.68, .22], .03, .03, '#9aa4b6'); r.ell(.66, 1.68, .22, .09, .03, .05, '#8892a4');
  r.pop();
  r.pop();
};
})(window);
