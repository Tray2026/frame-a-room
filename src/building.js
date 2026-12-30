// The room: a 12' x 10' framed box. Front wall (z = 0) is the one the learner builds.
import * as THREE from 'three';
import { I, baseMat, box, merge, strut, sheet, sideSheet, holed } from './world.js';
export const HOLE = [-22.5, 22.5, 36.875, 84.875]; // window rough opening
const Y1 = 94.125, D = -3.5, B = -120;
// Layers: `out` or `up` is the pull-apart order, `fade` the X-ray opacity.
export const houseLayers = { frame: {}, truss: {}, roof: { fade: .13 }, osb: { out: 1, fade: .1 }, wrap: { out: 2, fade: .1 }, window: { out: 2.6, fade: .55 }, siding: { out: 3, fade: .13 }, insul: { out: -1, fade: .28 }, drywall: { out: -2, fade: .12 } };
export class Building {
  constructor(scene, cfg) {
    this.scene = scene; this.padMat = baseMat.none; this.root = new THREE.Group(); scene.add(this.root);
    this.shear = new THREE.Group(); this.shear.matrixAutoUpdate = false; this.root.add(this.shear);
    this.clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99); this.reset(cfg);
  }
  reset(cfg = this.cfg) {
    this.cfg = cfg; this.clip.set(new THREE.Vector3(0, -1, 0), 99);
    for (const g of [this.shear, this.root]) for (const c of [...g.children]) if (c !== this.shear) { g.remove(c); c.traverse(o => o.geometry?.dispose()); }
    this.L = {}; this.xray = 0; this.explode = 0;
    for (const k in this.cfg) { const front = new THREE.Group(), rest = new THREE.Group(); (k === 'frame' || k === 'osb' ? this.shear : this.root).add(front, rest); this.L[k] = { front, rest, mats: {} }; }
    this.setShear(0);
  }
  mat(layer, name) { const m = this.L[layer].mats; if (!m[name]) { m[name] = baseMat[name].clone(); m[name].userData.o = m[name].opacity; if (this.cfg[layer].clip) m[name].clippingPlanes = [this.clip]; } return m[name]; }
  setShear(k) { this.shear.matrix.set(1, k, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1); this.shear.matrixWorldNeedsUpdate = true; }
  setXray(v) {
    this.xray = v;
    for (const k in this.cfg) if (this.cfg[k].fade) for (const m of Object.values(this.L[k].mats)) { const o = m.userData.o; m.opacity = o + (Math.min(o, this.cfg[k].fade) - o) * v; const t = m.opacity < .99; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } m.depthWrite = !t; }
    for (const k in this.cfg) if (this.cfg[k].fade) for (const g of [this.L[k].front, this.L[k].rest]) for (const m of g.children) m.castShadow = v < .5;
  }
  setExplode(v) { this.explode = v; for (const k in this.cfg) { const c = this.cfg[k]; this.L[k].front.position[c.up ? 'y' : 'z'] = (c.up || c.out || 0) * .34 * v; } }
  remove(part) { for (const m of this.meshes()) if (m.userData.part === part) { m.removeFromParent(); m.geometry.dispose(); } }
  add(layer, geo, mat, part, front = true) {
    const m = new THREE.Mesh(geo, this.mat(layer, mat)); m.castShadow = m.receiveShadow = true; m.userData = { part, layer };
    this.L[layer][front ? 'front' : 'rest'].add(m); return m;
  }
  meshes() { const o = []; this.root.traverse(m => m.isMesh && m.visible && o.push(m)); return o; }
}
const stud = (x, y0 = 1.5, y1 = Y1) => box(x - .75, x + .75, y0, y1, D, 0);
const zstud = (z, x0, y0 = 1.5, y1 = Y1) => box(x0, x0 + 3.5, y0, y1, z - .75, z + .75);
const rise = z => 98.9 - z * 5 / 12;
export const trussGeo = x => { const g = [], w = 1.5;
  g.push(box(x - .75, x + .75, 97.125, 100.625, B, 0), strut(x, w, 16, rise(16), -60, rise(-60), 3.5), strut(x, w, -136, rise(16), -60, rise(-60), 3.5));
  for (const [a, b] of [[-40, -30], [-40, -60], [-80, -60], [-80, -90]]) { const top = b >= -60 ? rise(b) : rise(-120 - b); g.push(strut(x, 1.4, a, 99.5, b, top - 1.5, 3.4)); } return merge(g); };
const slope = (x0, x1, t0, t1, front, a = 16.5, b = -60) => { const z = v => front ? v : -120 - v, th = t1 - t0; return strut((x0 + x1) / 2, x1 - x0, z(a), rise(a), z(b), rise(b), th, (1.75 + t0 + th / 2)); };
const gable = (x0, x1) => { const s = new THREE.Shape(); s.moveTo(4, 97); s.lineTo(-124, 97); s.lineTo(-124, 97.6); s.lineTo(-60, rise(-60) + 1.6); s.lineTo(4, 97.6); const g = new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false }); { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * I, u.getY(i) * I); } g.rotateY(-Math.PI / 2); g.scale(I, I, I); g.translate(x1 * I, 0, 0); return g.index ? g.toNonIndexed() : g; };
const windowGeo = () => { const [a, b, c, d] = HOLE, f = []; for (const [x0, x1, y0, y1] of [[a - 2, b + 2, c - 2, c + 1.5], [a - 2, b + 2, d - 1.5, d + 2], [a - 2, a + 1.5, c, d], [b - 1.5, b + 2, c, d], [a, b, 60, 62]]) f.push(box(x0, x1, y0, y1, -2, 1.7)); return merge(f); };
const laps = (x0, x1, y0, y1, hole, side) => { const o = []; for (let y = y0; y < y1; y += 7) for (const g of (side ? sideSheet(-122, 2, y, Math.min(y + 7.6, y1), ...side, null) : sheet(x0, x1, y, Math.min(y + 7.6, y1), .62, 1.3 + ((y - y0) / 7 % 2) * .12, hole))) o.push(g); return o; };
export const G = {
  plate: () => box(-72, 72, 0, 1.5, D, 0), stud, jack: s => stud(23.25 * s, 1.5, HOLE[3]),
  header: () => box(-24, 24, HOLE[3], Y1, D, 0, 24), flat: () => box(-24, 24, HOLE[3], HOLE[3] + 1.5, D, 0, 24),
  sill: () => box(-22.5, 22.5, 35.375, 36.875, D, 0), top: () => box(-72, 72, Y1, 95.625, D, 0), cap: () => box(-68.5, 68.5, 95.625, 97.125, D, 0),
  osb: () => box(-72, -24, 0, 97.125, 0, .45), truss: trussGeo, deck: () => slope(-84, -36, 0, .5, true, 16.5, -29), wrap: () => holed(-72.5, 72.5, -1, 97, .46, .56, HOLE),
  window: windowGeo, lap: () => box(-73, 73, -1, 6.6, .62, 1.3), batt: () => box(40.75, 55.25, 1.5, Y1, D + .1, -.1), dry: () => box(24, 72, .5, 96.5, D - .5, D),
};
const EX = { osb: [0, .45], wrap: [.46, .56] };
export const crew = {
  studs: b => [-40, -24.75, 24.75, 40, 56, 71.25].map(x => b.add('frame', stud(x), 'stud', Math.abs(x) < 25 ? 'king stud' : 'stud')),
  jack: b => [b.add('frame', G.jack(1), 'stud', 'jack stud')],
  cripples: b => [-21.75, -8, 8, 21.75].map(x => b.add('frame', stud(x, 1.5, 35.375), 'stud', 'cripple stud')),
  walls: b => { const o = [], a = (g, p = 'stud', m = 'stud') => o.push(b.add('frame', g, m, p, false));
    a(box(-72, 72, 0, 1.5, B, B + 3.5), 'bottom plate', 'treated'); a(box(68.5, 72, 0, 1.5, -116.5, D), 'bottom plate', 'treated'); a(box(-72, -68.5, 0, 1.5, -116.5, -80), 'bottom plate', 'treated'); a(box(-72, -68.5, 0, 1.5, -42, D), 'bottom plate', 'treated');
    a(merge([-71.25, -56, -40, -24, -8, 8, 24, 40, 56, 71.25].map(x => box(x - .75, x + .75, 1.5, Y1, B, B + 3.5))));
    a(merge([-4.25, -16, -32, -48, -64, -80, -96, -115.75].map(z => zstud(z, 68.5))));
    a(merge([-4.25, -16, -32, -39.75, -82.25, -96, -115.75].map(z => zstud(z, -72)))); a(merge([-41.25, -80.75].map(z => zstud(z, -72, 1.5, 83)).concat([-48, -64].map(z => zstud(z, -72, 90.25))))); a(box(-72, -68.5, 83, 90.25, -81.5, -40.5), 'header', 'header');
    a(box(-72, 72, Y1, 95.625, B, B + 3.5), 'top plate'); a(merge([box(68.5, 72, Y1, 95.625, -116.5, D), box(-72, -68.5, Y1, 95.625, -116.5, D)]), 'top plate'); a(merge([box(68.5, 72, 95.625, 97.125, B, 0), box(-72, -68.5, 95.625, 97.125, B, 0), box(-68.5, 68.5, 95.625, 97.125, B, B + 3.5)]), 'cap plate'); return o; },
  osb: b => [b.add('osb', holed(-23.9, 24, 0, 97.125, 0, .45, HOLE), 'osb', 'sheathing'), b.add('osb', box(24.1, 72, 0, 97.125, 0, .45), 'osb', 'sheathing'),
    b.add('osb', merge([box(-72, 72, 0, 97.125, B - .45, B)]), 'osb', 'sheathing', false), b.add('osb', merge(sideSheet(B, 0, 0, 97.125, 72, 72.45)), 'osb', 'sheathing', false), b.add('osb', merge(sideSheet(B, 0, 0, 97.125, -72.45, -72, [-80, -42, -1, 83])), 'osb', 'sheathing', false)],
  trusses: b => [-71.25, -48, -24, 24, 48, 71.25].map(x => b.add('truss', trussGeo(x), 'stud', 'truss', false)),
  roof: b => [b.add('roof', slope(-35.8, 84, 0, .5, true, 16.5, -29), 'osb', 'roof deck', false), b.add('roof', slope(-84, 84, 0, .5, true, -29.2, -60), 'osb', 'roof deck', false), b.add('roof', slope(-84, 84, 0, .5, false), 'osb', 'roof deck', false),
    b.add('roof', slope(-85, 85, .55, .95, true, 17.5, -60.3), 'shingle', 'shingles', false), b.add('roof', slope(-85, 85, .55, .95, false, 17.5, -60.3), 'shingle', 'shingles', false), b.add('roof', merge([gable(72.05, 72.5), gable(-72.5, -72.05)]), 'osb', 'gable sheathing', false)],
  wrap: b => [b.add('wrap', merge([box(-72.5, 72.5, -1, 97, B - .56, B - .46), ...sideSheet(B, .5, -1, 97, 72.46, 72.56), ...sideSheet(B, .5, -1, 97, -72.56, -72.46, [-80, -42, -2, 83])]), 'wrap', 'weather barrier', false)],
  glass: b => [b.add('window', box(HOLE[0], HOLE[1], HOLE[2], HOLE[3], -.4, 0), 'glass', 'window')],
  siding: b => { const h = [HOLE[0] - 2, HOLE[1] + 2, HOLE[2] - 2, HOLE[3] + 2]; const o = []; const ls = laps(-73, 73, 6, 96, h); for (let i = 0; i < ls.length; i += 7) o.push(b.add('siding', merge(ls.slice(i, i + 7)), 'siding', 'siding'));
    o.push(b.add('siding', merge([box(-74, 74, -1, 97, B - 1.3, B - .62), ...sideSheet(-121, 1, -1, 97, 72.62, 73.3), ...sideSheet(-121, 1, -1, 97, -73.3, -72.62, [-80, -42, -2, 83])]), 'siding', 'siding', false), b.add('siding', merge([gable(72.6, 73.3), gable(-73.3, -72.6)]), 'siding', 'siding', false));
    o.push(b.add('siding', merge([box(-74, -71.5, -1, 97, .6, 1.9), box(71.5, 74, -1, 97, .6, 1.9)]), 'trim', 'corner trim'), b.add('siding', box(-73.4, -72.4, 0, 82, -79.5, -42.5), 'door', 'door', false)); return o; },
  insul: b => { const s = [[-70.5, -56.75], [-55.25, -40.75], [-39.25, -25.5], [25.5, 39.25], [56.75, 70.5]].map(([a, c]) => b.add('insul', box(a, c, 1.5, Y1, D + .1, -.1), 'insul', 'insulation')); s.push(b.add('insul', merge([[-21, -8.75], [-7.25, 7.25], [8.75, 21]].map(([a, c]) => box(a, c, 1.5, 35.3, D + .1, -.1))), 'insul', 'insulation')); return s; },
  dry: b => [b.add('drywall', holed(-23.9, 23.9, .5, 96.5, D - .5, D, HOLE), 'drywall', 'drywall'), b.add('drywall', box(-68.5, -24, .5, 96.5, D - .5, D), 'drywall', 'drywall'), b.add('drywall', box(-68.5, 68.5, 96.6, 97.1, -116.4, D), 'drywall', 'ceiling', false), b.add('drywall', box(-68.5, 68.5, .5, 96.5, -116.5, -116), 'drywall', 'drywall', false), b.add('drywall', merge([...sideSheet(-116, -4, .5, 96.5, 68, 68.5), ...sideSheet(-116, -4, .5, 96.5, -68.5, -68, [-80, -42, 0, 83])]), 'drywall', 'drywall', false)],
};

// Puts up the house instantly, as far as a lesson needs it.
export function shell(b, { osb = 1, roof = 1, wrap, window, siding, dry } = {}) {
  b.add('frame', G.plate(), 'treated', 'bottom plate'); b.add('frame', merge([G.stud(-71.25), G.stud(-56), G.jack(-1), G.sill(), G.top(), G.cap()]), 'stud', 'wall frame'); b.add('frame', G.header(), 'header', 'header');
  for (const f of ['studs', 'jack', 'cripples', 'walls']) crew[f](b);
  if (osb) { crew.osb(b); b.add('osb', G.osb(), 'osb', 'sheathing'); }
  if (roof) { crew.trusses(b); crew.roof(b); b.add('truss', G.truss(0), 'stud', 'truss'); b.add('roof', G.deck(), 'osb', 'roof deck'); }
  if (wrap) { b.add('wrap', G.wrap(), 'wrap', 'weather barrier'); crew.wrap(b); } if (window) { b.add('window', G.window(), 'trim', 'window'); crew.glass(b); } if (siding) { b.add('siding', G.lap(), 'siding', 'siding'); crew.siding(b); }
  if (dry) { b.add('drywall', G.dry(), 'drywall', 'drywall'); crew.dry(b); b.L.frame.rest.visible = false; }
}
