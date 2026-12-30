// Builds the gallery and takes a picture of each kind of question, asked and marked.
//   node test/gallery/open.mjs <folder for the pictures> [--phone] [--dark] [kind ...]
import { build } from 'esbuild';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../scripts/serve.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url)), args = process.argv.slice(2), out = args.find((a) => !a.startsWith('--')) ?? join(root, 'shots'), phone = args.includes('--phone'), dark = args.includes('--dark'), only = args.filter((a) => !a.startsWith('--') && a !== out);
const dir = join(root, '.tmp', 'gallery');
await mkdir(dir, { recursive: true });
await mkdir(out, { recursive: true });
await build({ entryPoints: [join(root, 'test/gallery/main.tsx')], outfile: join(dir, 'app.js'), bundle: true, format: 'esm', target: 'es2022', jsx: 'automatic', jsxImportSource: 'preact', alias: { '~': join(root, 'src') }, logLevel: 'warning' });
await copyFile(join(root, 'dist/app.css'), join(dir, 'app.css'));
await writeFile(join(dir, 'index.html'), await readFile(join(root, 'public/index.html'), 'utf8'));
const s = await serve(0, dir), b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined });
const page = await b.newPage({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce', hasTouch: phone, isMobile: phone });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text()); });
const tag = (dark ? 'd' : 'l') + (phone ? 'p' : 'w'), kinds = only.length ? only : ['number', 'choice', 'flow', 'grid', 'estimate', 'word', 'order', 'match', 'sort', 'recall', 'rapid', 'blocks'];
for (const k of kinds) {
  await page.goto(`${s.url}?show=${k}`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  await page.screenshot({ path: join(out, `g-${tag}-${k}-1.png`), fullPage: true });
  if (k === 'blocks') continue;
  const cells = page.locator('#app input[type=text]');
  for (let i = 0, n = await cells.count(); i < n; i++) await cells.nth(i).fill(k === 'word' ? 'premum' : i % 2 ? '12' : '275');
  if (k === 'choice') { await page.locator('.option').nth(0).click(); await page.locator('.option').nth(2).click(); }
  if (k === 'match') for (let i = 0; i < 3; i++) await page.locator('.match-choice').nth(i).click();
  if (k === 'sort') for (let i = 0; i < 4; i++) await page.locator('.sort-row').nth(i).locator('.sort-bin').nth(i % 2).click();
  if (k === 'recall') { await page.getByRole('button', { name: /Show|answer|Done/i }).first().click(); await page.waitForTimeout(200); await page.screenshot({ path: join(out, `g-${tag}-${k}-1b.png`), fullPage: true }); }
  if (k === 'rapid') { await page.getByRole('button', { name: /Start|Go/i }).first().click().catch(() => {}); await page.waitForTimeout(200); await page.screenshot({ path: join(out, `g-${tag}-${k}-1b.png`), fullPage: true }); for (let i = 0; i < 3; i++) { await page.locator('#app input[type=text]').first().fill(['12', '20', '10'][i]); await page.keyboard.press('Enter'); await page.waitForTimeout(80); } }
  const go = page.getByRole('button', { name: /^(Check|Done|That is it|Finish)$/ }).first();
  if (await go.count()) await go.click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(out, `g-${tag}-${k}-2.png`), fullPage: true });
}
await b.close();
s.close();
