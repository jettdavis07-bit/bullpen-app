/** How long the money lasts: months left, when to start raising, cutting now or later, what each new dollar of revenue cost, growing out of a loss, and what brings in cash. */
import { sum } from '~/core/num';
import { burnMultiple, cutNowOrLater, forecast, runwayOf, whenToRaise } from '~/finance/startup/runway';
import { drill, many, options, pct, plain, roundTo, solution, step, trap, type Drill } from '~/drills/kit';
import { ask, blank, cardSteps, cash, deal, dollars, draw, mx, startup, whole, type Card } from './_kit';

const n = (x: number): string => plain(roundTo(x, 1), 1, true);
/** "12 months", "9.7 months", "1 month" */
const months = (x: number): string => many(roundTo(x, 1), 'month');

/** Millions, written out to the last dollar: "$1,128,000". For sums that have to come out exactly. */
const full = (x: number): string => dollars(Math.round(x * 1e6));

const HELPS: Card[] = [
  ['Two people leave and you do not replace them', 'every', 'Their pay stops going out, this month and every month after it.'],
  ['You move into a cheaper office', 'every', 'The rent is lower every month.'],
  ['A new customer signs up and pays every month', 'every', 'The payments keep coming as long as the customer stays.'],
  ['You raise the monthly price, and nobody leaves', 'every', 'Every payment is larger from now on.'],
  ['You move your servers to a cheaper supplier', 'every', 'The bill is lower every month.'],
  ['You stop paying for ads that brought nobody in', 'every', 'That money stays in the bank every month.'],
  ['Customers who are late finally pay their bills', 'once', 'That money comes in one time. The sales were made long ago.'],
  ['Three customers pay for a whole year in advance', 'once', 'You get a year’s money today, and these customers pay nothing for the next eleven months.'],
  ['The investors you have lend you money until the next round', 'once', 'It is one payment, often called a bridge. You lose as much every month as before.'],
  ['You sell the desks that nobody uses', 'once', 'You can sell them only one time.'],
  ['The tax office pays back what you paid too much', 'once', 'It is a single payment.'],
  ['You sell shares in a new round', 'once', 'A round fills the bank account one time. It does not change what you lose every month.'],
  ['The accountant writes down the value of old computers', 'none', 'The profit gets smaller, and no cash moves.'],
  ['You give the team more stock options', 'none', 'Options cost the owners a part of the company. No cash leaves the bank.'],
  ['An investor says that the company is worth twice as much', 'none', 'Nothing has been sold, so no money comes in.'],
  ['A large customer says it will probably sign next quarter', 'none', 'Until the customer pays, it is only a hope.'],
  ['You send a bill to a customer who has 60 days to pay', 'none', 'It counts as a sale today. The cash comes later, if it comes.'],
];

export const drills: Drill[] = [
  drill('founder.runway/months', 'How long does the money last?', [1, 2], (rng, level) => {
    if (level === 1) {
      const one = (seen: number[], idle: boolean) => draw(rng, (r) => ({ cash: r.pick([0.3, 0.4, 0.5, 0.6, 0.8, 0.9, 1, 1.2, 1.5, 1.8, 2, 2.4, 3, 3.6, 4, 4.5, 5, 6]), net: r.pick([0.02, 0.025, 0.03, 0.04, 0.05, 0.06, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4]), earns: idle ? 0 : r.step(0.01, 0.4, 0.01) }), (x) => { const m = x.cash / x.net, spends = x.net + x.earns; return whole(m) && m >= 3 && m <= 30 && !seen.includes(Math.round(m)) && (idle || (x.earns >= 0.2 * spends && x.earns <= 0.8 * spends && !whole(x.cash / spends))); });
      const items: { cash: number; spends: number; earns: number }[] = [], idle = rng.int(1, 7);
      for (let i = 0; i < 5; i++) { const x = one(items.map((y) => Math.round(y.cash / (y.spends - y.earns))), i === idle); items.push({ cash: x.cash, spends: roundTo(x.net + x.earns, 6), earns: x.earns }); }
      const rows = items.map((x) => ({ ...x, months: runwayOf(x).months! }));
      return {
        kind: 'rapid', prompt: `${startup(rng)} and four other young companies lose money every month. For how many months will each of them have cash, if nothing changes?`,
        items: rows.map((x) => ({ ask: `${cash(x.cash)} in the bank. ${cash(x.spends)} goes out each month, and ${x.earns ? cash(x.earns) : 'nothing'} comes in`, answer: x.months, unit: 'num' as const })),
        hints: ['What counts is what the company loses in a month: what goes out, less what comes in.', `The first one loses ${cash(rows[0].spends - rows[0].earns)} a month.`],
        solution: solution('Cash in the bank, over what is lost each month.', rows.map((x) => step(`**${cash(x.cash)} in the bank.** It loses ${cash(x.spends - x.earns)} a month.`, `${cash(x.cash)} / (${cash(x.spends)}${x.earns ? ` - ${cash(x.earns)}` : ''}) = ${n(x.months)}`)),
          'What you lose in a month is called the net burn. Cash over net burn is the [[runway]].', 'I take what goes out each month, less what comes in. That is the net burn, and the cash divided by it is how many months we have. I would not count on sales we only hope for. And I would redo it with the hiring plan in it, because new people are usually the largest change.'),
        seconds: 75,
      };
    }
    const v = draw(rng, (r) => ({ cash: r.step(2, 12, 0.5), spends: r.step(0.2, 0.9, 0.05), earns: r.step(0.05, 0.5, 0.05), people: r.int(3, 12), each: r.pick([0.01, 0.0125, 0.015]) }), (v) => { const net = v.spends - v.earns, more = v.people * v.each, a = v.cash / net, b = v.cash / (net + more); return net >= 0.1 && whole(a * 2, b * 2) && a >= 15 && a <= 36 && b >= 13 && a - b >= 1.5 && !whole(v.cash / v.spends); }), now = runwayOf(v), more = v.people * v.each, later = runwayOf({ ...v, spends: v.spends + more }), w = whenToRaise({ months: later.months!, takes: 6, spare: 6 });
    return {
      kind: 'number', prompt: `${startup(rng)} has ${cash(v.cash)} in the bank. ${cash(v.spends)} goes out each month, and ${cash(v.earns)} comes in. Now it wants to hire ${v.people} people right away, at ${cash(v.each)} a month each with taxes and benefits. A new round takes about six months, and the founders want six months of money left on the day it closes. When do they have to start?`,
      fields: [
        blank('now', 'Months of money without the hires', now.months!, 'num', { traps: [trap(v.cash / v.spends, `That leaves out the ${cash(v.earns)} that comes in.`), trap(v.cash / v.earns, 'Divide by what is lost each month, not by what comes in.')] }),
        blank('later', 'Months of money with them', later.months!, 'num', { traps: [trap(v.cash / (now.net - more), 'New people add to what goes out.'), trap(v.cash / more, 'That counts the new people alone.')] }),
        blank('start', 'With the hires, months until they have to start raising', w.start, 'num', { traps: [trap(later.months! - 6, 'That is six months of raising, and then an empty bank account.'), trap(now.months! - 12, 'Use the months with the new people.')] }),
      ],
      hints: ['First work out what the company loses in a month.', `The new people cost ${cash(more)} a month together.`],
      solution: solution(`${months(now.months!)} without the hires and ${months(later.months!)} with them, so the raising has to start in ${months(w.start)}.`, [
        step('What is lost each month now.', `${cash(v.spends)} - ${cash(v.earns)} = ${cash(now.net)}`), step('How long the money lasts.', `${cash(v.cash)} / ${cash(now.net)} = ${n(now.months!)}`), step('What the new people add.', `${v.people} * ${cash(v.each)} = ${cash(more)}`), step('How long the money lasts with them.', `${cash(v.cash)} / (${cash(now.net)} + ${cash(more)}) = ${n(later.months!)}`), step('Count back from the day the money is gone.', `${n(later.months!)} - 6 - 6 = ${n(w.start)}`),
      ], 'Plan it backwards: the day the money is gone, less six months to spare, less the six months that a round takes.', `We lose ${cash(now.net)} a month, so ${cash(v.cash)} lasts ${months(now.months!)}. The hires take that down to ${months(later.months!)}. I want six months left when the round closes, and a round takes about six, so I start in ${months(w.start)}. If I wait longer, investors can see that we are running out, and then they only have to wait too.`),
      seconds: 100,
    };
  }),

  drill('founder.runway/cut', 'Cut now or later?', [2], (rng) => {
    const waits = rng.pick([[0, 2, 4], [0, 3, 6], [0, 1, 3], [0, 2, 5]]), v = draw(rng, (r) => ({ burn: r.step(0.1, 0.6, 0.02), left: r.pick([6, 7, 8, 9, 10]), part: r.pick([0.25, 0.3, 0.4, 0.5, 0.6]) }), (v) => waits.every((w) => whole(((v.left - w) / (1 - v.part)) * 2)) && v.left - waits[2] >= 1.5 && whole(v.burn * v.left * 100, v.burn * v.part * 200)), have = roundTo(v.burn * v.left, 6), less = roundTo(v.burn * v.part, 6), r = cutNowOrLater({ cash: have, burn: v.burn, less, wait: waits }), after = v.burn - less;
    const label = (w: number): string => (w === 0 ? 'Cut now' : `Cut in ${many(w, 'month')}`);
    return {
      kind: 'grid', prompt: `${startup(rng)} has ${cash(have)} in the bank and loses ${cash(v.burn)} a month. No investor has said yes. The founders can cut costs by ${cash(less)} a month, and they are not sure when. How much is in the bank on the day of the cut, and how many months does it last from there?`,
      head: ['', 'In the bank that day', 'Months it lasts'],
      rows: r.rows.map((x, i) => ({ label: label(x.wait), cells: [i === 0 ? { given: have * 1e6, unit: 'usd' as const, decimals: 0 } : ask(x.cash * 1e6, 'usd', { decimals: 0, traps: [trap((have - x.wait * after) * 1e6, 'Until the cut, the company loses the full amount every month.')] }), ask(x.months!, 'num', { traps: [trap(x.cash / v.burn, 'That is without the cut.'), trap(x.cash / less, 'That divides by what is saved. Divide by what is still lost.'), i > 0 && trap(r.rows[0].months! - x.wait, `Waiting takes away more than ${many(x.wait, 'month')}, because the money goes out at the old speed.`)] })] })),
      hints: [`Until the cut the company loses ${cash(v.burn)} a month. After it, it loses ${cash(after)}.`, 'First take the months of waiting off the bank account. Then divide by the smaller loss.'],
      solution: solution(`${r.rows.map((x) => `${label(x.wait)}: ${months(x.months!)}`).join('. ')}.`, [
        step('What is still lost each month after the cut.', `${cash(v.burn)} - ${cash(less)} = ${cash(after)}`), ...r.rows.flatMap((x) => [...(x.wait ? [step(`${label(x.wait)}: what is in the bank by then.`, `${cash(have)} - ${x.wait} * ${cash(v.burn)} = ${cash(x.cash)}`)] : []), step(`${label(x.wait)}: how long that lasts.`, `${cash(x.cash)} / ${cash(after)} = ${n(x.months!)}`)]),
      ], 'The same cut buys less every month you wait. Cut early, and cut once.', `Now it buys us ${months(r.rows[0].months!)}. In ${many(waits[2], 'month')} the same cut buys only ${months(r.rows[2].months!)}, because until then we lose the full ${cash(v.burn)} a month. So I would cut now, and deep enough that I do not have to do it again. Then I would talk to customers about paying in advance, and to the investors we already have.`),
      seconds: 110,
    };
  }),

  drill('founder.runway/multiple', 'What did the growth cost?', [1, 2], (rng, level) => {
    if (level === 1) {
      const names = rng.some(['The payments company', 'The mapping company', 'The robotics company', 'The payroll company', 'The games studio', 'The language school', 'The security company', 'The travel site'], 4);
      const v = draw(rng, (r) => names.map((name) => ({ name, burned: r.pick([1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 15]), added: r.pick([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) })), (xs) => { const m = xs.map((x) => x.burned / x.added), s = [...m].sort((a, b) => a - b), best = xs[m.indexOf(s[0])]; return xs.every((x) => whole((x.burned / x.added) * 10)) && s[0] >= 0.5 && s[3] <= 5 && s[1] >= s[0] * 1.2 && xs.some((x) => x !== best && x.burned < best.burned) && xs.some((x) => x !== best && x.added > best.added) && new Set(m.map((x) => x.toFixed(4))).size === 4 && new Set(xs.map((x) => x.burned)).size === 4 && new Set(xs.map((x) => x.added)).size === 4; });
      const at = (x: (typeof v)[number]): number => burnMultiple(x).multiple!, sorted = [...v].sort((a, b) => at(a) - at(b)), best = sorted[0], least = v.reduce((a, b) => (b.burned < a.burned ? b : a)), most = v.reduce((a, b) => (b.added > a.added ? b : a)), text = (x: (typeof v)[number]): string => `${x.name}: burned ${cash(x.burned)} and added ${cash(x.added)}`;
      return {
        kind: 'choice', prompt: 'Four companies that sell subscriptions, one year. Each one burned some cash and added some recurring revenue, which is what subscribers pay per year. Which one got the most for its money?',
        options: options(text(best), `${mx(at(best))}. Each new dollar of yearly revenue cost ${dollars(at(best))}.`, sorted.slice(1).map((x): [string, string] => [text(x), `${mx(at(x))}. Each new dollar cost ${dollars(at(x))}.${x === least ? ' It burned the least, and got less for each dollar.' : ''}${x === most ? ' It added the most, and paid more for each dollar.' : ''}`])),
        hints: ['Neither the smallest loss nor the fastest growth answers this. Compare the two.', 'Divide the cash burned by the revenue added. The lowest number wins.'],
        solution: solution(`${best.name}, with a burn multiple of ${mx(at(best))}.`, sorted.map((x) => step(`**${x.name}.**`, `${cash(x.burned)} / ${cash(x.added)} = ${mx(at(x))}`)),
          'The [[burn multiple]] is the cash burned over the recurring revenue added in the same time. Lower is better.', `I would divide the cash burned by the recurring revenue it added. ${best.name} paid ${dollars(at(best))} for each new dollar of yearly revenue. The number is hard to flatter, because every cost is in it, wherever it was booked. Many investors are happy below about 1.5 and ask hard questions above 2. I would look at the growth next to it, because a company that hardly spends can have a fine number and no future.`),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => ({ start: r.step(3, 20, 1), sold: r.step(1, 12, 0.5), leaves: r.pick([0.1, 0.15, 0.2, 0.25, 0.3]), burned: r.step(2, 20, 0.5) }), (v) => { const lost = v.start * v.leaves, a = v.sold - lost, b = v.sold - lost / 2; return a >= 0.75 && whole(lost * 2, (v.burned / a) * 10, (v.burned / b) * 100) && v.burned / a >= 1.2 && v.burned / a <= 4 && v.burned / a - v.burned / b >= 0.25; }), lost = roundTo(v.start * v.leaves, 6), added = v.sold - lost, better = v.sold - lost / 2, m = burnMultiple({ burned: v.burned, added }).multiple!, then = burnMultiple({ burned: v.burned, added: better }).multiple!;
    return {
      kind: 'number', prompt: `${startup(rng)} began the year with ${cash(v.start)} of yearly recurring revenue. It sold ${cash(v.sold)} of new subscriptions, and customers who used to pay ${cash(lost)} left. In the same year it burned ${cash(v.burned)} of cash. What did each new dollar of recurring revenue cost, and what would it have cost if only half of that ${cash(lost)} had left?`,
      fields: [
        blank('added', 'Recurring revenue added in the year', added, 'usdm', { traps: [trap(v.sold, `Take off the ${cash(lost)} that left.`), trap(v.start + added, 'That is all of the recurring revenue at the end. The question is what was added.')] }),
        blank('multiple', 'Burn multiple', m, 'x', { traps: [trap(v.burned / v.sold, 'That leaves out the customers who left.'), trap(added / v.burned, 'Turn it around: the cash burned over the revenue added.')] }), blank('then', 'Burn multiple if half as much had left', then, 'x', { decimals: 2, traps: [trap(m / 2, 'Only the lost revenue is halved. What was sold stays the same.')] }),
      ],
      hints: ['What was added is what was sold, less what left.', `The burn multiple is the ${cash(v.burned)}, divided by what was added.`],
      solution: solution(`${mx(m)}. With half the losses it would have been ${mx(then)}.`, [
        step('What was added.', `${cash(v.sold)} - ${cash(lost)} = ${cash(added)}`), step('What each new dollar cost.', `${cash(v.burned)} / ${cash(added)} = ${mx(m)}`), step('What would have been added if only half of it had left.', `${cash(v.sold)} - ${cash(lost)} / 2 = ${cash(better)}`), step('What each new dollar would have cost.', `${cash(v.burned)} / ${cash(better)} = ${mx(then)}`),
      ], 'Keeping customers is often the cheapest way to grow. Each one who stays counts as much as a new one, and nobody has to win them again.', `We added ${cash(added)} of recurring revenue and burned ${cash(v.burned)}, so the burn multiple is ${mx(m)}. ${m > 2 ? 'Many investors ask hard questions above 2.' : m > 1.5 ? 'That is between the 1.5 that many investors like and the 2 where they start asking hard questions.' : 'Many investors are happy below about 1.5.'} The first thing I would work on is the ${pct(v.leaves)} of revenue that left. If only half of it had gone, the number would be ${mx(then)}, without one more sale.`),
      seconds: 90,
    };
  }),

  drill('founder.runway/growth', 'Growing out of a loss', [2, 3], (rng, level) => {
    if (level === 2) {
      const v = draw(rng, (r) => ({ sales: r.step(0.02, 0.2, 0.01), growth: r.pick([0.1, 0.2, 0.25, 0.5]), costs: r.step(0.06, 0.5, 0.01), cash: r.step(0.15, 1.2, 0.05) }), (v) => { const f = forecast({ ...v, months: 4 }); return f.rows.every((x) => whole(x.sales * 1e5)) && f.rows.every((x) => x.cash > 0.02 && x.cash >= 0.08 * v.cash) && f.rows[2].net < -0.005 && v.costs <= 3 * v.sales; }), f = forecast({ ...v, months: 4 }), rows = f.rows.slice(0, 3), d = full;
      return {
        kind: 'grid', prompt: `${startup(rng)} has ${d(v.cash)} in the bank. It sells ${d(v.sales)} this month, and sales grow by ${pct(v.growth)} every month from then on. Costs are ${d(v.costs)} a month and stay there. How do the next three months go?`,
        head: ['', 'Sales', 'In the bank at the end'],
        rows: rows.map((x, i) => ({ label: i === 0 ? 'This month' : i === 1 ? 'Next month' : 'The month after', cells: [i === 0 ? { given: x.sales * 1e6, unit: 'usd' as const, decimals: 0 } : ask(x.sales * 1e6, 'usd', { decimals: 0, traps: [i === 2 && trap(v.sales * (1 + 2 * v.growth) * 1e6, `The second ${pct(v.growth)} is on the larger number.`)] }), ask(x.cash * 1e6, 'usd', { decimals: 0, traps: [trap((x.cash - 2 * x.net) * 1e6, 'It loses money in all three months, so the bank account goes down.'), i > 0 && trap((v.cash + (i + 1) * rows[0].net) * 1e6, 'The loss gets smaller as sales grow.')] })] })),
        hints: ['Each month: sales less costs is what it loses, and that comes out of the bank.', `This month it loses ${d(-rows[0].net)}.`],
        solution: solution(`${d(rows[2].cash)} is left after three months, and the loss is down from ${d(-rows[0].net)} to ${d(-rows[2].net)} a month.`, rows.flatMap((x, i) => [...(i ? [step(`Sales ${i === 1 ? 'next month' : 'the month after'}.`, `${d(rows[i - 1].sales)} * (1 + ${pct(v.growth)}) = ${d(x.sales)}`)] : []), step(`${i === 0 ? 'This month' : i === 1 ? 'Next month' : 'The month after'}: the bank account, plus sales, less costs.`, `${d(i ? rows[i - 1].cash : v.cash)} + ${d(x.sales)} - ${d(v.costs)} = ${d(x.cash)}`)]),
          'When sales grow and costs stay the same, the loss gets smaller every month. So the money lasts longer than cash over this month’s loss.', `We lose ${d(-rows[0].net)} this month, ${d(-rows[1].net)} next month and ${d(-rows[2].net)} the month after, so ${d(rows[2].cash)} is left. If I divide the bank account by this month’s loss, I get a number that is too low. And if the growth stops, it is suddenly right. So I would look at both.`),
        seconds: 110,
      };
    }
    const enough = rng.chance(0.6), v = draw(rng, (r) => ({ sales: r.pick([0.04, 0.05, 0.06, 0.08, 0.1, 0.12, 0.15, 0.2]), growth: r.pick([0.05, 0.06, 0.08, 0.1, 0.12, 0.15, 0.2]), costs: r.pick([0.08, 0.1, 0.12, 0.15, 0.18, 0.2, 0.24, 0.25, 0.3, 0.4]), cash: r.step(0.1, 2.5, 0.05) }), (v) => { if (v.costs <= 1.3 * v.sales || v.costs > 3.2 * v.sales) return false; const f = forecast(v); if (f.profitIn === null || f.profitIn < 5 || f.profitIn > 16) return false; const last = v.sales * (1 + v.growth) ** (f.profitIn - 2), spare = v.cash - f.needs; return last < 0.985 * v.costs && last * (1 + v.growth) > 1.015 * v.costs && spare > 0 === enough && Math.abs(spare) >= 0.06 * f.needs && Math.abs(spare) <= 0.4 * f.needs && Math.abs(((f.needs * 1e6) % 1) - 0.5) > 0.02; });
    const f = forecast(v), bad = f.profitIn! - 1, sold = sum(f.rows.slice(0, bad).map((x) => x.sales)), spare = v.cash - f.needs, d = full, grown = `1.${plain(v.growth * 100, 0).padStart(2, '0').replace(/0$/, '')}`, half = forecast({ ...v, costs: roundTo(v.costs * 0.9, 6) });
    return {
      kind: 'number', prompt: `${startup(rng)} sells ${d(v.sales)} in month 1, and sales grow by ${pct(v.growth)} every month after that. Costs are ${d(v.costs)} a month and stay there. It has ${d(v.cash)} in the bank and cannot raise more. Does it get to a profit before the money is gone? You may need a calculator.`,
      fields: [
        blank('month', 'The first month without a loss', f.profitIn!, 'int', { within: { abs: 0.01 }, traps: [trap(bad, 'In that month sales are still below costs.'), trap(Math.ceil((v.costs / v.sales - 1) / v.growth) + 1, 'The growth is on a larger number every month, so it goes faster than that.')] }),
        blank('needs', 'Cash it needs until then', f.needs * 1e6, 'usd', { decimals: 0, within: { rel: 0.01 }, traps: [trap(bad * (v.costs - v.sales) * 1e6, 'The loss gets smaller every month.')] }), blank('spare', 'Left over, with a minus if it is not enough', spare * 1e6, 'usd', { decimals: 0, within: { abs: f.needs * 1e4 }, traps: [trap(-spare * 1e6, 'Take what it needs off what it has.')] }),
      ],
      hints: [`Sales have to grow from ${d(v.sales)} to ${d(v.costs)}. Multiply by ${grown} until you are there, and count the months.`, 'Then add up the loss of every month before that. It is quicker to add up the sales and take them off the costs.'],
      solution: solution(enough ? `Yes. It makes money from month ${f.profitIn} on, and has ${d(roundTo(spare, 6))} to spare.` : `No. It would make money from month ${f.profitIn} on, and it is ${d(roundTo(-spare, 6))} short.`, [
        step(`Month ${bad}: sales are still below costs.`, `${d(v.sales)} * ${grown}^${bad - 1} = ${d(f.rows[bad - 1].sales)}`), step(`Month ${f.profitIn}: they are above.`, `${d(v.sales)} * ${grown}^${bad} = ${d(f.rows[bad].sales)}`), step(`All sales of the first ${bad} months.`, `${d(v.sales)} * (${grown}^${bad} - 1) / ${pct(v.growth)} = ${d(sold)}`), step('The costs of the same months.', `${bad} * ${d(v.costs)} = ${d(bad * v.costs)}`), step('What it loses until then.', `${d(bad * v.costs)} - ${d(sold)} = ${d(f.needs)}`), step('What is left over.', `${d(v.cash)} - ${d(f.needs)} = ${d(roundTo(v.cash, 6) - roundTo(f.needs, 6))}`),
      ], 'Growth can carry a company out of its losses. Add up the losses on the way and compare them with the bank account.', `Sales have to go from ${d(v.sales)} to ${d(v.costs)}, and at ${pct(v.growth)} a month that happens in month ${f.profitIn}. The losses until then come to about ${d(roundTo(f.needs, 3))}, and we have ${d(v.cash)}. ${enough ? 'So we make it, if the growth holds, and I would not count on that.' : 'So we do not make it on this plan.'} If I cut costs by a tenth now, we need only about ${d(roundTo(half.needs, 3))}, because the cut counts every month and brings the turning point closer.`),
      seconds: 200,
    };
  }),

  drill('founder.runway/helps', 'Once, or every month?', [1, 2], (rng, level) => {
    const cards = deal(rng, HELPS, level === 1 ? { every: 3, once: 3 } : { every: 3, once: 2, none: 2 });
    return {
      kind: 'sort', prompt: `${startup(rng)} is running out of money, and the founders make a list. ${level === 1 ? 'Which of these make the bank account better every month from now on, and which bring in money only once?' : 'Which of these help the bank account every month from now on, which help it only once, and which bring in no cash today?'}`,
      bins: [{ id: 'every', label: 'Every month' }, { id: 'once', label: 'Only once' }, ...(level === 2 ? [{ id: 'none', label: 'No cash' }] : [])], cards,
      hints: ['Picture the bank statement of next month, and of the month after that.', 'Something that helps every month either lowers a cost that keeps coming back, or adds sales that do.'],
      solution: solution('Money that comes in once buys time. Only lower costs, or sales that come back every month, change what you lose each month.', cardSteps(cards), 'Money that comes once moves the end back by a few months. What helps every month can take the end away.', 'I sort the list in two. Money that comes in once buys us time, and it leaves the problem as it is. Lower costs and customers who pay every month change the problem itself. When there are only a few months left, I do both. I start with what I can decide on my own, and that is the costs.'),
      seconds: level === 1 ? 45 : 60,
    };
  }),
];
