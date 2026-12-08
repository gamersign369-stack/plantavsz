/* ===========================================================
   DATOS: 22 unidades (11 plantas + 11 zombies), roles, rondas
   rango en "hexágonos". Habilidades definidas en game.js (ABIL)
   =========================================================== */
(function (G) {
'use strict';

const ROLES = {
  atacante:   { name: 'Atacante',        col: '#e8693a' },
  pistolero:  { name: 'Pistolero',       col: '#d9a62a' },
  mago:       { name: 'Mago',            col: '#8e5cf0' },
  tanque:     { name: 'Tanque',          col: '#6b7f9c' },
  apoyo:      { name: 'Apoyo',           col: '#e8b030' },
  medico:     { name: 'Médico',          col: '#3cc47c' },
  kamikaze:   { name: 'Kamikaze',        col: '#e0404a' },
  area:       { name: 'Daño de área',    col: '#d0589c' },
  asesino:    { name: 'Asesino',         col: '#4a4a66' },
  tropas:     { name: 'Múltiples tropas', col: '#3aa8c8' }
};

function rangeName(r) { return r <= 2 ? 'corta' : r <= 4.6 ? 'media' : 'larga'; }

/* dmgType: phys (reduce armadura) | magic | heal
   atk: estilo visual del ataque básico */
const U = {};
function def(o) { U[o.id] = o; return o; }

/* ===================== PLANTAS ===================== */
def({ id: 'peashooter', side: 'plant', name: 'Lanzaguisantes', role: 'atacante', model: 'peashooter', size: 1.1,
  hp: 560, dmg: 48, aps: 1.0, range: 4.5, speed: 80, armor: 0, manaMax: 80, manaGain: 12, atk: 'pea', pcol: '#7bdc34',
  ab: 'rafaga', abName: 'Ráfaga de Guisantes', abRange: 5.5,
  abDesc: 'Dispara 8 guisantes veloces a distancia media/larga, repartidos entre los enemigos cercanos al objetivo.',
  lore: 'El clásico de siempre: constante y fiable.' });

def({ id: 'bonk', side: 'plant', name: 'Bonk Choy', role: 'atacante', model: 'bonk', size: 1.15,
  hp: 780, dmg: 42, aps: 1.25, range: 1.3, speed: 95, armor: 10, manaMax: 60, manaGain: 12, atk: 'punch',
  ab: 'combo', abName: 'Combo de Puñetazos', abRange: 1.3,
  abDesc: 'Lluvia de golpes en corto alcance a los 3 enemigos más cercanos. Su daño aumenta de forma PERMANENTE ×0.5 cada vez que la usa.',
  lore: 'Boxeador de barrio: cuanto más pelea, más fuerte.' });

def({ id: 'cactus', side: 'plant', name: 'Cactus', role: 'pistolero', model: 'cactus', size: 1.25,
  hp: 500, dmg: 66, aps: 0.75, range: 6.5, speed: 70, armor: 0, manaMax: 60, manaGain: 15, atk: 'spike', pcol: '#ffb347',
  ab: 'perforante', abName: 'Espina Perforante', abRange: 8,
  abDesc: 'Disparo de francotirador de LARGA distancia: una espina gigante atraviesa a todos los enemigos en línea recta.',
  lore: 'Puntería de francotirador, mal humor de cactus.' });

def({ id: 'snowpea', side: 'plant', name: 'Hielaguisantes', role: 'mago', model: 'snowpea', size: 1.12,
  hp: 470, dmg: 40, aps: 0.9, range: 4.5, speed: 75, armor: 0, manaMax: 70, manaGain: 14, atk: 'ice', dmgType: 'magic', pcol: '#8fe3ff',
  ab: 'ventisca', abName: 'Ventisca Glacial', abRange: 6,
  abDesc: 'Invoca una tormenta de hielo de MEDIA/LARGA distancia: daño en área, ralentiza y congela 1.5 s a los enemigos.',
  lore: 'Maga helada. Sus guisantes enfrían todo.' });

def({ id: 'wallnut', side: 'plant', name: 'Nuez', role: 'tanque', model: 'wallnut', size: 1.2,
  hp: 1500, dmg: 26, aps: 0.75, range: 1.3, speed: 70, armor: 40, manaMax: 40, manaGain: 10, atk: 'bonk',
  ab: 'caparazon', abName: 'Cáscara Dura', abRange: 3,
  abDesc: 'Se hace un escudo de 450 puntos durante 6 s y obliga a los enemigos cercanos a atacarla (provocación).',
  lore: 'Una pared con sentimientos.' });

def({ id: 'sunflower', side: 'plant', name: 'Girasol', role: 'apoyo', model: 'sunflower', size: 1.15,
  hp: 520, dmg: 24, aps: 0.85, range: 3.5, speed: 70, armor: 0, manaMax: 70, manaGain: 14, atk: 'sun', dmgType: 'magic', pcol: '#ffe34a',
  ab: 'solar', abName: 'Sol Radiante', abRange: 0,
  abDesc: 'Baña de luz a los aliados cercanos: velocidad de ataque ×2 durante 5 s, +25 de energía y una cura.',
  lore: 'Siempre sonriendo, incluso en el apocalipsis.' });

def({ id: 'aloe', side: 'plant', name: 'Aloe Sanador', role: 'medico', model: 'aloe', size: 1.1,
  hp: 500, dmg: 22, aps: 0.9, range: 5, speed: 70, armor: 0, manaMax: 60, manaGain: 12, atk: 'heal', dmgType: 'heal', heal: 65, pcol: '#8affb0',
  ab: 'gel', abName: 'Gel Curativo', abRange: 0,
  abDesc: 'Gel regenerador en área: cura 160 de vida a todos los aliados cercanos y les da un escudo de 80.',
  lore: 'Cura heridas, quemaduras y malos días.' });

def({ id: 'potato', side: 'plant', name: 'Papa Mina', role: 'kamikaze', model: 'potato', size: 1.15,
  hp: 420, dmg: 34, aps: 1.0, range: 1.2, speed: 150, armor: 0, manaMax: 40, manaGain: 20, atk: 'bonk', kami: true,
  ab: 'minaatomica', abName: 'Mina Atómica', abRange: 1.6,
  abDesc: 'Corre hacia el enemigo y detona una explosión de 380 de daño en área (corta distancia) que aturde. Se sacrifica.',
  lore: 'Está lista... y muy emocionada.' });

def({ id: 'fume', side: 'plant', name: 'Hongo Humo', role: 'area', model: 'fume', size: 1.15,
  hp: 520, dmg: 36, aps: 0.85, range: 3.5, speed: 70, armor: 0, manaMax: 80, manaGain: 12, atk: 'fume', dmgType: 'magic', aoeAtk: true, pcol: '#cf8aff',
  ab: 'nube', abName: 'Nube Tóxica', abRange: 5,
  abDesc: 'Nube venenosa de MEDIA distancia que dura 5 s: hace daño continuo a todo el que entre y reduce su armadura.',
  lore: 'Su aliento es un arma química.' });

def({ id: 'chomper', side: 'plant', name: 'Planta Carnívora', role: 'asesino', model: 'chomper', size: 1.3,
  hp: 640, dmg: 78, aps: 0.85, range: 1.3, speed: 90, armor: 5, manaMax: 50, manaGain: 15, atk: 'bite', leap: true,
  ab: 'devorar', abName: 'Devorar', abRange: 1.5,
  abDesc: 'Salta sobre el enemigo más débil de la retaguardia al empezar. Su habilidad devora: 45% de la vida del objetivo (ejecuta por debajo de 35%) y se cura la mitad.',
  lore: 'Un mordisco y adiós.' });

def({ id: 'peapod', side: 'plant', name: 'Vaina de Guisantes', role: 'tropas', model: 'peapod', size: 1.2,
  hp: 520, dmg: 32, aps: 0.9, range: 4, speed: 65, armor: 0, manaMax: 70, manaGain: 14, atk: 'pea', pcol: '#a2ee50',
  ab: 'brotes', abName: 'Brotes de Guisante', abRange: 0,
  abDesc: 'Hace brotar 3 mini-lanzaguisantes que luchan a su lado (máx. 6 a la vez).',
  lore: 'Una familia entera en una sola vaina.' });

/* ===================== ZOMBIES ===================== */
def({ id: 'zombie', side: 'zombie', name: 'Zombi Común', role: 'atacante', model: 'zombie', size: 1.0,
  hp: 640, dmg: 52, aps: 1.0, range: 1.3, speed: 80, armor: 0, manaMax: 60, manaGain: 14, atk: 'bite',
  ab: 'mordisco', abName: 'Mordisco Voraz', abRange: 1.3,
  abDesc: 'Un mordisco devastador a corta distancia: 220% de daño y roba vida (se cura el 100% del daño causado).',
  lore: 'Cerebros... cerebros...' });

def({ id: 'newspaper', side: 'zombie', name: 'Zombi Periódico', role: 'atacante', model: 'newspaper', size: 1.0,
  hp: 560, dmg: 48, aps: 1.1, range: 1.3, speed: 85, armor: 0, manaMax: 55, manaGain: 14, atk: 'bonk',
  ab: 'furia', abName: '¡Furia Periodística!', abRange: 0,
  abDesc: 'Rompe su periódico y se enfurece: velocidad de ataque ×3 y movimiento ×1.5 durante 6 s.',
  lore: 'No le quites su lectura matutina.' });

def({ id: 'cone', side: 'zombie', name: 'Zombi Cono', role: 'tanque', model: 'cone', size: 1.12,
  hp: 1350, dmg: 34, aps: 0.8, range: 1.3, speed: 75, armor: 35, manaMax: 45, manaGain: 10, atk: 'bonk',
  ab: 'embestida', abName: 'Embestida de Cono', abRange: 5,
  abDesc: 'Embiste en línea recta a MEDIA distancia: 150 de daño, empuja y aturde 1 s; además gana un escudo de 350.',
  lore: 'Cabeza dura. Literalmente.' });

def({ id: 'football', side: 'zombie', name: 'Zombi Futbolista', role: 'asesino', model: 'football', size: 1.15,
  hp: 720, dmg: 70, aps: 1.1, range: 1.3, speed: 115, armor: 15, manaMax: 50, manaGain: 14, atk: 'bonk', rush: true,
  ab: 'placaje', abName: 'Placaje Brutal', abRange: 7,
  abDesc: 'Carga hacia la retaguardia al empezar. Su habilidad es un salto-placaje de LARGA distancia: 240 de daño en área, aturde 1.5 s y su daño sube ×0.5 PERMANENTE.',
  lore: '¡Touchdown a base de mordiscos!' });

def({ id: 'jack', side: 'zombie', name: 'Zombi Caja Sorpresa', role: 'kamikaze', model: 'jack', size: 1.1,
  hp: 400, dmg: 30, aps: 1.0, range: 1.2, speed: 110, armor: 0, manaMax: 40, manaGain: 20, atk: 'bonk', kami: true,
  ab: 'sorpresa', abName: '¡Sorpresa!', abRange: 1.6,
  abDesc: 'Gira la manivela y detona la caja: 400 de daño en un área grande y aturde 1.5 s. Se sacrifica.',
  lore: 'La música sigue... hasta que explota.' });

def({ id: 'pirate', side: 'zombie', name: 'Zombi Pirata', role: 'pistolero', model: 'pirate', size: 1.1,
  hp: 460, dmg: 58, aps: 0.9, range: 5.5, speed: 75, armor: 0, manaMax: 60, manaGain: 14, atk: 'bullet', pcol: '#ffd36a',
  ab: 'redoble', abName: 'Redoble de Plomo', abRange: 6.5,
  abDesc: 'Descarga 6 disparos de LARGA distancia, cada uno contra un enemigo distinto dentro de su alcance.',
  lore: 'Yo-ho-ho y un cargador lleno.' });

def({ id: 'wizard', side: 'zombie', name: 'Zombi Mago', role: 'mago', model: 'wizard', size: 1.12,
  hp: 440, dmg: 38, aps: 0.9, range: 4.5, speed: 75, armor: 0, manaMax: 70, manaGain: 14, atk: 'magic', dmgType: 'magic', pcol: '#c58bff',
  ab: 'oveja', abName: 'Hechizo Ovejil', abRange: 6,
  abDesc: 'Convierte en oveja al enemigo más resistente en su alcance durante 3.5 s (no puede atacar ni usar habilidades) y le hace 140 de daño.',
  lore: 'Sus hechizos huelen a lana mojada.' });

def({ id: 'cheer', side: 'zombie', name: 'Zombi Animador', role: 'apoyo', model: 'cheer', size: 1.05,
  hp: 480, dmg: 20, aps: 0.85, range: 3.5, speed: 80, armor: 0, manaMax: 70, manaGain: 14, atk: 'magic', dmgType: 'magic', pcol: '#ff7ab6',
  ab: 'animo', abName: '¡Vamos Zombis!', abRange: 0,
  abDesc: 'Rutina de ánimo: los aliados cercanos ganan +50% de daño, +30% de velocidad durante 6 s y un escudo de 120.',
  lore: 'Dame una B... de brains.' });

def({ id: 'medic', side: 'zombie', name: 'Zombi Médico', role: 'medico', model: 'medic', size: 1.1,
  hp: 500, dmg: 22, aps: 0.9, range: 5, speed: 75, armor: 0, manaMax: 70, manaGain: 12, atk: 'heal', dmgType: 'heal', heal: 70, pcol: '#4cff9a',
  ab: 'cirugia', abName: 'Cirugía de Urgencia', abRange: 0,
  abDesc: 'REVIVE al último aliado caído con el 35% de su vida. Si no hay caídos, cura 200 a los 3 aliados más heridos.',
  lore: 'Doctor de guardia... del cementerio.' });

def({ id: 'zombot', side: 'zombie', name: 'Zombot Gigante', role: 'area', model: 'zombot', size: 1.5,
  hp: 1150, dmg: 100, aps: 0.55, range: 1.9, speed: 60, armor: 25, manaMax: 50, manaGain: 15, atk: 'slam', aoeAtk: true,
  ab: 'rayo', abName: 'Rayo Ocular', abRange: 8,
  abDesc: 'Sus ojos disparan un láser de LARGA distancia que barre una línea durante 2 s (60 de daño cada 0.25 s a todo enemigo tocado).',
  lore: 'Un robot gigante con un zombi pilotando.' });

def({ id: 'disco', side: 'zombie', name: 'Zombi Disco', role: 'tropas', model: 'disco', size: 1.05,
  hp: 540, dmg: 36, aps: 1.1, range: 1.3, speed: 90, armor: 0, manaMax: 70, manaGain: 14, atk: 'bonk',
  ab: 'baile', abName: '¡Baile Fantasma!', abRange: 0,
  abDesc: 'Invoca 3 bailarines de respaldo que luchan a su lado (máx. 6 a la vez).',
  lore: 'El rey de la pista... de los muertos.' });

/* invocaciones */
def({ id: 'sprout', side: 'plant', name: 'Brote', role: 'pistolero', model: 'sprout', size: .95, minion: true,
  hp: 200, dmg: 24, aps: 1.0, range: 4, speed: 75, armor: 0, manaMax: 9999, manaGain: 0, atk: 'pea', pcol: '#a2ee50', ab: null });
def({ id: 'dancer', side: 'zombie', name: 'Bailarín', role: 'atacante', model: 'dancer', size: .95, minion: true,
  hp: 240, dmg: 30, aps: 1.1, range: 1.3, speed: 95, armor: 0, manaMax: 9999, manaGain: 0, atk: 'bonk', ab: null });

const ROSTER = { plant: [], zombie: [] };
for (const id in U) { const u = U[id]; if (!u.minion) ROSTER[u.side].push(id); }

/* rondas: cantidad de unidades máx. en el campo */
const cap = r => r + 2;


/* ===================== ITEMS (32) =====================
   rar: 0 común, 1 poco común, 2 épico, 3 legendario
   fx: hp/dmg (+fracción), shield (fracción de vida), aps, spd, mana (+ganancia), startMana (fracción), crit (prob. x2),
       inv (s), ls (robo vida), regen (%vida/s), revive, summon, sac (sacrificar aliado), full (barra llena), half (llena al 50% vida)
   sel: efecto de la próxima selección (no equipable) */
const RAR = [
  { name: 'Común', col: '#5ed63a', dark: '#1f6a12', w: 50 },
  { name: 'Poco común', col: '#3fa9ff', dark: '#14478a', w: 30 },
  { name: 'Épico', col: '#b45cff', dark: '#4a1a8a', w: 15 },
  { name: 'Legendario', col: '#ffb62e', dark: '#8a2a0a', w: 5 }
];
const ITEMS = {};
function item(o) { o.fx = o.fx || {}; ITEMS[o.id] = o; return o; }
/* ---- PLANTAS: abonos y macetas ---- */
item({ id: 'abono_basico', side: 'plant', rar: 0, name: 'Abono Básico', ic: ['sack', '#8a6a3a', '#5ed63a'], desc: '+30% de vida.', fx: { hp: .3 } });
item({ id: 'maceta_barro', side: 'plant', rar: 0, name: 'Maceta de Barro', ic: ['pot', '#d9824a', '#5ed63a'], desc: 'Escudo del 30% de la vida y +10% de vida.', fx: { shield: .3, hp: .1 } });
item({ id: 'estiercol', side: 'plant', rar: 0, name: 'Estiércol Picante', ic: ['sack', '#a8442a', '#ffb02a', 'flame'], desc: '+35% de daño, pero -10% de vida.', fx: { dmg: .35, hp: -.1 } });
item({ id: 'compost', side: 'plant', rar: 0, name: 'Compost Mixto', ic: ['jug', '#6aa83a', '#c8ee6a'], desc: '+15% de vida, +15% de daño y escudo del 10%.', fx: { hp: .15, dmg: .15, shield: .1 } });
item({ id: 'abono_veloz', side: 'plant', rar: 1, name: 'Abono Relámpago', ic: ['jug', '#3a9ee0', '#ffe14a', 'bolt'], desc: '+30% de velocidad de ataque.', fx: { aps: .3 } });
item({ id: 'maceta_filosa', side: 'plant', rar: 1, name: 'Maceta Espinosa', ic: ['pot', '#4aa0e0', '#4ec03a', 'cactus'], desc: '25% de probabilidad de golpe crítico (x2 de daño).', fx: { crit: .25 } });
item({ id: 'fert_azul', side: 'plant', rar: 1, name: 'Fertilizante Azul', ic: ['sack', '#3a7ae0', '#9fe8ff', 'drop'], desc: 'Cada ataque recarga +60% más la barra azul.', fx: { mana: .6 } });
item({ id: 'semillero', side: 'plant', rar: 1, name: 'Semillero Sorpresa', ic: ['tray', '#6a4a2a', '#5ed63a'], desc: 'Al empezar el combate invoca una planta ★★ y otra ★ en casillas libres. Desaparecen al terminar.', fx: { summon: 1 } });
item({ id: 'fert_mistico', side: 'plant', rar: 2, name: 'Fertilizante Místico', ic: ['sack', '#7a3ad0', '#e8c8ff', 'star'], desc: 'Empieza el combate con el 30% de la barra de habilidad cargada.', fx: { startMana: .3 } });
item({ id: 'maceta_hierro', side: 'plant', rar: 2, name: 'Maceta de Hierro', ic: ['pot', '#8a94a8', '#bfe8ff', 'plus'], desc: 'Te vuelves invencible y no recibes daño durante 2 s al iniciar el combate.', fx: { inv: 2 } });
item({ id: 'semilla_vege', side: 'plant', rar: 2, name: 'Semilla Vege-Zombi', ic: ['pot', '#8a3ad0', '#c070ff', 'skull'], desc: 'En tu próxima selección podrás elegir una de las 11 plantas ★★ como Vege-Zombi (efecto morado).', sel: 'vege' });
item({ id: 'invernadero', side: 'plant', rar: 2, name: 'Invernadero Equipado', ic: ['can', '#9a5ae0', '#e0c0ff'], desc: 'En tu próxima selección las plantas ofrecidas aparecerán con items equipados.', sel: 'equipped' });
item({ id: 'abono_canibal', side: 'plant', rar: 3, name: 'Abono Caníbal', ic: ['sack', '#c8321a', '#ffd23a', 'skull'], desc: 'Al empezar el combate DESTRUYE al aliado de la casilla de enfrente y gana el 50% de su vida y daño (permanente).', fx: { sac: 1 } });
item({ id: 'maceta_rebosante', side: 'plant', rar: 3, name: 'Maceta Rebosante', ic: ['pot', '#ffc83a', '#3fa9ff', 'drop'], desc: 'Empieza con la barra de habilidad llena, pero necesita más ataques para volver a llenarse (-45% de recarga).', fx: { full: 1, mana: -.45 } });
item({ id: 'fert_furioso', side: 'plant', rar: 3, name: 'Fertilizante Furioso', ic: ['jug', '#e0502a', '#ffd23a', 'flame'], desc: 'Al bajar a la mitad de la vida llena al instante su barra de habilidad.', fx: { half: 1 } });
item({ id: 'maceta_dorada', side: 'plant', rar: 3, name: 'Maceta Dorada', ic: ['pot', '#ffc83a', '#ff6a3a', 'star'], desc: '+50% de vida, +35% de daño y regenera 2% de vida por segundo.', fx: { hp: .5, dmg: .35, regen: .02 } });
/* ---- ZOMBIS: herramientas y frascos de laboratorio ---- */
item({ id: 'pala', side: 'zombie', rar: 0, name: 'Pala Oxidada', ic: ['shovel', '#a06a3a', '#9aa0a8'], desc: '+25% de daño.', fx: { dmg: .25 } });
item({ id: 'frasco_reforzado', side: 'zombie', rar: 0, name: 'Frasco Reforzado', ic: ['flask', '#8aa8c0', '#6aee8a'], desc: '+40% de vida, pero -10% de daño.', fx: { hp: .4, dmg: -.1 } });
item({ id: 'tapa', side: 'zombie', rar: 0, name: 'Tapa de Alcantarilla', ic: ['lid', '#7a7a88', '#b0b0c0'], desc: 'Escudo del 35% de la vida al empezar el combate.', fx: { shield: .35 } });
item({ id: 'caja_herr', side: 'zombie', rar: 0, name: 'Caja de Herramientas', ic: ['toolbox', '#d84a2a', '#c0c0c8'], desc: '+12% de vida, +12% de daño y escudo del 12%.', fx: { hp: .12, dmg: .12, shield: .12 } });
item({ id: 'engranaje', side: 'zombie', rar: 1, name: 'Engranaje Oxidado', ic: ['gear', '#b0762a', '#ffe14a'], desc: '+25% de velocidad de ataque y +15% de velocidad de movimiento.', fx: { aps: .25, spd: .15 } });
item({ id: 'sierra', side: 'zombie', rar: 1, name: 'Sierra Dentada', ic: ['saw', '#9aa8c0', '#a06a3a'], desc: '30% de probabilidad de golpe crítico (x2 de daño).', fx: { crit: .3 } });
item({ id: 'frasco_energia', side: 'zombie', rar: 1, name: 'Probeta Energética', ic: ['tube', '#3a9ee0', '#7af0ff', 'bolt'], desc: 'Cada ataque recarga +50% más la barra azul y empieza con 10% cargada.', fx: { mana: .5, startMana: .1 } });
item({ id: 'frasco_resu', side: 'zombie', rar: 1, name: 'Frasco de Resurrección', ic: ['beaker', '#e04a8a', '#ff9ac8', 'heart'], desc: 'Al ser derrotado revive tras unos segundos con la mitad de la vida (una vez por combate).', fx: { revive: 1 } });
item({ id: 'martillo', side: 'zombie', rar: 2, name: 'Martillo Letal', ic: ['hammer', '#8a5a2a', '#c0c8d8', 'skull'], desc: 'Todos tus ataques tienen un 40% de dar golpe crítico (x2 de daño).', fx: { crit: .4 } });
item({ id: 'probeta_energia', side: 'zombie', rar: 2, name: 'Frasco Radiactivo', ic: ['flask', '#9a5ae0', '#b6ff4a', 'star'], desc: 'Empieza el combate con el 30% de la barra de habilidad cargada y +20% de recarga.', fx: { startMana: .3, mana: .2 } });
item({ id: 'frasco_reroll', side: 'zombie', rar: 2, name: 'Frasco de Azar', ic: ['jar', '#a66ae0', '#ffe14a', 'dice'], desc: 'En tu próxima selección tendrás 2 Reroll para cambiar los resultados.', sel: 'reroll' });
item({ id: 'cripta_elite', side: 'zombie', rar: 2, name: 'Cripta de Élite', ic: ['toolbox', '#8a3ad0', '#ffd23a', 'star'], desc: 'En tu próxima selección la primera elección tendrá unidades de nivel ★★.', sel: 'l2first' });
item({ id: 'frasco_devorador', side: 'zombie', rar: 3, name: 'Frasco Devorador', ic: ['flask', '#d8321a', '#ffd23a', 'skull'], desc: 'Al empezar el combate DESTRUYE al aliado de enfrente: ganas el 50% de su vida y daño (permanente) y 15% de robo de vida.', fx: { sac: 1, ls: .15 } });
item({ id: 'probeta_rebosante', side: 'zombie', rar: 3, name: 'Probeta Rebosante', ic: ['beaker', '#ffc83a', '#3fa9ff', 'drop'], desc: 'Empieza con la barra de habilidad llena, pero necesita más ataques para llenarse (-40%). Escudo del 15%.', fx: { full: 1, mana: -.4, shield: .15 } });
item({ id: 'suero_rabia', side: 'zombie', rar: 3, name: 'Suero de Rabia', ic: ['tube', '#e0402a', '#ffd23a', 'flame'], desc: 'A la mitad de la vida llena al instante la barra de habilidad y gana +40% de velocidad de ataque 5 s.', fx: { half: 1, halfAps: .4 } });
item({ id: 'sierra_maldita', side: 'zombie', rar: 3, name: 'Sierra Maldita', ic: ['saw', '#ffc83a', '#c0321a', 'skull'], desc: '+45% de daño y 20% de robo de vida.', fx: { dmg: .45, ls: .2 } });
const ITEM_IDS = { plant: [], zombie: [] };
for (const id in ITEMS) ITEM_IDS[ITEMS[id].side].push(id);

/* dificultades */
const DIFF = {
  easy:   { name: 'FÁCIL', hp: .6, dmg: .6, lives: 5, capBonus: 1, enemyCut: 1, star: .4, desc: ['Enemigos con -40% de vida y daño', '5 vidas · +1 unidad en tu campo', 'Rivales con menos tropas'] },
  normal: { name: 'MEDIA', hp: .74, dmg: .74, lives: 4, capBonus: 0, enemyCut: 0, star: .75, desc: ['Enemigos con -26% de vida y daño', '4 vidas', 'La experiencia equilibrada'] },
  coop:   { name: 'CO-OP', hp: .9, dmg: .9, lives: 5, capBonus: 0, enemyCut: 0, star: 1, mult: 1.8, desc: [] },
  mp:     { name: 'VS', hp: 1, dmg: 1, lives: 3, capBonus: 0, enemyCut: 0, star: 1, desc: [] },
  hard:   { name: 'DIFÍCIL', hp: 1, dmg: 1, lives: 3, capBonus: 0, enemyCut: 0, star: 1, desc: ['Enemigos a plena potencia', '3 vidas', 'Solo para estrategas'] }
};

G.Data = { ROLES, U, ROSTER, rangeName, cap, MAX_ROUND: 10, ITEMS, ITEM_IDS, RAR, DIFF };
})(window);
