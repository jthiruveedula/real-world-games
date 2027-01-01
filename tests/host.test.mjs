// Runs host-shim/shim.js against a pretend page, graphics card and module, so the host's own
// choices can be checked without a browser. Needs no build: node --test tests/host.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const shim = readFileSync(new URL('../host-shim/shim.js', import.meta.url), 'utf8');

async function boot({ haptic = true, vibrate = true, store = {} } = {}) {
  const heard = {}, calls = { vibrate: [], samples: [], programs: 0 };
  const on = (key) => (type, f) => (heard[key + type] ||= []).push(f);
  const element = (id) => ({ id, style: {}, children: [], attrs: {}, textContent: 'AA==', hidden: id === 'shake' || id === 'error',
    clientWidth: 400, clientHeight: 800, offsetLeft: 10, width: 0, height: 0,
    addEventListener: on(id + ':'), setAttribute(k, v) { this.attrs[k] = String(v); }, append() {}, setPointerCapture() {},
    getContext: () => gl });
  const gl = new Proxy({}, { get: (_, k) => {
    if (k === 'createProgram') return () => (calls.programs++, {});
    if (k === 'renderbufferStorageMultisample') return (target, samples) => calls.samples.push(samples);
    if (k === 'getParameter') return () => 4;
    if (/^[A-Z_0-9]+$/.test(k)) return k;
    return () => true;
  } });
  const memory = new WebAssembly.Memory({ initial: 16 });
  let next = 1024, cue = 0;
  const x = {
    memory, blood_alloc: (n) => { const at = next; next += (n + 15) & ~15; return at; }, blood_free() {},
    sim_init: () => 1n, sim_title: () => 0, sim_uniforms: () => 0, sim_program_count: () => 1, sim_shader: () => 0,
    sim_mesh_count: () => 0, sim_env: () => 0, sim_hud: () => 0, sim_sound_label: () => 0, sim_mix: () => 0, sim_stats: () => 0,
    // One scene picture with four samples, as `scene_pass` asks for.
    sim_frame: (h, inAt, n, outAt) => {
      const input = new Float32Array(memory.buffer, inAt, n);
      new Float32Array(memory.buffer, outAt, 5).set([1, 3, input[30], input[31], 4]);
      return 5;
    },
    ...(haptic && { sim_haptic: (h, at) => { if (!cue) return 0; new Float32Array(memory.buffer, at, 1)[0] = cue; cue = 0; return 1; } }),
  };
  const elements = {};
  let tick = null, now = 1000;
  const context = {
    document: { hidden: false, getElementById: (id) => (elements[id] ||= element(id)), createElement: element, addEventListener: on('document:') },
    navigator: vibrate ? { vibrate: (p) => calls.vibrate.push(p) } : {},
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    matchMedia: () => ({ matches: true }), addEventListener: on(''), devicePixelRatio: 3,
    requestAnimationFrame: (f) => { tick = f; return 1; }, cancelAnimationFrame: () => { tick = null; },
    performance: { now: () => now }, WebAssembly: { instantiate: async () => ({ instance: { exports: x } }) },
    atob, TextDecoder, Uint8Array, Float32Array, Math, Number, Array, Set, Map,
  };
  context.window = context;
  vm.runInNewContext(shim, context);
  await new Promise((done) => setImmediate(done));
  return {
    calls, store, elements, document: context.document,
    canvas: () => elements.view,
    fire: (key, event = {}) => (heard[key] || []).forEach((f) => f({ preventDefault() {}, ...event })),
    // Draw frames `ms` apart for `seconds`.
    run: (seconds, ms = 16) => { for (let i = 0; i < seconds * 1000 / ms && tick; i++) tick(now += ms); },
    buzz: (ms) => { cue = ms; },
    running: () => !!tick,
  };
}

test('steady frames keep the sharpest picture, slow ones shrink it in steps and calm brings it back', async () => {
  const g = await boot();
  g.run(20);
  assert.equal(g.canvas().width, 800);
  // Slow while the picture is big, quick once it is smaller.
  for (let i = 0; i < 40 && g.canvas().width > 500; i++) g.run(2, g.canvas().width > 500 ? 30 : 16);
  assert.equal(g.canvas().width, 500);
  g.run(60);
  assert.equal(g.canvas().width, 800);
});

test('a rung climbed back to and found too slow is not tried again', async () => {
  const g = await boot();
  const widths = [];
  for (let i = 0; i < 200; i++) {
    g.run(2, g.canvas().width > 600 ? 30 : 16);
    if (widths.at(-1) !== g.canvas().width) widths.push(g.canvas().width);
  }
  assert.deepEqual(widths, [800, 600, 800, 600]);
});

test('a display held at 30 frames a second keeps its picture', async () => {
  const g = await boot();
  g.run(120, 33.3);
  assert.equal(g.canvas().width, 800);
});

test('a hopeless phone ends at the smallest picture without multisampling', async () => {
  const g = await boot();
  // Every rung helps a little, but never enough.
  const cost = () => 16 + g.canvas().width / 5 + (g.calls.samples.at(-1) ? 40 : 0);
  for (let i = 0; i < 60; i++) g.run(2, cost());
  assert.equal(g.canvas().width, 300);
  assert.equal(g.calls.samples.at(-1), 0);
});

test('vibration waits for a touch, obeys its button and stops with the tab', async () => {
  const store = {};
  const g = await boot({ store });
  g.buzz(12);
  g.run(0.2);
  assert.equal(g.calls.vibrate.length, 0, 'nothing before the player has touched the page');
  g.fire('pointerup');
  g.buzz(12);
  g.run(0.2);
  assert.equal(JSON.stringify(g.calls.vibrate), '[[12]]');
  assert.equal(g.elements.shake.hidden, false);
  g.fire('shake:click');
  assert.equal(store['real-world-games:vibration'], 'off');
  assert.equal(g.elements.shake.attrs['aria-pressed'], 'false');
  g.calls.vibrate.length = 0;
  g.buzz(12);
  g.run(0.2);
  assert.equal(g.calls.vibrate.length, 0);
  const again = await boot({ store });
  assert.equal(again.elements.shake.attrs['aria-pressed'], 'false', 'the choice is kept');
  g.document.hidden = true;
  g.fire('document:visibilitychange');
  assert.equal(JSON.stringify(g.calls.vibrate), '[0]');
});

test('no vibration, or a game without the export: no button and no trouble', async () => {
  for (const options of [{ vibrate: false }, { haptic: false }]) {
    const g = await boot(options);
    g.fire('pointerup');
    g.buzz(12);
    g.run(1);
    assert.equal(g.elements.shake.hidden, true);
    assert.equal(g.calls.vibrate.length, 0);
    assert.ok(g.running());
  }
});

test('a lost graphics context is built again and play carries on', async () => {
  const g = await boot();
  g.run(1);
  g.fire('view:webglcontextlost');
  assert.equal(g.running(), false);
  assert.equal(g.elements.error.hidden, false);
  g.fire('view:webglcontextrestored');
  assert.equal(g.elements.error.hidden, true);
  assert.equal(g.calls.programs, 2);
  assert.ok(g.running());
});
