// Builds dist/ from src/. Readable output on purpose: whoever opens the published page can follow it.
//   node scripts/build.mjs [--watch] [--quiet] [--out <folder>] [--site <address> [--code <address>]]
// With --site it becomes a web page that anyone can open: smaller, with an icon, a picture for whoever shares the link, and what a phone needs to keep it on
// the Home Screen. --code is where people find the code and report mistakes, https://github.com/<owner>/<repository>.
import { build, context, transform } from 'esbuild';
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const arg = process.argv.indexOf('--out'), own = arg > 0 ? resolve(process.argv[arg + 1]) : null; // a folder of your own, when several people build at once
const src = join(root, 'src'), dist = own ?? join(root, 'dist'), pub = join(root, 'public');
const said = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const site = said('--site') && new URL(said('--site').replace(/\/*$/, '/')).href, code = said('--code');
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
  const sheet = parts.join('\n');
  await writeFile(join(dist, 'app.css'), site ? (await transform(sheet, { loader: 'css', minify: true })).code : sheet);
}

/** What a page of its own needs in its head, and the pictures that go with it. */
async function dress(address) {
  await cp(join(root, 'site'), dist, { recursive: true });
  const page = join(dist, 'index.html'), title = 'Bullpen: get ready for banking interviews, five minutes at a time';
  const about = 'Drills with new numbers every time, marked line by line in red pen. Interview questions, short lessons, spreadsheet models, deals to run and practice interviews. Free and open source.';
  const tags = [
    `<meta name="description" content="${about}" />`,
    `<link rel="canonical" href="${address}" />`,
    '<link rel="icon" href="icon.svg" type="image/svg+xml" />',
    '<link rel="apple-touch-icon" href="touch.png" />',
    '<link rel="manifest" href="site.webmanifest" />',
    '<meta property="og:type" content="website" />',
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${about}" />`,
    `<meta property="og:url" content="${address}" />`,
    `<meta property="og:image" content="${address}preview.png" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta property="og:image:alt" content="A practice question about depreciation, marked in red pen." />',
    '<meta name="twitter:card" content="summary_large_image" />',
    ...(code ? [`<meta name="code" content="${code}" />`] : []),
  ];
  const html = await readFile(page, 'utf8');
  await writeFile(page, html.replace('<title>Bullpen</title>', `<title>${title}</title>`).replace('  </head>', `${tags.map((t) => `    ${t}\n`).join('')}  </head>`));
}

/** The two files whose names never change get a mark that does, so that after an update nobody is left with half of the old version. */
async function mark() {
  const page = join(dist, 'index.html');
  let html = await readFile(page, 'utf8');
  for (const f of ['app.js', 'app.css']) html = html.replace(`"${f}"`, `"${f}?v=${createHash('sha256').update(await readFile(join(dist, f))).digest('hex').slice(0, 10)}"`);
  await writeFile(page, html);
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
  minify: !!site,
  legalComments: 'none',
  charset: 'utf8',
  metafile: true,
  logLevel: 'warning',
};

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(pub, dist, { recursive: true });
if (site) await dress(site);
await css();

if (watch) {
  const ctx = await context(options);
  await ctx.watch();
  console.log('watching');
} else {
  const r = await build(options);
  if (site) await mark();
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
