// Loads the built Coast Rally module and drives it headlessly with nothing but the keys.
// Run after ./build.sh rally with: node --test tests/rally.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const bytes = readFileSync(new URL('../build/rally.wasm', import.meta.url));
const INPUT = 40, OUT = 32768;
const GAS = 87, LEFT = 65, RIGHT = 68, RESET = 82;

async function boot() {
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const x = instance.exports;
  x.__wasm_call_ctors?.();
  const alloc = (n) => x.blood_alloc(n, 16) >>> 0;
  const scratch = alloc(1024), inAt = alloc(INPUT * 4), outAt = alloc(OUT * 4);
  const game = x.sim_init(2027);
  const read = (n) => new TextDecoder().decode(new Uint8Array(x.memory.buffer, scratch, n));
  const hud = (touch = false) => read(x.sim_hud(game, touch ? 1 : 0, scratch, 256));
  const labels = (width, height) => read(x.sim_labels(game, width, height, scratch, 1024)).split('\n').map((l) => l.split('\t')[3]?.toLowerCase());
  const peak = { draw: 0, drawn: 0 };
  let list;
  const frame = ({ keys = [], width = 667, height = 375, dt = 1 / 60, touch = false, easy = false, tap } = {}) => {
    const input = new Float32Array(x.memory.buffer, inAt, INPUT);
    input.fill(0);
    input.set([dt, width, height, 0, keys.length, ...keys]);
    input.set([width * 2, height * 2], 30);
    input[3] = touch ? 1 : 0;
    input[37] = easy ? 1 : 0;
    input[38] = touch ? 1 : 0;
    if (tap) input.set([1, tap.id, tap.x, tap.y], 14);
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
  return { x, game, frame, race, hud, labels, peak, list: () => list };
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

const SCREENS = [[1024, 600], [800, 1280], [667, 375], [375, 667]];

/** Any button the prompt names has to be one that is on screen. */
function namesWhatIsThere(g, width, height) {
  const words = g.hud(true);
  for (const [, name] of words.matchAll(/(?:Press )?\b(GO|Reset)\b/g)) {
    assert.ok(g.labels(width, height).includes(name.toLowerCase()), `"${words}" names ${name}, not on screen at ${width}x${height}`);
  }
  return words;
}

for (const easy of [true, false]) {
  test(`on touch with Easy drive ${easy ? 'on' : 'off'}, the prompts name only buttons that are there and work`, async () => {
    for (const [width, height] of SCREENS) {
      const g = await boot();
      const touch = { width, height, touch: true, easy };
      g.frame(touch);
      const words = namesWhatIsThere(g, width, height);
      if (easy) {
        assert.match(words, /Tap to go/);
        g.frame({ ...touch, tap: { id: 7, x: width / 2, y: height / 2 } });
        g.frame(touch);
        assert.match(g.hud(true), /Ready|km\/h/, `a tap did not start at ${width}x${height}`);
        // A tap on the open road, then nothing: the car still sets off at Go.
        const road = await boot();
        road.frame(touch);
        road.frame({ ...touch, tap: { id: 7, x: width / 2, y: height * 0.3 } });
        for (let i = 0; i < 60 * 6; i++) road.frame(touch);
        assert.ok(parseInt(road.hud(true), 10) > 20, `did not set off at ${width}x${height}: ${road.hud(true)}`);
      }
      g.race();
      g.frame(touch);
      const done = namesWhatIsThere(g, width, height);
      if (easy) {
        assert.match(done, /YOU DID IT/);
        assert.doesNotMatch(done, /GOLD|SILVER|BRONZE|Best|\d:\d\d/);
        for (let i = 0; i < 180; i++) g.frame(touch);
        g.frame({ ...touch, tap: { id: 8, x: width / 2, y: height / 2 } });
        g.frame(touch);
        assert.doesNotMatch(g.hud(true), /YOU DID IT/);
      }
    }
  });
}

for (const [side, key] of [['left', LEFT], ['right', RIGHT]]) {
  test(`gas and full ${side} lock held does not leave the car pinned`, async () => {
    const g = await boot();
    for (let i = 0; i < 60 * 6; i++) g.frame({ keys: [GAS] });
    let slow = 0, worst = 0;
    for (let i = 0; i < 60 * 30; i++) {
      g.frame({ keys: [GAS, key] });
      slow = parseInt(g.hud(), 10) < 12 ? slow + 1 : 0;
      worst = Math.max(worst, slow);
    }
    assert.ok(worst < 120, `crawled for ${worst} frames`);
  });
}
