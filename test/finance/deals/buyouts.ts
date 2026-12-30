/** Buyouts to test with: one simple enough to work out in your head, and any number of random ones with everything switched on. */
import { Rng } from '~/core/rng';
import { loan, type DebtKind, type LboInput, type Tranche } from '~/finance/lbo';

/** $100m of EBITDA on $500m of revenue, bought at 10x with 6x of debt at 10%. Every year: 40 before tax, 10 of tax, 30 of cash. */
export const plain = (more: Partial<Tranche> = {}): Tranche => ({ id: 'loan', name: 'Loan', kind: 'termB', turns: 6, rate: 0.1, ...more });
export const deal = (more: Partial<LboInput> = {}, terms: Partial<Tranche> = {}): LboInput => ({ revenue: 500, ebitda: 100, price: 10, debt: [plain(terms)], ...more });

const KINDS: readonly DebtKind[] = ['termA', 'termB', 'unitranche', 'secondLien', 'seniorNotes', 'subNotes', 'mezzanine', 'sellerNote'];
/** Any deal at all: thin and fat margins, falling sales, up to five loans, and every extra switched on now and then. */
export function randomDeal(rng: Rng): LboInput {
  const ebitda = rng.float(20, 400, 1), revenue = ebitda / rng.float(0.08, 0.45), kinds = rng.some(KINDS, rng.int(1, 4)).sort((a, b) => KINDS.indexOf(a) - KINDS.indexOf(b)), each = rng.float(2, 7) / kinds.length;
  const debt = kinds.map((k) => loan(k, { turns: each, ...(rng.chance(0.3) ? { discount: 0.02 } : {}), ...(rng.chance(0.2) ? { sweep: true } : {}), ...(k === 'mezzanine' && rng.chance(0.6) ? { warrants: 0.04 } : {}) }));
  if (rng.chance(0.7)) debt.unshift(loan('revolver', { limit: ebitda * rng.float(0.1, 0.8), ...(rng.chance(0.3) ? { turns: 0.1 } : {}) }));
  const wobble = (a: number, b: number) => (rng.chance(0.5) ? rng.float(a, b) : Array.from({ length: rng.int(2, 6) }, () => rng.float(a, b))), price = rng.float(6, 14), from = rng.int(1, 3);
  const borrowOn = debt.find((t) => t.kind !== 'revolver')!.id;
  return {
    revenue, ebitda, debt, price: rng.chance(0.25) ? { share: rng.float(10, 90), premium: rng.float(0.1, 0.5), shares: (price * ebitda) / 60, debt: ebitda, cash: ebitda / 4 } : price,
    minCash: rng.chance(0.7) ? rng.float(0, ebitda / 4) : 0, dealFees: rng.float(0, 0.03), rollover: rng.chance(0.4) ? ebitda * rng.float(0.1, 1) : 0,
    management: rng.chance(0.5) ? { options: { share: rng.float(0.02, 0.15), strike: rng.float(0.8, 1.6) }, ...(rng.chance(0.5) ? { ratchet: [{ above: 1.5, share: 0.1 }, { above: 2.5, share: 0.2 }] } : {}) } : undefined,
    plan: {
      growth: wobble(-0.12, 0.18), margin: rng.chance(0.4) ? undefined : [ebitda / revenue, (ebitda / revenue) * rng.float(0.6, 1.2)], capex: wobble(0.01, 0.06), depreciation: wobble(0.01, 0.05), workingCapital: wobble(0, 0.25),
      intangibles: rng.chance(0.4) ? { amount: ebitda, years: rng.int(3, 15), deductible: rng.chance(0.5) } : undefined, managementFee: rng.chance(0.3) ? ebitda / 50 : 0, taxRate: rng.float(0.15, 0.35), baseRate: wobble(0.02, 0.06), cashRate: rng.chance(0.5) ? 0.02 : 0,
      interestOn: rng.pick(['opening', 'average']), interestLimit: rng.pick(['none', 'ebitda', 'ebit']), sweep: rng.pick([1, 1, 0.75, 0.5]),
    },
    exit: { year: rng.int(3, 8), multiple: rng.chance(0.5) ? rng.float(4, 14) : undefined, fees: rng.float(0, 0.03) }, covenants: [{ kind: 'leverage', limit: [7, 6] }, { kind: 'coverage', limit: 1.8 }],
    recap: rng.chance(0.35) ? { year: rng.int(2, 6), leverage: rng.float(3, 7), loan: loan('termB', { id: 'recap', name: 'Recap loan', discount: 0.01 }) } : undefined,
    addOns: rng.chance(0.35) ? [{ year: from, ebitda: ebitda / 10, multiple: rng.float(4, 8), fees: 0.02, synergies: ebitda / 100, ...(rng.chance(0.5) ? { borrow: { loan: borrowOn, turns: 3 } } : {}) }, { year: from + 1, ebitda: ebitda / 20, multiple: 5, revenue: revenue / 15 }] : undefined,
  };
}
/** Deals as people type them in, all of round numbers and many of them zero: no debt, no EBITDA, no tax, a sale for nothing. Amounts then meet exactly, which random ones never do. */
export function roundDeal(rng: Rng): LboInput {
  const pick = <T>(...xs: T[]): T => rng.pick(xs), ebitda = pick(10, 50, 100, 120, 250), kinds = rng.some(KINDS, rng.int(0, 3)), listed = { share: pick(20, 50), premium: pick(0, 0.2, 0.25), shares: ebitda / pick(4, 5), debt: pick(0, ebitda), cash: pick(0, ebitda / 2) };
  return {
    revenue: ebitda * pick(2, 4, 5, 10), ebitda, price: rng.chance(0.2) ? listed : pick(4, 6, 8, 10, 12.5), minCash: pick(0, 0, 10), dealFees: pick(0, 0, 0.02), rollover: pick(0, 0, ebitda), management: pick(undefined, undefined, { options: { share: pick(0, 0.1), strike: pick(0, 1) } }),
    debt: [...(rng.chance(0.5) ? [loan('revolver', { limit: pick(0, ebitda / 2) })] : []), ...kinds.map((k) => loan(k, { turns: pick(0, 1, 2, 3, 4), ...(rng.chance(0.4) ? { fee: 0, rate: pick(0, 0.05, 0.1, 0.2), pik: 0 } : {}) }))],
    plan: {
      growth: pick(0, 0, 0.05, 0.1, -0.1), margin: pick(undefined, undefined, 0.2, 0.1, 0, -0.05), capex: pick(0, 0.02, 0.05), depreciation: pick(0, 0.02, 0.05), workingCapital: pick(0, 0.1), taxRate: pick(0.25, 0.25, 0), cashRate: pick(0, 0.03),
      interestLimit: pick('none' as const, 'none' as const, 'ebitda' as const, 'ebit' as const), interestOn: pick('opening' as const, 'average' as const),
    },
    exit: { year: pick(1, 3, 5, 7), multiple: pick(undefined, undefined, 0, 5, 8, 10, 12.5), fees: pick(0, 0.02) }, covenants: rng.chance(0.4) ? [{ kind: pick('leverage' as const, 'coverage' as const, 'senior' as const, 'fixedCharge' as const), limit: pick(1, 2, 4, 6) }] : [],
    recap: rng.chance(0.15) ? { year: pick(1, 2, 3), leverage: pick(0, 3, 5), loan: loan('termB', { id: 'recap', name: 'Recap loan' }) } : undefined, addOns: rng.chance(0.15) ? [{ year: pick(1, 2), ebitda: 10, multiple: pick(5, 10) }] : undefined,
  };
}
/** The same deal a thousand times smaller: every amount of money, and the number of shares. Multiples, rates and years stay. */
export function smaller(d: LboInput, by = 1000): LboInput {
  const cut = <T extends object>(x: T, ...keys: (keyof T)[]): T => ({ ...x, ...Object.fromEntries(keys.filter((k) => typeof x[k] === 'number').map((k) => [k, (x[k] as number) / by])) });
  return {
    ...cut(d, 'revenue', 'ebitda', 'minCash', 'rollover'), price: typeof d.price === 'number' ? d.price : cut(d.price, 'shares', 'debt', 'cash'), debt: d.debt?.map((t) => cut(t, 'limit', 'amount')),
    plan: { ...cut(d.plan ?? {}, 'managementFee'), intangibles: d.plan?.intangibles && cut(d.plan.intangibles, 'amount') }, addOns: d.addOns?.map((a) => cut(a, 'ebitda', 'revenue', 'synergies')),
  };
}
