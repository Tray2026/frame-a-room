// Build mode surroundings: six places, each with its own ground, sky, light and neighboring buildings. Sizes here are metres.
// The lot is 14.6 by 12.2, centered on 0,0. The street runs along x, in front of the lot (+z).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GROUND, baseMat } from './world.js';
import { surface, wide, SUN, quality } from './gfx.js';
import * as N from './nature.js';

export const places = {
  suburb: { n: 'Suburb', tip: 'Houses sit back from the street and leave clear yards on each side. A zoning office sets those distances.', ground: 'grass', lot: 'lawn', sky: ['#2f6fb5', '#8fc0e4', '#dfe3da'], ground2: '#6b7a48', cover: 0.5, fog: [28, 105], sun: ['#ffe7c2', 4.4] },
  city: { n: 'City', tip: 'Tight lots leave little room for material. Deliveries are timed, and walls close to a neighbor need fire ratings.', ground: 'pave', lot: 'lawn', sky: ['#3a6ea6', '#9bbdd6', '#d6d9d6'], ground2: '#7d7d7a', cover: 0.56, fog: [24, 100], sun: ['#ffeccf', 4] },
  country: { n: 'Country', tip: 'There may be no city water or sewer here. Many country homes use a well and a septic system.', ground: 'field', lot: 'lawn', sky: ['#2867b3', '#86bce6', '#e6e3c8'], ground2: '#7f8548', cover: 0.46, fog: [30, 110], sun: ['#ffe3b0', 4.6] },
  desert: { n: 'Desert', tip: 'Heat drives the design. Thick walls, light colors, shade and good insulation keep the cooling load down.', ground: 'sand', lot: 'ground', sky: ['#2a69b0', '#90c0dc', '#ecd2ac'], ground2: '#b08a62', cover: 0.28, fog: [34, 120], sun: ['#ffdcaa', 4.8] },
  beach: { n: 'Beach', tip: 'Homes near the water are often raised above flood level. Salt air calls for fasteners that resist rust.', ground: 'beach', lot: 'lawn', sky: ['#1f78c2', '#86cbe8', '#eadfc6'], ground2: '#cdb98f', cover: 0.42, fog: [34, 120], sun: ['#ffe6bd', 4.6] },
  snow: { n: 'Mountains', tip: 'Roofs must carry the weight of snow, and footings go below the depth where the ground freezes.', ground: 'snow', lot: 'snow', sky: ['#3f77b0', '#a3c6e0', '#e2e8ec'], ground2: '#d5dde4', cover: 0.5, fog: [26, 115], sun: ['#ffedd6', 3.6] },
};

/* ---------- materials, made the first time a place needs them ---------- */
const made = {}, once = (k, f) => made[k] ??= f(), std = o => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8, vertexColors: true, ...o }), skin = (t, o, q) => () => surface(std(o), t, q);
const ground = k => baseMat[k] || once('g' + k, () => wide(surface(new THREE.MeshStandardMaterial(), k)));
const mats = {
  plain: () => std(), decal: () => std({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), pane: () => std({ roughness: .06, metalness: .55, envMapIntensity: 1.6 }), paint: () => std({ roughness: .22, metalness: .35 }),
  lap: skin('tLap'), brick: skin('tBrick'), log: skin('tLog'), plaster: skin('tPlaster'), shingles: skin('tShingle'), bark: skin('tBark'), leafy: () => N.foliage, wood: skin('tGrain'),
  road: () => wide(surface(std({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 'road')), walk: skin('walk', { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
  sea: () => wide(surface(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), 'sea', { rough: .1, metal: .1 })),
  shade: () => new THREE.MeshBasicMaterial({ color: '#10151c', transparent: true, opacity: .3, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
};
const mat = k => once('m' + k, mats[k]), CAST = new Set(['plain', 'pane', 'paint', 'lap', 'brick', 'log', 'plaster', 'shingles', 'bark', 'leafy', 'wood']);

/* ---------- geometry with a color on every corner, so many shapes share one material ---------- */
const Y = GROUND, col = new THREE.Color();
let out; // current target: {material: [geometry]}
function put(m, g, c) {
  if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3), u = new Float32Array(p.count * 2); col.set(c);
  for (let i = 0; i < p.count; i++) { a.set([col.r, col.g, col.b], i * 3); const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i)); u.set(y > .5 ? (x > z ? [p.getZ(i), p.getX(i)] : [p.getX(i), p.getZ(i)]) : x > z ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)], i * 2); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); (out[m] ??= []).push(g); return g;
}
const bx = (m, c, x0, x1, y0, y1, z0, z1) => put(m, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c);
const cyl = (c, x, z, y0, y1, r0, r1 = r0, n = 7) => put('plain', new THREE.CylinderGeometry(r1, r0, y1 - y0, n).translate(x, (y0 + y1) / 2, z), c), ball = (c, x, y, z, r, sy = 1) => put('plain', new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(x, y, z), c);
const tris = (m, c, v) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(v.length * 3).fill(0), 3)); g.computeVertexNormals(); return put(m, g, c); };
const leaves = (list, c) => { for (const [g, k] of list) (out.leafy ??= []).push(N.tinted(g, c, k)); };
const quad = (m, c, a, b, d, e) => tris(m, c, [a, b, d, a, d, e]), flat = (c, x0, x1, z0, z1, k = 0, m = 'decal') => quad(m, c, [x0, Y - .012 + k * .006, z1], [x1, Y - .012 + k * .006, z1], [x1, Y - .012 + k * .006, z0], [x0, Y - .012 + k * .006, z0]);
// Pitched roof with the ridge along x. inset 0 is a gable, more is a hip.
function roof(c, wall,  w, d, y, h, inset = 0, over = .4, wm = 'plain') {
  const rm = c === '#f4f7fa' ? 'plain' : 'shingles';
  const a = w / 2 + over, b = d / 2 + over, r = Math.max(.01, a - inset - (inset ? 0 : 0)), e = y - over * h / (d / 2), t = y + h, F = [-a, e, b], G = [a, e, b], H = [a, e, -b], K = [-a, e, -b], P = [-r, t, 0], Q = [r, t, 0], up = q => [q[0], q[1] + .14, q[2]];
  quad(rm, c, up(F), up(G), up(Q), up(P)); quad(rm, c, up(H), up(K), up(P), up(Q)); if (inset) { tris(rm, c, [up(G), up(H), up(Q)]); tris(rm, c, [up(K), up(F), up(P)]); }
  else for (const s of [-1, 1]) { tris(wm, wall, [[s * w / 2, y, d / 2], [s * w / 2, y, -d / 2], [s * w / 2, t, 0]]); for (const q of [1, -1]) quad('plain', '#f1efe8', [s * a, e, q * b], [s * a, e + .14, q * b], [s * a, t + .14, 0], [s * a, t, 0]); }
  for (const [p, q] of inset ? [[F, G], [G, H], [H, K], [K, F]] : [[F, G], [H, K]]) quad('plain', '#f1efe8', p, q, up(q), up(p)); quad('plain', '#d9d6cd', F, G, H, K); return t;
}
// Window or door on the front (s=1), back (-1), or a side wall ('l','r'). u runs along the wall.
let lite = false;
function panel(side, W, D, u, y, w, h, c, trim, t = .06, bars = 0) {
  const f = (c, u0, u1, y0, y1, o) => side === 1 ? bx('plain', c, u0, u1, y0, y1, D / 2 - .02, D / 2 + o) : side === -1 ? bx('plain', c, u0, u1, y0, y1, -D / 2 - o, -D / 2 + .02) : side === 'r' ? bx('plain', c, W / 2 - .02, W / 2 + o, y0, y1, u0, u1) : bx('plain', c, -W / 2 - o, -W / 2 + .02, y0, y1, u0, u1);
  // Only the face shows, so panes are single quads. Distant trim is too.
  const q = (c, u0, u1, y0, y1, o, mm = 'plain') => { const P = (u, y) => side === 1 ? [u, y, D / 2 + o] : side === -1 ? [u, y, -D / 2 - o] : [side === 'r' ? W / 2 + o : -W / 2 - o, y, u]; quad(mm, c, P(u0, y0), P(u1, y0), P(u1, y1), P(u0, y1)); };
  if (trim) (lite ? q : f)(trim, u - w / 2 - .1, u + w / 2 + .1, y - .1, y + h + .1, t); q(c, u - w / 2, u + w / 2, y, y + h, t + .02, PANES.has(c) ? 'pane' : 'plain'); if (bars) { f(trim, u - .025, u + .025, y, y + h, t + .03); f(trim, u - w / 2, u + w / 2, y + h / 2 - .025, y + h / 2 + .025, t + .03); }
}
const PANES = new Set(['#3d5668', '#2d4252', '#2c4150', '#7fa4b8', '#8fb2c4', '#5c7f92', '#e8cf8e']);
const GL = '#3d5668', LIT = '#e8cf8e', S = 2.9;

/* ---------- buildings. Each faces +z, centered on 0,0, and stands on Y. ---------- */
const B = {
  house({ w = 9.5, d = 8, st = 1, wall = '#e9e6da', trim = '#f6f4ee', roof: rc = '#54585c', door = '#7d2f28', m = 'lap', hip, garage, porch, chimney, snow, h = st * S }) {
    bx('plain', '#9c9c97', -w / 2 - .06, w / 2 + .06, Y - .1, Y + .3, -d / 2 - .06, d / 2 + .06); bx(m, wall, -w / 2, w / 2, Y + .3, Y + h + .3, -d / 2, d / 2); const y = Y + .3, gx = garage ? w / 2 - 1.75 : 0, free = garage ? [-w / 2 + 1.5, gx - 3.1] : [-w / 2 + 1.7, w / 2 - 1.7], dx = garage ? gx - 2.7 : 0;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx('plain', trim, Math.min(sx * w / 2, sx * (w / 2 - .14)) - .03, Math.max(sx * w / 2, sx * (w / 2 - .14)) + .03, y, y + h, sz > 0 ? d / 2 - .1 : -d / 2 - .03, sz > 0 ? d / 2 + .03 : -d / 2 + .1);
    if (garage) { panel(1, w, d, gx, y - .25, 2.6, 2.3, '#e4e2da', trim); for (const k of [.3, .85, 1.4]) bx('plain', '#c9c6bc', gx - 1.3, gx + 1.3, y + k, y + k + .03, d / 2, d / 2 + .09); }
    panel(1, w, d, dx, y, 1, 2.1, door, trim); bx('plain', '#a5a49f', dx - .9, dx + .9, Y - .1, Y + .2, d / 2, d / 2 + 1.1);
    for (let s = 0; s < st; s++) { const yy = y + s * S + .9; for (const x of s ? [-w / 2 + 1.7, 0, w / 2 - 1.7] : garage ? [free[0] + .3] : free) panel(1, w, d, x, yy, s ? 1.1 : 1.5, 1.3, (s + w * 10 | 0) % 3 ? GL : LIT, trim, .06, 1); for (const x of [-w / 4, w / 4]) panel(-1, w, d, x, yy, 1.3, 1.3, GL, trim, .06, 1); for (const q of ['l', 'r']) for (const x of [-d / 4, d / 4]) panel(q, w, d, x, yy, 1, 1.3, GL, trim, .06, 1); }
    if (porch) { const a = garage ? -w / 2 : -w / 2 + .4, b = garage ? gx - 1.8 : w / 2 - .4; bx('plain', '#b9a184', a, b, Y, Y + .28, d / 2, d / 2 + 2); for (let i = 0; i < 4; i++) { const x = a + .15 + i * (b - a - .3) / 3; bx('plain', trim, x - .08, x + .08, Y + .28, Y + 2.6, d / 2 + 1.8, d / 2 + 1.96); } quad('plain', rc, [a - .15, Y + 2.6, d / 2 + 2.2], [b + .15, Y + 2.6, d / 2 + 2.2], [b + .15, Y + 3.05, d / 2], [a - .15, Y + 3.05, d / 2]); bx('plain', trim, a - .1, b + .1, Y + 2.45, Y + 2.62, d / 2 + 1.85, d / 2 + 2.1); }
    const t = roof(snow ? '#f4f7fa' : rc, wall, w, d, y + h, d * (snow ? .42 : .27), hip ? d * .5 + .4 : 0, .45, m); if (chimney) bx('brick', '#8d4a39', w * .22, w * .22 + .8, y + h, t + .7, -d * .22, -d * .22 + .7); return t;
  },
  shop({ w = 10.5, d = 9, st = 1, wall = '#b9674c', trim = '#2f3438', m = 'brick', awn = '#2f6b52', sign = '#f2efe6' }) {
    const h = st * 3.4 + .9; bx(m === 'plain' ? 'plaster' : m, wall, -w / 2, w / 2, Y - .1, Y + h, -d / 2, d / 2); bx('plain', trim, -w / 2 - .08, w / 2 + .08, Y + h - .25, Y + h, -d / 2 - .08, d / 2 + .08); const n = 4, s = (w - 1) / n; for (let i = 0; i < n; i++) { const x = -w / 2 + .5 + s * (i + .5); panel(1, w, d, x, i === 2 ? Y + .05 : Y + .5, s - .4, i === 2 ? 2.5 : 2.05, i === 2 ? '#2d4252' : GL, trim, .05); }
    quad('plain', awn, [-w / 2 + .3, Y + 2.65, d / 2 + 1.1], [w / 2 - .3, Y + 2.65, d / 2 + 1.1], [w / 2 - .3, Y + 3.15, d / 2], [-w / 2 + .3, Y + 3.15, d / 2]); quad('plain', awn, [-w / 2 + .3, Y + 2.65, d / 2 + 1.1], [w / 2 - .3, Y + 2.65, d / 2 + 1.1], [w / 2 - .3, Y + 2.42, d / 2 + 1.1], [-w / 2 + .3, Y + 2.42, d / 2 + 1.1]); bx('plain', sign, -w / 4, w / 4, Y + 3.3, Y + 3.85, d / 2, d / 2 + .1);
    for (let k = 1; k < st; k++) for (let i = 0; i < n; i++) for (const q of [1, -1]) panel(q, w, d, -w / 2 + .5 + s * (i + .5), Y + k * 3.4 + .95, 1.2, 1.6, (i + k) % 4 ? GL : LIT, trim); panel(-1, w, d, 0, Y + .05, 1, 2.1, '#5c6166', trim); bx('plain', '#a4a9ad', -1, .6, Y + h, Y + h + .9, -1.5, 0); return Y + h;
  },
  tower({ w = 13, d = 11, st = 5, wall = '#a65a45', trim = '#e8e2d4', m = 'brick', glass, awn }) {
    const f = 3.3, h = st * f + 1.2; bx(glass ? 'pane' : m === 'plain' ? 'plaster' : m, glass ? '#4f6c7e' : wall, -w / 2, w / 2, Y - .1, Y + h, -d / 2, d / 2); bx('plain', trim, -w / 2 - .15, w / 2 + .15, Y + h - .35, Y + h + .1, -d / 2 - .15, d / 2 + .15); bx('plain', glass ? '#3c4a54' : trim, -w / 2 - .06, w / 2 + .06, Y + 3.45, Y + 3.7, -d / 2 - .06, d / 2 + .06);
    for (const [q, L] of [[1, w], [-1, w], ['l', d], ['r', d]]) { const n = Math.round(L / 2.4), s = L / n; if (q === 1) for (let i = 0; i < n; i++) panel(1, w, d, -L / 2 + s * (i + .5), Y + .25, s - .35, 2.8, '#2c4150', trim, .05); for (let k = q === 1 ? 1 : 0; k < st; k++) if (glass) { panel(q, w, d, 0, Y + k * f + .95, L - .4, 2.2, k % 2 ? '#7fa4b8' : '#8fb2c4', null, .04); } else for (let i = 0; i < n; i++) panel(q, w, d, -L / 2 + s * (i + .5), Y + k * f + 1.1, 1.15, 1.75, (i * 7 + k * 5) % 6 ? GL : LIT, k % 2 ? null : trim, .05);
      if (glass) for (let i = 1; i < n; i++) panel(q, w, d, -L / 2 + s * i, Y + 3.8, .1, h - 4.4, '#dfe5e8', null, .09); }
    if (awn) for (const x of [-w / 4, w / 4]) quad('plain', awn, [x - 1.7, Y + 2.5, d / 2 + 1.2], [x + 1.7, Y + 2.5, d / 2 + 1.2], [x + 1.7, Y + 3.1, d / 2], [x - 1.7, Y + 3.1, d / 2]); bx('plain', '#8d9296', -2, 1.2, Y + h, Y + h + 2, -2, 1); return Y + h;
  },
  barn({ w = 9, d = 12 }) {
    bx('lap', '#9c3329', -w / 2, w / 2, Y - .1, Y + 4.4, -d / 2, d / 2); const y = Y + 4.4, P = [[w / 2 + .3, y - .15], [w / 2 - 1.5, y + 2.1], [0, y + 3.3]], z = d / 2 + .35; for (const s of [-1, 1]) for (let i = 0; i < 2; i++) quad('plain', '#6f757a', [s * P[i][0], P[i][1], z], [s * P[i + 1][0], P[i + 1][1], z], [s * P[i + 1][0], P[i + 1][1], -z], [s * P[i][0], P[i][1], -z]);
    for (const q of [d / 2, -d / 2]) { for (const s of [-1, 1]) quad('lap', '#9c3329', [0, y, q], [s * w / 2, y, q], [s * (w / 2 - 1.5), y + 2, q], [0, y + 3.2, q]); } panel(1, w, d, 0, Y, 3.4, 3.5, '#7d2720', '#f3f1ea', .08); for (const s of [-1, 1]) for (const k of [0, 1]) { const a = s * .1 + (s > 0 ? 0 : -1.5), b = a + 1.5; const x0 = k ? a : b, x1 = k ? b : a; quad('plain', '#f3f1ea', [x0, Y + .1, d / 2 + .13], [x0 + .16, Y + .1, d / 2 + .13], [x1 + .16, Y + 3.4, d / 2 + .13], [x1, Y + 3.4, d / 2 + .13]); } panel(1, w, d, 0, y + .5, 1.2, 1.3, '#3a2420', '#f3f1ea', .08); return y + 3.3;
  },
  adobe({ w = 10, d = 8, st = 1, wall = '#c98f63', door = '#2f7f86' }) {
    const h = 3.3; bx('plaster', wall, -w / 2, w / 2, Y - .1, Y + h, -d / 2, d / 2); bx('plaster', '#b57c52', -w / 2 - .05, w / 2 + .05, Y + h, Y + h + .22, -d / 2 - .05, d / 2 + .05); if (st > 1) { bx('plaster', wall, -w / 2, 0, Y + h, Y + h + 2.8, -d / 2, d / 4); bx('plain', '#b57c52', -w / 2 - .05, .05, Y + h + 2.8, Y + h + 3, -d / 2 - .05, d / 4 + .05); bx('plain', GL, -w / 2 + 1.6, -w / 2 + 3, Y + h + 1, Y + h + 2, d / 4 - .02, d / 4 + .05); }
    for (let i = 0; i < 7; i++) { const x = -w / 2 + .8 + i * (w - 1.6) / 6; bx('plain', '#6e4a30', x - .1, x + .1, Y + 2.75, Y + 2.95, d / 2, d / 2 + .5); } panel(1, w, d, 0, Y, 1.1, 2.15, door, '#6e4a30'); for (const x of [-w / 2 + 1.8, w / 2 - 1.8]) panel(1, w, d, x, Y + 1, 1.4, 1.1, GL, door); for (const q of ['l', 'r', -1]) panel(q, w, d, 0, Y + 1, 1.2, 1.1, GL, door); return Y + h + (st > 1 ? 3 : .2);
  },
  stilt({ w = 8.5, d = 8, wall = '#8fc3c8', trim = '#fbfaf4', roof: rc = '#7f8a90', door = '#e6785a' }) {
    const y = Y + 2.7, h = 2.8; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) cyl('#9a8264', -w / 2 + .3 + i * (w - .6) / 3, -d / 2 + .3 + k * (d + 1.4) / 3, Y - .1, y, .14); bx('plain', '#b39a78', -w / 2 - .1, w / 2 + .1, y, y + .22, -d / 2 - .1, d / 2 + 2); bx('lap', wall, -w / 2, w / 2, y + .22, y + h + .22, -d / 2, d / 2);
    for (let i = 0; i <= 12; i++) { const x = -w / 2 + i * w / 12; bx('plain', trim, x - .03, x + .03, y + .22, y + 1.2, d / 2 + 1.9, d / 2 + 1.96); } bx('plain', trim, -w / 2 - .1, w / 2 - 1.3, y + 1.15, y + 1.25, d / 2 + 1.87, d / 2 + 1.99); for (let i = 0; i < 9; i++) bx('plain', '#b39a78', w / 2 - 1.2, w / 2, y - .1 - i * .3, y - i * .3, d / 2 + 2 + i * .3, d / 2 + 2.3 + i * .3);
    panel(1, w, d, 0, y + .22, 1, 2.05, door, trim); for (const x of [-w / 2 + 1.6, w / 2 - 1.6]) panel(1, w, d, x, y + 1, 1.5, 1.4, GL, trim, .06, 1); for (const q of ['l', 'r', -1]) for (const x of [-1.9, 1.9]) panel(q, w, d, x, y + 1, 1.2, 1.3, GL, trim, .06, 1); return roof(rc, wall, w, d, y + h + .22, 1.9, d * .45, .5, 'lap');
  },
};
/* ---------- plants and street things ---------- */
const plant = (t, c) => { for (const g of t.wood) put('bark', g, '#8a705a'); leaves(t.leaf, c); };
const tree = (x, z, h = 3, c = '#8db25a', n = 0) => plant(N.tree(x, Y, z, h, n), c), pine = (x, z, h = 5, snow) => plant(N.pine(x, Y, z, h, snow), '#5f8a5c'), palm = (x, z, h = 5, n = 0) => plant(N.palm(x, Y, z, h, n), '#86b552');
const cactus = (x, z, h = 2.6) => { cyl('#4d7a4a', x, z, Y - .1, Y + h, .24, .2, 8); for (const [s, y] of [[1, .45], [-1, .6]]) { const g = new THREE.CylinderGeometry(.12, .12, .6, 7).rotateZ(Math.PI / 2).translate(x + s * .42, Y + h * y, z); put('plain', g, '#4d7a4a'); cyl('#4d7a4a', x + s * .68, z, Y + h * y - .1, Y + h * (y + .3), .13, .11, 7); } };
const rock = (x, z, r, c = '#a87a58') => put('plain', new THREE.IcosahedronGeometry(r, 0).scale(1.2, .7, 1).rotateY(x).translate(x, Y + r * .2, z), c);
const light = (x, z, s = 1) => { cyl('#3c4349', x, z, Y - .1, Y + 5, .09, .06, 6); bx('plain', '#3c4349', x - .05, x + .05, Y + 4.95, Y + 5.05, Math.min(z, z + s * 1.4), Math.max(z, z + s * 1.4)); bx('plain', '#fff4cf', x - .14, x + .14, Y + 4.85, Y + 4.95, z + s * 1.4 - .3, z + s * 1.4 + .3); };
const car = (x, z, c) => { bx('paint', c, x - 2.1, x + 2.1, Y + .35, Y + .95, z - .85, z + .85); quad('pane', '#2b3a45', [x - 1.5, Y + .95, z + .75], [x + 1.1, Y + .95, z + .75], [x + .7, Y + 1.45, z + .65], [x - 1.1, Y + 1.45, z + .65]); quad('pane', '#2b3a45', [x - 1.5, Y + .95, z - .75], [x + 1.1, Y + .95, z - .75], [x + .7, Y + 1.45, z - .65], [x - 1.1, Y + 1.45, z - .65]); for (const [a, b] of [[1.1, .7], [-1.5, -1.1]]) quad('pane', '#2b3a45', [x + a, Y + .95, z - .75], [x + a, Y + .95, z + .75], [x + b, Y + 1.45, z + .65], [x + b, Y + 1.45, z - .65]); bx('paint', c, x - 1.1, x + .7, Y + 1.43, Y + 1.49, z - .65, z + .65); for (const a of [-1.3, 1.3]) for (const b of [-.8, .8]) put('plain', new THREE.CylinderGeometry(.34, .34, .2, 10).rotateX(Math.PI / 2).translate(x + a, Y + .34, z + b), '#22262a'); };
const fence = (x0, z0, x1, z1, c = '#f1efe8', solid) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2)), dx = (x1 - x0) / L, dz = (z1 - z0) / L, bar = (a, b, y0, y1, t) => bx('wood', c, Math.min(x0 + dx * a, x0 + dx * b) - (dz ? t : 0), Math.max(x0 + dx * a, x0 + dx * b) + (dz ? t : 0), Y + y0, Y + y1, Math.min(z0 + dz * a, z0 + dz * b) - (dx ? t : 0), Math.max(z0 + dz * a, z0 + dz * b) + (dx ? t : 0)); for (let i = 0; i <= n; i++) bar(i * L / n - .05, i * L / n + .05, -.1, solid ? 1.75 : 1.15, .06); if (solid) bar(0, L, .08, 1.65, .02); else for (const y of [.4, .85]) bar(0, L, y, y + .12, .025); };
const ridge = (c, R0, h, n, seed, y = -3, cap) => { const pt = i => { const a = i / n * Math.PI * 2, v = Math.abs(Math.sin(i * 2.3 + seed) * .6 + Math.sin(i * 5.1 + seed * 3) * .4); return [Math.cos(a) * R0, y + h * (.45 + .55 * v), Math.sin(a) * R0]; }; for (let i = 0; i < n; i++) { const a = pt(i), b = pt((i + 1) % n); quad('far', c, [a[0], y, a[2]], [b[0], y, b[2]], b, a); if (cap) { const m = v => [v[0] * .995, Math.max(y, v[1] - h * .22 - Math.abs(Math.sin(v[1] * 9)) * h * .08), v[2] * .995]; quad('far', cap, m(a), m(b), [b[0] * .995, b[1], b[2] * .995], [a[0] * .995, a[1], a[2] * .995]); } } };
mats.gravel = () => wide(surface(std(), 'grit')); mats.far = () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });

/* ---------- laying out a place ---------- */
// near: [type, options, x, z, facing] with facing in quarter turns: 0 faces the street in front, 2 faces away.
const pick = (a, i) => a[i % a.length], HOUSE = ['#e9e6da', '#7f9aa8', '#d8c49a', '#8a9a7c', '#b7605a', '#c9ccd0'], ROOF = ['#54585c', '#6e4c38', '#474d55'];
const h = (i, o = {}) => ['house', { wall: pick(HOUSE, i), roof: pick(ROOF, i), st: 1 + (i % 3 === 1), hip: i % 2 === 1, garage: i % 3 !== 2, porch: i % 3 === 2, m: i % 5 === 4 ? 'brick' : 'lap', chimney: i % 4 === 0, door: pick(['#7d2f28', '#2f5d50', '#2c4a6b', '#d0903a'], i), ...o }];
const shop = (i, o = {}) => ['shop', { wall: pick(['#a65a45', '#cbb995', '#7f8a90', '#8d4a39'], i), awn: pick(['#2f6b52', '#a63d32', '#2c4a6b', '#c98a2c'], i), st: 1 + i % 2, ...o }];
const LAY = {
  suburb: { near: m => m ? [[...shop(0), -14.6, -.5, 0], [...shop(1, { m: 'plain', wall: '#d9c7a3' }), 14.6, -.5, 0], [...h(3), -27.5, -1, 0], [...h(1), 27.5, -1, 0], [...h(0), -14, -20, 2], [...h(2), 0, -20.5, 2], [...h(5), 14, -20, 2], [...shop(3), -13, 23, 2], [...shop(2), 0, 23, 2], [...h(4), 13.5, 23, 2]]
    : [[...h(1), -14.3, -1, 0], [...h(0), 14.3, -1, 0], [...h(5), -27, -1, 0], [...h(2), 27, -1, 0], [...h(3), -14, -20, 2], [...h(2), 0, -20.5, 2], [...h(4), 14, -20, 2], [...h(4), -13.5, 23, 2], [...h(0, { wall: '#8a9a7c' }), 0, 23, 2], [...h(1, { wall: '#d8c49a' }), 13.5, 23, 2]], far: i => h(i), fw: 14, road: 1, walk: 1 },
  city: { near: () => [['tower', { st: 4, awn: '#2f6b52' }, -15.2, -.8, 0], ['tower', { st: 5, m: 'plain', wall: '#cdbf9f', trim: '#8d8676', awn: '#a63d32' }, 15.2, -.8, 0], ['tower', { st: 7, glass: 1, m: 'plain', trim: '#dfe5e8' }, -29, -.8, 0], ['tower', { st: 6, wall: '#7f4a3c' }, 29, -.8, 0], ['tower', { w: 15, st: 6, wall: '#8d8f8c', m: 'plain' }, -15.5, -17.5, 2], ['tower', { w: 14.5, st: 3, wall: '#9a5140' }, 0, -17.5, 2], ['tower', { w: 15, st: 8, glass: 1, m: 'plain', trim: '#dfe5e8' }, 15.5, -17.5, 2], ['tower', { w: 14, st: 5, wall: '#b58b6a' }, -14.5, 23, 2], [...shop(1, { w: 13.5, st: 3 }), 0, 22, 2], ['tower', { w: 14, st: 4, wall: '#8f4433' }, 14.5, 23, 2]], far: i => ['tower', { w: 13, d: 12, st: 6 + i * 5 % 9, glass: i % 3 === 0, m: 'plain', wall: pick(['#9d8f7e', '#87898b', '#a37560', '#b9b09c'], i), trim: '#d9d5ca' }], fw: 15, road: 1, walk: 1 },
  country: { near: m => [[...h(2, { wall: '#f1efe6', st: 2, porch: 1, chimney: 1 }), -17, -2, 0], ['barn', {}, 17.5, -4, 0], ...(m ? [[...shop(1, { m: 'lap', wall: '#e4dcc4' }), 0, 24, 2]] : [[...h(4, { m: 'lap' }), -4, 25, 2]])], road: 2 },
  desert: { near: m => [['adobe', { st: 2 }, -15, -1, 0], m ? [...shop(1, { m: 'plain', wall: '#d8a578', awn: '#2f7f86' }), 15, -1, 0] : ['adobe', { wall: '#d8a578', door: '#a6492f' }, 15, -1, 0], ['adobe', { wall: '#e0bd92', door: '#3f6f9a' }, -9, 23, 2], ['adobe', { wall: '#bf7f56' }, 10, 23.5, 2], ['adobe', { wall: '#d3a07a', st: 2 }, 5, -22, 2]], road: 1 },
  beach: { near: m => [['stilt', {}, -14, -1.5, 0], m ? [...shop(0, { m: 'lap', wall: '#f2ead6', awn: '#3f9aa6' }), 14.5, -1, 0] : ['stilt', { wall: '#f0c98f', door: '#3f7fa6' }, 14, -1.5, 0], ['stilt', { wall: '#e9a79a', door: '#3f7fa6' }, -27, -1.5, 0], ['stilt', { wall: '#f4f1e6' }, 27, -1.5, 0], [...h(1, { wall: '#f2ead6', st: 2 }), -13, 23.5, 2], [...h(2, { wall: '#9cc7b4' }), 1, 23.5, 2], [...h(3, { wall: '#efb98f' }), 14, 23.5, 2]], road: 1 },
  snow: { near: m => [['house', { m: 'log', wall: '#a87447', trim: '#7a5232', roof: '#5a4234', snow: 1, porch: 1, chimney: 1, door: '#3f5f45' }, -14.5, -1, 0], m ? [...shop(0, { m: 'log', wall: '#a87447', awn: '#7d2f28' }), 15, -1, 0] : ['house', { m: 'log', wall: '#8f5f3a', trim: '#6b4529', snow: 1, chimney: 1, st: 2, w: 8.5 }, 14.5, -1, 0], ['house', { m: 'log', wall: '#9d6b42', trim: '#6b4529', snow: 1, porch: 1, w: 8 }, -7, 24, 2], ['house', { m: 'lap', wall: '#8b3a30', snow: 1, chimney: 1 }, 9, 24, 2]], road: 1 },
};
const DECOR = {
  suburb() { for (const x of [-20.5, -8.6, 8.6, 20.5]) { fence(x, -9.5, x, -5.6, '#c9a777', 1); } fence(-34, -9.5, 34, -9.5, '#c9a777', 1); for (const [x, z] of [[-20.8, 7], [-8.8, -7.6], [20.8, 7], [8.8, -7.6], [-7, 20], [7, 20], [-21, 19], [21, 19], [-7, -15], [7, -15]]) tree(x, z, 2.6 + Math.abs(x) % 1.2, '#8db25a', x); for (const x of [-15, 15]) light(x, 8, 1); },
  city() { for (const x of [-22, -9, 9, 22]) { bx('plain', '#6b5a48', x - .5, x + .5, Y - .05, Y + .06, 7.4, 8.4); tree(x, 7.9, 2.6, '#8db25a', x); } for (const x of [-15.5, 15.5]) { light(x, 8.2, 1); light(x, 16, -1); } bx('plain', '#c9362c', -9.9, -9.6, Y, Y + .75, 8.1, 8.4); fence(-7.5, -7.6, 7.5, -7.6, '#8b8f92', 1); },
  country() { fence(-34, -11, 34, -11); fence(-34, 7.4, -8.6, 7.4); fence(8.6, 7.4, 34, 7.4); cyl('#c9ccce', 24.6, -7, Y - .1, Y + 9, 1.7, 1.7, 14); put('plain', new THREE.SphereGeometry(1.72, 14, 6, 0, 7, 0, Math.PI / 2).translate(24.6, Y + 9, -7), '#9aa0a4'); for (const [x, z] of [[-5, -15], [2, -18], [9, -15], [12, -22], [-12, -20]]) put('plain', new THREE.CylinderGeometry(.75, .75, 1.3, 12).rotateX(Math.PI / 2).rotateY(x).translate(x, Y + .72, z), '#cdb164'); for (const [x, z] of [[-24, 5], [-10.5, -8], [10.8, 4.5], [-26, -9], [27, 3], [12, 21], [-14, 22]]) tree(x, z, 3.2, '#8db25a', x); },
  desert() { for (const [x, z, s] of [[-9.2, 5, 2.4], [9.3, -5.5, 3], [-22, 5, 3.2], [22, 4, 2.6], [-6, -11, 2.8], [8, -13, 3.4], [-15, -16, 3], [0, 20, 2.4], [20, -14, 3.1], [-24, 21, 3.3]]) cactus(x, z, s); for (const [x, z, r] of [[-8.8, -5, .6], [9.4, 3, .5], [-3, -10, .9], [14, -11, 1.1], [-20, -9, 1.3], [23, 19, 1.2], [-1, -16, .7]]) rock(x, z, r); },
  beach() { for (const [x, z, s] of [[-8.7, 5, 5], [8.8, 5, 5.6], [-8.8, -7, 6], [20.5, 4, 5.2], [-20.6, 4, 5.8], [9.5, -11, 5.4], [-6, 20, 5], [7.5, 20, 5.6]]) palm(x, z, s, x); fence(-34, -9.5, 34, -9.5, '#e9e1cd'); for (const [x, c] of [[-10, '#e0523c'], [-3, '#3f8fc0'], [5, '#e9b23c'], [13, '#4fa27c']]) { cyl('#efece2', x, -17, Y - .1, Y + 2.2, .04, .04, 6); put('plain', new THREE.ConeGeometry(1.5, .6, 8).translate(x, Y + 2.4, -17), c); bx('plain', c, x + .6, x + 1.4, Y, Y + .05, -18.2, -16.3); } },
  snow() { for (const [x, z, s] of [[-8.9, -7, 5], [9, -7, 6], [-21, 4, 6.5], [21, 4, 7], [-8.9, 5, 4], [-14, -13, 7], [-4, -15, 8], [5, -13, 6.5], [13, -16, 8], [22, -10, 7.5], [-24, -9, 8], [1, 21, 6], [-17, 21, 7], [18, 22, 6.5], [-28, -20, 8], [28, -22, 8]]) pine(x, z, s, 1); for (const [x, z, r] of [[-9, 0, .7], [9.4, 1, .6], [2, -9.5, .8]]) rock(x, z, r, '#8d9196'); },
};

// Shadow a box throws on the ground, as a soft dark patch.
function shadow(b, H) { const k = Math.min(H, 9), dx = -.55 * k, dz = -.8 * k, P = []; for (const [x, z] of [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]]) P.push([x, z], [x + dx, z + dz]); P.sort((a, c) => a[0] - c[0] || a[1] - c[1]); const half = q => { const s = []; for (const p of q) { while (s.length > 1 && (s.at(-1)[0] - s.at(-2)[0]) * (p[1] - s.at(-2)[1]) - (s.at(-1)[1] - s.at(-2)[1]) * (p[0] - s.at(-2)[0]) <= 0) s.pop(); s.push(p); } s.pop(); return s; }; const hull = [...half(P), ...half([...P].reverse())], v = []; for (let i = 1; i < hull.length - 1; i++) for (const p of [hull[0], hull[i], hull[i + 1]]) v.push([p[0], Y + .004, p[1]]); tris('shade', '#fff', v); }

// Used by the lesson job sites. Draw a part at its own origin, then set it down turned and moved. Returns its footprint.
export function at(x, z, turn, fn, shade = true) {
  const keep = out; out = {}; fn(); const b = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, h: 0 };
  for (const k in out) for (const g of out[k]) { g.rotateY(turn * Math.PI / 2).translate(x, 0, z); g.computeBoundingBox(); const q = g.boundingBox; b.x0 = Math.min(b.x0, q.min.x); b.x1 = Math.max(b.x1, q.max.x); b.z0 = Math.min(b.z0, q.min.z); b.z1 = Math.max(b.z1, q.max.z); b.h = Math.max(b.h, q.max.y); (keep[k] ??= []).push(g); }
  out = keep; if (shade) shadow(b, b.h - Y); return b;
}
// Turn everything drawn since the last call into one mesh per material.
export function emit(into, cast = false) { for (const k in out) { const o = new THREE.Mesh(mergeGeometries(out[k]), mat(k)); o.geometry.computeBoundingSphere(); if (k === 'shade') o.renderOrder = 1; o.castShadow = cast && CAST.has(k); o.receiveShadow = k !== 'far' && k !== 'shade'; into.add(o); } out = {}; }
export const begin = () => { out = {}; }, far = f => { lite = true; f(); lite = false; };
export { B as buildings, h as houseOf, shop as shopOf, bx, cyl, quad, flat, put, tree, light, car, fence, ridge, ground, pick };

export function buildPlace(id, m, neighbors) {
  const P = places[id], L = LAY[id], g = new THREE.Group(), blocks = [], solid = [], shades = []; let cast = true, sea = null;
  const flush = (into = g) => { for (const k in out) { const o = new THREE.Mesh(mergeGeometries(out[k]), mat(k)); o.geometry.computeBoundingSphere(); if (k === 'shade') { o.renderOrder = 1; shades.push(o); } o.castShadow = cast && CAST.has(k); o.receiveShadow = k !== 'far' && k !== 'shade'; into.add(o); } out = {}; }; out = {};
  // Ground, with world-sized texture. The beach ends at the water.
  const gz = id === 'beach' ? -24 : -165, gd = new THREE.PlaneGeometry(330, 165 - gz).rotateX(-Math.PI / 2).translate(0, Y - .02, (165 + gz) / 2), p = gd.attributes.position; for (let i = 0; i < p.count; i++) gd.attributes.uv.setXY(i, p.getX(i), p.getZ(i)); const gm = new THREE.Mesh(gd, ground(P.ground)); gm.receiveShadow = true; g.add(gm);
  if (id === 'beach') { const w = new THREE.PlaneGeometry(330, 141).rotateX(-Math.PI / 2).translate(0, Y - .02, -94.5), q = w.attributes.position; for (let i = 0; i < q.count; i++) w.attributes.uv.setXY(i, q.getX(i), q.getZ(i)); sea = new THREE.Mesh(w, mat('sea')); g.add(sea); flat('#bcd9d6', -90, 90, -25, -23.9, 1); flat('#f4faf8', -90, 90, -24.3, -23.9, 2); }
  // Street
  const dirt = L.road === 2, rc = dirt ? '#a98d66' : id === 'snow' ? '#7d848b' : id === 'desert' ? '#6d6862' : '#55595d', wc = '#c4c4be'; flat(rc, -88, 88, dirt ? 9 : 8.6, dirt ? 14 : 15.4, 0, 'road'); if (!dirt) { for (let x = -87; x < 87; x += 4) flat('#e6c34c', x, x + 2, 11.93, 12.07, 1); }
  if (L.walk) { flat(wc, -88, 88, 6.5, 8.45, 1, 'walk'); flat(wc, -88, 88, 15.55, 17.5, 1, 'walk'); bx('plain', '#b3b3ad', -88, 88, Y - .1, Y + .03, 8.45, 8.6); bx('plain', '#b3b3ad', -88, 88, Y - .1, Y + .03, 15.4, 15.55); }
  if (id === 'city') for (let z = 9; z < 15; z += .9) flat('#eceae2', 18, 20.4, z, z + .5, 1);
  if (id === 'country') { for (let i = 0; i < 26; i++) flat(i % 2 ? '#8a7a3e' : '#b7a552', -60 + i * 4.6, -55.4 + i * 4.6, -60, -26); }
  cast = false; flush(); cast = true; DECOR[id](); flush();
  // Neighbors: each near one is its own object, so it can step aside when it blocks the view from above.
  if (neighbors) {
    for (const [type, o, x, z, f] of L.near(m)) {
      const n = new THREE.Group(); B[type](o); cast = !(id === 'city' && z > 0); flush(n); cast = true; n.rotation.y = f * Math.PI / 2; n.position.set(x, 0, z); n.updateMatrixWorld(true); g.add(n); const b = new THREE.Box3().setFromObject(n), bb = { x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z, h: b.max.y }; const yard = new THREE.Group(); g.add(yard); blocks.push({ o: n, yard, b }); solid.push(bb); shadow(bb, b.max.y - Y);
      if (o.garage && !dirt && f === 0) flat('#b9b9b3', x + (o.w || 9.5) / 2 - 3.1, x + (o.w || 9.5) / 2 - .4, b.max.z - 1.4, 6.5, 0); if (o.garage && f === 2) flat('#b9b9b3', x - (o.w || 9.5) / 2 + .4, x - (o.w || 9.5) / 2 + 3.1, z > 0 ? 17.5 : b.max.z, z > 0 ? b.min.z + 1.5 : b.max.z + .1, 0); if (type === 'house' && f === 0) flat('#c4c4be', x + (o.garage ? (o.w || 9.5) / 2 - 4.95 : -.5), x + (o.garage ? (o.w || 9.5) / 2 - 3.95 : .5), b.max.z - .8, 6.5, 1); flush(yard);
    }
    if (id !== 'country') for (const [x, z, c] of id === 'city' ? [[-12, 9.7, '#a63d32'], [-19, 9.7, '#d9dbdc'], [12, 14.3, '#2c4a6b'], [5.5, 14.3, '#3a3f44']] : [[-13, 14.3, '#a63d32'], [14, 9.7, '#2c4a6b']]) { car(x, z, c); solid.push({ x0: x - 2.1, x1: x + 2.1, z0: z - .9, z1: z + .9 }); shadow({ x0: x - 2.1, x1: x + 2.1, z0: z - .9, z1: z + .9 }, 1.2); }
    flush();
    // Streets beyond the first row, merged into one object per material.
    if (L.far) { const keep = {}; let i = 0; const add = (x, z, f) => { out = {}; const [t, o] = L.far(i++); lite = true; B[t](o); lite = false; for (const k in out) for (const q of out[k]) { q.rotateY(f * Math.PI / 2).translate(x, 0, z); (keep[k] ??= []).push(q); } }; for (const z of [-34, 38]) for (let x = -2; x <= 2; x++) add(x * L.fw + (z > 0 ? 0 : 4), z, z > 0 ? 2 : 0); for (const s of [-1, 1]) for (const z of [-1, 23, -18]) add(s * 42, z, z > 0 ? 2 : 0); out = keep; }
    cast = false; flush();
  }
  // Grass close to the lot
  const gc = { suburb: '#8fae52', country: '#a9ae58' }[id], onLot = (x, z) => Math.abs(x) < 7.4 && Math.abs(z) < 6.2, field = gc && N.grass(quality.post ? 16000 : 6000, [-20, 20, -14, 8], Y - .02, gc, (x, z) => !onLot(x, z) && z < (L.walk ? 6.4 : 8.8) && !solid.some(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 + (L.walk && b.z1 < 6 && b.z1 > 0 ? 9 : 0))); if (field) { field.visible = quality.high; g.add(field); }
  // Skyline
  if (id === 'snow') { ridge('#8fa3b5', 84, 34, 30, 1, -3, '#f2f6f9'); ridge('#6d8494', 76, 15, 44, 4); } if (id === 'desert') { ridge('#cf9c78', 84, 14, 34, 2); ridge('#b97e5c', 78, 7, 26, 5); } if (id === 'country') { ridge('#9fb58e', 84, 11, 26, 3); ridge('#83a06c', 78, 6, 34, 1); } if (id === 'suburb') { ridge('#a9bca4', 82, 7, 60, 2); } if (id === 'city') { for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2, w = 3.5 + i * 7 % 4, H = 14 + i * 13 % 23, x = Math.cos(a) * 80, z = Math.sin(a) * 80, t = new THREE.BoxGeometry(w * 2, H, 1).rotateY(Math.PI / 2 - a).translate(x, H / 2 - 1, z); put('far', t, pick(['#a9b7c0', '#b5c0c6', '#9daeb9'], i)); } }
  flush(); const f = new THREE.Vector3(), ray = new THREE.Ray(), hit = new THREE.Vector3(), T = [[0, 0], [-6, -5], [6, -5], [-6, 5], [6, 5]].map(([x, z]) => new THREE.Vector3(x, 1, z));
  return {
    g, lot: ground(P.lot), solid, blocks, field, fake(v) { for (const o of shades) o.visible = v; },
    // From above, hide any neighbor that stands between the camera and the lot.
    clear(cam) { for (const { o, yard, b } of blocks) yard.visible = o.visible = !cam || !(b.distanceToPoint(cam) < 1.5 || T.some(t => { ray.set(cam, f.copy(t).sub(cam).normalize()); return ray.intersectBox(b, hit) && hit.distanceTo(cam) < t.distanceTo(cam); })); },
    free: (x, z) => Math.abs(x) < 24 && z > (id === 'beach' ? -22 : -9.1) && z < 17.6 && !solid.some(b => x > b.x0 - .3 && x < b.x1 + .3 && z > b.z0 - .3 && z < b.z1 + .3),
    dispose() { g.traverse(o => { if (o !== field) o.geometry?.dispose(); }); field?.dispose(); g.removeFromParent(); },
  };
}
