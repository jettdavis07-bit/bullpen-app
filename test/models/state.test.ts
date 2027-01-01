import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ModelTask } from '~/core/model';
import { done, mind, store, toys } from '~/core/app';
import { modelList } from '~/generated/catalog';
import { models as fiveYears } from '~/content/models/acct/five-years';
import { models as oneYear } from '~/content/models/acct/one-year';
import { close, inOrder, keep, keepBook, kept, KINDS, listed, nextModel, openWork, PASS, slugOf, standing, startAgain } from '~/models/state';
import { Rng } from '~/core/rng';
import { a1, Book } from '~/sheet/engine';
import { showCell } from '~/models/work';
import { problems } from '../helpers/text';

vi.useFakeTimers({ now: Date.parse('2027-01-12T18:00:00Z'), toFake: ['Date'] });
beforeEach(() => { for (const { id } of kept.all()) kept.remove(id); for (const { id } of done.all()) done.remove(id); for (const { id } of toys.all()) toys.remove(id); });
const lab: ModelTask = oneYear[0], test = fiveYears.find((m) => m.kind === 'test')!;

describe('work on a model', () => {
  it('has an address without a dot, and finds its way back', () => {
    for (const m of modelList) { expect(slugOf(m.id)).toMatch(/^[a-z0-9-]+$/); expect(listed(slugOf(m.id))).toBe(m); }
    expect(new Set(modelList.map((m) => slugOf(m.id))).size).toBe(modelList.length); expect(listed('nothing')).toBeUndefined();
    for (const k of Object.values(KINDS)) { expect(problems(k.about)).toEqual([]); expect(problems(k.name)).toEqual([]); }
  });

  it('never replaces an unreachable book with a blank model', async () => {
    const w = await openWork(lab);
    keep(lab.id, { ...w.kept, begun: true });
    const read = vi.spyOn(store, 'bigGet').mockRejectedValueOnce(new Error('offline'));
    try { await expect(openWork(lab)).rejects.toThrow('offline'); } finally { read.mockRestore(); }
    expect(kept.one(lab.id)?.seed).toBe(w.kept.seed);
  });

  it('opens where it was left', async () => {
    const w = await openWork(lab), at = w.run.steps![0].cells[0];
    expect(w.renewed).toBe(false);
    keep(lab.id, { ...w.kept, begun: true, step: 1 });
    showCell(w.book, w.key, at);
    await keepBook(lab.id, w.book);
    const again = await openWork(lab);
    expect(again.kept).toMatchObject({ step: 1, seed: w.kept.seed }); expect(again.book.value(at)).toEqual(w.key.value(at)); expect(again.renewed).toBe(false);
  });

  // Actual fingerprints for seed 1 on 698cd10 and 50b492a, before and after narrower labels.
  for (const [task, original, narrow] of [[lab, '5jwluj', '1miq1xj'], [test, 'fu0zee', 'e9fpzk']] as const) {
    for (const print of [original, narrow]) it(`keeps ${task.id} from the layout with fingerprint ${print}`, async () => {
      const run = task.make(new Rng(`${task.id}|1`)), at = run.checks[0].at, book = new Book(run.start);
      book.edit('Enter formula', (e) => e.set(at, '=12+9'));
      keep(task.id, { seed: 1, print, begun: true, step: 1, ms: 9000, hints: {}, missed: [], shown: [], at: Date.now() });
      await keepBook(task.id, book);
      const again = await openWork(task);
      expect(again.renewed).toBe(false);
      expect(again.kept).toMatchObject({ seed: 1, step: 1, ms: 9000 });
      expect(again.book.typed(at)).toBe('=12+9');
      expect(again.book.value(at)).toBe(21);
    });
  }

  it('rejects an older fingerprint when an answer has really changed', async () => {
    const w = await openWork(lab);
    keep(lab.id, { ...w.kept, seed: 1, print: '5jwluj', step: 3 });
    const again = await openWork({ ...lab, make(rng) {
      const run = lab.make(rng);
      run.key.sheets[0].cells[a1(run.checks[0].at)] = ['=1+2'];
      return run;
    } });
    expect(again.renewed).toBe(true);
  });

  it('starts over when the model itself has changed since', async () => {
    const w = await openWork(lab);
    keep(lab.id, { ...w.kept, step: 3, print: 'old' });
    const again = await openWork(lab);
    expect(again).toMatchObject({ renewed: true, kept: { step: 0, seed: w.kept.seed } });
  });

  it('gives other numbers when they ask for them', async () => {
    const w = await openWork(lab), b = startAgain(lab);
    expect(b.kept.seed).not.toBe(w.kept.seed); expect(kept.one(lab.id)!.seed).toBe(b.kept.seed); expect((await openWork(lab)).kept.seed).toBe(b.kept.seed);
  });

  it('counts as practice for each of its skills, and a passed test goes on the shelf', async () => {
    const w = await openWork(test), before = mind().attempts.length;
    close(test, w.kept, PASS - 0.01, 60_000 * 50);
    expect(toys.one(`sheet:${test.id}`)).toBeUndefined(); expect(mind().attempts.length).toBe(before + test.skills.length);
    close(test, w.kept, 0.9, 60_000 * 48);
    expect(toys.one(`sheet:${test.id}`)).toMatchObject({ line: '90 points in 48 minutes', from: slugOf(test.id) });
    expect(done.one(`sheet:${test.id}`)).toMatchObject({ times: 2, best: 0.9 });
  });
});

describe('which one next', () => {
  it('is a lab before a test, and an easy one before a hard one', () => {
    const first = nextModel(modelList)!;
    expect(first.kind).toBe('lab'); expect(first.level).toBe(1);
  });
  it('is whatever is open', async () => {
    const w = await openWork(test);
    keep(test.id, { ...w.kept, begun: true });
    expect(nextModel(modelList)!.id).toBe(test.id); expect(standing(modelList.find((m) => m.id === test.id)!)).toMatchObject({ state: 'started' });
    expect(nextModel(modelList, test.id)!.id).not.toBe(test.id);
  });
  it('comes to every one of them once, and then stops', () => {
    const seen: string[] = [];
    for (let m = nextModel(modelList); m && seen.length < 200; m = nextModel(modelList)) { seen.push(m.id); done.put(`sheet:${m.id}`, { times: 1, at: Date.now(), score: 1, best: 1 } as never); }
    expect([...seen].sort()).toEqual(modelList.map((m) => m.id).sort());
    const topic = seen.map((id) => id.split('.')[0]);
    expect(seen.findIndex((id) => modelList.find((m) => m.id === id)!.kind !== 'lab'), 'something to test comes after something to learn').toBeGreaterThan(0); expect(topic[0]).toBe('acct');
  });
  it('lists the easier ones of a topic first', () => {
    const list = inOrder(modelList), acct = list.filter((m) => m.id.startsWith('acct.'));
    expect(acct.map((m) => m.level)).toEqual([...acct.map((m) => m.level)].sort()); expect(list).toHaveLength(modelList.length);
  });
});
