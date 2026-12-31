/** Stage two: which companies to compare it with, what it could sell for, and the number the owner is told. */
import { list } from '~/core/fmt';
import { last, mean, median, percentile, roundStep, roundTo } from '~/core/num';
import type { Block, ChartSpec } from '~/core/exercise';
import { dateOf } from '../dates';
import { fundPays, pastDealsOf, peersOf, usualEbitda, type PastDeal } from '~/finance/company';
import { $, fact, facts, field, pct, solution, step as work, trap, x as times } from '~/drills/kit';
import { heldAgainst } from '../market';
import { costsOf, rateOf } from '../money';
import { after, effect, inWords, line, wordsFor, type Base, type State, type Step } from '../model';

interface Range { low: number; high: number; from: 'deals' | 'peers'; /** The sales that count. */ counts: readonly PastDeal[]; /** Sales that lenders pushed for, which do not. */ forced: number }
const ranges = new WeakMap<Base, Range>();
/** The middle half of past deals that were not forced, as multiples a person can work with. Old ones and those next door stay in: with five or six to go by, taking them out as well makes the range jump about, and moves it away from the price more often than towards it. Listed peers stand in where there are too few. */
export function pastRange(b: Base): Range {
  const known = ranges.get(b);
  if (known) return known;
  const all = pastDealsOf(b.company), counts = all.filter((d) => !/forced/.test(d.careful ?? '')), from = counts.length > 2 ? 'deals' : 'peers', xs = from === 'deals' ? counts.map((d) => d.evEbitda) : peersOf(b.company).filter((p) => p.belongs).map((p) => p.evEbitda);
  const found: Range = { low: roundTo(percentile(xs, 0.25), 1), high: roundTo(percentile(xs, 0.75), 1), from, counts, forced: all.length - counts.length };
  ranges.set(b, found);
  return found;
}
/** What the business is worth to anybody, on the EBITDA in the book. The number a banker would call fair. */
export const fairOf = (s: State): number => s.base.worth.ev + (s.shown - s.base.ebitda) * s.base.multiple;
/** A range that a banker can stand behind, around what the business is worth. */
const FROM = 0.95, TO = 1.1;
/** Why that range lies outside the middle half of past deals, when it does: what those companies had more or less of, or how little the sales can say. */
export function apartOf(s: State): string | null {
  const { low, high, from, counts } = pastRange(s.base), at = (fairOf(s) * (FROM + TO)) / 2 / s.shown, side = at < low ? 1 : at > high ? -1 : 0;
  if (from === 'peers' || !side) return null;
  const c = s.base.company, { ebitda } = usualEbitda(c), theirs = (f: (d: PastDeal) => number): number => median(counts.map(f)), size = (theirs((d) => d.ebitda) / ebitda) ** side, noted = counts.filter((d) => d.careful).length;
  const growth = side * (theirs((d) => d.growth) - mean(c.drivers.growth.slice(0, 3))), margin = side * (theirs((d) => d.margin) - ebitda / last(c.history).is.revenue);
  const why = [growth > 0.004 && (side > 0 ? 'were growing faster' : 'were growing more slowly'), margin > 0.008 && `kept ${side > 0 ? 'more' : 'less'} of each dollar of sales`, size > 1.6 && `were ${size > 2.5 ? 'much ' : ''}${side > 0 ? 'larger' : 'smaller'}`].filter((x): x is string => !!x);
  return `Most of the past deals brought ${side > 0 ? 'more' : 'less'} than that, ${times(low)} to ${times(high)} in the middle half. ${why.length ? `Those companies ${list(why)}.` : noted * 2 > counts.length ? `${inWords(noted, true)} of the ${inWords(counts.length)} have a note beside them, so they count for less.` : `With only ${inWords(counts.length)} of them to go by, a small gap says little.`}`;
}
const tidy = (x: number): number => roundStep(x, x > 200 ? 5 : 1);

const peerPage = (b: Base): Block => ({ type: 'table', head: ['', 'Revenue', 'Growth', 'Margin', 'EV/EBITDA', 'Debt/EBITDA'], rows: peersOf(b.company).map((p) => [p.company.name, $(p.revenue, 0), pct(p.growth, 0), pct(p.margin, 0), times(p.evEbitda), times(p.debtToEbitda)]), note: peersOf(b.company).filter((p) => /^It has agreed to be bought/.test(p.why)).map((p) => `**${p.company.name}.** ${p.why.split('. ')[0]}.`).join(' ') || undefined });
/** With what there is to say against some of them, because a price without its story misleads. */
const dealPage = (b: Base): Block => { const all = pastDealsOf(b.company), odd = all.filter((d) => d.careful); return { type: 'table', head: ['Company sold', 'When', 'Buyer', 'Price', 'EV/EBITDA'], rows: all.map((d) => [d.target, dateOf(d.date), d.buyer, $(d.ev, 0), times(d.evEbitda)]), ...(odd.length ? { note: odd.map((d) => `**${d.target}.** ${d.careful}`).join(' ') } : {}) }; };
/** What the EBITDA in the book comes to at the multiple of the business, and why that multiple is not the one of its peers. */
const placeOf = (s: State): string => `At ${times(s.base.multiple)}, the ${$(s.shown)} of EBITDA in the book makes the business worth about ${$(tidy(fairOf(s)), 0)}. ${s.base.worth.say.slice(s.base.worth.say.indexOf('That is '))}`;
function field4(s: State): ChartSpec {
  const extra = s.shown - s.base.ebitda, k = s.shown / s.base.ebitda;
  return { kind: 'football', title: `On EBITDA of ${$(s.shown)}`, unit: 'usdm', rows: s.base.worth.ways.map((w) => { const [low, high] = w.id === 'buyout' ? [fundPays(s.base.company, 0.25, extra) ?? w.low, fundPays(s.base.company, 0.2, extra) ?? w.high] : [w.low * k, w.high * k]; return { label: w.label, low: tidy(low), high: tidy(high) }; }) };
}

export const pitch: Step[] = [
  {
    id: 'pitch.peers', stage: 'pitch', title: 'Who it is like',
    arrive: (s) => { s.day += 5; },
    lines: (s) => wordsFor(s, 'pitch.peers', () => [
      line('theo', 'The database gave me eight listed companies. Two or three of them are in there because a computer thinks they are similar.'),
      line('dana', 'Take out whatever trades on something other than its business. A takeover offer, debt of five times EBITDA or more, eight times our sales or more, a different trade altogether.'),
    ]),
    papers: (s) => [{ id: 'peers', kind: 'page', title: 'Listed companies', blocks: [peerPage(s.base)] }],
    ask: (s) => {
      // Those that only share an industry are neither right nor wrong, so nobody is asked about them.
      const all = peersOf(s.base.company), maybe = all.filter((p) => p.fit === 'loose'), peers = all.filter((p) => p.fit !== 'loose'), yes = peers.filter((p) => p.belongs), mid = median(all.filter((p) => p.belongs).map((p) => p.evEbitda)), pencil = list(maybe.map((p) => p.company.name));
      return {
        kind: 'task', skills: ['val.comps', 'val.multiples'], level: 2,
        task: {
          kind: 'choice', many: true, prompt: `Which of these belong next to ${s.base.company.name}? Pick every one that does.${maybe.length ? ` ${pencil} ${maybe.length === 1 ? 'is in the same industry and a different line of work, so Dana has already put it' : 'are in the same industry and in different lines of work, so Dana has already put them'} in pencil.` : ''}`, show: [peerPage(s.base)],
          options: peers.map((p) => ({ text: `**${p.company.name}** ${p.does}.`, correct: p.belongs || undefined, why: p.why })),
          hints: ['Ask what each one sells and who pays for it. Then ask whether its price today is about its business.', 'A company that is being bought, one that is drowning in debt, one that is many times larger and one from another trade all have multiples that say something else.'],
          solution: solution(`${inWords(yes.length, true)} of the ${inWords(peers.length)} ${yes.length === 1 ? 'belongs' : 'belong'}. ${maybe.length ? `With ${maybe.length === 1 ? 'the one' : `the ${inWords(maybe.length)}`} in pencil, the` : 'Their'} median is ${times(mid)} EBITDA.`, peers.map((p) => work(`**${p.company.name}**${p.belongs ? '' : ' does not belong'}. ${p.why}`)), 'A peer earns its money the same way, and its price today says something about that business.', 'I look for companies that sell similar things to similar customers, and I leave out any whose price is being set by something else, such as a takeover offer.'),
        },
      };
    },
    then: (s) => after(s, 'pitch.peers:after', () => []),
  },
  {
    id: 'pitch.value', stage: 'pitch', title: 'What it could sell for',
    arrive: (s) => { s.day += 1; },
    lines: (s) => wordsFor(s, 'pitch.value', () => [line('dana', 'Listed companies say what a small piece costs on a Tuesday. Past deals say what somebody paid for all of it. Put a range on ours, and then tell me what the owner would have left.')]),
    papers: (s) => [{ id: 'deals', kind: 'page', title: 'Past deals', blocks: [dealPage(s.base)] }],
    ask: (s) => {
      const { low, high, from, forced, counts } = pastRange(s.base), noted = counts.some((d) => d.careful), few = `because ${inWords(counts.length)} are few enough already`, { debt, cash } = s.base, e = s.shown, a = roundTo(low * e, 1), b = roundTo(high * e, 1), mid = roundTo((a + b) / 2, 1), left = roundTo(mid - debt + cash, 1);
      return {
        kind: 'task', skills: ['val.precedents', 'ev.bridge'], level: 2,
        task: {
          kind: 'number', prompt: `${from === 'peers' ? 'The middle half of the peers trades at' : `${forced ? `Leave out the ${forced === 1 ? 'sale that was' : `${inWords(forced)} sales that were`} forced${noted ? `. The others stay in, notes and all, ${few}. The` : ', and the'}` : noted ? `All of them stay in, notes and all, ${few}. The` : 'The'} middle half of past deals came in at`} **${times(low)} to ${times(high)}** EBITDA. The book will say ${$(e)}. What range of enterprise value is that, and what would the sellers have at the middle of it, before fees and taxes?`,
          show: [facts([fact('EBITDA in the book', e, 'usdm'), fact('Low multiple', low, 'x'), fact('High multiple', high, 'x'), fact('Debt', debt, 'usdm'), fact('Cash', cash, 'usdm')])],
          fields: [
            field('low', 'Low end', a, 'usdm', { traps: [trap(roundTo(low * s.base.books, 1), 'That uses the EBITDA in the books. The book for buyers shows the adjusted one.')] }),
            field('high', 'High end', b, 'usdm', { traps: [trap(roundTo(high * s.base.books, 1), 'That uses the EBITDA in the books. The book for buyers shows the adjusted one.')] }),
            field('left', 'Left for the sellers at the middle', left, 'usdm', { traps: [trap(mid, 'That is the price of the whole business. The lenders are paid out of it first.'), trap(roundTo(mid + debt - cash, 1), 'That is the walk the other way. Going down to the sellers, debt comes off and cash is added.'), trap(roundTo(mid - debt - cash, 1), 'The cash belongs to the sellers, so it is added.')] }),
          ],
          hints: ['A multiple of EBITDA gives the value of the whole business, lenders included.', 'From the middle of the range, pay back the debt and add the cash.'],
          solution: solution(`${$(a)} to ${$(b)} for the business, and about ${$(left)} for the sellers at the middle.`, [
            work('The low end.', `${times(low)} * ${$(e)} = ${$(a)}`), work('The high end.', `${times(high)} * ${$(e)} = ${$(b)}`), work('The middle of the two.', `(${$(a)} + ${$(b)}) / 2 = ${$(mid)}`),
            work('Lenders come first, and the cash stays with the sellers.', `${$(mid)} - ${$(debt)} + ${$(cash)} = ${$(left)}`),
          ], 'A multiple prices the whole business. The owners get what is left after the debt, plus the cash.', 'Similar companies sold for a range of multiples. I put that on adjusted EBITDA to get enterprise value, then take off debt and add cash to say what the owners would get.'),
        },
      };
    },
    then: (s) => after(s, 'pitch.value:after', () => []),
  },
  {
    id: 'pitch.number', stage: 'pitch', title: 'The number you say out loud',
    arrive: (s) => { s.day += 4; },
    lines: (s) => wordsFor(s, 'pitch.number', () => [
      line('hollis', 'I once told a man forty million over lunch. He had spent it by dinner. When the letters said thirty-four, he looked at me as if I had taken six out of his coat.'),
      line('renata', 'Other banks are talking to them too, and one of them will say something bigger. Give me a range. Top and bottom. You will be hearing it again.'),
    ]),
    papers: (s) => [{ id: 'field', kind: 'page', title: 'What it could be worth', blocks: [{ type: 'chart', chart: field4(s) }, { type: 'text', text: placeOf(s) }, ...(apartOf(s) ? [{ type: 'text' as const, text: apartOf(s)! }] : [])] }],
    ask: (s) => {
      const fair = fairOf(s), size = fair > 200 ? 5 : 1, { debt, cash } = s.base, past = pastRange(s.base), to = (k: number): number => roundStep(fair * k, size), top = past.high * s.shown, bottom = past.low * s.shown;
      return {
        kind: 'set', prompt: `What do you tell ${s.spec.client.short} the company could sell for?`,
        dials: [{ id: 'low', label: 'From', unit: 'usdm', value: to(FROM), min: to(0.6), max: to(1.7), step: size, decimals: 0 }, { id: 'high', label: 'To', unit: 'usdm', value: to(TO), min: to(0.6), max: to(1.7), step: size, decimals: 0 }],
        work: ({ low, high }) => {
          const mid = (low + high) / 2, left = mid - debt + cash - mid * rateOf(s) - costsOf(s);
          return {
            out: [{ label: 'Middle of the range', value: mid, unit: 'usdm' }, { label: 'Times EBITDA', value: mid / s.shown, unit: 'x', strong: true }, { label: 'What the sellers would keep, before tax', value: left, unit: 'usdm' }],
            say: mid > top ? `The middle is ${times(roundTo(mid / s.shown, 1))}. Three out of four past deals stopped at ${times(past.high)} or below.` : mid < bottom ? `The middle is ${times(roundTo(mid / s.shown, 1))}. Three out of four past deals brought ${times(past.low)} or more.` : `The middle is inside what buyers paid for companies like this, ${times(past.low)} to ${times(past.high)}.`,
            ...(low >= high ? { stop: 'The first number has to be below the second.' } : (high - low) / mid > 0.4 ? { stop: 'A range this wide tells nobody anything. Bring the ends closer together.' } : {}),
          };
        },
      };
    },
    tries: (s) => { const fair = fairOf(s), size = fair > 200 ? 5 : 1, at = (a: number, b: number): { scene: string; values: Record<string, number> } => ({ scene: 'pitch.number', values: { low: roundStep(fair * a, size), high: roundStep(fair * b, size) } }); return [at(FROM, TO), at(0.72, 0.85)]; },
    usual: (s) => { const fair = fairOf(s), size = fair > 200 ? 5 : 1; return { scene: 'pitch.number', values: { low: roundStep(fair * FROM, size), high: roundStep(fair * TO, size) } }; },
    then: (s, m) => {
      const { low, high } = m.values!, ratio = (low + high) / 2 / fairOf(s), who = s.spec.client.short;
      s.told = { low, high }; s.notes.ratio = ratio;
      if (ratio > 1.14) { effect(s, 'trust', 6, () => `${who} liked that number.`); after(s, 'pitch.number:high', () => [line('renata', 'We have the mandate. You also have a number to live up to.')]); }
      else if (ratio < 0.92) { effect(s, 'trust', -9, () => `${who} had expected more, and asked why.`); after(s, 'pitch.number:low', () => [line('renata', 'They signed with us because Hollis asked them to. Low is safe for us. It is not advice.')]); }
      else { effect(s, 'trust', 3, () => `${who} asked where the number came from, and you could say.`); after(s, 'pitch.number:fair', () => [line('hollis', 'You showed them where it came from. That is the part they will remember when somebody waves a bigger one at them.')]); } after(s, 'pitch.number:tax', () => [line('dana', 'That was before tax. The company pays its own taxes, so a sale of everything it owns would be taxed twice, once in the company and again when the money reaches the owners. So we ask every buyer for a price for the shares.')]);
    },
    did: (_, m) => `You said ${$(m.values!.low)} to ${$(m.values!.high)}.`,
    instead: (_, m) => `Say ${$(m.values!.low)} to ${$(m.values!.high)}.`,
    because: ({ at, move, mine, theirs, money }) => {
      const { low } = move.values!, best = Math.max(0, ...mine.suits.map((y) => y.last?.worth ?? y.first?.worth ?? 0)), who = at.spec.client.short;
      if (Math.abs(money) < 0.05) return best >= low ? 'The offers came in at or above the low end, so nobody had to explain anything. Another number would have brought the same money.' : `The offers came in below ${$(low)}. ${who} was disappointed and still listened, because the rest of the work was good.`;
      if (money > 0 && best >= low) return `The number did no harm by itself. With another one ${who} would have stopped following advice by the end, and this time that would have been better by about ${$(money)}. That says more about the advice than about the number.`;
      if (money > 0) return `The offers came in below the ${$(low)} you had named. ${who} stopped following advice after that, and it cost about ${$(money)}.`;
      return `With another number, ${who} would have stopped listening by the end, and had about ${$(-money)} less. ${theirs.over === 'unsold' ? 'There would have been no sale.' : ''}`.trim();
    },
    lost: ({ at, move, mine, own, theirs }, other) => {
      const { low } = move.values!, who = at.spec.client.short, sold = theirs?.over === 'sold', offers = mine.suits.flatMap((y) => (y.last ? [heldAgainst(mine, y.last.worth, false)] : y.first ? [heldAgainst(mine, y.first.worth, true)] : []));
      if (mine.notes.refused) return `${who} had been told ${$(low)} at the least, and would not sign for less. ${sold && own.over === 'unsold' ? 'The number that won the mandate lost the sale. ' : ''}${other}`;
      if (!offers.length) return other;
      return Math.max(...offers) < low ? `The offers came in below ${$(low)}, and ${who} believed you less after that. ${other}` : sold ? other : `The offers came in at or above the low end, so the number did no harm by itself. ${other}`;
    },
  },
];
