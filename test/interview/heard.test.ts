import { describe, expect, it } from 'vitest';
import { numbersIn, saidFigure } from '~/interview/heard';

const values = (s: string) => numbersIn(s).map((h) => `${h.value}${h.mark}`);

describe('numbers in what someone said', () => {
  it.each<[string, string[]]>([
    ['It falls by $7.5 million', ['7.5m']],
    ['net income is down seven and a half million', ['7.5m']],
    ['seven point five million', ['7.5m']],
    ['about four hundred and eighty million dollars', ['480m']],
    ['four hundred eighty', ['480']],
    ['four eighty', ['480']],
    ['one fifty', ['150']],
    ['twenty five percent', ['25%']],
    ['twenty-five percent', ['25%']],
    ['one thousand two hundred', ['1200']],
    ['twelve hundred', ['1200']],
    ['a hundred', ['100']],
    ['a hundred and five', ['105']],
    ['1,250 million, or 1.25 billion', ['1250m', '1.25bn']],
    ['eight and a half times EBITDA', ['8.5x']],
    ['8.5x', ['8.5x']],
    ['fifty basis points', ['50bps']],
    ['400 plus 120 is 520, less 30 is 490', ['400', '120', '520', '30', '490']],
    ['I have no idea', []],
    ['one thing is that it is the one people use', []],
    ['ten percent of two hundred is twenty', ['10%', '200', '20']],
    ['fifteen, no, sixteen percent', ['15', '16%']],
    ['from 100 to 120', ['100', '120']],
    ['negative -4 million', ['-4m']],
    ['zero point five', ['0.5']],
  ])('%s', (said, want) => expect(values(said)).toEqual(want));
  it('says where each one stands', () => {
    const said = 'So it is about seven and a half million, I think', [h] = numbersIn(said);
    expect(said.slice(h.at, h.end)).toBe('seven and a half million');
  });
});

describe('checking a figure', () => {
  const ev = { label: 'Enterprise value', unit: 'usdm', answer: 480, traps: [{ value: 540, note: 'You added the cash. A buyer gets it back, so it comes off.' }] };
  it.each<[string, boolean]>([
    ['It is $480 million.', true], ['four eighty', true], ['So four hundred plus one ten less thirty, that is four hundred eighty.', true], ['0.48 billion', true], ['480', true], ['$540 million', false], ['four point eight', false], ['I am not sure', false], ['480 percent', false], ['481', true], ['484', false],
  ])('%s', (said, right) => expect(saidFigure(said, ev).right).toBe(right));
  it('knows the usual mistake behind a wrong one', () => {
    const c = saidFigure('I get 540 million', ev);
    expect(c).toMatchObject({ right: false, got: '$540m', words: '540 million', note: 'You added the cash. A buyer gets it back, so it comes off.' });
  });
  it('does not take the numbers in the question for an answer', () => {
    expect(saidFigure('You have 400 of equity and 110 of debt, so I would add them and then I am lost', ev, [400, 110, 30])).toEqual({ right: false });
  });
  it('reads percentages, multiples, prices and falls the way people say them', () => {
    expect(saidFigure('about fifteen percent', { label: 'IRR', unit: 'pct', answer: 0.149, within: { abs: 0.01 } }).right).toBe(true);
    expect(saidFigure('fifteen', { label: 'IRR', unit: 'pct', answer: 0.15 }).right).toBe(true);
    expect(saidFigure('eight and a half times', { label: 'Multiple', unit: 'x', answer: 8.5 }).right).toBe(true);
    expect(saidFigure('seven fifty a share', { label: 'Price', unit: 'ps', answer: 7.5 }).right).toBe(true);
    expect(saidFigure('seven fifty', { label: 'Value', unit: 'usdm', answer: 750 }).right).toBe(true);
    expect(saidFigure('It falls by seven and a half million', { label: 'Net income', unit: 'usdm', answer: -7.5 }).right).toBe(true);
    expect(saidFigure('It goes up by seven and a half million', { label: 'Net income', unit: 'usdm', answer: -7.5 }).right).toBe(false);
  });
});
