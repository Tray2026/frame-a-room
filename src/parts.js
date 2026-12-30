// Build mode catalogue: every part the player can place, for both modes. Sizes are inches.
// Items face +z. Floor items are centered on their footprint, wall items have their back at z = 0, ceiling items hang down from y = 0.
import * as THREE from 'three';
import { I, baseMat, box, merge, sheet, holed } from './world.js';
import { leafBall, leafMat } from './nature.js';
import { wide } from './gfx.js';
import { rod, pipe, range } from './trades.js';

/* ---------- extra materials ---------- */
const pattern = (w, h, draw, sx, sy) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(1 / (sx * I), 1 / (sy * I)); return t; };
const bond = (bg, cols, rows) => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); const bh = h / rows; for (let r = 0; r < rows; r++) for (let k = -1; k < 3; k++) { g.fillStyle = cols[(r * 3 + k + 3) % cols.length]; g.fillRect((k + (r % 2) / 2) * w / 2 + 2, r * bh + 2, w / 2 - 4, bh - 4); } };
const M = (k, o) => { baseMat[k] ??= new THREE.MeshStandardMaterial({ roughness: .85, shadowSide: THREE.DoubleSide, ...o }); };
M('brickwall', { map: pattern(256, 256, bond('#b9b4a9', ['#a2523c', '#8f4533', '#b3624a', '#96503d'], 6), 16, 16) });
M('blockwall', { map: pattern(256, 128, bond('#8f918d', ['#a9aaa5', '#a3a49f', '#aeb0ab'], 2), 32, 16) });
M('tilewall', { map: pattern(128, 128, bond('#b9c4c4', ['#e4eeee', '#dde9ea'], 4), 12, 12), roughness: .3 });
M('tilefloor', { map: pattern(128, 128, (g, w, h) => { g.fillStyle = '#aab0ae'; g.fillRect(0, 0, w, h); g.fillStyle = '#d5dad6'; g.fillRect(2, 2, w - 4, h - 4); }, 12, 12), roughness: .35 });
M('ceilgrid', { map: pattern(128, 128, (g, w, h) => { g.fillStyle = '#c9cbc8'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3f3ee'; g.fillRect(4, 4, w - 8, h - 8); }, 24, 24) });
for (const [k, c] of [['sideWhite', '#f1efe6'], ['sideBlue', '#5f7f96'], ['sideGreen', '#71866a'], ['sideRed', '#96392f'], ['stucco', '#d9c7a3'], ['pWhite', '#f5f4ee'], ['pSage', '#a9b89a'], ['pBlue', '#8fb0c6'], ['pWarm', '#ecd49a'], ['pClay', '#cf8f73'], ['carpet', '#8d8377'], ['carpetC', '#4f6170'], ['roofGray', '#4b5054'], ['roofBrown', '#6e4c38'], ['lawn', '#7f9b58'], ['paver', '#b5b1a6'], ['leaf', '#4f7a3f'], ['trunk', '#6d5540'], ['linen', '#e8e6df'], ['sofa', '#54708a']]) M(k, { color: c });
baseMat.leaf = leafMat('#9cc766'); wide(baseMat.lawn); M('panelM', { color: '#8b98a0', roughness: .4, metalness: .4 }); M('roofMetal', { color: '#5d7f78', roughness: .4, metalness: .4 }); M('sealed', { color: '#9fa19d', roughness: .3 }); M('glow', { color: '#fff6d8', emissive: '#ffe9a8', emissiveIntensity: 2.6 }); M('exitR', { color: '#d8281c', emissive: '#d8281c', emissiveIntensity: 1.6 });

/* ---------- helpers ---------- */
const b = (m, ...a) => [m, box(...a)], r = (m, p, q, rad, n = 12) => [m, rod(p, q, rad, n)], ball = (m, x, y, z, s) => { if (m === 'leaf') return [m, leafBall(x * I, y * I, z * I, s * I * 1.15, 24)]; const g = new THREE.IcosahedronGeometry(s * I, 1); g.translate(x * I, y * I, z * I); return [m, g]; };
// Join a [material, geometry] list into one geometry per material.
const FLATUV = new Set(['brickwall', 'blockwall', 'tilewall', 'tilefloor', 'ceilgrid', 'sideWhite', 'sideBlue', 'sideGreen', 'sideRed']);
function level(g) { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i)); if (y > .5) u.setXY(i, p.getX(i), p.getZ(i)); else u.setXY(i, x > z ? p.getZ(i) : p.getX(i), p.getY(i)); } }
export function join(list) {
  const by = {}; for (const [m, g0] of list) { const g = g0.index ? g0.toNonIndexed() : g0; if (FLATUV.has(m)) level(g); for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); (by[m] ??= []).push(g); }
  return Object.entries(by).map(([mat, gs]) => ({ mat, geo: gs.length > 1 ? merge(gs) : gs[0] }));
}

/* ---------- walls: one 4 ft segment, centered, both faces plain ---------- */
const leaf = (m, w, h) => [b(m, -w, w, .5, h, -.9, .9), r('metal', [w - 3, 36, -2.6], [w - 3, 36, 2.6], .9)];
const casing = (m, h, hf) => [b(m, h[0] - 2.5, h[0], h[2], h[3], -hf - 1.9, hf + 1.9), b(m, h[1], h[1] + 2.5, h[2], h[3], -hf - 1.9, hf + 1.9), b(m, h[0] - 2.5, h[1] + 2.5, h[3], h[3] + 2.5, -hf - 1.9, hf + 1.9)];
const windowIn = (h, hf, m = 'trim') => [...casing(m, h, hf), b(m, h[0] - 2.5, h[1] + 2.5, h[2] - 2, h[2], -hf - 2.4, hf + 2.4), b(m, h[0], h[1], (h[2] + h[3]) / 2 - .8, (h[2] + h[3]) / 2 + .8, -.8, .8), b('glass', h[0], h[1], h[2], h[3], -.2, .2)];
function studs(H, h, m, pl) {
  const o = [b(pl, -24, h && !h[2] ? h[0] : 24, 0, 1.5, -1.75, 1.75), b(m, -24, 24, H - 3, H, -1.75, 1.75), ...[-23.25, 23.25].map(x => b(m, x - .75, x + .75, 1.5, H - 3, -1.75, 1.75))];
  if (!h) return [...o, ...[-8, 8].map(x => b(m, x - .75, x + .75, 1.5, H - 3, -1.75, 1.75))];
  if (!h[2]) o.push(b(pl, h[1], 24, 0, 1.5, -1.75, 1.75)); else o.push(b(m, h[0], h[1], h[2] - 1.5, h[2], -1.75, 1.75), ...[-8, 8].map(x => b(m, x - .75, x + .75, 1.5, h[2] - 1.5, -1.75, 1.75)));
  return [...o, b(m, h[0] - 1.5, h[0], 1.5, h[3], -1.75, 1.75), b(m, h[1], h[1] + 1.5, 1.5, h[3], -1.75, 1.75), b(m === 'stud' ? 'header' : m, h[0] - 1.5, h[1] + 1.5, h[3], h[3] + 7, -1.75, 1.75)];
}
const blocks = (H, h) => [['blockwall', h ? holed(-24, 24, 0, H, -3.8, 3.8, h) : box(-24, 24, 0, H, -3.8, 3.8)]];
const glassWall = (H, door) => { const m = 'alum'; return [b(m, -24, -22, 0, H, -2.2, 2.2), b(m, 22, 24, 0, H, -2.2, 2.2), b(m, -22, 22, H - 3, H, -2.2, 2.2), b(m, -22, 22, 84, 86, -2.2, 2.2), b('glass', -22, 22, 86, H - 3, -.3, .3), ...(door ? [b(m, -19, -16, .5, 83, -1, 1), b(m, 16, 19, .5, 83, -1, 1), b(m, -16, 16, 79, 83, -1, 1), b(m, -16, 16, .5, 8, -1, 1), b('glass', -16, 16, 8, 79, -.3, .3), b(m, -22, -19, 0, 84, -2.2, 2.2), b(m, 19, 22, 0, 84, -2.2, 2.2), b('metal', 10, 12, 34, 50, -3, 3)] : [b(m, -22, 22, 0, 3, -2.2, 2.2), b('glass', -22, 22, 3, 84, -.3, .3)])]; };
const WIN = [-18, 18, 36, 80], BIG = [-21, 21, 18, 82], DR = [-18.5, 18.5, 0, 82], OP = [-20, 20, 0, 84];
// hf = half thickness of the core, hole = opening, door = people can pass, win = lets in light, bare = takes no finishes
const RH = 97, CHH = 114;
const walls = [{
  wall: { n: 'Wall', hf: 1.75, core: () => studs(RH, null, 'stud', 'treated'), tip: 'A wood stud wall. Drag along the grid to build a long one.' },
  win: { n: 'Window', hf: 1.75, hole: WIN, win: 1, core: () => studs(RH, WIN, 'stud', 'treated'), fill: () => windowIn(WIN, 2.2), tip: 'Point at a wall to swap in a window. The header above it carries the load around the opening.' },
  big: { n: 'Big window', hf: 1.75, hole: BIG, win: 1, core: () => studs(RH, BIG, 'stud', 'treated'), fill: () => windowIn(BIG, 2.2), tip: 'Glass this close to the floor has to be safety glass.' },
  door: { n: 'Door', hf: 1.75, hole: DR, door: 1, core: () => studs(RH, DR, 'stud', 'treated'), fill: () => [...casing('trim', DR, 2.2), ...leaf('door', 18.4, 81.8)], tip: 'Works outside or inside. Every room needs a way in.' },
  open: { n: 'Open doorway', hf: 1.75, hole: OP, door: 1, inner: 1, core: () => studs(RH, OP, 'stud', 'treated'), fill: () => casing('trim', OP, 2.2), tip: 'An opening with no door, for inside walls.' },
}, {
  block: { n: 'Block wall', hf: 3.8, hard: 1, core: () => blocks(CHH), tip: 'Concrete block. Strong and fire resistant. Drag along the grid to build a long one.' },
  bwin: { n: 'Block window', hf: 3.8, hard: 1, hole: WIN, win: 1, core: () => blocks(CHH, WIN), fill: () => [...windowIn(WIN, 3.8, 'alum'), b('steel', -22, 22, 80, 81, -4, 4)], tip: 'A steel lintel carries the block above the opening.' },
  stud: { n: 'Steel stud wall', hf: 1.75, core: () => studs(CHH, null, 'duct', 'duct'), tip: 'Light steel studs. Best for inside walls.' },
  glassw: { n: 'Storefront', hf: 2.2, bare: 1, win: 1, core: () => glassWall(CHH), tip: 'Aluminum frame and safety glass. It needs no other finish.' },
  sdoor: { n: 'Glass entry', hf: 2.2, bare: 1, door: 1, win: 1, core: () => glassWall(CHH, 1), tip: 'The main entrance. Put a ramp outside so everyone can get in.' },
  exit: { n: 'Exit door', hf: 3.8, hard: 1, hole: DR, door: 1, core: () => blocks(CHH, DR), fill: () => [...casing('steel', DR, 3.8), b('steel', -18, 18, .5, 80, -.9, .9), b('duct', -15, 15, 37, 40, -3.4, 3.4), b('metal', -14, -2, 74, 77, -3, -.9)], tip: 'A steel door with a panic bar and a closer. Plan at least two ways out.' },
  door: { n: 'Inside door', hf: 1.75, hole: DR, door: 1, inner: 1, core: () => studs(CHH, DR, 'duct', 'duct'), fill: () => [...casing('steel', DR, 2.2), ...leaf('plank', 18.4, 81.8)], tip: 'A solid door with a lever handle, for offices and restrooms.' },
}];

/* ---------- wall finishes. kind: ext needs an outside face, int needs an inside face ---------- */
const lapsOf = (m, H, h, z) => range(0, H - 7, 7).concat(H - 7).flatMap((y, i) => sheet(-24, 24, y, Math.min(y + 7.6, H), z, z + .6 + (i % 2) * .15, h).map(g => [m, g]));
const pane = (m, H, h, z0, z1) => [[m, h ? holed(-24, 24, 0, H, z0, z1, h) : box(-24, 24, 0, H, z0, z1)]];
const F = (n, kind, mat, t, tip, x = {}) => ({ n, kind, mat, t, tip, ...x });
const intF = { dry: F('Drywall', 'int', 'drywall', .5, 'Insulate outside walls first. Run pipes and wires before you close the wall.'), pWhite: F('White paint', 'int', 'pWhite', .56, 'Paint goes over drywall.', { over: 1 }), pSage: F('Sage paint', 'int', 'pSage', .56, 'Paint goes over drywall.', { over: 1 }), pBlue: F('Blue paint', 'int', 'pBlue', .56, 'Paint goes over drywall.', { over: 1 }), pWarm: F('Yellow paint', 'int', 'pWarm', .56, 'Paint goes over drywall.', { over: 1 }), pClay: F('Clay paint', 'int', 'pClay', .56, 'Paint goes over drywall.', { over: 1 }), tile: F('Wall tile', 'int', 'tilewall', .8, 'Good for bathrooms and kitchens. It goes over the board, like paint.', { over: 1 }) };
export const finishes = [{
  wrap: F('Weather barrier', 'ext', 'wrap', .6, 'Sheathing and wrap go on before any siding or brick.'),
  sideWhite: F('White siding', 'ext', 'sideWhite', 1.3, 'Lap siding sheds water downward.', { over: 1, lap: 1 }), sideBlue: F('Blue siding', 'ext', 'sideBlue', 1.3, 'Lap siding sheds water downward.', { over: 1, lap: 1 }), sideGreen: F('Green siding', 'ext', 'sideGreen', 1.3, 'Lap siding sheds water downward.', { over: 1, lap: 1 }), sideRed: F('Red siding', 'ext', 'sideRed', 1.3, 'Lap siding sheds water downward.', { over: 1, lap: 1 }), brick: F('Brick', 'ext', 'brickwall', 3, 'Brick is a skin. The wood wall behind it holds up the house.', { over: 1 }), stucco: F('Stucco', 'ext', 'stucco', 1.2, 'A cement coating. It also needs a weather barrier behind it.', { over: 1 }), ...intF,
}, {
  wrap: F('Air barrier', 'ext', 'poly', .6, 'Seals steel stud walls. Block walls can skip this step.'),
  panelM: F('Metal panel', 'ext', 'panelM', 1.4, 'Metal panels hang on rails, with a gap behind them for water to drain.', { over: 1 }), brick: F('Brick', 'ext', 'brickwall', 3, 'A brick skin, tied back to the wall behind it.', { over: 1 }), stucco: F('Stucco', 'ext', 'stucco', 1.2, 'A cement coating. It works well on block.', { over: 1 }), ...intF,
}];
export function finishGeo(m, type, fin) {
  const w = walls[m][type], f = finishes[m][fin], H = [RH, CHH][m], z = w.hf, h = w.hole;
  if (f.kind === 'int') return pane(f.mat, H - .5, h, z, z + f.t);
  if (fin === 'wrap') return [...(w.hard ? [] : pane(m ? 'yellow' : 'osb', H, h, z, z + .45)), ...pane(f.mat, H, h, z + .45, z + .6)];
  return f.lap ? [...pane(f.mat, H, h, z, z + .7), ...lapsOf(f.mat, H, h, z + .7)] : pane(f.mat, H, h, z, z + f.t);
}

/* ---------- floors, ceilings and structure, per 4 ft cell ---------- */
const floorsRes = { wood: ['Wood floor', 'plank'], tile: ['Tile floor', 'tilefloor'], carpet: ['Carpet', 'carpet'] }, floorsCom = { sealed: ['Sealed concrete', 'sealed'], tile: ['Tile floor', 'tilefloor'], carpetC: ['Carpet tile', 'carpetC'], wood: ['Vinyl plank', 'plank'] };
export const floorFin = [floorsRes, floorsCom];
export const cellGeo = {
  slab: () => [b('concrete', -24, 24, -6, 0, -24, 24)], lip: () => [b('concrete', -24, 24, -6, 0, 0, 6)], nib: () => [b('concrete', 0, 6, -6, 0, 0, 6)],
  joists: () => [b('osb', -24, 24, -.75, 0, -24, 24), ...[-16, 0, 16].map(x => b('stud', x - .75, x + .75, -10.5, -.75, -24, 24))],
  deck: () => [b('concrete', -24, 24, -4, 0, -24, 24), b('duct', -24, 24, -4.6, -4, -24, 24), ...[-12, 12].flatMap(x => [b('metal', x - 1, x + 1, -5.6, -4.6, -24, 24), b('metal', x - 1, x + 1, -11, -10, -24, 24), r('metal', [x, -10.5, -24], [x, -5, 0], .4, 6), r('metal', [x, -5, 0], [x, -10.5, 24], .4, 6)])],
  rim0: () => [b('trim', -24, 24, -11, 0, 0, 3)], rim1: () => [b('panelM', -24, 24, -12, 0, 0, 4)],
  tie: () => [-12, 12].map(x => b('stud', x - .75, x + .75, RH, RH + 5.5, -23, 23)),
  flat: () => [b('white', -24, 24, 7.6, 8, -24, 24), b('foam', -24, 24, 3, 7.6, -24, 24), b('duct', -24, 24, 1.6, 3, -24, 24), ...[-12, 12].flatMap(x => [b('metal', x - 1, x + 1, .6, 1.6, -24, 24), b('metal', x - 1, x + 1, -7, -6, -24, 24), r('metal', [x, -6.5, -24], [x, 1, 0], .4, 6), r('metal', [x, 1, 0], [x, -6.5, 24], .4, 6)])],
  parapet: () => [b('panelM', -24, 24, 0, 26, -3.8, 3.8), b('white', -24, 24, 8, 24, -4.2, -3.8), b('metal', -24.2, 24.2, 26, 27, -5, 5)],
  ceil0: () => [b('drywall', -24, 24, RH - .5, RH, -24, 24)], ceil1: () => [b('ceilgrid', -24, 24, 102, 102.6, -24, 24)],
};
export const finFloor = mat => [b(mat, -24, 24, 0, .5, -24, 24)];
const stair = (n, rise, L, m, railM) => () => { const run = (L - 1) / (n - 1), o = []; for (let i = 0; i < n - 1; i++) { const y = rise / n * (i + 1), z = L / 2 - run * i; o.push(b(m[0], -21, 21, y - 1.2, y, z - run - .8, z), b(m[1], -20, 20, y - rise / n, y - 1.2, z - 1.4, z - .6)); } const a = Math.atan2(rise, L); for (const x of [-21.6, 21.6]) { const g = box(x - .7, x + .7, -6, 5, -Math.hypot(L, rise) / 2 + 4, Math.hypot(L, rise) / 2 - 4); g.rotateX(a); g.translate(0, (rise / 2 - 6) * I, 0); o.push([m[1], g], r(railM, [x, 36, L / 2 - 3], [x, rise + 33, -L / 2 + 3], .9), ...[0, .5, 1].map(k => r(railM, [x, k * rise * .96, L / 2 - 3 - k * (L - 6)], [x, k * rise + 35, L / 2 - 3 - k * (L - 6)], .7))); } return o; };
export const rail = (L, rise, m) => [...[-23, 23].flatMap(x => [r(m, [x, rise + 36, -L / 2 + 2], [x, rise + 36, L / 2], .9), ...range(-L / 2 + 2, L / 2, 6).map(z => r(m, [x, rise, z], [x, rise + 36, z], .45, 6))]), r(m, [-23, rise + 36, L / 2 - 1], [23, rise + 36, L / 2 - 1], .9), ...range(-23, 23, 6).map(x => r(m, [x, rise, L / 2 - 1], [x, rise + 36, L / 2 - 1], .45, 6))];

/* ---------- things you place ---------- */
// at: floor | wall | ceil | ground | roof | stairs. back: snaps against a wall. y: mounting height (center). thin: flat on the wall, furniture may cover it.
// src: feeds a system. use: needs these systems (elec, water, hot, drain, air, fire).
const T = (n, at, size, geo, tip, x = {}) => ({ n, at, size, geo, tip, ...x });
const legs = (m, w, d, h) => [-w, w].flatMap(x => [-d, d].map(z => b(m, x - 1, x + 1, 0, h, z - 1, z + 1)));
const chair = (m, x, z, s) => [b(m, x - 8, x + 8, 16, 18, z - 8, z + 8), b(m, x - 8, x + 8, 18, 34, z + s * 7, z + s * 8.5), ...[-7, 7].flatMap(a => [-7, 7].map(c => b('metal', x + a - .6, x + a + .6, 0, 16, z + c - .6, z + c + .6)))];
const plate = (w, h, m = 'white', d = .5) => b(m, -w / 2, w / 2, -h / 2, h / 2, 0, d);
const slots = [b('black', -.8, -.4, .6, 1.4, .5, .6), b('black', .4, .8, .6, 1.4, .5, .6), b('black', -.8, -.4, -1.4, -.6, .5, .6), b('black', .4, .8, -1.4, -.6, .5, .6)];
const bush = () => [ball('leaf', -6, 10, 0, 12), ball('leaf', 7, 9, 3, 11), ball('leaf', 1, 15, -4, 10)];
const tree = () => [r('trunk', [0, 0, 0], [0, 80, 0], 4.5, 8), ball('leaf', -8, 100, 0, 34), ball('leaf', 14, 112, 8, 30), ball('leaf', 0, 132, -6, 28)];
const counter = (w, d, m = 'cabinet') => [b('black', -w / 2, w / 2, 0, 4, -d / 2, d / 2 - 3), b(m, -w / 2, w / 2, 4, 34.5, -d / 2, d / 2 - 1), b('counter', -w / 2, w / 2, 34.5, 36, -d / 2, d / 2), ...(w > 30 ? [b('metal', -2, -1.4, 28, 32, d / 2 - 1, d / 2 - .4), b('metal', 1.4, 2, 28, 32, d / 2 - 1, d / 2 - .4), b('black', -.15, .15, 5, 34, d / 2 - 1.1, d / 2 - .95)] : [])];
const tap = (y, z) => [r('metal', [0, y, z], [0, y + 8, z], .6), r('metal', [0, y + 8, z], [0, y + 7, z + 6], .5)];
const shared = {
  stack: T('Drain and vent', 'floor', [6, 90, 6], () => [r('pvc', [0, 0, 0], [0, 90, 0], 1.8, 14), b('black', -2.6, 2.6, 14, 20, -2.6, 2.6)], 'Every drain runs to this pipe. It carries waste down and lets air in through the roof.', { back: 1, src: 'drain' }),
  heater: T('Water heater', 'floor', [22, 62, 22], () => [r('white', [0, 2, 0], [0, 54, 0], 10.5, 24), r('metal', [0, 0, 0], [0, 2, 0], 10, 20), r('copper', [-4, 54, 0], [-4, 62, 0], .6), r('copper', [4, 54, 0], [4, 62, 0], .6)], 'Water comes in here. Hot and cold lines run to every fixture you place.', { back: 1, src: 'water' }),
  panel: T('Breaker panel', 'wall', [15, 30, 4], () => [plate(15, 30, 'duct', 3.6), plate(13, 28, 'metal', 4)], 'All circuits start here. Keep 3 ft of clear space in front.', { y: 58, src: 'elec' }),
  outlet: T('Outlet', 'wall', [3, 4.6, .6], () => [plate(3, 4.6), ...slots], 'Mounts 18" up. Put at least one in every room.', { y: 18, thin: 1, use: ['elec'] }),
  switch: T('Light switch', 'wall', [3, 4.6, .8], () => [plate(3, 4.6), b('counter', -.5, .5, -1, 1, .5, .9)], 'Mounts 48" up. Put it beside the door, on the handle side.', { y: 48, thin: 1, use: ['elec'] }),
  therm: T('Thermostat', 'wall', [4.5, 4.5, 1], () => [plate(4.5, 4.5, 'white', .9), plate(3, 2, 'black', 1)], 'Mounts 48" up on an inside wall, away from sun and vents.', { y: 48, thin: 1, use: ['elec'] }),
  ret: T('Return grille', 'wall', [24, 14, .8], () => [plate(24, 14, 'white', .5), ...range(-5, 5, 2).map(y => b('duct', -11, 11, y - .3, y + .3, .5, .8))], 'Air has to come back to the unit. Do not block it with furniture.', { y: 12, thin: 1, use: ['air'] }),
  shrub: T('Shrub', 'ground', [28, 26, 26], bush, 'Leave a few inches between plants and the wall.'), tree: T('Tree', 'ground', [40, 160, 40], tree, 'Roots and branches grow. Keep trees well away from the building.'),
  path: T('Path', 'ground', [47.5, .8, 47.5], () => [b('paver', -23.5, 23.5, 0, .8, -23.5, 23.5)], 'A path to the door. The ground should slope away from the building.', { flat: 1, snap: 24 }),
};
export const items = [{
  stairs: T('Stairs', 'stairs', [46, 108, 142], stair(14, 108, 144, ['plank', 'stud'], 'trim'), '14 equal steps of 7¾". They need 12 ft of floor. The opening above is cut for you.', { cells: 3 }),
  ...shared,
  toilet: T('Toilet', 'floor', [18, 30, 28], () => [b('white', -9, 9, 15, 30, -14, -6), b('white', -6, 6, 0, 15, -8, 8), b('white', -7.5, 7.5, 15, 16.6, -6, 13)], 'Needs a drain and cold water. Leave space on both sides.', { back: 1, use: ['water', 'drain'] }),
  vanity: T('Bathroom sink', 'floor', [30, 44, 21], () => [...counter(30, 21), b('white', -8, 8, 35, 36.4, -5, 8), ...tap(36, -7)], 'Needs a trap, a drain, and hot and cold water.', { back: 1, use: ['water', 'hot', 'drain'] }),
  shower: T('Shower', 'floor', [36, 84, 36], () => [b('white', -18, 18, 0, 4, -18, 18), b('tilewall', -18, 18, 4, 84, -18, -17), b('glass', -18, 18, 4, 78, 17.2, 17.8), b('glass', 17.2, 17.8, 4, 78, -17, 17), b('glass', -17.8, -17.2, 4, 78, -17, 17), r('metal', [0, 78, -17], [0, 76, -10], .6), r('metal', [0, 75, -10], [0, 76.5, -10], 3)], 'The wall behind it must be waterproof.', { back: 1, use: ['water', 'hot', 'drain'] }),
  tub: T('Bathtub', 'floor', [60, 24, 30], () => [b('white', -30, 30, 0, 22, -15, -12), b('white', -30, 30, 0, 22, 12, 15), b('white', -30, -26, 0, 22, -12, 12), b('white', 26, 30, 0, 22, -12, 12), b('white', -26, 26, 0, 5, -12, 12), r('metal', [-24, 22, -13], [-24, 28, -9], .7)], 'A full tub can weigh over 500 lb. The floor under it has to be strong.', { back: 1, use: ['water', 'hot', 'drain'] }),
  washer: T('Washer', 'floor', [27, 38, 28], () => [b('white', -13.5, 13.5, 0, 38, -14, 13), r('black', [0, 18, 13], [0, 18, 13.8], 8, 24), b('duct', -12, 12, 33, 36, 13, 13.6)], 'Needs hot and cold water, a drain and power.', { back: 1, use: ['water', 'hot', 'drain', 'elec'] }),
  light: T('Ceiling light', 'ceil', [14, 5, 14], () => [r('metal', [0, -1, 0], [0, 0, 0], 7, 24), r('glow', [0, -4.5, 0], [0, -1, 0], 6, 24)], 'Every room needs a light and a switch.', { use: ['elec'] }),
  smoke: T('Smoke alarm', 'ceil', [6, 2, 6], () => [r('white', [0, -2, 0], [0, 0, 0], 3, 20), r('red', [1.4, -2.1, 0], [1.4, -2, 0], .3)], 'One in each bedroom and one on every floor.', { use: ['elec'] }),
  handler: T('Air handler', 'floor', [22, 60, 24], () => [b('duct', -11, 11, 0, 60, -12, 12), b('black', -8, 8, 6, 20, 12, 12.4), b('metal', -9, 9, 30, 31, 12, 12.6)], 'It heats or cools the air and pushes it through the ducts to every vent.', { back: 1, src: 'air', use: ['elec'] }),
  condenser: T('Outdoor unit', 'ground', [32, 34, 32], () => [b('concrete', -16, 16, 0, 3, -16, 16), b('duct', -14, 14, 3, 33, -14, 14), ...range(6, 30, 4).map(y => b('black', -14.2, 14.2, y, y + 1, -14.2, 14.2)), r('black', [0, 33, 0], [0, 33.6, 0], 11, 24)], 'Goes outside. It dumps the heat taken from the house, so keep space around it.', { src: 'cool' }),
  vent: T('Ceiling vent', 'ceil', [14, 1, 8], () => [b('white', -7, 7, -.6, 0, -4, 4), ...range(-3, 3, 1.5).map(z => b('duct', -6, 6, -.9, -.6, z - .2, z + .2))], 'Put a vent in every main room.', { use: ['air'] }),
  base: T('Base cabinet', 'floor', [36, 36, 25], () => counter(36, 25), 'Counters sit 36" up.', { back: 1 }),
  ksink: T('Kitchen sink', 'floor', [36, 45, 25], () => [...counter(36, 25), b('metal', -13, 13, 35.6, 36.4, -7, 9), b('black', -11.5, 11.5, 36.3, 36.5, -5.5, 7.5), ...tap(36, -9)], 'Needs a trap, a drain, and hot and cold water.', { back: 1, use: ['water', 'hot', 'drain'] }),
  stove: T('Stove', 'floor', [30, 40, 26], () => [b('duct', -15, 15, 0, 36, -13, 12), b('black', -14, 14, 36, 36.5, -11, 12), b('black', -11, 11, 10, 26, 12, 12.5), r('metal', [-11, 29, 13.5], [11, 29, 13.5], .6), b('duct', -15, 15, 36, 40, -13, -11), ...[-7, 7].flatMap(x => [-5, 6].map(z => r('metal', [x, 36.5, z], [x, 36.8, z], 3.6, 20)))], 'An electric stove needs its own 240-volt circuit.', { back: 1, use: ['elec'] }),
  fridge: T('Refrigerator', 'floor', [36, 70, 31], () => [b('duct', -18, 18, 1, 70, -15.5, 14), b('black', -.2, .2, 24, 70, 14, 14.2), b('black', -18, 18, 23.5, 24, 13.8, 14.2), b('metal', -3, -2, 36, 60, 14, 15.4), b('metal', 2, 3, 36, 60, 14, 15.4)], 'Leave a little room around it for air.', { back: 1, use: ['elec'] }),
  upper: T('Wall cabinet', 'wall', [36, 30, 12], () => [plate(36, 30, 'cabinet', 12), b('black', -.15, .15, -15, 15, 12, 12.1), b('metal', -2, -1.4, -13, -9, 12, 12.6), b('metal', 1.4, 2, -13, -9, 12, 12.6)], 'The bottom sits 54" up, which leaves 18" above the counter.', { y: 69 }),
  island: T('Island', 'floor', [60, 36, 34], () => [b('cabinet', -28, 28, 4, 34.5, -14, 12), b('black', -27, 27, 0, 4, -13, 11), b('counter', -30, 30, 34.5, 36, -17, 17)], 'Leave about 42" to walk around it.'),
  bed: T('Bed', 'floor', [62, 42, 82], () => [b('plank', -31, 31, 0, 42, -41, -39), b('plank', -30, 30, 6, 12, -39, 41), b('linen', -29, 29, 12, 22, -39, 40), b('sofa', -29.5, 29.5, 15, 23, -14, 40.4), b('white', -25, -3, 22, 27, -37, -22), b('white', 3, 25, 22, 27, -37, -22)], 'A room with a bed needs a window big enough to climb out of.', { back: 1 }),
  sofa: T('Sofa', 'floor', [78, 32, 36], () => [b('sofa', -39, 39, 4, 17, -18, 18), b('sofa', -39, 39, 17, 32, -18, -9), b('sofa', -39, -32, 17, 24, -9, 18), b('sofa', 32, 39, 17, 24, -9, 18), b('linen', -31, -.5, 17, 20, -9, 17), b('linen', .5, 31, 17, 20, -9, 17)], 'Leave about 3 ft for walking past.', { back: 1 }),
  table: T('Table and chairs', 'floor', [54, 34, 76], () => [b('plank', -24, 24, 28, 30, -20, 20), ...legs('plank', 21, 17, 28), ...chair('plank', -11, 28, 1), ...chair('plank', 11, 28, 1), ...chair('plank', -11, -28, -1), ...chair('plank', 11, -28, -1)], 'Leave room to pull the chairs out.'),
  desk: T('Desk', 'floor', [48, 46, 26], () => [b('plank', -24, 24, 28, 30, -13, 13), ...legs('metal', 22, 11, 28), b('black', -11, 11, 33, 46, -7, -6), b('metal', -1, 1, 30, 34, -7, -5)], 'Put an outlet nearby.', { back: 1 }),
  tv: T('TV stand', 'floor', [58, 54, 16], () => [b('plank', -29, 29, 0, 20, -8, 8), b('black', -26, 26, 23, 53, -4, -2), b('black', -6, 6, 20, 23, -5, 0)], 'Put an outlet behind it.', { back: 1 }),
  shelf: T('Bookcase', 'floor', [36, 72, 12], () => [b('plank', -18, -17, 0, 72, -6, 6), b('plank', 17, 18, 0, 72, -6, 6), b('plank', -17, 17, 0, 72, -6, -5.4), ...range(0, 70, 14).map(y => b('plank', -17, 17, y, y + 1, -6, 6)), b('red', -15, -6, 15, 24, -4, 4), b('blue', -4, 6, 29, 38, -4, 4), b('sofa', 0, 13, 43, 52, -4, 4)], 'Screw tall furniture to a stud so it cannot tip.', { back: 1 }),
  fence: T('Fence', 'ground', [48, 40, 4], () => [...range(-22, 22, 5.5).map(x => b('trim', x - 1.6, x + 1.6, 2, 40, 0, 1)), b('trim', -24, 24, 10, 13, -1.5, 0), b('trim', -24, 24, 30, 33, -1.5, 0)], 'Call 811 before you dig post holes.', { snap: 24 }),
}, {
  stairs: T('Stairs', 'stairs', [46, 126, 190], stair(18, 126, 192, ['concrete', 'steel'], 'metal'), '18 equal steps of 7", with 11" treads. They need 16 ft of floor. The opening above is cut for you.', { cells: 4 }),
  column: T('Steel column', 'floor', [9, 114, 9], () => [b('steel', -4, 4, 0, 114, -4, -3.4), b('steel', -4, 4, 0, 114, 3.4, 4), b('steel', -.25, .25, 0, 114, -3.4, 3.4), b('metal', -4.5, 4.5, 0, 1, -4.5, 4.5)], 'Carries floors and roofs where there are no walls. It snaps to the grid.', { snap: 48 }),
  ...shared,
  toilet: T('Accessible toilet', 'floor', [18, 36, 28], () => [b('white', -7, 7, 8, 16.5, -14, 6), b('white', -7.5, 7.5, 16.5, 18, -9, 13), r('metal', [0, 18, -12], [0, 36, -12], .8), r('metal', [-3, 30, -12], [3, 30, -12], 1.1)], 'The seat is 18" high. Put a grab bar on the wall beside it or behind it.', { back: 1, use: ['water', 'drain'] }),
  wsink: T('Wall sink', 'floor', [22, 42, 20], () => [b('white', -11, 11, 28, 34, -10, 10), b('duct', -8, 8, 33.9, 34.1, -5, 7), r('metal', [0, 28, -4], [0, 16, -4], .9), r('metal', [0, 16, -4], [0, 16, -10], .9), ...tap(34, -7)], 'The rim is 34" high, with open space below for a wheelchair.', { back: 1, use: ['water', 'hot', 'drain'] }),
  bar: T('Grab bar', 'wall', [36, 3, 3], () => [r('metal', [-17, 0, 2.2], [17, 0, 2.2], .7), r('metal', [-17, 0, 0], [-17, 0, 2.2], .7), r('metal', [17, 0, 0], [17, 0, 2.2], .7)], 'Mounts 34½" up. It must hold 250 lb, so it needs solid blocking in the wall.', { y: 34.5, thin: 1 }),
  fountain: T('Water fountain', 'floor', [18, 42, 19], () => [b('duct', -9, 9, 27, 36, -9.5, 9), b('metal', -7, 7, 36, 36.3, -6, 8), r('metal', [-4, 36, 6], [-4, 39, 4], .5), b('duct', -9, 9, 36, 42, -9.5, -8)], 'Needs cold water, a drain and power.', { back: 1, use: ['water', 'drain', 'elec'] }),
  light: T('Light panel', 'ceil', [47.5, 3, 23.5], () => [b('duct', -23.7, 23.7, 0, 3, -11.7, 11.7), b('glow', -22.5, 22.5, -.5, 0, -10.5, 10.5)], 'Fits the ceiling grid. It hangs from its own wires.', { use: ['elec'], snap: 24 }),
  exitS: T('Exit sign', 'wall', [13, 8, 2], () => [plate(13, 8, 'white', 1.6), b('exitR', -5.4, 5.4, -2.6, 2.6, 1.6, 1.9)], 'Goes above or beside every exit door. A battery keeps it lit.', { y: 92, thin: 1, use: ['elec'] }),
  rtu: T('Rooftop unit', 'roof', [84, 50, 58], () => [b('metal', -40, 40, 0, 10, -27, 27), b('duct', -42, 42, 10, 46, -29, 29), ...range(14, 40, 5).map(y => b('black', 20, 42.3, y, y + 2, -26, 26)), r('black', [22, 46, 0], [22, 50, 0], 14, 24)], 'Heats and cools the whole building from the roof. It sits on a curb.', { src: 'air', use: ['elec'] }),
  vent: T('Diffuser', 'ceil', [23.5, 3, 23.5], () => [b('white', -11.7, 11.7, -.5, .5, -11.7, 11.7), b('duct', -8, 8, -1, -.5, -8, 8), b('white', -4, 4, -1.5, -1, -4, 4)], 'Spreads air along the ceiling. Put one in every room.', { use: ['air'], snap: 24, off: 12 }),
  riser: T('Sprinkler riser', 'floor', [12, 100, 12], () => [r('red', [0, 0, 0], [0, 100, 0], 2.4, 16), r('red', [-6, 40, 0], [6, 40, 0], 1.6), r('black', [0, 40, 3], [0, 40, 5], 4, 20), r('duct', [0, 56, 2], [0, 56, 4], 2.4, 20)], 'The main pipe and valve that feed every sprinkler.', { back: 1, src: 'fire' }),
  head: T('Sprinkler', 'ceil', [5, 4, 5], () => [r('white', [0, -.4, 0], [0, 0, 0], 2.4, 20), r('copper', [0, -2.6, 0], [0, 0, 0], .6), r('copper', [0, -3, 0], [0, -2.6, 0], 1.6, 16)], 'Place them no more than 15 ft apart and 7½ ft from a wall.', { use: ['fire'] }),
  pull: T('Pull station', 'wall', [5, 6, 2], () => [plate(5, 6, 'red', 1.6), b('white', -1.8, 1.8, -.6, .6, 1.6, 2.1)], 'Mounts 45" up, within 5 ft of an exit door.', { y: 45, thin: 1, use: ['elec'] }),
  strobe: T('Horn and strobe', 'wall', [5, 6, 2.4], () => [plate(5, 6, 'red', 1.6), b('white', -1.6, 1.6, .4, 2.2, 1.6, 2.4)], 'Mounts 86" up. It warns people who cannot hear as well as those who can.', { y: 86, thin: 1, use: ['elec'] }),
  ext: T('Extinguisher', 'wall', [7, 20, 6.5], () => [r('red', [0, -9, 3.4], [0, 6, 3.4], 2.8, 16), r('black', [0, 6, 3.4], [0, 9, 3.4], 1.1), b('black', -1, 3, 8, 9.6, 2.6, 4.2)], 'Keep it in plain sight, within 75 ft of anyone.', { y: 36, thin: 1 }),
  recep: T('Front desk', 'floor', [84, 42, 34], () => [b('plank', -42, 6, 0, 41, 8, 14), b('counter', -42, 6, 41, 42, 6, 17), b('plank', 6, 42, 0, 33, 8, 14), b('counter', 6, 42, 33, 34, -6, 17), b('plank', -42, 42, 28, 30, -14, 8), b('black', -26, -8, 33, 45, -4, -3), b('metal', -18, -16, 30, 34, -4, -2)], 'Part of the counter is 34" high, so it works from a wheelchair.'),
  desk: T('Office desk', 'floor', [60, 46, 56], () => [b('counter', -30, 30, 28, 30, -28, 2), ...legs('metal', 28, 0, 0), b('metal', -29, -28, 0, 28, -27, 1), b('metal', 28, 29, 0, 28, -27, 1), b('black', -11, 11, 33, 46, -21, -20), b('metal', -1, 1, 30, 34, -21, -19), ...chair('fabric', 0, 16, 1)], 'Put an outlet nearby.', { back: 1 }),
  meet: T('Meeting table', 'floor', [96, 34, 84], () => [b('plank', -46, 46, 28, 30, -22, 22), b('metal', -30, -26, 0, 28, -12, 12), b('metal', 26, 30, 0, 28, -12, 12), ...[-30, 0, 30].flatMap(x => [...chair('fabric', x, 31, 1), ...chair('fabric', x, -31, -1)])], 'Leave 3 ft behind the chairs.'),
  shelf: T('Store shelf', 'floor', [48, 72, 20], () => [b('duct', -24, 24, 0, 72, -10, -9), ...[4, 20, 36, 52].flatMap((y, i) => [b('white', -24, 24, y, y + 1, -9, 9), b(['red', 'blue', 'pWarm', 'pSage'][i], -21, -4, y + 1, y + 11, -7, 6), b(['pBlue', 'orange', 'pClay', 'sideGreen'][i], 0, 20, y + 1, y + 9, -7, 6)])], 'Keep the top at least 18" below the sprinklers.', { back: 1 }),
  check: T('Checkout', 'floor', [66, 48, 28], () => [b('sideBlue', -33, 33, 0, 34, -12, 12), b('counter', -33, 33, 34, 36, -14, 14), b('black', 8, 20, 38, 47, -2, 0), b('metal', 13, 15, 36, 39, -2, 0)], 'Needs power and data.'),
  bench: T('Waiting chairs', 'floor', [54, 34, 20], () => [...chair('carpetC', -18, 0, -1), ...chair('carpetC', 0, 0, -1), ...chair('carpetC', 18, 0, -1)], 'Leave an open spot beside them for a wheelchair.', { back: 1 }),
  ramp: T('Ramp', 'ground', [48, 40, 72], () => { const s = new THREE.Shape(); s.moveTo(-36 * I, 0); s.lineTo(36 * I, 0); s.lineTo(36 * I, 6 * I); const g = new THREE.ExtrudeGeometry(s, { depth: 46 * I, bevelEnabled: false }); g.translate(0, 0, -23 * I); g.rotateY(Math.PI / 2); return [['concrete', g], ...[-23, 23].flatMap(x => [r('metal', [x, 40, -35], [x, 34, 35], .8), r('metal', [x, 5, -35], [x, 40, -35], .7), r('metal', [x, 0, 35], [x, 34, 35], .7)])]; }, 'Climbs 6" over 6 ft, a 1:12 slope. Point it at an outside door.', { hug: 1, flat: 1 }),
}];

/* ---------- roofs ---------- */
const R = (n, tip, x) => ({ n, tip, ...x });
export const roofs = [{
  gx: R('Gable, side to side', 'Two slopes with the ridge running left to right.', { shape: 'gx' }), gz: R('Gable, front to back', 'Two slopes with the ridge running front to back.', { shape: 'gz' }), hip: R('Hip roof', 'Slopes on every side. It stands up well to wind.', { shape: 'hip' }),
  roofGray: R('Gray shingles', 'Shingles overlap, so water never meets an open seam.', { cover: 1 }), roofBrown: R('Brown shingles', 'Shingles overlap, so water never meets an open seam.', { cover: 1 }), roofMetal: R('Metal roof', 'It lasts for decades and sheds snow.', { cover: 1 }), none: R('Take roof off', 'Lets you work from above.', { shape: '' }),
}, { flat: R('Flat roof', 'Steel deck, foam board and a white welded membrane, with a low wall around the edge.', { shape: 'flat' }), none: R('Take roof off', 'Lets you work from above.', { shape: '' }) }];

/* ---------- the two modes ---------- */
// Part ids inside a category: c: floor cell, f: floor finish, k: ceiling, w: wall, x: wall finish, n: insulation, i: item, r: roof
const paints = ['n', 'x:dry', 'x:pWhite', 'x:pSage', 'x:pBlue', 'x:pWarm', 'x:pClay', 'x:tile'];
export const modes = [
  { name: 'Residential', what: 'house', H: RH, ST: 108, ceil: 96.5, cav: 102.5, walls: walls[0], fins: finishes[0], items: items[0], floors: floorsRes, roofs: roofs[0], cats: [
    ['Floors', ['c', 'i:stairs', 'f:wood', 'f:tile', 'f:carpet', 'k']], ['Walls', ['w:wall', 'w:win', 'w:big', 'w:door', 'w:open']], ['Outside skin', ['x:wrap', 'x:sideWhite', 'x:sideBlue', 'x:sideGreen', 'x:sideRed', 'x:brick', 'x:stucco']], ['Inside walls', paints], ['Roof', ['r:gx', 'r:gz', 'r:hip', 'r:roofGray', 'r:roofBrown', 'r:roofMetal', 'r:none']],
    ['Plumbing', ['i:stack', 'i:heater', 'i:toilet', 'i:vanity', 'i:shower', 'i:tub', 'i:washer']], ['Electrical', ['i:panel', 'i:outlet', 'i:switch', 'i:light', 'i:smoke']], ['Heat and air', ['i:handler', 'i:condenser', 'i:vent', 'i:ret', 'i:therm']], ['Kitchen', ['i:base', 'i:ksink', 'i:stove', 'i:fridge', 'i:upper', 'i:island']], ['Furniture', ['i:bed', 'i:sofa', 'i:table', 'i:desk', 'i:tv', 'i:shelf']], ['Outdoors', ['i:path', 'i:shrub', 'i:tree', 'i:fence']]] },
  { name: 'Commercial', what: 'building', H: CHH, ST: 126, ceil: 102, cav: 107, walls: walls[1], fins: finishes[1], items: items[1], floors: floorsCom, roofs: roofs[1], cats: [
    ['Floors', ['c', 'i:stairs', 'f:sealed', 'f:tile', 'f:carpetC', 'f:wood', 'k']], ['Walls', ['i:column', 'w:block', 'w:bwin', 'w:stud', 'w:glassw', 'w:sdoor', 'w:exit', 'w:door']], ['Outside skin', ['x:wrap', 'x:panelM', 'x:brick', 'x:stucco']], ['Inside walls', paints], ['Roof', ['r:flat', 'r:none']],
    ['Plumbing', ['i:stack', 'i:heater', 'i:toilet', 'i:wsink', 'i:bar', 'i:fountain']], ['Electrical', ['i:panel', 'i:outlet', 'i:switch', 'i:light', 'i:exitS']], ['Heat and air', ['i:rtu', 'i:vent', 'i:ret', 'i:therm']], ['Fire safety', ['i:riser', 'i:head', 'i:pull', 'i:strobe', 'i:ext']], ['Furniture', ['i:recep', 'i:desk', 'i:meet', 'i:shelf', 'i:check', 'i:bench']], ['Outdoors', ['i:ramp', 'i:path', 'i:shrub', 'i:tree']]] },
];
export function info(m, id) {
  const M = modes[m], [k, v] = id.split(':');
  if (k === 'c') return { n: 'Floor', kind: 'cell', tip: m ? 'Drag to lay out a slab. On floor 2 it becomes steel deck and concrete.' : 'Drag to lay out a slab. On floor 2 it becomes wood joists and subfloor.' };
  if (k === 'k') return { n: 'Ceiling', kind: 'under', tip: m ? 'Tiles in a hanging grid. Run ducts, pipes and wires first.' : 'Drywall ceiling. Run ducts, pipes and wires first.' };
  if (k === 'n') return { n: 'Insulation', kind: 'ins', tip: 'Fills outside walls. It has to go in before the drywall.' };
  if (k === 'f') return { n: M.floors[v][0], kind: 'fin', v, tip: 'Goes down near the end of the job, over the bare floor.' };
  if (k === 'w') return { ...M.walls[v], kind: 'edge', v }; if (k === 'x') return { ...M.fins[v], side: M.fins[v].kind, kind: 'face', v };
  if (k === 'r') return { ...M.roofs[v], kind: 'roof', v }; return { ...M.items[v], kind: 'item', v };
}
