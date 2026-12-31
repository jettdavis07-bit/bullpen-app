/** Closing day: where the money comes from, where it goes, and the balance sheet afterward. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'lbo.su-01', skills: ['lbo.su'], level: 1, asks: 4,
    ask: 'What’s a sources and uses table?',
    short: 'It lists where the money comes from on the day a deal closes, and where it goes. The two sides have to be equal. Say a fund buys a company for $500m. It also pays $15m of fees and leaves $10m of cash in the business, so the uses are $525m. The sources might be $300m of debt, $25m that the managers put back in, and $200m from the fund. I’d fill in the uses first, then the debt. The fund’s check is whatever is still missing.',
    full: '| Sources | | Uses | |\n|---|---:|---|---:|\n| Term loan | $200m | Price of the company | $500m |\n| [[Senior notes]] | $100m | Fees | $15m |\n| Managers | $25m | Cash for the company | $10m |\n| The fund | $200m | | |\n| **Total** | **$525m** | **Total** | **$525m** |\n\nIt is the first thing people look at in a buyout, because two important numbers can be read straight from it. Suppose EBITDA is $50m:\n\n- Debt is $300m, or 6 times EBITDA. That says how much weight the company has to carry.\n- Equity is $225m out of $525m, or 43%. That says how much the owners lose before the lenders lose anything.\n\nThe totals must match to the dollar. If they do not, something was left out, and it is usually the fees or the cash.',
    points: [
      { id: 'what', text: 'Where the money comes from and where it goes on closing day.', must: true },
      { id: 'equal', text: 'The two sides are equal.', must: true },
      { id: 'uses', text: 'Uses include fees and cash for the company, as well as the price.' },
      { id: 'plug', text: 'The fund’s check is what is left after the debt and any other money.', must: true },
    ],
    trap: 'Listing only the price under uses. The fees and the cash have to be paid by someone, and it is nearly always the fund.',
    follow: [
      { ask: 'The company already has cash in the bank. Where does that go?', answer: 'It depends on the deal. In a cash-free deal the seller keeps it, so it isn’t in the table at all. If the buyer gets to use it, it’s a source.' },
      { ask: 'Say the owners put in 43% of the money. Why do lenders care about that number?', answer: 'It’s the cushion below them, because the owners lose their money first. The company cost $500m and owes $300m, so it could lose 40% of its value before the lenders lose a dollar. How big a cushion they want changes with the market. In US buyouts it averaged about 41% in the ten years to 2021, and in 2023 it passed half for the first time.' },
    ],
  },
  {
    id: 'lbo.su-02', skills: ['lbo.su', 'lbo.paper'], level: 2, asks: 4,
    ask: 'You’re buying a company with $80m of EBITDA for nine times. Lenders will give you five times. Fees are $20m, and the company needs $10m of cash. How big is your check?',
    short: '$350m. The price is nine times $80m, so $720m. Add $20m of fees and $10m of cash, and I need $750m in total. Lenders give me five times $80m, which is $400m. The rest is mine: $350m, or about 47% of the total. If they only gave four times, I’d have to find another $80m, and my check would be $430m. That’s a big change in my return with the same company at the same price.',
    full: 'Always in the same order: uses first, then debt, then the difference.\n\n| $ millions | At 5x debt | At 4x debt |\n|---|---:|---:|\n| Price, 9 x 80 | 720 | 720 |\n| Fees | 20 | 20 |\n| Cash for the company | 10 | 10 |\n| **Total uses** | **750** | **750** |\n| Debt | 400 | 320 |\n| **Your check** | **350** | **430** |\n| Your share | 47% | 57% |\n\nThere is a quicker way for a rough answer. You pay nine and borrow five, so four times EBITDA is yours, which is $320m. Then add the fees and the cash.\n\nThis is also why deals dry up when lenders get nervous. Nothing about the company has changed, but the buyer has to write a check that is almost a quarter larger, and the extra money earns only the interest it saves.',
    points: [
      { id: 'price', text: 'Gets the price: $720m.' },
      { id: 'uses', text: 'Adds fees and cash: $750m in total.', must: true },
      { id: 'debt', text: 'Takes off $400m of debt.' },
      { id: 'check', text: 'Arrives at $350m.', must: true },
    ],
    trap: 'Taking the debt off the price and stopping at $320m. The $30m of fees and cash has to come from somewhere.',
    follow: [
      { ask: 'The managers put $30m of their own money back in. What changes?', answer: 'The total stays at $750m. My check falls to $320m, and the managers own $30m of the $350m of equity, so 8.6%.' },
      { ask: 'Which EBITDA do you use for the nine and the five?', answer: 'The last twelve months for both, unless someone says otherwise. Sellers like to add back costs they call one-time. If the lenders don’t accept all of those, their five times is on a smaller number, and my check grows.' },
    ],
    options: [
      { text: '$350m', correct: true, why: 'Uses of $750m less $400m of debt.' },
      { text: '$320m', why: 'This forgets the $20m of fees and the $10m of cash.' },
      { text: '$340m', why: 'This has the fees and forgets the $10m of cash.' },
      { text: '$430m', why: 'That would be the check if lenders gave only four times EBITDA.' },
    ],
  },
  {
    id: 'lbo.su-03', skills: ['lbo.su'], level: 2, asks: 3,
    ask: 'You agree on a price of $600m, cash-free and debt-free. The company has $150m of debt and $30m of cash. What does the seller take home?',
    short: '$480m, before tax and the seller’s own fees. The $600m is a price for the business by itself. The seller pays off the $150m of debt from it and keeps the $30m of cash. So that’s 600 less 150 plus 30. The buyer gets a company with no debt and no cash, and then puts its own loans on it. Quoting the price this way means the buyer doesn’t have to care how the seller paid for things.',
    full: 'You know this from houses. If you sell a house for $600,000 and still owe $150,000, the buyer does not take over your mortgage. You pay it off out of the price. And you take your savings with you, since they were never part of the house.\n\n{{ 600 - 150 + 30 = 480 }}\n\nIt is the step from [[enterprise value]] to [[equity value]], used as a contract term.\n\nIn practice the buyer’s lawyers often pay the seller’s lenders directly on closing day, so that nobody has to trust anybody. If some cash stays in the company because it is needed there, the buyer pays for it, dollar for dollar.\n\nThe arguing starts over what counts as debt. Unpaid taxes, promised bonuses and customer deposits can all look like debt to a buyer, and each one comes off what the seller gets.',
    points: [
      { id: 'debt', text: 'Takes off the $150m of debt.', must: true },
      { id: 'cash', text: 'Adds the $30m of cash.', must: true },
      { id: 'answer', text: 'Arrives at $480m.', must: true },
      { id: 'why', text: 'Explains that $600m is the price of the business alone.' },
    ],
    trap: 'Answering $600m. That’s the headline price. A seller with a lot of debt can take home far less than the press release suggests.',
    follow: [
      { ask: 'What if the company is listed on the stock market?', answer: 'Then there are thousands of sellers, and they can’t pay off the company’s debt. The buyer offers a price per share, buys all of them, and repays the old debt itself. That shows up as a second use of money next to the shares.' },
      { ask: 'Why do they also agree on a normal level of working capital?', answer: 'Otherwise the seller could collect every bill, stop paying suppliers, and keep that cash the week before closing. If working capital is below the agreed level on the day, the price goes down by the difference.' },
    ],
    options: [
      { text: '$480m', correct: true, why: '$600m less $150m of debt, plus $30m of cash.' },
      { text: '$600m', why: 'That is the price of the business. The debt still has to be paid off.' },
      { text: '$450m', why: 'This takes off the debt and forgets that the seller keeps the cash.' },
      { text: '$420m', why: 'This takes the cash off as well. Cash belongs to the seller.' },
    ],
  },
  {
    id: 'lbo.su-04', skills: ['lbo.su', 'acct.link'], level: 3, asks: 3,
    ask: 'What does the company’s balance sheet look like the day after the buyout?',
    short: 'The business is the same, and the way it’s paid for is new. The old debt is repaid and the old equity goes to zero. The new loans and the fund’s equity take their place. On the asset side, the difference between the price and the net assets shows up as goodwill. Say operating assets less operating liabilities are $200m and the price is $500m. Then goodwill is $300m. The company now has far more debt, and most of its assets are goodwill.',
    full: 'The fund pays $500m plus $15m of fees. It borrows $300m and puts in $215m. In $ millions:\n\n| | Before | After |\n|---|---:|---:|\n| Operating assets | 230 | 230 |\n| Goodwill | 0 | 300 |\n| **Total assets** | **230** | **530** |\n| Operating liabilities | 30 | 30 |\n| Debt | 80 | 291 |\n| Equity | 120 | 209 |\n| **Total** | **230** | **530** |\n\n- **[[Goodwill]]** is 500 less (230 less 30), which is 300.\n- **Debt** is 300 less the $9m it cost to arrange. That is spread over the life of the loan.\n- **Equity** is the fund’s 215 less $6m for advisers, which is an expense right away.\n\nThe seller’s 80 of debt and 120 of equity are gone. The seller used the price to pay off the first and kept the rest.',
    points: [
      { id: 'equity', text: 'The old equity is wiped out and replaced by the fund’s.', must: true },
      { id: 'debt', text: 'The old debt is repaid and the new debt goes on.', must: true },
      { id: 'goodwill', text: 'The price above net assets becomes goodwill.', must: true },
      { id: 'balance', text: 'Checks that both sides still match.' },
    ],
    trap: 'Adding the fund’s equity on top of the old equity. The old owners have been paid and are gone, so their equity goes to zero first.',
    follow: [
      { ask: 'In a real deal, is everything you pay above book value goodwill?', answer: 'No. Accountants first look for things of value that the old balance sheet didn’t show, such as the brand and the customer list. Those get their own line, and most of them are written off over some years. In a purchase of the shares they also bring a deferred tax liability. Goodwill is what’s left after all that.' },
      { ask: 'Does the goodwill change the cash flow?', answer: 'The accounting doesn’t. Goodwill isn’t cash, and writing it down later isn’t cash either. Taxes can. If we buy only the assets, or the shares under a special tax election, US law lets the company deduct the goodwill over 15 years. $300m of it is $20m a year, which saves $5m of tax at 25%.' },
    ],
    options: [
      { text: 'New debt, new equity, and the price above net assets as goodwill', correct: true, why: 'The old owners and lenders are paid off, and the new ones take their place.' },
      { text: 'The same as before, because only the owners have changed', why: 'Buying the company resets the equity, replaces the debt and adds goodwill.' },
      { text: 'The old equity plus the fund’s equity, with the new debt on top', why: 'The old equity goes to zero, because the old owners have been paid.' },
      { text: 'Every asset marked up to a share of the price, with no goodwill', why: 'Assets go up only to what each is worth. The rest of the price is goodwill.' },
    ],
  },
  {
    id: 'lbo.su-05', skills: ['lbo.su', 'lbo.debt', 'lbo.returns'], level: 2, asks: 3,
    ask: 'You’ve agreed to pay $500m and planned on $300m of debt. The lenders come back with $250m. How do you fill the gap?',
    short: 'The simple way is a bigger check from the fund. It always works, but the return drops, here from about 20% a year to about 18%. Next I’d ask the seller to lend us the $50m, paid back with interest when we sell. That keeps the return close to 20%. I could also borrow it from a mezzanine fund at a higher rate, ask the managers to put more back in, or make part of the price depend on next year’s results. If none of that works, the price is too high.',
    full: 'Compare the first two, with $700m from the sale in five years and the same cash paying down debt.\n\n| | Fund puts in | Fund gets | Multiple | Yearly |\n|---|---:|---:|---:|---:|\n| The plan, $300m of debt | $200m | $500m | 2.5x | 20% |\n| A bigger check | $250m | $567m | 2.3x | 18% |\n| A [[seller note]] at 10% | $200m | $495m | 2.5x | 20% |\n\nThe extra $50m from the fund brings back only $67m, about 6% a year. All it does is save interest on a loan that would have cost 6% after tax. That is why funds hate filling gaps with their own money.\n\nThe seller’s $50m grows to $81m by the end, and it is repaid before the fund gets anything. After tax it costs 7.5% a year. That is more than the bank’s 6% and still much less than the 20% the fund wants to earn.',
    points: [
      { id: 'equity', text: 'More equity, which lowers the return.', must: true },
      { id: 'other', text: 'Names at least one other source: a seller note, mezzanine debt, a larger rollover or an earnout.', must: true },
      { id: 'cost', text: 'Compares what each one costs the fund.' },
      { id: 'price', text: 'Ready to lower the price or walk away.' },
    ],
    trap: 'Going straight back to the seller for a lower price. You may have to in the end. But you agreed to a number, and people remember who changes it.',
    follow: [
      { ask: 'Why would a seller agree to lend you money?', answer: 'It gets the price they asked for, plus interest. It also shows they believe in the company. The risk is that the banks are paid first, so if things go badly the seller may not see that $50m again.' },
      { ask: 'What’s an earnout?', answer: 'Part of the price is paid later, and only if the company reaches a target, such as $60m of EBITDA next year. It helps when the seller is more optimistic than the buyer. It also causes a lot of lawsuits about whether the target was reached.' },
    ],
  },
  {
    id: 'lbo.su-06', skills: ['lbo.su'], level: 2, asks: 3,
    ask: 'A founder owns 10% of a company with no debt. You buy it for $500m, with $300m of debt and $200m of equity. The founder leaves $20m in. How much of the company do they own now?',
    short: '10%, the same as before. Their 10% of $500m is $50m. They take $30m home and put $20m into the new company. The new equity is $200m, so $20m is 10% of it. That works because most of the price is now paid with debt, so each dollar of equity buys a bigger piece. My own check falls to $180m. If the equity grows two and a half times, their $20m becomes $50m, on top of the $30m they already have.',
    full: 'People call this a rollover. The seller rolls part of the money into the new deal instead of taking all of it in cash.\n\n| | Before | After |\n|---|---:|---:|\n| Company value | $500m | $500m |\n| Debt | $0m | $300m |\n| All the equity | $500m | $200m |\n| The founder’s part | $50m | $20m |\n| As a share | 10% | 10% |\n| Cash in hand | $0m | $30m |\n\nBoth sides like it. The founder has taken out more than half of their money and still owns as much of the company as ever. The fund writes a smaller check, and it keeps someone who knows the business and loses money if it fails.\n\nIn the US, the part that is rolled over can often be set up so that it is not taxed until the later sale.\n\n> note: For the founder it is now a riskier 10%, because $300m of debt is ahead of it.',
    points: [
      { id: 'value', text: 'Works out what the founder’s old stake is worth: $50m.' },
      { id: 'new', text: 'Divides $20m by the new equity of $200m.', must: true },
      { id: 'answer', text: 'Arrives at 10%.', must: true },
      { id: 'why', text: 'Explains why funds like it: a smaller check, and a founder with money at risk.' },
    ],
    trap: 'Dividing $20m by the $500m price and answering 4%. The founder owns part of the equity, and the equity is only $200m now.',
    follow: [
      { ask: 'What does it tell you if the founder wants to take out every dollar?', answer: 'I’d want to know why. It may be age or a divorce. It may also be that they see something coming. Either way I’d ask more questions before I signed.' },
      { ask: 'Is the founder’s 10% always as good as the fund’s 90%?', answer: 'Not always. The fund often holds preferred stock that’s paid first, with a fixed yearly return, and the founder holds ordinary shares behind it. Then 10% of the shares can be worth a lot less than 10% of the company. I’d read that part closely.' },
    ],
    options: [
      { text: '10%', correct: true, why: '$20m of the new $200m of equity.' },
      { text: '4%', why: 'This divides by the $500m price. The debt is not part of what the owners share.' },
      { text: '6%', why: 'That is the $30m they took out over the price. What they own depends on what they left in.' },
      { text: '40%', why: 'That is how much of their own $50m they left in. It is not their share of the company.' },
    ],
  },
];
