// @vitest-environment happy-dom
/** The Progress screens themselves, opened for every made-up person: what they say, that the numbers agree with each other, and that each press does what it says. */
import { cleanup, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { done, finish, me, mind, setCatalog, store, toys } from '~/core/app';
import { cap } from '~/core/fmt';
import { pack, type Attempt } from '~/core/mastery';
import { canPractice } from '~/core/planner';
import { isSkill, skill, topicOf } from '~/core/skills';
import { dayOf, setClock, shortDay } from '~/core/time';
import { ready, running, setRun } from '~/practice/run';
import { misses } from '~/progress/misses';
import { Missed } from '~/progress/Missed';
import { passing, verdict } from '~/progress/pass';
import { Progress } from '~/progress/Progress';
import { weeks } from '~/progress/record';
import { count, inTen } from '~/progress/say';
import { byTopic } from '~/progress/stand';
import { all, button, press, reads, sentences, speaks, words } from '../firms/page';
import { answer, AT, CATALOG, HAS, PEOPLE } from './made';

// The text checker looks its glossary up next to itself, and in a test with a page that place turns into http://localhost:3000/docs/terms.md.
vi.mock('node:fs', async (real) => { const fs = await real<typeof import('node:fs')>(); return { ...fs, readFileSync: (p: string | URL, how: 'utf8') => fs.readFileSync(typeof p !== 'string' && p.protocol === 'http:' ? `.${p.pathname}` : p, how) }; });
vi.mock('~/generated/catalog', () => ({ rows: [], lessonList: [{ id: 'acct.link', title: 'How the three statements link', blurb: 'One change, three places.', minutes: 6 }] }));

/** Puts a history where the app keeps it, the way it is kept. */
function live(xs: readonly Attempt[]): void {
  const docs: Record<string, Record<string, [number, unknown]>> = {};
  xs.forEach((a, i) => { const at = Math.floor(a.at), day = dayOf(at), name = `log-${day}`; (docs[name] ??= {})[`${at.toString(36)}.${i.toString(36)}`] = [at, pack({ ...a })]; });
  store.restore({ app: 'bullpen', docs });
}
const page = () => document.querySelector('.prog, .missed')!;
const part = (title: string) => all('.prog-part').find((p) => words(p.querySelector('h2')) === title) ?? null;
const open = (xs: readonly Attempt[], which: 'progress' | 'missed' = 'progress') => { live(xs); render(which === 'progress' ? <Progress /> : <Missed />); return mind(); };
const lines = () => running.get()?.lines ?? [], skillsOf = () => new Set(lines().map((l) => CATALOG.find((c) => c.item === l.item)!.skills[0]));

beforeEach(async () => { await store.startOver(); setClock(AT); setCatalog(CATALOG); setRun(null); me.set({ start: 'some', also: [], askSure: true, silent: false, minutes: 5 }); window.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {}; });
afterEach(() => { cleanup(); setClock(null); });

describe('Progress, for', () => {
  it.each(Object.entries(PEOPLE))('%s', async (name, xs) => {
    const m = open(xs), now = ready(), p = passing(now), top = words(document.querySelector('.prog-top h1'));
    reads(name); speaks(name); sentences(page());
    // The first two lines: an answer, or what is missing.
    if (now.known) {
      expect(top).toBe(verdict(p));
      expect(words(document.querySelector('.prog-now'))).toBe(`If the interview were today, you would get about ${Math.round(now.expect)} of 12 technical questions right, and most likely between ${now.low} and ${now.high}.`);
    } else expect(top).toMatch(xs.length < 20 ? /^(Answer 20 questions to find out|(\d+|[A-Z][a-z]+) more answers? to reach the first 20)\.$/ : /^Try a wider mix of questions\.$/);
    // Everything else is there when there is something to say, and says what is missing when there is not.
    expect(!!part('What moved it')).toBe(now.known);
    const raise = part('What would raise it most'), adds = now.gains.filter((g) => g.gain >= 0.05);
    if (raise) { const [, from, to] = /would take you from ([\d.]+) to about ([\d.]+) of 12\.$/.exec(words(raise.querySelector('header')))!; expect(+to).toBeGreaterThan(+from); expect(+to - now.expect).toBeCloseTo(adds.slice(0, 5).reduce((a, g) => a + g.gain, 0), 0); expect(all('.raise li', raise)).toHaveLength(Math.min(5, adds.length)); }
    else if (now.known) expect(adds.length, 'nothing left that anyone would notice').toBeLessThan(3);
    if (now.known) expect(words(document.querySelector('.prog-top .row'))).toMatch(adds.length ? /^Practice .+It would raise this the most\.$/ : /^Warm up, 5 min.*Nothing left would raise this much\./);
    expect([!!part('Where you stand'), !!part('How well you know what you know'), !!part('What you got wrong'), !!part('What you have done')]).toEqual(Array(4).fill(xs.length > 0));
    expect(!!part('What will be here')).toBe(!xs.length);
    if (!xs.length) return;
    const tried = new Set(xs.map((x) => topicOf(x.skills[0]))), { open: missed } = misses(m.attempts, CATALOG, m.at);
    expect(all('.stand-topic')).toHaveLength(tried.size);
    const stands = new Map(byTopic(m, HAS).map((t) => [t.topic.name, t]));
    for (const t of all('.stand-topic')) {
      const is = stands.get(words(t.querySelector('summary strong')))!, more = words(t.querySelector('.stand-more')), said = words(t.querySelector('.stand-n'));
      if (is.is) { expect(said).toBe(inTen(is.is.p)); expect(more).toMatch(/ in 10\. Last tried .+\.$|^Nearly all\. Last tried .+\.$/); } else { expect(said).toBe(''); expect(more).toBe(`${cap(count(is.need))} more ${is.need === 1 ? 'answer' : 'answers'} here and this will have a number.`); }
      expect(all('.stand-skill .stand-more', t).map((x) => (/ in 10\. Last tried .+\.$|^Nearly all\. Last tried .+\.$/.test(words(x)) ? 'tried' : words(x)))).toEqual(is.skills.map((s) => (s.is ? 'tried' : 'Not tried yet.')));
    }
    expect(words(part('What you got wrong'))).toContain(missed.length > 1 ? `questions you missed` : missed.length ? 'One question you missed' : xs.some((x) => !x.right) ? 'Nothing is left.' : 'Nothing yet.');
    expect(all('.miss')).toHaveLength(Math.min(4, missed.length));
    expect(words(part('What you have done'))).toContain(xs.length === 1 ? '1 question answered' : `${xs.length.toLocaleString('en-US')} questions answered`);
    const chart = part('What you have done')!.querySelector('.chart'), latest = weeks(m.attempts).slice(0, 8).reverse();
    expect(!!chart).toBe(weeks(m.attempts).length > 1);
    if (chart) { press(button(/^Show the numbers$/, chart)); expect(all('tbody tr', chart).map((r) => words(r).replace(/(\D)(\d+)$/, '$1$2'))).toEqual(latest.map((w) => `${shortDay(w.from)}${Math.max(1, Math.round(w.minutes)).toLocaleString('en-US')}`)); }
    const week = part('The last seven days'), recent = m.attempts.some((a) => a.at > AT - 5 * 86_400_000);
    expect(!!week).toBe(recent);
    if (week) { const says = all('.week p', week); expect(says.length).toBeGreaterThan(0); expect(says.length).toBeLessThanOrEqual(4); }
  });

  it('answers the question in the first two lines, before anything else on the page', () => {
    open(PEOPLE['a year']);
    expect(all('h1, h2, h3, p').slice(0, 3).map((x) => x.className || x.tagName)).toEqual(['prog-ask', 'H1', 'prog-now']);
    expect(words(all('p')[0])).toBe('Would you pass?');
  });
  it('does the same sums when it says what moved it', () => {
    for (const name of ['a day', 'a week', 'a year', 'only wrong'] as const) {
      open(PEOPLE[name]);
      const box = part('What moved it')!, said = /(Up|Down) ([\d.]+) .*, from ([\d.]+) to ([\d.]+) of 12/.exec(words(box.querySelector('header'))), rows = all('.moves li > b', box).map((b) => +words(b).replace('+', '').replace('\u2212', '-'));
      if (!said) { expect(words(box)).toMatch(/About the same|A few more answers/); cleanup(); continue; }
      const by = (said[1] === 'Up' ? 1 : -1) * +said[2];
      expect(+said[4] - +said[3], name).toBeCloseTo(by, 6);
      if (rows.length) expect(rows.reduce((a, b) => a + b, 0), `${name}: ${rows}`).toBeCloseTo(by, 6);
      expect(+said[4]).toBeCloseTo(ready().expect, 0.9);
      cleanup();
    }
  });
  it('ends its chart on the number at the top', async () => {
    open(PEOPLE['a year']);
    await waitFor(() => expect(document.querySelector('.over:not(.over-soon)')).toBeTruthy(), { timeout: 8000 });
    press(button(/^Show the numbers$/, document.querySelector('.over')!));
    const first = all('.over-table tbody tr')[0]; // the latest is on top
    expect(words(first)).toMatch(/^Today/);
    expect(+words(first.querySelector('td'))).toBeCloseTo(ready().expect, 0.9);
    expect(words(first)).toContain(`${ready().low} to ${ready().high}`);
    reads('the table'); speaks('the table');
  });
  it('is quick with ten thousand answers', () => {
    live(PEOPLE['a year']); mind(); // reading the history is shared with the rest of the app
    // The best of three, so that a busy computer does not count against it.
    expect(Math.min(...[1, 2, 3].map(() => { const t = performance.now(); render(<Progress />); const took = performance.now() - t; cleanup(); return took; }))).toBeLessThan(1500);
  });
});

describe('a press away', () => {
  it('starts with a first look for someone new', () => {
    open([]); press(button(/^Start with 5 minutes$/));
    expect(running.get()).toMatchObject({ look: true, back: 'progress', title: 'Where you stand' }); expect(lines().length).toBeGreaterThan(2); expect(location.hash).toBe('#session');
  });
  it('practices what would raise it most, and each skill in the list', () => {
    open(PEOPLE['a week']);
    const best = ready().gains[0].id;
    expect(words(button(/^Practice /))).toBe(`Practice ${skill(best).name.replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase())}`);
    press(button(/^Practice /)); expect([...skillsOf()]).toEqual([best]); expect(running.get()!.back).toBe('progress');
    const rows = all('.raise li'), raise = ready().gains.filter((g) => canPractice(mind(), g.id)); expect(rows).toHaveLength(5);
    rows.forEach((r, i) => { setRun(null); press(button(/^Practice /, r)); expect([...skillsOf()], words(r)).toEqual([raise[i].id]); });
    press(rows[0].querySelector('.raise-name')); expect(location.hash).toBe(`#skill-${best.replace('.', '-')}`);
  });
  it('offers the lesson only until it has been read', () => {
    const xs = PEOPLE['only wrong'].map((a, i) => (i < 40 ? { ...a, ...answer('d:acct.link/one:1', 0, false), at: a.at } : a));
    open(xs);
    const row = () => all('.raise li').find((l) => words(l).startsWith(skill('acct.link').name));
    expect(row(), 'the most asked skill in accounting, always wrong, is worth the most').toBeTruthy();
    expect(button(/^Lesson, 6 min, /, row()!)).toBeTruthy();
    cleanup(); finish('lesson', 'acct.link'); render(<Progress />); expect(button(/^Lesson/, row()!)).toBeUndefined();
  });
  it('asks the same one again with its old numbers, and another like it with new ones', () => {
    const m = open(PEOPLE['a week']), first = misses(m.attempts, CATALOG, m.at).open[0], row = all('.miss')[0];
    expect(words(row)).toContain(first.item.name);
    press(button(/^The same one again: /, row)); expect(lines()).toMatchObject([{ item: first.item.item, seed: first.seed }]); expect(running.get()!.back).toBe('progress');
    press(button(/^Another like it: /, row)); expect(lines()).toHaveLength(1); expect([lines()[0].item, lines()[0].seed]).not.toEqual([first.item.item, first.seed]); expect([...skillsOf()]).toEqual([first.item.skills[0]]);
  });
  it('goes over the ones they were sure of', () => {
    const xs = [...Array.from({ length: 12 }, (_, i) => answer('d:acct.bs/one:1', 9 - i / 10, i > 7, { sure: 2, seed: 100 + i })), answer('q:val.comps-01', 2, false, { sure: 2, seed: 5 }), answer('d:acct.cf/one:2', 1, false, { sure: 1, seed: 6 })];
    open(xs);
    const box = part('How well you know what you know')!;
    expect(words(box)).toContain('When you say you are sure, you are right 3 times in 10.');
    press(button(/^Go over the one you were sure of and missed$/, box)); expect(lines()).toMatchObject([{ item: 'q:val.comps-01', seed: 5 }]);
  });
  it('lets them turn the question of how sure they are back on', () => {
    me.set({ askSure: false }); open(PEOPLE['one answer'].map((a) => ({ ...a, sure: undefined })));
    press(button(/^Ask me each time$/)); expect(me.get().askSure).toBe(true);
  });
  it('starts a topic that has not been tried', () => {
    open(PEOPLE['only one topic']);
    const fresh = all('.stands-new button'); expect(fresh.length).toBeGreaterThan(5);
    press(fresh[0]); expect([...skillsOf()].every((id) => isSkill(id) && topicOf(id) !== 'acct')).toBe(true); expect(new Set([...skillsOf()].map(topicOf)).size).toBe(1);
  });
  it('ends on one suggestion that can be started', () => {
    open(PEOPLE['a year']); const b = button(/^Next: /, part('The last seven days')!); press(b);
    expect(skillsOf().size).toBe(1); expect(words(b).toLowerCase()).toBe(`next: ${skill([...skillsOf()][0]).name.toLowerCase()}`);
  });
  it('suggests a bit of everything until there is enough to go on', () => {
    open(PEOPLE['one answer']); press(button(/^Next: a warm-up, 5 min$/, part('The last seven days')!)); expect(running.get()).toMatchObject({ title: 'Warm-up', back: 'progress' }); expect(running.get()!.look).toBeFalsy(); expect(lines().length).toBeGreaterThan(2);
  });
  it('works for someone who has read a lesson and answered nothing', () => {
    me.set({ minutes: 20 }); done.put('lesson:acct.link', { kind: 'lesson', at: AT - 3_600_000, times: 1 }); open([]); reads('one lesson'); speaks('one lesson');
    expect(all('.week p').map(words)).toEqual(['In the last seven days you finished 1 lesson.', '20 answers, on three topics or more, and this page can say how an interview would go.']); expect(words(part('What you have done'))).toContain('1 lesson');
    press(button(/^Next: a warm-up, 5 min$/)); expect(running.get()).toMatchObject({ look: true, title: 'Where you stand' });
  });
  it('shows the newest glass first, and any other they pick', () => {
    const glass = (title: string, days: number) => ({ shape: 'plate' as const, title, line: 'Finished', tint: 0, seed: 1, from: 'deal', at: AT - days * 86_400_000 });
    toys.put('a', glass('Harbor Freightways', 9)); toys.put('b', glass('Superday', 1)); toys.put('c', glass('Three statements', 4));
    open([]); const names = () => all('.shelf-big li strong').map(words), pressed = () => all('.shelf-big [aria-pressed=true] strong').map(words);
    expect(names()).toEqual(['Superday', 'Three statements', 'Harbor Freightways']); expect(pressed()).toEqual(['Superday']);
    press(button(/^Harbor Freightways/)); expect(pressed()).toEqual(['Harbor Freightways']); speaks('the shelf');
  });
  it('keeps room for the chart while it is being worked out, and says when there is nothing to draw yet', async () => {
    open(PEOPLE['a year']); expect(document.querySelector('.over-soon')).toBeTruthy(); await waitFor(() => expect(document.querySelector('.over:not(.over-soon)')).toBeTruthy(), { timeout: 8000 }); expect(document.querySelector('.over-soon')).toBeNull();
    cleanup(); await store.startOver(); open(PEOPLE['a day']); expect(document.querySelector('.over-soon')).toBeNull(); expect(words(document.querySelector('.prog-wait'))).toBe('After your next day of practice, this will also show how the number moves.');
  });
});

describe('everything they got wrong, for', () => {
  it.each(Object.entries(PEOPLE))('%s', (name, xs) => {
    const m = open(xs, 'missed'), { open: missed, cleared } = misses(m.attempts, CATALOG, m.at);
    reads(name); speaks(name); sentences(page());
    expect(all('.miss')).toHaveLength(missed.length);
    expect(all('.missed-skill')).toHaveLength(new Set(missed.map((x) => x.item.skills[0])).size);
    expect(all('.missed-skill summary .soft').reduce((a, x) => a + +words(x), 0)).toBe(missed.length);
    if (!missed.length) { press(button(/^Find something to practice$/)); expect(location.hash).toBe('#practice'); return; }
    expect(words(page().querySelector('.lead'))).toMatch(new RegExp(`^(${missed.length.toLocaleString('en-US')} questions|1 question) you missed`));
    if (cleared > 1) expect(words(page())).toContain('that you missed have gone right since');
    if (missed.length < 2) return;
    press(button(/^Go over /)); expect(lines().map((l) => [l.item, l.seed])).toEqual(missed.slice(0, 10).map((x) => [x.item.item, x.seed])); expect(running.get()!.back).toBe('missed');
  });
  it('loses one the moment it goes right', async () => {
    const xs = [answer('d:acct.bs/one:2', 2, false), answer('d:acct.cf/one:2', 1, false)]; open(xs, 'missed');
    expect(all('.miss')).toHaveLength(2);
    live([answer('d:acct.bs/one:2', 0.5, true)]);
    await waitFor(() => expect(all('.miss')).toHaveLength(1)); expect(words(page())).toContain('One that you missed has gone right since.');
  });
});
