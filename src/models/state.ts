/** Somebody's work on the models: the sheets themselves, and what finishing one counts for. The list and how they stand with it are in `shelf.ts`. */
import { award, finish, kit, remember, syncState } from '~/core/app';
import { plain } from '~/core/fmt';
import type { ModelRun, ModelTask } from '~/core/model';
import { hash, newSeed, Rng } from '~/core/rng';
import { now } from '~/core/time';
import { Book, type BookData } from '~/sheet/engine';
import { kept, PASS, slugOf, type Kept } from './shelf';

export * from './shelf';

const books = kit.drawer<BookData>('books');

/** One model on the table: what it should become, what is in it now, and how it got there. */
export interface Work { task: ModelTask; run: ModelRun; key: Book; book: Book; kept: Kept; /** The numbers or the layout have changed since it was started, so it begins again. */ renewed: boolean; /** What was done last, on another device, has not arrived here. */ behind: boolean; /** When what is kept of it was saved. */ stamp: number }
/** Has it been saved since by somebody else than this page: on another device, or in another tab? */
export const wentOn = (id: string, stamp: number): boolean => kept.time(id) !== stamp;

const made = (task: ModelTask, seed: number): ModelRun => task.make(new Rng(`${task.id}|${seed}`));
const printOf = (run: ModelRun): string => hash(JSON.stringify([run.key, run.start])).toString(36);
const fresh = (seed: number, print: string): Kept => ({ seed, print, at: now(), ms: 0, step: 0, hints: {}, missed: [], shown: [] });

const pause = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
/** How many times to look for a sheet that is on its way. The account gets a sheet a few seconds after the line about it. */
const LOOKS = 6;
async function sheetFor(id: string, k: Kept, wait: number): Promise<{ data: BookData | null; behind: boolean }> {
  for (let n = 1; ; n++) {
    const data = await books.get(slugOf(id)), at = data ? books.time(slugOf(id)) : 0, behind = at < (k.sheet ?? 0);
    if (!behind || n >= LOOKS || !['joining', 'saving', 'saved'].includes(syncState.get())) return { data: at >= (k.blank ?? 0) ? data : null, behind };
    await pause(wait);
  }
}
/** Opens a model where it was left, or a new one. */
export async function openWork(task: ModelTask, wait = 1000): Promise<Work> {
  const was = kept.one(task.id), stamp = kept.time(task.id), seed = was?.seed ?? newSeed(), run = made(task, seed), print = printOf(run), same = !!was && was.print === print;
  const { data: saved, behind } = same ? await sheetFor(task.id, was, wait) : { data: null, behind: false };
  let book: Book;
  try { book = new Book(saved ?? run.start); } catch { book = new Book(run.start); }
  return { task, run, key: new Book(run.key), book, kept: same ? was : fresh(seed, print), renewed: !!was && !same, behind, stamp };
}
/** The same model with other numbers. What was in it before is gone. */
export function startAgain(task: ModelTask): Work {
  void books.remove(slugOf(task.id));
  const seed = newSeed(), run = made(task, seed), k: Kept = { ...fresh(seed, printOf(run)), blank: books.time(slugOf(task.id)) + 1 };
  kept.put(task.id, k);
  return { task, run, key: new Book(run.key), book: new Book(run.start), kept: k, renewed: false, behind: false, stamp: kept.time(task.id) };
}

export function keep(id: string, k: Kept): void { kept.put(id, { ...k, at: now() }); }
/** On this device at once, and in the account after `wait` milliseconds. */
export const keepBook = (id: string, book: Book, wait = 0): Promise<void> => books.put(slugOf(id), book.toData(), wait);
export const sheetTime = (id: string): number => books.time(slugOf(id));

/** Closes a model with its score. It counts as practice for each of its skills, and a test passed goes on the shelf. */
export function close(task: ModelTask, k: Kept, score: number, ms: number): Kept {
  const over: Kept = { ...k, score, ms, doneAt: now(), at: now() };
  kept.put(task.id, over);
  finish('sheet', task.id, { score, ms });
  const hints = Object.values(k.hints).reduce((a, b) => a + b, 0) + k.shown.length;
  for (const s of task.skills) remember({ ex: { item: `m:${task.id}`, skills: [s], level: task.level }, seed: k.seed, verdict: { score, right: score >= PASS }, ms: ms / task.skills.length, hints: Math.min(hints, 3), where: 'sheet' });
  if (task.kind === 'test' && score >= PASS) award(`sheet:${task.id}`, { shape: 'block', title: task.title, line: `${plain(score * 100, 0)} points in ${plain(Math.max(1, ms / 60_000), 0)} minutes`, note: 'Modeling test', tint: hash(task.id) % 4, seed: k.seed, from: slugOf(task.id) });
  return over;
}
