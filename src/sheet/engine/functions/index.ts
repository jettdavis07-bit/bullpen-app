/** Every function a formula can call. */
import { DATES } from './dates';
import type { Fn, FnGroup, FnInfo } from './define';
import { FINANCE } from './finance';
import { INFORMATION, LOGIC } from './logic';
import { LOOKUP } from './lookup';
import { MATH } from './math';
import { STATISTICS } from './statistics';
import { TEXT } from './text';

const GROUPS: [FnGroup, Fn[]][] = [
  ['Math', MATH], ['Statistics', STATISTICS], ['Logic', LOGIC], ['Lookup', LOOKUP], ['Text', TEXT], ['Dates', DATES], ['Finance', FINANCE], ['Information', INFORMATION],
];

const BY_NAME = new Map<string, Fn>(GROUPS.flatMap(([, fns]) => fns).map((f) => [f.name, f]));
export const findFn = (name: string): Fn | undefined => BY_NAME.get(name.toUpperCase());

/** What each function is for and what goes into it, for the hint that shows while someone types. In order of name. */
export const FUNCTIONS: readonly FnInfo[] = GROUPS.flatMap(([group, fns]) => fns.map(({ name, say, args, repeat }) => ({ name, group, say, args, repeat }))).sort((a, b) => (a.name < b.name ? -1 : 1));
