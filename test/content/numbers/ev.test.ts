/**
 * The arithmetic behind the enterprise value questions. Each test works the figures out from the inputs and checks that the answer says them.
 * `prove` then reads every number in the question and fails on any that is neither an input nor worked out here.
 */
import { describe, expect, it } from 'vitest';
import type { Question } from '~/core/exercise';
import { fmt, millions as $, plain, say } from '~/core/fmt';
import { questions as bridge } from '~/content/questions/ev/bridge';
import { questions as diluted } from '~/content/questions/ev/diluted';
import { questions as moves } from '~/content/questions/ev/moves';
import { questions as pairs } from '~/content/questions/ev/pairs';
import { questions as other } from '~/content/questions/ev/other';
import { applyMove, bridge as walkUp, bridgeBack, LEFT_OUT, moveById, type Claims, type Move } from '~/finance/bridge';
import { atOffer, diluted as dilute, type Stack } from '~/finance/dilution';
import { acrossDebt, applyMultiple } from '~/finance/multiples';
import { leaseAdjusted } from '~/finance/sectors';
import { partOf, says } from '../../helpers/says';

const all: Question[] = [...bridge, ...diluted, ...moves, ...pairs, ...other];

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

describe('ev.bridge', () => {
  it('01: equity value and enterprise value', () => {
    const truck = 100_000, own = 40_000, loan = truck - own, E = 800, D = 300, C = 100;
    prove('ev.bridge-01', [usd(truck), usd(own), $(E), $(D), $(C)], {
      short: [`${$(E)} plus ${$(D)} minus ${$(C)}, so ${$(ev(E, D, C))}`],
      full: [`borrows the other ${usd(loan)}`, `the first ${usd(loan)}`, M(E), M(D), M(-C), M(ev(E, D, C))],
      follow: [`a ${$(4000)} deal`, `${$(1000)} of net debt, its shareholders are getting about ${$(4000 - 1000)}`, `${$(1000)} each`, `${$(700)} of net debt, so its shares are worth ${$(1000 - 700)}`],
    });
  });
  it('02: from a share price to enterprise value', () => {
    const price = 40, shares = 50, D = 600, C = 100, E = price * shares;
    prove('ev.bridge-02', [ps(price), shares, $(D), $(C)], {
      short: [`I get to ${$(ev(E, D, C))}`, `${ps(price)} times ${shares} million diluted shares is ${$(E)}`, `That makes ${$(E + D)}`, `enterprise value is ${$(ev(E, D, C))}`],
      full: [`is ${M(E)}`, `${M(E)} + ${M(D)} - ${M(C)} = ${M(ev(E, D, C))}`],
      points: [`gives ${$(E)}`, `lands on ${$(ev(E, D, C))}`],
      follow: [`${$(80)} of preferred stock and ${$(20)} of noncontrolling interest`, `enterprise value is ${$(ev(E, D, C, 80 + 20))}`],
      options: [$(ev(E, D, C)), $(E + D + C), $(E - D + C), $(E + D)],
    });
  });
  it('03: why cash comes off', () => {
    const truck = 50_000, till = 5_000, ebitda = 100, a = 800, b = 1000, cash = 200;
    prove('ev.bridge-03', [usd(truck), usd(till), $(b), $(cash), $(ebitda), M(0)], {
      short: [`the business itself cost me ${$(b - cash)}`],
      full: [`The truck cost you ${usd(truck - till)}`, M(a), M(b), M(-cash), M(ev(b, 0, cash)), X(ev(a, 0, 0) / ebitda), X(ev(b, 0, cash) / ebitda), `trades at ${n(b / ebitda)} times`],
      points: [`paying ${$(b)}, finding ${$(cash)}, and so paying ${$(b - cash)}`],
      options: [`Pay ${$(b)}, find ${$(cash)} in the bank, and the business cost ${$(b - cash)}`],
    });
    expect(ev(a, 0, 0) / ebitda).toBe(ev(b, 0, cash) / ebitda);
  });
  it('04: adding debt back', () => {
    const business = 1000, D = 400, E = business - D;
    prove('ev.bridge-04', [$(business), M(business), $(D), M(0)], {
      short: [`the shares are worth ${$(E)}`, `start from the ${$(E)}, I add the ${$(D)} back`],
      full: [M(E), M(E + D), `pay the shareholders ${$(E)}`, `another ${$(D)} for the lenders`, `a bargain at ${$(E)}`],
      follow: [`worth ${$(300)} that owes ${$(D)} leaves its lenders ${$(D - 300)} short`],
    });
  });
  it('05: negative enterprise value', () => {
    const E = 80, C = 100, burn = 40;
    prove('ev.bridge-05', [$(E), $(C), $(burn), M(0)], {
      short: [`Enterprise value is minus ${$(-ev(E, 0, C))}`],
      full: [`${$(E)} + ${M(0)} - ${$(C)} = -${$(-ev(E, 0, C))}`, `uses up ${$(burn)} before you can get control and stop it, you paid ${$(E)} for ${$(C - burn)}`],
      options: [`give minus ${$(-ev(E, 0, C))}`],
    });
    expect(ev(E, 0, C)).toBeLessThan(0);
    expect(C - burn).toBeLessThan(E);
  });
  it('06: from a multiple to a share price', () => {
    const ebitda = 150, mult = 8, D = 450, C = 50, shares = 40, net = D - C, V = mult * ebitda, E = V - net, up = (mult + 1) * ebitda, E9 = up - net, at = 24;
    prove('ev.bridge-06', [n(mult), $(ebitda), $(D), $(C), shares], {
      short: [`${ps(E / shares)} a share`, `Eight times ${$(ebitda)} is ${$(V)}`, `leaves ${$(E)} for the shareholders`, `that is ${ps(E / shares)} each`],
      full: [`${X(mult)} times`, M(V), M(-D), M(C), M(E), PS(E / shares), `At ${mult + 1} times, enterprise value is ${M(up)}`, `the extra ${$(ebitda)}`, `They have ${$(E9)}, or ${ps(E9 / shares)} a share`, `went up by ${pct(up / V - 1)} and the share price by ${pct(E9 / E - 1, 0)}`],
      trap: [`gives ${ps(V / shares)}`],
      points: [`${n(mult)} times ${$(ebitda)}, or ${$(V)}`, `get ${$(E)} of equity value`, `to get ${ps(E / shares)}`],
      follow: [`trades at ${ps(at)}`, `the shares are worth ${$(at * shares)}, and with ${$(net)} of net debt enterprise value is ${$(at * shares + net)}, or about ${n((at * shares + net) / ebitda)} times`],
      options: [ps(E / shares), `${M(V)} less ${$(net)} of net debt is ${$(E)}`, ps(V / shares), ps((V + net) / shares), PS((V - D - C) / shares)],
    });
  });
  it('07: book value and market value', () => {
    const paidIn = 100, kept = 400, book = paidIn + kept, profit = 125, pe = 16, cap = profit * pe;
    prove('ev.bridge-07', [$(cap), $(book), $(paidIn), $(kept), $(profit), pe], { ask: [$(book), $(cap)], full: [`is ${$(book)}`, `${$(profit)} * ${pe} = ${M(cap)}`] });
    expect(cap / book).toBe(4); // "four times book value"
  });
  it('08: which lines go in', () => {
    const E = 700, C = 10, revolver = 40, leases = 20, preferred = 50, payables = 60, deferred = 30, claims = revolver + leases + preferred, V = E + claims - C, wrong = V + payables + deferred;
    prove('ev.bridge-08', [$(E), $(C), $(revolver), $(leases), $(preferred), $(payables), $(deferred), $(100)], { full: [`plus ${$(claims)} of claims less ${$(C)} of cash, or ${$(V)}`, `you get ${$(wrong)}, which is ${pct(wrong / V - 1, 0)} too high`], follow: [`a ${$(100)} line with ${$(revolver)} drawn`] });
  });
  it('09: spare cash', () => {
    const E = 1500, D = 300, C = 300, needed = 120, ebitda = 150, spare = C - needed, usual = ev(E, D, C), careful = ev(E, D, spare);
    prove('ev.bridge-09', [$(C), $(needed), M(E), $(D), $(ebitda)], {
      short: [`the other ${$(spare)}`, `${$(careful - usual)} higher`],
      full: [M(E + D), M(-C), M(-spare), M(usual), M(careful), X(usual / ebitda), X(careful / ebitda)],
      points: [`can spare, ${$(spare)}`, `${$(careful - usual)} higher`],
    });
  });
  it('10: debt at market or at face', () => {
    const owed = 500, price = 0.6, E = 50, ebitda = 50, market = E + owed * price, face = E + owed;
    prove('ev.bridge-10', [price * 100, $(owed), $(E), $(ebitda), '101%'], {
      short: [`At market prices enterprise value is ${$(market)}`, `At face value it is ${$(face)}`],
      full: [`${price * 100} cents`, `pay ${ps(100 * price)} today for a bond that promises ${ps(100)}`, $(owed * price), $(owed), $(market), $(face), X(market / ebitda), X(face / ebitda), `trade at ${n(market / ebitda)} times`, `worth ${$(market)}, and it owes ${$(owed)}`],
      trap: [`at ${n(face / ebitda)} times EBITDA`, `it is at ${n(market / ebitda)}`],
      points: [`${$(market)} at market prices against ${$(face)}`],
      follow: [`more than ${$(owed)}`],
    });
  });
  it('11: what a buyer really spends', () => {
    const shares = 35, price = 20, offer = 26, D = 400, C = 100, fees = 30, E = shares * price, paid = shares * offer, V = ev(E, D, C), deal = ev(paid, D, C);
    prove('ev.bridge-11', [shares, ps(price), ps(offer), $(D), $(C), $(fees), M(0)], {
      short: [`enterprise value is ${$(V)} today: ${$(E)} of shares and ${$(D - C)} of net debt`, `offer ${pct(offer / price - 1)} more, so the shares cost ${$(paid)}`, `that is ${$(deal)}`],
      full: [M(E), M(paid), M(D), M(-C), M(V), M(deal), M(fees), M(deal + fees)],
    });
  });
});

/** Net new shares from options, by the treasury stock method. Nothing when the strike is at or above the price. */
const tsm = (count: number, strike: number, price: number): number => (price > strike ? count - (count * strike) / price : 0);

describe('ev.diluted', () => {
  it('01: why diluted', () => {
    const basic = 100, more = 5, price = 30;
    prove('ev.diluted-01', [basic, more, ps(price)], {
      short: [`at ${ps(price)}, so ${$(basic * price)}`, `the equity is really worth ${$((basic + more) * price)}`],
      full: [`holds 1 million shares owns ${pct(1 / (basic + more), 2)}`, `The basic count would tell them ${pct(1 / basic)}`],
      points: [`${basic + more} million shares against ${basic} million`],
    });
  });
  it('02: the treasury stock method', () => {
    const basic = 100, price = 20, count = 10, strike = 12, cash = count * strike, back = cash / price, net = tsm(count, strike, price), second = 25, average = (strike + second) / 2;
    prove('ev.diluted-02', [basic, ps(price), count, `${count}m`, ps(strike), ps(second)], {
      short: [`I get ${basic + net} million`, `pay ${ps(strike)} each, which is ${$(cash)}`, `gets it ${n(back)} million shares`, `${count} million go out, ${n(back)} million come back, and the net is ${n(net)} million`, `is worth ${$((basic + net) * price)}`],
      full: [`worth ${ps(price - strike)} to them, so ${count} million options are worth ${$(count * (price - strike))}`, `giving away ${n(net)} million`, fmt(count, 'shares'), $(cash), fmt(back, 'shares'), fmt(net, 'shares'), fmt(basic, 'shares'), fmt(basic + net, 'shares'), `(1 - ${ps(strike)} / ${ps(price)}) = ${n(net)}m`],
      points: [`pay in ${$(cash)}`, `buys back ${n(back)} million`, `${n(net)} million, so ${basic + net} million diluted`],
      trap: [`${$(cash)} only gets it ${n(back)} million`],
      follow: [`the answer is still ${n(net + tsm(count, second, price))} million`, `The average strike is ${PS(average)}, and using that on all ${count * 2} million options gives ${n(tsm(count * 2, average, price))} million`],
      options: [`${basic + net} million`, `${$(cash)} buys ${n(back)} million back`, `${basic + count} million`, `${basic + back} million`],
    });
    expect((count * (price - strike)) / price).toBeCloseTo(net); // the $80m turned into shares
    expect(tsm(count * 2, average, price)).toBeLessThan(net);
  });
  it('03: today against the average', () => {
    const start = 100, bought = 20, price = 25, average = (start + (start - bought)) / 2, now = start - bought;
    prove('ev.diluted-03', [start, bought, ps(price), 1], {
      short: [`an average of ${average} million, but only ${now} million exist now`],
      full: ['July 1', `${average}m`, M(average * price), `${now}m`, M(now * price), `you are ${$((average - now) * price)} too high`],
    });
  });
  it('04: a convertible bond', () => {
    const face = 200, at = 25, price = 30, low = 20, shares = face / at, others = 100;
    prove('ev.diluted-04', [$(face), ps(at), ps(price), ps(low), others, '$0m', '0m'], {
      short: [`divided by ${ps(at)} is ${shares} million shares, and at ${ps(price)} those are worth ${$(shares * price)}`, `the shares would be worth ${$(shares * low)}`],
      full: [`${shares} million shares are worth`, $(shares * low), $(shares * price), `${shares}m`, `${others + shares} million times ${ps(price)}, or ${M((others + shares) * price)}`, `you get ${M((others + shares) * price + face)}`],
      follow: [`only the extra ${$(shares * price - face)}`, `about ${n((shares * price - face) / price)} million shares`],
      options: [`worth ${$(shares * price)}`],
    });
    expect(shares * low).toBeLessThan(face);
    expect(shares * price).toBeGreaterThan(face);
  });
  it('05: counting at the offer price', () => {
    const basic = 100, price = 20, offer = 30, a = [10, 12] as const, b = [5, 24] as const, before = basic + tsm(...a, price) + tsm(...b, price), after = basic + tsm(...a, offer) + tsm(...b, offer);
    prove('ev.diluted-05', [basic, ps(price), ps(offer), a[0], ps(a[1]), b[0], ps(b[1]), '100m'], {
      short: [`${after} million`, `the ${ps(a[1])} options bring in ${$(a[0] * a[1])}, which buys back ${n((a[0] * a[1]) / offer)} million shares, so they add ${n(tsm(...a, offer))} million`, `They also bring in ${$(b[0] * b[1])} and buy back ${n((b[0] * b[1]) / offer)} million, so they add ${n(tsm(...b, offer))} million`, `or ${$(after * offer)}`, `the old count of ${before} million and you are ${$((after - before) * offer)} short`],
      full: [`${n(tsm(...a, price))}m`, `${n(tsm(...a, offer))}m`, `${n(tsm(...b, price))}m`, `${n(tsm(...b, offer))}m`, `${before}m`, `${after}m`, M(before * price), M(after * offer), `${pct(offer / price - 1)} above the share price`, `bill is ${pct((after * offer) / (before * price) - 1, 0)} higher`, `${ps(offer)} less ${ps(a[1])}, or ${ps(offer - a[1])}`, `cost ${$(a[0] * (offer - a[1]))}`],
      points: [`${n(tsm(...a, offer))} million shares`, `add ${n(tsm(...b, offer))} million`, `${after} million shares, or ${$(after * offer)}`],
      options: [`${after} million`, `${before} million`, `${n(basic + tsm(...a, offer))} million`, `${basic + a[0] + b[0]} million`],
    });
    expect(a[0] * (offer - a[1])).toBeCloseTo(tsm(...a, offer) * offer);
  });
  it('06: options and stock units', () => {
    const count = 2, strike = 30, price = 25, high = 40;
    prove('ev.diluted-06', [count, ps(strike), ps(price), ps(high), '$0'], {
      short: [`${n(count + tsm(count, strike, price))} million, all from the stock units`, `would bring in ${$(count * strike)}, which buys back ${n((count * strike) / high)} million shares`],
      full: [ps(high - strike), fmt(0, 'shares'), fmt(count, 'shares'), fmt(tsm(count, strike, high), 'shares')],
      options: [`${n(count + tsm(count, strike, high))} million`, `${count * 2} million`],
    });
    expect(tsm(count, strike, high)).toBe(0.5); // "half a million"
  });
});

describe('ev.moves', () => {
  /** A company on one day: what the bridge says it is worth. */
  type Day = { E: number; D: number; C: number };
  const at = ({ E, D, C }: Day): number => ev(E, D, C), tax = 0.25;
  /** Every line of the bridge on two days, as the tables write them. */
  const table = (...days: Day[]): string[] => days.flatMap((d) => [M(d.E), M(d.D), M(-d.C), M(at(d))]);
  it('01: borrows and keeps the cash', () => {
    const a: Day = { E: 800, D: 200, C: 100 }, more = 100, b: Day = { ...a, D: a.D + more, C: a.C + more }, loan = 0.08, bank = 0.04, cost = more * (loan - bank);
    prove('ev.moves-01', [$(more), '$100', pct(loan), pct(bank)], { full: [...table(a, b), `loses ${$(cost)} a year before tax, or ${$(cost * (1 - tax))} after`] });
    expect(at(b)).toBe(at(a));
  });
  it('02: sells stock and keeps the cash', () => {
    const shares = 40, price = 20, raise = 100, a: Day = { E: shares * price, D: 200, C: 100 }, b: Day = { ...a, E: a.E + raise, C: a.C + raise }, sold = raise / price, low = 16, cheap = raise / low;
    prove('ev.moves-02', [$(raise), shares, `${shares}m`, ps(price), PS(price), ps(low)], {
      full: [`sells ${n(sold)} million new shares`, `${shares + sold}m`, ...table(a, b)],
      follow: [`sell ${n(cheap, 2)} million shares`, `still ${$(b.E)}, now over ${n(shares + cheap, 2)} million shares, so about ${ps(b.E / (shares + cheap))} each`, `${shares} million of ${shares + sold} million shares, or ${pct(shares / (shares + sold), 0)}`, `the same ${$((b.E * shares) / (shares + sold))}`],
    });
    expect(at(b)).toBe(at(a));
    expect(b.E / (shares + sold)).toBe(price);
  });
  it('03: pays a dividend', () => {
    const shares = 50, price = 20, paid = 100, a: Day = { E: shares * price, D: 250, C: 150 }, b: Day = { ...a, E: a.E - paid, C: a.C - paid }, each = paid / shares;
    prove('ev.moves-03', [shares, $(paid), '100', '10', '20'], {
      short: [`falls by about ${ps(each)}`, `over ${shares} million shares is ${ps(each)} each`],
      full: [PS(price), PS(b.E / shares), ...table(a, b), `had ${usd(100 * price)} of stock`, `${usd((100 * b.E) / shares)} of stock and ${usd(100 * each)} of dividends`],
      points: [`by about ${ps(each)}`],
    });
    expect(at(b)).toBe(at(a));
  });
  it('04: borrows to buy back stock', () => {
    const shares = 50, price = 20, loan = 200, rate = 0.06, before = { E: shares * price, net: 200, ni: 80 }, left = shares - loan / price, after = { E: before.E - loan, net: before.net + loan, ni: before.ni - loan * rate * (1 - tax) };
    const eps = [before.ni / shares, after.ni / left];
    prove('ev.moves-04', [$(loan), shares, `${shares}m`, ps(price), PS(price), pct(rate), pct(tax), $(before.ni)], {
      short: [`so ${$(before.E)}`, `${$(loan)} buys ${n(loan / price)} million of them`, `leaves ${left} million shares and ${$(after.E)}, which is still ${ps(after.E / left)} each`],
      full: [M(before.E), M(after.E), M(before.net), M(after.net), M(before.E + before.net), M(after.E + after.net), `${left}m`, $(after.ni), PS(eps[0]), PS(eps[1]), X(price / eps[0]), X(price / eps[1]), `Interest is ${$(loan * rate)} a year, or ${$(loan * rate * (1 - tax))} after tax`, `go up by ${pct(eps[1] / eps[0] - 1, 0)}`],
      points: [`to ${$(after.E)}`, `${left} million shares worth ${$(after.E)}`],
      options: [`${$(after.E)} over ${left} million shares is still ${ps(price)}`],
    });
    expect(after.E + after.net).toBe(before.E + before.net);
    expect(after.E / left).toBe(price);
    expect((shares - left) / shares).toBe(0.2); // "a fifth fewer shares"
  });
  it('05: spends cash on a factory', () => {
    const cost = 200, r = 0.1, good = 26 / r, bad = 15 / r, up = (v: number): string => `+${$(v)}`;
    prove('ev.moves-05', [$(cost), pct(r), $(26), $(15), $(1000), $(100)], {
      short: [`worth ${$(good)}, equity value goes up by the extra ${$(good - cost)} and enterprise value by the full ${$(good)}`],
      full: [up(cost), up(good - cost), up(good), `-${$(cost - bad)}`, up(bad), `worth ${$(26)} divided by ${pct(r)}, or ${$(good)}`, `it is worth ${$(bad)}, and ${$(cost - bad)} has been wasted`],
      follow: [`from ${n(1000 / 100)} to ${n((1000 + cost) / 100)} times`],
    });
  });
  it('06: the shares go up by a tenth', () => {
    const E = 600, net = 400, up = 0.1, gain = E * up, V = E + net, business = 1000, more = business * up, cash = 200;
    prove('ev.moves-06', [pct(up), $(E), $(net), $(800), $(cash)], {
      short: [`enterprise value is ${$(V)}`, `which is ${$(gain)}`, `up by ${$(gain)}, to ${$(V + gain)}. That is ${pct(gain / V)}`],
      full: [`worth ${$(business)}`, `which is ${$(more)}`, ...[0, 400, 800].flatMap((d) => [M(business - d), M(business - d + more), pct(more / (business - d), 0)]), `mean a business worth ${$(E - cash)}`, `is ${$(gain)}, and that is ${pct(gain / (E - cash))} of ${$(E - cash)}`],
      points: [`here ${$(gain)}`, `${pct(gain / V)} here`],
    });
    expect(more / (business - 800)).toBe(0.5); // and down by half when the business loses a tenth
  });
  it('07: buys a competitor', () => {
    const E = 2000, net = 500, price = 500, over = 50, worth = price - over, sellers = price / (E + price), V = E + net + worth;
    prove('ev.moves-07', [$(price), $(over), M(E), M(net)], {
      full: [M(E + net), M(net + price), M(E + net + price), M(E + price), `only worth ${$(worth)}`, `is then ${M(V)}`, `is ${M(V - net - price)} with debt, or ${M(V - net)} with stock`, `hold ${pct(sellers)} of the combined company`, `are down ${$(E - (1 - sellers) * (V - net))}`],
      follow: [`savings worth ${$(120)}. Its shareholders come out ${$(120 - over)} ahead`, `falls ${pct(0.05)}`, `On ${$(E)} of equity, ${pct(0.05)} is ${$(E * 0.05)}`],
    });
    expect(E - (V - net - price)).toBe(over); // with debt the buyer's own shareholders lose all of it
  });
  it('08: writes down goodwill', () => {
    const cut = 300, goodwill = 500, book = 1200, cap = 2000, net = 400;
    prove('ev.moves-08', [$(cut), $(800), $(goodwill), M(book), M(cap), $(net)], {
      full: [`put the goodwill at ${$(goodwill - cut)}`, M(goodwill - cut), M(book - cut), M(cap + net)],
      options: [`falls by ${$(cut * (1 - tax))}, which is the write-down after tax`],
    });
  });
  it('09: one that moves each', () => prove('ev.moves-09', [$(50), $(80), $(30)], {}));
  it('10: why debt matters after all', () => {
    const D = 400, r = 0.06, saved = D * r * tax;
    prove('ev.moves-10', [$(D), pct(r), pct(tax)], {
      short: [`saves ${$(saved)} a year`, `worth about ${$(saved / r)} today`],
      full: [`is ${$(D * r)} of interest a year`, `saves ${$(saved)} of tax`, `it is worth ${$(saved / r)}`],
      points: [`${$(saved)} a year on ${$(D)}`],
    });
    expect(saved / r).toBeCloseTo(D * tax); // "debt times the tax rate"
  });
  it('11: sells a division', () => {
    const got = 300, had = 250, bill = 30, a: Day = { E: 900, D: 200, C: 100 }, b: Day = { E: a.E + got - had, D: a.D, C: a.C + got }, ebitda = 125, part = 25;
    prove('ev.moves-11', [$(got), $(had), $(bill), $(ebitda), $(part)], {
      short: [`goes up by ${$(got - had)} and enterprise value goes down by ${$(at(a) - at(b))}`, `the ${$(got - had)} difference`, `only ${$(got - bill)} is left, and the shareholders gain ${$(got - bill - had)}`],
      full: [...table(a, b), `traded at ${n(at(a) / ebitda)} times`, `had it at ${n(had / part)} times`, `makes ${$(ebitda - part)} and is worth ${$(at(b))}, which is ${n(at(b) / (ebitda - part))} times`],
      points: [`falls by ${$(had)}, what`, `rises by ${$(got - had)}, the`, `cash is up by ${$(got)}`],
      trap: [`by the whole ${$(got)}. The company has ${$(got)} more cash`],
      follow: [`pays the ${$(got)} out`, `falls by ${$(got)}, because`, `pay ${$(got)} for something the market has at ${$(had)}`],
      options: [`rises by ${$(got - had)} and enterprise value falls by ${$(had)}`, `A ${$(had)} piece left the business, and ${$(got)} of cash came in`, `rises by ${$(got)} and enterprise value holds`, `falls by ${$(got)}`, `Both rise by ${$(got - had)}`],
    });
    expect(at(a) - at(b)).toBe(had);
  });
});

describe('ev.pairs', () => {
  const tax = 0.25;
  /** Net income from EBITDA down. */
  const ni = (ebitda: number, da: number, interest = 0): number => (ebitda - da - interest) * (1 - tax);
  it('01: matched and mixed', () => {
    const V = 800, ebitda = 100, D = 600;
    prove('ev.pairs-01', ['$2,000', '$1,500', $(ebitda), $(V), $(D)], { full: [row('Equity value', $(V), $(V - D)), row('EV / EBITDA', X(V / ebitda), X(V / ebitda)), row('Equity value / EBITDA', X(V / ebitda), X((V - D) / ebitda))] });
    expect((V - D) / V).toBe(0.25); // "a quarter as much"
  });
  it('02: which has the higher P/E', () => {
    const V = 1000, ebit = 100, D = 400, r = 0.06, a = ni(ebit, 0), b = ni(ebit, 0, D * r), pe = [V / a, (V - D) / b], cost = r * (1 - tax), turn = 1 / cost, high = 30, both = high * a;
    prove('ev.pairs-02', [$(ebit), $(V), M(V), $(D), pct(r), pct(tax), M(0), n(high, 0)], {
      short: [`net income is ${$(a)}, so the P/E is ${n(pe[0])} times`, `Net income is ${$(b)} and the shares are worth ${$(V - D)}, which is ${n(pe[1])} times`, `costs ${pct(cost)} after tax, so that happens above about ${n(turn, 0)} times`],
      full: [M(-D * r), M(-ebit * tax), M(-(ebit - D * r) * tax), M(a), M(b), X(pe[0]), X(pe[1]), `${$(a - b)} a year off`, `${$(D)} for ${$(a - b)} a year is ${n(D / (a - b))} times`, `slice at ${n(turn)} times out of a company at ${n(pe[0])} times`, `to about ${n((V + tax * D - D) / b)} times`],
      follow: [`so ${M(both)} with no debt`, `divide by ${$(b)}, and the shares are at ${n((both - D) / b)} times`, `at ${n(turn)} times, was below the ${high}`],
    });
    expect(pe[1]).toBeLessThan(pe[0]);
    expect((both - D) / b).toBeGreaterThan(high);
    // It turns around exactly at one over the after-tax cost of the debt.
    for (const p of [turn - 0.5, turn + 0.5]) expect(Math.sign((p * a - D) / b - p)).toBe(Math.sign(p - turn));
    // EBIT falls by half: one loses half its net income, the other about two thirds.
    expect(ni(50, 0) / a).toBe(0.5);
    expect(1 - ni(50, 0, D * r) / b).toBeCloseTo(2 / 3, 1);
  });
  it('03: EBIT or EBITDA', () => {
    const V = 800, ebitda = 100, da = [5, 60];
    prove('ev.pairs-03', ['$1,000', $(ebitda), n(V / ebitda, 0), ...da.map((d) => $(d))], {
      short: [`it is at ${n(V / (ebitda - da[0]))} times EBIT`, `it is at ${n(V / (ebitda - da[1]), 0)} times`],
      full: [...da.flatMap((d) => [M(-d), M(ebitda - d), X(V / (ebitda - d))]), M(V), X(V / ebitda)],
    });
  });
  it('04: one business, reported three ways', () => {
    const V = 900, ebitda = 100, D = 250, r = 0.08, ways = [{ da: 20, D: 0 }, { da: 40, D: 0 }, { da: 20, D }];
    const line = (name: string, f: (w: { da: number; D: number }) => string): string => row(name, ...ways.map(f)), nis = ways.map((w) => ni(ebitda, w.da, w.D * r)), pes = ways.map((w, i) => (V - w.D) / nis[i]);
    prove('ev.pairs-04', [$(V), $(D), pct(r), pct(tax), $(70), $(100)], {
      short: [`show ${n(pes[0], 0)} times earnings or ${n(pes[1], 0)}`],
      full: [line('EBITDA', () => M(ebitda)), line('Depreciation', (w) => M(-w.da)), line('Interest', (w) => M(-w.D * r || 0)), line('Tax at 25%', (w) => M(-(ebitda - w.da - w.D * r) * tax)), line('Net income', (w) => M(ni(ebitda, w.da, w.D * r))), line('Equity value', (w) => M(V - w.D)), line('EV / EBITDA', () => X(V / ebitda)), line('P/E', (w) => X((V - w.D) / ni(ebitda, w.da, w.D * r)))],
    });
  });
  it('05: a multiple of revenue', () => {
    const m = 2, keep = [0.4, 0.1], sales = 200_000, high = 5, later = 0.3, g = 0.3, years = 3, grown = (1 + g) ** years;
    prove('ev.pairs-05', [m, '40', '10', pct(later), pct(g), $(100), pct(0.1), '5'], {
      short: [`it is at ${n(m / keep[0], 0)} times EBITDA`, `it is at ${n(m / keep[1], 0)} times`],
      full: [usd(sales), usd(sales * m), `keeps ${usd(sales * keep[0])} of it`, `keeps ${usd(sales * keep[1])}`, `that is ${n(high / later)} times`, `Sales are ${n(grown)} times as large, and today’s price is about ${n(high / (grown * later))} times`],
      follow: [`Usually ${$(100 * 0.1)}, the fee, because the other ${$(100 * 0.9)} goes`],
    });
  });
  it('06: the two free cash flows', () => {
    const ebit = 90, da = 30, capex = 30, nwc = 7.5, V = 900, D = 250, r = 0.08, u = ebit * (1 - tax) + da - capex - nwc, l = u - D * r * (1 - tax);
    prove('ev.pairs-06', [$(V), $(D), pct(r), pct(tax)], {
      short: [`makes ${$(u)} before interest and ${$(l)} after it`, `its ${$(V)} of enterprise value`, `its ${$(V - D)} of equity`],
      full: [$(ebit), `(${$(ebit * tax)})`, $(da), `(${$(capex)})`, `(${$(nwc)})`, row('Unlevered free cash flow', $(u)), `(${$(D * r * (1 - tax))})`, row('Levered free cash flow', $(l)), `pays ${$(D * r)} of interest and saves ${$(D * r * tax)} of tax`],
      follow: [`${$(l)} on ${$(V - D)} is ${pct(l / (V - D))}`],
    });
  });
  it('07: from 9 times EBITDA to a P/E', () => {
    const m = 9, ebitda = 100, V = m * ebitda, da = ebitda / 5, a = ni(ebitda, da), cash = 90, b = { V: 500, D: 300, r: 0.08, da: 10 }, low = ni(ebitda, b.da, b.D * b.r);
    prove('ev.pairs-07', [m, $(ebitda), pct(tax), '0.8', '0.75', $(cash)], {
      short: [`worth ${$(V)}`, `there is ${$(ebitda - da)} left`, `takes ${$((ebitda - da) * tax)}, so net income is ${$(a)}`, `${$(V)} over ${$(a)} is ${n(V / a, 0)} times`],
      full: [row('EBITDA', $(ebitda), X(V / ebitda)), X(V / (ebitda - da), 2), X(V / a), `9 / (0.8 * 0.75) = ${n(m / (0.8 * 0.75), 0)}`],
      trap: [`Stopping at ${n(V / (ebitda - da), 2)} times`],
      follow: [`Equity value is ${$(V + cash)}, so ${n((V + cash) / a)} times`, `Say EBITDA is ${$(ebitda)}, enterprise value is ${$(b.V)}, and ${$(b.D)} of that is debt at ${pct(b.r)}`, `After ${$(b.da)} of depreciation, ${$(b.D * b.r)} of interest and ${pct(tax)} tax, net income is ${$(low)}`, `worth ${$(b.V - b.D)}, so the P/E is about ${n((b.V - b.D) / low, 0)} and EV/EBITDA is ${b.V / ebitda}`],
      options: [`${n(V / (ebitda - da), 2)} times`, `${n(V / (ebitda * (1 - tax)), 0)} times`],
    });
  });
});

describe('ev.other', () => {
  it('01: a subsidiary with other owners', () => {
    const own = 100, sub = 50, share = 0.8, m = 8, mine = own * m + sub * m * share, others = sub * m * (1 - share), V = mine + others, all100 = own + sub;
    prove('ev.other-01', [pct(share), pct(1 - share), $(own), $(sub), m, $(30)], {
      full: [row('Its own business', M(own * m)), row('Its 80% of the subsidiary', M(sub * m * share)), row('Market cap', M(mine)), row('The other owners’ 20%', M(others)), row('Enterprise value', M(V)), `Reported EBITDA is ${$(all100)}`, `${M(V)} over ${$(all100)} is ${X(V / all100)}`, `Without the ${$(others)} you would get ${X(mine / all100)}`],
      follow: [`${pct(1 - share)} of it is worth ${$(others)}`, `leaves ${$(all100 - sub * (1 - share))}, and ${M(mine)} over ${$(all100 - sub * (1 - share))} is ${n(mine / (all100 - sub * (1 - share)), 0)} times`],
    });
  });
  it('02: a stake in someone else’s business', () => {
    const cap = 950, theirs = 500, share = 0.3, stake = theirs * share, ebitda = 100, V = cap - stake;
    prove('ev.other-02', [$(cap), pct(share), $(ebitda), $(60), '80%', '20%', '50%'], {
      short: [`the stake is worth ${$(stake)}`, `worth ${$(V)}`, `that is ${n(V / ebitda)} times`, `it would look like ${n(cap / ebitda)}`],
      full: [`worth ${$(theirs)}, so ${pct(share)} of it is ${$(stake)}`, row('Less the 30% stake', M(-stake)), row('Enterprise value', M(V)), row('EV / EBITDA', X(V / ebitda))],
      follow: [`The ${$(stake)}, because`],
    });
  });
  it('03: a pension plan that is short', () => {
    const owed = 2000, pot = 1600, short = owed - pot, tax = 0.25, add = short * (1 - tax), V = 2000, ebitda = 250;
    prove('ev.other-03', [$(short), pct(tax), $(V), $(ebitda), M(owed), '30', '401', $(100)], {
      short: [`the real cost is ${$(add)}`, `that was ${n(V / ebitda, 0)} times, and now it is ${n((V + add) / ebitda)}`],
      full: [`Here the pot holds ${M(pot)}`, `is ${M(owed)}`, row('Less tax saved, at 25%', M(-short * tax)), row('What to add', M(add))],
      follow: [`the extra ${$(100)} costs shareholders about ${$(100 * (1 - tax))}`],
    });
  });
  it('04: one retailer under two sets of rules', () => {
    const before = 150, rent = 50, leases = 300, claims = 800, us = before - rent;
    prove('ev.other-04', [$(before), $(rent), $(leases), $(claims), '2019'], {
      short: [`show ${n(claims / us, 0)} times under one and ${n((claims + leases) / before)} under the other`],
      full: [row('EBITDA', M(us), M(before)), row('Enterprise value', M(claims), M(claims + leases)), row('EV / EBITDA', X(claims / us), X((claims + leases) / before)), `with the leases left out, gives ${X(claims / before)}`, `with the leases added, gives ${X((claims + leases) / us)}`],
      points: [`such as ${n(claims / us)} against ${n((claims + leases) / before)} times`],
    });
  });
  it('05: bills from before the sale', () => {
    const price = 60, bills = [2, 3], off = bills[0] + bills[1];
    prove('ev.other-05', [$(price), ...bills.map((b) => $(b)), '$300'], { short: [`give our client ${$(price - off)}`], full: [`${$(off)} of these is ${pct(off / price, 0)} of the price`], points: [`${$(price)} less ${$(off)} leaves ${$(price - off)}`] });
  });
});

/**
 * A second opinion. The answers above were worked out by hand; here the app's own engine gets the same event and the same company,
 * and has to land on the words and the tables of the answer. Nothing in this block is worked out by the test itself.
 */
describe('what moves each value, against the engine', () => {
  const run = (event: string, inputs: Record<string, number>): Move => moveById(event).result(inputs);
  /** The two values, the way an answer says them. */
  const goes = (x: number): string => (x > 0 ? `goes up by ${$(x)}` : x < 0 ? `goes down by ${$(-x)}` : 'stays the same');
  /** The lines of a before and after table, from the company on the day and the event. */
  const days = (co: Claims & { equity: number }, m: Move, shares?: number) => {
    const { before, after, price } = applyMove(co, m, shares), line = (id: string, b = before): number => b.steps.find((s) => s.id === id)?.amount ?? 0;
    return { before, after, price, equity: [M(before.equity), M(after.equity)], ev: [M(before.ev), M(after.ev)], debt: [M(line('debt')), M(line('debt', after))], cash: [M(-line('cash')), M(-line('cash', after))] };
  };
  it('01: borrowing and keeping the cash moves neither', () => {
    const m = run('borrow-hold', { amount: 100 }), t = days({ equity: 800, debt: 200, cash: 100 }, m), back = run('repay-debt', { amount: 100 });
    expect([m.ev, m.equity, back.ev, back.equity]).toEqual([0, 0, 0, 0]);
    says(all, 'ev.moves-01', { short: ['Neither one changes'], full: [row('Equity value', ...t.equity), row('Plus debt', ...t.debt), row('Less cash', ...t.cash), row('Enterprise value', ...t.ev)], follow: ['so nothing changes', `Debt and cash each fall by ${$(-back.items.debt!)}`] });
    expect(back.items).toEqual({ debt: -100, cash: -100 });
  });
  it('02: new shares move equity value alone', () => {
    const m = run('issue-hold', { amount: 100 }), t = days({ equity: 800, debt: 200, cash: 100 }, m, 40);
    says(all, 'ev.moves-02', { short: [`Equity value ${goes(m.equity)} and enterprise value ${goes(m.ev)}`, 'the share price holds too'], full: [row('Share price', PS(t.price!.before), PS(t.price!.after)), row('Equity value', ...t.equity), row('Plus debt', ...t.debt), row('Less cash', ...t.cash), row('Enterprise value', ...t.ev)] });
    expect([m.price.way, m.issued]).toEqual(['same', 100]);
  });
  it('03: a dividend moves equity value and the share price, from cash or from a loan', () => {
    const m = run('dividend-cash', { amount: 100 }), t = days({ equity: 1000, debt: 250, cash: 150 }, m, 50), recap = run('borrow-dividend', { amount: 100 });
    says(all, 'ev.moves-03', {
      short: [`Equity value falls by ${$(-m.equity)}, enterprise value ${goes(m.ev)}, and the share price falls by about ${ps(t.price!.before - t.price!.after)}`],
      full: [row('Share price', PS(t.price!.before), PS(t.price!.after)), row('Equity value, 50 million shares', ...t.equity), row('Plus debt', ...t.debt), row('Less cash', ...t.cash), row('Enterprise value', ...t.ev)],
      follow: [`Equity value still falls by ${$(-recap.equity)}`, `Debt is up by ${$(recap.items.debt!)}, so enterprise value is the same again`],
    });
    expect([m.price.way, recap.price.way, recap.ev]).toEqual(['down', 'down', 0]);
  });
  it('04: a buyback with borrowed money moves equity value and leaves the price', () => {
    const m = run('borrow-buyback', { amount: 200 }), t = days({ equity: 1000, debt: 200 }, m, 50);
    says(all, 'ev.moves-04', { short: [`Equity value falls by ${$(-m.equity)}, enterprise value ${goes(m.ev)}, and in theory so does the share price`], full: [row('Equity value', ...t.equity), row('Plus net debt', ...t.debt), row('Enterprise value', ...t.ev), row('Share price', PS(t.price!.before), PS(t.price!.after))] });
    expect([m.price.way, m.issued]).toEqual(['same', -200]);
  });
  it('05: a factory moves enterprise value by what it is worth, and equity value by the difference', () => {
    const fair = run('factory-cash', { amount: 200 }), good = run('project-npv', { amount: 200, gain: 60 }), bad = run('overpay', { worth: 150, extra: 50 }), loan = run('borrow-factory', { amount: 200 }), plus = (x: number): string => `${x < 0 ? '-' : '+'}${$(Math.abs(x))}`;
    says(all, 'ev.moves-05', {
      short: [`Enterprise value ${goes(fair.ev)}, and equity value ${goes(fair.equity)} if the factory is worth what it cost`, `equity value goes up by the extra ${$(good.equity)} and enterprise value by the full ${$(good.ev)}`],
      full: [row(`${$(200)}, what it cost`, 'No change', plus(fair.ev)), row($(good.ev), plus(good.equity), plus(good.ev)), row($(bad.ev), plus(bad.equity), plus(bad.ev))],
      follow: [`Debt goes up by ${$(loan.items.debt!)} where cash would have gone down. Enterprise value is up by ${$(loan.ev)}, and equity value holds`],
    });
    expect([fair.equity, loan.equity]).toEqual([0, 0]);
  });
  it('06: a jump in the shares moves both by the same dollars', () => {
    const m = run('beats-earnings', { equity: 600, jump: 0.1 }), t = days({ equity: 600, debt: 400 }, m);
    says(all, 'ev.moves-06', { short: [`which is ${$(m.equity)}`, `enterprise value also goes up by ${$(m.ev)}, to ${$(t.after.ev)}. That is ${pct(m.ev / t.before.ev)}`] });
    expect(m.ev).toBe(m.equity);
    // The same good news about one business, paid for in three ways. The engine's event for it is a cost cut that investors pay for.
    const news = run('cuts-costs', { saved: 10, multiple: 10 }), three = [0, 400, 800].map((debt) => days({ equity: 1000 - debt, debt }, news));
    says(all, 'ev.moves-06', { full: [`which is ${$(news.ev)}`, row('Equity value before', ...three.map((d) => d.equity[0])), row('Equity value after', ...three.map((d) => d.equity[1])), row('The shares gain', ...three.map((d) => pct(d.after.equity / d.before.equity - 1, 0)))] });
  });
  it('07: a purchase moves enterprise value the same way, however it is paid for', () => {
    const co = { equity: 2000, debt: 500 }, debt = days(co, run('buy-debt', { amount: 500 })), stock = days(co, run('buy-stock', { amount: 500 })), over = run('overpay', { worth: 450, extra: 50 });
    says(all, 'ev.moves-07', {
      short: [`Enterprise value ${goes(run('buy-debt', { amount: 500 }).ev)} either way`, `so equity value ${goes(run('buy-debt', { amount: 500 }).equity)}. With stock`, `so equity value ${goes(run('buy-stock', { amount: 500 }).equity)}`],
      full: [row('Equity value', M(co.equity), M(debt.after.equity), M(stock.after.equity)), row('Enterprise value', M(debt.before.ev), M(debt.after.ev), M(stock.after.ev)), `Enterprise value is then ${M(debt.before.ev + over.ev)}, so equity value is ${M(co.equity + over.equity)} with debt`],
    });
    expect([over.ev, over.equity]).toEqual([450, -50]);
    says(all, 'ev.moves-07', { follow: [`Its shareholders come out ${$(run('synergies', { worth: 450, premium: 50 / 450, savings: 120 }).equity)} ahead`] });
  });
  it('08: a goodwill write-down moves neither', () => {
    const m = run('goodwill', { amount: 300 });
    expect([m.ev, m.equity, m.items, m.price.way]).toEqual([0, 0, {}, 'same']);
    says(all, 'ev.moves-08', { short: ['The write-down itself does nothing to it'] });
  });
  it('09: every row of the table of examples', () => {
    const way = (x: number): string => (x > 0 ? 'Up' : x < 0 ? 'Down' : 'Same'), of = (event: string, inputs: Record<string, number>): string[] => { const m = run(event, inputs); return [way(m.equity), way(m.ev)]; }, fifty = { amount: 50 };
    const paid = run('collect-receivables', { amount: 30 });
    says(all, 'ev.moves-09', {
      full: [row('Borrows and keeps the cash', ...of('borrow-hold', fifty)), row('Sells stock and keeps the cash', ...of('issue-hold', fifty)), row('Pays a dividend', ...of('dividend-cash', fifty)), row('Buys a machine at a fair price', ...of('factory-cash', fifty)), row('Sells a warehouse at a fair price', ...of('sell-division', fifty)), row('Wins a contract nobody expected', ...of('beats-earnings', { equity: 1000, jump: 0.05 }))],
      follow: [`Enterprise value ${goes(paid.ev)} and equity value ${goes(paid.equity)}`],
    });
    expect([run('buyback-cash', fifty).ev, Math.sign(run('buyback-cash', fifty).equity)]).toEqual([0, -1]); // "or buying it back works that way too"
  });
  it('11: a division sold above its value', () => {
    const m = run('sell-division-above', { worth: 250, extra: 50 }), t = days({ equity: 900, debt: 200, cash: 100 }, m), paid = run('dividend-cash', { amount: 300 });
    says(all, 'ev.moves-11', {
      short: [`Equity value ${goes(m.equity)} and enterprise value ${goes(m.ev)}`],
      full: [row('Equity value', ...t.equity), row('Plus debt', ...t.debt), row('Less cash', ...t.cash), row('Enterprise value', ...t.ev)],
      follow: [`Equity value falls by ${$(-paid.equity)}`, 'Enterprise value stays at its new, lower number'],
    });
    expect(paid.ev).toBe(0);
  });
});

describe('the bridge, share counts and multiples, against the engine', () => {
  const up = (equity: number, claims: Claims): number => walkUp({ equity, ...claims }).ev, near = (a: number, b: number): void => expect(a).toBeCloseTo(b, 6);
  it('the bridge questions', () => {
    says(all, 'ev.bridge-01', { short: [`so ${$(up(800, { debt: 300, cash: 100 }))}`], full: [row('Enterprise value', M(up(800, { debt: 300, cash: 100 })))] });
    says(all, 'ev.bridge-02', { short: [`enterprise value is ${$(up(2000, { debt: 600, cash: 100 }))}`], follow: [`enterprise value is ${$(up(2000, { debt: 600, cash: 100, preferred: 80, nci: 20 }))}`] });
    says(all, 'ev.bridge-03', { full: [row('Enterprise value', M(up(800, {})), M(up(1000, { cash: 200 })))] });
    says(all, 'ev.bridge-04', { full: [row('Enterprise value', M(up(1000, {})), M(up(600, { debt: 400 })))] });
    says(all, 'ev.bridge-05', { full: [`= -${$(-up(80, { cash: 100 }))}`] });
    says(all, 'ev.bridge-08', { full: [`or ${$(up(700, { debt: 40, financeLeases: 20, preferred: 50, cash: 10 }))}`] });
    says(all, 'ev.bridge-09', { full: [row('Enterprise value', M(up(1500, { debt: 300, cash: 300 })), M(up(1500, { debt: 300, cash: 180 })))] });
    says(all, 'ev.bridge-10', { full: [row('Enterprise value', M(up(50, { debt: 300 })), M(up(50, { debt: 500 })))] });
    says(all, 'ev.bridge-11', { full: [row('Enterprise value', M(up(700, { debt: 400, cash: 100 })), M(up(910, { debt: 400, cash: 100 })))] });
    // The two lines that stay out in question 8 are on the engine's own list of things that do not belong.
    expect(['Accounts payable', 'Deferred revenue', 'Inventory', 'Operating leases'].filter((x) => !LEFT_OUT.some((l) => l.name === x))).toEqual([]);
  });
  it('06: from a multiple down to a share', () => {
    const { low, high } = applyMultiple('ebitda', 150, { low: 8, high: 9 }, { claims: { debt: 450, cash: 50 }, stack: { basicShares: 40 } });
    says(all, 'ev.bridge-06', { full: [row('8.0x times $150m of EBITDA', M(low.ev)), row('Equity value', M(low.equity)), row('Per share, over 40 million shares', PS(low.price!)), `They have ${$(high.equity)}, or ${ps(high.price!)} a share`, `by ${pct(high.multiple / low.multiple - 1)} and the share price by ${pct(high.price! / low.price! - 1, 0)}`] });
  });
  it('other owners, stakes, pensions, leases and old bills', () => {
    says(all, 'ev.other-01', { full: [row('Enterprise value', M(up(1120, { nci: 80 })))] });
    says(all, 'ev.other-02', { full: [row('Enterprise value', M(up(950, { investments: 150 })))] });
    near((2000 + (up(0, { pension: 300 }) - up(0, {}))) / 250, 9.2);
    const gap = moveById('pension-gap').result({ amount: 100 });
    expect([gap.ev, gap.equity, gap.price.way]).toEqual([0, -100, 'down']); // before the tax it saves, as the event says itself
    says(all, 'ev.other-03', { short: ['now it is 9.2'], follow: ['Equity value falls and enterprise value stays the same'] });
    const l = leaseAdjusted({ ev: 800, ebitda: 100, rent: 50, leases: 300 });
    says(all, 'ev.other-04', { full: [row('EBITDA', M(100), M(l.ebitdar)), row('Enterprise value', M(800), M(l.adjustedEv)), row('EV / EBITDA', X(l.plain!), X(l.multiple))] });
    says(all, 'ev.other-05', { points: [`leaves ${$(bridgeBack(60, { owed: 5 }).equity)}`] });
  });
  it('share counts at a price', () => {
    const a: Stack = { basicShares: 100, options: [{ count: 10, strike: 12 }] }, two: Stack = { basicShares: 100, options: [{ count: 10, strike: 12 }, { count: 10, strike: 25 }] }, bond: Stack = { basicShares: 100, convertibles: [{ principal: 200, conversionPrice: 25 }] }, staff: Stack = { basicShares: 100, options: [{ count: 2, strike: 30 }], rsus: 2 };
    says(all, 'ev.diluted-01', { short: [$(dilute({ basicShares: 100, rsus: 5 }, 30).equityValue)] });
    says(all, 'ev.diluted-02', { short: [`I get ${n(dilute(a, 20).shares)} million diluted shares`, `the equity is worth ${$(dilute(a, 20).equityValue)}`] });
    near(dilute(two, 20).shares, dilute(a, 20).shares); // "the answer is still 4 million"
    const at20 = dilute(bond, 20), at30 = dilute(bond, 30);
    says(all, 'ev.diluted-04', { full: [row('Counts in debt', M(at20.convertibleDebt), M(at30.convertibleDebt)), row('New shares', `${n(at20.shares - 100)}m`, `${n(at30.shares - 100)}m`), `or ${M(at30.equityValue)}`] });
    near(up(at30.equityValue, { debt: at30.convertibleDebt }), 3240);
    const offer = atOffer({ basicShares: 100, options: [{ count: 10, strike: 12 }, { count: 5, strike: 24 }] }, 20, 0.5);
    says(all, 'ev.diluted-05', { short: [`${n(offer.at.shares)} million. I have to redo`, `or ${$(offer.at.equityValue)}`, `the old count of ${n(offer.before.shares)} million`], full: [row('Equity value', M(offer.before.equityValue), M(offer.at.equityValue)), `is ${pct(offer.at.equityValue / offer.before.equityValue - 1, 0)} higher`] });
    expect([25, 40].map((p) => dilute(staff, p).shares - 100)).toEqual([2, 2.5]);
    says(all, 'ev.diluted-06', { full: [row('Shares added at $25, for 2 million', '0.0m', '2.0m'), row('Shares added at $40, for 2 million', '0.5m', '2.0m')] });
  });
  it('one business with more debt, and what each multiple makes of it', () => {
    const x = (v: number | null): string => X(v!), one = acrossDebt({ ebitda: 100, da: 0, ev: 800, interestRate: 0.06 }, [0, 600]).rows, pe = acrossDebt({ ebitda: 100, da: 0, ev: 1000, interestRate: 0.06 }, [0, 400]).rows, rich = acrossDebt({ ebitda: 100, da: 0, ev: 2250, interestRate: 0.06 }, [0, 400]).rows;
    says(all, 'ev.pairs-01', { full: [row('EV / EBITDA', ...one.map((r) => X(r.evEbitda))), row('Equity value / EBITDA', ...one.map((r) => X(r.mixed)))] });
    says(all, 'ev.pairs-02', { short: [`net income is ${$(pe[0].netIncome)}, so the P/E is ${n(pe[0].pe!)} times`, `Net income is ${$(pe[1].netIncome)}`], full: [row('P/E', ...pe.map((r) => x(r.pe)))], follow: [`the shares are at ${n(rich[1].pe!)} times`] });
    expect([pe[1].pe! < pe[0].pe!, rich[1].pe! > rich[0].pe!]).toEqual([true, true]); // it turns around above 1 / (6% x 75%), or 22.2 times
    near(acrossDebt({ ebitda: 100, da: 0, ev: 75 / 0.045, interestRate: 0.06 }, [0, 400]).rows[1].pe!, 1 / 0.045);
    const [plainly, owing] = acrossDebt({ ebitda: 100, da: 20, ev: 900, interestRate: 0.08 }, [0, 250]).rows, faster = acrossDebt({ ebitda: 100, da: 40, ev: 900, interestRate: 0.08 }, [0, 1]).rows[0];
    says(all, 'ev.pairs-04', { full: [row('EV / EBITDA', ...[plainly, faster, owing].map((r) => X(r.evEbitda))), row('P/E', ...[plainly, faster, owing].map((r) => x(r.pe)))] });
  });
});

it('leaves no number in a question unexplained', () => {
  expect(all.filter((q) => !proved.has(q.id) && PARTS.some((p) => numbers(partOf(q, p)).length)).map((q) => q.id)).toEqual([]);
});
