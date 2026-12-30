/**
 * Goes through drills on a phone and names the tables and grids that are wider than the page, before and after the answer is shown.
 *
 *   node test/helpers/wide.mjs                     every drill, at every level
 *   node test/helpers/wide.mjs acct ma.ppa         two parts of them
 *   --seeds 1,2,3   other numbers     --width 360   a smaller phone     --dist .tmp/mine/dist   a build of your own     --part 1/3   a third of them, to run three at once
 */
import { giveUp, NOW, open, tooWide } from './look.mjs';
import { rows } from './person.mjs';

const a = process.argv.slice(2), val = (x, d) => (a.includes(x) ? a[a.indexOf(x) + 1] : d), ids = a.filter((x, i) => !x.startsWith('--') && !(a[i - 1] ?? '').startsWith('--')), [part, parts] = val('--part', '1/1').split('/').map(Number);
const items = rows.map((r) => r[0]).filter((x) => x.startsWith('d:') && (!ids.length || ids.some((id) => x.startsWith(`d:${id}`)))).filter((_, i) => i % parts === part - 1), lines = items.flatMap((item) => val('--seeds', '1,2').split(',').map((s) => ({ item, seed: Number(s), why: 'pick' })));
const found = new Set();
let problems = 0;
// A long run is slow to keep, so it goes in pieces, each with a fresh page.
for (let k = 0; k < lines.length; k += 40) {
  const some = lines.slice(k, k + 40), o = await open({ phone: true, width: Number(val('--width', 390)), dist: val('--dist'), out: '.tmp/look', seed: { log: 'week' } }), p = o.page;
  await p.evaluate(([path, doc]) => { const all = JSON.parse(localStorage.getItem('fake-account')); all[path] = doc; localStorage.setItem('fake-account', JSON.stringify(all)); }, ['data/users/someone/run', { v: 1, c: { run: [NOW, { id: `wide${k}`, at: 0, where: 'session', title: 'A look', lines: some }] } }]);
  await p.reload(); await p.waitForSelector('.dock, .session-top'); await o.go('session');
  for (const [i, l] of some.entries()) {
    if (!(await p.locator('.task').count())) { console.log('No question on the page at', l.item, l.seed, `(number ${i + 1} of ${some.length})`); break; }
    const before = await tooWide(p);
    await giveUp(p, p.locator('main').last()); await p.waitForTimeout(90);
    const after = await tooWide(p);
    if ((before.length || after.length) && !found.has(l.item)) { found.add(l.item); console.log(`${l.item} seed ${l.seed} | question: ${before.join('; ') || 'fits'} | answer: ${after.join('; ') || 'fits'}`); }
    if (i < some.length - 1) { await p.locator('#next').click(); await p.waitForTimeout(90); }
  }
  problems += o.problems.length;
  await o.close();
}
console.log(`${lines.length} questions from ${items.length} drills and levels, ${found.size} with something wider than the page, ${problems} problems on the page`);
