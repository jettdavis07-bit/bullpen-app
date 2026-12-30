// Lists dist/ the way the publisher wants it: [{ as, path }]. node scripts/files.mjs
import { readdir, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(fileURLToPath(new URL('..', import.meta.url)), 'dist');
const files = (await readdir(dist, { recursive: true, withFileTypes: true })).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name)).sort();
let total = 0;
for (const f of files) total += (await stat(f)).size;
console.log(JSON.stringify(files.map((path) => ({ as: relative(dist, path).replaceAll('\\', '/'), path }))));
console.error(`${files.length} files, ${(total / 1024).toFixed(0)} KB`);
