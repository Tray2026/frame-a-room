// Scene, materials, geometry helpers. All building dimensions are in inches, converted to metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const I = 0.0254;
export const GROUND = -6 * I;

function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export function tex(w, h, draw) {
  const t = new THREE.CanvasTexture(canvas(w, h, draw));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const wood = (base, dark) => tex(512, 128, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.strokeStyle = dark; g.globalAlpha = .05 + R() * .16; g.lineWidth = .5 + R() * 2.5; const y = R() * h, a = R() * 5; g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / w * Math.PI * 2) * a); g.stroke(); }
  for (let i = 0; i < 3; i++) { g.globalAlpha = .35; g.fillStyle = dark; g.beginPath(); g.ellipse(R() * w, R() * h, 9, 5, 0, 0, 7); g.fill(); }
});
export const speck = (base, cols, n, s, a = .5) => tex(256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h); g.globalAlpha = a;
  for (let i = 0; i < n; i++) { g.save(); g.fillStyle = cols[i % cols.length]; g.translate(R() * w, R() * h); g.rotate(R() * 3); g.fillRect(0, 0, s * (1 + R() * 3), s * (.4 + R())); g.restore(); }
});
const maps = {
  stud: [wood('#e3bd83', '#8d5a26'), 1.2], treated: [wood('#a3a56a', '#4f5a28'), 1.2], header: [wood('#d59f5c', '#7a4517'), 1.2],
  osb: [speck('#c79a5b', ['#e0b978', '#a97a3f', '#d3a765', '#8f6430'], 1500, 9), .8],
  concrete: [speck('#aeb0ae', ['#9a9c9a', '#c1c2c0', '#8d8f8e'], 2600, 1.6), 1.2],
  grass: [speck('#76924f', ['#5f7d3e', '#8aa75f', '#6b8848', '#a09a63'], 3500, 2.5), 2],
  dirt: [speck('#a48a68', ['#917757', '#b89d79', '#84694b'], 2600, 2.4), 1.6],
  insul: [speck('#eaa0ab', ['#f6bcc4', '#d98592', '#ffd3d8'], 2200, 4), .6],
  drywall: [speck('#dcdad3', ['#e4e2dc', '#d3d1ca'], 500, 2), 1],
  siding: [wood('#5f7f93', '#3c5666'), 1.6],
  shingle: [tex(256, 256, (g, w, h) => { for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) { const v = 58 + R() * 34 | 0; g.fillStyle = `rgb(${v},${v},${v + 6})`; g.fillRect(c * 64 + (r % 2) * 32, r * 32, 63, 31); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(c * 64 + (r % 2) * 32, r * 32 + 29, 64, 3); } }), 1.1],
  wrap: [tex(512, 256, (g, w, h) => { g.fillStyle = '#f1f4f4'; g.fillRect(0, 0, w, h); g.fillStyle = '#5b93ad'; g.font = 'bold 30px sans-serif'; g.fillText('WEATHER BARRIER', 24, 80); g.fillText('WEATHER BARRIER', 220, 205); }), 1.3],
  plastic: [speck('#bcd3dc', ['#d9e8ee', '#a9c4cf'], 300, 8), 1], gravel: [speck('#8f9296', ['#a9acb0', '#74777b', '#c0c2c4', '#5f6266'], 2600, 5, .8), .7], topsoil: [speck('#4d3a28', ['#3c2c1e', '#5f4a35', '#6b7a3d'], 2200, 4), .8], wet: [speck('#83888a', ['#7b8082', '#8b9092'], 1500, 2), 1.4],
  poly: [speck('#2f6f9a', ['#3a7da9', '#285f86'], 300, 9), 1], rust: [speck('#8f5236', ['#a5623f', '#6f3d27'], 900, 3), .3], ink: [speck('#1b2733', ['#1b2733'], 1, 1), 1], yellow: [speck('#f2c230', ['#e8b722'], 60, 3), 1],
  brick: [speck('#a2523c', ['#8f4533', '#b3624a', '#96503d'], 1200, 4), .5], plank: [wood('#b98350', '#6d3f1b'), 1.4],
  trim: [speck('#f4f3ee', ['#efeee8'], 10, 2), 1], door: [speck('#c8472f', ['#bb4029'], 10, 2), 1],
};
export const baseMat = {};
for (const k in maps) { const [t, s] = maps[k]; t.repeat.set(1 / s, 1 / s * (k === 'stud' || k === 'treated' || k === 'header' || k === 'siding' || k === 'plank' ? 4 : 1)); baseMat[k] = new THREE.MeshStandardMaterial({ map: t, roughness: .88, shadowSide: THREE.DoubleSide }); }
baseMat.glass = new THREE.MeshStandardMaterial({ color: '#9fc6d8', roughness: .08, metalness: .1, transparent: true, opacity: .38 });
for (const [k, c, r = .8, m = 0] of [['pvc', '#f3f4f1', .5], ['copper', '#c0713d', .35, .6], ['red', '#c9362c', .6], ['blue', '#2c6fc0', .6], ['black', '#25282b', .6], ['duct', '#b4bbc0', .4, .55], ['romex', '#e9c531', .6], ['white', '#f7f7f4', .6], ['bluebox', '#2e6db4', .6], ['primer', '#eef0ee', .95], ['paint', '#4f8f8b', .7], ['wetpaint', '#467f7c', .3], ['tape', '#d9d2bf', .95], ['mud', '#f4f2ec', .95], ['foam', '#efd58a', .95], ['canvas', '#cfc3a4', 1], ['felt', '#3b4044', 1], ['mortar', '#b9b4a9', 1], ['mastic', '#8d9298', .9], ['tile', '#c9d6d8', .25], ['cabinet', '#39536b', .6], ['counter', '#e4e0d8', .3], ['fabric', '#26282a', 1], ['stain', '#b08d55', 1], ['orange', '#ff6a13', .7]])
  baseMat[k] = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, shadowSide: THREE.DoubleSide });
baseMat.water = new THREE.MeshStandardMaterial({ color: '#6fa3bd', roughness: .05, metalness: .3, transparent: true, opacity: .75 }); baseMat.pit = new THREE.MeshBasicMaterial({ color: '#0d0b09' }); baseMat.none = new THREE.MeshBasicMaterial({ visible: false });
baseMat.steel = new THREE.MeshStandardMaterial({ color: '#8c4636', roughness: .7, metalness: .15 }); baseMat.cmu = new THREE.MeshStandardMaterial({ color: '#8b8e8b', roughness: .95, shadowSide: THREE.DoubleSide }); baseMat.alum = new THREE.MeshStandardMaterial({ color: '#4a4f54', roughness: .4, metalness: .4 });
baseMat.metal = new THREE.MeshStandardMaterial({ color: '#70757a', roughness: .5, metalness: .5 });

// World-scaled UVs, grain running along the longest side.
function uv(geo) {
  geo.computeBoundingBox(); const s = geo.boundingBox.getSize(new THREE.Vector3()), p = geo.attributes.position, n = geo.attributes.normal, u = geo.attributes.uv;
  const o = (p.getX(0) * 3.7 + p.getZ(0) * 2.3) % 1;
  for (let i = 0; i < p.count; i++) {
    const a = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))], k = a.indexOf(Math.max(...a)), ax = [0, 1, 2].filter(j => j !== k);
    const d = [s.x, s.y, s.z]; if (d[ax[1]] > d[ax[0]] * 1.2 || (ax[0] === 1)) ax.reverse();
    u.setXY(i, p.getComponent(i, ax[0]) + o, p.getComponent(i, ax[1]) + o);
  }
  return geo;
}
export function box(x0, x1, y0, y1, z0, z1, seg = 1) { const g = new THREE.BoxGeometry((x1 - x0) * I, (y1 - y0) * I, (z1 - z0) * I, seg); g.translate((x0 + x1) / 2 * I, (y0 + y1) / 2 * I, (z0 + z1) / 2 * I); return uv(g); }
export const merge = gs => mergeGeometries(gs, false);
// Board between two points in the YZ plane at x.
export function strut(x, w, z0, y0, z1, y1, h, t = 0) {
  const L = Math.hypot(z1 - z0, y1 - y0), g = uv(new THREE.BoxGeometry(w * I, h * I, L * I)); g.translate(0, t * I, 0);
  g.rotateX(-Math.atan((y1 - y0) / (z1 - z0))); g.translate(x * I, (y0 + y1) / 2 * I, (z0 + z1) / 2 * I); return g;
}
// Sheet covering x0..x1,y0..y1 minus a rectangular hole.
export function sheet(x0, x1, y0, y1, z0, z1, h) {
  if (!h || h[0] >= x1 || h[1] <= x0 || h[2] >= y1 || h[3] <= y0) return [box(x0, x1, y0, y1, z0, z1)];
  const a = Math.max(x0, h[0]), b = Math.min(x1, h[1]), c = Math.max(y0, h[2]), d = Math.min(y1, h[3]), o = [];
  if (a > x0) o.push(box(x0, a, y0, y1, z0, z1)); if (b < x1) o.push(box(b, x1, y0, y1, z0, z1));
  if (c > y0) o.push(box(a, b, y0, c, z0, z1)); if (d < y1) o.push(box(a, b, d, y1, z0, z1)); return o;
}
// One-piece sheet with a real cut-out (no seams), for housewrap, drywall and the like.
export function holed(x0, x1, y0, y1, z0, z1, h) {
  const s = new THREE.Shape(), r = (o, a, b, c, d) => { o.moveTo(a * I, c * I); o.lineTo(b * I, c * I); o.lineTo(b * I, d * I); o.lineTo(a * I, d * I); o.closePath(); }; r(s, x0, x1, y0, y1);
  const p = new THREE.Path(); r(p, h[0], h[1], Math.max(y0 + .01, h[2]), h[3]); s.holes.push(p);
  const g = new THREE.ExtrudeGeometry(s, { depth: (z1 - z0) * I, bevelEnabled: false }); g.translate(0, 0, z0 * I); return g;
}
// Same sheet turned onto a side wall: length runs along z.
export function sideSheet(z0, z1, y0, y1, x0, x1, h) { return sheet(z0, z1, y0, y1, 0, 1, h).map(g => { g.computeBoundingBox(); const b = g.boundingBox, q = v => v / I; return box(x0, x1, q(b.min.y), q(b.max.y), q(b.min.x), q(b.max.x)); }); }

export function buildSite(scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 12), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, map: tex(8, 256, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#4d8fc4'); l.addColorStop(.42, '#a9cfe4'); l.addColorStop(.5, '#e9e6d6'); l.addColorStop(1, '#cfc9ae'); g.fillStyle = l; g.fillRect(0, 0, w, h); }) }));
  const wild = [], skyTex = c => tex(8, 256, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, c[0]); l.addColorStop(.42, c[1]); l.addColorStop(.5, c[2]); l.addColorStop(1, c[2]); g.fillStyle = l; g.fillRect(0, 0, w, h); });
  scene.add(sky); scene.fog = new THREE.Fog('#dcdfd4', 25, 85);
  const flat = (r, m, y, s) => { const g = new THREE.CircleGeometry(r, 40); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, p.getX(i), p.getZ(i)); const o = new THREE.Mesh(g, m); o.position.y = y; o.receiveShadow = true; scene.add(o); return o; };
  wild.push(flat(88, baseMat.grass, GROUND - .02), flat(6.2, baseMat.dirt, GROUND));
  const slab = new THREE.Mesh(box(-74, 74, -8, 0, -122, 2), baseMat.concrete); slab.receiveShadow = true; scene.add(slab);
  const add = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  // lumber stack, fence and trees
  const st = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) st.push(box(-190, -94, -4.4 + r * 1.6, -2.9 + r * 1.6, 20 + c * 5.6, 25.4 + c * 5.6)); for (const x of [-180, -104]) st.push(box(x, x + 3.5, -6, -4.5, 20, 60)); const stack = add(merge(st), baseMat.stud);
  const sh = []; for (let r = 0; r < 9; r++) sh.push(box(136, 184, -4 + r * .5, -3.55 + r * .5, -40, 56)); add(merge(sh), baseMat.osb).userData.keep = true;
  const f = []; for (let i = -9; i < 9; i++) { f.push(box(i * 60, i * 60 + 4, -6, 44, -500, -496)); for (const y of [12, 32]) f.push(box(i * 60, i * 60 + 60, y, y + 5, -496, -495)); } wild.push(add(merge(f), baseMat.trim));
  const tr = [], le = [];
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28 + R() * .15, d = 19 + R() * 16, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 2.2 + R() * 2.4; const t = new THREE.CylinderGeometry(.14, .22, h, 6); t.translate(x, h / 2 + GROUND, z); tr.push(t); for (let k = 0; k < 3; k++) { const b = new THREE.IcosahedronGeometry(1.1 + R() * .8, 1); b.translate(x + R() * 1.4 - .7, h + .4 + k * .75, z + R() * 1.4 - .7); le.push(b); } }
  for (const o of [add(merge(tr), new THREE.MeshStandardMaterial({ color: '#6d5540', roughness: 1 })), add(merge(le), new THREE.MeshStandardMaterial({ color: '#5c7f45', roughness: 1, flatShading: true }))]) { o.castShadow = false; wild.push(o); }
  const hemi = new THREE.HemisphereLight('#dcecf8', '#8f8468', 1.9), day = sky.material.map; scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1d6', 2.6); sun.position.set(5, 9, 7); sun.target.position.set(0, 1, -1.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -5, near: 1, far: 24 }); scene.add(sun, sun.target);
  // Swap sky, fog and light for a build mode place. No argument puts the lesson site back.
  const mood = p => { if (sky.material.map !== day) sky.material.map.dispose(); sky.material.map = p ? skyTex(p.sky) : day; const [c, a, b] = p ? p.fog : ['#dcdfd4', 25, 85], h = p ? p.hemi : ['#dcecf8', '#8f8468', 1.9], s = p ? p.sun : ['#fff1d6', 2.6]; scene.fog.color.set(c); scene.fog.near = a; scene.fog.far = b; hemi.color.set(h[0]); hemi.groundColor.set(h[1]); hemi.intensity = h[2]; sun.color.set(s[0]); sun.intensity = s[1]; for (const o of wild) o.visible = !p; };
  return { slab, stack, sun, mood };
}
export function label(text, w = .5, h = .115, bg = '#fffdf6', fg = '#15181b') {
  const c = canvas(512, Math.round(512 * h / w), (g, W, H) => { g.fillStyle = bg; g.beginPath(); g.roundRect(2, 2, W - 4, H - 4, 22); g.fill(); g.fillStyle = fg; let s = H * .56; do g.font = `700 ${s}px system-ui,Roboto,sans-serif`; while (g.measureText(text).width > W - 36 && --s); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + 2); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false }));
}
