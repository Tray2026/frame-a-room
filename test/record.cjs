// Records the in-headset view. Usage: node record.cjs <outdir> <segment>
const { start } = require('./xr.cjs'); const fs = require('fs');
const [, , out, seg] = process.argv; const segs = {
  a: [0, async T => { await T.look('sign', 30); await T.btn('act'); await T.look('wall', 10); await T.drag(0, 0); await T.look('sign', 55); await T.drag(1, 0); await T.look('mid', 40); }],
  b: [3, async T => { await T.look('mid', 20); await T.drag(0, 1); await T.look('mid', 75); await T.look('sign', 25); }],
  c: [5, async T => { await T.look('mid', 12); await T.drag(0, 0); await T.look('mid', 90); await T.look('sign', 30); await T.drag(1, 0); await T.look('mid', 40); }],
  d: [9, async T => { await T.look('sign', 10); await T.btn('act'); await T.look('mid', 85); await T.btn('next'); await T.drag(1, 0); await T.look('mid', 60); await T.btn('next'); await T.btn('act'); await T.look('mid', 60); }],
  e: [12, async T => { await T.look('mid', 10); await T.drag(0, 0); await T.look('up', 75); }],
  f: [14, async T => { await T.drag(0, 0); await T.look('mid', 50); await T.btn('next'); await T.drag(0, 0); await T.look('mid', 40); }],
  g: [17, async T => { await T.drag(0, 0); await T.look('mid', 90); }],
  h: [18, async T => { await T.look('mid', 25); await T.drag(1, 0); await T.look('mid', 70); await T.btn('next'); await T.drag(0, 0); await T.look('mid', 55); }],
  i: [20, async T => { await T.look('mid', 10); await T.btn('act'); await T.look('mid', 150); await T.btn('next'); await T.btn('act'); await T.look('mid', 150); }],
  j: [22, async T => { await T.look('sign', 25); await T.find('header'); await T.look('mid', 50); await T.btn('next'); await T.find('jack stud'); await T.look('mid', 50); }],
};
(async () => {
  const [from, play] = segs[seg]; const { p, errs, close } = await start({ w: 1280, h: 720 }); let n = 0; const dir = `${out}/v_${seg}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  await p.evaluate(() => {
    window.wp = k => { const s = lesson.where(), v = lesson.camera.position.clone(); const o = s === 'out'; if (k === 'sign') return lesson.signs[o ? 0 : 1].m.getWorldPosition(v).lerp(v.clone().set(0, 1.4, o ? 0 : -.1), .3); if (k === 'up') return v.set(.15, 2.3, 0); if (k === 'wall') return v.set(.3, .6, 0); if (k === 'table') return v.set(.35, .95, o ? 0 : -.1); return v.set(o ? .35 : -.25, 1.22, o ? 0 : -.1); };
    window.pose = { aim: null, look: null };
    window.tickPose = snap => { const P = window.pose; if (P.look) { const h = dev, f = THREEv().set(h.position.x, h.position.y, h.position.z), q = lookQ(f, toLocal(P.look)), c = Q().set(h.quaternion.x, h.quaternion.y, h.quaternion.z, h.quaternion.w); c.slerp(q, snap ? 1 : .07); h.quaternion.set(c.x, c.y, c.z, c.w); }
      if (P.aim) { const r = dev.controllers.right, f = THREEv().set(r.position.x, r.position.y, r.position.z), q = lookQ(f, toLocal(P.aim)), c = Q().set(r.quaternion.x, r.quaternion.y, r.quaternion.z, r.quaternion.w); c.slerp(q, snap ? 1 : .2); r.quaternion.set(c.x, c.y, c.z, c.w); } };
  });
  // fast-forward to the starting step without drawing
  await p.evaluate(async from => { const go = id => { aim(btnW(id)); step(3); trig(1); step(3); trig(0); step(14); }; while (lesson.S.i < from) { const s = lesson.steps[lesson.S.i]; if (st().b[0] === 'go') { go('go'); step(20); } if (s.opts) { const k = s.opts.findIndex(o => o.ok), j = s.slots.findIndex(o => !o.no); aim(optW(k)); step(3); trig(1); step(12); aim(ghW(j)); step(12); trig(0); step(143); } else if (s.quiz) go('q' + s.quiz.findIndex(q => q[1])); else { go('act'); step(170); } if (st().b.includes('next')) { go('next'); step(20); } } if (st().b[0] === 'go') { go('go'); step(20); } pose.look = wp('mid'); pose.aim = wp('mid'); tickPose(true); step(8); }, from);
  if (from === 20) await p.evaluate(() => step(30));
  const F = async c => { for (let i = 0; i < c; i++) { const d = await p.evaluate(() => { tickPose(); step(1, 33.333, true); return document.querySelector('canvas').toDataURL('image/jpeg', .92); }); fs.writeFileSync(`${dir}/${String(n++).padStart(4, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64')); } };
  const T = { look: async (k, c) => { await p.evaluate(k => { pose.look = wp(k); }, k); await F(c); },
    btn: async id => { await p.evaluate(id => { pose.look = wp('sign'); pose.aim = btnW(id); }, id); await F(24); await p.evaluate(() => { pose.aim = null; trig(1); }); await F(3); await p.evaluate(() => { trig(0); pose.look = wp('mid'); pose.aim = wp('mid'); }); await F(12); if ((await p.evaluate(() => st().b[0])) === 'go') throw Error('side'); },
    drag: async (a, b) => { await p.evaluate(a => { pose.look = wp('table'); pose.aim = optW(a); }, a); await F(20); await p.evaluate(() => trig(1)); await F(4); await p.evaluate(b => { pose.aim = ghW(b); pose.look = wp('mid'); }, b); await F(26); await p.evaluate(() => trig(0)); await F(3); await p.evaluate(() => { pose.aim = wp('mid'); }); },
    find: async f => { await p.evaluate(f => { const m = lesson.B.meshes().find(m => m.userData.part === f); m.geometry.computeBoundingBox(); const v = m.geometry.boundingBox.getCenter(THREEv()); if (f === 'jack stud') v.y += .3; pose.aim = v; pose.look = wp('mid'); }, f); await F(26); await p.evaluate(() => trig(1)); await F(3); await p.evaluate(() => trig(0)); } };
  const t0 = Date.now(); if (process.argv[4]) { await F(+process.argv[4]); } else await play(T); console.log(seg, 'frames', n, ((Date.now() - t0) / n | 0) + 'ms/frame', errs, await p.evaluate(() => JSON.stringify([lesson.S.i, lesson.S.phase]))); await close();
})().catch(e => { console.error(seg, 'FAIL', e.message); process.exit(1); });
