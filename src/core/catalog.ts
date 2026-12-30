/** One line for every drill level and every question, so the planner can choose without loading any of them. */
import type { Level, TaskKind } from './exercise';
import type { SkillId } from './skills';

export interface CatalogItem {
  /** What the memory model calls it: "d:acct.link/depreciation:2" or "q:acct.link-07". */
  item: string;
  type: 'drill' | 'question';
  name: string;
  skills: readonly SkillId[];
  level: Level;
  seconds: number;
  kind: TaskKind;
  /** Questions: how often it is asked, 1 to 5. Drills take their skill's number. */
  asks: number;
  /** A question that can also be asked as multiple choice. */
  quick?: boolean;
}

/** Built by scripts/index.mjs. Short keys: it is a long list. */
export type Row = [item: string, name: string, skills: string, seconds: number, kind: TaskKind, asks: number, quick: 0 | 1, level: Level];

export function readCatalog(rows: readonly Row[]): CatalogItem[] {
  return rows.map(([item, name, skills, seconds, kind, asks, quick, level]) => ({ item, type: item[0] === 'd' ? 'drill' : 'question', name, skills: skills.split(',') as SkillId[], level, seconds, kind, asks, quick: !!quick }));
}
