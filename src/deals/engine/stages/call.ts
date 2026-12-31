/** Stage one: an owner calls, the statements arrive, and the bank decides what the company really earns. */
import { list } from '~/core/fmt';
import { last, roundTo, sum } from '~/core/num';
import { aboutOf, ownerOf } from '~/finance/company';
import type { Block } from '~/core/exercise';
import type { Year } from '~/finance/types';
import { $, fact, facts, field, solution, step as work, trap, x as times } from '~/drills/kit';
import { overOf, underOf } from '../market';
import { effect, after, line, owner, wordsFor, type Extra, type State, type Step } from '../model';

/** One year as a small company prints it, rounded so that the page adds up. */
export function statement(y: Year): { label: string; revenue: number; goods: number; overhead: number; ebitda: number; da: number; interest: number; other: number; tax: number; net: number } {
  const r = (x: number): number => roundTo(x, 1), { is } = y, revenue = r(is.revenue), goods = r(is.cogs), ebitda = r(is.ebitda), da = r(is.depreciation + is.amortization), interest = r(is.interestExpense), other = r(is.writeDowns - is.interestIncome - is.otherIncome), tax = r(is.taxCurrent + is.taxDeferred);
  return { label: y.label, revenue, goods, overhead: r(revenue - goods - ebitda), ebitda, da, interest, other, tax, net: r(ebitda - da - interest - other - tax) };
}
const page = (s: State): Block => {
  const years = s.base.company.history.slice(-3).map(statement), row = (label: string, f: (y: (typeof years)[number]) => number): (string | number)[] => [label, ...years.map(f)], other = years.some((y) => y.other !== 0);
  return {
    type: 'table', head: ['$ in millions', ...years.map((y) => y.label)], decimals: 1,
    rows: [row('Revenue', (y) => y.revenue), row('Cost of goods sold', (y) => -y.goods), row('Overhead', (y) => -y.overhead), row('Depreciation and amortization', (y) => -y.da), row('Interest', (y) => -y.interest), ...(other ? [row('Other', (y) => -y.other)] : []), row('Taxes', (y) => -y.tax), row('Net income', (y) => y.net)],
    totals: [other ? 7 : 6],
  };
};
const listPage = (xs: readonly Extra[], books: number): Block => ({ type: 'table', head: ['$ in millions', 'Amount'], decimals: 1, rows: [['EBITDA in the books', books], ...xs.map((x) => [x.what, x.amount]), ['EBITDA the owner has in mind', roundTo(books + sum(xs.map((x) => x.amount)), 1)]], totals: [xs.length + 1] });

export const named = (xs: readonly Extra[]): string => list(xs.map((x) => x.short ?? x.what.replace(/^./, (c) => c.toLowerCase())));
const split = (s: State, picks: readonly string[] = []): { inn: Extra[]; out: Extra[] } => ({ inn: s.base.extras.filter((x) => picks.includes(x.id)), out: s.base.extras.filter((x) => !picks.includes(x.id)) });

export const call: Step[] = [
  {
    id: 'call.owner', stage: 'call', title: 'An owner calls',
    lines: (s) => wordsFor(s, 'call.owner', () => [
      line('hollis', `${s.spec.client.name} called me this morning. ${s.base.company.what} I would like you on this one from the first day.`, 'room'),
      owner(s, `I will tell you why I am calling. ${ownerOf(s.base.company).why}`, 'phone'),
      owner(s, s.spec.client.wants, 'phone'),
      line('renata', 'Good. Send us three years of statements and anything you think is not in them. We will be back inside two weeks.', 'phone'),
    ]),
    papers: (s) => [{ id: 'profile', kind: 'page', title: `${s.base.company.name} on one page`, blocks: [
      { type: 'text', text: aboutOf(s.base.company) },
      facts([fact('Revenue', roundTo(last(s.base.company.history).is.revenue, 1), 'usdm'), fact('EBITDA in the books', s.base.books, 'usdm'), fact('Debt', s.base.debt, 'usdm'), fact('Cash', s.base.cash, 'usdm'), fact('People', s.base.company.employees, 'int'), fact('Founded', String(s.base.company.founded))]),
    ] }],
    ask: () => ({ kind: 'read', button: 'Ask for the statements' }),
    then: (s) => after(s, 'call.owner:after', () => []),
  },
  {
    id: 'call.books', stage: 'call', title: 'The statements arrive',
    arrive: (s) => { s.day += 6; },
    lines: (s) => wordsFor(s, 'call.books', () => [
      line('theo', 'The statements stop at net income, and EBITDA is nowhere on them, because the accounting rules do not have a line for it. Buyers want to see it. You have to walk back up.'),
      line('dana', 'And there is a list with them. Owners always have a list.'),
    ]),
    papers: (s) => [{ id: 'statements', kind: 'page', title: 'Income statements, three years', blocks: [page(s)] }, { id: 'list', kind: 'note', title: `${s.spec.client.short}’s list`, blocks: [listPage(s.base.extras, s.base.books)] }],
    ask: (s) => {
      const y = statement(last(s.base.company.history)), added = roundTo(sum(s.base.extras.map((x) => x.amount)), 1), all = roundTo(y.ebitda + added, 1);
      const parts = [['Net income', y.net], ['Taxes', y.tax], ['Interest', y.interest], ...(y.other ? [['Other', y.other]] : []), ['Depreciation and amortization', y.da]] as [string, number][];
      return {
        kind: 'task', skills: ['acct.qoe', 'acct.is'], level: 1,
        task: {
          kind: 'number', prompt: `Start from net income in ${y.label} and work back up to EBITDA. Then add everything on ${s.spec.client.short}’s list, to see the number that ${s.spec.client.short} has in mind.`,
          show: [facts(parts.map(([label, v]) => fact(label, v, 'usdm')), `${s.base.company.name}, ${y.label}`), facts(s.base.extras.map((x) => fact(x.what, x.amount, 'usdm')), 'On the list')],
          fields: [
            field('ebitda', 'EBITDA in the books', y.ebitda, 'usdm', { traps: [trap(roundTo(y.ebitda - y.da, 1), 'That is EBIT. Depreciation and amortization still have to go back.'), trap(roundTo(y.ebitda - y.tax, 1), 'The taxes are missing. EBITDA is measured before them.'), trap(roundTo(y.ebitda - y.interest, 1), 'The interest is missing. EBITDA is measured before what lenders get.'), ...(y.other ? [trap(roundTo(y.ebitda - y.other, 1), 'The line called Other is missing. It sits below EBITDA, like taxes and interest, so it has to be undone as well.')] : [])] }),
            field('all', 'With the whole list', all, 'usdm', { traps: [trap(roundTo(y.ebitda - added, 1), 'Those costs are already inside EBITDA. Adding them back makes it larger.'), trap(added, 'That is the list alone. It goes on top of the EBITDA in the books.')] }),
          ],
          hints: ['Net income is what is left after taxes, interest, depreciation and amortization. Put each of them back.', 'The list is money that was spent. Taking those costs out again raises EBITDA.'],
          solution: solution(`EBITDA was ${$(y.ebitda)}, and ${$(all)} with the whole list.`, [
            work('Put back everything between EBITDA and net income.', `${parts.map(([, v]) => $(v)).join(' + ').replace(/\+ -/g, '- ')} = ${$(y.ebitda)}`),
            work('Every line on the list is a cost the owner says will not come back, so it is added.', `${$(y.ebitda)} + ${$(added)} = ${$(all)}`),
          ], 'EBITDA is net income with taxes, interest, depreciation and amortization put back.', 'I start at net income and add back taxes, interest, depreciation and amortization. Then I look at one-time costs, line by line, and ask whether the next owner will have them too.'),
        },
      };
    },
    then: (s) => after(s, 'call.books:after', () => []),
  },
  {
    id: 'call.addbacks', stage: 'call', title: 'What goes on the first page',
    arrive: (s) => { s.day += 3; },
    lines: (s) => wordsFor(s, 'call.addbacks', () => [
      line('dana', `Buyers pay for EBITDA by the turn. At ${times(s.base.multiple)}, a line of ${$(0.1)} is ${$(roundTo(0.1 * s.base.multiple, 1))} of price. That is why the lists are long.`),
      line('renata', 'You will have to defend each of these to an accountant who is paid to say no. Which ones go in?'),
    ]),
    papers: (s) => [{ id: 'list', kind: 'note', title: `${s.spec.client.short}’s list`, blocks: [listPage(s.base.extras, s.base.books)] }],
    ask: (s) => ({ kind: 'choose', prompt: `Which lines go into the EBITDA on the first page of the book? The books say ${$(s.base.books)}.`, min: 0, max: s.base.extras.length, options: s.base.extras.map((x) => ({ id: x.id, label: x.what, note: x.proof, facts: [{ label: 'Adds to EBITDA', value: $(x.amount) }] })) }),
    choice: (s) => ({ ids: s.base.extras.map((x) => x.id), min: 0, max: s.base.extras.length }),
    tries: (s) => Array.from({ length: 2 ** s.base.extras.length }, (_, k) => ({ scene: 'call.addbacks', picks: s.base.extras.filter((_, i) => (k >> i) & 1).map((x) => x.id) })),
    usual: (s) => ({ scene: 'call.addbacks', picks: s.base.extras.filter((x) => x.accepted > x.amount / 2).map((x) => x.id) }),
    then: (s, m) => {
      s.kept = s.base.extras.filter((x) => m.picks!.includes(x.id)).map((x) => x.id);
      s.shown = roundTo(s.base.books + sum(s.base.extras.filter((x) => s.kept.includes(x.id)).map((x) => x.amount)), 1);
      const out = s.base.extras.length - s.kept.length;
      if (out) effect(s, 'trust', -1.5 * out, () => `${s.spec.client.short} had counted on ${out === 1 ? 'the line' : 'the lines'} you left out.`);
      after(s, 'call.addbacks:after', () => [line('dana', `Then the book says ${$(s.shown)}. I will put your initials next to it.`)]);
    },
    did: (s, m) => { const { inn, out } = split(s, m.picks); return !inn.length ? 'You left out the whole list.' : !out.length ? 'You put in the whole list.' : `You put in ${named(inn)}, and left out ${named(out)}.`; },
    instead: (s, m) => { const { inn, out } = split(s, m.picks); return !inn.length ? 'Leave out the whole list.' : !out.length ? 'Put in the whole list.' : `Put in ${named(inn)}, and leave out ${named(out)}.`; },
    because: ({ at, mine, theirs, money }) => {
      const over = at.base.extras.filter((x) => mine.kept.includes(x.id) && x.amount > x.accepted + 0.05), under = at.base.extras.filter((x) => !mine.kept.includes(x.id) && x.accepted > 0.05), m = times(at.base.multiple);
      if (money <= 0.05) return overOf(mine) < 0.05 ? `Everything you put in stood. The buyers’ accountants went down the list and took nothing off, so nobody started to wonder.${underOf(mine) < 0.05 ? '' : ` ${$(underOf(mine))} of what you left out was fair too, and asking for the whole line would have cost at least as much as it brought.`}` : money < -0.05 && over.length ? `The buyers’ accountants took ${$(overOf(mine))} out of ${named(over)}. ${over.every((e) => e.accepted > 0) ? 'They left the rest of it in, and that was worth more than the questions it raised. On a real desk you would put in only the part you can prove.' : 'It raised questions, and leaving something fair out would have cost more.'}` : 'It made no difference to the owner in the end.';
      const said = [
        ...(under.length ? [`You left out ${named(under)}. ${under.every((x) => x.accepted > x.amount - 0.05) ? 'That was real' : 'Part of that was real'}, and nobody pays for a line they have never seen: ${$(underOf(mine))} a year at ${m} is ${$(roundTo(underOf(mine) * at.base.multiple, 1))} of price.`] : []),
        ...(over.length ? [`The buyers’ accountants took ${$(overOf(mine))} out, for ${named(over)}, as they were bound to. Then they wondered what else was in there, and every offer came in lower for it.`] : []),
      ];
      return `This cost the owner about ${$(money)}. ${said.join(' ') || `With the other list the deal went to ${theirs.chosen?.name ?? 'nobody'}.`}`;
    },
  },
];
