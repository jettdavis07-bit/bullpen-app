// @vitest-environment happy-dom
/** rough-13: somebody else's copy is loaded from Preferences. It asks first, and Undo brings back exactly what was there, in the docs, the sheets and the conversations. */
import { fireEvent } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryDisk } from '~/core/store';
import { Account } from '../helpers/account';
import { pause, words } from './apps';
import { begin, build, device, end, interview, load, model, report, save, wait, type Dev } from './work';

beforeEach(begin);
afterEach(end);
const DAY = 86_400_000;

/** Some weeks of work: answers, stories, a pitch, firms with people and days, toys, flags and settings. */
function fill(a: Dev, who: string, answers: number) {
  const { core, data, stories, pitch } = a, from = Date.now() - 40 * DAY;
  core.me.set({ name: who, target: `${who} wants energy`, school: `${who} State`, since: from, also: who === 'Robin' ? ['energy'] : [], minutes: who === 'Robin' ? 20 : 5 });
  const log = a.core.kit.journal<unknown>('log');
  for (let i = 0; i < answers; i++) log.add(['d:acct.wc/days:1', i, 1, 1, 60, 1000, 's'], from + (i % 30) * DAY + i * 1000 + (who === 'Robin' ? 7 : 0));
  const id = `st${who.toLowerCase()}`; stories.put(id, { title: `${who}'s private story`, what: `${who} was there.`, task: '', did: '', result: '', learned: '', themes: ['team'], at: from } as never); stories.patch(id, { did: `${who} did it.` } as never);
  pitch.set({ story: [`${who} grew up here.`, '', '', ''] });
  const f = data.addFirm({ name: `${who} Partners`, why: `${who} likes them` }), p = data.savePerson(f, { name: 'Marisol', role: 'Analyst', who: '', alum: false, met: '', ask: '' }); data.saveTalk(f, { person: p, day: '2026-12-29', notes: `${who} heard this.`, asked: [], thanked: '' });
  data.saveDate(data.firm(f)!, { kind: 'interview', title: 'First round', day: '2027-02-01', time: '10:00' }, { people: [p] });
  core.small.set({ [`seen.${who}`]: 1, shared: who }); core.finish('lesson', 'acct.link', { score: who === 'Robin' ? 1 : 0.5 }); core.award(`t${who}`, { shape: 'plate', title: who, line: 'x', tint: 1, seed: 1, from: 'x' });
}
/** Everything there is, without the times and without what is empty. */
async function everything(a: Dev): Promise<string> {
  const docs = Object.fromEntries(a.store.names().filter((n) => n !== 'control').map((n) => [n, Object.fromEntries(Object.entries(a.store.cells(n)).filter(([, c]) => c[1] !== null).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, c]) => [k, c[1]]))]).filter(([, c]) => Object.keys(c as object).length).sort(([x], [y]) => (x! < y! ? -1 : 1))), big = (await a.store.copy()).file.big;
  return JSON.stringify({ docs, big: Object.fromEntries(Object.entries(big).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, b]) => [k, b.value])) });
}
const answers = (a: Dev) => a.core.kit.journal<unknown>('log').get().length;
const undo = async (a: Dev) => { a.press(a.all('.toast button')[0]); await pause(60); await a.sync(); };

async function two() {
  const ra = new Account(), robin = await device(ra.device(), 'u2'); fill(robin, 'Robin', 480); const cells = await build(robin), id = await interview(robin); await robin.sync(); const file = (await save(robin)).text; robin.leave();
  const aa = new Account(), alex = await device(aa.device(), 'u1'); fill(alex, 'Alex', 60); await alex.sync();
  return { robin, alex, aa, file, cells, id, before: await everything(alex) };
}

describe('a copy of Robin, loaded by Alex', () => {
  for (const how of [/^Add what is missing/, /^Put everything back/]) it(`${how}: asks, and Undo takes all of it back`, async () => {
    const t = await two(), r = await load(t.alex, t.file, how); await t.alex.sync();
    expect(r.asked).toMatch(/the name on it is Robin, and it holds 48\d answers/); expect(r.asked).toMatch(/You are Alex here/); expect(r.asked).toMatch(/January 1/);
    expect(answers(t.alex)).toBe(540); expect(t.alex.core.me.get().name).toBe(/Add/.test(how.source) ? 'Alex' : 'Robin'); expect(t.alex.stories.all()).toHaveLength(2);
await undo(t.alex);
    const after = await everything(t.alex);
    expect(after).toBe(t.before);
    const phone = await device(t.aa.device(), 'u1'); const there = await everything(phone); expect(there).toBe(t.before); expect((await model(phone, t.cells)).one).toBe(0); expect(await report(phone, t.id)).toContain('not on this device');
  });
  it('nothing happens on Cancel, on Escape, and when they leave by the Back button', async () => {
    const t = await two();
    for (const way of ['cancel', 'escape', 'back'] as const) {
      await t.alex.open('preferences'); const box = t.alex.all('input[type=file]')[0]; Object.defineProperty(box, 'files', { configurable: true, value: [{ text: async () => t.file }] }); fireEvent.change(box); await wait(() => t.alex.all('dialog')[0]);
      if (way === 'cancel') t.alex.press(t.alex.button(/^Cancel$/)); else if (way === 'escape') fireEvent(t.alex.all('dialog')[0], new Event('cancel', { cancelable: true })); else t.alex.router.go('today');
      await pause(30); expect(t.alex.all('dialog')).toHaveLength(0); expect(await everything(t.alex), way).toBe(t.before); expect((t.alex.button(/^Save a copy$/) as HTMLButtonElement | undefined)?.disabled ?? false, way).toBe(false);
    }
  });
  it('Undo from another page, after an answer and a new firm in between, leaves those alone', async () => {
    const t = await two(); await load(t.alex, t.file, /^Put everything back/); const n = answers(t.alex);
    await t.alex.open('firms'); t.alex.core.remember({ ex: { item: 'd:acct.wc/days:2', skills: ['acct.wc'], level: 2 }, verdict: { score: 1, right: true }, ms: 5, where: 'session' }); t.alex.data.addFirm({ name: 'Later' });
    await undo(t.alex); expect(answers(t.alex)).toBe(61); expect(n).toBe(540); expect(t.alex.core.me.get().name).toBe('Alex'); expect(t.alex.data.firms().map((f) => f.name).sort()).toEqual(['Alex Partners', 'Later']);
  });
  it('the same name with other capitals, and no name at all', async () => {
    const t = await two(), asked = async (name: string, mine: string) => { t.alex.core.me.set({ name: mine }); const f = JSON.parse(t.file); f.docs.me.name = [5, name]; await t.alex.open('preferences'); const box = t.alex.all('input[type=file]')[0]; Object.defineProperty(box, 'files', { configurable: true, value: [{ text: async () => JSON.stringify(f) }] }); fireEvent.change(box); await wait(() => t.alex.all('dialog')[0]); const x = words(t.alex.all('dialog')[0]); t.alex.press(t.alex.button(/^Cancel$/)); await pause(10); return x; };

    expect(await asked(' alex ', 'Alex')).not.toMatch(/mixed/); expect(await asked('Robin', '')).toMatch(/Robin/);
  });
});

describe('Undo while the account cannot be reached', () => {
  for (const how of [/^Add what is missing/, /^Put everything back/]) it(`${how}: an old copy of their own, loaded on a phone in the train`, async () => {
    const acc = new Account(), laptop = await device(acc.device(), 'u1'), cells = await build(laptop), id = await interview(laptop), old = (await save(laptop)).text;
    // The laptop goes on, and everything arrives in the account.
    const w = await laptop.state.openWork(laptop.task); w.book.edit('Type', (e) => { e.set(cells.two[1], '=1234567+1'); }); await laptop.state.keepBook(laptop.task.id, w.book); await laptop.sync(); const before = await model(laptop, cells);
    const phone = await device(acc.device(), 'u1', memoryDisk()); phone.cut();
    const r = await load(phone, old, how); await undo(phone); await phone.back(); await pause(80); await laptop.sync();
    const left = [...acc.docs.keys()].filter((p) => p.includes('/lists/')).map((p) => p.split('/lists/')[1]);

    expect.soft(left.map((k) => k.split('/')[0]).sort()).toEqual(['books', 'tapes']); expect(r.said).toBe('2 things came back.');
    const third = await device(acc.device(), 'u1'); expect.soft(await model(third, cells)).toEqual(before); expect.soft((await report(third, id)).includes('bait shop'), 'the conversation is still there').toBe(true);
    const sheet = await third.state.openWork(third.task); expect.soft(sheet.book.typed(cells.two[1])).toBe('=1234567+1');
  });
  it('the same when the phone has an older version of the sheet', async () => {
    const acc = new Account(), laptop = await device(acc.device(), 'u1'), cells = await build(laptop), oldest = (await save(laptop)).text, type = async (v: string) => { const w = await laptop.state.openWork(laptop.task); w.book.edit('Type', (e) => { e.set(cells.two[1], v); }); await laptop.state.keepBook(laptop.task.id, w.book); await laptop.sync(); };
    await type('=2+2'); const phone = await device(acc.device(), 'u1', memoryDisk()); await phone.state.openWork(phone.task); phone.cut(); await type('=3+3');
    const r = await load(phone, oldest, /^Put everything back/); await undo(phone); await phone.back(); await pause(80); await laptop.sync();
    const third = await device(acc.device(), 'u1'), sheet = await third.state.openWork(third.task);  expect.soft(sheet.book.typed(cells.two[1])).toBe('=3+3');
  });
  it('and with a connection, Undo brings back the newer sheet and takes out the conversation that was deleted', async () => {
    const acc = new Account(), a = await device(acc.device(), 'u1'), cells = await build(a), id = await interview(a), old = (await save(a)).text;
    const w = await a.state.openWork(a.task); w.book.edit('Type', (e) => { e.set(cells.two[1], '=3+3'); }); await a.state.keepBook(a.task.id, w.book); await a.tape.forget(id); await a.sync(); const before = await everything(a);
    await load(a, old, /^Put everything back/); await a.sync(); expect(await report(a, id)).toContain('bait shop'); await a.open('preferences'); await undo(a); expect(await everything(a)).toBe(before);
    const third = await device(acc.device(), 'u1'); expect(await everything(third)).toBe(before);
  });
  it('a page of its own, without any account', async () => {
    const a = await device(null, 'u1'), cells = await build(a), id = await interview(a), old = (await save(a)).text; await a.tape.forget(id); await a.sync(); const before = await everything(a);
    await load(a, old, /^Add what is missing/); await a.sync(); expect(await report(a, id)).toContain('bait shop'); await a.open('preferences'); await undo(a); expect(await everything(a)).toBe(before); void cells;
  });
  it('how long a copy takes to load while the account hangs', async () => {
    const acc = new Account(), laptop = await device(acc.device(), 'u1'); await build(laptop); await interview(laptop); const text = (await save(laptop)).text;
    const phone = await device(acc.device(), 'u1', memoryDisk()); phone.device!.hangs = (p) => p.includes('/lists/'); (phone.store as unknown as { delay: { limit: number } }).delay.limit = 400;
    const t = Date.now(); await load(phone, text, /^Add what is missing/);
  });
});

describe('the other way after Undo', () => {
  const count = (a: Dev) => a.core.mind().attempts.length;
  for (const where of ['the same page', 'another device'] as const) it(`Alex erases everything, loads the copy, takes it back to choose the other way, and loads it again, on ${where}`, async () => {
    const acc = new Account(), a = await device(acc.device(), 'u1'); fill(a, 'Alex', 60); await a.sync(); const text = (await save(a)).text; expect(answers(a)).toBe(60);
    await a.open('preferences'); a.press(a.button(/^Start over$/)); await wait(() => a.button(/^Erase everything$/)); a.press(a.button(/^Erase everything$/)); await wait(() => /gone/.test(a.said())); await a.sync(); expect(answers(a)).toBe(0);
    const first = await load(a, text, /^Add what is missing/); expect(answers(a)).toBe(60); await undo(a); expect(answers(a)).toBe(0);
    const b = where === 'the same page' ? a : await device(acc.device(), 'u1'), again = await load(b, text, /^Put everything back/); await b.sync();

    expect.soft(answers(b)).toBe(60); if (b === a) expect.soft(again.said).toBe(first.said);
  });
});
