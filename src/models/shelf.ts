/** The list of models and how somebody stands with each. Without the spreadsheet itself, so that any page can show it. */
import { done, kit } from '~/core/app';
import type { ModelKind } from '~/core/model';
import { skill, topicOf, TOPICS, type SkillId } from '~/core/skills';
import { modelList } from '~/generated/catalog';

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
  /** The time of the sheet that belongs to this. One that is older is not the newest yet: that one is still on its way from another device. */
  sheet?: number;
  /** It was started again then. A sheet from before that had other numbers in it. */
  blank?: number;
  score?: number;
  doneAt?: number;
}
export const kept = kit.shelf<Kept>('models');
/** "dcf.five-years" in the address bar is "dcf-five-years". */
export const slugOf = (id: string): string => id.replace('.', '-');
export const listed = (slug: string): Listed | undefined => modelList.find((m) => slugOf(m.id) === slug);
export const KINDS: Record<ModelKind, { name: string; about: string }> = {
  lab: { name: 'Step by step', about: 'The yellow cells are yours. Each step says what to do and why, and checks your work.' },
  test: { name: 'Against the clock', about: 'What some firms hand you at a superday: a sheet, a page of assumptions, and a time limit. Everything is marked when you hand it in.' },
  fix: { name: 'Somebody else’s mistakes', about: 'A finished model with things wrong in it. Find them and put them right, which is a good part of an analyst’s first year.' },
};

/** At this score a test has been passed. */
export const PASS = 0.8;
/** The models on one skill, those that are mostly about it first. */
export const modelsOn = (id: SkillId): Listed[] => inOrder(modelList.filter((m) => m.skills.includes(id))).sort((a, b) => Number(b.skills[0] === id) - Number(a.skills[0] === id) || Number(b.kind === 'lab') - Number(a.kind === 'lab'));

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
