/**
 * "Which business is this?" Six made-up companies, and lines from the statements of one of them, a line at a time.
 * Every line is that company's own number, and so is everything said about the others, so a wrong guess can be answered with a fact.
 */
import type { Rich } from '~/core/exercise';
import { say } from '~/core/fmt';
import { last, roundStep } from '~/core/num';
import { Rng } from '~/core/rng';
import { industryOf, makeCompany } from '~/finance/company';
import { ratiosOf } from '~/finance/company/reading';
import { INDUSTRIES, TRADES } from '~/finance/company/trades';
import type { Company } from '~/finance/types';

export type ClueId = 'gross' | 'ebitda' | 'owed' | 'stock' | 'plant' | 'spent' | 'wears' | 'ahead' | 'research' | 'heads';
interface ClueKind {
  id: ClueId;
  label: string;
  /** What the number is a share of, when that is not in the label. */
  of?: string;
  read(c: Company): number;
  write(x: number): string;
  /** How far apart two companies are here, in steps that somebody would call a clear difference. */
  apart(a: number, b: number): number;
  /** Two companies side by side: `name` is the one that was guessed, `own` its number, and `seen` the one on the page. */
  tell(name: string, own: string, seen: string): Rich;
}

const NONE = 'none';
const steps = (one: number) => (a: number, b: number): number => Math.abs(a - b) / one;
/** For numbers where twice as much matters and ten more does not. */
const times = (nothing: number) => (a: number, b: number): number => Math.abs(Math.log((a + nothing) / (b + nothing))) / 0.7;
const pct = (x: number): string => (x >= 0.005 ? say(Math.round(x * 100) / 100, 'pct', 0) : x > 0.0005 ? 'under 1%' : NONE);
const days = (x: number): string => (x < 1 ? NONE : `${Math.round(x)} ${Math.round(x) === 1 ? 'day' : 'days'}`);
const perHead = (x: number): string => (x >= 1e6 ? `$${(x / 1e6).toFixed(1)}m` : `$${Math.round(x / 1000)},000`);
const ratio = (c: Company) => ratiosOf(last(c.history), c.history[c.history.length - 2]);

export const CLUES: readonly ClueKind[] = [
  { id: 'gross', label: 'Gross margin', read: (c) => ratio(c).grossMargin, write: pct, apart: steps(0.12), tell: (n, own, seen) => `${n} has a gross margin of ${own}. The margin on the page is ${seen}.` },
  { id: 'ebitda', label: 'EBITDA margin', read: (c) => ratio(c).ebitdaMargin, write: pct, apart: steps(0.08), tell: (n, own, seen) => `${n} keeps ${own} of its sales as EBITDA. This company keeps ${seen}.` },
  {
    id: 'owed', label: 'How long customers take to pay', read: (c) => ratio(c).dso, write: days, apart: steps(15),
    tell: (n, own, seen) => (own === NONE ? `${n} is paid on the spot. This company waits ${seen}.` : seen === NONE ? `${n} waits ${own} for its money. This company is paid on the spot.` : `${n} is paid in ${own}. This company is paid in ${seen}.`),
  },
  {
    id: 'stock', label: 'How long goods sit in stock', read: (c) => ratio(c).dio ?? 0, write: days, apart: steps(25),
    tell: (n, own, seen) => (own === NONE ? `${n} has nothing in stock. This company has ${seen} of goods.` : seen === NONE ? `${n} has ${own} of goods in stock. This company has none.` : `${n} has ${own} of goods in stock. This company has ${seen}.`),
  },
  { id: 'plant', label: 'Equipment and buildings', of: 'a year’s sales', read: (c) => last(c.history).bs.ppe / last(c.history).is.revenue, write: pct, apart: times(0.05), tell: (n, own, seen) => `${n} has equipment and buildings worth ${own} of a year’s sales. Here it is ${seen}.` },
  { id: 'spent', label: 'Capital spending', of: 'sales', read: (c) => ratio(c).capexPct, write: pct, apart: steps(0.06), tell: (n, own, seen) => `${n} puts ${own} of its sales into equipment each year. This company puts in ${seen}.` },
  { id: 'wears', label: 'Depreciation', of: 'sales', read: (c) => ratio(c).depPct, write: pct, apart: steps(0.04), tell: (n, own, seen) => `Depreciation takes ${own} of sales at ${n}, and ${seen} here.` },
  {
    id: 'ahead', label: 'Paid by customers in advance', of: 'a year’s sales', read: (c) => ratio(c).deferredRevenuePct, write: pct, apart: steps(0.06),
    tell: (n, own, seen) => (own === NONE ? `Customers of ${n} pay nothing in advance. Here they have paid ${seen} of a year’s sales.` : seen === NONE ? `Customers of ${n} have paid ${own} of a year’s sales in advance. Here nobody has.` : `Customers of ${n} have paid ${own} of a year’s sales in advance. Here it is ${seen}.`),
  },
  {
    id: 'research', label: 'Research and development', of: 'sales', read: (c) => ratio(c).rdPct, write: pct, apart: steps(0.05),
    tell: (n, own, seen) => (own === NONE ? `${n} does no research. This company spends ${seen} of its sales on it.` : seen === NONE ? `${n} spends ${own} of its sales on research. This company spends nothing.` : `${n} spends ${own} of its sales on research. This company spends ${seen}.`),
  },
  { id: 'heads', label: 'Sales for each person who works there', read: (c) => roundStep((last(c.history).is.revenue * 1e6) / c.employees, 1000), write: perHead, apart: times(1), tell: (n, own, seen) => `${n} sells ${own} for each person on its payroll. This company sells ${seen}.` },
];
const kind = (id: ClueId): ClueKind => CLUES.find((k) => k.id === id)!;
/** From here on a difference is large enough to rule a company out. */
const CLEAR = 1.5;

export interface Clue { id: ClueId; label: string; text: string }
export interface Who {
  seed: number;
  /** Six, in the order they are shown, from six industries. */
  companies: Company[];
  /** Which of them it is. */
  answer: number;
  /** In the order they come onto the page: each leaves as many companies in play as it can. */
  clues: Clue[];
}

/** How many of the six lines are on the page at the start. */
export const OPEN = 2;

const apart = (id: ClueId, a: Company, b: Company): number => { const k = kind(id); return k.apart(k.read(a), k.read(b)); };
const clueFor = (id: ClueId, c: Company): Clue => { const k = kind(id), text = k.write(k.read(c)); return { id, label: k.label, text: k.of && text !== NONE ? `${text} of ${k.of}` : text }; };

interface Reach { id: ClueId; /** Which of the other five this line rules out. */ out: boolean[]; n: number }

/** The four lines that say least and the two that say most, put in the order that keeps the most companies in play for as long as possible. */
function slowly(reach: readonly Reach[]): { order: Reach[]; left: number[] } {
  const pool = [...reach.slice(0, 4), ...reach.slice(-2)], order: Reach[] = [], left: number[] = [];
  let open = reach[0].out.map(() => true);
  while (pool.length) {
    const after = (r: Reach): number => open.filter((o, i) => o && !r.out[i]).length, next = pool.reduce((a, b) => (after(b) > after(a) ? b : a));
    pool.splice(pool.indexOf(next), 1);
    order.push(next);
    open = open.map((o, i) => o && !next.out[i]);
    left.push(open.filter(Boolean).length);
  }
  return { order, left };
}

export function makeWho(seed: number): Who {
  const rng = new Rng(seed), first = rng.fork('answer').pick(INDUSTRIES);
  let best: Who | null = null, least = Infinity;
  for (let turn = 0; turn < 120 && least > 0; turn++) {
    const at = rng.fork(`${turn}`), names = at.shuffle([first, ...at.some(INDUSTRIES.filter((i) => i !== first), 5)]);
    const companies = names.map((industry) => makeCompany(at.int(1, 1e9), { industry, business: at.pick(TRADES[industry].businesses).id, health: at.pick(['strong', 'steady'] as const) }));
    const answer = names.indexOf(first), it = companies[answer], others = companies.filter((c) => c !== it);
    const reach: Reach[] = CLUES.map(({ id }) => { const out = others.map((o) => apart(id, it, o) >= CLEAR); return { id, out, n: out.filter(Boolean).length }; }).filter((r) => r.n > 0).sort((a, b) => a.n - b.n || a.id.localeCompare(b.id));
    // A line that rules out nobody is only noise, so six useful ones are needed.
    if (reach.length < 6) continue;
    const { order, left } = slowly(reach), sure = others.map((_, i) => order.filter((r) => r.out[i]).length);
    // Fair when two lines speak against each of the others. Fun when three are still in play after the first two lines, and one after four.
    const doubt = sure.filter((n) => n < 2).length * 10 + Math.max(0, 3 - left[OPEN - 1]) * 3 + Math.max(0, 1 - left[OPEN + 1]) * 2 + (left[OPEN - 1] === 5 ? 1 : 0);
    if (doubt < least) { least = doubt; best = { seed, companies, answer, clues: order.map((r) => clueFor(r.id, it)) }; }
  }
  return best!;
}

/** What to say to a wrong guess: the line on the page where that company looks least like this one. Null when nothing on the page rules it out yet. */
export function replyTo(w: Who, guess: number, shown: number): Rich | null {
  const it = w.companies[w.answer], c = w.companies[guess];
  const worst = w.clues.slice(0, shown).map((k) => ({ id: k.id, by: apart(k.id, it, c) })).sort((a, b) => b.by - a.by)[0];
  if (!worst || worst.by < 0.9) return null;
  const k = kind(worst.id);
  return k.tell(c.name, k.write(k.read(c)), k.write(k.read(it)));
}

/** The companies that some line on the page rules out. */
export const ruledOut = (w: Who, shown: number): number[] => w.companies.flatMap((c, i) => (i !== w.answer && w.clues.slice(0, shown).some((k) => apart(k.id, w.companies[w.answer], c) >= CLEAR) ? [i] : []));

/** 1 for finding it with the two lines it opens with. Another line costs a little, and a wrong guess costs more. */
export const scoreWho = (shown: number, wrong: number): number => Math.max(0.2, 1 - 0.1 * Math.max(0, shown - OPEN) - 0.15 * wrong);

/** Everything side by side once it is over: a row for each line, a column for each company. */
export const sideBySide = (w: Who): { label: string; cells: string[] }[] => w.clues.map((c) => { const k = kind(c.id); return { label: k.of ? `${k.label}, of ${k.of}` : k.label, cells: w.companies.map((x) => k.write(k.read(x))) }; });

/** What settled it, and how companies like it make their money. */
export function afterWho(w: Who): { settled: Rich; about: Rich } {
  const it = w.companies[w.answer], others = w.companies.filter((c) => c !== it);
  const most = w.clues.map((c) => { const by = others.map((o) => apart(c.id, it, o)); return { c, near: Math.min(...by), n: by.filter((x) => x >= CLEAR).length }; }).sort((a, b) => b.n - a.n || b.near - a.near)[0];
  const line = `${most.c.label.toLowerCase()}, ${most.c.text}`;
  return {
    settled: most.n === 5 ? `One line would have been enough: ${line}. None of the other five comes close.` : `The line that says most is ${line}. It rules out ${['', 'one', 'two', 'three', 'four'][most.n]} of the other five.`,
    about: industryOf(it).about,
  };
}
