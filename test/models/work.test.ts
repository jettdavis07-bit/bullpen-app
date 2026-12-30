import { describe, expect, it } from 'vitest';
import type { ModelRun, ModelTask } from '~/core/model';
import { Rng } from '~/core/rng';
import { models as fiveYears } from '~/content/models/acct/five-years';
import { models as oneYear } from '~/content/models/acct/one-year';
import { rows } from '~/models/Lab';
import { checkStep, fixScore, handIn, holds, labScore, nextCell, place, repaired, showCell, strays, unfilled } from '~/models/work';
import { Book, isErr, ref, type Ref } from '~/sheet/engine';

const of = (list: readonly ModelTask[], id: string): ModelTask => list.find((m) => m.id === id)!;
const open = (task: ModelTask, seed = 3): { run: ModelRun; key: Book; book: Book } => { const run = task.make(new Rng(`${task.id}|${seed}`)); return { run, key: new Book(run.key), book: new Book(run.start) }; };
const models: readonly ModelTask[] = [...oneYear, ...fiveYears];

describe('a step of a lab', () => {
  const { run, key, book } = open(of(models, 'acct.one-year')), step = run.steps![0], [a, b] = step.cells;
  it('says nothing about empty cells, and points at the first of them', () => {
    const r = checkStep(book, key, run, step);
    expect(r.marks).toEqual([]); expect(r.empty).toHaveLength(step.cells.length); expect(r.done).toBe(false);
    expect(nextCell(book, key, step)).toEqual(a);
  });
  it('tells a wrong cell from a right one, and never shows the formula', () => {
    showCell(book, key, a);
    book.edit('Type', (e) => e.set(b, 12345));
    const r = checkStep(book, key, run, step);
    expect(r.marks.map(holds)).toEqual([true, false]);
    expect(r.marks[1].say).not.toContain(key.formula(b)!.text);
    expect(nextCell(book, key, step)).toEqual(b);
  });
  it('is done when every cell holds, and what was shown can be undone', () => {
    for (const c of step.cells) showCell(book, key, c);
    expect(checkStep(book, key, run, step).done).toBe(true); expect(nextCell(book, key, step)).toBeNull();
    book.undo();
    expect(checkStep(book, key, run, step).done).toBe(false);
  });
  it('gives half for a cell that was wrong once and nothing for one that was filled in', () => {
    const cells = [a, b, ...step.cells.slice(2)].slice(0, 2);
    expect(labScore(cells, [], [])).toBe(1); expect(labScore(cells, [place(a)], [])).toBe(0.75); expect(labScore(cells, [place(a)], [place(a)])).toBe(0.5); expect(labScore([], [], [])).toBe(0);
  });
});

describe('a sheet with mistakes in it', () => {
  const task = of(models, 'acct.unbalanced');
  it('counts a repair however it is written, and only a real one', () => {
    const { run, key, book } = open(task), planted = run.planted!;
    expect(repaired(book, key, planted)).toEqual(planted.map(() => false));
    planted.forEach((p, i) => { showCell(book, key, p.at); expect(repaired(book, key, planted).filter(Boolean).length, `after ${i + 1}`).toBe(i + 1); });
    const f = planted.find((p) => key.formula(p.at))!, text = key.formula(f.at)!.text;
    book.edit('Type', (e) => e.set(f.at, `=0+(${text.slice(1)})`));
    expect(repaired(book, key, planted).every(Boolean)).toBe(true);
    const right = key.value(f.at);
    book.edit('Type', (e) => e.set(f.at, isErr(right) ? null : right));
    expect(repaired(book, key, planted).filter(Boolean), 'the right number typed over a formula is not a repair').toHaveLength(planted.length - 1);
  });
  it('points at cells that were fine before, and not at one that is only written another way', () => {
    const { run, key, book } = open(task), planted = run.planted!, fine = key.cells('Model').filter((c) => c.formula && !planted.some((p) => place(p.at) === place(c.at)));
    expect(strays(book, key, planted)).toEqual([]);
    book.edit('Type', (e) => e.set(fine[0].at, `=(${fine[0].formula!.text.slice(1)})*1`));
    expect(strays(book, key, planted)).toEqual([]);
    book.edit('Type', (e) => e.set(fine[1].at, 999));
    expect(strays(book, key, planted).map(place)).toEqual([place(fine[1].at)]);
  });
  it('halves a point for a hint and gives none for one that was shown', () => {
    expect([fixScore(5, [], []), fixScore(5, [0], []), fixScore(5, [0], [0]), fixScore(5, [0, 1, 2, 3, 4], [0, 1, 2, 3, 4]), fixScore(0, [], [])]).toEqual([1, 0.9, 0.8, 0, 0]);
  });
});

describe('a test', () => {
  const task = of(models, 'acct.five-years');
  it('is worth nothing empty and everything finished', () => {
    const { run, key, book } = open(task);
    expect(unfilled(book, run.checks)).toHaveLength(run.checks.length);
    expect(handIn(book, key, run.checks)).toMatchObject({ score: 0, circled: [], moved: null });
    for (const c of run.checks) showCell(book, key, c.at);
    const r = handIn(book, key, run.checks);
    expect(r.score).toBe(1); expect(r.circled).toEqual([]); expect(r.moved?.works).toBe(true); expect(unfilled(book, run.checks)).toEqual([]);
  });
  it('keeps the points of a right formula under a wrong one, and names each fault of a row once', () => {
    const { run, key, book } = open(task);
    for (const c of run.checks) showCell(book, key, c.at);
    book.edit('Type', (e) => { e.set(ref('Model!F13'), 999); e.set(ref('Model!G13'), 888); });
    const r = handIn(book, key, run.checks), lost = r.marks.filter((m) => !holds(m));
    expect(lost.map((m) => place(m.at))).toEqual(['Model!F13', 'Model!G13']);
    expect(r.marks.filter((m) => m.verdict === 'carried').length).toBeGreaterThan(20);
    const worth = run.checks.reduce((n, c) => n + (c.worth ?? 1), 0), gone = lost.reduce((n, m) => n + m.worth, 0);
    expect(gone).toBeGreaterThan(1); expect(r.score).toBeCloseTo((worth - gone) / worth, 9);
    expect(rows(lost)).toMatchObject([{ more: 1 }]);
    book.edit('Type', (e) => e.set(ref('Model!G13'), '=G43*0.07'));
    expect(rows(handIn(book, key, run.checks).marks.filter((m) => !holds(m))).map((m) => m.more), 'two different faults are said twice').toEqual([0, 0]);
  });
  it('cannot be changed in what it was handed out with', () => {
    const { run, book } = open(task), inputs = book.cells('Inputs').map((c) => c.at);
    expect(inputs.every((r) => book.isLocked(r))).toBe(true); expect(run.checks.some((c) => book.isLocked(c.at))).toBe(false);
  });
});
