/** Stage eight: one buyer alone with the company, the working capital peg, what is held back, the phone call two days before signing, and the wire. */
import { roundTo } from '~/core/num';
import { pegChart } from '~/finance/structure';
import { $, fact, facts, field, pct, solution, step as work, trap } from '~/drills/kit';
import { bidFrom, LATE, PASSED_ON, snagCost, takeOff, TRIES, WONDER_LATE } from '../market';
import { closing as closingOf, costsOf, HELD, heldOf, INSURANCE, pegs, rateOf, UNDERWRITING, wireOf } from '../money';
import { after, effect, inWords, less, line, owner, them, wordsFor, type State, type Step, type Suit } from '../model';
import { maybeLeak } from './bids';

/** A runner-up waits this many days for the phone to ring. */
export const WAITS = 45;
/** What the runner-up offers when the first one has fallen through, against its own final bid. */
export const SECOND_WARM = 0.97;
export const SECOND_COLD = 0.9;
/** Above this price for the shares, in millions, buyer and seller show a sale to the antitrust agencies and wait thirty days. This is the line since February 17, 2026, and it moves every February. */
const FILING = 133.9;
/** The part of an unfounded demand that has to be paid when there is nobody else to sell to. */
const CORNERED = 0.5;

/** What the buyer asks for two days before signing: what it found, a little for the surprise, and what it hopes to get for nothing. */
export function demand(s: State): { just: number; ask: number; found: boolean; moved: number } {
  const found = !!s.notes.hidden, moved = s.notes.moved ?? 0, just = roundTo((found ? snagCost(s) * (1 + LATE) : 0) + moved, 1), tries = s.bid!.headline * TRIES * (s.alone / 30);
  if (s.chosen!.proud) return { just, ask: just, found, moved };
  return { just, ask: Math.max(0.5, roundTo(just + (found ? snagCost(s) * WONDER_LATE : 0) + tries, 1)), found, moved };
}
/** The weeks that a buyer asks for on top, when it was given fewer days than it needs. */
const extension = (x: Suit, days: number): number => Math.max(0, Math.ceil((x.needs - days) / 7));
const more = (weeks: number): string => (weeks === 1 ? 'one more week' : `${inWords(weeks)} more weeks`);
/** How long a buyer is alone with the company in the end, when it is given this many days. */
const inAll = (x: Suit, days: number): number => days + 7 * extension(x, days);
const GIVEN = [30, 45, 60];
/** The days alone that have not passed yet. An extension has been counted when it was given. */
const ahead = (s: State): number => s.alone - (s.notes.extended ?? 0);
/** How long the lawyers take before the last call, and what a falling market is worth to the buyer by then. */
const lawyers = (s: State): number => Math.max(2, Math.round(ahead(s) * 0.5) - 5);
function movedBy(s: State, day: number): number {
  const { market } = s.spec, fell = market ? 1 - market(day) / market(s.notes.bidOn ?? day) : 0;
  return fell > 0.005 ? roundTo(s.bid!.headline * fell * PASSED_ON, 1) : 0;
}
const warm = (s: State): boolean => !!s.second && !s.notes.cold && s.alone <= WAITS;
/** What each answer to the demand costs. */
export function settle(s: State, how: string): { off: number; days: number } {
  const { just, ask } = demand(s);
  if (how === 'give') return { off: ask, days: 0 };
  if (how === 'split') return { off: roundTo((ask + just) / 2, 1), days: 3 };
  if (s.chosen!.proud) return { off: ask, days: 25 };
  return warm(s) ? { off: just, days: 5 } : { off: just + roundTo((ask - just) * (s.notes.hidden ? 1 : CORNERED), 1), days: 12 };
}
function fallThrough(s: State, why: string, days: number, reason: 'close' | 'proud' = 'close'): void {
  const x = s.chosen!, y = s.second, ready = warm(s);
  x.state = 'out'; x.why = why; s.notes.fell ||= reason === 'proud' ? 2 : 1; // the last page tells of the buyer that was chosen, so the first reason stays
  if (!y) { s.over = 'unsold'; s.end = `${x.name} was gone, and there was nobody else to call. ${why}`; return; }
  const { market } = s.spec, b = bidFrom(y, y.last!.worth * (ready ? SECOND_WARM : SECOND_COLD) * (market ? market(s.day) / market(s.notes.bidOn ?? s.day) : 1), true);
  s.notes.bidOn = s.day;
  s.chosen = y; y.state = 'chosen'; s.second = null; s.bid = b; s.alone = 30; s.notes.extended = 0; s.notes.only = 1;
  effect(s, 'days', days, () => `${x.name} is out. ${why}`);
  effect(s, 'money', roundTo(b.worth - x.last!.worth, 1), () => `${y.name} is still interested, at ${$(b.headline)}. It knows why you are calling.`);
}
/** Where the last three months stand, next to the whole year. */
const lately = (s: State): string => { const { year, quarter } = pegs(s.base); return Math.abs(quarter - year) < 0.05 ? 'It is almost flat.' : `The last three months are ${quarter > year ? 'above' : 'below'} the average of the year.`; };
const moves = (x: number): string => (Math.abs(x) < 0.05 ? 'nothing' : $(roundTo(x, 1)));
const PEGS: Record<string, [did: string, instead: string]> = { year: ['asked for the average of twelve months, with the chart', 'Ask for the average of twelve months, with the chart.'], quarter: ['took the buyer’s number', 'Take the buyer’s number.'], lowest: ['asked for the lowest month', 'Ask for the lowest month.'] };
const TERMS: Record<string, [did: string, instead: string]> = { 30: ['gave it 30 days', 'Give it 30 days.'], 45: ['gave it 45 days', 'Give it 45 days.'], 60: ['gave it 60 days', 'Give it 60 days.'] };
/** By one adviser’s count about two signed letters in three close on their first terms. */
const RARE = ' Most signed letters close on the terms that are in them, so a call like this is the exception.';
/** What "no" comes to when a part of the demand is true: an offer for that part. Null when nothing in it is, and for a buyer that asks for nothing else. */
const truly = (s: State): string | null => { const { just, found } = demand(s); return s.chosen!.proud || just < 0.05 ? null : found ? 'what was true' : 'what the market had done to the price'; };
const ANSWERS: Record<string, [did: string, instead: string]> = { hold: ['said no, and sent the file', 'Say no, and send the file.'], split: ['met it in the middle', 'Meet it in the middle.'], give: ['gave it what it asked for', 'Give it what it asks for.'] };
/** The same three answers to a buyer that asks for what is true and nothing on top. */
const PLAIN: typeof ANSWERS = { ...ANSWERS, hold: ['said no', 'Say no.'], split: ['offered it half', 'Offer it half.'] };
const answered = (s: State, how: string): [did: string, instead: string] => (s.chosen!.proud ? PLAIN : ANSWERS)[how];
const GUARDS: Record<string, [did: string, instead: string]> = { escrow: ['left a tenth of the price in escrow', 'Leave a tenth of the price in escrow.'], insurance: ['had the promises insured', 'Have the promises insured.'] };

/** What a month, six weeks and two months mean for whoever came second, if anybody did. */
function waits(s: State): [id: string, note: string][] {
  const y = s.second;
  if (!y) return [['30', 'A month. There is nobody else to call, so the calendar is the only thing that keeps it honest.'], ['45', 'Six weeks. The last two are for thinking of things to ask for.'], ['60', 'Two months. That is a long time to look for reasons to pay less.']];
  return [['30', `A month. ${y.name} ${s.notes.cold ? 'has been told that it is over, and might still pick up the phone' : 'will still take our call'}.`], ['45', `Six weeks. ${y.name} ${s.notes.cold ? 'will have stopped thinking about us' : 'will take our call, a little cooler'}.`], ['60', 'Two months. By then everybody else has bought something.']];
}

export const close: Step[] = [
  {
    id: 'close.terms', stage: 'close', title: 'Alone with one buyer',
    arrive: (s) => { s.day += 4; },
    lines: (s) => wordsFor(s, 'close.terms', () => [
      line('dana', `${s.chosen!.name} wants ${s.chosen!.asks} days in which we talk to nobody else. That is called exclusivity, and it goes into the letter of intent. The price in that letter binds nobody yet, but the days do. Once we sign, every other customer has to leave the store.`),
      line('renata', 'How long do they need, and how long do they want? Those are two numbers, and they have sent us both.'),
    ]),
    papers: (s) => { const x = s.chosen!; return [{ id: 'plan', kind: 'letter', title: 'Time alone, and what it is for', from: x.name, blocks: [{ type: 'text', text: `We ask that you talk to nobody else for **${x.asks} days**. This is our plan.` }, { type: 'table', head: ['What we still have to do', 'Done on day'], decimals: 0, rows: [['Our accountants finish with the books', Math.round(x.needs * 0.55)], ['Both sides agree on the contract', Math.round(x.needs * 0.85)], [x.finish, x.needs]] }] }]; },
    ask: (s) => ({
      kind: 'choose', prompt: `How many days alone does ${s.chosen!.name} get?`, min: 1, max: 1,
      options: waits(s).map(([id, note]) => ({ id, label: `${id} days`, note })),
    }),
    choice: () => ({ ids: ['30', '45', '60'], min: 1, max: 1 }),
    tries: () => ['30', '45', '60'].map((id) => ({ scene: 'close.terms', picks: [id] })),
    usual: (s) => ({ scene: 'close.terms', picks: [String(GIVEN.reduce((a, b) => (inAll(s.chosen!, b) <= inAll(s.chosen!, a) ? b : a)))] }),
    then: (s, m) => {
      const x = s.chosen!, days = +m.picks![0];
      s.alone = days;
      const weeks = extension(x, days);
      if (weeks) {
        s.alone = days + 7 * weeks; s.notes.extended = 7 * weeks;
        effect(s, 'days', 7 * weeks, () => `${x.name} could not finish in ${days} days and asked for ${more(weeks)}. Starting again with somebody else would have taken longer than that, so it got ${weeks === 1 ? 'it' : 'them'}.`);
        after(s, 'close.terms:short', () => [them(x, `We said ${x.asks} days for a reason. We need another ${weeks === 1 ? 'week' : `${inWords(weeks)} weeks`}.`, 'email', 'Timing')]);
      }
      else after(s, 'close.terms:after', () => [line('theo', `${days} days. I have put the end of it in everybody’s calendar, theirs included.`)]);
    },
    did: (_, m) => `You ${TERMS[m.picks![0]][0]}.`,
    instead: (_, m) => TERMS[m.picks![0]][1],
    because: ({ at, move, other, mine, money, days: later }) => {
      if (mine.notes.fell === 1) return `${at.chosen!.name} could not finish, so its days alone were lost whatever their number.${money > 0.05 ? ` With ${other.picks![0]} days the next buyer would have signed on another day, and that would have been worth about ${$(money)}.` : ''}`;
      const x = at.chosen!, gave = +move.picks![0], said = +other.picks![0], got = inAll(x, gave), instead = inAll(x, said), extra = extension(x, gave), rest = extension(x, said), plan = `${x.name} had planned to be done by day ${x.needs}`;
      if (money > 0.05) return got < instead ? `${plan}, and it was done after ${got} days. With more time it would have signed later, and this time later would have been better by about ${$(money)}. That was luck.`
        : extra ? `${plan}, and it got ${gave} days. It ran out, asked for ${more(extra)}, and had the company to itself for ${got} days in the end. That cost about ${$(money)}.`
        : `${plan}, and it got ${gave} days.${mine.second && !mine.notes.cold && gave > WAITS ? ` By the end ${mine.second.name} had stopped waiting, and the buyer knew it.` : ''} Every week alone made it bolder. That cost about ${$(money)}.`;
      if (extra) return `${plan}, and it got ${gave} days, so it asked for ${more(extra)}. ${got > instead ? 'It made no difference to the money.' : money < -0.05 ? `Giving it ${said} days at once would have cost ${$(-money)}, because every week alone makes a buyer bolder.` : `That was still no longer than ${said} days at once would have been.`}`;
      return `${plan}. ${later < 0 ? `With ${said} days it would have ${rest ? `asked for ${more(rest)} and still been done sooner` : 'been done sooner'}, for the same money.` : 'Less time would have come back as a request for more weeks, and more would have come back as a longer list of demands.'}`;
    },
    lost: ({ at, move }, other) => {
      const x = at.chosen!, gave = +move.picks![0], extra = extension(x, gave);
      return `${x.name} had planned to be done by day ${x.needs}, and it got ${gave} days${extra ? `, so it asked for ${more(extra)}` : ''}. ${other}`;
    },
  },
  {
    id: 'close.peg', stage: 'close', title: 'What is normal',
    arrive: (s) => { s.day += Math.round(ahead(s) * 0.5); if (s.chosen!.certain < s.luck.close) fallThrough(s, `It could not finish. ${s.chosen!.risk}`, 35); },
    lines: (s) => wordsFor(s, 'close.peg', () => [
      line('dana', `The price assumes a normal amount of working capital in the business on the day we hand it over. ${pegs(s.base).year < 0 ? 'In this company normal is below zero, because money comes in before the bills have to be paid. ' : ''}So now both sides have to agree on what normal is.`),
      line('theo', `They sent the average of the last three months. I made a chart. ${lately(s)}`),
    ]),
    papers: (s) => [{ id: 'capital', kind: 'page', title: 'Working capital at the end of each month', blocks: [{ type: 'chart', chart: pegChart(s.base.months, s.base.months.map((_, i) => `${i - 12}`)) }, { type: 'table', head: ['Month before closing', '$m'], decimals: 1, rows: s.base.months.map((v, i) => [String(12 - i), v]) }] }],
    ask: (s) => {
      const { year, quarter } = pegs(s.base), day = s.base.onTheDay, exact = s.base.months.reduce((a, b) => a + b, 0) / 12, sum12 = roundTo(s.base.months.reduce((a, b) => a + b, 0), 1);
      return {
        kind: 'task', skills: ['acct.wc', 'ma.process'], level: 2,
        task: {
          kind: 'number', prompt: `On the day of closing there will be about **${$(day)}** of working capital. What is the average of the twelve months, and what does each peg do to the price?`,
          show: [facts([fact('Twelve months added up', sum12, 'usdm'), fact('The buyer’s peg, the last three months', quarter, 'usdm'), fact('On the day', day, 'usdm')])],
          fields: [
            field('peg', 'Average of twelve months', year, 'usdm', { traps: [trap(quarter, 'That is the buyer’s number, for the last three months.')] }),
            field('ours', 'Change in the price with that peg', roundTo(day - year, 1), 'usdm', { traps: [trap(roundTo(year - day, 1), 'The other way around. More working capital than the peg raises the price, and less lowers it.')] }),
            field('theirs', 'Change in the price with the buyer’s peg', roundTo(day - quarter, 1), 'usdm', { traps: [trap(roundTo(quarter - day, 1), 'The other way around. More working capital than the peg raises the price, and less lowers it.')] }),
          ],
          hints: ['Divide the total by twelve.', 'The change in the price is what is there on the day, less the peg.'],
          solution: solution(`The average is ${$(year)}. That peg moves the price by ${moves(day - year)}, and the buyer’s by ${moves(day - quarter)}.`, [
            work('Twelve months, added up and divided.', `${$(sum12)} / 12 = ${$(roundTo(exact, 1))}`), work('What is there on the day, less our peg.', `${$(day)} - ${less(year)} = ${$(roundTo(day - year, 1))}`), work('The same with the buyer’s peg.', `${$(day)} - ${less(quarter)} = ${$(roundTo(day - quarter, 1))}`),
          ], 'Every dollar on the peg is a dollar of price. The seller wants it low and the buyer wants it high.', 'The peg is the normal level of working capital the seller leaves behind. If there is less on the day, the price falls by the difference, and if there is more, it rises.'),
        },
      };
    },
    then: (s) => { s.peg = pegs(s.base).year; after(s, 'close.peg:after', () => []); },
  },
  {
    id: 'close.pegs', stage: 'close', title: 'Whose normal it is',
    arrive: (s) => { s.day += 3; },
    lines: (s) => wordsFor(s, 'close.pegs', () => [them(s.chosen!, 'Three months is standard. Our lawyers put it in every contract.', 'phone'), line('renata', 'Most contracts start from the average of twelve months. A business with a season should look at the same month in other years, and one that grows fast needs more than the average. After that it is about who gets tired first.')]),
    ask: (s) => {
      const { year, quarter, lowest } = pegs(s.base);
      return {
        kind: 'choose', prompt: 'Which peg do we ask for?', min: 1, max: 1,
        options: [{ id: 'year', label: `The average of twelve months, ${$(year)}`, note: 'It covers a whole year, busy months and slow ones.' }, { id: 'quarter', label: `The buyer’s, ${$(quarter)}`, note: 'It is agreed today.' }, { id: 'lowest', label: `The lowest month, ${$(lowest)}`, note: 'It is a real number from a real month.' }],
      };
    },
    choice: () => ({ ids: ['year', 'quarter', 'lowest'], min: 1, max: 1 }),
    tries: () => ['year', 'quarter', 'lowest'].map((id) => ({ scene: 'close.pegs', picks: [id] })),
    usual: (s) => ({ scene: 'close.pegs', picks: [pegs(s.base).year < pegs(s.base).quarter ? 'year' : 'quarter'] }),
    then: (s, m) => {
      const { year, quarter } = pegs(s.base), how = m.picks![0];
      if (how === 'year') { s.peg = year; effect(s, 'days', 2, () => 'Two days of lawyers.'); after(s, 'close.pegs:year', () => [them(s.chosen!, 'Fine. I have seen the chart. Nobody argues with a chart that has twelve points on it.', 'phone')]); }
      if (how === 'quarter') { s.peg = quarter; after(s, 'close.pegs:quarter', () => [line('dana', 'Agreed by lunch. They sent a thank-you note, which I have never seen before.')]); }
      if (how === 'lowest') { s.peg = quarter; effect(s, 'days', 8, () => 'Eight days of arguing over one month, and it ended at the buyer’s number.'); after(s, 'close.pegs:lowest', () => [them(s.chosen!, 'One month. You picked one month. Then we stay with our three.', 'phone'), line('dana', 'If you ask for something you cannot explain, you get what they can.')]); }
    },
    did: (_, m) => `You ${PEGS[m.picks![0]][0]}.`,
    instead: (_, m) => PEGS[m.picks![0]][1],
    because: ({ at, move, money }) => {
      const { year, quarter } = pegs(at.base), how = move.picks![0], gap = $(Math.abs(roundTo(quarter - year, 1)));
      if (how !== 'lowest' && Math.abs(pegs(at.base).year - pegs(at.base).quarter) < 0.05) return 'The two numbers came to the same, so for once it did not matter whose normal it was.';
      if (how === 'year') return money > 0.05 ? `The last three months were the low ones, so the buyer’s number was the better one for the owner, by ${gap}. It helps to look before arguing.` : `A dollar on the peg is a dollar of price. The twelve-month average was ${gap} below the buyer’s number, and the owner kept it.`;
      if (how === 'quarter') return money > 0.05 ? `It was agreed quickly, and it cost the owner ${$(money)}. The last three months were higher than the rest of the year, and the peg turned them into normal.` : `The buyer’s own number was the better one for the owner, by ${gap}. Nobody had to say so.`;
      return money > 0.05 ? `Nobody can defend one month, so the argument ended at the buyer’s number. ${year < quarter ? `The average of the year would have saved ${$(money)}.` : `That number was no worse for the owner than the average of the year, and the eight days of arguing cost ${$(money)}.`}` : 'It cost a week and ended at the buyer’s number, which was no worse than the average.';
    },
  },
  {
    id: 'close.guard', stage: 'close', title: 'What is held back',
    arrive: (s) => { s.day += 3; },
    lines: (s) => wordsFor(s, 'close.guard', () => [
      line('dana', 'The contract has fifteen pages of promises, which lawyers call representations and warranties. The accounts are right, the taxes are paid, nobody is suing. If one of them is false, the buyer wants to be paid back.'),
      line('theo', `Either ${pct(HELD, 0)} of ${s.bid!.later ? 'what is paid at the closing' : 'the price'} sits with a third party for eighteen months, or somebody pays an insurer to stand behind it. In most sales the buyer pays for that. This buyer wants the ${pct(HELD, 0)}, so the owner would have to.`),
      ...(s.second ? [line('renata', 'I asked for this in the letter of intent, while they still had somebody to beat. They said that the lawyers would settle it. That is how you know that it is worth money.')] : []),
    ]),
    ask: (s) => ({
      kind: 'choose', prompt: 'Who stands behind the promises?', min: 1, max: 1,
      options: [{ id: 'escrow', label: 'The owner, with money in escrow', facts: [{ label: 'Held for eighteen months', value: $(heldOf(s.bid!, false)) }, { label: 'Costs', value: 'Nothing, if nothing turns up' }] }, { id: 'insurance', label: 'An insurer, and the owner pays for the policy', facts: [{ label: 'Held for a year', value: $(heldOf(s.bid!, true)) }, { label: 'Costs', value: $(roundTo(s.bid!.headline * INSURANCE + UNDERWRITING, 1)) }], note: 'It covers what the buyer did not know, after the first part, which comes out of the money held back. If we hid something on purpose, the insurer pays the buyer and then comes to us for the money.' }],
    }),
    choice: () => ({ ids: ['escrow', 'insurance'], min: 1, max: 1 }),
    tries: () => ['escrow', 'insurance'].map((id) => ({ scene: 'close.guard', picks: [id] })),
    // By the odds the policy is the cheaper of the two: something turns up in about one deal in four, and then it is about a fiftieth of the price.
    usual: () => ({ scene: 'close.guard', picks: ['insurance'] }),
    then: (s, m) => { s.guard = m.picks![0] as State['guard']; after(s, `close.guard:${m.picks![0]}`, () => []); },
    did: (_, m) => `You ${GUARDS[m.picks![0]][0]}.`,
    instead: (_, m) => GUARDS[m.picks![0]][1],
    because: ({ at, move, mine, money }) => {
      const b = mine.bid ?? at.bid!, held = $(heldOf(b, false)), first = Math.min(heldOf(b, true), at.luck.claim);
      if (at.luck.claim) return `The buyer came back after closing and claimed ${$(at.luck.claim)}. ${at.spec.claim ?? ''} Nobody at the table had known. ${move.picks![0] === 'insurance' ? `${first < 0.05 ? 'The insurer paid it.' : `The insurer paid all of it but the ${$(first)} that had been held back.`}${money < -0.05 ? ` That was worth ${$(-money)} after the price of the policy.` : ''}` : `It came out of the escrow. A policy would have left ${at.spec.client.short} with ${$(Math.max(0, money))} more.`} It could as well have been a year in which nothing turned up.`;
      return move.picks![0] === 'insurance' ? `The policy cost ${$(money)}, and nothing ever turned up. That was luck, and it does not make the policy a mistake. ${at.spec.client.short} had ${$(roundTo(heldOf(b, false) - heldOf(b, true), 1))} more on the day of the closing, and did not have to wait eighteen months for it.` : `Nothing turned up, so all of it came back after eighteen months. That was luck. In about one of these deals in four something does turn up, and then it is paid out of those ${held}.`;
    },
    lost: (_, other) => `There was no closing, so nothing was ever held back. ${other}`,
  },
  {
    id: 'close.retrade', stage: 'close', title: 'Two days before signing',
    // A buyer that says a number once does not call when there is nothing to call about. Of the others some leave it as well, while somebody is still waiting behind them.
    when: (s) => !!s.notes.hidden || movedBy(s, s.day + lawyers(s)) > 0.05 || !(s.chosen!.proud || (s.luck.calm && warm(s))),
    arrive: (s) => { s.day += lawyers(s); s.notes.called = 1; maybeLeak(s); s.notes.moved = movedBy(s, s.day); },
    lines: (s) => {
      const { ask, found, moved } = demand(s), x = s.chosen!;
      return wordsFor(s, 'close.retrade', () => [
        them(x, moved && !found ? `Prices have come down since we wrote that number. You read the same papers we do. We need ${$(ask)} off, and we can still sign on Thursday.` : found ? `We have a problem with ${s.spec.snag.name}. I am sure it was an oversight. We need ${$(ask)} off, and we can still sign on Thursday.` : `Our committee met last night. The last two months were a little soft, and people are nervous. We can still sign on Thursday, at ${$(ask)} less.`, 'phone'),
        line('renata', moved && !found ? `Some of that is true. ${$(moved)} of it, by my count. The rest is somebody trying.` : found ? 'It was no oversight, and they know it.' : 'The months were fine. They have been alone in the store for a while, and they would like to see whether anybody comes when they take something.'),
      ]);
    },
    papers: (s) => [{ id: 'demand', kind: 'letter', title: 'A change to our offer', from: s.chosen!.name, blocks: [{ type: 'text', text: demand(s).moved && !demand(s).found ? `The market has moved against us since our final offer. We have to ask for a reduction of **${$(demand(s).ask)}**.` : demand(s).found ? `In reading the last files we came across ${s.spec.snag.name}. It is not mentioned in your book. We have to ask for a reduction of **${$(demand(s).ask)}**.` : `After a last look at everything we have seen, we have to ask for a reduction of **${$(demand(s).ask)}**. Everything else in our offer stays as it is.` }, facts([fact('Price agreed', s.bid!.headline, 'usdm'), fact('Asked for now', demand(s).ask, 'usdm'), fact('Days it has been alone with the company', s.alone, 'days')])] }],
    ask: (s) => {
      const { just, ask, found } = demand(s), { proud } = s.chosen!;
      return {
        kind: 'choose', prompt: `${s.chosen!.name} wants ${$(ask)} off. What does ${s.spec.client.short} say?`, min: 1, max: 1,
        options: [
          { id: 'hold', label: truly(s) ? `Yes to ${$(just)} for ${found ? 'what is true' : 'the market'}, and no to the rest` : proud ? 'No' : 'No, and here is the file', note: s.second && !s.notes.cold ? `${s.second.name} came second. It has been ${s.alone} days since we spoke.` : s.second ? 'Everybody else has been told that it is over.' : 'There is nobody else to call.' },
          { id: 'split', label: proud ? `Offer half of that, ${$(roundTo(ask / 2, 1))}` : found ? `Pay for what is true and split the rest, ${$(settle(s, 'split').off)}` : `Meet in the middle, at ${$(settle(s, 'split').off)}`, note: proud ? 'Half each sounds fair, whatever the sum was.' : 'It would be done by tomorrow night.' },
          { id: 'give', label: `Yes to the ${$(ask)}`, note: 'We sign on Thursday.' },
        ],
      };
    },
    choice: () => ({ ids: ['hold', 'split', 'give'], min: 1, max: 1 }),
    tries: () => ['hold', 'split', 'give'].map((id) => ({ scene: 'close.retrade', picks: [id] })),
    usual: (s) => ({ scene: 'close.retrade', picks: [s.chosen!.proud ? 'give' : settle(s, 'hold').off <= settle(s, 'split').off ? 'hold' : 'split'] }),
    then: (s, m) => {
      const how = m.picks![0], { off, days } = settle(s, how), { just, ask } = demand(s), x = s.chosen!, ready = warm(s);
      s.notes.asked = ask; s.notes.just = just; s.notes.warm = ready ? 1 : 0;
      if (x.proud && how === 'hold') { fallThrough(s, 'It had asked for what was true and nothing on top. The answer was no, so it left.', 25, 'proud'); after(s, 'close.retrade:gone', () => [line('renata', 'They said a number, and they meant it. They told us that they were like this. I wrote it down myself.')]); return; }
      if (days) effect(s, 'days', days, () => how === 'hold' ? `${inWords(days, true)} days in which nobody called anybody.` : x.proud ? 'Three days to hear the same number again.' : 'Three days to find the middle.');
      takeOff(s, off);
      if (off) effect(s, 'money', -off, () => `${$(off)} came off the price.`);
      if (how === 'hold') after(s, ready ? 'close.retrade:hold' : 'close.retrade:cornered', () => ready ? [line('theo', `They called back after ${days} days. ${off ? `They get ${$(off)}, for what is true, and nothing for the rest.` : 'Thursday is fine, they said. At the old number. They sounded almost relieved.'}`)] : [line('dana', `They waited ${days} days. They knew we had nobody to call. It cost ${$(off)}.`)]);
      else if (x.proud && how === 'split') after(s, 'close.retrade:same', () => [them(x, `We did not guess. It comes to ${$(ask)}, and half of that is a different number.`, 'phone')]);
      else after(s, `close.retrade:${how}`, () => [line(how === 'split' ? 'dana' : 'hollis', how === 'split' ? `${$(off)}. They had written that number down before they called. I could hear it.` : 'That went quickly. When something goes that quickly, I always wonder what I should have asked for back.')]);
    },
    did: (s, m) => { const part = truly(s); return m.picks![0] === 'hold' && part ? `You offered ${part}, and nothing on top.` : `You ${answered(s, m.picks![0])[0]}.`; },
    instead: (s, m) => { const part = truly(s); return m.picks![0] === 'hold' && part ? `Offer ${part}, and nothing on top.` : answered(s, m.picks![0])[1]; },
    lost: ({ at, move }, other) => (at.chosen!.proud && move.picks![0] === 'hold' ? `${at.chosen!.name} says a number once. It asked for what was true and nothing on top, and a no ended it. ${other}` : other),
    because: ({ at, move, other, money, days }) => {
      const how = move.picks![0], { just, ask, moved } = demand(at), ready = warm(at), rest = roundTo(ask - just, 1), true_ = just > 0.05, x = at.chosen!;
      if (x.proud) return how === 'hold' ? `${x.name} says a number once. It asked for what was true and nothing on top, and a no ended it.${money > 0.05 ? ` That cost about ${$(money)}.` : ''}` : how === 'split' ? `${x.name} had asked for what was true and nothing on top, so there was no middle to meet in. It said so, and you paid all of it three days later.` : `${x.name} asked for ${$(just)}, and all of it was true. There was nothing to argue about, and you did not argue. A no would have ended it.`;
      if (money <= 0.05) return how === 'hold' ? true_ ? `${$(just)} of it was true${moved ? ', because prices had come down' : ''}. The rest was a try, and saying no to that part ${money < -0.05 ? `was worth ${$(-money)}` : 'got half of it back, the same as meeting them in the middle would have'}.` : ready ? `There was nothing behind it. ${at.second!.name} was still there, both sides knew it, and the price stayed where it was.${RARE}` : `There was nothing behind it, and there was also nobody else to sell to. Saying no still got half of it back.`
        : `With nobody else to call, this was as good as any other answer.${days ? ' It was also faster.' : ''}`;
      return other.picks![0] === 'hold' ? `${true_ ? `${$(just)} of the ${$(ask)} was true. The other ${$(rest)} was a try` : `There was nothing behind the ${$(ask)}`}. ${ready ? `${at.second!.name} was still waiting, and a no would have cost ${settle(at, 'hold').off < 0.05 ? 'nothing' : $(roundTo(settle(at, 'hold').off, 1))}` : 'A no would have cost a week and a half'}. This cost the owner ${$(money)}.${true_ ? '' : RARE}` : `They had nobody to be afraid of, and they waited. Meeting them halfway would have cost ${$(money)} less.`;
    },
  },
  {
    id: 'close.wire', stage: 'close', title: 'The wire',
    arrive: (s) => { s.day += 9 + (s.notes.called ? 0 : lawyers(s)); },
    lines: (s) => wordsFor(s, 'close.wire', () => [
      ...(closingOf(s).paid > FILING ? [line('theo', 'We showed the sale to the antitrust agencies when the letter of intent was signed, because a sale of this size usually has to go to them first. Their thirty days are over and they did not object, so we can close.')] : []),
      ...(s.notes.called || s.chosen!.proud || !s.second ? [] : [line('renata', `In the last week I waited for the call that asks for money back. It did not come. ${s.second.name} still picks up the phone, and they know it.`)]),
      line('dana', 'Closing morning. Everybody gets paid out of one number, in order, and the owner gets what is left. If my page and the bank’s page differ by a dollar, nobody gets anything.'),
      line('renata', 'So check it. Then check it again.'),
    ]),
    ask: (s) => {
      const b = s.bid!, w = wireOf(s), c = closingOf(s), rate = rateOf(s), fee = roundTo(b.headline * rate, 1), costs = costsOf(s), get = (label: string): number => -(w.lines.find((l) => l.label === label)?.amount ?? 0), held = get('Held in escrow'), policy = get('Insurance for the seller’s promises'), paid = roundTo(c.paid, 1), wait = roundTo(b.later + b.shares, 1), out = roundTo(fee + costs + policy, 1);
      return {
        kind: 'task', skills: ['ev.bridge', 'ma.process'], level: 2,
        task: {
          kind: 'number', prompt: `What does ${s.chosen!.name} owe for the shares, and how much cash do the sellers get today?`,
          show: [facts([fact('Price in the contract', b.headline, 'usdm'), fact('Debt', s.base.debt, 'usdm'), fact('Cash in the company', s.base.cash, 'usdm'), fact('Working capital on the day', s.base.onTheDay, 'usdm'), fact('Peg', s.peg, 'usdm'), b.shares ? fact('Paid in shares', b.shares, 'usdm') : null, b.later ? fact('Paid later, if the goal is met', b.later, 'usdm') : null, fact(`Our fee, ${pct(rate)}`, fee, 'usdm'), fact('Lawyers and accountants', costs, 'usdm'), policy ? fact('Insurance', policy, 'usdm') : null, fact('Held in escrow', held, 'usdm')])],
          fields: [
            field('paid', 'Owed for the shares', paid, 'usdm', { traps: [trap(roundTo(paid - 2 * c.adjustment, 1), 'The working capital went the wrong way. More than the peg raises the price.'), trap(roundTo(b.headline + s.base.debt - s.base.cash, 1), 'That is the walk up to the whole business. Here the debt comes off and the cash is added.')] }),
            field('wire', 'Lands in the account today', w.onTheDay, 'usdm', { traps: [trap(roundTo(w.onTheDay + held, 1), 'The escrow does not arrive today. It waits with a third party.'), trap(roundTo(w.onTheDay + fee + costs, 1), 'The bank and the lawyers are paid from the same money.')] }),
          ],
          hints: ['From the price of the business to the price of the shares: take off the debt, add the cash, and add what working capital is above the peg.', 'From there, take off everybody who is paid today and everything that waits.'],
          solution: solution(`${$(paid)} for the shares, and ${$(w.onTheDay)} on the day.`, [
            work('Pay the lenders, add the cash, settle the working capital.', `${$(b.headline)} - ${$(s.base.debt)} + ${$(s.base.cash)} ${c.adjustment < 0 ? '-' : '+'} ${$(Math.abs(roundTo(c.adjustment, 1)))} = ${$(paid)}`),
            work(wait ? 'Take off what is paid today to others, what is held back, and what is not cash today.' : 'Take off what is paid today to others and what is held back.', `${$(paid)} - ${$(out)} - ${$(held)}${b.shares ? ` - ${$(b.shares)}` : ''}${b.later ? ` - ${$(b.later)}` : ''} = ${$(w.onTheDay)}`),
          ], 'The headline is for the business. The owner gets it after the lenders, the working capital, the advisers and the escrow.', 'I start at enterprise value, take off debt, add cash, adjust for working capital against the peg, and then take off fees and whatever is held in escrow.'),
        },
      };
    },
    then: (s) => { s.over = 'sold'; after(s, 'close.wire:after', () => [owner(s, 'I looked at my phone. There is a number on it. I will have to get used to that.', 'phone'), line('hollis', 'Go and have dinner with your people. We will find our own way out.')]); },
  },
];
