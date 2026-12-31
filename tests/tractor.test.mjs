// Loads the tractor module the way the host does and plays it headlessly.
// Run after ./build.sh tractor with: node --test tests/tractor.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const bytes = readFileSync(new URL('../build/tractor.wasm', import.meta.url));
const INPUT = 32, OUT = 1 << 18;

async function boot() {
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const x = instance.exports;
  x.__wasm_call_ctors?.();
  const alloc = (n) => x.blood_alloc(n, 16) >>> 0;
  const scratch = alloc(65536), inAt = alloc(INPUT * 4), outAt = alloc(OUT * 4);
  const game = x.sim_init(2027);
  const frame = (keys = [], width = 1280, height = 720) => {
    const input = new Float32Array(x.memory.buffer, inAt, INPUT);
    input.fill(0);
    input.set([1 / 60, width, height, 0, keys.length, ...keys]);
    const used = x.sim_frame(game, inAt, INPUT, outAt, OUT);
    return new Float32Array(x.memory.buffer, outAt, used);
  };
  const stats = () => {
    x.sim_stats(game, scratch, 2);
    return Array.from(new Float32Array(x.memory.buffer, scratch, 2));
  };
  return { x, game, frame, stats };
}

test('module stays under the 300 KB budget and imports nothing', () => {
  assert.ok(bytes.length < 300 * 1024, `${bytes.length} bytes`);
  assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(bytes)), []);
});

test('frames run and report under sixty thousand drawn triangles', async () => {
  const { frame, stats } = await boot();
  let most = 0;
  for (let i = 0; i < 600; i++) {
    const list = frame(i % 120 < 60 ? [38] : [38, 37]);
    assert.ok(list.length > 0);
    const [, drawn] = stats();
    most = Math.max(most, drawn);
  }
  assert.ok(most > 10000 && most < 60000, `${most} triangles`);
  console.log(`# most triangles drawn in a frame: ${most}`);
});
