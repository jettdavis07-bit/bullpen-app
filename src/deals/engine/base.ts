/** What a mandate starts from: its company, what that is worth, who could buy it, and its luck. Worked out once for each mandate and then kept. */
import { list } from '~/core/fmt';
import { last, roundTo, sum } from '~/core/num';
import { Rng } from '~/core/rng';
import { buyersOf, earningsOf, worthOf, type AddBack, type Buyer } from '~/finance/company';
import { personFor } from '~/finance/company/names';
import { $ } from '~/drills/kit';
import { clone, type Base, type Extra, type Luck, type Spec, type State, type Suit } from './model';

const IDS: [RegExp, string][] = [[/^Pay of the owners/, 'pay'], [/^Yearly fee/, 'fee'], [/^Stock-based/, 'stock'], [/^Savings/, 'savings'], [/^Recruiting/, 'hiring'], [/^Lawyers/, 'lawyers']];
/** What there is to look at for each kind of line, before anybody has an opinion. */
const PROOFS: Record<string, (x: AddBack, years: number) => string> = {
  pay: (x) => `Payslips, and a survey of what hired managers earn in companies of this size. The difference is ${$(x.amount)}.`,
  fee: () => 'The contract between the company and the fund. It ends on the day of a sale.',
  stock: () => 'The shares were handed out to managers as part of their pay. No cash left the company.',
  savings: () => 'A plan on one page, dated last month. Nothing has been spent on it or saved by it yet.',
  hiring: (_, years) => `Bills for recruiters and severance. There is a line like it in each of the last ${years} years.`,
  lawyers: (_, years) => `Bills for contracts, permits and advice. There is a line like it in each of the last ${years} years.`,
  once: (x) => `One set of bills, all from the same few weeks. ${x.before ? `There is another set, for something else, from ${list(x.before)}.` : 'The years before have nothing like it.'}`,
};
export const idOf = (what: string): string => IDS.find(([re]) => re.test(what))?.[1] ?? 'once';
/** The lines on the owner's list. Each of them stands or falls whole: where only a part of the lawyers' bills will not come back, that part is a line of its own. */
function usualExtras(x: AddBack, years: number): Extra[] {
  const id = idOf(x.what), one: Extra = { id, what: x.what, amount: x.amount, accepted: x.accepted, proof: PROOFS[id](x, years), verdict: x.why };
  if (id !== 'lawyers') return [one];
  const usual: Extra = { ...one, amount: roundTo(x.amount - x.accepted, 1), accepted: 0, verdict: `The seller calls it one-time. There was a bill like it in each of the last ${years} years, so it is part of running the business.` };
  if (!x.accepted) return [usual];
  return [
    { id: 'sale', what: 'Lawyers for getting ready to sell', amount: x.accepted, accepted: x.accepted, proof: 'One bill, for putting the company’s papers in order. There has never been one like it.', verdict: 'It was for this sale, so it will not come back.' },
    { ...usual, what: 'Lawyers for everything else' },
  ];
}

/** What a buyer is like when the mandate says nothing about it: a rival talks more, a fund needs its lenders, a patient one is slow and sure. */
function usualSuit(b: Buyer, i: number, rng: Rng, used: Set<string>): Suit {
  const rival = b.kind === 'strategic' && /^It does the same work/.test(b.why), patient = /no date by which it must sell/.test(b.what), vote = /shareholders have to vote/.test(b.how), fund = b.kind === 'financial' && !patient;
  return {
    id: `b${i + 1}`, name: b.name, kind: b.kind, buyer: b, what: b.what, notes: [{ label: 'Why it would buy', value: b.why.split('. ')[0].replace(/\.$/, '') + '.' }, { label: 'What could stop it', value: b.worry }],
    person: { name: personFor(rng, used, null), role: b.kind === 'strategic' ? 'Head of acquisitions' : 'Partner' }, floor: b.opens.ev, limit: b.most.ev, form: { kind: 'cash' }, letter: 'price',
    talks: rival ? 0.06 : b.kind === 'strategic' ? 0.03 : 0.015, certain: vote ? 0.8 : fund ? 0.86 : 0.95, risk: vote ? 'Its own shareholders have to vote.' : fund ? 'It has to borrow a large part of the price, and no lender has signed yet.' : 'It has the money.',
    needs: fund ? 45 : 35, asks: fund ? 60 : 45, finish: vote ? 'Our board agrees to ask our shareholders' : rival ? 'An outside law firm finishes with your prices by customer' : fund ? 'Our lenders sign' : patient ? 'The families we invest for agree' : 'Our board meets and votes', keeps: !rival, promise: rival ? 'It would run the company from its own head office.' : patient ? 'It would keep the managers, the name and the place.' : fund ? 'It would keep the managers and buy smaller companies.' : 'It would keep the company as a unit of its own.', state: 'on the list', ...(rival ? { rival } : {}),
  };
}

function drawn(seed: number): Luck {
  const rng = new Rng(seed).fork('luck');
  return { leak: rng.float(0.3, 0.9), close: rng.float(0, 1), goal: rng.next(), shares: rng.float(-0.2, 0.2, 2), claim: 0, drops: null, calm: false };
}

const made = new Map<string, Base>();
export function baseOf(spec: Spec): Base {
  const key = `${spec.id}|${spec.seed}`, found = made.get(key);
  if (found) return found;
  const company = spec.company(), buyers = buyersOf(company), worth = worthOf(company), e = earningsOf(company), { bs } = last(company.history), rng = new Rng(spec.seed).fork('people outside'), used = new Set<string>();
  const usual = bs.receivables + bs.inventory + bs.prepaid - bs.payables - bs.accrued - bs.deferredRevenue;
  const base: Base = {
    company, buyers, worth, multiple: roundTo(worth.multiple, 1), ebitda: worth.ebitda, books: roundTo(e.reported, 1), extras: spec.extras(e.addBacks.flatMap((x) => usualExtras(x, company.history.length)), company),
    suits: spec.suits(buyers.map((b, i) => usualSuit(b, i, rng, used)), company), luck: { ...drawn(spec.seed), ...spec.luck },
    debt: roundTo(sum(company.capital.debt.map((d) => d.amount)), 1), cash: roundTo(bs.cash, 1), months: spec.season.map((k) => roundTo(usual * k, 1)), onTheDay: roundTo(usual * spec.onTheDay, 1),
  };
  made.set(key, base);
  return base;
}

export function begin(spec: Spec, quiet: boolean): State {
  const base = baseOf(spec);
  return {
    spec, base, luck: base.luck, quiet, day: 0, trust: spec.trust, secret: 0.02, leaked: false, kept: [], shown: base.books, told: null, spoke: null, conceded: 0, doubt: 0, suits: base.suits.map(clone), guess: null,
    chosen: null, second: null, bid: null, off: 0, alone: 0, peg: 0, guard: 'escrow', notes: {}, over: null, end: '', marks: { right: 0, of: 0 }, after: [], effects: [],
  };
}
