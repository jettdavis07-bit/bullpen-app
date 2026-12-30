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
