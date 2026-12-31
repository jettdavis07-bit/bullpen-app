/** Stage five: the letters come in, get made comparable, and a few of the buyers are asked to meet the managers. */
import { cap, many } from '~/core/fmt';
import { clamp, roundTo } from '~/core/num';
import type { Block, NumberField, Step as Working } from '~/core/exercise';
import { valueEarnout } from '~/finance/structure';
import { $, fact, facts, field, pct, solution, step as work, trap, x as times, type Fact } from '~/drills/kit';
import { heldAgainst, LATER_RATE, SHARES_CUT, writeLetters } from '../market';
import { after, effect, called, inState, inWords, line, names, owner, suit, wordsFor, type Bid, type State, type Step, type Suit } from '../model';
import type { Paper } from '../../types';

/** Word gets out once it has become likely enough for this deal’s luck. It happens at most once. */
export function maybeLeak(s: State): void {
  if (s.leaked || s.secret <= s.luck.leak) return;
  s.leaked = true;
  effect(s, 'days', 7, () => 'A week went into calling customers and staff before they heard it from somebody else.');
  effect(s, 'trust', -10, () => 'Word got out that the company is for sale.');
  effect(s, 'money', -roundTo(s.base.worth.ev * s.spec.leakCost, 1), () => 'Customers have started to ask questions, and buyers can hear them asking.');
  after(s, 'leak', () => [owner(s, 'A customer rang me at home. He asked who he would be buying from next year. I would like to know how he knew to ask.', 'phone'), line('renata', 'We call the ten largest today, before anybody else does. Then we find out whose copy it was.')]);
}

/** What a letter offers, in one line of a table. */
export const terms = (x: Suit, b: Bid): string => (b.later ? `${$(b.cash)} on the day, ${b.shares ? `${$(b.shares)} in its own shares, ` : ''}${$(b.later)} later if ${x.form.kind === 'later' ? x.form.goal : ''}` : b.shares ? `${$(b.cash)} in cash and ${$(b.shares)} in its own shares` : 'Cash');
export function letterOf(s: State, x: Suit, b: Bid, final: boolean): Paper {
  const { debt, cash } = s.base, name = s.base.company.name, inShares = !final && x.letter === 'shares only';
  const price = inShares ? `we would pay **${$(roundTo(b.headline - debt + cash, 1))} for the shares** of ${name}, and take over its debt and its cash as they are` : b.low ? `we see the value of ${name} between **${$(b.low)} and ${$(b.headline)}**, free of debt and cash` : `we value ${name} at **${$(b.headline)}**, free of debt and cash`;
  const how = b.later ? ` Of this, ${$(b.cash)} would be paid in cash at closing${b.shares ? `, and ${$(b.shares)} in new shares of our own, which could be sold after six months` : ''}. The other ${$(b.later)} would follow after ${x.form.kind === 'later' ? `${many(x.form.years, 'year')}, provided that ${x.form.goal}` : 'some time'}.` : b.shares ? ` We would pay ${$(b.cash)} in cash and ${$(b.shares)} in new shares of our own, which could be sold after six months.` : ' We would pay in cash.';
  return {
    id: `letter-${x.id}${final ? '-final' : ''}`, kind: 'letter', title: final ? 'Final offer' : 'First letter', from: x.name,
    blocks: [{ type: 'text', text: `${final ? 'Having met the managers and read the files' : 'Having read your book'}, ${price}.${how} ${final ? 'The price assumes a normal amount of working capital on the day of the closing.' : 'This is an indication of interest. It assumes a normal amount of working capital, and it binds neither of us.'}` }, facts([final ? fact('Time alone it asks for', x.asks, 'days') : null, fact('Signed by', `${x.person.name}, ${x.person.role.toLowerCase()}`)]), { type: 'text', text: `**Dana’s pencil, in the margin.** ${x.promise} ${x.risk}` }],
  };
}

/** One price, in cash, for the whole business. A range that has closed up is one price too. */
const plain = (x: Suit): boolean => x.form.kind === 'cash' && x.letter !== 'shares only' && x.first?.low === undefined;
function lettersTask(s: State): { fields: NumberField[]; steps: Working[]; show: Fact[]; asks: string; hints: string[] } {
  const { debt, cash } = s.base, fields: NumberField[] = [], steps: Working[] = [], show: Fact[] = [], all = inState(s, 'bidding');
  const add = (x: Suit): void => {
    const b = x.first!, f = x.form;
    if (fields.length > 2) return;
    if (f.kind === 'later' && b.later) {
      const own = roundTo(b.shares * (1 - SHARES_CUT), 2), value = valueEarnout({ upfront: b.cash + own, rate: LATER_RATE, terms: { kind: 'all', over: 1, pay: b.later }, scenarios: [{ name: 'The goal is met', chance: f.odds, results: [...Array<number>(f.years - 1).fill(0), 1] }, { name: 'It is missed', chance: roundTo(1 - f.odds, 4), results: Array<number>(f.years).fill(0) }] });
      show.push(fact(`${x.name}: in cash on the day`, b.cash, 'usdm'), ...(b.shares ? [fact(`${x.name}: in its own shares`, b.shares, 'usdm'), fact('What we take off shares that cannot be sold yet', SHARES_CUT, 'pct', 0)] : []), fact(`${x.name}: after ${many(f.years, 'year')}, if it goes well`, b.later, 'usdm'), fact('Odds that it goes well', f.odds, 'pct', 0), fact('Discount rate for a promise like that', LATER_RATE, 'pct', 0));
      fields.push(field(x.id, `${x.name}, worth today`, roundTo(value.price, 1), 'usdm', { traps: [trap(b.headline, 'That counts the later part as if it were certain and paid today.'), trap(roundTo(b.cash + own + b.later * f.odds, 1), `The odds are in, and the wait is missing. Money that comes in ${many(f.years, 'year')} is worth less today.`), trap(roundTo(b.cash + own, 1), 'The later part is worth something. Multiply it by its odds and discount it.'), ...(b.shares ? [trap(roundTo(value.price - own + b.shares, 1), 'The shares are in at full value. They cannot be sold for six months, so take 10% off.')] : [])] }));
      steps.push(work(`${x.name} pays part of it only if ${f.goal}. Count that part at its odds, and discount it for ${f.years} ${f.years === 1 ? 'year' : 'years'}.${b.shares ? ' Take 10% off the shares.' : ''}`, `${$(b.cash)}${b.shares ? ` + ${$(b.shares)} * 90%` : ''} + ${pct(f.odds, 0)} * ${$(b.later)} / ${1 + LATER_RATE}^${f.years} = ${$(roundTo(value.price, 1))}`));
    } else if (x.letter === 'shares only') {
      const quoted = roundTo(b.headline - debt + cash, 1);
      show.push(fact(`${x.name}: for the shares`, quoted, 'usdm'), fact('Debt it takes over', debt, 'usdm'), fact('Cash it takes over', cash, 'usdm'));
      fields.push(field(x.id, `${x.name}, for the whole business`, b.headline, 'usdm', { traps: [trap(quoted, 'That is the price of the shares. The buyer also takes on the debt.'), trap(roundTo(quoted - debt + cash, 1), 'You walked the wrong way. From the shares to the business, debt is added and cash comes off.'), trap(roundTo(quoted + debt + cash, 1), 'The buyer gets the cash, so it comes off.')] }));
      steps.push(work(`${x.name} names a price for the shares. To get to the whole business, add the debt and take off the cash.`, `${$(quoted)} + ${$(debt)} - ${$(cash)} = ${$(b.headline)}`));
    } else if (f.kind === 'shares' && b.shares) {
      const value = roundTo(b.cash + b.shares * (1 - SHARES_CUT), 1);
      show.push(fact(`${x.name}: in cash`, b.cash, 'usdm'), fact(`${x.name}: in its shares`, b.shares, 'usdm'), fact('What we take off shares that cannot be sold yet', SHARES_CUT, 'pct', 0));
      fields.push(field(x.id, `${x.name}, counted in cash`, value, 'usdm', { traps: [trap(b.headline, 'That counts a share that cannot be sold for six months as if it were cash.'), trap(b.cash, 'The shares are worth something. Take 10% off them and count the rest.')] }));
      steps.push(work(`Part of ${x.name}’s offer is in shares that cannot be sold for six months. Take 10% off that part.`, `${$(b.cash)} + ${$(b.shares)} * 90% = ${$(value)}`));
    } else if (b.low !== undefined) {
      const mid = roundTo((b.low + b.headline) / 2, 2);
      show.push(fact(`${x.name}: from`, b.low, 'usdm'), fact(`${x.name}: to`, b.headline, 'usdm'));
      fields.push(field(x.id, `${x.name}, middle of the range`, mid, 'usdm', { decimals: 1, traps: [trap(b.headline, 'That is the top. Nobody who writes a range starts there.')] }));
      steps.push(work(`${x.name} writes a range. The middle is the fair way to read it for now.`, `(${$(b.low)} + ${$(b.headline)}) / 2 = ${$(mid)}`));
    }
  };
  for (const test of [(x: Suit) => x.form.kind === 'later', (x: Suit) => x.letter === 'shares only', (x: Suit) => x.form.kind === 'shares', (x: Suit) => x.first?.low !== undefined]) all.filter(test).forEach((x) => { if (!fields.some((f) => f.id === x.id)) add(x); });
  if (!fields.length || (fields.length === 1 && all.length > 1)) {
    const x = [...all].filter((y) => !fields.some((f) => f.id === y.id)).sort((a, b) => b.first!.headline - a.first!.headline)[0], v = roundTo(x.first!.headline / s.shown, 1);
    show.push(fact(`${x.name}: price`, x.first!.headline, 'usdm'), fact('EBITDA in the book', s.shown, 'usdm'));
    fields.push(field('multiple', `${x.name}, as a multiple of EBITDA`, v, 'x', { traps: [trap(roundTo(x.first!.headline / s.base.books, 1), 'That divides by the EBITDA in the books. The buyer is paying for the one in the book it was sent.')] }));
    steps.push(work(`Divide ${x.name}’s price by the EBITDA it was shown.`, `${$(x.first!.headline)} / ${$(s.shown)} = ${times(v)}`));
  }
  const one = all.length === 1, only = fields.length === 1 && fields[0].id === 'multiple';
  const says = all.every(plain) ? `${one ? 'The letter names' : 'Every letter names'} one price, in cash, for the whole business.` : one ? 'The letter does not simply name one price in cash for the whole business.' : all.every((x) => plain(x) || (x.form.kind === 'cash' && x.letter === 'range')) ? 'Not every letter names one price.' : 'The letters are written in different kinds of money.';
  return {
    fields, steps, show, asks: `${says} ${only ? `What multiple of EBITDA is ${show[0].label.replace(/: price$/, '')} ready to pay?` : fields.length === 1 ? 'What does it come to?' : 'What does each of these come to?'}`,
    hints: only ? ['A price for the whole business goes over EBITDA.', 'Take the EBITDA in the book, because that is the one the buyer was shown.'] : all.every((x) => plain(x) || (x.form.kind === 'cash' && x.letter === 'range')) ? ['The buyer has not named one number yet. Read its range at the middle.', fields.some((f) => f.id === 'multiple') ? 'For a multiple, divide the price by the EBITDA in the book.' : 'Nobody who writes a range starts at the top of it.'] : ['A price for the business, a price for the shares, a promise and a share certificate are four different things. Turn each into cash today.', 'A promise is worth its amount times its odds, less the wait. A price for the shares needs the debt added and the cash taken off.'],
  };
}
const board = (s: State): Block => ({ type: 'table', head: ['', 'The letter says', 'How it is paid', 'What we count it as'], rows: [...inState(s, 'bidding')].sort((a, b) => b.first!.worth - a.first!.worth).map((x) => [x.name, x.first!.low ? `${$(x.first!.low)} to ${$(x.first!.headline)}` : $(x.first!.headline), terms(x, x.first!), $(roundTo(x.first!.worth, 1))]) });

export const bids: Step[] = [
  {
    id: 'bids.letters', stage: 'bids', title: 'The letters',
    arrive: (s) => {
      const n = inState(s, 'reading').length;
      s.day += 35 + Math.max(0, n - 5) - (s.notes.hurry ?? 0); effect(s, 'secret', 0.012 * n, () => `${inWords(Math.round((35 - (s.notes.hurry ?? 0)) / 7), true)} weeks with ${n === 1 ? 'a copy' : 'that many copies'} of the book out there.`);
      maybeLeak(s); writeLetters(s);
      for (const x of inState(s, 'reading')) { x.state = 'out'; x.why = 'It read the book, asked for more, and never wrote.'; }
      if (!inState(s, 'bidding').length) { s.over = 'unsold'; s.end = 'Everybody who got the book was only curious, and no letter came.'; return; }
      const best = Math.max(0, ...inState(s, 'bidding').map((x) => x.first!.worth)), who = s.spec.client.short;
      const seen = heldAgainst(s, best, true);
      if (s.told && seen < s.told.low) effect(s, 'trust', -Math.round(clamp(6 + 60 * (s.told.low / seen - 1), 6, 22)), () => `${inState(s, 'bidding').length === 1 ? 'The' : 'The best'} letter is worth ${$(roundTo(best, 1))}. You had told ${who} ${$(s.told!.low)} at the least.`);
      else if (s.told && best > s.told.high) effect(s, 'trust', 6, () => `${inState(s, 'bidding').length === 1 ? 'The' : 'The best'} letter is above anything you had promised.`);
      else effect(s, 'trust', 3, () => (inState(s, 'bidding').length === 1 ? 'The letter came in where you had said it would.' : 'The letters came in where you had said they would.'));
    },
    lines: (s) => wordsFor(s, 'bids.letters', () => {
      const n = inState(s, 'bidding').length;
      return n === 1 ? [line('theo', 'One letter. It says “excited” twice and a number once.'), line('dana', 'Then read it slowly. What is it worth in cash, today, for the whole business?')]
        : [line('theo', `${inWords(n, true)} letters. The word “excited” is in ${n === 2 ? 'both' : 'all'} of them. After that they have nothing in common.`), line('dana', 'Put them on one page and in one kind of money. Cash on the day is the unit.')];
    }),
    papers: (s) => inState(s, 'bidding').map((x) => letterOf(s, x, x.first!, false)),
    ask: (s) => {
      const t = lettersTask(s);
      return {
        kind: 'task', skills: ['ma.structure', 'ev.bridge'], level: 2,
        task: {
          kind: 'number', prompt: t.asks, show: [facts(t.show)], fields: t.fields,
          hints: t.hints,
          solution: solution(`${t.fields.map((f) => `${f.label}: ${f.unit === 'x' ? times(f.answer) : $(f.answer)}`).join('. ')}.`, t.steps, 'Compare offers only after each one is turned into the same thing: what it is worth in cash today, for the whole business.', 'I put every letter on the same basis first: enterprise value, in cash, today. An earnout counts at its odds, and shares count for a little less than their face.'),
        },
      };
    },
    then: (s) => after(s, 'bids.letters:after', () => []),
  },
  {
    id: 'bids.invite', stage: 'bids', title: 'Who meets the managers',
    arrive: (s) => { s.day += 2; },
    lines: (s) => wordsFor(s, 'bids.invite', () => {
      const n = inState(s, 'bidding').length;
      return n === 1 ? [line('renata', 'One letter, so one visit. Mind what you say in the hallway. It does not know yet that it is alone.')]
        : [line('renata', 'Each one we invite costs the managers a week. Each one we drop is gone. A buyer who thinks it is alone in the building starts to wonder why it should pay that much.'), line('dana', n === 2 ? 'Three or four is usual. We have two.' : 'Three or four is usual. It is a habit. It is not a law.')];
    }),
    papers: (s) => [{ id: 'board', kind: 'page', title: inState(s, 'bidding').length === 1 ? 'The letter on one page' : 'The letters on one page', blocks: [board(s)] }, ...inState(s, 'bidding').map((x) => letterOf(s, x, x.first!, false))],
    ask: (s) => {
      const all = inState(s, 'bidding');
      return {
        kind: 'choose', prompt: 'Who comes to meet the managers and see the files?', min: 1, max: Math.min(5, all.length),
        options: all.map((x) => ({ id: x.id, label: `**${x.name}**`, facts: [{ label: 'The letter says', value: x.first!.low ? `${$(x.first!.low)} to ${$(x.first!.headline)}` : $(x.first!.headline) }, { label: 'We count it as', value: $(roundTo(x.first!.worth, 1)) }, { label: 'Paid in', value: terms(x, x.first!) }, { label: 'How sure', value: x.risk }], note: x.promise })),
      };
    },
    choice: (s) => { const all = inState(s, 'bidding'); return { ids: all.map((x) => x.id), min: 1, max: Math.min(5, all.length) }; },
    tries: (s) => { const all = inState(s, 'bidding'); return Array.from({ length: 2 ** all.length }, (_, k) => all.filter((_, i) => (k >> i) & 1).map((x) => x.id)).filter((x) => x.length > 0 && x.length < 6).map((picks) => ({ scene: 'bids.invite', picks })); },
    usual: (s) => ({ scene: 'bids.invite', picks: [...inState(s, 'bidding')].sort((a, b) => b.first!.worth - a.first!.worth).slice(0, 4).map((x) => x.id) }),
    then: (s, m) => {
      for (const x of inState(s, 'bidding')) if (m.picks!.includes(x.id)) x.state = 'visiting'; else { x.state = 'out'; x.why = 'It was not invited to the second round.'; }
      const n = m.picks!.length;
      s.day += 5 * n; effect(s, 'secret', 0.015 * n, () => `${inWords(n, true)} ${n === 1 ? 'group' : 'groups'} of visitors in the building, in suits.`);
      if (n > 4) effect(s, 'trust', -3, () => 'The managers spent five weeks giving tours.');
      after(s, 'bids.invite:after', () => [line('dana', n === 1 ? 'One. Then we had better hope it does not count the cars in the lot.' : `${inWords(n, true)} tours. Nobody meets anybody else in the hallway. I have drawn up a plan with doors on it.`)]);
    },
    did: (s, m) => `You invited ${names(s.suits.filter((x) => m.picks!.includes(x.id)))}.`,
    instead: (s, m) => `Invite ${names(s.suits.filter((x) => m.picks!.includes(x.id)))}.`,
    because: ({ at, move, other, mine, theirs, money }) => {
      const missed = at.suits.filter((x) => other.picks!.includes(x.id) && !move.picks!.includes(x.id)), extra = at.suits.filter((x) => move.picks!.includes(x.id) && !other.picks!.includes(x.id)), won = missed.find((x) => x.id === theirs.chosen?.id), left = at.suits.find((x) => x.id === at.luck.drops && move.picks!.includes(x.id));
      const fell = mine.notes.fell ? extra.find((x) => /^It could not finish/.test(String(suit(mine, x.id).why ?? ''))) : undefined;
      if (fell && money > 0.05) return `${fell.name} could not finish, and by then the others had cooled down. Without it the owner would have had about ${$(money)} more.`;
      const everybody = inState(at, 'bidding').every((x) => move.picks!.includes(x.id));
      if (money <= 0.05) return `${everybody ? `Everybody who had written came. ${money < -0.05 ? 'A shorter list would have brought less.' : 'A shorter list would have brought the same.'}` : 'Nobody you left out would have changed the ending.'}${left ? ` ${left.name} dropped out on the way, and there were enough others.` : ''}`;
      if (mine.leaked && !theirs.leaked) return `So many visitors were hard to explain, and word got out. A shorter list of guests would have kept about ${$(money)} in the price.`;
      if (won) return `You left out ${won.name}. It would have ended up with the company at ${$(theirs.bid!.headline)}, and the owner would have had about ${$(money)} more.`;
      if (missed.length) return `${left ? `${left.name} dropped out before the final bids, which was bad luck, and it left too few. ` : ''}With ${names(missed)} still in the race, ${move.picks!.length === 1 ? called(suit(at, move.picks![0])) : 'the others'} would have gone higher. That was worth about ${$(money)}.`;
      const own = extra.find((x) => x.id === mine.chosen?.id);
      if (own) return `${own.name} met the managers, and in the end it got the company. Without it the owner would have had about ${$(money)} more. The invitation only made that possible, and it was decided later.`;
      return `${cap(names(extra))} took up the managers’ time and added nothing. Without ${extra.length === 1 ? 'it' : 'them'} the owner would have had about ${$(money)} more.`;
    },
    lost: ({ at, move, mine }, other) => {
      const left = at.suits.find((x) => x.id === at.luck.drops && move.picks!.includes(x.id) && suit(mine, x.id).state === 'out');
      return left ? `${left.name} dropped out before the final bids, which was bad luck. ${other}` : other;
    },
  },
];
