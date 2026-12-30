/** Somebody's work on the models: which ones they have opened, how far they are with each, the sheets themselves, and what finishing one counts for. */
import { award, done, finish, kit, remember } from '~/core/app';
import { plain } from '~/core/fmt';
import type { ModelKind, ModelRun, ModelTask } from '~/core/model';
import { hash, newSeed, Rng } from '~/core/rng';
import { skill, topicOf, TOPICS } from '~/core/skills';
import { now } from '~/core/time';
import { modelList } from '~/generated/catalog';
import { Book, type BookData } from '~/sheet/engine';

export type Listed = (typeof modelList)[number];

/** What is kept of one model besides the sheet. */
export interface Kept {
  /** Chooses its numbers. */
  seed: number;
  /** A mark of the finished model it was made from. When that has changed since, the work no longer fits it. */
  print: string;
  /** Last touched. */
  at: number;
  ms: number;
  /** A lab: the step they are on. As many as there are steps when it is finished. */
  step: number;
  /** Hints opened, by the number of the step or of the mistake. */
  hints: Record<string, number>;
  /** Cells that were wrong when they were checked: "Model!D25". */
  missed: string[];
  /** Cells that were filled in for them. For a fix, the numbers of the mistakes. */
  shown: string[];
  /** The note has been read, or the clock has started. */
  begun?: boolean;
  /** A test: its clock is hidden, or stopped. */
  quiet?: boolean;
  paused?: boolean;
  score?: number;
  doneAt?: number;
}
export const kept = kit.shelf<Kept>('models');
const books = kit.drawer<BookData>('books');

/** "dcf.five-years" in the address bar is "dcf-five-years". */
export const slugOf = (id: string): string => id.replace('.', '-');
export const listed = (slug: string): Listed | undefined => modelList.find((m) => slugOf(m.id) === slug);
export const KINDS: Record<ModelKind, { name: string; about: string }> = {
  lab: { name: 'Step by step', about: 'The yellow cells are yours. Each step says what to do and why, and checks your work.' },
  test: { name: 'Against the clock', about: 'What some firms hand you at a superday: a sheet, a page of assumptions, and a time limit. Everything is marked when you hand it in.' },
  fix: { name: 'Somebody else’s mistakes', about: 'A finished model with things wrong in it. Find them and put them right, which is a good part of an analyst’s first year.' },
};

/** One model on the table: what it should become, what is in it now, and how it got there. */
export interface Work { task: ModelTask; run: ModelRun; key: Book; book: Book; kept: Kept; /** The numbers or the layout have changed since it was started, so it begins again. */ renewed: boolean }

const made = (task: ModelTask, seed: number): ModelRun => task.make(new Rng(`${task.id}|${seed}`));
const printOf = (run: ModelRun): string => hash(JSON.stringify([run.key, run.start])).toString(36);
const fresh = (seed: number, print: string): Kept => ({ seed, print, at: now(), ms: 0, step: 0, hints: {}, missed: [], shown: [] });

/** Opens a model where it was left, or a new one. */
export async function openWork(task: ModelTask): Promise<Work> {
  const was = kept.one(task.id), seed = was?.seed ?? newSeed(), run = made(task, seed), print = printOf(run), same = !!was && was.print === print;
  const saved = same ? await books.get(slugOf(task.id)).catch(() => null) : null;
  let book: Book;
  try { book = new Book(saved ?? run.start); } catch { book = new Book(run.start); }
  return { task, run, key: new Book(run.key), book, kept: same ? was : fresh(seed, print), renewed: !!was && !same };
}
/** The same model with other numbers. What was in it before is gone. */
export function startAgain(task: ModelTask): Work {
  const seed = newSeed(), run = made(task, seed), k = fresh(seed, printOf(run));
  kept.put(task.id, k);
  void books.remove(slugOf(task.id));
  return { task, run, key: new Book(run.key), book: new Book(run.start), kept: k, renewed: false };
}

export function keep(id: string, k: Kept): void { kept.put(id, { ...k, at: now() }); }
export const keepBook = (id: string, book: Book): Promise<void> => books.put(slugOf(id), book.toData());

/** At this score a test has been passed. */
export const PASS = 0.8;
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

// ------------------------------------------------------------------------------------------------ which one next

export interface Standing { state: 'new' | 'started' | 'done'; /** 0 to 1: how much of a lab is behind them. */ part: number; best?: number }
export function standing(m: Listed): Standing {
  const k = kept.one(m.id), d = done.one(`sheet:${m.id}`);
  if (k && !k.doneAt && (k.begun || k.step > 0)) return { state: 'started', part: m.kind === 'lab' ? Math.min(0.9, k.step / 5) : 0.5, best: d?.best };
  return d ? { state: 'done', part: 1, best: d.best } : { state: 'new', part: 0 };
}
const topicPlace = (m: Listed): number => TOPICS.findIndex((t) => t.id === topicOf(m.skills[0]));
/** Labs first within a topic, easier before harder. */
export const inOrder = (list: readonly Listed[]): Listed[] => [...list].sort((a, b) => topicPlace(a) - topicPlace(b) || a.level - b.level || a.minutes - b.minutes);

/**
 * The one to do next: whatever is open, else the easiest lab about something interviewers ask a lot. A test or a fix comes up
 * once a lab on the same topic is done, because then there is something to test.
 */
export function nextModel(list: readonly Listed[], after?: string): Listed | null {
  const open = list.filter((m) => m.id !== after && standing(m).state === 'started').sort((a, b) => (kept.one(b.id)?.at ?? 0) - (kept.one(a.id)?.at ?? 0));
  if (open[0]) return open[0];
  const labs = new Set(list.filter((m) => m.kind === 'lab' && standing(m).state === 'done').map((m) => topicOf(m.skills[0]))), here = after ? topicOf(after as Listed['skills'][0]) : null;
  const cost = (m: Listed): number => m.level * 2 - skill(m.skills[0]).asks * 0.4 + topicPlace(m) * 0.15 + (m.kind === 'lab' ? 0 : labs.has(topicOf(m.skills[0])) ? 0.5 : 6) - (here === topicOf(m.skills[0]) ? 1 : 0);
  return list.filter((m) => m.id !== after && standing(m).state === 'new').sort((a, b) => cost(a) - cost(b))[0] ?? null;
}
