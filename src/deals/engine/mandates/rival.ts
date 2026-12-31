/**
 * One rival would pay far more than anybody else, and may only be there to look. Rosalind sells software to small landlords, and the largest competitor has wanted to see her price list for ten years.
 * It teaches that what a buyer gets to see is a choice of its own. A rival that has everything in its hands no longer needs the company, and one that has nothing cannot pay for it.
 */
import { roundTo } from '~/core/num';
import { makeCompany } from '~/finance/company';
import { $ } from '~/drills/kit';
import { after, effect, inState, line, owner, suit, them, type Spec, type State, type Step } from '../model';
import { onTable } from '../market';
import { demand } from '../stages/close';

/** What the calls of a rival’s salespeople cost once they know who pays what. */
const CALLED = 0.02;
/** How much of what the company is worth to it a rival can defend at home when it has not seen a single price. */
const BLIND = 0.4;
const looking = (s: State) => inState(s, 'visiting').find((x) => x.id === 'b1');

const SEES: Record<string, [did: string, instead: string]> = { all: ['opened all the files to it, like to everybody else', 'Open all the files to it, like to everybody else.'], clean: ['let a few outsiders read the prices for it', 'Let a few outsiders read the prices for it.'], less: ['kept prices and customers from it', 'Keep prices and customers from it.'] };
const files: Step = {
  id: 'meet.window', stage: 'meetings', title: 'What the rival gets to see',
  when: (s) => !!looking(s),
  arrive: (s) => { s.day += 2; },
  lines: (s) => [
    line('theo', 'Tallyhouse has sent the names of the people it is bringing. There are nine. Two are from finance. Seven are from sales.'),
    owner(s, 'They have sent a man to our customer days since 2015. He eats the lunch and writes down the slides.', 'phone'),
    line('dana', 'Their first letter was the highest. They also want one file before all the others, and it is the price list, by customer.'),
    line('renata', 'If they are real, they need numbers. If they are not, those are the numbers they came for. What do they get?'),
  ],
  papers: () => [{ id: 'asked-for', kind: 'page', title: 'What Tallyhouse has asked for, in its own order', blocks: [{ type: 'table', head: ['', 'File'], rows: [['1', 'Prices, by customer'], ['2', 'Contracts that end within a year'], ['3', 'Salaries of the salespeople'], ['4', 'The accounts']] }] }],
  ask: (s) => ({
    kind: 'choose', prompt: 'What does Tallyhouse get to see before the final bids?', min: 1, max: 1,
    options: [
      inState(s, 'visiting').length === 1 ? { id: 'all', label: 'Everything', note: 'It is quick, and there is no argument about it.' } : { id: 'all', label: 'Everything, like the others', note: 'It is quick, and nobody can say that they were treated differently.' },
      { id: 'clean', label: 'The totals. A few outsiders read the prices, and they report without names', note: 'Lawyers and accountants who do not set prices at Tallyhouse. It takes about ten days to agree on who they are.' },
      { id: 'less', label: 'No prices and no customers', note: 'It has to guess what they are worth, and it will guess carefully.' },
    ],
  }),
  choice: () => ({ ids: ['all', 'clean', 'less'], min: 1, max: 1 }),
  tries: () => ['all', 'clean', 'less'].map((id) => ({ scene: 'meet.window', picks: [id] })),
  usual: () => ({ scene: 'meet.window', picks: ['clean'] }),
  then: (s, m) => {
    const how = m.picks![0], x = looking(s)!;
    if (how === 'all') {
      x.state = 'out'; x.why = 'It read the price list, and a week later the timing was wrong.'; s.notes.looked = 1; s.doubt += CALLED;
      effect(s, 'buyer', 0, () => 'Tallyhouse has left. It had seen what it came to see.');
      effect(s, 'money', -roundTo(CALLED * s.base.worth.ev, 1), () => 'Its salespeople are calling the customers who pay the most. It signed a confidentiality agreement, and proving that it broke it would take longer than the sale. The other buyers have heard about it.');
      effect(s, 'trust', -10, () => 'Rosalind had told you about the man with the lunch.');
      if (!inState(s, 'visiting').length) { s.over = 'unsold'; s.end = 'Tallyhouse was the only buyer in the second round. It read the price list and went home.'; }
      after(s, 'meet.window:all', () => [line('theo', 'It downloaded the price list four times. It never opened the accounts.'), owner(s, 'Four times. I hope the man with the lunch is happy.', 'phone')]);
    }
    if (how === 'clean') { effect(s, 'days', 10, () => 'Ten days to agree on five people and what they may write down.'); effect(s, 'trust', 3, () => 'Rosalind read the list of the five herself, and crossed out one.'); after(s, 'meet.window:clean', () => [them(x, 'We think that this is a lot of ceremony for a price list. All right. Five people, and they do not talk to our sales floor.', 'phone'), line('dana', 'They complained, and they stayed. Somebody who only wants to look does not stay for that.')]); }
    if (how === 'less') { x.limit = roundTo(x.floor + (x.limit - x.floor) * BLIND, 1); effect(s, 'buyer', 0, () => 'Tallyhouse stays, and it will bid on what it can see.'); after(s, 'meet.window:less', () => [them(x, 'Then we will bid for what we can see. You have drawn us a very small window.', 'phone')]); }
  },
  did: (_, m) => `You ${SEES[m.picks![0]][0]}.`,
  instead: (_, m) => SEES[m.picks![0]][1],
  because: ({ move, money }) => {
    const how = move.picks![0];
    if (how === 'clean') return money > 0.05 ? `The ten days cost more than they brought this time, about ${$(money)}.` : `It needed the prices to defend a high number at home, and it never needed the names. Outsiders gave it the one without the other${money < -0.05 ? `, and that was worth ${$(-money)}` : ''}. People call them a clean team. Until the day of the closing the two are competitors, and antitrust law does not let competitors show each other their prices.`;
    if (money <= 0.05) return 'In the end the company went to somebody else for as much, so it made no difference.';
    return how === 'all' ? `With the files in its hands it no longer needed the company. It asked for the price list before the accounts, and it brought seven people from sales. That was on the page. Giving a competitor your prices before the closing can also break antitrust law. It cost about ${$(money)}.` : `It was real, and it could not pay for what it was not allowed to see. Five outsiders could have told it what the prices come to without telling it whose they are. That would have been worth about ${$(money)}.`;
  },
  lost: ({ move }, other) => `${{ all: 'It asked for the price list before the accounts, and it brought seven people from sales. That was on the page. Giving a competitor your prices before the closing can also break antitrust law.', clean: 'Outsiders gave it the prices without the names. People call them a clean team. Until the day of the closing the two are competitors, and antitrust law does not let competitors show each other their prices.' }[move.picks![0]] ?? 'It could not pay for what it was not allowed to see.'} ${other}`,
};

export const rival: Spec = {
  id: 'rival', title: 'The one who only looks', level: 3, minutes: 40, seed: 4,
  hook: 'The largest competitor says that it would pay far more for her company than anybody else. It has also wanted to see her price list for ten years.',
  teaches: ['ma.process', 'val.comps', 'acct.qoe', 'ma.structure', 'ev.bridge'],
  company: () => makeCompany(4, { listed: false, size: 'small' }),
  client: { name: 'Rosalind Teague', short: 'Rosalind', role: 'Founder, Yarrow Property Systems', wants: 'She wants a good price. She wants the product to go on under its own name, because small landlords hate to learn a new one. She would like Tallyhouse to be sorry.', who: 'the owners', he: 'she', him: 'her', his: 'her' },
  trust: 56, leakCost: 0.05,
  extras: (found) => found.map((x) => ({ ...x, ...({
    pay: { what: 'What Rosalind and her husband pay themselves', short: 'what Rosalind and her husband pay themselves', proof: 'Two payslips, and a survey of what hired managers earn. Her husband has not been in the office since 2023.' },
    stock: { what: 'Shares given to the engineers', proof: 'Shares worth $0.9m, handed out as part of the yearly pay. No cash left the company, and every offer letter mentions them.' },
    savings: { what: 'Closing the second office', proof: 'A drawing of who would sit where. The lease on the second office runs for three more years.', verdict: 'Nothing has been saved yet, and the rent on the second office is owed for three more years.' },
    lawyers: { what: 'The yearly audit', proof: 'A bill for $0.1m. The clue is in the name.', verdict: 'It comes every year, so it stays a cost.' },
  } as Record<string, Partial<typeof x>>)[x.id] })),
  snag: {
    name: 'the contract for the servers', yearly: 0.5, once: 0, shows: 'close',
    told: 'The contract for the servers ends in November. The new price is already in a letter, and it is $0.5m a year higher.',
    found: 'The buyer’s lawyers asked for every contract above $1m. The one for the servers had eight weeks left.',
  },
  challenge: {
    name: 'the new hires', cut: 0.6, fair: 0.6,
    claim: 'Eleven people joined the help desk in the autumn. A full year of them costs $0.6m more than the numbers show.',
    file: 'The payroll. All eleven started in November, and nobody has left since.',
  },
  repair: { what: 'The old payment system has to be switched off this year, and moving the last customers off it costs $0.7m.', amount: 0.7 },
  season: [1, 1.02, 1.05, 1.1, 1.1, 1.05, 1, 0.95, 0.93, 0.92, 0.93, 0.95], onTheDay: 0.94,
  luck: { leak: 0.62, close: 0.8, goal: 0.45, shares: 0.05, drops: 'b4' },
  suits: (found) => found.map((x) => ({ ...x, ...({
    b1: { floor: 228, limit: 318, needs: 52, asks: 60, finish: 'Our lawyers finish the papers for the regulator', certain: 0.87, promise: 'It would move every customer to its own system within two years.', risk: 'It has the money. The two together would be the largest in the country, so a regulator will want to read about it.', notes: [{ label: 'Why it would buy', value: 'It sells the same thing to larger landlords, and it loses a customer to Yarrow about once a week.' }, { label: 'What could stop it', value: 'Nothing that it says out loud. It asked for the price list before it asked for the accounts.' }] },
    b2: { letter: 'shares only', certain: 0.86, promise: 'It would join it with the rent software it owns, and keep one of the two names.' },
    b3: { letter: 'range', certain: 0.94, promise: 'It would keep the name and the people. It sells tills to restaurants and has never met a landlord.', notes: [{ label: 'Why it would buy', value: 'Tenants pay every month. Diners do not.' }, { label: 'What could stop it', value: 'It would be new to all of this, and it knows that.' }] },
    b4: { certain: 0.93, promise: 'It would keep the name for a few years.' },
    b5: { name: 'Orchard Wharf Partners', what: 'Orchard Wharf Partners invests the money of a few families. It borrows less than other funds and has no date by which it must sell.', needs: 40, certain: 0.97, promise: 'It would keep Rosalind’s people, the name and the second office.' },
    b6: { form: { kind: 'later', part: 0.2, odds: 0.5, years: 2, goal: 'subscriptions grow by 10% in both years' }, certain: 0.84, promise: 'It would keep the name and buy a maker of smart door locks.' },
  } as Record<string, Partial<typeof x>>)[x.id] })),
  more: [{ before: 'meet.found', step: files }],
  words: {
    'call.owner': (s) => [
      line('hollis', 'Rosalind Teague. She owned four apartments and kept the rent in shoe boxes, one for each tenant. Then she got tired of shoe boxes.', 'room'),
      owner(s, 'I wrote the first version for myself. Then the landlord next door wanted it, and he told a friend. That is the whole strategy. It has worked since 2006.', 'phone'),
      line('renata', 'Why now?', 'phone'),
      owner(s, 'Tallyhouse called. They say that they would pay more than anybody. They are three times my size, and they have copied everything I ever made, one year late.', 'phone'),
      line('hollis', 'Do you believe them?', 'phone'),
      owner(s, 'I believe that they want something. And somebody has to sign a new contract for the servers, and I have been putting it off, because I have seen the price.', 'phone'),
      line('renata', 'Three years of statements, your list, and that contract, please.', 'phone'),
    ],
    'call.books': (s) => [
      owner(s, 'Attached. The good year is real. I would like you to find something wrong with it before Tallyhouse does.', 'email', 'Numbers, please be rude'),
      line('dana', 'I can do rude.'),
      line('theo', 'I start from the bottom.'),
    ],
    'call.addbacks': (s) => [
      owner(s, 'My finance chief put the engineers’ shares on the list. He says that everybody does that.', 'phone'),
      line('dana', 'Everybody does. And every buyer takes them out again. Ask the engineers to work without them, and then tell me what they cost.'),
      line('renata', `At ${s.base.multiple}x. Which lines go in?`),
    ],
    'pitch.number': (s) => [
      owner(s, 'Tallyhouse trades at twenty times. I am better than they are.', 'phone'),
      line('hollis', 'She may be right about that, and it is still another number.'),
      line('renata', 'Tell her what it is worth to a buyer who is not Tallyhouse. If Tallyhouse is real, that is extra.'),
    ],
    'pitch.number:fair': (s) => [owner(s, 'So that is what it is without them. Good. Now I know what they have to beat.', 'phone')],
    'pitch.number:high': (s) => [owner(s, 'With Tallyhouse in it, or without?', 'phone'), line('dana', 'That is a very good question.')],
    'pitch.number:low': (s) => [owner(s, 'For that I could buy four more apartments and go back to the shoe boxes.', 'phone')],
    'papers.snag': (s) => [
      line('theo', 'The contract for the servers. It ends in November, and the letter with the new price has a coffee ring on it. She has read it more than once.'),
      owner(s, 'It is $0.5m a year. I was hoping that it would be somebody else’s problem.', 'phone'),
      line('renata', 'It will be. Do we tell them before or after?'),
    ],
    'papers.snag:early': (s) => [owner(s, 'Fine. Put the letter in. Without the coffee.', 'phone'), line('dana', 'Page fourteen, with the date and the new price.')],
    'buyers.list': (s) => [
      owner(s, 'If you call Tallyhouse, they learn that I am for sale. If you do not, I will wonder for the rest of my life.', 'phone'),
      line('hollis', 'I would call them. I would also count the spoons.'),
      line('renata', 'Who gets a call?'),
    ],
    'bids.letters': (s) => {
      const looks = !!suit(s, 'b1').first;
      if (inState(s, 'bidding').length === 1) return [line('theo', looks ? 'One letter, and it is from Tallyhouse. It did not ask a single question about the accounts.' : 'One letter. I would say whether it is high, but there is nothing to hold it against.'), line('dana', 'Then read it slowly.')];
      return [
        line('theo', looks ? 'The letters. Tallyhouse is far above everybody else. It is also the only one that did not ask a single question about the accounts.' : 'The letters are in. Nobody is far above anybody else.'),
        line('dana', 'One page, one kind of money.'),
      ];
    },
    'bids.invite': (s) => [
      owner(s, 'They will all want to meet the engineers. The engineers have asked whether they can hide.', 'phone'),
      line('dana', 'Who comes?'),
    ],
    'meet.found': (s) => [
      line('dana', s.notes.looked ? 'The first pass from the accountants. The others are still here, and they have heard who left.' : 'The first pass from the accountants. They read everything we gave them, and they asked for what we did not.'),
      line('renata', 'And they want $0.6m more off, for the people who joined in the autumn. What do we say?'),
    ],
    'final.pick': (s) => [
      owner(s, onTable(s).some((x) => x.id === 'b1') ? 'Ten years of that man and his lunch, and now they want to hand me a check.' : onTable(s).length === 1 ? 'So it is this one. Can they explain the product to a landlord who hates computers?' : 'So it is one of these. Which one would you want to explain the product to?', 'room'),
      line('renata', 'Look at the price, and at how likely it is to arrive.'),
    ],
    'final.pick:b1': (s) => [owner(s, 'Tallyhouse. I am going to frame the letter. On the day it closes I am going to call my customers, before Tallyhouse does.', 'phone')],
    'final.pick:b2': (s) => [owner(s, 'The fund with the other rent software. At least they know what a security deposit is.', 'phone')],
    'final.pick:b3': (s) => [owner(s, 'The restaurant people. I explained a lease to them, and they took notes. I liked that.', 'phone')],
    'final.pick:b5': (s) => [owner(s, 'Orchard Wharf. They asked how the shoe boxes worked. I still have one, so I showed them.', 'phone')],
    'close.retrade': (s) => {
      const { ask, found } = demand(s), x = s.chosen!;
      return [
        them(x, found ? `Your servers cost $0.5m more from November. We read it in a contract that your side had not mentioned. We need ${$(ask)} off.` : x.id === 'b1' ? `We have thought again about how many of your customers are already ours. We think that it is a lot. We can sign on Thursday, at ${$(ask)} less.` : `We went through the last quarter once more, and it is a little slower than we remembered. We can sign on Thursday, at ${$(ask)} less.`, 'phone'),
        owner(s, found ? 'I had hoped that they would not read that far.' : x.id === 'b1' ? 'They have known who my customers are for ten years. They have been calling them.' : 'They have had that quarter for weeks. It is the same quarter.', 'phone'),
        line('renata', found ? 'The $0.5m is theirs to ask for. The rest is because they had to find it.' : 'This is a try. They have had us to themselves for a while, and it shows.', 'phone'),
      ];
    },
    'close.wire': (s) => [
      line('theo', s.chosen?.id === 'b1' ? 'We showed the sale to the antitrust agencies when the letter of intent was signed. They took their thirty days, and Tallyhouse filed again to give them thirty more. They did not object. Nobody may close a sale like this one before that is over.' : 'We showed the sale to the antitrust agencies when the letter of intent was signed, because a sale of this size usually has to go to them first. Their thirty days are over and they did not object, so we can close.'),
      line('dana', 'Closing morning. Everybody gets paid out of one number, in order, and the owner gets what is left. If my page and the bank’s page differ by a dollar, nobody gets anything.'),
      line('renata', 'So check it. Then check it again.'),
    ],
    'close.wire:after': (s) => [
      owner(s, 'It arrived. I walked over to the four apartments. The new owner uses our software. He told me that the search is slow.', 'phone'),
      line('hollis', 'What did you say?', 'phone'),
      owner(s, s.chosen?.id === 'b1' ? 'I gave him the phone number of the man with the lunch.' : 'I wrote it down. Then I remembered that I do not have to.', 'phone'),
    ],
    leak: (s) => [owner(s, 'A landlord in Macon called to ask if his price goes up under the new people. I asked him, which new people? He read me the name.', 'phone'), line('renata', 'Then we write to all of them today. Nothing has been sold, their contracts stay as they are, and here is who to call.')],
  },
};
