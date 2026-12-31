/**
 * A family that disagrees with itself. Ruth wants the name to stay on the boots, and her brother Doug wants the most money there is.
 * It teaches that the client can be two people. Whoever settles it early pays with a week. Whoever leaves it alone meets it again, with the buyer in the room.
 */
import { roundTo } from '~/core/num';
import { makeCompany } from '~/finance/company';
import { $ } from '~/drills/kit';
import { after, effect, inState, line, owner, suit, them, type Spec, type State, type Step } from '../model';
import { bidFrom, onTable, takeOff } from '../market';
import { demand } from '../stages/close';

const doug = (s: State, text: string, by?: 'phone' | 'room' | 'email', subject?: string) => line({ name: 'Doug Hathorne', role: `President, ${s.base.company.name}`, side: 'client' }, text, by, subject);

const ROOMS: Record<string, [did: string, instead: string]> = { room: ['put them in one room until it was on paper', 'Put them in one room until it is on paper.'], each: ['talked to each of them alone', 'Talk to each of them alone.'], ruth: ['went by what Ruth said, since she has the most votes', 'Go by what Ruth says, since she has the most votes.'] };
const table: Step = {
  id: 'pitch.table', stage: 'pitch', title: 'Two clients',
  arrive: (s) => { s.day += 2; },
  lines: (s) => [
    doug(s, 'My sister will tell you it is about the name. You cannot eat a name. Get me the number.', 'phone'),
    owner(s, 'Did Doug call you? He always calls people when I am out. Our great-grandfather is on every box. I will not sell him.', 'phone'),
    line('theo', 'I looked up the shares. Ruth has 45%, Doug has 35%, and four cousins have the rest. The cousins do not answer email.'),
    line('hollis', 'I once sold a bakery for two brothers who had stopped speaking. I carried notes between two rooms for ten weeks. What do you want to do about it?'),
  ],
  ask: () => ({
    kind: 'choose', prompt: 'They want different things. What do we do about it, and when?', min: 1, max: 1,
    options: [
      { id: 'room', label: 'Put them in one room now, and write down what a buyer has to promise', note: 'It takes about ten days, and nobody will enjoy it.' },
      { id: 'each', label: 'Talk to each of them alone, and keep the peace', note: 'Both of them will feel heard.' },
      { id: 'ruth', label: 'Go by what Ruth says. She has the most votes', note: 'Quick and clear. Doug will notice.' },
    ],
  }),
  choice: () => ({ ids: ['room', 'each', 'ruth'], min: 1, max: 1 }),
  tries: () => ['room', 'each', 'ruth'].map((id) => ({ scene: 'pitch.table', picks: [id] })),
  usual: () => ({ scene: 'pitch.table', picks: ['room'] }),
  then: (s, m) => {
    const how = m.picks![0];
    if (how === 'room') { s.notes.agreed = 1; suit(s, 'b1').promise = 'It would move the work to its own plant in time. The name would stay, because the family’s page says so.'; suit(s, 'b2').promise = 'It would keep the plant for now. The name would stay, because the family’s page says so.'; effect(s, 'days', 10, () => 'Ten days until there was one page with six signatures.'); effect(s, 'trust', -3, () => 'Both of them said things in front of you that they would like back.'); after(s, 'pitch.table:room', () => [line('dana', 'One page. The name stays on the boots for ten years, whoever buys it. If somebody pays at least a tenth more, the plant is up for discussion. Six signatures. One of the cousins drew a cow.')]); }
    if (how === 'each') { effect(s, 'trust', 4, () => 'Both of them like you. They have each told you not to tell the other one.'); after(s, 'pitch.table:each', () => [line('hollis', 'That was pleasant. It usually is, the first time.')]); }
    if (how === 'ruth') { effect(s, 'secret', 0.12, () => 'Doug has started to make calls of his own.'); after(s, 'pitch.table:ruth', () => [doug(s, 'Fine. I know some people too.', 'phone')]); }
  },
  did: (_, m) => `You ${ROOMS[m.picks![0]][0]}.`,
  instead: (_, m) => ROOMS[m.picks![0]][1],
  because: ({ move, mine, money }) => {
    const how = move.picks![0], fought = mine.notes.fought === 1;
    if (how === 'room') return money > 0.05 ? `Ten days and a bad afternoon bought a page with six signatures. In this deal the buyer who was chosen kept the name anyway, so the page was never needed, and leaving them alone would have brought ${$(money)} more.` : 'With one page signed by all six, nobody could reopen the question when the buyer was at the table. Every buyer knew about the name before it bid against the others. A buyer that is asked for the same promise later, on its own, wants money for it.';
    return money > 0.05 ? `${fought ? 'They had the argument in the end, with a buyer waiting in the next room, and the buyer charged for the wait.' : how === 'ruth' ? 'Doug made calls of his own, and every call was one more person who knew.' : 'Nobody had told you what they could agree on, and it showed when it mattered.'} Settling it in the first month would have been worth about ${$(money)}.` : fought ? 'They had the argument in the end, and this time it cost no more than having it early.' : mine.chosen?.keeps ? 'The question never came up again, because the buyer kept the name. That was luck.' : 'Nobody raised it again, and in the end the company went to a buyer that does not keep the name. A page from the first month would have held that buyer to it.';
  },
  lost: ({ move, mine }, other) => `${move.picks![0] === 'room' ? 'With one page signed by all six, nobody could reopen the question later.' : mine.notes.fought ? 'They had the argument in the end, with a buyer waiting in the next room.' : 'It never came to the day on which they had to decide about the name.'} ${other}`,
};

const VOTES: Record<string, [did: string, instead: string]> = { name: ['asked the buyer to keep the name for ten years, and paid for it', 'Ask the buyer to keep the name for ten years, and pay for it.'], vote: ['let the family vote', 'Let the family vote.'], switch: ['went back to the buyer that keeps the name', 'Go back to the buyer that keeps the name.'] };
/** A promise to keep somebody else’s name on the boots for ten years is worth this much of the price to a buyer that has a name of its own. */
const NAME = 0.02;
/** What a buyer takes off when a family argues in front of it for a month. */
const ROW = 0.045;
/** The best final bid from somebody who keeps the name, even if it has been told no since. */
const keeper = (s: State) => s.suits.filter((x) => x.keeps && x.last && x.id !== s.chosen?.id).sort((a, b) => b.last!.worth - a.last!.worth)[0];
const kitchen: Step = {
  id: 'final.kitchen', stage: 'final', title: 'The kitchen table',
  when: (s) => !!s.chosen && !s.chosen.keeps && s.notes.agreed !== 1,
  arrive: (s) => { s.day += 3; s.notes.fought = 1; },
  lines: (s) => [
    owner(s, `I read their plan last night. Page thirty. “Boots to be sold under the ${s.chosen!.name.split(' ')[0]} brand.” I will not sign that.`, 'phone'),
    doug(s, 'She has 45%. The cousins and I have 55. I can count, and so can she.', 'phone'),
    line('renata', `${s.chosen!.name} is waiting for a signature, and we are sitting in the middle of a family dinner. Nobody sorted this out in the first month. So we do it now, at today’s prices.`),
  ],
  ask: (s) => {
    const y = keeper(s);
    return {
      kind: 'choose', prompt: 'Ruth will not sign. What now?', min: 1, max: 1,
      options: [
        { id: 'name', label: `Ask ${s.chosen!.name} to keep the name for ten years`, note: `It will want something for that, near ${$(roundTo(s.bid!.headline * NAME, 1))}. It takes about a week.` },
        { id: 'vote', label: 'Let them vote', note: 'Doug and the cousins have 55%, and a merger with the buyer needs only a majority. It takes a month to get the cousins to one table.' },
        { id: 'switch', label: y ? `Go back to ${y.name}, which keeps the name` : 'Go back to a buyer that keeps the name', note: y ? `Its last offer was ${$(y.last!.headline)}.` : undefined, ...(y ? {} : { shut: 'There is none among the final bids.' }) },
      ],
    };
  },
  choice: (s) => ({ ids: keeper(s) ? ['name', 'vote', 'switch'] : ['name', 'vote'], min: 1, max: 1 }),
  tries: () => ['name', 'vote', 'switch'].map((id) => ({ scene: 'final.kitchen', picks: [id] })),
  usual: () => ({ scene: 'final.kitchen', picks: ['name'] }),
  then: (s, m) => {
    const how = m.picks![0];
    if (how === 'name') { s.notes.saved = 1; const off = roundTo(s.bid!.headline * NAME, 1); takeOff(s, off); effect(s, 'days', 7, () => 'A week of lawyers about a name on a box.'); effect(s, 'money', -off, () => `${$(off)} came off for ten years of a name.`); effect(s, 'trust', 6, () => 'Great-grandfather stays on the box.'); after(s, 'final.kitchen:name', () => [owner(s, 'Ten years. By then I will be too old to look at the shelves. Doug says that is the first deal we have ever made.', 'phone')]); }
    if (how === 'vote') { const off = roundTo(s.bid!.headline * ROW, 1); takeOff(s, off); effect(s, 'days', 30, () => 'A month until the cousins had voted.'); effect(s, 'money', -off, () => `The buyer watched the family argue and took ${$(off)} off.`); effect(s, 'trust', -14, () => 'Ruth lost the vote, and she remembers who suggested it.'); after(s, 'final.kitchen:vote', () => [line('dana', 'Fifty-five to forty-five. She voted, she shook my hand, and she walked out with a box under her arm.')]); }
    if (how === 'switch') {
      const x = s.chosen!, y = keeper(s)!, b = bidFrom(y, y.last!.worth * 0.98, true);
      x.state = 'out'; x.why = 'Ruth would not sign, and the family went back to somebody else.'; for (const z of s.suits) if (z.state === 'final') { z.state = 'out'; z.why = 'Its offer was not taken.'; }
      y.state = 'chosen'; y.why = undefined; s.chosen = y; s.bid = b; s.second = null; s.notes.cold = 1;
      effect(s, 'days', 6, () => 'Six days to call somebody back who had already been told no.'); effect(s, 'money', roundTo(b.worth - x.last!.worth, 1), () => `${y.name} takes it at ${$(b.headline)}.`); effect(s, 'trust', 4, () => 'Ruth said thank you. Doug did not.');
      after(s, 'final.kitchen:switch', () => [them(y, 'We were surprised to hear from you. We are not too proud to say yes. The price is a little lower, because now we know we are the second choice.', 'phone')]);
    }
  },
  did: (_, m) => `You ${VOTES[m.picks![0]][0]}.`,
  instead: (_, m) => VOTES[m.picks![0]][1],
  because: ({ move, other, money }) => {
    const how = move.picks![0];
    if (money <= 0.05) return how === 'name' ? 'It cost a little and took a week. It was what both of them had wanted all along, and nobody had asked them in one room.' : how === 'vote' ? 'It was slow and hard on the family, and nothing else would have brought more money.' : 'The money was as good as anywhere else, and Ruth could sign.';
    return how === 'vote' ? `A month of cousins, with the buyer watching, and with Ruth free to ask a court what her 45% was worth. ${other.picks![0] === 'name' ? 'Asking for the name would have cost a third of that' : 'Another way'} and left about ${$(money)} more.` : how === 'switch' ? `It kept the name and gave up the best price. ${other.picks![0] === 'name' ? 'The first buyer would have kept the name too, if somebody had asked it to. That' : 'The other way'} would have left about ${$(money)} more.` : `Another way would have left about ${$(money)} more.`;
  },
};

export const name: Spec = {
  id: 'name', title: 'The name on the box', level: 3, minutes: 40, seed: 10,
  hook: 'She wants to keep the family name on the boots. Her brother wants the most money there is. They own the company together, and both of them have your number.',
  teaches: ['ma.process', 'ma.structure', 'val.precedents', 'acct.wc', 'acct.qoe'],
  company: () => makeCompany(10, { listed: false, size: 'small' }),
  client: { name: 'Ruth Hathorne', short: 'Ruth', role: 'Chair, Hathorne Footwear', wants: 'She wants the name to stay on the boots and the plant to stay in Lincoln. Her brother Doug wants the highest price. Both of them have a vote.', who: 'the family', he: 'she', him: 'her', his: 'her' },
  trust: 58, leakCost: 0.04,
  extras: (found) => found.map((x) => ({ ...x, ...({
    pay: { what: 'What Ruth and Doug pay themselves', short: 'what Ruth and Doug pay themselves', proof: 'Payslips. Two hired managers would do both jobs for $0.5m less.' },
    hiring: { what: 'Severance from the old plant', proof: 'The last payments to people who lost their jobs in 2023. There is a line like it in each of the last five years, for one reason or another.' },
    lawyers: { proof: 'One bill, for the trademark. There was one like it last year and the year before.' },
  } as Record<string, Partial<typeof x>>)[x.id] })),
  snag: {
    name: 'the old plant', yearly: 0.2, once: 0, shows: 'close',
    told: 'The plant that closed in 2023 still belongs to the company. Nobody wants to buy it, and nobody in the family wants to keep it, so it goes with the sale. Taxes, insurance and a guard cost $0.2m a year. Ruth has paid that out of her own pocket, so the books do not show it.',
    found: 'The buyer’s lawyers read the list of property in the last week and asked what the second address was.',
  },
  challenge: {
    name: 'the marketplace fees', cut: 0.3, fair: 0.3,
    claim: 'The online marketplace has raised its fees since November. That costs $0.3m a year from now on, and last year’s numbers hardly show it.',
    file: 'The letter from the marketplace. It says the same thing, with a smiling face at the end.',
  },
  repair: { what: 'A stitching line has to be replaced this year, for $0.6m.', amount: 0.6 },
  season: [0.88, 0.9, 0.93, 0.96, 0.98, 1, 1.03, 1.06, 1.08, 1.1, 1.08, 1.04], onTheDay: 1.02,
  luck: { leak: 0.36, close: 0.88, goal: 0.5, shares: 0.1, drops: 'b4', claim: 2.6 },
  claim: 'A batch of steel toes from 2025 had failed a test, and 31,000 pairs had to be replaced.',
  suits: (found) => found.map((x) => ({ ...x, ...({
    b1: { needs: 35, asks: 45, certain: 0.94, promise: 'It would make our boots in its own plant in time, and sell them under its own name.', risk: 'It has the money. It makes the same boots, so a regulator may want to read about it.', notes: [{ label: 'Why it would buy', value: 'It makes the same boots for the same feet, and one plant would do.' }, { label: 'What could stop it', value: 'Us. It has wanted to put its own label on these boots for twenty years, and the family knows.' }] },
    b2: { certain: 0.92, form: { kind: 'shares', part: 0.25 }, keeps: false, promise: 'It would keep the plant for now, and it has not said what goes on the box.', risk: 'It has the cash part. The rest is its own shares.', notes: [{ label: 'Why it would buy', value: 'It sells scrubs to nurses, who are on their feet all day.' }, { label: 'What could stop it', value: 'It has never made anything with a sole.' }] },
    b3: { letter: 'range', needs: 40, asks: 50, certain: 0.95, keeps: true, promise: 'It would keep the name and the plant. It makes school uniforms, and nobody has ever asked for its name.', risk: 'It has the money.', notes: [{ label: 'Why it would buy', value: 'School uniforms sell in August, and boots sell in winter.' }, { label: 'What could stop it', value: 'It is polite, and polite buyers bid once.' }] },
    b4: { certain: 0.85, promise: 'It would keep the name next to the other boot brand it owns.' },
    b5: { needs: 40, certain: 0.97, promise: 'It would keep the managers, the name and the plant for as long as anybody can promise anything.' },
    b6: { letter: 'shares only', certain: 0.85 },
  } as Record<string, Partial<typeof x>>)[x.id] })),
  missed: (s) => {
    const named = s.notes.agreed || s.notes.saved, stays = s.chosen?.id === 'b2';
    return named ? ` The name stays on the box. ${stays ? 'The plant stays for now, and nobody has written down for how long.' : 'The plant in Lincoln will close one day.'} Ruth knew that when she signed. Make sure that you do.` : ` Ruth asked for the name and the plant on the first day, and she got neither in writing. She knew that when she signed. Make sure that you do.`;
  },
  favorite: (finals) => finals.filter((x) => x.keeps).sort((a, b) => b.last!.worth - a.last!.worth)[0],
  more: [{ before: 'pitch.number', step: table }, { before: 'close.terms', step: kitchen }],
  words: {
    'call.owner': (s) => [
      line('hollis', 'This one is a family. I will say that twice. This one is a family.', 'room'),
      owner(s, 'My great-grandfather made boots for the men who built the grain elevators. His face is on the box. He looks angry, but he was only tired.', 'phone'),
      doug(s, 'Hi, Doug here, I am on the other line. I run the place. We are fourth generation, and the fifth is in dental school.', 'phone'),
      owner(s, 'I would want to know who puts what on the box.', 'phone'),
      doug(s, 'And I would want to know how much.', 'phone'),
      line('renata', 'What will a buyer find that is not on the list?', 'phone'),
      owner(s, 'We still have the old plant. It is empty. I pay the guard myself, so that nobody has to talk about it.', 'phone'),
      line('renata', 'Three years of statements, please. And a list of who owns how much.', 'phone'),
    ],
    'call.books': (s) => [
      doug(s, 'Attached. 2026 was good. We made too many boots, but they do not go bad.', 'email', 'Numbers'),
      line('dana', 'They made boots that nobody bought. Most of that sits in the balance sheet and not here. Start from the bottom, and we will come back to the boots.'),
    ],
    'pitch.number': (s) => [
      doug(s, 'A friend of mine says a hundred and seventy.', 'phone'),
      owner(s, 'His friend sells tractors.', 'phone'),
      line('renata', 'Whatever you say, you say it to both of them at the same time. Bottom and top.'),
    ],
    'pitch.number:high': (s) => [doug(s, 'I like this bank.', 'phone'), owner(s, 'He likes the number. That is a different thing.', 'phone')],
    'pitch.number:low': (s) => [doug(s, 'So we are selling it for the price of the building?', 'phone')],
    'pitch.number:fair': (s) => [owner(s, 'That is the first number that did not make one of us shout.', 'phone')],
    'papers.snag': (s) => [
      line('theo', 'The old plant costs $0.2m a year. Ruth has paid that herself since it closed, so none of it is in the books. I called a man who sells empty factories. He laughed, and then he was very nice about it.'),
      doug(s, 'It is only $0.2m. Do we have to make a chapter out of it?', 'phone'),
      line('renata', `At ${s.base.multiple}x it is a chapter. Do we say it?`),
    ],
    'papers.snag:early': (s) => [owner(s, 'Put it in. With a picture. It was a handsome building.', 'phone'), line('dana', 'With the number too.')],
    'buyers.list': (s) => [
      owner(s, 'Dogwood Junction asked my father to sell in 1994, and he threw them out. He used a boot.', 'phone'),
      doug(s, 'They would pay the most. She knows it, too.', 'phone'),
      line('renata', 'Who gets a call?'),
    ],
    'bids.letters': (s) => inState(s, 'bidding').length === 1 ? [
      line('theo', 'One letter. Doug wrote back in four minutes to ask whether it is high. Ruth asked whether it mentions the box.'),
      line('dana', 'What is it worth in cash, today? Then they can both have an answer.'),
    ] : [
      line('theo', 'The letters. Doug wrote back in four minutes to ask which one is highest. Ruth asked which one mentions the box.'),
      line('dana', 'One page, one kind of money. Then they can both have an answer.'),
    ],
    'bids.invite': (s) => [
      owner(s, 'I will show them the wall with the pictures. You can tell a lot from who stops walking.', 'phone'),
      line('dana', 'Who comes?'),
    ],
    'final.pick': (s) => [
      doug(s, onTable(s).length === 1 ? 'There is one. Take it. Are we done?' : 'Highest one. Are we done?', 'room'),
      owner(s, 'I am not done.', 'room'),
      line('hollis', s.notes.agreed ? 'You both signed a page in the first month. Let us read it out loud, and then look at the table.' : 'They are both looking at you. This would have been easier in the first month.'),
    ],
    'final.pick:b1': (s) => [doug(s, 'Dogwood Junction. Dad is throwing a boot somewhere.', 'phone'), owner(s, s.notes.agreed ? 'The name stays for ten years. I have it in writing. I will be polite to them.' : 'We will see.', 'phone')],
    'final.pick:b2': (s) => [owner(s, 'Nurses. I suppose they need good shoes. What goes on the box?', 'phone')],
    'final.pick:b3': (s) => [owner(s, 'Rushford stopped at the wall. All three of them. One of them asked who the angry man was.', 'phone'), doug(s, 'I can live with it. I have checked what I can live with, and it is that.', 'phone')],
    'final.pick:b5': (s) => [owner(s, 'They will keep everything. Doug is counting out loud what that costs.', 'phone')],
    'final.pick:own': (s) => [owner(s, 'I heard you. We are going with the one that keeps the name. The cousins agree with me, for once.', 'phone'), line('renata', 'That is what it looks like when they stop believing us. It started long before today.')],
    'close.retrade': (s) => {
      const { ask, found } = demand(s), x = s.chosen!;
      return [
        them(x, found ? `What is the second address? We called, and a guard picked up. We need ${$(ask)} off for a building nobody told us about.` : `You ended the year with a lot of boots. Our people think some of them will never sell. We can sign on Thursday, at ${$(ask)} less.`, 'phone'),
        doug(s, found ? 'I told you it was a chapter.' : 'They have been counting boots for six weeks. They knew.', 'phone'),
        line('renata', found ? 'What it costs is theirs. What it costs them to be surprised is what we talk about.' : 'The boots were on page fourteen from the first day. This is a try.', 'phone'),
      ];
    },
    'close.wire:after': (s) => [
      doug(s, 'It arrived. I refreshed the page six times, and then I called Ruth, and neither of us said anything.', 'phone'),
      owner(s, s.chosen && suit(s, s.chosen.id).keeps ? 'He is still on the box. I went to the store and looked.' : s.notes.agreed || s.notes.saved ? 'He is on the box for ten more years. After that he can rest.' : 'I bought forty boxes, before they change them.', 'phone'),
      line('hollis', 'I will come to the dinner. Do I sit between you?', 'phone'),
    ],
    leak: (s) => [owner(s, 'The woman at the bakery asked me if the plant is closing. I said no. I said it before I knew if it was true.', 'phone'), line('renata', 'You talk to the plant this afternoon, both of you, standing next to each other.')],
  },
};
