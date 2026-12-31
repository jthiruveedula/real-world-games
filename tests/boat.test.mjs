// Loads the built Harbour Pilot module and plays it headlessly.
// Run after ./build.sh boat with: node --test tests/boat.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const bytes = readFileSync(new URL('../build/boat.wasm', import.meta.url));
const INPUT = 32, OUT = 32768;
const TUG_MESH = 3, KEY_STAGE_2 = 50;

async function boot() {
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const x = instance.exports;
  x.__wasm_call_ctors?.();
  const alloc = (n) => x.blood_alloc(n, 16) >>> 0;
  const scratch = alloc(1024), inAt = alloc(INPUT * 4), outAt = alloc(OUT * 4);
  const game = x.sim_init(2027);
  const hud = () => new TextDecoder().decode(new Uint8Array(x.memory.buffer, scratch, x.sim_hud(game, 0, scratch, 256)));
  let tug = [0, 0], list;
  // One animation frame; the tug's place is read back from its model matrix.
  const frame = ({ keys = [], pointers = [], width = 1280, height = 720, dt = 1 / 30 } = {}) => {
    const input = new Float32Array(x.memory.buffer, inAt, INPUT);
    input.fill(0);
    input.set([dt, width, height, 0, keys.length, ...keys]);
    input[14] = pointers.length;
    pointers.forEach((p, i) => input.set([i + 1, ...p], 15 + i * 3));
    const used = x.sim_frame(game, inAt, INPUT, outAt, OUT);
    list = new Float32Array(x.memory.buffer, outAt, used);
    let i = 0, matrix;
    while (i < list.length) {
      const op = list[i++];
      if (op === 0) break;
      if (op === 1 || op === 5) i += 4;
      else if (op === 2) i += 1;
      else if (op === 3) {
        const kind = list[i + 1], n = list[i + 2] * (kind === 0 ? 1 : kind);
        if (n === 16) matrix = list.slice(i + 3, i + 19);
        i += 3 + n;
      } else {
        if (list[i] === TUG_MESH && matrix) tug = [matrix[12], matrix[14]];
        i += 1;
      }
    }
    return list;
  };
  const stats = () => {
    x.sim_stats(game, scratch, 2);
    return Array.from(new Float32Array(x.memory.buffer, scratch, 2));
  };
  return { x, game, frame, hud, stats, tug: () => tug.slice() };
}

test('the module stays under 300 KB', () => {
  assert.ok(bytes.length < 300 * 1024, `${bytes.length} bytes`);
});

test('every stage runs frames with finite draw data', async () => {
  for (const stage of [1, 2, 3]) {
    const g = await boot();
    g.frame({ keys: [48 + stage] });
    let list;
    for (let i = 0; i < 600; i++) list = g.frame();
    assert.ok(list.length > 100);
    assert.ok(list.every(Number.isFinite), `stage ${stage}`);
    assert.match(g.hud(), /Level 1/);
  }
});

test('age 2-4 finishes level 1 untouched in under two minutes', async () => {
  const g = await boot();
  let seconds = 0;
  while (seconds < 120 && !g.hud().includes('Level 2')) {
    g.frame();
    seconds += 1 / 30;
  }
  assert.match(g.hud(), /Level 2/);
});

test('age 5-7: a finger high on the screen, far past the water, still steers', async () => {
  for (const [width, height] of [[1280, 720], [375, 667], [667, 375]]) {
    const g = await boot();
    g.frame({ keys: [KEY_STAGE_2], width, height });
    for (let i = 0; i < 120; i++) g.frame({ width, height });
    const [x0, z0] = g.tug();
    for (let i = 0; i < 450; i++) g.frame({ width, height, pointers: [[width / 2, height * 0.04]] });
    const [x1, z1] = g.tug();
    assert.ok(Math.hypot(x1 - x0, z1 - z0) > 10, `${width}x${height}`);
  }
});

test('a short screen gets a short panel', async () => {
  const g = await boot();
  g.frame({ keys: [51], width: 667, height: 375 });
  const lines = g.hud().split('\n').filter(Boolean);
  assert.ok(lines.length <= 2 && lines.every((l) => l.length <= 24), lines.join(' | '));
});

test('the drawn figure counts what a frame submits, shadows included', async () => {
  const g = await boot();
  g.frame();
  const [total, drawn] = g.stats();
  assert.ok(total > 0 && drawn > 0 && drawn !== total, `${total} ${drawn}`);
});

test('a kept level comes back in a new visit, and a bad number is ignored', async () => {
  const first = await boot();
  first.x.sim_restore(first.game, 209);
  const saved = first.x.sim_progress(first.game);
  assert.equal(saved, 209);
  const next = await boot();
  next.x.sim_restore(next.game, saved);
  next.x.sim_restore(next.game, 987654);
  next.frame();
  assert.equal(next.x.sim_progress(next.game), 209);
  assert.match(next.hud(), /Level 9/);
});
