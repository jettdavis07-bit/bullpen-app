// Serves dist/ on this computer: node scripts/serve.mjs [port] [folder]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('..', import.meta.url)), 'dist');
const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
export function serve(port = 0, dir = root) {
  const s = createServer(async (q, r) => {
    const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html';
    try {
      const b = await readFile(join(dir, p));
      r.writeHead(200, { 'content-type': type[extname(p)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      r.end(b);
    } catch { r.writeHead(404); r.end('not found'); }
  });
  return new Promise((ok) => s.listen(port, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() })));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) serve(+(process.argv[2] || 8130), process.argv[3] ? resolve(process.argv[3]) : root).then((s) => console.log(s.url));
