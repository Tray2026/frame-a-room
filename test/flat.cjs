const { open } = require('./lib.cjs');
(async () => { const out = process.argv[2]; const { p, errs, close } = await open({}); await p.evaluate(() => step(5)); await p.screenshot({ path: out + '/f0.png' });
  const shot = async f => { await p.evaluate(() => step(1, 1, true)); await p.screenshot({ path: f }); };
  const G = n => p.evaluate(n => step(n), n), st = () => p.evaluate(() => ({ i: lesson.S.i, ph: lesson.S.phase, n: lesson.S.note, b: [...document.querySelectorAll('#buttons button')].map(b => b.dataset.id) }));
  const xy = (kind, k) => p.evaluate(([kind, k]) => { const L = lesson, o = L[kind]()[k], v = L.camera.position.clone(); if (kind === 'options') o.userData.hit.getWorldPosition(v); else o.geometry.boundingBox.getCenter(v); v.project(L.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, [kind, k]);
  const drag = async (a, b) => { const [x, y] = await xy('options', a); await p.mouse.move(x, y); await p.mouse.down(); await G(12); const [u, v] = await xy('ghosts', b); await p.mouse.move(u, v); await G(12); await p.mouse.up(); await G(3); };
  const steps = await p.evaluate(() => lesson.steps.map(s => ({ o: s.opts?.map(o => !!o.ok), sl: s.slots?.map(o => !o.no), q: s.quiz?.map(q => q[1]), f: s.find })));
  for (let i = 0; i < steps.length; i++) { const s = steps[i]; let c = await st(); if (c.i !== i) throw Error('at ' + JSON.stringify(c) + ' wanted ' + i);
    if (c.b[0] === 'go') { await p.click('[data-id=go]'); await G(20); }
    if (process.argv[3]) await shot(`${out}/f${i}.png`);
    if (s.o) { const good = s.o.indexOf(true), gs = s.sl.indexOf(true); for (let k = 0; k < s.o.length; k++) if (!s.o[k]) { await drag(k, gs); await G(120); c = await st(); console.log(i, 'wrong pick ->', c.ph, c.n.slice(0, 40)); } for (let k = 0; k < s.sl.length; k++) if (!s.sl[k]) { await drag(good, k); await G(12); c = await st(); console.log(i, 'wrong slot ->', c.ph, c.n.slice(0, 40)); } await drag(good, gs); await G(140); }
    else if (s.q) { for (let k = 0; k < s.q.length; k++) if (!s.q[k]) await p.click(`[data-id=q${k}]`); await p.click(`[data-id=q${s.q.indexOf(1)}]`); }
    else if (s.f) { const [x, y] = await p.evaluate(f => { const m = lesson.B.meshes().find(m => m.userData.part === f); m.geometry.computeBoundingBox(); const v = m.geometry.boundingBox.getCenter(lesson.camera.position.clone()); if (f === 'jack stud') v.y += .3; v.project(lesson.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, s.f); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.up(); }
    else if (c.b.includes('act')) { await p.click('[data-id=act]'); await G(170); }
    c = await st(); if (i === 0 || i === steps.length - 1) continue; if (process.argv[3] && i > 18) await shot(`${out}/f${i}b.png`); if (c.ph !== 'done') throw Error('stuck ' + JSON.stringify(c)); await p.click('[data-id=next]'); await G(20); }
  console.log(await p.evaluate(() => document.querySelector('#body').textContent)); await p.click('[data-id=again]'); await G(20); console.log('restart', await st(), 'errors', errs); await close(); })().catch(e => { console.error('FAIL', e.message); process.exit(1); });
