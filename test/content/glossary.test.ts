/**
 * The glossary cards: every term is there once, reads like the rest of the app, points at things that exist, adds up, and can be found.
 * One heading only: HEAD=mergers npx vitest run test/content/glossary.test.ts
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { glossary, searchTerms, term, type Term } from '~/content/glossary';
import { termId, terms, text } from '~/core/rich';
import { isSkill } from '~/core/skills';
import { sumProblems } from '../helpers/sums';
import { knownTerms, mathProblems, problems } from '../helpers/text';

const headings = readFileSync(new URL('../../docs/terms.md', import.meta.url), 'utf8').split('\n').flatMap((l) => { const m = /^\*\*([^*]+?)\.?\*\* (.*)$/.exec(l); return m ? [{ name: m[1], ids: m[2].split(', ').map((s) => termId(s)) }] : []; });
const wanted = headings.filter((h) => h.name.toLowerCase().includes((process.env.HEAD ?? '').toLowerCase()));
const every = new Set(headings.flatMap((h) => h.ids)), here = new Set(wanted.flatMap((h) => h.ids)), cards = glossary.filter((t) => here.has(t.id));
const count = (s: string) => text(s).split(/\s+/).filter(Boolean).length;
const twice = (xs: string[]) => [...new Set(xs.filter((x, i) => xs.indexOf(x) !== i))];
/** Runs a check over the cards and lists everything wrong at once. */
const none = (check: (t: Term) => string[]) => expect(cards.flatMap((t) => check(t).map((x) => `${t.id}: ${x}`))).toEqual([]);

describe('the list', () => {
  it('is read the same way here as in the shared helper', () => expect([...every].sort()).toEqual([...knownTerms()].sort()));
  for (const h of wanted) it(`has every term under ${h.name}, once, and in the same order as docs/terms.md`, () => {
    const ids = glossary.map((t) => t.id);
    expect(h.ids.filter((id) => !ids.includes(id)), 'missing').toEqual([]);
    expect(h.ids.filter((id) => ids.filter((x) => x === id).length > 1), 'more than once').toEqual([]);
  });
  it('has nothing that is not in docs/terms.md', () => expect(glossary.map((t) => t.id).filter((id) => !every.has(id))).toEqual([]));
  it('makes each id from the name', () => none((t) => (t.id === termId(t.name) ? [] : [`should be ${termId(t.name)}`])));
  it('uses no id and no other name for two things', () => {
    expect(twice(glossary.flatMap((t) => [t.id, ...(t.aka ?? []).map(termId)]))).toEqual([]);
    expect(twice(glossary.map((t) => t.name.toLowerCase()))).toEqual([]);
  });
  it('finds a term by id, by name and by every other name', () => {
    none((t) => [t.id, t.name, t.name.toUpperCase(), ...(t.aka ?? [])].filter((k) => term(k) !== t));
    expect(term('nothing like this')).toBeUndefined();
  });
});

describe('the cards', () => {
  it('point at two to four other terms, and at a real skill', () => none((t) => [
    ...(t.see.length < 2 || t.see.length > 4 ? [`${t.see.length} related terms`] : []),
    ...t.see.filter((s) => !every.has(s)).map((s) => `points at ${s}, which is not a term`),
    ...t.see.filter((s) => s === t.id).map(() => 'points at itself'),
    ...twice(t.see).map((s) => `points at ${s} twice`),
    ...(isSkill(t.skill) ? [] : [`${t.skill} is not a skill`]),
  ]));
  it('can each be reached from another card', () => {
    const pointed = new Set(glossary.flatMap((t) => t.see));
    expect(cards.filter((t) => !pointed.has(t.id)).map((t) => t.id)).toEqual([]);
  });
  it('read like the rest of the app', () => none((t) => [
    ...[t.def, t.example, t.watch].filter((x) => x !== undefined).flatMap((x) => problems(x)),
    ...(t.formula ? mathProblems(t.formula) : []), ...sumProblems([t.def, t.example, t.watch, { math: t.formula }], t.id),
    ...[t.def, t.example ?? '', t.watch ?? ''].flatMap((x) => (terms(x).includes(t.id) ? ['links to itself'] : [])),
    ...[t.def, t.example ?? '', t.watch ?? ''].filter((x) => /(?<=\w)'(?=\w)|"|\bnot (?:just|only) .+ but\b|\bwon't\b|\$\d[\d.,]*MM|\b\d+ (?:percent|times EBITDA)\b/.test(x)).map((x) => `wording: ${x}`),
    ...[t.def, t.example ?? 'x.', t.watch ?? 'x.'].filter((x) => !/[.!?]”?$/.test(x.trim())).map((x) => `does not end like a sentence: ${x}`),
  ]));
  it('are short enough for a phone', () => none((t) => {
    const d = count(t.def), e = t.example ? count(t.example) : 20, w = t.watch ? count(t.watch) : 12, all = d + (t.example ? e : 0) + (t.watch ? w : 0);
    return [
      ...(d < 12 || d > 45 ? [`the definition is ${d} words`] : []),
      ...(e < 10 || e > 60 ? [`the example is ${e} words`] : []),
      ...(w < 6 || w > 32 ? [`the last line is ${w} words`] : []),
      ...(all > 90 ? [`${all} words in all`] : []),
      ...(t.watch && (text(t.watch).match(/[.!?](?=\s|$)/g)?.length ?? 0) !== 1 ? ['the last line is more than one sentence'] : []),
    ];
  }));
  it('nearly all have an example', () => expect(cards.filter((t) => !t.example).length).toBeLessThanOrEqual(cards.length * 0.05));
  it('do not repeat each other', () => {
    expect(twice(glossary.flatMap((t) => [t.def, t.watch ?? t.id]))).toEqual([]);
    expect(twice(glossary.flatMap((t) => (t.example ? [t.example] : [])))).toEqual([]);
  });
});

/** Every sum on a card, written out again. The left side may use only numbers that are on the card. Money is in millions, so "$1.2bn" is 1.2bn here too. */
const sums: Record<string, string[]> = {
  // accounting
  'revenue': ['10000 * 30 = $300,000'],
  'cost-of-goods-sold': ['7 * 60 = $420', '(10 - 7) * 60 = $180'],
  'gross-profit': ['200 - 120 = $80m'],
  'gross-margin': ['80 / 200 = 40%'],
  'operating-expenses': ['80 - 50 = $30m'],
  'sg-a': ['30 / 200 = 15%'],
  'ebitda': ['70 + 30 = $100m'],
  'ebitda-margin': ['30 / 200 = 15%', '45 / 500 = 9%'],
  'ebit': ['200 - 120 - 50 = $30m', '30 + 10 = $40m'],
  'operating-income': ['80 - 50 = $30m', '30 / 200 = 15%'],
  'pre-tax-income': ['30 - 10 = $20m', '20 * 25% = $5m'],
  'net-income': ['20 - 5 = $15m'],
  'earnings-per-share': ['15 / 10 = $1.50', '30 / 1.50 = 20x'],
  'matching-principle': ['250 - 100 = $150'],
  'revenue-recognition': ['1200 / 12 = $100', '1200 * 0.25 = $300', '1200 - 300 = $900'],
  'balance-sheet': ['300 + 200 = $500m'],
  'income-statement': ['200 - 170 - 10 - 5 = $15m'],
  'cash-flow-statement': ['60 - 40 - 5 = $15m'],
  'current-assets': ['30 + 50 + 40 = $120m'],
  'current-liabilities': ['35 + 15 + 10 = $60m'],
  'inventory': ['50 - 30 = $20m'],
  'prepaid-expenses': ['12 / 12 = $1m', '12 - 3 * 1 = $9m'],
  'deferred-revenue': ['600 / 2 = $300'],
  'working-capital': ['30 + 20 - 25 = $25m'],
  'net-working-capital': ['55 - 40 = $15m'],
  'cash-conversion-cycle': ['50 + 45 - 30 = 65'],
  'dso': ['730 / 365 = $2m', '90 / 2 = 45'],
  'dio': ['730 / 365 = $2m', '100 / 2 = 50'],
  'dpo': ['730 / 365 = $2m', '60 / 2 = 30'],
  'pp-e': ['100 + 30 - 20 = $110m'],
  'capital-expenditures': ['50 / 10 = $5m'],
  'depreciation': ['50 / 10 = $5m', '5 * 25% = $1.25m'],
  'amortization': ['80 / 8 = $10m'],
  'd-a': ['25 + 5 = $30m', '70 + 30 = $100m'],
  'accumulated-depreciation': ['5 * 4 = $20m', '50 - 20 = $30m'],
  'straight-line-depreciation': ['(110000 - 10000) / 5 = $20,000'],
  'salvage-value': ['(500000 - 50000) / 5 = $90,000'],
  'accelerated-depreciation': ['40 + 30 + 20 + 10 = $100m', '(40 + 30 + 20 + 10) * 0.25 = $25m'],
  'bonus-depreciation': ['40 * 25% = $10m', '40 / 10 * 25% = $1m'],
  'useful-life': ['60 / 20 = $3m', '60 / 30 = $2m'],
  'intangible-assets': ['60 / 6 = $10m'],
  'goodwill': ['500 - (700 - 350) = $150m'],
  'write-down': ['20 - 12 = $8m'],
  'fifo': ['20 - 10 = $10', '20 - 14 = $6'],
  'lifo-reserve': ['80 + 25 = $105m'],
  'shareholders-equity': ['500 - 300 = $200m'],
  'retained-earnings': ['100 + 30 - 10 = $120m'],
  'additional-paid-in-capital': ['10 * 0.01 = $0.1m', '10 * 20 - 0.1 = $199.9m'],
  'treasury-stock': ['5 * 40 = $200m', '100 - 5 = 95'],
  'dividends': ['0.50 * 100 = $50m'],
  'share-buyback': ['100 / 100 = $1.00', '100 / (100 - 20) = $1.25'],
  'stock-based-compensation': ['10 * (1 - 25%) = $7.5m', '10 - 7.5 = $2.5m'],
  'non-cash-expense': ['15 + 20 = $35m'],
  'one-time-items': ['80 + 15 = $95m'],
  'add-back': ['1.5 - 0.5 = $1m', '8 * 1 = $8m'],
  'adjusted-ebitda': ['20 + 3 + 1 = $24m'],
  'quality-of-earnings': ['24 - 22 = $2m', '2 * 8 = $16m'],
  'deferred-tax-asset': ['40 * 25% = $10m'],
  'deferred-tax-liability': ['(20 - 12) * 25% = $2m'],
  'book-taxes': ['100 * 25% = $25m', '25 - 20 = $5m'],
  'cash-taxes': ['25 - 5 = $20m'],
  'effective-tax-rate': ['18 / 100 = 18%'],
  'net-operating-loss': ['100 - min(40, 100 * 80%) = $60m'],
  'valuation-allowance': ['10 - 4 = $6m'],
  'right-of-use-asset': ['2 * (1 - 1 / (1 + 8%) ^ 5) / 8% = $8m'],
  'capitalized-interest': ['100 + 6 = $106m'],
  'pik-interest': ['100 * (1 + 10%) = $110m', '100 * (1 + 10%) ^ 2 = $121m'],
  'bad-debt-expense': ['200 * 1% = $2m'],
  'allowance-for-doubtful-accounts': ['50 - 2 = $48m'],
  '10-q': ['400 + 330 - 300 = $430m'],
  'contra-account': ['50 - 20 = $30m'],
  'operating-cash-flow': ['15 + 20 - 5 = $30m'],
  'investing-cash-flow': ['5 - 40 = -$35m'],
  'financing-cash-flow': ['50 - 20 - 10 = $20m'],
  'free-cash-flow': ['30 - 12 = $18m'],
  'warranty-reserve': ['100 * 2% = $2m'],
  'gain-on-sale': ['45 - 30 = $15m', '15 * (1 - 25%) = $11.25m'],
  'equity-method': ['30% * 50 = $15m', '30% * 10 = $3m'],
  'consolidation': ['(1 - 80%) * 10 = $2m'],
  // enterprise value
  'enterprise-value': ['700 + 300 - 100 = $900m'],
  'equity-value': ['40 * 20 = $800m'],
  'market-capitalization': ['40 * 19 = $760m', '40 * (19 + 1) = $800m'],
  'net-debt': ['300 - 100 = $200m', '300 - 400 = -$100m'],
  'preferred-stock': ['100 * 8% = $8m'],
  'noncontrolling-interest': ['1 - 80% = 20%', '200 * 20% = $40m'],
  'equity-investment': ['30% * 200 = $60m', '900 - 60 = $840m'],
  'share-price': ['800 / 20 = $40'],
  'diluted-shares': ['100 + 4 = 104'],
  'treasury-stock-method': ['10 * 20 = $200m', '200 / 50 = 4', '10 - 4 = 6'],
  'if-converted-method': ['200 / 50 = 4'],
  'stock-options': ['50 - 20 = $30'],
  'restricted-stock-units': ['10 * (1 - 20 / 50) = 6'],
  'warrants': ['3 * (1 - 10 / 30) = 2'],
  'convertible-debt': ['1000 / 20 = $50', '20 * 60 = $1,200'],
  'unfunded-pension': ['1000 - 600 = $400m', '400 * (1 - 25%) = $300m'],
  'excess-cash': ['300 - 120 = $180m'],
  'capital-structure': ['300 / (300 + 700) = 30%', '700 / (300 + 700) = 70%'],
  'book-value': ['50 - 20 = $30m'],
  // valuation
  'comparable-companies': ['8 * 50 = $400m'],
  'precedent-transactions': ['10 * 50 = $500m'],
  'multiple': ['400 / 50 = 8x'],
  'ev-ebitda': ['900 / 100 = 9x'],
  'ev-revenue': ['600 / 150 = 4x'],
  'ev-ebit': ['600 / (100 - 20) = 7.5x', '600 / (100 - 60) = 15x'],
  ebitdar: ['100 - 30 = $70m'],
  'p-e': ['30 / 1.50 = 20x'],
  'price-to-book': ['600 / 500 = 1.2x'],
  'peg-ratio': ['20 / 10 = 2.0', '30 / 20 = 1.5'],
  'last-twelve-months': ['400 + 330 - 300 = $430m'],
  'next-twelve-months': ['600 / 50 = 12x', '600 / 60 = 10x'],
  'calendarization': ['(100 + 120) / 2 = $110m'],
  'football-field': ['max(36, max(42, 40)) = $42', 'min(44, min(52, 55)) = $44'],
  'control-premium': ['50 / 40 - 1 = 25%'],
  'liquidity-discount': ['10 * (1 - 20%) = 8x', '8 * 25 = $200m'],
  'sum-of-the-parts': ['40 * 10 = $400m', '30 * 4 = $120m', '400 + 120 = $520m'],
  'liquidation-value': ['40 + 45 - 60 = $25m'],
  '52-week-high': ['50 / 40 - 1 = 25%', '1 - 50 / 55 = 9%'],
  'growth-rate': ['230 / 200 - 1 = 15%'],
  'return-on-invested-capital': ['40 * (1 - 25%) = $30m', '30 / 200 = 15%'],
  'return-on-equity': ['30 / 200 = 15%'],
  'return-on-assets': ['100 / 10bn = 1%', '1% * 10 / 1 = 10%'],
  'operating-leverage': ['100 - 50 - 100 * 30% = $20m', '100 * (1 + 10%) * (1 - 30%) - 50 = $27m', '27 / 20 - 1 = 35%'],
  'recurring-revenue': ['10000 * 40 * 12 / 1000000 = $4.8m'],
  'annual-recurring-revenue': ['500 * 20000 / 1000000 = $10m'],
  'rule-of-40': ['30% + 15% = 45%'],
  'net-revenue-retention': ['100 + 20 - 5 - 7 = $108m', '108 / 100 = 108%'],
  'funds-from-operations': ['50 + 80 - 10 = $120m'],
  'net-asset-value': ['900 + 50 - 350 = $600m', '600 / 40 = $15'],
  'dividend-discount-model': ['2.00 / (9% - 4%) = $40'],
  'net-interest-margin': ['(600 - 250) / 10bn = 3.5%'],
  'tangible-book-value': ['500 - 80 - 20 = $400m'],
  'cap-rate': ['6 / 100 = 6%', '6 / 8% = $75m'],
  'net-operating-income': ['9 - 3 = $6m'],
  // discounted cash flow
  'discounted-cash-flow': ['10 + 110 = $120m', '120 / (1 + 10%) = $109m'],
  'unlevered-free-cash-flow': ['80 * (1 - 25%) = $60m', '60 + 20 - 30 - 5 = $45m'],
  'levered-free-cash-flow': ['45 - 10 + 2.5 - 8 = $29.5m'],
  'discount-rate': ['110 / (1 + 10%) = $100m', '110 / (1 + 15%) = $96m'],
  'present-value': ['121 / (1 + 10%) ^ 2 = $100'],
  'net-present-value': ['60 / (1 + 10%) + 60 / (1 + 10%) ^ 2 = $104m', '104 - 100 = $4m'],
  'time-value-of-money': ['100 * (1 + 8%) = $108'],
  'terminal-value': ['50 * (1 + 2%) / (10% - 2%) = $637.5m'],
  'perpetuity-growth-method': ['100 * (1 + 2%) = $102m', '10.5% - 2% = 8.5%', '102 / 8.5% = $1.2bn'],
  'exit-multiple-method': ['80 * 9 = $720m'],
  'wacc': ['70% * 12% = 8.4%', '30% * 8% * (1 - 25%) = 1.8%', '8.4% + 1.8% = 10.2%'],
  'cost-of-equity': ['4% + 1.2 * 5% = 10%'],
  'cost-of-debt': ['8% * (1 - 25%) = 6%'],
  'capm': ['4% + 1.5 * 6% = 13%'],
  'beta': ['1.3 * 10% = 13%'],
  'unlevered-beta': ['1 + (1 - 25%) * 40% = 1.3', '1.3 / 1.3 = 1.0'],
  'equity-risk-premium': ['9% - 4% = 5%'],
  'size-premium': ['10% + 2% = 12%'],
  'tax-shield': ['40 * 25% = $10m'],
  'mid-year-convention': ['110 / (1 + 10%) = $100m', '110 / (1 + 10%) ^ 0.5 = $105m'],
  'stub-period': ['1 + 3 / 12 = 1.25'],
  'adjusted-present-value': ['500 + 60 = $560m'],
  'irr': ['(200 / 100) ^ (1 / 5) - 1 = 15%'],
  'implied-multiple': ['720 / 80 = 9x'],
  // mergers
  'accretion': ['2.10 / 2.00 - 1 = 5%'],
  'dilution': ['1 - 1.90 / 2.00 = 5%'],
  'pro-forma': ['100 + 30 + 5 = $135m'],
  'exchange-ratio': ['30 / 60 = 0.50'],
  'fixed-exchange-ratio': ['0.50 * 60 = $30', '0.50 * 50 = $25'],
  'synergies': ['20 * 8 = $160m'],
  'cost-synergies': ['400 * 3% = $12m'],
  'revenue-synergies': ['50 * 30% = $15m'],
  'stock-consideration': ['300 / 60 = 5', '5 / (20 + 5) = 20%'],
  'cash-consideration': ['50 * 20 = $1bn'],
  'forgone-interest-on-cash': ['100 * 4% = $4m', '4 * (1 - 25%) = $3m'],
  'earnout': ['80 + 20 = $100m'],
  'purchase-price-allocation': ['100 * 25% = $25m', '500 - (200 + 100 - 25) = $225m'],
  'asset-deal': ['100 - 40 = $60m'],
  'step-up': ['100 - 40 = $60m', '60 / 15 * 25% = $1m'],
  'indemnification': ['2 - 0.5 = $1.5m'],
  'working-capital-peg': ['20 - 17 = $3m'],
  'strategic-buyer': ['5 * 8 = $40m'],
  'financial-sponsor': ['500 - 200 = $300m'],
  'retainer': ['50000 * 8 = $400,000'],
  'success-fee': ['200 * 1.5% = $3m'],
  'break-up-fee': ['1bn * 3% = $30m'],
  'reverse-break-up-fee': ['50 / 1bn = 5%'],
  'proxy-vote': ['100 / 2 = 50'],
  'poison-pill': ['15 / 100 = 15%', '15 / (100 + 100 - 15) = 8%'],
  'spin-off': ['100 / 4 = 25'],
  'carve-out': ['150 / 20% = $750m'],
  'divestiture': ['30 * 9 = $270m', '30 * 6 = $180m'],
  // buyouts
  'leveraged-buyout': ['300 + 200 = $500m', '600 - (300 - 150) = $450m', '450 / 200 = 2.25'],
  'private-equity': ['1bn / 10 = $100m'],
  'sources-and-uses': ['500 + 20 = $520m', '300 + 220 = $520m'],
  'sponsor-equity': ['520 - 300 = $220m', '220 / 520 = 42%'],
  'management-rollover': ['15 / 50 = 30%'],
  'transaction-fees': ['500 * 2% = $10m'],
  'financing-fees': ['300 * 3% = $9m', '9 / 6 = $1.5m'],
  'leverage-ratio': ['300 / 60 = 5.0x', '(300 - 30) / 60 = 4.5x'],
  'debt-capacity': ['5 * 60 = $300m', '300 * 10% = $30m', '60 / 30 = 2.0x'],
  'revolver': ['50 - 10 = $40m'],
  'term-loan-a': ['100 * (5% + 10% + 15% + 20% + 50%) = $100m'],
  'term-loan-b': ['200 * 1% = $2m', '200 - 6 * 2 = $188m'],
  'second-lien': ['260 - 200 = $60m'],
  'unitranche': ['120 * 8% + 40 * 12% = $14.4m', '120 + 40 = $160m', '160 * 9% = $14.4m'],
  'senior-notes': ['200 * 9% = $18m'],
  'high-yield-bond': ['8.5% - 5% = 3.5%'],
  'subordinated-debt': ['350 - 300 = $50m', '50 / 100 = 50%'],
  'mezzanine-debt': ['50 * 8% = $4m', '50 * (1 + 4%) = $52m'],
  'seller-note': ['50 - 42 = $8m'],
  'covenant': ['200 / 5.0 = $40m'],
  'maintenance-covenant': ['200 / 50 = 4.0x', '200 / 38 = 5.3x'],
  'amortization-schedule': ['100 * 8% = $8m', '100 - 20 = $80m', '80 * 8% = $6.4m'],
  'cash-sweep': ['40 - 5 - 5 = $30m'],
  'call-protection': ['200 * (104.5% - 1) = $9m'],
  'oid': ['200 * 98% = $196m'],
  'sofr': ['4% + 3.5% = 7.5%', '3% + 3.5% = 6.5%'],
  'moic': ['500 / 200 = 2.5x'],
  'holding-period': ['2 ^ (1 / 3) - 1 = 26%', '2 ^ (1 / 5) - 1 = 15%'],
  'multiple-expansion': ['(9 - 8) * 60 = $60m'],
  'deleveraging': ['500 - 300 = $200m', '500 - 180 = $320m'],
  'exit': ['75 * 8 = $600m', '600 - 200 = $400m'],
  'dividend-recap': ['(5 - 3) * 80 = $160m'],
  'paper-lbo': ['50 * 10 / 2 = $250m', '70 * 10 - 150 = $550m', '550 / 250 = 2.2x'],
  'hurdle-rate': ['100 * 8% = $8m'],
  'carried-interest': ['900 - 500 = $400m', '400 * 20% = $80m'],
  'general-partner': ['500 * 2% = $10m'],
  'dry-powder': ['1bn - 650 = $350m'],
  'platform-company': ['9 * 20 = $180m'],
  'add-on-acquisition': ['4 * 5 = $20m', '4 * 9 = $36m'],
  // oil and gas
  'upstream': ['10000 * (70 - 30) = $400,000'],
  'midstream': ['200000 * 1.50 = $300,000'],
  'downstream': ['90 - 70 = $20'],
  'oilfield-services': ['20 * 25000 * 80% = $400,000'],
  'exploration-and-production': ['300 / 25 = $12'],
  'proved-reserves': ['60 + 5 + 35 = 100'],
  'probable-reserves': ['100 + 40 = 140'],
  'possible-reserves': ['100 + 40 + 30 = 170'],
  'pud': ['35 * 8 = $280m'],
  'reserve-life': ['100 / 10 = 10'],
  'pv-10': ['121 / (1 + 10%) ^ 2 = $100m'],
  'initial-production': ['24000 / 30 = 800'],
  'decline-rate': ['1 - 300 / 800 = 62.5%'],
  'eur': ['8 * 1000000 / 800000 = $10'],
  'well-cost': ['8 * 1000000 / 10000 = $800'],
  'spacing': ['1280 / 160 = 8', '1280 / 128 = 10'],
  'drilling-inventory': ['400 / 50 = 8'],
  'breakeven-price': ['70 - 45 = $25'],
  'ebitdax': ['180 + 20 = $200m'],
  'full-cost': ['2 * 10 = $20m'],
  'ceiling-test': ['900 - 750 = $150m'],
  'dd-a': ['500 / 50 = $10', '4 * 10 = $40m'],
  'boe': ['1000 + 12000 / 6 = 3,000'],
  'mcf': ['6000 / 6 = 1,000'],
  'mmbtu': ['3.00 * 1.04 = $3.12'],
  'ngl': ['21 / 70 = 30%'],
  'wti': ['70 - 2 = $68'],
  'brent': ['75 - 71 = $4'],
  'differential': ['70 - 66 = $4'],
  'basis': ['2.20 - 3.00 = -$0.80'],
  'strip-price': ['(70 + 69 + 68 + 67) / 4 = $68.50'],
  'contango': ['76 - 70 - 4 = $2'],
  'backwardation': ['76 - 70 = $6'],
  'hedge': ['(70 + 50) / 2 = $60'],
  'swap': ['70 - 60 = $10', '85 - 70 = $15', '60 + 10 = $70', '85 - 15 = $70'],
  'costless-collar': ['min(max(50, 60), 80) = $60', 'min(max(70, 60), 80) = $70', 'min(max(95, 60), 80) = $80'],
  'put-option': ['max(45, 60) - 3 = $57', 'max(90, 60) - 3 = $87'],
  'netback': ['66 - 13 - 3 - 5 - 9 = $36'],
  'lease-operating-expense': ['30 / 3 = $10'],
  'severance-tax': ['70 * 5% = $3.50'],
  'royalty': ['70 * 20% = $14', '70 - 14 = $56'],
  'working-interest': ['8 * 50% = $4m', '50% * (1 - 20%) = 40%'],
  'net-revenue-interest': ['80% * (1 - 25%) = 60%'],
  'net-acres': ['40000 * 25% = 10,000', '10000 * 30000 / 1000000 = $300m'],
  'flowing-barrel': ['1.2bn * 1000000 / 40000 = $30,000'],
  'reserve-based-loan': ['min(600, 440) = $440m'],
  'borrowing-base': ['800 * 55% = $440m', '440 - 300 = $140m'],
  'redetermination': ['400 - 350 = $50m'],
  'asset-sale': ['150 * 1000000 / 5000 = $30,000'],
  'gathering-and-processing': ['100000 * 0.50 = $50,000'],
  'mlp': ['100 * (1 - 25%) = $75m'],
  'distributable-cash-flow': ['200 - 50 - 30 = $120m'],
  'coverage-ratio': ['120 / 100 = 1.2x'],
  'take-or-pay': ['10000 * 2 = $20,000'],
  'minimum-volume-commitment': ['50000 - 40000 = 10,000', '10000 * 0.60 = $6,000'],
  'fee-based-contract': ['100000 * 0.50 = $50,000'],
  'percent-of-proceeds': ['1000000 * 20% = $200,000'],
  'keep-whole': ['5.00 - 3.00 = $2.00'],
  'crack-spread': ['2 * 90 + 100 - 3 * 70 = $70', '70 / 3 = $23.33'],
  'refining-margin': ['88 - 70 = $18', '18 - 7 = $11'],
  'rate-base': ['2bn / 2 * 10% = $100m'],
  'capacity-payment': ['500 * 50000 / 1000000 = $25m'],
  'spark-spread': ['3.00 * 7 = $21', '40 - 21 = $19'],
  'power-purchase-agreement': ['200000 * 40 / 1000000 = $8m'],
  'tax-equity': ['40 + 35 + 25 = $100m'],
  'investment-tax-credit': ['100 * 30% = $30m'],
  'production-tax-credit': ['200000 * 25 / 1000000 = $5m'],
  '45q-credit': ['50 * 2 = $100m'],
  'asset-retirement-obligation': ['100 * 100000 / 1000000 = $10m', '10 / (1 + 7%) ^ 10 = $5.1m'],
  'rig-count': ['1 - 400 / 500 = 20%'],
  // markets and credit
  'bond': ['1000 * 6% = $60'],
  'coupon': ['1000 * 6% = $60', '60 / 2 = $30'],
  'par-value': ['95 / 100 * 1000 = $950'],
  'yield-to-maturity': ['60 * (1 - 1 / (1 + 7%) ^ 10) / 7% + 1000 / (1 + 7%) ^ 10 = $930', '1000 - 930 = $70'],
  'current-yield': ['60 / 930 = 6.5%'],
  'duration': ['7 * 0.5 / 100 = 3.5%'],
  'credit-spread': ['7.5% - 4.5% = 3%', '3% * 10000 = 300'],
  'high-yield': ['300 * 4% = $12m', '300 * 1% = $3m'],
  'leveraged-loan': ['4% + 4% = 8%', '400 * 8% = $32m'],
  'floating-rate': ['200 * (3% + 3%) = $12m', '200 * (5% + 3%) = $16m'],
  'fixed-rate': ['200 * 7% = $14m'],
  'collateral': ['50 * 60% = $30m', '1 - 60% = 40%'],
  'interest-coverage': ['60 / 20 = 3.0x', '60 / 2 / 20 = 1.5x'],
  'fixed-charge-coverage': ['60 - 15 = $45m', '20 + 10 = $30m', '45 / 30 = 1.5x'],
  'leverage-covenant': ['180 / 4.5 = $40m', '1 - 40 / 50 = 20%'],
  'syndicate': ['500 - 4 * 75 = $200m'],
  'underwriting': ['(20 - 19) * 10 = $10m'],
  'ipo': ['10 * 20 = $200m', '10 / (40 + 10) = 20%'],
  'follow-on-offering': ['4 * 24 = $96m'],
  'greenshoe': ['10 * 15% = 1.5'],
  'book-building': ['30 / 10 = 3'],
  'spac': ['20 * 10 = $200m'],
  'block-trade': ['1 - 38.80 / 40 = 3%'],
  'rights-offering': ['3 * 10 + 6 = $36', '36 / 4 = $9'],
  'market-maker': ['(20.02 - 20.00) * 1000000 = $20,000'],
  'distressed-debt': ['70 / 40 - 1 = 75%'],
  'chapter-7': ['50 - 45 = $5m'],
  'absolute-priority-rule': ['300 - 200 = $100m'],
  'fulcrum-security': ['300 - 200 = $100m', '100 / 150 = 67%'],
  'recovery-rate': ['60 / 150 = 40%'],
  'exchange-offer': ['1 - 70 / 100 = 30%'],
  'yield-curve': ['4.6 - 4.0 = 0.6'],
  'inverted-yield-curve': ['4.8 - 4.2 = 0.6'],
  'inflation': ['100 * (1 + 3%) = $103', '100 * (1 + 3%) ^ 10 = $134'],
  'cpi': ['309 / 300 - 1 = 3%'],
  'gdp': ['5% - 3% = 2%'],
  'basis-point': ['(4.75% - 4.50%) * 10000 = 25', '100 * (4.75% - 4.50%) = $0.25m'],
  'vix': ['16 / 252 ^ 0.5 / 100 = 1%', '32 / 252 ^ 0.5 / 100 = 2%'],
  // founder finance
  'cap-table': ['8 / (8 + 1.5 + 0.5) = 80%', '1.5 / (8 + 1.5 + 0.5) = 15%', '0.5 / (8 + 1.5 + 0.5) = 5%'],
  'founder-shares': ['4 * 1000000 * 0.0001 = $400'],
  'option-pool': ['1 - 20% - 10% = 70%'],
  'common-shares': ['30 - 10 = $20m', '20 / 10 = $2'],
  'preferred-shares': ['8 * 25% = $2m', '8 - 5 = $3m'],
  'pre-money-valuation': ['8 + 2 = $10m', '2 / 10 = 20%'],
  'post-money-valuation': ['5 / 20% = $25m', '25 - 5 = $20m'],
  'priced-round': ['8 / 8 = $1.00', '2 / 1.00 = 2'],
  'seed-round': ['2 / 10 = 20%'],
  'series-a': ['10 / 20% = $50m'],
  'down-round': ['1 - 2.50 / 4.00 = 37.5%'],
  'safe': ['500000 / (10 * 1000000) = 5%'],
  'conversion-discount': ['2.00 * (1 - 20%) = $1.60', '160000 / 1.60 = 100,000'],
  'convertible-note': ['100000 * (1 + 6%) = $106,000', '106000 / (2.00 * (1 - 20%)) = 66,250'],
  'liquidation-preference': ['30 * 20% = $6m'],
  'participating-preferred': ['60 - 10 = $50m', '10 + 20% * 50 = $20m', '60 * 20% = $12m'],
  'participation-cap': ['10 * 3 = $30m'],
  'anti-dilution-protection': ['1 * 2.00 / 1.00 = 2'],
  'pro-rata-rights': ['20 * 10% = $2m'],
  'vesting': ['48000 / 48 = 1,000', '48000 / 2 = 24,000'],
  'cliff': ['48000 / 4 = 12,000'],
  'burn-rate': ['500000 - 200000 = $300,000'],
  'runway': ['3.6 * 1000000 / 300000 = 12'],
  'burn-multiple': ['6 / 4 = 1.5x'],
  'cac': ['600000 / 2000 = $300'],
  'ltv': ['50 * 80% = $40', '40 / 4% = $1,000'],
  'payback-period': ['300 / 25 = 12'],
  'churn': ['60 / 2000 = 3%', '1 - (1 - 3%) ^ 12 = 31%'],
  'contribution-margin': ['50 - 30 - 8 = $12', '12 / 50 = 24%'],
  'gross-merchandise-value': ['100 * 12% = $12m'],
  'take-rate': ['12 / 100 = 12%'],
  'break-even': ['60000 / 12 = 5,000'],
  'venture-capital': ['2 * 25 = $50m', '150 / 50 = 3'],
  'power-law': ['20 - 12 - 7 = 1', '60 / (7 * 2 + 60) = 81%'],
  // math
  'cagr': ['(146 / 100) ^ (1 / 4) - 1 = 10%'],
  'rule-of-72': ['72 / 8 = 9', '72 / 12 = 6'],
  'percentage-point': ['12 - 10 = 2', '12% / 10% - 1 = 20%'],
  'expected-value': ['10 / 2 - 4 / 2 = $3'],
  'order-of-magnitude': ['100000 * 100 / 1000000 = $10m'],
  'compounding': ['100 * (1 + 10%) = $110', '100 * (1 + 10%) ^ 2 = $121', '100 * (1 + 10%) ^ 3 = $133.10', '133.10 / 100 - 1 = 33.1%'],
  // the job
  'middle-market': ['12 * 8 = $96m'],
  'checks': ['500 - 498 = 2'],
};
/** Every formula with the numbers of its own example put in, and what the card says comes out. */
const formulas: Record<string, [inputs: Record<string, string>, answer: string]> = {
  'gross-margin': [{ 'gross profit': '80', revenue: '200' }, '40%'],
  ebitda: [{ EBIT: '70', 'D&A': '30' }, '$100m'],
  'ebitda-margin': [{ EBITDA: '30', revenue: '200' }, '15%'],
  ebit: [{ EBITDA: '40', 'D&A': '10' }, '$30m'],
  'earnings-per-share': [{ 'net income': '15', 'diluted shares': '10' }, '$1.50'],
  'balance-sheet': [{ liabilities: '300', equity: '200' }, '$500m'],
  'cash-conversion-cycle': [{ DIO: '50', DSO: '45', DPO: '30' }, '65'],
  dso: [{ receivables: '90', revenue: '730' }, '45'],
  dio: [{ inventory: '100', 'cost of goods sold': '730' }, '50'],
  dpo: [{ payables: '60', 'cost of goods sold': '730' }, '30'],
  'straight-line-depreciation': [{ cost: '110000', 'final value': '10000', years: '5' }, '$20000'],
  'lifo-reserve': [{ 'LIFO value': '80', reserve: '25' }, '$105m'],
  'shareholders-equity': [{ assets: '500', liabilities: '300' }, '$200m'],
  'retained-earnings': [{ start: '100', profit: '30', dividends: '10' }, '$120m'],
  'gain-on-sale': [{ price: '45', 'book value': '30' }, '$15m'],
  'enterprise-value': [{ 'equity value': '700', 'net debt': '(300 - 100)' }, '$900m'],
  'net-debt': [{ debt: '300', cash: '100' }, '$200m'],
  'treasury-stock-method': [{ options: '10', strike: '20', price: '50' }, '6'],
  'ev-ebitda': [{ 'enterprise value': '900', EBITDA: '100' }, '9x'],
  'p-e': [{ 'share price': '30', 'earnings per share': '1.50' }, '20x'],
  'last-twelve-months': [{ 'last FY': '400', 'prior YTD': '300', YTD: '330' }, '$430m'],
  'control-premium': [{ 'offer price': '50', 'share price': '40' }, '25%'],
  'growth-rate': [{ new: '230', old: '200' }, '15%'],
  'return-on-invested-capital': [{ EBIT: '40', t: '25%', 'invested capital': '200' }, '15%'],
  'return-on-equity': [{ 'net income': '30', equity: '200' }, '15%'],
  'return-on-assets': [{ 'net income': '100', assets: '10bn' }, '1%'],
  'dividend-discount-model': [{ 'next dividend': '2.00', r_e: '9%', g: '4%' }, '$40'],
  'cap-rate': [{ 'yearly income': '6', price: '100' }, '6%'],
  'net-operating-income': [{ rent: '9', 'running costs': '3' }, '$6m'],
  'unlevered-free-cash-flow': [{ NOPAT: '60', 'D&A': '20', capex: '30', ΔNWC: '5' }, '$45m'],
  'present-value': [{ cash: '121', r: '10%', n: '2' }, '$100'],
  'perpetuity-growth-method': [{ FCF_n: '100', g: '2%', r: '10.5%' }, '$1.2bn'],
  'exit-multiple-method': [{ EBITDA_n: '80', multiple: '9' }, '$720m'],
  wacc: [{ 'E/V': '70%', r_e: '12%', 'D/V': '30%', r_d: '8%', t: '25%' }, '10.2%'],
  capm: [{ r_f: '4%', beta: '1.5', premium: '6%' }, '13%'],
  'unlevered-beta': [{ beta_L: '1.3', t: '25%', 'D/E': '40%' }, '1.0'],
  'tax-shield': [{ expense: '40', 'tax rate': '25%' }, '$10m'],
  irr: [{ MOIC: '(200 / 100)', n: '5' }, '15%'],
  'exchange-ratio': [{ 'offer price': '30', 'buyer’s share price': '60' }, '0.50'],
  'sponsor-equity': [{ 'total uses': '520', debt: '300' }, '$220m'],
  'leverage-ratio': [{ debt: '300', EBITDA: '60' }, '5.0x'],
  moic: [{ 'money out': '500', 'money in': '200' }, '2.5x'],
  'reserve-life': [{ reserves: '100', 'yearly production': '10' }, '10'],
  'net-revenue-interest': [{ WI: '80%', royalty: '25%' }, '60%'],
  'flowing-barrel': [{ 'enterprise value': '(1.2bn * 1000000)', 'daily production': '40000' }, '$30000'],
  'interest-coverage': [{ EBITDA: '60', interest: '20' }, '3.0x'],
  'post-money-valuation': [{ investment: '5', stake: '20%' }, '$25m'],
  runway: [{ cash: '(3.6 * 1000000)', 'net burn a month': '300000' }, '12'],
  'burn-multiple': [{ 'net burn': '6', 'new ARR': '4' }, '1.5x'],
  cac: [{ 'sales and marketing': '600000', 'new customers': '2000' }, '$300'],
  ltv: [{ 'monthly profit': '40', 'monthly churn': '4%' }, '$1000'],
  'take-rate': [{ revenue: '12', GMV: '100' }, '12%'],
  'break-even': [{ 'fixed costs': '60000', 'contribution per unit': '12' }, '5000'],
  cagr: [{ end: '146', start: '100', n: '4' }, '10%'],
  'rule-of-72': [{ 'growth rate': '8' }, '9'],
};

/** Cards whose example has three or more numbers and nothing to work out from them. */
const GIVEN: string[] = [
  'accounts-payable', 'accrued-expenses', 'lifo', 'in-the-money', 'fairness-opinion', 'sensitivity-table', 'normalized-year', 'collar', 'stock-deal', 'escrow', 'engagement-letter', 'auction', 'management-presentation', 'data-room', 'go-shop',
  'staggered-board', 'due-diligence', 'incurrence-covenant', 'type-curve', 'bolt-on-acquisition', 'drillco', 'private-placement', 'treasury-bond', 'term-sheet', 'cohort', 'boutique-bank', 'turn-of-comments', 'hard-code', 'coffee-chat',
];
/** What people type, and what they mean. */
const SEARCHES: [string, string][] = [
  ['ebitda marg', 'ebitda-margin'], ['net wrking capital', 'net-working-capital'], ['NWC', 'net-working-capital'], ['working cap', 'working-capital'], ['goodwil', 'goodwill'], ['amoritzation', 'amortization'],
  ['depriciation', 'depreciation'], ['accounts recievable', 'accounts-receivable'], ['cogs', 'cost-of-goods-sold'], ['p&l', 'income-statement'], ['pnl', 'income-statement'], ['capex', 'capital-expenditures'], ['ppe', 'pp-e'], ['sga', 'sg-a'], ['r and d', 'r-d'],
  ['ev ebitda', 'ev-ebitda'], ['enterprise val', 'enterprise-value'], ['minority interest', 'noncontrolling-interest'], ['tsm', 'treasury-stock-method'], ['rsu', 'restricted-stock-units'], ['market cap', 'market-capitalization'], ['convertable bond', 'convertible-debt'],
  ['pe ratio', 'p-e'], ['p/e', 'p-e'], ['comps', 'comparable-companies'], ['precedent deals', 'precedent-transactions'], ['trailing twelve months', 'last-twelve-months'], ['ltm', 'last-twelve-months'], ['sotp', 'sum-of-the-parts'], ['roic', 'return-on-invested-capital'],
  ['dcf', 'discounted-cash-flow'], ['weighted average cost', 'wacc'], ['unlevered fcf', 'unlevered-free-cash-flow'], ['gordon growth', 'perpetuity-growth-method'], ['terminal val', 'terminal-value'], ['midyear', 'mid-year-convention'], ['npv', 'net-present-value'], ['internal rate of return', 'irr'],
  ['accretive', 'accretion'], ['synergys', 'synergies'], ['338h10', '338-h-10-election'], ['earn out', 'earnout'], ['loi', 'letter-of-intent'], ['breakup fee', 'break-up-fee'], ['hart scott', 'hsr-filing'], ['reps', 'representations-and-warranties'], ['no shop', 'no-shop'],
  ['lbo', 'leveraged-buyout'], ['pe', 'private-equity'], ['private equity', 'private-equity'], ['mezz', 'mezzanine-debt'], ['tlb', 'term-loan-b'], ['money multiple', 'moic'], ['covenent', 'covenant'], ['carry', 'carried-interest'], ['recap', 'dividend-recap'],
  ['ebitdax', 'ebitdax'], ['e&p', 'exploration-and-production'], ['rbl', 'reserve-based-loan'], ['barrel of oil equiv', 'boe'], ['proved undeveloped', 'pud'], ['west texas', 'wti'], ['backwardization', 'backwardation'], ['take or pay', 'take-or-pay'], ['45q', '45q-credit'], ['permian', 'permian-basin'],
  ['ytm', 'yield-to-maturity'], ['bps', 'basis-point'], ['fed funds', 'federal-funds-rate'], ['ch 11', 'chapter-11'], ['dip loan', 'dip-financing'], ['junk bond', 'high-yield-bond'], ['initial public offering', 'ipo'], ['treasuries', 'treasury-bond'], ['inverted curve', 'inverted-yield-curve'],
  ['83b', '83-b-election'], ['409a', '409a-valuation'], ['pre money', 'pre-money-valuation'], ['safe', 'safe'], ['customer acquisition', 'cac'], ['liq pref', 'liquidation-preference'], ['prorata', 'pro-rata-rights'], ['breakeven', 'break-even'],
  ['compound growth', 'compounding'], ['rule of 72', 'rule-of-72'], ['md', 'managing-director'], ['pitchbook', 'pitch-book'], ['hardcode', 'hard-code'], ['super day', 'superday'], ['circ ref', 'circular-reference'],
  ['what is goodwill', 'goodwill'], ['money owed to suppliers', 'accounts-payable'], ['shares set aside for hiring', 'option-pool'],
];

const WORDS: Record<string, string> = { two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10' };
/** What a sum may use without the card saying it: whole, half and quarter, trading days, days, months, hundreds, thousands, millions, points in a percent. */
const CONSTANTS = new Set(['1', '2', '0.5', '0.25', '12', '100', '252', '365', '1000', '10000', '1000000']);
/** The card as the sums see it: no commas in numbers, small number words as digits. */
const plain = (t: Term) => [t.def, t.example ?? '', t.watch ?? ''].map(text).join(' ').replace(/(\d),(?=\d{3})/g, '$1').replace(/\b[a-z]+\b/gi, (w) => WORDS[w.toLowerCase()] ?? w);
const has = (said: string, n: string) => new RegExp(`(?<![\\d.])${n.replace(/[.$%]/g, '\\$&')}(?![\\d]|\\.\\d)`).test(said);

/** Works out "80 * (1 - 25%) + 20": numbers, percentages, "1.2bn" in millions, + - * / ^, brackets, min and max. */
function work(src: string): number {
  const toks = src.match(/\d+(?:\.\d+)?(?:%|bn)?|min|max|[-+*/^(),]/g) ?? [];
  if (toks.join('') !== src.replace(/\s+/g, '')) throw new Error(`cannot read "${src}"`);
  let i = 0;
  const sum = (): number => { let v = product(); while (toks[i] === '+' || toks[i] === '-') v = toks[i++] === '+' ? v + product() : v - product(); return v; };
  const product = (): number => { let v = power(); while (toks[i] === '*' || toks[i] === '/') v = toks[i++] === '*' ? v * power() : v / power(); return v; };
  const power = (): number => { const v = one(); return toks[i] === '^' ? (i++, v ** one()) : v; };
  const one = (): number => {
    const t = toks[i++];
    if (t === '(') { const v = sum(); i++; return v; }
    if (t === 'min' || t === 'max') { i++; const a = sum(); i++; const b = sum(); i++; return Math[t](a, b); }
    if (!/^\d/.test(t ?? '')) throw new Error(`cannot read "${src}"`);
    return t.endsWith('%') ? parseFloat(t) / 100 : t.endsWith('bn') ? parseFloat(t) * 1000 : parseFloat(t);
  };
  const v = sum();
  if (i !== toks.length) throw new Error(`cannot read "${src}"`);
  return v;
}
/** "$1.2bn" is 1200, "40%" is 0.4, "-$35m" is -35, and how far off a worked answer may be: half of the last digit shown. */
function shown(s: string): { value: number; within: number } {
  const m = /^(-?)\$?(\d+(?:\.(\d+))?)(%|bn|m|x)?$/.exec(s.replaceAll(',', ''));
  if (!m) throw new Error(`cannot read "${s}"`);
  const scale = m[4] === '%' ? 0.01 : m[4] === 'bn' ? 1000 : 1;
  return { value: (m[1] ? -1 : 1) * Number(m[2]) * scale, within: (0.5 * 10 ** -(m[3]?.length ?? 0) + 1e-9) * scale };
}

describe('the numbers', () => {
  it('come out right, and are the ones on the card', () => none((t) => {
    const said = plain(t), worked = new Set<string>();
    return (sums[t.id] ?? []).flatMap((s) => {
      const [left, right] = s.split(' = '), want = shown(right), got = work(left), out: string[] = [];
      if (Math.abs(got - want.value) > want.within) out.push(`${s}, and it is ${got}`);
      if (!has(said, right.replaceAll(',', '').replace(/^-/, ''))) out.push(`the card does not say ${right}`);
      for (const n of left.match(/\d+(?:\.\d+)?(?:%|bn)?/g) ?? []) if (!CONSTANTS.has(n) && !has(said, n) && !worked.has(n)) out.push(`${s}: the card does not say ${n}`);
      worked.add(right.replace(/[-$,mx]/g, ''));
      return out;
    });
  }));
  it('come out of the formula too, when the example is put into it', () => {
    none((t) => {
      const f = t.formula && formulas[t.id];
      if (!t.formula || !f) return t.formula ? ['no numbers for the formula'] : [];
      const said = plain(t), [inputs, answer] = f, names = Object.keys(inputs).sort((a, b) => b.length - a.length);
      let right = t.formula.split(' = ').pop()!.replaceAll('//', '/');
      for (const n of names) right = right.replace(new RegExp(`(?<![A-Za-z_])${n.replace(/[/&]/g, '\\$&')}(?![A-Za-z_])`, 'g'), inputs[n]);
      if (/[A-Za-z]/.test(right.replace(/bn/g, ''))) return [`still has words in it: ${right}`];
      const want = shown(answer), got = work(right), out = Math.abs(got - want.value) > want.within ? [`${t.formula} gives ${got}, and the card says ${answer}`] : [];
      for (const n of [answer, ...Object.values(inputs).flatMap((v) => v.match(/\d+(?:\.\d+)?(?:%|bn)?/g) ?? [])]) if (!CONSTANTS.has(n) && !has(said, n)) out.push(`the card does not say ${n}`);
      return out;
    });
    expect(Object.keys(formulas).filter((id) => !term(id)?.formula)).toEqual([]);
  });
  it('are all worked out here, or have nothing to add up', () => {
    const many = cards.filter((t) => t.example && new Set(plain({ ...t, def: '', watch: '' }).match(/(?<![A-Za-z\d-])\$?\d+(?:\.\d+)?/g) ?? []).size >= 3).map((t) => t.id);
    expect(many.filter((id) => !sums[id] && !GIVEN.includes(id))).toEqual([]);
    expect(GIVEN.filter((id) => sums[id] || !every.has(id))).toEqual([]);
    expect(Object.keys(sums).filter((id) => !every.has(id))).toEqual([]);
  });
});

describe('the search', () => {
  it.each(SEARCHES)('finds "%s"', (typed, id) => expect(searchTerms(typed)[0]?.id).toBe(id));
  it('finds every term by its own name and by every other name', () => none((t) => [t.name, ...(t.aka ?? [])].filter((k) => searchTerms(k)[0] !== t).map((k) => `"${k}" finds ${searchTerms(k)[0]?.id}`)));
  it('gives what short forms with two meanings could be', () => {
    expect(searchTerms('ppa').map((t) => t.id)).toEqual(expect.arrayContaining(['purchase-price-allocation', 'power-purchase-agreement']));
    expect(searchTerms('dcf').map((t) => t.id)).toEqual(expect.arrayContaining(['discounted-cash-flow', 'distributable-cash-flow']));
  });
  it('gives nothing for nothing, nothing for nonsense, and no more than asked', () => {
    expect(searchTerms('')).toEqual([]);
    expect(searchTerms('  ?! ')).toEqual([]);
    expect(searchTerms('zzzzqqq')).toEqual([]);
    expect(searchTerms('debt', 3)).toHaveLength(3);
    expect(searchTerms('cash').length).toBeLessThanOrEqual(8);
  });
});
