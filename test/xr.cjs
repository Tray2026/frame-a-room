// Plays the whole lesson through an emulated Quest 3 with tracked controllers.
const { open } = require('./lib.cjs');
exports.helpers = `
const THREEv = () => lesson.camera.position.clone(), Q = () => lesson.camera.quaternion.clone();
// Aim the right controller (in rig-local space) at a world point.
window.toLocal = w => { lesson.rig.updateMatrixWorld(true); return lesson.rig.worldToLocal(w.clone()); };
window.lookQ = (from, to) => { const o = lesson.scene.children[0].clone(false); o.position.copy(from); const m = o.matrix.clone(); m.lookAt(from, to, THREEv().set(0,1,0)); return Q().setFromRotationMatrix(m); };
window.aim = w => { const l = toLocal(w), c = dev.controllers.right, f = THREEv().set(c.position.x, c.position.y, c.position.z), q = lookQ(f, l); c.quaternion.set(q.x,q.y,q.z,q.w); };
window.trig = v => dev.controllers.right.updateButtonValue('trigger', v);
window.optW = k => { const h = lesson.options()[k].userData.hit; return h.getWorldPosition(THREEv()); };
window.ghW = k => { const b = lesson.ghosts()[k].geometry.boundingBox; return b.getCenter(THREEv()); };
window.btnW = id => (lesson.floatSign.m.visible ? lesson.floatSign : lesson.signs[lesson.where() === 'in' ? 1 : 0]).world(id);
window.st = () => ({ i: lesson.S.i, ph: lesson.S.phase, n: lesson.S.note, where: lesson.where(), b: lesson.signs[0].btns.map(b => b.id) });
`;
exports.start = async o => { const s = await open({ xr: {}, ...o }); await s.p.evaluate(() => step(5)); await s.p.addScriptTag({ content: exports.helpers }); await s.p.waitForSelector('#vr:not([hidden])'); await s.p.click('#vr');
  for (let i = 0; i < 60 && !(await s.p.evaluate(() => (step(1), lesson.renderer.xr.isPresenting))); i++) await s.p.waitForTimeout(50);
  await s.p.evaluate(() => { dev.controllers.right.position.set(.25, 1.25, -.1); dev.controllers.left.position.set(-.1, 1.05, 0); step(15); }); return s; };
if (require.main === module) (async () => { const out = process.argv[2]; const { p, errs, close } = await exports.start({ w: 960, h: 720 });
  const st = () => p.evaluate(() => st()), shot = async n => { await p.evaluate(() => step(1, 1, true)); await p.screenshot({ path: `${out}/${n}.png` }); };
  const btn = id => p.evaluate(id => { aim(btnW(id)); step(3); trig(1); step(3); trig(0); step(14); }, id);
  const drag = (a, b) => p.evaluate(([a, b]) => { aim(optW(a)); step(3); trig(1); step(12); aim(ghW(b)); step(12); trig(0); step(3); }, [a, b]);
  const G = n => p.evaluate(n => step(n), n); console.log('presenting', await p.evaluate(() => lesson.renderer.xr.isPresenting));
  const steps = await p.evaluate(() => lesson.steps.map(s => ({ o: s.opts?.map(o => !!o.ok), sl: s.slots?.map(o => !o.no), q: s.quiz?.map(q => q[1]), f: s.find })));
  for (let i = 0; i < steps.length; i++) { const s = steps[i]; let c = await st(); if (c.i !== i) throw Error('at ' + JSON.stringify(c) + ' wanted ' + i); if (c.b[0] === 'go') { await btn('go'); await G(20); }
    if ([1, 5, 18].includes(i)) await shot('x' + i);
    if (s.o) { const good = s.o.indexOf(true), gs = s.sl.indexOf(true); for (let k = 0; k < s.o.length; k++) if (!s.o[k]) { await drag(k, gs); await G(120); c = await st(); if (c.ph !== 'ask' || !c.n) throw Error('wrong pick accepted ' + i); } for (let k = 0; k < s.sl.length; k++) if (!s.sl[k]) { await drag(good, k); await G(12); c = await st(); if (c.ph !== 'ask' || !c.n) throw Error('wrong slot accepted ' + i); } await drag(good, gs); await G(140); }
    else if (s.q) { for (let k = 0; k < s.q.length; k++) if (!s.q[k]) await btn('q' + k); await btn('q' + s.q.indexOf(1)); }
    else if (s.f) { await p.evaluate(f => { const m = lesson.B.meshes().find(m => m.userData.part === f); m.geometry.computeBoundingBox(); const v = m.geometry.boundingBox.getCenter(lesson.camera.position.clone()); if (f === 'jack stud') v.y += .3; aim(v); step(3); trig(1); step(3); trig(0); step(5); }, s.f); }
    else if (c.b.includes('act')) { await btn('act'); await G(170); }
    c = await st(); if (i === 0 || i === steps.length - 1) continue; if ([20, 21, 22].includes(i)) await shot('x' + i + 'b'); if (c.ph !== 'done') throw Error('stuck ' + JSON.stringify(c)); await btn('next'); await G(20); }
  console.log('finished', await st(), 'score', await p.evaluate(() => lesson.S.score + '/' + lesson.S.scored));
  const pos = () => p.evaluate(() => { const v = lesson.camera.getWorldPosition(lesson.camera.position.clone()); return [v.x, v.z, lesson.rig.rotation.y].map(n => +n.toFixed(2)); });
  const a = await pos(); await p.evaluate(() => { dev.controllers.right.updateAxes('thumbstick', 1, 0); step(3); dev.controllers.right.updateAxes('thumbstick', 0, 0); step(3); }); const b = await pos();
  await p.evaluate(() => { aim(lesson.camera.position.clone().set(-1, -.15, 1.2)); dev.controllers.right.updateAxes('thumbstick', 0, -1); step(4); dev.controllers.right.updateAxes('thumbstick', 0, 0); step(20); }); console.log('turn', a, '->', b, 'teleport ->', await pos());
  await btn('again'); await G(25); console.log('restart', await st(), 'errors', errs); await close(); })().catch(e => { console.error('FAIL', e.message); process.exit(1); });
