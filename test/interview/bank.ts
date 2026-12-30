/** A small made-up bank, so the tests do not depend on questions other people are still writing. The finance in it is simple and right. */
import type { Drill, Level, Question } from '~/core/exercise';
import type { SkillId } from '~/core/skills';
import type { Bank } from '~/interview/script';

const q = (skill: SkillId, n: number, level: Level, asks: Question['asks'], ask: string, short: string, points: [id: string, text: string, must?: boolean][], follow: [string, string][] = []): Question => ({
  id: `${skill}-${String(n).padStart(2, '0')}`, skills: [skill], level, asks, ask, short, full: short, points: points.map(([id, text, must]) => ({ id, text, must })), follow: follow.map(([a, b]) => ({ ask: a, answer: b })),
});

export const questions: Question[] = [
  q('acct.da', 1, 1, 5, 'What is depreciation, and why do we record it?', 'It spreads the cost of a long-lived asset over the years it is used. A $10m machine that lasts ten years costs $1m a year. The cash left when it was bought, so the yearly expense uses no cash.',
    [['spread', 'It spreads the cost of an asset over its useful life.', true], ['cash', 'It uses no cash.', true], ['match', 'It matches cost with the revenue the asset helps earn.']],
    [['What if the tax rate were zero?', 'Then depreciation would not change cash at all.'], ['Why add it back?', 'Because it was taken out of net income and no cash left.'], ['Does land get depreciated?', 'No. Land does not wear out.']]),
  q('acct.da', 2, 2, 5, 'Depreciation goes up by $10m. Walk me through the three statements. Assume a 25% tax rate.', 'Net income falls by $7.5m. Cash rises by $2.5m, because we add back the $10m. PP&E falls by $10m and retained earnings by $7.5m, and it balances.',
    [['ni', 'Net income falls by $7.5m.', true], ['cash', 'Cash rises by $2.5m.', true], ['ppe', 'PP&E falls by $10m.'], ['bal', 'Both sides fall by $7.5m.']], [['What if the tax rate were zero?', 'Net income falls by $10m, we add back $10m, and cash does not move.']]),
  q('acct.is', 1, 1, 4, 'What is the difference between gross profit and operating profit?', 'Gross profit is revenue less the direct cost of what was sold. Operating profit also takes off the cost of running the business, such as salaries and rent.', [['gross', 'Gross profit is revenue less cost of goods sold.', true], ['op', 'Operating profit also takes off operating expenses.', true]]),
  q('acct.link', 1, 2, 5, 'How do the three statements connect?', 'Net income starts the cash flow statement and goes into retained earnings. The ending cash goes on the balance sheet.', [['ni', 'Net income links to cash flow and retained earnings.', true], ['cash', 'Ending cash lands on the balance sheet.', true]], [['Which one would you keep if you could only have two?', 'The income statement and the balance sheet, because you can build the cash flow statement from them.']]),
  q('acct.tax', 1, 3, 3, 'Why would a company have a deferred tax liability?', 'Because it has shown a profit in its books that it has not yet paid tax on, often from faster depreciation on the tax return.', [['later', 'Tax will be paid later than the books show it.', true], ['dep', 'Faster tax depreciation is the usual cause.']]),
  q('acct.gw', 1, 3, 3, 'Goodwill is written down by $100m. What happens to cash?', 'Nothing. It is an expense with no cash, and it usually saves no tax either.', [['none', 'Cash does not change.', true], ['tax', 'It is usually not deductible.']]),
  q('ev.bridge', 1, 1, 5, 'How do you get from equity value to enterprise value?', 'Add debt, preferred stock and noncontrolling interest, and take off cash. It is what it would cost to buy the whole business.', [['debt', 'Add debt.', true], ['cash', 'Subtract cash.', true], ['other', 'Add preferred stock and noncontrolling interest.']], [['Why take off cash?', 'A buyer gets it, so it lowers the real price.']]),
  q('ev.moves', 1, 2, 5, 'A company borrows $50m and keeps it as cash. What happens to enterprise value?', 'Nothing. Debt goes up by $50m and cash goes up by $50m, so they cancel.', [['same', 'Enterprise value does not change.', true], ['why', 'The debt and the cash cancel.', true]]),
  q('ev.pairs', 1, 3, 4, 'Why do we not use enterprise value to net income?', 'Net income belongs only to shareholders, after interest, and enterprise value belongs to everyone.', [['who', 'Net income is after interest, so it belongs to shareholders only.', true], ['match', 'The value and the profit have to belong to the same people.', true]]),
  q('val.comps', 1, 1, 5, 'What is a comparable company analysis?', 'You find similar public companies and see what multiple of profit they trade at, then apply it.', [['peers', 'Pick similar public companies.', true], ['multiple', 'Apply their multiple.', true]]),
  q('val.precedents', 1, 2, 4, 'Why do past deals usually give a higher value than comparable companies?', 'Because the buyer paid extra for control and for savings it expected.', [['control', 'Buyers pay a premium for control.', true], ['syn', 'They expect savings from the deal.']]),
  q('dcf.wacc', 1, 2, 5, 'What is WACC?', 'The average return that lenders and shareholders want, weighted by how much of the company each one pays for, with interest after tax.', [['avg', 'A weighted average of the cost of debt and equity.', true], ['tax', 'The cost of debt is after tax.', true], ['mkt', 'Weights use market values.']], [['Why after tax?', 'Because interest lowers the tax bill.'], ['What if the company has no debt?', 'Then it is the cost of equity.']]),
  q('dcf.fcf', 1, 1, 5, 'How do you get to unlevered free cash flow?', 'Start with EBIT, take off tax, add back D&A, and take off capital spending and the increase in working capital.', [['ebit', 'Start from EBIT after tax.', true], ['da', 'Add back D&A.'], ['capex', 'Take off capital spending and the increase in working capital.', true]]),
  q('dcf.sens', 1, 3, 4, 'Which moves a DCF more, a point on the discount rate or a point on margin?', 'Usually the discount rate, because it hits every year and the terminal value.', [['rate', 'Usually the discount rate.', true], ['tv', 'Most of the value is in the terminal value.', true]]),
  q('ma.accretion', 1, 2, 5, 'When is an all-stock deal accretive?', 'When the buyer has a higher P/E than the price it pays, because each of its shares buys more earnings than it carries.', [['pe', 'When the buyer has the higher P/E.', true], ['why', 'Its shares buy more earnings than they carry.']], [['What if they pay a premium?', 'Then compare with the P/E at the price paid.'], ['Why does that matter to shareholders?', 'On its own it says little about value.']]),
  q('ma.process', 1, 1, 4, 'What are the main steps when a company is sold?', 'Prepare the materials, contact buyers, take first bids, let the best ones look closely, take final bids, sign, and close.', [['order', 'Gets the order right.', true], ['two', 'There are usually two rounds of bids.', true]]),
  q('ma.synergy', 1, 3, 4, 'How would you value synergies?', 'Take the yearly savings after tax, subtract the cost of getting them, and discount them or apply a multiple.', [['tax', 'Use savings after tax.', true], ['cost', 'Subtract the cost of getting them.', true]]),
  q('lbo.basics', 1, 1, 5, 'What makes a good buyout target?', 'Steady cash flow, little spending needed, room to improve, and a clear way out.', [['cash', 'Steady cash flow.', true], ['capex', 'Low capital spending.'], ['exit', 'A clear way to sell it later.']]),
  q('lbo.returns', 1, 2, 4, 'You double your money in five years. What is the IRR?', 'About 15%.', [['num', 'About 15%.', true]], [['And in three years?', 'About 26%.']]),
  q('lbo.value', 1, 3, 3, 'Where do the returns in a buyout come from?', 'Growth in profit, paying down debt, and selling at a higher multiple.', [['growth', 'Growth in profit.', true], ['debt', 'Paying down debt.', true], ['mult', 'A higher multiple.']]),
  q('mkts.bonds', 1, 1, 3, 'Rates go up. What happens to the price of a bond?', 'It falls, because its fixed payments are worth less.', [['down', 'It falls.', true]]),
  q('energy.basics', 1, 1, 4, 'What is the difference between upstream and midstream?', 'Upstream finds and produces oil and gas. Midstream moves and stores it for a fee.', [['up', 'Upstream finds and produces.', true], ['mid', 'Midstream moves and stores.', true]]),
  q('energy.nav', 1, 2, 5, 'Why do we value producers with a NAV?', 'Because their reserves run out, so there is no steady year to grow forever.', [['finite', 'Reserves run out.', true], ['tv', 'There is no terminal value.', true]]),
  q('energy.reserves', 1, 3, 4, 'How would you treat proved undeveloped reserves in a price?', 'Count them at a discount, because someone still has to spend the money to drill them.', [['capex', 'They need more spending.', true], ['risk', 'Buyers pay less for them than for producing wells.', true]]),
  q('desk.role', 1, 1, 4, 'What does an analyst do all day?', 'Builds and checks the numbers and the pages, and keeps the process moving.', [['numbers', 'Builds and checks numbers and pages.', true]]),
  q('fit.story', 1, 1, 5, 'Walk me through your resume.', 'Start with where you are from, what turned you to finance, what you did about it, and why you are here.', [['turn', 'What turned them to finance.', true], ['now', 'Ends on why this seat.', true]]),
  q('fit.why', 1, 1, 5, 'Why do you want to go into investment banking?', 'Give a reason only you could give.', [['own', 'A reason of their own.', true], ['work', 'Knows what the work is.', true]]),
  q('fit.why', 2, 2, 5, 'Why our firm?', 'Say something true about this firm.', [['us', 'Something true about this firm.', true]]),
  q('fit.behav', 1, 2, 5, 'Tell me about a time you led a team.', 'Scene, what you did, how it ended.', [['did', 'What they did.', true], ['end', 'How it ended.', true]]),
  q('fit.behav', 2, 2, 5, 'Tell me about a time you failed.', 'Scene, what you did, how it ended.', [['did', 'What they did.', true], ['end', 'How it ended.', true]]),
  q('fit.curve', 1, 2, 3, 'Your grades slipped last year. What happened?', 'Say what happened, what changed, and stop.', [['own', 'Owns it.', true], ['now', 'Says what changed.', true]]),
  q('fit.deals', 1, 2, 4, 'Tell me about a deal you have followed.', 'Who, how much, why, and what you think.', [['who', 'Who and how much.', true], ['think', 'What they think of it.', true]]),
  q('fit.ask', 1, 1, 4, 'What questions do you have for me?', 'Two real ones.', [['real', 'Asks a real question.', true]]),
];

const number = (id: `${SkillId}/${string}`, name: string, levels: Level[]): Drill => ({
  id, name, skills: [id.split('/')[0] as SkillId], levels,
  make: (rng, level) => {
    const equity = rng.step(200, 600, 50), debt = rng.step(50, 200, 10), cash = rng.step(10, 40, 10), ev = equity + debt - cash;
    return { kind: 'number', prompt: 'What is enterprise value?', show: [{ type: 'facts', items: [{ label: 'Equity value', value: equity, unit: 'usdm' }, { label: 'Debt', value: debt, unit: 'usdm' }, { label: 'Cash', value: cash, unit: 'usdm' }] }], fields: [{ id: 'ev', label: 'Enterprise value', unit: 'usdm', answer: ev, traps: [{ value: equity + debt + cash, note: 'You added the cash. A buyer gets it back, so it comes off.' }] }], hints: ['Start from equity value and add what is owed.'], solution: { answer: `$${ev}m.`, steps: [{ say: 'Add debt and take off cash.' }] }, seconds: 30 * level };
  },
});
export const drills: Drill[] = [
  number('ev.bridge/basic', 'Bridge', [1, 2]), number('dcf.discount/one', 'Discount', [1, 2, 3]), number('val.comps/apply', 'Apply a multiple', [2, 3]), number('ma.accretion/simple', 'Accretion', [2]), number('acct.wc/change', 'Working capital', [1, 2]),
  // Not something anyone can ask out loud.
  { id: 'acct.link/walk', name: 'Walk', skills: ['acct.link'], levels: [2], make: () => ({ kind: 'grid', prompt: 'Fill in the table.', head: ['', 'A'], rows: [], solution: { answer: 'x', steps: [] } }) },
  // Half written, as things sometimes are.
  { id: 'dcf.tv/broken', name: 'Broken', skills: ['dcf.tv'], levels: [2], make: () => { throw new Error('not finished'); } },
];
export const bank: Bank = { questions, drills };
export const without = (...topics: string[]): Bank => ({ questions: questions.filter((x) => !topics.some((t) => x.skills[0].startsWith(t))), drills: drills.filter((x) => !topics.some((t) => x.skills[0].startsWith(t))) });
