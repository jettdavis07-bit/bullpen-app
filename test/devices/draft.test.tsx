// @vitest-environment happy-dom
/** What was typed a moment ago is still there when the page is loaded again. Each "load" is a fresh copy of the whole app on the same disk. */
import { cleanup, fireEvent, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Draft } from '~/core/exercise';
import { memoryDisk, type Disk } from '~/core/store';
import { Account } from '../helpers/account';

const pause = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
let disk: Disk;
beforeEach(() => { disk = memoryDisk(); window.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {}; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

/** Loads the page: nothing is left of the last one but what it kept on the disk. */
async function load() {
  cleanup(); vi.resetModules();
  const { render } = await import('@testing-library/preact'), app = await import('~/core/app'), { TaskView } = await import('~/ui/task/TaskView'), { Hallway } = await import('~/today/Hallway');
  app.store.useDisk(disk); await app.store.open(); await app.store.join(null, null);
  const { readCatalog } = await import('~/core/catalog'), { rows } = await import('~/generated/catalog');
  app.setCatalog(readCatalog(rows));
  return { app, ask: (task: Draft, id = 'd:x/1:1@7') => { const got: unknown[] = []; render(<TaskView task={task} id={id} onResult={(r) => got.push(r)} />); return got; }, hall: () => render(<Hallway />) };
}
const boxes = () => [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')], type = (i: number, value: string) => fireEvent.input(boxes()[i], { target: { value } });
const button = (name: RegExp) => [...document.querySelectorAll('button')].find((b) => name.test(b.textContent ?? ''))!;
/** Half a second after the last key, and a moment for the disk. */
const kept = () => pause(700);

const solution = { answer: 'x', steps: [] }, numbers: Draft = { kind: 'number', prompt: 'Two sums.', fields: [{ id: 'a', label: 'One', unit: 'num', answer: 1 }, { id: 'b', label: 'Two', unit: 'num', answer: 2 }], solution };
const spoken: Draft = { kind: 'recall', prompt: 'Walk me through it.', points: [{ id: 'p', text: 'It says so.' }], solution }, choice = (n: number): Draft => ({ kind: 'choice', prompt: 'Which one?', options: Array.from({ length: n }, (_, i) => ({ text: `Number ${i}`, correct: i === 0 })), fixed: true, solution });

describe('a half-typed answer', () => {
  it('is there after the page was loaded again: the numbers of a drill', async () => {
    (await load()).ask(numbers); type(0, '12.5'); await pause(20); type(1, '7'); await kept();
    (await load()).ask(numbers);
    expect(boxes().map((b) => b.value)).toEqual(['12.5', '7']);
  });
  it('is there when it is in words', async () => {
    (await load()).ask(spoken); type(0, 'It starts with net income'); await kept();
    (await load()).ask(spoken); expect(boxes()[0].value).toBe('It starts with net income');
  });
  it('is kept at once when the page goes away sooner than that', async () => {
    const p = await load(); p.ask(numbers); type(0, '3'); await pause(10);
    dispatchEvent(new Event('pagehide')); await pause(10);
    (await load()).ask(numbers); expect(boxes()[0].value).toBe('3');
  });
  it('belongs to its question, and is gone once that was answered', async () => {
    (await load()).ask(numbers); type(0, '1'); type(1, '2'); await kept();
    let p = await load(); p.ask(numbers, 'd:x/1:1@8'); expect(boxes().map((b) => b.value)).toEqual(['', '']);
    p = await load(); const got = p.ask(numbers); fireEvent.click(button(/^Check/)); await waitFor(() => expect(got).toHaveLength(1)); await kept();
    (await load()).ask(numbers); expect(boxes().map((b) => b.value)).toEqual(['', '']);
  });
  it('is left out when the question has changed since and it does not fit any more', async () => {
    (await load()).ask(choice(4)); fireEvent.click(boxes()[3]); await kept();
    (await load()).ask(choice(4)); expect((boxes()[3] as HTMLInputElement).checked).toBe(true);
    (await load()).ask(choice(3)); expect(boxes().some((b) => (b as HTMLInputElement).checked)).toBe(false); expect(boxes()).toHaveLength(3); expect(button(/^Check/).disabled).toBe(true);
  });
  it('does not push out the one that is open somewhere else in the app', async () => {
    let p = await load(); p.ask(numbers, 'deal-gifts-call-1'); type(0, '44'); await kept(); cleanup();
    p.ask(spoken, 'q:x@1'); type(0, 'Words'); await kept();
    p = await load(); p.ask(numbers, 'deal-gifts-call-1'); expect(boxes()[0].value).toBe('44');
    cleanup(); p.ask(spoken, 'q:x@1'); expect(boxes()[0].value).toBe('Words');
  });
});

describe('the question in the hall', () => {
  const asked = () => document.querySelector('.hall-ask')?.textContent, answered = (app: Awaited<ReturnType<typeof load>>['app'], n: number) => { for (const c of app.catalog().filter((x) => x.type === 'question').slice(0, n)) app.remember({ ex: { item: c.item, skills: [...c.skills], level: c.level }, verdict: { score: 0, right: false }, ms: 1000, where: 'session' }); };
  it('stays the same while there is something in its box, whatever was answered meanwhile', async () => {
    let p = await load(); answered(p.app, 1); p.hall(); await waitFor(() => expect(asked()).toBeTruthy());
    const first = asked();
    fireEvent.click(button(/^Answer$/)); await waitFor(() => expect(boxes().length).toBeGreaterThan(0));
    type(0, 'I would start with'); await kept();
    answered(p.app, 260); await p.app.store.flush();
    p = await load(); p.hall(); await waitFor(() => expect(asked()).toBeTruthy());
    expect(asked()).toBe(first); expect(boxes()[0].value).toBe('I would start with');
  });
});

describe('the formulas of a model', () => {
  const start = async () => {
    const { app } = await load(), { render } = await import('@testing-library/preact'), { useDesk } = await import('~/models/Desk'), { openWork, slugOf } = await import('~/models/state'), { showCell } = await import('~/models/work'), { models } = await import('~/content/models/acct/one-year');
    const lab = models[0], work = await openWork(lab), cells = work.run.steps!.flatMap((s) => s.cells);
    function Probe() { useDesk(work, () => {}, () => {}); return null; }
    return { app, work, cells, slug: slugOf(lab.id), draw: () => render(<Probe />), fill: (n: number) => showCell(work.book, work.key, cells[n]) };
  };
  it('are on this device half a second after the first, and in the account with the ones after it', async () => {
    const account = new Account(), p = await start(), inAccount = () => account.docs.has(`data/users/u1/lists/books/${p.slug}`);
    await p.app.store.join(account.device(), 'u1'); await pause(20);
    p.draw(); await pause(10); p.fill(0); await pause(300); p.fill(1); await pause(400);
    expect(inAccount()).toBe(false); expect(await disk.bigGet('u1', `books/${p.slug}`)).not.toBeNull(); // before anything had the chance to save on its way out
    const again = await start(); // the page was loaded again a moment after the first formula, with no time to save anything
    expect(again.cells.slice(0, 3).map((c) => again.work.book.value(c))).toEqual([again.work.key.value(again.cells[0]), again.work.key.value(again.cells[1]), null]);
    await pause(3200); expect(inAccount()).toBe(true);
  });
  it('go to the account at once when the page is put away', async () => {
    const account = new Account(), p = await start();
    await p.app.store.join(account.device(), 'u1'); await pause(20);
    p.draw(); await pause(10); p.fill(0); await pause(650);
    await p.app.store.flush(); await pause(10); // what the app does when the page goes out of sight
    expect(account.docs.has(`data/users/u1/lists/books/${p.slug}`)).toBe(true);
  });
});
