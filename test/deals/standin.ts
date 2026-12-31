/**
 * A small engine that fits `DealEngine`, so the screens can be built and tested without the real one. One sale, with every kind of scene, letter, question,
 * bidder and ending in it. Its sums hold together. It is not meant to teach anything, and nobody but the tests ever sees it.
 */
import type { Draft } from '~/core/exercise';
import { fmt, say } from '~/core/fmt';
import { last, roundTo } from '~/core/num';
import type { SkillId } from '~/core/skills';
import type { Ask, Bidder, Choice, Deal, DealEngine, Effect, Line, Mandate, Move, Outcome, Paper, Scene, Speaker, StageId } from '~/deals/types';
import { buyersOf, earningsOf, makeCompany } from '~/finance/company';

const OWNER: Speaker = { name: 'June Lowry', role: 'Owner', side: 'client' }, SON: Speaker = { name: 'Pete Lowry', role: 'Runs the plant', side: 'client' };
const HARLAN: Speaker = { name: 'Wes Harlan', role: 'Partner at the fund', side: 'buyer' }, CLERK: Speaker = { name: 'Ada Quist', role: 'The buyer’s accountant', side: 'buyer' };
const company = makeCompany(14, { listed: false, size: 'small' }), earned = earningsOf(company), buyers = buyersOf(company).slice(0, 6), year = last(company.history);
const m1 = (x: number): string => say(roundTo(x, 1), 'usdm');
const line = (who: Speaker, text: string, more: Partial<Line> = {}): Line => ({ who, text, ...more });

/** What the choices so far come to. */
interface State { price: number; trust: number; secret: number; day: number; bidders: Bidder[]; told?: { low: number; high: number }; kept: number; over?: 'nobody' | 'owner' }
interface Made { scene: Scene; does?(m: Move, s: State): { after: Line[]; effects: Effect[] } }
const E = (kind: Effect['kind'], by: number, words: string): Effect => ({ kind, by, say: words });

const scene = (id: string, stage: StageId, title: string, day: number, lines: Line[], papers: Paper[], ask: Ask): Scene => ({ id, stage, title, day, lines, papers, ask });
const task = (t: Draft, skill: SkillId, level: 1 | 2 | 3 = 2): Ask => ({ kind: 'task', task: t, skills: [skill], level });
const choose = (prompt: string, options: Choice[], min = 1, max = 1): Ask => ({ kind: 'choose', prompt, options, min, max });

const accounts: Paper = {
  id: 'accounts', kind: 'page', title: 'Five years on one page',
  blocks: [
    { type: 'table', head: ['$ millions', ...company.history.map((y) => y.label)], rows: [['Revenue', ...company.history.map((y) => y.is.revenue)], ['EBITDA', ...company.history.map((y) => y.is.ebitda)], ['EBITDA margin', ...company.history.map((y) => say(y.is.ebitda / y.is.revenue, 'pct'))]], unit: 'num', decimals: 1, note: 'From the company’s own statements, which its accountant reviewed and did not audit.' },
    { type: 'chart', chart: { kind: 'bar', title: 'Revenue', labels: company.history.map((y) => y.label), values: company.history.map((y) => y.is.revenue), unit: 'usdm' } },
  ],
};
const letter = (b: (typeof buyers)[number], ev: number, words: string, rows: [string, string][]): Paper => ({
  id: `letter-${b.name.toLowerCase().replace(/[^a-z]+/g, '-')}`, kind: 'letter', title: 'Our interest in Lowry Concrete Products', from: b.name,
  blocks: [{ type: 'text', text: `Dear Ms. Lowry,\n\nThank you for the time you gave us. We would like to buy the company for **${m1(ev)}**, free of cash and debt.\n\n${words}` }, { type: 'facts', items: rows.map(([label, value]) => ({ label, value })) }, { type: 'text', text: 'This letter is not binding on either of us.' }],
});
const bids = [71, 68, 64, 69.5, 62, 60];

function scenes(s: State, moves: ReadonlyMap<string, Move>): (() => Made)[] {
  const took = (id: string): string[] => moves.get(id)?.picks ?? [], inIt = () => s.bidders.filter((b) => b.state !== 'out');
  return [
    () => ({
      scene: scene('call', 'call', 'June Lowry wants to talk', 1, [
        line('hollis', 'June Lowry just called me. Her grandfather poured the first pipe in that yard in 1939. She has never sold anything bigger than a truck, so we go slowly.'),
        line(OWNER, 'I am sixty-eight. My knees are done and Pete does not want the job. I would like to know what it is worth and who would look after my people.', { by: 'phone' }),
        line(SON, 'I never said I did not want it. I said I did not want it the way you do it.', { by: 'phone' }),
        line('theo', 'The statements came in this morning. Start with those, they are short.'),
      ], [accounts, { id: 'note-hollis', kind: 'note', title: 'What Hollis wrote down', blocks: [{ type: 'text', text: '- 110 people, one plant, Toledo\n- Highway work, some subdivisions\n- She wants the name to stay on the trucks\n- Asked twice about her fishing boat. Find out why.' }] }], { kind: 'read', button: 'Open the statements' }),
      does: () => ({ after: [], effects: [] }),
    }),
    () => ({
      scene: scene('adjust', 'call', 'What does it really earn?', 4, [line('dana', 'She sent a list of costs she says a buyer would not have. Work out what EBITDA would be with all of them added back. Then we argue.')], [
        { id: 'list', kind: 'note', title: 'June’s list', blocks: [{ type: 'table', head: ['Cost', '$ millions'], rows: earned.addBacks.map((a) => [a.what, a.amount]), unit: 'num', decimals: 1 }] }, accounts,
      ], task({
        kind: 'grid', prompt: 'Add her list back to EBITDA in the books.', head: ['$ millions', year.label],
        rows: [{ label: 'EBITDA in the books', cells: [{ given: earned.reported, unit: 'num', decimals: 1 }] }, ...earned.addBacks.map((a) => ({ label: a.what, cells: [{ ask: true as const, unit: 'num' as const, answer: a.amount, decimals: 1 }] })), { label: 'Adjusted EBITDA', total: true, cells: [{ ask: true, unit: 'num', answer: earned.sellers, decimals: 1 }] }],
        hints: ['Every line on her list is a cost that comes back, so every number is a plus.', `Start from ${m1(earned.reported)} and go down the list.`],
        solution: { answer: `Adjusted EBITDA is ${m1(earned.sellers)}.`, steps: [{ say: 'Start with the books and add each line.', math: `${[earned.reported, ...earned.addBacks.map((a) => a.amount)].map((x) => fmt(x, 'num')).join(' + ')} = ${fmt(earned.sellers, 'num')}` }], rule: 'An add-back is a cost the next owner will not have.' },
      }, 'acct.qoe')),
      does: (m) => ({ after: [line('dana', (m.score ?? 0) >= 0.99 ? 'That ties. Now, which of these would you defend in front of a buyer’s accountant?' : 'Close, but it does not tie. I fixed it. June saw the first version, so be careful with the next one.')], effects: (m.score ?? 0) >= 0.99 ? [E('trust', 3, 'June checked your numbers against her own and they agreed.')] : [E('trust', -4, 'June got a page with a wrong total on it.')] }),
    }),
    () => ({
      scene: scene('addbacks', 'call', 'Which of these do we show?', 5, [line('dana', 'Whatever we add back goes on page one of the book. A buyer pays for it, and later somebody checks it.'), line(OWNER, 'All of it is true. I would put all of it in.', { by: 'phone' })], [accounts], choose('Which of June’s costs do you add back in the book?', earned.addBacks.map((a, i) => ({ id: `a${i}`, label: a.what, note: i === 0 ? 'She pays herself and Pete more than two hired managers would get.' : i === 1 ? 'Some of it was for this sale.' : 'There were costs like these in each of the last five years.', facts: [{ label: 'Amount', value: m1(a.amount) }] })), 0, earned.addBacks.length)),
      does: (m, st) => { const n = m.picks!.length; st.price += n * 0.9; st.kept = n; return { after: [line('renata', 'Fine. It goes in the book like that. Next.')], effects: [E('money', n * 0.8, `The book now shows EBITDA of ${m1(earned.reported + earned.addBacks.filter((_, i) => m.picks!.includes(`a${i}`)).reduce((t, a) => t + a.amount, 0))}.`)] }; },
    }),
    () => ({
      scene: scene('range', 'pitch', 'What do you tell June?', 11, [line('renata', 'Three other banks are pitching. One of them will say a hundred. What do we say, and can we live with it?')], [{ id: 'field', kind: 'page', title: 'What it could be worth', blocks: [{ type: 'chart', chart: { kind: 'football', rows: [{ label: 'Companies like it', low: 73, high: 95 }, { label: 'Past deals', low: 70, high: 91 }, { label: 'What a fund could pay', low: 55, high: 60 }], unit: 'usdm' } }] }], {
        kind: 'set', prompt: 'Set the range you put on the last page of the pitch.',
        dials: [{ id: 'low', label: 'Low end', unit: 'x', value: 8, min: 6, max: 13, step: 0.25, decimals: 2 }, { id: 'high', label: 'High end', unit: 'x', value: 9.5, min: 6, max: 13, step: 0.25, decimals: 2 }],
        work: (v) => ({ out: [{ label: 'Low end of the range', value: v.low * earned.sellers, unit: 'usdm' }, { label: 'High end of the range', value: v.high * earned.sellers, unit: 'usdm', strong: true }, { label: 'EBITDA it is based on', value: earned.sellers, unit: 'usdm', linked: true }], say: v.high > 11 ? 'No deal on the page of past sales was done at a multiple like that.' : 'Both ends are inside what past deals were done at.', stop: v.low >= v.high ? 'The low end has to be below the high end.' : v.high - v.low > 3 ? 'A range this wide tells June nothing.' : undefined }),
      }),
      does: (m, st) => { const v = m.values!, high = v.high * earned.sellers; st.told = { low: roundTo(v.low * earned.sellers, 0), high: roundTo(high, 0) }; const far = high > 85; st.trust += far ? 8 : 3; if (far) st.price -= 1.4; return { after: [line(OWNER, far ? 'Well. That is more than I dared to think. When do we start?' : 'That is about what my accountant guessed. Good, I do not like surprises.')], effects: [E('trust', far ? 8 : 3, far ? 'It was the highest number June heard all week.' : 'Your number agreed with her accountant’s.'), E('days', 6, 'The engagement letter went back and forth twice.')] }; },
    }),
    () => ({
      scene: scene('teaser', 'papers', 'One page that names nobody', 19, [line('theo', 'The teaser goes to people who have signed nothing. If they can guess who it is, everybody in Toledo knows by Friday.'), line('dana', 'Send me the three lines you lead with. Read them as if you ran the plant across the river.', { by: 'email', subject: 'Teaser, first draft' })], [], choose('Pick the three facts that go in the teaser.', [
        { id: 'margin', label: `An EBITDA margin of ${say(year.is.ebitda / year.is.revenue, 'pct')}` }, { id: 'sector', label: 'Concrete pipe for highways, in the Midwest' }, { id: 'since', label: 'In the same family since 1939', note: 'There are two companies in the trade that old.' }, { id: 'growth', label: 'Five years of growing sales' },
        { id: 'names', label: 'The names of its three largest customers', shut: 'June’s contracts do not allow it before a buyer has signed.' },
      ], 3, 3)),
      does: (m, st) => { const told = m.picks!.includes('since'); if (told) st.secret += 0.12; return { after: told ? [line(SON, 'Somebody at the feed store asked me if we are selling. Who did you tell?', { by: 'phone' })] : [], effects: told ? [E('secret', 0.12, 'A family company that old is easy to guess.')] : [E('days', 2, 'The page needed one round of comments.')] }; },
    }),
    () => ({
      scene: scene('list', 'buyers', 'Who gets a call?', 27, [line('hollis', 'I once sold a valve company to a man who had been in the room for one reason, and it was the free lunch. Who do you want in the room?'), line(OWNER, 'Not Willow Ferry. They bid against us every month.', { by: 'phone' })], [], choose('Pick the buyers to call. Between two and five.', buyers.map((b, i) => ({ id: `b${i}`, label: b.name, note: b.why, facts: [{ label: 'What it is', value: b.kind === 'strategic' ? 'A company in the trade' : 'A fund' }, { label: 'Could save', value: b.synergies ? `${m1(b.synergies)} a year` : 'Nothing' }] })), 2, 5)),
      does: (m, st) => {
        const n = m.picks!.length, rival = m.picks!.includes('b0');
        st.bidders = buyers.map((b, i) => ({ id: `b${i}`, name: b.name, kind: b.kind, what: b.what, state: m.picks!.includes(`b${i}`) ? 'bidding' as const : 'on the list' as const })).filter((b) => b.state === 'bidding');
        st.bidders.forEach((b) => { const x = bids[+b.id[1]] + n * 0.6; b.bid = { low: roundTo(x - 2, 1), high: roundTo(x + 2, 1) }; });
        st.price += n * 0.7 + (rival ? 3 : 0); st.secret += n * 0.02 + (rival ? 0.05 : 0); if (rival) st.trust -= 10;
        return { after: rival ? [line(OWNER, 'I asked you for one thing.', { by: 'phone' })] : [line('renata', 'Good list. Calls go out today.')], effects: [E('buyer', n, `${n} buyers signed the confidentiality agreement and got the book.`), ...(rival ? [E('trust', -10, 'June had asked you to leave Willow Ferry out.')] : []), E('secret', n * 0.02 + (rival ? 0.05 : 0), 'Every call is one more person who knows.')] };
      },
    }),
    () => ({
      scene: scene('compare', 'bids', 'Letters that look alike', 55, [line('renata', 'One of these pays a third of it later, if things go well. What is that part worth today? Quickly.')], inIt().slice(0, 4).map((b, i) => letter(buyers[+b.id[1]], b.bid!.high, i ? 'We would need six weeks to look at the books and the plant.' : 'Of this, $9m would be paid two years after the sale, if EBITDA has reached $9m by then.', [['Paid at closing', m1(b.bid!.high - (i ? 0 : 9))], ['Paid later', i ? 'Nothing' : '$9m in two years'], ['Money comes from', buyers[+b.id[1]].kind === 'financial' ? 'A fund and two lenders' : 'Its own cash']])), task({
        kind: 'number', prompt: 'The $9m comes in two years and has an even chance of being paid. What is it worth today at 10% a year?', fields: [{ id: 'pv', label: 'Worth today', unit: 'usdm', answer: 4.5 / 1.21, decimals: 1, traps: [{ value: 9 / 1.21, note: 'You brought it back to today, and it still has only an even chance of being paid.' }] }],
        hints: ['Two things take value off it: the wait and the doubt.'], solution: { answer: 'About $3.7m.', steps: [{ say: 'Half of $9m is what you expect.', math: '9 * 50% = 4.5' }, { say: 'Two years at 10% bring it to today.', math: '4.5 / (1 + 10%)^2 = 3.7' }] },
      }, 'ma.structure')),
      does: (m) => ({ after: [], effects: [E('trust', (m.score ?? 0) > 0.9 ? 2 : -3, (m.score ?? 0) > 0.9 ? 'June could follow how you got to one number for each letter.' : 'June had to be told that the table she had was wrong.')] }),
    }),
    () => ({
      scene: scene('short', 'bids', 'Who meets the managers?', 58, [line('dana', 'Every visit costs Pete a day, and people in the yard can count strange cars.')], [], choose('Pick the buyers who come to the plant. One to three.', inIt().map((b) => ({ id: b.id, label: b.name, facts: [{ label: 'Bid', value: `${m1(b.bid!.low)} to ${m1(b.bid!.high)}` }] })), 1, Math.min(3, inIt().length))),
      does: (m, st) => { st.bidders.forEach((b) => { if (m.picks!.includes(b.id)) b.state = 'visiting'; else { b.state = 'out'; b.why = 'You did not ask them to the plant.'; } }); const n = m.picks!.length; st.price += n * 0.8 - 1; return { after: [line(SON, `${n === 1 ? 'One visit. I can do that.' : `${n} visits in two weeks. I will tell the yard it is the insurance people.`}`)], effects: [E('days', n * 5, 'Each visit takes a day, and the questions after it take four.'), ...(n > 1 ? [E('money', (n - 1) * 0.7, 'They can see from the parking lot that somebody else is looking.')] : [])] }; },
    }),
    () => ({
      scene: scene('found', 'meetings', 'They found the kiln', 83, [line(CLERK, 'We went through the repair bills. The kiln has been patched four times in three years, and a new one is $2.5m. Was that in the book?', { by: 'email', subject: 'Question on repairs' }), line('hollis', 'June told us about that kiln on the first call, in the middle of a story about a dog. What do you want to do with it?')], [{ id: 'bills', kind: 'page', title: 'Repairs, last three years', blocks: [{ type: 'facts', items: [{ label: 'Patches to the kiln', value: 0.7, unit: 'usdm' }, { label: 'A new kiln', value: 2.5, unit: 'usdm' }] }] }], choose('What do you tell the accountant?', [
        { id: 'all', label: 'Tell all the buyers today, with the bills and a quote for a new kiln' }, { id: 'one', label: 'Answer the question that was asked, to the one who asked it' }, { id: 'wait', label: 'Say that you will look into it, and wait' },
      ])),
      does: (m, st) => { const p = m.picks![0], cut = p === 'all' ? 1.4 : p === 'one' ? 2.6 : 4.1; st.price -= cut; return { after: [line(CLERK, p === 'wait' ? 'We will put our own number on it, then.' : 'Thank you. That is what we thought.', { by: 'email', subject: 'Re: Question on repairs' })], effects: [E('money', -cut, p === 'all' ? 'Every buyer took part of a kiln off.' : p === 'one' ? 'They took a kiln off, and wondered what else there was.' : 'They took a kiln off, and something for the next surprise.'), ...(p === 'wait' ? [E('days', 9, 'The accountants went back to the start of the repair bills.')] : [])] }; },
    }),
    () => {
      const last2 = inIt(), fund = last2.find((b) => b.kind === 'financial') ?? last2[0];
      last2.forEach((b) => { b.state = 'final'; b.bid = { low: roundTo(s.price + (b === fund ? 1.5 : 0), 1), high: roundTo(s.price + (b === fund ? 1.5 : 0), 1) }; });
      return {
        scene: scene('final', 'final', 'One of them, tonight', 104, [line('renata', 'I need a name for June by six. Why that one, and what do you say when she asks about the others?'), line(OWNER, 'Tell me what you would do if it was your grandfather.')], last2.map((b) => ({ ...letter(buyers[+b.id[1]], b.bid!.low, b === fund ? 'Our lenders have not signed yet.' : 'The money is in the bank.', [['Certain money', b === fund ? '80%' : 'All of it'], ['Alone with the company', b === fund ? '45 days' : '21 days']]), id: `final-${b.id}` })), choose('Which offer do you tell June to take?', [
          ...last2.map((b) => ({ id: b.id, label: b.name, note: b === fund ? 'More money, and part of it depends on two lenders.' : 'Less money, and all of it is there.', facts: [{ label: 'Price', value: m1(b.bid!.low) }, { label: 'Certain', value: b === fund ? '80%' : 'All of it' }] })),
          { id: 'none', label: 'None of them: keep the company and try again in two years' },
        ])),
        does: (m, st) => { const p = m.picks![0]; if (p === 'none') { st.over = 'owner'; st.bidders.forEach((b) => { b.state = 'out'; b.why = 'June kept the company.'; }); return { after: [line(OWNER, 'Then I will see you in two years, if my knees let me.')], effects: [E('money', -st.price * 0.2, 'There is no sale this year.')] }; } const b = st.bidders.find((x) => x.id === p)!; st.bidders.forEach((x) => { if (x.state === 'final') { x.state = x === b ? 'chosen' : 'out'; if (x !== b) x.why = 'June took another offer.'; } }); st.price = b.bid!.low; return { after: [line(OWNER, 'All right. Call them before I change my mind.')], effects: [E('days', 14, 'The lawyers need two weeks for the contract.')] }; },
      };
    },
    () => ({
      scene: scene('peg', 'close', 'How much has to be left in the business?', 121, [line('dana', 'The contract says a normal level of working capital stays behind. Use the average of the last four quarters, please.')], [], task({
        kind: 'choice', prompt: 'Working capital was $6.1m, $7.3m, $8.2m and $6.4m at the end of the last four quarters, and $6.2m on the day of the sale. What happens to the price?',
        options: [{ text: 'It goes down by $0.8m', correct: true, why: 'The average is $7m, and June leaves $6.2m.' }, { text: 'It goes up by $0.8m', why: 'June would have to leave more than the average for that.' }, { text: 'It goes down by $6.2m', why: 'Only the difference counts.' }, { text: 'Nothing', why: 'It would only stay the same at exactly $7m.' }],
        hints: ['Find the average first.'], solution: { answer: 'June gets $0.8m less.', steps: [{ say: 'The average of the four quarters is the peg.', math: '(6.1 + 7.3 + 8.2 + 6.4) / 4 = 7' }, { say: 'She leaves less than that.', math: '6.2 - 7 = -0.8' }] },
      }, 'ma.process', 3)),
      does: () => ({ after: [line('dana', 'Right, that goes in the funds flow.')], effects: [] }),
    }),
    () => ({
      scene: scene('chip', 'close', 'Two days before signing', 124, [line(HARLAN, 'We looked at the order book again. We would like to take four off. I am sorry about the timing.', { by: 'phone' }), line('renata', 'He is not sorry. What do we do?')], [], choose('What do you tell June to say?', [{ id: 'hold', label: 'The price is the price', note: 'He has spent about $1m on lawyers and accountants.' }, { id: 'split', label: 'Meet him in the middle, at two' }, { id: 'give', label: 'Give him the four and sign on Friday' }])),
      does: (m, st) => { const cut = m.picks![0] === 'hold' ? 0 : m.picks![0] === 'split' ? 2 : 4; st.price -= cut; return { after: [line(HARLAN, cut ? 'That works for us.' : 'Had to ask. See you Friday.', { by: 'phone' })], effects: cut ? [E('money', -cut * 0.95, 'It came straight out of the price in the contract.')] : [E('days', 3, 'He let the phone ring for three days first.')] }; },
    }),
    () => ({ scene: scene('wire', 'close', 'Friday, ten past eleven', 131, [line('theo', 'It is in. I refreshed the page forty times.'), line(OWNER, 'I am going to go and sit on the boat.', { by: 'phone' })], [], { kind: 'read', button: 'See where the money went' }), does: () => ({ after: [], effects: [] }) }),
  ];
}

function fits(sc: Scene, m: Move): boolean {
  if (m.scene !== sc.id) return false;
  const a = sc.ask;
  if (a.kind === 'choose') return !!m.picks && m.picks.length >= a.min && m.picks.length <= a.max && m.picks.every((p) => a.options.some((o) => o.id === p && !o.shut));
  if (a.kind === 'set') return !!m.values && a.dials.every((d) => Number.isFinite(m.values![d.id])) && !a.work(m.values).stop;
  return a.kind === 'read' || typeof m.score === 'number';
}
const START = (): State => ({ price: 66, trust: 55, secret: 0.03, day: 1, bidders: [], kept: 0 });

function run(moves: readonly Move[]): { s: State; past: Deal['past']; scene: Scene | null } {
  const s = START(), done = new Map<string, Move>(), past: Deal['past'] = [], all = scenes(s, done);
  let shift = 0;
  for (let i = 0; i < all.length && !s.over; i++) {
    const made = all[i](), sc = { ...made.scene, day: made.scene.day + shift }, m = moves[i];
    s.day = sc.day;
    if (!m || !fits(sc, m)) return { s, past, scene: sc };
    done.set(sc.id, m);
    const was = { trust: s.trust }, { after, effects } = made.does!(m, s);
    for (const e of effects) { if (e.kind === 'trust' && s.trust === was.trust) s.trust += e.by; if (e.kind === 'days') shift += e.by; }
    s.trust = Math.max(0, Math.min(100, s.trust)); s.secret = Math.min(1, s.secret); s.day += effects.reduce((t, e) => t + (e.kind === 'days' ? e.by : 0), 0);
    past.push({ scene: sc, move: m, after, effects });
  }
  return { s, past, scene: null };
}
const DEBT = 6.4;
function wire(price: number): Outcome['wire'] {
  const rows = [{ label: 'Price in the contract', amount: price }, { label: 'Debt paid back', amount: -DEBT, say: 'The buyer pays for a company without debt, so the bank is paid first.' }, { label: 'Working capital below the peg', amount: -0.8, say: 'June left $6.2m in the business and had promised $7m.' }, { label: 'Held back for a year', amount: -roundTo(price * 0.07, 1), say: 'It sits in an [[escrow]] account in case something she promised turns out to be wrong.' }, { label: 'Lawyers and accountants', amount: -0.9 }, { label: 'Brandt & Cruz', amount: -roundTo(price * 0.025, 1), say: 'Our fee, which is due only because the sale closed.' }];
  return rows.map((r) => ({ ...r, amount: roundTo(r.amount, 1) }));
}
const owners = (s: State): number => (s.over ? 0 : roundTo(wire(roundTo(s.price, 1)).reduce((t, r) => t + r.amount, 0), 1));

/** Every other thing that could have been done in one scene. */
function others(sc: Scene, m: Move): Move[] {
  const a = sc.ask;
  if (a.kind === 'set') return [{ scene: sc.id, values: { low: 8, high: 9.5 } }, { scene: sc.id, values: { low: 10, high: 12.5 } }].filter((x) => JSON.stringify(x.values) !== JSON.stringify(m.values));
  if (a.kind !== 'choose') return [];
  const ids = a.options.filter((o) => !o.shut).map((o) => o.id), sets = ids.reduce<string[][]>((acc, id) => [...acc, ...acc.map((x) => [...x, id])], [[]]).filter((x) => x.length >= a.min && x.length <= a.max);
  return sets.filter((x) => [...x].sort().join() !== [...m.picks!].sort().join()).slice(0, 40).map((picks) => ({ scene: sc.id, picks }));
}
const named = (sc: Scene, m: Move): string => (sc.ask.kind === 'choose' ? (m.picks!.length ? m.picks!.map((p) => (sc.ask.kind === 'choose' ? sc.ask.options.find((o) => o.id === p)!.label : '')).join('; ') : 'None of them') : `A range of ${m.values!.low}x to ${m.values!.high}x`);

function outcome(moves: readonly Move[], s: State, past: Deal['past']): Outcome {
  const mine = owners(s), price = s.over ? 0 : roundTo(s.price, 1), chosen = s.bidders.find((b) => b.state === 'chosen');
  const judgments: Outcome['judgments'] = past.flatMap(({ scene: sc, move }, i) => {
    if (sc.ask.kind !== 'choose' && sc.ask.kind !== 'set') return [];
    const tried = others(sc, move).map((o) => { const r = run([...moves.slice(0, i), o, ...moves.slice(i + 1)]); return { o, money: roundTo(owners(r.s) - mine, 1), days: r.s.day - s.day, done: !r.scene }; }).filter((t) => t.done).sort((a, b) => b.money - a.money)[0];
    return [{ scene: sc.id, stage: sc.stage, title: sc.title, did: named(sc, move), instead: tried ? named(sc, tried.o) : null, money: tried?.money ?? 0, days: tried?.days ?? 0, say: !tried ? 'Nothing else could have been done here with the rest left as it was.' : tried.money > 0 ? `The other way would have left June ${m1(tried.money)} more, because the price in the contract would have been higher.` : tried.money < 0 ? `The next best choice would have left her ${m1(-tried.money)} less.` : 'It made no difference to the money.' }];
  });
  const gain = judgments.reduce((t, j) => t + Math.max(0, j.money), 0), tasks = past.filter((p) => p.scene.ask.kind === 'task');
  return {
    sold: !s.over, buyer: chosen?.name, price, toOwner: mine, wire: s.over ? [] : wire(price), days: s.day, best: { toOwner: roundTo(Math.max(mine + gain * 0.9, 58.2), 1), price: roundTo(Math.max(price + gain, 70), 1), days: 128 },
    judgments, numbers: { right: tasks.filter((p) => p.move.score! >= 0.99).length, of: tasks.length },
    say: s.over ? 'June still has a company and we do not have a fee. That happens. What I would ask you is why nobody saw it coming in week eight.' : 'You got her there, and she went fishing. The kiln was on the first call and nobody wrote it down. Next time, write down the thing they say in passing.',
    line: s.over ? 'No sale' : `${m1(price)} sale to ${chosen?.name ?? 'a buyer'}`,
  };
}

const base = { level: 1 as const, minutes: 30, teaches: ['ma.process', 'ma.structure', 'acct.qoe'] as SkillId[] };
const mandates: Mandate[] = [
  { ...base, id: 'concrete', title: 'The pipe yard in Toledo', hook: 'June Lowry has run it for forty years and wants to go fishing. Her son is not sure he heard that right.', seed: 14 },
  { ...base, id: 'two-sisters', title: 'Two sisters and a bakery', hook: 'One wants the most money. The other wants the name to stay on the door.', level: 2, minutes: 35, seed: 21 },
  { ...base, id: 'one-customer', title: 'One customer, one contract', hook: 'A third of its sales come from one buyer, and that contract runs out in the spring.', level: 2, minutes: 35, seed: 22 },
  { ...base, id: 'oil-moves', title: 'Forty wells and a falling price', hook: 'The oil price drops nine dollars between the first letters and the last ones.', level: 3, minutes: 40, seed: 23 },
];

export const engine: DealEngine = {
  mandates,
  fresh: (seed) => ({ ...base, id: `fresh-${seed}`, title: 'A company nobody has sold before', hook: 'Another owner, another reason to sell, and numbers you have not seen.', level: 2, seed }),
  play(mandate, moves) {
    const { s, past, scene: now } = run(moves);
    return { mandate, company, client: { name: 'June Lowry', role: 'Owner', wants: 'She wants the name to stay on the trucks, and she wants Pete to have a job if he asks for one.', owners: 'the family' }, shown: last(company.history).is.ebitda, day: s.day, scene: now, past, trust: s.trust, secret: s.secret, bidders: s.bidders, told: s.told, outcome: now ? undefined : outcome(moves.slice(0, past.length), s, past) };
  },
};
/** A way through to a sale, and one that ends without one. */
export const SOLD: Move[] = [
  { scene: 'call' }, { scene: 'adjust', score: 1 }, { scene: 'addbacks', picks: ['a0', 'a1'] }, { scene: 'range', values: { low: 8, high: 9.5 } }, { scene: 'teaser', picks: ['margin', 'sector', 'since'] }, { scene: 'list', picks: ['b1', 'b2', 'b3', 'b4'] },
  { scene: 'compare', score: 0 }, { scene: 'short', picks: ['b1', 'b3'] }, { scene: 'found', picks: ['wait'] }, { scene: 'final', picks: ['b3'] }, { scene: 'peg', score: 1 }, { scene: 'chip', picks: ['split'] }, { scene: 'wire' },
];
export const KEPT: Move[] = [...SOLD.slice(0, 9), { scene: 'final', picks: ['none'] }];
