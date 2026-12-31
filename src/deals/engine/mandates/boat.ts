/**
 * The add-backs are half the story. Stan has run his life through the company for forty years, and he has kept a list.
 * It teaches to take a list line by line: some of it is fair, some is half fair, and somebody has to run the company after the sale. The awkward thing is a guarantee he signed for a nephew.
 */
import { makeCompany } from '~/finance/company';
import { $ } from '~/drills/kit';
import { after, effect, inState, line, owner, suit, them, type Extra, type Spec, type State, type Step } from '../model';
import { demand } from '../stages/close';

const karen = (s: State, text: string, by?: 'phone' | 'room' | 'email') => line({ name: 'Karen Zielinski', role: `President, ${s.base.company.name}`, side: 'client' }, text, by);
const LIST: Extra[] = [
  { id: 'branch', what: 'Closing the branch in Terre Haute', amount: 1.1, accepted: 1.1, proof: 'Severance, moving vans and the end of a lease, all between March and May. No branch was closed in the four years before.', verdict: 'It happened once, and there are bills for all of it.' },
  { id: 'stan', what: 'What Stan pays himself', short: 'what Stan pays himself', amount: 0.3, accepted: 0.3, proof: 'He is chairman. He comes in on Fridays, with doughnuts. A chairman who comes in on Fridays costs $0.3m less than this.', verdict: 'The next owner will not pay it.' },
  { id: 'boat', what: 'The boat, on days with the family', short: 'the boat on days with the family', amount: 0.1, accepted: 0.1, proof: 'Fuel, a slip on Kentucky Lake and a captain called Rick. By the logbook, about half of the days were like this.', verdict: 'The logbook agrees. No customer was on board.' },
  { id: 'guests', what: 'The boat, on days with customers', short: 'the boat on days with customers', amount: 0.1, accepted: 0, proof: 'The other half. The logbook has their names in it, and what they caught.', verdict: 'The next owner will have to take customers somewhere too.' },
  { id: 'lease', what: 'The hunting lease', amount: 0.1, accepted: 0.1, proof: 'Four hundred acres and a cabin. Nobody who works for the company has ever been invited.', verdict: 'It has nothing to do with air conditioners.' },
  { id: 'daughter', what: 'A salary for a daughter in Scottsdale', amount: 0.1, accepted: 0.1, proof: 'She is on the payroll as a regional manager. The company has no branch in Arizona.', verdict: 'She does no work for it, so nobody has to be hired in her place.' },
  { id: 'karen', what: 'Karen’s pay', short: 'Karen’s pay', amount: 0.3, accepted: 0, proof: 'She is the president. She earns what presidents of companies this size earn.', verdict: 'Somebody has to run the company, and that person will want to be paid.' },
  { id: 'trucks', what: 'Truck repairs after a hard winter', amount: 0.2, accepted: 0, proof: 'Repair bills. There was a hard winter in each of the last four years.', verdict: 'A thing that happens every year is a cost of being in business.' },
  { id: 'savings', what: 'One back office instead of two', amount: 0.6, accepted: 0, proof: 'A plan on a napkin, from a restaurant that has closed since. Nothing has been spent on it or saved by it.', verdict: 'Nothing has been saved yet, so nobody pays for it.' },
];

const TALKS: Record<string, [did: string, instead: string]> = { stan: ['let Stan answer their questions', 'Let Stan answer their questions.'], karen: ['asked Karen to answer their questions', 'Ask Karen to answer their questions.'], both: ['put both of them in the room, with us', 'Put both of them in the room, with us.'] };
const talker: Step = {
  id: 'meet.talker', stage: 'meetings', title: 'Who answers the questions',
  arrive: (s) => { s.day += 1; },
  lines: (s) => [
    line('dana', 'The accountants have forty questions, and they would like a person to go with them. Not a file. Question one is whether the company has been taking the boat and the hunting lease off its taxes. It hardly ever may.'),
    owner(s, 'I will do it. I know where everything is. I put it there.', 'phone'),
    karen(s, 'Dad told the last people who asked about the boat which boat they meant.', 'phone'),
    line('renata', 'One of them talks. Which one?'),
  ],
  ask: () => ({
    kind: 'choose', prompt: 'Who sits with the accountants for two days?', min: 1, max: 1,
    options: [
      { id: 'stan', label: 'Stan', note: 'It is his company, and everybody likes him within five minutes.' },
      { id: 'karen', label: 'Karen', note: 'She runs it, and she answers what she is asked. He will feel it.' },
      { id: 'both', label: 'Both of them, with Dana between them', note: 'It takes most of a week to get ready.' },
    ],
  }),
  choice: () => ({ ids: ['stan', 'karen', 'both'], min: 1, max: 1 }),
  tries: () => ['stan', 'karen', 'both'].map((id) => ({ scene: 'meet.talker', picks: [id] })),
  usual: () => ({ scene: 'meet.talker', picks: ['karen'] }),
  then: (s, m) => {
    const how = m.picks![0];
    if (how === 'stan') { s.doubt += 0.014; effect(s, 'trust', 3, () => 'Stan had two very good days.'); after(s, 'meet.talker:stan', () => [line('dana', 'They laughed for two days. They also have nine new questions, and four of them are about the other boat.')]); }
    if (how === 'karen') { s.doubt = Math.max(0, s.doubt - 0.008); effect(s, 'trust', -4, () => 'Stan sat in the next room for two days, and nobody came in.'); after(s, 'meet.talker:karen', () => [line('dana', 'Forty questions, forty answers. The longest was nine words. They closed their laptops at three.'), owner(s, 'She did not need me. I suppose that is what I wanted.', 'phone')]); }
    if (how === 'both') { effect(s, 'days', 5, () => 'A week to get two people ready to say one thing.'); effect(s, 'trust', 1, () => 'Stan told the stories and Karen gave the numbers.'); after(s, 'meet.talker:both', () => [line('dana', 'I kicked him under the table twice. He thanked me afterward.')]); }
  },
  did: (_, m) => `You ${TALKS[m.picks![0]][0]}.`,
  instead: (_, m) => TALKS[m.picks![0]][1],
  because: ({ move, other, money }) => {
    const how = move.picks![0];
    if (how === 'stan') return money > 0.05 ? `Everybody liked him, and he told them things nobody had asked about. An accountant who hears about a second boat looks for a third. That cost about ${$(money)}.` : 'He told them things nobody had asked about, and this time it did no harm.';
    if (how === 'karen') return money > 0.05 ? `Her answers were better. What it did to Stan was worse, and he stopped listening to you later on. That cost about ${$(money)}.` : `She gave short answers to the questions that were asked, and the accountants found nothing new to wonder about.${money < -0.05 ? ` That was worth ${$(-money)}.` : ''}`;
    return money > 0.05 ? `It was fair to both of them, and it was slower and longer than it had to be. ${other.picks![0] === 'karen' ? 'Karen alone' : 'Stan alone'} would have been worth about ${$(money)} more.` : 'He told the stories, she gave the numbers, and nobody left with a new question.';
  },
  lost: ({ move }, other) => `${{ stan: 'He told them things nobody had asked about, and an accountant who hears about a second boat looks for a third.', karen: 'She gave short answers to the questions that were asked, and the accountants found nothing new to wonder about.', both: 'He told the stories, she gave the numbers, and nobody left with a new question.' }[move.picks![0]] ?? ''} ${other}`.trim(),
};

export const boat: Spec = {
  id: 'boat', title: 'The boat is in the books', level: 2, minutes: 40, seed: 61,
  hook: 'Stan sells air conditioners in Indiana. He has a boat, a hunting lease and a daughter in Scottsdale, and the company has been paying for all three.',
  teaches: ['acct.qoe', 'ma.process', 'acct.wc', 'val.precedents', 'ma.structure'],
  company: () => makeCompany(61, { listed: false, size: 'small' }),
  client: { name: 'Stan Zielinski', short: 'Stan', role: 'Chairman, Zielinski Air Supply', wants: 'He wants his daughter Karen to go on running the company, and he wants to keep the boat.', who: 'the family', he: 'he', him: 'him', his: 'his' },
  trust: 62, leakCost: 0.03,
  extras: () => LIST,
  snag: {
    name: 'the nephew’s restaurant', yearly: 0, once: 1.4, shows: 'close',
    told: 'In 2021 Stan signed a paper at the bank. If his nephew’s barbecue restaurant in Owensboro cannot pay back its loan of $1.4m, Zielinski Air Supply will. The restaurant has been closed since August.',
    found: 'Before a sale the buyer’s lawyer has the company ask every bank what it owes and what it has promised to pay for others. This one answered two days before signing, on one page.',
  },
  challenge: {
    name: 'the hot summer', cut: 0.4, fair: 0.2,
    claim: 'Last summer was hot. People bought air conditioners they would have bought next year, so EBITDA should be $0.4m lower.',
    file: 'Sales by month next to the temperatures. It was hot, and about half of what they say is true.',
  },
  repair: { what: 'Six delivery trucks have more than 400,000 miles on them, and replacing them now costs $0.5m.', amount: 0.5 },
  season: [0.86, 0.84, 0.86, 0.9, 0.93, 0.97, 1.03, 1.08, 1.12, 1.14, 1.15, 1.12], onTheDay: 1.08,
  luck: { leak: 0.4, close: 0.84, goal: 0.5, shares: 0.05, drops: null },
  suits: (found) => found.map((x) => ({ ...x, ...({
    b1: { asks: 45, needs: 35, finish: 'We have counted the stock in your branches', certain: 0.95, risk: 'It has the money. One of our brands does not sell to it, and could leave us after the sale.', promise: 'It has a president already. Karen would be thanked and paid for a year.', notes: [{ label: 'Why it would buy', value: 'It has 95 branches to the west of here and none in Indiana.' }, { label: 'What could stop it', value: 'One of the brands on our shelves does not sell to it.' }] },
    b2: { asks: 60, needs: 45, certain: 0.93, risk: 'It has the money. It also has a committee for everything.', promise: 'It would keep Karen and the branches, and change the sign.', notes: [{ label: 'Why it would buy', value: 'It sells wire to the same contractors and has no air conditioners.' }, { label: 'What could stop it', value: 'It is more than twenty times our size, and nobody there is in a hurry.' }] },
    b3: { letter: 'range', certain: 0.93, promise: 'It would keep the branches and run them from North Carolina.', keeps: false, notes: [{ label: 'Why it would buy', value: 'It wants to be in the Midwest, and this is the Midwest.' }, { label: 'What could stop it', value: 'It bought two companies last year and is still unpacking.' }] },
    b4: { asks: 60, needs: 45, certain: 0.8, risk: 'It needs its lenders, and they will read the list of add-backs too.', promise: 'It would keep Karen and give her a second company to run.', form: { kind: 'later', part: 0.2, odds: 0.5, years: 1, goal: 'EBITDA reaches $12m next year' }, notes: [{ label: 'Why it would buy', value: 'It owns a company that sells shingles, and the same builders buy both.' }, { label: 'What could stop it', value: 'Its lenders go by the lowest EBITDA anybody shows them.' }] },
    b5: { needs: 40, certain: 0.97, promise: 'It would keep Karen, the name and the doughnuts.', notes: [{ label: 'Why it would buy', value: 'People will need cold air in twenty years.' }, { label: 'What could stop it', value: 'Price. It leaves early when others get excited.' }] },
    b6: { name: 'Old Cannery Capital', what: 'Old Cannery Capital is a private equity fund that has not owned a company in this industry yet.', letter: 'shares only', certain: 0.86, notes: [{ label: 'Why it would buy', value: 'It would buy this one and then a parts dealer in the next city.' }, { label: 'What could stop it', value: 'Its return comes out of EBITDA, so every add-back is an argument.' }] },
  } as Record<string, Partial<typeof x>>)[x.id] })),
  more: [{ before: 'meet.asked', step: talker }],
  words: {
    'call.owner': (s) => [
      line('hollis', 'Stan Zielinski. We met on a boat. It is a nice boat. I did not know then who was paying for it.', 'room'),
      owner(s, 'My father started with one van and a ladder. I have fourteen branches. When it is a hundred degrees and somebody’s mother cannot breathe, a man drives to one of my counters at six in the morning, and we have the part.', 'phone'),
      owner(s, 'Karen runs it now. She runs it better than I did, and she tells me so. Whoever buys it has to keep her. I want to sell while people still laugh at my jokes.', 'phone'),
      line('renata', 'Is there anything in the books that a stranger would not understand?', 'phone'),
      owner(s, 'Everything is in the books. That is the beauty of it. I made a list for you, with the boat and so on.', 'phone'),
      line('renata', 'And anything that is not in the books?', 'phone'),
      owner(s, 'I signed something for my nephew once. He makes ribs. That is a family thing.', 'phone'),
      line('hollis', 'Send us the list, Stan.', 'phone'),
    ],
    'call.books': (s) => [
      owner(s, 'Here is the list. I did it on Sunday, with my wife. She found two more.', 'email', 'The list!!'),
      line('theo', 'Eight lines. The books say $9.3m and Stan says $12.2m. I have never seen a boat do that.'),
      line('dana', 'Start with what the books say. Walk up from the bottom. Then we talk about the boat.'),
    ],
    'call.addbacks': (s) => [
      owner(s, 'Take all of it. It is all true.', 'phone'),
      line('dana', `It is all true. That is one question. The other one is whether the next owner has to pay it again. At ${s.base.multiple}x, the whole list is worth more than ${$(25, 0)}.`),
      line('renata', 'One bad line makes them read the good ones twice. Which ones go in?'),
    ],
    'call.addbacks:after': (s) => [line('dana', `Then the book says ${$(s.shown)}. I will need a paper for every line.${s.kept.includes('boat') ? ' For the boat I will need the logbook.' : ''}`)],
    'pitch.number': (s) => [
      owner(s, 'My brother-in-law sold his car wash for twelve times. So I took twelve times my number. It comes to a hundred and forty-six.', 'phone'),
      line('hollis', 'That is a car wash, and it was his number. Give Stan ours, and show him where it comes from.'),
      line('renata', 'Bottom and top.'),
    ],
    'pitch.number:high': (s) => [owner(s, 'Now you are talking. I will tell my wife. She has been looking at a bigger boat.', 'phone'), line('renata', 'So now there are two boats in it.')],
    'pitch.number:low': (s) => [owner(s, 'That is a small number for a man with fourteen branches.', 'phone')],
    'pitch.number:fair': (s) => [owner(s, 'So a car wash is worth more than cold air. Fine. At least you did not laugh.', 'phone')],
    'papers.snag': (s) => [
      line('theo', 'The nephew who makes ribs. Stan signed for his loan, in the name of the company. It is $1.4m, and the restaurant closed in August.'),
      owner(s, 'He will pay it back. He is a good kid. He is forty-four.', 'phone'),
      line('renata', 'Do we say it?'),
    ],
    'papers.snag:early': (s) => [owner(s, 'All right. I called him. He cried, and then I cried, and then he sent me the papers.', 'phone'), line('dana', 'It counts like a debt, at $1.4m. Every buyer will take it off its price, so they may as well do it with our page.')],
    'papers.snag:never': (s) => [owner(s, 'Good. My sister does not know either.', 'phone'), line('hollis', 'The bank knows, Stan.', 'phone')],
    'buyers.list': (s) => [
      owner(s, 'Call everybody. The more the merrier. I will take them all out on the lake.', 'phone'),
      line('dana', 'Please do not take them out on the lake.', 'phone'),
      line('renata', 'Who gets a call?'),
    ],
    'bids.letters': (s) => {
      const all = inState(s, 'bidding'), later = all.some((x) => x.form.kind === 'later'), shares = all.some((x) => x.letter === 'shares only');
      if (all.length === 1) return [line('theo', 'One letter. It asks whether the boat comes with it.'), line('dana', 'Then we read that one twice. What is it worth in cash, today?')];
      return [
        line('theo', 'The letters are in. One of them asks whether the boat comes with it.'),
        line('dana', `${later && shares ? 'One of them pays part of it next year, and one gives a price for the shares. ' : later ? 'One of them pays part of it next year. ' : shares ? 'One of them gives a price for the shares. ' : ''}Put them all in one kind of money.`),
      ];
    },
    'bids.invite': (s) => [
      karen(s, 'I can do four of these. After that I will start telling them what I think.', 'phone'),
      line('renata', 'Who comes?'),
    ],
    'final.pick': (s) => [
      owner(s, 'I told everybody that Karen stays. I told her mother. So how much does it cost me to be a man of my word?', 'room'),
      line('hollis', 'That is the right question, and it has a number. Look at the table.'),
    ],
    'final.pick:b1': (s) => [owner(s, 'I will tell her myself. I will do it on Friday. No, today.', 'phone'), karen(s, 'He told me. I am all right. I had updated my resume before you ever called.', 'phone')],
    'final.pick:b2': (s) => [owner(s, 'They keep Karen and change the sign. The sign was ugly. My father painted it.', 'phone')],
    'final.pick:b4': (s) => [owner(s, 'Karen gets two companies out of it. She will be unbearable at Thanksgiving.', 'phone')],
    'final.pick:b5': (s) => [owner(s, 'They asked what kind of doughnuts. Sold.', 'phone')],
    'close.retrade': (s) => {
      const { ask, found } = demand(s), x = s.chosen!;
      return found
        ? [them(x, `We got a letter from a bank in Owensboro. It says you owe $1.4m for a restaurant. We need ${$(ask)} off, and I would like to hear what else you have signed.`, 'phone'), owner(s, 'He was going to pay it back.', 'phone'), line('renata', 'The $1.4m is real, and it was always going to be real. The rest is what it costs that they heard it from a bank.', 'phone')]
        : [them(x, `We have been over the numbers again. It is a lot of add-backs, Stan. We can sign on Thursday, at ${$(ask)} less.`, 'phone'), owner(s, 'They ate my doughnuts for six weeks, and now they do this?', 'phone'), line('renata', 'They agreed to every one of those lines in writing. This is the part where people try.', 'phone')];
    },
    'close.wire:after': (s) => [
      owner(s, 'It is there. I looked at it on the boat. I paid for the fuel myself this morning, and do you know what that costs?', 'phone'),
      line('dana', 'I do. It was on page four.', 'phone'),
      owner(s, s.chosen && suit(s, s.chosen.id).keeps ? 'Karen opened the counters at six, the way she always does. I drove by. She told me to go home.' : 'Karen starts something of her own in the spring. She has asked me for a loan. I asked her for a business plan, and she sent one.', 'phone'),
    ],
    leak: (s) => [owner(s, 'A contractor asked me at the counter whether he should buy somewhere else next year. I gave him a doughnut. I did not know what to say.', 'phone'), line('renata', 'Karen calls the twenty largest today. She says the same thing twenty times.')],
  },
};
