// Plays one fixed script of inputs through two builds of the harbour and compares
// everything the host is given, value for value. The older build may export hr_*.
// Usage: node tests/same.mjs before.wasm [after.wasm]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const [beforePath, afterPath = new URL('../build/harbour.wasm', import.meta.url)] = process.argv.slice(2);
if (!beforePath) {
  console.error('usage: node tests/same.mjs before.wasm [after.wasm]');
  process.exit(2);
}
const INPUT = 32, OUT = 32768, BIG = 1 << 20, FRAMES = 6000;

async function boot(path) {
  const { instance } = await WebAssembly.instantiate(readFileSync(path), {});
  const x = instance.exports;
  x.__wasm_call_ctors?.();
  const prefix = x.sim_init ? 'sim_' : 'hr_';
  const call = (name, ...args) => x[prefix + name](...args) >>> 0;
  const alloc = (n) => x.blood_alloc(n, 16) >>> 0;
  const scratch = alloc(BIG * 4), inAt = alloc(INPUT * 4), outAt = alloc(OUT * 4);
  const game = x[prefix + 'init'](2027);
  const text = (n) => new TextDecoder().decode(new Uint8Array(x.memory.buffer, scratch, n));
  // Bit patterns, so that -0 and NaN count as well.
  const bits = (at, n) => new Uint32Array(x.memory.buffer, at, n).slice();
  return { x, call, scratch, inAt, outAt, game, text, bits };
}

const a = await boot(beforePath), b = await boot(afterPath);
let compared = 0;
function same(what, of) {
  const p = of(a), q = of(b);
  if (typeof p === 'object') {
    assert.equal(q.length, p.length, `${what}: length`);
    for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) assert.fail(`${what}: value ${i} differs (${p[i]} / ${q[i]})`);
    compared += p.length;
  } else {
    assert.equal(q, p, what);
    compared++;
  }
  return p;
}
const floats = (m, n) => m.bits(m.scratch, n);

// Everything made once.
same('program count', (m) => m.call('program_count'));
for (let p = 0; p < a.call('program_count'); p++) {
  for (const stage of [0, 1]) same(`shader ${p}:${stage}`, (m) => m.text(m.call('shader', p, stage, m.scratch, BIG)));
}
same('uniforms', (m) => m.text(m.call('uniforms', m.scratch, BIG)));
const meshes = same('mesh count', (m) => m.call('mesh_count', m.game));
for (let i = 0; i < meshes; i++) same(`mesh ${i}`, (m) => floats(m, m.call('mesh', m.game, i, m.scratch, BIG)));
for (let level = 0; level < 6; level++) same(`env ${level}`, (m) => floats(m, m.call('env', level, m.scratch, BIG)));
same('sound info', (m) => floats(m, m.call('sound_info', m.scratch, 64)));
for (let id = 0; id < 7; id++) same(`sound ${id}`, (m) => floats(m, m.call('sound', id, m.scratch, BIG)));

// The script. A frame is a pure function of its number.
const WIDE = { width: 1280, height: 720, touch: 0 }, PHONE = { width: 375, height: 667, touch: 1 };
const LAND = { width: 667, height: 375, touch: 1 };
const buttons = ({ width: w, height: h }) => {
  const r = Math.min(Math.min(Math.max(Math.min(w, h) * 0.11, 28), 52), (w - 52) / 7.9);
  const base = h - 46 - r, small = r * 0.55;
  return {
    left: [12 + r, base], right: [24 + r * 3, base], gas: [w - 12 - r, base - r * 0.4], brake: [w - 22 - r * 3, base],
    drift: [w - 12 - r, base - r * 2.55], camera: [w - 12 - small, 12 + small], reset: [w - 24 - small * 3, 12 + small],
    rain: [w - 12 - small, 24 + small * 3],
  };
};
function script(f) {
  const s = { ...WIDE, keys: [], pointers: [], dt: 1 / 60, calm: 0 };
  const tap = (at, key) => { if (f >= at && f < at + 3) s.keys.push(key); };
  // Keys: straight to the first drop, then turns, braking, reversing and drifting.
  if (f < 2700) {
    if (f >= 60 && f < 900) s.keys.push(87);
    if (f >= 900 && f < 2200) s.keys.push(f % 500 < 400 ? 38 : 40);
    if (f % 300 >= 100 && f % 300 < 140 && f > 700) s.keys.push(f % 600 < 300 ? 65 : 39);
    if (f >= 1400 && f < 1460) s.keys.push(32, 68);
    if (f >= 2200) s.keys.push(83);
    tap(500, 84); // rain on
    tap(1000, 67); // orbit camera
    tap(1200, 67);
    tap(1600, 77); // mute
    tap(1700, 77);
    tap(2500, 82); // reset
    if (f >= 1000 && f < 1200) s.pointers = [[600 + (f - 1000), 300 + (f % 40)]]; // drag to look
  } else if (f < 4600) {
    // A phone held upright: every button under a finger.
    Object.assign(s, PHONE);
    const at = buttons(PHONE);
    s.pointers = [at.gas];
    if (f % 400 < 80) s.pointers.push(at.left);
    else if (f % 400 < 160) s.pointers.push(at.right);
    if (f >= 3300 && f < 3380) s.pointers = [at.brake];
    if (f >= 3600 && f < 3700) s.pointers.push(at.drift);
    if (f >= 3800 && f < 3803) s.pointers.push(at.camera);
    if (f >= 4000 && f < 4003) s.pointers.push(at.rain); // off
    if (f >= 4100 && f < 4103) s.pointers.push(at.rain); // and on again
    if (f >= 4400 && f < 4403) s.pointers.push(at.reset);
  } else {
    // Sideways phone, uneven and stalled frames, calm motion.
    Object.assign(s, LAND);
    const at = buttons(LAND);
    s.pointers = f % 700 < 600 ? [at.gas] : [at.brake];
    if (f % 250 < 60) s.pointers.push(f % 500 < 250 ? at.left : at.right);
    s.dt = f % 97 === 0 ? 0.4 : [1 / 30, 1 / 60, 1 / 120, 0][f % 4];
    s.calm = f > 5300 ? 1 : 0;
  }
  return s;
}

let wetFrames = 0, delivered = 0;
for (let f = 0; f < FRAMES; f++) {
  const s = script(f);
  const step = (m) => {
    const input = new Float32Array(m.x.memory.buffer, m.inAt, INPUT);
    input.fill(0);
    input.set([s.dt, s.width, s.height, s.touch, s.keys.length, ...s.keys]);
    input[13] = s.calm;
    input[14] = s.pointers.length;
    s.pointers.forEach((p, i) => input.set([i + 1, ...p], 15 + i * 3));
    input.set([s.width * 2, s.height * 2], 30);
    return m.bits(m.outAt, m.call('frame', m.game, m.inAt, INPUT, m.outAt, OUT));
  };
  const list = same(`frame ${f} draw list`, step);
  // The rain program is only asked for while it is raining.
  const values = new Float32Array(list.buffer);
  for (let i = 0; i + 1 < values.length; i++) if (values[i] === 2 && values[i + 1] === 5) { wetFrames++; break; }
  const hud = same(`frame ${f} hud`, (m) => m.text(m.call('hud', m.game, s.touch, m.scratch, 256)));
  delivered = Math.max(delivered, Number(/(\d+) delivered/.exec(hud)[1]));
  same(`frame ${f} mix`, (m) => floats(m, m.call('mix', m.game, m.scratch, 64)));
  same(`frame ${f} sound label`, (m) => m.text(m.call('sound_label', m.game, m.scratch, 256)));
  same(`frame ${f} stats`, (m) => floats(m, m.call('stats', m.game, m.scratch, 8)));
}
assert.ok(wetFrames > 1000, `only ${wetFrames} wet frames`);
console.log(`identical: ${FRAMES} frames (${wetFrames} with rain, ${delivered} delivered), ${compared} values compared`);
