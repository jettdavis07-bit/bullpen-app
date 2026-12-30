import { describe, expect, it } from 'vitest';
import type { Question } from '~/core/exercise';
import { ALL_SKILLS } from '~/core/skills';
import { ABOUT, ANSWERS, HOUSE, NO_IDEA } from '~/interview/house';
import { FIRST, MANNER, PROBE, TOPIC_WORDS } from '~/interview/lines';
import { nothingSaid, countWords } from '~/interview/marks';
import { BEHAVE, FIXED, JUDGE, THEMES, themeOf, whyFirm } from '~/interview/own';
import { holes, PARTS, PITCHES } from '~/interview/stories';
import { KIND_WORDS } from '~/interview/script';
import { sum } from '~/core/num';
import { problems } from '../helpers/text';

/** Every string anywhere inside, with the path to it. */
const strings = (x: unknown, at = ''): [string, string][] => (typeof x === 'string' ? [[at, x]] : x instanceof RegExp || x == null ? [] : typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => strings(v, at ? `${at}.${k}` : k)) : []);
const own: Question[] = [FIXED.open, ...FIXED.why, FIXED.ask, ...Object.values(BEHAVE), ...JUDGE, whyFirm('Pinecrest Partners')];

describe('every written line', () => {
  it('reads well and has nothing broken in it', () => {
    const all = [...strings({ MANNER, FIRST, PROBE, NO_IDEA, TOPIC_WORDS, KIND_WORDS, PARTS, PITCHES, ABOUT }), ...ANSWERS.flatMap((a) => strings(a.says, a.topic)), ...own.flatMap((q) => strings({ ask: q.ask, short: q.short, trap: q.trap ?? 'x', points: q.points.map((p) => p.text), follow: q.follow }, q.id))];
    expect(all.length).toBeGreaterThan(500);
    expect(all.flatMap(([at, s]) => problems(s.replace(/\{(minutes|topic)\}/g, '10'), at))).toEqual([]);
  });
  it('is addressed to them as an adult: no cheering, no scolding', () => {
    for (const [at, s] of [...strings({ MANNER, PROBE, NO_IDEA }), ...ANSWERS.flatMap((a) => strings(a.says, a.topic))]) expect(s, at).not.toMatch(/\b(awesome|amazing|perfect|great job|good job|well done|stupid|lazy|pathetic|terrible|ridiculous|disappoint|waste)\b|!/i);
  });
  it('leaves room to follow a hint, and a nudge never sounds like an answer', () => { for (const m of Object.values(MANNER)) { expect(m.okay.length).toBeGreaterThanOrEqual(5); expect(m.hello.every((h) => h.includes('{minutes}'))).toBe(true); expect(nothingSaid(m.stillThere)).toBe(false); } });
});

describe('questions written for interviews', () => {
  it('has a real skill, points with one that is needed, and a different id each', () => {
    const skills = new Set<string>(ALL_SKILLS.map((s) => s.id));
    expect(new Set(own.map((q) => q.id)).size).toBe(own.length);
    for (const q of own) { expect(q.id, q.id).toMatch(/^i:[a-z]+\.[a-z]+\/[a-z-]+$/); for (const s of q.skills) expect(skills.has(s), `${q.id} ${s}`).toBe(true); expect(q.id.slice(2).startsWith(`${q.skills[0]}/`), q.id).toBe(true); expect(q.points.some((p) => p.must), q.id).toBe(true); expect(new Set(q.points.map((p) => p.id)).size, q.id).toBe(q.points.length); for (const p of q.points) expect(p.id).toMatch(/^[a-z]+$/); }
  });
  it('covers every kind of story once, and hears which one a question is after', () => {
    for (const t of THEMES) expect(themeOf(BEHAVE[t.id].ask), t.id).toBe(t.id);
    const heard: [string, string][] = [['Give me an example of a time you led a team.', 'leadership'], ['Describe a time you failed.', 'failure'], ['Tell me about a time you disagreed with your manager.', 'conflict'], ['How do you handle several deadlines at once?', 'pressure'], ['Tell me about a mistake you made at work.', 'mistake'], ['When have you had to persuade someone?', 'persuasion'], ['Tell me about a time you worked in a team.', 'teamwork'], ['Tell me about a time you went beyond what was asked.', 'initiative'], ['Tell me about a time you had to do the right thing.', 'ethics'], ['Tell me about a time you caught an error others missed.', 'detail']];
    for (const [ask, t] of heard) expect(themeOf(ask), ask).toBe(t);
    expect(themeOf('Tell me about a deal you have followed.')).toBeUndefined();
  });
  it('gives example stories that would pass the check people’s own stories get', () => {
    // The examples are one paragraph, so only what can be told from a whole story is checked: whose work it was, an ending with a fact in it, and a length someone could say.
    for (const t of THEMES) { const s = BEHAVE[t.id].short, n = countWords(s); expect(n, t.id).toBeGreaterThan(60); expect(n, t.id).toBeLessThan(110); expect(holes({ title: 'x', what: s, task: s, did: s, result: s, learned: s, themes: [], at: 0 }).filter((h) => /yourself|number or a fact/.test(h)), t.id).toEqual([]); }
  });
});

describe('the firm', () => {
  it('has facts that add up', () => {
    expect(sum(Object.values(HOUSE.titles))).toBe(HOUSE.bankers);
    for (const n of [HOUSE.people, HOUSE.bankers, HOUSE.started, ...Object.values(HOUSE.titles), HOUSE.cameBack.came, HOUSE.cameBack.offered, ...HOUSE.weekHours, ...HOUSE.dealSize]) expect(ABOUT, `${n}`).toContain(String(n));
    expect(HOUSE.cameBack.came).toBe(HOUSE.cameBack.summers * HOUSE.summerClass);
  });
  it('gets the same facts from everybody', () => {
    const all = [ABOUT, ...ANSWERS.flatMap((a) => Object.values(a.says))].join(' ');
    // Nobody may give another year, headcount or class size than the ones above.
    expect(all.match(/\b(19|20)\d\d\b/g)?.every((y) => ['1998', '1986', '2004', '2020'].includes(y))).toBe(true);
    expect([...all.matchAll(/(\d+) (?:of us|people on one floor)/g)].every((m) => ['46', '34'].includes(m[1]))).toBe(true);
    expect(all).toMatch(/nine of twelve|Nine of the last twelve|nine were asked back/);
  });
});
