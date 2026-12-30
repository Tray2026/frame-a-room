// Build mode data: what has been placed, what is allowed, how the systems run, and what the inspector looks for.
// The lot is a grid of 4 ft cells, two floors high. Edges between cells hold walls: 'h,x,z' runs along x, 'v,x,z' runs along z.
import { modes } from './parts.js';
export const NX = 12, NZ = 10, X0 = -288, Z0 = -240, C = 48, LOT = -6;
const key = (x, z) => `${x},${z}`, un = k => k.split(',').map(Number), hyp = Math.hypot;
export const mid = (x, z) => [X0 + C * x + 24, Z0 + C * z + 24];

export class Plan {
  constructor(m, d) { this.m = m; this.M = modes[m]; this.d = d || Plan.blank(m); }
  static blank(m) { return { v: 1, m, c: [{}, {}], w: [{}, {}], i: [], r: { s: '', c: 'roofGray' } }; }
  // Rejects anything that is not a plan we could have saved, so a damaged save cannot break the mode.
  static valid(d, m) {
    try { const M = modes[m], ok = (x, z) => x >= 0 && x < NX && z >= 0 && z < NZ;
      return d.v === 1 && d.m === m && d.c.length === 2 && d.w.length === 2 && d.c.every(l => Object.keys(l).every(k => ok(...un(k)))) && d.w.every(l => Object.entries(l).every(([k, w]) => /^[hv],\d+,\d+$/.test(k) && M.walls[w.t] && [w.a, w.b].every(f => !f || M.fins[f]))) && d.i.every(i => M.items[i.p] && (i.l === 0 || i.l === 1) && (M.items[i.p].at === 'wall' ? !!d.w[i.l][i.e] && Number.isFinite(i.u) : Number.isFinite(i.x) && Number.isFinite(i.z))) && (!d.r.s || Object.values(M.roofs).some(r => r.shape === d.r.s)) && !!(m || M.roofs[d.r.c]?.cover);
    } catch { return false; }
  }

  /* ---------- lookups ---------- */
  cell(l, x, z) { return this.d.c[l]?.[key(x, z)]; }
  stairCells(it) { const n = this.M.items[it.p].cells, r = (it.r || 0) % 4, dx = [0, -1, 0, 1][r], dz = [-1, 0, 1, 0][r], o = []; for (let i = -1; i <= n; i++) { const t = (i - (n - 1) / 2) * C; o.push([Math.floor((it.x + dx * t - X0) / C), Math.floor((it.z + dz * t - Z0) / C)]); } return { from: o[0], over: o.slice(1, -1), to: o[n + 1] }; }
  stairs() { return this.d.i.filter(i => i.p === 'stairs'); }
  isOpen(l, x, z) { return l === 1 && this.stairs().some(s => this.stairCells(s).over.some(c => c[0] === x && c[1] === z)); }
  floor(l, x, z) { return !!this.cell(l, x, z) && !this.isOpen(l, x, z); }
  cells(l) { return Object.keys(this.d.c[l]).map(un); }
  sides(e) { const [o, x, z] = e.split(','), a = +x, b = +z; return o === 'h' ? { a: [a, b - 1], b: [a, b] } : { a: [a - 1, b], b: [a, b] }; }
  // Floor on that side of a wall? Decides whether a face is inside or outside.
  inside(l, e, s) { return !!this.cell(l, ...this.sides(e)[s]); }
  exterior(l, e) { return this.inside(l, e, 'a') !== this.inside(l, e, 'b'); }
  frame(e, s = 'b') { const [o, x, z] = e.split(','), th = (o === 'h' ? 0 : Math.PI / 2) + (s === 'a' ? Math.PI : 0), [cx, cz] = o === 'h' ? [X0 + C * x + 24, Z0 + C * z] : [X0 + C * x, Z0 + C * z + 24]; return { cx, cz, th, nx: Math.round(Math.sin(th)), nz: Math.round(Math.cos(th)), ax: Math.round(Math.cos(th)), az: -Math.round(Math.sin(th)) }; }
  edgesOf(x, z) { return [['h', x, z, 'b'], ['h', x, z + 1, 'a'], ['v', x, z, 'b'], ['v', x + 1, z, 'a']].map(([o, a, b, s]) => [`${o},${a},${b}`, s]); }
  outline(l) { const o = []; for (const [x, z] of this.cells(l)) for (const [e, s] of this.edgesOf(x, z)) if (this.exterior(l, e)) o.push([e, s]); return o; }
  // Top-floor cells, the ones a roof has to cover.
  region(l) { return this.cells(l).filter(([x, z]) => !this.cell(l + 1, x, z)); }

  /* ---------- items ---------- */
  pose(it) {
    const D = this.M.items[it.p], y = it.l * this.M.ST;
    if (D.at === 'wall') { const f = this.frame(it.e, it.s), w = this.M.walls[this.d.w[it.l][it.e]?.t], o = (w?.hf || 1.75) + .6; return { x: f.cx + f.nx * o + f.ax * it.u, y: y + D.y, z: f.cz + f.nz * o + f.az * it.u, th: f.th, f }; }
    return { x: it.x, z: it.z, th: (it.r || 0) * Math.PI / 2, y: D.at === 'ground' ? LOT : D.at === 'ceil' ? y + this.M.ceil : D.at === 'roof' ? y + this.M.H + 8 : y };
  }
  bounds(it) {
    const D = this.M.items[it.p], p = this.pose(it), [w, h, d] = D.size;
    if (p.f) { const { nx, nz } = p.f, hw = w / 2, o = { y0: p.y - h / 2, y1: p.y + h / 2 }; return nz ? { ...o, x0: p.x - hw, x1: p.x + hw, z0: Math.min(p.z, p.z + nz * d), z1: Math.max(p.z, p.z + nz * d) } : { ...o, z0: p.z - hw, z1: p.z + hw, x0: Math.min(p.x, p.x + nx * d), x1: Math.max(p.x, p.x + nx * d) }; }
    const odd = (it.r || 0) % 2, a = (odd ? d : w) / 2, b = (odd ? w : d) / 2, up = D.at === 'ceil' ? [p.y - h, p.y] : [p.y, p.y + h]; return { x0: p.x - a, x1: p.x + a, z0: p.z - b, z1: p.z + b, y0: up[0], y1: up[1] };
  }
  // Why an item cannot go here, or '' when it can.
  blocked(it) {
    const D = this.M.items[it.p], B = this.bounds(it), G = .4, cellsIn = () => { const o = []; for (let x = Math.floor((B.x0 + G - X0) / C); x <= Math.floor((B.x1 - G - X0) / C); x++) for (let z = Math.floor((B.z0 + G - Z0) / C); z <= Math.floor((B.z1 - G - Z0) / C); z++) o.push([x, z]); return o; };
    if (D.at === 'wall') { const w = this.d.w[it.l][it.e]; if (!w) return 'This goes on a wall.'; const W = this.M.walls[w.t]; if (W.bare) return 'Glass cannot hold this. Pick a solid wall.'; if (Math.abs(it.u) + D.size[0] / 2 > 24.1 && !this.runs(it)) return 'It does not fit on this piece of wall.'; const h = W.hole; if (h && it.u * (it.s === 'a' ? -1 : 1) - D.size[0] / 2 < h[1] + 2 && it.u * (it.s === 'a' ? -1 : 1) + D.size[0] / 2 > h[0] - 2 && D.y - D.size[1] / 2 < h[3] + 2 && D.y + D.size[1] / 2 > h[2] - 2) return 'It would cover the opening. Slide it over.'; if (!this.inside(it.l, it.e, it.s)) return 'This goes on an inside face.'; }
    else if (D.at === 'ground') { if (B.x0 < X0 || B.x1 > -X0 || B.z0 < Z0 || B.z1 > -Z0) return 'Stay on the lot.'; if (cellsIn().some(c => this.cell(0, ...c))) return 'This goes outside.'; }
    else if (D.at === 'roof') { if (!this.d.r.s) return 'Put the roof on first.'; const R = this.region(it.l); if (!cellsIn().every(c => R.some(r => r[0] === c[0] && r[1] === c[1]))) return 'Keep it fully on the roof.'; }
    else {
      if (!cellsIn().every(c => this.floor(it.l, ...c))) return D.at === 'stairs' && it.l ? 'Stairs start on floor 1.' : 'It needs floor under all of it.'; if (D.at === 'stairs' && it.l) return 'Stairs start on floor 1.';
      if (D.at === 'floor' || D.at === 'stairs') { const g = D.at === 'stairs' ? 3 : G; for (const e in this.d.w[it.l]) { const f = this.frame(e), t = this.M.walls[this.d.w[it.l][e].t].hf + .4, hx = f.nz ? 24 : t, hz = f.nz ? t : 24; if (B.x0 + g < f.cx + hx && B.x1 - g > f.cx - hx && B.z0 + g < f.cz + hz && B.z1 - g > f.cz - hz) return 'A wall is in the way.'; } }
    }
    for (const o of this.d.i) { if (o === it || o.hide) continue; const E = this.M.items[o.p]; if ((D.flat || E.flat) && o.p !== it.p || (D.thin && E.at === 'floor') || (E.thin && D.at === 'floor')) continue; const b = this.bounds(o); if (B.x0 + G < b.x1 && B.x1 - G > b.x0 && B.z0 + G < b.z1 && B.z1 - G > b.z0 && B.y0 + G < b.y1 && B.y1 - G > b.y0) return `The ${E.n.toLowerCase()} is in the way.`; }
    return '';
  }
  // A long wall item may cross onto the next piece of wall when that piece is solid too.
  runs(it) { const D = this.M.items[it.p], f = this.frame(it.e, it.s), dir = Math.sign(it.u), [o, x, z] = it.e.split(','), a = f.ax * dir, b = f.az * dir, n = this.d.w[it.l][`${o},${+x + a},${+z + b}`]; return D.size[0] <= 48 && !!n && !this.M.walls[n.t].bare && !this.M.walls[n.t].hole; }

  /* ---------- edits ---------- */
  put(it) { const e = this.blocked(it); if (!e) this.d.i.push(it); return e; }
  setCell(l, x, z) { if (x < 0 || z < 0 || x >= NX || z >= NZ) return 'Stay on the lot.'; if (l && !this.cell(0, x, z)) return 'It needs a floor below it.'; this.d.c[l][key(x, z)] ??= { f: '', k: 0 }; return ''; }
  canWall(l, e, t) { const s = this.sides(e); if (!this.cell(l, ...s.a) && !this.cell(l, ...s.b)) return 'A wall needs floor beside it. Lay the floor first.'; if (this.M.walls[t].inner && this.exterior(l, e)) return 'That one is for inside walls. Use an outside door here.'; if (this.stairs().some(i => { if (i.l !== l) return 0; const o = this.stairCells(i).over, n = c => o.findIndex(q => q[0] === c[0] && q[1] === c[1]); return n(s.a) >= 0 && n(s.b) >= 0; })) return 'The stairs are in the way.'; return ''; }
  setWall(l, e, t) { const m = this.canWall(l, e, t); if (m) return m; const w = this.d.w[l][e], W = this.M.walls[t]; this.d.w[l][e] = { t, a: W.bare ? '' : w?.a || '', b: W.bare ? '' : w?.b || '', n: W.bare ? 0 : w?.n || 0 }; return ''; }
  canFace(l, e, s, id) {
    const w = this.d.w[l][e], W = w && this.M.walls[w.t], F = this.M.fins[id], now = w?.[s], K = this.M.fins[now]?.kind; if (!w) return 'Point at a wall.'; if (W.bare) return 'Glass walls need no finish.';
    if (F.kind === 'ext') { if (this.inside(l, e, s)) return 'This goes on the outside of the building.'; if (F.over && !W.hard && K !== 'ext') return `The ${this.M.fins.wrap.n.toLowerCase()} goes on first.`; if (id === 'wrap' && W.hard) return 'Block does not need this step.'; }
    else { if (!this.inside(l, e, s)) return 'This goes on an inside face.'; if (F.over && K !== 'int') return 'Hang the drywall first.'; if (id === 'dry' && !w.n && this.exterior(l, e)) return 'Insulate this outside wall first.'; } return now === id ? '-' : '';
  }
  canIns(l, e) { const w = this.d.w[l][e]; if (!w) return 'Point at a wall.'; if (this.M.walls[w.t].bare) return 'Glass walls cannot hold insulation.'; if (w.n) return '-'; const s = this.inside(l, e, 'a') ? 'a' : 'b'; if (this.M.fins[w[s]]?.kind === 'int') return 'This wall is already closed. Remove it and insulate before the drywall.'; return this.exterior(l, e) ? '' : 'Inside walls do not need it.'; }
  // Drops anything that lost its support after an edit.
  prune() {
    const d = this.d; for (const k in d.c[1]) if (!d.c[0][k]) delete d.c[1][k];
    for (const l of [0, 1]) for (const e in d.w[l]) { const a = this.inside(l, e, 'a'), b = this.inside(l, e, 'b'); if (!a && !b) delete d.w[l][e]; else if (this.M.walls[d.w[l][e].t].inner && a !== b) d.w[l][e].t = this.m ? 'stud' : 'wall'; }
    for (let i = 0; i < d.i.length; i++) { const it = d.i[i]; if (this.blocked(it)) { d.i.splice(i--, 1); if (it.p === 'stairs') i = -1; } }
  }
  removeCell(l, x, z) { delete this.d.c[l][key(x, z)]; this.prune(); } removeWall(l, e) { delete this.d.w[l][e]; this.prune(); } removeItem(it) { this.d.i.splice(this.d.i.indexOf(it), 1); this.prune(); }

  /* ---------- where people can stand ---------- */
  heights(x, z) { // inches; every surface at this spot
    const cx = Math.floor((x - X0) / C), cz = Math.floor((z - Z0) / C), o = []; if (this.cell(0, cx, cz)) o.push(0); if (this.floor(1, cx, cz)) o.push(this.M.ST);
    for (const s of this.stairs()) { const { over } = this.stairCells(s); if (!over.some(c => c[0] === cx && c[1] === cz)) continue; const n = over.length * C, r = s.r || 0, t = (r === 0 ? s.z - z : r === 1 ? s.x - x : r === 2 ? z - s.z : x - s.x) + n / 2; o.push(Math.max(0, Math.min(1, t / n)) * this.M.ST); } return o;
  }

  /* ---------- systems: every load connects to its source on its own ---------- */
  routes() {
    const out = [], D = i => this.M.items[i.p], src = k => this.d.i.find(i => D(i).src === k), { cav, ST } = this.M;
    const go = (from, to, y, col, r, sys, box) => { const pts = [from, [from[0], y(from), from[2]], [to[0], y(from), from[2]], [to[0], y(from), to[2]], to].filter((p, i, a) => !i || hyp(p[0] - a[i - 1][0], p[1] - a[i - 1][1], p[2] - a[i - 1][2]) > .3); if (pts.length > 1) out.push({ sys, col, r, box, pts }); };
    const inWall = i => { const p = this.pose(i), h = p.f ? .6 + this.M.walls[this.d.w[i.l][i.e].t].hf : 0; return [p.x - (p.f?.nx || 0) * h, p.y, p.z - (p.f?.nz || 0) * h]; }, back = i => { const p = this.pose(i), d = D(i).size[2] / 2 - 2; return [p.x - Math.sin(p.th) * d, p.z - Math.cos(p.th) * d]; };
    const main = { elec: src('elec'), water: src('water'), drain: src('drain'), air: src('air'), fire: src('fire') };
    if (main.drain) { const p = this.pose(main.drain); out.push({ sys: 'drain', col: 'pvc', r: 1.8, pts: [[p.x, p.y, p.z], [p.x, -4, p.z]] }, { sys: 'drain', col: 'pvc', r: 1.8, pts: [[p.x, p.y + 90, p.z], [p.x, this.top(p.x, p.z) + 14, p.z]] }); }
    for (const i of this.d.i) for (const u of D(i).use || []) {
      const s = main[u === 'hot' ? 'water' : u]; if (!s) continue; const a = this.pose(s), b = this.pose(i), up = (i.l + 0) * ST;
      if (u === 'elec') { const to = b.f ? inWall(i) : [...back(i)]; const e = b.f ? to : D(i).at === 'ceil' ? [b.x, b.y, b.z] : D(i).at === 'roof' ? [b.x, b.y, b.z] : [to[0], b.y + 14, to[1]]; const y = D(i).at === 'ground' ? cav : up + cav + 1; go(inWall(s), e, () => y, this.m ? 'duct' : 'romex', this.m ? .5 : .35, 'elec'); }
      if (u === 'water' || u === 'hot') { const [bx, bz] = back(i), h = u === 'hot'; go([a.x + (h ? -4 : 4), a.y + 1, a.z], [bx + (h ? -3 : 3), b.y + 20, bz], () => up - (h ? 2.2 : 3.4), h ? 'red' : 'blue', .5, u); }
      if (u === 'drain') { const [bx, bz] = back(i); go([bx, b.y + 12, bz], [a.x, up - 5, a.z], () => up - 4.8, 'pvc', 1.2, 'drain'); }
      if (u === 'air') { const y = D(s).at === 'roof' ? up + cav : up + cav + 2, e = b.f ? inWall(i) : [b.x, b.y, b.z], f = D(s).at === 'roof' ? [a.x, a.y + 6, a.z] : [a.x, a.y + 58, a.z]; go(f, e, () => y, 'duct', b.f ? 1.6 : 4, i.p === 'ret' ? 'ret' : 'air', 1); }
      if (u === 'fire') go([a.x, a.y + 96, a.z], [b.x, b.y, b.z], () => up + cav - 2, 'red', .9, 'fire');
    }
    return out;
  }
  top(x, z) { const c = [Math.floor((x - X0) / C), Math.floor((z - Z0) / C)]; return (this.cell(1, ...c) ? this.M.ST : 0) + this.M.H + (this.m ? 8 : 30); }

  /* ---------- rooms ---------- */
  rooms() {
    const out = []; for (const l of [0, 1]) { const seen = {}; for (const c of this.cells(l)) { if (seen[key(...c)] || this.isOpen(l, ...c)) continue; const q = [c], cs = []; seen[key(...c)] = 1; while (q.length) { const [x, z] = q.pop(); cs.push([x, z]); for (const [n, e] of [[[x, z - 1], `h,${x},${z}`], [[x, z + 1], `h,${x},${z + 1}`], [[x - 1, z], `v,${x},${z}`], [[x + 1, z], `v,${x + 1},${z}`]]) if (this.floor(l, ...n) && !seen[key(...n)] && !this.d.w[l][e]) { seen[key(...n)] = 1; q.push(n); } } out.push({ l, cs, has: new Set(cs.map(a => key(...a))), items: [] }); } }
    for (const i of this.d.i) { const c = this.cellOf(i), r = out.find(r => r.l === i.l && r.has.has(key(...c))); r?.items.push(i); } return out;
  }
  cellOf(i) { if (i.e) return this.sides(i.e)[i.s]; return [Math.floor((i.x - X0) / C), Math.floor((i.z - Z0) / C)]; }

  /* ---------- the inspector ---------- */
  // Each check: what to do next, whether it passes, where the problem is, and the lesson that teaches it.
  inspect() {
    const d = this.d, M = this.M, com = this.m === 1, ST = M.ST, out = [], rooms = this.rooms(), big = rooms.filter(r => r.cs.length >= 3), n = this.cells(0).length, two = this.cells(1).length > 0;
    const add = (cat, lesson, t, bad, msg) => { out.push({ cat, lesson, t, ok: !bad, msg, at: Array.isArray(bad) ? bad : null }); }, A = (c, l, y = 40) => { const [x, z] = mid(...c); return [x, l * ST + y, z]; }, E = (e, l, y = 50) => { const f = this.frame(e); return [f.cx, l * ST + y, f.cz]; }, P = i => { const p = this.pose(i); return [p.x, p.y + 10, p.z]; };
    const any = p => d.i.some(i => i.p === p), of = p => d.i.filter(i => i.p === p), src = k => d.i.some(i => M.items[i.p].src === k), roomWith = p => rooms.filter(r => r.items.some(i => i.p === p)), lacks = (p, list = big) => { const r = list.find(r => !r.items.some(i => i.p === p)); return r ? A(r.cs[r.cs.length >> 1], r.l) : null; };
    const outl = [0, 1].flatMap(l => this.outline(l).map(([e, s]) => ({ l, e, s, w: d.w[l][e] }))), wall = o => o.w && M.walls[o.w.t], some = (f, y) => { const o = outl.find(f); return o ? E(o.e, o.l, y) : null; }, none = !n;
    add('Floors', com ? 'deck' : 'foundation', 'Lay the floor', n < 6, 'Lay at least 6 squares of floor.');
    add('Walls', com ? 'block' : 'framing', 'Close in the outside', none || some(o => !o.w), 'There is a gap in the outside walls.');
    const doors = outl.filter(o => wall(o)?.door), need = com ? 2 : 1; add('Walls', com ? 'access' : 'framing', com ? 'Two ways out' : 'A front door', doors.filter(o => !o.l).length < need, com ? 'Add at least two outside doors on floor 1, a glass entry or an exit door.' : 'Add a door in an outside wall on floor 1.');
    // Can every room be reached from an outside door?
    const seen = new Set(), at = (l, c) => rooms.findIndex(r => r.l === l && r.has.has(key(...c))), q = doors.filter(o => !o.l).map(o => at(0, this.sides(o.e)[this.inside(0, o.e, 'a') ? 'a' : 'b'])); const links = []; for (const l of [0, 1]) for (const e in d.w[l]) if (M.walls[d.w[l][e].t].door && !this.exterior(l, e)) { const s = this.sides(e); links.push([at(l, s.a), at(l, s.b)]); } for (const s of this.stairs()) { const c = this.stairCells(s), lo = this.cell(0, ...c.from) ? c.from : c.over[0]; links.push([at(0, lo), at(1, c.to)]); }
    while (q.length) { const r = q.pop(); if (r < 0 || seen.has(r)) continue; seen.add(r); for (const [a, b] of links) { if (a === r) q.push(b); if (b === r) q.push(a); } }
    if (two) add('Floors', 'stairs', 'Stairs to floor 2', !this.stairs().some(s => this.floor(1, ...this.stairCells(s).to)), 'Floor 2 needs stairs that arrive on solid floor.');
    const lost = doors.length ? rooms.find((r, i) => !seen.has(i)) : null; add('Walls', com ? 'access' : 'plans', 'A way into every room', none || !doors.length || (lost && A(lost.cs[0], lost.l)), 'This room has no way in. Swap a wall for a door.');
    let shut = null; for (const l of [0, 1]) for (const e in d.w[l]) { const W = M.walls[d.w[l][e].t]; if (W.door && !shut) for (const s of ['a', 'b']) if (this.inside(l, e, s)) { const f = this.frame(e, s), a = [f.cx + f.nx * W.hf - Math.abs(f.ax) * 17, f.cz + f.nz * W.hf - Math.abs(f.az) * 17], b = [f.cx + f.nx * 26 + Math.abs(f.ax) * 17, f.cz + f.nz * 26 + Math.abs(f.az) * 17]; if (d.i.some(i => i.l === l && M.items[i.p].at === 'floor' && (o => o.x0 < Math.max(a[0], b[0]) && o.x1 > Math.min(a[0], b[0]) && o.z0 < Math.max(a[1], b[1]) && o.z1 > Math.min(a[1], b[1]))(this.bounds(i)))) shut = E(e, l); } }
    if (doors.length) add('Walls', com ? 'access' : 'plans', 'Clear the doors', shut, 'Something is blocking this door. Move it back at least 2 ft.');
    // Longest open span under a floor or roof.
    const sup = (l, x, z) => { const run = (dx, dz) => { let k = 1; for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const a = x + dx * s * i, b = z + dz * s * i, e = dx ? `v,${s > 0 ? a + 1 : a},${b}` : `h,${a},${s > 0 ? b + 1 : b}`; if (d.w[l][e] || !this.cell(l, a, b)) break; k++; } return k; }; return Math.min(run(1, 0), run(0, 1)); }, cols = of('column'), holds = l => (l ? this.cells(1) : this.cells(0)).find(([x, z]) => { const load = l === 0 && this.cell(1, x, z), s = sup(l, x, z), lim = com ? 5 : load ? 4 : 9; if (s <= lim) return false; const [a, b] = mid(x, z); return !cols.some(c => c.l === l && hyp(c.x - a, c.z - b) <= 170); }), sag = holds(0) || holds(1);
    add('Walls', com ? 'steel' : 'floor', 'Hold up what is above', none || (sag && A(sag, holds(0) ? 0 : 1, 90)), com ? 'This span is over 20 ft. Add a steel column or a wall nearby.' : 'This open span is too long for the floor above. Add a wall under it.');
    add('Roof', com ? 'flatroof' : 'roofing', 'Put on a roof', none || !d.r.s, 'Nothing is keeping the rain out yet.');
    const skin = o => { const W = wall(o), f = o.w?.[o.s === 'a' ? 'b' : 'a']; return !o.w || W.bare || W.hard || (M.fins[f]?.kind === 'ext' && f !== 'wrap'); }; add('Outside skin', com ? 'storefront' : 'windows', 'Weatherproof the outside', none || some(o => !skin(o)), `This wall needs ${com ? 'an air barrier' : 'a weather barrier'}, then an outside finish.`);
    if (com) { const e = doors.filter(o => !o.l), ok = e.some(o => { const f = this.frame(o.e); return of('ramp').some(r => hyp(r.x - f.cx, r.z - f.cz) < 56); }); add('Outdoors', 'access', 'A ramp to a door', !ok, 'The floor sits 6" above the ground. Put a ramp at an outside door.'); }
    // Plumbing
    const wet = d.i.filter(i => M.items[i.p].use?.includes('drain')); add('Plumbing', com ? 'cplumb' : 'plumbing', 'Drain and water source', !src('drain') || !src('water'), 'Add a drain and vent, and a water heater. Fixtures connect to them.');
    const sink = com ? 'wsink' : 'vanity', bath = roomWith('toilet'), half = bath.find(r => !r.items.some(i => i.p === sink)); add('Plumbing', com ? 'cplumb' : 'plumbing', 'A working restroom', !bath.length || (half && A(half.cs[0], half.l)), com ? 'Each restroom needs an accessible toilet and a wall sink.' : 'Each bathroom needs a toilet and a sink in the same room.');
    if (com) { const r = bath.find(r => !r.items.some(i => i.p === 'bar')); add('Plumbing', 'cplumb', 'Grab bars', !bath.length || (r && A(r.cs[0], r.l)), 'Put a grab bar on the wall by the toilet.'); }
    else { add('Plumbing', 'plumbing', 'Somewhere to wash', !any('shower') && !any('tub'), 'Add a shower or a bathtub.'); add('Kitchen', 'cabinets', 'A kitchen', !any('ksink') || !any('stove') || !any('fridge'), 'A kitchen needs a sink, a stove and a refrigerator.'); }
    // Electrical
    const L = com ? 'conduit' : 'electrical', pan = of('panel').find(p => { const s = this.pose(p), b = this.bounds(p), z = { x0: b.x0 + s.f.nx * 4 - Math.abs(s.f.nz) * 7, x1: b.x1 + s.f.nx * 36 + Math.abs(s.f.nz) * 7, z0: b.z0 + s.f.nz * 4 - Math.abs(s.f.nx) * 7, z1: b.z1 + s.f.nz * 36 + Math.abs(s.f.nx) * 7 }, x0 = Math.min(z.x0, z.x1), x1 = Math.max(z.x0, z.x1), z0 = Math.min(z.z0, z.z1), z1 = Math.max(z.z0, z.z1); return d.i.some(i => i.l === p.l && ['floor', 'stairs'].includes(M.items[i.p].at) && (o => o.x0 < x1 && o.x1 > x0 && o.z0 < z1 && o.z1 > z0)(this.bounds(i))); });
    add('Electrical', L, 'A breaker panel', !src('elec'), 'Nothing has power yet. Add a breaker panel.'); add('Electrical', L, 'Clear space at the panel', !src('elec') || (pan && P(pan)), 'Keep 3 ft clear in front of the panel. Move what is in the way.');
    add('Electrical', L, 'Light in every room', none || lacks('light', rooms.filter(r => r.cs.length > 1)), 'This room is dark. Add a ceiling light.'); add('Electrical', L, 'Switches', none || lacks('switch'), 'This room needs a light switch.'); add('Electrical', L, 'Outlets', none || lacks('outlet'), 'This room needs an outlet.');
    if (com) {
      const far = doors.filter(o => !o.l).find(o => { const f = this.frame(o.e); return !of('exitS').some(i => { const p = this.pose(i); return i.l === o.l && hyp(p.x - f.cx, p.z - f.cz) < 76; }); }); add('Electrical', L, 'Exit signs', !doors.length || (far && E(far.e, far.l, 92)), 'This way out has no exit sign.');
      const pull = doors.filter(o => !o.l).find(o => { const f = this.frame(o.e); return !of('pull').some(i => { const p = this.pose(i); return i.l === o.l && hyp(p.x - f.cx, p.z - f.cz) < 84; }); }); add('Fire safety', 'sprinkler', 'Fire alarm', !doors.length || (pull && E(pull.e, pull.l, 45)) || !any('strobe'), 'Put a pull station by every way out, and at least one horn and strobe.');
      add('Fire safety', 'sprinkler', 'Sprinkler riser', !src('fire'), 'Add a sprinkler riser to feed the sprinklers.'); let dry = null; for (const r of rooms) dry ||= (c => c && A(c, r.l, 90))(r.cs.find(c => { const [x, z] = mid(...c); return !r.items.some(i => i.p === 'head' && Math.abs(i.x - x) <= 67 && Math.abs(i.z - z) <= 67); })); add('Fire safety', 'sprinkler', 'Sprinkler coverage', none || dry, 'No sprinkler in this room reaches this spot.'); add('Fire safety', 'csafety', 'An extinguisher', [0, 1].some(l => this.cells(l).length && !of('ext').some(i => i.l === l)), 'Hang an extinguisher on every floor.');
    } else { const bed = roomWith('bed'), r = bed.find(r => !r.items.some(i => i.p === 'smoke')), fl = [0, 1].find(l => this.cells(l).length && !of('smoke').some(i => i.l === l)); add('Electrical', L, 'Smoke alarms', none || (r && A(r.cs[0], r.l)) || fl !== undefined, 'Put one in each bedroom and one on every floor.'); }
    // Heating and cooling
    const V = com ? 'rooftop' : 'hvac'; add('Heat and air', V, com ? 'A rooftop unit' : 'Heating and cooling', !src('air') || (!com && !src('cool')), com ? 'Put a rooftop unit on the roof.' : 'Add an air handler inside and an outdoor unit outside.'); add('Heat and air', V, 'Air in every room', none || lacks('vent'), 'This room gets no heating or cooling. Add a vent.'); add('Heat and air', V, 'Return and thermostat', !any('ret') || !any('therm'), 'Add a return grille and a thermostat.');
    // Closing the walls
    add('Inside walls', 'insulation', 'Insulate outside walls', none || some(o => o.w && !wall(o).bare && !o.w.n), 'This outside wall has no insulation.');
    let raw = null; for (const l of [0, 1]) for (const e in d.w[l]) for (const s of ['a', 'b']) if (!raw && this.inside(l, e, s) && !M.walls[d.w[l][e].t].bare && M.fins[d.w[l][e][s]]?.kind !== 'int') { const f = this.frame(e, s); raw = [f.cx + f.nx * 8, l * ST + 50, f.cz + f.nz * 8]; } add('Inside walls', com ? 'metalstud' : 'drywall', 'Finish the inside walls', none || raw, 'This face still needs drywall.');
    const cellBad = f => { for (const l of [0, 1]) for (const [x, z] of this.cells(l)) if (f(this.cell(l, x, z), l, x, z)) return A([x, z], l, 20); return null; }; add('Floors', com ? 'ceiling' : 'drywall', 'Ceilings', none || cellBad((c, l, x, z) => !c.k && !(l === 0 && this.isOpen(1, x, z))), 'The ceiling is open here.'); add('Floors', 'flooring', 'Floor finish', none || cellBad((c, l, x, z) => !c.f && !this.isOpen(l, x, z)), 'This floor has no finish yet.');
    if (!com) { const bed = roomWith('bed'), r = bed.find(r => !outl.some(o => o.l === r.l && wall(o)?.win && r.has.has(key(...this.sides(o.e)[o.s])))); add('Furniture', 'windows', 'A bedroom with a window', !bed.length || (r && A(r.cs[0], r.l)), 'A room with a bed needs a window in an outside wall, so people can escape a fire.'); }
    else add('Furniture', 'access', 'Ready for people', !['recep', 'desk', 'meet', 'shelf', 'check', 'bench'].some(any), 'Furnish it for its use: a desk, a table, shelves or a checkout.');
    return out;
  }
}

/* ---------- a finished example for each mode. stage 1 stops after the frame. ---------- */
export function example(m, stage = 9) {
  const p = new Plan(m), M = p.M, bad = [], T = e => { if (e && e !== '-') bad.push(e); }, fl = (x0, x1, z0, z1, l = 0) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) T(p.setCell(l, x, z)); }, W = (e, t) => T(p.setWall(0, e, t)), It = (id, x, z, r = 0) => T(p.put({ p: id, l: 0, x, z, r })), Wa = (id, e, s, u) => T(p.put({ p: id, l: 0, e, s, u }));
  const all = t => p.outline(0).forEach(([e]) => W(e, t)), X = x => X0 + C * x, Z = z => Z0 + C * z;
  const skin = (id, f = () => true) => p.outline(0).forEach(([e, s]) => { const o = s === 'a' ? 'b' : 'a', w = p.d.w[0][e]; if (!f(e) || M.walls[w.t].bare) return; if (!M.walls[w.t].hard) { T(p.canFace(0, e, o, 'wrap')); w[o] = 'wrap'; } T(p.canFace(0, e, o, id)); w[o] = id; });
  const inner = pick => { for (const [e] of p.outline(0)) if (!M.walls[p.d.w[0][e].t].bare) { T(p.canIns(0, e)); p.d.w[0][e].n = 1; } for (const e in p.d.w[0]) for (const s of ['a', 'b']) { const w = p.d.w[0][e]; if (!p.inside(0, e, s) || M.walls[w.t].bare) continue; T(p.canFace(0, e, s, 'dry')); w[s] = 'dry'; const c = pick(...p.sides(e)[s]); if (c) { T(p.canFace(0, e, s, c)); w[s] = c; } } };
  if (!m) { // A 32 x 24 ft house: living and kitchen on the left, bedroom, bath and study on the right.
    fl(2, 9, 2, 7); all('wall'); for (const z of [2, 3, 4, 5, 6, 7]) W(`v,6,${z}`, 'wall'); for (const x of [6, 7, 8, 9]) W(`h,${x},5`, 'wall'); for (const z of [2, 3, 4]) W(`v,8,${z}`, 'wall');
    W('h,4,8', 'door'); W('h,2,8', 'big'); W('h,3,8', 'big'); W('v,2,5', 'win'); W('v,2,3', 'win'); W('h,4,2', 'win'); W('h,7,8', 'win'); W('h,8,8', 'win'); W('v,10,6', 'win'); W('v,10,3', 'win'); W('v,6,5', 'door'); W('v,6,4', 'door'); W('h,8,5', 'door');
    p.d.r = { s: 'gx', c: 'roofGray' }; if (stage < 2) return { p, bad };
    skin('sideBlue'); Wa('panel', 'v,10,4', 'a', 0); Wa('outlet', 'v,2,4', 'b', 0); Wa('outlet', 'v,2,6', 'b', 0); Wa('outlet', 'v,10,5', 'a', 0); Wa('outlet', 'h,9,5', 'a', -12); Wa('outlet', 'v,8,2', 'a', 0); Wa('switch', 'h,5,8', 'a', 0); Wa('switch', 'v,6,6', 'b', 18); Wa('switch', 'v,6,3', 'b', -20); Wa('switch', 'h,9,5', 'a', 14); Wa('therm', 'v,6,6', 'a', 0); Wa('ret', 'v,6,7', 'a', 0);
    for (const [a, b] of [[4, 6], [4, 3], [8, 6.5], [7, 3.5], [9, 3.5]]) It('light', X(a), Z(b)); It('smoke', X(5), Z(5)); It('smoke', X(9), Z(6)); for (const [a, b] of [[3, 7], [3, 3], [9, 7], [7.5, 4.5], [9.5, 3]]) It('vent', X(a), Z(b));
    It('stack', X(6) + 6, Z(2) + 7, 0); It('toilet', X(7), Z(2) + 17, 0); It('shower', X(8) - 22, Z(3) + 30, 3); It('vanity', X(6) + 14, Z(3) + 24, 1); It('heater', X(9) - 34, Z(2) + 14, 0); It('handler', X(9), Z(2) + 15, 0); It('condenser', X(9), Z(1) + 12, 0);
    It('fridge', X(2) + 22, Z(2) + 19, 0); It('ksink', X(4) + 29, Z(2) + 16, 0); It('base', X(3) + 41, Z(2) + 16, 0); It('stove', X(3) + 8, Z(2) + 16, 0); Wa('upper', 'h,3,2', 'b', 6); It('table', X(3) + 24, Z(5) - 20, 1); It('sofa', X(3) + 12, Z(8) - 21, 2); It('bed', X(7) + 14, Z(5) + 45, 0); It('desk', X(10) - 17, Z(3) + 24, 3); It('shelf', X(2) + 9, Z(5) + 30, 1);
    inner((x, z) => x < 6 ? 'pWarm' : z > 4 ? 'pBlue' : x < 8 ? 'tile' : 'pSage'); for (const [x, z] of p.cells(0)) Object.assign(p.cell(0, x, z), { k: 1, f: x < 6 ? 'wood' : z > 4 ? 'carpet' : x < 8 ? 'tile' : 'wood' });
    It('path', X(4) + 24, Z(8) + 24); It('path', X(4) + 24, Z(9) + 24); for (const x of [2, 3, 6, 7]) It('shrub', X(x) + 24, Z(8) + 26); It('tree', X(1), Z(9)); It('tree', X(11), Z(3));
  } else { // A 40 x 28 ft shop with a restroom and an office at the back.
    fl(1, 10, 1, 7); all('block'); for (const x of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) W(`h,${x},4`, 'stud'); W('v,5,1', 'stud'); W('v,5,2', 'stud'); W('v,5,3', 'stud'); W('v,8,1', 'stud'); W('v,8,2', 'stud'); W('v,8,3', 'stud');
    for (const x of [1, 2, 3, 6, 7, 8, 9]) W(`h,${x},8`, 'glassw'); W('h,4,8', 'sdoor'); W('v,11,5', 'exit'); W('h,3,4', 'door'); W('h,6,4', 'door'); W('h,9,4', 'door'); W('h,2,1', 'bwin'); W('h,3,1', 'bwin'); W('v,1,2', 'bwin'); p.d.r = { s: 'flat', c: 'roofGray' }; if (stage < 2) return { p, bad };
    skin('stucco'); const x1 = X(1), z1 = Z(1);
    Wa('panel', 'v,11,2', 'a', 0); Wa('exitS', 'v,11,5', 'a', 0); Wa('exitS', 'h,5,8', 'a', 0); Wa('pull', 'v,11,6', 'a', 12); Wa('pull', 'h,5,8', 'a', 0); Wa('strobe', 'h,4,4', 'b', 0); Wa('ext', 'h,1,4', 'b', 0); Wa('therm', 'h,8,4', 'b', 14); Wa('switch', 'h,8,4', 'b', -8); Wa('ret', 'h,7,4', 'b', 0);
    Wa('switch', 'h,4,4', 'a', 0); Wa('switch', 'h,5,4', 'a', 0); Wa('switch', 'v,8,3', 'b', 0); Wa('outlet', 'v,1,3', 'b', 0); Wa('outlet', 'v,8,2', 'a', 0); Wa('outlet', 'h,8,1', 'b', 0); Wa('outlet', 'h,2,4', 'b', 0); Wa('bar', 'h,6,1', 'b', 0);
    for (const x of [60, 180, 300, 420]) for (const z of [48, 144]) It('head', x1 + x, Z(4) + z); for (const x of [60, 132, 264, 408]) It('head', x1 + x, z1 + 72); for (const x of [120, 240, 360]) It('light', x1 + x, Z(4) + 96); for (const x of [96, 264, 408]) { It('light', x1 + x, z1 + 36); It('vent', x1 + x, z1 + 108); } It('vent', x1 + 240, Z(4) + 48); It('vent', x1 + 120, Z(4) + 150); It('vent', x1 + 360, Z(4) + 150);
    It('riser', x1 + 13, z1 + 13); It('stack', X(5) + 12, z1 + 11); It('toilet', X(6) + 24, z1 + 21); It('heater', X(7) + 26, z1 + 18); It('wsink', X(5) + 14, Z(2) + 24, 1); It('fountain', X(5) + 24, Z(4) + 14); It('rtu', X(6), Z(4)); It('ramp', X(4) + 24, Z(8) + 43);
    It('recep', X(8), Z(5) + 30); It('shelf', x1 + 16, Z(6), 1); It('shelf', X(4), Z(6), 1); It('shelf', X(4) - 22, Z(6), 3); It('check', X(6) + 24, Z(7)); It('desk', X(9) + 22, z1 + 34); It('meet', X(3), Z(2) + 20);
    inner((x, z) => z > 3 ? 'pWhite' : x > 7 ? 'pBlue' : x > 4 ? 'tile' : 'pSage'); for (const [x, z] of p.cells(0)) Object.assign(p.cell(0, x, z), { k: 1, f: z > 3 ? 'sealed' : x > 7 ? 'carpetC' : x > 4 ? 'tile' : 'carpetC' });
    for (const x of [1, 8, 9, 10]) It('shrub', X(x) + 24, Z(8) + 28);
  }
  return { p, bad };
}
