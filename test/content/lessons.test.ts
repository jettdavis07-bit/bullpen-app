/** Every lesson. To run one topic or one lesson: ONLY=acct npx vitest run test/content/lessons.test.ts, or ONLY=acct.da,ev. The checks are in test/learn/lesson-check.ts. */
import { describe, expect, it } from 'vitest';
import type { Lesson } from '~/core/lesson';
import { text } from '~/core/rich';
import { lessonProblems } from '../learn/lesson-check';

const only = (process.env.ONLY ?? '').split(',').filter(Boolean).map((x) => { const [topic, skill] = x.split('.'); return `/lessons/${topic}/${skill ? `${skill}.ts` : ''}`; });
const files = Object.entries(import.meta.glob<{ lesson?: Lesson }>('../../src/content/lessons/*/*.ts')).filter(([p]) => !/\/_[^/]+$/.test(p) && (!only.length || only.some((x) => p.includes(x))));
const all = await Promise.all(files.map(async ([path, load]) => ({ path, name: path.split('/lessons/')[1], lesson: (await load()).lesson })));

describe('lessons', () => {
  for (const { path, name, lesson } of all) it(name, () => {
    expect(lesson, 'the file has no export called lesson').toBeDefined();
    expect(lessonProblems(lesson!, path)).toEqual([]);
  });
  it('have their own titles and their own lines to keep', () => {
    const twice = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i), got = all.flatMap((x) => (x.lesson ? [x.lesson] : []));
    expect(twice(got.map((l) => text(l.title).toLowerCase()))).toEqual([]);
    expect(twice(got.flatMap((l) => l.steps).flatMap((s) => (s.type === 'keep' ? [text(s.text).toLowerCase()] : [])))).toEqual([]);
  });
});
