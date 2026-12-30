import * as THREE from 'three';
import { XRHandModelFactory } from 'three/addons/webxr/XRHandModelFactory.js';
import { I, GROUND, baseMat, box, buildSite, label } from './world.js';
import { Building, G } from './building.js';
import * as gfx from './gfx.js';
import { createBuild } from './build.js';
import { lessons, groups, tracks } from './lessons.js';
import { jobsite, moods, indoorWindows } from './jobsite.js';
import { thin } from './nature.js';
import * as sound from './audio.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .86;
renderer.localClippingEnabled = true; renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(.6);
$('app').append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(65, 1, .03, 200), rig = new THREE.Group();
rig.add(camera); scene.add(rig); const site = buildSite(scene), props = scene.children.filter(o => o.userData.keep);
gfx.dressAll(baseMat); gfx.start(renderer, scene);
let lesson = lessons[0], steps = lesson.steps;
// Residential lessons happen in a neighborhood, commercial lessons downtown.
let job = null, jobT = -1; function setJob(t) { if (t === jobT) return; jobT = t; job = jobsite(t); sound.setTheme(t); if (!job.g.parent) { scene.add(job.g); job.g.userData.outside = true; job.win = indoorWindows(t); scene.add(job.win.g); } site.settle(moods[t], job.g, t); if (job.field) job.field.visible = gfx.quality.high; }
gfx.onQuality.push(h => { if (job?.field) job.field.visible = h; });
const wins = () => [jobsite.made[0], jobsite.made[1]].filter(Boolean).map(j => j.win);
const indoors = () => lesson.home === 'back' && !lesson.open;
const open = (x, z) => !job.solid.some(b => x > b.x0 - .3 && x < b.x1 + .3 && z > b.z0 - .3 && z < b.z1 + .3);
const B = new Building(scene, lesson.layers), dirty = () => (renderer.shadowMap.needsUpdate = true);

/* ---------- small utilities ---------- */
let now = 0; const tweens = new Set();
const ease = k => k * k * (3 - 2 * k);
function tween(dur, fn, done, delay = 0) { const t = { t0: null, dur, fn, done, delay }; tweens.add(t); return t; }
function runTweens(dt) { for (const t of [...tweens]) { if (t.t0 === null) t.t0 = now + t.delay; if (now < t.t0) continue; const k = Math.min(1, (now - t.t0) / t.dur); t.fn(k); if (k >= 1) { tweens.delete(t); t.done?.(); } } }
const wait = (s, f) => tween(.001, () => {}, f, s);
const audio = sound.wake, snd = sound.snd;

/* ---------- stations: table + sign + floor pad, one outside and one inside ---------- */
const ui = new THREE.Group(); scene.add(ui);
const stations = { out: { pos: V(0, GROUND, 2.95), yaw: 0 }, in: { pos: V(0, 0, -2.25), yaw: Math.PI }, back: { pos: V(0, 0, -.5), yaw: 0 } };
const side = () => cur().side || lesson.home || 'out';
// Viewing height. Sitting lifts the learner to standing eye level; `adj` is the fine tuning.
const H = { mode: 'standing', adj: 0, off: 0 }; try { Object.assign(H, JSON.parse(localStorage.getItem('frame-a-room-height') || '{}')); H.off = 0; } catch {}
function setHeight(mode, adj = H.adj) { H.mode = mode; H.adj = THREE.MathUtils.clamp(adj, -.5, .8); H.off = inXR() ? (mode === 'sitting' ? THREE.MathUtils.clamp(1.62 - camera.position.y, 0, 1.2) : 0) + H.adj : 0; try { localStorage.setItem('frame-a-room-height', JSON.stringify({ mode: H.mode, adj: H.adj })); } catch {} }
const signs = [], pads = [];
class Sign {
  constructor() { this.c = document.createElement('canvas'); this.c.width = 1024; this.c.height = 860; this.g = this.c.getContext('2d'); this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 8;
    this.m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1 * 860 / 1024), new THREE.MeshBasicMaterial({ map: this.t, transparent: true, fog: false, toneMapped: false })); this.m.userData.sign = this; this.btns = []; }
  draw(p) {
    if (p.wide) p = { ...p, grid: 4 };
    const g = this.g, W = 1024, H = 860, F = 'system-ui,Roboto,"Segoe UI",sans-serif'; g.clearRect(0, 0, W, H);
    g.fillStyle = '#fffdf6'; g.beginPath(); g.roundRect(0, 0, W, H, 40); g.fill(); g.save(); g.clip();
    g.fillStyle = '#ff6a13'; g.fillRect(0, 0, W, 104); g.fillStyle = '#15181b'; g.fillRect(0, 104, W * p.progress, 12); g.restore();
    g.textBaseline = 'middle'; g.fillStyle = '#15181b'; const tw = W - 44 - (p.info ? 520 : p.pill ? 400 : 260); let ts = 56; do g.font = `800 ${ts}px ${F}`; while (g.measureText(p.title).width > tw && --ts > 30); g.fillText(p.title, 44, 55); g.font = `700 34px ${F}`; g.textAlign = 'right'; g.fillText(p.count, W - (p.info ? 386 : p.pill ? 250 : 44), 56); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const kick = p.kicker ? 54 : 0; let y = 180; const text = (s, size, col, w = 500) => { g.font = `${w} ${size}px ${F}`; g.fillStyle = col; let l = ''; for (const wd of s.split(' ')) { if (g.measureText(l + wd).width > W - 88) { g.fillText(l, 44, y); y += size * 1.32; l = ''; } l += wd + ' '; } if (l) { g.fillText(l, 44, y); y += size * 1.32; } };
    let fs = 58; const lines = (t, w) => { g.font = `${w} ${fs}px ${F}`; let n = 1, l = ''; for (const wd of t.split(' ')) { if (g.measureText(l + wd).width > W - 88) { n++; l = ''; } l += wd + ' '; } return n; }; while (fs > 36 && (lines(p.body, 500) + (p.note ? lines(p.note, 700) : 0)) * fs * 1.32 + (p.note ? 20 : 0) > (p.grid ? 690 - Math.ceil(p.buttons.length / p.grid) * 112 : 560) - kick) fs -= 2; if (kick) { g.font = `700 34px ${F}`; g.fillStyle = '#a63c00'; g.fillText(p.kicker, 44, 168); } y = 138 + kick + fs;
    text(p.body, fs, '#15181b'); if (p.note) { y += 20; text(p.note, fs, p.good ? '#17653a' : '#b32812', 700); } this.over = y - fs * 1.32 > (p.buttons.length ? 824 - (p.grid ? Math.ceil(p.buttons.length / p.grid) * 112 - 20 : 96) : 850);
    this.btns = []; if (p.pill) { g.fillStyle = hoverBtn === 'menu' ? '#fff' : '#15181b'; g.beginPath(); g.roundRect(W - 226, 20, 190, 64, 18); g.fill(); g.fillStyle = hoverBtn === 'menu' ? '#15181b' : '#fff'; g.font = `700 34px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.pill === true ? 'Lessons' : p.pill, W - 131, 54); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; this.btns.push({ id: 'menu', x: W - 226, y: 20, w: 190, h: 64 }); }
    if (p.info) { const h = hoverBtn === 'info'; g.fillStyle = h ? '#fff' : '#15181b'; g.beginPath(); g.roundRect(W - 362, 20, 120, 64, 18); g.fill(); g.fillStyle = h ? '#15181b' : '#fff'; g.font = `700 34px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Info', W - 302, 54); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; this.btns.push({ id: 'info', x: W - 362, y: 20, w: 120, h: 64 }); }
    const cols = p.grid || 0, n = cols || p.buttons.length, bh = cols ? 92 : 96, y0 = H - 36 - bh, rows = cols ? Math.ceil(p.buttons.length / cols) : 1;
    p.buttons.forEach((b, i) => { const w = (W - 88 - (n - 1) * 20) / n, x = 44 + (cols ? i % cols : i) * (w + 20), by = cols ? y0 - (rows - 1 - Math.floor(i / cols)) * (bh + 20) : y0; g.fillStyle = b.alt ? '#dfe3e2' : '#15181b'; if (hoverBtn === b.id) g.fillStyle = b.alt ? '#c3cbca' : '#d9540a'; g.beginPath(); g.roundRect(x, by, w, bh, 22); g.fill(); g.fillStyle = b.alt ? '#15181b' : '#fff'; let s = 40; do g.font = `700 ${s}px ${F}`; while (g.measureText(b.label).width > w - 24 && --s); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b.label, x + w / 2, by + bh / 2 + 2); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; this.btns.push({ ...b, x, y: by, w, h: bh }); });
    this.t.needsUpdate = true;
  }
  hit(u) { const x = u.x * 1024, y = (1 - u.y) * 860; return this.btns.find(b => x > b.x - 8 && x < b.x + b.w + 8 && y > b.y - 14 && y < b.y + b.h + 14); }
  world(id) { const b = this.btns.find(b => b.id === id); return b && this.m.localToWorld(V(((b.x + b.w / 2) / 1024 - .5) * 1.1, (.5 - (b.y + b.h / 2) / 860) * 1.1 * 860 / 1024, 0)); }
}
let hoverBtn = null;
for (const k of ['out', 'in', 'back']) {
  const s = stations[k], g = s.g = new THREE.Group(); g.position.copy(s.pos); g.rotation.y = s.yaw; ui.add(g);
  s.table = new THREE.Group(); g.add(s.table); const legs = [[-.6, -.15], [.6, -.15], [-.6, .15], [.6, .15]];
  const top = new THREE.Mesh(box(-28, 28, 28.5, 29.4, -8, 8), baseMat.osb); top.castShadow = top.receiveShadow = true; s.table.add(top);
  for (const [x, z] of legs) { const l = new THREE.Mesh(box(x / I - .75, x / I + .75, 0, 28.5, z / I - .75, z / I + .75), baseMat.stud); l.castShadow = true; s.table.add(l); }
  s.sign = new Sign(); g.add(s.sign.m); signs.push(s.sign); s.sign.m.renderOrder = 8;
  if (k === 'out') s.sign.m.position.set(1.28, 1.5, -1.62); else { s.sign.m.position.set(.92, 1.5, -1.08); s.sign.m.scale.setScalar(.8); }
  s.sign.m.rotation.y = -Math.atan2(s.sign.m.position.x, -s.sign.m.position.z);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.3, .38, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff6a13', transparent: true, opacity: .8 })); ring.position.y = .012; const disc = new THREE.Mesh(new THREE.CircleGeometry(.4, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff6a13', transparent: true, opacity: .15 })); disc.position.y = .01; disc.userData.pad = k; g.add(ring, disc); pads.push(disc);
}
const floatSign = new Sign(); floatSign.m.scale.setScalar(.8); floatSign.m.renderOrder = 8; floatSign.m.visible = false; ui.add(floatSign.m); signs.push(floatSign);
const sheetBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .92), new THREE.MeshBasicMaterial({ fog: false, toneMapped: false })); sheetBoard.position.set(-1.25, 1.78, 1.0); sheetBoard.lookAt(0, 1.6, 2.95); sheetBoard.visible = false; ui.add(sheetBoard);
const inXR = () => renderer.xr.isPresenting;

const lamp = new THREE.PointLight('#fff3df', 0, 6, 1.4); lamp.position.set(0, 2.1, -1.9); scene.add(lamp);
/* ---------- movement ---------- */
let stride = 0; const footing = (x, z) => BM.X.on ? (BM.covered(x, z, rig.position.y - H.off) || BM.X.env === 'city' ? 'hard' : ['desert', 'beach', 'snow'].includes(BM.X.env) ? 'grit' : 'soft') : floorAt(x, z) > GROUND + .01 ? 'hard' : jobT || Math.hypot(x, z) < 6.2 ? 'grit' : 'soft';
const paces = (h, dx, dz) => { stride += Math.hypot(dx, dz); if (stride > .72) { stride = 0; snd.step(footing(h.x, h.z)); } };
const fade = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 8), new THREE.MeshBasicMaterial({ color: '#0b0d0f', side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, fog: false })); fade.renderOrder = 999; fade.visible = false; camera.add(fade);
const look = { yaw: 0, pitch: -.15 }; let where = 'out', moving = false;
function warp(fn) { if (moving) return; moving = true; snd.whoosh(); fade.visible = true; tween(.16, k => fade.material.opacity = k, () => { fn(); tween(.2, k => fade.material.opacity = 1 - k, () => { fade.visible = false; moving = false; }, .05); }); }
const floorAt = (x, z) => Math.abs(x) < 74 * I && z < 2 * I && z > -122 * I ? (lesson.floor ? lesson.floor(B) : 0) : GROUND;
const inside = (x, z) => lesson.inside &&  Math.abs(x) < 1.85 && z < 0 && z > -3.05;
function place(x, z, yaw, feet = 0) {
  const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'); if (!inXR()) { camera.position.set(0, 1.6, 0); look.yaw = 0; look.pitch = lesson.home === 'back' ? -.2 : -.15; }
  if (yaw !== null) rig.rotation.y = yaw - (inXR() ? e.y : 0);
  const off = V(camera.position.x, 0, camera.position.z).applyAxisAngle(V(0, 1, 0), rig.rotation.y); rig.position.set(x - off.x, (BM.X.on ? BM.floorAt(x, z, feet) : floorAt(x, z)) + H.off, z - off.z); if (BM.X.on) { floatSign.m.visible = false; still = 1; } where = !BM.X.on && inside(x, z) ? 'in' : 'out'; lamp.intensity = where === 'in' ? 9 : 0; renderPanel();
}
const headPos = () => camera.getWorldPosition(V()); let far = false, still = 0;
const farOff = () => { if (BM.X.on) return true; const s = stations[cur() ? side() : 'out'].pos, h = headPos(); return Math.hypot(h.x - s.x, h.z - s.z) > 2.2; };
// Walk: x is strafe, y is forward, relative to where the head is facing.
function walk(x, y, dt) {
  const m = Math.hypot(x, y); still = m < .15 ? still + dt : 0; vign.visible = inXR() && m >= .15; if (m < .15 || moving) return;
  const d = camera.getWorldDirection(V()); d.y = 0; if (d.lengthSq() < 1e-6) return; d.normalize(); const v = 1.9 * dt * Math.min(1, (m - .15) / .75) / m, h = headPos();
  let dx = (d.x * y - d.z * x) * v, dz = (d.z * y + d.x * x) * v; if (BM.X.on) { const F = BM.free; if (F(h.x, h.z)) { if (!F(h.x + dx, h.z + dz)) { if (F(h.x + dx, h.z)) dz = 0; else if (F(h.x, h.z + dz)) dx = 0; else return; } } else if (Math.hypot(h.x + dx, h.z + dz) > Math.hypot(h.x, h.z)) return; paces(h, dx, dz); rig.position.x += dx; rig.position.z += dz; return; }
  const r = Math.hypot(h.x + dx, h.z + dz); if (r > 11 && r > Math.hypot(h.x, h.z)) return;
  if (open(h.x, h.z) && !open(h.x + dx, h.z + dz)) { if (open(h.x + dx, h.z)) dz = 0; else if (open(h.x, h.z + dz)) dx = 0; else return; }
  paces(h, dx, dz); rig.position.x += dx; rig.position.z += dz;
}
function runGround(dt) {
  if (moving) return; if (BM.X.on) return buildGround(dt); const h = headPos(), y = floorAt(h.x, h.z) + H.off; rig.position.y += (y - rig.position.y) * Math.min(1, dt * 12); const w = inside(h.x, h.z) ? 'in' : 'out', f = farOff();
  if (w !== where) { where = w; lamp.intensity = w === 'in' ? 9 : 0; renderPanel(); } if (f !== far) { far = f; renderPanel(); }
  if (!inXR() || !f) { floatSign.m.visible = false; return; }
  if (still > .25 && (!floatSign.m.visible || floatSign.m.position.distanceTo(h) > 2.4)) { const d = camera.getWorldDirection(V()); d.y = 0; d.normalize(); floatSign.m.position.set(h.x + d.x * 1.35 - d.z * .85, h.y - .1, h.z + d.z * 1.35 + d.x * .85); floatSign.m.lookAt(h.x, h.y - .1, h.z); floatSign.m.visible = true; }
}
// Build mode: floors at several heights, and a sign that comes back whenever it is out of view.
let away = 0;
function buildGround(dt) {
  const over = BM.over; if (!inXR() && over) { floatSign.m.visible = false; lamp.intensity = 0; return; } const h = headPos(), feet = rig.position.y - H.off, y = BM.floorAt(h.x, h.z, feet) + H.off; rig.position.y += (y - rig.position.y) * Math.min(1, dt * 12); BM.stand(rig.position.y - H.off);
  const cov = BM.covered(h.x, h.z, feet); const fx = cov && BM.lampAt(h); lamp.distance = fx ? 9 : 6; const want = cov ? (fx ? 9 : 4) : 0; lamp.intensity += (want - lamp.intensity) * Math.min(1, dt * 5); if (cov) { const q = fx || V(h.x, h.y + .5, h.z); if (lamp.intensity < .3 || lamp.position.distanceTo(q) > 5) lamp.position.copy(q); else lamp.position.lerp(q, Math.min(1, dt * 5)); } if (!inXR()) return; const m = floatSign.m, d = camera.getWorldDirection(V()); d.y = 0; d.normalize();
  if (over) { if (!m.visible) { m.position.set(.98, h.y - .12, -.1); m.lookAt(h.x, h.y - .12, h.z); m.visible = true; } return; }
  const to = m.position.clone().sub(h); to.y = 0; away = m.visible && to.length() < 2.6 && to.normalize().dot(d) > .1 ? 0 : away + dt; if (still > .25 && (!m.visible || away > .5)) { away = 0; m.position.set(h.x + d.x * 1.35 - d.z * .85, h.y - .1, h.z + d.z * 1.35 + d.x * .85); m.lookAt(h.x, h.y - .1, h.z); m.visible = true; }
}
const vign = new THREE.Mesh(new THREE.RingGeometry(.17, .9, 48, 6), new THREE.MeshBasicMaterial({ vertexColors: true, color: '#fff', transparent: true, depthTest: false, fog: false })); { const p = vign.geometry.attributes.position, c = []; for (let i = 0; i < p.count; i++) c.push(.05, .06, .07, Math.min(.85, Math.max(0, (Math.hypot(p.getX(i), p.getY(i)) - .17) * 3.2))); vign.geometry.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); } vign.position.z = -.2; vign.renderOrder = 998; vign.visible = false; vign.frustumCulled = false; camera.add(vign);
const goTo = k => { const s = stations[k]; place(s.pos.x, s.pos.z, s.yaw); };
function snapTurn(d) { const h = camera.getWorldPosition(V()); rig.rotation.y += d; rig.updateMatrixWorld(true); const h2 = camera.getWorldPosition(V()); rig.position.x += h.x - h2.x; rig.position.z += h.z - h2.z; }
const tele = new THREE.Mesh(new THREE.RingGeometry(.2, .28, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', depthTest: false, transparent: true })); tele.visible = false; tele.renderOrder = 5; scene.add(tele);

/* ---------- lesson state ---------- */
const S = { menu: true, started: false, i: 0, phase: 'ask', note: '', good: false, tries: 0, score: 0, scored: 0, busy: false, xrayOn: false, pull: false };
let options = [], ghosts = [], effects = [];
const ghostMat = new THREE.MeshBasicMaterial({ color: '#ff6a13', transparent: true, opacity: .4, depthWrite: false, fog: false });
const cur = () => steps[S.i];
const clear = a => { for (const o of a.splice(0)) o.parent?.remove(o); };
const name = () => (inXR() && hands.some(h => h)) ? 'pinch' : 'pull the trigger';
function sample(o) {
  const g = new THREE.Group(); let m;
  const mk = (geo, mat) => { const x = new THREE.Mesh(geo, baseMat[mat]); x.castShadow = true; return x; };
  if (o.bar) { const [h, w, mat, L = 20] = o.bar; m = mk(box(-L / 2, L / 2, -h / 2, h / 2, -w / 2, w / 2), mat); }
  else if (o.sheet) { m = mk(box(-7, 7, -9, 9, -.25, .25), o.sheet); m.rotation.x = -.35; m.position.y = .1; }
  else if (o.batt) m = mk(box(-9, 9, -o.batt / 2, o.batt / 2, -5, 5), 'insul');
  else if (o.mini === 'truss') { const geo = G.truss(0); geo.translate(0, -110 * I, 60 * I); geo.rotateY(Math.PI / 2); geo.scale(.14, .14, .28); m = mk(geo, 'stud'); }
  else if (o.geo) { m = mk(o.geo(), o.m); if (o.extra) m.add(mk(o.extra[0](), o.extra[1])); }
  else { const geo = G.window(); geo.translate(0, -61 * I, 0); geo.scale(.3, .3, .5); m = mk(geo, 'trim'); m.rotation.x = -.2; const gl = mk(box(-6.7, 6.7, -7.2, 7.2, -.1, .1), 'glass'); gl.castShadow = false; m.add(gl); }
  g.add(m); const b = new THREE.Box3().setFromObject(g); m.position.y -= b.min.y; const s = b.getSize(V());
  const hb = new THREE.Mesh(new THREE.BoxGeometry(Math.max(.42, s.x), Math.max(.16, s.y + .06), Math.max(.24, s.z)), new THREE.MeshBasicMaterial({ visible: false })); hb.position.y = s.y / 2; g.add(hb); g.userData.hit = hb; hb.userData.opt = g; g.userData.mid = s.y / 2; return g;
}
function show(i) {
  S.i = i; S.phase = cur().learn ? 'learn' : 'ask'; S.page = 0; S.note = ''; S.tries = 0; S.busy = false; held.forEach((_, k) => held[k] = null); clear(options); clear(ghosts); clear(effects); loadOn = false;
  const s = cur(), st = stations[side()], nx = s.opts?.length;
  if (s.opts) { s.opts.forEach((o, k) => { const g = sample(o); const x = nx === 1 ? 0 : nx === 2 ? (k ? .33 : -.33) : (k - 1) * .45; g.position.set(x, 29.5 * I, 0); g.userData.o = o; g.userData.home = g.position.clone(); const l = label(o.l, nx > 2 ? .42 : .5); l.position.set(x, .7, .235); l.rotation.x = -.6; st.table.add(g, l); options.push(g, l); });
    s.slots.forEach(sl => { const g = sl.g(); const m = new THREE.Mesh(g, ghostMat.clone()); g.computeBoundingBox(); m.userData.slot = sl; m.scale.setScalar(1.0); B.root.add(m); ghosts.push(m); if (sl.l) { const c = g.boundingBox.getCenter(V()), l = label(sl.l, .24, .11, '#ff6a13'); if (s.auto) l.position.set(c.x, c.y, g.boundingBox.max.z + .07); else l.position.set(c.x, 1 + .16 * s.slots.indexOf(sl), .12); if (sl.lp) l.position.set(...sl.lp.map(v => v * I)); l.userData.of = m; ghosts.push(l); B.root.add(l); } }); }
  reveal(); B.shear.visible = true; if (s.end) snd.done(); dirty(); renderPanel();
}
// While reading, the materials stay hidden. A single outline still shows where the piece will go.
function reveal() { const s = cur(), st = stations[side()], ask = S.phase !== 'learn'; for (const k in stations) stations[k].table.visible = !!s.opts && ask && st === stations[k]; const one = s.slots?.length === 1; ghosts.forEach(g => g.visible = ask || one); }
const saved = () => { try { return JSON.parse(localStorage.getItem('frame-a-room') || '{}'); } catch { return {}; } };
const save = () => { try { const d = saved(), v = [S.score, S.scored]; if (!d[lesson.id] || d[lesson.id][0] <= v[0]) d[lesson.id] = v; localStorage.setItem('frame-a-room', JSON.stringify(d)); } catch {} };
const feet = m => { const t = Math.round(m / I); return `${Math.floor(t / 12)}'${t % 12}"`; };
function menuPanel() {
  const d = saved(), tick = i => { const v = d[lessons[i].id]; return v ? `  ✓ ${v[0]}/${v[1]}` : ''; }, p = { title: 'Choose a category', body: '', note: '', count: '', progress: 0, grid: 2, buttons: [] };
  if (S.menu === 'height') return { ...p, title: 'Height', body: `You see from ${feet(camera.position.y + H.off)}. Sitting lifts you to standing eye level.`, buttons: [{ id: 'H-standing', label: (H.mode === 'standing' ? '✓ ' : '') + 'Standing', alt: H.mode !== 'standing' }, { id: 'H-sitting', label: (H.mode === 'sitting' ? '✓ ' : '') + 'Sitting', alt: H.mode !== 'sitting' }, { id: 'H-up', label: 'Raise 2"', alt: 1 }, { id: 'H-down', label: 'Lower 2"', alt: 1 }, { id: 'menu', label: 'Done' }] };
  if (typeof S.menu === 'number') { const g = groups[S.menu - 1]; return { ...p, title: g.name, body: `${tracks[g.track].name} lessons, in the order the work gets done.`, buttons: [...g.items.map(i => ({ id: 'L' + i, label: lessons[i].name + tick(i) })), { id: 'T' + g.track, label: 'Back', alt: 1 }] }; }
  if (S.menu === 'A') return { ...p, title: 'Sound', body: 'Each category has its own music and job site sounds. Select one to change how loud it is.', buttons: [{ id: 'A-music', label: `Music: ${sound.LEVELS[sound.set.music].toLowerCase()}` }, { id: 'A-fx', label: `Effects: ${sound.LEVELS[sound.set.fx].toLowerCase()}` }, { id: 'menu', label: 'Done', alt: 1 }] };
  if (S.menu === 'G') return { ...p, title: 'Build your own', body: 'Design a building with the systems from the lessons, then have it inspected. Your work saves on this device.', buttons: [{ id: 'G0', label: 'Residential' }, { id: 'G1', label: 'Commercial' }, { id: 'menu', label: 'Back', alt: 1 }] };
  if (S.menu[0] === 'T') { const t = +S.menu[1], ls = lessons.filter(l => (l.track || 0) === t); return { ...p, title: tracks[t].name, count: `${ls.filter(l => d[l.id]).length} of ${ls.length} done`, body: tracks[t].about, buttons: [...groups.map((g, i) => ({ id: 'C' + i, label: g.name, t: g.track })).filter(g => g.t === t), { id: 'menu', label: 'Back', alt: 1 }] }; }
  p.count = `${lessons.filter(l => d[l.id]).length} of ${lessons.length} done`;
  p.body = inXR() ? 'Left stick walks. Right stick turns, or push it forward to teleport.' : matchMedia('(pointer:coarse)').matches ? 'Drag the background to look around.' : 'Drag to look around. Walk with W A S D or the arrow keys.';
  p.buttons = tracks.map((t, i) => ({ id: 'T' + i, label: `${t.name} lessons` })); p.buttons.push({ id: 'G', label: 'Build your own' }, { id: 'Q', label: gfx.quality.high ? 'Graphics: high' : 'Graphics: fast', alt: 1 }, { id: 'A-menu', label: 'Sound', alt: 1 }); if (inXR()) p.buttons.push({ id: 'H-menu', label: `Height: ${H.mode}`, alt: 1 }); if (BM.X.on) p.buttons.push({ id: 'resume', label: 'Back to your build', alt: 1 }); else if (S.started) p.buttons.push({ id: 'resume', label: `Back to ${lesson.name}`, alt: 1 }); return p;
}
function load(i) { lesson = lessons[i]; steps = lesson.steps; setJob(lesson.track || 0); thin(job.field, inXR()); if (BM.X.on) { leaveBuild(); sound.setTheme(jobT); } B.reset(lesson.layers); Object.assign(S, { menu: false, started: true, score: 0, scored: 0, xrayOn: false, pull: false, unlocked: false }); for (const w of wins()) { w.g.visible = w === job.win && indoors(); w.g.position.z = ['hvac', 'cabinets'].includes(lesson.id) ? .8 : 0; } site.slab.visible = !lesson.noSlab; props.forEach(p => p.visible = !lesson.clear); stations.in.g.visible = !!lesson.inside && !lesson.home; stations.back.g.visible = lesson.home === 'back'; stations.out.g.visible = lesson.home !== 'back'; sheetBoard.visible = !!lesson.sheet; if (lesson.sheet) { sheetBoard.material.map ??= lesson.sheet(); sheetBoard.material.needsUpdate = true; } lesson.setup?.(B); dirty(); S.i = 0; goTo(lesson.home || 'out'); show(0); }
function build(m) { clear(ghosts); clear(options); clear(effects); held.fill(null); loadOn = false; S.menu = false; S.busy = false; for (const k in stations) stations[k].g.visible = false; for (const o of [B.root, site.slab, site.stack, sheetBoard, ...props, ...wins().map(w => w.g)]) o.visible = false; floatSign.m.visible = false; sound.setTheme(m); BM.enter(m); renderPanel(); }
function leaveBuild() { BM.exit(); B.root.visible = site.stack.visible = true; floatSign.m.visible = false; rig.rotation.y = 0; }
function panel() {
  if (S.menu) return menuPanel(); if (BM.X.on) return BM.panel();
  const s = cur(), p = { pill: true, title: s.t, body: s.b, note: '', good: S.good, count: S.i && !s.end ? `${S.i} / ${steps.length - 2}` : '', progress: S.i / (steps.length - 1), buttons: [] };
  if (s.how) p.body += !steps.some(x => x.opts) ? (inXR() ? '' : ' Drag the background to look around.') : inXR() ? ` Point, hold the trigger or pinch to grab, aim at the outline, and let go.` : ' Drag a piece to the outline. Drag the background to look around.';
  if (S.phase === 'learn') { const n = s.learn.length, last = S.page === n - 1; p.kicker = n > 1 ? `Learn: ${S.page + 1} of ${n}` : 'Learn'; p.body = s.learn[S.page]; if (S.page) p.buttons.push({ id: 'prev', label: 'Back', alt: 1 }); p.buttons.push(!last ? { id: 'cont', label: 'Continue' } : s.read ? { id: 'next', label: 'Next' } : { id: 'ready', label: s.run || s.act ? 'Try it' : 'I am ready' }); return p; }
  if (s.learn && S.phase === 'ask' && !S.busy) { p.info = true; p.kicker = 'Your turn'; }
  if (s.end) { p.body = s.b.replace('{score}', `${S.score} of ${S.scored}`); p.note = lesson.note || 'On a real job, follow the plans, local code and your lead.'; p.good = true; }
  if (S.phase === 'done') { p.body = s.why; p.note = s.act || s.run || s.how ? '' : S.tries ? 'Got it.' : 'Right the first time.'; p.good = true; }
  else if (S.note) p.note = S.note;
  const need = s.opts && S.phase === 'ask' && far;
  if (S.busy) {} else if (need) p.buttons.push({ id: 'go', label: side() !== 'out' && where === 'out' ? 'Go inside' : side() === 'out' && where === 'in' ? 'Go outside' : 'Back to the table' });
  else if (s.end) p.buttons.push({ id: 'again', label: 'Start over', alt: 1 }, (lessons[lessons.indexOf(lesson) + 1]?.track ?? -1) === lesson.track ? { id: 'nextL', label: 'Next lesson' } : { id: 'menu', label: 'Lessons' });
  else if (S.phase === 'done') p.buttons.push({ id: 'next', label: 'Next' });
  else if (s.quiz) { p.grid = 1; s.quiz.forEach((q, i) => p.buttons.push({ id: 'q' + i, label: q[0] })); }
  else if (s.btn) p.buttons.push({ id: 'act', label: s.btn });
  if (S.unlocked && !S.busy && (S.phase === 'done' || s.end)) { p.buttons.unshift({ id: 'xray', label: S.xrayOn ? 'X-ray off' : 'X-ray on', alt: 1 }); if (S.xrayOn) p.buttons.unshift({ id: 'pull', label: S.pull ? 'Close up' : 'Pull apart', alt: 1 }); }
  return p;
}
function renderPanel() {
  const p = panel(); signs.forEach(s => s.draw(p));
  $('title').textContent = p.title; $('count').textContent = p.count; $('kick').textContent = p.kicker || ''; $('body').textContent = p.body; $('note').textContent = p.note; $('note').className = p.good ? 'good' : 'bad'; $('bar').style.width = p.progress * 100 + '%';
  $('menu').hidden = !p.pill; $('menu').textContent = p.pill === true ? 'Lessons' : p.pill || ''; $('buttons').className = p.grid ? 'grid' : ''; $('buttons').style.setProperty('--c', p.wide ? 3 : p.grid || 1); const box = $('buttons'), bs = p.info ? [...p.buttons, { id: 'info', label: 'Read again', alt: 1 }] : p.buttons; if (box.dataset.k !== JSON.stringify([S.i, S.page, bs])) { box.dataset.k = JSON.stringify([S.i, S.page, bs]); box.replaceChildren(...bs.map(b => { const e = document.createElement('button'); e.textContent = b.label; e.dataset.id = b.id; if (b.alt) e.className = 'alt'; e.onclick = () => { audio(); click(b.id); }; return e; })); }
}
// Glowing beads that follow a path (water, air, current). Points are in inches.
function flow(pts, color, secs, done, n = 9) {
  snd.flow(secs);
  const c = new THREE.CurvePath(); for (let i = 1; i < pts.length; i++) c.add(new THREE.LineCurve3(V(...pts[i - 1]).multiplyScalar(I), V(...pts[i]).multiplyScalar(I)));
  const g = new THREE.Group(), geo = new THREE.SphereGeometry(.026, 10, 8), m = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, fog: false }); for (let i = 0; i < n; i++) { const o = new THREE.Mesh(geo, m); o.renderOrder = 5; g.add(o); } B.root.add(g); effects.push(g);
  tween(secs, k => g.children.forEach((o, i) => { const u = k * 2.2 - i / n; o.visible = u > 0 && k < 1; if (o.visible) o.position.copy(c.getPointAt(u % 1)); }), done);
}
const score = ok => { if (!S.tries && ok) S.score++; if (ok) S.scored++; };
function finish() { S.phase = 'done'; S.note = ''; S.good = true; S.busy = false; snd.good(); renderPanel(); }
function wrong(msg) { S.tries++; S.note = msg; S.good = false; S.busy = false; snd.bad(); renderPanel(); }
function setXray(on, d = .9) { S.xrayOn = on; const a = B.xray; tween(d, k => B.setXray(a + ((on ? 1 : 0) - a) * ease(k)), dirty); if (!on && S.pull) setPull(false); }
function setPull(on) { S.pull = on; const a = B.explode; tween(1.2, k => { B.setExplode(a + ((on ? 1 : 0) - a) * ease(k)); }, dirty); }
function drop(list, done) { list.forEach((m, i) => { m.visible = false; const y = m.position.y; tween(.3, k => { m.visible = true; m.position.y = y + (1 - ease(k)) * .45; }, () => { m.position.y = y; if (i % 2 === 0) snd.hit(); dirty(); if (i === list.length - 1) done(); }, .25 + i * Math.min(.14, 1.8 / list.length)); }); if (!list.length) done(); }
function shove(amt, done) { snd.creak(); tween(2.6, k => { B.setShear(amt * Math.sin(k * Math.PI * 4) * (1 - k)); dirty(); }, () => { B.setShear(0); done(); }); }
function bend(mesh, amt) { const p = mesh.geometry.attributes.position, b = mesh.userData.y0 ??= p.array.slice(); for (let i = 0; i < p.count; i++) { const x = b[i * 3] / (24 * I); p.setY(i, b[i * 3 + 1] - amt * (1 - x * x)); } p.needsUpdate = true; }
function sagDemo(msg) {
  S.busy = true; S.note = 'Watch what the roof load does…'; S.good = false; renderPanel(); ghosts.forEach(g => g.visible = false);
  const m = new THREE.Mesh(G.flat(), baseMat.stud); m.castShadow = true; B.root.add(m); effects.push(m);
  const arrows = [-.35, 0, .35].map(x => { const a = new THREE.Mesh(new THREE.ConeGeometry(.07, .2, 16).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#d92b12' })); const s = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .22, 10), a.material); s.position.y = .2; a.add(s); a.position.set(x, 2.62, -.045); B.root.add(a); effects.push(a); return a; });
  const f = k => { bend(m, .15 * k); arrows.forEach(a => a.position.y = 2.62 - .28 * k - (.15 * k) * (1 - (a.position.x / .61) ** 2)); };
  snd.hit('stud'); tween(1.5, k => f(ease(k)), () => { snd.creak(); wait(1.4, () => { clear(effects); ghosts.forEach(g => g.visible = true); wrong(msg); }); }, .5);
}
function tryPlace(opt, ghost) {
  const s = cur(), o = opt.userData.o, sl = ghost.userData.slot; if (S.busy) return;
  if (o.sag) { home(opt); return sagDemo(o.no); }
  if (!o.ok || sl.no) { home(opt); return wrong(o.no || sl.no); }
  score(true); snd.material(s.mat); S.busy = true; S.note = s.crew ? 'Nailed in. The crew is finishing the rest…' : ''; S.good = true; clear(options); clear(ghosts);
  const m = B.add(s.layer, sl.g(), s.mat, s.part), dz = side() === 'in' ? -.35 : .35;
  tween(.28, k => m.position.z = dz * (1 - ease(k)), () => { m.position.z = 0; snd.hit(); dirty(); wait(.17, snd.hit); if (s.crew) wait(.45, () => drop(s.crew(B), finish)); else wait(.4, finish); }); renderPanel();
}
function home(opt) { const st = stations[side()].table; st.attach(opt); const p = opt.position.clone(), q = opt.quaternion.clone(); tween(.25, k => { opt.position.lerpVectors(p, opt.userData.home, ease(k)); opt.quaternion.copy(q).slerp(new THREE.Quaternion(), ease(k)); }); }
function click(id) {
  if (S.busy || moving) return; const s = cur(); snd.tap(); if (id === 'Q') { gfx.setQuality(!gfx.quality.high, true); return renderPanel(); } if (id[0] === 'A') { if (id === 'A-menu') S.menu = 'A'; else sound.change(id.slice(2)); return renderPanel(); } if (id === 'G') { S.menu = 'G'; return renderPanel(); } if (id[0] === 'G') return warp(() => build(+id[1]));
  if (BM.X.on && !S.menu && id !== 'menu') return BM.click(id); if (BM.X.on) BM.cancel();
  if (id === 'nextL') return warp(() => load(lessons.indexOf(lesson) + 1)); if (id[0] === 'T') { S.menu = id; return renderPanel(); } if (id[0] === 'C') { S.menu = +id.slice(1) + 1; return renderPanel(); }
  if (id[0] === 'H') { const [, m] = id.split('-'); if (m === 'menu') S.menu = 'height'; else if (m === 'up' || m === 'down') setHeight(H.mode, H.adj + (m === 'up' ? .05 : -.05)); else setHeight(m, 0); return renderPanel(); }
  if (id === 'menu') { S.menu = true; return renderPanel(); } if (id === 'resume') { S.menu = false; return renderPanel(); } if (id[0] === 'L') return warp(() => load(+id.slice(1)));
  if (id === 'next') { const n = S.i + 1; if (S.pull && !steps[n].pull) setPull(false); if (steps[n].pull && !S.pull) setPull(true); if (steps[n].xray && !S.xrayOn) setXray(true); if (steps[n].end) save(); if (steps[n].act === 'xray' && where === 'in' && !lesson.home) warp(() => { goTo('out'); show(n); }); else show(n); }
  else if (id === 'cont') { S.page++; renderPanel(); } else if (id === 'prev') { S.page--; renderPanel(); } else if (id === 'ready') { S.phase = 'ask'; reveal(); renderPanel(); }
  else if (id === 'info') { held.forEach((o, k) => { if (o) { held[k] = null; home(o); } }); S.phase = 'learn'; S.page = 0; S.note = ''; reveal(); renderPanel(); }
  else if (id === 'go') warp(() => goTo(side()));
  else if (id === 'again') warp(() => load(lessons.indexOf(lesson)));
  else if (id === 'xray') { setXray(!S.xrayOn); renderPanel(); } else if (id === 'pull') { setPull(!S.pull); renderPanel(); }
  else if (id[0] === 'q') { const q = s.quiz[+id.slice(1)]; if (q[1]) { score(true); finish(); } else wrong(q[2]); }
  else if (id === 'act') {
    if (s.how) return show(1); S.busy = true; renderPanel();
    if (s.act === 'push') shove(.13, finish); else if (s.act === 'push2') shove(.004, finish);
    else if (s.run) s.run(ctx, finish);
    else if (s.act === 'xray') { S.unlocked = true; setXray(true, 1.6); wait(1.9, () => { setPull(true); wait(1.3, finish); }); }
    else if (s.act === 'load') { if (!S.xrayOn) setXray(true); loadOn = true; loadT = 0; wait(4.5, finish); }
  }
}
const setSun = (r, nb) => { const c = site.sun.shadow.camera; Object.assign(c, { left: -r, right: r, top: r, bottom: r === 6 ? -5 : -r, near: 1, far: r > 6 ? 130 : 24 }); c.updateProjectionMatrix(); site.sun.shadow.normalBias = nb; site.sun.target.position.set(0, 1, r === 6 ? -1.5 : 0); site.sun.position.set(5, 9, r === 6 ? 7 : 8).multiplyScalar(r > 6 ? 5 : 1); dirty(); };
const BM = createBuild({ scene, inXR, snd, tween, dirty, renderPanel, place, warp, H, headPos, mood: site.mood, sun: setSun, pulse: (...a) => pulse(...a), toLesson: id => warp(() => load(lessons.findIndex(l => l.id === id))) });
const ctx = { B, tween, ease, wait, snd, dirty, drop, flow };
function findHit(mesh) { const s = cur(); if (mesh.userData.part === s.find) { score(true); const m = mesh.material, h = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: '#1fa35a', transparent: true, opacity: .8, depthTest: false })); h.renderOrder = 4; m && mesh.parent.add(h); effects.push(h); if (s.fix) { S.busy = true; S.good = true; S.note = 'Good eye. Watch the fix…'; renderPanel(); wait(1, () => { clear(effects); s.fix(ctx); snd.hit(); dirty(); wait(.7, finish); }); } else finish(); } else wrong(s.hint.replace('NAME', (/^[aeiou]/.test(mesh.userData.part) ? 'an ' : 'a ') + mesh.userData.part).replace('a sheathing', 'sheathing').replace('a an ', 'an ')); }

/* ---------- load path arrows ---------- */
const rise = z => 98.9 - z * 5 / 12, paths = [];
for (const z of [1, -1]) { // front only has the window; draw front paths
  if (z < 0) continue;
  for (const s of [-1, 1]) paths.push([[0, rise(-60), -60], [0, 99, -1.75], [0, 90, -1.75], [23.25 * s, 88, -1.75], [23.25 * s, 1.5, -1.75], [23.25 * s, -6, -1.75]]);
  for (const x of [-71.25, 71.25]) paths.push([[x, rise(-60), -60], [x, 99, -1.75], [x, -6, -1.75]]);
  for (const x of [-48, 48]) for (const d of [-8, 8]) paths.push([[x, rise(-60), -60], [x, 99, -1.75], [x, 95.5, -1.75], [x + d, 94, -1.75], [x + d, -6, -1.75]]);
}
const curves = paths.map(p => { const c = new THREE.CurvePath(); for (let i = 1; i < p.length; i++) c.add(new THREE.LineCurve3(V(...p[i - 1]).multiplyScalar(I), V(...p[i]).multiplyScalar(I))); return c; });
const N = 13, arrows = new THREE.InstancedMesh(new THREE.ConeGeometry(.034, .11, 10), new THREE.MeshBasicMaterial({ color: '#e0260c', depthTest: false, transparent: true, fog: false }), curves.length * N); arrows.renderOrder = 6; arrows.frustumCulled = false; scene.add(arrows);
let loadOn = false, loadT = 0; const dm = new THREE.Object3D(), UP = V(0, 1, 0);
function runLoad(dt) { arrows.visible = loadOn; if (!loadOn) return; loadT += dt; let n = 0; for (const c of curves) for (let i = 0; i < N; i++) { const front = loadT * .3, u = (i / N + loadT * .11) % 1; if (u > front) dm.scale.setScalar(.0001); else { dm.scale.setScalar(1); dm.position.copy(c.getPointAt(u)); dm.quaternion.setFromUnitVectors(UP, c.getTangentAt(u)); } dm.updateMatrix(); arrows.setMatrixAt(n++, dm.matrix); } arrows.instanceMatrix.needsUpdate = true; }

/* ---------- pointing, grabbing, placing (controllers, hands, mouse, touch) ---------- */
const ray = new THREE.Raycaster(), held = [null, null, null], downAt = [0, 0, 0], sticky = [false, false, false];
function ghostUnder(r, opt) {
  const hp = opt?.getWorldPosition(V()), gs = ghosts.filter(g => g.userData.slot); B.root.updateMatrixWorld();
  if (inXR() && hp) { const n = gs.map(g => [g.geometry.boundingBox.distanceToPoint(hp), g]).sort((a, b) => a[0] - b[0])[0]; if (n && n[0] < .13) return n[1]; }
  // The outline actually under the ray wins. Otherwise accept a near miss, closest center first.
  ray.ray.copy(r); ray.near = 0; ray.far = 14; const lab = ray.intersectObjects(ghosts.filter(g => g.userData.of), false)[0], direct = ray.intersectObjects(gs, false)[0]; if (lab) return lab.object.userData.of; if (direct) return direct.object;
  let best = null, bd = 1e9; for (const g of gs) { const b = g.geometry.boundingBox, s = b.getSize(V()), inf = b.clone().expandByVector(V(Math.max(.03, .1 - s.x / 2), Math.max(.03, .16 - s.y / 2), Math.max(.03, .1 - s.z / 2))); if (r.intersectBox(inf, V())) { const d = r.distanceToPoint(b.getCenter(V())); if (d < bd) { bd = d; best = g; } } }
  return best;
}
function target(r) {
  ray.ray.copy(r); ray.near = 0; ray.far = 14; const list = []; 
  if (inXR()) list.push(...signs.map(s => s.m).filter(m => m.visible && m.parent.visible), ...pads.filter(p => p.parent.visible)); if (!S.busy && !S.menu && S.phase === 'ask') options.forEach(o => o.userData.hit && list.push(o.userData.hit));
  let h = ray.intersectObjects(list, false)[0];
  if (cur().find && !S.menu && S.phase === 'ask' && !(h && h.object.userData.sign)) { const f = ray.intersectObjects(B.meshes().filter(m => m.userData.part && !(S.xrayOn && lesson.layers[m.userData.layer]?.fade)), false)[0]; if (f) return { part: f.object, d: f.distance }; }
  if (!h) return null; const u = h.object.userData;
  if (u.sign) return { btn: u.sign.hit(h.uv), d: h.distance }; if (u.pad) return { pad: u.pad, d: h.distance }; return { opt: u.opt, d: h.distance };
}
function press(i, r) {
  audio(); downAt[i] = now; if (held[i]) return true; const t = target(r); if (!t) return BM.X.on && !S.menu && !moving ? BM.press(i, r) : false;
  if (t.btn) { click(t.btn.id); return true; } if (BM.X.on) return true; if (t.pad) { warp(() => goTo(t.pad)); return true; } if (t.part) { if (!S.busy) findHit(t.part); return true; }
  if (t.opt && !S.busy && !held.includes(t.opt)) { held[i] = t.opt; sticky[i] = false; scene.attach(t.opt); snd.grab(); pulse(i, .3, 30); return true; } return false;
}
function release(i, r) {
  if (BM.X.on) { if (i === BM.X.hand) BM.release(i, r); return; }
  const o = held[i]; if (!o) return; const g = ghostUnder(r, o);
  if (!g && !sticky[i] && now - downAt[i] < .3) { sticky[i] = true; return; }
  held[i] = null; sticky[i] = false; if (g) { pulse(i, .8, 60); tryPlace(o, g); } else { snd.drop(); home(o); }
}
const pulse = (i, a, ms) => { try { srcs[i]?.gamepad?.hapticActuators?.[0]?.pulse(a, ms); } catch {} };

const ctl = [], srcs = [null, null], hands = [null, null], handFactory = new XRHandModelFactory();
for (let i = 0; i < 2; i++) {
  const c = renderer.xr.getController(i), g = renderer.xr.getControllerGrip(i), h = renderer.xr.getHand(i); rig.add(c, g, h); h.add(handFactory.createHandModel(h, 'spheres'));
  const body = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: '#23272b', roughness: .5 }), or = new THREE.MeshStandardMaterial({ color: '#ff6a13', roughness: .5 });
  const b1 = new THREE.Mesh(new THREE.CapsuleGeometry(.019, .075, 6, 14).rotateX(Math.PI / 2), dark); b1.position.z = .03; const b2 = new THREE.Mesh(new THREE.CylinderGeometry(.03, .026, .03, 20), dark); b2.position.set(0, .012, -.03); const b3 = new THREE.Mesh(new THREE.TorusGeometry(.029, .004, 8, 24).rotateX(Math.PI / 2), or); b3.position.set(0, .028, -.03); body.add(b1, b2, b3); g.add(body);
  const line = new THREE.Mesh(new THREE.CylinderGeometry(.0025, .004, 1, 8).translate(0, .5, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .75, fog: false })); c.add(line);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(.012, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff6a13', depthTest: false, transparent: true, fog: false })); dot.renderOrder = 7; scene.add(dot); dot.visible = false;
  c.addEventListener('connected', e => { srcs[i] = e.data; hands[i] = e.data.hand || null; body.visible = !e.data.hand; line.visible = e.data.targetRayMode !== 'gaze'; }); c.addEventListener('disconnected', () => { if (held[i]) { const o = held[i]; held[i] = null; home(o); } srcs[i] = null; line.visible = false; dot.visible = false; });
  c.addEventListener('selectstart', () => { ctl[i].down = true; press(i, rayOf(i)); }); c.addEventListener('selectend', () => release(i, rayOf(i))); line.visible = false; ctl.push({ c, line, dot, turned: false, aim: false, xb: false });
}
function rayOf(i) { const c = ctl[i].c; c.updateWorldMatrix(true, false); const o = V().setFromMatrixPosition(c.matrixWorld), d = V(0, 0, -1).transformDirection(c.matrixWorld); return new THREE.Ray(o, d); }
function carry(i, r, dist) { const o = held[i]; const p = r.at(dist, V()); p.y -= o.userData.mid; o.position.lerp(p, .45); const q = camera.getWorldQuaternion(new THREE.Quaternion()), e = new THREE.Euler().setFromQuaternion(q, 'YXZ'); o.quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, e.y, 0)), .3); }
function runXR(dt) {
  let hb = null, mx = 0, my = 0;
  for (let i = 0; i < 2; i++) {
    const k = ctl[i]; if (!srcs[i]) continue; const r = rayOf(i); let d = 3;
    if (held[i]) { carry(i, r, .42); const g = ghostUnder(r, held[i]); k.g = g; if (g) { const hit = r.intersectBox(g.geometry.boundingBox.clone().expandByScalar(.1), V()); if (hit) d = hit.distanceTo(r.origin); } k.dot.visible = !!g; }
    else { k.g = null; const t = target(r); let far = null; if (BM.X.on && !S.menu) { if (t && i === BM.X.hand) BM.leave(); else if (!t) far = BM.hover(i, r); } if (t || far) d = t ? t.d : far; k.dot.visible = !!t || !!far; if (t?.btn) hb = t.btn.id; }
    k.line.scale.z = d; k.dot.position.copy(r.at(d, V()));
    const gp = srcs[i].gamepad, ax = gp?.axes; if (ax && ax.length >= 4) {
      let x = ax[2], y = ax[3]; if (srcs[i].handedness === 'left') { mx = x; my = -y; x = y = 0; } if (BM.X.on && BM.over) { if (Math.abs(x) > .2) BM.spin(-x * dt * 1.6); x = y = 0; } if (Math.abs(x) > .7 && !k.turned && !k.aim) { k.turned = true; snapTurn(x > 0 ? -Math.PI / 6 : Math.PI / 6); } else if (Math.abs(x) < .3) k.turned = false;
      if (y < -.6) { k.aim = true; const fy = rig.position.y - H.off, t = r.direction.y < -.02 ? (fy - r.origin.y) / r.direction.y : -1; k.spot = null; const land = t > 0 && r.at(Math.min(t, 7), V()); if (land && (BM.X.on ? BM.free : open)(land.x, land.z)) { const p = r.at(Math.min(t, 7), V()); p.y = (BM.X.on ? BM.floorAt(p.x, p.z, fy) : floorAt(p.x, p.z)) + .02; tele.position.copy(p); k.spot = p.clone(); } tele.visible = !!k.spot; }
      else if (k.aim && y > -.3) { k.aim = false; tele.visible = false; if (k.spot) { const s = k.spot; warp(() => place(s.x, s.z, null, s.y)); } }
      const a = gp.buttons[4]?.pressed; if (a && !k.xb && BM.X.on) BM.turn(); else if (a && !k.xb && S.unlocked && !S.busy) { setXray(!S.xrayOn); renderPanel(); } k.xb = a;
    }
  }
  walk(mx, my, dt); if (hb !== hoverBtn) { hoverBtn = hb; renderPanel(); }
}
// Build mode view on a screen: drag turns, wheel or pinch zooms, and a second finger always moves the view.
const pts = new Map(); let pinch = null; const overview = () => BM.X.on && BM.over && !inXR(), zoom = f => { BM.orbit.dist = THREE.MathUtils.clamp(BM.orbit.dist * f, 4, 30); }, swing = (dx, dy) => { if (!overview()) { look.yaw += dx * .0035; look.pitch = THREE.MathUtils.clamp(look.pitch + dy * .0035, -1.2, 1.2); return; } BM.orbit.yaw -= dx * .006; BM.orbit.pitch = THREE.MathUtils.clamp(BM.orbit.pitch + dy * .005, .12, 1.5); };
const mouse = { x: 0, y: 0, id: null, drag: false }, cv = renderer.domElement;
const mray = () => { const r = cv.getBoundingClientRect(); camera.updateMatrixWorld(); ray.setFromCamera(new THREE.Vector2((mouse.x - r.left) / r.width * 2 - 1, 1 - (mouse.y - r.top) / r.height * 2), camera); return ray.ray.clone(); };
cv.addEventListener('wheel', e => { if (overview()) { e.preventDefault(); zoom(Math.exp(e.deltaY * .001)); } }, { passive: false }); cv.addEventListener('contextmenu', e => BM.X.on && e.preventDefault());
cv.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); if (BM.X.on && pts.size === 2) { BM.cancel(); mouse.drag = true; pinch = null; return; } if (mouse.id !== null) return; mouse.id = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch {} mouse.x = e.clientX; mouse.y = e.clientY; mouse.drag = BM.X.on && e.button ? true : !press(2, mray()); if (mouse.drag && BM.X.on) BM.leave(); });
cv.addEventListener('pointermove', e => { if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]); if (BM.X.on && pts.size === 2) { const [a, b] = [...pts.values()], q = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])]; if (pinch) { swing(q[0] - pinch[0], q[1] - pinch[1]); if (overview() && q[2] > 20) zoom(pinch[2] / q[2]); } pinch = q; return; } if (mouse.id !== null && e.pointerId !== mouse.id) return; if (mouse.drag) swing(e.clientX - mouse.x, e.clientY - mouse.y); mouse.x = e.clientX; mouse.y = e.clientY; if (BM.X.on) { if (!mouse.drag && !S.menu) cv.style.cursor = BM.hover(2, mray()) !== null ? 'crosshair' : 'grab'; } else if (!mouse.drag && !held[2]) cv.style.cursor = target(mray()) ? 'pointer' : 'grab'; });
const up = e => { pts.delete(e.pointerId); if (e.pointerId !== mouse.id) return; mouse.id = null; mouse.drag = false; mouse.x = e.clientX; mouse.y = e.clientY; release(2, mray()); if (BM.X.on && e.pointerType === 'touch') BM.leave(); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

const keys = {}; addEventListener('keydown', e => { if (!e.ctrlKey && !e.metaKey && !e.altKey) keys[e.key.toLowerCase()] = 1; if (BM.X.on && !S.menu && !inXR()) { if (e.key.toLowerCase() === 'r') BM.turn(); if (e.key === 'Escape') { BM.cancel(); BM.X.tool = null; BM.refresh(); } } }); addEventListener('keyup', e => delete keys[e.key.toLowerCase()]); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });
/* ---------- view and loop ---------- */
function resize() { if (inXR()) return;  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, gfx.quality.post ? 1.5 : 2)); renderer.setSize(w, h); const wide = w > h, ox = wide && w > 700 ? Math.min(190, w * .15) : 0, oy = wide ? 0 : h * .13;
  camera.aspect = w / h; const usable = wide ? (w - 2 * ox) / h : w / h; camera.fov = THREE.MathUtils.clamp(2 * Math.atan(Math.tan(37 * Math.PI / 180) / usable) * 180 / Math.PI, 64, 98); camera.setViewOffset(w, h, ox, oy, w, h); camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
function flatTables() { sheetBoard.scale.setScalar(inXR() ? 1 : .68); sheetBoard.position.set(inXR() ? -1.25 : -.9, inXR() ? 1.78 : 1.98, 1.0); sheetBoard.lookAt(0, 1.6, 2.95); for (const k in stations) { const x = inXR(); stations[k].table.position.set(0, x ? 0 : .06, k === 'out' ? (x ? -.92 : -1.45) : (x ? -.75 : k === 'back' ? -1.3 : -1.2)); stations[k].sign.m.visible = x; } }
let last = null, settle = 0;
renderer.setAnimationLoop(time => {
  const dt = last === null ? 0 : Math.min(.1, (time - last) / 1000); last = time; now += dt; runTweens(dt); runLoad(dt);
  if (inXR()) { if (settle && --settle === 0) { setHeight(H.mode); if (BM.X.on) BM.layout(); else goTo(S.menu && !S.started ? 'out' : side()); } runXR(dt); }
  else if (overview()) { const t = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), z = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0); BM.orbit.yaw += t * dt * 1.4; if (z) zoom(1 - z * dt); rig.position.set(0, 0, 0); rig.rotation.y = 0; BM.camera(camera); vign.visible = false; }
  else { walk((keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0), dt); camera.position.set(0, 1.6, 0); camera.rotation.set(look.pitch, look.yaw, 0, 'YXZ'); if (held[2]) { { const ex = mouse.x / innerWidth, ey = mouse.y / innerHeight, sp = ctl.flat && Math.min(ex, 1 - ex, ey, 1 - ey) > .02 ? 0 : dt * .9; if (ey < .1) look.pitch = Math.min(1, look.pitch + sp); if (ey > .93) look.pitch = Math.max(-1.1, look.pitch - sp); if (ex < .06) look.yaw += sp; if (ex > .94) look.yaw -= sp; } const r = mray(); carry(2, r, 1.05); ctl.flat = ghostUnder(r); } else ctl.flat = null; }
  if (!settle) runGround(dt); if (BM.X.on) BM.tick(now, overview() ? camera.position : null); else job.tick(now); const pul = .3 + .14 * Math.sin(now * 4), on = [ctl[0].g, ctl[1].g, ctl.flat]; for (const g of ghosts) if (g.userData.slot) { const h = on.includes(g); g.material.opacity = h ? .75 : pul; g.material.color.set(h ? '#1fa35a' : '#ff6a13'); }
  { const h = headPos(); sound.tick(BM.X.on ? !(BM.over) && !!BM.covered(h.x, h.z, rig.position.y - H.off) : where === 'in'); }
  if (job.win.g.visible && !moving && gfx.look.env) job.win.shoot(renderer, scene);
  gfx.frame(scene, camera, dt);
});
async function enter() { audio(); try { const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'bounded-floor'] }); camera.clearViewOffset(); await renderer.xr.setSession(s); s.addEventListener('visibilitychange', () => sound.pause(s.visibilityState === 'hidden')); s.addEventListener('end', () => sound.pause(false)); } catch (e) { $('vrmsg').textContent = 'VR did not start: ' + e.message; } }
renderer.xr.addEventListener('sessionstart', () => { held[2] = null; look.yaw = 0; flatTables(); settle = 4; thin(job.field, true); document.body.classList.add('xr'); renderPanel(); });
renderer.xr.addEventListener('sessionend', () => { document.body.classList.remove('xr'); thin(job.field, false); flatTables(); H.off = 0; resize(); if (BM.X.on) BM.layout(); else goTo(side()); });
$('vr').onclick = enter; $('menu').onclick = () => { audio(); click('menu'); };
(async () => { let ok = false; try { ok = await navigator.xr?.isSessionSupported('immersive-vr'); } catch {} $('vr').hidden = !ok; $('vrmsg').textContent = ok ? '' : window.self !== window.top ? 'Screen version. VR needs the hosted copy of this lesson.' : 'On a Quest 3, open this page in the headset browser to play in VR.'; })();
resize(); flatTables(); load(0); S.menu = true; S.started = false; renderPanel();
window.lesson = { BM, gfx, sound, get job() { return job; }, get jobT() { return jobT; }, go: i => { S.menu = false; load(i); }, over: () => ghosts.filter(g => g.userData.slot).indexOf(ctl.flat), H, tracks, groups, get sign() { if (BM.X.on) return floatSign; return floatSign.m.visible ? floatSign : stations[cur() ? side() : 'out'].sign; }, S, get steps() { return steps; }, lessons, look, floatSign, probe: w => { const o = headPos(); return target(new THREE.Ray(o, w.clone().sub(o).normalize()))?.part?.userData.part; }, signs, stations, B, rig, camera, renderer, options: () => options.filter(o => o.userData.o), ghosts: () => ghosts.filter(g => g.userData.slot), aimAt: k => { const m = ghosts.filter(g => g.userData.slot)[k], l = ghosts.find(g => g.userData.of === m); return l ? l.getWorldPosition(V()) : m.geometry.boundingBox.getCenter(V()); }, where: () => where, moving: () => moving, scene };
