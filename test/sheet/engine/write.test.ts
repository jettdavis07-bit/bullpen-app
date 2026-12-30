import { describe, expect, it } from 'vitest';
import { runDcf } from '~/finance/dcf';
import { forecast } from '~/finance/forecast';
import { runLbo } from '~/finance/lbo';
import { totalBs, totalCf, totalIs } from '~/finance/statements';
import { Book } from '~/sheet/engine/book';
import { a1, cellsOf } from '~/sheet/engine/refs';
import { blanked, buildBook, cell, changed, entry, every, gap, row, section, sensitivity, sheet, table, words, type BookPlan, type Label, type Line, type Written } from '~/sheet/engine/write';
import { buyoutInput, buyoutModel, BUYOUT, ENTRY, EXIT } from './models/buyout';
import { DCF, dcfInput, dcfModel, FOREVER, RATES } from './models/dcf';
import { OTHERS } from './models/others';
import { DRIVERS, LAST, LINE, statementsModel } from './models/statements';

const number = (b: Book, at: Parameters<Book['value']>[0]): number => { const v = b.value(at); if (typeof v !== 'number') throw new Error(`${a1(at, { sheet: true })} holds ${JSON.stringify(v)}, from ${b.typed(at)}`); return v; };

describe('three statements', () => {
  const last = { label: '2026', is: totalIs(LAST.is), bs: totalBs(LAST.bs), cf: totalCf({}) };
  for (const average of [false, true]) it(`gives what forecast gives, with interest on ${average ? 'average' : 'opening'} balances`, () => {
    const m = statementsModel({ average }), b = new Book(m.data), years = forecast(last, DRIVERS, 5, { interest: average ? 'average' : 'opening', repay: LINE.repay, revolverLimit: LINE.limit, revolverRate: LINE.rate });
    expect(Math.max(...years.map((y) => y.bs.revolver))).toBeGreaterThan(20);
    expect(years[4].bs.revolver).toBeLessThan(years[2].bs.revolver);
    years.forEach((y, i) => {
      const of = (key: string) => number(b, m.at(key, 2027 + i)), pairs: [string, number][] = [
        ['revenue', y.is.revenue], ['gross_profit', y.is.grossProfit], ['ebitda', y.is.ebitda], ['ebit', y.is.ebit], ['interest_expense', y.is.interestExpense], ['interest_income', y.is.interestIncome], ['taxes', y.is.taxCurrent], ['net_income', y.is.netIncome],
        ['cash', y.bs.cash], ['receivables', y.bs.receivables], ['inventory', y.bs.inventory], ['ppe', y.bs.ppe], ['assets', y.bs.assets], ['revolver', y.bs.revolver], ['term_loan', y.bs.debt], ['retained', y.bs.retained], ['claims', y.bs.claims],
        ['cfo', y.cf.cfo], ['cfi', y.cf.cfi], ['cff', y.cf.cff], ['change', y.cf.change], ['balance_check', 0],
      ];
      for (const [key, want] of pairs) expect(of(key), `${key} in year ${i + 1}`).toBeCloseTo(want, 6);
    });
  });
});

describe('a DCF', () => {
  for (const mid of [false, true]) it(`gives what runDcf gives, ${mid ? 'mid-year' : 'at year end'}`, () => {
    const x = { ...DCF, mid }, m = dcfModel(x), b = new Book(m.data), want = runDcf(dcfInput(x));
    expect(number(b, m.at('price'))).toBeCloseTo(want.price!, 8);
    expect(number(b, m.at('ev'))).toBeCloseTo(want.ev, 6);
    want.years.forEach((y, i) => { expect(number(b, m.at('fcf', 2027 + i))).toBeCloseTo(y.flow, 8); expect(number(b, m.at('discount', 2027 + i))).toBeCloseTo(y.factor, 10); });
    const t = m.tables.prices;
    RATES.forEach((rate, r) => FOREVER.forEach((forever, c) => expect(number(b, { sheet: t.sheet, row: t.top + 1 + r, col: t.left + 1 + c }), `${rate} and ${forever}`).toBeCloseTo(runDcf(dcfInput({ ...x, rate, forever })).price!, 8)));
  });
});

describe('a buyout', () => {
  for (const average of [false, true]) it(`gives what runLbo gives, with interest on ${average ? 'average' : 'opening'} balances`, () => {
    const x = { ...BUYOUT, average }, m = buyoutModel(x), b = new Book(m.data), want = runLbo(buyoutInput(x));
    expect(number(b, m.at('sponsor'))).toBeCloseTo(want.opening.sponsor, 8);
    expect(number(b, m.at('uses'))).toBeCloseTo(want.opening.total, 8);
    want.years.forEach((y, i) => {
      const of = (key: string) => number(b, m.at(key, `Year ${i + 1}`));
      for (const [key, w] of [['ebitda', y.ebitda], ['interest', y.interest], ['taxes', y.tax], ['net_income', y.netIncome], ['debt', y.debt], ['cash', y.cash], ['swept', y.loans[1].swept], ['term_end', y.loans[1].closing]] as const) expect(of(key), `${key} in year ${i + 1}`).toBeCloseTo(w, 6);
    });
    expect(number(b, m.at('irr'))).toBeCloseTo(want.irr!, 9);
    const t = m.tables.returns;
    ENTRY.forEach((multiple, r) => EXIT.forEach((exitMultiple, c) => expect(number(b, { sheet: t.sheet, row: t.top + 1 + r, col: t.left + 1 + c })).toBeCloseTo(runLbo(buyoutInput({ ...x, multiple, exitMultiple })).irr!, 7)));
  });
});

describe('four smaller models, worked by hand', () => {
  const at = (name: string, key: string, column?: Label) => { const w = OTHERS[name]; return number(new Book(w.data), w.at(key, column)); };
  it('comparable companies', () => {
    // Enterprise value over EBITDA: 5000/500, 1260/140, 1690.4/190 and 4005/420. The median is halfway between the second and the third.
    const median = (1260 / 140 + 4005 / 420) / 2;
    expect([at('comps', 'med', 'x'), at('comps', 'elm_px'), at('comps', 'high', 'pe')]).toEqual([median, (85 * median - 120) / 22, 18.5 / 0.9].map((x) => expect.closeTo(x, 10)));
  });
  it('a loan by month', () => {
    const pay = (12 * 0.0075) / (1 - 1.0075 ** -12);
    expect([at('loan', 'pay'), at('loan', 'sum', 'prin'), at('loan', 'paid', 'm12'), at('loan', 'open', 'm2')]).toEqual([pay, 12, 12 * pay - 12, 12 - (pay - 0.09)].map((x) => expect.closeTo(x, 10)));
  });
  it('quarters and a merger', () => {
    expect(at('quarters', 'ar', 'Q4 27')).toBeCloseTo((420 * 0.3 * 4 * 45) / 365, 10);
    // $52 a share for 50m shares is $2,600m: 16.25m new shares at $80, and $1,300m of debt that costs $68.25m after tax.
    expect(at('merger', 'acc', 2027)).toBeCloseTo((900 + 110 + 15 - 68.25) / 216.25 / 4.5 - 1, 10);
    const t = OTHERS.merger.tables.grid;
    // No stock and a 20% premium: $2,400m of debt.
    expect(number(new Book(OTHERS.merger.data), { sheet: t.sheet, row: t.top + 1, col: t.left + 1 })).toBeCloseTo((1025 - 2400 * 0.07 * 0.75) / 200 / 4.5 - 1, 10);
  });
});

/** What a cell says, by its key. */
const says = (m: Written, key: string, column?: Label): unknown => { const at = m.at(key, column); return m.data.sheets.find((x) => x.name === at.sheet)!.cells[a1(at)]?.[0] ?? null; };
const looks = (m: Written, key: string, column?: Label) => new Book(m.data).look(m.at(key, column));
const years = { past: [2025, 2026], ahead: [2027, 2028, 2029] };
const plan = (...lines: Line[]): BookPlan => ({ years, sheets: [sheet('Model', lines)] });

describe('formulas written with keys', () => {
  const m = buildBook({
    years,
    sheets: [
      sheet("Bob's inputs", [cell('tax', 'Tax', 0.25, 'percent'), row('growth', 'Growth', [0.1, 0.2, 0.3], 'percent')]),
      sheet('Model', [
        row('sales', 'Sales', '=prev(sales)*(1+growth)', { past: [80, 100] }),
        row('costs', 'Costs', '=-0.6*sales'),
        row('fees', 'Fees', [-1, -2, -3]),
        row('profit', 'Profit', '=sum(sales:fees)*(1-tax)', 'total'),
        row('two_back', 'Two years back', '=prev(sales, 2)'),
        row('coming', 'Next year', '=next(sales)', { only: [2027, 2028] }),
        row('running', 'So far', '=SUM(sofar(profit))'),
        row('share', 'Share of the total', '=sales/SUM(ahead(sales))+0*AVERAGE(past(sales))'),
        row('since', 'Since the start', '=sales/first(sales)*at(sales, 2026)/last(sales)'),
        row('when', 'When', '=IF(year>2027,"sales and costs","")', 'text'),
        cell('best', 'Best year', '=MAX(all(sales))'),
        cell('again', 'Again', '=bob_s_inputs.tax+best'),
      ]),
    ],
  });
  it('come out as a person would have typed them', () => {
    const want: [string, Label | undefined, unknown][] = [
      ['sales', 2026, 100], ['sales', 2027, "=D5*(1+'Bob''s inputs'!E6)"], ['sales', 2029, "=F5*(1+'Bob''s inputs'!G6)"], ['costs', 2025, '=-0.6*C5'], ['costs', 2028, '=-0.6*F5'], ['profit', 2028, "=SUM(F5:F7)*(1-'Bob''s inputs'!$C$5)"],
      ['two_back', 2027, '=C5'], ['coming', 2028, '=G5'], ['running', 2027, '=SUM($E8:E8)'], ['running', 2029, '=SUM($E8:G8)'], ['share', 2028, '=F5/SUM($E5:$G5)+0*AVERAGE($C5:$D5)'], ['since', 2028, '=F5/$E5*$D5/$G5'],
      ['when', 2028, '=IF(F4>2027,"sales and costs","")'], ['best', undefined, '=MAX(C5:G5)'], ['again', undefined, "='Bob''s inputs'!C5+C15"],
    ];
    for (const [key, column, typed] of want) expect(says(m, key, column), `${key} ${column ?? ''}`).toBe(typed);
    expect(new Book(m.data).value(m.at('running', 2029))).toBeCloseTo(0.75 * (0.4 * (110 + 132 + 171.6) - 6), 10);
  });
  it('go into past years only where everything they read is there', () => {
    expect(m.cells('costs').map((r) => a1(r))).toEqual(['C6', 'D6', 'E6', 'F6', 'G6']);
    expect(m.cells('profit').map((r) => a1(r))).toEqual(['E8', 'F8', 'G8']); // no fees in the past
    expect(m.cells('two_back').map((r) => a1(r))).toEqual(['E9', 'F9', 'G9']);
    expect(m.cells('coming').map((r) => a1(r))).toEqual(['E10', 'F10']);
    const own = buildBook(plan(row('a', 'A', [1, 2, 3, 4, 5]), row('b', 'B', '=a*2', { past: '=a*3' }), row('c', 'C', '=a', { only: 'past' })));
    expect([says(own, 'b', 2026), says(own, 'b', 2027), says(own, 'c', 2025), own.cells('c').length]).toEqual(['=D5*3', '=E5*2', '=C5', 2]);
  });
  it('follow years by name when a sheet runs on others', () => {
    const q = buildBook({ years, sheets: [sheet('Year', [row('a', 'A', [1, 2, 3])]), sheet('Late', [row('b', 'B', '=a*2+first(a)')], { years: { ahead: [2028, 2029] } })] });
    expect([says(q, 'b', 2028), says(q, 'b', 2029)]).toEqual(['=Year!F5*2+Year!$E5', '=Year!G5*2+Year!$E5']);
    expect(says(q, 'late.year', 2028)).toBe(2028);
    expect(says(q, 'late.year', 2029)).toBe('=C4+1');
  });
});

describe('what a model looks like', () => {
  const m = buildBook({
    years,
    sheets: [
      sheet('Inputs', [section('Rates'), cell('tax', 'Tax rate', 0.25, { style: 'percent', name: 'tax_rate', note: 'Federal and state.' }), words('Sales are typed.'), row('sales', 'Sales', [1, 2, 3, 4, 5])]),
      sheet('Model', [row('linked', 'Sales, from the inputs', '=sales'), row('mixed', 'After tax', '=linked*(1-tax)', 'total'), gap(), cell('open', 'To fill in', null), row('off', 'Off by', '=0*mixed', 'check'), section('End'), cell('word', 'A word', '=not a formula'.slice(1), 'text')], { widths: { C: 20 }, subtitle: '' }),
      sheet('Words', [row('t', 'Term', [7, 8], 'total multiple')], { years: { ahead: ['Opening', 'Closing'] } }),
    ],
  }), [inputs, model, third] = m.data.sheets;
  it('has a title, the years once, and headings', () => {
    expect([inputs.cells.A1[0], model.cells.A1[0], inputs.cells.A2[0], model.cells.A2]).toEqual(['Inputs', 'Model', '$ in millions unless the units say otherwise', [null, expect.any(Number)]]);
    expect(['C4', 'D4', 'E4'].map((at) => inputs.cells[at][0])).toEqual([2025, '=C4+1', '=D4+1']);
    expect(model.cells.E4[0]).toBe('=Inputs!E4');
    const b = new Book(m.data);
    expect([b.text(m.at('inputs.year', 2026)).trim(), b.text(m.at('model.year', 2027)).trim()]).toEqual(['2026A', '2027E']);
    expect(inputs.freeze).toBe('C5');
    expect([inputs.cells.A5[0], inputs.cells.B6[0], inputs.cells.B8[0], model.cells.A11[0]]).toEqual(['Rates', '%', '$m', 'End']);
    expect(third.cells.B5?.[0] ?? null).toBe('x');
    // The band runs across the whole sheet, also over a heading with no words in it.
    for (const at of ['A4', 'B4', 'C4', 'D4']) expect(b.look({ sheet: 'Words', row: 3, col: 'ABCD'.indexOf(at[0]) }).fill, at).toBe('navy');
    // So does the rule above a total, over the unit it does not have and the years it leaves out.
    const some = new Book(buildBook(plan(row('fees', 'Fees', [1, 2, 3]), row('net', 'Net', '=fees', 'total'), row('one', 'One year', '=fees', { only: [2027], style: 'total', unit: '' }))).data);
    for (const [r, c] of [[5, 1], [5, 2], [5, 3], [5, 4], [6, 1], [6, 2], [6, 6]]) expect(some.look({ sheet: 'Model', row: r, col: c }).top, `${r},${c}`).toBe('thin');
    expect(some.value({ sheet: 'Model', row: 5, col: 2 })).toBeNull();
    expect(new Book(buildBook(plan(cell('mid', 'Mid-year', 0, 'switch'))).data).text({ sheet: 'Model', row: 3, col: 2 }).trim()).toBe('0');
  });
  it('has blue, black and green by itself, with formats, names, notes and widths', () => {
    expect([looks(m, 'tax').ink, looks(m, 'sales', 2027).ink, looks(m, 'linked', 2027).ink, looks(m, 'mixed', 2027).ink, looks(m, 'open').ink]).toEqual(['blue', 'blue', 'green', undefined, undefined]);
    expect([looks(m, 'tax').num, looks(m, 'mixed', 2027).bold, looks(m, 'mixed', 2027).top]).toEqual(['0.0%_);(0.0%)', true, 'thin']);
    expect(m.data.names).toEqual({ tax_rate: 'Inputs!$C$6' });
    expect(inputs.notes).toEqual({ A6: 'Federal and state.' });
    expect([model.widths!.C, model.widths!.D, model.widths!.B]).toEqual([20, 11, 8]);
    expect(says(m, 'word')).toBe('not a formula');
  });
});

describe('tables', () => {
  const comps = buildBook({
    sheets: [sheet('Comps', [
      table('set', 'Company', [{ key: 'price', label: 'Price', style: 'price' }, { key: 'shares', label: 'Shares', style: 'shares' }, { key: 'cap', label: 'Market value', formula: '=price*shares' }, { key: 'so_far', label: 'Running total', formula: '=SUM(sofar(cap))' }, { key: 'weight', label: 'Weight', formula: '=cap/SUM(all(cap))', style: 'percent' }, { key: 'remark', label: 'Remark', style: 'text' }],
        [entry('alder', 'Alder', [10, 5, 'Largest']), entry('birch', 'Birch', { price: 20, shares: 1 }), entry('cedar', 'Cedar', { cap: 30 })],
        [{ key: 'mid', label: 'Median', formula: '=MEDIAN(column)', columns: ['cap', 'price'] }, { key: 'gap_to', label: 'Alder over the median', formula: '=alder/mid-1', columns: ['cap'], style: 'percent' }]),
      cell('pick', 'Alder', '=at(alder, cap)+first(cap)+SUM(all(cap))'),
    ])],
  });
  it('refer to the same record, to all of them and to one', () => {
    const want: [string, Label | undefined, unknown][] = [
      ['alder', 'cap', '=C5*D5'], ['cap', 'birch', '=C6*D6'], ['cedar', 'cap', 30], ['birch', 'remark', null], ['alder', 'so_far', '=SUM(E$5:E5)'], ['cedar', 'so_far', '=SUM(E$5:E7)'], ['birch', 'weight', '=E6/SUM(E$5:E$7)'],
      ['mid', 'cap', '=MEDIAN(E5:E7)'], ['mid', 'price', '=MEDIAN(C5:C7)'], ['gap_to', 'cap', '=E5/E8-1'], ['pick', undefined, '=E5+E5+SUM(E5:E7)'],
    ];
    for (const [key, column, typed] of want) expect(says(comps, key, column), `${key} ${column ?? ''}`).toBe(typed);
    const b = new Book(comps.data);
    expect([b.value(comps.at('mid', 'cap')), b.value(comps.at('so_far', 'cedar')), b.value(comps.at('pick'))]).toEqual([30, 100, 200]);
    expect(comps.cells('cap').map((r) => a1(r))).toEqual(['E5', 'E6', 'E7', 'E8', 'E9']);
  });
  it('of answers sit where Excel wants them, with the case of today marked', () => {
    const m = buildBook({ sheets: [sheet('S', [cell('a', 'First', 2), cell('b', 'Second', 3), cell('c', 'Product', '=a*b'), cell('d', 'Sum', '=a+b'), sensitivity('two', 'Both', { of: 'c', across: ['a', [1, 2]], down: ['b', [3, 4, 5]] }), sensitivity('one', 'One', { of: ['c', 'd'], down: ['a', [1, 2]] })])] }), b = new Book(m.data);
    expect(m.data.sheets[0].tables).toEqual([{ at: 'B11:D14', rowInput: 'C4', colInput: 'C5' }, { at: 'B18:D20', colInput: 'C4' }]);
    const block = (key: string) => [...cellsOf(m.tables[key])].map((at) => b.value(at));
    expect(block('two')).toEqual([6, 1, 2, 3, 3, 6, 4, 4, 8, 5, 5, 10]);
    expect(block('one')).toEqual([null, 6, 5, 1, 3, 4, 2, 6, 5]);
    expect([b.look({ sheet: 'S', row: 11, col: 3 }).fill, b.look({ sheet: 'S', row: 11, col: 2 }).fill]).toEqual(['grey', undefined]);
  });
});

describe('a mistake in a plan', () => {
  const input = (...lines: Line[]) => () => buildBook({ years, sheets: [sheet('Inputs', [cell('tax', 'Tax', 0.25)]), sheet('Model', [row('sales', 'Sales', '=prev(sales)+1', { past: [1, 2] }), ...lines]), sheet('Other', [cell('twice', 'A', 1)]), sheet('More', [cell('twice', 'A', 1)])] });
  const wrong: [string, () => unknown, string][] = [
    ['a key nobody has', input(row('x', 'X', '=slaes*2')), '"x" in 2025A on the sheet "Model" points at "slaes", and nothing has that key. Did you mean "sales"?'],
    ['a key on two sheets', input(row('x', 'X', '=twice')), 'which is on the sheets "Other" and "More". Say which one, as in other.twice.'],
    ['a sheet nobody has', input(row('x', 'X', '=input.tax')), 'there is no sheet called "input". Did you mean "inputs"?'],
    ['a key used twice', input(row('sales', 'Sales', '=1')), 'Two lines on the sheet "Model" have the key "sales".'],
    ['a key that is a word of the language', input(row('last', 'Last', '=1')), '"last" on the sheet "Model" cannot be a key, because it means something else in a formula.'],
    ['a key with capitals', input(row('EBITDA', 'EBITDA', '=1')), '"EBITDA" on the sheet "Model" cannot be a key.'],
    ['too few numbers', input(row('x', 'X', [1, 2])), '"x" on the sheet "Model" has 2 numbers for 3 years ahead.'],
    ['a line of years in one cell', input(cell('x', 'X', '=sales')), 'points at "sales", which has a number for every year. Say which one: first(sales), last(sales), at(sales, 2027), or ahead(sales) for all of them.'],
    ['prev of a single cell', input(row('x', 'X', '=prev(tax)')), '"tax" is a single cell, so its key is enough.'],
    ['an empty cell', input(row('x', 'X', [1, 2, 3], { only: [2027] }), row('y', 'Y', '=x')), '"y" in 2028E on the sheet "Model" reads "x" in 2028E, and there is nothing there.'],
    ['a year before the first', input(row('x', 'X', '=prev(sales, 3)')), '"x" in 2027E on the sheet "Model" reads prev(sales, 3), and there is no column for that.'],
    ['a year nobody has', input(cell('x', 'X', '=at(sales, 2040)')), 'points at 2040 of "sales", and there is no such year.'],
    ['a cell by its place', input(row('x', 'X', '=C5')), 'points at C5 by its place. Point at a line by its key'],
    ['a dollar sign', input(row('x', 'X', '=$C$5')), 'has a dollar sign in its formula.'],
    ['a function nobody has', input(row('x', 'X', '=SUMM(sales)')), 'uses the function SUMM, which does not exist here.'],
    ['a missing bracket', input(row('x', 'X', '=(sales+1')), 'has a formula Excel cannot read.'],
    ['an input with a formula', input(row('x', 'X', '=sales', 'input')), 'says it is an input, and it has a formula.'],
    ['a link to its own sheet', input(row('x', 'X', '=sales', 'link')), 'says it is a link, and it reads its own sheet.'],
    ['a formula without its sign', input(row('x', 'X', 'sales')), 'has to start with an equals sign.'],
    ['a name Excel would not take', input(cell('x', 'X', 1, { name: 'tax1' })), '"tax1" cannot be the name of the cell "x"'],
    ['a table that changes an input elsewhere', input(cell('x', 'X', '=tax'), sensitivity('t', 'T', { of: 'x', down: ['tax', [1, 2]] })), 'Excel needs both on the same sheet.'],
    ['a column nobody has', input(table('t', 'T', [{ key: 'ev', label: 'EV' }], [entry('alder', 'Alder', { eb: 1 })])), '"alder" in the table "t" has something for the column "eb", and there is no such column.'],
    ['a record without the number it needs', input(table('t', 'T', [{ key: 'price', label: 'Price' }, { key: 'cap', label: 'Cap', formula: '=price*2' }], [entry('alder', 'Alder')])), '"alder, cap" on the sheet "Model" reads "price", and there is nothing there.'],
    ['a sheet name Excel would not take', () => buildBook({ sheets: [sheet('P&L / BS', [])] }), 'A sheet cannot be called "P&L / BS". A sheet name cannot have any of these in it'],
    ['two sheets with one name', () => buildBook({ sheets: [sheet('A b', []), sheet('A B', [])] }), 'Two sheets are called "A B".'],
    ['no years', () => buildBook({ sheets: [sheet('A', [row('x', 'X', [1])])] }), 'has rows that run across the years, and the book has no years.'],
    ['a key asked for that is not there', () => buildBook(plan(cell('tax', 'Tax', 1))).at('taxes'), 'Nothing in this book has the key "taxes". Did you mean "tax"?'],
    ['a row asked for without a year', () => buildBook(plan(row('sales', 'S', every(3, 1)))).at('sales'), `"sales" has more than one cell. Say which one, as in at('sales', 2027).`],
  ];
  for (const [what, go, say] of wrong) it(`stops with a clear sentence: ${what}`, () => expect(go).toThrow(say));
});

describe('blanks', () => {
  const m = buildBook(plan(cell('tax', 'Tax', 0.25), row('sales', 'Sales', '=prev(sales)*2', { past: [1, 2] }), row('net', 'Net', '=sales*(1-tax)', 'total')));
  const lab = blanked(m, ['net', ['sales', 2028]], { lock: true }), b = new Book(lab.data);
  it('take out formulas, turn yellow, and keep everything else', () => {
    expect(lab.blanks.map((r) => a1(r))).toEqual(['C7', 'D7', 'E7', 'F7', 'G7', 'F6']);
    for (const r of lab.blanks) { expect(b.typed(r)).toBe(''); expect(b.look(r)).toMatchObject({ fill: 'yellow', num: '#,##0.0_);(#,##0.0);"-"_)' }); }
    expect([b.look(lab.blanks[0]).bold, says(lab, 'sales', 2027), says(lab, 'sales', 2026)]).toEqual([true, '=D6*2', 2]);
    expect([says(m, 'net', 2027), new Book(m.data).look(m.at('net', 2027)).fill]).toEqual(['=E6*(1-$C$5)', undefined]);
    // Taking a whole line of formulas out leaves the numbers somebody typed.
    expect(blanked(m, ['sales']).blanks.map((r) => a1(r))).toEqual(['E6', 'F6', 'G6']);
  });
  it('are the only cells a person can fill in', () => {
    const open = lab.blanks[0], filled = lab.at('sales', 2027);
    const tryIt = (at: typeof open) => { const c = new Book(lab.data); try { c.edit('Type', (e) => { e.type(at, '=1'); }); } catch { /* refused */ } return c.typed(at); };
    expect([tryIt(open), tryIt(filled), tryIt(m.at('tax'))]).toEqual(['=1', '=D6*2', '0.25']);
  });
  it('can be a wrong formula to find', () => {
    const at = m.at('net', 2028), bad = changed(m, at, '=F6*(1+$C$5)');
    expect([new Book(bad.data).value(at), new Book(m.data).value(at)]).toEqual([10, 6]);
    expect(new Book(bad.data).look(at)).toEqual(new Book(m.data).look(at));
  });
});
