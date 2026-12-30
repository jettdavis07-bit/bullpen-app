import { describe, expect, it } from 'vitest';
import { reading } from '~/models/words';
import { Book } from '~/sheet/engine';
import { buildBook, cell, row, sheet } from '~/sheet/engine/write';

const made = buildBook({
  years: { past: [2026], ahead: [2027, 2028] },
  sheets: [
    sheet('Inputs', [cell('tax', 'Tax rate', 0.25, { style: 'percent', name: 'tax_rate' }), row('growth', 'Revenue growth', [0.1, 0], 'percent')]),
    sheet('Model', [
      row('revenue', 'Revenue', '=prev(revenue)*(1+growth)', { past: [100] }),
      row('costs', 'Costs', '=revenue', {}),
      row('profit', 'Profit', '=revenue-costs', { style: 'total' }),
      row('taxes', 'Taxes', '=MAX(0,profit)*tax'),
      row('sum', 'Sum so far', '=SUM(sofar(revenue))'),
    ]),
  ],
});
const book = new Book(made.data), say = (id: string, year: number) => { const r = reading(book, made.at(id, year))!; return { label: r.label, words: r.parts.map((p) => p.words).join(' '), numbers: r.parts.map((p) => p.number).join(' '), result: r.result }; };

describe('a formula, read out', () => {
  it('uses the words of the sheet, and names the year only when it is another one', () => {
    expect(say('revenue', 2027)).toEqual({ label: 'Revenue, 2027E', words: 'Revenue, 2026A × ( 1 + Revenue growth )', numbers: '100.0 × ( 1 + 10.0% )', result: '110.0' });
  });
  it('says 0 where the column shows a dash', () => {
    expect(book.text(made.at('profit', 2027)).trim()).toBe('-');
    expect(say('profit', 2027)).toMatchObject({ words: 'Revenue − Costs', numbers: '110.0 − 110.0', result: '0' });
    expect(say('taxes', 2028).numbers).toContain('0 )');
  });
  it('gives a named cell its name in words, and a range its two ends', () => {
    const b = new Book(made.data), at = { sheet: 'Model', row: 30, col: 3 };
    b.edit('Type', (e) => e.set(at, '=tax_rate*2'));
    expect(reading(b, at)!.parts.map((p) => p.words)).toEqual(['tax rate', '×', '2']); expect(say('taxes', 2027).words).toBe('MAX ( 0 ,  Profit ) × Tax rate');
    expect(say('sum', 2028)).toMatchObject({ words: expect.stringContaining('Revenue, 2027E to Revenue'), numbers: expect.stringContaining('2 cells') });
  });
  it('has nothing to read in a typed cell or an empty one', () => {
    expect(reading(book, made.at('growth', 2027))).toBeNull(); expect(reading(book, { sheet: 'Model', row: 60, col: 9 })).toBeNull();
  });
});
