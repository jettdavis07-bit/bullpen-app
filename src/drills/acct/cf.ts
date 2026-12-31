/** The cash flow statement: which section, how to build one, and why profit and cash part ways. */
import { $, companyName, drill, fact, facts, n, options, pct, solution, step, sum, trap, x, type Drill, type Rng, type Step } from '~/drills/kit';
import { ask, blank, deal, draw, maker, whole, type Card } from './_kit';
import { statement, tiedYear, type Happened, type TiedYear } from './_year';

const m = (low = 4, high = 40, by = 2) => (r: Rng): string => $(r.step(low, high, by));

/** Easy ones first in each group; the later ones are the ones people argue about. */
const SECTIONS: Card[] = [
  [(r) => `Collects ${m()(r)} from customers`, 'cfo', 'Cash from selling things is what operating means.'],
  [(r) => `Pays suppliers ${m()(r)}`, 'cfo', 'Paying for the goods it sells is part of running the business.'],
  [(r) => `Pays its staff ${m()(r)}`, 'cfo', 'Wages are a cost of running the business.'],
  [(r) => `Pays ${m()(r)} of income tax`, 'cfo', 'All income tax goes under operating.'],
  [(r) => `Pays ${m()(r)} of rent on its offices`, 'cfo', 'Rent on an operating lease is a cost of running the business.'],
  [(r) => `Buys equipment for ${m()(r)}`, 'cfi', 'Capital spending: cash put into something that will last for years.'],
  [(r) => `Sells an old factory for ${m()(r)}`, 'cfi', 'Selling long-lived assets is under investing, like buying them.'],
  [(r) => `Buys a competitor for ${m(20, 200, 10)(r)} in cash`, 'cfi', 'An acquisition is an investment.'],
  [(r) => `Borrows ${m()(r)} from a bank`, 'cff', 'Money from lenders is under financing.'],
  [(r) => `Pays back ${m()(r)} of a loan`, 'cff', 'Giving lenders their money back is under financing. The interest is not.'],
  [(r) => `Sells new shares for ${m()(r)}`, 'cff', 'Money from owners is under financing.'],
  [(r) => `Pays shareholders a dividend of ${m()(r)}`, 'cff', 'Money to owners is under financing.'],
  [(r) => `Buys back ${m()(r)} of its own shares`, 'cff', 'Money to owners is under financing.'],
  [(r) => `Pays ${m()(r)} of interest on its bonds`, 'cfo', 'US rules put interest under operating, because it comes off net income. Only the principal is under financing.'],
  [(r) => `Receives ${m(1, 9, 1)(r)} of dividends on shares it owns`, 'cfo', 'US rules put dividends received under operating. Dividends it pays are under financing.'],
  [(r) => `Pays ${m(2, 12, 1)(r)} to settle a lawsuit with a customer`, 'cfo', 'It comes from running the business, so it is operating even if it never happens again.'],
  [(r) => `Pays programmers ${m()(r)} to build software it will use for years, and capitalizes it`, 'cfi', 'Once a cost is capitalized, it counts as buying an asset.'],
  [(r) => `Lends ${m()(r)} to a supplier`, 'cfi', 'Making a loan is an investment. Taking one is financing.'],
  [(r) => `Buys ${m()(r)} of another company’s bonds to hold`, 'cfi', 'It is putting money to work outside the business, so it is an investment.'],
  [(r) => `Pays ${m()(r)} off a finance lease, not counting the interest`, 'cff', 'A finance lease is treated like a loan, so the principal is under financing.'],
  [(r) => `Pays its bankers ${m(1, 6, 1)(r)} to arrange a loan`, 'cff', 'The cost of raising debt goes with the debt.'],
  [(r) => `Receives ${m(2, 12, 1)(r)} from staff who exercise stock options`, 'cff', 'It is selling new shares, to its own staff.'],
];
const NO_CASH: Card[] = [
  [(r) => `Buys a ${m(10, 60, 5)(r)} building, paid for with a loan from the seller`, 'off', 'The company never held the cash. The notes describe it.'],
  [(r) => `Gives lenders shares in place of ${m(20, 90, 10)(r)} of bonds`, 'off', 'One claim became another, and no cash moved.'],
  [(r) => `Buys a rival worth ${m(50, 400, 25)(r)} and pays in shares`, 'off', 'Nothing was paid in cash. The notes describe it.'],
  ['Splits its shares two for one', 'off', 'Twice as many shares, each worth half as much. No cash moved.'],
  [(r) => `Declares a dividend of ${m()(r)}, to be paid next year`, 'off', 'It will be under financing next year, when it is paid.'],
  ['Signs a ten-year lease on a warehouse', 'off', 'An asset and a liability appear when the lease starts, and no cash moves until the rent is paid.'],
  [(r) => `Moves ${m()(r)} from its bank account into two-month Treasury bills`, 'off', 'Treasury bills that short count as cash, so the total has not changed.'],
];

interface Item { label: string; say: string; amount: number; why: string }
const WHY_WC = {
  'Accounts receivable': ['Customers owe more, so part of its sales has not come in as cash.', 'Customers paid off old bills, so more cash came in than it charged them.'],
  Inventory: ['It paid for goods it has not sold yet.', 'It sold goods that it had paid for earlier.'],
  'Accounts payable': ['It has taken in goods that it has not paid for yet.', 'It paid off more bills than it took on.'],
  'Deferred revenue': ['Customers paid for things it has not delivered yet.', 'It delivered things that were paid for earlier, so that part of revenue brought in no cash.'],
};
/** What stands between net income and cash from operations. Amounts are what gets added. */
function adjustments(rng: Rng, level: 1 | 2 | 3): Item[] {
  const v = (low: number, high: number) => rng.int(low, high), wc = (label: keyof typeof WHY_WC): Item => {
    const up = rng.chance(0.65), size = v(3, 18), asset = label === 'Accounts receivable' || label === 'Inventory';
    return { label: `${label} ${up ? 'rose' : 'fell'} by`, say: label.toLowerCase(), amount: (asset ? -1 : 1) * (up ? 1 : -1) * size, why: `${label} ${up ? 'rose' : 'fell'}. ${WHY_WC[label][up ? 0 : 1]}` };
  };
  const base = [{ label: 'Depreciation and amortization', say: 'D&A', amount: v(10, 50), why: 'D&A lowered net income and used no cash, so it goes back.' }];
  const near = rng.some([wc('Accounts receivable'), wc('Inventory'), wc('Accounts payable')], level === 1 ? 2 : 3);
  if (level === 1) return [...base, ...near];
  const odd: Item[] = rng.some<Item>([
    { label: 'Stock-based pay', say: 'stock pay', amount: v(3, 15), why: 'Stock pay lowered net income and used no cash, so it goes back.' },
    { label: 'Gain on selling a warehouse', say: 'the gain', amount: -v(3, 15), why: 'The gain lifted net income. All the cash from the sale is under investing, so the gain comes out here.' },
    { label: 'Loss on selling old trucks', say: 'the loss', amount: v(2, 10), why: 'The loss lowered net income. The cash from the sale is under investing, so the loss goes back.' },
    { label: 'Goodwill written down', say: 'the write-down', amount: v(10, 40), why: 'The write-down lowered net income and used no cash, so it goes back.' },
    { label: 'Part of the tax charge put off until later years', say: 'deferred tax', amount: v(2, 9), why: 'This part of the tax was charged to profit and has not been paid, so it goes back.' },
    wc('Deferred revenue'),
  ], 2);
  return [...base, ...near, ...odd];
}
const listItem = (i: Item) => fact(i.label, Math.abs(i.amount), 'usdm', 0);
const signed = (xs: number[]): string => xs.map((v, i) => (i === 0 ? $(v) : `${v < 0 ? '-' : '+'} ${$(Math.abs(v))}`)).join(' ');

// ------------------------------------------------------------------------------------------------ why profit and cash part ways

/** A reason cash did not follow profit, read off two balance sheets. `amount` is what it did to cash. */
interface Reason { id: string; amount: (h: Happened) => number; up: string; down: string; how: (h: Happened, t: TiedYear) => string }
const REASONS: Reason[] = [
  { id: 'receivables', amount: (h) => -h.receivables, up: 'Customers paid off old bills', down: 'Customers have not paid for part of what they bought', how: (h, t) => `Receivables went from ${$(t.before.receivables)} to ${$(t.year.bs.receivables)}.` },
  { id: 'inventory', amount: (h) => -h.inventory, up: 'It ran down its inventory', down: 'It built up inventory', how: (h, t) => `Inventory went from ${$(t.before.inventory)} to ${$(t.year.bs.inventory)}.` },
  { id: 'payables', amount: (h) => h.payables, up: 'It is paying suppliers later', down: 'It paid suppliers off faster', how: (h, t) => `Payables went from ${$(t.before.payables)} to ${$(t.year.bs.payables)}.` },
  { id: 'capex', amount: (h) => h.depreciation - h.capex, up: 'It bought less equipment than it wore out', down: 'It bought more equipment than it wore out', how: (h, t) => `PP&E went from ${$(t.before.ppe)} to ${$(t.year.bs.ppe)} after ${$(h.depreciation)} of depreciation, so it bought ${$(h.capex)}. That is ${$(Math.abs(h.capex - h.depreciation))} ${h.capex > h.depreciation ? 'more' : 'less'} than the depreciation it gets back.` },
  { id: 'debt', amount: (h) => h.borrowed - h.repaid, up: 'It borrowed', down: 'It paid down debt', how: (h, t) => `Debt went from ${$(t.before.debt)} to ${$(t.year.bs.debt)}.` },
  { id: 'dividends', amount: (h) => -h.dividends, up: '', down: 'It paid dividends', how: (h, t) => `Retained earnings went from ${$(t.before.retained)} to ${$(t.year.bs.retained)}. It earned ${$(t.year.is.netIncome)}, so it paid out ${$(h.dividends)}.` },
];
const BIG: { id: string; with: (r: Rng) => Partial<Happened> }[] = [
  { id: 'receivables', with: (r) => ({ receivables: r.int(48, 90) }) }, { id: 'inventory', with: (r) => ({ inventory: r.int(48, 90) }) }, { id: 'capex', with: (r) => ({ capex: r.int(105, 150) }) },
  { id: 'debt', with: (r) => ({ repaid: r.int(55, 95) }) }, { id: 'dividends', with: (r) => ({ dividends: r.int(50, 80) }) }, { id: 'debt', with: (r) => ({ borrowed: r.int(60, 110), repaid: 0 }) }, { id: 'payables', with: (r) => ({ payables: r.int(45, 70) }) },
];

export const drills: Drill[] = [
  drill('acct.cf/section', 'Operating, investing or financing?', [1, 2, 3], (rng, level) => {
    const pool = level === 1 ? SECTIONS.slice(0, 13) : level === 2 ? SECTIONS.slice(3) : [...SECTIONS.slice(13), ...NO_CASH], cards = deal(rng, pool, level === 1 ? { cfo: 2, cfi: 2, cff: 2 } : level === 2 ? { cfo: 3, cfi: 2, cff: 3 } : { cfo: 2, cfi: 2, cff: 2, off: 2 });
    return {
      kind: 'sort', prompt: `${rng.pick(['Where does each of these go on the cash flow statement?', 'A trainee has a list of what a company did this year. Which section of the cash flow statement does each one go in?', 'Sort these into the sections of a cash flow statement.'])}${level === 1 ? '' : ' Use US rules.'}${level === 3 ? ' Some do not belong on it.' : ''}`,
      bins: [{ id: 'cfo', label: 'Operating' }, { id: 'cfi', label: 'Investing' }, { id: 'cff', label: 'Financing' }, ...(level === 3 ? [{ id: 'off', label: 'Not on it' }] : [])], cards,
      hints: ['Who is on the other side of the payment: customers, suppliers and staff, or somebody selling an asset, or lenders and owners?', level === 3 ? 'If no cash moved, it is not on the statement at all.' : level === 2 ? 'Interest is the one that surprises people. Ask whether it comes off net income.' : 'Lenders and owners are financing. Things that last for years are investing. Customers, suppliers, staff and tax are operating.'],
      solution: solution('Running the business is operating. Buying and selling long-lived assets is investing. Lenders and owners are financing.', cards.map((c) => step(`**${c.text}.** ${c.why}`)), level === 3 ? 'No cash, no entry. The notes to the statements describe the big ones.' : level === 2 ? 'Under US rules interest is operating and principal is financing.' : 'Ask who is on the other side of the payment.', 'Operating is cash from running the business, which under US rules includes interest and tax. Investing is buying and selling long-lived assets and other companies. Financing is money to and from lenders and shareholders.'),
      seconds: level === 1 ? 50 : 75,
    };
  }),

  drill('acct.cf/signs', 'Plus or minus?', [1, 2], (rng, level) => {
    const name = companyName(rng), kinds: [name: string, plus: boolean][] = [['Receivables', false], ['Inventory', false], ['Payables', true], ['Prepaid expenses', false], ['Accrued expenses', true], ['Deferred revenue', true]], most = level === 1 ? kinds : [...kinds, ['Taxes payable', true] as [string, boolean]];
    const items = rng.shuffle([...most.slice(0, 3), ...rng.some(most.slice(3), 3)]).map(([what, plus]) => {
      const up = rng.chance(0.55), size = rng.int(2, 24), from = rng.int(size + 10, size + 70), answer = (plus ? 1 : -1) * (up ? size : -size);
      return { ask: level === 1 ? `${what} ${up ? 'rise' : 'fall'} by $${size}m` : `${what} go from $${from}m to $${up ? from + size : from - size}m`, answer, unit: 'usdm' as const };
    });
    const asks = items.map((i) => (level === 2 ? { ...i, ask: i.ask.replace(/^(Inventory|Deferred revenue) go /, '$1 goes ') } : { ...i, ask: i.ask.replace(/^(Inventory|Deferred revenue) (rise|fall) /, '$1 $2s ') }));
    return {
      kind: 'rapid', prompt: rng.pick([`What does each of these do to cash from operations at ${name}? In millions, with a minus if cash goes down.`, `You are filling in the working capital lines for ${name}. What goes on the cash flow statement for each? In millions, with a minus if cash goes down.`]),
      items: asks,
      hints: ['An asset that grows has taken cash in. A liability that grows is cash the company has not paid out.', 'Receivables, inventory and prepaid expenses are assets. The rest are owed to somebody.'],
      solution: solution(`${asks.map((i) => $(i.answer)).join(', ')}.`, asks.map((i) => step(`**${i.ask}.** ${i.answer < 0 ? 'Cash goes down' : 'Cash goes up'} by ${$(Math.abs(i.answer))}.`)), 'Working capital assets up, cash down. Working capital liabilities up, cash up.', 'If an asset like receivables or inventory goes up, cash went into it, so it is a minus. If a liability like payables goes up, the company is holding cash it owes, so it is a plus.'),
      seconds: level === 1 ? 45 : 60,
    };
  }),

  drill('acct.cf/cfo', 'From net income to cash from operations', [1, 2, 3], (rng, level) => {
    const name = companyName(rng), items = draw(rng, (r) => adjustments(r, level), (xs) => new Set(xs.map((i) => Math.abs(i.amount))).size === xs.length && xs.some((i) => i.amount < 0)), all = sum(items.map((i) => i.amount)), net = rng.step(Math.max(20, 25 - all), 160, 1), cfo = net + all;
    const working = items.filter((i) => /(rose|fell) by$/.test(i.label));
    if (level === 3) {
      const gone = rng.pick(working), size = Math.abs(gone.amount), what = gone.label.replace(/ (rose|fell) by$/, ''), rose = / rose by$/.test(gone.label), others = items.filter((i) => i !== gone), before = net + sum(others.map((i) => i.amount));
      return {
        kind: 'number', prompt: rng.pick([`Cash from operations at ${name} was ${$(cfo)}. One line of the working is missing: what happened to ${what.toLowerCase()}. Work out the change, with a minus if ${what === 'Inventory' || what === 'Deferred revenue' ? 'it' : 'they'} fell.`, `You know the start and the end of the operating section at ${name}. By how much did ${what.toLowerCase()} change on the balance sheet? Use a minus if ${what === 'Inventory' || what === 'Deferred revenue' ? 'it' : 'they'} fell.`]),
        show: [facts([fact('Net income', net, 'usdm', 0), ...rng.shuffle(others).map(listItem), fact('Cash from operations', cfo, 'usdm', 0)])],
        fields: [blank('change', `Change in ${what.toLowerCase()}`, rose ? size : -size, 'usdm', { decimals: 0, traps: [trap(rose ? -size : size, `The size is right. ${gone.amount < 0 ? 'Cash went down' : 'Cash went up'}, so ${what.toLowerCase()} must have ${rose ? 'risen' : 'fallen'}.`), trap(cfo - net, 'That is the whole difference between net income and cash. The lines you were given explain part of it.')] })],
        hints: ['Take net income through the lines you know. How far are you from cash from operations?', `Before the missing line you are at ${$(before)}.`],
        solution: solution(`${what} ${rose ? 'rose' : 'fell'} by ${$(size)}.`, [
          ...others.map((i) => step(i.why)), step('Put the lines you know through.', `${signed([net, ...others.map((i) => i.amount)])} = ${$(before)}`), step(`Cash from operations is ${$(cfo)}, so the missing line is the gap.`, `${$(cfo)} - ${$(before)} = ${$(gone.amount)}`), step(gone.why),
        ], 'Cash from operations is a sum. With every line but one, the last one is what is left.', `Without that line I get ${n(before)}, and the statement says ${n(cfo)}. The ${gone.amount < 0 ? 'missing' : 'extra'} ${n(size)} means ${what.toLowerCase()} ${rose ? 'rose' : 'fell'} by ${n(size)}.`),
        seconds: 100,
      };
    }
    const noise = level === 2 ? rng.some([fact('Spent on new equipment', rng.step(20, 70, 1), 'usdm', 0), fact('Dividend paid', rng.step(5, 25, 1), 'usdm', 0), fact('Loan paid back', rng.step(10, 40, 5), 'usdm', 0)], 1) : [], wrongOne = (i: Item) => trap(cfo - 2 * i.amount, `You ${i.amount < 0 ? 'added' : 'took off'} ${i.say}. ${i.why}`);
    return {
      kind: 'number', prompt: rng.pick([`${name} earned ${$(net)}. What was its cash from operations?`, `Net income at ${name} was ${$(net)}. How much cash did the business bring in from its operations?`, `“They earned ${$(net)}. How much of that is cash?” Work out cash from operations for ${name}.`]),
      show: [facts(level === 1 ? items.map(listItem) : rng.shuffle([...items.map(listItem), ...noise]))],
      fields: [blank('cfo', 'Cash from operations', cfo, 'usdm', { decimals: 0, traps: [
        ...items.map(wrongOne), ...noise.map((f) => trap(cfo - (f.value as number), `You took off the ${$(f.value as number)} ${f.label.startsWith('Spent') ? 'of equipment. It is under investing.' : f.label.startsWith('Div') ? 'dividend. It is under financing.' : 'loan repayment. It is under financing.'}`)),
        trap(net - all, 'Every adjustment went the wrong way.'), trap(net + sum(items.filter((i) => !working.includes(i)).map((i) => i.amount)), 'You left out working capital.'),
      ] })],
      hints: ['Put back what lowered profit without using cash. Then ask what working capital did.', 'If an asset such as receivables or inventory grew, cash went into it. If payables grew, the company is holding on to cash.'],
      solution: solution(`Cash from operations is ${$(cfo)}.`, [...items.map((i) => step(i.why)), step('Put it together.', `${signed([net, ...items.map((i) => i.amount)])} = ${$(cfo)}`), ...noise.map((f) => step(`${f.label.startsWith('Spent') ? 'The new equipment is under investing' : f.label.startsWith('Div') ? 'The dividend is under financing' : 'The loan repayment is under financing'}, so it stays out of this.`))], 'Start with [[net income]], undo what used no cash, then take off the cash that [[working capital]] swallowed.', `I start with ${n(net)} of net income, ${items.map((i) => `${i.amount < 0 ? 'take off' : 'add'} ${n(Math.abs(i.amount))} for ${i.say}`).join(', ')}, and get to ${n(cfo)}.`),
      seconds: level === 1 ? 50 : 80,
    };
  }),

  drill('acct.cf/build', 'Build the cash flow statement', [1, 2, 3], (rng, level) => {
    const name = maker(rng);
    const t = tiedYear(rng, { with: (h, r) => (level === 3 ? { soldBook: r.step(10, 24, 2), soldFor: r.step(26, 50, 2), borrowed: r.step(20, 60, 5), buybacks: r.step(5, 20, 1) } : {}), ok: (y, h) => new Set([h.receivables, h.inventory, h.payables, h.capex, h.dividends, h.repaid, h.depreciation]).size === 7 && Math.abs(y.year.cf.change) >= 5 }), h = t.happened, { is, cf, bs } = t.year, b = t.before;
    const row = (label: string, v: number, ...traps: (ReturnType<typeof trap> | false)[]) => ({ label, cells: [ask(v, 'usdm', { decimals: 0, traps })] }), sub = (label: string, v: number, ...traps: (ReturnType<typeof trap> | false)[]) => ({ ...row(label, v, ...traps), total: true }), head = (label: string) => ({ label, cells: [], head: true });
    const flip = (v: number, why: string) => trap(-v, why), gain = h.soldFor - h.soldBook, kept = bs.retained - b.retained;
    const steps: Step[] = [
      step(`Net income is ${$(is.netIncome)}. Depreciation used no cash, so it goes back${level === 3 ? `, and the ${$(gain)} gain comes out, because all of the ${$(h.soldFor)} from the sale is under investing` : ''}.`),
      step('Take the change in each working capital line. Assets that grew used cash, and payables that grew saved it.', `-(${$(bs.receivables)} - ${$(b.receivables)}) - (${$(bs.inventory)} - ${$(b.inventory)}) + (${$(bs.payables)} - ${$(b.payables)}) = ${$(cf.receivables + cf.inventory + cf.payables)}`),
      step('That gives cash from operations.', `${signed([is.netIncome, h.depreciation, ...(level === 3 ? [-gain] : []), cf.receivables + cf.inventory + cf.payables])} = ${$(cf.cfo)}`),
      level === 1 ? step(`Investing is the new equipment and nothing else: -${$(h.capex)}.`) : step(level === 3 ? `PP&E went up by what it bought, and down by depreciation and by the ${$(h.soldBook)} that the machines it sold were carried at. Solve for what it bought.` : 'PP&E went up by what it bought and down by depreciation. Solve for what it bought.', `${$(bs.ppe)} - ${$(b.ppe)} + ${$(h.depreciation)}${level === 3 ? ` + ${$(h.soldBook)}` : ''} = ${$(h.capex)}`),
      ...(level === 1 ? [] : [step('Retained earnings went up by net income and down by dividends. Solve for the dividend.', `${$(is.netIncome)} - (${$(bs.retained)} - ${$(b.retained)}) = ${$(h.dividends)}`)]),
      ...(level === 3 ? [step(`It borrowed ${$(h.borrowed)}, and debt did not go up by that much, so it paid some back.`, `${$(b.debt)} + ${$(h.borrowed)} - ${$(bs.debt)} = ${$(h.repaid)}`), step('Common stock fell by the shares it bought back.', `${$(b.commonStock)} - ${$(bs.commonStock)} = ${$(h.buybacks)}`)] : []),
      step(`Add the three sections, and check the answer against the cash line: ${$(b.cash)} to ${$(bs.cash)}.`, `${signed([cf.cfo, cf.cfi, cf.cff])} = ${$(cf.change)}`),
    ];
    const grid = [
      head('Operating'), row('Net income', is.netIncome, level > 1 && trap(is.preTax, 'That is before tax. Start from the bottom of the income statement.'), level > 1 && trap(kept, 'That is the change in retained earnings. Start from all of net income. The dividend comes later, under financing.')),
      row('Depreciation', h.depreciation, flip(h.depreciation, 'It goes back in. It lowered net income without using cash.')),
      ...(level === 3 ? [row('Gain on the sale', -gain, flip(-gain, 'The gain is already in net income. Take it out here, because all the cash from the sale is under investing.'), trap(h.soldFor, 'That is what the buyer paid. It goes under investing.'))] : []),
      row('Receivables', cf.receivables, flip(cf.receivables, 'Receivables rose. Customers owe more, so that cash has not come in.')), row('Inventory', cf.inventory, flip(cf.inventory, 'Inventory rose. It paid for goods that have not sold yet.')), row('Payables', cf.payables, flip(cf.payables, 'Payables rose. It is holding on to cash it owes, so this is a plus.')),
      sub('Cash from operations', cf.cfo, trap(is.netIncome + h.depreciation, 'You left out working capital.')),
      head('Investing'), row('New equipment', cf.capex, flip(cf.capex, 'Buying equipment uses cash, so it is a minus.'), level > 1 && trap(-(bs.ppe - b.ppe), 'That is the change in PP&E. Depreciation lowered it in the same year, so it bought more than that.'), level === 3 && trap(-(bs.ppe - b.ppe + h.depreciation), `You left out the machines it sold. They took another ${$(h.soldBook)} out of PP&E, so it bought more than that.`)),
      ...(level === 3 ? [row('Machines sold', cf.saleProceeds, trap(h.soldBook, 'That is what the books said they were worth. Use what the buyer paid.'), trap(gain, 'That is the gain. Use all of what the buyer paid.'))] : []), ...(level === 1 ? [] : [sub('Cash from investing', cf.cfi)]),
      head('Financing'), ...(level === 3 ? [row('Borrowed', cf.debtIssued), row('Repaid', cf.debtRepaid, flip(cf.debtRepaid, 'Paying back a loan uses cash, so it is a minus.')), row('Shares bought back', cf.buybacks, flip(cf.buybacks, 'Buying back shares uses cash, so it is a minus.'))] : [row('Debt repaid', cf.debtRepaid, flip(cf.debtRepaid, 'Paying back a loan uses cash, so it is a minus.'))]),
      row('Dividends', cf.dividends, flip(cf.dividends, 'Dividends use cash, so this is a minus.'), level > 1 && trap(-kept, 'That is how much retained earnings rose. The dividend is net income less that.')), sub('Cash from financing', cf.cff),
      sub('Change in cash', cf.change, flip(cf.change, 'The size is right. Check which way cash went on the balance sheet.')),
    ];
    const income = statement('is', [['This year', is]], 'Income statement'), sheets = statement('bs', [['Last year', b], ['This year', bs]], 'Balance sheet');
    return {
      kind: 'grid', unit: 'usdm', decimals: 0,
      prompt: level === 1 ? `Turn this year at ${name} into a cash flow statement. Use a minus for cash going out.` : level === 2 ? `Here are the income statement and two balance sheets of ${name}. Nobody sent the cash flow statement. Build it, with a minus for cash going out.` : `Build the cash flow statement of ${name} from its income statement, two balance sheets and two notes. Use a minus for cash going out.`,
      show: level === 1 ? [facts([fact('Net income', is.netIncome, 'usdm', 0), fact('Depreciation', h.depreciation, 'usdm', 0), fact('Bought new equipment for', h.capex, 'usdm', 0), fact('Paid back on its loan', h.repaid, 'usdm', 0), fact('Paid in dividends', h.dividends, 'usdm', 0)]), { type: 'table', head: ['$ in millions', 'Last year', 'This year'], rows: [['Receivables', b.receivables, bs.receivables], ['Inventory', b.inventory, bs.inventory], ['Payables', b.payables, bs.payables], ['Cash', b.cash, '?']], decimals: 0 }]
        : [income, sheets, ...(level === 3 ? [facts([fact('Sold old machines for', h.soldFor, 'usdm', 0), fact('New loans taken out in the year', h.borrowed, 'usdm', 0)], 'Notes')] : [])],
      head: ['$ in millions', 'This year'], rows: grid,
      hints: ['Start from net income, then go down the balance sheet and turn every change into cash.', level === 1 ? 'More receivables or inventory uses cash. More payables saves it.' : 'PP&E and retained earnings each had two things happen to them. Put back the one you know to find the other.'],
      solution: solution(`Cash ${cf.change < 0 ? 'fell' : 'rose'} by ${$(Math.abs(cf.change))}: ${$(cf.cfo)} from operations, ${$(cf.cfi)} from investing and ${$(cf.cff)} from financing.`, steps, 'Every line of the balance sheet except cash has a place on the cash flow statement. When you have used them all, the total is the change in cash.', `Cash from operations is ${n(cf.cfo)}. ${cf.cfi >= 0 ? `Selling old machines paid for all of the new equipment${cf.cfi > 0 ? `, with ${n(cf.cfi)} left over` : ''}, and the company` : `It put ${n(-cf.cfi)} into equipment${level === 3 ? ', net of what it sold,' : ''} and`} ${cf.cff < 0 ? `sent ${n(-cf.cff)} to lenders and shareholders` : `raised ${n(cf.cff)} from lenders, net of what went out`}, so cash ${cf.change < 0 ? 'fell' : 'rose'} by ${n(Math.abs(cf.change))}, which matches the balance sheet.`),
      seconds: [150, 240, 320][level - 1],
    };
  }),

  drill('acct.cf/fcf', 'Free cash flow', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const cfo = rng.step(30, 240, 2), capex = rng.step(6, Math.floor(cfo * 0.7), 1), paid = rng.step(3, 20, 1), repaid = rng.step(5, 40, 5), fcf = cfo - capex;
      return {
        kind: 'number', prompt: rng.pick([`What was the free cash flow of ${name}?`, `How much cash did ${name} have left to do as it liked with, after keeping up and growing the business?`, `“What’s their free cash flow?” Work it out for ${name}.`]),
        show: [facts(rng.shuffle([fact('Cash from operations', cfo, 'usdm', 0), fact('Capital spending', capex, 'usdm', 0), fact('Dividends paid', paid, 'usdm', 0), fact('Debt repaid', repaid, 'usdm', 0)]))],
        fields: [blank('fcf', 'Free cash flow', fcf, 'usdm', { decimals: 0, traps: [trap(cfo, 'That is before capital spending. The equipment has to be paid for first.'), trap(fcf - paid, 'You took off the dividend. It is one of the things free cash flow gets spent on.'), trap(fcf - repaid, 'You took off the debt repaid. That is one of the things free cash flow gets spent on.'), trap(fcf - paid - repaid, 'You took off the dividend and the debt repaid. Those are choices about how to spend free cash flow.'), trap(cfo + capex, 'You added capital spending. It uses cash.')] })],
        hints: ['Free cash flow is what is left after running the business and paying for its equipment.', 'Paying a dividend or paying off debt is a way of using free cash flow.'],
        solution: solution(`Free cash flow was ${$(fcf)}.`, [step('Take capital spending off cash from operations.', `${$(cfo)} - ${$(capex)} = ${$(fcf)}`), step(`Of that, ${$(paid)} went to shareholders and ${$(repaid)} to lenders. That is what it did with the money, so it does not change the answer.`)], '[[Free cash flow]] is [[operating cash flow|cash from operations]] less [[capital expenditures|capital spending]].', `Cash from operations of ${n(cfo)} less ${n(capex)} of capital spending is ${n(fcf)}. That is what it can use to pay down debt, pay a dividend, buy something or save.`),
        seconds: 35,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const net = r.step(40, 200, 10), da = r.step(10, 60, 2), stock = r.pick([0, 0, r.step(4, 16, 2)]), wc = r.pick([-1, 1, 1]) * r.step(4, 24, 2), capex = r.step(10, 90, 2), cfo = net + da + stock - wc, fcf = cfo - capex; return { net, da, stock, wc, capex, cfo, fcf, conversion: fcf / net }; }, (v) => v.fcf > 10 && whole(v.conversion * 20) && Math.abs(v.conversion - 1) > 0.09);
      return {
        kind: 'number', prompt: rng.pick([`${name} earned ${$(v.net)}. What was its free cash flow, and what share of net income is that?`, `“They earned ${$(v.net)}. How much of it turned into free cash?” Give the free cash flow of ${name} and its share of net income.`]),
        show: [facts([fact('Depreciation and amortization', v.da, 'usdm', 0), v.stock ? fact('Stock-based pay', v.stock, 'usdm', 0) : null, fact(`Working capital ${v.wc > 0 ? 'rose' : 'fell'} by`, Math.abs(v.wc), 'usdm', 0), fact('Capital spending', v.capex, 'usdm', 0)])],
        fields: [
          blank('fcf', 'Free cash flow', v.fcf, 'usdm', { decimals: 0, traps: [trap(v.fcf + 2 * v.wc, v.wc > 0 ? 'You added the rise in working capital. More of it means more cash tied up.' : 'You took off the fall in working capital. Less of it means cash came out.'), trap(v.cfo, 'That is cash from operations. Take off capital spending.'), trap(v.net + v.stock - v.wc - v.capex, 'You left out depreciation and amortization, which used no cash.'), trap(v.net - v.da + v.stock - v.wc - v.capex, 'You took depreciation off. Net income is already after it, so it goes back.')] }),
          blank('share', 'Share of net income', v.conversion, 'pct', { decimals: 0, traps: [trap(v.cfo / v.net, 'That is cash from operations over net income. Take off capital spending first.'), trap(v.net / v.fcf, 'That is upside down. Free cash flow goes on top.')] }),
        ],
        hints: ['Get to cash from operations first, then pay for the equipment.', `Cash from operations is ${$(v.cfo)}.`],
        solution: solution(`Free cash flow of ${$(v.fcf)}, which is ${pct(v.conversion)} of net income.`, [step(`Put back what used no cash, and ${v.wc > 0 ? 'take off the cash that went into' : 'add the cash that came out of'} working capital.${v.stock ? ' Stock pay goes back here because it used no cash. It is still a cost to shareholders, so when you value a company, do not add it back, even though many people do.' : ''}`, `${signed([v.net, v.da, ...(v.stock ? [v.stock] : []), -v.wc])} = ${$(v.cfo)}`), step('Pay for the equipment.', `${$(v.cfo)} - ${$(v.capex)} = ${$(v.fcf)}`), step('Compare it with net income.', `${$(v.fcf)} / ${$(v.net)} = ${pct(v.conversion)}`)], 'Profit turns into free cash when capital spending is close to depreciation and working capital is steady.', `Cash from operations is ${n(v.cfo)}, and after ${n(v.capex)} of capital spending it has ${n(v.fcf)} of free cash flow, or ${pct(v.conversion)} of net income. ${v.conversion < 1 ? `The gap is ${v.capex > v.da ? 'capital spending above depreciation' : 'working capital'}${v.capex > v.da && v.wc > 0 ? ' and working capital' : ''}.` : 'It turns more than all of its profit into cash, so I would ask whether that can last.'}`),
        seconds: 80,
      };
    }
    const v = draw(rng, (r) => { const ebitda = r.step(80, 240, 10), da = r.step(10, 40, 5), lev = r.pick([3, 4, 5]), debt = ebitda * lev, rate = r.pick([0.05, 0.06, 0.08, 0.1]), interest = debt * rate, tax = (ebitda - da - interest) * 0.25, wc = r.step(2, 16, 1), capex = r.step(8, 50, 1), fcf = ebitda - interest - tax - wc - capex; return { ebitda, da, lev, debt, rate, interest, tax, wc, capex, fcf, after: (debt - fcf) / ebitda }; }, (v) => whole(v.interest, v.tax, v.fcf, v.after * 10) && v.fcf > 10 && v.after < v.lev);
    return {
      kind: 'number', prompt: `${name} uses all of its free cash flow to pay down debt. How much does it pay off this year, and what multiple of EBITDA does it owe at the end? EBITDA stays the same.`,
      show: [facts([fact('EBITDA', v.ebitda, 'usdm', 0), fact('Depreciation', v.da, 'usdm', 0), fact('Debt at the start of the year', v.debt, 'usdm', 0), fact('Interest rate, on the opening debt', v.rate, 'pct'), fact('Tax rate', 0.25, 'pct'), fact('Rise in working capital', v.wc, 'usdm', 0), fact('Capital spending', v.capex, 'usdm', 0)])],
      fields: [
        blank('fcf', 'Debt paid off', v.fcf, 'usdm', { decimals: 0, traps: [
          trap(v.ebitda - v.interest - (v.ebitda - v.interest) * 0.25 - v.wc - v.capex, 'You taxed profit before depreciation. Depreciation uses no cash, but it does lower the tax.'), trap(v.ebitda - v.interest - (v.ebitda - v.da) * 0.25 - v.wc - v.capex, 'You worked out the tax before interest. Interest lowers the tax.'),
          trap(v.fcf - v.da, 'You took off depreciation as if it were paid. Use it for the tax only.'), trap(v.fcf + v.interest, 'You left out the interest. The lenders are paid it in cash.'), trap(v.fcf + 2 * v.wc, 'You added the rise in working capital. It uses cash.'), trap(v.fcf + v.tax, 'You left out the tax.'),
        ] }),
        blank('after', 'Debt over EBITDA at the end', v.after, 'x', { decimals: 1, traps: [trap(v.lev, 'That is where it started. Take off what it paid.')] }),
      ],
      hints: ['Start from EBITDA and pay everyone in cash: the lenders, the government, working capital, then the equipment.', `Interest is ${$(v.interest)}. The tax is on EBITDA less depreciation less interest.`],
      solution: solution(`It pays off ${$(v.fcf)}, which takes debt from ${x(v.lev)} to ${x(v.after)} EBITDA.`, [
        step('Interest on the opening debt.', `${$(v.debt)} * ${pct(v.rate)} = ${$(v.interest)}`), step(`Tax is on what is left after depreciation and interest.${v.interest > 0.3 * v.ebitda + 1e-9 ? ' Interest is more than 30% of EBITDA here, and US law lets a large company deduct only about that much in a year. So the real tax bill would be higher.' : ''}`, `(${$(v.ebitda)} - ${$(v.da)} - ${$(v.interest)}) * 25% = ${$(v.tax)}`),
        step('Take everything that is paid in cash off EBITDA. Depreciation is not paid, so it stays out.', `${$(v.ebitda)} - ${$(v.interest)} - ${$(v.tax)} - ${$(v.wc)} - ${$(v.capex)} = ${$(v.fcf)}`), step('Take that off the debt and divide by EBITDA.', `(${$(v.debt)} - ${$(v.fcf)}) / ${$(v.ebitda)} = ${x(v.after)}`),
      ], 'From EBITDA, take off interest, tax, working capital and capital spending. Depreciation only matters for the tax.', `EBITDA is ${n(v.ebitda)}. Interest takes ${n(v.interest)}, tax ${n(v.tax)}, working capital ${n(v.wc)} and capital spending ${n(v.capex)}, so ${n(v.fcf)} goes to debt. That takes it from ${x(v.lev)} to ${x(v.after)}.`),
      seconds: 130,
    };
  }),

  drill('acct.cf/why-differ', 'Where did the profit go?', [2, 3], (rng, level) => {
    const name = maker(rng), biggest = rng.some(BIG, 2), big = level === 2 ? biggest.slice(0, 1) : biggest.map((b) => b.id).join() === 'debt,debt' ? [BIG[0], BIG[2]] : biggest;
    const size = (id: string, h: Happened) => REASONS.find((q) => q.id === id)!.amount(h);
    const t = tiedYear(rng, { with: (h, r) => Object.assign({ capex: h.depreciation + r.int(2, 9), repaid: r.pick([5, 10]), dividends: r.int(4, 12) }, ...big.map((b) => b.with(r))), ok: (y, h) => { const ids = new Set(big.map((b) => b.id)), sizes = REASONS.map((q) => [q.id, Math.abs(size(q.id, h))] as const); return sizes.every(([id, s]) => (ids.has(id) ? s >= 45 : s <= 20 && s > 0)) && Math.abs(y.year.cf.change - y.year.is.netIncome) >= 30 && y.year.is.netIncome < 160; } }), h = t.happened;
    const { is, cf, bs } = t.year, change = cf.change, gap = change - is.netIncome, moved = REASONS.map((q) => ({ q, v: q.amount(h) })).sort((p, q) => Math.abs(q.v) - Math.abs(p.v)), main = moved.slice(0, big.length), rest = rng.some(moved.slice(big.length), 5 - big.length - (level === 2 ? 1 : 0));
    const label = ({ q, v }: (typeof moved)[number]) => (v < 0 ? q.down : q.up), show = [statement('is', [['This year', is]], 'Income statement'), statement('bs', [['Last year', t.before], ['This year', bs]], 'Balance sheet')], did = change === 0 ? 'cash did not change' : change < 0 ? `cash fell by ${$(-change)}` : `cash rose by ${change > is.netIncome ? '' : 'only '}${$(change)}`;
    const table = step('Turn every change on the balance sheet into cash.', undefined, { type: 'table', head: ['$ in millions', 'What it did to cash'], rows: [['Net income', is.netIncome], ...moved.map(({ q, v }): [string, number] => [label({ q, v }), v]), ['Change in cash', change]], totals: [moved.length + 1], decimals: 0 });
    const hints: [string, string] = [`Net income and the change in cash are ${$(Math.abs(gap))} apart. Look for a change on the balance sheet that is big enough.`, 'For PP&E, put depreciation back first: that is what it bought. For retained earnings, compare the change with net income: that is the dividend.'];
    const smaller = (r: (typeof moved)[number]) => `${r.q.how(h, t)} That ${r.v < 0 ? 'took' : 'brought in'} ${$(Math.abs(r.v))}, ${Math.sign(r.v) === Math.sign(gap) ? 'which is far too small to explain it' : 'which goes the other way'}.`;
    if (level === 2) return {
      kind: 'choice', prompt: rng.pick([`${name} earned ${$(is.netIncome)}, and ${did}. What is the main reason?`, `The owner of ${name} is puzzled. “We earned ${$(is.netIncome)}, and ${did}.” What do you tell her?`, `Net income at ${name} was ${$(is.netIncome)}, and ${did}. Which one thing explains most of the gap?`]), show,
      options: options(label(main[0]), `${main[0].q.how(h, t)} That ${main[0].v < 0 ? 'took' : 'brought in'} ${$(Math.abs(main[0].v))} of cash.`, rest.map((r) => [label(r), smaller(r)])),
      hints, solution: solution(`${label(main[0])}. ${main[0].q.how(h, t)}`, [table, step(`Leave net income aside, and the biggest number is the reason: ${$(Math.abs(main[0].v))}.`)], 'Profit and cash part ways through the balance sheet. The line that moved most is the reason.', `Profit was ${$(is.netIncome)}, and ${did}. The gap is on the balance sheet, and most of it is one thing: ${label(main[0])[0].toLowerCase()}${label(main[0]).slice(1)}. ${main[0].q.how(h, t)}`), seconds: 110,
    };
    return {
      kind: 'choice', many: true, prompt: `${name} earned ${$(is.netIncome)}, and ${did}. Which of these moved cash by more than $40m, in either direction? Pick all that did.`, show,
      options: [...main.map((r) => ({ text: label(r), correct: true, why: `${r.q.how(h, t)} That ${r.v < 0 ? 'took' : 'brought in'} ${$(Math.abs(r.v))}.` })), ...rest.map((r) => ({ text: label(r), why: `${r.q.how(h, t)} That ${r.v < 0 ? 'took' : 'brought in'} ${$(Math.abs(r.v))}, which is under $40m.` }))],
      hints, solution: solution(`${label(main[0])}, and ${label(main[1])[0].toLowerCase()}${label(main[1]).slice(1)}.`, [table, step(`Two lines are over $40m: ${$(Math.abs(main[0].v))} and ${$(Math.abs(main[1].v))}.${Math.sign(main[0].v) !== Math.sign(main[1].v) ? ' They pull in opposite directions, so the change in cash hides both.' : ''}`)], 'A small change in cash can hide two big moves. Go through the whole balance sheet before you explain it.', `Two things matter. ${main[0].q.how(h, t)} ${main[1].q.how(h, t)}`), seconds: 140,
    };
  }),
];
