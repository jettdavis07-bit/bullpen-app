// Builds dist/ from src/. Readable output on purpose: whoever opens the published page can follow it.
//   node scripts/build.mjs [--watch] [--quiet] [--out <folder>]
import { build, context } from 'esbuild';
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const arg = process.argv.indexOf('--out'), own = arg > 0 ? resolve(process.argv[arg + 1]) : null; // a folder of your own, when several people build at once
const src = join(root, 'src'), dist = own ?? join(root, 'dist'), pub = join(root, 'public');
const watch = process.argv.includes('--watch'), quiet = process.argv.includes('--quiet');

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

/** Every .css file under src, in one sheet: tokens, then base, then the shared parts, then each screen. */
async function css() {
  const rank = (p) => { const r = relative(src, p).replaceAll('\\', '/'); return r.startsWith('ui/tokens') ? 0 : r.startsWith('ui/base') ? 1 : r.startsWith('ui/') ? 2 : 3; };
  const files = (await walk(src)).filter((p) => p.endsWith('.css')).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  const parts = await Promise.all(files.map(async (p) => `/* ${relative(src, p)} */\n${await readFile(p, 'utf8')}`));
  await writeFile(join(dist, 'app.css'), parts.join('\n'));
}

const options = {
  entryPoints: { app: join(src, 'main.tsx') },
  outdir: dist,
  bundle: true,
  splitting: true,
  format: 'esm',
  target: 'es2022',
  jsx: 'automatic',
  jsxImportSource: 'preact',
  alias: { '~': src },
  chunkNames: 'p/[hash]',
  minify: false,
  legalComments: 'none',
  charset: 'utf8',
  metafile: true,
  logLevel: 'warning',
};

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(pub, dist, { recursive: true });
await css();

if (watch) {
  const ctx = await context(options);
  await ctx.watch();
  console.log('watching');
} else {
  const r = await build(options);
  if (!quiet) {
    let total = 0;
    const rows = [];
    for (const [f, o] of Object.entries(r.metafile.outputs)) { total += o.bytes; rows.push([o.bytes, relative(dist, join(process.cwd(), f))]); }
    rows.sort((a, b) => b[0] - a[0]);
    for (const [b, f] of rows.slice(0, 12)) console.log(String((b / 1024).toFixed(0)).padStart(7) + ' KB  ' + f);
    console.log(`${rows.length} script files, ${(total / 1024).toFixed(0)} KB; css ${((await stat(join(dist, 'app.css'))).size / 1024).toFixed(0)} KB`);
  }
  if (!own) await writeFile(join(root, '.meta.json'), JSON.stringify(r.metafile));
}
