/**
 * The highest offer is mostly a promise. Wendell sells software that churches use to collect donations, and the biggest buyer offers far more than anybody else: a third of it later, and most of the rest in its own shares.
 * It teaches that the shape of an offer can be worked on like its price. A goal the seller can still count after the sale is worth more than one that the buyer can move.
 */
import { roundTo } from '~/core/num';
import { makeCompany } from '~/finance/company';
import { $ } from '~/drills/kit';
import { after, effect, inState, line, owner, suit, them, type Spec, type State, type Step } from '../model';
import { bidFrom, onTable, ranked } from '../market';
import { demand } from '../stages/close';

/** The odds of a goal that the buyer’s own bookkeeping decides, and of one that anybody can count. */
const PROFIT = 0.4;
const COUNTED = 0.62;
const COUNTS = 'gifts through the software are above $1.5bn in the second year';
const big = (s: State) => ranked(s).find((x) => x.id === 'b1' && x.last!.later > 0);

const ASKED: Record<string, [did: string, instead: string]> = { goal: ['asked for a goal that both sides can count', 'Ask for a goal that both sides can count.'], swap: ['asked for less money and all of it at closing', 'Ask for less money and all of it at closing.'], leave: ['left the big offer as it was', 'Leave the big offer as it is.'] };
const shape: Step = {
  id: 'final.shape', stage: 'final', title: 'The shape of the big one',
  when: (s) => !!big(s),
  lines: (s) => {
    const x = big(s)!, b = x.last!;
    return [
      owner(s, `Dunmere says ${$(b.headline)}. I have read that page nine times. Then I read the page behind it.`, 'phone'),
      line('dana', `${$(b.cash)} is money. The bank gets ${$(s.base.debt)} of that. ${$(b.shares)} is Dunmere’s own shares. ${$(b.later)} comes in two years, if EBITDA is above $9m. After the sale, Dunmere decides what counts as a cost.`),
      line('theo', 'How many shares Wendell gets is settled on the day we sign. He cannot sell them for six months, so a bad half year for Dunmere is his.'),
      line('hollis', 'I sold a bowling alley like that once. The rest of the price depended on the number of games. The first thing the buyer did was tear out four lanes to put in a bar.'),
      line('renata', 'So what do we ask them to change?'),
    ];
  },
  ask: (s) => {
    const x = big(s)!, b = x.last!, all = bidFrom({ ...x, form: { kind: 'shares', part: 0.4 } }, b.worth, true);
    return {
      kind: 'choose', prompt: 'What do we ask Dunmere to change?', min: 1, max: 1,
      options: [
        { id: 'goal', label: 'Tie the later part to the gifts that go through the software', note: 'They were $1.2bn last year and have grown by 15% a year. Anybody can count them, and Dunmere cannot change them by moving costs around. A week of lawyers.' },
        { id: 'swap', label: 'A smaller price, all of it at closing', note: `It would come to about ${$(all.headline)}: ${$(all.cash)} in cash, and ${$(all.shares)} in shares.` },
        { id: 'leave', label: ranked(s).length === 1 ? 'Nothing. It is the only offer we have' : 'Nothing. It is the highest offer as it is', note: 'No more letters, and no lawyers.' },
      ],
    };
  },
  choice: () => ({ ids: ['goal', 'swap', 'leave'], min: 1, max: 1 }),
  tries: () => ['goal', 'swap', 'leave'].map((id) => ({ scene: 'final.shape', picks: [id] })),
  usual: () => ({ scene: 'final.shape', picks: ['goal'] }),
  then: (s, m) => {
    const how = m.picks![0], x = big(s)!, was = x.last!;
    if (how === 'goal' && x.form.kind === 'later') {
      x.form = { ...x.form, odds: COUNTED, goal: COUNTS };
      const now = was.cash + was.shares * 0.9 + was.later * COUNTED * 1.12 ** -x.form.years, more = roundTo(now - was.worth, 1);
      x.last = { ...was, worth: now }; x.limit = roundTo(x.limit + more, 1); x.floor = roundTo(x.floor + more, 1);
      effect(s, 'days', 7, () => 'A week to write down what a gift is.'); effect(s, 'trust', 3, () => 'Wendell likes a goal that he can look up himself.');
      effect(s, 'money', more, () => `The odds of the later part went from about ${PROFIT * 100}% to about ${COUNTED * 100}%, and we count the offer higher for it.`);
      after(s, 'final.shape:goal', () => [them(x, 'Gifts. Fine. It took our lawyers four days to define a gift. Is it a gift if it is a pie? We settled on no.', 'phone')]);
    }
    if (how === 'swap') {
      x.form = { kind: 'shares', part: 0.4 }; x.last = bidFrom(x, was.worth, true);
      effect(s, 'days', 3, () => 'Three days for a new letter.'); effect(s, 'buyer', 0, () => `Dunmere now offers ${$(x.last!.headline)}, and nothing in it has to wait for a goal.`);
      after(s, 'final.shape:swap', () => [owner(s, `So ${$(was.headline)} was ${$(x.last!.headline)} the whole time. That is what I thought when I read the second page.`, 'phone')]);
    }
    if (how === 'leave') after(s, 'final.shape:leave', () => [line('dana', 'Then the later part stays tied to EBITDA. I will send Wendell the list of things that Dunmere may count as a cost. It is a long list.')]);
  },
  did: (_, m) => `You ${ASKED[m.picks![0]][0]}.`,
  instead: (_, m) => ASKED[m.picks![0]][1],
  because: ({ move, mine, other, money }) => {
    const how = move.picks![0], sold = mine.chosen?.id === 'b1';
    if (!sold && money <= 0.05) return 'In the end it was sold to somebody else, so the shape of this offer did not matter. It is still worth asking, because it costs a week and no money.';
    if (how === 'goal') return money > 0.05 ? `The goal was a fair one, and another way would still have left about ${$(money)} more.` : 'The same goal tied to EBITDA would have been missed, because Dunmere put its own costs into the company in the first year. Gifts could be counted. The odds were near 62%, so this could have gone the other way too.';
    if (how === 'swap') return money > 0.05 ? `You sold a promise for less than it turned out to be worth, about ${$(money)} less. With odds of 62% on a goal that anybody can count, that was the price of being sure.` : 'You took less and got all of it. A later part tied to EBITDA would have paid nothing.';
    return money > 0.05 ? `The later part was tied to a number that the buyer could move, and it paid nothing. ${other.picks![0] === 'goal' ? 'Tied to the gifts it had odds near 62%, and this time it would have been paid' : 'All of it at closing would have been smaller and safer'}, and the owners would have ${$(money)} more. Over many real deals, sellers have been paid about a fifth of the most that their later parts could have brought.` : 'The later part was a gamble, and leaving it alone cost nothing this time.';
  },
  lost: ({ move }, other) => `${{ goal: 'It was worth asking. Gifts can be counted, and a buyer can move costs around.', swap: 'A smaller sum that is certain is easier to hold against another offer.' }[move.picks![0]] ?? 'The later part stayed tied to a number that the buyer can move.'} ${other}`,
};

export const gifts: Spec = {
  id: 'gifts', title: 'A third of it later', level: 3, minutes: 40, seed: 40,
  hook: 'His software collects the donations of six thousand churches. The highest offer for it is far above the others. A third of it comes later, if all goes well, and most of the rest comes in shares.',
  teaches: ['ma.structure', 'ma.process', 'val.comps', 'ev.bridge', 'acct.wc'],
  company: () => makeCompany(40, { listed: false, size: 'small' }),
  client: { name: 'Wendell Achterberg', short: 'Wendell', role: 'Founder, Underhill Software', wants: 'He wants the help desk to stay, because churches call it on Sunday mornings. He wants to be paid in something that he can count.', who: 'the owners', he: 'he', him: 'him', his: 'his' },
  trust: 60, leakCost: 0.045,
  extras: (found) => found.map((x) => ({ ...x, ...({
    pay: { what: 'What Wendell and his sister pay themselves', short: 'what Wendell and his sister pay themselves', proof: 'Two payslips, and a survey of what hired managers earn. Leonard, his second in command, already runs the company day to day.' },
    stock: { what: 'Shares given to the programmers', proof: 'Shares worth $0.4m, handed out as part of the yearly pay. No cash left the company. The programmers have asked if there will be more next year.' },
    lawyers: { proof: 'One bill, for the contract with the card company. The contract is new every year, and so is the bill.' },
    hiring: { proof: 'Recruiters for four programmers. There is a line like it in each of the last four years, because programmers leave.' },
  } as Record<string, Partial<typeof x>>)[x.id] })),
  snag: {
    name: 'the gifts without a name', yearly: 0, once: 0.9, shows: 'meetings',
    told: 'Of the $2.1m in the bank, $0.9m belongs to churches. The gifts came in over ten years with something missing on the form, and nobody could tell which church they were for.',
    found: 'The accountants added up the gifts that came in and the gifts that went out. There was $0.9m between them.',
  },
  challenge: {
    name: 'the card fees', cut: 0.4, fair: 0.2,
    claim: 'The card company raises its fees in October. That costs $0.4m a year, and last year’s numbers do not show it.',
    file: 'The letter from the card company, and the contracts with the churches. The fees do go up in October. The contracts let Underhill pass half of that on.',
  },
  repair: { what: 'The part that prints tax receipts has to be written again before January, for $0.5m.', amount: 0.5 },
  season: [0.75, 0.7, 0.65, 0.6, 1.5, 1.4, 1.3, 1.2, 1.1, 1, 0.95, 0.85], onTheDay: 0.8,
  luck: { leak: 0.5, close: 0.87, goal: 0.52, shares: -0.15, drops: 'b3' },
  suits: (found) => found.map((x) => ({ ...x, ...({
    b1: { form: { kind: 'later', part: 1 / 3, odds: PROFIT, years: 2, goal: 'EBITDA is above $9m in the second year', shares: 0.4 }, needs: 45, asks: 60, finish: 'Our lawyers finish the papers for the new shares', certain: 0.93, promise: 'It has a help desk of its own, in another state, and it has not said which one stays.', risk: 'The cash part is small, and it has that. Its shares trade at 18.8x EBITDA, so it likes to pay with them.', notes: [{ label: 'Why it would buy', value: 'It sells to the same churches. They could run on one system.' }, { label: 'What could stop it', value: 'It likes to pay with anything except money.' }] },
    b2: { certain: 0.94, promise: 'It would leave the company in Dallas and the help desk where it is.', notes: [{ label: 'Why it would buy', value: 'It collects rent for landlords. A gift every month looks a lot like rent.' }, { label: 'What could stop it', value: 'It has never had a customer that is closed on every day except Sunday.' }] },
    b3: { letter: 'range', certain: 0.93, promise: 'It would keep the help desk.', notes: [{ label: 'Why it would buy', value: 'It runs the tills in restaurants, and it wants customers who never close down.' }, { label: 'What could stop it', value: 'Two other companies it is looking at.' }] },
    b4: { letter: 'shares only', certain: 0.85, promise: 'It would join it with the rent software it owns, and keep the managers.' },
    b5: { needs: 40, certain: 0.97, promise: 'It would keep Leonard, the help desk and the name.' },
    b6: { certain: 0.84, promise: 'It would keep the managers and buy a maker of phone apps for churches.' },
  } as Record<string, Partial<typeof x>>)[x.id] })),
  more: [{ before: 'final.push', step: shape }],
  words: {
    'call.owner': (s) => [
      line('hollis', 'Wendell Achterberg. He counted the money in his church for twenty years. In quarters.', 'room'),
      owner(s, 'Every Sunday after the service, on a card table. It took until two. One day I thought, a machine could do this, and then I could eat lunch. So I wrote one. Now it does it for six thousand churches, and I have not missed a lunch since 2009.', 'phone'),
      line('renata', 'Who owns it?', 'phone'),
      owner(s, 'I have 60%. The rest is my sister, two cousins and the first nine people I hired. I paid them in shares, because I did not have anything else.', 'phone'),
      line('hollis', 'And what would you like to have in the end?', 'phone'),
      owner(s, 'Something I can count.', 'phone'),
      line('renata', 'Three years of statements, please, and your list. We will do the counting.', 'phone'),
    ],
    'call.books': (s) => [
      owner(s, 'All of it is attached. I have checked the sums twice. The third time I found nothing, and that worried me, so I checked again.', 'email', 'The books, checked'),
      line('dana', 'I like him.'),
      line('theo', 'December is their largest month by far. People remember in the last week of the year.'),
    ],
    'call.addbacks': (s) => [
      owner(s, 'The programmers got shares again last year. No money left the building. My accountant says that it does not count.', 'phone'),
      line('dana', 'Ask the programmers whether it counts.'),
      line('renata', `Every dollar that we let in goes into the price ${s.base.multiple} times. Which lines go in?`),
    ],
    'pitch.number': (s) => [
      owner(s, 'I read that Dunmere’s own shares trade at nineteen times EBITDA. I do not need nineteen. I would like to know why I would not get it.', 'phone'),
      line('dana', 'Dunmere is more than three times his size, and anybody can sell its shares on a Tuesday morning.'),
      line('renata', 'So tell him what it is worth. Bottom and top. He will write it down, and he will check it.'),
    ],
    'pitch.number:fair': (s) => [owner(s, 'I came to about the same number at the card table. Thank you.', 'phone')],
    'pitch.number:high': (s) => [owner(s, 'That is more than I got. I must have made a mistake somewhere. I will look for it.', 'phone')],
    'pitch.number:low': (s) => [owner(s, 'I counted it again, and I get more than that. Which one of us is wrong?', 'phone')],
    'papers.snag': (s) => [
      line('theo', 'There is $2.1m in the bank, and $0.9m of it is in an account called “ask Wendell”. So I asked.'),
      owner(s, 'Those are gifts. Somebody typed the wrong church or no church at all. I have kept them apart since 2014. I would never touch them. I just never found out whose they are.', 'phone'),
      line('dana', 'Then it is cash that a buyer would pay for and could not keep. Do we say so?'),
    ],
    'papers.snag:early': (s) => [owner(s, 'I am glad. It is the only account that I do not like to look at.', 'phone'), line('dana', 'It goes under the cash, with the date it started. A lawyer looks at it first, because in Texas money like that goes to the state after three years without an owner. $2.1m in the bank, $1.2m of it ours.')],
    'buyers.list': (s) => [
      owner(s, 'Dunmere calls me every spring. They are very friendly. They have never once named a sum.', 'phone'),
      line('hollis', 'A man who will not name a sum has one, and he is not proud of it.'),
      line('renata', 'Who gets a call?'),
    ],
    'bids.letters': (s) => {
      const large = !!suit(s, 'b1').first;
      if (inState(s, 'bidding').length === 1) return [line('theo', large ? 'I have one letter, with a very large number in it. I got quite excited, and then Dana turned the page over.' : 'I have one letter. I have read it four times, because Wendell will ask.'), line('dana', 'Turn it into cash today. Then we can be excited.')];
      return [
        line('theo', large ? 'I have the letters. One of them is far higher than the rest. I got quite excited, and then Dana turned the page over.' : 'I have the letters. I have read all of them twice, because Wendell will ask.'),
        line('dana', 'Turn each of them into cash today. Then we can be excited.'),
      ];
    },
    'bids.invite': (s) => [
      owner(s, 'They can come on any day except Sunday. On Sunday the phones ring from seven, and nobody here has time to look like a company.', 'phone'),
      line('dana', 'Who comes?'),
    ],
    'meet.found': (s) => [
      line('dana', `The first pass from their diligence, against our own quality of earnings report. ${s.spoke === 'early' ? 'They counted the gifts, and they got what our page says.' : 'They counted everything, including the gifts.'}${s.kept.includes('stock') ? ' The programmers’ shares are out.' : ''}`),
      line('renata', 'And there is one more, the card fees. They want $0.4m. How much of it is true?'),
    ],
    'final.pick': (s) => [
      owner(s, 'I have made my own table. I have a column for money, a column for paper, and a column for maybe.', 'room'),
      line('dana', 'That is the right table.'),
      line('renata', onTable(s).length === 1 ? 'And there is one row in it. Do we tell him to take it?' : 'Then which one do we tell him to take?'),
    ],
    'final.pick:b1': (s) => [owner(s, suit(s, 'b1').form.kind === 'later' ? 'Dunmere, then. I have bought a notebook for the two years. I will write the number down every Sunday.' : 'Dunmere. Paper and money, and no maybe. I can explain that to my cousins.', 'phone')],
    'final.pick:b2': (s) => [owner(s, 'The rent people. They asked the help desk what the hardest question was. Nobody from Dunmere asked the help desk anything.', 'phone')],
    'final.pick:b4': (s) => [owner(s, 'The fund. They brought a table that was better than mine. I have asked them for the file.', 'phone')],
    'final.pick:b5': (s) => [owner(s, 'Slipway. One of them stayed for lunch, and we talked about bells.', 'phone')],
    'close.guard': (s) => [
      line('dana', s.bid && s.bid.later && s.bid.shares ? `The contract has fifteen pages of promises, which lawyers call representations and warranties. Somebody has to stand behind them. Look at the cash before you choose. There is ${$(s.bid.cash)} of it, and the bank gets ${$(s.base.debt)}.` : 'The contract has fifteen pages of promises, which lawyers call representations and warranties. The accounts are right, the taxes are paid, nobody is suing. If one of them is false, the buyer wants to be paid back.'),
      line('theo', s.bid && s.bid.later && s.bid.shares ? `With 10% of the cash and the shares held back, Wendell sells his company for ${$(s.bid.headline)} and goes home with enough for one house. For now, I mean. An insurer could stand behind the promises. In most sales the buyer pays for that, and ${s.chosen!.name.split(' ')[0]} will not.` : 'Either 10% of the price sits with a third party for eighteen months, or somebody pays an insurer to stand behind it. In most sales the buyer pays for that. This buyer wants the 10%, so the owners would have to.'),
    ],
    'close.peg': (s) => [
      line('dana', 'Working capital. Churches pay for the year in January, so the company owes them the rest of the year. That makes it negative. Do not let the sign frighten you.'),
      line('theo', 'It frightened me a little.'),
    ],
    'close.retrade': (s) => {
      const { ask, found } = demand(s), x = s.chosen!;
      return [
        them(x, found ? `Your client has $0.9m in an account called “ask Wendell”. We asked him. We would like ${$(ask)} off, and we would like it before Thursday.` : `Giving was down in our own numbers last month. We can still sign on Thursday, at ${$(ask)} less.`, 'phone'),
        owner(s, found ? 'I told them the truth. It did not sound as good as it does in my head.' : 'Giving is always down in a month that is not December. I can send them seventeen Decembers.', 'phone'),
        line('renata', found ? 'What it costs is theirs. The rest is them being annoyed, and we can talk about how much that is.' : 'Send me the Decembers. Then we decide.', 'phone'),
      ];
    },
    'close.wire': (s) => [
      line('dana', `Closing morning. The gifts without a name are inside the ${$(s.base.cash)} of cash. The buyer has already taken them off its price, so on my page the cash counts in full. Take them off again and Wendell pays twice.`),
      line('renata', 'So check it. Then check it again.'),
    ],
    'close.wire:after': (s) => {
      const f = s.chosen?.form, later = f?.kind === 'later', met = f?.kind === 'later' && f.odds >= s.luck.goal;
      return later ? [
        line('theo', 'Two years later. Wendell sent us a photo of a page in a notebook.', 'email', 'The other third'),
        owner(s, met ? 'It came in on a Tuesday. I counted it. Then I called my cousins, and they asked me to count it again.' : 'It did not come. They sent me sixteen pages on why. The gifts were up. The costs were up more, and most of those costs were theirs.', 'phone'),
        line('hollis', met ? 'I am going to tell people about this one, in place of the bowling alley.' : 'They tore out four lanes.', 'phone'),
      ] : [
        owner(s, 'I have looked at the account. It has all the digits. On Sunday I sat at the back, and somebody passed me the plate, and I had nothing smaller than a twenty.', 'phone'),
        line('hollis', 'What did you do?', 'phone'),
        owner(s, 'I put it in. Then I went home and had lunch.', 'phone'),
      ];
    },
    leak: (s) => [owner(s, 'A pastor in Tulsa asked me if his gifts are safe with the new people. I said, what new people. Then I had to sit down.', 'phone'), line('renata', 'You write to all six thousand today. Short. What changes for them today, which is nothing, and who to call.')],
  },
};
