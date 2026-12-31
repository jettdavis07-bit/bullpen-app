/** Every written question. To run one topic or one skill, loading nothing else: ONLY=acct npx vitest run test/content/questions.test.ts, or ONLY=acct.da */
import { describe, expect, it } from 'vitest';
import { ask, type Question } from '~/core/exercise';
import { text } from '~/core/rich';
import { isSkill, topicOf, type SkillId } from '~/core/skills';
import { problems } from '../helpers/text';
import { taskProblems } from '../helpers/task';

const only = process.env.ONLY ?? '', [topicName, skillName] = only.split('.');
const files = Object.entries(import.meta.glob<{ questions?: Question[] }>('../../src/content/questions/*/*.ts')).filter(([p]) => !only || p.includes(`/questions/${topicName}/${skillName ? `${skillName}.ts` : ''}`));
const all = (await Promise.all(files.map(async ([path, load]) => ((await load()).questions ?? []).map((q) => ({ q, path }))))).flat();
const words = (s: string) => text(s).split(/\s+/).length;

it('has no two questions with the same id or the same words', () => {
  const ids = all.map((x) => x.q.id), asks = all.map((x) => text(x.q.ask).toLowerCase());
  expect(ids.filter((x, i) => ids.indexOf(x) !== i)).toEqual([]);
  expect(asks.filter((x, i) => asks.indexOf(x) !== i)).toEqual([]);
});

/**
 * "Where does the 8% come from?" In a practice interview a follow-up is asked aloud before our answer is shown, so a number with "the" or "that" in front of it has to be in the question,
 * or earlier in the same follow-up. This finds the plain cases. A thing nobody has mentioned ("The rigs are under contract") takes a reader. Fit questions are sorted out in src/interview/fair.ts.
 */
const outOfNowhere = (question: string, follow: string): string[] =>
  [...follow.matchAll(/\b(?:the|that|those|these|this|all|your|its|their) \$?(\d[\d,.]*\d|\d)(?!\d|-[KQ])/gi)].filter((m) => !question.includes(m[1]) && !follow.slice(0, m.index).includes(m[1])).map((m) => m[0]);
it('asks follow-ups that make sense before our answer is shown', () => {
  expect(outOfNowhere('What goes on its balance sheet that day?', 'Where does the 8% come from?')).toEqual(['the 8']); expect(outOfNowhere('What’s a sources and uses table?', 'Why do lenders care about that 43%?')).toEqual(['that 43']);
  expect(outOfNowhere('What’s a sources and uses table?', 'Say the owners put in 43%. Why do lenders care about that 43%?')).toEqual([]); expect(outOfNowhere('It costs $500m.', 'Then why not borrow all $500m?')).toEqual([]);
  expect(all.filter(({ q }) => topicOf(q.skills[0]) !== 'fit').flatMap(({ q }) => (q.follow ?? []).flatMap((f) => outOfNowhere(text(q.ask), text(f.ask)).map((x) => `${q.id}: “${f.ask}” speaks of “${x}”, and nobody has said it yet`)))).toEqual([]);
});

const groups = new Map<string, typeof all>();
for (const x of all) if (x.q.id.startsWith(only)) groups.set(x.path, [...(groups.get(x.path) ?? []), x]);
for (const [path, xs] of groups) describe(path.replace('../../src/content/questions/', ''), () => {
  it('reads well and holds together', () => {
    const bad: string[] = [];
    for (const { q } of xs) {
      const at = q.id;
      if (!/^[a-z]+\.[a-z]+-\d{2}$/.test(q.id) || !isSkill(q.id.split('-')[0]) || q.skills[0] !== q.id.split('-')[0]) bad.push(`${at}: id does not match its first skill`);
      if (!q.skills.every(isSkill)) bad.push(`${at}: unknown skill`);
      if (!path.includes(`/${topicOf(q.skills[0] as SkillId)}/`)) bad.push(`${at}: filed under the wrong topic`);
      for (const [k, v] of [['ask', q.ask], ['short', q.short], ['full', q.full], ['trap', q.trap]] as const) if (v !== undefined) bad.push(...problems(v, `${at} ${k}`));
      q.follow?.forEach((f, i) => bad.push(...problems(f.ask, `${at} follow ${i}`), ...problems(f.answer, `${at} follow ${i} answer`)));
      const s = words(q.short);
      if (s < 18 || s > 125) bad.push(`${at}: the spoken answer is ${s} words; aim for 40 to 95`);
      if (words(q.full) < 25) bad.push(`${at}: the full answer is too thin`);
      if (/\[\[/.test(q.short)) bad.push(`${at}: no glossary links in the spoken answer`);
      if (q.points.length < 2 || q.points.length > 6) bad.push(`${at}: ${q.points.length} points`);
      if (new Set(q.points.map((p) => p.id)).size !== q.points.length) bad.push(`${at}: repeated point ids`);
      if (q.options && (q.options.length < 3 || q.options.some((o) => !o.why))) bad.push(`${at}: options need three or more, each with a why`);
      if (q.options) { const len = q.options.map((o) => text(o.text).length), right = len[q.options.findIndex((o) => o.correct)], others = len.filter((_, i) => !q.options![i].correct); if (right > 1.9 * Math.max(...others)) bad.push(`${at}: the right option is much longer than the others, which gives it away`); }
      bad.push(...taskProblems(ask(q), at));
      if (q.options) bad.push(...taskProblems(ask(q, true), `${at} (quick)`));
    }
    expect([...new Set(bad)]).toEqual([]);
  });
});
