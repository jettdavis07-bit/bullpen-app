// How big is it? node scripts/size.mjs
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'generated') out.push(...(await walk(p))); } // what a script writes is not counted
    else if (/\.(tsx?|css|html|mjs)$/.test(e.name)) out.push(p);
  }
  return out;
}
async function measure(dir) {
  const by = {};
  let bytes = 0, lines = 0, files = 0;
  for (const p of await walk(join(root, dir))) {
    const t = await readFile(p, 'utf8');
    const k = relative(join(root, dir), p).replaceAll('\\', '/').split('/').slice(0, dir === 'src' ? 1 : 0).join('/') || dir;
    const b = Buffer.byteLength(t), l = t.split('\n').length;
    (by[k] ??= { bytes: 0, lines: 0, files: 0 }).bytes += b;
    by[k].lines += l;
    by[k].files++;
    bytes += b; lines += l; files++;
  }
  return { by, bytes, lines, files };
}
const app = await measure('src'), tests = await measure('test'), tools = await measure('scripts');
const kb = (b) => (b / 1024).toFixed(0).padStart(6) + ' KB';
for (const [k, v] of Object.entries(app.by).sort((a, b) => b[1].bytes - a[1].bytes)) console.log(k.padEnd(14), kb(v.bytes), String(v.lines).padStart(7), 'lines', String(v.files).padStart(4), 'files');
console.log('-'.repeat(48));
console.log('app'.padEnd(14), kb(app.bytes), String(app.lines).padStart(7), 'lines', String(app.files).padStart(4), 'files');
console.log('tests'.padEnd(14), kb(tests.bytes), String(tests.lines).padStart(7), 'lines', String(tests.files).padStart(4), 'files');
console.log('tools'.padEnd(14), kb(tools.bytes), String(tools.lines).padStart(7), 'lines', String(tools.files).padStart(4), 'files');
