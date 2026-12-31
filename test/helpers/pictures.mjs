/**
 * Takes the pictures on the front page of the repository again: node test/helpers/pictures.mjs (build first). They go to docs/images/.
 *
 * Every name and firm in them is made up: see person.mjs.
 */
import { NOW, open } from './look.mjs';

const out = process.argv[2] ?? 'docs/images', o = await open({ seed: { log: 'month' }, out, width: 1280, height: 800, scale: 2 }), p = o.page, wait = (ms) => p.waitForTimeout(ms);
const shot = async (name, height = 800) => { await wait(500); await p.screenshot({ path: `${out}/${name}.png`, clip: { x: 0, y: 0, width: 1280, height } }); };

// The question everybody gets, with the depreciation left out of the cash flow statement.
const item = 'd:acct.link/walk-depreciation-up:1', doc = { v: 1, c: { run: [NOW, { id: 'picture', at: 0, where: 'session', title: 'Practice', lines: [{ item, seed: 1, why: 'pick' }] }] } };
await p.evaluate((d) => { const all = JSON.parse(localStorage.getItem('fake-account')); all['data/users/someone/run'] = d; localStorage.setItem('fake-account', JSON.stringify(all)); }, doc);
await p.reload(); await p.waitForSelector('.dock'); await o.go('session'); await wait(300);
const is = 'Income statement, ', cf = 'Cash flow statement, ', bs = 'Balance sheet, ';
for (const [line, value] of [
  [`${is}Depreciation`, 46], [`${is}EBIT`, -46], [`${is}Pre-tax income`, -46], [`${is}Taxes (current)`, -11.5], [`${is}Net income`, -34.5],
  [`${cf}Net income`, -34.5], [`${cf}Cash from operations`, -34.5], [`${cf}Change in cash`, -34.5],
  [`${bs}Cash`, -34.5], [`${bs}PP&E`, -46], [`${bs}Total assets`, -80.5], [`${bs}Retained earnings`, -34.5], [`${bs}Liabilities and equity`, -34.5],
]) await p.getByLabel(line, { exact: true }).fill(String(value));
await p.getByRole('button', { name: 'Think so' }).click(); await wait(200);
const check = p.getByRole('button', { name: 'Check', exact: true });
if (await check.count()) await check.click();
await wait(600); await p.evaluate(() => scrollTo(0, 0)); await shot('drill', 766);

await o.go('today'); await shot('today');
await o.go('interviews'); await shot('interviews');
await o.go('deal-wells'); await wait(400); await shot('deal');

// A model with the first column filled in. The inventory days are worked out on revenue where they belong on cost, which is the mistake most people make here.
await o.go('models'); await wait(300);
await p.getByRole('button', { name: /^(Open it|Carry on)/ }).first().click(); await p.waitForSelector('.sh'); await wait(500);
await p.getByRole('button', { name: 'Start with the first step' }).click(); await wait(300);
for (const f of ['=C17/C13*365', '=C18/C13*365', '=C19/C14*365']) { await p.keyboard.type(f); await p.keyboard.press('Enter'); await wait(80); }
for (const k of ['ArrowUp', 'ArrowUp', 'ArrowUp', 'Shift+ArrowDown', 'Shift+ArrowDown', 'Shift+ArrowRight', 'Control+r', 'F9']) { await p.keyboard.press(k); await wait(80); }
await shot('model');

console.log(`5 pictures in ${out}, ${o.problems.length} problems on the page`);
await o.close();
