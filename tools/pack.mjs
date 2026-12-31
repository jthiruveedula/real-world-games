// Build step only: put a game's module and the shared shim into one self-contained page.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const game = process.argv[2] || 'harbour';
const root = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, root));
const wasm = read(`build/${game}.wasm`);

// The page's words come from the game itself.
const { instance } = await WebAssembly.instantiate(wasm, {});
const x = instance.exports;
x.__wasm_call_ctors?.();
const at = x.blood_alloc(512, 16) >>> 0;
const words = (name) => new TextDecoder()
  .decode(new Uint8Array(x.memory.buffer, at, x[name](at, 512)))
  .replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const title = words('sim_title'), help = words('sim_help');

const page = read('host-shim/page.html').toString()
  // The engine line is for grown-ups looking at the harbour; the other games hide it.
  .replace('<p id="engine">', () => (game === 'harbour' ? '<p id="engine">' : '<p id="engine" hidden>'))
  .replace('@@TITLE@@', () => title)
  .replace('@@HELP@@', () => help)
  .replace('@@SHIM@@', () => read('host-shim/shim.js').toString())
  .replace('@@WASM@@', () => wasm.toString('base64'));
mkdirSync(new URL(`build/${game}/`, root), { recursive: true });
writeFileSync(new URL(`build/${game}/index.html`, root), page);
// The harbour is also served from the top of build/.
if (game === 'harbour') writeFileSync(new URL('build/index.html', root), page);
const kb = wasm.length / 1024;
console.log(`${game}: module ${kb.toFixed(1)} KB, page ${(page.length / 1024).toFixed(1)} KB`);
if (kb >= 300) {
  console.error('module is over the 300 KB budget');
  process.exit(1);
}
