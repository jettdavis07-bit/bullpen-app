/**
 * Goes through a lesson, or through every drill of a skill, in the built app and takes a picture of each step. The pictures come joined together, a few to a sheet.
 *
 *   node test/helpers/walk.mjs lesson ev.bridge --dist .tmp/mine/dist --out .tmp/mine/pics
 *   node test/helpers/walk.mjs drill acct.wc --phone --dark --dist .tmp/mine/dist --out .tmp/mine/pics
 *   node test/helpers/walk.mjs drill acct.wc/days                                one drill, all its levels
 *
 * --seed 3   other numbers in the drills
 * Make a build of your own first: node scripts/index.mjs --skip-broken --quiet; node scripts/build.mjs --quiet --out .tmp/mine/dist
 */
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { NOW, open } from './look.mjs';
import { rows } from './person.mjs';

const a = process.argv.slice(2), has = (x) => a.includes(x), val = (x, d) => (has(x) ? a[a.indexOf(x) + 1] : d), [kind, id] = a, phone = has('--phone'), out = val('--out', '.tmp/walk'), name = String(id).replace(/[./]/g, '-');
if (!['lesson', 'drill'].includes(kind) || !id) { console.error('Say which: walk.mjs lesson ev.bridge, or walk.mjs drill acct.wc'); process.exit(1); }
mkdirSync(out, { recursive: true });
const o = await open({ phone, dark: has('--dark'), dist: val('--dist'), out, seed: { log: 'week' } }), p = o.page, wait = (ms) => p.waitForTimeout(ms), shots = [];
const shot = async (tag) => { await o.shot(`${name}-${tag}`, false); shots.push(`${out}/${o.tag}-${name}-${tag}.png`); };

/** Gives the answer of the open question away, whatever kind it is. */
async function giveUp(live, during) {
  const recall = live.getByRole('button', { name: 'Compare with a good answer' }), rapid = live.getByRole('button', { name: 'Start', exact: true });
  if (await rapid.count()) {
    await rapid.click();
    for (let i = 0; i < 14 && await live.locator('.rapid').count(); i++) { if (i === 1) await during?.(); await live.locator('.rapid input').fill(String(i % 2 ? -(i + 2) : i + 2)); await p.keyboard.press('Enter'); await wait(110); }
  } else if (await recall.count()) {
    await recall.click(); await wait(150); await during?.();
    await live.getByRole('button', { name: 'I had all of it' }).click(); await live.getByRole('button', { name: 'Done', exact: true }).click();
  } else await live.getByRole('button', { name: /^Show (me|the answer)$/ }).first().click();
  await wait(450);
}

if (kind === 'lesson') {
  await o.go(`lesson-${id.replace('.', '-')}`); await wait(400);
  for (let n = 1; n < 40; n++) {
    const tag = String(n).padStart(2, '0');
    await wait(200); await shot(tag);
    if (await p.locator('.lesson-end').count()) break;
    const live = p.locator('.step').last();
    if (await live.locator('.task').count() && !(await live.locator('#next').count())) { await giveUp(live, () => shot(`${tag}a`)); await shot(`${tag}b`); await live.locator('#next').click(); continue; }
    const dials = live.locator('.slider-track input'), k = await dials.count();
    if (k) { for (let i = 0; i < k; i++) { await dials.nth(i).focus(); await p.keyboard.press('End'); } await wait(500); await shot(`${tag}b`); }
    await p.locator('#go-on').click();
  }
} else {
  const items = rows.map((r) => r[0]).filter((x) => x.startsWith(id.includes('/') ? `d:${id}:` : `d:${id}/`)), lines = items.map((item) => ({ item, seed: Number(val('--seed', 1)), why: 'pick' }));
  if (!items.length) { console.error(`No drills for ${id} in src/generated/catalog.ts. Run node scripts/index.mjs --skip-broken --quiet first.`); await o.close(); process.exit(1); }
  await p.evaluate(([path, doc]) => { const all = JSON.parse(localStorage.getItem('fake-account')); all[path] = doc; localStorage.setItem('fake-account', JSON.stringify(all)); }, ['data/users/someone/run', { v: 1, c: { run: [NOW, { id: 'walk', at: 0, where: 'session', title: 'A look', lines }] } }]);
  await p.reload(); await p.waitForSelector('.dock, .session-top');
  await o.go('session'); await wait(300);
  for (const [i, item] of items.entries()) {
    const tag = item.replace(/^d:[^/]+\//, '').replace(':', '-'), live = p.locator('main').last();
    if (!(await p.locator('.task').count())) { console.log('No question on the page at', item); break; }
    await shot(`${tag}-a`); await giveUp(live); await shot(`${tag}-b`);
    if (i < items.length - 1) { await p.locator('#next').click(); await wait(350); }
  }
}

// Joined, so that one look shows several steps.
const per = phone ? 6 : 4, page = await p.context().newPage(), W = phone ? 390 : 1280, H = phone ? 844 : 800, scale = phone ? 0.8 : 0.62;
for (let k = 0; k * per < shots.length; k++) {
  const some = shots.slice(k * per, (k + 1) * per), across = phone ? 6 : 2, w = Math.round(W * scale), h = Math.round(H * scale);
  await page.setViewportSize({ width: across * (w + 8), height: Math.ceil(some.length / across) * (h + 8) });
  await page.setContent(`<body style="margin:0;background:#888;display:flex;flex-wrap:wrap;gap:8px">${some.map((f) => `<img width="${w}" height="${h}" src="data:image/png;base64,${readFileSync(f).toString('base64')}">`).join('')}</body>`);
  const file = `${out}/${o.tag}-${name}-sheet${k + 1}.png`;
  await page.screenshot({ path: file });
  console.log(file);
}
for (const f of shots) rmSync(f, { force: true });
console.log(`${shots.length} pictures, ${o.problems.length} problems on the page`);
await o.close();
