// Build step only: put the module and the shim into one self-contained page.
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, root));
const wasm = read('build/harbour.wasm');
const page = read('host-shim/page.html').toString()
  .replace('@@SHIM@@', () => read('host-shim/shim.js').toString())
  .replace('@@WASM@@', () => wasm.toString('base64'));
writeFileSync(new URL('build/index.html', root), page);
const kb = wasm.length / 1024;
console.log(`module ${kb.toFixed(1)} KB, page ${(page.length / 1024).toFixed(1)} KB`);
if (kb >= 300) {
  console.error('module is over the 300 KB budget');
  process.exit(1);
}
