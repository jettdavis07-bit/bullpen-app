/** Buyouts that go wrong: who waits when the cash runs out, a recap that has to fill a hole first, how close a covenant is, and what the page says then. All worked out on paper. */
import { describe, expect, it } from 'vitest';
import { text } from '~/core/rich';
import { lenders, paperLbo, roomIn, runLbo, solveEntry, solveFor, solveLeverage, valueBridge, warnings, type LboInput, type WarningId } from '~/finance/lbo';
import { bear, warrantsOf } from '~/finance/lbo/debt';
import { deal, plain } from './buyouts';
import { near, slowIrr } from './helpers';

const told = (d: LboInput, id: WarningId): string[] => warnings(runLbo(d)).filter((w) => w.id === id).map((w) => text(w.say));
const part = (d: LboInput, id: string) => valueBridge(runLbo(d)).parts.find((p) => p.id === id);
const sub = plain({ id: 'sub', kind: 'subNotes', turns: 3 }), senior = plain({ turns: 3 });

describe('who waits when the cash runs out', () => {
  it('lets the last in line go short first', () => {
    expect(bear(10, [5, 8], [senior, sub])).toEqual([2, 8]); expect(bear(10, [8, 5], [sub, senior])).toEqual([8, 2]);
    expect(bear(100, [5, 8], [senior, sub])).toEqual([5, 8]); expect(bear(0, [5, 8], [senior, sub])).toEqual([0, 0]); expect(bear(-3, [5, 8], [senior, sub])).toEqual([0, 0]);
    expect(bear(6, [5, 8, 4], [senior, sub, sub])).toEqual([0, 2, 4]); expect(bear(6, [5, 8], [senior, { ...sub, senior: true }])).toEqual([0, 6]);
  });
  // EBITDA of 50 pays 50 of the 60 of interest. A year later 100 leaves 40, less tax on the 30 that the old loss does not cover: 32.5, of which 10 is for the lender
  it('pays what is late as soon as there is cash', () => {
    const r = runLbo(deal({ plan: { margin: [0.1, 0.2] }, exit: { year: 2 } })); expect(r.years.slice(0, 2).map((y) => y.loans[0].late)).toEqual([10, 0]); near(r.years[1].cash, 22.5); near(r.exit.equity, 1000 + 22.5 - 600);
    const [l] = lenders(r); near(l.back, 50 + 70 + 600); near(l.irr, slowIrr([-600, 50, 670]), 1e-9);
    // Sold after the bad year: 500 for a business that owes 610
    expect(r.exits[0]).toMatchObject({ debt: 600, overdue: 10, lost: 110, unpaid: 0, equity: 0 });
  });
  // EBITDA of 10 against 30 for each of the two: the junior one gets nothing and the senior one 10. A year later 38 comes in, which pays the senior one its 20 and the junior one 18 of its 30
  it('keeps two lenders apart', () => {
    const r = runLbo(deal({ debt: [senior, sub], plan: { margin: [0.02, 0.2] }, exit: { year: 2, multiple: 6.1 } })); expect(r.years.slice(0, 2).map((y) => y.loans.map((l) => l.late))).toEqual([[20, 30], [0, 12]]);
    // 610 against 612
    expect(r.exit).toMatchObject({ debt: 600, overdue: 12, equity: 0, unpaid: 0 }); near(r.exit.lost, 2); const [a, b] = lenders(r); near(a.back, 10 + 50 + 300); near(b.back, 0 + 48 + 310); expect([a.lost, b.lost]).toEqual([0, 2]); near(a.back + b.back, 10 + 100 - 2 + 610);
  });
  // A loss of 10 before interest: all 60 of the interest waits, and 10 of other bills. A year later 38 goes to the lender
  it('counts as bills only what is not for lenders', () => {
    const d = deal({ plan: { margin: [-0.02, 0.2] }, exit: { year: 2, multiple: 6.25 } }), r = runLbo(d); near(r.years[0].loans[0].late, 60); near(r.years[0].cash, -70); near(r.exit.overdue, 22); near(r.exit.unpaid, 7); expect(r.exit).toMatchObject({ lost: 0, equity: 0 });
    expect(told(d, 'wiped-out')).toEqual(['A sale in year 2 repays the lenders and still leaves $7m of the bills the company could not pay, so the owners get nothing.']);
    expect(part(d, 'cash')!.say).toBe('After interest, tax and investment the business was $32m short. On the day of the sale, $22m of interest and $10m of other bills had not been paid.');
    // The same company sold a year earlier has nothing to sell
    expect(told({ ...d, exit: { year: 1 } }, 'wiped-out')).toEqual(['A sale in year 1 brings in nothing. The lenders end up $660m short, counting the interest that was never paid, and the owners get nothing.']);
  });
  it('takes a revolver nobody can draw on for no revolver', () => {
    const said = (limit: number) => told(deal({ debt: [plain({ id: 'line', kind: 'revolver', turns: 0, limit }), plain()], plan: { margin: [0.1, 0.2] } }), 'cash-short');
    expect(said(0)).toEqual(['The company runs out of cash in year 1, and there is no revolver to draw on.']); expect(said(4)).toEqual(['The company runs out of cash in year 1, even with the revolver fully drawn.']); expect(said(10)).toEqual([]);
  });
});

describe('a recap in a company that is short of cash', () => {
  // EBITDA of 10 makes 10, and the business bought for 100 makes 10 more, so year 1 leaves 15 after tax and a hole of 85. Debt of 5x is 100, less a fee of 2: 85 for the hole and 13 for the owners
  const add = { revenue: 20, ebitda: 10, price: 8, addOns: [{ year: 1, ebitda: 10, multiple: 10 }] }, recap = (leverage: number): LboInput => ({ ...add, recap: { year: 1, leverage, loan: plain({ id: 'new', rate: 0.08, fee: 0.02 }) } });
  it('fills the hole before it pays the owners', () => {
    const r = runLbo(recap(5)); near(r.years[0].recap!.borrowed, 100); near(r.years[0].recap!.fees, 2); near(r.years[0].recap!.filled, 85); near(r.years[0].recap!.dividend, 13); near(r.years[0].cash, 0); near(r.years[0].short, 0);
    // Then 20 less 8 of interest, taxed, for four years. The fee of 2 is written off over seven years, which saves a quarter of two sevenths each time
    const end = 160 - 100 + 4 * (9 + 0.5 / 7); near(r.exit.equity, end); near(r.irr, slowIrr([-80, 13, 0, 0, 0, end]), 1e-9);
    expect(told(recap(5), 'recap')).toEqual(['The recap in year 1 borrows $100m. The fee takes $2m, and the company needs $85m for bills it could not pay, so only $13m goes to the owners.']);
    expect(part(recap(5), 'cash')!.say).toBe('After interest, tax and investment the business made $51.3m of cash. $100m paid for the add-on, $13m went to the owners, $2m covered fees, and $36.3m is still in the bank. $100m more came from lenders.');
  });
  // 4x is 80, less 1.6. The hole is still 6.6 deep
  it('leaves the owners nothing when the hole is deeper than the loan', () => {
    const r = runLbo(recap(4)); near(r.years[0].recap!.filled, 78.4); near(r.years[0].recap!.dividend, 0); near(r.years[0].cash, -6.6);
    expect(told(recap(4), 'recap')).toEqual(['The recap in year 1 borrows $80m. The fee takes $1.6m, and the company needs the other $78.4m for bills it could not pay, so nothing goes to the owners.']);
  });
  it('sells in the year of the recap as if there were none', () => { const e = runLbo(recap(5)).exits[0]; near(e.equity, 160 - 85); expect(e).toMatchObject({ debt: 0, lost: 0, unpaid: 0 }); near(e.cash, -85); });
  it('needs debt above zero, and EBITDA to lend against', () => {
    expect(() => runLbo(recap(0))).toThrow('A recap needs a year, a loan that is not a revolver, and debt above zero times EBITDA.');
    expect(told(deal({ debt: [], plan: { margin: [0.2, 0] }, recap: { year: 2, leverage: 3, loan: plain({ id: 'new' }) } }), 'recap')).toEqual(['The recap in year 2 borrows nothing, because the business makes no EBITDA to lend against.']);
    expect(told(deal({ recap: { year: 2, leverage: 5, loan: plain({ id: 'new' }) } }), 'recap')).toEqual(['The recap in year 2 borrows nothing, because debt is already at 5x EBITDA or more.']);
  });
  // The owners get 600 after a year. Then EBITDA is gone: 75 in the bank pays 60 of interest, and the lenders get the other 15 for their 600
  it('remembers what the owners were paid', () => {
    const d = deal({ debt: [], plan: { margin: [0.2, 0] }, exit: { year: 2 }, recap: { year: 1, leverage: 6, loan: plain({ id: 'new' }) } }), r = runLbo(d); near(r.exit.lost, 585); near(r.irr, -0.4, 1e-9);
    expect(told(d, 'wiped-out')).toEqual(['A sale in year 2 brings in nothing, and the $15m in the bank is not enough to repay the lenders. They end up $585m short. The owners get nothing from the sale, but the recap had already paid them $600m.']);
    expect(part(d, 'lenders')!.say).toBe('The sale and the cash in the bank come to $585m less than lenders are owed. The recap had already paid the owners $600m, so lenders bear that.'); expect(valueBridge(r).chart!.title).toBe('Where the loss came from');
    // Another year without EBITDA: 15 pays a quarter of the interest, and 45 of it waits. With 20 of equipment that year, the 20 are bills
    const late = { ...d, plan: { margin: [0.2, 0, 0], capex: [0, 0, 0.04] }, exit: { year: 3 } }; expect(told(late, 'wiped-out')).toEqual(['A sale in year 3 brings in nothing. The lenders end up $660m short, counting the interest that was never paid. The owners get nothing from the sale, but the recap had already paid them $600m.']);
    expect(part(late, 'bills')!.say).toBe('The company ran out of cash, and the sale does not cover $5m of the bills it left behind. The recap had already paid the owners $600m, so somebody else bears that.');
  });
});

describe('how much lower EBITDA can come in', () => {
  // Coverage of 6x: with interest I, EBITDA is 6I. The cash is three quarters of 5I less 0.44 of equipment, and it repays the loan of 20, so I = 10% * (20 - (3.75I - 0.44) / 2)
  const swept: LboInput = { revenue: 20, ebitda: 10, price: 10, debt: [plain({ kind: 'termA', turns: 2, sweep: true })], plan: { growth: 0.1, capex: 0.02, interestOn: 'average' }, covenants: [{ kind: 'coverage', limit: 6 }] };
  it('runs the year again, because less EBITDA also repays less debt', () => {
    near(roomIn(swept, 1, 0), 1 - (6 * 2.022) / 1.1875 / 11, 1e-9); expect(told(swept, 'covenant-tight')).toEqual(['The covenant on interest coverage breaks when EBITDA in year 1 comes in more than 7.1% below the plan.']);
    // Held still, the same year looks 8.8% away
    near(runLbo(swept).years[0].tests[0].headroom, 0.088, 5e-4);
  });
  // A company with 75 in the bank borrows 500 at 8%, pays 1% of it a year and sweeps the rest. With x before tax, interest is 37 - 0.03x, and 37 + 0.72x has to be twice that plus 5
  it('counts the tax that falls with it', () => {
    const d: LboInput = { revenue: 200, ebitda: 100, price: 4, plan: { interestOn: 'average' }, covenants: [{ kind: 'fixedCharge', limit: 2 }], recap: { year: 1, leverage: 5, loan: plain({ id: 'new', rate: 0.08, repay: 0.01, sweep: true }) } };
    near(roomIn(d, 2, 0), 1 - (37 + (0.97 * 47) / 0.78) / 100, 1e-9); expect(told(d, 'covenant-tight')).toEqual(['The covenant on fixed charge coverage breaks when EBITDA in year 2 comes in more than 4.6% below the plan.']);
  });
  // A recap lends 5.6x whatever EBITDA is, so the year it happens in has all the room there is. The year after, 5.6 / 6 of EBITDA still passes
  it('looks past the year of a recap', () => {
    const d = deal({ debt: [], recap: { year: 3, leverage: 5.6, loan: plain({ id: 'new' }) }, covenants: [{ kind: 'leverage', limit: 6 }] }); expect(roomIn(d, 3, 0)).toBe(1); near(roomIn(d, 4, 0), 0.4 / 6, 1e-9); expect(roomIn(d, 1, 0)).toBe(1);
    expect(told(d, 'covenant-tight')).toEqual(['The covenant on total leverage breaks when EBITDA in year 4 comes in more than 6.7% below the plan.']);
  });
  it('has no room in a year that breaks it, and says nothing about room then', () => { const d = deal({ covenants: [{ kind: 'leverage', limit: 5.5 }] }); expect(roomIn(d, 1, 0)).toBe(0); expect(told(d, 'covenant-tight')).toEqual([]); expect(told(d, 'covenant')).toHaveLength(1); });
  // The room is 1 less 6 over the limit: 9.91%, 7.69%, and at 6.25x exactly 4%, which still passes
  it('says how far it can go, because exactly that far breaks nothing', () => { const at = (limit: number) => told(deal({ covenants: [{ kind: 'leverage', limit }] }), 'covenant-tight'); expect([6.66, 6.5, 6.25].flatMap(at)).toEqual(['9.9%', '7.7%', '4%'].map((x) => `The covenant on total leverage breaks when EBITDA in year 1 comes in more than ${x} below the plan.`)); expect(at(6)).toEqual(['The covenant on total leverage is only just met in year 1. Almost any drop in EBITDA would break it.']); });
});

describe('what the page says about it', () => {
  // Equipment takes all the cash of the year. 600 is owed, and 12 more for paying it back early
  it('knows when a sale stops short of the premium', () => {
    const said = (multiple: number, call = [0.02]) => told(deal({ plan: { capex: 0.06 }, exit: { year: 1, multiple } }, { call }), 'wiped-out');
    expect(said(6)).toEqual(['A sale in year 1 repays the loans, but pays none of what it costs to repay them early, so the owners get nothing.']); expect(said(6.05)).toEqual(['A sale in year 1 repays the loans, but pays only part of what it costs to repay them early, so the owners get nothing.']);
    expect(said(6, [])).toEqual(['A sale in year 1 brings in just enough to repay the lenders, so the owners get nothing.']); expect(said(6.12)).toEqual(['A sale in year 1 brings in just enough to repay the lenders, so the owners get nothing.']);
    near(runLbo(deal({ plan: { capex: 0.06 }, exit: { year: 1, multiple: 6.05 } }, { call: [0.02] })).exit.missed, 7);
  });
  it('knows when there is more money than the deal needs', () => {
    const said = (d: LboInput) => told(d, 'no-equity'); expect(said(deal({ price: 6 }))).toEqual(['Debt pays for the whole deal, so the sponsor puts in nothing and there is no return to measure.']);
    expect(said(deal({ price: 5 }))).toEqual(['Debt brings in $100m more than the deal costs. That leaves no room for the sponsor’s money, and no return to measure.']);
    // 400 for the shares and 100 for the old debt, against 600 from the lenders and 60 in the bank
    expect(said(deal({ price: { share: 20, premium: 0, shares: 20, debt: 100, cash: 60 } }))).toEqual(['Debt and the target’s own cash bring in $160m more than the deal costs. That leaves no room for the sponsor’s money, and no return to measure.']);
  });
  it('gives no warrants for a loan of nothing', () => {
    const mezz = plain({ kind: 'mezzanine', turns: 0, warrants: 0.04 }), d = deal({ debt: [mezz], exit: { multiple: 8 } }), r = runLbo(d); expect([warrantsOf(mezz, 100), warrantsOf({ ...mezz, turns: 1 }, 100), warrantsOf(plain(), 100)]).toEqual([0, 0.04, 0]);
    expect(r.exit.holders.map((h) => h.id)).toEqual(['sponsor']); near(r.exit.equity, 800 + 375); expect(part(d, 'others')).toBeUndefined(); expect(lenders(r)[0]).toMatchObject({ lent: 0, back: 0, lost: 0, moic: null, irr: null });
    // 1,375 on 1,000 is 6.6% a year. With warrants for nothing it would be 1,320
    expect(solveLeverage(deal({ debt: [mezz] }), 0.06)!.say).toBe('The sponsor makes 6.6% a year with no debt at all, so it needs none to reach 6% a year.');
  });
});

describe('answers about a return', () => {
  // No debt: 75 a year stays in the bank, so a sale at 10x brings 1,375 in year 5. At 6.57% a year that is worth 1,000.3 today, and at 6.58% it is 999.8
  const free = deal({ debt: [] });
  it('says what a year brings, and whether it is a gain', () => {
    const say = (knob: 'entry' | 'exit', target: number) => solveFor(free, knob, target)!.say;
    expect(say('entry', 0.2)).toBe('The sponsor makes 20% a year when it buys at 5.53x and still sells at 10x.'); expect(say('exit', 0.1)).toBe('The sponsor makes 10% a year when the exit multiple is 12.4x.');
    expect(say('exit', -0.1)).toBe('The sponsor loses 10% a year when the exit multiple is 2.15x.'); expect(say('exit', 0)).toBe('The sponsor gets its money back and nothing more when the exit multiple is 6.25x.');
  });
  it('says the most to pay', () => {
    expect(solveEntry(free, 0.4)!.say).toBe('At 2.56x EBITDA, or $255.7m, the sponsor makes 40% a year, selling at 10x in year 5. Any more and the return falls below that.');
    const listed = deal({ debt: [], price: { share: 50, premium: 0, shares: 20, debt: 0, cash: 0 } }), at = (target: number) => solveEntry(listed, target)!.say as string;
    expect(at(0.0658)).toMatch(/^At \$49\.99 a share, just under the market price, the sponsor makes 6\.58% a year/); expect(at(0.0657)).toMatch(/^At \$50\.01 a share, just above the market price, /); expect(at(0.05)).toMatch(/^At \$53\.87 a share, a premium of 7\.7%, /); expect(at(0.1)).toMatch(/^At \$42\.69 a share, 14\.6% below the market price, /);
  });
  // 9.99x at 4% leaves the sponsor 1 to put in. Interest of 39.96 leaves 45.03 a year after tax, so 226.15 comes back: 2.957 times as much every year
  it('says when more debt would still help', () => {
    expect(solveLeverage(deal({}, { rate: 0.04 }), 3)!.say).toBe('Even with debt of 9.99x EBITDA, where the sponsor puts in only $1m, it makes 195.7% a year. That is short of 300% a year.');
    // Sold at 5x, the 375 it makes in five years does not make up for what it loses, and debt at 2% saves only so much. With nothing lent it gets 875 back for 1,000
    const low = (target: number, terms = {}, more: Partial<LboInput> = {}) => solveLeverage(deal({ exit: { multiple: 5 }, ...more }, terms), target)!.say; expect(low(0, { rate: 0.2 })).toBe('No amount of debt gets the sponsor its money back. At best it loses 2.6% a year, with no debt at all.'); expect(low(-0.01, { rate: 0.2 })).toBe('No amount of debt keeps the loss to 1% a year. At best it loses 2.6% a year, with no debt at all.');
    expect(low(-0.05, { rate: 0.2 })).toBe('The sponsor loses 2.6% a year with no debt at all, so it needs none to keep the loss to 5% a year.'); expect(solveLeverage(deal(), 0)!.say).toBe('The sponsor makes 6.6% a year with no debt at all, so it needs none to get its money back.');
    // At 20% a year, a loan costs more than the business earns, and each turn of it makes the return worse
    expect(solveLeverage(deal({}, { rate: 0.2 }), 0.1)!.say).toBe('No amount of debt gets the sponsor to 10% a year. At best it makes 6.6% a year, with no debt at all.');
  });
});

describe('the pencil next to the model', () => {
  it('blames only what pushes the same way, the largest first', () => {
    const d = deal({ minCash: 50, dealFees: 0.02, exit: { year: 5 }, addOns: [{ year: 1, ebitda: 20, multiple: 5 }] }), p = paperLbo(d); expect(p.leftOut).toEqual(['fees', 'the cash left in the business', 'the add-on']);
    const off = (without: Partial<LboInput>) => runLbo({ ...d, ...without }).irr! - runLbo(d).irr!; expect(off({ dealFees: 0 })).toBeGreaterThan(0.0005); expect(off({ minCash: 0 })).toBeGreaterThan(0.0005); expect(off({ addOns: [] })).toBeLessThan(-0.0005);
    expect(p.say).toMatch(/too low\. The biggest reason is what the pencil leaves out: the add-on\. (?:Fees and the cash left in the business|The cash left in the business and fees) pull the other way\.$/);
  });
  // A turn of EBITDA from the old owners is all the equity there is, so the sponsor pays for nothing but the fees of 9. Without them it puts in nothing, and no return is left to say what they cost
  it('has a name for the reason even when no return can measure it', () => {
    const d = deal({ price: 4, rollover: 100, debt: [plain({ turns: 3, fee: 0.03 })] }); near(runLbo(d).opening.sponsor, 9); expect(runLbo({ ...d, debt: [plain({ turns: 3 })] }).irr).toBeNull(); expect(paperLbo(d).say).toMatch(/too high\. The biggest reason is what the pencil leaves out: fees\.$/);
  });
  it('keeps two names apart that would run into each other', () => {
    const d = deal({ dealFees: 0.005, management: { options: { share: 0.3 } }, plan: { growth: 0.1 } }); expect(paperLbo(d).leftOut).toEqual(['fees', 'what managers get']); expect(paperLbo(d).say).toMatch(/leaves out: what managers get, and fees\.$/);
    expect(paperLbo({ ...d, dealFees: 0.1, management: { options: { share: 0.05 } } }).say).toMatch(/leaves out: fees and what managers get\.$/);
    expect(paperLbo({ ...d, dealFees: 0.001, plan: { growth: 0.02 }, addOns: [{ year: 1, ebitda: 60, multiple: 4 }] }).say).toMatch(/leaves out: the add-on\. (?:Fees and w|W)hat managers get pulls? the other way\.$/);
  });
  it('calls the equity by whose it is', () => {
    const steps = (d: LboInput) => paperLbo(d).steps.map((s) => [s.label, text(s.say)] as const), of = (rollover: number) => steps(deal({ rollover })).find(([l]) => /equity$/i.test(l));
    expect(of(0)).toEqual(['Sponsor equity', 'Lenders put in $600m, or 6x EBITDA. The sponsor puts in the rest, $400m.']); expect(of(100)).toEqual(['Equity', 'Lenders put in $600m, or 6x EBITDA. The sponsor and the old owners put in the rest, $400m.']);
    expect(steps(deal({ debt: [], rollover: 100 })).find(([l]) => l === 'Equity')![1]).toBe('Nobody lends, so the sponsor and the old owners put in all $1,000m.');
  });
  // 100 less 98 of interest and 1 of depreciation leaves 1 before tax, and a quarter of that rounds to nothing
  it('says so when the tax rounds to nothing', () => {
    const say = (taxRate?: number) => text(paperLbo(deal({ debt: [plain({ turns: 7, rate: 0.14 })], plan: { depreciation: 0.002, taxRate } })).steps.find((s) => s.label === 'Cash in year 1')!.say);
    expect(say()).toBe('EBITDA of $100m less $1m of depreciation and $98m of interest is $1m before tax. Tax on that rounds to nothing, so leave it out. Then put back the $1m of depreciation, and $2m is left.'); expect(say(0)).toContain('There is no tax to pay.');
  });
});
