/** What has to hold for every model, whatever it is about. Each topic's test calls `holds(models)` and then checks its own numbers. */
import { describe, expect, it } from 'vitest';
import { text } from '~/core/rich';
import type { ModelRun, ModelTask } from '~/core/model';
import { hash, Rng } from '~/core/rng';
import { skill, SKILLS } from '~/core/skills';
import { a1, Book, isErr, labelOf, mark, review, sameRef, score, toXlsx, type BookData, type Ref } from '~/sheet/engine';
import { problems } from '../../helpers/text';

export const SEEDS = Array.from({ length: 10 }, (_, i) => i + 1);
/** The same numbers the app draws for this seed. */
export const made = (task: ModelTask, seed: number): ModelRun => task.make(new Rng(`${task.id}|${seed}`));
export const finished = (task: ModelTask, seed: number): Book => new Book(made(task, seed).key);
const at = (r: Ref): string => a1(r, { sheet: true });
const words = (s: string): number => text(s).split(/\s+/).filter(Boolean).length;
/** Every cell with something in it, as it would be typed. */
const typed = (data: BookData): Map<string, string> => { const b = new Book(data), out = new Map<string, string>(); for (const s of b.sheets()) for (const c of b.cells(s)) out.set(at(c.at), b.typed(c.at)); return out; };

export function holds(models: readonly ModelTask[]): void {
  describe.each(models.map((m) => [m.id, m] as const))('%s', (_, task) => {
    const runs = SEEDS.map((seed) => ({ seed, run: made(task, seed) }));

    it('has a sensible description', () => {
      expect(task.id).toMatch(/^[a-z]+\.[a-z0-9-]+$/);
      expect(task.id.split('.')[0], 'the topic its first skill belongs to').toBe(skill(task.skills[0]).topic);
      for (const s of task.skills) expect(SKILLS.some((x) => x.id === s), `there is no skill ${s}`).toBe(true);
      expect(task.minutes).toBeGreaterThanOrEqual(5);
      expect(words(task.note), 'words in the note').toBeGreaterThanOrEqual(30);
      expect(words(task.note), 'words in the note').toBeLessThanOrEqual(task.kind === 'test' ? 170 : 120);
      expect(words(task.say), 'words in `say`').toBeGreaterThanOrEqual(40);
      expect(words(task.say), 'words in `say`').toBeLessThanOrEqual(95);
      expect(words(task.blurb), 'words in the blurb').toBeLessThanOrEqual(30);
      expect(['note', 'say', 'blurb', 'title'].flatMap((k) => problems(task[k as 'note'], k))).toEqual([]);
    });

    it('makes the same model for the same seed, and others for others', () => {
      expect(made(task, 3)).toEqual(made(task, 3));
      expect(new Set(runs.map(({ run }) => hash(JSON.stringify(run.key)))).size).toBeGreaterThanOrEqual(8);
    });

    it('is right when it is finished', () => {
      for (const { seed, run } of runs) {
        const key = new Book(run.key), marks = mark(key, key, run.checks);
        expect(marks.filter((m) => m.verdict !== 'right').map((m) => `${seed}: ${m.say}`)).toEqual([]);
        expect(review(key).map((f) => `${seed}: ${at(f.at)} ${f.say}`)).toEqual([]);
        for (const s of key.sheets()) for (const c of key.cells(s)) if (isErr(c.value)) throw new Error(`${seed}: ${at(c.at)} is ${JSON.stringify(c.value)}`);
      }
    });

    it('has room for every label', () => {
      const cut: string[] = [];
      for (const { seed, run } of runs.slice(0, 2)) {
        const key = new Book(run.key), room = (s: string, col: number) => key.layout(s).widths?.[a1({ sheet: s, row: 0, col }).replace(/\d+/, '')] ?? 8.43, filled = (at: Ref) => { const v = key.value(at); return v !== null && v !== ''; };
        for (const s of key.sheets()) for (const c of key.cells(s)) {
          if (typeof c.value !== 'string' || key.look(c.at).wrap) continue;
          // Words run on over empty cells to the right, as in Excel. A letter is on average a little narrower than a digit, which is what widths count.
          let has = room(s, c.at.col);
          for (let col = c.at.col + 1; col < c.at.col + 12 && !filled({ ...c.at, col }); col++) has += room(s, col);
          if (c.value.length * 0.83 + (key.look(c.at).indent ?? 0) * 1.4 > has) cut.push(`${seed}: ${at(c.at)} "${c.value}" has room for about ${Math.floor(has / 0.83)} letters`);
        }
      }
      expect(cut).toEqual([]);
    });

    it('starts with the same page, less what is to be done', () => {
      for (const { seed, run } of runs) {
        const key = typed(run.key), start = typed(run.start), planted = new Map((run.planted ?? []).map((p) => [at(p.at), p])), blank = new Set(run.checks.map((c) => at(c.at)));
        for (const [cell, was] of start) if (!planted.has(cell)) expect(key.get(cell), `${seed}: ${cell} differs`).toBe(was);
        for (const c of blank) if (!planted.has(c)) expect(start.has(c), `${seed}: ${c} should be empty`).toBe(false);
        // From an empty page more is missing than what is marked. Everywhere else nothing else is.
        const gone = [...key.keys()].filter((c) => !start.has(c) && !blank.has(c));
        if (task.kind !== 'test') expect(gone, `${seed}: missing without being asked for`).toEqual([]);
        for (const c of run.checks) expect(new Book(run.key).value(c.at), `${seed}: ${at(c.at)} is marked and empty`).not.toBeNull();
      }
    });

    it('is worth nothing before anything is done', () => {
      for (const { run } of runs) {
        const marks = mark(new Book(run.start), new Book(run.key), run.checks);
        expect(marks.length).toBeGreaterThan(0);
        if (task.kind === 'fix') expect(marks.every((m) => m.verdict === 'wrong' || m.verdict === 'typed')).toBe(true); else expect(score(marks).earned).toBe(0);
      }
    });

    it('says things that read well', () => {
      for (const { seed, run } of runs) {
        const all: [string, string][] = [['answer', run.answer]];
        run.steps?.forEach((s, i) => { all.push([`step ${i + 1}`, s.say]); s.hints.forEach((h, j) => all.push([`step ${i + 1}, hint ${j + 1}`, h])); if (s.after) all.push([`step ${i + 1}, after`, s.after]); });
        run.planted?.forEach((p, i) => all.push([`mistake ${i + 1}`, p.say], [`mistake ${i + 1}, hint`, p.hint]));
        expect(all.flatMap(([where, s]) => problems(s, `${seed}, ${where}`))).toEqual([]);
        for (const [where, s] of all) expect(words(s), `${seed}, ${where}: "${s}"`).toBeLessThanOrEqual(75);
        expect(run.answer, 'the answer has its number in it').toMatch(/\d/);
      }
    });

    it('can be taken home as an Excel file', async () => {
      const bytes = await toXlsx(new Book(runs[0].run.key));
      expect([bytes[0], bytes[1]]).toEqual([0x50, 0x4b]);
      expect(bytes.length).toBeGreaterThan(2000);
    });

    if (task.kind === 'lab') it('has steps that cover every blank once, in the order somebody builds', () => {
      for (const { seed, run } of runs) {
        const steps = run.steps ?? [], cells = steps.flatMap((s) => s.cells.map(at));
        expect(steps.length).toBeGreaterThanOrEqual(2);
        expect(steps.length).toBeLessThanOrEqual(7);
        expect([...cells].sort(), `${seed}`).toEqual(run.checks.map((c) => at(c.at)).sort());
        expect(new Set(cells).size).toBe(cells.length);
        for (const s of steps) { expect(s.cells.length).toBeGreaterThan(0); expect(s.hints.length).toBeGreaterThanOrEqual(1); expect(s.hints.length).toBeLessThanOrEqual(3); }
        // Filled in step by step, each step is right as soon as it is done: nothing in it waits for a later one.
        const book = new Book(run.start), key = new Book(run.key);
        steps.forEach((s, i) => {
          book.edit('Fill in', (e) => { for (const c of s.cells) e.type(c, key.typed(c)); }, { force: true });
          expect(mark(book, key, s.cells.map((c) => ({ at: c }))).filter((m) => m.verdict !== 'right').map((m) => `${seed}, step ${i + 1}: ${m.say}`)).toEqual([]);
        });
      }
    });

    if (task.kind === 'fix') it('has mistakes that matter, and that can be put right one by one', () => {
      for (const { seed, run } of runs) {
        const planted = run.planted ?? [], key = new Book(run.key), checks = planted.map((p) => ({ at: p.at }));
        expect(planted.length).toBeGreaterThanOrEqual(3);
        expect(planted.length).toBeLessThanOrEqual(6);
        planted.forEach((p, i) => {
          // On its own, each one moves something besides its own cell.
          const one = new Book(run.key), bad = new Book(run.start).typed(p.at);
          one.edit('Plant', (e) => e.type(p.at, bad), { force: true });
          expect(key.sheets().some((s) => key.cells(s).some((c) => !sameRef(c.at, p.at) && one.value(c.at) !== c.value)), `${seed}: mistake ${i + 1} at ${labelOf(key, p.at)} changes nothing`).toBe(true);
          expect(mark(one, key, [checks[i]])[0].verdict, `${seed}: mistake ${i + 1} is not seen`).toMatch(/wrong|typed/);
        });
        // Putting them right in any order ends with the finished model.
        const book = new Book(run.start);
        [...planted].reverse().forEach((p) => book.edit('Repair', (e) => e.type(p.at, p.was), { force: true }));
        expect(mark(book, key, checks).every((m) => m.verdict === 'right')).toBe(true);
        expect(typed(book.toData())).toEqual(typed(run.key));
        // At least half of them can be found by looking at the page: a check that is off, or a formula unlike its neighbors.
        const start = new Book(run.start), found = new Set(review(start).flatMap((f) => [f.at, ...f.cells].map(at)));
        expect(planted.filter((p) => found.has(at(p.at))).length + (offChecks(start) ? 1 : 0), `${seed}: what a review finds`).toBeGreaterThanOrEqual(Math.floor(planted.length / 2));
      }
    });
  });
}

const offChecks = (b: Book): boolean => b.sheets().some((s) => b.cells(s).some((c) => /check/i.test(labelOf(b, c.at)) && typeof c.value === 'number' && c.value !== 0));
