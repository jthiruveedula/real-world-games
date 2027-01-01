// Every voice and the running mix of every game, checked as numbers.
// Run after building the games: node --test tests/sound.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

async function boot(file) {
  const { instance } = await WebAssembly.instantiate(readFileSync(file), {});
  const x = instance.exports;
  x.__wasm_call_ctors?.();
  return { x, alloc: (n) => x.blood_alloc(n, 16) >>> 0 };
}

for (const game of ['harbour', 'train', 'boat', 'tractor', 'plane', 'fire', 'rally', 'digger']) {
  const file = new URL(`../build/${game}.wasm`, import.meta.url);
  test(`${game}: voices are finite, unclipped, centred and free of clicks`, { skip: !existsSync(file) }, async () => {
    const { x, alloc } = await boot(file);
    const at = alloc(256);
    const n = x.sim_sound_info(at, 64);
    const [count, , ...loops] = new Float32Array(x.memory.buffer, at, n);
    for (let id = 0; id < count; id++) {
      const len = x.sim_sound(id, at, 0);
      const buf = alloc(len * 4);
      x.sim_sound(id, buf, len);
      const v = new Float32Array(x.memory.buffer, buf, len);
      let sum = 0, step = 0;
      for (let i = 0; i < len; i++) {
        assert.ok(Math.abs(v[i]) <= 0.81, `voice ${id} sample ${i} is ${v[i]}`);
        sum += v[i];
        if (i) step = Math.max(step, Math.abs(v[i] - v[i - 1]));
      }
      assert.ok(Math.abs(sum / len) < 0.01, `voice ${id} sits off centre by ${sum / len}`);
      if (loops[id]) assert.ok(Math.abs(v[0] - v[len - 1]) <= step, `voice ${id} clicks at the seam`);
      else assert.ok(Math.abs(v[0]) < 0.02 && Math.abs(v[len - 1]) < 0.02, `voice ${id} clicks at an end`);
    }
  });

  test(`${game}: the mix stays finite and under full scale`, { skip: !existsSync(file) }, async () => {
    const { x, alloc } = await boot(file);
    const inAt = alloc(128), outAt = alloc(32768 * 4), mixAt = alloc(256);
    const handle = x.sim_init(2027);
    for (let frame = 0; frame < 600; frame++) {
      const input = new Float32Array(x.memory.buffer, inAt, 32);
      input.fill(0);
      // Tap through the menu, then drive with the buttons held and tapped.
      const keys = frame < 120 ? (frame % 20 < 5 ? [13, 32] : []) : [38, ...(frame % 45 ? [] : [32, 72])];
      input.set([1 / 60, 1280, 720, 0, keys.length, ...keys]);
      x.sim_frame(handle, inAt, 32, outAt, 32768);
      const n = x.sim_mix(handle, mixAt, 64);
      for (const value of new Float32Array(x.memory.buffer, mixAt, n)) {
        assert.ok(Number.isFinite(value) && value >= 0 && value <= 4, `frame ${frame}: ${value}`);
      }
    }
  });
}
