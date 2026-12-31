/** Which number goes with enterprise value and which with equity value, what goes wrong when they are mixed, and what debt and margins do to a multiple. The pairs and their reasons come from `~/finance/multiples`. */
import { bridge } from '~/finance/bridge';
import { acrossDebt, compsTable, MISMATCH, PAIRS, type MetricId } from '~/finance/multiples';
import { companyName, companyNames, drill, fact, facts, n, options, solution, step, trap, type Drill, type Level } from '~/drills/kit';
import { ask, blank, cardSteps, deal, draw, low, whole, type Card } from '../acct/_kit';
import { $, about, pct, times, walkUp } from './_kit';

type Side = 'ev' | 'equity';
const VALUE: Record<Side, string> = { ev: 'Enterprise value', equity: 'Equity value' };
const TEST = 'Ask whether interest has been paid yet. Before interest, use enterprise value. After interest, use equity value.';

// ------------------------------------------------------------------------------------------------ whose number is it?

/** A number that can go under a value: what it is called, which value goes on top, why, and the level it starts at. */
interface Thing { text: string; side: Side; why: string; level: Level }
const known = (level: Level, id: MetricId, text: string): Thing => ({ text, side: PAIRS[id].side, why: PAIRS[id].why, level });
const made = (level: Level, side: Side, text: string, why: string): Thing => ({ text, side, why, level });
const THINGS: Thing[] = [
  known(1, 'revenue', 'Revenue'), known(1, 'ebitda', 'EBITDA'), known(1, 'ebit', 'EBIT'), known(1, 'units', 'Number of stores'),
  made(1, 'ev', 'Gross profit', 'Only the cost of the goods has come out. Lenders have not been paid yet, so it belongs to them as well as to shareholders.'),
  known(1, 'netIncome', 'Net income'), known(1, 'preTaxIncome', 'Pre-tax income'), known(1, 'bookEquity', 'Book equity'),
  made(1, 'equity', 'Dividends on common stock', 'Dividends go to the shareholders and to nobody else.'),

  known(2, 'unleveredCash', 'Unlevered free cash flow'), known(2, 'investedCapital', 'Invested capital'), known(2, 'ebitdar', 'EBITDAR'), known(2, 'units', 'Barrels of oil in the ground'),
  made(2, 'ev', 'Revenue expected next year', 'A forecast follows the same rule. Nobody has been paid out of revenue yet, so it belongs to lenders and shareholders.'),
  known(2, 'leveredCash', 'Levered free cash flow'), known(2, 'tangibleBook', 'Tangible book value'), known(2, 'ffo', 'Funds from operations'),
  made(2, 'equity', 'Net income expected next year', 'A forecast follows the same rule. Interest comes out before net income, so it belongs to shareholders.'),

  made(3, 'ev', 'EBIT less tax at the full rate', 'This is what the company would earn with no debt at all. No interest has come out, so it belongs to both groups.'),
  made(3, 'ev', 'EBITDA less capital spending', 'New equipment has been paid for and lenders have not, so both groups still have a claim on it.'),
  made(3, 'ev', 'Pre-tax income plus interest expense', 'Adding the interest back undoes the payment to lenders. That leads to EBIT, which belongs to both groups.'),
  made(3, 'ev', 'Net income plus interest and taxes', 'With both added back you are at EBIT again, before anybody was paid.'),
  made(3, 'ev', 'Net income plus interest after tax', 'Adding back the interest, less the tax it saved, gives what the company would earn with no debt. That belongs to both groups.'),
  made(3, 'equity', 'EBITDA less interest', 'The lenders have just had their interest, so what is left is not theirs any more.'),
  made(3, 'equity', 'Net income plus D&A', 'Adding back D&A does not bring the interest back. Lenders have been paid, so this belongs to shareholders.'),
  made(3, 'equity', 'Net income plus taxes', 'That is pre-tax income again, and interest came out before it.'),
  made(3, 'equity', 'EBIT less interest expense', 'That is pre-tax income. Lenders have had their part.'),
  made(3, 'equity', 'Cash from operations less capital spending, as US companies report it', 'Under US rules, interest comes out of cash from operations, so lenders have already been paid.'),
];
const things = (level: Level, side?: Side): Thing[] => THINGS.filter((x) => x.level === level && (!side || x.side === side));
const cards = (level: Level): Card[] => things(level).map((x) => [x.text, x.side, x.why]);

// ------------------------------------------------------------------------------------------------ the multiples of one company

interface Company { ev: number; equity: number; ebitda: number; ebit: number; netIncome: number }
/** The three usual multiples of one company, from the engine that fills a comps table. */
function multiplesOf({ ev, equity, ebitda, ebit, netIncome }: Company): { ebitda: number; ebit: number; pe: number } {
  const [a, b, c] = compsTable([{ name: 'the company', ev, equity, metrics: { ebitda, ebit, netIncome } }], ['ebitda', 'ebit', 'netIncome']).columns.map((x) => x.values[0] ?? NaN);
  return { ebitda: a, ebit: b, pe: c };
}
const clean = (...xs: number[]): boolean => whole(...xs.map((x) => x * 10));

export const drills: Drill[] = [
  drill('ev.pairs/which-value', 'Match each number to its value', [1, 2, 3], (rng, level) => {
    const more = rng.chance(0.5) ? 1 : 0;
    const dealt = level === 1 ? deal(rng, cards(1), { ev: 2 + more, equity: 3 - more }) : level === 2 ? rng.shuffle([...deal(rng, cards(2), { ev: 2, equity: 2 }), ...deal(rng, cards(1), { ev: 1, equity: 1 })]) : deal(rng, cards(3), { ev: 3 + more, equity: 4 - more });
    return {
      kind: 'sort', prompt: 'You divide the value of a company by each of these to get a multiple. Which value goes on top?',
      bins: [{ id: 'ev', label: VALUE.ev }, { id: 'equity', label: VALUE.equity }], cards: dealt,
      hints: ['Who still has a claim on this number? Only the shareholders, or the lenders as well?', TEST],
      solution: solution('Before interest, enterprise value. After interest, equity value.', cardSteps(dealt), level === 3 ? 'Whatever a number is called, follow the interest. If it has come out, or was never put back, the number belongs to shareholders.' : TEST, 'I ask whether interest has been paid yet. If it has not, the number belongs to lenders and shareholders together, and it goes with enterprise value. If it has, only shareholders are left, and it goes with equity value.'),
      seconds: [30, 40, 65][level - 1],
    };
  }),

  drill('ev.pairs/three-multiples', 'Work out EV/EBITDA and P/E', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => { const ebitda = r.step(40, 200, 10), ev = ebitda * r.step(6, 14, 0.5), netIncome = r.step(10, 100, 5), equity = netIncome * r.step(9, 28, 0.5); return { ebitda, ev, netIncome, equity, net: ev - equity }; }, (x) => whole(x.ev, x.equity) && x.netIncome >= 0.25 * x.ebitda && x.netIncome <= 0.55 * x.ebitda && x.net >= 0.1 * x.ev && x.net <= 0.5 * x.ev);
      const got = multiplesOf({ ...v, ebit: v.ebitda }), given = [fact('Enterprise value', v.ev, 'usdm', 0), fact('Equity value', v.equity, 'usdm', 0), fact('EBITDA', v.ebitda, 'usdm', 0), fact('Net income', v.netIncome, 'usdm', 0)];
      return {
        kind: 'number', prompt: `Work out two multiples for ${name}.`, show: [facts(given)],
        fields: [
          blank('ebitda', 'EV/EBITDA', got.ebitda, 'x', { traps: [trap(v.equity / v.ebitda, 'You used equity value. EBITDA belongs to lenders as well, so it needs enterprise value on top.'), trap(v.ev / v.netIncome, 'You divided by net income. The bottom of this one is EBITDA.'), trap(v.ebitda / v.ev, 'It is the other way up: the value goes on top.')] }),
          blank('pe', 'P/E', got.pe, 'x', { traps: [trap(v.ev / v.netIncome, 'You used enterprise value. Lenders have had their interest before net income, so only equity value goes with it.'), trap(v.equity / v.ebitda, 'You divided by EBITDA. The E in P/E is earnings, which is net income.'), trap(v.netIncome / v.equity, 'It is the other way up: the value goes on top.')] }),
        ],
        hints: ['Which of the two values belongs with EBITDA, and which with net income?', TEST],
        solution: solution(`${times(got.ebitda)} EBITDA and ${times(got.pe)} earnings.`, [
          step('EBITDA is before interest, so it belongs to lenders and shareholders. Put enterprise value on top.', `${$(v.ev)} / ${$(v.ebitda)} = ${times(got.ebitda)}`), step('Net income is after interest, so it belongs to shareholders alone. Put equity value on top.', `${$(v.equity)} / ${$(v.netIncome)} = ${times(got.pe)}`),
        ], TEST, `EV/EBITDA is ${$(v.ev)} over ${$(v.ebitda)}, or ${times(got.ebitda)}. P/E is equity value of ${$(v.equity)} over net income of ${$(v.netIncome)}, or ${times(got.pe)}.`),
        seconds: 45,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const ebitda = r.step(50, 300, 10), da = ebitda * r.pick([0.1, 0.2, 0.25, 0.3, 0.4]), debt = r.step(50, 900, 50), cash = r.step(10, 200, 10), rate = r.pick([0.05, 0.06, 0.08, 0.1]), tax = r.pick([0.2, 0.25]), ev = ebitda * r.step(6, 14, 0.5), interest = debt * rate, preTax = ebitda - da - interest; return { ebitda, da, debt, cash, tax, ev, interest, preTax, ebit: ebitda - da, equity: ev - debt + cash, netIncome: preTax * (1 - tax) }; }, (x) => whole(x.ev, x.da, x.interest, x.equity, x.netIncome) && x.netIncome > 0.2 * x.ebitda && x.equity > 0.3 * x.ev && clean(x.ev / x.ebit, x.equity / x.netIncome) && x.equity / x.netIncome < 40);
      const ev = bridge({ equity: v.equity, debt: v.debt, cash: v.cash }).ev, got = multiplesOf({ ...v, ev });
      return {
        kind: 'number', prompt: `Work out enterprise value and three multiples for ${name}.`,
        show: [facts([fact('Equity value', v.equity, 'usdm', 0), fact('Debt', v.debt, 'usdm', 0), fact('Cash', v.cash, 'usdm', 0)]), facts([fact('EBITDA', v.ebitda, 'usdm', 0), fact('D&A', v.da, 'usdm', 0), fact('Interest', v.interest, 'usdm', 0), fact('Tax rate', v.tax, 'pct')])],
        fields: [
          blank('ev', 'Enterprise value', ev, 'usdm', { decimals: 0, traps: [trap(v.equity + v.debt, 'Take off the cash as well. A buyer gets it with the company.'), trap(v.equity + v.debt + v.cash, 'Cash comes off on the way up to enterprise value.'), trap(v.equity - v.debt + v.cash, 'That goes down the bridge. From equity value you go up: add debt and take off cash.')] }),
          blank('ebitda', 'EV/EBITDA', got.ebitda, 'x', { traps: [trap(v.equity / v.ebitda, 'You used equity value. EBITDA belongs to lenders as well.')] }),
          blank('ebit', 'EV/EBIT', got.ebit, 'x', { traps: [trap(v.equity / v.ebit, 'You used equity value. EBIT is before interest, so it belongs to lenders as well.'), trap(got.ebitda, 'That is EV/EBITDA. Take D&A off first to get EBIT.'), trap(ev / (v.ebitda + v.da), 'D&A comes off EBITDA to give EBIT.')] }),
          blank('pe', 'P/E', got.pe, 'x', { traps: [trap(ev / v.netIncome, 'You used enterprise value. Net income is after interest, so it goes with equity value.'), trap(v.equity / v.preTax, 'You left out tax. Net income is what is left after interest and tax.'), trap(v.equity / (v.ebit * (1 - v.tax)), 'You left out the interest. It comes off before tax.'), trap(v.equity / ((v.ebitda - v.interest) * (1 - v.tax)), 'You left out D&A.')] }),
        ],
        hints: ['Walk up the bridge first. Then work down from EBITDA to EBIT and to net income.', `Enterprise value is ${$(ev)}, and net income is ${$(v.netIncome)}.`],
        solution: solution(`${times(got.ebitda)} EBITDA, ${times(got.ebit)} EBIT and ${times(got.pe)} earnings.`, [
          step('Walk up from equity value to enterprise value.', walkUp(v.equity, { debt: v.debt, cash: v.cash })), step('EBITDA is before interest, so it goes with enterprise value.', `${$(ev)} / ${$(v.ebitda)} = ${times(got.ebitda)}`),
          step('Take off D&A to get EBIT.', `${$(v.ebitda)} - ${$(v.da)} = ${$(v.ebit)}`), step('EBIT is before interest too.', `${$(ev)} / ${$(v.ebit)} = ${times(got.ebit)}`),
          step('Take off interest, and then tax, to get net income.', `(${$(v.ebit)} - ${$(v.interest)}) * (1 - ${pct(v.tax)}) = ${$(v.netIncome)}`), step('Lenders have been paid by now, so net income goes with equity value.', `${$(v.equity)} / ${$(v.netIncome)} = ${times(got.pe)}`),
        ], TEST, `Enterprise value is ${$(ev)}, so it trades at ${times(got.ebitda)} EBITDA and ${times(got.ebit)} EBIT. Net income is ${$(v.netIncome)}, and against ${$(v.equity)} of equity value that is a P/E of ${times(got.pe)}.`),
        seconds: 150,
      };
    }
    const v = draw(rng, (r) => { const multiple = r.step(6, 16, 0.5), da = r.pick([0.1, 0.2, 0.25, 0.3, 0.4]), turns = r.pick([0, 0, 1, 2, 2.5, 3, 4, 5]), rate = r.pick([0.05, 0.06, 0.08, 0.1]), tax = r.pick([0.2, 0.25]), row = turns < multiple ? acrossDebt({ ebitda: 100, da: da * 100, ev: multiple * 100, interestRate: rate, tax }, [0, turns * 100]).rows[1] : null; return { multiple, da, turns, rate, tax, pe: row?.pe ?? 0, netIncome: row?.netIncome ?? 0 }; }, (x) => x.netIncome >= 15 && x.pe >= 6 && x.pe <= 40 && clean(x.pe) && whole(x.netIncome * 10) && x.turns <= 0.6 * x.multiple);
    const { multiple, da, turns, rate, tax, pe, netIncome } = v, ev = multiple * 100, ebit = 100 - da * 100, debt = turns * 100, interest = debt * rate, equity = ev - debt, toEbit = ev / ebit, owes = turns > 0;
    return {
      kind: 'number', prompt: `${name} trades at ${times(multiple)} EBITDA. D&A is ${pct(da)} of EBITDA, and the tax rate is ${pct(tax)}. ${owes ? `Its debt is ${times(turns)} EBITDA and costs ${pct(rate)} a year. It has no cash.` : 'It has no debt and no cash.'} What are its EV/EBIT and its P/E?`,
      fields: [
        blank('ebit', 'EV/EBIT', toEbit, 'x', { traps: [trap(multiple * (1 - da), 'That makes the multiple smaller. EBIT is less than EBITDA, so the same value is a bigger multiple of it.'), trap(multiple * (1 + da), `Take D&A off EBITDA and divide again. Adding ${pct(da)} to the multiple is close and too low.`), trap(multiple, 'That is EV/EBITDA. EBIT is what is left after D&A.')] }),
        blank('pe', 'P/E', pe, 'x', { traps: [trap(ev / netIncome, 'That is enterprise value over net income. Take the debt off the value first.'), trap(equity / (ebit * (1 - tax)), 'You left out the interest on the debt. It comes off before tax.'), trap(equity / (ebit - interest), 'That is before tax.'), trap(equity / ((100 - interest) * (1 - tax)), 'You left out D&A.'), ...(owes ? [trap(toEbit, 'That is EV/EBIT. Net income is what is left after interest and tax too.')] : [])] }),
      ],
      hints: ['You have no dollar amounts, so choose one. Say EBITDA is $100m.', `Then the whole business is worth ${$(ev)}, and EBIT is ${$(ebit)}.${owes ? ` The debt is ${$(debt)}.` : ''}`],
      solution: solution(`${times(toEbit)} EBIT and ${times(pe)} earnings.`, [
        step('There are no dollar amounts, so choose one that makes it easy. Say EBITDA is $100m.', `${times(multiple)} * $100m = ${$(ev)}`), step('Take off D&A to get EBIT, and divide.', `${$(ev)} / ($100m - ${$(da * 100)}) = ${times(toEbit)}`),
        ...(owes ? [step('Take the debt off to get equity value.', `${$(ev)} - ${$(debt)} = ${$(equity)}`), step('Take interest and tax off EBIT to get net income.', `(${$(ebit)} - ${$(interest)}) * (1 - ${pct(tax)}) = ${$(netIncome)}`)] : [step('There is no interest, so only tax is left to take off. That gives net income.', `${$(ebit)} * (1 - ${pct(tax)}) = ${$(netIncome)}`)]),
        step(owes ? 'Equity value goes with net income.' : 'With no debt and no cash, equity value is the same as enterprise value.', `${$(equity)} / ${$(netIncome)} = ${times(pe)}`),
      ], 'When a question has only percentages, make EBITDA $100m. Every percentage is then a number of dollars.', `I’ll say EBITDA is $100m, so the business is worth ${$(ev)}. EBIT is ${$(ebit)}, and that makes ${times(toEbit)}. ${owes ? `Debt is ${$(debt)}, so the shares are worth ${$(equity)}. I take off ${$(interest)} of interest and then ${pct(tax)} tax, and` : 'After tax,'} net income is ${$(netIncome)}. ${$(equity)} over ${$(netIncome)} is ${times(pe)}.`),
      seconds: 110,
    };
  }, ['ev.bridge']),

  drill('ev.pairs/mixed', 'Spot and fix a mixed multiple', [1, 2, 3], (rng, level) => {
    if (level === 3) {
      const v = draw(rng, (r) => { const ebitda = [r.step(40, 300, 10), r.step(40, 300, 10)], real = [r.step(7, 14, 0.5), r.step(6, 13, 0.5)], turns = [r.step(2, 6, 0.5), r.pick([-1, -0.5, 0, 0.5, 1])]; return { ebitda, real, net: turns.map((t, i) => t * ebitda[i]), mixed: real.map((m, i) => m - turns[i]) }; }, (x) => x.mixed[0] >= 2 && x.mixed[0] <= x.mixed[1] - 1 && x.real[0] >= x.real[1] && x.real[0] - x.real[1] <= 4 && x.ebitda[0] !== x.ebitda[1] && whole(...x.net, x.real[0] * x.ebitda[0], x.real[1] * x.ebitda[1]));
      const { ebitda, net, mixed } = v, equity = mixed.map((m, i) => m * ebitda[i]), ev = equity.map((e, i) => bridge({ equity: e, debt: Math.max(0, net[i]), cash: Math.max(0, -net[i]) }).ev), real = ev.map((e, i) => e / ebitda[i]), alike = Math.abs(real[0] - real[1]) < 1e-9, names = ['A', 'B'], [first, second] = companyNames(rng, 2, rng.pick(['industrial', 'consumer', 'services']));
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `An intern divides equity value by EBITDA and says that ${first} (A) is cheaper than ${second} (B). ${net[1] < 0 ? 'B has more cash than debt, so its net debt is negative. ' : ''}Put the right value on top. What is EV/EBITDA for each?`,
        head: ['$ in millions', 'A', 'B'], rows: [
          { label: 'EBITDA', cells: ebitda }, { label: 'Net debt', cells: net }, { label: 'Equity value / EBITDA', cells: mixed.map((m) => ({ given: m, unit: 'x' as const, decimals: 1 })) },
          { label: 'Enterprise value', cells: ev.map((e, i) => ask(e, 'usdm', { decimals: 0, traps: [trap(equity[i], 'That is equity value. Add net debt to get the value of the whole business.'), trap(equity[i] - net[i], net[i] < 0 ? 'Net cash comes off on the way up to enterprise value.' : 'You are going up from equity value, so net debt goes on.')] })) },
          { label: 'EV / EBITDA', cells: real.map((m, i) => ask(m, 'x', { traps: [trap(mixed[i], 'That is still the intern’s multiple, without the lenders.'), trap(mixed[i] - net[i] / ebitda[i], net[i] < 0 ? 'Net cash comes off on the way up to enterprise value.' : 'You are going up from equity value, so net debt goes on.')] })), total: true },
        ],
        hints: ['Turn the intern’s multiple back into dollars. Multiply it by EBITDA.', `Equity value is ${$(equity[0])} for A and ${$(equity[1])} for B. What is missing on the way up to enterprise value?`],
        solution: solution(alike ? `Both cost the same, ${times(real[0])} EBITDA.` : `A is at ${times(real[0])} and B at ${times(real[1])}, so A is the more expensive one.`, [
          ...names.flatMap((x, i) => [step(`**Company ${x}.** The intern’s multiple times EBITDA gives back equity value.`, `${times(mixed[i])} * ${$(ebitda[i])} = ${$(equity[i])}`), step(net[i] > 0 ? 'Add net debt, and divide by EBITDA again.' : net[i] < 0 ? 'Take off net cash, and divide by EBITDA again.' : 'There is no net debt, so enterprise value is the same, and so is the multiple.', `${net[i] ? `(${$(equity[i])} ${net[i] > 0 ? '+' : '-'} ${$(Math.abs(net[i]))})` : $(equity[i])} / ${$(ebitda[i])} = ${times(real[i])}`)]),
          step(`${MISMATCH.ev} Here ${alike ? 'the two businesses cost the same' : 'A costs more'}, and A only looked cheap because lenders paid for so much of it.`),
        ], 'EBITDA belongs to lenders too, so the value on top has to include them.', `I’d put enterprise value on top, because EBITDA is before interest. With net debt added, A is at ${times(real[0])} and B at ${times(real[1])}. ${alike ? 'So neither is cheaper.' : 'So A is the more expensive one.'} A only looked cheap because it carries more debt for its size.`),
        seconds: 100,
      };
    }
    const pool = level === 1 ? things(1) : [...things(2), ...things(3)], name = companyName(rng), bad = rng.pick(pool), rest = rng.some(pool.filter((x) => x !== bad), 3), wrongSide: Side = bad.side === 'ev' ? 'equity' : 'ev', text = (x: Thing, side: Side) => `${VALUE[side]} / ${/ (less|plus) /.test(x.text) ? `(${low(x.text)})` : low(x.text)}`;
    return {
      kind: 'choice', prompt: `An intern’s page on ${name} has four multiples. One of them has the wrong value on top. Which one?`,
      options: options(text(bad, wrongSide), `${bad.why} ${MISMATCH[bad.side]}`, rest.map((x) => [text(x, x.side), `This one is right. ${x.why}`])),
      hints: ['For each one, ask who has a claim on the number at the bottom.', TEST],
      solution: solution(`“${text(bad, wrongSide)}” is the wrong one. ${VALUE[bad.side]} goes on top.`, [step(`**${bad.text}.** ${bad.why}`), step(MISMATCH[bad.side]), ...rest.map((x) => step(`**${x.text}.** ${x.why}`))], TEST, `The wrong one is ${VALUE[wrongSide].toLowerCase()} over ${low(bad.text)}. ${bad.side === 'ev' ? 'That belongs to lenders as well as shareholders, so enterprise value goes on top.' : 'That belongs to shareholders alone, so equity value goes on top.'}`),
      seconds: level === 1 ? 30 : 45,
    };
  }),

  drill('ev.pairs/more-debt', 'See what debt does to multiples', [1, 2, 3], (rng, level) => {
    const head = ['$ in millions', 'No debt', 'With debt'], money = { decimals: 0 };
    if (level === 1) {
      const v = draw(rng, (r) => { const ebitda = r.step(50, 200, 10), ev = ebitda * r.step(6, 14, 0.5), debt = ebitda * r.step(1, 6, 0.5); return { ebitda, ev, debt }; }, (x) => whole(x.ev, x.debt) && x.debt <= 0.7 * x.ev), [none, some] = acrossDebt({ ebitda: v.ebitda, da: 0, ev: v.ev, interestRate: 0.06 }, [0, v.debt]).rows;
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `Two companies run the same business, and each business is worth ${$(v.ev)}. One has no debt. The other owes ${$(v.debt)}. Neither has any cash. Fill in the rest.`, head,
        rows: [
          { label: 'EBITDA', cells: [v.ebitda, v.ebitda] }, { label: 'Enterprise value', cells: [v.ev, v.ev] }, { label: 'Debt', cells: [0, v.debt] },
          { label: 'Equity value', cells: [ask(none.equity, 'usdm', money), ask(some.equity, 'usdm', { ...money, traps: [trap(v.ev, 'Lenders are paid first, so what they are owed comes off.'), trap(v.ev + v.debt, 'You are going down from enterprise value, so debt comes off.')] })] },
          { label: 'EV / EBITDA', cells: [none, some].map((x) => ask(x.evEbitda, 'x', { traps: [trap(some.mixed, 'That is equity value over EBITDA. Use enterprise value here.'), trap((v.ev + v.debt) / v.ebitda, 'The debt is already part of enterprise value.')] })) },
          { label: 'Equity value / EBITDA', cells: [ask(none.mixed, 'x'), ask(some.mixed, 'x', { traps: [trap(some.evEbitda, 'That is EV/EBITDA. Put equity value on top here.')] })] },
        ],
        hints: ['Enterprise value is there already. Take off the debt to get equity value.', `Equity value is ${$(none.equity)} without debt and ${$(some.equity)} with it.`],
        solution: solution(`EV/EBITDA is ${times(some.evEbitda)} for both. Equity value over EBITDA drops from ${times(none.mixed)} to ${times(some.mixed)}.`, [
          step('Take the debt off to get equity value.', `${$(v.ev)} - ${$(v.debt)} = ${$(some.equity)}`), step('Enterprise value and EBITDA are the same for both, so EV/EBITDA is too.', `${$(v.ev)} / ${$(v.ebitda)} = ${times(some.evEbitda)}`),
          step('Now the mixed one, for the company with debt.', `${$(some.equity)} / ${$(v.ebitda)} = ${times(some.mixed)}`), step(`It is the same business, and on the last line it looks cheaper. All that changed is who paid for it.`),
        ], 'When the two sides match, debt does not change the multiple of EBITDA.', `The business is the same, so EV/EBITDA is ${times(some.evEbitda)} for both. If I put equity value over EBITDA, the one with debt looks cheaper at ${times(some.mixed)}, and that only shows who paid for the business.`),
        seconds: 75,
      };
    }
    const v = draw(rng, (r) => { const ebit = r.step(40, 200, 10), ev = ebit * r.step(6, level === 2 ? 14 : 26, 0.5), debt = ebit * r.pick([1, 2, 2.5, 3, 4, 5]), rate = r.pick([0.04, 0.05, 0.06, 0.08, 0.1]), tax = r.pick([0.2, 0.25]), interest = debt * rate; return { ebit, ev, debt, rate, tax, interest, ok: debt < 0.65 * ev && interest < 0.6 * ebit }; }, (x) => { if (!x.ok || !whole(x.ev, x.debt, x.interest * 2, (x.ebit - x.interest) * (1 - x.tax) * 2)) return false; const a = x.ev / (x.ebit * (1 - x.tax)), b = (x.ev - x.debt) / ((x.ebit - x.interest) * (1 - x.tax)); return clean(b) && b < 45 && a < 45 && Math.abs(a - b) > 0.6 && (level === 2 ? b < a : true); });
    const { ebit, ev, debt, rate, tax, interest } = v, [none, some] = acrossDebt({ ebitda: ebit, da: 0, ev, interestRate: rate, tax }, [0, debt]).rows, a = none.pe!, b = some.pe!, afterTax = rate * (1 - tax), even = 1 / afterTax, lost = none.netIncome - some.netIncome, lower = b < a;
    const slice = [step('What does the debt take away from the shares? Its own amount in value, and the interest after tax in earnings.', `${$(interest)} * (1 - ${pct(tax)}) = ${$(lost)}`), step('So it is a slice with a P/E of its own.', `${$(debt)} / ${$(lost)} = ${times(even)}`), step(`Taking a slice at ${times(even)} out of a company at ${times(a)} leaves something ${lower ? 'lower' : 'higher'}, in the same way that dropping ${lower ? 'a good grade lowers' : 'a bad grade lifts'} an average.`)];
    const why = lower ? `The debt has a P/E of ${times(even)}, above the ${times(a)} of the company without debt, so what is left is lower.` : `The debt has a P/E of ${times(even)}, below the ${times(a)} of the company without debt, so what is left is higher.`;
    if (level === 2) return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `Two companies run the same business. One has no debt. The other owes ${$(debt)} at ${pct(rate)} interest. Both pay ${pct(tax)} tax, and neither has any cash. Fill in the rest, with interest as a plus.`, head,
      rows: [
        { label: 'Enterprise value', cells: [ev, ev] }, { label: 'EBIT', cells: [ebit, ebit] },
        { label: 'Interest', cells: [0, ask(interest, 'usdm', { decimals: 1, traps: [trap(interest * (1 - tax), 'That is after tax. This line comes before tax.')] })] },
        { label: 'Net income', cells: [ask(none.netIncome, 'usdm', { decimals: 1, traps: [trap(ebit, 'Take tax off as well.')] }), ask(some.netIncome, 'usdm', { decimals: 1, traps: [trap(none.netIncome - interest, 'Interest comes off before tax, so it saves some tax. You took it off after tax.'), trap(ebit - interest, 'Take tax off as well.'), trap(none.netIncome, 'The interest has to come off first.')] })] },
        { label: 'Equity value', cells: [ask(none.equity, 'usdm', money), ask(some.equity, 'usdm', { ...money, traps: [trap(ev, 'Lenders are paid first, so what they are owed comes off.'), trap(ev + debt, 'You are going down from enterprise value, so debt comes off.')] })] },
        { label: 'P/E', cells: [ask(a, 'x', { traps: [trap(ev / ebit, 'That is EV/EBIT. The E in P/E is net income, after tax.')] }), ask(b, 'x', { traps: [trap(ev / some.netIncome, 'You used enterprise value. Net income goes with equity value.'), trap(some.equity / (ebit - interest), 'That is before tax.'), trap(some.equity / none.netIncome, 'You used the net income of the company without debt.')] })], total: true },
      ],
      hints: ['Go down line by line. Interest is the debt times the rate, and it comes off before tax.', `With debt, net income is ${$(some.netIncome)} and equity value is ${$(some.equity)}.`],
      solution: solution(`${times(a)} without debt and ${times(b)} with it.`, [
        step('Without debt, only tax comes off EBIT.', `${$(ebit)} * (1 - ${pct(tax)}) = ${$(none.netIncome)}`), step('With debt, interest comes off first.', `(${$(ebit)} - ${$(interest)}) * (1 - ${pct(tax)}) = ${$(some.netIncome)}`),
        step('Without debt, equity value is the whole enterprise value.', `${$(ev)} / ${$(none.netIncome)} = ${times(a)}`), step('With debt, the shares are worth what is left after lenders.', `(${$(ev)} - ${$(debt)}) / ${$(some.netIncome)} = ${times(b)}`),
        step(`Net income is ${about(lost / none.netIncome)} lower, and equity value is ${about(debt / ev)} lower. The value drops by more, so the P/E is lower.`),
      ], 'Debt lowers both parts of a P/E. Unless P/Es are high, it lowers the value by more, so the company without debt has the higher one.', `The company with no debt has the higher P/E, ${times(a)} against ${times(b)}. Debt lowers net income and equity value, and here it lowers equity value by more. EV/EBIT is the same for both, because that is before interest.`),
      seconds: 130,
    };
    return {
      kind: 'number', prompt: 'Companies A and B run the same business, and neither has any cash. A has no debt, and B has borrowed. What is the P/E of each, and at what P/E would the debt make no difference?',
      show: [facts([fact('Enterprise value, each', ev, 'usdm', 0), fact('EBIT, each', ebit, 'usdm', 0), fact('Debt of B', debt, 'usdm', 0), fact('Interest rate', rate, 'pct'), fact('Tax rate', tax, 'pct')])],
      fields: [
        blank('a', 'P/E of A', a, 'x', { traps: [trap(ev / ebit, 'That is EV/EBIT. The E in P/E is net income, after tax.')] }),
        blank('b', 'P/E of B', b, 'x', { traps: [trap(ev / some.netIncome, 'You used enterprise value. Net income goes with equity value.'), trap(some.equity / (none.netIncome - interest), 'Interest comes off before tax, so it saves some tax. You took it off after tax.'), trap(some.equity / none.netIncome, 'B has less net income than A, because it pays interest.'), trap(some.equity / (ebit - interest), 'That is before tax.')] }),
        blank('even', 'P/E where debt changes nothing', even, 'x', { traps: [trap(1 / rate, `That is one over the interest rate. Interest saves tax, so use the rate after tax, ${pct(afterTax)}.`), trap(afterTax, 'That is the cost after tax. The P/E is one over it.')] }),
      ],
      hints: ['The debt takes value away from the shares, and it takes interest after tax away from earnings. What is one over the other?', `Net income is ${$(none.netIncome)} for A and ${$(some.netIncome)} for B.`],
      solution: solution(`A: ${times(a)}. B: ${times(b)}. The debt changes nothing at ${times(even)}.`, [
        step('A pays no interest, so only tax comes off EBIT.', `${$(ev)} / (${$(ebit)} * (1 - ${pct(tax)})) = ${times(a)}`), step('For B, take the debt off the value and the interest off EBIT.', `(${$(ev)} - ${$(debt)}) / ((${$(ebit)} - ${$(interest)}) * (1 - ${pct(tax)})) = ${times(b)}`), ...slice,
      ], 'Debt lowers a P/E that is below one over its cost after tax, and lifts one that is above it.', `A is at ${times(a)} and B at ${times(b)}. ${why} That turning point is one over the cost of the debt after tax, ${pct(afterTax)}.`),
      seconds: 150,
    };
  }, ['val.multiples']),

  drill('ev.pairs/margin', 'Turn revenue multiples into EBITDA multiples', [1, 2, 3], (rng, level) => {
    const MARGINS = [0.08, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5];
    if (level === 1) {
      const name = companyName(rng), v = draw(rng, (r) => ({ sales: r.step(0.5, 9, 0.5), margin: r.pick(MARGINS) }), (x) => clean(x.sales / x.margin) && x.sales / x.margin >= 4 && x.sales / x.margin <= 30), got = v.sales / v.margin;
      return {
        kind: 'number', prompt: `${name} trades at ${times(v.sales)} revenue, and its EBITDA margin is ${pct(v.margin)}. What is its EV/EBITDA?`,
        fields: [blank('ebitda', 'EV/EBITDA', got, 'x', { traps: [trap(v.sales * v.margin, 'You multiplied. EBITDA is only part of revenue, so the same value is a bigger multiple of it.'), trap(1 / v.margin, `That would be right at 1x revenue. Here a buyer pays ${times(v.sales)}.`), trap(v.sales / (1 - v.margin), 'You divided by what the costs take. Divide by what is left, the margin.'), trap(v.sales * 100 * v.margin, 'You multiplied. Divide by the margin.')] })],
        hints: ['Say revenue is $100m. What is the business worth, and what is EBITDA?', `With $100m of revenue, the business is worth ${$(v.sales * 100)} and EBITDA is ${$(v.margin * 100)}.`],
        solution: solution(`${times(got)} EBITDA.`, [step('Say revenue is $100m.', `${times(v.sales)} * $100m = ${$(v.sales * 100)}`), step('The margin says how much of it is EBITDA.', `$100m * ${pct(v.margin)} = ${$(v.margin * 100)}`), step('Divide the one by the other. It is the same as dividing the revenue multiple by the margin.', `${$(v.sales * 100)} / ${$(v.margin * 100)} = ${times(got)}`)], 'EV/EBITDA is EV/revenue divided by the EBITDA margin.', `${times(v.sales)} revenue over a margin of ${pct(v.margin)} is ${times(got)} EBITDA.`),
        seconds: 25,
      };
    }
    if (level === 2 && rng.chance(0.6)) {
      const v = draw(rng, (r) => ({ sales: [r.step(0.5, 4, 0.5), r.step(1.5, 8, 0.5)], margin: [r.pick(MARGINS), r.pick(MARGINS)] }), (x) => { const m = x.sales.map((s, i) => s / x.margin[i]); return clean(...m) && x.sales[0] < x.sales[1] && m[0] > m[1] + 0.9 && m[1] >= 5 && m[0] <= 30; }), got = v.sales.map((s, i) => s / v.margin[i]);
      return {
        kind: 'number', prompt: `Company A trades at ${times(v.sales[0])} revenue and company B at ${times(v.sales[1])}, so A looks cheaper. The EBITDA margin of A is ${pct(v.margin[0])}, and that of B is ${pct(v.margin[1])}. What is EV/EBITDA for each?`,
        fields: got.map((m, i) => blank(['a', 'b'][i], `EV/EBITDA of ${['A', 'B'][i]}`, m, 'x', { traps: [trap(v.sales[i] * v.margin[i], 'You multiplied. EBITDA is only part of revenue, so the same value is a bigger multiple of it.'), trap(v.sales[i] / v.margin[1 - i], 'You used the margin of the other company.'), trap(1 / v.margin[i], `That would be right at 1x revenue. Here it is ${times(v.sales[i])}.`)] })),
        hints: ['How much EBITDA does each one make from $100m of revenue?', `From $100m of revenue, A makes ${$(v.margin[0] * 100)} of EBITDA and B makes ${$(v.margin[1] * 100)}.`],
        solution: solution(`A is at ${times(got[0])} and B at ${times(got[1])}. On what it earns, A is the more expensive one.`, [step('Divide the revenue multiple of A by its margin.', `${times(v.sales[0])} / ${pct(v.margin[0])} = ${times(got[0])}`), step('Do the same for B.', `${times(v.sales[1])} / ${pct(v.margin[1])} = ${times(got[1])}`), step(`A keeps ${n(v.margin[0] * 100)} cents of each dollar of sales as EBITDA, and B keeps ${n(v.margin[1] * 100)}. A revenue multiple does not show that.`)], 'A revenue multiple only compares companies that should end up with similar margins.', `Divide by the margin. A is at ${times(got[0])} EBITDA and B at ${times(got[1])}, so A is the expensive one. The revenue multiple hides how much of each dollar the company keeps.`),
        seconds: 50,
      };
    }
    if (level === 2) {
      const name = companyName(rng), v = draw(rng, (r) => ({ revenue: r.step(100, 900, 50), margin: r.pick(MARGINS), multiple: r.step(6, 14, 0.5) }), (x) => clean(x.multiple * x.margin) && whole(x.multiple * x.margin * x.revenue)), sales = v.multiple * v.margin, ev = sales * v.revenue;
      return {
        kind: 'number', prompt: `Companies like ${name} trade at ${times(v.multiple)} EBITDA. ${name} has ${$(v.revenue)} of revenue and an EBITDA margin of ${pct(v.margin)}. At the same multiple, what is the business worth, and what multiple of revenue is that?`,
        fields: [
          blank('ev', 'Enterprise value', ev, 'usdm', { decimals: 0, traps: [trap(v.multiple * v.revenue, 'You put a multiple of EBITDA on revenue. Work out EBITDA first.'), trap(v.revenue * v.margin, 'That is EBITDA. Now multiply it.')] }),
          blank('sales', 'EV/revenue', sales, 'x', { traps: [trap(v.multiple / v.margin, 'You divided by the margin. Revenue is bigger than EBITDA, so its multiple is smaller.'), trap(v.multiple, 'That is the multiple of EBITDA. Divide the value by revenue.')] }),
        ],
        hints: ['Work out EBITDA first.', `EBITDA is ${$(v.revenue * v.margin)}.`],
        solution: solution(`${$(ev)}, which is ${times(sales)} revenue.`, [step('Work out EBITDA.', `${$(v.revenue)} * ${pct(v.margin)} = ${$(v.revenue * v.margin)}`), step('Put the multiple on it.', `${times(v.multiple)} * ${$(v.revenue * v.margin)} = ${$(ev)}`), step('Divide by revenue.', `${$(ev)} / ${$(v.revenue)} = ${times(sales)}`), step('There is a shortcut: the multiple of EBITDA times the margin.', `${times(v.multiple)} * ${pct(v.margin)} = ${times(sales)}`)], 'EV/revenue is EV/EBITDA times the margin.', `EBITDA is ${$(v.revenue * v.margin)}, and at ${times(v.multiple)} the business is worth ${$(ev)}. That is ${times(sales)} revenue, which is also ${times(v.multiple)} times the margin of ${pct(v.margin)}.`),
        seconds: 45,
      };
    }
    const name = companyName(rng, 'software'), v = draw(rng, (r) => ({ sales: r.int(3, 12), growth: r.pick([0.2, 0.25, 0.3, 0.4, 0.5]), years: r.int(2, 4), margin: r.pick([0.2, 0.25, 0.3, 0.35, 0.4]) }), (x) => x.sales / x.margin <= 50), bigger = (1 + v.growth) ** v.years, now = v.sales / v.margin, later = v.sales / (bigger * v.margin), up = n(bigger, 4);
    return {
      kind: 'number', prompt: `${name} makes no profit yet and trades at ${times(v.sales)} revenue. Its revenue should grow ${pct(v.growth)} a year, and in ${v.years} years its EBITDA margin should reach ${pct(v.margin)}. At that margin, what multiple of EBITDA is today’s price, on today’s revenue and on the revenue of year ${v.years}?`,
      fields: [
        blank('now', 'On today’s revenue', now, 'x', { traps: [trap(v.sales * v.margin, 'You multiplied by the margin. Divide by it.'), trap(later, 'That is on the revenue of the later year.')] }),
        blank('later', `On revenue in year ${v.years}`, later, 'x', { traps: [trap(now, 'That is on today’s revenue. By then revenue has grown and the price you pay today has not.'), trap(v.sales / ((1 + v.growth * v.years) * v.margin), `Growth builds on itself. Multiply by ${n(1 + v.growth, 2)} once for each year.`), trap(v.sales / bigger, 'That is a multiple of revenue. Divide by the margin as well.'), trap(now / (1 + v.growth), 'That is one year of growth.'), trap(now * bigger, 'More EBITDA under the same price makes the multiple smaller.')] }),
      ],
      hints: ['Divide the revenue multiple by the margin. Then let revenue grow and do it again.', `By year ${v.years}, revenue is ${n(bigger, 2)} times what it is today.`],
      solution: solution(`${times(now)} on today’s revenue, and ${times(later)} on the revenue of year ${v.years}.`, [step('Suppose it had that margin today.', `${times(v.sales)} / ${pct(v.margin)} = ${times(now)}`), step(`Revenue grows ${pct(v.growth)} a year for ${v.years} years.`, `${Array.from({ length: v.years }, () => n(1 + v.growth, 2)).join(' * ')} = ${up}`), step('Today’s price is the same, and it now buys that much more revenue.', `${times(v.sales)} / (${up} * ${pct(v.margin)}) = ${times(later)}`), step('That is what a high revenue multiple counts on. If the growth or the margin does not come, today’s price was too high.')], 'A revenue multiple is a bet on a future margin, so say which margin and which year.', `At a ${pct(v.margin)} margin, ${times(v.sales)} revenue is ${times(now)} EBITDA. After ${v.years} years of growth, revenue is ${n(bigger, 1)} times as large, so the same price is ${times(later)}. The question is whether I believe the growth and the margin.`),
      seconds: 90,
    };
  }, ['val.multiples']),
];
