import { describe, expect, it } from 'vitest';
import { Book } from '~/sheet/engine/book';
import { a1, range, ref } from '~/sheet/engine/refs';
import { review, type Finding, type FindingKind } from '~/sheet/engine/review';
import type { BookData, Look } from '~/sheet/engine/types';
import { isErr } from '~/sheet/engine/values';
import { changed, type Content, type Label, type Written } from '~/sheet/engine/write';
import { problems } from '../../helpers/text';
import { buyoutModel, BUYOUT } from './models/buyout';
import { DCF, dcfModel } from './models/dcf';
import { OTHERS } from './models/others';
import { statementsModel } from './models/statements';

/** Every sentence goes through the writing rules on its way out. */
const found = (w: Written | BookData): Finding[] => { const fs = review(new Book('data' in w ? w.data : w)); expect(fs.flatMap((f) => problems(f.say))).toEqual([]); return fs; };
const kinds = (fs: readonly Finding[]): FindingKind[] => fs.map((f) => f.kind);
const all = (fs: readonly Finding[]): string => fs.map((f) => `${f.kind}: ${f.say}`).join('\n');
type Plant = [key: string, column: Label | undefined, typed: Content];
const plant = (w: Written, ...plants: Plant[]): Written => plants.reduce((x, [key, column, typed]) => changed(x, x.at(key, column), typed), w);
/** Changes how one cell looks. */
const paint = (w: Written, key: string, look: Partial<Look>, column?: Label): BookData => { const b = new Book(w.data), at = w.at(key, column); b.edit('Look', (e) => e.style(range(a1(at), at.sheet), look)); return b.toData(); };
type Cells = BookData['sheets'][number]['cells'];
const sheet = (cells: Cells, more: Partial<BookData> = {}): BookData => ({ v: 1, sheets: [{ name: 'S', cells, looks: [{ ink: 'blue' }] }], ...more });

const clean: Record<string, () => Written> = {
  'three statements': () => statementsModel(), 'three statements with a loop': () => statementsModel({ average: true }),
  'a DCF': () => dcfModel(), 'a mid-year DCF': () => dcfModel({ ...DCF, mid: true }), 'a buyout': () => buyoutModel(), 'a buyout with a loop': () => buyoutModel({ ...BUYOUT, average: true }),
  ...Object.fromEntries(Object.entries(OTHERS).map(([name, w]) => [name, () => w])),
};

describe('a clean model', () => {
  for (const [name, make] of Object.entries(clean)) it(`has nothing to circle: ${name}`, () => expect(all(found(make()))).toBe(''));
});

describe('mistakes planted in the models', () => {
  const YEARS = [2026, 2027, 2028, 2029, 2030, 2031], COL = 'CDEFGH';
  /** What is planted, the kind of circle it has to get, and what it says. `also` lists the kinds that follow from it elsewhere. A null in place of true means the circle belongs at another cell. */
  const CASES: [name: string, make: () => Written, plants: Plant[], kind: FindingKind, says: RegExp, here: boolean, also?: FindingKind[]][] = [
    ['a growth rate typed inside', () => statementsModel(), [['revenue', 2028, '=D6*1.12']], 'typed in formula', /^Revenue, 2028E \(`E6`\) has 1\.12 typed inside its formula, `=D6\*1\.12`\./, true],
    ['a tax rate typed inside', () => dcfModel(), [['taxes', 2029, '=MAX(0,F22)*25%']], 'typed in formula', /has 25% typed inside/, true],
    ['an exit multiple typed inside', () => buyoutModel(), [['exit_ev', undefined, '=Model!H14*10']], 'typed in formula', /has 10 typed inside/, true],
    ['a typed cost', () => statementsModel(), [['sga', 2029, 290]], 'typed in row', /is a typed 290\.0 in a row of formulas.*It becomes `=F6\*Inputs!F24`\.$/, true],
    ['a typed last year', () => dcfModel(), [['fcf', 2031, 150]], 'typed in row', /Unlevered free cash flow, 2031E/, true],
    ['a formula without its floor', () => buyoutModel(), [['taxes', 'Year 3', '=F19*Deal!$C$14']], 'pattern', /does not follow the rest of its row\. It says `=F19\*Deal!\$C\$14`, and the cells beside it would make it `=MAX\(0,F19\)\*Deal!\$C\$14`/, true],
    ['a formula that points one row off', () => statementsModel(), [['gross_profit', 2030, '=G6-G9']], 'pattern', /It says `=G6-G9`, and the cells beside it would make it `=G6-G7`/, true],
    ['a sum without its last row', () => statementsModel(), YEARS.map((y, i): Plant => ['assets', y, `=SUM(${COL[i]}23:${COL[i]}28)`]), 'short sum', /adds up `C23:C28` and leaves out Goodwill, 2026A \(`C29`\).*Make it `=SUM\(C23:C29\)`\. The same goes for the 5 cells to the right\./, true, ['check']],
    ['a formula that reads an empty cell', () => dcfModel(), [['equity', undefined, '=SUM(C37:C39)+C43']], 'empty', /reads `C43`/, true],
    ['a number stored as text', () => statementsModel(), [['goodwill', 2026, "'150"]], 'words', /skips Goodwill in `C29`, because the 150 there is stored as text/, false, ['check']],
    ['a balance sheet that does not balance', () => statementsModel(), [['inventory', 2026, 130]], 'check', /^Balance check \(should be zero\), 2026A \(`C41`\) shows 12\.000 and should be zero\. It goes wrong here first/, false],
    ['a revolver that is too small', () => statementsModel(), [['line_limit', undefined, 10]], 'negative', /^Cash, 2027E \(`D23`\) is \(24\.8\)\. A company cannot have less than no cash/, false],
    ['a loan repaid too often', () => statementsModel(), [['loan_end', 2026, 50], ...YEARS.slice(1).map((y, i): Plant => ['loan_repaid', y, `=Inputs!${'DEFGH'[i]}30`])], 'negative', /A loan cannot go below zero/, false, ['check']],
    ['no shares', () => dcfModel(), [['shares', undefined, 0]], 'error', /^Value per share \(`C41`\) shows #DIV\/0!\. It divides by Diluted shares \(`C12`\), which is zero\./, false],
    ['a lost reference', () => buyoutModel(), [['debt', 'Year 2', '=E34+#REF!+E37']], 'error', /points at a cell that was deleted.*Another cell shows an error only because it reads this one\.$/, true],
    ['a function that does not exist', () => dcfModel(), [['pv_sum', undefined, '=SUMM(D32:H32)']], 'error', /There is no function called SUMM\./, true],
  ];
  for (const [name, make, plants, kind, says, here, also = []] of CASES) it(name, () => {
    const w = make(), fs = found(plant(w, ...plants)), mine = fs.filter((f) => f.kind === kind), [[key, column]] = plants;
    expect(mine.some((f) => says.test(f.say)), all(fs)).toBe(true);
    if (here) expect(mine[0].at).toEqual(w.at(key, column));
    expect(kinds(fs).filter((k) => k !== kind && !also.includes(k)), all(fs)).toEqual([]);
    expect(mine, all(fs)).toHaveLength(1);
  });

  it('an input in black, and a formula in blue', () => {
    const [black, ...a] = found(paint(dcfModel(), 'tax', { ink: 'black' })), [blue, ...b] = found(paint(buyoutModel(), 'ebitda', { ink: 'blue' }, 'Year 2'));
    expect([black.kind, black.at, a.length]).toEqual(['not blue', dcfModel().at('tax'), 0]);
    expect([blue.kind, blue.at, b.length]).toEqual(['blue formula', buyoutModel().at('ebitda', 'Year 2'), 0]);
    expect(black.say).toBe('Tax rate (`C8`) is typed and not blue. Make it blue, so that people can see it is an input and not something the model worked out.');
  });

  it('a loop that is there by accident', () => {
    const [f] = found(plant(dcfModel(), ['ebit', 2028, '=E21*E15+E27']));
    expect(f.kind).toBe('error');
    expect(f.say).toMatch(/reads itself\. The loop runs through `E\d+`.* and `E\d+`\. Break it, or turn on iterative calculation/);
  });

  it('tells the same mistake across a row once', () => {
    const fs = found(plant(dcfModel(), ...YEARS.slice(1).map((y, i): Plant => ['da', y, `=${'DEFGH'[i]}21*0.035`])));
    expect(fs, all(fs)).toHaveLength(1);
    expect(fs[0].cells).toHaveLength(5);
    expect(fs[0].say).toMatch(/0\.035 typed inside.* The same goes for the 4 cells to the right\.$/);
  });

  it('puts what matters most first', () => {
    expect(kinds(found(plant(statementsModel(), ['sga', 2029, 290], ['revenue', 2028, '=D6*1.12'], ['inventory', 2026, 130])))).toEqual(['check', 'typed in row', 'typed in formula']);
  });
});

describe('what is fine', () => {
  const inputs: Cells = { A1: ['Price'], B1: [100, 0], A2: ['Rate'], B2: [0.1, 0], A3: ['Sales'], B3: [500, 0] };
  const ok = ['=B1/365', '=1-B2', '=B1*1000', '=(1+B2)^0.5', '=B1/12', '=(B1+B3)/2', '=B1*4', '=ROUND(B1,2)', '=B1/B3-1', '=IF(B1>0,1,0)', '=MAX(0,B1)', '=EDATE(B1,12)', '=INDEX(B1:B3,2)', '=B1^2', '=-B1', '=B1*-1', '=PMT(B2/12,B3*12,-B1)',
    '=VLOOKUP("Rate",A1:B3,2,FALSE)', '=1/(1+B2)^(B1-0.5)', '="Case "&2', '=SUM(B1:B3)/1000', '=IF(B1="","none",B1)', '=ISBLANK(B9)'];
  for (const f of ok) it(f, () => expect(all(found(sheet({ ...inputs, D5: [f] })))).toBe(''));
  const bad: [string, string][] = [['=B1*1.05', '1.05'], ['=B1*10', '10'], ['=B1+25', '25'], ['=B1*(1+3%)', '3%'], ['=SUM(B1:B3,40)', '40'], ['=MIN(B1,75)', '75'], ['=IF(B1>3.5,1,0)', '3.5'], ['=NPV(0.08,B1:B3)', '0.08'], ['=B1^5', '5'], ['=B1*2', '2'], ['=0.25*B1', '0.25'], ['=B1/7.5', '7.5']];
  for (const [f, n] of bad) it(`but not ${f}`, () => { const [x] = found(sheet({ ...inputs, D5: [f] })); expect(x?.kind).toBe('typed in formula'); expect(x.say).toContain(`has ${n} typed inside`); });

  it('a history that was typed, and a growth rate that is worked out in the past and typed ahead', () => {
    expect(all(found(sheet({ A2: ['Sales'], B2: [100, 0], C2: [110, 0], D2: ['=C2*(1+D3)'], E2: ['=D2*(1+E3)'], F2: ['=E2*(1+F3)'], A3: ['Growth'], C3: ['=C2/B2-1'], D3: [0.1, 0], E3: [0.1, 0], F3: [0.1, 0] })))).toBe('');
  });
  it('a total at the end of a row, and a table with a formula of its own in every column', () => {
    expect(all(found(sheet({ A2: ['Sales'], B2: [1, 0], C2: ['=B2+B2'], D2: ['=C2+C2'], E2: ['=D2+D2'], F2: ['=SUM(B2:E2)'] })))).toBe('');
    const row = (r: number): Cells => ({ [`A${r}`]: [`Company ${r}`], [`B${r}`]: [10 + r, 0], [`C${r}`]: [5, 0], [`D${r}`]: [`=B${r}*C${r}`], [`E${r}`]: [20, 0], [`F${r}`]: [`=D${r}+E${r}`], [`G${r}`]: [9, 0], [`H${r}`]: [`=F${r}/G${r}`] });
    const table: Cells = Object.assign({ A1: ['Company'], B1: ['Price'], C1: ['Shares'], D1: ['Equity'], E1: ['Net debt'], F1: ['EV'], G1: ['EBITDA'], H1: ['Multiple'] }, ...[2, 3, 4, 5, 6].map(row));
    expect(all(found(sheet(table)))).toBe('');
    const [f, ...more] = found(sheet({ ...table, F4: [90, 0] }));
    expect([f.kind, f.at, more.length]).toEqual(['typed in row', ref('S!F4'), 0]);
    expect(f.say).toMatch(/in a column of formulas.*Copy the formula down from `F3`\. It becomes `=D4\+E4`\./);
  });
  it('a restaurant’s average check, and claims written below zero', () => {
    expect(all(found(sheet({ A1: ['Average check'], B1: [24, 0], C1: ['=B1+B1'], A2: ['Less debt'], B2: ['=-B1'] })))).toBe('');
  });
  it('sees that a loop is stuck on an error whose cause is gone, and that a switch frees it', () => {
    const w = buyoutModel({ ...BUYOUT, average: true }), b = new Book(w.data), at = w.at('average'), before = b.value(w.at('irr')) as number;
    b.edit('Break', (e) => e.type(w.at('cash_rate'), 'two percent'));
    expect(all(found(b.toData()))).toMatch(/^error: .*which holds the words "two percent"/);
    b.edit('Mend', (e) => e.type(w.at('cash_rate'), String((w.data.sheets.find((x) => x.name === w.at('cash_rate').sheet)!.cells[a1(w.at('cash_rate'))][0] as number) * 100) + '%'));
    const fs = review(b);
    expect(isErr(b.value(w.at('irr')))).toBe(true);
    expect(fs.map((f) => f.kind)).toEqual(['error']);
    expect(fs[0].say).toMatch(/is in a loop that is stuck on #VALUE!\./);
    expect(problems(fs[0].say)).toEqual([]);
    b.edit('Off', (e) => e.type(at, '0'));
    b.edit('On', (e) => e.type(at, '1'));
    expect(b.value(w.at('irr'))).toBeCloseTo(before, 7);
    expect(review(b)).toEqual([]);
  });
  it('finds the cell inside a loop that makes the error', () => {
    const fs = found({ ...sheet({ A1: ['Interest'], B1: ['=B2*0.1/B3'], A2: ['Closing loan'], B2: ['=100+B1'], A3: ['Days'], B3: [0, 0] }), iterate: { max: 100, change: 0.001 } });
    expect(all(fs)).toMatch(/^error: Interest \(`B1`\) shows #DIV\/0!\. It divides by Days \(`B3`\), which is zero\. Another cell shows an error only because it reads this one\./);
  });
  it('keeps its sentences whole whatever a cell says', () => {
    for (const label of ['{{x^}} left', '**Total', '[[ebitda]] ==now==', '`Cost` *', '**', 'A very long remark about how the costs of this company were put together '.repeat(4)]) {
      const fs = found(sheet({ A1: [label], B1: ['=1/0'], A2: ['Next'], B2: ['=A1+B3'], A3: [label], B3: [5, 0], C3: ['=B3*1.07'], D3: ['="`"&B9'] }));
      expect(kinds(fs), label).toEqual(['error', 'error', 'typed in formula']);
      for (const f of fs) expect(f.say.length, f.say).toBeLessThan(420);
    }
  });
  it('says once that nothing on a sheet is blue', () => {
    const [f, ...more] = found({ v: 1, sheets: [{ name: 'S', cells: { A1: ['a'], B1: [1.5], A2: ['b'], B2: [2.5], A3: ['c'], B3: [3.5], A4: ['d'], B4: [4.5], A5: ['Sum'], B5: ['=SUM(B1:B4)'] } }] });
    expect(more).toEqual([]);
    expect(f.say).toMatch(/^None of the 4 typed numbers on this sheet are blue\./);
  });
});
