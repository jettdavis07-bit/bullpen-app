/** What the lessons on the analyst's day say, worked out by hand or a second way and compared with what their dials and questions show. */
import { describe, expect, it } from 'vitest';
import type { Draft } from '~/core/exercise';
import type { Lesson, Play } from '~/core/lesson';
import { text } from '~/core/rich';
import { Rng } from '~/core/rng';
import { lesson as docs } from '~/content/lessons/desk/docs';
import { lesson as email } from '~/content/lessons/desk/email';
import { lesson as excel } from '~/content/lessons/desk/excel';
import { lesson as format } from '~/content/lessons/desk/format';
import { lesson as role } from '~/content/lessons/desk/role';
import { Book, jump, range, ref, sumFor, turnDollars } from '~/sheet/engine';

type Dials = Record<string, number>;
type Made = ReturnType<Play['work']>;
type Task<K extends Draft['kind']> = Extract<Draft, { kind: K }>;
const plays = (l: Lesson): Play[] => l.steps.flatMap((s) => (s.type === 'play' ? [s.play] : []));
const start = (p: Play): Dials => Object.fromEntries(p.dials.map((d) => [d.id, d.value]));
const stops = (p: Play, id: string): number[] => { const d = p.dials.find((x) => x.id === id)!; return Array.from({ length: Math.round((d.max - d.min) / d.step) + 1 }, (_, i) => d.min + i * d.step); };
/** Turns some dials, leaves the others where they start, and checks every result against numbers worked out by hand. */
function shows(p: Play, turned: Dials, byHand: number[], say?: RegExp) {
  const r = p.work({ ...start(p), ...turned });
  expect(r.out).toHaveLength(byHand.length);
  r.out.forEach((o, i) => expect(o.value, `${o.label} at ${JSON.stringify(turned)}`).toBeCloseTo(byHand[i], 5));
  if (say) expect(text(r.say!)).toMatch(say);
}
/** Every setting there is, and the ones that meet the goal. */
function everywhere(p: Play, look: (v: Dials, r: Made, say: string) => void) {
  const settings = p.dials.reduce<Dials[]>((all, d) => all.flatMap((v) => stops(p, d.id).map((x) => ({ ...v, [d.id]: x }))), [{}]);
  for (const v of settings) { const r = p.work(v); look(v, r, text(r.say!)); }
}
const meets = (p: Play): Dials[] => { const yes: Dials[] = []; everywhere(p, (v) => { if (p.goal!.done(v)) yes.push(v); }); return yes; };
/** One question of a lesson, found by how it begins and drawn forty times. */
function drawn<K extends Draft['kind']>(l: Lesson, kind: K, begins: RegExp): Task<K>[] {
  const all = Array.from({ length: 40 }, (_, i) => l.steps.flatMap((s) => (s.type === 'try' ? [typeof s.task === 'function' ? s.task(new Rng(i + 1)) : s.task] : []))).flat().filter((t): t is Task<K> => t.kind === kind && begins.test(text(t.prompt)));
  expect(all).toHaveLength(40); // a question that has gone missing must not pass unseen
  return all;
}
/** The numbers in a sentence, in order, without their signs. */
const numbers = (s: string): number[] => [...s.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, '')));
const right = (t: Task<'choice'>) => t.options.filter((o) => o.correct);
/** Which card belongs where, as "bin: how the card begins". */
const sorted = (t: Task<'sort'>): string[] => t.cards.map((c) => `${c.bin}: ${text(c.text).split(' ').slice(0, 4).join(' ')}`);

describe('role: one evening, four jobs', () => {
  const [late] = plays(role);
  it('gives the other analyst as many pages as she has hours', () => {
    // hours until ten, pages at an hour each, and what is missing of three
    shows(late, { at: 6 }, [4, 3, 0], /an hour to spare/);
    shows(late, { at: 7 }, [3, 3, 0], /exactly the three hours/);
    shows(late, { at: 8 }, [2, 2, 1], /finishes 2 pages.*One is missing/);
    shows(late, { at: 9 }, [1, 1, 2], /finishes 1 page and.*Two are missing/);
    shows(late, { at: 10 }, [0, 0, 3], /has gone home\. All three/);
    shows(late, { at: 11 }, [0, 0, 3], /has gone home\. All three/);
    expect(meets(late)).toEqual([{ at: 7 }]);
    expect(text(late.goal!.after!)).toMatch(/^Seven\./);
  });
  it('puts the jobs in the order of their deadlines, and the first two of them last until one in the morning', () => {
    const items = drawn(role, 'order', /four answers/)[0].items.map(text), hours = items.map((x) => Number(/(\d) hours/.exec(x)![1]));
    const due = items.map((x) => { const m = /at (\d+)(?::(\d\d))? a\.m\./.exec(x); return m ? Number(m[1]) + Number(m[2] ?? 0) / 60 : 24 * 3; });
    expect(items.map((x) => x.split(',')[0])).toEqual(['The buyer list', 'The forty comments', 'The three pages', 'The page on the pump company']);
    expect(due).toEqual([7.5, 8, 9, 72]); // Tuesday evening, and Friday comes last
    expect(hours).toEqual([2, 5, 3, 2]);
    expect(18 + hours[0] + hours[1]).toBe(24 + 1);
    expect(text(late.text!)).toMatch(/from six until one in the morning.*three pages, at an hour each/s);
    expect(text(right(drawn(role, 'choice', /Which message/)[0])[0].text)).toMatch(/busy until one, and your three pages are three more hours/);
  });
  it('adds up the hours of the last question, and the plan in the answer can be kept', () => {
    const sizes = new Set<string>();
    for (const t of drawn(role, 'recall', /buyer list by eight/)) {
      const [list, model] = [/list takes (one|\d) hours?/, /model (\d+) hours/].map((r) => { const n = r.exec(text(t.prompt))![1]; return n === 'one' ? 1 : Number(n); });
      sizes.add(`${list} and ${model}`);
      expect(text(t.points[1].text)).toContain(`${list} and ${model}, so ${list + model} hours`);
      expect(text(t.solution.answer)).toContain(`together that’s ${list + model} hours`);
      // From six in the evening there are 14 hours until eight, and nobody works through the night: with an hour to eat and five of sleep, two in the afternoon is the earliest.
      expect(list + model).toBeGreaterThanOrEqual(11);
      expect(18 + list + model + 1 + 5).toBeLessThanOrEqual(24 + 14);
    }
    expect(sizes.size).toBeGreaterThan(5);
  });
  it('sends every kind of work to its pile', () => {
    expect(sorted(drawn(role, 'sort', /a whole week/)[0])).toEqual(['numbers: Trace a sales figure', 'numbers: Add a year to', 'pages: Work through Dana’s forty', 'pages: Tell Hollis on one', 'lists: Note which buyers have', 'lists: Ask the client for']);
  });
});

describe('docs: two harmless clues', () => {
  const [line] = plays(docs);
  it('counts the companies that fit', () => {
    // 240 makers. One in 6 is on the Gulf Coast and one in 24 in Alabama; one in 5 has about 300 people. The town or the exact number leaves one.
    const left = [[240, 48, 1], [40, 8, 1], [10, 2, 1], [1, 1, 1]];
    left.forEach((row, place) => row.forEach((n, size) => shows(line, { place, size }, [n, 1 / n])));
    expect(meets(line)).toEqual([{ place: 1, size: 1 }]);
    expect(text(line.goal!.after!)).toMatch(/Gulf Coast, about 300 employees: eight companies.*Alabama\. Alone it leaves ten.*alone leaves 48\. Both together leave two\./);
  });
  it('writes the line that goes with the dials, and says what it gives away', () => {
    const lines: string[] = [];
    everywhere(line, (_, r, say) => {
      const n = r.out[0].value, [, says, rest] = /^“(.*)” (.*)$/.exec(say)!;
      lines.push(says);
      expect(rest).toMatch(n === 1 ? /Only one company fits/ : n === 2 ? /Two companies fit/ : new RegExp(`any of ${n} companies`));
      expect(/no buyer can tell/.test(rest)).toBe(n === 240);
    });
    expect(lines).toEqual([
      'A maker of boat trailers.', 'A maker of boat trailers with about 300 employees.', 'A maker of boat trailers with 312 employees.',
      'A maker of boat trailers on the Gulf Coast.', 'A maker of boat trailers on the Gulf Coast with about 300 employees.', 'A maker of boat trailers on the Gulf Coast with 312 employees.',
      'A maker of boat trailers in Alabama.', 'A maker of boat trailers in Alabama with about 300 employees.', 'A maker of boat trailers in Alabama with 312 employees.',
      'A maker of boat trailers in Pine Ferry, Alabama.', 'A maker of boat trailers in Pine Ferry, Alabama, with about 300 employees.', 'A maker of boat trailers in Pine Ferry, Alabama, with 312 employees.',
    ]);
  });
  it('circles the one line that can be looked up', () => {
    const exact = /\b(19|20)\d\d\b|\bonly\b|\$\d+\.\d/, circled = new Set<string>();
    for (const t of drawn(docs, 'choice', /in red/)) {
      expect(right(t)).toHaveLength(1);
      for (const o of t.options) expect(exact.test(text(o.text)), text(o.text)).toBe(!!o.correct);
      expect(t.options.filter((o) => text(o.text).startsWith('Sales of')).length).toBeLessThan(2); // the exact figure and the round one next to each other would give it away
      expect(text(t.solution.answer)).toBe(`“${text(right(t)[0].text)}.”`);
      circled.add(text(right(t)[0].text));
    }
    expect(circled.size).toBe(5);
  });
  it('shows each thing no earlier than it should', () => {
    expect(sorted(drawn(docs, 'sort', /When does a buyer/)[0])).toEqual(['page: Sales of about $50m', 'book: The company’s name', 'book: “Customer A is 18%', 'book: What the managers expect', 'never: What the other buyers', 'never: The least the owner']);
  });
});

describe('email: a hundred words', () => {
  const [ask] = plays(email), draft = drawn(email, 'sort', /sentence by sentence/)[0], count = (s: string): number => s.split(' ').length;
  const cards = draft.cards.map((c) => ({ says: text(c.text), stays: c.bin === 'stays' })), kept = cards.filter((c) => c.stays).map((c) => c.says).join(' ');
  it('counts the words, and what they cost her', () => {
    expect(cards.map((c) => count(c.says))).toEqual([7, 16, 7, 21, 17, 12, 7, 13]); // counted by hand, 100 together
    expect(cards.map((c) => c.stays)).toEqual([false, true, false, true, false, true, true, false]);
    const what = drawn(email, 'choice', /What is wrong/)[0];
    expect(numbers(text(right(what)[0].why!))).toEqual([68]); // 7 + 16 + 7 + 21 + 17 before she is asked anything
    expect(numbers(text(what.solution.steps[0].say))).toEqual([100, 25]); // at four words a second
    expect(numbers(text(draft.solution.steps[1].say))).toEqual([56, 14]); // 16 + 21 + 12 + 7
  });
  it('shows the same email everywhere, first the long one and then the short one', () => {
    const body = (s: (typeof email.steps)[number] | (typeof draft.solution.steps)[number]): string => { const b = 'block' in s ? s.block : 'show' in s ? s.show : undefined; if (b?.type !== 'table') throw new Error('The email is gone.'); return text(String(b.rows[2][1])); };
    expect(body(email.steps[0])).toBe(`Dear Ms. Reyes, ${cards.map((c) => c.says).join(' ')}`);
    expect(body(draft.solution.steps[0])).toBe(`Dear Ms. Reyes, ${kept} Thank you for reading this.`);
    const aloud = drawn(email, 'recall', /Read me the email/)[0], answer = text(aloud.solution.answer);
    expect(answer).toBe(`“Dear Ms. Reyes, ${kept} Thank you for reading this.”`);
    expect(count(answer)).toBe(64); // 3 + 56 + 5, which is 26 seconds out loud at 150 words a minute
    expect(aloud.talk).toBe(25);
    expect(aloud.points.map((p) => text(p.text)).join(' ')).toContain('less than half a minute');
  });
  it('works out the chance that nobody answers', () => {
    // 80% stay quiet after the first email, and 72% after the reminder
    shows(ask, {}, [0.2, 0.8], /one person, and most likely you hear nothing/);
    shows(ask, { people: 3 }, [0.6, 0.512], /most likely you hear nothing/);
    shows(ask, { people: 4 }, [0.8, 0.4096], /more likely than none/);
    shows(ask, { people: 10 }, [2, 0.10737418], /more likely than none/);
    shows(ask, { people: 11 }, [2.2, 0.08589935], /bad luck/);
    shows(ask, { people: 7, reminders: 1 }, [1.96, 0.10030613]);
    shows(ask, { people: 8, reminders: 1 }, [2.24, 0.07222041], /bad luck/);
    const enough = meets(ask);
    for (const [reminders, first] of [[0, 11], [1, 8]]) expect(enough.filter((v) => v.reminders === reminders).map((v) => v.people)).toEqual(stops(ask, 'people').filter((n) => n >= first));
    expect(text(ask.goal!.after!)).toMatch(/^Eleven people, or eight if you remind each of them once\. Either way about two answer/);
    everywhere(ask, (v, r, say) => {
      expect(say).toContain(v.people === 1 ? 'one person' : `${v.people} people`);
      const none = r.out[1].value;
      expect([/you hear nothing/, /more likely than none/, /bad luck/].map((x) => x.test(say))).toEqual([none > 0.5, none <= 0.5 && none >= 0.1, none < 0.1]);
    });
  });
});

describe('excel: the empty cell, and the dollar signs', () => {
  const [gap, copy] = plays(excel);
  it('adds up what stands above the empty cell', () => {
    // the row it stops in, how many numbers, what they add up to, and the real total
    shows(gap, {}, [2001, 2000, 100_000, 100_000], /nothing is missing/);
    shows(gap, { empty: 1302 }, [1301, 1300, 65_000, 100_000], /other 700 numbers/);
    shows(gap, { empty: 102 }, [101, 100, 5_000, 100_000], /other 1,900 numbers/);
    expect(meets(gap)).toEqual([{ empty: 1302 }]);
    expect(text(gap.goal!.text)).toContain('$65,000');
    expect(text(gap.goal!.after!)).toMatch(/^Row 1,302\./);
  });
  it('does what the app’s own spreadsheet does with the same three keys', () => {
    for (const empty of [102, 702, 1302, 2002]) {
      const cells: Record<string, [string | number]> = { A1: ['Sales'] };
      for (let row = 2; row <= 2002; row++) if (row !== empty) cells[`A${row}`] = [50];
      const book = new Book({ v: 1, sheets: [{ name: 'S', cells }] }), landed = jump(book, ref('A2', 'S'), 'down'), sum = sumFor(book, { ...landed, row: landed.row + 1 })!;
      const r = gap.work({ empty });
      expect(landed.row + 1).toBe(r.out[0].value);
      expect([sum.top + 1, sum.bottom + 1]).toEqual([2, r.out[0].value]);
      expect((sum.bottom - sum.top + 1) * 50).toBe(r.out[2].value);
    }
  });
  it('copies the formula the way the app’s own spreadsheet does, for all sixteen settings', () => {
    const sizes = [10, 20, 30, 40], prices = [2, 3, 5, 7], at = (cell: string) => ref(cell, 'S');
    const press = (cell: string, times: number): string => { let f = `=${cell}`; for (let i = 0; i < times; i++) f = turnDollars(f, 1, f.length)!.text; return f.slice(1); };
    let settings = 0;
    everywhere(copy, ({ first, second }, r, say) => {
      const cells: Record<string, [string | number]> = { B2: [`=${press('A2', first)}*${press('B1', second)}`] };
      sizes.forEach((x, i) => { cells[`A${i + 2}`] = [x]; }); prices.forEach((x, i) => { cells[`${'BCDE'[i]}1`] = [x]; });
      const book = new Book({ v: 1, sheets: [{ name: 'S', cells }] });
      book.edit('Copy', (e) => e.fill(range('B2', 'S'), range('B2:E5', 'S'), 'copy'));
      const fit = sizes.flatMap((size, i) => prices.filter((price, k) => book.value(at(`${'BCDE'[k]}${i + 2}`)) === size * price)).length, reads = String(book.typed(at('C3')));
      expect(r.out.map((o) => o.value), JSON.stringify([first, second])).toEqual([fit, book.value(at('C3')), 60]);
      expect(say).toContain(`You wrote ${cells.B2[0]}. In C3 the copy says ${reads}.`);
      expect(/It should read the size in A3 and the price in C1/.test(say)).toBe(reads.replace(/\$/g, '') !== '=A3*C1');
      expect(/should read/.test(say)).toBe(fit < 16);
      settings++;
    });
    expect(settings).toBe(16);
    expect(meets(copy)).toEqual([{ first: 3, second: 2 }]);
    expect(text(copy.goal!.after!)).toMatch(/^=\$A2\*B\$1\./);
    expect(text(copy.text!)).toMatch(/A2 to A5.*B1 to E1.*in B2.*all sixteen/s);
  });
  it('shows what the copies come to when they read each other', () => {
    // how many of the sixteen are right, what C3 shows, and what it should show
    shows(copy, {}, [1, 24_000, 60], /=A2\*B1\..*=B3\*C2\./); // B2 is 20, C2 is 20 * 3, B3 is 20 * 20, and 400 * 60 is 24,000
    shows(copy, { first: 1, second: 1 }, [1, 20, 60]); // every copy is 10 * 2
    shows(copy, { first: 3 }, [4, 600, 60]); // C2 is 10 * 3, and 20 * 30
    shows(copy, { second: 2 }, [4, 120, 60]); // B3 is 20 * 2, and 40 * 3
    shows(copy, { first: 3, second: 2 }, [16, 60, 60], /size in column A times the price in row 1/);
  });
  it('matches six keys with what Microsoft says about them', () => {
    const pairs = drawn(excel, 'match', /Six keys/)[0].pairs.map((p) => [text(p.right), text(p.left)]);
    expect(pairs.map(([key]) => key)).toEqual(['Ctrl+Down', 'Alt+=', 'Ctrl+R', 'F4', 'F2', 'Ctrl+1']);
    ['Jump to the last', 'Write the sum', 'rest of the row', 'Hold an address', 'Open a formula', 'how a number is shown'].forEach((x, i) => expect(pairs[i][1]).toContain(x));
  });
  it('names no key that has not been looked up', () => {
    // each of these is on the page that docs/reports/l7b.md gives, or is a plain key
    const known = new Set(['Ctrl', 'Shift', 'Fn', 'Enter', 'Down', 'Ctrl+Down', 'Ctrl+Shift+Down', 'Page Down', 'Ctrl+End', 'Alt+=', 'Ctrl+R', 'Ctrl+D', 'Ctrl+1', 'F2', 'F4']);
    const every = [role, docs, email, excel, format].flatMap((l) => l.steps.map((s) => JSON.stringify(s.type === 'try' && typeof s.task === 'function' ? s.task(new Rng(1)) : s))).join('\n');
    const keys = [...every.matchAll(/`([^`]+)`/g)].map((m) => m[1]).filter((x) => !/^=|^\$?[A-Z]\$?\d+$|^\d/.test(x));
    expect(new Set(keys).size).toBeGreaterThan(10);
    for (const k of keys) expect(known, k).toContain(k);
  });
  it('compares two keys by the minutes they save', () => {
    const seen = new Set<number>();
    for (const t of drawn(excel, 'number', /learn next/)) {
      const m = /saves you (\d) seconds, and you would use it (\d+) times.*saves you (a whole|half a) minute, and you would use it (\d) times/.exec(text(t.prompt))!;
      const often = (Number(m[1]) * Number(m[2])) / 60, rare = Number(m[4]) * (m[3] === 'half a' ? 0.5 : 1);
      expect(t.fields.map((f) => f.answer)).toEqual([often, rare]);
      expect(often % 1 + rare % 1).toBe(0);
      expect(often).toBeGreaterThan(rare); // “Learn the first one.”
      expect(text(t.solution.answer)).toBe(`${often} minutes and ${rare} minutes. Learn the first one.`);
      seen.add(often).add(rare);
    }
    expect(seen.size).toBeGreaterThan(5);
  });
});

describe('format: thirty rows at ten seconds a formula', () => {
  const [page] = plays(format);
  it('works out when Dana is done', () => {
    // formulas to read, minutes at six a minute, and the twenty minutes she has from 6:40
    shows(page, {}, [264, 44, 20], /done at 7:24.*for 24 minutes/); // 4 + 26 * 10
    shows(page, { clean: 0 }, [300, 50, 20], /done at 7:30/);
    shows(page, { clean: 18 }, [138, 23, 20], /done at 7:03.*for 3 minutes/);
    shows(page, { clean: 20 }, [120, 20, 20], /done at seven, with no time left/);
    shows(page, { clean: 22 }, [102, 17, 20], /done at 6:57, with 3 minutes left/);
    shows(page, { clean: 30 }, [30, 5, 20], /done at 6:45, with 15 minutes left/);
    expect(meets(page).map((v) => v.clean)).toEqual([20, 22, 24, 26, 28, 30]);
    expect(text(page.goal!.after!)).toMatch(/^Twenty rows of the thirty/);
    everywhere(page, (_, r, say) => {
      const m = /done at (\d):(\d\d)/.exec(say), needs = r.out[1].value;
      expect(needs % 1).toBe(0);
      if (m) expect((Number(m[1]) - 6) * 60 + Number(m[2]) - 40).toBe(needs); else expect(needs).toBe(20);
    });
    expect(text(drawn(format, 'choice', /What is her problem/)[0].options[1].why!)).toContain('five minutes'); // thirty formulas
  });
  it('circles the one cell that is unlike its neighbors, and says what is wrong with it', () => {
    const kinds = new Set<string>();
    for (const t of drawn(format, 'choice', /does she circle/)) {
      const cells = t.options.map((o) => { const [, name, says] = /^([C-F]5): (.*)$/.exec(text(o.text))!; return { name, says, odd: !!o.correct, why: text(o.why!) }; });
      expect(cells.map((c) => c.name)).toEqual(['C5', 'D5', 'E5', 'F5']);
      expect(cells.filter((c) => c.odd)).toHaveLength(1);
      expect(cells[0].odd).toBe(false); // the first one is the one to compare with
      cells.forEach((c, i) => {
        const [before, here, two] = ['BCDEF'[i], 'BCDEF'[i + 1], 'ABCDEF'[i]], good = `=${before}5*(1+${here}4)`;
        if (!c.odd) { expect(c.says).toBe(good); return; }
        const kind = { [`=${before}5*1.05`]: 'typed into it', [`=${before}5*(1+${before}4)`]: 'growth rate of the year before', [`=${two}5*(1+${here}4)`]: 'year before last', '243.1': 'typed over the formula' }[c.says];
        expect(kind, c.says).toBeDefined();
        expect(c.why).toContain(kind!);
        expect(text(t.solution.answer)).toContain(`${c.name}.`);
        expect(text(t.solution.steps[0].say)).toContain(good);
        kinds.add(kind!);
      });
    }
    expect(kinds.size).toBe(4);
  });
  it('leaves the old rate in the second year', () => {
    const both = new Set<string>();
    for (const t of drawn(format, 'number', /Somebody typed/)) {
      const [sales, was, now] = /Sales are \$(\d+)m\. Somebody typed (\d+)% growth.*asks for (\d+)%/.exec(text(t.prompt))!.slice(1).map(Number);
      both.add(`${was} to ${now}`);
      const first = sales + (sales * now) / 100, [page2, right2] = t.fields;
      expect(page2.answer).toBeCloseTo(first + (first * was) / 100, 6);
      expect(right2.answer).toBeCloseTo(first + (first * now) / 100, 6);
      expect(page2.traps!.map((x) => +x.value.toFixed(6))).toEqual([+right2.answer.toFixed(6), +(sales * (1 + was / 100) ** 2).toFixed(6)]); // both years new, and both years old
      expect(right2.traps![0].value).toBeCloseTo(sales + (2 * sales * now) / 100, 6); // twice the growth of the first year
      expect(text(t.solution.answer)).toBe(`$${Math.round(page2.answer)}m, and it should be $${Math.round(right2.answer)}m.`);
    }
    expect([...both].sort()).toEqual(['10 to 20', '20 to 10']);
  });
  it('colors a number by how it got into the cell', () => {
    expect(sorted(drawn(format, 'sort', /the colors/)[0])).toEqual(['blue: Last year’s sales, copied', 'black: Last year’s growth, from', 'blue: Next year’s growth, the', 'black: Next year’s sales', 'green: The tax rate, read']);
  });
  it('stops at the one line that nobody would believe', () => {
    const [wrong] = right(drawn(format, 'choice', /Dana still stops/)[0]);
    expect(numbers(text(wrong.text))).toEqual([15, 28]);
    for (const o of drawn(format, 'choice', /Dana still stops/)[0].options) { const [past, ahead = past] = numbers(text(o.text)); expect(Math.abs(ahead - past) > 2, text(o.text)).toBe(!!o.correct); }
  });
});
