import { describe, expect, it } from 'vitest';
import { Book } from '~/sheet/engine/book';
import { flex as flexed, mark as marked, score, shaken, type Mark } from '~/sheet/engine/grade';
import { ref } from '~/sheet/engine/refs';
import { blanked, changed, type Content, type Label, type Written } from '~/sheet/engine/write';
import { problems } from '../../helpers/text';
import { buyoutModel, BUYOUT } from './models/buyout';
import { DCF, dcfModel } from './models/dcf';
import { statementsModel } from './models/statements';

/** Every sentence goes through the writing rules on its way out. */
const spoken = <T extends { say: string }>(xs: T[]): T[] => { expect(xs.flatMap((x) => problems(x.say))).toEqual([]); return xs; };
const mark: typeof marked = (...a) => spoken(marked(...a));
const flex: typeof flexed = (...a) => { const r = spoken(flexed(...a)); r.forEach((x) => spoken(x.flaws)); return r; };
type Plant = [key: string, column: Label | undefined, typed: Content];
const plant = (w: Written, ...plants: Plant[]): Written => plants.reduce((x, [key, column, typed]) => changed(x, x.at(key, column), typed), w);
/** Marks some cells of a book with mistakes in it against the finished one. */
const marks = (w: Written, plants: Plant[], asked: [key: string, column?: Label][]): Mark[] => mark(new Book(plant(w, ...plants).data), new Book(w.data), asked.map(([key, column]) => ({ at: w.at(key, column) })));
const every = (w: Written) => w.data.sheets.flatMap((s) => Object.entries(s.cells).filter(([, [typed]]) => typeof typed === 'string' && typed.startsWith('=')).map(([at]) => ({ at: ref(at, s.name) })));

describe('mark', () => {
  for (const [name, w] of Object.entries({ statements: statementsModel(), loop: statementsModel({ average: true }), dcf: dcfModel(), buyout: buyoutModel({ ...BUYOUT, average: true }) })) {
    it(`gives a finished model full marks: ${name}`, () => {
      const checks = every(w), all = mark(new Book(w.data), new Book(w.data), checks);
      expect(all.every((m) => m.verdict === 'right')).toBe(true);
      expect(score(all)).toEqual({ earned: checks.length, worth: checks.length });
    });
  }

  it('says what belongs in an empty cell', () => {
    const w = statementsModel(), b = blanked(w, ['ebitda', ['net_income', 2027]]);
    const [a, c, d] = mark(new Book(b.data), new Book(w.data), [{ at: w.at('ebitda', 2027) }, { at: w.at('net_income', 2027) }, { at: w.at('net_income', 2028) }]);
    expect([a.verdict, c.verdict, d.verdict]).toEqual(['blank', 'blank', 'carried']);
    expect(a.say).toBe('EBITDA, 2027E is still empty. The finished model has `=D8-SUM(D9:D11)`, which gives 237.6.');
    expect(d.say).toMatch(/because EBITDA, 2028E \(`E12`\) is still empty/);
    expect(d.cause).toEqual(w.at('ebitda', 2028));
  });

  it('gives credit for a carried error and names the cell that caused it', () => {
    const w = statementsModel(), [revenue, cogs, income, before, assets] = marks(w, [['revenue', 2028, '=D6*(1+Inputs!D22)']], [['revenue', 2028], ['cogs', 2028], ['net_income', 2030], ['net_income', 2027], ['assets', 2031]]);
    expect(revenue).toMatchObject({ verdict: 'wrong', earned: 0, worth: 1 });
    expect(revenue.say).toMatch(/^Revenue, 2028E comes to 1,452\.0\. The finished model reads Revenue growth, 2028E \(`Inputs!E22`\) here, and yours reads Revenue growth, 2027E \(`Inputs!D22`\)\. The finished model has `=D6\*\(1\+Inputs!E22\)`, which gives 1,478\.4\.$/);
    for (const m of [cogs, income, assets]) expect(m).toMatchObject({ verdict: 'carried', earned: 1, cause: w.at('revenue', 2028) });
    expect(cogs.say).toBe('Cost of goods sold, 2028E has the right formula. The number is off only because Revenue, 2028E (`E6`) is wrong. You keep the points.');
    expect(before.verdict).toBe('right');
  });

  it('finds an input that was typed wrong, through a loop', () => {
    const w = statementsModel({ average: true }), all = marks(w, [['loan_rate', undefined, 0.08]], [['net_income', 2027], ['cash', 2031], ['interest_expense', 2029], ['loan_rate', undefined]]);
    for (const m of all.slice(0, 3)) expect(m).toMatchObject({ verdict: 'carried', cause: w.at('loan_rate') });
    expect(all[3]).toMatchObject({ verdict: 'wrong', say: 'Interest rate on the term loan comes to 8.0%. It should be 7.0%.' });
  });

  it('does not carry a cell that has a mistake of its own as well', () => {
    const [m] = marks(statementsModel(), [['revenue', 2028, '=D6*(1+Inputs!D22)'], ['taxes', 2028, '=E18*Inputs!$C$7']], [['taxes', 2028]]);
    expect(m).toMatchObject({ verdict: 'wrong', earned: 0 });
    expect(m.say).toMatch(/Some of what goes into it is off as well\.$/);
  });

  it('gives half for the right number typed in, and nothing for a wrong one', () => {
    const w = dcfModel(), right = new Book(w.data).value(w.at('ev')) as number, [a] = marks(w, [['ev', undefined, right]], [['ev']]), [b] = marks(w, [['ev', undefined, 1700]], [['ev']]), [c] = marks(w, [['ev', undefined, `=${right}`]], [['ev']]);
    expect([a.verdict, a.earned, b.verdict, b.earned, c.verdict]).toEqual(['typed', 0.5, 'wrong', 0, 'typed']);
    expect(a.say).toMatch(/^Enterprise value has the right number, and it is typed\./);
    expect(b.say).toMatch(/is a typed 1,700\.0 where a formula was asked for/);
    expect(mark(new Book(plant(w, ['ev', undefined, right]).data), new Book(w.data), [{ at: w.at('ev'), typed: true, worth: 3 }])[0]).toMatchObject({ verdict: 'right', earned: 3 });
  });

  it('accepts another way of writing the same formula, and cells a person added', () => {
    const w = statementsModel(), b = new Book(plant(w, ['ebitda', 2028, '=E8-E9-E10-E11'], ['revenue', 2029, '=J6+J7']).data);
    b.edit('Helpers', (e) => { e.set(ref('Model!J6'), '=E6'); e.set(ref('Model!J7'), '=E6*Inputs!F22'); });
    expect(mark(b, new Book(w.data), [{ at: w.at('ebitda', 2028) }, { at: w.at('revenue', 2029) }]).map((m) => m.verdict)).toEqual(['right', 'right']);
    // With the year before wrong, the helper cells are looked through and the credit stays.
    b.edit('Break', (e) => e.set(w.at('revenue', 2028), 1500));
    expect(mark(b, new Book(w.data), [{ at: w.at('revenue', 2029) }])[0]).toMatchObject({ verdict: 'carried', cause: w.at('revenue', 2028) });
  });

  it('says what went wrong where it can tell', () => {
    const say = (w: Written, p: Plant) => marks(w, [p], [[p[0], p[1]]])[0].say;
    expect(say(statementsModel(), ['cf_receivables', 2028, '=E24-D24'])).toMatch(/The size is right and the sign is the wrong way round\./);
    expect(say(statementsModel(), ['revenue', 2028, '=D6*(1+Inputs!E22)*1000'])).toMatch(/It is 1,000 times too big, so check the units\./);
    expect(say(statementsModel(), ['net_income', 2029, '=E18-E19'])).toMatch(/That is Net income, 2028E \(`E20`\), one column to the left\./);
    expect(say(statementsModel(), ['cff', 2028, '=E56+E57'])).toMatch(/The finished model reads Dividends paid, 2028E \(`E58`\) here, and yours does not\./);
    expect(say(statementsModel(), ['ebit', 2028, '=E12-E13+E14'])).toMatch(/It reads the right cells, so check the signs and the brackets\./);
    expect(say(dcfModel(), ['price', undefined, '=C40/0'])).toMatch(/It shows #DIV\/0!\./);
    expect(say(dcfModel(), ['ev', undefined, '=C34+C35'])).toMatch(/reads Present value of the terminal value \(`C36`\) here, and yours reads Terminal value \(`C35`\)\./);
  });

  it('lets rounding to the digits shown pass, and nothing bigger', () => {
    const w = dcfModel(), verdict = (typed: string) => marks(w, [['equity', undefined, typed]], [['equity']])[0].verdict;
    expect(verdict('=ROUND(SUM(C37:C39),1)')).toBe('right');
    expect(verdict('=SUM(C37:C39)+C12/480')).toBe('wrong');
  });
  it('does not let rounding hide a small number that is off', () => {
    const book = (formula: string) => new Book({ v: 1, sheets: [{ name: 'S', cells: { A1: [20], B1: [10], C1: [formula, 0] }, looks: [{ num: '0.0"x"' }] }] });
    const verdict = (formula: string) => mark(book(formula), book('=A1/B1'), [{ at: ref('S!C1') }])[0].verdict;
    // 2.04x shows as 2.0x too, and 2% is more than rounding.
    expect([verdict('=A1/B1+A1/500'), verdict('=A1/B1+A1/2500')]).toEqual(['wrong', 'right']);
  });
});

describe('flex', () => {
  const run = (w: Written, ...plants: Plant[]) => flex(new Book(plant(w, ...plants).data), new Book(w.data))[0];
  for (const [name, w] of Object.entries({ statements: statementsModel(), loop: statementsModel({ average: true }), dcf: dcfModel({ ...DCF, mid: true }), buyout: buyoutModel() })) {
    it(`finds nothing in a finished model: ${name}`, () => expect(run(w)).toMatchObject({ works: true, flaws: [] }));
  }

  it('finds a number typed over a formula, and counts what only follows', () => {
    const w = statementsModel(), typed = new Book(w.data).value(w.at('sga', 2029)) as number, r = run(w, ['sga', 2029, typed]);
    expect(r.works).toBe(false);
    expect(r.flaws).toHaveLength(1);
    expect(r.flaws[0]).toMatchObject({ kind: 'typed', at: w.at('sga', 2029) });
    expect(r.flaws[0].say).toBe('SG&A, 2029E (`F9`) stays at 295.4 when the inputs change, because it is typed. Put the formula back: `=F6*Inputs!F24`.');
    expect(r.say).toMatch(/^With every input a little different, \d+ cells that were right go wrong\. 1 cell causes it, and the other \d+ only follow\.$/);
  });
  it('finds a number inside a formula that happens to be right today', () => {
    const w = statementsModel(), r = run(w, ['revenue', 2028, '=D6*1.12']);
    expect(r.flaws).toHaveLength(1);
    expect(r.flaws[0]).toMatchObject({ kind: 'number inside', at: w.at('revenue', 2028) });
    expect(r.flaws[0].say).toMatch(/has 1\.12 typed inside its formula, so that part never changes/);
  });
  it('finds a formula that reads the wrong cell while two cells hold the same number', () => {
    const w = statementsModel(), r = run(w, ['rd', 2029, '=F6*Inputs!E25'], ['capex', 2030, '=G6*Inputs!G27']);
    expect(r.flaws).toHaveLength(1);
    expect(r.flaws[0]).toMatchObject({ kind: 'wrong cell', at: w.at('rd', 2029) });
    expect(r.flaws[0].say).toMatch(/It reads Research, share of revenue, 2028E \(`Inputs!E25`\) and should read Research, share of revenue, 2029E \(`Inputs!F25`\)\. The two hold the same number today\./);
  });
  it('points at what was wrong before when that is the cause', () => {
    // A typed cost that is a tenth off. It is wrong today, and taxes, which take a quarter of it, still show the right number.
    const w = statementsModel(), r = run(w, ['sga', 2029, (new Book(w.data).value(w.at('sga', 2029)) as number) + 0.1]);
    expect(r.works).toBe(false);
    expect(r.flaws).toEqual([]);
    expect(r.say).toMatch(/were right go wrong\. They rest on a number that was already wrong, so put that right first\.$/);
  });
  it('finds one typed over inside a loop', () => {
    const w = statementsModel({ average: true }), typed = new Book(w.data).value(w.at('interest_expense', 2028)) as number, r = run(w, ['interest_expense', 2028, typed]);
    expect(r.flaws.map((f) => f.at)).toEqual([w.at('interest_expense', 2028)]);
  });
  it('leaves both books alone, takes tries of its own, and accepts another way of writing a formula', () => {
    const w = dcfModel(), book = new Book(plant(w, ['pv', 2028, '=E27/(1+$C$6)^E30']).data), key = new Book(w.data), before = JSON.stringify([book.toData(), key.toData(), book.value(w.at('price'))]);
    const [a, b] = flex(book, key, [{ label: 'a discount rate of 12%', set: [[w.at('wacc'), 0.12]] }, shaken(key)]);
    expect([a.works, b.works, a.say]).toEqual([true, true, 'With a discount rate of 12%, everything that was right stays right.']);
    expect(JSON.stringify([book.toData(), key.toData(), book.value(w.at('price'))])).toBe(before);
  });
});
