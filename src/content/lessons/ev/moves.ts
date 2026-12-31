/** What a piece of news does to each value. A ferry company raises $100m: where the money comes from decides one, and what it buys decides the other. */
import { sum } from '~/core/num';
import { bridge, moveById, type Move } from '~/finance/bridge';
import { $, ask, dial, keep, out, play, scale, scene, solution, step, text, type Lesson, type Rng } from './_kit';

const LAST_NIGHT = { equity: 600, debt: 150, cash: 100 }, before = bridge(LAST_NIGHT).ev, RAISED = 100, GOAL = 60;
const does = (id: string, v: Record<string, number>): Move => moveById(id).result(v);

/** Raises the money, some of it by selling stock and the rest from the bank, and spends some of it on ferries at a fair price. */
function raise({ stock, ferries }: Record<string, number>) {
  const moves = [does('borrow-hold', { amount: RAISED - stock }), does('issue-hold', { amount: stock }), does('factory-cash', { amount: ferries })], all = (of: (m: Move) => number | undefined) => sum(moves.map((m) => of(m) ?? 0));
  const debt = LAST_NIGHT.debt + all((m) => m.items.debt), cash = LAST_NIGHT.cash + all((m) => m.items.cash), equity = LAST_NIGHT.equity + all((m) => m.equity);
  return { debt, cash, equity, ev: bridge({ equity, debt, cash }).ev };
}
/** Pays cash for ferries that may be worth more or less than they cost. */
const buy = ({ cost, worth }: Record<string, number>): Move => (worth > cost ? does('project-npv', { amount: cost, gain: worth - cost }) : worth < cost ? does('overpay', { worth, extra: cost - worth }) : does('factory-cash', { amount: cost }));

/** Quick ones. Each names the value it asks about. */
function quick(rng: Rng) {
  const n = () => rng.step(20, 90, 5), [a, b, c, d, e] = [n(), n(), n(), n(), n()], summer = does('beats-earnings', { equity: LAST_NIGHT.equity, jump: rng.pick([0.05, 0.1, 0.15]) });
  return [
    { ask: `It borrows ${$(a)} and leaves it in the bank. Enterprise value?`, answer: does('borrow-hold', { amount: a }).ev, why: 'More debt goes on and more cash comes off, by the same amount.' },
    { ask: `It sells ${$(b)} of new stock and keeps the cash. Equity value?`, answer: does('issue-hold', { amount: b }).equity, why: 'Shareholders put money in, and the company still has it.' },
    { ask: `It pays a dividend of ${$(c)}. Equity value?`, answer: does('dividend-cash', { amount: c }).equity, why: 'The money has left the company, so the shares are worth that much less.' },
    { ask: `It pays a dividend of ${$(c)}. Enterprise value?`, answer: does('dividend-cash', { amount: c }).ev, why: 'The ferries are the same.' },
    { ask: `It sells an old dock for ${$(d)}, a fair price. Enterprise value?`, answer: does('sell-division', { amount: d }).ev, why: 'The dock was part of the business. The cash it got for it is not.' },
    { ask: `It pays off ${$(e)} of debt with cash. Equity value?`, answer: does('repay-debt', { amount: e }).equity, why: 'It owes less and it has less, by the same amount.' },
    { ask: `A rival line shuts down, and shares of our ferry company are worth ${$(summer.equity)} more in all. Enterprise value?`, answer: summer.ev, why: 'This time the business itself is doing better. The bank is owed what it was owed before, so all of the gain is the shareholders’.' },
  ];
}

export const lesson: Lesson = {
  id: 'ev.moves',
  title: `It borrowed ${$(RAISED)} this morning. What is the company worth now?`,
  blurb: 'Two questions that tell you what a piece of news does to enterprise value and to equity value.',
  minutes: 6,
  steps: [
    text(`It is 9:40 in the morning. A ferry company you follow has just borrowed ${$(RAISED)}, and the money is in its account.\n\nLast night its shares were worth ${$(LAST_NIGHT.equity)} in all. It had ${$(LAST_NIGHT.debt)} of debt and ${$(LAST_NIGHT.cash)} of cash, so the business was worth ${$(before)}. Dana walks over. “What is it worth now?”`),
    ask({
      kind: 'choice', fixed: true, seconds: 25,
      prompt: 'Make a guess first. What is the business worth this morning?',
      options: scale([`${$(before - RAISED)}. It owes more.`, `${$(before)}, the same as last night.`, `${$(before + RAISED)}. Debt gets added.`, 'It depends on the interest rate.'], 1, [
        `It does owe ${$(RAISED)} more. It also has ${$(RAISED)} more in the bank.`,
        `Debt is up by ${$(RAISED)}, and so is cash. One is added and the other comes off.`,
        'Debt does get added. But cash came in with the loan, and cash comes off.',
        'Interest is what the bank charges for the years ahead. This morning, every ferry is worth what it was worth last night.',
      ]),
      solution: solution(`${$(before)}. Neither value moved.`, [
        step('Walk it again. The shares are worth the same, because the company owes more and has just as much more.', `${$(LAST_NIGHT.equity)} + ${$(LAST_NIGHT.debt + RAISED)} - ${$(LAST_NIGHT.cash + RAISED)} = ${$(before)}`),
        step('[[Enterprise value]] is about the ferries, the docks and the routes. Nothing happened to any of them.'),
      ]),
    }),
    play({
      title: `Raise ${$(RAISED)}, then spend it`,
      text: 'The news could have been different. First choose how much of the money comes from selling new stock. The bank lends the rest. Then choose how much goes into new ferries, at a fair price. The rest stays in the account.',
      dials: [dial('stock', 'From selling new stock', 'usdm', 0, [0, RAISED, 10], 0), dial('ferries', 'Spent on new ferries', 'usdm', 0, [0, RAISED, 10], 0)],
      work: (v) => {
        const x = raise(v);
        return {
          out: [out('Debt', x.debt, { decimals: 0 }), out('Cash', x.cash, { decimals: 0 }), out('Equity value', x.equity, { decimals: 0 }), out('Enterprise value', x.ev, { strong: true, decimals: 0 })],
          say: `${v.stock ? `Shareholders put in ${$(v.stock)}, so equity value is up by that much.` : 'No shareholder put money in, so equity value is what it was.'} ${v.ferries ? `The business has ${$(v.ferries)} of new ferries, so enterprise value is up by that much.` : 'The business has no new ferries, so enterprise value is what it was.'}`,
        };
      },
      goal: {
        text: `Get both values up by exactly ${$(GOAL)}.`,
        done: (v) => { const x = raise(v); return x.ev === before + GOAL && x.equity === LAST_NIGHT.equity + GOAL; },
        hint: 'Move one dial at a time, and watch which of the two values goes with it.',
        after: 'Where the money came from decided [[equity value]]. What it bought decided [[enterprise value]]. A dividend or a buyback is the first dial backwards: money goes out to shareholders, and equity value falls.',
      },
    }),
    scene(
      ['renata', 'So a company can borrow all it likes, and nothing happens?'],
      ['theo', 'Nothing happens on the day. At noon it has the same ferries and the same passengers as at nine.'],
      ['hollis', 'Then the years go by. Interest lowers the tax bill, and that is worth something. But I have seen one bad summer hand a whole fleet to the bank, because the company owed too much.'],
      ['dana', 'So answer for the day first. Then say what can change later.'],
    ),
    play({
      title: 'What they cost, and what they are worth',
      text: 'Until now the ferries were worth what they cost. This time the company pays for them out of its own cash, and you set both numbers. The results are changes, so brackets mean a value went down.',
      dials: [dial('cost', 'What the ferries cost', 'usdm', 100, [60, 140, 10], 0), dial('worth', 'What they are worth', 'usdm', 100, [60, 140, 10], 0)],
      work: (v) => {
        const m = buy(v);
        return {
          out: [out('Cash', m.items.cash ?? 0, { decimals: 0 }), out('Equity value', m.equity, { decimals: 0 }), out('Enterprise value', m.ev, { strong: true, decimals: 0 })],
          say: `The business gained ferries worth ${$(v.worth)}. Shareholders gave up ${$(v.cost)} of cash for them, so they are ${m.equity ? `${$(Math.abs(m.equity))} ${m.equity > 0 ? 'better' : 'worse'} off` : 'no better and no worse off'}.`,
        };
      },
      goal: {
        text: 'Find a purchase that raises enterprise value by $120m and leaves the shareholders $20m worse off.',
        done: (v) => { const m = buy(v); return m.ev === 120 && m.equity === -20; },
        hint: 'One of the dials does nothing at all to enterprise value. Set the other one first.',
        after: 'The price never touched enterprise value. The business is worth what its ferries can earn, and shareholders gain or lose the difference between that and the price. So a deal can make a company bigger and its owners poorer.',
      },
    }),
    ask((rng) => {
      const items = quick(rng);
      return {
        kind: 'rapid', seconds: 70,
        prompt: 'Seven pieces of news about the ferry company, and one value each time. By how much does it change, in millions? Use a minus sign when it falls, and 0 when it stays.',
        items: items.map(({ ask: q, answer }) => ({ ask: q, answer, unit: 'usdm' as const })),
        solution: solution('Ask whether the business changed, and whether money went in from shareholders or out to them.', items.map(({ ask: q, answer, why }) => step(`${q} **${answer === 0 ? 'No change.' : answer > 0 ? `Up ${$(answer)}.` : `Down ${$(-answer)}.`}** ${why}`))),
      };
    }),
    ask((rng) => {
      const kind = moveById(rng.pick(['borrow-dividend', 'borrow-buyback'])), amount = rng.step(60, 180, 20), m = kind.result({ amount }), paid = kind.id === 'borrow-dividend';
      return {
        kind: 'recall', talk: 35, seconds: 60,
        prompt: `Your turn, out loud. “A company borrows ${$(amount)} and ${paid ? 'pays all of it out as a dividend' : 'uses all of it to buy back its own stock'}. What happens to equity value and to enterprise value?”`,
        points: [
          { id: 'equity', must: true, text: `Equity value falls by ${$(-m.equity)}, because that money has gone to shareholders.` },
          { id: 'ev', must: true, text: 'Enterprise value stays the same, because the business is the same.' },
          { id: 'bridge', text: `Checks it: equity value is down ${$(-m.equity)} and debt is up ${$(m.items.debt!)}. Cash came in and went out again.` },
          { id: 'price', text: paid ? 'Says the price per share falls by the dividend, and the shareholders have the cash.' : 'Says the price per share should hold, because fewer shares split what is left.' },
        ],
        solution: solution(m.say, [step(m.why.equity), step(m.why.ev)]),
        follow: [{ ask: 'And in real life?', answer: m.practice }],
      };
    }),
    keep('Enterprise value moves when the business changes. Equity value moves when shareholders put money in, take money out, or get richer or poorer.'),
  ],
};
