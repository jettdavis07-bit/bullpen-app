/**
 * The easy one. A healthy business, an owner who has counted bolts for thirty-one years and would like to stop, and enough buyers.
 * It teaches the order of things. The one thing to notice is said in passing on the first call: her brother owns the building and has never raised the rent.
 */
import { makeCompany } from '~/finance/company';
import { $, roundTo } from '~/drills/kit';
import { inState, inWords, line, owner, suit, them, type Spec } from '../model';
import { onTable } from '../market';
import { demand } from '../stages/close';

export const bolts: Spec = {
  id: 'bolts', title: 'Four-cent bolts', level: 1, minutes: 35, seed: 164,
  hook: 'She has kept other people’s bins full for thirty-one years. Now she would like somebody to buy the company, and she still has to buy groceries in that town.',
  teaches: ['ma.process', 'acct.qoe', 'val.precedents', 'ev.bridge', 'acct.wc'],
  company: () => makeCompany(164, { listed: false, size: 'small' }),
  client: { name: 'Amparo Cantu', short: 'Amparo', role: 'Owner, Cantu Fasteners', wants: 'She wants the 150 people kept on and the warehouse to stay in Albuquerque, and she wants it done this year.', who: 'the family', he: 'she', him: 'her', his: 'her' },
  trust: 60, leakCost: 0.03,
  extras: (found) => found.map((x) => x.id === 'savings' ? { ...x, proof: 'Aaron wants to put the back office in one place next year. He has a drawing. Nothing has been spent on it or saved by it yet.' } : x.id === 'pay' ? { ...x, what: 'Pay of the family above the going rate', proof: 'Payslips for Amparo and two cousins, and a survey of what hired managers earn in companies of this size. The difference is $0.6m.' } : x),
  snag: {
    name: 'the rent on the warehouse', yearly: 0.2, once: 0, shows: 'close',
    told: 'The warehouse in Albuquerque belongs to Amparo’s brother. The company pays him $0.3m a year, a rent that was set in 2009. Three buildings like it on the same road rent for about $0.5m. The lease ends in June of next year.',
    found: 'The buyer’s lawyer read the lease in the last week. It ends next June, and the rent in it is from 2009.',
  },
  challenge: {
    name: 'freight', cut: 0.2, fair: 0,
    claim: 'Freight cost less last year than the year before. It will go back up, so EBITDA should be $0.2m lower.',
    file: 'The contract with the trucking company. It was signed in March and holds last year’s rates for two years.',
  },
  repair: { what: 'The racks in the warehouse failed an inspection, and replacing them costs $0.4m.', amount: 0.4 },
  season: [1.04, 1.01, 0.95, 0.9, 0.9, 0.94, 0.99, 1.02, 1.05, 1.07, 1.07, 1.06], onTheDay: 1.04,
  luck: { leak: 0.36, close: 0.5, goal: 0.6, shares: -0.08, drops: 'b3' },
  suits: (found) => [
    ...found.map((x) => ({ ...x, ...({
      b1: { promise: 'It would run the company from its own head office and close the one in Albuquerque within a year.', risk: 'It wants to speak to ten customers before it signs.', certain: 0.92, needs: 45, asks: 60, finish: 'We have spoken to ten of your customers', notes: [{ label: 'Why it would buy', value: 'It does the same work in the same states, and one head office is cheaper than two.' }, { label: 'What could stop it', value: 'It is the competitor. Its salespeople meet our customers every week.' }] },
      b2: { letter: 'range', promise: 'It has a branch four miles from the warehouse and sells no bolts. It would keep the people and the building.', risk: 'It has the money.', notes: [{ label: 'Why it would buy', value: 'It sells bearings to the same factories and has no bolts to offer them.' }, { label: 'What could stop it', value: 'It has never kept bins full for anybody, so it needs the people who do.' }] },
      b3: { form: { kind: 'shares', part: 0.35 }, promise: 'It would leave the company alone and add a name to the letterhead.', risk: 'It has the cash part. The rest is its own shares.', notes: [{ label: 'Why it would buy', value: 'It sells connectors and sensors, and bolts go into the same machines.' }, { label: 'What could stop it', value: 'Its own shareholders, who were promised a quiet year.' }] },
      b4: { form: { kind: 'later', part: 0.25, odds: 0.45, years: 2, goal: 'EBITDA reaches $10m in the second year' }, asks: 60, notes: [{ label: 'Why it would buy', value: 'It already owns a company that sells bearings in Florida and Georgia, and would join the two.' }, { label: 'What could stop it', value: 'Its lenders want to see that the two fit.' }] },
      b5: { name: 'Orchard Wharf Partners', what: 'Orchard Wharf Partners invests the money of a few families. It borrows less than other funds and has no date by which it must sell.', needs: 30, asks: 30, certain: 0.97, promise: 'It would keep the managers, the name and the building.', risk: 'It uses little borrowed money and has the rest.', notes: [{ label: 'Why it would buy', value: 'It likes companies that people will still need in twenty years.' }, { label: 'What could stop it', value: 'Price. It has never won an auction, and is proud of it.' }] },
      b6: { name: 'Cobbler Hill Capital', what: 'Cobbler Hill Capital is a private equity fund that has not owned a company in this industry yet.', letter: 'shares only', notes: [{ label: 'Why it would buy', value: 'It wants to buy one distributor and then six small ones.' }, { label: 'What could stop it', value: 'It has nothing to save, so anybody in the trade can outbid it.' }] },
    } as Record<string, Partial<typeof x>>)[x.id] })),
    { id: 'd1', name: 'An importer in Long Beach', kind: 'strategic', buyer: null, what: 'It ships bolts from Taiwan and would like a warehouse of its own.', notes: [{ label: 'Why it would buy', value: 'It asks a lot of questions about who buys what from us.' }, { label: 'What could stop it', value: 'It has $9m of sales, and no bank would lend it the rest.' }], person: { name: 'The owner', role: 'Owner' }, floor: 0, limit: 0, form: { kind: 'cash' }, letter: 'price', talks: 0.05, certain: 0, risk: '', needs: 60, asks: 60, finish: 'Our bank answers', keeps: false, promise: '', state: 'on the list' },
    { id: 'd2', name: 'A search fund in Dallas', kind: 'financial', buyer: null, what: 'Two business school graduates who are looking for one company to buy and run.', notes: [{ label: 'Why it would buy', value: 'They have read about bins.' }, { label: 'What could stop it', value: 'Their investors have promised them up to $12m.' }], person: { name: 'The older of the two', role: 'Partner' }, floor: 0, limit: 0, form: { kind: 'cash' }, letter: 'price', talks: 0.02, certain: 0, risk: '', needs: 60, asks: 60, finish: 'Our investors agree', keeps: true, promise: '', state: 'on the list' },
  ],
  words: {
    'call.owner': (s) => [
      line('hollis', 'Amparo Cantu has a company in Albuquerque that sells bolts. Her grandfather started it with a cart. She asked for somebody who listens, so I am bringing you.', 'room'),
      owner(s, 'We keep bins full. The bins stand in other people’s factories, and my job is that nobody ever finds one empty. I have done it for thirty-one years. Last month I caught myself counting the spoons in a restaurant.', 'phone'),
      owner(s, 'I have one son who is a dentist and one who plays the cello. I asked both of them, twice. So I hired Aaron to run it, and now I would like to sell it while I can still enjoy not doing it.', 'phone'),
      line('renata', 'What do you want out of it, besides the money?', 'phone'),
      owner(s, 'A hundred and fifty people work here. For some of them it is the second generation. I would like to be able to buy groceries in this town afterward. And I would like it done this year.', 'phone'),
      line('hollis', 'Who owns the building?', 'phone'),
      owner(s, 'My brother. He has charged us the same rent since 2009. He is a good brother.', 'phone'),
      line('renata', 'Send us three years of statements, and a list of anything odd that is in them. We will come and see you.', 'phone'),
    ],
    'call.books': (s) => [
      owner(s, 'Three years, attached. My accountant stops at net income. He says that everything above it is opinion. The list is mine.', 'email', 'Statements'),
      line('theo', 'Buyers pay a multiple of EBITDA, and her page ends five lines below it. So you walk back up.'),
      line('dana', 'And there is a list. There is always a list.'),
    ],
    'call.addbacks': (s) => [
      owner(s, 'The savings are Aaron’s. He is going to put the back office in one place. I think he has already chosen the chairs.', 'phone'),
      line('dana', `At ${s.base.multiple}x, a line of $0.1m is ${$(roundTo(0.1 * s.base.multiple, 1))} of price. That is why these lists get long.`),
      line('renata', 'You will have to defend each one to an accountant who is paid to say no. Which ones go in?'),
    ],
    'pitch.number': (s) => [
      owner(s, 'A man from another bank flew in on Tuesday. He said a hundred and ten million. He did not ask to see the warehouse.', 'phone'),
      line('hollis', 'I once told a man forty million over lunch. By dinner he had spent it. When the letters said thirty-four, he looked at me as if I had taken six out of his coat.'),
      line('renata', 'She will ask you, not me. Give me the bottom and the top. You will be hearing both of them again.'),
    ],
    'call.addbacks:after': (s) => [line('dana', `Then the book says ${$(s.shown)}. Our own accountants have been through the books, and their quality of earnings report goes out with the CIM.`)],
    'pitch.number:high': (s) => [owner(s, 'That sounds more like the other man. Good. I will tell my sons.', 'phone'), line('renata', 'We have the mandate. You also have a number to live up to.')],
    'pitch.number:tax': () => [line('dana', 'That was before tax. Cantu is an S corporation, so the profit is taxed once, on the owners’ own returns, rather than inside the company and again when it reaches them. Buyers may still ask for a tax election so they can step up the basis.')],
    'pitch.number:low': (s) => [owner(s, 'He said a hundred and ten, and you say this. One of you has not looked at my company.', 'phone'), line('renata', 'She signed with us because Hollis asked her to. A low number is safe for us. That does not make it advice.')],
    'pitch.number:fair': (s) => [owner(s, 'You showed me where it comes from. He showed me a picture of a boat. Where do I sign?', 'phone')],
    'papers.snag': (s) => [
      line('theo', 'Remember the building? Her brother gets $0.3m a year for it. The three next to it rent for about $0.5m. Once he hears what the company sold for, I think he will remember that he is a landlord.'),
      owner(s, 'It is a family matter. Does it really belong in a book?', 'phone'),
      line('renata', 'Do we say it, or do we wait to be asked?'),
    ],
    'papers.snag:early': (s) => [owner(s, 'I told him. He said he would have raised it years ago if I had been nicer about Christmas. He will sign a new lease at the going rate on the day we sell. Put it in.', 'phone'), line('dana', 'Page eleven, with the number next to it. They are going to do that sum. I want them to do it with our figures.')],
    'buyers.list': (s) => [
      owner(s, 'Timber Ferry. I have been competing with them since I was twenty-four. They send me a calendar every year. If you call them, call them last.', 'phone'),
      line('hollis', 'The best price usually comes from somebody you did not expect. So does the call from a customer who has heard.'),
      line('renata', 'Every name here is one more bidder and one more person who knows. Who gets a call?'),
    ],
    'bids.letters': (s) => {
      const n = inState(s, 'bidding').length;
      if (n === 1) return [line('theo', 'One of them wrote. It is “excited” twice on one page.'), owner(s, 'I read it four times. They spelled Albuquerque wrong.', 'phone'), line('dana', 'Then we had better like it. What is it worth in cash, today, for the whole business?')];
      return [
        line('theo', `${inWords(n, true)} of them wrote. Everybody is “excited”. After that word they have nothing in common.`),
        owner(s, `I read ${n === 2 ? 'both of them' : 'them all'} twice. One of them spelled Albuquerque wrong.`, 'phone'),
        line('dana', 'Put them on one page and in one kind of money. Cash on the day is the unit.'),
      ];
    },
    'bids.invite': (s) => [
      owner(s, 'Aaron can give the tour. I will stand where I can see them look at the bins. You learn a lot about people that way.', 'phone'),
      line('dana', 'Each one we invite costs Aaron a week. Each one we drop is gone. Three or four is usual, which is a habit and not a law.'),
    ],
    'final.pick': (s) => [
      owner(s, `My father would have taken ${onTable(s).length === 1 ? 'the money' : 'the highest one'} and moved to Santa Fe. I still have to live here. What would you do?`, 'room'),
      line('hollis', 'Remember what she said on the first day. All of it.'),
    ],
    'final.pick:b1': (s) => [owner(s, 'Timber Ferry. Then I tell the office myself, before lunch, and not by email.', 'phone')],
    'final.pick:b2': (s) => [owner(s, 'Good. Their people asked the pickers what they would change, and wrote it down.', 'phone')],
    'final.pick:b5': (s) => [owner(s, 'They asked about my grandfather’s cart. It is in the lobby, and most people walk past it.', 'phone')],
    'close.retrade': (s) => {
      const { ask, found } = demand(s), x = s.chosen!;
      return [
        them(x, found ? `Our lawyer has read the lease. It ends in June, and the rent is from 2009. I am sure it slipped somebody’s mind. We need ${$(ask)} off, and we can still sign on Thursday.` : `Our committee met last night. The last two months were a little soft, and people are nervous. We can still sign on Thursday, at ${$(ask)} less.`, 'phone'),
        owner(s, found ? 'They are right about the rent, aren’t they?' : 'Were the last two months soft? I count them myself. They were not soft.', 'phone'),
        line('renata', found ? 'About the rent, yes. About the number, no.' : `No. But they have been alone with your company for ${s.alone} days, and they would like to see what happens if they ask.`, 'phone'),
      ];
    },
    'close.wire:after': (s) => [
      owner(s, 'There is a number on my phone. It is longer than the phone number.', 'phone'),
      line('hollis', 'Go and have dinner with your people. We will find our own way out.', 'phone'),
      owner(s, `No, you come too. I drove past the warehouse at six, and the lights were on, and I kept driving. I want to drink to that.${s.chosen && suit(s, s.chosen.id).keeps ? ' Everybody in there still works there tomorrow.' : ' Some of them will be looking for work by next summer. I want to say that out loud as well.'}`, 'phone'),
    ],
  },
};
