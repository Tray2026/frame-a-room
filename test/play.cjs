// Plays one lesson start to finish, wrong answers included. Usage: node play.cjs <flat|xr> <lesson number> [screenshot folder]
const { open } = require('./lib.cjs'), { start } = require('./xr.cjs'); const [, , mode, num, out] = process.argv, xr = mode === 'xr';
(async () => {
  const { p, errs, close } = await (xr ? start({ w: 960, h: 720 }) : open({})); await p.evaluate(() => step(5));
  const st = () => p.evaluate(() => ({ i: lesson.S.i, ph: lesson.S.phase, n: lesson.S.note, menu: lesson.S.menu, b: [...document.querySelectorAll('#buttons button')].map(b => b.dataset.id) })), G = n => p.evaluate(n => step(n), n);
  const shot = async n => { if (!out) return; await p.evaluate(() => step(1, 1, true)); await p.screenshot({ path: `${out}/${mode}${num}_${n}.png` }); };
  const btn = async id => { if (xr) await p.evaluate(id => { aim(btnW(id)); step(3); trig(1); step(3); trig(0); step(16); }, id); else { await p.click(`[data-id=${id}]`); await G(16); } };
  const xy = (kind, k) => p.evaluate(([kind, k]) => { const L = lesson, o = L[kind]()[k], v = L.camera.position.clone(); if (kind === 'options') o.userData.hit.getWorldPosition(v); else o.geometry.boundingBox.getCenter(v); v.project(L.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, [kind, k]);
  const drag = async (a, b) => { if (xr) return p.evaluate(([a, b]) => { aim(optW(a)); step(3); trig(1); step(12); aim(ghW(b)); step(12); trig(0); step(3); }, [a, b]); let q = await xy('options', a); await p.mouse.move(...q); await p.mouse.down(); await G(12); q = await xy('ghosts', b); await p.mouse.move(...q); await G(12); await p.mouse.up(); await G(3); };
  // Try points across the part until one is really visible from where the learner stands.
  const point = f => p.evaluate(([f, xr]) => { const L = lesson, ps = []; for (const m of L.B.meshes().filter(m => m.userData.part === f)) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; for (const u of [.5, .2, .8, .05, .95]) for (const v of [.5, .85, .2, .98]) for (const w of [.5, 1, .1]) { const q = L.camera.position.clone().set(b.min.x + (b.max.x - b.min.x) * u, b.min.y + (b.max.y - b.min.y) * v, b.min.z + (b.max.z - b.min.z) * w); ps.push(m.localToWorld(q)); } }
    const h = L.camera.getWorldPosition(L.camera.position.clone()); let hit = null; for (const w of ps) { if (xr) { aim(w); step(1); const c = dev.controllers.right; } if (L.probe(w) === f) { hit = w; if (!xr) break; trig(1); step(2); trig(0); step(2); if (L.S.phase === 'done' || L.S.busy) return ['xr']; } } if (!hit) return null; if (xr) return null;
    L.look.yaw = Math.atan2(-(hit.x - h.x), -(hit.z - h.z)); L.look.pitch = Math.atan2(hit.y - h.y, Math.hypot(hit.x - h.x, hit.z - h.z)); step(2); const v = hit.clone().project(L.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, [f, xr]);
  let c = await st(); if (!c.menu) throw Error('menu not shown'); if (num === '0') await shot('menu'); await btn('L' + num); await G(20);
  const steps = await p.evaluate(() => lesson.steps.map(s => ({ o: s.opts?.map(o => !!o.ok), sl: s.slots?.map(o => !o.no), q: s.quiz?.map(q => q[1]), f: s.find })));
  for (let i = 0; i < steps.length; i++) { const s = steps[i]; c = await st(); if (c.i !== i) throw Error('at ' + JSON.stringify(c) + ' wanted ' + i); if (c.b[0] === 'go') { await btn('go'); await G(8); }
    await shot(String(i).padStart(2, '0'));
    const bad = async w => { c = await st(); if (c.ph !== 'ask' || !c.n) throw Error('wrong ' + w + ' accepted at ' + i); };
    if (s.o) { const good = s.o.indexOf(true), gs = s.sl.indexOf(true); for (let k = 0; k < s.o.length; k++) if (!s.o[k]) { await drag(k, gs); await G(120); await bad('pick'); } for (let k = 0; k < s.sl.length; k++) if (!s.sl[k]) { await drag(good, k); await G(12); await bad('slot'); } await drag(good, gs); await G(140); }
    else if (s.q) { for (let k = 0; k < s.q.length; k++) if (!s.q[k]) { await btn('q' + k); await bad('answer'); } await btn('q' + s.q.indexOf(1)); }
    else if (s.f) { const q = await point(s.f); if (!q) throw Error('cannot point at ' + s.f); if (!xr) { await p.mouse.move(...q); await p.mouse.down(); await p.mouse.up(); } await G(70); }
    else if (c.b.includes('act')) { await btn('act'); await G(180); }
    c = await st(); if (i === 0 || i === steps.length - 1) continue; await shot(String(i).padStart(2, '0') + 'b'); if (c.ph !== 'done') throw Error('stuck ' + JSON.stringify(c)); await p.evaluate(() => { lesson.look.yaw = 0; lesson.look.pitch = -.15; }); await btn('next'); await G(35); }
  const score = await p.evaluate(() => lesson.S.score + '/' + lesson.S.scored); await btn('menu'); await G(3); c = await st(); console.log(mode, num, 'PASS', steps.length, 'steps, score', score, 'menu', c.menu, 'errors', errs); await close(); if (errs.length) process.exit(1);
})().catch(e => { console.error(mode, num, 'FAIL', e.message); process.exit(1); });
