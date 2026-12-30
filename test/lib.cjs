const { chromium } = require('playwright'); const fs = require('fs'), http = require('http');
// Virtual clock: frames advance only when the test asks, so runs are repeatable.
exports.open = async ({ xr, w = 1280, h = 720, touch }) => {
  const srv = http.createServer((q, s) => { s.setHeader('content-type', 'text/html'); s.end(fs.readFileSync(__dirname + '/../index.html')); }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: !!touch });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/favicon/.test(m.text()) && errs.push(m.text()));
  await p.addInitScript(() => { let t = 0, id = 0, q = new Map(); performance.now = () => t; window.requestAnimationFrame = f => (q.set(++id, f), id); window.cancelAnimationFrame = i => q.delete(i); window.step = (n = 1, ms = 33.333, draw = false) => { const R = window.lesson?.renderer; if (R && !R._r) { R._r = R.render; R.render = (s, c) => { if (window.__draw) return R._r(s, c); s.updateMatrixWorld(); if (R.xr.isPresenting) R.xr.updateCamera(c); else c.updateMatrixWorld(); }; } for (let i = 0; i < n; i++) { window.__draw = draw && i === n - 1; t += ms; const c = [...q.values()]; q.clear(); c.forEach(f => f(t)); } }; });
  if (xr) { await p.addInitScript(fs.readFileSync(__dirname + '/../node_modules/iwer/build/iwer.min.js', 'utf8') + `;window.dev=new IWER.XRDevice(IWER.metaQuest3);dev.stereoEnabled=false;dev.fovy=${xr.fovy || 1.35};dev.installRuntime({forceInstall:true});dev.position.set(0.3,1.65,0.2);`); }
  await p.goto('http://localhost:' + srv.address().port); return { p, b, errs, close: async () => { await b.close(); srv.close(); } };
};
