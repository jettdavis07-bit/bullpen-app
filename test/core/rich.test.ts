import { describe, expect, it } from 'vitest';
import { math, parse, terms, text } from '~/core/rich';

describe('text markup', () => {
  it('leaves dollars alone', () => { expect(parse('Pay $10m for $4m of EBITDA.')).toEqual([{ t: 'p', c: [{ t: 'text', v: 'Pay $10m for $4m of EBITDA.' }] }]); });
  it('reads the inline marks', () => {
    const [p] = parse('**Bold** and *soft* and ==this== and `=SUM(A1:A4)` and [[Net Debt|net debt]].');
    expect(p).toMatchObject({ t: 'p', c: [{ t: 'b' }, { v: ' and ' }, { t: 'i' }, {}, { t: 'mark' }, {}, { t: 'code', v: '=SUM(A1:A4)' }, {}, { t: 'term', id: 'net-debt' }, { v: '.' }] });
  });
  it('does not take multiplication for italics', () => { expect(text('10 * 5 is 50, and 3 * 4 is 12')).toBe('10 * 5 is 50, and 3 * 4 is 12'); });
  it('reads lists, tables and callouts', () => {
    const b = parse('Two things:\n- one\n- two\n  still two\n\n| Line | 2025 |\n|---|---|\n| Revenue | $100m |\n| Costs | (40.0) |\n\n> trap: Not this.\n> tip: That.\n\n### Next\n1. a\n2. b');
    expect(b.map((x) => x.t)).toEqual(['p', 'ul', 'table', 'call', 'call', 'h', 'ol']);
    expect(b[1]).toMatchObject({ items: [[{ v: 'one' }], [{ v: 'two still two' }]] });
    expect(b[2]).toMatchObject({ right: [false, true] });
    expect(b[3]).toMatchObject({ kind: 'trap' });
  });
  it('keeps a term inside a table cell whole', () => { expect(parse('| [[ebitda|EBITDA]] | 4 |')[0]).toMatchObject({ rows: [[[{ t: 'term', id: 'ebitda' }], [{ v: '4' }]]] }); });
  it('finds terms and plain words', () => { expect(terms('[[Working Capital]] and [[wacc|WACC]]')).toEqual(['working-capital', 'wacc']); expect(text('The **[[wacc|WACC]]** is {{ E / V }}.')).toBe('The WACC is E / V.'); });
});

describe('math markup', () => {
  it('stacks fractions and drops the brackets that only grouped', () => {
    expect(math('FCF * (1 + g) / (WACC - g)')).toEqual({ m: 'row', c: [{ m: 'name', v: 'FCF' }, { m: 'op', v: '×' }, { m: 'frac', a: { m: 'row', c: [{ m: 'num', v: '1' }, { m: 'op', v: '+' }, { m: 'name', v: 'g' }] }, b: { m: 'row', c: [{ m: 'name', v: 'WACC' }, { m: 'op', v: '−' }, { m: 'name', v: 'g' }] } }] });
  });
  it('joins words into one name and reads powers, blanks and Greek', () => {
    expect(math('Equity value + Net debt')).toMatchObject({ c: [{ v: 'Equity value' }, { v: '+' }, { v: 'Net debt' }] });
    expect(math('(1 + r)^n')).toMatchObject({ m: 'sup', a: { m: 'paren' }, b: { v: 'n' } });
    expect(math('r_f + beta * ?')).toMatchObject({ c: [{ m: 'sub' }, {}, { v: 'β' }, {}, { m: 'blank' }] });
    expect(math('EV//EBITDA')).toMatchObject({ c: [{ v: 'EV' }, { v: '/' }, { v: 'EBITDA' }] });
    expect(math('sum(t = 1, n, CF_t / (1 + r)^t)')).toMatchObject({ m: 'sum', c: { m: 'frac' } });
    expect(math('$1,250.5m * 8% = $100m')).toMatchObject({ c: [{ m: 'num', v: '$1,250.5m' }, {}, { v: '8%' }, {}, { v: '$100m' }] });
  });
  it('keeps a number and its words together', () => {
    expect(math('2 million / 2.5')).toEqual({ m: 'frac', a: { m: 'row', c: [{ m: 'num', v: '2' }, { m: 'name', v: 'million' }] }, b: { m: 'num', v: '2.5' } });
    expect(math('600 miles / 3 hours = 200')).toMatchObject({ c: [{ m: 'frac', a: { c: [{ v: '600' }, { v: 'miles' }] }, b: { c: [{ v: '3' }, { v: 'hours' }] } }, { v: '=' }, { v: '200' }] });
    expect(math('2 max(a, b)')).toMatchObject({ c: [{ v: '2' }, { m: 'call', f: 'max' }] });
  });
  it('never throws on nonsense', () => { for (const s of ['', '/', '((', '^', 'a ^', '1 / ', ')(', '???', 'sum(']) expect(() => math(s)).not.toThrow(); });
});
