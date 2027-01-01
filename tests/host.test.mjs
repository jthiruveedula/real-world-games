// Runs host-shim/shim.js against a pretend page, graphics card and module, so the host's own
// choices can be checked without a browser. Needs no build: node --test tests/host.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const shim = readFileSync(new URL('../host-shim/shim.js', import.meta.url), 'utf8');

async function boot(options = {}) {
  const { haptic = true, vibrate = true, store = {} } = options;
  const heard = {}, calls = { vibrate: [], samples: [], audio: [], texture: [], programs: 0, focus: 0, made: 0 };
  const page = { focused: true };
  const on = (key) => (type, f) => (heard[key + type] ||= []).push(f);
  const element = (id) => ({ id, style: {}, children: [], attrs: {}, appendChild(c) { this.children.push(c); }, textContent: 'AA==', hidden: id === 'shake' || id === 'easy' || id === 'steer' || id === 'steer-note' || id === 'error',
    clientWidth: 400, clientHeight: 800, offsetLeft: 10, width: 0, height: 0,
    addEventListener: on(id + ':'), setAttribute(k, v) { this.attrs[k] = String(v); }, append() {}, setPointerCapture() { if (options.gone) throw new Error('NotFoundError'); }, focus() { calls.focus++; },
    getContext: () => gl });
  const gl = new Proxy({}, { get: (_, k) => {
    if (k === 'createProgram') return () => (calls.programs++, {});
    if (k === 'renderbufferStorageMultisample') return (target, samples) => calls.samples.push(samples);
    if (k === 'texParameteri') return (target, name, value) => calls.texture.push([name, value]);
    if (k === 'getParameter') return () => 4;
    if (k === 'checkFramebufferStatus') return () => options.status || 'FRAMEBUFFER_COMPLETE';
    if (k === 'isContextLost') return () => false;
    if (/^[A-Z_0-9]+$/.test(k)) return k;
    return () => true;
  } });
  const memory = new WebAssembly.Memory({ initial: 16 });
  let next = 1024, cue = 0, mix = [];
  // Just enough Web Audio; like the real one it refuses numbers that are not numbers.
  const real = (v) => { if (!Number.isFinite(v)) throw new TypeError('not finite'); calls.audio.push(v); };
  const param = () => ({ set value(v) { real(v); }, setTargetAtTime: real });
  const sound = () => ({ gain: param(), playbackRate: param(), connect() {}, start() {}, stop() {} });
  class AudioContext {
    state = 'running'; currentTime = 0;
    createGain = sound; createBufferSource = sound; createWaveShaper = sound;
    createBuffer() { return { copyToChannel() {} }; }
    suspend() {} resume() {}
  }
  const x = {
    memory, blood_alloc: (n) => { const at = next; next += (n + 15) & ~15; return at; }, blood_free() {},
    sim_init: () => 1n, sim_title: () => 0, sim_uniforms: () => 0, sim_program_count: () => 1, sim_shader: () => 0,
    sim_mesh_count: () => 0, sim_env: () => 0, sim_hud: () => 0, sim_sound_label: () => 0, sim_stats: () => 0,
    // One loop and one one-shot.
    sim_sound_info: (at) => { new Float32Array(memory.buffer, at, 4).set([2, 22050, 1, 0]); return 4; },
    sim_sound: (id, at, n) => (n && calls.made++, 4),
    sim_mix: (h, at) => { new Float32Array(memory.buffer, at, mix.length).set(mix); return mix.length; },
    // One scene picture with four samples, as `scene_pass` asks for.
    sim_frame: (h, inAt, n, outAt) => {
      const input = new Float32Array(memory.buffer, inAt, n);
      calls.input = Array.from(input);
      new Float32Array(memory.buffer, outAt, 5).set([1, 3, input[30], input[31], 4]);
      return 5;
    },
    ...(haptic && { sim_haptic: (h, at) => { if (!cue) return 0; new Float32Array(memory.buffer, at, 1)[0] = cue; cue = 0; return 1; } }),
  };
  if (options.drive) x.sim_drive = () => 1;
  if (options.labels) x.sim_labels = (h, w, ht, at, cap) => {
    const text = new TextEncoder().encode(options.labels);
    new Uint8Array(memory.buffer, at, cap).set(text);
    return text.length;
  };
  const elements = {};
  let tick = null, now = 1000;
  const context = {
    document: { hidden: false, documentElement: { dataset: {} }, hasFocus: () => page.focused, getElementById: (id) => (elements[id] ||= element(id)), createElement: element, addEventListener: on('document:') },
    navigator: { getGamepads: () => options.pads || [], ...(vibrate && { vibrate: (p) => calls.vibrate.push(p) }) },
    AudioContext,
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } },
    onerror: () => {}, matchMedia: (q) => ({ matches: !(options.noMouse && q.includes('hover')) }), addEventListener: on(''), devicePixelRatio: 3,
    requestAnimationFrame: (f) => { tick = f; return 1; }, cancelAnimationFrame: () => { tick = null; },
    performance: { now: () => now }, WebAssembly: { instantiate: async () => ({ instance: { exports: x } }) },
    atob, TextDecoder, Uint8Array, Float32Array, Math, Number, Array, Set, Map,
  };
  context.window = context;
  // A device with a tilt sensor; `permission` is how an iPhone answers when asked.
  if (options.sensor) context.DeviceOrientationEvent = options.permission
    ? { requestPermission: () => (calls.asked = (calls.asked || 0) + 1, Promise.resolve(options.permission)) } : {};
  if (options.angle !== undefined) context.orientation = options.angle;
  vm.runInNewContext(shim, context);
  await new Promise((done) => setImmediate(done));
  return {
    calls, store, page, elements, document: context.document,
    canvas: () => elements.view,
    fire: (key, event = {}) => (heard[key] || []).forEach((f) => f({ preventDefault() {}, ...event })),
    // Draw frames `ms` apart for `seconds`.
    run: (seconds, ms = 16) => { for (let i = 0; i < seconds * 1000 / ms && tick; i++) tick(now += ms); },
    buzz: (ms) => { cue = ms; },
    mix: (values) => { mix = values; },
    running: () => !!tick, onerror: () => context.onerror,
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

test('a one-shot starts at its own pitch, and numbers that are not numbers stay out of the sound', async () => {
  const g = await boot();
  g.fire('pointerup');
  g.mix([0.8, 0.5, 1, 0.5, 1.5, 1]);
  g.run(0.02);
  assert.ok(g.calls.audio.includes(1.5), 'the one-shot takes its rate');
  g.mix([NaN, Infinity, NaN, NaN, 0, 1]);
  g.run(0.1);
  assert.ok(g.running());
});

test('a driver that cannot smooth a picture that size draws it without', async () => {
  let asked = 0;
  const g = await boot({ get status() { return asked++ ? 'FRAMEBUFFER_COMPLETE' : 'FRAMEBUFFER_UNSUPPORTED'; } });
  g.run(0.1);
  assert.equal(g.calls.samples.at(-1), 0);
  assert.ok(!g.elements.error || g.elements.error.hidden);
});

const finger = (pointerId, clientX) => ({ pointerId, clientX, clientY: 300, pointerType: 'touch' });
const ids = (g) => Array.from({ length: g.calls.input[14] }, (_, i) => g.calls.input[15 + i * 3]);

test('fingers get small numbers of their own, whatever the browser calls them', async () => {
  const g = await boot();
  g.fire('view:pointerdown', finger(-1528374, 50));
  g.fire('view:pointerdown', finger(3000000001, 350));
  g.run(0.016);
  assert.deepEqual(ids(g), [1, 2]);
  g.fire('view:pointerup', finger(-1528374, 50));
  g.run(0.016);
  // The game saw number 1 last frame, so a finger landing now is not given it.
  g.fire('view:pointerdown', finger(-7, 60));
  g.run(0.05);
  assert.deepEqual(ids(g), [2, 3]);
  g.fire('view:pointerdown', finger(16777219, 90));
  g.run(0.016);
  assert.deepEqual(ids(g), [2, 3, 1]);
});

test('a finger gone before it can be captured is one quick tap, not an error', async () => {
  const g = await boot({ gone: true });
  g.fire('view:pointerdown', finger(5, 50));
  g.run(0.016);
  assert.deepEqual(ids(g), [1]);
  g.run(0.05);
  assert.deepEqual(ids(g), []);
});

test('once the game has started, a stray error no longer says it could not start', async () => {
  assert.equal((await boot()).onerror(), null);
});

test('a game without a sky map still asks for a texture level that exists', async () => {
  const levels = (await boot()).calls.texture.filter(([name]) => name === 'TEXTURE_MAX_LEVEL');
  assert.deepEqual(levels, [['TEXTURE_MAX_LEVEL', 0]]);
});

test('the game is told once that the player has been away', async () => {
  const g = await boot();
  g.run(0.05);
  assert.equal(g.calls.input[39], 0);
  g.fire('blur');
  g.run(0.016);
  assert.equal(g.calls.input[39], 1);
  g.run(0.05);
  assert.equal(g.calls.input[39], 0);
  g.document.hidden = true;
  g.fire('document:visibilitychange');
  g.document.hidden = false;
  g.fire('document:visibilitychange');
  g.run(0.016);
  assert.equal(g.calls.input[39], 1);
});

test('a pad sends its stick and triggers whole, with the keys made from them last', async () => {
  const pad = { axes: [-0.75, 0.25], buttons: [] };
  pad.buttons[0] = { pressed: true };
  pad.buttons[7] = { pressed: true, value: 0.5 };
  const g = await boot({ pads: [pad] });
  g.fire('gamepadconnected');
  g.run(0.05);
  assert.deepEqual(g.calls.input.slice(32, 37), [-0.75, 0.25, 0.5, 0, 2]);
  assert.deepEqual(g.calls.input.slice(4, 8), [3, 32, 87, 65]);
  assert.equal(g.calls.input[38], 0);
});

test('easy drive is on until switched off, remembered, and only offered by games that drive', async () => {
  const old = await boot();
  old.run(0.5);
  assert.equal(old.elements.easy.hidden, true);
  assert.equal(old.calls.input[37], 0);
  const g = await boot({ drive: true });
  g.run(0.5);
  assert.equal(g.elements.easy.hidden, false);
  assert.equal(g.elements.easy.attrs['aria-pressed'], 'true');
  assert.equal(g.calls.input[37], 1);
  g.fire('easy:click');
  g.run(0.05);
  assert.equal(g.calls.input[37], 0);
  const again = await boot({ drive: true, store: g.store });
  again.run(0.05);
  assert.equal(again.calls.input[37], 0);
});

test('a slow device starts next time at the detail it ended on', async () => {
  const g = await boot();
  g.run(1);
  for (let i = 0; i < 40 && g.canvas().width > 500; i++) g.run(2, g.canvas().width > 500 ? 30 : 16);
  g.run(5);
  assert.equal(g.canvas().width, 500);
  const again = await boot({ store: g.store });
  again.run(0.1);
  assert.ok(again.canvas().width < 800);
  // With time to spare it still climbs back.
  again.run(60);
  assert.equal(again.canvas().width, 800);
  assert.equal(again.store['real-world-games:detail'], '0');
});

// Issue 4: arrows that did nothing.
test('the canvas takes the focus, and a mouse player is told when keys will not arrive', async () => {
  const g = await boot();
  assert.equal(g.canvas().tabIndex, 0);
  assert.equal(g.calls.focus, 1);
  g.fire('view:pointerdown', { pointerId: 1, pointerType: 'mouse', clientX: 50, clientY: 50 });
  assert.equal(g.calls.focus, 2);
  g.page.focused = false;
  g.fire('blur');
  assert.equal(g.document.documentElement.dataset.keys, 'away');
  assert.equal(g.elements['click-to-play'].hidden, false);
  g.page.focused = true;
  g.fire('focus');
  assert.equal(g.elements['click-to-play'].hidden, true);
  const tablet = await boot({ noMouse: true });
  tablet.page.focused = false;
  tablet.fire('blur');
  assert.equal(tablet.document.documentElement.dataset.keys, 'here');
});

const codesOf = (g) => g.calls.input.slice(5, 5 + g.calls.input[4]);
const key = (g, code, keyCode = 0) => g.fire('keydown', { code, key: code, keyCode, target: {} });

test('driving keys are never crowded out, and WASD go by position', async () => {
  const g = await boot();
  for (let i = 0; i < 9; i++) key(g, 'F' + i, 112 + i);
  key(g, 'ArrowLeft', 37);
  // On a French keyboard the key in the A place types q.
  key(g, 'KeyA', 81);
  g.run(0.05);
  assert.deepEqual(codesOf(g).slice(0, 2), [37, 65]);
});

test('a drifting stick does not cancel the arrow held the other way', async () => {
  const pad = { axes: [0.9, 0], buttons: [] };
  const g = await boot({ pads: [pad] });
  g.fire('gamepadconnected');
  key(g, 'ArrowLeft', 37);
  g.run(0.05);
  assert.deepEqual(codesOf(g), [37]);
});

test('a pad can press Enter, and still drives after the page was hidden', async () => {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  const g = await boot({ pads: [{ axes: [0, 0], buttons }] });
  g.fire('gamepadconnected');
  for (const b of [2, 9]) {
    buttons[b].pressed = true;
    g.run(0.05);
    assert.deepEqual(codesOf(g), [13]);
    buttons[b].pressed = false;
  }
  g.document.hidden = true;
  g.fire('document:visibilitychange');
  assert.equal(g.running(), false);
  g.document.hidden = false;
  g.fire('document:visibilitychange');
  buttons[14] = { pressed: true, value: 1 };
  g.run(0.05);
  assert.deepEqual(codesOf(g), [65]);
});

test('a pad picks an on-screen button with a bumper and presses it with X', async () => {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  const g = await boot({ pads: [{ axes: [0, 0], buttons }], labels: '40\t30\t24\tMenu\n200\t50\t0\tPress Launch\n300\t700\t40\tGO\n' });
  const tap = (b, down) => { buttons[b].pressed = down; g.run(0.05); };
  const touch = () => g.calls.input.slice(14, 18);
  g.fire('gamepadconnected');
  g.run(0.3);
  tap(5, true); tap(5, false);
  tap(5, true); tap(5, false);
  // The words with no button are stepped over.
  assert.equal(g.document.getElementById('labels').children[2].style.outline, '3px solid #fff');
  tap(2, true);
  assert.deepEqual(touch(), [1, 99, 300, 700]);
  assert.deepEqual(codesOf(g), []);
  tap(2, false);
  assert.equal(touch()[0], 0);
  // Driving lets go of the pick, so X is Enter again.
  tap(14, true); tap(14, false);
  tap(2, true);
  assert.deepEqual(codesOf(g), [13]);
});

test('Back on a pad presses the Menu, Close or Reset button, and holds it where it was', async () => {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  for (const name of ['Menu', 'Close', 'Reset']) {
    const g = await boot({ pads: [{ axes: [0, 0], buttons }], labels: `300\t700\t40\tGO\n40\t30\t24\t${name}\n` });
    g.fire('gamepadconnected');
    g.run(0.3);
    buttons[8].pressed = true;
    g.run(0.3);
    assert.deepEqual(g.calls.input.slice(14, 18), [1, 99, 40, 30]);
    assert.deepEqual(codesOf(g), []);
    buttons[8].pressed = false;
    g.run(0.05);
    assert.equal(g.calls.input[14], 0);
  }
});

test('Back on a pad starts over with R only where there are no buttons at all', async () => {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  buttons[8] = { pressed: true, value: 1 };
  for (const [labels, codes] of [[undefined, [82]], ['300\t700\t40\tGO\n', []]]) {
    const g = await boot({ pads: [{ axes: [0, 0], buttons }], labels });
    g.fire('gamepadconnected');
    g.run(0.3);
    assert.deepEqual(codesOf(g), codes);
    assert.equal(g.calls.input[14], 0);
  }
});

test('sounds are made while loading, and a steady mix is sent to the card once', async () => {
  const g = await boot();
  assert.equal(g.calls.made, 2);
  g.fire('pointerdown');
  assert.equal(g.calls.made, 2);
  g.mix([0.5, 0.3, 1, 0.4, 1, 0]);
  g.run(0.05);
  const after = g.calls.audio.length;
  g.run(1);
  assert.equal(g.calls.audio.length, after);
});

const press = (game) => game.fire('steer:click');
const steering = (game) => [game.calls.input[40], game.calls.input[44]];

test('the way of steering is chosen with one button and remembered', async () => {
  const first = await boot({ drive: true, sensor: true });
  first.run(0.3);
  assert.equal(first.elements.steer.hidden, false);
  assert.equal(first.elements.steer.textContent, 'Steer: slide');
  assert.equal(first.calls.input.length, 45);
  assert.deepEqual(steering(first), [0, 0]);
  press(first);
  first.run(0.1);
  assert.equal(first.elements.steer.textContent, 'Steer: wheel');
  assert.equal(first.calls.input[40], 1);
  // Nothing has come from the sensor, so there is no tilt to offer.
  press(first);
  assert.equal(first.elements.steer.textContent, 'Steer: slide');
  press(first);
  const again = await boot({ drive: true, store: first.store });
  again.run(0.1);
  assert.equal(again.calls.input[40], 1);
});

test('tilt is offered once the sensor speaks, and passes on what it reads', async () => {
  const game = await boot({ drive: true, sensor: true, angle: 90 });
  game.run(0.2);
  game.fire('deviceorientation', { beta: 10, gamma: -60 });
  press(game);
  press(game);
  game.run(0.2);
  assert.equal(game.elements.steer.textContent, 'Steer: tilt');
  assert.deepEqual(game.calls.input.slice(40), [2, 10, -60, 90, 1]);
  assert.equal(game.store['real-world-games:steering'], 'tilt');
});

test('a sensor that stops gives the slide back until it speaks again', async () => {
  const game = await boot({ drive: true, sensor: true });
  game.fire('deviceorientation', { beta: 40, gamma: 0 });
  press(game);
  press(game);
  game.run(4);
  assert.equal(game.elements.steer.textContent, 'Steer: slide');
  assert.deepEqual(steering(game), [2, 0]);
  assert.equal(game.elements['steer-note'].hidden, false);
  assert.match(game.elements['steer-note'].textContent, /Slide to steer/);
  game.fire('deviceorientation', { beta: 40, gamma: 0 });
  game.run(0.2);
  assert.deepEqual(steering(game), [2, 1]);
  assert.equal(game.elements.steer.textContent, 'Steer: tilt');
  game.run(12);
  assert.equal(game.elements['steer-note'].hidden, true);
});

test('a remembered tilt with no sensor falls back to the slide', async () => {
  const store = { 'real-world-games:steering': 'tilt' };
  const game = await boot({ drive: true, sensor: true, store });
  game.run(0.5);
  assert.deepEqual(steering(game), [2, 0]);
  // A reading with nothing in it is not a sensor.
  game.fire('deviceorientation', { beta: null, gamma: null });
  game.run(2);
  assert.deepEqual(steering(game), [0, 0]);
  assert.equal(game.elements.steer.textContent, 'Steer: slide');
  assert.match(game.elements['steer-note'].textContent, /No tilt/);
  // The choice is kept for a device that has one.
  assert.equal(store['real-world-games:steering'], 'tilt');
});

test('permission is asked in the tap, and a refusal leaves the slide', async () => {
  const game = await boot({ drive: true, sensor: true, permission: 'denied' });
  game.run(0.2);
  press(game);
  assert.equal(game.calls.asked, undefined);
  press(game);
  assert.equal(game.calls.asked, 1);
  await new Promise((done) => setImmediate(done));
  game.run(0.2);
  assert.deepEqual(steering(game), [0, 0]);
  assert.equal(game.store['real-world-games:steering'], 'slide');
  assert.match(game.elements['steer-note'].textContent, /not allowed/);
  // Not offered again.
  press(game);
  press(game);
  assert.equal(game.elements.steer.textContent, 'Steer: slide');
  assert.equal(game.calls.asked, 1);
});

test('a granted tilt waits for the sensor, and a remembered one asks at the first tap', async () => {
  const store = { 'real-world-games:steering': 'tilt' };
  const game = await boot({ drive: true, sensor: true, permission: 'granted', store });
  game.run(3);
  // Not asked without a tap, and sliding meanwhile.
  assert.equal(game.calls.asked, undefined);
  assert.deepEqual(steering(game), [2, 0]);
  game.fire('pointerup');
  assert.equal(game.calls.asked, 1);
  await new Promise((done) => setImmediate(done));
  game.fire('deviceorientation', { beta: 40, gamma: 0 });
  game.run(0.2);
  assert.deepEqual(steering(game), [2, 1]);
});

test('games without driving controls have no steering button', async () => {
  const game = await boot({ sensor: true });
  game.run(0.3);
  assert.equal(game.elements.steer.hidden, true);
  assert.equal(game.calls.input[40], 0);
});
