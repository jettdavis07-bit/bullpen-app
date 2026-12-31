import { describe, expect, it } from 'vitest';
import type { Rng } from '~/core/rng';
import { bridge, bridgeBack, bridgeChart, CLAIMS, claimSay, claimsOf, LEFT_OUT, marketValue, netClaims, priceAt, toPrice, type ClaimId, type Claims } from '~/finance/bridge';
import type { Capital } from '~/finance/types';
import { problems } from '../../helpers/text';
import { broken, complaint, many, near, sentences } from './helpers';

const someClaims = (rng: Rng): Claims => Object.fromEntries((Object.keys(CLAIMS) as ClaimId[]).filter(() => rng.chance(0.6)).map((id) => [id, rng.step(0, 900, 10)]));

describe('the bridge', () => {
  it('walks up by hand', () => {
    const b = bridge({ equity: 1000, debt: 300, preferred: 50, nci: 40, cash: 120, investments: 30 });
    expect(b.ev).toBe(1240); // 1,000 + 300 + 50 + 40 - 120 - 30
    expect(b.steps.map((s) => [s.label, s.change, s.total])).toEqual([['Equity value', 1000, 1000], ['Debt', 300, 1300], ['Preferred stock', 50, 1350], ['Noncontrolling interest', 40, 1390], ['Cash', -120, 1270], ['Stakes in other companies', -30, 1240], ['Enterprise value', 0, 1240]]);
    expect(bridge({ equity: 500 }).ev).toBe(500);
    expect(bridge({ equity: 200, financeLeases: 25, pension: 15, owed: 10, convertibles: 60 }).ev).toBe(310);
  });
  it('walks back down by hand', () => {
    const b = bridgeBack(1240, { debt: 300, preferred: 50, nci: 40, cash: 120, investments: 30 });
    expect(b.equity).toBe(1000);
    expect(b.steps.map((s) => s.change)).toEqual([1240, -300, -50, -40, 120, 30, 0]);
    expect(bridgeBack(100, { debt: 150 }).equity).toBe(-50);
    expect(bridgeBack(100, { debt: 150 }).steps.at(-1)!.why).toMatch(/nothing/);
  });
  it('says why the common shares have nothing', () => {
    const end = (ev: number, claims: Claims) => bridgeBack(ev, claims).steps.at(-1)!.why;
    expect(end(100, { debt: 40 })).toBe('What is left for the common shares is $60m.');
    expect(end(100, { debt: 150 })).toBe('The claims come to $50m more than the business is worth, so the common shares have nothing.');
    // Lenders are owed 300, and the business and its cash are 150
    expect(end(100, { debt: 300, cash: 50 })).toBe('The claims come to $150m more than the business and its cash are worth, so the common shares have nothing.');
    expect(end(100, { debt: 300, cash: 50, investments: 30 })).toBe('The claims come to $120m more than the business, its cash, and its stakes in other companies are worth, so the common shares have nothing.');
    // On a computer 100.1 + 200.2 - 300.3 is a hair away from zero
    expect(100.1 + 200.2 - 300.3).not.toBe(0);
    expect(end(100.1 + 200.2, { debt: 300.3 })).toBe('The claims take all that the business is worth, so nothing is left for the common shares.');
    expect([end(-18, {}), end(-18, { cash: 10 }), end(0, {})]).toEqual(['The business itself is worth less than nothing, so the common shares have nothing.', 'The business itself is worth less than nothing, so the common shares have nothing, even with its cash.', 'The business itself is worth nothing, so the common shares have nothing.']);
  });
  it('says what the market thinks of the business itself', () => {
    const end = (equity: number, claims: Claims) => bridge({ equity, ...claims }).steps.at(-1)!.why;
    expect([end(100, { debt: 50 }), end(100, { cash: 100 })]).toEqual(['The business itself is worth $150m, whoever paid for it.', 'The market puts no value on the business itself.']);
    expect(end(100, { cash: 130 })).toBe('Its cash is worth $30m more than the shares and every other claim together, so the market puts a value below zero on the business itself.');
    expect(end(100, { cash: 70, investments: 60 })).toMatch(/^Its cash and its stakes in other companies are worth \$30m more than/);
  });
  it('tells the way down in words that name only what is there', () => {
    const all = 'Take off what is owed to everyone who is paid before shareholders';
    expect([{ debt: 10 }, { debt: 10, cash: 5 }, { preferred: 10, cash: 5, investments: 5 }, { cash: 5 }, {}].map((c) => claimSay(c))).toEqual([`${all}.`, `${all}, and add the cash.`, `${all}, and add the cash and the stakes in other companies.`, 'Nobody is paid before the shareholders, so just add the cash.', 'Nobody is paid before the shareholders, so all of it is theirs.']);
    // A convertible is owed only while it stays a bond
    const stack = { basicShares: 100, convertibles: [{ principal: 200, conversionPrice: 40 }] };
    expect([30, 50].map((price) => claimSay({}, stack, price))).toEqual([`${all}.`, 'Nobody is paid before the shareholders, so all of it is theirs.']);
  });
  it('comes back to where it started, whatever is in it', () => {
    expect(many('round trip', 500, (rng) => {
      const claims = someClaims(rng), equity = rng.float(-500, 5000), up = bridge({ equity, ...claims }), down = bridgeBack(up.ev, claims);
      return [...(near(down.equity, equity) ? [] : [`${equity} became ${down.equity}`]), ...(near(up.ev - equity, netClaims(claims)) ? [] : ['net claims differ']), ...(near(up.steps.reduce((a, s) => a + s.change, 0), up.ev) ? [] : ['steps do not add up'])];
    })).toEqual([]);
  });
  it('draws as a waterfall that starts and ends on a total', () => {
    const c = bridgeChart(bridge({ equity: 1000, debt: 300, cash: 120 }));
    expect(c).toMatchObject({ kind: 'waterfall', steps: [{ label: 'Equity value', value: 1000, total: true }, { label: 'Debt', value: 300 }, { label: 'Cash', value: -120 }, { label: 'Enterprise value', value: 1180, total: true }] });
  });
});

describe('with a share price', () => {
  const capital: Capital = { sharePrice: 50, basicShares: 100, options: [{ count: 10, strike: 20 }], rsus: 2, convertibles: [{ principal: 200, conversionPrice: 40, coupon: 0.02 }], debt: [{ name: 'Term loan', amount: 250, rate: 0.08 }, { name: 'Notes', amount: 150, rate: 0.07 }], cash: 150, preferred: 0, nci: 0, investments: 0 };
  it('values a listed company, and moves the convertible to debt when the price is low', () => {
    const m = marketValue(capital);
    expect(m.diluted.equityValue).toBe(5650); // 113m shares at $50
    expect(m.bridge.ev).toBe(5900); // plus 400 of debt, less 150 of cash
    expect(claimsOf(capital).convertibles).toBe(0);
    expect(marketValue(capital, 25).bridge.ev).toBe(3050); // 104m at $25, plus 400 and the 200 convertible, less 150
    expect(claimsOf({ ...capital, sharePrice: null }).convertibles).toBe(200);
  });
  it('gets back to the share price it started from', () => {
    const { convertibles: _, ...claims } = claimsOf(capital);
    expect(toPrice(5900, claims, capital).price).toBeCloseTo(50, 9);
    const low = toPrice(3050, claims, capital);
    expect(low.price).toBeCloseTo(25, 9);
    expect(low.bridge.steps.map((s) => s.id)).toContain('convertibles');
    expect(low.bridge.equity).toBeCloseTo(2600, 9);
    expect(toPrice(500, claims, capital).price).toBeCloseTo(50 / 102, 9); // 500 - 400 + 150, less the 200 convertible
    expect(toPrice(450, claims, capital).price).toBe(0); // the convertible holders take the last 200
  });
  it('agrees with itself for any company and price', () => {
    expect(many('company', 200, (rng) => {
      const c: Capital = { sharePrice: rng.float(2, 100), basicShares: rng.float(20, 300), options: [{ count: rng.float(0, 20), strike: rng.float(1, 80) }], rsus: rng.float(0, 5), convertibles: [{ principal: rng.float(0, 400), conversionPrice: rng.float(5, 90), coupon: 0.01 }], debt: [{ name: 'Loan', amount: rng.float(0, 900), rate: 0.07 }], cash: rng.float(0, 300), preferred: rng.float(0, 100), nci: rng.float(0, 100), investments: rng.float(0, 100) };
      const m = marketValue(c), { convertibles: _, ...claims } = claimsOf(c), back = toPrice(m.bridge.ev, claims, c);
      return [...(near(back.price, c.sharePrice!, 1e-7) ? [] : [`${c.sharePrice} became ${back.price}`]), ...(priceAt(m.bridge.ev, claims, c) === back.price ? [] : ['the quick price differs']), ...(near(back.bridge.equity, m.diluted.equityValue, 1e-7) ? [] : ['equity value differs']), ...broken([m, back])];
    })).toEqual([]);
  });
});

describe('the words', () => {
  it('gives every item a clean reason both ways', () => {
    for (const c of Object.values(CLAIMS)) expect([...sentences([c.up('$10m'), c.down('$10m'), ...(c.debate ? [c.debate] : [])], c.name), ...problems(c.name), ...problems(c.word)]).toEqual([]);
    expect(LEFT_OUT.flatMap((x) => [...sentences([x.why], x.name), ...problems(x.name)])).toEqual([]);
    expect(many('steps', 100, (rng) => { const claims = someClaims(rng); return sentences([...bridge({ equity: rng.step(-200, 900, 10), ...claims }).steps, ...bridgeBack(rng.step(-200, 900, 10), claims).steps].map((s) => s.why)); })).toEqual([]);
  });
  it('complains in plain words', () => {
    expect(complaint(() => bridge({ equity: 100, cash: -5 }))).toMatch(/^Cash has to be an amount of zero or more/);
    complaint(() => bridgeBack(NaN, {}));
    complaint(() => bridge({ equity: 1, debt: Infinity }));
    complaint(() => marketValue({ sharePrice: null, basicShares: 1, options: [], rsus: 0, convertibles: [], debt: [], cash: 0, preferred: 0, nci: 0, investments: 0 }));
  });
});
