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
    expect(w.say).toBe('The value runs out at the senior bonds: 66.7% of that claim gets paid. If the company comes through this, the claims ahead are usually paid with cash and new debt, and whoever holds this one ends up with most of the shares.');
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

describe('the place in the line', () => {
  const first: Claim = { id: 'first', kind: 'secured', owed: 100 }, second: Claim = { id: 'second', kind: 'secondLien', owed: 100 }, junior: Claim = { id: 'junior', kind: 'subordinated', owed: 100 };
  // The first 100 goes to the first lien and the next 50 to the second, whatever the first lien’s number is.
  it.each([0, 1, 7, -3])('puts a claim without a rank right behind the one before it, which has rank %d', (rank) => { expect(paid([{ ...first, rank }, second], 100)).toEqual([100, 0, 0]); expect(paid([{ ...first, rank }, second], 150)).toEqual([100, 50, 0]); });
  it('and still ahead of the next number', () => expect(paid([{ ...first, rank: 1 }, second, { ...junior, rank: 2 }], 250)).toEqual([100, 100, 50, 0]));
  it('and puts the first one ahead of everybody when it has none', () => expect(paid([first, { ...second, rank: -5 }], 150)).toEqual([100, 50, 0]));
  // Ranks of 10 and 20, and a junior claim without one: it is behind 20.
  it('counts only the order of the numbers', () => { expect(paid([{ ...first, rank: 10 }, { ...second, rank: 20 }, junior], 250)).toEqual([100, 100, 50, 0]); expect(paid([{ ...junior, rank: 9 }, { ...second, rank: 0.2 }, { ...first, rank: 0.1 }], 150)).toEqual([0, 50, 100, 0]); });
  // 100 on assets of 50, a second lien of 100 and junior bonds of 100, worth 150 in all: 50 for the assets, 100 for the second lien, and nothing for the rest of the first.
  it('keeps the rest of a loan behind a second lien, however close the numbers are', () => { for (const [a, b, c] of [[1, 2, 3], [1, 1.5, 1.9], [0, 0.001, 0.002]]) expect(paid([{ ...first, collateral: 50, rank: a }, { ...second, rank: b }, { ...junior, rank: c }], 150)).toEqual([50, 100, 0, 0]); });
  // Assets of 50 first. The other 50 of the loan shares 100 with the bonds at rank 2, two thirds each, and the trade claims behind them get nothing.
  it('puts the rest of a loan with the first unsecured claim in line, whatever the order of the list', () => {
    const loan: Claim = { ...first, collateral: 50, rank: 1 }, bonds: Claim = { id: 'bonds', kind: 'senior', owed: 100, rank: 2 }, trade: Claim = { id: 'trade', kind: 'unsecured', owed: 100, rank: 3 };
    expect(paid([loan, bonds, trade], 150)).toEqual([83.333333, 66.666667, 0, 0]); expect(paid([trade, bonds, loan], 150)).toEqual([0, 66.666667, 83.333333, 0]);
  });
  // Two buildings worth 80 each, a loan of 100 on each, and 60 of trade claims. At 200 the buildings pay 80 and 80, and 40 is left for 20 + 20 + 60. At 100 the two lenders share.
  it('lets two lenders with different assets stand in the same place', () => {
    const one: Claim = { id: 'a', kind: 'secured', owed: 100, collateral: 80, rank: 1 }, two: Claim[] = [one, { ...one, id: 'b' }, { id: 'trade', kind: 'unsecured', owed: 60, rank: 2 }];
    expect(paid(two, 200)).toEqual([88, 88, 24, 0]); expect(paid(two, 100)).toEqual([50, 50, 0, 0]);
    // One on a building of 80 and one on a building of 40: 60 is shared 2 to 1.
    expect(paid([one, { ...one, id: 'b', collateral: 40 }], 60)).toEqual([40, 20, 0]);
  });
});

describe('where the value runs out', () => {
  const land: Claim[] = [{ id: 'land', name: 'Land loan', kind: 'secured', owed: 200, collateral: 120 }, { id: 'trade', name: 'Trade creditors', kind: 'unsecured', owed: 240 }], costs: Claim = { id: 'costs', kind: 'admin', owed: 10 };
  // The land is all there is, so the lender gets 120 of 200 and trade nothing. With 10 of costs ahead the same happens at 130. With a new loan of 50 ahead, land worth 200 and a loan of 300 on it, it happens at 250.
  it('is the lender whose assets take the last of it', () => {
    for (const value of [60, 100, 120]) expect(waterfall(land, value).fulcrum).toBe('land');
    expect(waterfall(land, 121).fulcrum).toBe('trade'); expect(waterfall([costs, ...land], 130).fulcrum).toBe('land'); expect(waterfall([costs, ...land], 10).fulcrum).toBeNull();
    expect(waterfall([{ id: 'dip', kind: 'dip', owed: 50 }, { ...land[0], owed: 300, collateral: 200 }, { ...land[1], owed: 100 }], 250).fulcrum).toBe('land');
    expect(waterfall(land, 120).say).toBe('The value runs out at the land loan: 60% of that claim gets paid. If the company comes through this, whoever holds this one ends up with most of the shares.');
  });
  // 290 less 10 of costs and 120 of land leaves 160 for 240 + 80: half. So the lender gets 160 of its 200.
  it('names everybody who stands there', () => {
    const w = waterfall([costs, ...land], 290); near(w.rows[1].paid, 160); expect(w.fulcrum).toBe('trade'); expect(w.say).toMatch(/^The value runs out at the trade creditors and the part of the land loan that its assets do not cover, which stand in the same place: 50% of each gets paid\. .*whoever holds these/);
    expect(w.steps.map((s) => s.say)).toEqual([
      '$10m is owed here, and all of it gets paid. That leaves $280m.', 'Its assets cover $120m of the $200m owed, and that part gets paid in full. That leaves $160m.',
      '$320m is owed here, $240m of it for the trade creditors and $80m for the part of the land loan that its assets do not cover. Only $160m is left, so each gets the same part of its claim: 50%.',
    ]);
    expect(w.rows[1].why).toBe('Its assets cover $120m. The other $80m stands with the unsecured creditors, and in all it gets $160m, or 80%.');
    // At 100 the land is not worth its 120 to the lender after the costs, so nothing is said about what it covers. By law the land pays its lender before the costs of the case.
    expect(waterfall([costs, ...land], 100).rows[1].why).toBe('It is owed $200m and there is only enough for $90m, or 45%. That counts on the lender letting the costs of the case go ahead of it.');
  });
  it('keeps a proper name as it is', () => { const b = (id: string, name: string, owed: number): Claim => ({ id, name, kind: 'senior', owed, rank: 1 }), w = waterfall([b('a', 'Bond A', 100), b('b', 'Bond B', 110), b('c', 'Bond C', 90)], 150); expect(w.fulcrum).toBe('b'); expect(w.say).toContain('at Bond A, Bond B, and Bond C, which stand in the same place: 50% of each gets paid.'); });
  // 11 U.S.C. 1129(a)(9)(A): the costs of the case and a loan made in it are paid in full unless they agree to something else.
  it('does not make owners of the lawyers or of the bankruptcy lenders', () => {
    const w = waterfall([{ ...costs, owed: 20 }, ...three], 10), d = waterfall([{ id: 'dip', kind: 'dip', owed: 50 }, ...three], 20); expect([w.fulcrum, d.fulcrum]).toEqual(['costs', 'dip']);
    expect(w.say).toMatch(/50% of that claim gets paid\. A plan has to pay the costs of the case in full unless/); expect(d.say).toMatch(/40% of that claim gets paid\. A plan has to pay a loan made in bankruptcy in full unless/); for (const x of [w, d]) expect(x.say).not.toMatch(/shares\.$(?<!such as shares\.)|most of the shares/);
    // 30 for 60 in one place. A plan may not leave the costs of the case short, however small they are next to the loan they share the place with.
    const both = (lawyers: number, lenders: number) => { const x = waterfall([{ id: 'costs', kind: 'admin', owed: lawyers, rank: 1 }, { id: 'dip', kind: 'dip', owed: lenders, rank: 1 }], 30); return [x.fulcrum, /each gets paid\. A plan has to pay (.*?) in full/.exec(String(x.say))![1]]; };
    expect(both(10, 50)).toEqual(['dip', 'the costs of the case']); expect(both(50, 10)).toEqual(['costs', 'the costs of the case']);
  });
  it('is not at a claim that is owed nothing', () => { const w = waterfall([{ ...costs, owed: 0 }, ...three], 300); expect(w.rows[0]).toMatchObject({ paid: 0, recovery: 1, why: 'Nothing is owed here.' }); expect(w.steps).toHaveLength(3); expect(w.fulcrum).toBe('bonds'); });
  it('is nowhere when everybody is whole, when nothing is there, and when the value ends where a claim does', () => {
    const at = (value: number) => { const w = waterfall(three, value); return [w.fulcrum, w.say, w.rows[3].why]; };
    expect(at(0)).toEqual([null, 'There is nothing to share out, so nobody gets anything.', 'There is nothing to share out.']);
    expect(at(200)).toEqual([null, 'The value is used up exactly where one claim ends, so nobody below that gets anything.', 'Shareholders are last. The money runs out before their turn comes, so nothing is left for them.']);
    expect(at(400)).toEqual([null, 'Everybody ahead of the shareholders is paid to the dollar, and nothing is left over for them.', 'Everybody ahead of the shareholders is paid to the dollar, and nothing is left over for them.']);
    expect(at(450)).toEqual([null, 'Everybody ahead of the shareholders is paid in full, and $50m is left for them.', 'Everybody ahead of the shareholders is paid in full, so the $50m that is left belongs to them.']);
    expect(waterfall(three, 0).rows[0].why).toBe('There is nothing to share out.'); expect(wrong([waterfall(three, 0), waterfall(three, 400), waterfall([], 10)])).toEqual([]);
  });
});

describe('claims that rank alike', () => {
  // 60 for 90 of bonds and 30 of trade claims: half of each.
  it('share in proportion', () => { const w = waterfall([{ id: 'bonds', kind: 'senior', owed: 90, rank: 1 }, { id: 'trade', kind: 'unsecured', owed: 30, rank: 1 }, { id: 'preferred', kind: 'preferred', owed: 20, rank: 2 }], 60); expect(w.rows.map((r) => r.paid)).toEqual([45, 15, 0, 0]); expect(w.fulcrum).toBe('bonds'); });
});

/** Every kind of list: no ranks, ranks on some, and ranks on all with two claims in one place now and then. */
const someClaims = (rng: Rng): Claim[] => { const how = rng.pick(['none', 'some', 'all'] as const); return (Object.keys(CLAIM_KINDS) as ClaimKind[]).filter(() => rng.chance(0.65)).map((kind, i) => ({ id: kind, kind, owed: rng.step(0, 200, 10), ...(how === 'all' || (how === 'some' && rng.chance(0.4)) ? { rank: i - (rng.chance(0.2) ? 1 : 0) } : {}), ...((kind === 'secured' || kind === 'secondLien') && rng.chance(0.4) ? { collateral: rng.step(0, 200, 10) } : {}) })); };
describe('what always holds', () => {
  it('everything handed out adds up, nobody gets more than they are owed, and nobody is paid before the one above is whole', () => {
    expect(many('waterfall', 500, (rng) => {
      const claims = someClaims(rng), value = rng.step(0, 900, 10), w = waterfall(claims, value), out: string[] = [], plain = claims.every((c) => c.collateral === undefined);
      if (Math.abs(w.rows.reduce((a, r) => a + r.paid, 0) - value) > 1e-9) out.push('does not add up');
      if (w.rows.some((r) => r.kind !== 'common' && r.paid > r.owed + 1e-9)) out.push('paid too much');
      let last = -1000; const rank = claims.map((c) => (last = c.rank ?? last + 0.001));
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
  // A loan of 200 on land worth 120 and 240 of trade claims: trade starts once the land is paid out, and both are whole at 440. With 20 of costs ahead everything moves by 20.
  it('counts the assets behind a loan', () => {
    const land: Claim[] = [{ id: 'land', kind: 'secured', owed: 200, collateral: 120 }, { id: 'trade', kind: 'unsecured', owed: 240 }], turns = (claims: Claim[]) => recoveryCurve(claims, 500, 11).turns.map((t) => [t.id, t.from, t.whole]);
    expect(turns(land)).toEqual([['land', 0, 440], ['trade', 120, 440], ['common', 440, 440]]); expect(turns([{ id: 'costs', kind: 'admin', owed: 20 }, ...land])).toEqual([['costs', 0, 20], ['land', 20, 460], ['trade', 140, 460], ['common', 460, 460]]);
    expect(turns([{ ...land[0], collateral: 0 }, land[1]]).find((t) => t[0] === 'land')).toEqual(['land', 0, 440]); near(shareOut(land, 300).land, 165); expect(shareOut(land, 439).land).toBeLessThan(200);
  });
  it('says where each claim starts and is whole as the numbers do', () => {
    expect(many('turns', 150, (rng) => {
      const claims = someClaims(rng).filter((c) => c.owed > 0), out: string[] = []; if (!claims.length) return out;
      for (const t of recoveryCurve(claims, 100, 2).turns) if (t.id !== 'common') { const owed = claims.find((c) => c.id === t.id)!.owed, at = (v: number) => shareOut(claims, Math.max(0, v))[t.id]; if (at(t.from) > 1e-9 || at(t.from + 0.01) <= 0) out.push(`${t.id} does not start at ${t.from}`); if (at(t.whole) < owed - 1e-9 || at(t.whole - 0.01) >= owed) out.push(`${t.id} is not whole at ${t.whole}`); }
      return out.map((s) => `${s}: ${JSON.stringify(claims)}`);
    })).toEqual([]);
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
  // Bonds listed first with rank 2, the loan second with rank 1: the loan still takes all 150 of the debt and 50 of the 250 of stock.
  it('goes down the line and not down the list', () => { const p = planOf({ value: 400, newDebt: 150, claims: [{ id: 'bonds', kind: 'senior', owed: 300, rank: 2 }, { id: 'loan', kind: 'secured', owed: 200, rank: 1 }] }); expect(p.rows.map((r) => [r.id, r.debt, r.stock])).toEqual([['bonds', 0, 200], ['loan', 150, 50], ['common', 0, 0]]); expect(p.owner).toBe('bonds'); });
  // 11 U.S.C. 1123(a)(4): the same treatment for each claim of a class. 150 for two bonds of 100, 50 of it in cash: 25 in cash and half of the stock each.
  it('gives everybody in one place the same mix', () => {
    const p = planOf({ value: 150, newDebt: 0, cash: 50, claims: [{ id: 'a', name: 'Bond A', kind: 'senior', owed: 100, rank: 1 }, { id: 'b', name: 'Bond B', kind: 'senior', owed: 100, rank: 1 }] }); for (const r of p.rows.slice(0, 2)) expect([r.cash, r.stock, r.share]).toEqual([25, 50, 0.5]);
    expect(p.say).toBe('The company comes out with no debt and stock worth $100m. The largest parts of the stock go to Bond A and Bond B, with 50% each.'); expect(p.steps[0]).toMatchObject({ say: 'Take the cash paid out off the value.', math: '$150m - $50m = $100m' });
  });
  // The land pays 120 of the loan in new debt. The other 30 of debt is shared by the 45 the rest of the loan is due and the 135 trade is due: 7.5 and 22.5. So the lender holds 127.5 of debt and 37.5 of stock.
  it('gives the rest of a loan what the unsecured creditors get', () => { const p = planOf({ value: 300, newDebt: 150, claims: [{ id: 'land', kind: 'secured', owed: 200, collateral: 120 }, { id: 'trade', kind: 'unsecured', owed: 240 }] }); near(p.rows[0].debt, 127.5); near(p.rows[0].stock, 37.5); near(p.rows[1].debt, 22.5); near(p.rows[1].stock, 112.5); });
  const all: Claim[] = [{ id: 'loan', kind: 'secured', owed: 200 }, { id: 'bonds', kind: 'senior', owed: 300 }, { id: 'junior', kind: 'subordinated', owed: 100 }];
  // 700 less 150 of debt is 550 of stock, and the managers get 55 of it. The other 645 pays all 600 of the claims, and 45 is left for the old owners. At 400 the managers get 25, and the 375 pays 200 and 175.
  it('takes the managers’ shares off first, so no creditor is short while the owners hold stock', () => {
    const p = planOf({ value: 700, newDebt: 150, management: 0.1, claims: all }), q = planOf({ value: 400, newDebt: 150, management: 0.1, claims: all });
    expect(p.rows.map((r) => Math.round(r.total * 1e6) / 1e6)).toEqual([200, 300, 100, 45, 55]); expect(q.rows.map((r) => Math.round(r.total * 1e6) / 1e6)).toEqual([200, 175, 0, 0, 25]); expect(p.steps[1]).toMatchObject({ value: 645, math: '$700m - 10% * $550m = $645m' }); expect(wrong([p, q])).toEqual([]);
  });
  // 5% of 250 is 12.5, and it comes out of the 200 the bonds are due. The loan ahead of them stays whole.
  it('takes a gift from the last in line ahead of it', () => {
    const p = planOf({ value: 400, newDebt: 150, gift: { to: 'junior', share: 0.05 }, claims: all }); expect(p.rows.map((r) => Math.round(r.total * 1e6) / 1e6)).toEqual([200, 187.5, 12.5, 0]);
    expect(p.rows[1].why).toMatch(/That is after giving shares worth \$12\.5m to the junior bonds\.$/); expect(p.rows[2].why).toMatch(/All of it is a gift from the senior bonds, so that this class votes for the plan\.$/);
    // Worth 210 with 100 of debt, the bonds are due 10 of the 110 of stock. A gift of 20% is 22, so the lenders give the other 12.
    const q = planOf({ value: 210, newDebt: 100, gift: { to: 'junior', share: 0.2 }, claims: all }); expect(q.rows.map((r) => Math.round(r.total * 1e6) / 1e6)).toEqual([188, 0, 22, 0]); expect(q.rows[1].why).toBe('Its shares, worth $10m, all go to the junior bonds as a gift.');
    // At 550 the junior bonds are due 50 already. 5% of 400 comes on top.
    const r = planOf({ value: 550, newDebt: 150, gift: { to: 'junior', share: 0.05 }, claims: all }); near(r.rows[2].total, 70); expect(r.rows[2].why).toContain('$20m of that is a gift from the senior bonds'); expect(wrong([p, q, r])).toEqual([]);
  });
  // The Second Circuit refused a gift to the old owners past a class that voted no: 634 F.3d 79.
  // 11 U.S.C. 1126(g): a class that gets nothing counts as voting no. 1129(b)(2)(B)(ii): then nobody behind it may get anything for an old claim.
  it('says when a gift skips somebody', () => {
    const why = (claims: Claim[], to: string) => planOf({ value: 400, newDebt: 150, gift: { to, share: 0.05 }, claims }).rows.find((r) => r.id === to)!.why;
    expect(why(all, 'common')).toMatch(/ The junior bonds get nothing, and the law counts that as voting no\. Then nobody behind them may get anything for an old claim or old shares, so a court can refuse this plan\.$/); expect(why([...all, { id: 'preferred', kind: 'preferred', owed: 40 }], 'common')).toContain('The junior bonds and the preferred holders get nothing, and the law counts that as voting no. Then nobody behind them may');
    expect(why([...all.slice(0, 2), { id: 'note', name: 'Holding company note', kind: 'subordinated', owed: 100 }], 'common')).toContain('The holding company note gets nothing, and the law counts that as voting no. Then nobody behind it may'); expect(why(all, 'junior')).not.toMatch(/voting no/); expect(why(all.slice(0, 2), 'common')).not.toMatch(/voting no/);
  });
  it('refuses a gift to nobody, and one that nobody can give', () => {
    expect(complaint(() => planOf({ value: 400, claims: all, newDebt: 150, gift: { to: 'nobody', share: 0.05 } }))).toContain('not in the list');
    // The loan is paid in new debt, so the bonds hold all 10 of the stock already and nobody ahead of them has any to give.
    expect(complaint(() => planOf({ value: 210, claims: all, newDebt: 200, gift: { to: 'bonds', share: 0.5 } }))).toContain('do not hold enough shares');
  });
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
    expect(u.say).toBe('Keeping it running brings $156m more. It goes to the secured lenders and the senior bonds.');
  });
  // The pieces bring 220 less 10%, or 198, and the running business 150 less 10. Claims of 400 are whole at 900 and at 1,200, so the other 300 is the owners’.
  it('says who gains, and does not praise the way that brings less', () => {
    const t = sevenOrEleven({ claims: three, pieces: [{ name: 'Inventory', book: 200, brings: 0.5 }, { name: 'Machines', book: 300, brings: 0.4 }], costs: 0.1, running: 150, caseCosts: 10 }); expect(t.say).toBe('Selling the pieces brings $58m more, so there is no case for keeping it running.'); expect(t.steps[2]).toMatchObject({ say: 'What the business is worth alive, less what the longer case costs.', math: '$150m - $10m = $140m' });
    const land = [{ name: 'Land', book: 900, brings: 1 }]; expect(sevenOrEleven({ claims: three, pieces: land, costs: 0, running: 1200 }).say).toBe('Keeping it running brings $300m more. All of that goes to the shareholders, because every creditor is whole either way.'); expect(sevenOrEleven({ claims: three, pieces: land, costs: 0, running: 900 }).say).toBe('Both ways bring the same.');
    const gone = sevenOrEleven({ claims: three, pieces: land, costs: 0, running: 10, caseCosts: 20 }); expect(gone.steps[2]).toMatchObject({ value: 0, math: undefined }); expect(gone.steps[2].say).toMatch(/so nothing is left\.$/); expect(wrong(gone)).toEqual([]);
  });
});

describe('words and nonsense', () => {
  it('describes every kind of claim', () => expect(Object.values(CLAIM_KINDS).flatMap((k) => badly(k.what))).toEqual([]));
  it('stops with a sentence', () => { complaint(() => waterfall(three, -1)); complaint(() => waterfall([{ id: 'a', kind: 'secured', owed: -5 }], 10)); complaint(() => waterfall([three[0], three[0]], 10)); complaint(() => planOf({ value: 100, claims: three, newDebt: 150 })); complaint(() => shareOut(three, NaN)); complaint(() => shareOut([{ ...three[0], id: 'common' }], 10)); complaint(() => shareOut([{ ...three[0], rank: NaN }], 10)); });
});
