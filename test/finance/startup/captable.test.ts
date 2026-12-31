import { describe, expect, it } from 'vitest';
import { applyAll, applyEvent, asConverted, capTableBlock, held, owners, POOL, protect, total, vestedShare, type CapEvent, type CapTable, type Outcome } from '~/finance/startup/captable';
import { complaint, many, near, wrong } from '../credit/helpers';

const part = (t: CapTable, who: string): number => held(t, who) / total(t);
const parts = (t: CapTable): Record<string, number> => Object.fromEntries(owners(t).map((o) => [o.holder, o.share]));
const last = (xs: Outcome[]): Outcome => xs[xs.length - 1]!;
const founders = (shares: number, pool = 0): CapEvent => ({ type: 'found', holders: [{ name: 'Founders', shares }], pool });

describe('one simple round, as our questions ask it', () => {
  it('sells 20% for $2m when the company is worth $8m before the money', () => {
    // 8m shares. $8m / 8m = $1.00. $2m / $1.00 = 2m new shares. 2 / 10 = 20%. A founder with 60% has 4.8m of 10m = 48%.
    const { table, outcomes } = applyAll([{ type: 'found', holders: [{ name: 'Ana', shares: 4.8 }, { name: 'Ben', shares: 3.2 }] }, { type: 'round', name: 'Seed', amount: 2, pre: 8, lead: 'Fund' }]);
    const r = last(outcomes).round!;
    near(r.price, 1); near(r.sold, 2); near(r.post, 10); near(part(table, 'Fund'), 0.2); near(part(table, 'Ana'), 0.48); near(part(table, 'Ben'), 0.32);
  });
  it('sells 25% if the $8m counts the money already', () => {
    // Pre is 8 - 2 = 6. 6 / 8 = $0.75. 2 / 0.75 = 2.667m shares of 10.667m = 25%. 60% * 75% = 45%.
    const { table, outcomes } = applyAll([{ type: 'found', holders: [{ name: 'Ana', shares: 4.8 }, { name: 'Ben', shares: 3.2 }] }, { type: 'round', name: 'Seed', amount: 2, post: 8, lead: 'Fund' }]);
    near(last(outcomes).round!.price, 0.75); near(part(table, 'Fund'), 0.25); near(part(table, 'Ana'), 0.45);
  });
  it('gives the same answer when the price is given instead', () => {
    const { outcomes } = applyAll([founders(8), { type: 'round', name: 'Seed', amount: 2, price: 1 }]);
    near(last(outcomes).round!.pre, 8); near(last(outcomes).round!.post, 10);
  });
  it('takes a pool made before the money from the founders alone', () => {
    // $2m at $8m before, 10% pool. After the round: fund 20%, pool 10%, so founders 70%. 8m / 70% = 11.4286m in all; pool 1.142857m; price 8 / 9.142857 = $0.875.
    // The founders' own shares are then worth 8m * $0.875 = $7m, which is the value they really got.
    const { table, outcomes } = applyAll([founders(8), { type: 'round', name: 'Seed', amount: 2, pre: 8, lead: 'Fund', pool: { size: 0.1 } }]);
    near(part(table, 'Founders'), 0.7); near(part(table, POOL), 0.1); near(part(table, 'Fund'), 0.2); near(last(outcomes).round!.price, 0.875); near(last(outcomes).round!.poolAdded, 8 / 7); near(held(table, 'Founders') * 0.875, 7);
  });
  it('takes a pool made after the money from everybody', () => {
    // 80% and 20% first, then both give up a tenth: 72% and 18%, with 10% for the pool.
    const { table, outcomes } = applyAll([founders(8), { type: 'round', name: 'Seed', amount: 2, pre: 8, lead: 'Fund', pool: { size: 0.1, when: 'after' } }]);
    near(part(table, 'Founders'), 0.72); near(part(table, POOL), 0.1); near(part(table, 'Fund'), 0.18); near(last(outcomes).round!.price, 1);
  });
  it('leaves founders 74% when $2m comes in at $7.5m with a 5% pool', () => {
    // 2 / 9.5 = 21.05% for the fund, 5% for the pool, the rest is 73.95%.
    near(part(applyAll([founders(1), { type: 'round', name: 'Seed', amount: 2, pre: 7.5, pool: { size: 0.05 } }]).table, 'Founders'), 0.7395, 5e-5);
  });
  it('never makes a pool that is there already bigger than asked, and never smaller', () => {
    // A 30% pool is 24% after 20% is sold, more than the 10% asked for. Nothing is added.
    const { table, outcomes } = applyAll([founders(7, 3), { type: 'round', name: 'Seed', amount: 2, pre: 8, pool: { size: 0.1 } }]);
    expect(last(outcomes).round!.poolAdded).toBe(0); near(part(table, POOL), 0.24);
  });
});

describe('SAFEs and notes, as our questions ask it', () => {
  it('turns $500,000 at a $5m cap into 10% before the round and 8% after it', () => {
    // 9m founder shares are 90%, so 10m in all and 1.0m for the SAFE. $5m at $20m before: $20m / 10m = $2.00, 2.5m new shares, 12.5m in all: 72%, 8%, 20%.
    const { table, outcomes } = applyAll([founders(9), { type: 'safe', from: 'Angel', amount: 0.5, cap: 5 }, { type: 'round', name: 'Series A', amount: 5, pre: 20, lead: 'Fund' }]);
    near(held(table, 'Angel'), 1); near(last(outcomes).round!.price, 2); expect(owners(table).map((o) => Math.round(o.share * 1e6) / 1e6)).toEqual([0.72, 0.08, 0.2]);
    expect(last(outcomes).round!.conversions[0]!.by).toBe('cap');
  });
  it('gives the older pre-money kind only 9.1% for the same money', () => {
    // $5m / 9m shares = $0.5556 a share, 0.9m shares, 0.9 / 9.9 = 9.09%.
    const now = asConverted(applyAll([founders(9), { type: 'safe', from: 'Angel', amount: 0.5, cap: 5, capOn: 'pre' }]).table);
    near(held(now.table, 'Angel'), 0.9); near(part(now.table, 'Angel'), 1 / 11);
  });
  it('uses the round price when the round is below the cap', () => {
    // $3m before the money and a $5m cap: at $3m, $0.5m is 0.5 / 3 = 16.7%, more than the 10% the cap gives.
    const { table, outcomes } = applyAll([founders(9), { type: 'safe', from: 'Angel', amount: 0.5, cap: 5 }, { type: 'round', name: 'Seed', amount: 1, pre: 3 }]), c = last(outcomes).round!.conversions[0]!;
    // $3m of value: $0.5m of it is the SAFE, $2.5m the 9m founder shares, so $0.27778 a share and 1.8m shares.
    near(c.price, 2.5 / 9); near(c.shares, 1.8); near(c.shares / 10.8, 1 / 6); expect(c.by).toBe('round'); near(held(table, 'Angel'), 1.8);
  });
  it('takes the better of a cap and a discount', () => {
    // $400,000, $8m cap, 20% off. A round at $9m before: the discount counts as $7.2m, below the cap. 0.4 / 7.2 = 5.56% against 0.4 / 8 = 5.0%.
    const at = (pre: number) => last(applyAll([founders(10), { type: 'safe', from: 'Angel', amount: 0.4, cap: 8, discount: 0.2 }, { type: 'round', name: 'Seed', amount: 2, pre }]).outcomes).round!;
    const r = at(9), c = r.conversions[0]!;
    expect(c.by).toBe('discount'); near(c.price, r.price * 0.8); near(c.shares / r.countBefore, 0.4 / 7.2);
    // At exactly $10m both give the same: 80% of $10m is the $8m cap. Above it the cap wins.
    near(at(10).conversions[0]!.shares / at(10).countBefore, 0.05); expect(at(12).conversions[0]!.by).toBe('cap'); expect(at(9.99).conversions[0]!.by).toBe('discount');
  });
  it('adds simple interest to a note', () => {
    // $500,000 at 6% for two years: 0.5 * 0.06 * 2 = $60,000, so $560,000 turns into shares.
    const { outcomes } = applyAll([founders(9), { type: 'note', from: 'Angel', amount: 0.5, rate: 0.06, discount: 0.2 }, { type: 'round', month: 24, name: 'Seed', amount: 2, pre: 8 }]), c = last(outcomes).round!.conversions[0]!;
    near(c.interest, 0.06); near(c.owed, 0.56); near(c.price, last(outcomes).round!.price * 0.8);
    // At 80% of the price it holds 0.56 / 0.8 = $0.7m of the $8m, so founders hold $7.3m: 7.3 / 9 = $0.8111.
    near(last(outcomes).round!.price, 7.3 / 9);
  });
  it('stacks three SAFEs, a round and a pool', () => {
    // 0.5 / 5 = 10%, 0.9 / 9 = 10%, 0.96 / 12 = 8%: 28% before the round. The new money takes 20% and the pool 10%, so everybody keeps 70%: 7, 7, 5.6, and founders 72% * 70% = 50.4%.
    const { table } = applyAll([founders(10), { type: 'safe', from: 'One', amount: 0.5, cap: 5 }, { type: 'safe', from: 'Two', amount: 0.9, cap: 9 }, { type: 'safe', from: 'Three', amount: 0.96, cap: 12 }, { type: 'round', name: 'Series A', amount: 5, pre: 20, lead: 'Fund', pool: { size: 0.1 } }]), p = parts(table);
    near(p['Founders']!, 0.504); near(p['One']!, 0.07); near(p['Two']!, 0.07); near(p['Three']!, 0.056); near(p[POOL]!, 0.1); near(p['Fund']!, 0.2);
  });
  it('lets a SAFE without terms take the best ones that come later', () => {
    // Its $300,000 takes the $6m cap that came later (5%), and leaves the worse $10m one alone.
    const t = applyAll([founders(10), { type: 'safe', from: 'First', amount: 0.3, mfn: true }, { type: 'safe', from: 'Second', amount: 0.6, cap: 6 }, { type: 'safe', from: 'Third', amount: 1, cap: 10 }]).table, c = asConverted(t).conversions;
    near(c[0]!.shares / total(asConverted(t).table), 0.05); expect(c[0]!.borrowed).toBe('Second'); near(c[2]!.shares / total(asConverted(t).table), 0.1);
  });
  it('does not let it look back at better terms that came earlier', () => {
    // The $4m cap was there before it. Only the $8m one came later, so 0.4 / 8 = 5% and not 10%.
    const t = applyAll([founders(10), { type: 'safe', from: 'Early', amount: 0.2, cap: 4 }, { type: 'safe', from: 'Open', amount: 0.4, mfn: true }, { type: 'safe', from: 'Late', amount: 0.8, cap: 8 }]).table, now = asConverted(t);
    near(held(now.table, 'Open') / total(now.table), 0.05); expect(now.conversions[1]!.borrowed).toBe('Late');
  });
  it('pays 40% of the round price with an $8m cap in a $20m round', () => {
    const c = last(applyAll([founders(10), { type: 'safe', from: 'Angel', amount: 0.4, cap: 8 }, { type: 'round', name: 'Series A', amount: 5, pre: 20 }]).outcomes).round!; near(c.conversions[0]!.price / c.price, 0.4);
  });
  it('counts the interest from the day the note was signed', () => {
    // Signed in month 6, converted in month 18: one year at 8% on $1m is $80,000.
    const { outcomes } = applyAll([founders(9), { type: 'note', month: 6, from: 'Angel', amount: 1, rate: 0.08, cap: 6 }, { type: 'round', month: 18, name: 'Seed', amount: 2, pre: 12 }]), c = last(outcomes).round!.conversions[0]!;
    near(c.interest, 0.08);
    // The cap is pre-money: $6m / 9m shares = $0.6667, and 1.08 / 0.6667 = 1.62m shares. The round is at 12 / 10.62 = $1.13, so the cap is better.
    near(c.price, 2 / 3); near(c.shares, 1.62); near(last(outcomes).round!.price, 12 / 10.62);
  });
  it('counts a pool made in the round against the older SAFE and not against the newer one', () => {
    // 8m founder shares, $0.8m on an $8m cap, $4m at $16m before the money, 10% pool. Fund 20%, pool 10%.
    // Post-money: 10% before the round and before the new pool. 8m / 90% = 8.8889m, which are 70% of 12.698413m.
    const run = (capOn: 'post' | 'pre') => applyAll([founders(8), { type: 'safe', from: 'Angel', amount: 0.8, cap: 8, capOn }, { type: 'round', name: 'Series A', amount: 4, pre: 16, lead: 'Fund', pool: { size: 0.1 } }]);
    near(total(run('post').table), 8 / 0.9 / 0.7); near(part(run('post').table, 'Angel'), 0.07);
    // Pre-money: x is everything after the round. Pool 0.1x, SAFE 0.8 / 8 = 10% of (8 + 0.1x), and 8 + 0.8 + 0.01x + 0.1x + 0.2x = x, so x = 8.8 / 0.69 = 12.753623m. The SAFE gets 0.8 + 0.12753623 = 0.92753623m, or 7.27%.
    near(total(run('pre').table), 8.8 / 0.69); near(held(run('pre').table, 'Angel'), 0.8 + 0.01 * (8.8 / 0.69)); near(part(run('pre').table, 'Angel'), 0.0727273, 5e-7);
  });
  it('does not guess what a SAFE without a cap is worth today', () => {
    const now = asConverted(applyAll([founders(10), { type: 'safe', from: 'First', amount: 0.3, discount: 0.2 }]).table);
    expect(now.open).toEqual(['First']); near(total(now.table), 10);
  });
});

describe('the examples in the user guide of the people who wrote the SAFE', () => {
  // Shares are in millions. The guide rounds the pool up to the next thousand shares, so a few shares differ in the last digits.
  const start: CapEvent[] = [
    { type: 'found', holders: [{ name: 'Founders', shares: 9.25 }], pool: 0.75 },
    { type: 'grant', to: 'Staff', shares: 0.3, strike: 0.01 }, { type: 'grant', to: 'Promised', shares: 0.35, strike: 0.01 },
    { type: 'safe', from: 'A', amount: 0.2, cap: 4 }, { type: 'safe', from: 'B', amount: 0.8, cap: 8, proRata: true }];
  const lead = (amount: number, pre: number): CapEvent => ({ type: 'round', name: 'Series A', amount, pre, lead: 'C', others: [], pool: { size: 0.1 } });
  it('agrees with the first one, above both caps', () => {
    const { table, outcomes } = applyAll([...start, { type: 'round', name: 'Series A', amount: 5, pre: 15, lead: 'Others', others: [{ name: 'C', amount: 4 }], pool: { size: 0.1 } }]), r = last(outcomes).round!, p = parts(table);
    // 10m / (1 - 5% - 10%) = 11,764,706 before the round.
    near(r.conversions[0]!.shares, 0.588235, 5e-6); near(r.conversions[1]!.shares, 1.17647, 5e-6); near(r.poolAdded, 1.695, 1e-3); near(r.price, 1.1144, 1e-4); near(r.sold, 4.486719, 1e-3);
    near(p['Founders']!, 0.5154, 5e-4); near(p['A']!, 0.0328, 5e-4); near(p['B']!, 0.0906, 5e-4); near(p['C']!, 0.2, 5e-5); near(p['Others']!, 0.025, 5e-5); near(p['Staff']!, 0.0167, 5e-4); near(p['Promised']!, 0.0195, 5e-4); near(p[POOL]!, 0.1, 5e-7);
    // B keeps its part: 10% of the new shares, about $500,000.
    near(r.buyers.find((b) => b.name === 'B')!.amount, 0.5, 5e-5); near(total(table), 17.946424, 3e-3);
  });
  it('agrees with it at a low price, where B is better off without its cap', () => {
    const { table, outcomes } = applyAll([...start.slice(0, 4), { type: 'safe', from: 'B', amount: 0.8, cap: 8 }, { ...lead(2.2, 8.8), lead: 'C' } as CapEvent]), r = last(outcomes).round!, p = parts(table);
    expect(r.conversions.map((c) => c.by)).toEqual(['cap', 'round']); near(r.price, 0.6577, 1e-4); near(r.conversions[0]!.shares, 0.590334, 5e-5); near(r.conversions[1]!.shares, 1.21636, 5e-4); near(r.poolAdded, 1.573, 1e-3);
    near(p['Founders']!, 0.5532, 5e-4); near(p['A']!, 0.0353, 5e-4); near(p[POOL]!, 0.1, 5e-7); near(p['C']!, 0.2, 5e-5); near(p['B']!, 1.21636 / 16.72, 5e-4);
  });
  it('agrees with the second one, where A has the older kind', () => {
    const { table, outcomes } = applyAll([...start.slice(0, 3), { type: 'safe', from: 'A', amount: 0.2, cap: 3.8, capOn: 'pre' }, start[4]!, { type: 'round', name: 'Series A', amount: 5, pre: 15, lead: 'Others', others: [{ name: 'C', amount: 4 }], pool: { size: 0.1 } }]), r = last(outcomes).round!, p = parts(table);
    near(r.conversions[0]!.price, 0.3248, 1e-4); near(r.conversions[0]!.shares, 0.615763, 5e-4); near(r.conversions[1]!.shares, 1.179529, 5e-5); near(r.poolAdded, 1.7, 1e-3); near(r.price, 1.1115, 1e-4);
    near(p['Founders']!, 0.514, 5e-4); near(p['A']!, 0.0342, 5e-4); near(p['B']!, 0.0906, 5e-4); near(total(table), 17.993718, 3e-3);
  });
});

describe('a company from its first day to its Series A, worked out by hand', () => {
  const events: CapEvent[] = [
    { type: 'found', holders: [{ name: 'Ana', shares: 4.5, vesting: {} }, { name: 'Ben', shares: 3.5, vesting: {} }] },
    { type: 'pool', month: 3, size: 0.2 },
    { type: 'grant', month: 4, to: 'First engineer', share: 0.02, strike: 0.05 },
    { type: 'safe', month: 6, from: 'Angel group', amount: 0.75, cap: 7.5 },
    { type: 'safe', month: 12, from: 'Seed fund', amount: 1.5, cap: 10, discount: 0.2 },
    { type: 'round', month: 20, name: 'Series A', amount: 6, pre: 24, lead: 'Fund', pool: { size: 0.1 } }];
  const { table, outcomes } = applyAll(events), r = last(outcomes).round!;
  it('counts the shares before the round', () => {
    // 4.5 + 3.5 = 8m. A 20% pool: 8 / 80% = 10m in all, so 2m. The engineer gets 2% of 10m = 0.2m and the pool has 1.8m left.
    near(total(outcomes[1]!.after), 10); near(held(outcomes[1]!.after, POOL), 2); near(held(outcomes[2]!.after, 'First engineer'), 0.2); near(held(outcomes[2]!.after, POOL), 1.8);
    // SAFEs: 0.75 / 7.5 = 10% and 1.5 / 10 = 15%. 10m is the other 75%, so 13.3333m in all: 1.3333m and 2.0m.
    near(r.conversions[0]!.shares, 4 / 3); near(r.conversions[1]!.shares, 2);
    const now = asConverted(outcomes[4]!.after).table; near(total(now), 40 / 3); near(part(now, 'Ana'), 0.3375); near(part(now, 'Seed fund'), 0.15);
  });
  it('prices the round', () => {
    // The fund gets 6 / 30 = 20% and the pool has to be 10%, so everything else is 70%. Everything else is 13.3333 - 1.8 = 11.5333m, so 16.47619m in all.
    // Pool 1.647619m? That is less than the 1.8m there already, so nothing is added: 13.3333m before the money, $24m / 13.3333m = $1.80, 3.3333m new shares, 16.6667m in all.
    near(r.poolAdded, 0); near(r.price, 1.8); near(r.sold, 10 / 3); near(total(table), 50 / 3);
    const p = parts(table);
    // Ana 4.5 / 16.6667 = 27%, Ben 21%, engineer 1.2%, pool 1.8 / 16.6667 = 10.8%, angels 8%, seed fund 12%, fund 20%. Together 100%.
    near(p['Ana']!, 0.27); near(p['Ben']!, 0.21); near(p['First engineer']!, 0.012); near(p[POOL]!, 0.108); near(p['Angel group']!, 0.08); near(p['Seed fund']!, 0.12); near(p['Fund']!, 0.2);
    // Prices: angels paid 0.75 / 1.3333 = $0.5625, the seed fund 1.5 / 2 = $0.75. The discount would have been 80% of $1.80 = $1.44, so the cap is better.
    near(r.conversions[0]!.price, 0.5625); near(r.conversions[1]!.price, 0.75); expect(r.conversions[1]!.by).toBe('cap');
  });
  it('makes the pool bigger when 15% is asked for', () => {
    // Fund 20%, pool 15%, so 65% is everything else: 11.5333 / 65% = 17.74359m. Pool 2.661538m, of which 0.861538m is new. Before the money 14.194872m, $24m / 14.194872m = $1.690751.
    const { table: t, outcomes: o } = applyAll([...events.slice(0, 5), { ...events[5]!, pool: { size: 0.15 } } as CapEvent]), q = last(o).round!;
    near(total(t), 17.74359, 5e-6); near(q.poolAdded, 0.861538, 5e-7); near(q.countBefore, 14.194872, 5e-7); near(q.price, 1.690751, 5e-6); near(part(t, 'Ana'), 0.253613, 5e-6); near(part(t, 'Fund'), 0.2); near(part(t, POOL), 0.15);
  });
  it('vests in the background', () => {
    // Ana leaves in month 30: 30 / 48 of 4.5m = 2.8125m. The company buys back 1.6875m, so 16.6667 - 1.6875 = 14.979167m are left and Ben's 3.5m are 23.37%.
    const o = applyEvent(table, { type: 'leave', month: 30, who: 'Ana' });
    near(held(o.after, 'Ana'), 2.8125); near(total(o.after), 14.979167, 5e-7); near(part(o.after, 'Ben'), 0.233658, 5e-6);
    // The engineer started in month 4. By month 28 it is 24 / 48 = half, and the other 0.1m goes back to the pool.
    const e = applyEvent(table, { type: 'leave', month: 28, who: 'First engineer' });
    near(held(e.after, 'First engineer'), 0.1); near(held(e.after, POOL), 1.9); near(total(e.after), total(table));
  });
});

describe('vesting', () => {
  it('follows four years with a one-year cliff', () => {
    expect([0, 6, 11.9, 12, 18, 24, 48, 60].map((m) => vestedShare({}, m))).toEqual([0, 0, 0, 0.25, 0.375, 0.5, 1, 1]);
  });
  it('sends somebody who leaves before the cliff away with nothing', () => {
    const t = applyAll([{ type: 'found', holders: [{ name: 'Ana', shares: 5, vesting: {} }, { name: 'Ben', shares: 5, vesting: {} }] }]).table, o = applyEvent(t, { type: 'leave', month: 11, who: 'Ben' });
    near(held(o.after, 'Ben'), 0); near(part(o.after, 'Ana'), 1); expect(o.say).toMatch(/leaves with nothing/);
  });
});

describe('a round at a lower price', () => {
  const first = (protection: 'none' | 'average' | 'ratchet'): CapEvent[] => [founders(8), { type: 'round', name: 'Series A', amount: 10, price: 5, lead: 'A fund', protection }, { type: 'round', name: 'Series B', amount: 5, price: 2.5, lead: 'B fund' }];
  const run = (protection: 'none' | 'average' | 'ratchet') => applyAll(first(protection));
  it('follows our question without protection', () => {
    // 8m and 2m, then $5m at $2.50 = 2m new shares: 12m in all, 66.7 / 16.7 / 16.7.
    const p = parts(run('none').table); near(p['Founders']!, 8 / 12); near(p['A fund']!, 2 / 12); near(p['B fund']!, 2 / 12);
  });
  it('follows it with a weighted average', () => {
    // A = 10m, B = 5 / 5 = 1m, C = 5 / 2.5 = 2m. 5 * 11 / 12 = $4.5833. 10 / 4.5833 = 2.1818m. In all 8 + 2.1818 + 2 = 12.1818m: 65.7 / 17.9 / 16.4.
    const { table, outcomes } = run('average'), a = last(outcomes).round!.adjustments[0]!, p = parts(table);
    near(a.to, 55 / 12); near(a.added, 10 / (55 / 12) - 2); near(p['Founders']!, 0.6567, 5e-5); near(p['A fund']!, 0.1791, 5e-5); near(p['B fund']!, 0.1642, 5e-5);
  });
  it('follows it with a full ratchet', () => {
    // 10 / 2.5 = 4m shares. 8 + 4 + 2 = 14m: 57.1 / 28.6 / 14.3.
    const p = parts(run('ratchet').table); near(p['Founders']!, 8 / 14); near(p['A fund']!, 4 / 14); near(p['B fund']!, 2 / 14);
  });
  it('counts options and leaves out the pool nobody has been given', () => {
    // 6m founders, 1m options given out, 1m pool, 2m preferred: A is 6 + 1 + 2 = 9m. 5 * (9 + 1) / (9 + 2) = $4.5455.
    const t = applyAll([founders(6, 2), { type: 'grant', to: 'Staff', shares: 1, strike: 1 }, { type: 'round', name: 'Series A', amount: 10, price: 5, lead: 'A fund' }]).table;
    near(protect(t, 2.5, 5)[0]!.to, 50 / 11);
  });
  it('gives the new investor all of what they pay for when the value is fixed', () => {
    // $20m before and $5m new is 20% whatever the protection does. The founders carry it.
    for (const protection of ['none', 'average', 'ratchet'] as const) near(part(applyAll([...first(protection).slice(0, 2), { type: 'round', name: 'Series B', amount: 5, pre: 20, lead: 'B fund' }]).table, 'B fund'), 0.2);
  });
  it('has the founders carry a ratchet', () => {
    const f = (['none', 'average', 'ratchet'] as const).map((p) => part(run(p).table, 'Founders')); expect(f[0]! > f[1]! && f[1]! > f[2]!).toBe(true);
  });
});

describe('small events', () => {
  it('moves old shares without diluting anybody', () => {
    const t = applyAll([{ type: 'found', holders: [{ name: 'Ana', shares: 6 }, { name: 'Ben', shares: 4 }] }]).table, o = applyEvent(t, { type: 'sell', from: 'Ana', to: 'Fund', shares: 1, price: 1.5 });
    near(o.steps[0]!.value as number, 1.5); near(part(o.after, 'Ana'), 0.5); near(part(o.after, 'Fund'), 0.1); near(part(o.after, 'Ben'), 0.4);
  });
  it('lets somebody buy enough to keep their part', () => {
    // The A fund has 20% before. It buys 20% of the new shares and still has 20%.
    const { table } = applyAll([founders(8), { type: 'round', name: 'Series A', amount: 2, pre: 8, lead: 'A fund' }, { type: 'round', name: 'Series B', amount: 10, pre: 40, lead: 'B fund', proRata: ['A fund'] }]);
    near(part(table, 'A fund'), 0.2); near(part(table, 'B fund'), 0.16); near(part(table, 'Founders'), 0.64);
  });
  it('costs $6m to keep 20% through a $30m round', () => {
    const { outcomes } = applyAll([founders(8), { type: 'round', name: 'Series A', amount: 2, pre: 8, lead: 'A fund' }, { type: 'round', name: 'Series B', amount: 30, pre: 90, lead: 'B fund', proRata: ['A fund'] }]);
    near(last(outcomes).round!.buyers.find((b) => b.name === 'A fund')!.amount, 6);
  });
  it('keeps the right of a SAFE to buy its part, measured before the new money', () => {
    // $0.5m at a $5m cap is 10%, so it may buy 10% of a $4m round: $0.4m. The lead puts in the other $3.6m.
    const r = last(applyAll([founders(9), { type: 'safe', from: 'Angel', amount: 0.5, cap: 5, proRata: true }, { type: 'round', name: 'Series A', amount: 4, pre: 16, lead: 'Fund' }]).outcomes).round!;
    near(r.buyers.find((b) => b.name === 'Angel')!.amount, 0.4); near(r.buyers.find((b) => b.name === 'Fund')!.amount, 3.6);
  });
  it('says what taking part in a round keeps, and what still shrinks', () => {
    const why = (more: object) => { const c = last(applyAll([founders(8), { type: 'round', name: 'Seed', amount: 2, pre: 8, lead: 'Fund' }, { type: 'round', name: 'Series A', amount: 5, pre: 15, lead: 'New', proRata: ['Fund'], ...more }]).outcomes).changes.find((x) => x.holder === 'Fund')!; return [c.after.share, c.why] as const; };
    // 20% of the $5m round is $1m, and that keeps 20%. With a new pool of 10%: 20% of everything but the pool, 0.2 * 90% = 18%.
    const plain = why({}), pool = why({ pool: { size: 0.1 } }); near(plain[0], 0.2); expect(plain[1]).toBe('Puts in $1m more to keep its part of the company. In all, it stays at 20%.');
    near(pool[0], 0.18); expect(pool[1]).toBe('Puts in $1m more and buys 20% of the new shares, the part it had before them. The larger pool still dilutes it. In all, 20% becomes 18%.');
  });
  it('compares the cap with the price of the round, and not with the value of the company', () => {
    const angel = (safe: object, round: object, pool = 0) => last(applyAll([founders(10 - pool, pool), { type: 'safe', from: 'Angel', amount: 0.5, ...safe }, { type: 'round', name: 'Series A', amount: 2, pre: 8, lead: 'New', ...round }]).outcomes).round!.conversions[0]!;
    // $8m before the money is above the $7.5m cap, and a 15% pool made first still pulls the price below the cap: a $10m company of which the founders have 60%, so $6m / 10m = $0.60. The cap gives $7.5m / (10m / (1 - 0.5 / 7.5)) = $0.70.
    const low = angel({ cap: 7.5 }, { pool: { size: 0.15 } }); near(low.price, 0.6); expect(low.by).toBe('round'); expect(low.why).toMatch(/at the price of the round, \$0\.60\. The cap would give a higher price, \$0\.70, so it does nothing\.$/);
    // $0.5m at a $5m cap is 10% of the 11.1111m shares there are before the pool grows and the money comes in.
    const both = angel({ cap: 5 }, { pre: 12, amount: 4, pool: { size: 0.15 } }, 1); near(both.shares, 10 / 9); expect(both.why).toMatch(/so that is 10% of the company before the new money and the larger pool\.$/); expect(angel({ cap: 5 }, { pre: 12, amount: 4 }).why).toMatch(/so that is 10% of the company before the new money\.$/);
    // A cap that is just what the round is worth: $8m / (10m / (1 - 0.5 / 8)) = $0.75, the price of the round.
    for (const capOn of ['post', 'pre'] as const) { const same = angel({ cap: capOn === 'post' ? 8 : 7.5, capOn }, {}); near(same.price, 0.75); expect(same.why).toMatch(/at the price of the round, \$0\.75\. The cap gives the same price\./); }
  });
  it('writes about an empty pool and about options without a wait', () => {
    const grant = (vesting?: object) => last(applyAll([founders(8, 2), { type: 'grant', to: 'Engineer', shares: 2, strike: 0.5, vesting }]).outcomes).changes.map((c) => c.why).join(' ');
    expect(grant()).toMatch(/has none left\. Gets options on 2m shares at \$0\.50, or 20% of the company\. Nothing is earned for 12 months, and all of it after 48\.$/); expect(grant({ cliff: 0 })).toMatch(/A bit is earned every month, and all of it after 48 months\.$/); expect(grant({ cliff: 12, months: 12 })).toMatch(/All of it is earned after 12 months, and nothing before\.$/);
    const gone = last(applyAll([founders(8, 2), { type: 'grant', to: 'Engineer', shares: 0.2, strike: 0.5 }, { type: 'leave', who: 'Engineer', month: 6 }]).outcomes); expect(gone.changes.find((c) => c.holder === 'Engineer')!.why).toBe('Keeps nothing. None of the 200,000 shares had been earned yet.');
  });
  it('shows a table a lesson can use', () => {
    expect(capTableBlock(applyAll([founders(9), { type: 'round', name: 'Seed', amount: 1, pre: 9, lead: 'Fund' }]).table)).toMatchObject({ rows: [['Founders', '9m', '90%'], ['Fund', '1m', '10%'], ['Total', '10m', '100%']] });
  });
  it('explains what is wrong with an event', () => {
    const t = applyAll([founders(9, 1)]).table, bad = (e: CapEvent, from = t) => complaint(() => applyEvent(from, e));
    expect(bad({ type: 'grant', to: 'Staff', shares: 2, strike: 1 })).toMatch(/only 1m shares left/);
    expect(bad({ type: 'round', name: 'A', amount: 1 })).toMatch(/one of the three/); expect(bad({ type: 'round', name: 'A', amount: 1, pre: 5, price: 1 })).toMatch(/one of the three/);
    expect(bad({ type: 'round', name: 'A', amount: 6, post: 5 })).toMatch(/above zero/); expect(bad(founders(1))).toMatch(/already/); expect(bad({ type: 'pool', size: 0.1 }, applyAll([]).table)).toMatch(/founders/);
    expect(bad({ type: 'sell', from: 'Founders', to: 'X', shares: 20, price: 1 })).toMatch(/only 9m/); expect(bad({ type: 'leave', who: 'Nobody' })).toMatch(/Nobody by that name/); expect(bad({ type: 'safe', from: 'X', amount: 1, cap: 5, month: -1 })).toMatch(/order of time/);
    // A full ratchet on $10m keeps $10m whatever the price is, so the company cannot be worth $8m before the money.
    expect(complaint(() => applyAll([founders(8), { type: 'round', name: 'Series A', amount: 10, pre: 40, protection: 'ratchet' }, { type: 'round', name: 'Series B', amount: 5, pre: 8 }]))).toMatch(/Nobody can price this round/);
    // $6m of SAFEs at a $5m cap promise more than there is.
    expect(complaint(() => asConverted(applyAll([founders(9), { type: 'safe', from: 'X', amount: 6, cap: 5 }]).table))).toMatch(/whole company/);
  });
});

describe('things that always hold', () => {
  it('adds up, gives new money its part, and never does arithmetic that does not match its answer', () => {
    expect(many('companies', 250, (rng) => {
      const events: CapEvent[] = [{ type: 'found', holders: [{ name: 'Ana', shares: rng.step(2, 6, 0.5), vesting: {} }, { name: 'Ben', shares: rng.step(1, 5, 0.5) }], pool: rng.pick([0, 1, 1.5]) }];
      if (rng.chance(0.5)) events.push({ type: 'pool', month: 2, size: rng.step(0.35, 0.45, 0.01) });
      const papers = rng.int(0, 3);
      for (let i = 0; i < papers; i++) { const amount = rng.step(0.2, 1, 0.05), cap = rng.chance(0.8) ? rng.step(5, 15, 0.5) : undefined, discount = rng.chance(0.5) || cap === undefined ? rng.pick([0.1, 0.15, 0.2, 0.25]) : undefined; events.push(rng.chance(0.3) ? { type: 'note', month: 6 + i, from: `Angel ${i + 1}`, amount, cap, discount, rate: rng.pick([0.05, 0.08]) } : { type: 'safe', month: 6 + i, from: `Angel ${i + 1}`, amount, cap, discount, capOn: rng.pick(['post', 'pre']), proRata: rng.chance(0.3) }); }
      events.push({ type: 'round', month: 14, name: 'Series A', amount: rng.step(2, 8, 0.5), pre: rng.step(8, 30, 1), lead: 'Fund', pool: rng.chance(0.7) ? { size: rng.step(0.05, 0.2, 0.01), when: rng.pick(['before', 'after']) } : undefined, protection: rng.pick(['none', 'average', 'ratchet']) });
      events.push({ type: 'round', month: 30, name: 'Series B', amount: rng.step(4, 20, 1), pre: rng.step(18, 80, 2), lead: 'Second fund', pool: rng.chance(0.5) ? { size: 0.1 } : undefined });
      events.push({ type: 'leave', month: 36, who: 'Ana' });
      const out: string[] = [], { outcomes } = applyAll(events);
      for (const o of outcomes) {
        const all = total(o.after), share = owners(o.after).reduce((s, x) => s + x.share, 0);
        if (Math.abs(share - 1) > 1e-9) out.push(`parts add to ${share}`);
        if (o.after.stakes.some((s) => s.shares < 0)) out.push('negative shares');
        if (Math.abs(o.changes.reduce((s, c) => s + c.after.shares, 0) - all) > 1e-9) out.push('changes do not add up');
        if (o.round) {
          const r = o.round;
          if (Math.abs(r.price * r.countBefore - r.pre) > 1e-6 * r.pre) out.push('price * shares is not the value');
          if (Math.abs(r.buyers.reduce((s, b) => s + b.amount, 0) - (r.post - r.pre)) > 1e-9) out.push('money is missing');
          const e = o.event as Extract<CapEvent, { type: 'round' }>;
          if (e.pool?.when !== 'after' && Math.abs(r.sold / all - e.amount / r.post) > 1e-7) out.push('new money got less than it paid for');
          if (e.pool && held(o.after, POOL) / all < e.pool.size - 1e-9) out.push('the pool is too small');
          // Nobody with a SAFE or note does worse than at the round price.
          if (r.conversions.some((c) => c.price > r.price * (1 + 1e-9))) out.push('somebody converted above the round price');
        }
        out.push(...wrong(o));
      }
      return out;
    })).toEqual([]);
  });
  it('does not care how many shares the founders start with', () => {
    expect(many('scales', 60, (rng) => {
      const k = rng.pick([0.1, 3, 10]), rest: CapEvent[] = [{ type: 'safe', from: 'A', amount: 0.5, cap: 6 }, { type: 'safe', from: 'B', amount: 0.4, cap: 5, capOn: 'pre' }, { type: 'round', name: 'Series A', amount: 4, pre: rng.step(3, 30, 1), pool: { size: 0.12 } }];
      const a = parts(applyAll([founders(8, 1), ...rest]).table), b = parts(applyAll([founders(8 * k, k), ...rest]).table);
      return Object.keys(a).filter((n) => Math.abs(a[n]! - b[n]!) > 1e-8).map((n) => `${n} changed`);
    })).toEqual([]);
  });
});
