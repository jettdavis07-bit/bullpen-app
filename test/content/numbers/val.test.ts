/**
 * The arithmetic behind the valuation questions. Each test works the figures out from the inputs and checks that the answer says them.
 * `prove` then reads every number in the question and fails on any that is neither an input nor worked out here.
 */
import { describe, expect, it } from 'vitest';
import type { Question } from '~/core/exercise';
import { fmt, millions as $, plain, say } from '~/core/fmt';
import { questions as comps } from '~/content/questions/val/comps';
import { questions as precedents } from '~/content/questions/val/precedents';
import { questions as multiples } from '~/content/questions/val/multiples';
import { questions as ltm } from '~/content/questions/val/ltm';
import { questions as methods } from '~/content/questions/val/methods';
import { questions as sectors } from '~/content/questions/val/sectors';
import { applyMove, bridge as walkUp, moveById } from '~/finance/bridge';
import { footballField } from '~/finance/field';
import { applyMultiple, calendarize, controlPremium, driveMultiple, ltm as twelve, statsOf } from '~/finance/multiples';
import { capRateMove, fundsFromOperations, leaseAdjusted, ownOrRent, priceToBook, propertyNav, ruleOf40, sumOfParts } from '~/finance/sectors';
import { partOf, says } from '../../helpers/says';

const all: Question[] = [...comps, ...precedents, ...multiples, ...ltm, ...methods, ...sectors];

// How the answers write numbers. In sentences: "$1.2bn", "8 times", "12.5%". In tables: "$1,200m", "8.0x", "($50m)".
const M = (v: number): string => fmt(v, 'usdm', { decimals: 0 }), X = (v: number, d = 1): string => fmt(v, 'x', { decimals: d }), n = (v: number, d = 1): string => plain(v, d, true);
const pct = (v: number, d = 1): string => say(v, 'pct', d), ps = (v: number, d = 2): string => say(v, 'ps', d), PS = (v: number): string => fmt(v, 'ps'), usd = (v: number): string => `$${plain(v, 0)}`;

const PARTS = ['ask', 'short', 'full', 'trap', 'points', 'follow', 'options'] as const;
type Part = (typeof PARTS)[number];
const NAMES = /\b(?:10-K|10-Q|8-K|S-4|14D-9|401\(k\)|52-week)/g, NUMBER = /\$?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:bn\b|m\b|x\b|%)?/g;
const numbers = (s: string): string[] => s.replace(/^\d+\. /gm, '').replace(NAMES, '').match(NUMBER) ?? [];
const proved = new Set<string>();
/** `given` are the inputs. `want` is what each part has to say, worked out in the test. No other number may appear anywhere in the question. */
function prove(id: string, given: (string | number)[], want: Partial<Record<Part, string[]>>): void {
  says(all, id, want);
  const q = all.find((x) => x.id === id)!, known = new Set([...given.map(String), ...Object.values(want).flat().flatMap(numbers)]);
  for (const part of PARTS) expect(numbers(partOf(q, part)).filter((x) => !known.has(x)), `${id} ${part}: numbers nobody worked out`).toEqual([]);
  proved.add(id);
}
const ev = (equity: number, debt: number, cash: number, other = 0): number => equity + debt + other - cash;
/** One line of a table, as the text of the answer has it. */
const row = (...cells: string[]): string => cells.join(' | ');

describe('val.comps', () => {
  const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length, median = (xs: number[]): number => { const s = [...xs].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
  it('01: a range, and down to a share', () => {
    const ms = [7, 8, 9], ebitda = 50, net = 100, shares = 20;
    prove('val.comps-01', [...ms, $(ebitda), $(net), shares], {
      short: [`points to ${$(ms[0] * ebitda)} to ${$(ms[2] * ebitda)}`],
      full: [row('Multiple', ...ms.map((m) => X(m))), row('Enterprise value', ...ms.map((m) => M(m * ebitda))), row('Less net debt', ...ms.map(() => M(-net))), row('Equity value', ...ms.map((m) => M(m * ebitda - net))), row('Per share', ...ms.map((m) => PS((m * ebitda - net) / shares)))],
      trap: [`8 times ${$(ebitda)} is ${$(8 * ebitda)}`],
    });
  });
  it('02: picking the group', () => prove('val.comps-02', [40], {}));
  it('03: 7, 8, 8.5, 9 and 25', () => {
    const xs = [7, 8, 8.5, 9, 25], ebitda = 40, V = 500, years = [60, 20], money = [20, 20, 20, 20, 2000];
    prove('val.comps-03', [...xs, $(ebitda), $(V), ...years.map((y) => $(y)), '$20', '$2,000', 12], {
      short: [`About ${$(median(xs) * ebitda)}, which is ${n(median(xs))} times`, `The average is ${n(mean(xs))} times, or ${$(mean(xs) * ebitda)}`],
      full: [`On average they have ${usd(mean(money))}`, `The one in the middle has ${usd(median(money))}`, row('EV / EBITDA', ...years.map((y) => X(V / y))), `have an average of ${n(mean(xs.slice(0, 4)))} times and a median of ${n(median(xs.slice(0, 4)), 2)}`],
      points: [`${n(median(xs))} times, for about ${$(median(xs) * ebitda)}`],
      options: [`${n(median(xs))} times ${$(ebitda)}`, `That is ${n(mean(xs))} times`, `${$(25 * ebitda)}, because one peer shows buyers will pay 25 times`],
    });
    expect(xs.filter((x) => x < mean(xs))).toHaveLength(4);
    expect(1 - years[1] / years[0]).toBeCloseTo(2 / 3);
  });
  it('04: one more company', () => {
    const price = 25, shares = 62, D = 500, C = 90, ebitda = 245, E = price * shares;
    prove('val.comps-04', [ps(price), shares, `${shares}m`, $(D), $(C), $(ebitda), 7, 9, 14], { short: [`That’s ${$(E)}`, `enterprise value is ${$(ev(E, D, C))}`, `that’s ${n(ev(E, D, C) / ebitda, 0)} times`] });
    expect(ev(E, D, C) / ebitda).toBe(8);
  });
  it('05: a one-time charge', () => {
    const told = 80, charge = 20, V = 1000, fair = told + charge, client = 40, peer = { V: 800, told: 80, stock: 30 };
    prove('val.comps-05', [$(told), $(charge), $(V), $(client), $(15), M(0)], {
      short: [`use ${$(fair)}`, `that’s ${n(V / fair, 0)} times`, `it would be ${n(V / told)}`],
      full: [row('EBITDA you use', M(told), M(fair)), row('Enterprise value', M(V), M(V)), row('EV / EBITDA', X(V / told), X(V / fair)), `At ${n(V / told)} times you tell them ${$((V / told) * client)}`, `At ${n(V / fair, 0)} times you tell them ${$((V / fair) * client)}`, `The extra ${$((V / told - V / fair) * client)} came`],
      follow: [`worth ${$(peer.V)} and reports ${$(peer.told)} of EBITDA, after adding back ${$(peer.stock)}`, `On ${$(peer.told - peer.stock)} of EBITDA it’s at ${n(peer.V / (peer.told - peer.stock), 0)} times, against ${n(peer.V / peer.told, 0)} as reported`],
      options: [`use ${$(told - charge)}`, `This would give ${n(V / (told - charge))} times`],
    });
  });
  it('06: a CEO who wants the top of the range', () => {
    const peers = [[0.12, 0.25, 11], [0.1, 0.24, 10], [0.07, 0.2, 8.5], [0.05, 0.19, 8], [0.02, 0.15, 7]], hers = [0.05, 0.18], ebitda = 30, sorted = (i: number): boolean => peers.every((p, k) => !k || p[i] < peers[k - 1][i]);
    prove('val.comps-06', [7, 8, 11, $(ebitda), pct(0.15), pct(0.1), ...hers.map((h) => pct(h))], {
      short: [`grows ${pct(peers[0][0])} a year and keeps ${pct(peers[0][1])}`, `8 times is ${$(8 * ebitda)}, and 11 times would be ${$(11 * ebitda)}`],
      full: peers.map((p, i) => row(`Peer ${'ABCDE'[i]}`, pct(p[0]), pct(p[1]), X(p[2]))),
      points: [`about ${$(8 * ebitda)}, against ${$(11 * ebitda)} at 11 times`],
    });
    expect([sorted(0), sorted(1), sorted(2)]).toEqual([true, true, true]); // "growth and margin come out in the same order"
    // A straight line through growth puts her at about 8 as well.
    expect(7 + ((hers[0] - 0.02) / (0.12 - 0.02)) * (11 - 7)).toBeCloseTo(8.2);
    expect(0.15 / hers[0]).toBeCloseTo(3); // "three times what she did last year"
  });
  it('07: a private company', () => {
    const ebitda = 12, listed = 10, off = [0.3, 0.2], low = [6, 7], pay = 1.5, manager = 0.5, more = pay - manager;
    prove('val.comps-07', [$(ebitda), listed, ...low, '20', pct(0.3), $(10), $(15), $(pay), $(manager)], {
      ask: [`${$(ebitda)} of EBITDA`],
      short: [`Less than ${$(listed * ebitda)}`, `so ${$(low[0] * ebitda)} to ${$(low[1] * ebitda)}`],
      full: [row('Listed peers', X(listed), $(listed * ebitda)), row('20 to 30% less for being private', `${X(listed * (1 - off[0]))} to ${X(listed * (1 - off[1]))}`, `${$(listed * (1 - off[0]) * ebitda)} to ${$(listed * (1 - off[1]) * ebitda)}`), row('Less again for being small', `${X(low[0])} to ${X(low[1])}`, `${$(low[0] * ebitda)} to ${$(low[1] * ebitda)}`)],
      follow: [`EBITDA would be ${$(more)} higher`, `At ${n(6.5)} times, that’s ${$(6.5 * more)} on the price`],
    });
  });
  it('08: two groups, two answers', () => {
    const near = [11, 13], far = [6, 7], ebitda = 10;
    prove('val.comps-08', [...near, ...far, $(ebitda)], { full: [`${X(near[0])} to ${X(near[1])}`, `${X(far[0])} to ${X(far[1])}`, `the middle of one group is ${$(mean(near) * ebitda)} and the middle of the other is ${$(mean(far) * ebitda)}`] });
  });
  it('09: good for, weak at', () => prove('val.comps-09', [$(50), 5], { short: [`worth ${$(50 * 20)} at 20 times and ${$(50 * 10)} at 10`] }));
  it('10: a peer with an offer', () => {
    const E = 600, net = 200, ebitda = 80, up = 0.35, others = [9, 9.5, 10, 10.5], before = (E + net) / ebitda, after = (E * (1 + up) + net) / ebitda;
    prove('val.comps-10', [$(E), $(net), $(ebitda), pct(up), pct(0.05), ...others], {
      short: [`That was ${n(before, 0)} times`, `it’s at ${n(after)}`],
      full: [row('Market cap', M(E), M(E * (1 + up))), row('Enterprise value', M(E + net), M(E * (1 + up) + net)), row('EV / EBITDA', X(before), X(after)), `the average of the five is ${n(mean([...others, before]))}`, `With the new one it is ${n(mean([...others, after]))}`],
    });
  });
});

describe('val.precedents', () => {
  it('01: the price of a whole company', () => {
    const ebitda = 30, ms = [9, 11], equity = 240, net = 60;
    prove('val.precedents-01', [$(ebitda), ...ms, $(equity), $(net)], {
      short: [`points to ${$(ms[0] * ebitda)} to ${$(ms[1] * ebitda)}`],
      full: [`That is ${$(equity + net)} of enterprise value`, `the buyer paid ${n((equity + net) / ebitda, 0)} times`],
    });
  });
  it('02: paying for control', () => {
    const E = 600, net = 200, ebitda = 100, up = 0.3, saves = 25, before = (E + net) / ebitda, more = E * up, worth = saves * before;
    prove('val.precedents-02', [$(ebitda), $(net), pct(up), $(saves), '20', '40%'], {
      full: [row('Market cap', M(E), M(E + more)), row('Enterprise value', M(E + net), M(E + net + more)), row('EV / EBITDA', X(before), X((E + net + more) / ebitda)), `${$(more)} more than the market said`, `At ${n(before, 0)} times, savings of ${$(saves)} a year are worth ${$(worth)}`, `cost ${pct(up)} more and the whole business ${pct(more / (E + net))} more`],
    });
    expect(worth).toBeGreaterThan(more);
  });
  it('03: choosing the deals', () => {
    const ebitda = 15, all5 = [9.5, 10, 13, 4.5, 7], good = [9.5, 10];
    prove('val.precedents-03', [$(ebitda), $(120), $(150), $(2000), 7, 8, 10], { full: [...all5.map((m) => X(m)), `the range is ${$(Math.min(...all5) * ebitda)} to ${$(Math.max(...all5) * ebitda)}`, `it is ${$(good[0] * ebitda)} to ${$(good[1] * ebitda)}`] });
  });
  it('04: $52 for a $40 stock', () => {
    const old = 40, bid = 52, shares = 50, net = 1000, ebitda = 300, up = bid / old - 1, E = [old * shares, bid * shares], V = E.map((e) => e + net);
    prove('val.precedents-04', [ps(old), ps(bid), shares, $(net), $(ebitda), ps(55)], {
      short: [`A ${pct(up)} premium, and ${n(V[1] / ebitda, 0)} times`, `${ps(bid)} is ${ps(bid - old)} more than ${ps(old)}`, `is ${$(E[1])}`, `enterprise value is ${$(V[1])}`, `it was ${$(V[0])}, or ${n(V[0] / ebitda, 0)} times`, `goes up by ${pct(V[1] / V[0] - 1)}`],
      full: [row('50 million shares', M(E[0]), M(E[1])), row('Net debt', M(net), M(net)), row('Enterprise value', M(V[0]), M(V[1])), row('EV / EBITDA', X(V[0] / ebitda), X(V[1] / ebitda))],
      options: [`and ${n((V[0] / ebitda) * (1 + up), 0)} times EBITDA`, `${pct((bid - old) / bid, 0)}, and`, `${n(E[1] / ebitda)} times EBITDA`],
    });
  });
  it('05: defending 12 times', () => {
    const price = 600, ebitda = 50, saves = 25, cost = 30, half = ebitda + saves / 2, others = 9.5;
    prove('val.precedents-05', [$(price), $(ebitda), $(saves), $(cost), 9, 10], {
      short: [`the price is ${n(price / ebitda, 0)} times`, `On ${$(ebitda + saves)}, the price is ${n(price / (ebitda + saves), 0)} times`, `paying ${$(price + cost)} for ${$(half)}. That’s about ${n((price + cost) / half, 0)} times`],
      full: [row('The company as it is', M(price), $(ebitda), X(price / ebitda)), row('With all the savings', M(price), $(ebitda + saves), X(price / (ebitda + saves))), row('With half of them', M(price), $(half), X(price / half)), row('Half, after the cost of getting them', M(price + cost), $(half), X((price + cost) / half))],
      follow: [`At ${others} times, the company alone would be worth ${$(others * ebitda)}`, `another ${$(price - others * ebitda)} on the first day`],
    });
  });
  it('06: 7 and 12 in the same year', () => {
    const price = 120, last = 10, normal = 16, later = 30;
    prove('val.precedents-06', [7, 12, $(price), $(last), $(normal), $(later)], {
      short: [`it made ${$(last)}, that’s ${price / last} times`, `the buyer was thinking ${n(price / normal)}`],
      trap: [`calling it ${n((7 + 12) / 2)}`],
      follow: [`${$(price - later)} was certain, which is ${n((price - later) / last, 0)} times`, `It’s ${price / last} times if every dollar`],
    });
  });
  it('07: where the numbers are', () => {
    const paid = 180, D = 45, C = 5, ebitda = 22;
    prove('val.precedents-07', [$(paid), $(D), $(C), $(ebitda)], { short: [`That’s ${$(paid + D - C)}, and on ${$(ebitda)} of EBITDA it’s ${n((paid + D - C) / ebitda, 0)} times`] });
    expect((paid + D - C) / ebitda).toBe(10);
  });
});

describe('val.multiples', () => {
  const tax = 0.25;
  it('01: what 10 times means', () => {
    const m = 10, ebitda = [40, 500], flats = [[300_000, 1000], [540_000, 1800]], capex = 10, da = 10, paid = (ebitda[0] - da) * tax, kept = ebitda[0] - capex - paid;
    prove('val.multiples-01', [m, 7, ...ebitda.map((e) => $(e)), ...flats.flatMap(([p, f]) => [usd(p), plain(f, 0)]), pct(0.25)], {
      short: [`pricing it at ${$(m * ebitda[0])}`],
      full: [row('Enterprise value', ...ebitda.map((e) => M(m * e))), row('EV / EBITDA', X(m), X(m)), `Both are ${usd(flats[0][0] / flats[0][1])} a foot`],
      follow: [`might pay ${$(paid)} of tax and ${$(capex)} for new equipment, so it keeps ${$(kept)}`, `nearly ${Math.ceil((m * ebitda[0]) / kept)} years`, `is ${n(m / 1.25, 0)} times next year`],
    });
    expect(flats[0][0] / flats[0][1]).toBe(flats[1][0] / flats[1][1]);
    expect((m * ebitda[0]) / kept).toBeCloseTo(17.8, 1);
  });
  it('02: 15 times and 8 times', () => {
    const a = { cash: 60, r: 0.08, g: 0.04 }, b = { cash: 56, r: 0.09, g: 0.02 }, ebitda = 100, worth = (c: typeof a, g = c.g): number => c.cash / (c.r - g);
    prove('val.multiples-02', [15, 8, $(ebitda), ...[a, b].flatMap((c) => [$(c.cash), pct(c.r), pct(c.g)])], {
      short: [`worth ${$(worth(a))}, or ${n(worth(a) / ebitda, 0)} times`, `That’s ${$(worth(b))}, or ${n(worth(b) / ebitda, 0)} times`],
      full: [row('What investors want', pct(a.r), pct(b.r)), row('Growth for good', pct(a.g), pct(b.g)), row('The gap between them', pct(a.r - a.g), pct(b.r - b.g)), row('Value', M(worth(a)), M(worth(b)))],
      follow: [`from ${pct(a.g)} to ${pct(0.03)}`, `${$(a.cash)} divided by ${pct(a.r - 0.03)} is ${$(worth(a, 0.03))}, so it falls from 15 times to ${n(worth(a, 0.03) / ebitda, 0)}`, `takes off three turns, or ${$(worth(a) - worth(a, 0.03))}`],
    });
    expect(worth(a) / ebitda - worth(a, 0.03) / ebitda).toBeCloseTo(3);
  });
  it('03: a P/E of 25 and a P/E of 12', () => {
    const a = { pe: 25, g: 0.25 }, b = { pe: 12, g: 0.03 }, eps = (c: typeof a, y: number, g = c.g): number => (1 + g) ** y, later = (c: typeof a, y: number, g = c.g): number => c.pe / eps(c, y, g);
    prove('val.multiples-03', [a.pe, b.pe, pct(a.g), pct(b.g), '$1', '$1.00', 3, pct(0.1)], {
      short: [`it earns ${ps(eps(a, 3))} in three years, and today’s price is about ${n(later(a, 3), 0)} times that`, `it earns ${ps(eps(b, 3))}, and today’s price is about ${n(later(b, 3), 0)} times that`],
      full: [row('Share price today', PS(a.pe), PS(b.pe)), row('In three years', PS(eps(a, 3)), PS(eps(b, 3))), row('Today’s price over that', X(later(a, 3)), X(later(b, 3))), row('In five years', PS(eps(a, 5)), PS(eps(b, 5))), row('Today’s price over that', X(later(a, 5)), X(later(b, 5))), `25 over 25, or ${n(a.pe / 25)}, against 12 over 3, or ${n(b.pe / 3)}`],
      follow: [`it earns ${ps(eps(a, 3, 0.1))} in three years, and today’s price is still nearly ${Math.ceil(later(a, 3, 0.1))} times that`, `the same price is then ${n(b.pe / 0.5)} times earnings`],
    });
    expect(later(a, 5)).toBeLessThan(later(b, 5));
    expect(eps(a, 5)).toBeGreaterThan(3); // "may triple in five years"
  });
  it('04: growth that costs too much', () => {
    const ebit = 100, after = ebit * (1 - tax), r = 0.1, value = (g: number, roic: number): number => (after * (1 - g / roic)) / (r - g), fast = { g: 0.05, roic: 0.08 }, slow = { g: 0.03, roic: 0.2 }, two = [fast, slow];
    prove('val.multiples-04', [pct(r), pct(tax), $(ebit), '$100,000', '$8,000', '$10,000', '2010', 5, 8, ...two.flatMap((c) => [pct(c.g), pct(c.roic)])], {
      short: [`Both make ${$(after)} after tax`, `has ${$(Math.round(after * (1 - fast.g / fast.roic)))} left`, `The rival has ${$(Math.round(after * (1 - slow.g / slow.roic)))} left`, `the fast one is worth ${n(value(fast.g, fast.roic) / ebit)} times EBIT and the slow one ${n(value(slow.g, slow.roic) / ebit)}`],
      full: [row('Put back in to grow', ...two.map((c) => M((-after * c.g) / c.roic))), row('Cash left for investors', ...two.map((c) => M(after * (1 - c.g / c.roic)))), row('Value, if they want 10%', ...two.map((c) => M(value(c.g, c.roic)))), row('EV / EBIT, on $100m', ...two.map((c) => X(value(c.g, c.roic) / ebit))), `or ${pct(fast.g / fast.roic)} of profit`, `it is only ${pct(slow.g / slow.roic)}`],
      follow: [`worth ${n(value(0, r) / ebit)} times EBIT`],
    });
    for (const g of [0, 0.02, 0.05]) expect(value(g, r)).toBeCloseTo(value(0, r)); // the return equals what investors want: growth changes nothing
    expect(value(0.05, 0.08)).toBeLessThan(value(0, 0.08)); // it earns less: growth takes value away
    expect(value(0.03, 0.2)).toBeGreaterThan(value(0, 0.2)); // it earns more: growth adds
  });
  it('05: rates go up', () => {
    const cash = 10, r = [0.1, 0.11], gs = [0.03, 0.06], v = (rate: number, g: number): number => cash / (rate - g), lost = gs.map((g) => 1 - v(r[1], g) / v(r[0], g));
    prove('val.multiples-05', [$(cash), ...r.map((x) => pct(x)), ...gs.map((x) => pct(x)), '1%', '5%', '7%'], {
      short: [`from wanting ${pct(r[0])} to wanting ${pct(r[1])}, it loses ${pct(lost[0])} of its value`, `it loses ${pct(lost[1])}`],
      full: [row('Value, if investors want 10%', ...gs.map((g) => M(v(r[0], g)))), row('Value, if they want 11%', ...gs.map((g) => M(v(r[1], g)))), row('Lost', ...lost.map((x) => pct(x)))],
    });
    expect(v(r[1], gs[0] + 0.01)).toBeCloseTo(v(r[0], gs[0])); // both up by the same amount: they cancel
  });
  it('06: steel in a slump', () => {
    const V = 1000, years = [50, 125, 200], ms = years.map((y) => V / y);
    prove('val.multiples-06', [15, $(V), M(V), ...years.map((y) => $(y))], {
      short: [`makes ${$(years[0])}, and that shows as ${n(ms[0], 0)} times`, `makes ${$(years[1])}, and it’s at ${n(ms[1], 0)}`, `makes ${$(years[2])}, and it’s at ${n(ms[2], 0)}`],
      full: [row('EV / EBITDA', ...ms.map((m) => X(m)))],
      follow: [`goes back to ${$(years[1])}, you have paid ${n(ms[1], 0)} times`],
    });
  });
  it('07: a risk the averages hide', () => {
    const now = 50, gone = 20, chance = 0.25, m = 9, hope = now * (1 - chance) + gone * chance;
    prove('val.multiples-07', [pct(0.4), $(now), $(gone), pct(chance), pct(1 - chance), m, pct(0.7)], {
      short: [`On average they expect ${$(hope)}. At ${m} times, that’s ${$(Math.round(hope * m))}, or about ${n((hope * m) / now)} times`],
      full: [$(hope), `${m} times ${$(now)}, or ${$(m * now)}. With it, ${$(Math.round(hope * m))}`],
    });
    expect(hope * m).toBe(382.5);
  });
  it('08: two years before a sale', () => {
    const ebitda = 8, from = 6, to = 7.5, grown = 10;
    prove('val.multiples-08', [$(ebitda), from, to, $(grown)], {
      short: [`from ${from} times to ${to} on ${$(ebitda)} is worth ${$((to - from) * ebitda)}`],
      full: [`At ${from} times, the company is worth ${$(from * ebitda)}. At ${to} times, it is worth ${$(to * ebitda)}`, `to ${$(grown)} at ${from} times would also get her to ${$(from * grown)}, and that takes ${pct(grown / ebitda - 1)} growth`],
    });
    expect(from * grown).toBe(to * ebitda);
  });
});

describe('val.ltm', () => {
  const ltm = (year: number, sofar: number, before: number): number => year + sofar - before;
  it('01: last year, plus this year so far, less the same months', () => {
    const year = 120, sofar = 70, before = 60;
    prove('val.ltm-01', [$(year), $(sofar), $(before)], {
      short: [`${$(ltm(year, sofar, before))}. I take`, `is ${$(year + sofar)}, and minus ${$(before)} is ${$(ltm(year, sofar, before))}`],
      full: [`July to December last year | ${$(year - before)} | Yes`, row('Last twelve months', $(year - before + sofar))],
      options: [$(year + sofar), $(2 * sofar), $(year - sofar + before)],
    });
  });
  it('02: last year or next year', () => {
    const V = 500, last = 40, next = 50, wrong = (V / last) * next;
    prove('val.ltm-02', [$(V), $(last), $(next), $(70)], {
      short: [`That’s ${n(V / last)} times one and ${n(V / next, 0)} times the other`, `${n(V / last)} times next year’s ${$(next)} is ${$(wrong)}, which is ${$(wrong - V)} too much`],
      full: [row('Multiple', X(V / last), X(V / next))],
    });
  });
  it('03: a June year end', () => {
    const now = 100, next = 120, V = 1100, by = (month: number): number => (month / 12) * now + (1 - month / 12) * next;
    prove('val.ltm-03', [$(now), $(next), $(V), '3', '6', '9', '12'], {
      short: [`${$(by(6))}. This calendar year`, `half of each: ${$(now / 2)} plus ${$(next / 2)}`, `it’s at ${n(V / by(6), 0)} times`, `it would look like ${n(V / now, 0)} times`],
      full: [`= ${$(by(6))}`, ...([['March', 3], ['June', 6], ['September', 9]] as const).map(([name, m]) => row(name, `${m} months of 12`, `${12 - m} months of 12`))],
      follow: [`${$(by(3))}. Three of the twelve months`],
      options: [$(by(3))],
    });
  });
  it('04: a competitor bought three months ago', () => {
    const told = 88, theirs = 16, months = 3, inside = (theirs * months) / 12, full = told + theirs - inside, V = 1000;
    prove('val.ltm-04', [$(told), $(theirs), $(V), $(10)], {
      short: [`${$(inside)} of that is already in, so I add ${$(theirs - inside)} and get ${$(full)}`, `that’s ${n(V / full, 0)} times. Without the fix it looks like ${n(V / told)}`],
      full: [row('The company itself', $(told - inside), $(told - inside)), row('EBITDA', $(told), $(full)), row('Enterprise value', M(V), M(V)), row('EV / EBITDA', X(V / told), X(V / full))],
    });
  });
  it('05: a quarter times four', () => {
    const toys = [20, 20, 20, 60], soft = [10, 12, 15, 18], sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
    prove('val.ltm-05', [...toys, ...soft].map((x) => $(x)).concat('$900', $(50)), {
      ask: [`that’s ${$(toys[3] * 4)} a year`],
      short: [`The year is ${$(sum(toys))}`],
      full: [usd(900 * 52), row('Last twelve months', $(sum(toys)), $(sum(soft))), row('Last quarter times four', $(toys[3] * 4), $(soft[3] * 4))],
      follow: [`that’s ${pct(60 / 50 - 1)} growth`],
    });
    expect(sum(toys) / (toys[3] * 4)).toBe(0.5); // "half of what my teammate said"
  });
});

describe('val.methods', () => {
  /** Value of cash that grows for good. */
  const forever = (cash: number, r: number, g: number): number => cash / (r - g);
  it('01: three methods', () => {
    const ebitda = 50;
    prove('val.methods-01', [$(ebitda), 8, 10], { short: [`trade at 8 times, that says ${$(8 * ebitda)}`, `bought at 10 times, that says ${$(10 * ebitda)}`, `might say ${$(450)}`], full: [$(400), $(500), $(450)] });
  });
  it('02: highest and lowest', () => {
    const ebitda = 50, deals = 9.6, comps = 8, rally = 11, cash = 23, r = 0.08, g = 0.03, fund = 7;
    prove('val.methods-02', [$(ebitda), deals, comps, rally, $(cash), pct(r), pct(g), pct(0.04), pct(0.2)], {
      short: [`that could be ${$(deals * ebitda)}, ${$(forever(cash, r, g))}, ${$(comps * ebitda)} and ${$(fund * ebitda)}`],
      full: [`Past deals, ${deals} times | ${$(deals * ebitda)}`, `4% growth for 3% gives ${$(forever(cash, r, 0.04))}`, `A rally to ${rally} times gives ${$(rally * ebitda)}`, `${$(cash)} over ${pct(r - g)} is ${$(forever(cash, r, g))}`],
    });
    expect(rally * ebitda).toBeGreaterThan(deals * ebitda); // comps pass past deals
    expect(forever(cash, r, 0.04)).toBeGreaterThan(deals * ebitda); // the DCF goes on top
  });
  it('03: a football field', () => {
    const ebitda = 100, shares = 25, at = (m: number): number => (m * ebitda) / shares, bars = [[at(7), at(9)], [at(8.5), at(10.5)], [32, 44]], low = Math.max(...bars.map((b) => b[0])), high = Math.min(...bars.map((b) => b[1])), mid = bars.map((b) => (b[0] + b[1]) / 2);
    const cars = [[9000, 11000], [10000, 13000], [8000, 10500]];
    prove('val.methods-03', [$(ebitda), shares, 7, 9, 8.5, 10.5, ps(32), ps(44), ps(30), ...cars.flat().map(usd), '52'], {
      short: [`comps give ${ps(bars[0][0])} to ${ps(bars[0][1])} a share, past deals ${ps(bars[1][0])} to ${ps(bars[1][1])}`, `All three cover ${ps(low)} to ${ps(high)}`],
      full: [`worth ${ps(at(1))} a share`, `${ps(low)} to ${ps(high)} is inside all three`, `The DCF bar is ${ps(bars[2][1] - bars[2][0])} wide`],
      follow: [`midpoints of ${ps(mid[0])}, ${ps(mid[1])} and ${ps(mid[2])} come to ${ps(mid[0] / 2 + mid[1] / 4 + mid[2] / 4)}`],
    });
    expect(Math.max(...cars.map((c) => c[0]))).toBeLessThan(Math.min(...cars.map((c) => c[1])));
    expect(bars.map((b) => b[0] <= 30 && 30 <= b[1])).toEqual([true, false, false]); // "If it is $30, only the comps say that is fair."
  });
  it('04: only one method', () => {
    const cash = 30, years = 40, worth = (r: number): number => (cash * (1 - (1 + r) ** -years)) / r;
    prove('val.methods-04', [$(cash), years, pct(0.07), pct(0.08)], { full: [`worth about ${$(Math.round(worth(0.07)))} today. At 8% it is about ${$(Math.round(worth(0.08)))}`] });
  });
  it('05: no profits', () => {
    const sales = 50, m = 4, keep = 0.25, win = 1000, odds = 0.2, cash = 30, burn = 5;
    prove('val.methods-05', [$(sales), m, pct(keep), $(win), pct(odds), $(cash), $(burn)], {
      short: [`so ${$(sales * m)}`, `is ${n(m / keep, 0)} times the EBITDA`],
      full: [`that is ${$(win * odds)} today`],
    });
    expect(cash / burn).toBe(6); // "it has six months"
  });
  it('06: a DCF at $50 and comps at $35', () => {
    const shares = 20, net = 100, ebitda = 100, per = (V: number): number => (V - net) / shares, dcf = forever(55, 0.09, 0.04), test = forever(55, 0.1, 0.03), comps = 8 * ebitda;
    prove('val.methods-06', [shares, $(net), M(net), $(ebitda), $(55), pct(0.04), pct(0.03), pct(0.09), pct(0.1)], {
      ask: [ps(per(dcf)), ps(per(comps))],
      short: [`works out to ${n(dcf / ebitda, 0)} times EBITDA here, and the peers are at ${n(comps / ebitda, 0)}`, `becomes about ${ps(per(test), 0)}`],
      full: [row('Per share', ps(per(comps)), ps(per(dcf))), row('Equity value', M(comps - net), M(dcf - net)), row('Enterprise value', M(comps), M(dcf)), row('EV / EBITDA', X(comps / ebitda), X(dcf / ebitda)), `which is ${M(dcf)}. With 10% less 3%, it is about ${$(Math.round(test))}`, `about ${ps(per(test), 0)} a share`],
      follow: [`the average, ${PS((per(dcf) + per(comps)) / 2)}`, 'The stock trades at $34'],
    });
  });
  it('07: what a fund could pay', () => {
    const now = 100, then = 150, m = 8, left = 200, lent = 400, gets = m * then - left, need = (r: number): number => gets / (1 + r) ** 5, round = (v: number): number => Math.round(v / 100) * 100;
    prove('val.methods-07', [$(now), $(then), m, $(left), $(lent), pct(0.2), pct(0.15), '1.2'], {
      short: [`that’s ${$(m * then)}`, `the fund gets ${$(gets)}`, `about ${n(1.2 ** 5)} times its money, so it can put in ${$(round(need(0.2)))}`, `it can pay ${$(round(need(0.2)) + lent)}`, `that’s ${n((round(need(0.2)) + lent) / now, 0)} times`],
      full: [row('Sold at 8 times', M(m * then)), row('Less debt still owed', M(-left)), row('What the fund gets', M(gets))],
      follow: [`it can put in ${$(round(need(0.15)))} and pay ${$(round(need(0.15)) + lent)}, or ${n((round(need(0.15)) + lent) / now, 0)} times`],
    });
    // The rounded figures are close to the exact ones.
    expect(Math.abs(need(0.2) - 400)).toBeLessThan(5);
    expect(Math.abs(need(0.15) - 500)).toBeLessThan(5);
    expect(1.15 ** 5).toBeCloseTo(2, 1);
  });
  it('08: two businesses in one company', () => {
    const pipes = { e: 100, m: 7 }, soft = { e: 50, m: 16 }, office = 10, sum = pipes.e * pipes.m + soft.e * soft.m, blend = sum / (pipes.e + soft.e), V = sum - office * blend, market = 1200;
    prove('val.methods-08', [$(pipes.e), pipes.m, $(soft.e), soft.m, $(office), $(market)], {
      short: [`so ${$(pipes.e * pipes.m)}`, `so ${$(soft.e * soft.m)}. That’s ${$(sum)}`, `At ${n(blend, 0)} times, that’s ${$(office * blend)}. So about ${$(V)}`],
      full: [row('Pipes', M(pipes.e), X(pipes.m), M(pipes.e * pipes.m)), row('Software', M(soft.e), X(soft.m), M(soft.e * soft.m)), row('Head office', M(-office), X(blend), M(-office * blend)), row('Total', M(pipes.e + soft.e - office), X(V / (pipes.e + soft.e - office)), M(V)), `${M(sum)} over ${$(pipes.e + soft.e)}`],
      follow: [`the ${$(V - market)} gap`],
      options: [`is ${n((pipes.m + soft.m) / 2)}`],
    });
  });
  it('09: a car wash', () => {
    const sales = 900_000, costs = 600_000, manager = 80_000, m = 4, earns = sales - costs - manager, off = 45_000, left = earns - 2 * off, rent = 50_000, land = 700_000;
    prove('val.methods-09', [usd(sales), usd(costs), usd(manager), m, usd(off), usd(land), usd(rent)], {
      short: [`takes in ${usd(sales)} a year and costs ${usd(costs)} to run`, `A manager would cost ${usd(manager)}, so a buyer earns ${usd(earns)}`, `for about ${m} times, that’s ${usd(earns * m)}`, `If ${usd(left)} is left`, `about ${pct(left / (earns * m), 0)} a year`],
      full: [row('Sales', usd(sales)), row('Costs', `(${usd(costs)})`), row('Pay for a manager', `(${usd(manager)})`), row('What a buyer earns', usd(earns)), row(`At ${m} times`, usd(earns * m)), `Tax might take ${usd(off)} a year and new equipment ${usd(off)} more`, `That leaves ${usd(left)}, which is about ${pct(left / (earns * m), 0)}`],
      follow: [`it’s worth ${usd(land)}`, `rent the site for ${usd(rent)} a year`, `it would earn ${usd(earns - rent)} and be worth ${usd((earns - rent) * m)}`, `the total is $${n(((earns - rent) * m + land) / 1e6, 2)}m`],
    });
    // $45,000 of tax is 25% of what it earns after $40,000 of depreciation.
    expect((earns - 40_000) * 0.25).toBe(off);
  });
  it('10: an owner who wants 10 times', () => {
    const ebitda = 5, cash = 35, later = 15;
    prove('val.methods-10', [$(ebitda), 6, 7, 10, $(cash), $(later), pct(0.7)], { short: [`6 to 7 times is ${$(6 * ebitda)} to ${$(7 * ebitda)}, and he has ${$(10 * ebitda)} in mind`], full: [`the friend did get “${$(cash + later)}”`, `That is ${cash / ebitda} times for certain, and ${(cash + later) / ebitda} times`] });
  });
});

describe('val.sectors', () => {
  it('01: a bank', () => {
    const want = 0.1, g = 0.03, pb = (roe: number): number => (roe - g) / (want - g), book = 5, goodwill = 1;
    prove('val.sectors-01', [pct(want), pct(g), $(book * 1000), $(goodwill * 1000)], {
      short: [`it might be worth ${n(pb(0.12))} times`],
      full: [0.08, 0.1, 0.12].map((r) => row(pct(r), X(pb(r)))),
      follow: [`${$((book - goodwill) * 1000)} is what really stands behind it`],
    });
    expect(pb(0.1)).toBeCloseTo(1);
  });
  it('02: buildings', () => {
    const cap = 0.06, one = 6, rents = 30, D = 200, shares = 20, ffo = { ni: 8, dep: 14, gain: 2 }, up = 0.07, loan = 60, sum = ffo.ni + ffo.dep - ffo.gain, m = 15;
    prove('val.sectors-02', [$(one), pct(cap), pct(up), $(rents), shares, $(ffo.ni), $(ffo.dep), $(ffo.gain), m, $(loan)], {
      short: [`it’s worth ${$(one / cap)}`],
      full: [row('$30m at a 6% cap rate', $(rents / cap)), row('Less debt', `(${$(D)})`), row('Net asset value', $(rents / cap - D)), row('Per share', ps((rents / cap - D) / shares)), row('FFO', $(sum)), `That is ${ps(sum / shares)} a share`, `worth ${ps((m * sum) / shares)} a share`],
      follow: [`from ${$(one / cap)} to about ${$(Math.round(one / up))}, so it falls ${pct(1 - cap / up, 0)}`, `the owner’s ${$(one / cap - loan)} has become about ${$(Math.round(one / up - loan))}`],
    });
    expect((m * sum) / shares).toBe((rents / cap - D) / shares); // "the same as before"
  });
  it('03: two software companies', () => {
    const rev = 100, a = { V: 1200, g: 0.35 }, b = { V: 400, g: 0.08 }, later = (c: typeof a): number => rev * (1 + c.g) ** 5, win = 1000, left = 40;
    prove('val.sectors-03', [$(rev), $(a.V), $(b.V), pct(a.g), pct(b.g), '120%', '90%', '20%', '$10,000', usd(win), usd(left), 40, '40%', '30%', '10%', '5%'], {
      short: [`about ${$(Math.round(later(a)))} of revenue against ${$(Math.round(later(b)))}`, `about ${n(a.V / later(a))} times that`],
      full: [row('Multiple of it', X(a.V / rev), X(b.V / rev)), row('Today’s value over that', X(a.V / later(a)), X(b.V / later(b))), `the second is at ${8 + 10}`],
      follow: [`takes ${win / left} months`],
    });
    expect([35 + 5, 40 + 0, 10 + 30]).toEqual([40, 40, 40]); // the rule of 40, three times
    expect(win / left).toBeLessThan(6 * 12);
    expect(win / left).toBeGreaterThan(24); // "If they leave after two, each one loses money."
  });
  it('04: a field that runs out', () => {
    const cash = [50, 40, 30, 20, 10], r = 0.1, g = 0.02, pv = cash.map((c, i) => c / (1 + r) ** (i + 1)), sum = (xs: number[]): number => xs.reduce((x, y) => x + y, 0), tv = (cash[4] * (1 + g)) / (r - g), now = tv / (1 + r) ** 5;
    prove('val.sectors-04', [...cash.map((c) => $(c)), pct(r), pct(g), '100', '1', '2', '3', '4', '5'], {
      short: [`worth about ${$(Math.round(sum(pv)))}`, `would add about ${$(Math.round(now))}`],
      full: [...cash.map((c, i) => row(String(i + 1), $(c), $(Math.round(pv[i])))), row('Total', $(sum(cash)), $(Math.round(sum(pv)))), `at ${$(tv)}, which is ${$(Math.round(now))} today`, `becomes ${$(Math.round(sum(pv) + now))}, about ${pct(now / sum(pv), 0)} too high`],
      follow: [`a ${pct(0.2)} drop in the oil price takes ${pct(1 - (0.8 - 0.5) / 0.5)} off the cash`],
      options: [`add about ${pct(now / sum(pv), 0)}`],
    });
    expect(sum(pv.map(Math.round))).toBe(Math.round(sum(pv))); // the rounded column adds up
  });
  it('05: own or rent', () => {
    const before = 100, rent = 40, owns = 950, rents = 450, sites = 500, after = before - rent;
    prove('val.sectors-05', [$(before), $(rent), $(owns), $(rents), $(sites), M(0), 8], {
      short: [`it’s at ${n(owns / before)} times. The renter makes ${$(after)} after ${$(rent)} of rent, and at ${$(rents)} it’s at ${n(rents / after)}`, `it’s ${$(rents + sites)} over ${$(before)}`],
      full: [row('EBITDA', $(before), $(after)), row('Total', $(owns), $(rents + sites)), row('Multiple', X(owns / before), X((rents + sites) / before)), `That is ${$(owns - sites)} over ${$(before - rent)}, or ${n((owns - sites) / (before - rent))} times`],
      follow: [`${$(rent)} of rent on ${$(sites)} is ${pct(rent / sites)}`, `gives only ${$(8 * rent)}`],
    });
  });
});

/** A second opinion: the app's own engines get the same inputs and have to land on the words and the tables of the answers. Nothing here is worked out by the test itself. */
describe('against the engines', () => {
  it('peers: a range of multiples, the middle of a group, and a peer with an offer', () => {
    const { low, mid, high } = applyMultiple('ebitda', 50, { low: 7, mid: 8, high: 9 }, { claims: { debt: 100 }, stack: { basicShares: 20 } }), three = [low, mid, high];
    says(all, 'val.comps-01', { full: [row('Enterprise value', ...three.map((v) => M(v.ev))), row('Equity value', ...three.map((v) => M(v.equity))), row('Per share', ...three.map((v) => PS(v.price!)))] });
    const s = statsOf([7, 8, 8.5, 9, 25]);
    says(all, 'val.comps-03', { short: [`which is ${n(s.median)} times`, `The average is ${n(s.mean)} times`] });
    says(all, 'val.comps-04', { short: [`enterprise value is ${$(walkUp({ equity: 25 * 62, debt: 500, cash: 90 }).ev)}`] });
    const bid = moveById('takeover-bid').result({ equity: 600, premium: 0.35 }), { before, after } = applyMove({ equity: 600, debt: 200 }, bid);
    says(all, 'val.comps-10', { full: [row('Market cap', M(before.equity), M(after.equity)), row('Enterprise value', M(before.ev), M(after.ev)), row('EV / EBITDA', X(before.ev / 80), X(after.ev / 80))] });
    expect(bid.ev).toBe(bid.equity); // nothing about the business changed, and somebody will pay more for it
  });
  it('past deals: a premium on the shares and what it does to the multiple', () => {
    const c = controlPremium({ equity: 600, claims: { debt: 200 }, premium: 0.3, ebitda: 100 }), d = controlPremium({ equity: 2000, claims: { debt: 1000 }, premium: 0.3, ebitda: 300 });
    says(all, 'val.precedents-02', { full: [row('EV / EBITDA', X(c.before), X(c.after)), `That is ${$(c.paid)} more than the market said`, `the whole business ${pct(c.onEv)} more`] });
    expect(c.savings).toBeLessThan(25); // the $25m a year in the answer covers the premium
    says(all, 'val.precedents-04', { short: [`it was ${$(3000)}, or ${n(d.before)} times`, `goes up by ${pct(d.onEv)}`, `and ${n(d.after)} times`] });
    says(all, 'val.precedents-07', { short: [`That’s ${$(walkUp({ equity: 180, debt: 45, cash: 5 }).ev)}`] });
  });
  it('what drives a multiple', () => {
    const fast = driveMultiple({ growth: 0.05, returns: 0.08, rate: 0.1 }), slow = driveMultiple({ growth: 0.03, returns: 0.2, rate: 0.1 }), flat = driveMultiple({ growth: 0, returns: 0.1, rate: 0.1 });
    says(all, 'val.multiples-04', { short: [`the fast one is worth ${n(fast.evEbit)} times EBIT and the slow one ${n(slow.evEbit)}`], full: [`or ${pct(fast.reinvested)} of profit`, `it is only ${pct(slow.reinvested)}`], follow: [`worth ${n(flat.evEbit)} times EBIT`] });
  });
  it('the right twelve months', () => {
    says(all, 'val.ltm-01', { short: [`${$(twelve({ fiscalYear: 120, thisYear: 70, lastYear: 60 }).value)}. I take`] });
    says(all, 'val.ltm-03', { short: [`${$(calendarize({ yearEnd: 6, first: 100, second: 120 }).value)}. This calendar year`], follow: [`${$(calendarize({ yearEnd: 3, first: 100, second: 120 }).value)}. Three of the twelve months`] });
  });
  it('several methods on one page, and several businesses in one company', () => {
    const f = footballField([{ label: 'Comps', low: 28, high: 36, weight: 2 }, { label: 'Past deals', low: 34, high: 42 }, { label: 'DCF', low: 32, high: 44 }], { against: { value: 30 } });
    says(all, 'val.methods-03', { short: [`All three cover ${ps(f.overlap!.low)} to ${ps(f.overlap!.high)}`], follow: [`midpoints of ${ps(f.rows[0].mid)}, ${ps(f.rows[1].mid)} and ${ps(f.rows[2].mid)} come to ${ps(f.point)}`] });
    expect(f.overlap!.by).toHaveLength(3);
    expect(f.rows.map((r) => r.sits)).toEqual(['inside', 'below', 'below']); // "If it is $30, only the comps say that is fair."
    const p = sumOfParts({ parts: [{ name: 'Pipes', ebitda: 100, multiple: 7 }, { name: 'Software', ebitda: 50, multiple: 16 }], overhead: { cost: 10 } });
    says(all, 'val.methods-08', { short: [`So about ${$(p.ev)}`], full: [row('Total', M(140), X(p.ev / 140), M(p.ev))] });
  });
  it('banks, buildings, software and stores', () => {
    says(all, 'val.sectors-01', { full: [0.08, 0.1, 0.12].map((r) => row(pct(r), X(priceToBook({ returnOnBook: r, growth: 0.03, costOfEquity: 0.1 }).multiple))) });
    const ffo = fundsFromOperations({ netIncome: 8, depreciation: 14, gains: 2, shares: 20, price: 15 }), nav = propertyNav({ properties: [{ name: 'All', noi: 30, capRate: 0.06 }], claims: { debt: 200 }, stack: { basicShares: 20 } }), move = capRateMove({ noi: 6, from: 0.06, to: 0.07 });
    says(all, 'val.sectors-02', { full: [row('FFO', $(ffo.ffo)), `That is ${ps(ffo.perShare)} a share`, row('Net asset value', $(nav.nav)), row('Per share', ps(nav.perShare!))], follow: [`to about ${$(Math.round(move.after))}, so it falls ${pct(-move.change, 0)}`] });
    expect(ffo.multiple).toBeCloseTo(15);
    for (const [growth, margin] of [[0.35, 0.05], [0.4, 0], [0.1, 0.3]]) expect(ruleOf40({ growth, margin })).toMatchObject({ passes: true });
    expect(ruleOf40({ growth: 0.08, margin: 0.1 }).passes).toBe(false);
    const rents = leaseAdjusted({ ev: 450, ebitda: 60, rent: 40, leases: 500 }), both = ownOrRent({ ebitdar: 100, ev: 950, rent: 40, leases: 500 });
    says(all, 'val.sectors-05', { short: [`at ${$(450)} it’s at ${n(rents.plain!)}`], full: [row('Multiple', X(both.owns.adjusted), X(both.rents.adjusted))] });
    expect(both.rents.plain).toBeCloseTo(rents.plain!);
  });
});

it('leaves no number in a question unexplained', () => {
  expect(all.filter((q) => !proved.has(q.id) && PARTS.some((p) => numbers(partOf(q, p)).length)).map((q) => q.id)).toEqual([]);
});
