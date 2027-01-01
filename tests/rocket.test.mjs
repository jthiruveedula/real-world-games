// Loads the rocket module the way the host does. A scripted pilot flies every level with
// nothing but keys and taps, watching only what is drawn and written on screen.
// Run after ./build.sh rocket with: node --test tests/rocket.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const bytes = readFileSync(new URL('../build/rocket.wasm', import.meta.url));
const INPUT = 32, OUT = 1 << 16, LEVELS = 8;
const UP = 38, LEFT = 37, RIGHT = 39, ENTER = 13, MENU = 80;
const M_BOOSTER = 2, M_UPPER = 4, M_SHIP = 10, M_STAR = 11, U_MODEL = 1;

async function boot() {
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const x = instance.exports;
  x.__wasm_call_ctors?.();
  const alloc = (n) => x.blood_alloc(n, 16) >>> 0;
  const scratch = alloc(1 << 20), inAt = alloc(INPUT * 4), outAt = alloc(OUT * 4);
  const game = x.sim_init(2027);
  const text = (n) => new TextDecoder().decode(new Uint8Array(x.memory.buffer, scratch, n));
  const frame = ({ keys = [], tap = null, fingers = null, touch = 0, width = 1280, height = 720, dt = 1 / 60, calm = 0 } = {}) => {
    const input = new Float32Array(x.memory.buffer, inAt, INPUT);
    input.fill(0);
    input.set([dt, width, height, touch, keys.length, ...keys]);
    input[13] = calm;
    const down = fingers ?? (tap ? [[1, tap[0], tap[1]]] : []);
    input[14] = down.length;
    down.forEach((f, i) => input.set(f, 15 + i * 3));
    input[30] = width;
    input[31] = height;
    const used = x.sim_frame(game, inAt, INPUT, outAt, OUT);
    return new Float32Array(x.memory.buffer, outAt, used).slice();
  };
  const labels = (width = 1280, height = 720) =>
    text(x.sim_labels(game, width, height, scratch, 4096)).trim().split('\n').map((l) => l.split('\t'));
  const hud = () => text(x.sim_hud(game, 0, scratch, 256));
  const haptic = () => {
    const n = x.sim_haptic(game, scratch, 16);
    return Array.from(new Float32Array(x.memory.buffer, scratch, n));
  };
  const triangles = [];
  for (let i = 0; i < x.sim_mesh_count(game); i++) {
    triangles.push(x.sim_mesh(game, i, scratch, 1 << 18) / 36);
  }
  return { x, game, frame, labels, hud, haptic, triangles, progress: () => x.sim_progress(game) >>> 0 };
}

/** Every mesh in a draw list, each with the model matrix it was drawn with. */
function draws(list) {
  const all = [];
  let model = null;
  for (let i = 0; i < list.length;) {
    const op = list[i++];
    if (op === 0) break;
    if (op === 1) i += 4;
    else if (op === 2) i += 1;
    else if (op === 5) i += 4;
    else if (op === 4) all.push({ mesh: list[i++], model });
    else if (op === 3) {
      const [slot, kind, count] = list.subarray(i, i + 3);
      i += 3;
      if (slot === U_MODEL) model = list.slice(i, i + 16);
      i += kind * count;
    } else throw new Error(`unknown draw op ${op}`);
  }
  return all;
}

const at = (m) => ({ x: m[12], y: m[13] });

/** Where the rocket, the ship and the stars are on screen. */
function look(list) {
  const all = draws(list);
  const rocket = all.find((d) => d.mesh === M_BOOSTER || d.mesh === M_UPPER);
  const ship = all.find((d) => d.mesh === M_SHIP);
  return {
    rocket: rocket && at(rocket.model),
    ship: ship && at(ship.model),
    stars: all.filter((d) => d.mesh === M_STAR).map((d) => at(d.model)),
  };
}

/** Tap a spot on the level menu, then let go. */
function choose(g, level) {
  g.frame({ keys: [MENU] });
  g.frame();
  const [x, y] = g.labels()[level].map(Number);
  g.frame({ tap: [x, y] });
  g.frame();
}

/** Fly the chosen level the way a player would; returns how many seconds it took. */
function fly(g, level) {
  let before = null, shipBefore = null, peak = 0, drawn = 0;
  for (let i = 0; i < 60 * 150; i++) {
    const buttons = g.labels().map((l) => l[3]);
    const press = i % 20 === 0 && buttons.some((b) => b === 'Launch' || b === 'Drop' || b === 'Let go');
    const keys = press ? [ENTER] : [];
    const seen = before;
    if (seen) {
      const vx = seen.vx;
      let target = null;
      if (level === 2 || level === 7) target = 0;
      if (level === 6 && seen.ship) target = seen.ship.x + (seen.shipV ?? 0) * 1.5;
      if (level === 3) {
        const next = seen.stars.filter((s) => s.y > seen.y).sort((a, b) => a.y - b.y)[0] ?? seen.stars[0];
        if (next) target = next.x;
        // A star missed on the way up is caught by easing off and coming back down.
        if (next && (next.y > seen.y - 4 || seen.vy < -12)) keys.push(UP);
      } else {
        keys.push(UP);
      }
      if (target !== null) {
        const want = Math.max(-9, Math.min(9, (target - seen.x) * 0.45));
        if (want - vx > 1.2) keys.push(RIGHT);
        else if (want - vx < -1.2) keys.push(LEFT);
      }
      if (level === 5 && seen.y > 700) keys.push(RIGHT);
    }
    const list = g.frame({ keys });
    peak = Math.max(peak, list.length);
    drawn = Math.max(drawn, draws(list).reduce((n, d) => n + g.triangles[d.mesh], 0));
    const now = look(list);
    if (now.rocket) {
      const vx = before ? (now.rocket.x - before.x) * 60 : 0;
      const vy = before ? (now.rocket.y - before.y) * 60 : 0;
      const shipV = now.ship && shipBefore ? (now.ship.x - shipBefore.x) * 60 : 0;
      before = { ...now.rocket, vx, vy, ship: now.ship, shipV, stars: now.stars };
      shipBefore = now.ship;
    }
    if (g.progress() & (1 << level)) return { seconds: i / 60, peak, drawn };
  }
  assert.fail(`level ${level + 1} not finished: ${g.hud()} at ${JSON.stringify(before)}`);
}

test('module stays under the 300 KB budget and imports nothing', () => {
  assert.ok(bytes.length < 300 * 1024, `${bytes.length} bytes`);
  assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(bytes)), []);
});

test('a pilot using only keys and taps finishes every level, and progress comes back', async () => {
  const g = await boot();
  g.frame();
  let peak = 0, drawn = 0;
  for (let level = 0; level < LEVELS; level++) {
    choose(g, level);
    const run = fly(g, level);
    peak = Math.max(peak, run.peak);
    drawn = Math.max(drawn, run.drawn);
    console.log(`level ${level + 1}: ${run.seconds.toFixed(1)} s`);
  }
  console.log(`draw list peak ${peak} floats, ${drawn} triangles drawn at most`);
  assert.ok(peak < 24000, `${peak} floats`);
  const saved = g.progress();
  assert.equal(saved & 255, 255);
  const again = await boot();
  again.x.sim_restore(again.game, saved);
  again.frame();
  assert.equal(again.progress(), saved);
});

test('waiting on the pad is still; the countdown is felt', async () => {
  const g = await boot();
  g.frame();
  choose(g, 0);
  g.haptic();
  for (let i = 0; i < 180; i++) {
    g.frame();
    assert.deepEqual(g.haptic(), []);
  }
  g.frame({ keys: [ENTER] });
  assert.deepEqual(g.haptic(), [12]);
});

test('calm frames and small screens draw too', async () => {
  const g = await boot();
  for (const [width, height] of [[320, 568], [667, 375], [1280, 720]]) {
    assert.ok(g.frame({ width, height, calm: 1 }).length > 20);
  }
});

/** Where each on-screen button is, by name. */
function buttons(g, width, height) {
  return Object.fromEntries(g.labels(width, height).map((l) => [l[3], [Number(l[0]), Number(l[1])]]));
}

const FINGER = { Left: 1, Right: 2, GO: 3, act: 4 };

/** One pilot's hands, tick by tick: which buttons are wanted down. */
function wanted(tick) {
  const t = tick % 600;
  return {
    // Tilt first, so a level that starts in the air is started by steering.
    Left: (t >= 20 && t < 45) || (t >= 300 && t < 330),
    Right: (t >= 90 && t < 130) || (t >= 420 && t < 423),
    GO: (t >= 60 && t < 260) || (t >= 300 && t < 380) || (t >= 450 && t % 30 < 18),
    act: t % 97 >= 90,
  };
}

test('keys and on-screen buttons fly the same flight, tick for tick', async () => {
  const size = { width: 667, height: 375, touch: 1 };
  for (const steady of [true, false]) {
    for (let level = 0; level < LEVELS; level++) {
      const byKey = await boot(), byButton = await boot();
      // Arrows on one level, WASD and the space bar on the next.
      const code = level % 2 ? { Left: 65, Right: 68, GO: 87, act: 32 } : { Left: LEFT, Right: RIGHT, GO: UP, act: ENTER };
      for (const g of [byKey, byButton]) {
        g.frame(size);
        const spot = (i) => g.labels(size.width, size.height)[i].map(Number);
        if (!steady) {
          const [x, y] = spot(LEVELS);
          g.frame({ ...size, fingers: [[1, x, y]] });
          g.frame(size);
          g.frame({ ...size, fingers: [[1, x, y]] });
          g.frame(size);
          assert.equal(g.labels(size.width, size.height)[LEVELS][3], 'Steady OFF');
        }
        const [x, y] = spot(level);
        g.frame({ ...size, fingers: [[1, x, y]] });
        g.frame(size);
      }
      for (let tick = 0; tick < 1500; tick++) {
        const want = wanted(tick);
        const spots = buttons(byButton, size.width, size.height);
        const act = Object.keys(spots).find((n) => !['Left', 'Right', 'GO', 'Menu'].includes(n));
        const keys = Object.keys(FINGER).filter((n) => want[n] && (n !== 'act' || act)).map((n) => code[n]);
        const fingers = Object.keys(FINGER)
          .filter((n) => want[n] && (n !== 'act' || act))
          .map((n) => [FINGER[n], ...spots[n === 'act' ? act : n]]);
        const a = byKey.frame({ ...size, keys });
        const b = byButton.frame({ ...size, fingers });
        const where = `level ${level + 1}, steady ${steady}, tick ${tick}`;
        assert.equal(byKey.hud(), byButton.hud(), where);
        assert.deepEqual(a, b, where);
        assert.deepEqual(byKey.haptic(), byButton.haptic(), where);
      }
    }
  }
});

test('a palm left resting does not fly the rocket or block the menu', async () => {
  const size = { width: 1024, height: 600, touch: 1 };
  const g = await boot();
  g.frame(size);
  // A palm lies where GO will be while the other hand picks the first level.
  choose(g, 0);
  const go = buttons(g, size.width, size.height).GO;
  g.frame({ ...size, keys: [MENU] });
  const palm = [7, ...go];
  g.frame({ ...size, fingers: [palm] });
  const [x, y] = g.labels(size.width, size.height)[0].map(Number);
  g.frame({ ...size, fingers: [palm, [8, x, y]] });
  const waiting = g.hud();
  for (let i = 0; i < 120; i++) g.frame({ ...size, fingers: [palm] });
  assert.equal(g.hud(), waiting);
  g.haptic();
  g.frame(size);
  g.frame({ ...size, fingers: [palm] });
  assert.deepEqual(g.haptic(), [12]);
});

test('up and down walk the level menu without starting a level', async () => {
  const g = await boot();
  g.frame();
  g.frame({ keys: [MENU] });
  const menu = g.labels();
  assert.equal(menu.length, LEVELS + 1);
  for (const key of [UP, 40, 87, 83]) {
    g.frame({ keys: [key] });
    g.frame();
    assert.equal(g.labels().length, LEVELS + 1, `key ${key}`);
  }
});

test('the first tick of a tilt on the pad already shows: jets, lean and a sound', async () => {
  const g = await boot();
  g.frame();
  choose(g, 0);
  for (let i = 0; i < 60; i++) g.frame();
  const idle = draws(g.frame());
  const tilted = draws(g.frame({ keys: [LEFT] }));
  assert.ok(tilted.length >= idle.length + 4, `${idle.length} draws, then ${tilted.length}`);
  const rocket = (list) => list.find((d) => d.mesh === M_BOOSTER || d.mesh === M_UPPER).model;
  assert.notDeepEqual(rocket(tilted).slice(0, 2), rocket(idle).slice(0, 2));
});

test('space picks a level without also launching it', async () => {
  const g = await boot();
  g.frame();
  g.frame({ keys: [MENU] });
  g.frame();
  for (let i = 0; i < 6; i++) g.frame({ keys: [32] });
  assert.match(g.hud(), /Press Launch or hold GO/);
  g.frame();
  g.frame({ keys: [32] });
  assert.match(g.hud(), /Here we go/);
});

test('one stray tap neither leaves a flight nor turns the steadying off', async () => {
  const size = { width: 667, height: 375, touch: 1 };
  const g = await boot();
  g.frame(size);
  const press = (p) => { g.frame({ ...size, fingers: [[1, ...p]] }); return g.frame(size); };
  const spot = (n) => g.labels(size.width, size.height)[n].map(Number);
  press(spot(LEVELS));
  assert.equal(g.labels(size.width, size.height)[LEVELS][3], 'Steady ON');
  assert.match(g.hud(), /Tap again to turn Steady off/);
  press(spot(0));
  g.frame({ ...size, keys: [UP] });
  for (let i = 0; i < 240; i++) g.frame({ ...size, keys: i > 200 ? [UP] : [] });
  const menu = buttons(g, size.width, size.height).Menu;
  press(menu);
  assert.match(g.hud(), /Tap Menu again to leave/);
  for (let i = 0; i < 200; i++) g.frame({ ...size, keys: [UP] });
  press(menu);
  assert.equal(g.labels(size.width, size.height).length > LEVELS + 1, false);
  assert.doesNotMatch(g.hud(), /Pick a flight/);
  press(menu);
  assert.match(g.hud(), /Pick a flight/);
});

test('escape and a controller B leave a flight for the menu', async () => {
  const g = await boot();
  g.frame();
  choose(g, 0);
  g.frame({ keys: [27] });
  assert.match(g.hud(), /Pick a flight/);
  // A controller's B button, which the host sends as 72.
  choose(g, 0);
  g.frame({ keys: [72] });
  assert.match(g.hud(), /Pick a flight/);
});
