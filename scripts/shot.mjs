// Take a picture of a page: node scripts/shot.mjs <url|file> <out.png> [width] [height] [--full] [--dark] [--wait=ms] [--eval=js]
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';

const args = process.argv.slice(2);
const flags = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
const [target, out, w = '1280', h = '800'] = args.filter((a) => !a.startsWith('--'));
const url = existsSync(target) ? 'file://' + resolve(target) : target;
const browser = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, colorScheme: flags.dark ? 'dark' : 'light', deviceScaleFactor: +(flags.scale || 1), reducedMotion: flags.motion ? 'no-preference' : 'reduce' });
page.on('console', (m) => { if (m.type() === 'error' || flags.log) console.log(`[${m.type()}]`, m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(url, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
if (flags.eval) await page.evaluate(flags.eval);
await page.waitForTimeout(+(flags.wait || 400));
await page.screenshot({ path: out, fullPage: !!flags.full });
await browser.close();
