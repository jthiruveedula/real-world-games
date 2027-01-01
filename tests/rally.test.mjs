// Loads the built Coast Rally module and drives it headlessly with nothing but the keys.
// Run after ./build.sh rally with: node --test tests/rally.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const bytes = readFileSync(new URL('../build/rally.wasm', import.meta.url));
const INPUT = 32, OUT = 32768;
const GAS = 87, RESET = 82;

async function boot() {
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const x = instance.exports;
  x.__wasm_call_ctors?.();
  const alloc = (n) => x.blood_alloc(n, 16) >>> 0;
  const scratch = alloc(1024), inAt = alloc(INPUT * 4), outAt = alloc(OUT * 4);
  const game = x.sim_init(2027);
  const hud = () => new TextDecoder().decode(new Uint8Array(x.memory.buffer, scratch, x.sim_hud(game, 0, scratch, 256)));
  const peak = { draw: 0, drawn: 0 };
  let list;
  const frame = ({ keys = [], width = 667, height = 375, dt = 1 / 60 } = {}) => {
    const input = new Float32Array(x.memory.buffer, inAt, INPUT);
    input.fill(0);
    input.set([dt, width, height, 0, keys.length, ...keys]);
    input.set([width * 2, height * 2], 30);
    const used = x.sim_frame(game, inAt, INPUT, outAt, OUT);
    list = new Float32Array(x.memory.buffer, outAt, used);
    x.sim_stats(game, scratch, 2);
    peak.draw = Math.max(peak.draw, used);
    peak.drawn = Math.max(peak.drawn, new Float32Array(x.memory.buffer, scratch, 2)[1]);
    return list;
  };
  /** Hold the gas until the result shows, and give back that text. */
  const race = () => {
    for (let i = 0; i < 60 * 300; i++) {
      frame({ keys: [GAS] });
      if (i % 30 === 0 && /GOLD|SILVER|BRONZE|FINISH/.test(hud())) return hud();
    }
    throw new Error(`no finish: ${hud()}`);
  };
  return { x, game, frame, race, hud, peak, list: () => list };
}

test('the module stays under 300 KB', () => {
  assert.ok(bytes.length < 300 * 1024, `${bytes.length} bytes`);
});

test('holding the gas finishes the stage, wins a medal, and the best time comes back', async () => {
  const g = await boot();
  const result = g.race();
  assert.match(result, /GOLD|SILVER|BRONZE/);
  assert.ok(g.list().every(Number.isFinite));
  assert.ok(g.peak.draw < 24000, `draw list ${g.peak.draw}`);
  assert.ok(g.peak.drawn < 100000, `triangles ${g.peak.drawn}`);

  const saved = g.x.sim_progress(g.game);
  assert.ok(saved > 3000 && saved < 200000, `saved ${saved}`);
  const later = await boot();
  later.x.sim_restore(later.game, saved);
  later.frame();
  const minutes = Math.floor(saved / 6000), seconds = String(Math.floor(saved / 100) % 60).padStart(2, '0');
  assert.match(later.hud(), new RegExp(`Best ${minutes}:${seconds}`));
});

test('memory stays flat over several runs and restarts', async () => {
  const g = await boot();
  g.race();
  const size = g.x.memory.buffer.byteLength;
  for (let run = 0; run < 3; run++) {
    // Holding Reset starts over from the line.
    for (let i = 0; i < 90; i++) g.frame({ keys: [RESET] });
    g.frame();
    assert.doesNotMatch(g.hud(), /\/5/);
    g.race();
  }
  assert.equal(g.x.memory.buffer.byteLength, size);
});
