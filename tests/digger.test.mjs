// Loads the digger module the way the host does. A scripted driver plays every job
// with nothing but keys. Run after ./build.sh digger with: node --test tests/digger.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const file = new URL('../build/digger.wasm', import.meta.url);
const skip = !existsSync(file);
const INPUT = 32, OUT = 32768;
const LEFT = 37, UP = 38, RIGHT = 39, DOWN = 40, SPACE = 32, TIP = 72, MENU = 80;

async function boot() {
  const bytes = readFileSync(file);
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const x = instance.exports;
  x.__wasm_call_ctors?.();
  const alloc = (n) => x.blood_alloc(n, 16) >>> 0;
  const scratch = alloc(1 << 20), inAt = alloc(INPUT * 4), outAt = alloc(OUT * 4), lookAt = alloc(128);
  const game = x.sim_init(2027);
  const triangles = [];
  for (let i = 0; i < x.sim_mesh_count(game); i++) triangles.push(x.sim_mesh(game, i, scratch, 1 << 18) / 36);
  const g = { x, game, triangles, peak: 0, drawn: 0, calls: 0, list: null };
  g.frame = ({ keys = [], touch = null, width = 1024, height = 600, calm = 0 } = {}) => {
    const input = new Float32Array(x.memory.buffer, inAt, INPUT);
    input.fill(0);
    input.set([1 / 60, width, height, 0, keys.length, ...keys]);
    input[13] = calm;
    if (touch) input.set([1, 1, touch[0], touch[1]], 14);
    input[30] = width;
    input[31] = height;
    const used = x.sim_frame(game, inAt, INPUT, outAt, OUT);
    g.list = new Float32Array(x.memory.buffer, outAt, used);
    g.peak = Math.max(g.peak, used);
    return g.list;
  };
  g.look = () => {
    x.digger_look(game, lookAt, 25);
    const v = new Float32Array(x.memory.buffer, lookAt, 25);
    return {
      level: v[0], menu: v[1], soil: v[2], load: v[3], truck: v[4], share: v[5], stars: v[6],
      tx: v[7], tz: v[9], facing: v[10], x: v[12], z: v[13], mx: v[14], mz: v[15], held: v[16],
      phase: v[17], mh: v[22], hx: v[23], hz: v[24],
    };
  };
  g.labels = (width = 1024, height = 600) => {
    const n = x.sim_labels(game, width, height, scratch, 4096);
    return new TextDecoder().decode(new Uint8Array(x.memory.buffer, scratch, n)).trim().split('\n').map((l) => l.split('\t'));
  };
  g.tap = (key) => {
    g.frame();
    for (let i = 0; i < 3; i++) g.frame({ keys: [key] });
    for (let i = 0; i < 3; i++) g.frame();
  };
  g.progress = () => x.sim_progress(game) >>> 0;
  return g;
}

/** Triangles and mesh draws in one draw list. */
function count(g) {
  const list = g.list;
  let tris = 0, calls = 0;
  for (let i = 0; i < list.length;) {
    const op = list[i++];
    if (op === 0) break;
    if (op === 1 || op === 5) i += 4;
    else if (op === 2) i += 1;
    else if (op === 4) { tris += g.triangles[list[i++]]; calls += 1; }
    else if (op === 3) i += 3 + list[i + 1] * list[i + 2];
    else throw new Error(`unknown draw op ${op}`);
  }
  g.drawn = Math.max(g.drawn, tris);
  g.calls = Math.max(g.calls, calls);
}

function choose(g, level) {
  g.frame();
  if (g.look().level === level && !g.look().menu) return;
  if (!g.look().menu) g.tap(MENU);
  for (let cur = g.look().level; cur !== level; cur = (cur + 1) % 9) g.tap(RIGHT);
  g.tap(SPACE);
  for (let i = 0; i < 30; i++) g.frame();
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Play the chosen job; returns game seconds taken. */
function play(g, level) {
  let frames = 0;
  const step = (keys) => {
    g.frame({ keys });
    if (++frames % 30 === 0) count(g);
  };
  const idle = (n) => { for (let i = 0; i < n; i++) step([]); };
  const goTo = (x, z) => {
    for (let i = 0; i < 720; i++) {
      const s = g.look();
      if (s.stars) return;
      const a = wrap(Math.atan2(x - s.x, z - s.z) - s.facing);
      const r = Math.hypot(x - s.x, z - s.z) - Math.hypot(s.tx - s.x, s.tz - s.z);
      const keys = [];
      if (a > 0.08) keys.push(LEFT); else if (a < -0.08) keys.push(RIGHT);
      if (r > 0.25) keys.push(UP); else if (r < -0.25) keys.push(DOWN);
      if (!keys.length) break;
      step(keys);
    }
    idle(2);
  };
  const dig = (done, most = 300) => {
    for (let i = 0; i < most; i++) {
      step([SPACE]);
      const s = g.look();
      if (done(s) || s.stars) break;
    }
    idle(2);
  };
  const tip = () => {
    idle(2);
    step([TIP]);
    for (let i = 0; i < 240; i++) {
      step([]);
      const s = g.look();
      if (!s.load && !s.held) break;
    }
    idle(20);
  };
  const full = (s) => s.load >= 1800;
  for (let cycle = 1; cycle < 60 && frames < 60 * 600; cycle++) {
    let s = g.look();
    if (s.stars) break;
    if (level === 0) { goTo(0, 3.6); dig((v) => v.load > 950); tip(); }
    else if (level === 1) {
      if (s.phase) idle(30);
      else { goTo(0.3 * (cycle % 3), 3.6); dig(full); goTo(-3.9, 0); tip(); }
    } else if (level === 4) {
      if (s.phase) idle(30);
      else { if (!s.held) { goTo(s.mx, s.mz); dig((v) => v.held, 180); } goTo(-3.9, 0); tip(); }
    } else if (level === 5) {
      if (s.mh < -0.1) {
        if (s.load < 300) { goTo(s.hx, s.hz); dig(full, 150); s = g.look(); }
        goTo(s.mx, s.mz); tip();
      } else {
        if (s.load) { goTo(-3.2, 2); tip(); }
        goTo(s.mx, s.mz); dig(full, 150); s = g.look();
        if (s.load) { goTo(s.mx < 0 ? 1 : -1, s.mz > 3.7 ? 3 : 4.5); if (s.mh < 0.1) goTo(-3.2, 2); tip(); }
      }
    } else {
      goTo(s.mx, s.mz); dig(full, 210); s = g.look();
      if (s.load) { goTo(cycle % 2 ? 3.6 : -3.6, 2 + (cycle % 3)); tip(); }
    }
  }
  idle(90);
  assert.ok(g.look().stars, `level ${level + 1} not finished: ${JSON.stringify(g.look())}`);
  return frames / 60;
}

test('module stays under the 300 KB budget and imports nothing', { skip }, () => {
  const bytes = readFileSync(file);
  assert.ok(bytes.length < 300 * 1024, `${bytes.length} bytes`);
  assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(bytes)), []);
});

test('a driver using only keys finishes every job, no soil is lost, and stars come back', { skip }, async () => {
  const g = await boot();
  g.frame();
  for (let level = 0; level < 7; level++) {
    choose(g, level);
    const soil = g.look().soil;
    const seconds = play(g, level);
    assert.equal(g.look().soil, soil, `level ${level + 1} made or lost soil`);
    console.log(`level ${level + 1}: ${seconds.toFixed(0)} s, ${g.look().stars} stars`);
  }
  console.log(`draw list peak ${g.peak} floats, ${g.drawn} triangles and ${g.calls} draw calls at most`);
  assert.ok(g.peak < OUT, `${g.peak} floats`);
  assert.ok(g.drawn <= 80000, `${g.drawn} triangles`);
  const saved = g.progress();
  for (let level = 0; level < 7; level++) assert.ok((saved >> (level * 2)) & 3, `no stars kept for level ${level + 1}`);
  const again = await boot();
  again.x.sim_restore(again.game, saved);
  again.frame();
  assert.equal(again.progress(), saved);
});

test('a key held through a win does nothing', { skip }, async () => {
  const g = await boot();
  g.frame();
  choose(g, 0);
  play(g, 0);
  choose(g, 1);
  choose(g, 0);
  // DIG stays held from before the win; TIP is pressed once the bucket is full.
  let tipped = false;
  for (let i = 0; i < 1800 && !g.look().stars; i++) {
    const press = !tipped && g.look().load > 950;
    tipped ||= press;
    g.frame({ keys: press ? [SPACE, TIP] : [SPACE] });
  }
  assert.ok(g.look().stars);
  for (let i = 0; i < 240; i++) g.frame({ keys: [SPACE] });
  assert.equal(g.look().level, 0);
});

test('calm frames and small screens draw too', { skip }, async () => {
  const g = await boot();
  for (const [width, height] of [[320, 568], [667, 375], [1280, 800]]) {
    assert.ok(g.frame({ width, height, calm: 1 }).length > 20);
  }
});

test('with each joint on, the boom lowers the bucket in and Open empties it', { skip }, async () => {
  const g = await boot();
  g.x.sim_restore(g.game, 65536);
  g.frame();
  let n = 0;
  for (; n < 900 && g.look().load <= 900; n++) g.frame({ keys: [DOWN] });
  assert.ok(g.look().load > 900, `load ${g.look().load} after ${n} frames, teeth ${new Float32Array(g.x.memory.buffer)[0]}`);
  for (n = 0; n < 900 && !g.look().stars; n++) g.frame({ keys: [TIP] });
  assert.ok(g.look().stars > 0, 'the first job is won');
});
