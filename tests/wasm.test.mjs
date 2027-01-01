// Loads the built module the same way the host does and plays it headlessly.
// Run after ./build.sh with: node --test tests/wasm.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const bytes = readFileSync(new URL('../build/harbour.wasm', import.meta.url));
const INPUT = 32, OUT = 32768;

async function boot() {
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const x = instance.exports;
  x.__wasm_call_ctors?.();
  const alloc = (n) => x.blood_alloc(n, 16) >>> 0;
  const scratch = alloc(65536), inAt = alloc(INPUT * 4), outAt = alloc(OUT * 4);
  const text = (n) => new TextDecoder().decode(new Uint8Array(x.memory.buffer, scratch, n));
  const game = x.sim_init(2027);
  const hud = () => text(x.sim_hud(game, 0, scratch, 256));
  // One animation frame with the given key codes and pointers.
  const frame = ({ keys = [], pointers = [], width = 1280, height = 720, touch = 0 } = {}) => {
    const input = new Float32Array(x.memory.buffer, inAt, INPUT);
    input.fill(0);
    input.set([1 / 60, width, height, touch, keys.length, ...keys]);
    input[14] = pointers.length;
    pointers.forEach((p, i) => input.set([i + 1, ...p], 15 + i * 3));
    const used = x.sim_frame(game, inAt, INPUT, outAt, OUT);
    return new Float32Array(x.memory.buffer, outAt, used);
  };
  const play = (frames, inputs) => { let list; for (let i = 0; i < frames; i++) list = frame(inputs); return list; };
  const kmh = () => Number(hud().split(' ')[0]);
  return { x, scratch, text, game, hud, frame, play, kmh };
}

// A press and a release: the opening camera shot gives way to play.
function skipOpening(g) {
  g.frame(); // what is held on the first frame is not a press
  g.frame({ keys: [13] });
  g.frame();
}

// Walks the draw list the way the host does and counts the mesh draws.
function draws(list) {
  let i = 0, meshes = 0;
  for (;;) {
    const op = list[i++];
    if (op === 0) break;
    if (op === 1) i += 4;
    else if (op === 2) i += 1;
    else if (op === 3) {
      const kind = list[i + 1], count = list[i + 2];
      i += 3 + count * (kind === 0 ? 1 : kind);
    } else if (op === 4) { meshes++; i += 1; }
    else if (op === 5) i += 4;
    else assert.fail('unknown draw op ' + op);
  }
  assert.equal(i, list.length);
  return meshes;
}

test('module stays under the 300 KB budget and imports nothing', () => {
  assert.ok(bytes.length < 300 * 1024, `${bytes.length} bytes`);
  assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(bytes)), []);
});

test('shaders, meshes and the sky map come out of the module', async () => {
  const { x, scratch, text, game } = await boot();
  for (let p = 0; p < x.sim_program_count(); p++) {
    for (const stage of [0, 1]) assert.match(text(x.sim_shader(p, stage, scratch, 65536)), /#version 300 es/);
  }
  let triangles = 0;
  for (let i = 0; i < x.sim_mesh_count(game); i++) {
    const floats = x.sim_mesh(game, i, scratch, 0);
    assert.equal(floats % 36, 0);
    triangles += floats / 36;
  }
  assert.ok(triangles > 20000, `${triangles} triangles`);
  console.log(`# unique mesh triangles: ${triangles}`);
  const sizes = [];
  for (let level = 0, n; (n = x.sim_env(level, scratch, 0)); level++) sizes.push(n);
  assert.deepEqual(sizes, [24576, 6144, 1536, 384, 96]);
});

test('the truck drives, brakes and reverses on key input', async () => {
  const g = await boot();
  skipOpening(g);
  g.play(60, {});
  assert.equal(g.kmh(), 0);
  const list = g.play(120, { keys: [87] });
  assert.ok(draws(list) > 20);
  assert.ok(g.kmh() > 30, g.hud());
  g.play(150, { keys: [83] });
  assert.match(g.hud(), /km\/h {2}R/);
});

test('a finger on the gas pedal drives the truck', async () => {
  const g = await boot();
  const phone = { width: 375, height: 667, touch: 1 };
  const gas = [315, 480];
  skipOpening(g);
  g.play(120, { ...phone, pointers: [gas] });
  assert.ok(g.kmh() > 30, g.hud());
});

test('driving to the first drop counts a delivery', async () => {
  const g = await boot();
  for (let i = 0; i < 600 && !g.hud().includes('1 delivered'); i++) g.frame({ keys: [87] });
  assert.match(g.hud(), /1 delivered/);
});

test('sound samples and the mix come out of the module', async () => {
  const { x, scratch, game, frame } = await boot();
  x.sim_sound_info(scratch, 16);
  const [count, rate, ...loops] = new Float32Array(x.memory.buffer, scratch, 9);
  assert.deepEqual([count, rate, loops.join('')], [7, 22050, '1111110']);
  for (let id = 0; id < count; id++) {
    const len = x.sim_sound(id, scratch, 0);
    assert.ok(len > rate / 2 && len <= rate * 6, `voice ${id}: ${len} samples`);
  }
  const mix = () => { assert.equal(x.sim_mix(game, scratch, 16), 16); return [...new Float32Array(x.memory.buffer, scratch, 16)]; };
  frame();
  const idle = mix();
  for (let i = 0; i < 120; i++) frame({ keys: [87] });
  const driving = mix();
  assert.ok(driving[1] > idle[1] && driving[2] > idle[2], 'engine louder and higher when driving');
  frame({ keys: [77] });
  assert.equal(mix()[0], 0, 'M mutes');
});
