/** Somebody's work on the models: the sheets themselves, and what finishing one counts for. The list and how they stand with it are in `shelf.ts`. */
import { award, finish, kit, remember, store } from '~/core/app';
import { plain } from '~/core/fmt';
import type { ModelRun, ModelTask } from '~/core/model';
import { hash, newSeed, Rng } from '~/core/rng';
import { now } from '~/core/time';
import { Book, originalLabelWidths, type BookData } from '~/sheet/engine';
import { kept, PASS, slugOf, type Kept } from './shelf';

export * from './shelf';

const books = kit.drawer<BookData>('books');

/** One model on the table: what it should become, what is in it now, and how it got there. */
export interface Work { revision?: ReturnType<typeof store.watchCell>; task: ModelTask; run: ModelRun; key: Book; book: Book; kept: Kept; /** The numbers or the layout have changed since it was started, so it begins again. */ renewed: boolean }

const made = (task: ModelTask, seed: number): ModelRun => task.make(new Rng(`${task.id}|${seed}`));
const printOf = (run: ModelRun): string => hash(JSON.stringify([run.key, run.start])).toString(36);
// Only accept an exact match to one of the two shipped layouts, including
// every formula, number, locked range and sheet in both the key and the start.
const originalPrint = ({ key, start }: ModelRun): string =>
  hash(JSON.stringify([originalLabelWidths(key, key), originalLabelWidths(start, key)])).toString(36);
/** The store’s own clock, because `from` is compared with its times. `books.time` is for a sheet that was saved while the clock of the computer was ahead. */
const fresh = (id: string, seed: number, print: string): Kept => ({ seed, print, from: Math.max(store.tick(), books.time(slugOf(id)) + 1), at: now(), ms: 0, step: 0, hints: {}, missed: [], shown: [] });

/** Opens a model where it was left, or a new one. */
export async function openWork(task: ModelTask): Promise<Work> {
  const revision = store.watchCell('models', task.id);
  const was = kept.one(task.id), seed = was?.seed ?? newSeed(), run = made(task, seed), print = printOf(run);
  const same = !!was && (was.print === print || was.print === originalPrint(run));
  const saved = same ? await books.get(slugOf(task.id), was.from) : null;
  const book = new Book(saved ?? run.start);
  return { revision, task, run, key: new Book(run.key), book, kept: same ? was : fresh(task.id, seed, print), renewed: !!was && !same };
}
/** The same model with other numbers. What was in it before is gone. */
export function startAgain(task: ModelTask): Work {
  const seed = newSeed(), run = made(task, seed);
  void books.remove(slugOf(task.id));
  const k = fresh(task.id, seed, printOf(run));
  kept.put(task.id, k);
  return { revision: store.watchCell('models', task.id), task, run, key: new Book(run.key), book: new Book(run.start), kept: k, renewed: false };
}

export function keep(id: string, k: Kept): void { kept.put(id, { ...k, at: now() }); }
export const keepBook = (id: string, book: Book): Promise<void> => books.put(slugOf(id), book.toData());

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
