import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import vm from 'node:vm';

const page = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
const script = page.match(/<script>([\s\S]*?)<\/script>/)[1];

// Runs the home page script against a stand-in page and lets it finish loading.
function open({ reduced = false, connection, refuse = false } = {}) {
  const made = [];
  const heard = {};
  const classes = new Set();
  const hero = {
    classList: {
      add: name => classes.add(name),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      toggle: () => {},
    },
    insertBefore: video => { video.inPage = true; },
    querySelector: () => null,
  };
  const video = () => ({
    on: {}, attributes: {}, paused: true, readyState: 0, inPage: false,
    setAttribute(name, value) { this.attributes[name] = value; },
    removeAttribute(name) { if (name === 'src') this.src = ''; },
    addEventListener(type, listener) { this.on[type] = listener; },
    load() {},
    remove() { this.inPage = false; },
    pause() { this.paused = true; },
    play() {
      if (refuse) return Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' }));
      this.paused = false;
      return Promise.resolve();
    },
  });
  const document = {
    hidden: false,
    querySelector: () => hero,
    createElement: () => { made.push(video()); return made.at(-1); },
    addEventListener: (type, listener) => { heard[type] = listener; },
  };
  vm.runInNewContext(script, {
    document,
    window: {},
    navigator: { connection },
    matchMedia: () => ({ matches: reduced }),
    addEventListener: (type, listener) => { heard[type] = listener; },
  });
  assert.equal(made.length, 0, 'nothing is fetched before the page has loaded');
  heard.load();
  return { made, heard, classes, document };
}

test('the film is never fetched when motion or data should be spared', () => {
  const spare = [
    { reduced: true },
    { connection: { saveData: true, effectiveType: '4g' } },
    { connection: { effectiveType: 'slow-2g' } },
    { connection: { effectiveType: '2g' } },
    { connection: { effectiveType: '3g' } },
  ];
  for (const options of spare) assert.equal(open(options).made.length, 0, JSON.stringify(options));
  assert.doesNotMatch(page, /<video|<source/, 'no video in the markup for a browser to preload');
});

test('the film is decorative and shows only once it plays through', () => {
  const { made, heard, classes, document } = open({ connection: { effectiveType: '4g' } });
  const [film] = made;
  assert.equal(film.src, 'coast.mp4');
  assert.ok(film.muted && film.loop && film.playsInline);
  assert.equal(film.attributes['aria-hidden'], 'true');
  assert.equal(film.tabIndex, -1);
  assert.ok(!classes.has('filmed'));
  film.readyState = 4;
  film.on.canplaythrough();
  assert.ok(classes.has('filmed'));
  document.hidden = true;
  heard.visibilitychange();
  assert.ok(film.paused);
});

test('the drawing stays when the film is refused or broken', async () => {
  const refused = open({ refuse: true });
  await new Promise(setImmediate);
  assert.equal(refused.made[0].inPage, false);

  const broken = open();
  broken.made[0].on.error();
  assert.equal(broken.made[0].inPage, false);
  assert.ok(!broken.classes.has('filmed'));
});

test('the film stays small', () => {
  assert.ok(statSync(new URL('../site/coast.mp4', import.meta.url)).size < 900_000);
});
