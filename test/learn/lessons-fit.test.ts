/** What the lessons about yourself say, counted by hand and compared with what the page shows. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Draft } from '~/core/exercise';
import { fmt, type Unit } from '~/core/fmt';
import type { Lesson, Play } from '~/core/lesson';
import { text } from '~/core/rich';
import { Rng } from '~/core/rng';
import { themeName } from '~/interview/own';
import { PARTS, PITCHES, secondsFor } from '~/interview/stories';
import { countOf, secondsOf } from '~/content/lessons/fit/_kit';
import { lesson as asking } from '~/content/lessons/fit/ask';
import { lesson as behav } from '~/content/lessons/fit/behav';
import { lesson as curve } from '~/content/lessons/fit/curve';
import { lesson as deals } from '~/content/lessons/fit/deals';
import { lesson as markets } from '~/content/lessons/fit/markets';
import { lesson as story } from '~/content/lessons/fit/story';
import { lesson as why } from '~/content/lessons/fit/why';

type Dials = Record<string, number>;
type Of<K extends Draft['kind']> = Extract<Draft, { kind: K }>;
const ALL: readonly Lesson[] = [story, why, behav, deals, asking, markets, curve];

const play = (l: Lesson): Play => { const s = l.steps.find((x) => x.type === 'play'); if (s?.type !== 'play') throw new Error(`${l.id} has nothing to move`); return s.play; };
const stops = (p: Play): number[] => { const d = p.dials[0]; return Array.from({ length: Math.round((d.max - d.min) / d.step) + 1 }, (_, i) => d.min + i * d.step); };
const at = (p: Play, x: number) => { const r = p.work({ [p.dials[0].id]: x }); return { out: r.out.map((o) => o.value), say: r.say ?? '' }; };
const meets = (p: Play): number[] => stops(p).filter((x) => p.goal!.done({ [p.dials[0].id]: x } as Dials));
const tries = (l: Lesson, seed = 1): Draft[] => l.steps.flatMap((s) => (s.type === 'try' ? [typeof s.task === 'function' ? s.task(new Rng(seed)) : s.task] : []));
/** The only question of its kind in a lesson, or the one with this number. */
function the<K extends Draft['kind']>(l: Lesson, kind: K, n = 0, seed = 1): Of<K> {
  const found = tries(l, seed).filter((t): t is Of<K> => t.kind === kind)[n];
  if (!found) throw new Error(`${l.id} has no ${kind} number ${n}`);
  return found;
}
/** What the pages of a lesson say outside its questions. */
const pages = (l: Lesson): string => l.steps.flatMap((s) => (s.type === 'text' || s.type === 'keep' ? [s.text] : s.type === 'scene' ? s.lines.map((x) => x.text) : [])).map((x) => text(x)).join('\n');
/** What somebody says in the answer: the longest piece between two outer quotes. */
const said = (answer: string): string => { const a = answer.indexOf('“'), b = answer.lastIndexOf('”'); return answer.slice(a + 1, b); };
/** My own count, with the marks left out. A figure is one word. */
const words = (s: string): number => (s.match(/[A-Za-z0-9$%’'.,-]*[A-Za-z0-9][A-Za-z0-9$%’'.,-]*/g) ?? []).length;
const amounts = (s: string): string[] => s.match(/\$[\d,]+(?:\.\d+)?m?/g) ?? [];
const money = (x: number, unit: Unit): string => fmt(x, unit, { trim: true });

describe('what all seven have in common', () => {
  it('counts a minute of talking the way the Stories page does', () => {
    for (let n = 0; n <= 300; n++) expect(secondsOf(n)).toBe(secondsFor(n));
    expect(countOf(' One  small thing. ')).toBe(3);
  });
  it('gives example answers that fit into the time a person gets for theirs', () => {
    for (const l of ALL) { const r = the(l, 'recall'), n = words(said(text(r.solution.answer))); expect(n, l.id).toBeGreaterThan(20); expect(secondsFor(n), `${l.id}: ${n} words in ${r.talk} seconds`).toBeLessThanOrEqual(1.1 * r.talk!); }
  });
  it('ends on one small thing to do, and calls the places in the app what the app calls them', () => {
    const last = (l: Lesson): string => { const s = l.steps.at(-2)!; return s.type === 'text' ? text(s.text) : ''; };
    for (const l of ALL) expect(last(l), l.id).toMatch(/^One small thing to (do|write down)\. /);
    expect(last(story)).toContain(`“${PITCHES.story.name}”`);
    expect(PITCHES.story.parts).toHaveLength(4);
    expect(PITCHES.story.parts[3].name).toBe('Why you are in this room'); // "the last one: why you are in the room"
    expect(last(why)).toContain(`“${PITCHES.why.name}”`);
    expect(PITCHES.why.parts[0].hint).toMatch(/first time a deal, a price or a company made you curious/); // the lesson asks the same
    expect(last(behav)).toContain(`“${PARTS[3].name}”`);
    expect(last(curve)).toContain(`“${themeName('mistake')}”`);
    expect(last(curve)).toContain(`the last box, “${PARTS.at(-1)!.name}”`);
    // Names of pages and buttons, as the screens have them.
    const NAMED: [Lesson, string, string][] = [[story, 'Your stories', 'src/interview/Interviews.tsx'], [story, 'Answers to a camera', 'src/interview/Interviews.tsx'], [behav, 'Write a story', 'src/interview/StoriesScreen.tsx'], [curve, 'Write a story', 'src/interview/StoriesScreen.tsx'], [asking, 'Ask them', 'src/firms/Prep.tsx']];
    for (const [l, name, file] of NAMED) { expect(last(l), l.id).toContain(name); expect(readFileSync(file, 'utf8'), `${name} in ${file}`).toContain(name); }
  });
});

describe('story: Colton has two minutes and one reason', () => {
  // Counted by hand, one part after the other. 288 words at 150 a minute are 115 seconds.
  const WORDS = [37, 31, 44, 23, 35, 8, 44, 35, 31], p = play(story);
  const heard = (x: number): string => at(p, x).say.replace(/^His 90 seconds are over\. /, '');
  it('talks for 288 words, and gets to the reason after 257 of them', () => {
    const parts = [...new Set(stops(p).map(heard))].filter((s) => s.startsWith('“'));
    expect(parts.map((s) => words(s))).toEqual(WORDS);
    expect(WORDS.reduce((a, b) => a + b)).toBe(288);
    // 257 / 288 * 115 = 102.6, so the first stop with the reason in it is 105, and at 115 he is done.
    expect(meets(p)).toEqual([105, 110]);
    expect(heard(105)).toMatch(/That’s why I’m here/);
    expect(heard(100)).not.toMatch(/why I’m here/);
    expect(heard(115)).toBe('He has finished.');
    expect(p.goal!.after).toContain('about 1:45');
  });
  it('is in the middle of his clubs when the time is up', () => {
    // 90 / 115 * 288 = 225.4. The parts before the clubs have 222 words, and the clubs have 35.
    expect(at(p, 90).say).toMatch(/^His 90 seconds are over\. “I’m also in the investment club, the outdoors club/);
    expect(at(p, 85).say).not.toMatch(/are over/);
    expect(text(p.goal!.after!)).toContain('still naming clubs');
    for (const x of stops(p)) expect(at(p, x).out).toEqual([Math.min(288, Math.round((x * 288) / 115)), Math.max(0, 90 - x)]);
  });
  it('keeps four parts, 51 seconds', () => {
    const sort = the(story, 'sort'), keep = sort.cards.filter((c) => c.bin === 'keep');
    expect(sort.cards).toHaveLength(8);
    expect(keep.map((c) => c.text)).toEqual(['The grain scale, where farmers had to sell or wait', 'A sophomore who studies finance', 'The sheet with five years of prices']);
    // 8 + 44 + 44 + 31 = 127 words
    expect(sort.solution.answer).toContain('they take 51 seconds');
    const table = sort.solution.steps[0].show!;
    expect(table.type === 'table' && table.rows.map((r) => r[1])).toEqual([3, 18, 18, 12]);
    expect(3 + 18 + 18 + 12).toBe(51);
    expect(keep[1].why).toContain('three seconds');
    expect(pages(story)).toContain('That took 51 seconds. He had ninety.');
    const short = said(text(the(story, 'recall').solution.answer));
    expect(words(short)).toBe(127);
    expect(short).toMatch(/^I’m a sophomore now.*grain elevator.*five years of prices.*That’s why I’m here\.$/s);
  });
});

describe('why: whose line is it, and what is on the website', () => {
  const REPAIR = /repair$/, FOOD = ['Tortilla bakery', 'Sausage maker', 'Pecan sheller', 'Cheese maker', 'Hot sauce maker'], HEALTH = ['Dental lab', 'Home nursing', 'Hearing aid shops', 'Eye clinics', 'Physical therapy'];
  const lineOf = (x: string): string => (REPAIR.test(x) ? 'repair companies' : FOOD.includes(x) ? 'food companies' : HEALTH.includes(x) ? 'health companies' : 'another');
  it('asks for what somebody can count in the table, forty times', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const q = the(why, 'number', 0, seed), table = q.show![0];
      if (table.type !== 'table') throw new Error('no table');
      const rows = table.rows.map(([a, b]) => [String(a), String(b)]), line = /How many were (.+)\?/.exec(q.fields[0].label)![1];
      const ofLine = rows.filter(([a]) => lineOf(a) === line), family = rows.filter(([, b]) => b === 'Family'), both = ofLine.filter(([, b]) => b === 'Family').length;
      seen.add(`${line} ${ofLine.length}`);
      expect(rows).toHaveLength(8);
      expect(new Set(rows.map(([a]) => a)).size).toBe(8);
      expect(['repair companies', 'food companies', 'health companies'].filter((l) => l !== line).some((l) => rows.some(([a]) => lineOf(a) === l))).toBe(false); // the others belong to no line
      expect(q.fields.map((f) => f.answer)).toEqual([ofLine.length, family.length]);
      expect(family).toHaveLength(6);
      expect(both, 'families in the line, against clients who are no family').not.toBe(2); // else the note could name the wrong mistake
      for (const f of q.fields) for (const t of f.traps ?? []) { expect(t.value).not.toBe(f.answer); expect([both, 2]).toContain(t.value); }
      const steps = text(q.solution.steps[0].say);
      expect(steps).toContain(`“${{ 4: 'Four', 5: 'Five' }[ofLine.length]} of your last eight deals were ${line}, and in six of the eight you worked for a family.”`);
    }
    expect(seen.size).toBe(6);
  });
  it('says the same six in the answer at the end', () => {
    expect(said(text(the(why, 'recall').solution.answer))).toContain('six of your last eight clients were families');
  });
  it('gives each student a line, and nobody the first one', () => {
    const first = the(why, 'choice'), pairs = the(why, 'match').pairs;
    expect(first.options.find((o) => o.correct)!.text).toBe('I cannot tell');
    expect(pairs.map((p) => String(p.right).split(',')[0])).toEqual(['Yesenia', 'Minh', 'Colton', 'Joelle']);
  });
});

describe('behav: what Minh did, and what three people did', () => {
  const p = play(behav);
  // Counted by hand: what was going on, the problem, what he did (twice), how it ended, what he would do now.
  const WORDS = [20, 15, 30, 25, 10, 15];
  it('runs 46 seconds, and about half of it is what he did', () => {
    const order = the(behav, 'order'), whole = said(text(the(behav, 'recall').solution.answer)), begins = order.items.map((x) => whole.indexOf(text(x).slice(0, 24)));
    expect(begins[0]).toBe(0);
    expect(begins.map((b, i) => words(whole.slice(b, begins[i + 1])))).toEqual(WORDS); // the six parts of the whole answer, in the order he puts them
    expect(WORDS.reduce((a, b) => a + b)).toBe(115);
    const [first] = order.solution.steps, table = first.show!;
    expect(text(first.say)).toContain('it takes 46 seconds, and about half of that is what he did');
    expect((30 + 25) / 115).toBeCloseTo(0.478, 3);
    expect(table.type === 'table' && table.rows.map((r) => r[1])).toEqual([8, 6, 12, 10, 4, 6]);
    expect(8 + 6 + 12 + 10 + 4 + 6).toBe(46); // somebody will add them up
    expect(words(said(text(the(behav, 'recall').solution.answer)))).toBe(115);
  });
  it('lets three sentences say I, and no more', () => {
    expect(stops(p).map((x) => at(p, x).out)).toEqual([[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2]]);
    expect(meets(p)).toEqual([3]);
    expect(at(p, 0).say).toMatch(/^“We saw that the same three brands/);
    for (const x of [1, 2, 3, 4, 5]) expect(at(p, x).say).toMatch(/^“I /);
    expect(at(p, 4).say).toMatch(/cold shelves.*That was Rosa/);
    expect(at(p, 5).say).toMatch(/\$600 a month to under \$100.*It took three people/);
  });
  it('tells the same story every time: $600, under $100, Rosa on the cold shelves', () => {
    const second = said(text(the(behav, 'recall').solution.answer));
    for (const s of [pages(behav), second]) { expect(s).toMatch(/\$600/); expect(s).toMatch(/(under|less than) \$100/); expect(s).toMatch(/Rosa.*(did|cold shelves)/s); expect(s).toMatch(/within 90 days/); expect(s).toMatch(/three brands/); }
  });
});

describe('deals: one press release and six questions', () => {
  const quick = the(deals, 'rapid');
  it('answers what Renata asks from the notes', () => {
    // 120 / 12, 120 / (12 + 4), 8 * 12, 120 - 96, 24 / 8, (96 + 120) / (48 + 12)
    expect(quick.items.map((x) => x.answer)).toEqual([10, 7.5, 96, 24, 3, 3.6]);
    expect(quick.items.map((x) => x.unit)).toEqual(['x', 'x', 'usdm', 'usdm', 'usdm', 'x']);
    const notes = quick.show![0];
    expect(notes.type === 'facts' && notes.items.map((f) => f.value)).toEqual([120, 12, 4, 8, 48, 96]);
  });
  const release = ((b) => (b.type === 'text' ? text(b.text) : ''))(the(deals, 'sort').show![0]);
  it('has the same numbers in the release, the notes and the answer', () => {
    for (const x of ['pay $120m in cash, all of it borrowed', 'EBITDA of $12m', 'save $4m a year']) expect(release).toContain(x);
    const answer = said(text(the(deals, 'recall').solution.answer));
    expect(answer).toMatch(/pays \$120m, or 10 times EBITDA.*about 8, so it has to save \$3m a year.*expects \$4m.*from 2 times EBITDA to 3\.6/s);
  });
  it('sorts by where each thing comes from', () => {
    const sort = the(deals, 'sort'), bins = Object.fromEntries(sort.cards.map((c) => [text(c.text), c.bin]));
    expect(bins).toEqual({ 'The buyer borrows the whole price.': 'says', 'It pays 10 times EBITDA.': 'work', 'With all the savings, it pays 7.5 times.': 'work', 'The savings will come on time.': 'guess', 'The family sold because nobody wanted to take over.': 'guess', 'The founder is staying for now.': 'says' });
    expect(release.split(/(?<=\.) /)[2]).toContain('all of it borrowed'); // "it is in the third sentence"
    expect(text(sort.cards[0].why!)).toContain('third sentence');
  });
  it('is right about half of the savings, and about the private company', () => {
    expect(8 * 1.5).toBeLessThan(24);
    expect(text(the(deals, 'choice', 1).options.find((o) => /Nothing would/.test(text(o.text)))!.why!)).toContain('If only $1.5m of them come, they overpaid');
    // $75m of sales at 12% to 15% is $9m to $11.25m, and $90m over that is 10 to 8 times.
    expect(90 / (0.12 * 75)).toBeCloseTo(10, 9);
    expect(90 / (0.15 * 75)).toBeCloseTo(8, 9);
    expect(text(the(deals, 'recall').follow![0].answer)).toMatch(/\$90m.*\$75m.*12% to 15%.*8 to 10 times/);
  });
});

describe('ask: what happened in the other eight months', () => {
  it('asks about 8 months and 15 compressors', () => {
    const [first, second] = [the(asking, 'choice'), the(asking, 'choice', 1)], right = (d: Of<'choice'>): string => text(d.options.find((o) => o.correct)!.text);
    expect(pages(asking)).toMatch(/supposed to take 6 months. It took 14\./);
    expect(right(first)).toContain('in the 8 months'); // 14 - 6
    expect(pages(asking)).toMatch(/The list said 212\. They found 197\./);
    expect(right(second)).toContain('the other 15'); // 212 - 197
    expect(pages(asking)).toMatch(/Twelve were with customers.*Three we never found/); // 12 + 3
  });
  it('gives Theo, Hollis and nobody two questions each', () => {
    const { cards, bins } = the(asking, 'sort');
    for (const b of bins) expect(cards.filter((c) => c.bin === b.id), b.label).toHaveLength(2);
  });
});

describe('markets: the same company at every price', () => {
  const p = play(markets);
  it('is worth $25 or $13 a share', () => {
    const q = the(markets, 'number');
    // (8 * 50 - 150) / 10 and (8 * 40 - 190) / 10. Without the debt: 40 and 32.
    expect(q.fields.map((f) => f.answer)).toEqual([25, 13]);
    expect(q.fields.map((f) => f.traps!.map((t) => t.value))).toEqual([[40], [32]]);
    const table = q.show![0];
    expect(table.type === 'table' && table.rows).toEqual([['EBITDA', '$50m', '$40m'], ['Net debt', '$150m', '$190m']]);
    expect(text(q.prompt)).toMatch(/a fifth of EBITDA.*8 times EBITDA, and it has 10 million shares/s); // 40 is a fifth less than 50
    expect(text(q.solution.steps[2].say)).toContain('about half as much'); // 13 / 25 = 52%
  });
  it('wins and loses what the price says, from $9 to $29', () => {
    for (const x of stops(p)) {
      const { out, say } = at(p, x), up = 25 - x, down = x - 13, shown = amounts(text(say)).map((s) => Number(s.slice(1)));
      expect(out).toEqual([25 - x, 13 - x]);
      for (const n of shown) expect([Math.abs(up), Math.abs(down)], `$${n} at $${x}: ${say}`).toContain(n);
      const fits: [RegExp, boolean][] = [
        [/Even if it goes well, you lose/, x > 25], [/best you can hope for/, x === 25], [/more to lose than to win/, x > 19 && x < 25], [/less than twice as much/, x === 18],
        [/There is twice as much to win/, x === 17], [/more than twice as much to win/, x > 13 && x < 17], [/you get back what you paid\.$/, x === 13], [/win either way/, x < 13],
      ];
      expect(fits.filter(([r]) => r.test(say)).map(([r]) => String(r)), `at $${x}: ${say}`).toEqual(fits.filter(([, is]) => is).map(([r]) => String(r)));
    }
    expect(stops(p)).toHaveLength(21);
    expect(at(p, 19).say).toBe('You could win $6 or lose $6.');
    expect(at(p, 27).say).toContain('you lose $2 a share');
    expect(at(p, 11).say).toContain('by at least $2 a share');
  });
  it('starts at last summer’s price and finds today’s', () => {
    expect(p.dials[0].value).toBe(23);
    expect(meets(p)).toEqual([17]); // 8 to win and 4 to lose
    expect(p.goal!.after).toMatch(/^\$17, .*Last summer it was \$23\..*you could win \$2 and lose \$10/);
    expect(p.goal!.hint).toContain('At $19 you could win as much as you could lose');
  });
  it('pitches it with the same numbers', () => {
    const r = the(markets, 'recall'), answer = said(text(r.solution.answer)), order = the(markets, 'order').items.map((x) => text(x));
    expect(answer).toMatch(/costs \$17.*worth \$25.*\$25m of debt a year.*8 times EBITDA.*I get \$25.*I get \$13.*win \$8 or lose \$4/s);
    expect(order[0]).toMatch(/\$17.*\$25/);
    expect(order[4]).toMatch(/a fifth.*\$13/);
    expect(text(r.follow![1].answer)).toContain(money(17 * 10, 'usdm'));
  });
});

describe('curve: four sentences, and then nothing', () => {
  it('is good for 22 seconds and goes on until 34', () => {
    const q = the(curve, 'choice'), list = q.show![0];
    if (list.type !== 'text') throw new Error('no list');
    const lines = text(list.text).split('\n').map((s) => said(s));
    expect(lines.map(words)).toEqual([4, 15, 12, 24, 9, 10, 10]);
    expect([secondsFor(4), secondsFor(55), secondsFor(84)]).toEqual([2, 22, 34]);
    expect(q.options.map((o) => [o.text, !!o.correct])).toEqual([['After 1', false], ['After 3', false], ['After 4', true], ['After 7, as she did', false]]);
    expect(said(text(the(curve, 'recall').solution.answer))).toBe(lines.slice(0, 4).join(' '));
  });
  it('gives the empty summer to Yesenia, because Colton worked every summer', () => {
    expect(said(text(the(story, 'recall').solution.answer))).toContain('Every summer I ran the scale');
    expect(text(the(curve, 'sort').prompt)).toMatch(/Yesenia hears: “There is nothing here for last summer/);
    expect(tries(curve).map((t) => JSON.stringify(t)).join()).not.toContain('Colton');
  });
  it('leaves out what moves the fault to somebody else', () => {
    const { cards, bins } = the(curve, 'sort');
    for (const b of bins) expect(cards.filter((c) => c.bin === b.id), b.label).toHaveLength(2);
    expect(cards.filter((c) => c.bin === 'out').map((c) => text(c.text))).toEqual(['“I took some time for my personal development.”', '“It was a bad year for summer jobs.”']);
  });
});
