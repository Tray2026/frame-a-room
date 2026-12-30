// Build mode: draws the plan, turns pointing into edits, and supplies the panel. main.js owns the camera, controllers and sign.
import * as THREE from 'three';
import { I, GROUND, baseMat, box } from './world.js';
import { modes, info, join, finishGeo, cellGeo, finFloor, rail } from './parts.js';
import { twin, look, quality, onQuality, filmOn } from './gfx.js';
import { grass, thin } from './nature.js';
import { places, buildPlace } from './places.js';
import { Plan, example, NX, NZ, X0, Z0, C, mid } from './plan.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), SMALL = 1 / 12, LOTY = -5.7;
const m4 = (x, y, z, th = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(V(x * I, y * I, z * I), new THREE.Quaternion().setFromAxisAngle(UP, th), V(sx, sy, sz));
const FADE = { shell: .1, frame: .35, roof: .08 }, BEAD = { elec: '#ffd21a', water: '#2c8fe0', hot: '#e0402c', drain: '#8a6d3b', air: '#7fd8ff', ret: '#ff9a4a', fire: '#2c8fe0' };

export function createBuild(o) {
  const { scene, inXR, snd, tween, dirty, renderPanel, place, warp, toLesson, H, sun, mood, headPos } = o;
  const X = { on: false, m: 0, p: null, page: 'start', cat: 0, tool: null, lvl: 0, rot: 0, xray: false, life: false, msg: '', hist: [], stroke: null, issue: 0, grab: null, checks: [], hand: 0, env: 'suburb', near: true, turn: 0, busy: false, phys: 0 };
  const orbit = { yaw: .55, pitch: .72, dist: 15 };
  const root = new THREE.Group(), body = new THREE.Group(), roof = new THREE.Group(), ghost = new THREE.Group(), stand = new THREE.Group(); root.add(body, roof, ghost); root.visible = stand.visible = false; scene.add(root, stand);

  /* ---------- lot, grid and stand ---------- */
  const lot = new THREE.Mesh(box(X0 - 6, -X0 + 6, -8, LOTY, Z0 - 6, -Z0 + 6), baseMat.lawn); lot.receiveShadow = true; root.add(lot);
  const gp = []; for (let x = 0; x <= NX; x++) gp.push(X0 + x * C, 0, Z0, X0 + x * C, 0, -Z0); for (let z = 0; z <= NZ; z++) gp.push(X0, 0, Z0 + z * C, -X0, 0, Z0 + z * C);
  const grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(gp.map(v => v * I), 3)), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .55, fog: false })); root.add(grid);
  for (const [g, m] of [[box(-25, 25, 0, 34, -20, 20), 'stud'], [box(-27, 27, 34, 35.3, -22, 22), 'osb']]) { const s = new THREE.Mesh(g, baseMat[m]); s.castShadow = s.receiveShadow = true; stand.add(s); } stand.position.y = GROUND;

  /* ---------- where the lot is ---------- */
  let env = null, envKey = ''; const spot = m => 'frame-a-room-place-' + m;
  function setEnv(save) { const k = X.env + X.m + X.near; if (save) try { localStorage.setItem(spot(X.m), JSON.stringify([X.env, X.near])); } catch {} if (k !== envKey) { env?.dispose(); env = buildPlace(X.env, X.m, X.near); envKey = k; scene.add(env.g); lot.material = env.lot; } env.g.visible = true; thin(env.field, inXR()); mood(places[X.env]); dirty(); }
  const loadEnv = m => { let e = m ? 'city' : 'suburb', n = true; try { const v = JSON.parse(localStorage.getItem(spot(m))); if (v && places[v[0]]) { e = v[0]; n = v[1] !== false; } } catch {} X.env = e; X.near = n; };
  function moveTo(e, n) { warp(() => { X.env = e; X.near = n; setEnv(true); if (X.life) { const h = headPos(); if (!env.free(h.x, h.z)) place(0, 7.4, 0); } draw(); renderPanel(); }); }

  /* ---------- drawing ---------- */
  const geos = {}, geo = (k, f) => geos[k] ??= join(f()), mats = {};
  const mat = (name, layer) => mats[layer + name] ??= (() => { const m = twin(baseMat[name]); m.userData.name = name; m.userData.o = m.opacity; m.userData.t = m.transparent; m.userData.layer = layer; fade(m); return m; })();
  function fade(m) { const f = X.xray && FADE[m.userData.layer], v = f ? Math.min(f, m.userData.o) : m.userData.o, t = m.userData.t || !!f; if (m.transparent !== t) m.needsUpdate = true; m.opacity = v; m.transparent = t; m.depthWrite = !t; }
  const wipe = g => { for (const c of [...g.children]) { g.remove(c); c.dispose?.(); } };
  const itemGeo = id => geo(`i${X.m}${id}`, modes[X.m].items[id].geo), wallGeo = (t, part) => geo(`w${X.m}${t}${part}`, modes[X.m].walls[t][part]);
  // Working from above needs a clear view: hide the roof, the ceilings and any floor above the active one.
  const inner = () => { const k = X.tool && info(X.m, X.tool).kind; return !X.life && (X.page !== 'cat' && X.page !== 'issue' ? false : k !== 'roof' && !['Roof', 'Outside skin', 'Outdoors'].includes(modes[X.m].cats[X.cat][0])); };
  const roofItem = () => X.tool && modes[X.m].items[X.tool.slice(2)]?.at === 'roof' && X.tool[0] === 'i';
  // Wall skins overlap by a hair. Their hidden end faces are collapsed so no seam shows.
  const skinGeo = (t, f) => { const k = `x${X.m}${t}${f}`; if (!geos[k]) for (const { geo: g } of geo(k, () => finishGeo(X.m, t, f))) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) if (Math.abs(n.getX(i)) > .9 && Math.abs(p.getX(i)) > 23.9 * I) p.setXYZ(i, 0, 40 * I, p.getZ(i - i % 3) - .3 * I); } return geos[k]; };
  function draw() {
    const p = X.p, d = p.d, M = p.M, cut = inner() && !roofItem(), max = cut ? X.lvl : 1, by = new Map(), put = (k, g, layer, m) => { const a = by.get(k + layer); if (a) a.ms.push(m); else by.set(k + layer, { g, layer, ms: [m] }); };
    const cg = k => geo('c' + k, cellGeo[k]);
    for (let l = 0; l <= max; l++) {
      const y = l * M.ST; for (const [x, z] of p.cells(l)) {
        const [cx, cz] = mid(x, z), c = p.cell(l, x, z), open = p.isOpen(l, x, z); if (!l) put('slab', cg('slab'), 'shell', m4(cx, 0, cz)); else if (!open) put(X.m ? 'deck' : 'joists', cg(X.m ? 'deck' : 'joists'), 'shell', m4(cx, y, cz));
        if (c.f && !open) { const n = M.floors[c.f][1]; put('f' + n, geo('f' + n, () => finFloor(n)), 'shell', m4(cx, y, cz)); }
        if (c.k && !(cut && l === X.lvl && X.tool !== 'k') && !(l === 0 && p.isOpen(1, x, z))) put('ceil' + X.m, cg('ceil' + X.m), 'shell', m4(cx, y, cz));
        for (const [dx, dz, th] of [[0, 1, 0], [1, 0, Math.PI / 2], [0, -1, Math.PI], [-1, 0, -Math.PI / 2]]) { if (p.cell(l, x + dx, z + dz)) continue; const k = l ? 'rim' + X.m : 'lip'; put(k, cg(k), 'shell', m4(cx + dx * 24, y, cz + dz * 24, th)); }
        if (!l) for (const [dx, dz, th] of [[1, 1, 0], [1, -1, Math.PI / 2], [-1, -1, Math.PI], [-1, 1, -Math.PI / 2]]) if (!p.cell(0, x + dx, z) && !p.cell(0, x, z + dz) && !p.cell(0, x + dx, z + dz)) put('nib', cg('nib'), 'shell', m4(cx + dx * 24, 0, cz + dz * 24, th));
      }
      const vs = {}; for (const e in d.w[l]) {
        const w = d.w[l][e], W = M.walls[w.t], f = p.frame(e), m = m4(f.cx, y, f.cz, f.th); put('w' + w.t, wallGeo(w.t, 'core'), 'frame', m); if (W.fill) put('wf' + w.t, wallGeo(w.t, 'fill'), 'shell', m);
        for (const s of ['a', 'b']) if (w[s]) { const q = p.frame(e, s); put('x' + w.t + w[s], skinGeo(w.t, w[s]), 'shell', m4(q.cx, y, q.cz, q.th, 1.0025)); }
        if (w.n && !W.hard) { const h = W.hole, k = 'n' + w.t; put(k, geo(k + X.m, () => (h ? [[-23, h[0] - 2, 2, M.H - 4], [h[1] + 2, 23, 2, M.H - 4]] : [[-23, 23, 2, M.H - 4]]).filter(a => a[1] - a[0] > 1).map(a => ['insul', box(...a, -1.4, 1.4)])), 'shell', m); }
        const [o2, ex, ez] = e.split(','), a = +ex, b = +ez; ((vs[`${a},${b}`] ??= {})[o2 === 'h' ? 'E' : 'S'] = e); ((vs[o2 === 'h' ? `${a + 1},${b}` : `${a},${b + 1}`] ??= {})[o2 === 'h' ? 'W' : 'N'] = e);
      }
      // Corner posts close the notch where two walls meet.
      for (const k in vs) { const v = vs[k]; if ((v.E && v.W) || (v.N && v.S) || !(v.E || v.W) || !(v.N || v.S)) continue; const [a, b] = k.split(',').map(Number), sx = v.E ? 1 : -1, sz = v.S ? 1 : -1, eh = v.E || v.W, wh = d.w[l][eh], wv = d.w[l][v.N || v.S], W = M.walls[wh.t], W2 = M.walls[wv.t], fin = wh[sz > 0 ? 'a' : 'b'], F = M.fins[fin], out = !p.cell(l, sx > 0 ? a - 1 : a, sz > 0 ? b - 1 : b);
        const t = F ? F.t + (F.lap ? .3 : .1) : .1, tx = W2.hf + t, tz = W.hf + t, n = F ? (F.lap ? 'trim' : F.mat) : W.bare ? 'alum' : W.hard ? 'blockwall' : X.m ? 'duct' : 'stud', gk = `p${sx}${sz}${tx}${tz}${W.hf}${W2.hf}${n}${out}`; put(gk, geo(gk + X.m, () => [[n, box(sx > 0 ? -tx : -W2.hf, sx > 0 ? W2.hf : tx, 0, M.H, sz > 0 ? -tz : -W.hf, sz > 0 ? W.hf : tz)]]), F ? 'shell' : 'frame', m4(X0 + a * C, y, Z0 + b * C)); }
      if (d.r.s && !cut) { const R = p.region(l); for (const [x, z] of R) { const [cx, cz] = mid(x, z); if (X.m) put('flat', cg('flat'), 'roof', m4(cx, y + M.H, cz)); else put('tie', cg('tie'), 'frame', m4(cx, y, cz)); } if (X.m) for (const [e, s] of p.outline(l)) { if (!R.some(r => r.join() === p.sides(e)[s].join())) continue; const f = p.frame(e, s === 'a' ? 'b' : 'a'); put('parapet', cg('parapet'), 'roof', m4(f.cx, y + M.H, f.cz, f.th)); } }
    }
    for (const it of d.i) { if (it.hide) continue; const D = M.items[it.p]; if (D.at === 'roof' ? cut || !d.r.s : D.at !== 'ground' && it.l > max) continue; const q = p.pose(it); put('i' + it.p, itemGeo(it.p), 'item', m4(q.x, q.y, q.z, q.th)); if (it.p === 'stairs' && max && p.stairCells(it).over.every(c => p.cell(1, ...c))) put('rail', geo('rail' + X.m, () => rail(D.cells * C, M.ST, X.m ? 'metal' : 'trim')), 'item', m4(q.x, 0, q.z, q.th)); }
    X.runs = p.routes(); const lim = (max + 1) * M.ST - 1; for (const r of X.runs) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i]; if (cut && Math.min(a[1], b[1]) > lim) continue; if (cut && r.sys === 'air') continue; const u = V(...a).multiplyScalar(I), v = V(...b).multiplyScalar(I), L = u.distanceTo(v); if (L < .005) continue;
      const g = r.box ? geo('ubox', () => [['duct', new THREE.BoxGeometry(2, 1, 1.7)]]) : geo('rod' + r.col, () => [[r.col, new THREE.CylinderGeometry(1, 1, 1, 8)]]); put(r.box ? 'ubox' : 'rod' + r.col, g, 'sys', new THREE.Matrix4().compose(u.clone().add(v).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(UP, v.clone().sub(u).normalize()), V(r.r * I, L + (r.box ? r.r * I : 0), r.r * I))); }
    corners(p, max, cut, put); lawn(p); dim(d.r.s && !cut);
    wipe(body); for (const { g, layer, ms } of by.values()) for (const part of g) { const n = new THREE.InstancedMesh(part.geo, mat(part.mat, layer), ms.length); ms.forEach((m, i) => n.setMatrixAt(i, m)); n.computeBoundingSphere(); n.castShadow = part.mat !== 'glass' && part.mat !== 'ao' && !(X.xray && FADE[layer]); n.receiveShadow = part.mat !== 'ao'; if (part.mat === 'ao') n.renderOrder = 1; body.add(n); }
    roof.visible = !!d.r.s && !X.m && !cut; if (roof.visible) drawRoof(); grid.position.y = (X.lvl ? M.ST + 1 : LOTY + .3) * I; grid.visible = !!X.tool && !X.xray || !p.cells(0).length; dirty();
  }
  // Soft dark edges where surfaces meet. The film pass on computers does this by itself.
  const strip = (x0, x1, P0, P1, a) => { const g = new THREE.BufferGeometry(), q = [[x0, P0], [x1, P0], [x1, P1], [x0, P0], [x1, P1], [x0, P1]]; g.setAttribute('position', new THREE.Float32BufferAttribute(q.flatMap(([x, [y, z]]) => [x * I, y * I, z * I]), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.flatMap(() => [0, 1, 0]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.flatMap(() => [0, 0]), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(q.flatMap(([, v]) => [1, 1, 1, v === P0 ? a : 0]), 4)); return g; };
  const raw = {}, aoGeo = (k, f) => raw[k] ??= [{ mat: 'ao', geo: f() }], joinAo = gs => { const g = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'uv', 'color']) { const s = gs[0].attributes[n].itemSize; g.setAttribute(n, new THREE.Float32BufferAttribute(gs.flatMap(q => [...q.attributes[n].array]), s)); } return g; };
  const blob = () => { const P = [], C2 = [], n = 6, f = (i, j) => { const x = i / n * 2 - 1, z = j / n * 2 - 1, r = Math.hypot(Math.max(0, Math.abs(x) - .45), Math.max(0, Math.abs(z) - .45)) / .55; P.push(x * .62 * I, 0, z * .62 * I); C2.push(1, 1, 1, .5 * Math.max(0, 1 - r) ** 1.5); }; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (const [a, b] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) f(i + a, j + b); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C2, 4)); return g; };
  function corners(p, max, cut, put) {
    if (filmOn() || !quality.high || X.xray) return; const M = p.M; for (let l = 0; l <= max; l++) for (const e in p.d.w[l]) { const w = p.d.w[l][e], W = M.walls[w.t]; if (!W.hard && !w.a && !w.b || W.door) continue; for (const s of ['a', 'b']) { const q = p.frame(e, s), F = M.fins[w[s]], z = W.hf + (F ? F.t : 0) + .3, inn = p.inside(l, e, s), top = l * M.ST, at = m4(q.cx, top, q.cz, q.th); if (inn) { const ce = !cut && p.cell(l, ...p.sides(e)[s])?.k, k = `ai${X.m}${z}${!!ce}`; put(k, aoGeo(k, () => joinAo([strip(-24, 24, [.7, z], [.7, z + 15], .5), strip(-24, 24, [.6, z + .2], [15, z + .2], .4), ...(ce ? [strip(-24, 24, [M.ceil - .7, z], [M.ceil - .7, z + 15], .45), strip(-24, 24, [M.ceil - .6, z + .2], [M.ceil - 15, z + .2], .4)] : [])])), 'shell', at); } else if (!l && !p.cell(0, ...p.sides(e)[s])) { const k = `ao${X.m}${z}`; put(k, aoGeo(k, () => joinAo([strip(-24, 24, [LOTY + .4, z], [LOTY + .4, z + 26], .55), strip(-24, 24, [-3, z + 1.2], [18, z + 1.2], .35)])), 'shell', at); } } }
    for (const it of p.d.i) { const D = M.items[it.p]; if (it.hide || D.at !== 'floor' && !(D.at === 'ground' && !D.flat) || it.l > max) continue; const q = p.pose(it), y = D.at === 'ground' ? LOTY + .5 : it.l * M.ST + .75; put('blob', aoGeo('blob', blob), 'shell', m4(q.x, y, q.z, q.th, D.size[0] * 1.15, 1, D.size[2] * 1.15)); }
  }
  // Rooms under a roof get less light from the sky.
  const INDOOR = /^(p[A-Z]|tile|ceil|drywall|plank|carpet|sealed|cabinet|counter|linen|sofa|fabric|tile|white|black|mastic)/; let dark = false;
  const dimOne = m => { if (m.isMeshStandardMaterial && INDOOR.test(m.userData.name)) { m.envMap = look.env; m.envMapIntensity = !dark ? 1 : /^(ceil|drywall)/.test(m.userData.name) ? 1.5 : .62; } }, dim = v => { dark = v; Object.values(mats).forEach(dimOne); }; look.listeners.push(() => Object.values(mats).forEach(dimOne));
  // Grass on the open part of the lot.
  let blades = null, bladeKey = ''; function lawn(p) { const on = quality.high && env && ['lawn'].includes(places[X.env].lot) && (X.life || !inXR()), g = p.d.i.filter(i => p.M.items[i.p].at === 'ground' && p.M.items[i.p].flat).map(i => p.bounds(i)), k = on ? JSON.stringify([Object.keys(p.d.c[0]).sort(), g, X.env]) : ''; if (k === bladeKey) return; bladeKey = k; if (blades) { root.remove(blades); blades.dispose(); blades = null; } if (!on) return; blades = grass(quality.post ? 9000 : 3500, [X0 * I, -X0 * I, Z0 * I, -Z0 * I], LOTY * I, '#93b356', (x, z) => { x /= I; z /= I; const c = cellOf({ x: Math.max(X0, Math.min(-X0 - 1, x)), z: Math.max(Z0, Math.min(-Z0 - 1, z)) }); return !p.cell(0, ...c) && !g.some(b => x > b.x0 - 2 && x < b.x1 + 2 && z > b.z0 - 2 && z < b.z1 + 2); }); root.add(blades); thin(blades, inXR()); }
  onQuality.push(h => { if (env?.field) env.field.visible = h; if (X.on) { roofSig = ''; draw(); } });
  // The ceiling light that shines on this spot, if there is one.
  const lampAt = h => { let b = null, d = 4.2; for (const i of X.p.d.i) if (i.p === 'light') { const q = X.p.pose(i), v = V(q.x * I, (q.y - 9) * I, q.z * I), k = Math.hypot(v.x - h.x, v.z - h.z); if (k < d && v.y > h.y - .4 && v.y < h.y + 2) { d = k; b = v; } } return b; };
  // Pitched roofs over any floor plan: height rises with distance from the edge of the building.
  let roofSig = '';
  function drawRoof() {
    const p = X.p, d = p.d, M = p.M, sideFin = Object.values(d.w[0]).flatMap(w => [w.a, w.b]).map(f => M.fins[f]).find(f => f?.kind === 'ext' && f.over), gm = sideFin ? sideFin.mat : 'osb', sig = JSON.stringify([d.c.map(c => Object.keys(c).sort()), d.r, gm, X.xray]); if (sig === roofSig && roof.children.length) return; roofSig = sig; for (const c of [...roof.children]) { roof.remove(c); c.geometry.dispose(); }
    const T = { top: [], und: [], end: [] }, S = 24, P = (i, y, j) => [X0 + i * S, y, Z0 + j * S], quad = (L, a, b, c, e) => L.push(a, b, c, a, c, e);
    for (const l of [0, 1]) {
      const R = p.region(l); if (!R.length) continue; const y0 = l * M.ST + M.H + 7, inn = (i, j) => !!p.cell(l, Math.floor(i / 2), Math.floor(j / 2)), top = (i, j) => inn(i, j) && !p.cell(l + 1, Math.floor(i / 2), Math.floor(j / 2)), sq = []; for (let i = -2; i < NX * 2 + 2; i++) for (let j = -2; j < NZ * 2 + 2; j++) sq.push([i, j, inn(i, j)]);
      const cheb = (px, pz, want) => { let m = 99; for (const [i, j, k] of sq) if (k === want) { const v = Math.max(i - px, px - i - 1, j - pz, pz - j - 1, 0); if (v < m) m = v; } return m; }, hip = (px, pz) => { const a = cheb(px, pz, false); return a > 0 ? a : -cheb(px, pz, true); };
      const gz = d.r.s === 'gz', I2 = (i, j) => gz ? inn(j, i) : inn(i, j), run = (i, j) => { for (const n of [i, i - 1, i + 1]) for (const t of [j, j - 1, j + 1]) if (I2(n, t)) { let a = t, b = t; while (I2(n, a - 1)) a--; while (I2(n, b + 1)) b++; return [a, b + 1]; } return null; };
      const near = (i, j) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (inn(i + a, j + b)) return true; return false; }, q = {};
      for (const [i, j] of sq) { if (!(top(i, j) || (!inn(i, j) && near(i, j)))) continue; let h; if (d.r.s === 'hip') h = [hip(i, j), hip(i + 1, j), hip(i + 1, j + 1), hip(i, j + 1)]; else { const r = gz ? run(j, i) : run(i, j); if (!r) continue; const f = v => Math.min(v - r[0], r[1] - v); h = gz ? [f(i), f(i + 1), f(i + 1), f(i)] : [f(j), f(j), f(j + 1), f(j + 1)]; } q[i + ',' + j] = { h: h.map(v => y0 + v * 12), i, j, c: d.r.s === 'hip' ? y0 + hip(i + .5, j + .5) * 12 : null, in: inn(i, j) }; }
      for (const k in q) { const { h, i, j, c } = q[k], a = [P(i, h[0], j), P(i + 1, h[1], j), P(i + 1, h[2], j + 1), P(i, h[3], j + 1)], low = a.map(v => [v[0], v[1] - 6, v[2]]), flip = c !== null && Math.abs((h[0] + h[2]) / 2 - c) > .1; for (const [L, v] of [[T.top, a], [T.und, low]]) if (flip) L.push(v[1], v[0], v[3], v[1], v[3], v[2]); else L.push(v[0], v[3], v[2], v[0], v[2], v[1]);
        for (const [di, dj, s, t] of [[0, -1, 0, 1], [1, 0, 1, 2], [0, 1, 2, 3], [-1, 0, 3, 0]]) { const n = q[`${i + di},${j + dj}`]; if (!n) quad(T.und, a[s], a[t], low[t], low[s]); else { const o1 = n.h[(s + 3 - (di || dj ? 0 : 0)) % 4]; const g = { '0,-1': [3, 2], '1,0': [0, 3], '0,1': [1, 0], '-1,0': [2, 1] }[`${di},${dj}`], y1 = n.h[g[0]], y2 = n.h[g[1]]; if (a[s][1] - y1 > .1 || a[t][1] - y2 > .1) quad(T.end, a[s], a[t], [a[t][0], Math.min(y2, a[t][1]), a[t][2]], [a[s][0], Math.min(y1, a[s][1]), a[s][2]]); }
          // Triangular wall under a gable end.
          if (d.r.s !== 'hip' && q[k].in && (gz ? dj : di) && !inn(i + di, j + dj)) { const b = y0 - 7; quad(T.end, low[s], low[t], [a[t][0], b, a[t][2]], [a[s][0], b, a[s][2]]); } } }
    }
    for (const [L, m] of [[T.top, d.r.c], [T.und, 'trim'], [T.end, gm]]) { if (!L.length) continue; const g = new THREE.BufferGeometry(), pos = L.flat().map(v => v * I), uv = L.flatMap(v => m === gm ? [(v[0] + v[2]) * I, v[1] * I] : [v[0] * I, v[2] * I]); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); for (let i = 0; i < L.length; i += 3) { const a = V(...L[i]), n = V(...L[i + 1]).sub(a).cross(V(...L[i + 2]).sub(a)); if (m !== gm && Math.abs(n.x) > Math.abs(n.z)) for (let k = 0; k < 3; k++) uv.splice((i + k) * 2, 2, L[i + k][2] * I, L[i + k][0] * I); } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const mm = mat(m, 'roof'); mm.side = THREE.DoubleSide; const n = new THREE.Mesh(g, mm); n.castShadow = !X.xray; n.receiveShadow = true; roof.add(n); }
  }

  /* ---------- preview ---------- */
  const okM = new THREE.MeshBasicMaterial({ color: '#1fa35a', transparent: true, opacity: .5, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), noM = okM.clone(); noM.color.set('#e0402c'); const unit = new THREE.BoxGeometry(I, I, I);
  let gKey = ''; function preview(t) { const k = t ? t.k + t.ok : ''; if (k === gKey) return; gKey = k; wipe(ghost); if (!t) return; for (const [g, m] of t.g) for (const part of g) { const n = new THREE.Mesh(part.geo, t.ok ? okM : noM); n.matrixAutoUpdate = false; n.matrix.copy(m); n.renderOrder = 3; ghost.add(n); } }
  const slabG = (x0, x1, z0, z1, y, h) => [[{ geo: unit }], m4((x0 + x1) / 2, y + h / 2, (z0 + z1) / 2, 0, x1 - x0, h, z1 - z0)];
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(8 * I), new THREE.MeshBasicMaterial({ color: '#ff6a13', depthTest: false, transparent: true, opacity: .9, fog: false })); beacon.renderOrder = 6; beacon.visible = false; root.add(beacon);

  /* ---------- pointing. Rays are in inches, in the plan's own space. ---------- */
  const local = r => { root.updateMatrixWorld(); const q = r.clone().applyMatrix4(root.matrixWorld.clone().invert()); q.origin.divideScalar(I); return q; };
  const plane = (r, y) => { const t = (y - r.origin.y) / r.direction.y; if (!(t > 0) || t > 3000) return null; const v = r.at(t, V()); v.t = t; return v; };
  const inLot = (v, m = 0) => v && Math.abs(v.x) <= -X0 + m && Math.abs(v.z) <= -Z0 + m, cellOf = v => [Math.floor((v.x - X0) / C), Math.floor((v.z - Z0) / C)];
  function wallHit(r, l, want) { const p = X.p, M = p.M; let best = null; for (const e in p.d.w[l]) for (const s of ['a', 'b']) { if (!want(e, s)) continue; const f = p.frame(e, s), k = r.direction.x * f.nx + r.direction.z * f.nz; if (k > -.02) continue; const hf = M.walls[p.d.w[l][e].t].hf + .6, t = ((f.cx + f.nx * hf - r.origin.x) * f.nx + (f.cz + f.nz * hf - r.origin.z) * f.nz) / k; if (t < 0 || t > 3000) continue; const v = r.at(t, V()), u = (v.x - f.cx) * f.ax + (v.z - f.cz) * f.az, y = v.y - l * M.ST; if (Math.abs(u) > 24 || y < 0 || y > M.H) continue; if (!best || t < best.t) best = { t, e, s, u, y, v, f }; } return best; }
  function itemHit(r) { let best = null; const cut = inner(); for (const it of X.p.d.i) { const D = X.p.M.items[it.p]; if (D.at !== 'ground' && (cut ? it.l !== X.lvl || D.at === 'roof' : false)) continue; const b = X.p.bounds(it), g = D.thin || D.at === 'ceil' ? 1.5 : 0, v = r.intersectBox(new THREE.Box3(V(b.x0 - g, b.y0 - g, b.z0 - g), V(b.x1 + g, b.y1 + g, b.z1 + g)), V()); if (v) { const t = v.distanceTo(r.origin); if (!best || t < best.t) best = { t, it, b }; } } return best; }
  const boxG = b => slabG(b.x0 - .5, b.x1 + .5, b.z0 - .5, b.z1 + .5, b.y0 - .5, b.y1 - b.y0 + 1);
  const LINE = ['wall', 'block', 'stud', 'glassw'];
  function aim(r, id = X.tool) {
    const p = X.p, M = p.M, l = X.lvl, y = l * M.ST;
    if (id === 'erase') {
      const a = itemHit(r), w = wallHit(r, l, () => true), f = plane(r, y), c = f && inLot(f) && p.cell(l, ...cellOf(f)) ? { t: f.t, c: cellOf(f) } : null, n = [a, w, c].filter(Boolean).sort((q, s) => q.t - s.t)[0]; if (!n) return null;
      if (n.it) return { t: n.t, ok: false, del: 1, k: 'd' + p.d.i.indexOf(n.it), g: [boxG(n.b)], do: () => p.removeItem(n.it) }; if (n.e) { const q = p.frame(n.e); return { t: n.t, ok: false, del: 1, k: 'd' + n.e, g: [[wallGeo(p.d.w[l][n.e].t, 'core'), m4(q.cx, y, q.cz, q.th, 1.01, 1.01, 1.05)]], do: () => p.removeWall(l, n.e) }; } const [x, z] = mid(...n.c); return { t: n.t, ok: false, del: 1, k: 'd' + n.c, g: [slabG(x - 24, x + 24, z - 24, z + 24, y, 1.5)], do: () => p.removeCell(l, ...n.c) };
    }
    const D = info(X.m, id), v = id[0] === 'i' ? null : D.v, st = X.stroke;
    if (['cell', 'fin', 'under'].includes(D.kind)) {
      let f = plane(r, D.kind === 'under' && r.direction.y > 0 ? y + M.H : y); if (st?.c && f) { f.x = Math.max(X0 + 1, Math.min(-X0 - 1, f.x)); f.z = Math.max(Z0 + 1, Math.min(-Z0 - 1, f.z)); } if (!inLot(f)) return null; const c = cellOf(f), s = st?.c || c, a = [Math.min(s[0], c[0]), Math.max(s[0], c[0]), Math.min(s[1], c[1]), Math.max(s[1], c[1])], cs = []; for (let x = a[0]; x <= a[1]; x++) for (let z = a[2]; z <= a[3]; z++) cs.push([x, z]);
      const good = D.kind === 'cell' ? cs.filter(q => !l || p.cell(0, ...q)) : cs.filter(q => D.kind === 'fin' ? p.floor(l, ...q) : p.cell(l, ...q)); return { t: f.t, c, k: id + a + l, ok: good.length > 0, msg: D.kind === 'cell' ? 'Floor 2 needs floor 1 below it.' : 'Lay the floor first.', g: [slabG(X0 + a[0] * C, X0 + a[1] * C + C, Z0 + a[2] * C, Z0 + a[3] * C + C, D.kind === 'under' ? y + M.H - 4 : y, 2)], do: () => good.forEach(q => { if (D.kind === 'cell') p.setCell(l, ...q); else p.cell(l, ...q)[D.kind === 'fin' ? 'f' : 'k'] = D.kind === 'fin' ? v : 1; if (D.kind === 'cell') p.prune(); }) };
    }
    if (D.kind === 'edge') {
      const f = plane(r, y), w = !st?.e && wallHit(r, l, () => true); let e, t; if (w && (!f || w.t < f.t)) { e = w.e; t = w.t; } else { if (!inLot(f, 12)) return null; t = f.t; const gx = (f.x - X0) / C, gz = (f.z - Z0) / C, vx = Math.round(gx), hz = Math.round(gz), cx = Math.max(0, Math.min(NX - 1, Math.floor(gx))), cz = Math.max(0, Math.min(NZ - 1, Math.floor(gz))); e = Math.abs(gx - vx) < Math.abs(gz - hz) ? `v,${vx},${cz}` : `h,${cx},${hz}`; if (st?.e) { const [o1, a, b] = st.e.split(','); e = o1 === 'h' ? `h,${cx},${b}` : `v,${a},${cz}`; } }
      let es = [e]; if (st?.e && LINE.includes(v)) { const [o1, a, b] = st.e.split(','), [, c, d] = e.split(','); es = []; if (o1 === 'h') for (let i = Math.min(a, c); i <= Math.max(a, c); i++) es.push(`h,${i},${b}`); else for (let i = Math.min(b, d); i <= Math.max(b, d); i++) es.push(`v,${a},${i}`); }
      const good = es.filter(q => !p.canWall(l, q, v)), show = good.length ? good : es; return { t, e, k: id + show + l, ok: good.length > 0, msg: p.canWall(l, es[0], v), g: show.flatMap(q => { const n = p.frame(q); return ['core', 'fill'].filter(a => M.walls[v][a]).map(a => [wallGeo(v, a), m4(n.cx, y, n.cz, n.th, 1, 1, 1.04)]); }), do: () => { good.forEach(q => p.setWall(l, q, v)); p.prune(); } };
    }
    if (D.kind === 'face' || D.kind === 'ins') {
      const ext = D.side === 'ext', w = wallHit(r, l, (e, s) => D.kind === 'ins' ? p.exterior(l, e) : p.inside(l, e, s) !== ext); if (!w) return null; const msg = D.kind === 'ins' ? p.canIns(l, w.e) : p.canFace(l, w.e, w.s, v), W = p.d.w[l][w.e], q = w.f; if (msg === '-') return { t: w.t, k: 'same', ok: true, g: [] };
      return { t: w.t, k: id + w.e + w.s + l, ok: !msg, msg, g: [[D.kind === 'ins' || M.walls[W.t].bare ? wallGeo(W.t, 'core') : skinGeo(W.t, v), m4(q.cx, y, q.cz, q.th, 1, 1, 1.02)]], do: () => { if (D.kind === 'ins') W.n = 1; else W[w.s] = v; } };
    }
    if (D.kind === 'roof') { const f = plane(r, y); if (!f || !inLot(f)) return null; return { t: f.t, k: id, ok: p.cells(0).length > 0, msg: 'Build something to cover first.', g: [], do: () => setRoof(v) }; }
    // Items
    const sn = (q, s, off = 0) => Math.round((q - off) / s) * s + off, big = q => q.toFixed(1); let it = { p: D.v, l, r: X.rot }, t;
    if (D.at === 'wall') { const w = wallHit(r, l, (e, s) => p.inside(l, e, s)); if (!w) { const f = plane(r, y); return f && inLot(f) ? { t: f.t, ok: false, k: 'w', g: [], msg: 'This goes on a wall. Point at an inside wall.' } : null; } t = w.t; const lim = 24 - Math.min(23, D.size[0] / 2); it = { p: D.v, l, e: w.e, s: w.s, u: D.size[0] > 24 ? sn(w.u, 4) : Math.max(-lim, Math.min(lim, sn(w.u, 4))) }; if (D.size[0] > 24 && p.blocked(it)) for (const u of [0, Math.sign(w.u) * lim]) if (!p.blocked({ ...it, u })) { it.u = u; break; } }
    else {
      let f = D.at === 'roof' ? null : plane(r, D.at === 'ground' ? -6 : D.at === 'ceil' && r.direction.y > 0 ? y + M.ceil : y); if (D.at === 'roof') { for (const k of [1, 0]) { const q = plane(r, k * M.ST + M.H + 8); if (inLot(q) && p.region(k).some(a => a.join() === cellOf(q).join())) { f = q; it.l = k; break; } } f ||= plane(r, M.H); } if (D.at === 'ground') it.l = 0;
      const ins = (e, s) => p.inside(l, e, s), wl = D.back && D.at === 'floor' ? wallHit(r, l, ins) : null; let px, pz; if (wl && (!f || wl.t < f.t)) { t = wl.t; px = wl.v.x + wl.f.nx * 2; pz = wl.v.z + wl.f.nz * 2; } else { if (!inLot(f, 6)) return null; t = f.t; px = f.x; pz = f.z; }
      if (D.at === 'stairs') { const odd = X.rot % 2, n = D.cells; it.x = odd ? (n % 2 ? sn(px, C, 24) : sn(px, C)) : sn(px, C, 24); it.z = odd ? sn(pz, C, 24) : (n % 2 ? sn(pz, C, 24) : sn(pz, C)); }
      else {
        const s = D.snap || (D.at === 'ceil' ? 12 : 3); it.x = sn(px, s, D.off || 0); it.z = sn(pz, s, D.off || 0); if (p.m === 0 && D.at === 'ground' && D.flat || D.p === 'path') { it.x = sn(px, 24); it.z = sn(pz, 24); }
        // Snap the back against the nearest wall. Ramps snap to the outside of a wall.
        if (D.back || D.hug) { let b = null; for (const e in p.d.w[l]) for (const q of ['a', 'b']) { if (p.inside(l, e, q) === !!D.hug) continue; const w = p.frame(e, q), n = (px - w.cx) * w.nx + (pz - w.cz) * w.nz, u = (px - w.cx) * w.ax + (pz - w.cz) * w.az; if (n < -1 || n > (D.hug ? 70 : D.size[2] / 2 + 14) || Math.abs(u) > 24) continue; if (!b || n < b.n) b = { n, w, e }; }
          if (b) { const w = b.w, off = D.hug ? 6.4 + D.size[2] / 2 : M.walls[p.d.w[l][b.e].t].hf + .7 + D.size[2] / 2; it.r = ((Math.round(w.th / (Math.PI / 2)) % 4) + 4) % 4; if (w.nx) { it.x = w.cx + w.nx * off; if (D.hug) it.z = w.cz; } else { it.z = w.cz + w.nz * off; if (D.hug) it.x = w.cx; } if (!D.hug && p.blocked(it)) for (const k of [3, -3, 6, -6, 9, -9, 12, -12]) { const n = { ...it, [w.nx ? 'z' : 'x']: it[w.nx ? 'z' : 'x'] + k }; if (!p.blocked(n)) { it = n; break; } } } }
      }
    }
    const msg = p.blocked(it), q = p.pose(it); return { t, ok: !msg, msg, it, k: id + big(q.x) + big(q.y) + big(q.z) + q.th, g: [[itemGeo(D.v), m4(q.x, q.y, q.z, q.th)]], do: () => p.put(it) };
  }

  /* ---------- editing ---------- */
  const store = m => 'frame-a-room-build-' + m, load = m => { try { const d = JSON.parse(localStorage.getItem(store(m))); return Plan.valid(d, m) ? d : null; } catch { return null; } };
  const keep = () => { try { localStorage.setItem(store(X.m), JSON.stringify(X.p.d)); } catch {} };
  const refresh = () => { X.checks = X.p.inspect(); mark(); draw(); renderPanel(); }, snap = () => JSON.stringify(X.p.d);
  function change(f) { const a = snap(), r = f(); if (snap() === a) return r; if (!X.stroke?.saved) { X.hist.push(a); if (X.hist.length > 60) X.hist.shift(); if (X.stroke) X.stroke.saved = 1; } keep(); refresh(); return r; }
  function setRoof(v) { const R = X.p.M.roofs[v]; if (R.cover) { X.p.d.r.c = v; X.p.d.r.s ||= 'gx'; } else X.p.d.r.s = R.shape; X.p.prune(); }
  const say = (m, good = false) => { if (X.msg !== m) { X.msg = m; X.good = good; renderPanel(); } }, fails = () => X.checks.filter(c => !c.ok);
  function mark() { const c = X.page === 'issue' && fails()[X.issue]; beacon.visible = !!c?.at; if (c?.at) beacon.position.set(...c.at.map(v => v * I)); }
  function doAll() {
    const p = X.p, D = info(X.m, X.tool), v = D.v; let n = 0, why = ''; const T = (e, f) => { if (!e) { f(); n++; } else if (e !== '-') why ||= e; };
    change(() => { for (const l of [0, 1]) { if (D.kind === 'edge') for (const [e] of p.outline(l)) { if (!p.d.w[l][e]) T(p.setWall(l, e, v), () => {}); } if (D.kind === 'ins') for (const e in p.d.w[l]) if (p.exterior(l, e) && !p.M.walls[p.d.w[l][e].t].bare) T(p.canIns(l, e), () => p.d.w[l][e].n = 1);
      if (D.kind === 'face') for (const e in p.d.w[l]) for (const s of ['a', 'b']) if (!p.M.walls[p.d.w[l][e].t].bare && p.inside(l, e, s) === (D.side === 'int') && !(v === 'wrap' && (p.M.walls[p.d.w[l][e].t].hard || p.d.w[l][e][s]))) T(p.canFace(l, e, s, v), () => p.d.w[l][e][s] = v);
      if (D.kind === 'fin' || D.kind === 'under') for (const c of p.cells(l)) { p.cell(l, ...c)[D.kind === 'fin' ? 'f' : 'k'] = D.kind === 'fin' ? v : 1; n++; } } }); if (n) { matter(); snd.hit(); } else snd.bad(); say(why || (n ? '' : 'There is nothing left to do here.'));
  }
  // Let the placing sound match what was placed.
  const matter = () => { if (!X.tool) return snd.material('stud'); const D = info(X.m, X.tool), k = D.kind; snd.material(D.mat || (k === 'cell' ? (X.m || !X.lvl ? 'concrete' : 'stud') : k === 'under' ? 'drywall' : k === 'ins' ? 'insul' : k === 'roof' ? (X.m ? 'felt' : 'shingle') : k === 'fin' ? (/carpet/i.test(D.n) ? 'fabric' : /tile|concrete/i.test(D.n) ? 'tile' : 'plank') : k === 'edge' ? (/glass|storefront/i.test(D.n) ? 'glass' : D.hard ? 'cmu' : X.m ? 'duct' : 'stud') : /sink|toilet|tub|shower|lavator/i.test(D.n) ? 'tile' : /tree|bush|plant|flower|garden/i.test(D.n) ? 'dirt' : /sofa|bed|chair|rug/i.test(D.n) ? 'fabric' : /panel|light|unit|heat|air|fridge|range|vent|grille|sprinkler|alarm|pump|meter|rack|thermostat|furnace/i.test(D.n) ? 'metal' : 'stud')); };
  function apply(t) { if (!t) return; if (!t.ok && !t.del) { snd.bad(); say(t.msg || ''); return; } change(t.do); matter(); snd.hit(); say(''); }
  function press(i, r) {
    if (X.busy) return false; X.hand = i; const q = local(r); if (!X.tool) { const h = !['start', 'sure', 'where'].includes(X.page) && itemHit(q), w = h && !X.life && inner() ? null : h && wallHit(q, X.lvl, () => true); if (!h || (w && w.t < h.t - 3) || (h.it.p === 'stairs')) return false; h.it.hide = 1; X.grab = { it: h.it, id: 'i:' + h.it.p }; X.rot = h.it.r || 0; draw(); hover(i, r); snd.tap(); o.pulse(i, .3, 30); say('Let go where you want it.', true); return true; }
    const t = aim(q); if (!t) return false; const D = X.tool !== 'erase' && info(X.m, X.tool); if (!t.ok && !t.del) { apply(t); return inXR(); }
    if (D && ['cell', 'fin', 'under', 'edge'].includes(D.kind)) { X.stroke = { c: t.c, e: t.e }; hover(i, r); return true; } if (D && (D.kind === 'face' || D.kind === 'ins')) { X.stroke = { paint: 1 }; if (t.g.length) apply(t); return true; } X.stroke = { one: 1 }; hover(i, r); return true;
  }
  function release(i, r) {
    if (X.grab) { const { it, id } = X.grab, t = aim(local(r), id); X.grab = null; delete it.hide; gKey = '-'; preview(null); if (t?.ok && t.it) change(() => { const n = X.p.d.i.indexOf(it); X.p.d.i[n] = t.it; X.p.prune(); }); else { snd.bad(); draw(); } snd.hit(); say(t?.ok ? '' : t?.msg || ''); return; }
    const s = X.stroke; if (!s) return; if (!s.paint) { const t = aim(local(r)); if (t) { X.stroke = null; apply(t); o.pulse(i, .7, 50); } } X.stroke = null; gKey = '-'; hover(i, r);
  }
  function hover(i, r) { if (i !== X.hand && !X.stroke && !X.grab) return null; if (i !== X.hand) return null; if (!X.tool && !X.grab) { preview(null); const h = itemHit(local(r)); return h && h.it.p !== 'stairs' ? h.t * I * root.scale.x : null; } const t = aim(local(r), X.grab?.id); preview(t); if (X.stroke?.paint && t?.ok && t.g.length) apply(t); return t ? t.t * I * root.scale.x : null; }
  const leave = () => { if (!X.stroke && !X.grab) preview(null); }, cancel = () => { X.stroke = null; if (X.grab) { delete X.grab.it.hide; X.grab = null; draw(); } preview(null); };
  const turn = () => { X.rot = (X.rot + 1) % 4; gKey = '-'; snd.tap(); };

  /* ---------- run the systems ---------- */
  function run() {
    if (!X.runs.length) return say('Nothing is connected yet. Add a source, such as a breaker panel or a water heater.'); const was = X.xray, list = X.runs.filter(r => r.sys !== 'fire' && r.pts.length > 1).map(r => { const pts = r.sys === 'ret' ? [...r.pts].reverse() : r.pts, c = new THREE.CurvePath(); for (let i = 1; i < pts.length; i++) c.add(new THREE.LineCurve3(V(...pts[i - 1]).multiplyScalar(I), V(...pts[i]).multiplyScalar(I))); return [c, new THREE.Color(BEAD[r.sys]), Math.max(2, Math.round(c.getLength() / .8))]; }), n = list.reduce((a, l) => a + l[2], 0);
    X.busy = true; if (!was) setX(true); const m = new THREE.InstancedMesh(new THREE.SphereGeometry(.05, 8, 6), new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, fog: false }), n), M4 = new THREE.Matrix4(), s = X.life ? 1 : 1.7; m.renderOrder = 5; m.frustumCulled = false; let k = 0; for (const [, c, q] of list) for (let i = 0; i < q; i++) m.setColorAt(k++, c); root.add(m); X.beads = m; say('Yellow is power. Blue is cold water, red is hot. Brown is waste. Pale blue is air.', true);
    tween(9, u => { let j = 0; for (const [c, , q] of list) for (let i = 0; i < q; i++) { const p = c.getPointAt((i / q + u * 9 * .9 / c.getLength()) % 1); m.setMatrixAt(j++, M4.makeScale(s, s, s).setPosition(p)); } m.instanceMatrix.needsUpdate = true; }, () => { root.remove(m); m.geometry.dispose(); m.dispose(); X.busy = false; if (X.on && !was) setX(false); say(''); });
  }
  const setX = v => { X.xray = v; roofSig = ''; Object.values(mats).forEach(fade); draw(); };

  /* ---------- views ---------- */
  const shade = () => { const big = X.life || !inXR(); env?.fake(!big); sun(big ? 26 : 1.1, big ? .03 : .002); };
  function layout() {
    const small = inXR() && !X.life; thin(env?.field, inXR()); thin(blades, inXR()); root.visible = X.on; stand.visible = X.on && small; root.scale.setScalar(small ? SMALL : 1); root.position.set(0, small ? GROUND + (35.3 + 8 * SMALL) * I : 0, 0); root.rotation.y = small ? X.turn : 0; shade();
    if (!X.on) return; if (small) place(0, 1.02, 0); else if (X.life) { X.phys = 0; X.lvl = 0; const e = X.p.outline(0).find(([e]) => X.p.M.walls[X.p.d.w[0][e]?.t]?.door), f = e && X.p.frame(e[0], e[1] === 'a' ? 'b' : 'a'), far = X.m ? 100 : 70; if (f) place((f.cx + f.nx * far) * I, (f.cz + f.nz * far) * I, f.th); else place(0, 7.4, 0); } draw();
  }
  function view(life) { warp(() => { X.life = life; if (life) { X.tool = null; if (X.page === 'cat') X.page = 'main'; } gKey = '-'; preview(null); layout(); renderPanel(); }); }
  // Feet height for a spot, given where the feet are now. Meters.
  function floorAt(x, z, feet) { if (!X.life) return GROUND; let y = GROUND; for (const h of X.p.heights(x / I, z / I)) if (h * I <= feet + .5) y = Math.max(y, h * I); return y; }
  function stand2(feet) { if (!X.life) return; const l = feet > (X.p.M.ST - 24) * I ? 1 : 0; if (l !== X.phys) { X.phys = l; X.lvl = l; draw(); renderPanel(); } }
  const covered = (x, z, feet) => X.life && !!X.p.d.r.s && X.p.heights(x / I, z / I).some(h => Math.abs(h * I - feet) < .5);

  /* ---------- panel ---------- */
  const used = d => d && Object.keys(d.c[0]).length > 0;
  function panel() {
    const M = modes[X.m], P = { pill: 'Menu', title: `${M.name} build`, body: '', note: X.msg, good: X.good, count: '', progress: 0, grid: 2, buttons: [] }, bad = fails(), done = X.checks.length - bad.length, B = (id, label, alt = 1) => ({ id, label, alt }), one = X.p && !X.p.cells(1).length && X.lvl === 0 ? 'Floor 2' : `Floor ${X.lvl ? 1 : 2}`;
    if (X.page === 'start') { const s = used(X.p.d); return { ...P, body: s ? `Your ${M.what} is saved. Keep going, or start another.` : `Design your own ${M.what}. Lay the floor, put up walls, add the systems, then have it inspected.`, buttons: [...(s ? [B('b-go', 'Continue', 0)] : []), B('b-new0', 'Empty lot', s), B('b-new1', 'Framed starter', s), B('b-new2', 'Finished example', s), B('b-where', `Location: ${places[X.env].n}`)] }; }
    if (X.page === 'sure') return { ...P, body: `This replaces your saved ${M.what}.`, buttons: [B('b-yes', 'Replace it', 0), B('b-start', 'Keep mine')] };
    if (X.page === 'where') return { ...P, title: 'Location', body: places[X.env].tip, buttons: [...Object.keys(places).map(k => B('e' + k, (k === X.env ? '✓ ' : '') + places[k].n, 0)), B('b-near', X.near ? 'Neighbors: on' : 'Neighbors: off'), B('b-from', 'Back')] };
    P.progress = done / X.checks.length; P.count = `${done}/${X.checks.length} checks`; P.wide = 1;
    if (X.page === 'cat') {
      const [n, ids] = M.cats[X.cat], D = X.tool && X.tool !== 'erase' ? info(X.m, X.tool) : null, all = D && (['face', 'ins', 'fin', 'under'].includes(D.kind) || (D.kind === 'edge' && LINE.includes(D.v))), rot = D && D.kind === 'item' && D.at !== 'wall';
      P.title = n; P.count = X.p.cells(1).length || X.lvl ? `Floor ${X.lvl + 1}` : ''; P.body = X.tool === 'erase' ? 'Point at something and select it to remove it. Undo brings it back.' : D ? D.tip : 'Pick a part, then point at the lot.'; const cv = D && ids.includes('r:none');
      P.buttons = [...ids.map(id => ({ ...B('p' + id, (id === X.tool && !cv || cv && (id.slice(2) === X.p.d.r.c && X.p.d.r.s || M.roofs[id.slice(2)].shape && M.roofs[id.slice(2)].shape === X.p.d.r.s) ? '✓ ' : '') + info(X.m, id).n, 0) })), ...(rot ? [B('b-turn', 'Turn it')] : []), ...(all ? [B('b-all', 'Do them all')] : []), ...(n === 'Roof' || n === 'Outdoors' ? [] : [B('b-lvl', one)]), B('b-erase', (X.tool === 'erase' ? '✓ ' : '') + 'Erase'), B('b-undo', 'Undo'), B('b-back', 'Back')]; return P;
    }
    if (X.page === 'tools') { P.title = 'Tools'; P.body = 'X-ray shows the pipes, wires and ducts. Run systems sends power, water and air through them.'; P.buttons = [B('b-xray', X.xray ? 'X-ray off' : 'X-ray on', 0), B('b-run', 'Run systems', 0), B('b-lvl', one, 0), B('b-start', 'Start over'), B('b-undo', 'Undo'), B('b-back', 'Back')]; return P; }
    if (X.page === 'issue') { const c = bad[X.issue]; P.title = c ? 'Inspection' : 'Approved'; P.grid = 2; P.wide = 0; if (!c) { P.body = `Every check passes. Your ${M.what} is ready to use. A real inspector checks far more than this game does.`; P.buttons = [B('b-life', X.life ? 'See the whole lot' : 'Step inside', 0), B('b-run', 'Run systems', 0), B('b-back', 'Back')]; return P; }
      P.kicker = `To fix: ${X.issue + 1} of ${bad.length}`; P.body = `${c.t}. ${c.msg}`; P.buttons = [B('b-fix', `Open ${c.cat}`, 0), B('b-next', 'Next item', 0), B('b-learn', 'Go to the lesson'), B('b-back', 'Back')]; return P; }
    P.title = `Your ${M.what}`; P.body = bad.length ? `Next: ${bad[0].t.toLowerCase()}. ${bad[0].msg}` : 'Every check passes. Select Inspect to finish.'; if (X.life) P.body += ' You can grab and move furniture.'; P.buttons = [...M.cats.map((c, i) => B('c' + i, c[0], 0)), B('b-life', X.life ? 'See the lot' : 'Step inside'), B('b-inspect', 'Inspect'), B('b-tools', 'Tools'), B('b-undo', 'Undo'), B('b-where', 'Location')]; return P;
  }
  function click(id) {
    if (X.busy) return; const P = X.p; X.msg = ''; X.good = false; cancel(); gKey = '-';
    if (id[0] === 'c') { X.cat = +id.slice(1); X.page = 'cat'; X.tool = null; }
    else if (id[0] === 'e') { const k = id.slice(1); if (k !== X.env) moveTo(k, X.near); return; }
    else if (id[0] === 'p') { const t = id.slice(1); X.tool = X.tool === t ? null : t; if (X.tool && info(X.m, t).kind === 'roof') { if (!P.cells(0).length) X.msg = 'Build something to cover first.'; else { change(() => setRoof(t.slice(2))); matter(); snd.hit(); } } }
    else switch (id.slice(2)) {
      case 'go': X.page = 'main'; break; case 'new0': case 'new1': case 'new2': X.want = +id.slice(-1); if (used(P.d)) { X.page = 'sure'; break; } // falls through
      case 'yes': X.hist = []; X.p = X.want ? example(X.m, X.want === 2 ? 9 : 1).p : new Plan(X.m); X.lvl = 0; X.tool = null; X.page = X.want === 2 ? 'main' : 'cat'; X.cat = X.want === 1 ? 2 : 0; if (X.want === 0) X.tool = 'c'; keep(); break;
      case 'start': X.page = 'start'; X.tool = null; if (X.life) { X.life = false; layout(); } break; case 'back': X.page = 'main'; X.tool = null; break; case 'where': X.from = X.page; X.page = 'where'; X.tool = null; break; case 'from': X.page = X.from || 'main'; break; case 'near': moveTo(X.env, !X.near); return; case 'tools': X.page = 'tools'; X.tool = null; break; case 'inspect': X.page = 'issue'; X.issue = 0; if (!fails().length) snd.good(); break;
      case 'next': X.issue = (X.issue + 1) % Math.max(1, fails().length); break; case 'fix': { const c = fails()[X.issue]; X.cat = modes[X.m].cats.findIndex(k => k[0] === c.cat); X.page = 'cat'; X.tool = null; if (c.at) X.lvl = c.at[1] >= P.M.ST ? 1 : 0; break; } case 'learn': return toLesson(fails()[X.issue].lesson);
      case 'turn': turn(); break; case 'all': doAll(); return; case 'erase': X.tool = X.tool === 'erase' ? null : 'erase'; break; case 'lvl': if (!X.lvl && !P.cells(0).length) X.msg = 'Lay floor 1 first.'; else X.lvl = 1 - X.lvl; break;
      case 'undo': { const h = X.hist.pop(); if (h) { X.p = new Plan(X.m, JSON.parse(h)); if (X.lvl && !X.p.cells(0).length) X.lvl = 0; keep(); } else X.msg = 'Nothing to undo.'; break; } case 'xray': setX(!X.xray); break; case 'run': run(); return; case 'life': view(!X.life); return;
    }
    refresh();
  }
  return {
    X, root, orbit, panel, click, press, release, hover, leave, cancel, turn, floorAt, covered, layout, stand: stand2, aim: r => aim(local(r)), refresh,
    enter(m) { Object.assign(X, { on: true, m, p: new Plan(m, load(m)), page: 'start', tool: null, lvl: 0, rot: 0, xray: false, life: false, msg: '', hist: [], stroke: null, grab: null, turn: 0, phys: 0 }); Object.values(mats).forEach(fade); roofSig = ''; Object.assign(orbit, { yaw: .55, pitch: .72, dist: 15 }); X.checks = X.p.inspect(); mark(); loadEnv(m); setEnv(); layout(); },
    exit() { cancel(); X.on = X.life = false; root.visible = stand.visible = false; if (env) env.g.visible = false; if (blades) { root.remove(blades); blades.dispose(); blades = null; bladeKey = ''; } mood(); sun(6, .02); },
    lampAt, get env() { return env; }, free: (x, z) => env.free(x, z),
    spin(v) { X.turn += v; root.rotation.y = X.turn; dirty(); },
    // Desktop and phone: look at the lot from above.
    camera(cam, t) { const { yaw, pitch, dist } = orbit; cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, .8 + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist); cam.rotation.set(-pitch, yaw, 0, 'YXZ'); },
    tick(now, cam) { env.clear(cam); if (beacon.visible) { const s = (X.life ? 1 : 1.8) * (1 + .25 * Math.sin(now * 5)); beacon.scale.setScalar(s); beacon.rotation.y = now * 2; } },
    get over() { return !X.life; },
  };
}
