// Writes every spreadsheet model, finished, as an Excel file, and beside each one a list of what Bullpen says is in every cell. For checking them in Excel itself.
//   node scripts/workbooks.mjs <folder> [--seeds 2]
// formulas.xlsx has the formulas that test/sheet/engine tries, one to a row in column Z, on the little sheet they read.
// python3 -I test/sheet/engine/outside.py <folder> compares them all with openpyxl and LibreOffice.
import { build } from 'esbuild';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), args = process.argv.slice(2), at = args.indexOf('--seeds'), seeds = at < 0 ? 1 : Number(args[at + 1]), folder = args.find((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1));
if (!folder || !(seeds >= 1)) { console.error('Say where: node scripts/workbooks.mjs <folder> [--seeds 2]'); process.exit(1); }
const src = join(root, 'src/content/models'), files = [], topics = (await readdir(src, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
for (const t of topics) for (const f of (await readdir(join(src, t))).sort()) if (f.endsWith('.ts') && !f.startsWith('_')) files.push(`${t}/${f.replace('.ts', '')}`);
const out = join(root, '.tmp', `workbooks-${process.pid}.mjs`), bundle = `${files.map((f, i) => `import { models as m${i} } from '~/content/models/${f}';`).join('\n')}
export const models = [${files.map((_, i) => `...m${i}`).join(', ')}];
export { Rng } from '~/core/rng'; export { a1, Book, range, toXlsx, within } from '~/sheet/engine';
export { DATA, LIBREOFFICE } from './test/sheet/engine/answers'; export { EXCEL, MICROSOFT, BY_HAND } from './test/sheet/engine/excel';`;
await mkdir(join(root, '.tmp'), { recursive: true });
await build({ stdin: { resolveDir: root, loader: 'ts', contents: bundle }, bundle: true, format: 'esm', platform: 'node', outfile: out, alias: { '~': join(root, 'src') }, logLevel: 'error' });
let all;
try { all = await import(pathToFileURL(out).href); } finally { await rm(out, { force: true }); }
const { models, Rng, a1, Book, range, toXlsx, within, DATA, LIBREOFFICE, EXCEL, MICROSOFT, BY_HAND } = all, to = resolve(folder);
await mkdir(to, { recursive: true });

let cells = 0;
async function write(name, data) {
  const b = new Book(data), table = (r) => (b.layout(r.sheet).tables ?? []).some((t) => within(range(t.at, r.sheet), r));
  const sheets = Object.fromEntries(b.sheets().map((s) => [s, Object.fromEntries(b.cells(s).map((c) => { cells++; return [a1(c.at), { value: c.value, formula: c.formula?.text ?? null, num: c.look.num ?? null, skip: table(c.at) }]; }))]));
  await writeFile(join(to, `${name}.xlsx`), await toXlsx(b));
  await writeFile(join(to, `${name}.json`), JSON.stringify({ loop: !!data.iterate, sheets }));
}
for (const m of models) for (let seed = 1; seed <= seeds; seed++) await write(`${m.id.replace('.', '-')}-${seed}`, m.make(new Rng(`${m.id}|${seed}`)).key);
const tried = [...Object.values(LIBREOFFICE).flat(), ...EXCEL, ...MICROSOFT, ...BY_HAND];
await write('formulas', { v: 1, sheets: [{ name: 'Data', cells: { ...Object.fromEntries(Object.entries(DATA).map(([k, v]) => [k, [v]])), ...Object.fromEntries(tried.map(([f], i) => [`Z${i + 20}`, [f]])) } }] });
console.log(`${models.length * seeds + 1} workbooks and ${cells.toLocaleString('en-US')} cells in ${to}`);
