/** The discount rate for the whole company: weights, tax, cheap debt and its hidden cost. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'dcf.wacc-01', skills: ['dcf.wacc'], level: 2, asks: 5,
    ask: 'What is WACC, and how do you calculate it?',
    short: 'It’s the return that everyone who funds the company expects, lenders and shareholders together, weighted by what each part is worth. Say 80% of the company’s value is equity and shareholders want 11%. The other 20% is debt at 8%. Interest is tax deductible, so at a 25% tax rate the debt really costs 6%. That’s 8.8% from the equity plus 1.2% from the debt, so WACC is 10%. I’d use it to discount unlevered free cash flow.',
    full: 'Two groups put money into a company, and both want something back. Take one that is worth $500m: $400m of equity and $100m of debt.\n\n- Shareholders want 11% on $400m, which is $44m a year.\n- Lenders want 8% on $100m, which is $8m. The company saves $2m of tax by paying it, so it really costs $6m.\n\nTogether that is $50m a year on $500m, or 10%. If the business earns less than that, someone is disappointed.\n\nWritten as a formula, with E for the market value of the equity, D for the debt and V for the two together:\n\n{{ WACC = E/V * r_E + D/V * r_D * (1 - t) }}\n\nThe [[cost of equity]] usually comes from CAPM. The [[cost of debt]] is what lenders would charge the company today. [[WACC]] goes with [[unlevered free cash flow]], because that is the cash both groups share.',
    points: [
      { id: 'what', text: 'The return lenders and shareholders expect together, weighted by their share of the value.', must: true },
      { id: 'tax', text: 'Takes the tax saving off the cost of debt.', must: true },
      { id: 'market', text: 'Uses market values for the weights.' },
      { id: 'use', text: 'Discounts unlevered free cash flow with it.' },
    ],
    trap: 'Forgetting the tax on the debt. That gives 10.4% here, and the company looks worth less than it is.',
    follow: [
      { ask: 'The company has preferred stock too. Where does it go?', answer: 'It gets its own weight and its own cost, which is its yearly dividend over its price. There’s no tax adjustment, because preferred dividends aren’t deductible.' },
      { ask: 'Why does WACC go with unlevered cash flow and not with levered?', answer: 'Unlevered cash flow is there for lenders and shareholders together, so the rate has to cover both. Levered cash flow is what’s left for shareholders after the lenders are paid, and that goes with the cost of equity.' },
    ],
    options: [
      { text: 'The after-tax return lenders and shareholders want, weighted by value', correct: true, why: 'Each group’s cost times its share of the company’s value, with the tax saving taken off the debt.' },
      { text: 'The return shareholders want, adjusted for how much debt there is', why: 'That is the cost of equity. It is one of the two parts of WACC.' },
      { text: 'The average interest rate on everything the company has borrowed', why: 'That is the cost of debt before tax. It leaves out the shareholders.' },
      { text: 'The return the company earned last year on all the money put into it', why: 'That is return on invested capital. WACC is what investors want, and the company should earn more than that.' },
    ],
  },
  {
    id: 'dcf.wacc-02', skills: ['dcf.wacc'], level: 2, asks: 4,
    ask: 'Do you take the weights in WACC from the balance sheet?',
    short: 'No, I use market values. The balance sheet shows what shareholders paid in, plus the profits the company kept. It doesn’t show what their shares are worth today. Say a company has $200m of debt, $200m of book equity, and shares worth $600m. On its balance sheet it’s half debt. At market values it’s a quarter. If equity costs 11% and debt costs 6% after tax, that’s 8.5% against 9.75%. Shareholders want 11% on the $600m they own today, so 9.75% is right.',
    full: 'Ask a shareholder what return they want, and they think about what the shares would sell for this morning. If the company cannot earn that return, they can sell and put the money somewhere else. What other people paid for the shares years ago has nothing to do with it.\n\nSuppose the company makes $54m next year, growing 3% a year.\n\n| | From the balance sheet | At market values |\n|---|---:|---:|\n| Equity share | 50% | 75% |\n| Debt share | 50% | 25% |\n| WACC | 8.5% | 9.75% |\n| Value | $982m | $800m |\n\nThe second column agrees with the market: $600m of shares plus $200m of debt is $800m. The first is 23% too high, because it counts too much cheap debt.\n\nDebt is easier. A healthy company’s loans are worth about what it owes, so people usually do take that number from the balance sheet.',
    points: [
      { id: 'market', text: 'Market values, above all for the equity.', must: true },
      { id: 'why', text: 'Investors want their return on what their stake is worth today.', must: true },
      { id: 'effect', text: 'Book equity is often far too low, which puts too much debt in the mix and makes WACC too low.' },
      { id: 'debt', text: 'Book value is usually close enough for the debt.' },
    ],
    trap: 'Using book equity because it is easy to find. A company that has bought back a lot of its shares can have book equity near zero, and then WACC comes out as if it were all debt.',
    follow: [
      { ask: 'When would you not use book value for the debt?', answer: 'When the company is in trouble. If its bonds trade at 70 cents on the dollar, that’s what the debt is worth, and I’d use that.' },
      { ask: 'Do you use total debt or net debt?', answer: 'Practice differs. Many people use total debt. Some take cash off, mainly for companies that hold a lot of it. I’d follow what my bank does, and treat the similar companies the same way when I unlever their betas.' },
    ],
  },
  {
    id: 'dcf.wacc-03', skills: ['dcf.wacc'], level: 2, asks: 4,
    ask: 'Why do you take tax off the cost of debt but not off the cost of equity?',
    short: 'Because interest is paid before tax and dividends are paid after it. If a company pays $8m of interest, its taxable profit is $8m lower. At a 25% rate that saves $2m of tax, so the loan really costs $6m. If it pays shareholders $8m of dividends, its tax bill doesn’t change at all. So a loan at 8% costs 6% after tax. A cost of equity of 11% is still 11%.',
    full: 'Put two companies side by side. They run the same business, and each pays $8m to the people who funded it. In $ millions:\n\n| | Pays interest | Pays dividends |\n|---|---:|---:|\n| EBIT | 50.0 | 50.0 |\n| Interest | (8.0) | 0.0 |\n| Taxable profit | 42.0 | 50.0 |\n| Tax at 25% | (10.5) | (12.5) |\n| Dividends | 0.0 | (8.0) |\n| Left over | 31.5 | 29.5 |\n\nThe first keeps $2m more, and all of it is tax. That saving is called the [[tax shield]].\n\nThe other reason to put it here is that nothing else in the DCF has it. [[Unlevered free cash flow]] charges tax as if there were no debt. So the saving goes into the discount rate, once.',
    points: [
      { id: 'before', text: 'Interest is deducted before tax is worked out. Dividends are not.', must: true },
      { id: 'number', text: 'Shows it with numbers, such as 8% becoming 6%.' },
      { id: 'once', text: 'The cash flows leave the saving out, so it is counted once, in the rate.' },
    ],
    trap: 'Putting the tax saving into the cash flows as well, by taking tax from the real tax return. Then it is counted twice and the value is too high.',
    follow: [
      { ask: 'Can a company deduct all of its interest?', answer: 'Up to a limit. In the US, a large company can deduct interest up to 30% of a number close to its EBITDA. Whatever is above that carries forward to later years. So a company with a lot of debt may not get the whole saving right away.' },
      { ask: 'And if the company is losing money?', answer: 'Then there’s no tax to save this year. The interest adds to its past losses, which may save tax later. Until it makes a profit, I’d leave the cost of debt close to 8%.' },
    ],
    options: [
      { text: 'Interest is deducted before tax is worked out, and dividends are not', correct: true, why: 'So $8m of interest saves $2m of tax. $8m of dividends saves nothing.' },
      { text: 'Lenders pay tax on interest, and shareholders pay none on dividends', why: 'Both can owe tax on what they receive. What counts here is the company’s own tax bill.' },
      { text: 'Debt is the riskier of the two, so its cost has to be adjusted', why: 'Debt is the safer of the two, because lenders are paid first. Risk is already in the interest rate.' },
      { text: 'Dividends save tax too, but the amount is too small to matter', why: 'They save the company nothing. Dividends come out of profit that has already been taxed.' },
    ],
  },
  {
    id: 'dcf.wacc-04', skills: ['dcf.wacc'], level: 2, asks: 4,
    ask: 'Is debt always cheaper than equity?',
    short: 'For the same company, nearly always. Lenders are paid first, the amount is fixed, and the interest saves tax. So a company might pay 6% after tax on its debt while its shareholders want 11%. But the more it borrows, the riskier the equity gets, and shareholders ask for more. That takes back a lot of the saving. Between two companies it can flip. A struggling one may pay 14% on its bonds while shareholders in a safe utility are happy with 8%.',
    full: 'See who gets hurt first. A company is worth $100m and owes $60m, so the shares are worth $40m. A bad year takes the company down to $50m.\n\n- **Lenders** get $50m of their $60m, or 83 cents on the dollar.\n- **Shareholders** get nothing.\n\nBoth had money in the same business. The shareholders took $40m of the $50m loss, so they want a higher return to begin with. They also have no promise to be paid at all, and their dividends save the company no tax.\n\nNow the part people leave out. The loan is cheap because shareholders absorb the losses before lenders do. Borrow another $20m and there is less equity to absorb them, so the equity becomes riskier and its cost goes up. The interest rate on the new loan never shows you that.\n\n> say: For one company, yes. But part of the price of more debt is a higher cost of equity.',
    points: [
      { id: 'same', text: 'For the same company, nearly always yes.', must: true },
      { id: 'why', text: 'Lenders are paid first and a fixed amount, and interest saves tax.', must: true },
      { id: 'hidden', text: 'More debt makes the equity riskier, so the cost of equity goes up.', must: true },
      { id: 'across', text: 'Between companies it can be the other way round.' },
    ],
    trap: 'Saying yes and stopping there. The next question is why companies don’t borrow everything, and the answer to it is the part you left out.',
    follow: [
      { ask: 'So why would a company ever sell shares?', answer: 'Because it can’t borrow more at a sensible rate, or its profits are too uneven to promise interest. A drug company with no sales yet has nothing to pay interest with, so it sells shares. Some also do it when their share price is high.' },
      { ask: 'A company’s bonds yield 20%. Is its equity cheaper than that?', answer: 'Probably not. 20% is what lenders get if they’re paid in full, and some companies like this won’t pay. If one in ten fails in a year and pays back half, lenders can really expect about 13%. Shareholders stand behind them, so they want more than that, and often more than 20%.' },
    ],
  },
  {
    id: 'dcf.wacc-05', skills: ['dcf.wacc'], level: 2, asks: 5,
    ask: 'If debt is cheaper than equity, why doesn’t every company fund itself almost entirely with debt?',
    short: 'Because each loan makes the rest of the money more expensive. The first loans are cheap and save tax, so WACC falls a little. After that, lenders charge more because there’s less room for a bad year, and shareholders want more because they’re last in line. In a simple example, WACC goes from 9.0% with no debt to 8.8% at 20% debt, and up to 10.5% at 60%. A company that can’t pay its interest can also end up in bankruptcy, which costs everyone.',
    full: 'Take one business and change only the amount of debt. The interest rates are what lenders might ask, after a 25% tax saving.\n\n| Debt | Cost of debt | Cost of equity | WACC |\n|---:|---:|---:|---:|\n| 0% | n/a | 9.0% | 9.0% |\n| 20% | 4.2% | 9.9% | 8.8% |\n| 40% | 5.1% | 11.5% | 8.9% |\n| 60% | 7.8% | 14.6% | 10.5% |\n\nThe [[cost of equity]] goes up on every line, because the same swings in profit fall on fewer and fewer dollars of equity. The [[cost of debt]] goes up as well, slowly at first and then fast.\n\nBetween 20% and 40% the two effects roughly cancel, and [[WACC]] hardly moves. That is why most companies do not worry about the exact amount.\n\nAt 60% the table still leaves something out. Customers and suppliers get nervous about a company that may not be there next year, and good employees leave.',
    points: [
      { id: 'equity', text: 'More debt raises the cost of equity.', must: true },
      { id: 'debt', text: 'Lenders charge more as debt grows.', must: true },
      { id: 'wacc', text: 'So WACC falls a little, then rises.' },
      { id: 'trouble', text: 'Too much debt can bring bankruptcy, and losses even before that.' },
    ],
    trap: 'Answering only that debt is risky. It is, but the interviewer wants to hear that the cost of equity and the cost of debt both go up as you borrow.',
    follow: [
      { ask: 'Two identical businesses, one with some debt and one with none. Which is worth more?', answer: 'The one with some debt, by a little, because its interest saves tax. In a world with no taxes and no bankruptcy it would make no difference. That’s the Modigliani and Miller result, if they ask for the name.' },
      { ask: 'How would you find the right amount for a company?', answer: 'I’d start with what similar companies carry. Then I’d ask how far profit could fall before interest became a problem, and what credit rating that much debt would get.' },
    ],
  },
  {
    id: 'dcf.wacc-06', skills: ['dcf.wacc'], level: 2, asks: 4,
    ask: 'A company’s bonds pay a 5% coupon and trade at a yield of 8%. What’s its cost of debt?',
    short: '8%. The coupon is the deal the company got when it sold the bonds. The yield is what investors want from it today, so it’s roughly what new money would cost. If the bonds have five years left, they trade at about 88 cents on the dollar. A buyer gets the 5% coupon and also the rise from 88 back to 100, and that makes 8% a year. After a 25% tax saving, 6% goes into WACC.',
    full: 'Your neighbor locked in a mortgage at 4% years ago. Banks now charge 7%. If you ask what a mortgage costs, the answer is 7%, whatever your neighbor pays.\n\nA company is the same. The 5% tells you what lenders thought of it when the bonds were sold. Since then interest rates have gone up, or the company has become riskier, or both. If it borrowed today it would pay about 8%, and it will have to borrow again when these bonds come due. A valuation looks forward, so it uses today’s [[yield to maturity|yield]].\n\nThen take off the tax saving:\n\n{{ 8% * (1 - 25%) = 6% }}\n\nThe yield is what investors get if every payment is made. For a company in deep trouble that overstates what they expect, so be careful with yields far above everyone else’s.',
    points: [
      { id: 'yield', text: 'Says 8%, the yield, because it is what the company would pay today.', must: true },
      { id: 'coupon', text: 'The coupon only shows what was agreed in the past.', must: true },
      { id: 'tax', text: 'Takes off tax before using it in WACC: 6%.' },
    ],
    trap: 'Dividing interest expense by the debt on the balance sheet. That brings you back to the old 5%, because it is what the company agreed to in the past.',
    follow: [
      { ask: 'It has no bonds that trade. What do you do?', answer: 'I’d find out what lenders would charge it today. I’d look at its credit rating, or the one it would probably get, and then at what companies with that rating pay on new debt.' },
      { ask: 'So who cares about the 5%?', answer: 'Shareholders do. The company borrows at less than the going rate until the bonds come due, and that’s good for them. You show it by counting the debt at its market value, 88 cents for each dollar.' },
    ],
    options: [
      { text: '8%, which is 6% after tax', correct: true, why: 'The yield is what investors want from this company today.' },
      { text: '5%, which is 3.75% after tax', why: 'The coupon was set when the bonds were sold. New lenders would want more now.' },
      { text: '6.5%, halfway between the two', why: 'There is nothing to average. The yield already takes the coupon and the price into account.' },
      { text: '3%, the gap between the two', why: 'The gap only shows how much more investors want now than they did back then.' },
    ],
  },
  {
    id: 'dcf.wacc-07', skills: ['dcf.wacc'], level: 3, asks: 3,
    ask: 'We’re buying a company that’s riskier than we are. Our WACC is 7%, theirs is 10%. Which one do you discount their cash flows at?',
    short: 'Theirs. The rate has to match the risk of the cash I’m valuing, and that cash comes from their business, whoever owns it. Say they’ll make $30m next year, growing 2%. At 10% that’s worth $375m. At our 7% it looks like $600m, so we’d overpay by up to $225m. Our rate is low because our own business is safe, and buying theirs doesn’t change what theirs is. If we can run it better, that goes in the cash flows as synergies.',
    full: 'Your aunt has a steady job, so the bank lends to her at 5%. She uses the money to buy a food truck. The bank’s 5% is about her salary. The food truck can still fail. If she says yes to every food truck that should earn 6%, because 6% is more than 5%, she will end up with some very bad ones.\n\nThe buyer in this question is your aunt. Its 7% was earned by its own safe business.\n\n| Discount at | Value of $30m growing 2% |\n|---|---:|\n| Their 10% | $375m |\n| Our 7% | $600m |\n\nIt works the other way too. When a risky company buys a safe one, the safe one deserves the lower rate.\n\nUse the target’s own beta, and the amount of debt that kind of business normally carries. Put cost savings and extra sales into the forecast, where people can question them.',
    points: [
      { id: 'theirs', text: 'Uses the target’s rate, 10%.', must: true },
      { id: 'risk', text: 'The rate follows the risk of the cash flows. Who owns them does not matter.', must: true },
      { id: 'size', text: 'Shows how much too high the value is at 7%.' },
      { id: 'synergy', text: 'What the buyer adds belongs in the cash flows.' },
    ],
    trap: 'Saying ours, because it’s our money. Money put into a risky business should earn what that risk deserves, or our shareholders could do better by buying such a company themselves.',
    follow: [
      { ask: 'Does it ever matter that we can borrow cheaply?', answer: 'Yes, for earnings per share. If we pay with cheap debt, our interest is low and EPS looks better in the first years. That tells you how the deal is paid for. It doesn’t tell you whether the price is fair.' },
      { ask: 'We own a utility and a software company. One WACC for both?', answer: 'No, one for each. With a single average rate, risky software projects look better than they are and safe utility projects look worse, so the company keeps choosing the wrong ones.' },
    ],
    options: [
      { text: 'Theirs, because the rate should match the risk of their cash', correct: true, why: 'The business is as risky after the sale as it was before.' },
      { text: 'Ours, because we’re the ones paying for the company', why: 'Who pays does not change how risky the cash is.' },
      { text: 'An average of the two, since the companies will be combined', why: 'You are valuing only their cash flows here, and those carry only their risk.' },
      { text: 'Ours, because we can borrow more cheaply than they can', why: 'Lenders charge us less because of our own safe business. Theirs does not become safer.' },
    ],
  },
  {
    id: 'dcf.wacc-08', skills: ['dcf.wacc', 'dcf.capm'], level: 3, asks: 3,
    ask: 'To get WACC, you need to know what the equity is worth. To know what the equity is worth, you need WACC. How do you get out of that?',
    short: 'I’d take the weights from similar listed companies, because I can see what their equity is worth. If five of them have 15%, 20%, 25%, 30% and 60% debt, the middle one is 25%. So I’d use 25% debt and 75% equity. That’s also a fair guess at how this company will be funded over the years. The other way is to guess a value, work out WACC, put the answer back in as the next guess, and go round until it stops changing.',
    full: 'Going round sounds odd, but it works. Say a company makes $35m next year, growing 3%. It owes $100m. Equity costs 11% and debt costs 6% after tax. Start with a bad guess, $200m of equity.\n\n| Round | Equity going in | WACC | Company value | Equity coming out |\n|---:|---:|---:|---:|---:|\n| 1 | $200m | 9.3% | $553m | $453m |\n| 2 | $453m | 10.1% | $493m | $393m |\n| 3 | $393m | 10.0% | $501m | $401m |\n\nIt settles at $400m of equity and a [[WACC]] of 10%. Excel will do the loop for you. A full version also updates the [[cost of equity]] each round, since beta depends on the debt.\n\nMost bankers skip the loop and use the debt of similar companies. A company’s own mix today may be an accident: it has just paid off a loan, or its share price has just collapsed. What the industry carries is a better guide to the next ten years.',
    points: [
      { id: 'peers', text: 'Uses the usual mix of debt and equity at similar companies.', must: true },
      { id: 'longrun', text: 'Because that is a better guess at how the company will be funded in the long run.' },
      { id: 'loop', text: 'Or goes round: guess, solve, put the answer back in, until it stops moving.', must: true },
    ],
    trap: 'Using the balance sheet to get out of the circle. It avoids the loop, but book equity can be very far from what the shares are worth.',
    follow: [
      { ask: 'Say one of the listed companies you look at has 60% debt. Does it belong?', answer: 'I’d find out why it has so much. It’s also a reason to take the middle one. In a group with 15%, 20%, 25%, 30% and 60%, the average is 30%, and one company did that.' },
      { ask: 'A buyout fund wants to buy it with 60% debt. Do you use 60%?', answer: 'Not to say what the business is worth. A normal owner wouldn’t keep that much debt for long, and the fund itself plans to pay it down. The fund’s own model uses the 60%, and it answers a different question: how much that fund can pay.' },
    ],
  },
  {
    id: 'dcf.wacc-09', skills: ['dcf.wacc'], level: 1, asks: 4,
    ask: 'What’s a normal WACC? And what would tell you yours is wrong?',
    short: 'Most established US companies come out somewhere between 6% and 12%. A regulated utility sits at the bottom or a little below, and a chip maker or a small company sits near the top. I’d check two things. WACC has to land between the after-tax cost of debt and the cost of equity, because it’s an average of the two. And shareholders should want more than the interest rate that lenders charge. If either one fails, I’ve got a bad input.',
    full: 'If debt costs 6% after tax and equity costs 11%, no mix of the two can give 5% or 12%. That check takes two seconds and catches most typing mistakes.\n\nThe usual causes of a strange answer:\n\n- **A beta you should not trust.** A share that hardly trades can show a [[beta]] of 0.2. With a 4% risk-free rate and a 5% premium, that is a 5% cost of equity. If the same company’s lenders want 8%, no shareholder would settle for 5%.\n- **Weights from the balance sheet.** Book equity is often far below what the shares are worth, so there is too much cheap debt in the mix.\n- **Two currencies.** The cash flows are in pesos and the rate is in dollars.\n\nAsk what the number says about the business, too. A cyclical chemicals company should not come out below a water utility.\n\n> tip: Show the value at one point above and one point below your WACC. If the advice changes, say so.',
    points: [
      { id: 'range', text: 'Gives a range, such as 6% to 12%, and who sits at each end.', must: true },
      { id: 'between', text: 'It must land between the after-tax cost of debt and the cost of equity.', must: true },
      { id: 'order', text: 'The cost of equity should be above what lenders charge.' },
      { id: 'inputs', text: 'Knows where mistakes come from: a bad beta, book weights, mixed currencies.' },
    ],
    trap: 'Giving one number, such as 10%, for every company. It’s a handy round figure for an example, and far too high for a utility.',
    follow: [
      { ask: 'What about a start-up?', answer: 'Much higher. People who fund very young companies often look for 30% a year or more, partly because so many of them fail. I wouldn’t get there with CAPM, since there’s no useful beta.' },
      { ask: 'Is a lower WACC better?', answer: 'It makes the same cash worth more. But mostly it describes how safe the business is, and a company can’t choose that. Borrowing a bit more lowers it only a little.' },
    ],
  },
  {
    id: 'dcf.wacc-10', skills: ['dcf.wacc', 'dcf.capm'], level: 3, asks: 3,
    ask: 'Treasury yields go up by one point and nothing else changes. Does WACC go up by one point?',
    short: 'A little less. The cost of equity starts from the risk-free rate, so it goes up a full point. Lenders’ rates go up about a point too, but the extra interest saves tax, so after tax it’s 0.75. With 80% equity and 20% debt, WACC goes up 0.95 of a point. That still hurts. With $35m of cash flow next year, growing 3%, going from 10% to 10.95% takes the value from $500m to about $440m. That’s 12% less.',
    full: 'Follow the point through each piece:\n\n- **Equity.** In [[CAPM]] the [[risk-free rate]] stands on its own, so the cost of equity goes up by exactly one point. [[Beta]] multiplies the premium, and the premium has not changed.\n- **Debt.** Lenders add a spread to a government rate, so a new loan costs a point more. A quarter of that comes back as lower tax, which leaves 0.75.\n\n{{ 80% * 1.00 + 20% * 0.75 = 0.95 }}\n\nWhy does less than one point of WACC take 12% off the value? For a cash flow that grows forever, you divide by the gap between WACC and growth. The gap was 7 points and is now 7.95. Dividing by a number that is 14% bigger gives an answer that is 12% smaller.\n\nIn real life other things would change with it. If yields rose because of inflation, the company might raise its prices, and growth would be higher too.',
    points: [
      { id: 'less', text: 'Slightly less than a point.', must: true },
      { id: 'equity', text: 'The cost of equity goes up the full point, whatever beta is.', must: true },
      { id: 'debt', text: 'Debt goes up by less after tax.' },
      { id: 'value', text: 'Value falls by much more than one percent.' },
    ],
    trap: 'Multiplying the increase by beta. A beta of 1.4 does not turn one point into 1.4 points, because the risk-free rate is added outside that part.',
    follow: [
      { ask: 'The company’s loans are fixed at 5% for ten years. Does that change your answer?', answer: 'WACC still goes up, because it uses what debt would cost today. The old loan is good news for shareholders. You show that by counting the debt at its market value, which has gone down.' },
      { ask: 'Would the equity risk premium stay the same?', answer: 'I assumed it would, and it might not. It moves with how nervous investors are. If it fell by half a point at the same time, a company with a beta of 1 would see its cost of equity go up only half a point.' },
    ],
    options: [
      { text: 'A little less than a point, because the interest saves tax', correct: true, why: 'Equity goes up a full point, and debt by 0.75 of a point after tax.' },
      { text: 'Exactly a point, because it is part of both costs', why: 'It is part of both, but a quarter of the extra interest comes back as lower tax.' },
      { text: 'More than a point, because beta multiplies the increase', why: 'Beta multiplies the premium. The risk-free rate is added on its own.' },
      { text: 'Not at all, because the company’s loans have fixed rates', why: 'WACC uses what money would cost today, and shareholders want more too.' },
    ],
  },
];
