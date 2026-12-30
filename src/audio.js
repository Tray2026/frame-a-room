// Music, job site ambience and sound effects. Everything is made in code, so the page stays one file with nothing to download.
// `create(ctx, dest)` also works with an OfflineAudioContext, which is how test/audio.cjs checks levels.
export const LEVELS = ['Off', 'Low', 'Medium', 'High'], GAIN = [0, .3, .6, 1], hz = m => 440 * 2 ** ((m - 69) / 12);
const rnd = s => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;

/* ---------- the two tunes ---------- */
// Residential: an easy fingerpicked guitar in G. Commercial: a steady electric piano groove in C. Chords are [bass, ...notes].
const TUNES = [{
  bpm: 86, swing: .06, form: 'AABAACBA', scale: [67, 69, 71, 74, 76, 79, 81],
  A: [[43, 55, 59, 62, 67], [42, 57, 62, 66, 69], [40, 55, 59, 64, 67], [48, 55, 60, 64, 67], [43, 55, 59, 62, 67], [38, 57, 62, 66, 69], [48, 55, 60, 64, 67], [38, 57, 62, 66, 69]],
  B: [[48, 55, 60, 64, 67], [43, 55, 59, 62, 67], [45, 55, 60, 64, 69], [38, 57, 62, 66, 69], [48, 55, 60, 64, 67], [47, 55, 59, 62, 67], [45, 57, 60, 64, 69], [38, 57, 60, 62, 66]],
  C: [[40, 55, 59, 64, 67], [48, 55, 60, 64, 67], [43, 55, 59, 62, 67], [38, 57, 62, 66, 69], [40, 55, 59, 64, 67], [48, 55, 60, 64, 67], [45, 57, 60, 64, 69], [38, 57, 60, 62, 66]],
}, {
  bpm: 94, swing: .1, form: 'AABACABB', scale: [67, 69, 72, 74, 76, 79, 81],
  A: [[38, 60, 64, 65, 69], [43, 59, 64, 65, 69], [36, 59, 62, 64, 67], [45, 60, 64, 67, 71], [38, 60, 64, 65, 69], [43, 59, 64, 65, 69], [36, 59, 62, 64, 67], [36, 59, 62, 64, 67]],
  B: [[41, 57, 60, 64, 67], [40, 59, 62, 64, 67], [38, 57, 60, 64, 65], [43, 59, 62, 65, 69], [41, 57, 60, 64, 67], [40, 59, 62, 64, 67], [38, 57, 60, 64, 65], [43, 57, 60, 65, 67]],
  C: [[45, 60, 64, 67, 71], [41, 57, 60, 64, 67], [36, 59, 62, 64, 67], [43, 59, 62, 65, 69], [45, 60, 64, 67, 71], [41, 57, 60, 64, 67], [38, 57, 60, 64, 65], [43, 57, 60, 65, 67]],
}];
// Notes for one bar: [instrument, beat, midi note, loudness, length in beats].
export function bar(t, n) {
  const T = TUNES[t], sec = Math.floor(n / 8) % T.form.length, S = T.form[sec], i = n % 8, c = T[S][i], o = [], r = rnd(n * 97 + t * 13 + 5), first = n < 8, thin = sec === 3 || sec === 6;
  if (t === 0) {
    o.push(['bass', 0, c[0], .5, 1.8], ['bass', 2, i % 2 ? c[0] : c[0] + (c[0] < 43 ? 7 : -5), .36, 1.8]); const P = thin ? [1, 3, 2, 4, 1, 3, 2, 3] : [1, 3, 4, 2, 3, 4, 2, 3];
    P.forEach((k, q) => o.push(['pluck', q / 2 + (q % 2 ? T.swing : 0) + r() * .012, c[k], .3 + (q % 4 ? 0 : .1) + r() * .07, 2])); if (!first && !thin) for (let q = 0; q < 8; q++) o.push(['shaker', q / 2 + (q % 2 ? T.swing : 0), 0, q % 2 ? .1 : .045, .2]);
  } else {
    for (const [b, k, v] of [[0, 0, .6], [1.5, 0, .32], [2, 12, .3], [2.75, 7, .34], [3.5, 0, .34]]) if (!thin || b === 0 || b === 2.75) o.push(['round', b + (b % 1 === .5 ? T.swing : 0), c[0] + (c[0] + k > 52 ? k - 12 : k), v, b ? .5 : 1.2]);
    for (const [b, v, l] of i % 2 ? [[.5, .3, 1.2], [2.5, .26, 1.2]] : [[0, .32, 1.6], [2.5, .28, 1.2]]) c.slice(1).forEach((m, k) => o.push(['keys', b + T.swing * (b % 1 ? 1 : 0) + k * .012, m, v * (1 - k * .08), l]));
    if (!first) { for (const b of [0, 2.5]) o.push(['kick', b, 0, .5, .3]); for (const b of [1, 3]) o.push(['snap', b, 0, .22, .2]); } for (let q = 0; q < 8; q++) if (!thin || q % 2) o.push(['shaker', q / 2 + (q % 2 ? T.swing : 0), 0, q % 2 ? .13 : .06, .2]);
  }
  // The melody rests in the first pass and in the thin sections, and repeats its shape when a section comes back.
  if (!first && !thin) { const m = rnd(S.charCodeAt(0) * 31 + (i % 4) * 7 + t * 101 + (i > 5 ? 3 : 0)), L = T.scale, R = [[0, 1.5, 2], [.5, 1, 2.5], [0, 2, 3, 3.5], [1, 2.5]][m() * 4 | 0]; let k = 1 + (m() * 4 | 0); if (i % 4 !== 3) for (const b of R) { const q = L.map((v, j) => [Math.abs(j - k) + (b % 1 || c.slice(1).some(x => (x - v) % 12 === 0) ? 0 : 1.6), v, j]).sort((a, z) => a[0] - z[0])[0]; o.push([t ? 'bell' : 'lead', b + (b % 1 ? T.swing : 0), q[1], .26 + m() * .08, 1.6]); k = Math.max(0, Math.min(L.length - 1, q[2] + (m() * 5 | 0) - 2)); } }
  return o;
}

// What each material sounds like when it lands.
const FEEL = { metal: 'steel alum metal duct copper bluebox rust red poly', stone: 'brick cmu mortar tile counter shingle blockwall', wet: 'concrete paint wetpaint primer mud wet topsoil mastic foam stain pWhite pSage pBlue pWarm', soft: 'insul wrap drywall fabric felt canvas tape romex plastic black yellow', loose: 'gravel dirt', glass: 'glass water', plastic: 'pvc white blue orange' }, KIND = {}; for (const k in FEEL) for (const m of FEEL[k].split(' ')) KIND[m] = k;
export const feel = mat => KIND[mat] || 'wood';

export function create(ac, dest) {
  const rate = ac.sampleRate, buses = {}, g = (v, to) => { const n = ac.createGain(); n.gain.value = v; n.connect(to); return n; }, rand = Math.random;
  const lim = ac.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 6; lim.attack.value = .004; lim.release.value = .2; lim.connect(dest);
  const noise = ac.createBuffer(1, rate * 2, rate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1; }
  const room = ac.createConvolver(); { const L = rate * 1.5 | 0, b = ac.createBuffer(2, L, rate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < L; i++) { y += ((rand() * 2 - 1) - y) * .35; d[i] = y * (1 - i / L) ** 3.2; } } room.buffer = b; } room.connect(g(.55, lim));
  buses.music = g(0, lim); buses.wet = g(0, room); buses.fx = g(0, lim); buses.amb = g(0, lim);
  /* ---------- building blocks ---------- */
  const pan = (p, to) => { if (!p || !ac.createStereoPanner) return to; const n = ac.createStereoPanner(); n.pan.value = p; n.connect(to); return n; };
  const env = (t, a, v, d, to) => { const n = ac.createGain(); n.gain.setValueAtTime(.0001, t); n.gain.linearRampToValueAtTime(v, t + a); n.gain.exponentialRampToValueAtTime(.0001, t + a + d); n.connect(to); return n; };
  const osc = (type, f, t, d, to, f2) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); o.connect(to); o.start(t); o.stop(t + d + .05); return o; };
  const hiss = (t, d, v, type, f, q, to, f2, a = .002) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q; s.connect(b).connect(env(t, a, v, d, to)); s.start(t, rand() * 1.5); s.stop(t + a + d + .05); };
  // Plucked string, worked out once per note and kept.
  const strings = {}; function string(m, soft) { const k = m + (soft ? 's' : ''); if (strings[k]) return strings[k]; const f = hz(m), n = Math.round(rate / f), L = rate * 2.2 | 0, b = ac.createBuffer(1, L, rate), d = b.getChannelData(0), r = rnd(m * 77 + 3), x = new Float32Array(n); let y = 0; for (let i = 0; i < n; i++) { y += ((r() * 2 - 1) - y) * (soft ? .2 : .32); x[i] = y; } let mean = 0; for (const v of x) mean += v / n; for (let i = 0; i < n; i++) x[i] -= mean; const damp = .9985 - Math.max(0, m - 50) * .00012; let p = 0, pk = 0; for (let i = 0; i < L; i++) { const j = p, q = (p + 1) % n, v = x[j]; d[i] = v; x[j] = (v + x[q]) * .5 * damp; p = q; pk = Math.max(pk, Math.abs(v)); } for (let i = 0; i < L; i++) d[i] *= Math.min(1, (L - i) / (rate * .3)) / pk; return strings[k] = { b, tune: (n + .5) * f / rate }; }
  const pluck = (t, m, v, to, soft) => { const s = ac.createBufferSource(), w = string(m, soft), e = ac.createGain(); s.buffer = w.b; s.playbackRate.value = w.tune; e.gain.value = v; s.connect(e); for (const q of to) e.connect(q); s.start(t); };
  const fm = (t, f, v, d, ratio, depth, to) => { const e = env(t, .006, v, d, to[0]); for (const q of to.slice(1)) e.connect(q); const c = osc('sine', f, t, d, e), md = env(t, .002, f * depth, d * .45, c.frequency); osc('sine', f * ratio, t, d, md); };
  const inst = {
    pluck: (t, m, v) => pluck(t, m, v * .55, [L1, wet]), lead: (t, m, v) => pluck(t, m, v * .85, [R1, wet], 1), bass: (t, m, v) => pluck(t, m, v * .8, [mid], 1),
    keys: (t, m, v, d) => fm(t, hz(m), v * .5, d * 1.3, 1, .7, [L1, wet]), bell: (t, m, v, d) => fm(t, hz(m), v * .6, d, 3, .5, [R1, wet]), round: (t, m, v, d) => { const e = env(t, .008, v * .7, d * .8, mid); osc('sine', hz(m), t, d, e); osc('triangle', hz(m), t, d, env(t, .006, v * .12, d * .4, mid)); },
    kick: (t, m, v) => osc('sine', 115, t, .2, env(t, .002, v * .6, .2, mid), 45), snap: (t, m, v) => { hiss(t, .11, v * .5, 'bandpass', 1900, 1.2, R1); hiss(t + .012, .09, v * .3, 'bandpass', 1500, 1, wet); }, shaker: (t, m, v) => hiss(t, .05, v * .35, 'highpass', 7000, .7, L1, 0, .012),
  };
  const mid = buses.music, wet = g(.3, buses.wet), L1 = pan(-.28, buses.music), R1 = pan(.3, buses.music);

  /* ---------- music: notes are queued a little ahead of time ---------- */
  let tune = -1, n = 0, at = 0; const beat = () => 60 / TUNES[tune].bpm;
  function play(t) { if (t === tune) return; tune = t; n = 0; at = ac.currentTime + .4; }
  function queue(until) { if (at < ac.currentTime) at = ac.currentTime + .08; while (tune >= 0 && at < until) { const b = beat(); for (const [i, q, m, v, d] of bar(tune, n)) inst[i](at + q * b, m, v, d * b); at += 4 * b; n++; } }

  /* ---------- ambience ---------- */
  const beds = [0, 1].map(t => { const o = g(0, buses.amb), s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = g(t ? .055 : .028, o), l = ac.createOscillator(), ld = g(t ? .012 : .014, v.gain); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = t ? 170 : 520; if (t) v.gain.value = .16; s.connect(f).connect(v); l.frequency.value = .09; l.connect(ld); s.start(); l.start(); return o; });
  const far = v => { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1700; f.connect(pan(rand() * 1.4 - .7, g(v, buses.amb))); f.connect(g(v * .5, buses.amb)); return f; };
  const events = [[ // neighborhood
    [5, t => { const f = 2300 + rand() * 1500, p = pan(rand() * 1.6 - .8, buses.amb), k = 2 + rand() * 4 | 0, up = rand() > .5; for (let i = 0; i < k; i++) { const a = t + i * (.13 + rand() * .05); osc('sine', f * (up ? 1 : 1.25), a, .09, env(a, .012, .035, .08, p), f * (up ? 1.3 : .95)); } }],
    [17, t => { const o = far(.5), k = 3 + rand() * 4 | 0; for (let i = 0; i < k; i++) { hiss(t + i * .42, .06, .3, 'bandpass', 900, 2, o); osc('triangle', 300, t + i * .42, .07, env(t + i * .42, .002, .2, .07, o), 180); } }],
    [48, t => { const o = far(.35); for (const d of [0, .32, .95]) { osc('sawtooth', 330, t + d, .13, env(t + d, .015, .16, .12, o), 190); hiss(t + d, .1, .12, 'bandpass', 700, 1.5, o); } }],
    [38, t => { const o = far(.22), e = env(t, .5, .16, 2.2, o); osc('sawtooth', 95, t, 2.6, e, 150); hiss(t, 2, .1, 'bandpass', 2400, 3, o, 3100, .4); }],
  ], [ // downtown
    [21, t => { const o = far(.3); for (let i = 0; i < 5; i++) { const a = t + i * .95; const e = env(a, .01, .09, .38, o); osc('square', 1040, a, .36, e); } }],
    [13, t => { const o = far(.42), k = 1 + rand() * 3 | 0; for (let i = 0; i < k; i++) { const a = t + i * (.5 + rand() * .3); for (const [f, v] of [[620, .15], [1480, .08], [2310, .04]]) osc('sine', f, a, .7, env(a, .002, v, .65, o)); hiss(a, .04, .2, 'bandpass', 1500, 1, o); } }],
    [19, t => { const o = far(.3); for (let i = 0; i < 16; i++) { hiss(t + i * .055, .035, .28, 'bandpass', 1200, 2, o); } }],
    [16, t => { const p = pan(rand() > .5 ? -.6 : .6, buses.amb); hiss(t, 2.6, .07, 'bandpass', 380, .6, p, 210, 1.3); }],
    [44, t => { const o = far(.2); for (const d of [0, .28]) for (const f of [392, 494]) osc('sawtooth', f, t + d, .2, env(t + d, .02, .07, .19, o)); }],
  ]].map(l => l.map(([gap, f]) => ({ gap, f, t: 0 })));
  let scene = -1, roomy = 1; function ambience(k) { if (k === scene) return; scene = k; beds.forEach((b, i) => b.gain.setTargetAtTime(i === k ? 1 : 0, ac.currentTime, .6)); for (const e of events[k]) e.t = ac.currentTime + 1 + rand() * e.gap; }
  function chatter() { if (scene < 0) return; for (const e of events[scene]) if (ac.currentTime > e.t) { if (level.fx) e.f(ac.currentTime + .05); e.t = ac.currentTime + e.gap * (.6 + rand() * .9); } }

  /* ---------- effects ---------- */
  const X = buses.fx, W = g(.35, room); const thud = (t, f, v, d = .12) => osc('sine', f, t, d, env(t, .002, v, d, X), f * .55), now = () => ac.currentTime + .005;
  const HIT = {
    wood: t => { const k = .94 + rand() * .12; hiss(t, .03, .5, 'bandpass', 2300 * k, 1.1, X); osc('triangle', 410 * k, t, .07, env(t, .001, .3, .07, X), 250 * k); thud(t, 150 * k, .34); hiss(t, .05, .12, 'bandpass', 1400, 1, W); },
    metal: t => { const k = .93 + rand() * .14; for (const [f, v, d] of [[523, .16, .5], [1307, .12, .42], [2210, .07, .3], [3560, .035, .2]]) osc('sine', f * k, t, d, env(t, .001, v, d, X)); hiss(t, .025, .4, 'highpass', 2600, .8, X); thud(t, 170, .22, .09); osc('sine', 1307 * k, t, .3, env(t, .001, .05, .3, W)); },
    stone: t => { hiss(t, .06, .4, 'bandpass', 900, .9, X); hiss(t + .05, .16, .09, 'bandpass', 2600, .8, X, 1500); thud(t, 118, .42, .13); },
    wet: t => { hiss(t, .32, .24, 'bandpass', 520, .8, X, 1200, .05); for (let i = 0; i < 3; i++) { const a = t + .05 + i * .07 + rand() * .03; osc('sine', 210 + rand() * 160, a, .06, env(a, .004, .12, .06, X), 480 + rand() * 200); } },
    soft: t => { hiss(t, .14, .22, 'lowpass', 900, .6, X, 300, .008); hiss(t + .1, .018, .3, 'bandpass', 3000, 1.2, X); thud(t, 105, .2, .1); },
    loose: t => { for (let i = 0; i < 9; i++) hiss(t + i * .028 + rand() * .02, .035, .2 * (1 - i / 11), 'bandpass', 1700 + rand() * 2200, 1.4, X); thud(t, 85, .2, .12); },
    glass: t => { for (const [f, v] of [[1870, .1], [3120, .07], [4810, .03]]) osc('sine', f, t, .35, env(t, .001, v, .33, X)); thud(t, 200, .14, .06); },
    plastic: t => { osc('triangle', 640, t, .06, env(t, .001, .2, .06, X), 430); hiss(t, .025, .3, 'bandpass', 1900, 1.6, X); thud(t, 180, .2, .07); },
  };
  let mat = 'wood', last = -1; const chime = (notes, gap, v, d = .55) => notes.forEach((m, i) => fm(now() + i * gap, hz(m), v, d, 2, .35, [X, W]));
  const snd = {
    material(m) { mat = feel(m); }, hit(m) { const t = now(); if (t - last < .035) return; last = t; HIT[m ? feel(m) : mat](t); },
    good: () => chime([76, 81, 85], .085, .13), bad: () => { const t = now(); for (const [f, d] of [[196, 0], [147, .13]]) osc('triangle', f, t + d, .2, env(t + d, .008, .24, .2, X)); }, tap: () => { const t = now(); osc('sine', 780, t, .035, env(t, .001, .1, .035, X), 520); hiss(t, .012, .1, 'highpass', 3000, .7, X); },
    done: () => { chime([69, 73, 76, 81, 85], .11, .15, .9); for (const m of [57, 64, 73]) fm(now() + .58, hz(m), .1, 1.5, 1, .5, [X, W]); }, grab: () => { const t = now(); hiss(t, .07, .13, 'bandpass', 900, 1, X, 1900, .01); osc('sine', 300, t, .07, env(t, .004, .1, .07, X), 430); }, drop: () => { const t = now(); hiss(t, .09, .13, 'bandpass', 1300, 1, X, 500, .01); thud(t, 130, .14, .08); },
    whoosh: () => hiss(now(), .24, .16, 'bandpass', 420, .9, X, 1500, .1), creak: () => { const t = now(); for (let i = 0; i < 9; i++) { const a = t + i * .075 + rand() * .03; osc('sawtooth', 95 + rand() * 45, a, .05, env(a, .004, .1, .05, X)); } hiss(t, .7, .07, 'bandpass', 480, 5, X, 760, .1); },
    flow: s => { const t = now(); hiss(t, s, .055, 'bandpass', 700, .7, X, 1300, .25); for (let i = 0; i < s * 7; i++) { const a = t + i / 7 + rand() * .1; osc('sine', 330 + rand() * 260, a, .05, env(a, .006, .045, .05, X), 640 + rand() * 300); } },
    step(on) { const t = now(), k = .85 + rand() * .3; if (on === 'hard') { hiss(t, .05, .1, 'bandpass', 700 * k, .9, X); thud(t, 95 * k, .11, .07); } else if (on === 'grit') for (let i = 0; i < 4; i++) hiss(t + i * .02, .03, .085, 'bandpass', 2100 * k + i * 300, 1.1, X); else hiss(t, .11, .075, 'bandpass', 1000 * k, .7, X, 600, .02); },
  };
  const level = { music: 0, fx: 0 }; function setLevels(m, f, t = ac.currentTime) { level.music = m; level.fx = f; for (const [b, v] of [['music', m * .5], ['wet', m * .5], ['fx', f * 1.3], ['amb', f * 1.2 * roomy]]) t ? buses[b].gain.setTargetAtTime(v, t, .08) : buses[b].gain.setValueAtTime(v, 0); }
  return { snd, play, queue, ambience, chatter, setLevels, setRoom(inside) { const r = inside ? .35 : 1; if (r !== roomy) { roomy = r; buses.amb.gain.setTargetAtTime(level.fx * 1.2 * r, ac.currentTime, .4); } }, get state() { return { tune, bar: n, scene, mat, level: { ...level } }; } };
}

/* ---------- the live one, started by the first click ---------- */
const KEY = 'frame-a-room-sound'; export const set = { music: 2, fx: 2 }; try { const v = JSON.parse(localStorage.getItem(KEY)); for (const k of ['music', 'fx']) if (LEVELS[v[k]]) set[k] = v[k]; } catch {}
let ac = null, live = null; export const wake = () => { try { if (!ac) { ac = new AudioContext(); live = create(ac, ac.destination); live.setLevels(GAIN[set.music], GAIN[set.fx]); if (theme >= 0) { live.play(theme); live.ambience(theme); } } if (ac.state !== 'running') ac.resume().catch(() => {}); } catch {} };
let theme = -1; export function setTheme(t) { if (t === theme) return; theme = t; live?.play(t); live?.ambience(t); }
export function change(k) { set[k] = (set[k] + 1) % LEVELS.length; try { localStorage.setItem(KEY, JSON.stringify(set)); } catch {} live?.setLevels(GAIN[set.music], GAIN[set.fx]); }
let played = 0; export const snd = new Proxy({}, { get: (_, k) => (...a) => { if (k !== 'material') counts[k] = (counts[k] || 0) + 1; if (live && ac.state === 'running') live.snd[k](...a); else if (k === 'material') live?.snd.material(...a); } }), counts = {};
// Called every frame. Music waits while it is off, and picks up at the next bar after a pause.
export function tick(inside) { if (!live || ac.state !== 'running') return; live.setRoom(inside); if (set.music) live.queue(ac.currentTime + .7); live.chatter(); }
// Quiet when the page is hidden or the headset comes off.
export const pause = off => { if (ac) (off ? ac.suspend() : ac.resume()).catch(() => {}); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) pause(false); else if (!document.body.classList.contains('xr')) pause(true); });
export const status = () => ({ ctx: ac?.state || 'none', theme, set: { ...set }, counts, ...(live?.state || {}) });
