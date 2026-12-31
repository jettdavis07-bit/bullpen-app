import { describe, expect, it } from 'vitest';
import { apart, check, close, perfect } from '~/core/check';
import { ask, build, readItem, type Draft, type Drill, type Question, type Trap } from '~/core/exercise';
import { spare, trap, withoutSpares } from '~/drills/kit';

const solution = { answer: 'x', steps: [] };
const number = (answer: number, extra = {}): Draft => ({ kind: 'number', prompt: '', solution, fields: [{ id: 'a', label: 'A', unit: 'usdm', answer, ...extra }] });
const type = (t: Draft, v: string) => check(t, { kind: 'number', values: { a: v } });

describe('numbers', () => {
  it('accepts sensible rounding and nothing looser', () => {
    expect(type(number(214.3), '214').right).toBe(true);
    expect(type(number(214.3), '212').right).toBe(false);
    expect(close(0.12, 0.125, 'pct')).toBe(false);
    expect(close(0.1251, 0.125, 'pct')).toBe(true);
  });
  it('names the slip', () => {
    expect(type(number(60), '-60').marks[0].note).toMatch(/sign/);
    expect(type(number(60), '60000').marks[0].note).toMatch(/thousand times too big/);
    expect(type(number(60, { traps: [{ value: 100, note: 'You forgot tax.' }] }), '100').marks[0].note).toBe('You forgot tax.');
    // Two mistakes can land close together: the nearer one is named, and both when they give the same number.
    const close2 = number(500, { traps: [{ value: 702, note: 'A.' }, { value: 700, note: 'B.' }] });
    expect([type(close2, '702'), type(close2, '700'), type(close2, '700.5')].map((v) => v.marks[0].note)).toEqual(['A.', 'B.', 'B.']);
    expect(type(number(60, { traps: [{ value: 40, note: 'A.' }, { value: 40, note: 'B.' }] }), '40').marks[0].note).toBe('Two different slips lead to that number. One: A. The other: B.');
    expect(type(number(60, { traps: [{ value: 40, note: 'A.' }, { value: 40, note: 'A.' }] }), '40').marks[0].note).toBe('A.');
    expect(type(number(60), '').marks[0].note).toBe('Left blank.');
    expect(type(number(60), 'lots').marks[0].note).toMatch(/could not read/);
    // asked-32: a zero has no right digits, so diagnose() must not claim "thousand times too small"
    expect(type(number(27.2), '0').marks[0].note).toBeUndefined();
    expect(type(number(0.05, { unit: 'pct' }), '0').marks[0].note).toBeUndefined();
    // phone-6: a million times too big in $m says the m already stands for millions
    expect(type(number(2.4), '2400000').marks[0].note).toMatch(/already stands for millions/);
    // phone-25c: exactly half wrong is not "Mostly there"
    const six: Draft = { kind: 'sort', prompt: '', solution, bins: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], cards: [0, 1, 2, 3, 4, 5].map(() => ({ text: 'x', bin: 'a', why: '' })) };
    expect(check(six, { kind: 'sort', bins: ['a', 'a', 'a', 'b', 'b', 'b'] }).headline).toBe('3 things to fix.');
    // phone-2: whole-number rounding of a 1-decimal $m answer with no trap on that number passes, or check shows note
    expect(type(number(27.68, { decimals: 1 }), '28').right).toBe(true);
    expect(type(number(55.45, { decimals: 1 }), '55').right).toBe(true);
    expect(type(number(27.68, { decimals: 1 }), '29').right).toBe(false);
    // Negative .5 rounds away from zero symmetrically, and small answers (< $10m) stay strict.
    expect(type(number(-27.5, { decimals: 1 }), '-28').right).toBe(true);
    expect(type(number(-27.5, { decimals: 1 }), '-27').right).toBe(false);
    expect(type(number(1.4, { decimals: 1 }), '1').right).toBe(false);
    // keys-24: trailing "x" is not accepted in a $m field
    expect(type(number(310), '3,10x').marks[0].note).toMatch(/could not read/);
  });
  it('does not let a known mistake through because it is close', () => {
    // Paying back a third of the loan each year comes to $338.17m here, and the answer is $337.50m.
    const near = (extra = {}) => number(337.5, { decimals: 2, traps: [{ value: 338.17, note: 'A.' }], ...extra });
    expect(type(near(), '338.17').marks[0]).toMatchObject({ ok: false, note: 'A.' });
    expect(type(near(), '$338.2m').right).toBe(false);
    // A rounding of the answer is right, and so is a number that is near both and neither.
    for (const typed of ['337.5', '337.50', '338', '337', '337.9', '=1012.5/3']) expect(type(near(), typed).right, typed).toBe(true);
    // Where a rough answer counts, the mistake needs digits enough to be told apart, and past two percent everything near is right.
    expect(type(near({ within: { rel: 0.01 } }), '338.17').right).toBe(false);
    expect(type(near({ within: { rel: 0.01 } }), '338').right).toBe(true);
    // $338m for $337.4m can be honest rounding on the way, or the mistake that comes to $338.2m. Where a rough answer counts, it is taken as rounding.
    const rough = (extra = {}) => number(337.4, { traps: [{ value: 338.2, note: 'A.' }], ...extra });
    expect([type(rough(), '338').right, type(rough({ within: { rel: 0.01 } }), '338').right, type(rough({ within: { rel: 0.01 } }), '338.2').right]).toEqual([false, true, false]);
    expect([apart(338.17, 337.5, 'usdm', undefined, 2), apart(337.51, 337.5, 'usdm', undefined, 2), apart(338.17, 337.5, 'usdm', { rel: 0.05 }, 2), apart(0.176, 0.17, 'pct', { abs: 0.01 }), apart(0.19, 0.17, 'pct', { abs: 0.01 })]).toEqual([true, false, false, false, true]);
  });
  it('shows a general remark only when nothing more exact fits', () => {
    const notes = (...t: Trap[]) => withoutSpares(t).map((x) => x.note);
    expect(notes(trap(40, 'exact'), spare(40, 'general'))).toEqual(['exact']);
    expect(notes(spare(40, 'general'), trap(40, 'exact'))).toEqual(['exact']);
    expect(notes(spare(40, 'general'), spare(40, 'another'), trap(41, 'other'))).toEqual(['general', 'other']);
    expect(notes(trap(40, 'one'), trap(40, 'two'))).toEqual(['one', 'two']);
  });
  it('takes a percentage the way people type it', () => {
    const share = (answer: number, extra = {}) => number(answer, { unit: 'pct', ...extra });
    for (const typed of ['25', '25%', '0.25', '.25', '1/4', '30/120', '25 percent', '2,500 bps']) expect(type(share(0.25), typed).right, typed).toBe(true);
    for (const typed of ['1.5', '150', '150%', '3/2']) expect(type(share(1.5), typed).right, typed).toBe(true);
    for (const typed of ['0.25%', '0.25 percent', '25 bps', '2.5', '1/3', '-0.25']) expect(type(share(0.25), typed).right, typed).toBe(false);
    // Typed as a part of one, it is right and shown as it is written. A quarter of a percent is still a quarter of a percent.
    expect(type(share(0.25), '0.25').marks[0].want).toBe('25%');
    expect(type(share(0.25), '25').marks[0].want).toBeUndefined();
    expect(type(share(0.0025), '0.25').marks[0]).toEqual({ at: 'a', ok: true });
    // A slip typed that way keeps its note, and a near miss is not called a hundred times too small.
    const slip = share(0.36, { traps: [{ value: 0.4, note: 'A.' }] });
    for (const typed of ['0.4', '.40', '2/5', '40', '40%']) expect(type(slip, typed).marks[0].note, typed).toBe('A.');
    expect([type(slip, '0.35').marks[0].note, type(slip, '0.36%').marks[0].note]).toEqual([undefined, 'That is a hundred times too small.']);
  });
});

describe('the three-statement walk', () => {
  const t: Draft = { kind: 'flow', prompt: '', solution, lines: [
    { id: 'dep', part: 'is', label: 'Depreciation', answer: 10, ask: true }, { id: 'ni', part: 'is', label: 'Net income', answer: -6, ask: true, note: 'Ten less, after 40% tax.' },
    { id: 'capex', part: 'cf', label: 'Capex', answer: 0, ask: true }, { id: 'cash', part: 'bs', label: 'Cash', answer: 4, ask: false }] };
  it('takes a blank as no change', () => { expect(check(t, { kind: 'flow', values: { dep: '10', ni: '-6' } }).right).toBe(true); });
  it('does not loosen rounding to whole numbers on three-statement walks', () => {
    const f: Draft = { kind: 'flow', prompt: '', solution, lines: [{ id: 'a', part: 'is', label: 'A', answer: 2.5, ask: true }, { id: 'b', part: 'is', label: 'B', answer: -7.5, ask: true }] };
    expect(check(f, { kind: 'flow', values: { a: '3', b: '-7' } }).marks.map((m) => m.ok)).toEqual([false, false]);
  });
  it('gives nothing for an empty page', () => { expect(check(t, { kind: 'flow', values: {} }).score).toBe(0); });
  describe('and a sum of lines', () => {
    // 50 / 7 = 7.142857 is used up, and there is $2m of interest. 40% of the 9.142857 saves 3.657143, so net income is down 5.485714. On paper that reads 7.1, 9.1, 3.7 and 5.4.
    const lease: Draft = { kind: 'flow', prompt: '', solution, lines: [
      { id: 'used', part: 'is', label: 'Amortization', answer: 50 / 7, ask: true }, { id: 'interest', part: 'is', label: 'Interest expense', answer: 2, ask: false },
      { id: 'pre', part: 'is', label: 'Pre-tax income', answer: -64 / 7, ask: true, total: true, from: [['used', -1], ['interest', -1]] }, { id: 'tax', part: 'is', label: 'Taxes', answer: -25.6 / 7, ask: true },
      { id: 'ni', part: 'is', label: 'Net income', answer: -38.4 / 7, ask: true, total: true, from: [['pre', 1], ['tax', -1]] }, { id: 'kept', part: 'bs', label: 'Retained earnings', answer: -38.4 / 7, ask: true, from: [['ni', 1]] },
    ] };
    const marks = (values: Record<string, string>) => Object.fromEntries(check(lease, { kind: 'flow', values }).marks.map((m) => [m.at, m.ok]));
    it('counts when it fits the lines above it, and those are right', () => {
      expect(marks({ used: '7.1', pre: '-9.1', tax: '-3.7', ni: '-5.4', kept: '-5.4' })).toEqual({ used: true, pre: true, tax: true, ni: true, kept: true });
      expect(marks({ used: '7.14', pre: '-9.14', tax: '-3.66', ni: '-5.5', kept: '-5.5' })).toEqual({ used: true, pre: true, tax: true, ni: true, kept: true });
      expect(check(lease, { kind: 'flow', values: { used: '7.1', pre: '-9.1', tax: '-3.7', ni: '-5.4', kept: '-5.4' } })).toMatchObject({ right: true, score: 1 });
    });
    it('does not count when it fits a line that is wrong', () => {
      expect(marks({ used: '7.1', pre: '-9.1', tax: '-3', ni: '-6.1', kept: '-6.1' })).toEqual({ used: true, pre: true, tax: false, ni: false, kept: false });
      expect(marks({ used: '7.1', pre: '-9.1', tax: '', ni: '-9.1', kept: '-9.1' })).toEqual({ used: true, pre: true, tax: false, ni: false, kept: false });
    });
    it('does not count when it does not fit, however close it is', () => {
      expect(marks({ used: '7.1', pre: '-9.1', tax: '-3.6', ni: '-5.4', kept: '-5.5' })).toMatchObject({ tax: false, ni: false, kept: true });
      expect(marks({ used: '7.1', pre: '-9.1', tax: '-3.7', ni: '-5.3', kept: '-5.3' })).toMatchObject({ tax: true, ni: false, kept: false });
    });
    // $200m over 4 years uses up 50 a year, and 6% of it is 12 of interest. At 20% tax net income is down 49.6, and cash from operations is up 0.4. Lines this large count within half a percent, which is 0.25 here.
    const large: Draft = { kind: 'flow', prompt: '', solution, lines: [
      { id: 'pre', part: 'is', label: 'Pre-tax income', answer: -62, ask: false }, { id: 'tax', part: 'is', label: 'Taxes', answer: -12.4, ask: false }, { id: 'ni', part: 'is', label: 'Net income', answer: -49.6, ask: true, total: true, from: [['pre', 1], ['tax', -1]] },
      { id: 'start', part: 'cf', label: 'Net income', answer: -49.6, ask: true, from: [['ni', 1]] }, { id: 'back', part: 'cf', label: 'Amortization', answer: 50, ask: true }, { id: 'cfo', part: 'cf', label: 'Cash from operations', answer: 0.4, ask: true, total: true, note: 'Income is down 49.6, and 50 of that used no cash.', from: [['start', 1], ['back', 1]] },
    ] };
    const page = (ni: string, back: string, cfo: string) => check(large, { kind: 'flow', values: { ni, start: ni, back, cfo } }).marks;
    it('does not count when it is further off than rounding can take it, even if every line in it counts', () => {
      expect(page('-49.84', '49.75', '-0.09').map((m) => m.ok)).toEqual([true, true, true, false]); expect(page('-49.84', '49.79', '').map((m) => m.ok)).toEqual([true, true, true, false]);
      expect(page('-49.84', '49.75', '-0.09')[3].note).toBe('This is the sum of your lines, but the right sum goes the other way. Each of them is a little off, so write every line to one decimal.');
      expect(page('-49.7', '49.8', '0.1')[3].note).toBe('This is the sum of your lines, and each of them is a little off. Write every line to one decimal.');
      expect(page('-49.84', '49.79', '')[3].note).toBe('Income is down 49.6, and 50 of that used no cash.');
      expect(page('-49.6', '50', '0.4').every((m) => m.ok)).toBe(true);
      // Three pieces, a twentieth each, and one more for the total: up to 0.2 off counts as rounding.
      expect(page('-49.7', '49.9', '0.2').map((m) => m.ok)).toEqual([true, true, true, true]); expect(page('-49.7', '49.8', '0.1').map((m) => m.ok)).toEqual([true, true, true, false]);
    });
    // $150m over 7 years uses up 21.43 a year, and 6% of it is 9 of interest. At 30% tax net income is down 21.3, so cash from operations is up 0.13. With 21.4 and 21.3 the wrong way round it would be down 0.1.
    const slight: Draft = { kind: 'flow', prompt: '', solution, lines: [
      { id: 'used', part: 'is', label: 'Amortization', answer: 150 / 7, ask: true, also: [21.4] }, { id: 'interest', part: 'is', label: 'Interest', answer: 9, ask: true }, { id: 'tax', part: 'is', label: 'Taxes', answer: -(150 / 7 + 9) * 0.3, ask: true },
      { id: 'ni', part: 'is', label: 'Net income', answer: -(150 / 7 + 9) * 0.7, ask: true, total: true, from: [['used', -1], ['interest', -1], ['tax', -1]] }, { id: 'cfo', part: 'cf', label: 'Cash from operations', answer: 150 / 7 - (150 / 7 + 9) * 0.7, ask: true, total: true, from: [['ni', 1], ['used', 1]] },
    ] };
    it('does not count when the sum goes the other way', () => {
      const page = (used: string, tax: string, ni: string, cfo: string) => check(slight, { kind: 'flow', values: { used, interest: '9', tax, ni, cfo } }).marks;
      expect(page('21.4', '-9.1', '-21.3', '0.1').every((m) => m.ok)).toBe(true); expect(page('21.43', '-9.13', '-21.3', '0.13').every((m) => m.ok)).toBe(true);
      expect(page('21.4', '-9.1', '-21.4', '0').map((m) => m.ok)).toEqual([true, true, true, true, true]);
      expect(page('21.3', '-9.1', '-21.4', '-0.1').map((m) => m.ok)).toEqual([true, true, true, true, false]);
      expect(page('21.3', '-9.1', '-21.4', '-0.1')[4].note).toBe('This is the sum of your lines, but the right sum goes the other way. Each of them is a little off, so write every line to one decimal.');
      expect(page('21.4', '-9.1', '-21.3', '-0.1')[4].note).toBe('Right size, wrong direction. Check the sign.');
    });
    it('gives no room for lines where nothing happens', () => {
      // The same page with two more lines in the sum, and both are zero. A zero is never rounded, so it is still three pieces and 0.2.
      const idle = ['Stock pay', 'Receivables'].map((label, i) => ({ id: `idle${i}`, part: 'cf' as const, label, answer: 0, ask: true })), last = large.kind === 'flow' ? large.lines[5] : null!;
      const wide: Draft = { ...large, kind: 'flow', lines: [...(large.kind === 'flow' ? large.lines.slice(0, 5) : []), ...idle, { ...last, from: [...last.from!, ['idle0', 1], ['idle1', 1]] }] } as Draft;
      const cfo = (ni: string, back: string, sum: string) => check(wide, { kind: 'flow', values: { ni, start: ni, back, cfo: sum } }).marks.find((m) => m.at === 'cfo')!.ok;
      expect(cfo('-49.7', '49.9', '0.2')).toBe(true);
      expect(cfo('-49.75', '49.9', '0.15')).toBe(false);
    });
  });
  it('explains the line that was missed', () => { const v = check(t, { kind: 'flow', values: { dep: '10' } }); expect(v.right).toBe(false); expect(v.marks.find((m) => m.at === 'ni')!.note).toMatch(/40% tax/); });
});

describe('the other kinds', () => {
  it('scores pick-many without rewarding pick-everything', () => {
    const t: Draft = { kind: 'choice', many: true, prompt: '', solution, options: [{ text: 'a', correct: true }, { text: 'b', correct: true }, { text: 'c' }, { text: 'd' }] };
    expect(check(t, { kind: 'choice', picked: [0, 1] }).right).toBe(true);
    expect(check(t, { kind: 'choice', picked: [0, 1, 2, 3] }).score).toBe(0);
    expect(check(t, { kind: 'choice', picked: [0] }).score).toBeCloseTo(0.5);
  });
  it('gives part marks for nearly the right order and none for backwards', () => {
    const t: Draft = { kind: 'order', prompt: '', solution, items: ['a', 'b', 'c', 'd'] };
    expect(check(t, { kind: 'order', order: [0, 1, 2, 3] }).score).toBe(1);
    expect(check(t, { kind: 'order', order: [1, 0, 2, 3] }).score).toBeGreaterThan(0.5);
    expect(check(t, { kind: 'order', order: [3, 2, 1, 0] }).score).toBe(0);
  });
  it('judges estimates by order of magnitude', () => {
    const t: Draft = { kind: 'estimate', prompt: '', solution, label: '', unit: 'int', answer: 1000, factor: 3 };
    expect(check(t, { kind: 'estimate', value: '2500' }).right).toBe(true);
    expect(check(t, { kind: 'estimate', value: '10000' }).headline).toBe('You were 10 times too high.');
    expect(check(t, { kind: 'estimate', value: '1,000,000' }).score).toBe(0);
    // phone-11: exact answer says "Exactly." rather than "Almost exactly."
    expect(check(t, { kind: 'estimate', value: '1000' }).headline).toBe('Exactly.');
    expect(check(t, { kind: 'estimate', value: '1050' }).headline).toBe('Almost exactly.');
    // phone-6: million times too high in $m explains the m only when dropping 6 zeros passes
    const m: Draft = { kind: 'estimate', prompt: '', solution, label: '', unit: 'usdm', answer: 2.4, factor: 1.1 };
    expect(check(m, { kind: 'estimate', value: '2400000' }).headline).toMatch(/already stands for millions/);
    expect(check(m, { kind: 'estimate', value: '1200000' }).headline).toBe('You were 500,000 times too high.');
    // huge ratio in int uses commas
    expect(check(t, { kind: 'estimate', value: '10000000' }).headline).toBe('You were 10,000 times too high.');
  });
  it('forgives spelling, not meaning', () => {
    const t: Draft = { kind: 'word', prompt: '', solution, label: '', accept: ['deferred tax liability', 'DTL'] };
    expect(check(t, { kind: 'word', value: 'a Defered tax liability' }).right).toBe(true);
    expect(check(t, { kind: 'word', value: 'dtl' }).right).toBe(true);
    expect(check(t, { kind: 'word', value: 'deferred tax asset' }).right).toBe(false);
  });
  it('will not pass a spoken answer that misses the must-have', () => {
    const t: Draft = { kind: 'recall', prompt: '', solution, points: [{ id: 'a', text: 'A', must: true }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }, { id: 'd', text: 'D' }] };
    expect(check(t, { kind: 'recall', text: '', hit: ['b', 'c', 'd'] }).right).toBe(false);
    expect(check(t, { kind: 'recall', text: '', hit: ['a', 'b', 'c'] }).right).toBe(true);
  });
});

describe('ids', () => {
  const d: Drill = { id: 'acct.link/test', name: 'Test', skills: ['acct.link'], levels: [1, 3], make: (rng) => ({ kind: 'number', prompt: `${rng.int(1, 1e6)}`, solution, fields: [{ id: 'a', label: '', unit: 'pct', answer: 0.4 }] }) };
  it('makes the same question from the same seed', () => { expect(build(d, 5, 3)).toEqual(build(d, 5, 3)); expect(build(d, 5, 3).prompt).not.toBe(build(d, 6, 3).prompt); });
  it('falls back to a level the drill has', () => { expect(build(d, 1, 2).level).toBe(1); });
  it('reads an item back', () => { expect(readItem(build(d, 5, 3).item)).toEqual({ type: 'drill', skill: 'acct.link', drill: 'acct.link/test', level: 3 }); expect(readItem('q:ev.moves-12')).toMatchObject({ type: 'question', skill: 'ev.moves' }); });
  it('perfect answers are perfect', () => {
    expect(check(build(d, 5), perfect(build(d, 5))).right).toBe(true);
    const q: Question = { id: 'acct.is-01', skills: ['acct.is'], level: 1, asks: 5, ask: 'q', short: 's', full: 'f', points: [{ id: 'a', text: 'A', must: true }] };
    expect(check(ask(q), perfect(ask(q))).right).toBe(true);
  });
});
