/** The money, worked out by hand and compared with the engine, and what has to be true of every buyer. */
import { describe, expect, it } from 'vitest';
import { Rng } from '~/core/rng';
import { engine } from '~/deals/engine';
import { begin } from '~/deals/engine/base';
import { bestOf, playOut } from '~/deals/engine/judge';
import { bidFrom, discount, priceWith, snagCost, takeOff, worthOfBid } from '~/deals/engine/market';
import type { Spec, Suit } from '~/deals/engine/model';
import { advisers, feeRate, pegs, wireOf } from '~/deals/engine/money';
import { fundSums } from '~/deals/engine/stages/buyers';
import { demand } from '~/deals/engine/stages/close';
import type { Move } from '~/deals/types';
import { byId, MANDATES, through } from './play';

const specs = MANDATES as readonly Spec[];
const picks = (x: Record<string, string | string[]>): Move[] => Object.entries(x).map(([scene, p]) => ({ scene, picks: Array.isArray(p) ? p : [p] }));
/** Plays with these judgments. Everything else is done sensibly. */
const play = (id: string, x: Record<string, string | string[]>) => playOut(byId(id) as Spec, new Map(picks(x).map((m) => [m.scene, m])));

describe('four whole deals by hand', () => {
  it('Cantu Fasteners, sold to the bearing company', () => {
    // EBITDA in the books 7.9, with the pay of the family 8.5, less the rent 8.3. The multiple is 9.7 and the business was worth 77 on 7.9.
    const s = begin(byId('bolts') as Spec, true);
    expect([s.base.books, s.base.multiple, s.base.debt, s.base.cash]).toEqual([7.9, 9.7, 13.7, 2.7]);
    const { s: end } = play('bolts', { 'call.addbacks': 'pay', 'papers.snag': 'early', 'buyers.list': ['b1', 'b2'], 'bids.invite': ['b1', 'b2'], 'meet.found': 'hold', 'meet.asked': 'quiet', 'final.push': 'take', 'final.pick': 'b2', 'close.terms': '45', 'close.pegs': 'year', 'close.guard': 'escrow', 'close.retrade': 'hold' });
    // Both limits and floors move by (8.3 - 7.9) * 9.7 = 3.88, and the racks take 0.4 off once. Floor: 76 + 3.88 - 0.4 = 79.48. Limit: 90 + 3.88 - 0.4 = 93.48.
    // Each thinks there are two others, so it goes two thirds of the way: 79.48 + 14 * 2 / 3 = 88.81. Its letter says 88.8.
    expect(end.over).toBe('sold'); expect(end.chosen!.id).toBe('b2'); expect(end.bid!.headline).toBeCloseTo(88.8, 9);
    // The peg is the average of twelve months. Working capital is 14.8 in a usual month, and 15.4 on the day.
    const w = wireOf(end), get = (label: string): number => w.lines.find((l) => l.label === label)!.amount;
    expect(end.peg).toBeCloseTo(14.8, 9); expect(end.base.onTheDay).toBeCloseTo(15.4, 9);
    // The fee for a company worth 77: between 3.9% at 20 and 2.0% at 100 on a logarithmic scale, 3.9 - 1.9 * ln(3.85) / ln(5) = 2.31%. That is 2.0 on 88.8 (2.3% * 88.8 = 2.04).
    expect(feeRate(77)).toBeCloseTo(0.023, 9); expect(get('Our fee')).toBeCloseTo(-2, 9);
    // Lawyers: 0.5 + 0.4% of 77 = 0.8. Escrow: a tenth of 88.8.
    expect(get('Lawyers and accountants')).toBeCloseTo(-0.8, 9); expect(get('Held in escrow')).toBeCloseTo(-8.9, 9);
    // 88.8 - 13.7 + 2.7 + 0.6 - 2.0 - 0.8 = 75.6. On the day, 8.9 less.
    expect(w.toOwner).toBeCloseTo(75.6, 9); expect(w.onTheDay).toBeCloseTo(66.7, 9);
  });
  it('Zielinski Air Supply, with a part paid later that never comes', () => {
    const s = begin(byId('boat') as Spec, true), kestrel = s.suits.find((x) => x.name === 'Kestrel Lane Capital')!;
    expect([s.base.books, s.base.multiple, kestrel.floor, kestrel.limit]).toEqual([9.3, 8.9, 90, 107]);
    // A fifth is paid after a year at odds of one half. At 12% a year, a dollar of headline is worth 0.8 + 0.2 * 0.5 / 1.12 = 0.8893.
    expect(discount(1)).toBeCloseTo(1 / 1.12, 12);
    const bid = bidFrom(kestrel, 100, true);
    // 100 / 0.8893 = 112.4 in the letter: 22.5 later and 89.9 on the day. Counted: 89.9 + 22.5 * 0.5 / 1.12 = 99.9.
    expect([bid.headline, bid.later, bid.cash]).toEqual([112.4, 22.5, 89.9]); expect(bid.worth).toBeCloseTo(99.945, 3); expect(worthOfBid(bid, kestrel.form)).toBeCloseTo(bid.worth, 12);
    const { s: end } = play('boat', { 'papers.snag': 'early', 'final.pick': 'b1', 'close.pegs': 'year' }), w = wireOf(end);
    // Only what is on the page: the parts add up to what the owner gets, and what waits comes back.
    expect(w.lines.reduce((t, l) => t + l.amount, 0)).toBeCloseTo(w.toOwner, 6);
    expect(w.toOwner - w.onTheDay).toBeCloseTo(-w.lines.find((l) => l.label === 'Held in escrow')!.amount, 6);
  });
  it('Underhill Software, a third of it later and most of the rest in shares', () => {
    const { s } = bestOf(byId('gifts') as Spec), b = s.bid!, w = wireOf(s), at = (label: string): number => w.lines.find((l) => l.label === label)?.amount ?? NaN;
    // The letter: $107.7m, of which a third, 36, in two years and four tenths, 43, in shares. 107.7 - 36 - 43 = 28.7 in cash.
    expect([s.chosen!.name, b.headline, b.later, b.shares, b.cash]).toEqual(['Dunmere Ministry Software', 107.7, 36, 43, 28.7]);
    // Counted today, with a goal at odds of 62%: 28.7 + 43 * 0.9 + 36 * 0.62 / 1.12^2 = 28.7 + 38.7 + 17.79 = 85.19.
    expect(worthOfBid(b, s.chosen!.form)).toBeCloseTo(85.19, 1);
    // For the shares: 107.7 - 14.8 debt + 2.1 cash + 0.5 working capital = 95.5. Our fee is 2.6%, 2.8. A tenth of what is paid at the closing waits: 107.7 - 36 = 71.7, so 7.2.
    // On the day: 95.5 - 36 - 43 - 2.8 - 0.7 - 7.2 = 5.8. In the end the escrow comes back, the goal is met, and the shares lose 15%, 6.5: 95.5 - 2.8 - 0.7 - 6.5 = 85.5.
    expect([at('Debt repaid'), at('Working capital above the peg'), at('Our fee'), at('Held in escrow'), at('What the shares lost')]).toEqual([-14.8, 0.5, -2.8, -7.2, -6.5]);
    expect(w.onTheDay).toBeCloseTo(5.8, 6); expect(w.toOwner).toBeCloseTo(85.5, 6);
    // The same letter with the goal it came with, at odds of 40%. It is missed, and 36 never comes.
    const missed = wireOf({ ...s, chosen: { ...s.chosen!, form: { kind: 'later', part: 1 / 3, odds: 0.4, years: 2, goal: 'EBITDA is above $9m', shares: 0.4 } } });
    expect(missed.toOwner).toBeCloseTo(49.5, 6);
  });
  it('Westmere Home Fragrance, whose owner counts 20% a year', () => {
    const { s } = bestOf(byId('candles') as Spec), w = wireOf(s), at = (like: RegExp): number => w.lines.find((l) => like.test(l.label))?.amount ?? NaN;
    expect([s.chosen!.name, s.bid!.headline, s.day, s.guard]).toEqual(['Cavanaugh Outdoor Furniture', 189.8, 231, 'insurance']);
    // The fee for a company worth 171: between 1.8% at 150 and 1.5% at 300 on a logarithmic scale, 1.8 - 0.3 * ln(1.139) / ln(2) = 1.74%, so 1.7%. The fund pays 78% of that, 1.3%.
    expect(feeRate(s.base.worth.ev)).toBeCloseTo(0.017, 9);
    // 189.8 - 35.3 debt + 9.5 cash + 3.1 working capital = 167.1. Our fee is 1.3%, 2.5. Lawyers 1.2, and 0.4 for accountants of our own. The policy is 0.3% and 0.1: 0.7.
    expect([at(/^Debt/), at(/^Working/), at(/^Our fee/), at(/^Lawyers/), at(/^Insurance/)]).toEqual([-35.3, 3.1, -2.5, -1.6, -0.7]);
    // The buyer claims 1.9. The first part comes out of the money held back, half a percent of 189.8, so all 0.9 of that is gone.
    expect([at(/^Held in escrow/), at(/^Escrow paid back/)]).toEqual([-0.9, 0]);
    // 167.1 - 2.5 - 1.6 - 0.7 - 0.9 = 161.4. A year at 20% makes 1.2, and 231 days make 1.2^0.633 = 1.1223, so waiting took 161.4 * (1 - 1 / 1.1223) = 17.6.
    expect(at(/^What 231 days cost/)).toBeCloseTo(-17.6, 6); expect(w.toOwner).toBeCloseTo(143.8, 6);
    // The same money in escrow for a year and a half would cost 19 * (1 - 1 / 1.2^1.5) = 4.5, before anybody claims anything.
    const waits = wireOf({ ...s, guard: 'escrow', luck: { ...s.luck, claim: 0 } });
    expect(waits.lines.find((l) => /^What the escrow cost/.test(l.label))!.amount).toBeCloseTo(-4.5, 6);
  });
});

describe('one rule at a time', () => {
  const start = (id: string) => { const s = begin(byId(id) as Spec, true); s.kept = []; s.shown = s.base.books; return s; };
  it('word getting out lowers every price by what the mandate says', () => {
    for (const id of ['bolts', 'studio', 'name']) { const s = start(id), x = s.suits[1], before = priceWith(s, x, s.base.ebitda, 2); s.leaked = true; expect(priceWith(s, x, s.base.ebitda, 2) / before).toBeCloseTo(1 - s.spec.leakCost, 3); }
  });
  it('shares count for nine tenths, and a promise for its odds and its wait', () => {
    expect(worthOfBid({ cash: 50, later: 0, shares: 50 }, { kind: 'shares', part: 0.5 })).toBeCloseTo(95, 9);
    expect(worthOfBid({ cash: 60, later: 40, shares: 0 }, { kind: 'later', part: 0.4, odds: 0.5, years: 2, goal: '' })).toBeCloseTo(60 + 20 / 1.2544, 9);
  });
  it('what happens once comes off once, and what comes back every year is multiplied', () => {
    expect(snagCost(start('boat'))).toBe(1.4);
    // $1.1m a year at 7.9x.
    expect(snagCost(start('studio'))).toBe(8.7);
  });
  it('a surprise two days before signing costs what it is and a quarter more, and the buyer asks for more than that', () => {
    const s = start('boat'); s.notes.hidden = 1; s.chosen = s.suits[0]; s.bid = { worth: 100, headline: 100, cash: 100, later: 0, shares: 0 }; s.alone = 30;
    // True: 1.4 * 1.25 = 1.75. Asked: that, 60% of 1.4 for the fright, and 2% of 100 because nobody else is in the room.
    const d = demand(s); expect(d.just).toBeCloseTo(1.8, 6); expect(d.ask).toBeCloseTo(4.6, 1);
    s.notes.hidden = 0; expect(demand(s).just).toBe(0); expect(demand(s).ask).toBe(2);
  });
});

describe('buyers', () => {
  const rng = new Rng(77), any = (spec: Spec): { s: ReturnType<typeof begin>; x: Suit } => { const s = begin(spec, true); s.kept = s.base.extras.filter(() => rng.chance(0.5)).map((e) => e.id); s.shown = s.base.books + 1; s.doubt = rng.float(0, 0.1); s.day = rng.int(0, 300); return { s, x: rng.pick(s.suits.filter((y) => y.limit > 0)) }; };
  it('never pay less because there is one more of them', () => {
    for (let i = 0; i < 2000; i++) { const { s, x } = any(rng.pick(specs)), e = rng.float(s.base.books, s.base.books * 1.4); let was = -1; for (let n = 0; n < 7; n++) { const p = priceWith(s, x, e, n); expect(p).toBeGreaterThanOrEqual(was); was = p; } }
  });
  it('never pay more than their limit, or more for less EBITDA', () => {
    for (let i = 0; i < 1000; i++) { const { s, x } = any(rng.pick(specs)), e = s.base.ebitda, shift = 0.3 * s.base.multiple; expect(priceWith(s, x, e, 50)).toBeLessThanOrEqual(x.limit * (s.spec.market?.(s.day) ?? 1) + 1e-9); expect(priceWith(s, x, e + 0.3, 2)).toBeGreaterThan(priceWith(s, x, e, 2)); expect(shift).toBeGreaterThan(0); }
  });
  it('write letters whose parts add up', () => {
    for (let i = 0; i < 2000; i++) { const { x } = any(rng.pick(specs)), b = bidFrom(x, rng.float(20, 400), rng.chance(0.5)); expect(b.cash + b.later + b.shares).toBeCloseTo(b.headline, 6); expect(b.cash).toBeGreaterThan(0); expect(b.worth).toBeLessThanOrEqual(b.headline + 1e-9); }
  });
  it('more calls without gossip never bring less', () => {
    // The same deal with nobody talking and everybody of the same kind: one more letter can only help.
    const spec = byId('bolts') as Spec, quiet: Spec = { ...spec, id: 'bolts-quiet', luck: { ...spec.luck, leak: 2, drops: null } }, order = ['b2', 'b5', 'b6', 'b4', 'b3'];
    let was = 0;
    for (let n = 2; n <= order.length; n++) { const s = begin(quiet, true); for (const x of s.suits) if (order.slice(0, n).includes(x.id)) x.state = 'visiting'; const top = Math.max(...s.suits.filter((x) => x.state === 'visiting').map((x) => priceWith(s, x, 8.3, n - 1))); expect(top).toBeGreaterThanOrEqual(was); was = top; }
  });
});

describe('the money at the end', () => {
  it('charges less for each dollar as deals get larger', () => {
    // Between 150 and 300 the line falls from 1.8% to 1.5%: at 212, the middle on a logarithmic scale, 1.65%.
    expect([20, 100, 150, 212, 300, 400].map(feeRate)).toEqual([0.039, 0.02, 0.018, 0.017, 0.015, 0.015]);
    // The rate is rounded to a tenth of a percent, and one such step near 1.6% is a sixteenth of the fee. Apart from that a larger deal never pays less.
    for (let x = 20; x < 400; x += 5) { expect(feeRate(x + 5)).toBeLessThanOrEqual(feeRate(x)); expect((x + 5) * feeRate(x + 5)).toBeGreaterThan(x * feeRate(x) * (1 - 1 / 16)); }
    expect(advisers(100)).toBe(0.9);
  });
  it('takes money off once, and never more than there is', () => {
    const s = begin(byId('bolts') as Spec, true); s.bid = { worth: 80, headline: 80, cash: 80, later: 0, shares: 0 };
    takeOff(s, 3.2); expect([s.bid.headline, s.bid.cash, s.off]).toEqual([76.8, 76.8, 3.2]);
  });
  it('knows three pegs, and the low month is the lowest', () => {
    for (const spec of specs) { const s = begin(spec, true), p = pegs(s.base); expect(s.base.months).toHaveLength(12); expect(p.lowest).toBeLessThanOrEqual(Math.min(p.year, p.quarter)); }
  });
  it('sources equal uses in the fund’s sum', () => {
    for (const spec of specs) { const f = fundSums(begin(spec, true))!; expect(f.puts + f.borrows).toBeCloseTo(f.pays + f.fees, 6); expect(f.sells - f.owes - f.costs).toBeCloseTo(f.gets, 6); expect(f.puts * 1.2 ** 5).toBeCloseTo(f.gets, 0); }
  });
  it('lets a fund pay on day 40 what the chart of day 19 says, whatever was put into the book', () => {
    for (const spec of specs) for (const keep of ['right', 'all', 'none']) {
      const { extras } = begin(spec, true).base, picks = extras.filter((x) => keep === 'all' || (keep === 'right' && x.accepted)).map((x) => x.id);
      let bar = NaN, pays = NaN, book = NaN;
      through(spec, 3, { 'call.addbacks': picks }, (scene, s) => {
        if (scene.id === 'pitch.number') { const chart = scene.papers[0].blocks[0]; if (chart.type === 'chart' && chart.chart.kind === 'football') bar = chart.chart.rows.find((r) => r.label === 'What a fund could pay')?.high ?? NaN; }
        if (scene.id === 'buyers.fund') { book = s.shown; pays = fundSums(s)!.pays; if (scene.ask.kind === 'task' && 'prompt' in scene.ask.task) expect(scene.ask.task.prompt).toContain(`EBITDA is $${book}m`); }
      });
      // The chart is drawn in whole millions, and in steps of five above 200. The question adds up numbers with one decimal.
      expect([spec.id, keep, Math.abs(bar - pays) < (pays > 200 ? 2.7 : 0.7)]).toEqual([spec.id, keep, true]);
    }
  });
  it('gives the buyer’s money to somebody, all of it', () => {
    for (const spec of specs) {
      const { s } = bestOf(spec), w = wireOf(s), get = (re: RegExp): number => w.lines.filter((l) => re.test(l.label)).reduce((t, l) => t + l.amount, 0), adjustment = get(/^Working capital/);
      // What the buyer brings: the price, the cash it takes over and the working capital above the peg. Where it goes: lenders, advisers, escrow, the owner.
      expect(s.bid!.headline + s.base.cash + adjustment, spec.id).toBeCloseTo(-get(/^(Debt|Our fee|Lawyers|Insurance|Held|Part that waits)/) + w.onTheDay + s.bid!.shares, 6);
    }
  });
});

describe('no choice is always right', () => {
  it('for every judgment that all mandates share, each option is matched or beaten somewhere', () => {
    const right = new Map<string, Set<string>>();
    for (const spec of specs) for (const j of engine.play(spec, bestOf(spec).moves).past) if (j.scene.ask.kind === 'choose' && ['papers.snag', 'meet.found', 'close.terms', 'close.pegs', 'close.guard'].includes(j.scene.id)) { const at = right.get(j.scene.id) ?? new Set<string>(); at.add(j.move.picks!.join(' ')); right.set(j.scene.id, at); }
    for (const [id, kinds] of right) expect(kinds.size, `${id}: always ${[...kinds].join()}`).toBeGreaterThan(1);
  });
});
