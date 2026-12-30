/** Who gets what when there is not enough: the restructuring questions of this app, sums by hand, and what always has to hold. */
import { describe, expect, it } from 'vitest';
import type { Rng } from '~/core/rng';
import { CLAIM_KINDS, planOf, recoveryCurve, sevenOrEleven, shareOut, waterfall, type Claim, type ClaimKind } from '~/finance/credit/waterfall';
import { badly } from '../deals/helpers';
import { complaint, many, near, wrong } from './helpers';

const three: Claim[] = [{ id: 'loan', kind: 'secured', owed: 200 }, { id: 'bonds', kind: 'senior', owed: 150 }, { id: 'juniors', kind: 'subordinated', owed: 50 }];
const paid = (claims: readonly Claim[], value: number): number[] => waterfall(claims, value).rows.map((r) => Math.round(r.paid * 1e6) / 1e6);

describe('one line, from the top', () => {
  // mkts.rx-01: 300 pays the loan its 200, the bonds 100 of 150, and nobody else.
  it('stops where the money runs out', () => {
    const w = waterfall(three, 300);
    expect(paid(three, 300)).toEqual([200, 100, 0, 0]); near(w.rows[1].recovery, 2 / 3); expect(w.fulcrum).toBe('bonds');
    expect(w.say).toBe('The value runs out at senior bonds, who get 66.7% of what they are owed. If the company comes through this, they are the ones who end up owning most of it.');
  });
  // At 380 the juniors get 30 of 50. At 250 the bonds get 50. At 450 everybody is whole and 50 is left.
  it.each([[380, [200, 150, 30, 0], 'juniors'], [250, [200, 50, 0, 0], 'bonds'], [450, [200, 150, 50, 50], null], [150, [150, 0, 0, 0], 'loan'], [0, [0, 0, 0, 0], null], [350, [200, 150, 0, 0], null]])('at a value of %d', (value, want, fulcrum) => { expect(paid(three, value)).toEqual(want); expect(waterfall(three, value).fulcrum).toBe(fulcrum); });
  // Costs of 20 first: the bonds get 80 of 150, or 53 cents.
  it('pays the costs of the case first', () => { const w = waterfall([{ id: 'costs', kind: 'admin', owed: 20 }, ...three], 300); near(w.rows[2].paid, 80); near(w.rows[2].recovery, 0.5333, 1e-4); });
  // mkts.rx-05: a new loan of 40 on 300 leaves 260, so the old lender’s 250 is whole and 10 is left. Without it 120 is left for 250, or 48 cents.
  it('puts a new loan ahead', () => { const old: Claim = { id: 'old', kind: 'secured', owed: 250 }, bonds: Claim = { id: 'bonds', kind: 'unsecured', owed: 100 }; expect(paid([{ id: 'new', kind: 'dip', owed: 40 }, old, bonds], 300)).toEqual([40, 250, 10, 0]); near(waterfall([old, bonds], 120).rows[0].recovery, 0.48); });
});

describe('assets that do not cover the loan', () => {
  // mkts.rx-01, the follow-up: assets of 150 behind a loan of 200. The other 50 shares 150 with 150 of bonds: 75 cents. The loan ends with 187.5 and the bonds with 112.5.
  it('leave the rest of the loan with the unsecured', () => { const w = waterfall([{ ...three[0], collateral: 150 }, three[1], three[2]], 300); expect(w.rows.map((r) => r.paid)).toEqual([187.5, 112.5, 0, 0]); near(w.rows[0].recovery, 0.9375); expect(w.rows[0].why).toBe('Its assets cover $150m. The other $50m stands with the unsecured creditors, and in all it gets $187.5m, or 93.8%.'); });
  // Assets of 60 behind 100, 40 of trade claims, and 100 in all: 60 first, then 40 left for 40 + 40, so 50 cents. The lender gets 80.
  it('work without bonds in the list', () => expect(paid([{ id: 'loan', kind: 'secured', owed: 100, collateral: 60 }, { id: 'trade', kind: 'unsecured', owed: 40 }], 100)).toEqual([80, 20, 0]));
  it('stand ahead of the junior ones when there is nobody else', () => expect(paid([{ id: 'loan', kind: 'secured', owed: 100, collateral: 60 }, { id: 'juniors', kind: 'subordinated', owed: 40 }], 110)).toEqual([100, 10, 0]));
});

describe('claims that rank alike', () => {
  // 60 for 90 of bonds and 30 of trade claims: half of each.
  it('share in proportion', () => { const w = waterfall([{ id: 'bonds', kind: 'senior', owed: 90, rank: 1 }, { id: 'trade', kind: 'unsecured', owed: 30, rank: 1 }, { id: 'preferred', kind: 'preferred', owed: 20, rank: 2 }], 60); expect(w.rows.map((r) => r.paid)).toEqual([45, 15, 0, 0]); expect(w.fulcrum).toBe('bonds'); });
});

const someClaims = (rng: Rng): Claim[] => (Object.keys(CLAIM_KINDS) as ClaimKind[]).filter(() => rng.chance(0.65)).map((kind, i) => ({ id: kind, kind, owed: rng.step(0, 200, 10), ...(rng.chance(0.2) ? { rank: Math.max(0, i - 1) } : {}), ...((kind === 'secured' || kind === 'secondLien') && rng.chance(0.4) ? { collateral: rng.step(0, 200, 10) } : {}) }));
describe('what always holds', () => {
  it('everything handed out adds up, nobody gets more than they are owed, and nobody is paid before the one above is whole', () => {
    expect(many('waterfall', 500, (rng) => {
      const claims = someClaims(rng), value = rng.step(0, 900, 10), w = waterfall(claims, value), out: string[] = [], plain = claims.every((c) => c.collateral === undefined);
      if (Math.abs(w.rows.reduce((a, r) => a + r.paid, 0) - value) > 1e-9) out.push('does not add up');
      if (w.rows.some((r) => r.kind !== 'common' && r.paid > r.owed + 1e-9)) out.push('paid too much');
      const rank = claims.map((c, i) => c.rank ?? i);
      if (plain) claims.forEach((_, i) => claims.forEach((__, j) => { if (rank[i] < rank[j] && w.rows[j].paid > 1e-9 && w.rows[i].paid < w.rows[i].owed - 1e-9) out.push(`${claims[j].id} is paid before ${claims[i].id} is whole`); }));
      if (w.common > 1e-9 && w.rows.some((r) => r.kind !== 'common' && r.paid < r.owed - 1e-9)) out.push('shareholders are paid before creditors are whole');
      const more = shareOut(claims, value + 10); if (claims.some((c) => more[c.id] < w.rows.find((r) => r.id === c.id)!.paid - 1e-9)) out.push('somebody loses when there is more to share');
      return [...out.map((s) => `${s}: ${JSON.stringify(claims)} at ${value}`), ...wrong(w, JSON.stringify(claims))];
    })).toEqual([]);
  });
});

describe('as the value changes', () => {
  it('shows where each claim starts and where it is whole', () => {
    const c = recoveryCurve(three, 500, 11);
    expect(c.turns.map((t) => [t.id, t.from, t.whole])).toEqual([['loan', 0, 200], ['bonds', 200, 350], ['juniors', 350, 400], ['common', 400, 400]]);
    expect(c.series[1].paid).toEqual([0, 0, 0, 0, 0, 50, 100, 150, 150, 150, 150]);
    expect(wrong(c)).toEqual([]);
  });
});

describe('a plan', () => {
  // mkts.rx-02: 300 of value, a loan of 200 that becomes a new loan, and bonds of 250 that take shares worth 100: 40 cents and the whole company.
  const claims: Claim[] = [{ id: 'loan', kind: 'secured', owed: 200 }, { id: 'bonds', kind: 'senior', owed: 250 }];
  it('gives the shares to the claim where the value runs out', () => { const p = planOf({ value: 300, claims, newDebt: 200 }); near(p.equity, 100); expect(p.owner).toBe('bonds'); near(p.rows[1].share, 1); near(p.rows[1].recovery, 0.4); near(p.rows[0].debt, 200); });
  // Only 150 of new debt: the loan takes 150 of it and 50 of the 150 of stock, a third. The bonds have two thirds.
  it('gives the lenders stock when the new debt falls short', () => { const p = planOf({ value: 300, claims, newDebt: 150 }); near(p.rows[0].share, 1 / 3); near(p.rows[1].share, 2 / 3); near(p.rows[0].total, 200); });
  // 10% for managers and 5% for the old shareholders: the bonds keep 85% of 100.
  it('sets some aside for managers and for a vote', () => { const p = planOf({ value: 300, claims, newDebt: 200, management: 0.1, gift: { to: 'common', share: 0.05 } }); near(p.rows[1].share, 0.85); near(p.rows[1].recovery, 0.34); near(p.rows.find((r) => r.id === 'common')!.stock, 5); near(p.rows.reduce((a, r) => a + r.share, 0), 1); near(p.rows.reduce((a, r) => a + r.total, 0), 300); });
  it('hands out exactly what the company is worth', () => {
    expect(many('plans', 200, (rng) => { const c = someClaims(rng), value = rng.step(50, 900, 10), newDebt = rng.step(0, 0.7, 0.1) * value, p = planOf({ value, claims: c, newDebt, cash: rng.step(0, 0.2, 0.1) * value, management: rng.step(0, 0.1, 0.05) }); return [...(Math.abs(p.rows.reduce((a, r) => a + r.total, 0) - value) < 1e-6 ? [] : ['does not add up']), ...wrong(p, JSON.stringify(c))]; })).toEqual([]);
  });
});

describe('keep it running or sell the pieces', () => {
  // mkts.rx-03: alive it is worth 300, in pieces 120. Secured lenders are owed 200: whole in one, 60 cents in the other.
  it('compares the two for every class', () => {
    const t = sevenOrEleven({ claims: three, pieces: [{ name: 'Equipment', book: 200, brings: 0.4 }, { name: 'Inventory', book: 100, brings: 0.4 }], costs: 0, running: 300 });
    near(t.gross, 120); near(t.pieces.rows[0].recovery, 0.6); near(t.running.rows[0].recovery, 1); expect(t.rows.map((r) => r.better)).toEqual(['running', 'running', 'same', 'same']);
    // 5% of 120 is 6. The longer case costs 30.
    const u = sevenOrEleven({ claims: three, pieces: [{ name: 'Equipment', book: 300, brings: 0.4 }], running: 300, caseCosts: 30 }); near(u.pieces.value, 114); near(u.running.value, 270); expect(wrong([t, u])).toEqual([]);
  });
});

describe('words and nonsense', () => {
  it('describes every kind of claim', () => expect(Object.values(CLAIM_KINDS).flatMap((k) => badly(k.what))).toEqual([]));
  it('stops with a sentence', () => { complaint(() => waterfall(three, -1)); complaint(() => waterfall([{ id: 'a', kind: 'secured', owed: -5 }], 10)); complaint(() => waterfall([three[0], three[0]], 10)); complaint(() => planOf({ value: 100, claims: three, newDebt: 150 })); complaint(() => shareOut(three, NaN)); });
});
