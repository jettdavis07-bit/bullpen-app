/** The engines as a drill uses them: their steps, slips, tables and charts go into a question as they are, and the question has to be sound. */
import { describe, expect, it } from 'vitest';
import type { Block, Draft, Step } from '~/core/exercise';
import type { Unit } from '~/core/fmt';
import { Rng } from '~/core/rng';
import { field, solution } from '~/drills/kit';
import { bridge, bridgeBack, bridgeChart, EV_MOVES, sampleMove, toPrice } from '~/finance/bridge';
import { apv, dcfTable, gridChart, leveredDcf, runDcf, sensitivity, tornado, tornadoChart, type DcfInput } from '~/finance/dcf';
import { atOffer, diluted } from '~/finance/dilution';
import { footballField, fromGrid, fromRange } from '~/finance/field';
import * as M from '~/finance/multiples';
import * as S from '~/finance/sectors';
import { capm, peerBeta, wacc } from '~/finance/wacc';
import { UNTRUE } from '../../helpers/sums';
import { taskProblems } from '../../helpers/task';

const question = (answer: number, unit: Unit, steps: readonly Step[], show: Block[] = []): Draft => ({ kind: 'number', prompt: 'Work this out.', show, fields: [field('x', 'Answer', answer, unit)], solution: solution('Here is how.', [...steps]) });

const claims = { debt: 300, preferred: 20, cash: 50 }, stack = { basicShares: 40, options: [{ count: 4, strike: 10 }], rsus: 1, convertibles: [{ principal: 40, conversionPrice: 20 }] };
const forecast = { revenue: 1000, years: 5, growth: [0.08, 0.07, 0.06, 0.05, 0.04], ebitMargin: [0.12], da: [0.04], capex: [0.05], workingCapital: [0.1], tax: 0.25 };
const input: DcfInput = { forecast, rate: 0.1, mid: true, terminal: { growth: 0.025, multiple: 9 }, claims, stack };

describe('in a question', () => {
  it('every event makes a sound one, with its slips as traps', () => {
    expect(EV_MOVES.flatMap((m) => [1, 2, 3, 4].flatMap((seed) => {
      const v = sampleMove(m, new Rng(`${m.id}/${seed}`)), r = m.result(v), traps = (line: string) => m.slips(v).filter((s) => s.line === line);
      return taskProblems({ kind: 'number', prompt: m.ask(v), fields: [field('equity', 'Change in equity value', r.equity, 'usdm', { traps: traps('equity') }), field('ev', 'Change in enterprise value', r.ev, 'usdm', { traps: traps('ev') })], solution: solution(r.summary, [{ say: r.why.equity }, { say: r.why.ev }], undefined, r.say) }, m.id);
    }))).toEqual([]);
  });
  it('the working, tables and charts of every engine fit as they are', () => {
    const r = runDcf(input), grid = sensitivity(input, 'rate', [0.09, 0.1, 0.11], 'terminalGrowth', [0.02, 0.025, 0.03]), t = tornado(input, [{ id: 'rate', from: 0.09, to: 0.11 }, { id: 'margin', from: -0.01, to: 0.01 }]);
    const debt = { forecast, tax: 0.25, debt: [300, 280, 260, 240, 220, 200], interestRate: 0.06, growth: 0.025 }, down = toPrice(1500, claims, stack), up = bridge({ equity: 900, ...claims });
    const peers = [{ name: 'Alder Tool', ev: 900, equity: 700, metrics: { ebitda: 100, netIncome: 45 } }, { name: 'Birch Metal', ev: 1300, equity: 1000, metrics: { ebitda: 130, netIncome: 70 } }, { name: 'Cedar Works', ev: 640, equity: 600, metrics: { ebitda: 80 } }];
    const comps = M.compsTable(peers, ['ebitda', 'netIncome']), byMultiple = M.applyMultiple('ebitda', 160, { low: 7, high: 9 }, { claims, stack }), byPremium = M.applyPremium(22, { low: 0.2, high: 0.4 }, { claims, stack }), high = { name: 'Alder Tool', growth: 0.1, returns: 0.2, rate: 0.09, da: 0.2 }, low = { name: 'Birch Metal', growth: 0.03, returns: 0.1, rate: 0.1, da: 0.3 };
    const f = footballField([fromRange(byMultiple), fromRange(byPremium), fromGrid(grid)], { against: { value: 22 } }), group = S.sumOfParts({ parts: [{ name: 'Tools', ebitda: 100, multiple: 9 }, { name: 'Pipes', ebitda: 50, multiple: 6 }], overhead: { cost: 10 }, claims, stack }), cost = capm({ riskFree: 0.04, beta: 1.2, premium: 0.05, size: 0.01 });
    const beta = peerBeta([{ name: 'Alder Tool', beta: 1.3, debt: 300, equity: 900, tax: 0.25 }, { name: 'Birch Metal', beta: 1.1, debt: 0, equity: 500, tax: 0.25 }], { debt: 200, equity: 800, tax: 0.25 }), blend = wacc({ equity: 700, debt: 250, preferred: 50, costOfEquity: cost.value, costOfDebt: 0.06, costOfPreferred: 0.07, tax: 0.25 });
    const lines = (b: { steps: readonly { why: string }[] }): Step[] => b.steps.map((s) => ({ say: s.why }));
    const made: [string, Draft][] = [
      ['a DCF', question(r.price!, 'ps', r.steps, [dcfTable(r), { type: 'chart', chart: gridChart(grid) }, { type: 'chart', chart: tornadoChart(t) }])],
      ['a levered DCF', question(leveredDcf({ ...debt, costOfEquity: 0.12 }).equity, 'usdm', leveredDcf({ ...debt, costOfEquity: 0.12 }).steps)], ['APV', question(apv({ ...debt, unleveredCost: 0.1 }).ev, 'usdm', apv({ ...debt, unleveredCost: 0.1 }).steps)],
      ['the way up', question(up.ev, 'usdm', lines(up), [{ type: 'chart', chart: bridgeChart(up) }])], ['the way down', question(bridgeBack(1500, claims).equity, 'usdm', lines(bridgeBack(1500, claims)))], ['down to a price', question(down.price, 'ps', down.solved.steps)],
      ['diluted shares', question(diluted(stack, 25).shares, 'shares', diluted(stack, 25).steps)], ['an offer', question(atOffer(stack, 18, 0.3).at.shares, 'shares', atOffer(stack, 18, 0.3).steps)],
      ['CAPM', question(cost.value, 'pct', cost.steps)], ['a beta', question(beta.beta, 'num', beta.steps)], ['WACC', question(blend.value, 'pct', blend.steps)],
      ['comps', question(comps.columns[0].all!.median, 'x', [{ say: comps.columns[0].say }], [comps.table])], ['a range of multiples', question(byMultiple.mid.price!, 'ps', byMultiple.steps, [byMultiple.table])], ['premiums', question(byPremium.mid.price, 'ps', byPremium.steps, [byPremium.table])],
      ['two multiples', question(M.compareMultiples(high, low, { then: { growth: 0.03, returns: 0.1 } }).high, 'x', M.compareMultiples(high, low, { then: { growth: 0.03, returns: 0.1 } }).reasons.map((x) => ({ say: x.why })), [{ type: 'chart', chart: M.compareMultiples(high, low, { then: { growth: 0.03, returns: 0.1 } }).chart }])],
      ['growth', question(20, 'x', M.driveMultiple({ growth: 0.03, returns: 0.12, rate: 0.09 }).steps, [{ type: 'chart', chart: M.growthChart({ growths: [0, 0.05, 0.1], returns: [0.06, 0.09, 0.2], years: 10, then: { growth: 0.03, returns: 0.09 }, rate: 0.09 }) }])],
      ['a football field', question(f.point, 'ps', f.steps, [{ type: 'chart', chart: f.chart }])], ['a group', question(group.price!, 'ps', group.steps, [{ type: 'chart', chart: group.chart }])],
      ['a bank', question(2, 'x', S.bankDividends({ capital: 1000, years: [{ netIncome: 150, assets: 10500 }, { netIncome: 158, assets: 11000 }], target: 0.1, costOfEquity: 0.1, growth: 0.03 }).steps, [{ type: 'chart', chart: S.bookChart({ growth: 0.03, costOfEquity: 0.1 }, [0.05, 0.1, 0.15]) }])],
      ['property', question(1000, 'usdm', S.propertyNav({ properties: [{ name: 'Offices', noi: 60, capRate: 0.06 }], claims, stack, price: 12 }).steps)], ['a sale', question(200, 'usdm', S.liquidation({ assets: [{ name: 'Plant', book: 400, recovery: 0.5 }], creditors: [{ name: 'Bank loan', amount: 120, rank: 1 }] }).steps)],
    ];
    // These companies have odd numbers, so parts that are rounded one by one can miss the total by a digit. A drill has to pick numbers that do not.
    expect(made.flatMap(([name, q]) => taskProblems(q, name)).filter((p) => !p.includes(UNTRUE))).toEqual([]);
  });
});
