/**
 * Houston, and the oil price moves while the deal is on. A founder who builds well sites has the best year of her life behind her, and everybody watches one number.
 * It teaches that time is a price. The best offer comes from a fund whose lenders read the oil price every morning. The awkward thing is in the ground in Odessa, and every buyer digs there.
 */
import { list } from '~/core/fmt';
import { lerp, roundTo } from '~/core/num';
import { makeCompany } from '~/finance/company';
import { $ } from '~/drills/kit';
import { after, effect, inState, inWords, line, owner, them, type Spec, type State, type Step } from '../model';
import { onTable, PASSED_ON, ranked } from '../market';
import { demand } from '../stages/close';
import { findings } from '../stages/meetings';

/** Dollars a barrel on some days after the first call. In between it moves in a straight line, which it never does. */
const OIL: readonly [day: number, price: number][] = [[0, 74], [40, 79], [85, 84], [125, 78], [165, 70], [200, 63], [240, 59], [300, 61], [420, 66]];
export function oil(day: number): number {
  const i = OIL.findIndex(([d]) => d > day);
  if (i < 0) return OIL[OIL.length - 1][1];
  const [a, b] = [OIL[Math.max(0, i - 1)], OIL[i]];
  return i === 0 ? a[1] : lerp(a[1], b[1], (day - a[0]) / (b[0] - a[0]));
}
/** A tenth on the oil price moves what buyers pay for a company like this by a little more than half as much, because nobody thinks a price lasts. */
const FELT = 0.55;
const price = (day: number): string => `$${Math.round(oil(day))}`;

const PACES: Record<string, [did: string, instead: string]> = { full: ['gave everybody the usual five weeks', 'Give everybody the usual five weeks.'], short: ['gave them three weeks and opened the files at once', 'Give them three weeks, and open the files at once.'], wait: ['waited two months for a better oil price', 'Wait two months for a better oil price.'] };
const pace: Step = {
  id: 'buyers.pace', stage: 'buyers', title: 'How fast',
  arrive: (s) => { s.day += 2; },
  lines: (s) => [
    line('theo', `Oil is at ${price(s.day)} this morning. It was at $74 when she called. I have started checking it before my email.`),
    owner(s, 'My brother-in-law says it goes to a hundred. He also bought a boat in 2014.', 'phone'),
    line('hollis', 'I have sold companies at the top of the market three times. I did not know it any of those times. How long do we give these people?'),
  ],
  papers: (s) => [{ id: 'oil', kind: 'page', title: 'The number on the wall', blocks: [{ type: 'chart', chart: { kind: 'line', x: ['The first call', 'Today'], unit: 'usd', series: [{ name: 'Oil, a barrel', values: [74, Math.round(oil(s.day))] }] } }, { type: 'text', text: 'When oil moves by a tenth, prices for companies like this one move by about half as much, the same way. It works in both directions.' }] }],
  ask: () => ({
    kind: 'choose', prompt: 'How much time does this sale get?', min: 1, max: 1,
    options: [
      { id: 'full', label: 'Five weeks for the first letters, as always', note: 'Everybody has time to read, and to talk to a lender.' },
      { id: 'short', label: 'Three weeks, and the files open at once', note: 'It takes about three weeks out of the whole sale. Buyers keep a little back for what they had no time to read.' },
      { id: 'wait', label: 'Wait two months. Oil is going up', note: 'So far it has.' },
    ],
  }),
  choice: () => ({ ids: ['full', 'short', 'wait'], min: 1, max: 1 }),
  tries: () => ['full', 'short', 'wait'].map((id) => ({ scene: 'buyers.pace', picks: [id] })),
  usual: () => ({ scene: 'buyers.pace', picks: ['short'] }),
  then: (s, m) => {
    const how = m.picks![0];
    if (how === 'short') { s.notes.hurry = 14; s.notes.hurried = 8; s.doubt += 0.008; effect(s, 'trust', 1, () => 'Gail likes people who start on Monday.'); after(s, 'buyers.pace:short', () => [line('dana', 'Three weeks. Then I need the data room by Friday, and nobody is going home on Thursday.')]); }
    if (how === 'full') after(s, 'buyers.pace:full', () => [line('dana', 'Five weeks. It is the number everybody plans for, which is why everybody uses it.')]);
    if (how === 'wait') { effect(s, 'days', 60, () => 'Two months of waiting for the oil price.'); effect(s, 'secret', 0.03, () => 'Two more months in which somebody can talk.'); after(s, 'buyers.pace:wait', () => [line('theo', `It is at ${price(s.day)} now. I have stopped checking it before my email.`)]); }
  },
  did: (_, m) => `You ${PACES[m.picks![0]][0]}.`,
  instead: (_, m) => PACES[m.picks![0]][1],
  because: ({ move, other, mine, theirs, money }) => {
    const how = move.picks![0], at = (s: State): string => `$${Math.round(oil(s.notes.wrote ?? s.notes.bidOn ?? s.day))}`;
    if (money <= 0.05) return how === 'wait' ? 'Oil came down while you waited, and this time it made no difference.' : `The final offers were written with oil at ${at(mine)}. By the closing it was at ${price(mine.day)}. Every week you did not use was a week it could not fall in.`;
    return how === 'wait' ? `Nobody knew where oil would go, and that is the point. Waiting is a bet, and it was ${mine.spec.client.short}’s money on the table. The final offers came at ${at(mine)} a barrel. Without the wait it would have been ${at(theirs)}. That was worth about ${$(money)}.`
      : other.picks![0] === 'short' ? `Your final offers were written with oil at ${at(mine)}. Three weeks earlier it was at ${at(theirs)}, and the signing would have come sooner too. That was worth about ${$(money)}.`
      : how === 'full' ? `Waiting would have changed how the sale ended, with final offers at ${at(theirs)} instead of ${at(mine)}, and that was worth about ${$(money)}.`
      : `The hurry cost more than the oil price did, about ${$(money)}.`;
  },
  lost: ({ move, mine }, other) => (move.picks![0] === 'wait' ? `Waiting is a bet on the price of oil, and it was ${mine.spec.client.short}’s money on the table. ${other}` : other),
};

export const wells: Spec = {
  id: 'wells', title: 'The number on the wall', level: 3, minutes: 40, seed: 570,
  hook: 'She builds the roads that drilling rigs drive in on. It was her best year ever, she wants to sell, and all of Houston is watching the oil price.',
  teaches: ['ma.process', 'energy.basics', 'val.precedents', 'lbo.returns', 'ma.structure'],
  company: () => makeCompany(570, { listed: false, size: 'mid' }),
  client: { name: 'Gail Weiss', short: 'Gail', role: 'Founder, Villarreal Field Services', wants: 'She wants the 1,350 people in the field kept on, and she wants to know that whoever buys it can live through a bad year.', who: 'the owners', he: 'she', him: 'her', his: 'her' },
  trust: 55, leakCost: 0.03, market: (day) => 1 + FELT * (oil(day) / OIL[0][1] - 1),
  extras: (found) => found.map((x) => ({ ...x, ...({
    pay: { what: 'What Gail and two partners pay themselves', short: 'what Gail and two partners pay themselves', proof: 'Payslips. A hired chief executive, a head of field work and a bookkeeper would cost $1.4m less together.' },
    lawyers: { what: 'The lawyer for the land', proof: 'A bill for $0.4m. Every road she builds crosses land that belongs to somebody, and there is a bill like it every year.', verdict: 'There will be roads next year too, so this is a cost of building them.' },
  } as Record<string, Partial<typeof x>>)[x.id] })),
  snag: {
    name: 'the ground in Odessa', yearly: 0, once: 1.6, shows: 'meetings',
    told: 'Under the yard in Odessa a tank leaked diesel for some years before anybody noticed. It was dug out in 2019, and some of it is still down there. A firm that does this for a living says $1.6m to clean up the rest.',
    found: 'Every buyer of a company like this has somebody walk the yards and read the old papers. An old tank was in them, so they drilled a few holes. The holes smelled of diesel.',
  },
  challenge: {
    name: 'an early finish', cut: 1.1, fair: 1.1,
    claim: 'A pipeline company paid $1.1m on top last year because a job was done forty days early. That will not happen again.',
    file: 'The contract. It has one bonus in it, for one job, and the job is finished.',
  },
  repair: { what: 'Four bulldozers need new engines this year, for $0.9m together.', amount: 0.9 },
  season: [0.95, 0.99, 1.02, 1.05, 1.08, 1.09, 1.07, 1.05, 1.02, 0.96, 0.92, 0.89], onTheDay: 0.89,
  luck: { leak: 0.42, close: 0.8, goal: 0.6, shares: 0, drops: 'b4' },
  suits: (found) => found.map((x) => ({ ...x, ...({
    b1: { certain: 0.95, needs: 45, asks: 45, proud: true, risk: 'It borrows little, and it has the rest.', promise: 'It would keep the crews, and it has owned companies like this one through two bad years.', notes: [{ label: 'Why it would buy', value: 'It has a few rich families behind it and no date by which it must sell.' }, { label: 'What could stop it', value: 'It says a number once. People who ask twice do not hear from it again.' }] },
    b2: { certain: 0.72, needs: 45, asks: 60, risk: 'It has to borrow about half of the price, and its lenders read the oil price every morning.', promise: 'It would keep Gail and the field crews, and put them next to a company that checks steel pipe.', notes: [{ label: 'Why it would buy', value: 'It owns a company that inspects pipe for the same customers.' }, { label: 'What could stop it', value: 'Its lenders. They have lent to this business before, and they remember.' }] },
    b3: { certain: 0.94, needs: 30, asks: 40, risk: 'It has the money, and its board has already met about it. It does the same work in the same places, so a regulator may want to read about it.', promise: 'It would run both from its own office and keep the crews it needs, which it puts at two thirds.', notes: [{ label: 'Why it would buy', value: 'It does the same work in the same counties. One office would do for both.' }, { label: 'What could stop it', value: 'It is the competitor, and half of the foremen have worked for both.' }] },
    b4: { certain: 0.7, risk: 'It has to borrow about half of the price, and it has never bought anything in oil.', notes: [{ label: 'Why it would buy', value: 'It has raised money to invest in energy and has not spent any of it.' }, { label: 'What could stop it', value: 'Its first look at a bad week for oil.' }] },
    b5: { letter: 'range', certain: 0.93, form: { kind: 'shares', part: 0.3 }, notes: [{ label: 'Why it would buy', value: 'It repairs wells, and somebody has to build the site first.' }, { label: 'What could stop it', value: 'Its own share price follows oil too.' }] },
    b6: { certain: 0.93, notes: [{ label: 'Why it would buy', value: 'It works for the same customers in Texas, and their wells need roads.' }, { label: 'What could stop it', value: 'It has never run crews that move dirt.' }] },
  } as Record<string, Partial<typeof x>>)[x.id] })),
  more: [{ before: 'buyers.list', step: pace }],
  words: {
    'call.owner': (s) => [
      line('hollis', 'Gail Weiss. She started with one bulldozer and a pickup that belonged to her mother. I have known her since the bulldozer.', 'room'),
      owner(s, 'Villarreal was my mother’s name. I put it on the truck because Weiss looked like a law firm.', 'phone'),
      owner(s, 'Before anybody can drill, somebody has to build a road to nowhere and a flat place at the end of it. That is us. I started in the worst month you could pick, so a good year does not impress me. This was a good year.', 'phone'),
      line('renata', 'Then why sell?', 'phone'),
      owner(s, 'Because it was a good year. I have sent people home twice, in two bad ones. I know all their names. I would like the next bad one to belong to somebody with more money than me.', 'phone'),
      line('hollis', 'What will they find?', 'phone'),
      owner(s, 'Nothing. There was a thing with a tank in Odessa, but we dug that up.', 'phone'),
      line('renata', 'Statements, three years, and your list. We will be there on Monday.', 'phone'),
    ],
    'call.addbacks:after': (s) => [line('dana', `Then the book says ${$(s.shown)}. Our own accountants have been through the books, and their quality of earnings report goes out with the CIM.`)],
    'call.books': (s) => [
      owner(s, 'Here you go. The last column is the good one. Please do not get used to it, I never have.', 'email', 'The books'),
      line('dana', 'EBITDA went up by almost half in a year. Somebody is going to ask how much of that was her and how much was oil. They will also ask what a normal year looks like, and the average of these three is about $20m.'),
      line('theo', 'First we need the number they will be asking about. From the bottom up.'),
    ],
    'call.addbacks': (s) => [
      owner(s, 'The lawyers are a one-time thing. I tell them so every year.', 'phone'),
      line('dana', `At ${s.base.multiple}x it is worth reading both of their bills.`),
      line('renata', 'What goes in?'),
    ],
    'pitch.number': (s) => [
      owner(s, 'I had a banker here with boots on. New ones. He said two hundred and sixty, and that oil only goes one way from here.', 'phone'),
      line('hollis', `It is at ${price(s.day)}. A year ago it was not, and a year from now it will not be. Give her a number that is still true on a bad day.`),
      line('renata', 'Bottom and top.'),
    ],
    'pitch.number:high': (s) => [owner(s, 'Well, that is closer to the boots.', 'phone'), line('hollis', 'I hope the oil price heard that too.')],
    'pitch.number:low': (s) => [owner(s, 'I like careful. I am not sure I like that careful.', 'phone')],
    'pitch.number:fair': (s) => [owner(s, 'I can live with that. The boots never told me where his number came from. I asked twice.', 'phone')],
    'papers.snag': (s) => [
      line('theo', 'I looked up the tank in Odessa. They dug, and then they stopped digging, because that is where the money ran out. It is $1.6m to do the rest.'),
      owner(s, 'It has been years. Nobody has asked.', 'phone'),
      line('renata', 'Nobody was buying it. Do we say it?', 'phone'),
    ],
    'papers.snag:early': (s) => [owner(s, 'Fine. Put it in. I never liked that yard anyway.', 'phone'), line('dana', 'With the report and the price. A number they can check is a lot smaller than a smell.')],
    'buyers.list': (s) => [
      owner(s, 'If you call Stallings, half my foremen will know by lunch. They play softball against each other.', 'phone'),
      line('hollis', 'I would sell oil companies to people who have lost money in oil before. They have already done their panicking.'),
      line('renata', 'So who gets a call?'),
    ],
    'bids.letters': (s) => {
      const n = inState(s, 'bidding').length;
      if (n === 1) return [line('theo', `One letter. Oil is at ${price(s.day)}, and it says so in the first paragraph, as if we had done it.`), line('dana', 'And what does it say in the second one?')];
      return [
        line('theo', `The letters. Oil is at ${price(s.day)}. ${n === 2 ? 'Both of them mention' : n === 3 ? 'Two of them mention' : 'Three of them mention'} it in the first paragraph, as if we had done it.`),
        line('dana', 'One page, one kind of money.'),
      ];
    },
    'bids.invite': (s) => [
      owner(s, 'They can ride along with a crew. Five in the morning. I would like to see who turns up.', 'phone'),
      line('dana', 'Every visit takes a week, and this month a week has a price. Who comes?'),
    ],
    'meet.price': (s) => {
      const { yearly, once } = findings(s), ground = once.length > 1, n = once.length + (yearly ? 1 : 0), alone = inState(s, 'visiting').length === 1, all = [...(yearly ? ['the bonus that will not come again'] : []), ...(ground ? ['the ground in Odessa'] : []), 'four bulldozers that need new engines'];
      return [
        line('theo', `${n === 1 ? 'One finding' : `${inWords(n, true)} findings`}. ${list(all).replace(/^./, (c) => c.toUpperCase())}. ${alone ? 'The buyer' : 'One of the buyers'} multiplied ${n === 1 ? 'the engines' : n === 2 ? 'both' : 'all three'} by ${s.base.multiple}x.`),
        line('dana', `${yearly ? 'They were paying for the bonus every year, so that one is fair. ' : ''}Nobody buys new engines every year${ground && !yearly ? ', and nobody digs up the same tank every year' : ''}. Send them the sum the right way around.${ground && s.spoke === 'early' ? ` The ground was in our book, so ${alone ? 'the letter has' : 'their letters have'} it already. Do not let them take it off twice.` : ''}`),
      ];
    },
    'final.push': (s) => {
      const [a, b] = ranked(s);
      return [line('theo', `Oil is at ${price(s.day)}. It was at $84 at the top.`), line('renata', b ? `${a.name} is first and ${b.name} is second, ${$(roundTo(a.last!.worth - b.last!.worth, 1))} behind. Ten days for one more round is ten days.` : `One bid, from ${a.name}, and the oil price does not wait for us.`)];
    },
    'final.pick': (s) => [
      owner(s, onTable(s).length === 1 ? 'I have read it. I keep coming back to whether they still pick up the phone if oil goes to fifty.' : 'I have read them. I keep coming back to who still picks up the phone if oil goes to fifty.', 'room'),
      line('hollis', `It is at ${price(s.day)} today. ${onTable(s).length === 1 ? 'Ask that question about them, and then about their lenders.' : 'Ask that question about each of them, and about each of their lenders.'}`),
    ],
    'final.pick:b2': (s) => [owner(s, 'Turning Bit. More money than I have ever seen on paper. Let us get it off the paper.', 'phone')],
    'final.pick:b1': (s) => [owner(s, 'Blue Norther. Their man rode along at five and brought his own shovel. I nearly hired him.', 'phone')],
    'final.pick:b3': (s) => [owner(s, 'Stallings. I will call the foremen myself. Some of them will be glad and some will not, and I know which.', 'phone')],
    'close.peg': (s) => [
      line('dana', 'Normal working capital, and who gets to say what normal is.'),
      line('theo', 'They sent the average of the last three months. Their lawyers always do. I made a chart, and I looked at it twice.'),
    ],
    'close.pegs': (s) => [them(s.chosen!, 'Three months is what we use in every contract.', 'phone'), line('renata', 'Before you argue, look at which months those were.')],
    'close.retrade': (s) => {
      const { ask, moved } = demand(s), x = s.chosen!;
      if (x.proud) return [
        them(x, `Oil was at $${Math.round(oil(s.notes.bidOn))} when we wrote our number, and it is at ${price(s.day)}. Half of that is our problem and half of it is yours. It comes to ${$(ask)}, and the sum is on the back. If that is not all right, we shake hands and go home.`, 'phone'),
        owner(s, 'Are they bluffing?', 'phone'),
        line('hollis', 'I have known them for twenty years. I do not think they know how.', 'phone'),
      ];
      return [
        them(x, moved ? `Oil was at $${Math.round(oil(s.notes.bidOn))} when we wrote that number, and it is at ${price(s.day)}. We need ${$(ask)} off. We can still sign on Thursday.` : `Our committee is nervous. We can still sign on Thursday, at ${$(ask)} less.`, 'phone'),
        owner(s, 'I had two people in this office in tears the last time somebody said “we can still sign on Thursday”.', 'phone'),
        line('renata', moved ? `By our own page the fall in oil is worth about ${$(roundTo(moved / PASSED_ON, 0))}. Everybody knew that it could move while the lawyers wrote, so half of that is theirs to carry. The other half, ${$(moved)}, is fair to ask for. The rest is a try.` : 'Nothing has happened. They are trying.', 'phone'),
      ];
    },
    'close.wire:after': (s) => [
      owner(s, 'I am in the truck. I looked at the number, and then I looked at the mileage. One of them is a lot of road.', 'phone'),
      line('hollis', `Oil closed at ${price(s.day)} today.`, 'phone'),
      owner(s, 'I know. I heard it on the radio, and for the first time in my life I turned it off.', 'phone'),
    ],
    leak: (s) => [owner(s, 'My foreman in Midland asked me if he should update his resume. I have known him for sixteen years.', 'phone'), line('renata', 'Call every crew chief today. Then the ten largest customers. In that order.')],
  },
  last: (s) => s.over !== 'sold' ? `Oil is at ${price(s.day)}, by the way. It did not wait for us either.` : `Oil was at $84 at the top and at ${price(s.day)} when this closed. Nobody at this table knew that it would do that, and ${list(inState(s, 'chosen').map((x) => x.name))} did not know either. What we could choose was how long to stand in front of it. Tell me how you chose.`,
};
