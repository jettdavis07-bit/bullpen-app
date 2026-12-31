/** Two companies that are twins until somebody reads their accounts: the X puts six dry holes back. Then one price for a barrel a day, and wells behind it that are worth $146m or $1,460m. */
import { roundTo } from '~/core/num';
import { priceEffects, sideBySide } from '~/finance/energy/accounting';
import { flowingBarrel, multiples, netback } from '~/finance/energy/metrics';
import { $, ask, dial, fact, facts, keep, MADE_UP, n, options, out, pct, play, ps, scene, solution, step, text, x, type Lesson } from './_kit';

const near = (v: number): string => $(v, 0);
/** What a buyer pays for a barrel a day, in dollars. */
const usd = (v: number): string => `$${n(v)}`;

/** Both companies sell the same oil, and each failed well cost the same. The other wells are on both balance sheets, so they change nothing here. */
const SALES = 1000, COSTS = 380, WELL = 10, FAILED = 6, AT = 4, BEFORE = SALES - COSTS;
function twins(failed: number) {
  const s = sideBySide({ wells: 40, each: WELL, dry: failed, produced: [1], cash: [BEFORE], tax: 0.25 }), lost = failed * WELL;
  return { lost, first: s.successful[0].ebitda, second: s.full[0].ebitda, both: s.full[0].ebitdax, left: BEFORE - lost, /** How much less a buyer would pay for the one that reports its failures. */ gap: AT * lost };
}
const now = twins(FAILED), GAP = 400, ENOUGH = 10;

/** One price for a barrel a day, whatever comes out of the wells. */
const PAID = 40_000, MAKES = 20_000, OIL = 40, GAS = 10;
const wells = (oil: number, fall: number) => { const margin = oil * OIL + (1 - oil) * GAS; return { margin, ...flowingBarrel({ paid: PAID, production: MAKES, margin, decline: fall }) }; };
const PRICE = wells(1, 0.1).price;

const kept = netback({ benchmark: 70, discount: 2, royalty: 0.25, tax: 0.05, running: 9, moving: 3 }), fall = priceEffects({ barrels: 10, change: -10, productionTax: 0.05 });

export const lesson: Lesson = {
  id: 'energy.metrics',
  title: 'Both drilled six dry holes. Why does only one of them say so?',
  blurb: 'What the X in EBITDAX puts back, and what the price of a barrel a day leaves out.',
  minutes: 7,
  steps: [
    text(`Two producers in the [[Permian Basin]] own wells that are exactly alike. This year each of them sells ${near(SALES)} of oil and pays ${near(COSTS)} to run the business. Each also spends ${near(now.lost)} on six wells that find nothing.\n\nOne reports EBITDA of ${near(now.first)}. The other reports ${near(now.second)}.\n\n> note: ${MADE_UP}`),
    ask({
      kind: 'choice', seconds: 35,
      prompt: 'How can the two numbers be different?',
      options: options('One of them puts the failed wells on its balance sheet', 'So the money does not show up as an expense this year. The rules let each company choose.', [
        ['One of them got a better price for its oil', 'Both sold the same oil for the same amount.'],
        ['One of them has not paid for its failed wells yet', `Both have paid. The ${near(now.lost)} has left both bank accounts.`],
        ['One of them is better at finding oil', 'Both drilled six wells that found nothing. Only the reports are different.'],
      ]),
      solution: solution('The same six wells are an expense for one company and an asset for the other.', [
        step('With [[successful efforts]], a failed exploration well is an expense as soon as the company gives up on it.', `${near(SALES)} - ${near(COSTS)} - ${near(now.lost)} = ${near(now.first)}`),
        step('With [[full cost]], every well goes on the balance sheet, and is written off slowly as the oil comes out.', `${near(SALES)} - ${near(COSTS)} = ${near(now.second)}`),
      ]),
    }),
    play({
      title: 'One price for both',
      text: `A buyer pays ${x(AT, 1)} for either company. Each failed well cost ${near(WELL)}, and the last line is the cash that is left after them. See what happens when more wells find nothing.`,
      dials: [dial('failed', 'Wells that found nothing', 'int', FAILED, [0, 20, 1])],
      work: ({ failed }) => {
        const t = twins(failed), o = { decimals: 0 } as const;
        return {
          out: [out('EBITDA, successful efforts', t.first, o), out('EBITDA, full cost', t.second, o), out('EBITDAX, both', t.both, { ...o, strong: true }), out('Cash left, both', t.left, o)],
          say: failed ? `At ${x(AT, 1)} EBITDA, the company on successful efforts looks ${near(t.gap)} cheaper. It owns the same wells.` : 'Nothing failed, so both of them report the same EBITDA.',
        };
      },
      goal: {
        text: `Make one of them look ${near(GAP)} cheaper than its twin.`,
        done: ({ failed }) => twins(failed).gap >= GAP,
        hint: `At ${x(AT, 1)}, each failed well takes ${near(AT * WELL)} off the price.`,
        after: `Ten failed wells do it, and the two companies are still twins. EBITDAX puts the ${near(ENOUGH * WELL)} back, so at ${x(AT, 1)} both of them cost ${near(AT * BEFORE)}. Now look at the last line. That money is gone for both. The X makes companies easy to compare, but somebody still paid for those wells.`,
      },
    }),
    scene(
      ['theo', 'The X is [[exploration expense]]: wells that found nothing, and the studies that picked the spot. We add it back on top of EBITDA.'],
      ['renata', 'I keep hearing that it’s non-cash, like depreciation. Is it?'],
      ['dana', 'No. That cash is at the bottom of a dry hole. We add it back because one company reports it and the other doesn’t, and we want to compare them.'],
      ['hollis', 'So EBITDAX comes before some very real bills. Know which ones before you lend against it.'],
    ),
    ask({
      kind: 'sort', seconds: 50,
      prompt: `EBITDAX is ${near(now.both)}. Which of these costs are already taken off in that number, and which are not?`,
      bins: [{ id: 'in', label: 'Taken off' }, { id: 'out', label: 'Not taken off' }],
      cards: [
        { text: 'The crew that looks after the wells', bin: 'in', why: 'That is a cost of running the business.' },
        { text: 'The state’s tax on the oil it sells', bin: 'in', why: 'Production tax goes with the running costs. The T in EBITDAX is income tax only.' },
        { text: 'The head office', bin: 'in', why: 'Overhead comes off like the other running costs.' },
        { text: 'The six wells that found nothing', bin: 'out', why: 'That is the X. It was put back.' },
        { text: 'Interest on the loans', bin: 'out', why: 'That is the I.' },
        { text: 'New wells for next year', bin: 'out', why: 'Drilling is never in EBITDAX, and a producer that stops drilling shrinks.' },
      ],
      hints: ['Spell out EBITDAX, one letter at a time.'],
      solution: solution('EBITDAX is what is left after running the business. It comes before the drilling, the lenders and income tax.', [
        step('The crew, the production tax and the head office are taken off.'),
        step('Interest, failed wells and new wells still have to come out of it. So look at what a producer spends on drilling before you call it cheap.'),
      ]),
    }),
    play({
      title: 'What is a barrel a day worth?',
      text: `A company makes ${n(MAKES)} [[boe]] a day. The price is ${usd(PAID)} for each [[flowing barrel]], whatever comes out of the wells. Now you choose the wells. A barrel of oil leaves ${ps(OIL)} of cash, and a boe of gas leaves ${ps(GAS)}.`,
      dials: [dial('oil', 'Part that is oil', 'pct', 0.3, [0, 1, 0.1]), dial('fall', 'Cash falls each year by', 'pct', 0.35, [0.1, 0.4, 0.05])],
      work: ({ oil, fall: fades }) => {
        const w = wells(oil, fades), o = { decimals: 0 } as const, short = w.price - roundTo(w.worth, 0); // the two amounts have to add up as they are written
        return {
          out: [out('Price', w.price, o), out('Cash on each boe', w.margin, { unit: 'ps' }), out('Cash this year', w.cash, o), out('Price over cash', w.multiple, { unit: 'x', decimals: 1 }), out('The wells are worth', w.worth, { ...o, strong: true })],
          say: short > 0 ? `The wells cover ${near(w.worth)}. The other ${near(short)} is for land that nobody has drilled yet.` : 'The wells alone are worth the price, and the undrilled land comes with them for nothing.',
        };
      },
      goal: {
        text: `Find wells that are worth all of the ${near(PRICE)}.`,
        done: ({ oil, fall: fades }) => wells(oil, fades).worth >= PRICE,
        hint: 'One dial is not enough. What should come out of these wells, and how fast should it fade?',
        after: `It takes more oil and a slower decline. Every company on these dials makes ${n(MAKES)} boe a day and costs ${near(PRICE)}. The wells behind that can be worth ${near(wells(0, 0.4).worth)} or ${near(wells(1, 0.1).worth)}. So when one deal is done at ${usd(50_000)} a flowing barrel and another at ${usd(25_000)}, you can’t tell yet who overpaid.`,
      },
    }),
    ask((rng) => {
      const [equity, netDebt, earns, makes] = rng.pick([[4000, 1000, 1250, 100_000], [2400, 600, 750, 75_000], [2000, 400, 800, 80_000], [3500, 1000, 900, 100_000], [2800, 800, 800, 60_000], [1100, 300, 400, 40_000]]);
      const m = multiples({ equity, netDebt, ebitdax: earns, production: makes, proved: 400 }), [one, two] = m.measures;
      return {
        kind: 'recall', talk: 60, seconds: 90,
        prompt: 'Your turn, out loud. “Here is a producer. Which multiples would you use, and what does each of them miss?”',
        show: [facts([fact('The shares are worth', equity, 'usdm', 0), fact('Net debt', netDebt, 'usdm', 0), fact('EBITDAX this year', earns, 'usdm', 0), fact('Boe a day', makes, 'int')])],
        points: [
          { id: 'x', must: true, text: `Enterprise value is ${near(m.ev)}, and that is ${x(one.value, 1)} EBITDAX.` },
          { id: 'why', must: true, text: 'The X is exploration expense. It is added back because companies report it under two sets of rules.' },
          { id: 'drill', must: true, text: 'EBITDAX misses the cost of new wells, and how many good places are left to drill.' },
          { id: 'flowing', must: true, text: `${usd(two.value)} for each flowing barrel. That misses how much of it is oil and how fast it fades.` },
          { id: 'nav', text: 'Price to NAV counts all of that, and is only as good as the model behind it.' },
        ],
        solution: solution(`The shares and the net debt make an enterprise value of ${near(m.ev)}. That’s ${x(one.value, 1)} EBITDAX. The X is exploration expense. Some companies report it and some don’t, so we add it back to compare them. What that multiple misses is drilling: what new wells cost, and how many good places are left for them. It’s also ${usd(two.value)} for each barrel it makes in a day. That misses how much of it is oil, and how fast it fades. Price to NAV counts all of this, but it’s only as good as the model behind it. If they disagree, I’d find out why.`, [step('One multiple of cash, one of barrels, the NAV, and what each leaves out.')]),
        follow: [
          { ask: `Oil is ${ps(70)}. What does a company keep on each barrel?`, answer: `Say it gets ${ps(68)}, a little less than the benchmark, because of where the oil is. A mineral owner with a quarter takes ${ps(17)}. The state takes 5% of the rest, which is ${ps(2.55)}. Running the well costs ${ps(9)}, and moving the oil ${ps(3)}. That leaves ${ps(kept.netback)}, and it’s called the netback. It still has to pay for head office, interest and the well itself.` },
          { ask: `Oil falls ${ps(10)}, and the company sells 10 million barrels a year. What happens to its three statements?`, answer: `Revenue falls ${near(100)}. Production tax is a percentage of sales, so say it falls ${near(5)}. The wells cost the same to run. Pre-tax income is down ${near(-fall.preTax)}, and after 25% tax, net income is down about ${near(-fall.netIncome)}. Cash and retained earnings are down by the same amount.` },
          { ask: 'It just wrote its wells down by $600m. Are they bad wells?', answer: 'Perhaps not. With full cost, the wells on the balance sheet have a ceiling. It’s roughly what the proved reserves are worth after tax, at 10% and at the average price of the past twelve months. When oil falls, the ceiling comes down, and whatever is above it is written off. No cash leaves. It’s never put back, even if oil recovers.' },
        ],
      };
    }),
    keep('EBITDAX puts failed wells back so that you can compare two companies, and the cash is gone all the same. Before you call a barrel a day cheap, ask what is in it and how fast it fades.'),
  ],
};
