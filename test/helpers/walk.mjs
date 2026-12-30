/**
 * Goes through a lesson, or through every drill of a skill, in the built app and takes a picture of each step. The pictures come joined together, a few to a sheet.
 *
 *   node test/helpers/walk.mjs lesson ev.bridge --dist .tmp/mine/dist --out .tmp/mine/pics
 *   node test/helpers/walk.mjs drill acct.wc --phone --dark --dist .tmp/mine/dist --out .tmp/mine/pics
 *   node test/helpers/walk.mjs drill acct.wc/days                                one drill, all its levels
 *   node test/helpers/walk.mjs deal gifts --phone                                a whole deal, always the first answer (--last: the last one; --only 5,6,end: these scenes)
 *
 * --seed 3   other numbers in the drills
 * Make a build of your own first: node scripts/index.mjs --skip-broken --quiet; node scripts/build.mjs --quiet --out .tmp/mine/dist
 */
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { giveUp, NOW, open } from './look.mjs';
import { rows } from './person.mjs';

const a = process.argv.slice(2), has = (x) => a.includes(x), val = (x, d) => (has(x) ? a[a.indexOf(x) + 1] : d), [kind, id] = a, phone = has('--phone'), out = val('--out', '.tmp/walk'), name = String(id).replace(/[./]/g, '-');
if (!['lesson', 'drill', 'deal'].includes(kind) || !id) { console.error('Say which: walk.mjs lesson ev.bridge, walk.mjs drill acct.wc, or walk.mjs deal gifts'); process.exit(1); }
mkdirSync(out, { recursive: true });
const o = await open({ phone, dark: has('--dark'), dist: val('--dist'), out, seed: { log: 'week' } }), p = o.page, wait = (ms) => p.waitForTimeout(ms), shots = [];
const shot = async (tag, full = false) => { await o.shot(`${name}-${tag}`, full); shots.push(`${out}/${o.tag}-${name}-${tag}.png`); };

if (kind === 'lesson') {
  await o.go(`lesson-${id.replace('.', '-')}`); await wait(400);
  for (let n = 1; n < 40; n++) {
    const tag = String(n).padStart(2, '0');
    await wait(200); await shot(tag);
    if (await p.locator('.lesson-end').count()) break;
    const live = p.locator('.step').last();
    if (await live.locator('.task').count() && !(await live.locator('#next').count())) { await giveUp(p, live, () => shot(`${tag}a`)); await wait(450); await shot(`${tag}b`); await live.locator('#next').click(); continue; }
    const dials = live.locator('.slider-track input'), k = await dials.count();
    if (k) { for (let i = 0; i < k; i++) { await dials.nth(i).focus(); await p.keyboard.press('End'); } await wait(500); await shot(`${tag}b`); }
    await p.locator('#go-on').click();
  }
} else if (kind === 'deal') {
  const only = val('--only')?.split(','), last = has('--last'), take = async (tag) => { if (!only || only.some((x) => tag.startsWith(x))) await shot(tag, true); };
  const still = async () => { for (let i = 0; i < 20 && await p.locator('#deal-go[aria-busy=true]').count(); i++) await wait(400); };
  await o.go(`deal-${id}`); await wait(300);
  for (let n = 1; n < 60 && !(await p.locator('.deal-end').count()); n++) {
    const tag = String(n).padStart(2, '0'), live = p.locator('.deal-scene');
    console.log(tag, await live.locator('h1').innerText());
    await p.evaluate(() => scrollTo(0, 0)); await take(`${tag}a`);
    if (await live.locator('.deal-task .task').count()) await live.getByRole('button', { name: /^Show (me|the answer)$/ }).first().click();
    else {
      const free = live.locator('.deal-option:not(.shut) input'), k = await free.count(), go = p.locator('#deal-go');
      if (await live.locator('input[type=radio]').count()) await free.nth(last ? k - 1 : 0).check({ force: true });
      else for (let i = 0; i < k && !(i > 0 && await go.isEnabled()); i++) await free.nth(last ? k - 1 - i : i).check({ force: true });
      await go.click();
    }
    await wait(700); await still();
    if (await p.locator('.deal-after').count()) { await take(`${tag}b`); await p.locator('#deal-go').click(); await wait(500); await still(); }
  }
  await wait(600); await take('end');
} else {
  const items = rows.map((r) => r[0]).filter((x) => x.startsWith(id.includes('/') ? `d:${id}:` : `d:${id}/`)), lines = items.map((item) => ({ item, seed: Number(val('--seed', 1)), why: 'pick' }));
  if (!items.length) { console.error(`No drills for ${id} in src/generated/catalog.ts. Run node scripts/index.mjs --skip-broken --quiet first.`); await o.close(); process.exit(1); }
  await p.evaluate(([path, doc]) => { const all = JSON.parse(localStorage.getItem('fake-account')); all[path] = doc; localStorage.setItem('fake-account', JSON.stringify(all)); }, ['data/users/someone/run', { v: 1, c: { run: [NOW, { id: 'walk', at: 0, where: 'session', title: 'A look', lines }] } }]);
  await p.reload(); await p.waitForSelector('.dock, .session-top');
  await o.go('session'); await wait(300);
  for (const [i, item] of items.entries()) {
    const tag = item.replace(/^d:[^/]+\//, '').replace(':', '-'), live = p.locator('main').last();
    if (!(await p.locator('.task').count())) { console.log('No question on the page at', item); break; }
    await shot(`${tag}-a`); await giveUp(p, live); await wait(450); await shot(`${tag}-b`);
    if (i < items.length - 1) { await p.locator('#next').click(); await wait(350); }
  }
}

// Joined, so that one look shows several steps.
const per = phone ? 6 : 4, page = await p.context().newPage(), W = phone ? 390 : 1280, H = phone ? 844 : 800, scale = phone ? 0.8 : 0.62;
/** The height of a picture for one of its width: whole pages come in all lengths. */
const tall = (f) => { const b = readFileSync(f); return Math.round((W * scale * b.readUInt32BE(20)) / b.readUInt32BE(16)); };
for (let k = 0; k * per < shots.length; k++) {
  const some = shots.slice(k * per, (k + 1) * per), across = phone ? 6 : 2, w = Math.round(W * scale), h = kind === 'deal' ? Math.max(...some.map(tall)) : Math.round(H * scale);
  await page.setViewportSize({ width: across * (w + 8), height: Math.ceil(some.length / across) * (h + 8) });
  await page.setContent(`<body style="margin:0;background:#888;display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start">${some.map((f) => `<img width="${w}" height="${kind === 'deal' ? tall(f) : h}" src="data:image/png;base64,${readFileSync(f).toString('base64')}">`).join('')}</body>`);
  const file = `${out}/${o.tag}-${name}-sheet${k + 1}.png`;
  await page.screenshot({ path: file });
  console.log(file);
}
for (const f of shots) rmSync(f, { force: true });
console.log(`${shots.length} pictures, ${o.problems.length} problems on the page`);
await o.close();
