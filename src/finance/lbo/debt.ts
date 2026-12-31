/** The layers of debt in a buyout, from first in line to last, with terms to start from. The terms are for teaching: real ones move with the market. */
import type { DebtKind, Tranche } from './types';

export interface KindInfo {
  name: string;
  /** Inside a sentence: "still owed on the revolver". */
  word: string;
  /** What it is and who it suits, in a sentence or two. */
  what: string;
  /** Counted as senior debt. */
  senior: boolean;
  usual: Omit<Tranche, 'id' | 'name' | 'kind'>;
}

/** First to be repaid at the top. Premiums for repaying notes in the first two years stand for a make-whole payment, which covers interest the holder loses. */
export const DEBT_KINDS: Readonly<Record<DebtKind, KindInfo>> = {
  revolver: {
    name: 'Revolver', word: 'the revolver', senior: true, what: 'A credit line. The company draws on it when cash is short and pays it back as soon as it can. It is usually empty on the day of the deal.',
    usual: { rate: { spread: 0.03 }, unusedFee: 0.005, fee: 0.02, term: 5 },
  },
  termA: {
    name: 'Term loan A', word: 'term loan A', senior: true, what: 'A loan that banks hold themselves. It is among the cheapest debt, and a good part of it has to be repaid every year.',
    usual: { rate: { spread: 0.03 }, repay: [0.05, 0.1, 0.15, 0.2, 0.25, 0.25], sweep: true, fee: 0.02, term: 6 },
  },
  termB: {
    name: 'Term loan B', word: 'term loan B', senior: true, what: 'A loan sold to funds. Only about 1% has to be repaid each year, spare cash pays off more, and the rest falls due at the end.',
    usual: { rate: { spread: 0.04 }, repay: 0.01, sweep: true, fee: 0.02, term: 7 },
  },
  unitranche: {
    name: 'Unitranche', word: 'the unitranche', senior: true, what: 'One loan from a private credit fund in place of a senior and a junior one, at a rate between the two.',
    usual: { rate: { spread: 0.055 }, repay: 0.01, sweep: true, fee: 0.025, term: 6 },
  },
  secondLien: {
    name: 'Second lien loan', word: 'the second lien loan', senior: true, what: 'It has a claim on the same assets as the loans above it, and is paid out of them second. The rate is higher for that reason.',
    usual: { rate: { spread: 0.075 }, call: [0.02, 0.01], fee: 0.025, term: 8 },
  },
  seniorNotes: {
    name: 'Senior notes', word: 'the senior notes', senior: true, what: 'Bonds with a fixed rate. Nothing is repaid until they fall due, and paying them back in the first few years costs extra.',
    usual: { rate: 0.08, call: [0.09, 0.065, 0.04, 0.02], fee: 0.025, term: 8 },
  },
  subNotes: {
    name: 'Subordinated notes', word: 'the subordinated notes', senior: false, what: 'Bonds that are paid only after all the senior debt, so they carry more interest.',
    usual: { rate: 0.1, call: [0.14, 0.095, 0.05, 0.025], fee: 0.025, term: 8 },
  },
  mezzanine: {
    name: 'Mezzanine debt', word: 'the mezzanine debt', senior: false, what: 'Debt just above the equity. Part of its interest is added to the loan in place of being paid in cash, and it often comes with a small share of the equity.',
    usual: { rate: 0.08, pik: 0.04, call: [0.03, 0.02, 0.01], fee: 0.025, term: 8 },
  },
  sellerNote: {
    name: 'Seller note', word: 'the seller note', senior: false, what: 'The seller lends the buyer part of the price and waits behind the other lenders to be paid back. Many smaller deals have one.',
    usual: { rate: 0.06, term: 6 },
  },
};

/** A loan with the usual terms for its kind and anything you change. A term that is undefined stays as usual. The id is the kind unless you give one, which two loans of a kind need. */
export const loan = (kind: DebtKind, terms: Partial<Omit<Tranche, 'kind'>> = {}): Tranche => ({ id: kind, name: DEBT_KINDS[kind].name, kind, ...DEBT_KINDS[kind].usual, ...Object.fromEntries(Object.entries(terms).filter(([, x]) => x !== undefined)) });

export const wordFor = (t: Pick<Tranche, 'kind' | 'name'>): string => (t.name === DEBT_KINDS[t.kind].name ? DEBT_KINDS[t.kind].word : t.name);

/** What it lends on day one. */
export const amountOf = (t: Tranche, ebitda: number): number => t.amount ?? (t.turns ?? 0) * ebitda;
export const isSenior = (t: Pick<Tranche, 'kind' | 'senior'>): boolean => t.senior ?? DEBT_KINDS[t.kind].senior;
/** The part of the equity that comes with a loan. Nobody gives warrants for a loan of nothing. */
export const warrantsOf = (t: Tranche, ebitda: number): number => (amountOf(t, ebitda) > 0 ? t.warrants ?? 0 : 0);
/** Shares out a loss among lenders. Whoever is last in line bears it first: the junior ones, and of those the last in the list. */
export function bear(loss: number, claims: readonly number[], loans: readonly Pick<Tranche, 'kind' | 'senior'>[]): number[] {
  const out = claims.map(() => 0);
  for (const i of loans.map((_, k) => k).sort((a, b) => Number(isSenior(loans[a])) - Number(isSenior(loans[b])) || b - a)) { out[i] = Math.min(Math.max(0, loss), claims[i]); loss -= out[i]; }
  return out;
}
/** What a floating or fixed loan costs in cash when the base rate is this. */
export const rateOf = (rate: Tranche['rate'], base: number): number => (typeof rate === 'number' ? rate : Math.max(base, rate.floor ?? 0) + rate.spread);
