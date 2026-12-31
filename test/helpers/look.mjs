/**
 * Opens the built app in a real browser as a made-up person, with a pretend claude.ai around it.
 *
 *   node test/helpers/look.mjs today progress skill-acct-link          pictures of three pages, in .tmp/look/
 *   node test/helpers/look.mjs --phone --dark --log year progress      on a phone, in the dark, after a year of answers
 *
 * --log   none, one, week, month (unless you say), year, wrong: how much they have answered
 * --empty nobody and nothing yet, except that the welcome is behind them
 * --dist  which build to open. `node scripts/build.mjs --quiet --out .tmp/mine/dist` makes one of your own
 * --out   the folder for the pictures
 *
 * From a script: `const o = await open({ phone: true, seed: { log: 'week' }, fake: { replies: ['Fine. Why banking?'] } })`, then `o.page`, `o.go('firms')`, `o.shot('name')`, `o.problems`, `o.close()`.
 */
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../scripts/serve.mjs';
import { fakeClaude } from './claude.mjs';
import { person } from './person.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
/** 9:05 on a Tuesday morning in New York. */
export const NOW = Date.parse('2027-01-12T14:05:00Z');

export async function open({ phone = false, dark = false, seed = {}, fake = {}, width, height, at = NOW, dist = `${root}dist`, out = `${root}.tmp/look`, extra, args = [], permissions = [], scale = 1 } = {}) {
  mkdirSync(out, { recursive: true });
  const s = await serve(0, dist), b = await chromium.launch({ args });
  const ctx = await b.newContext({ viewport: { width: width ?? (phone ? 390 : 1280), height: height ?? (phone ? 844 : 800) }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce', hasTouch: phone, isMobile: phone, timezoneId: 'America/New_York', permissions: ['clipboard-read', 'clipboard-write', ...permissions] });
  const page = await ctx.newPage(), problems = [], tag = (dark ? 'd' : 'l') + (phone ? 'p' : 'w');
  const trouble = (kind, words) => { problems.push(words); console.log(`[${kind}]`, words.slice(0, 400)); };
  await page.clock.install({ time: at });
  page.on('pageerror', (e) => trouble('error', `${e.message} ${e.stack ?? ''}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_|Failed to load/.test(m.text())) trouble('console', m.text()); });
  if (seed) await page.addInitScript((docs) => { if (!localStorage.getItem('fake-account')) localStorage.setItem('fake-account', JSON.stringify(docs)); }, person({ at, ...seed }));
  await page.addInitScript(fakeClaude, fake);
  if (extra) await page.addInitScript(extra);
  await page.goto(s.url);
  await page.waitForSelector('.dock, .welcome');
  await page.evaluate(() => document.fonts.ready);
  return {
    page, problems, tag, url: s.url,
    go: async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(400); },
    /** A picture. Says so when the page is wider than the window, which it never should be. */
    shot: async (name, full = true) => {
      await page.waitForTimeout(200);
      const [w, has] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      if (w > has + 1) trouble('sideways', `${name}: ${w} wide in a window of ${has}`);
      for (const x of await covered(page)) trouble('covered', `${name}: ${x}`);
      await page.screenshot({ path: `${out}/${tag}-${name}.png`, fullPage: full });
    },
    close: async () => { await b.close(); s.close(); },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), has = (x) => a.includes(x), val = (x, d) => (has(x) ? a[a.indexOf(x) + 1] : d), takes = ['--log', '--today', '--width', '--more', '--dist', '--out'], pages = a.filter((x, i) => !x.startsWith('--') && !takes.includes(a[i - 1]));
  const o = await open({ phone: has('--phone'), dark: has('--dark'), width: val('--width') && Number(val('--width')), dist: val('--dist'), out: val('--out'), seed: { firms: !has('--empty'), stories: !has('--empty'), log: val('--log', has('--empty') ? 'none' : 'month'), today: val('--today', 'call'), more: Number(val('--more', 0)) } });
  for (const h of pages) { await o.go(h); await o.shot(h + (has('--empty') ? '-empty' : '')); }
  await o.close();
}

/**
 * Buttons, links and fields that something else is painted over, so that a finger would hit the wrong thing. Whatever has only scrolled under a bar is fine,
 * and so is anything behind an open dialog. A bar that lets the page show through is not.
 */
export function covered(page) { return page.evaluate(() => {
  const bar = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) if (/sticky|fixed/.test(getComputedStyle(x).position)) return x; return null; }, name = (e) => `${e.tagName.toLowerCase()}${typeof e.className === 'string' && e.className ? `.${e.className.trim().split(/\s+/)[0]}` : ''} "${(e.innerText ?? e.value ?? '').trim().slice(0, 30)}"`;
  if (document.querySelector('dialog[open], [aria-modal=true]')) return [];
  return [...document.querySelectorAll('button, a[href], input, select, textarea')].flatMap((e) => {
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (r.width < 4 || r.height < 4 || x < 0 || y < 0 || x > innerWidth || y > innerHeight || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || getComputedStyle(e).pointerEvents === 'none') return [];
    const top = document.elementFromPoint(x, y);
    if (!top || e.contains(top) || top.contains(e) || top.closest('label')?.contains(e)) return [];
    const over = bar(top), mine = bar(e);
    // Scrolled under a bar that runs along the edge of the window, or out of sight inside its own bar
    if (over && over !== mine && (!mine || over.getBoundingClientRect().width > innerWidth * 0.6)) return [];
    if (over && over === mine) for (let y = e.parentElement; y && y !== mine.parentElement; y = y.parentElement) if (y.scrollWidth > y.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(y).overflowX)) return [];
    return [`${name(e)} lies under ${name(top)}`];
  });
}); }

/** Tables and grids that are wider than the page. They scroll inside their own box, so the page stays narrow and nothing else notices, but on a phone the last column is out of sight, and it is often the one that decides. */
export const tooWide = (page) => page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && !e.closest('[data-wide-ok]')).map((e) => `${e.className || e.tagName}: ${e.scrollWidth} in ${e.clientWidth}`));

/** Gives the answer of the open question away, whatever kind it is. `during` runs once while it is being answered. */
export async function giveUp(page, live, during) {
  const wait = (ms) => page.waitForTimeout(ms), recall = live.getByRole('button', { name: 'Compare with a good answer' }), rapid = live.getByRole('button', { name: 'Start', exact: true });
  if (await rapid.count()) {
    await rapid.click();
    for (let i = 0; i < 14 && await live.locator('.rapid').count(); i++) { if (i === 1) await during?.(); await live.locator('.rapid input').fill(String(i % 2 ? -(i + 2) : i + 2)); await page.keyboard.press('Enter'); await wait(110); }
  } else if (await recall.count()) {
    await recall.click(); await wait(150); await during?.();
    await live.getByRole('button', { name: 'I had all of it' }).click(); await live.getByRole('button', { name: 'Done', exact: true }).click();
  } else await live.getByRole('button', { name: /^Show (me|the answer)$/ }).first().click();
}
