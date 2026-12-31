/** What shareholders expect to earn: CAPM, beta, and companies with no share price. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'dcf.capm-01', skills: ['dcf.capm'], level: 1, asks: 5,
    ask: 'How do you work out the cost of equity?',
    short: 'With CAPM. Start with the risk-free rate, which is what a long government bond pays. Then add beta times the equity risk premium. The premium is the extra return people want for owning shares at all, and beta says how much of the market’s risk this company carries. If the risk-free rate is 4%, beta is 1.2 and the premium is 5%, that’s 4% plus 6%. Shareholders expect about 10% a year.',
    full: 'Nobody has to buy a share. They could lend to the US government instead and be nearly certain of getting paid. So a share has to offer more than a government bond, and a riskier share has to offer more than a safe one. [[CAPM]] puts a number on that.\n\n{{ Cost of equity = "Risk-free rate" + beta * "Equity risk premium" }}\n\n- **[[Risk-free rate]]:** the yield on a long government bond, say 4%.\n- **[[Equity risk premium]]:** how much more than that investors want for owning shares in general, say 5%.\n- **[[Beta]]:** how strongly this share moves with the whole market. At 1.2 it swings a fifth more than the market does.\n\n1.2 times 5% is 6%. Add the 4% and the [[cost of equity]] is 10%.\n\nYou use it for cash that belongs to shareholders, and as one of the two parts of WACC.',
    points: [
      { id: 'inputs', text: 'Names the three inputs: risk-free rate, beta and equity risk premium.', must: true },
      { id: 'formula', text: 'Multiplies beta by the premium, then adds the risk-free rate.', must: true },
      { id: 'beta', text: 'Says beta measures how much the share moves with the market.' },
    ],
    trap: 'Multiplying beta by the whole market return. If the market is expected to return 9%, beta goes on the 5% above the risk-free rate. Putting it on the 9% gives 14.8% in this example.',
    follow: [
      { ask: 'Is there another way to get it?', answer: 'Yes, from the dividend: next year’s dividend over the share price, plus its growth. A $2 dividend on a $40 share is 5%, and with 4% growth that makes 9%. It only works for companies with a steady dividend, so most people start with CAPM.' },
      { ask: 'Which input of CAPM is hardest to pin down?', answer: 'The equity risk premium. The risk-free rate is on a screen and beta can be measured. Nobody can see what extra return investors expect, so it has to be estimated.' },
    ],
    options: [
      { text: 'Risk-free rate plus beta times the equity risk premium', correct: true, why: 'Beta scales only the extra return for owning shares.' },
      { text: 'Risk-free rate plus beta times the market return', why: 'The market return already has the risk-free rate in it, so part of it gets counted twice.' },
      { text: 'Beta times the market return, less the risk-free rate', why: 'The risk-free rate is added on its own. Beta goes on the premium.' },
      { text: 'Dividend yield plus the interest rate on the debt', why: 'The dividend is only part of what shareholders expect, and the debt has its own cost.' },
    ],
  },
  {
    id: 'dcf.capm-02', skills: ['dcf.capm'], level: 1, asks: 4,
    ask: 'What does a beta of 1.5 tell you?',
    short: 'That the share tends to move one and a half times as much as the market. When the market goes up 10%, this one has tended to go up about 15%, and the same on the way down. So shareholders want a higher return. A beta of 1 moves with the market, and 0.5 moves half as much. It only measures risk that comes from the whole market. A small drug company can jump around on trial results and still have a modest beta, because that news has nothing to do with the economy.',
    full: 'Shares move for two kinds of reasons. Some news hits everyone, such as a recession. Some hits one company, such as a lawsuit.\n\nSomeone who owns a hundred different shares hardly notices the second kind, because good and bad surprises cancel out. The first kind stays, however many shares you own. So [[CAPM]] pays investors only for the first kind, and [[beta]] measures how much of it a share has.\n\nIt comes from comparing the share’s past returns with the market’s, often over two years of weekly returns or five years of monthly ones.\n\nWith a 4% risk-free rate and a 5% premium:\n\n| Beta | Cost of equity |\n|---|---:|\n| 0.5 | 6.5% |\n| 1.0 | 9.0% |\n| 1.5 | 11.5% |',
    points: [
      { id: 'size', text: 'The share tends to move about 1.5 times as much as the market, up and down.', must: true },
      { id: 'market', text: 'It measures market risk only, and leaves out news about the company itself.' },
      { id: 'cost', text: 'A higher beta means a higher cost of equity.', must: true },
    ],
    trap: 'Saying it will earn 50% more than the market. Beta describes how the share has moved with the market, in both directions.',
    follow: [
      { ask: 'Can a beta be negative?', answer: 'Yes, in theory. The asset would have to go up when the market goes down, as gold has in some periods. At a beta of -0.2, CAPM gives 4% less 1%, or 3%. That’s below the risk-free rate, and it makes sense, because owning it protects the rest of your money.' },
      { ask: 'Which would have the higher beta, a regulated electric utility or a chip maker?', answer: 'The chip maker. People pay their electric bill in a recession, and a regulator sets what the utility earns. Orders for chips rise and fall with the economy.' },
    ],
    options: [
      { text: 'It tends to move 1.5 times as much as the market', correct: true, why: 'In both directions. A 10% fall in the market has tended to mean about 15% here.' },
      { text: 'It will return 1.5 times as much as the market', why: 'Beta says how far the share swings with the market. It promises nothing about the return.' },
      { text: 'It has 1.5 times as much debt as equity', why: 'That is a debt-to-equity ratio. Debt does push beta up, but they are different measures.' },
      { text: 'It is 1.5 times as risky as the market in every way', why: 'Beta leaves out risks that belong to one company, such as a lawsuit or a failed drug trial.' },
    ],
  },
  {
    id: 'dcf.capm-03', skills: ['dcf.capm'], level: 2, asks: 5,
    ask: 'Why do you unlever beta and then lever it back up?',
    short: 'Because a share’s beta mixes two things: how risky the business is, and how much the company has borrowed. I want the first without the second. Say a competitor has a beta of 1.3 and debt worth 40% of its equity. At a 25% tax rate, unlevering takes it down to 1.0, which is the business alone. My company’s debt is 20% of its equity, so I put that much back in and get 1.15. That’s the beta that fits my company.',
    full: 'Picture two identical pizza chains. Each makes $100m before interest. One has no debt, and the other pays $40m of interest a year. In a bad year both fall to $80m.\n\nThe owners of the first are down 20%. The owners of the second go from $60m to $40m, down 33%. Same pizzas, bigger swing. So the second chain’s shares have a higher [[beta]].\n\nUnlevering takes that extra swing out, so you can compare businesses:\n\n{{ beta_u = beta_L / (1 + (1 - t) * D/E) }}\n\nFor the competitor: 1.3 divided by 1 + 0.75 × 40%, which is 1.3, gives an [[unlevered beta]] of 1.0. Then multiply by the same bracket with your own company’s debt: 1.0 × (1 + 0.75 × 20%) = 1.15.',
    points: [
      { id: 'mix', text: 'A share’s beta includes the effect of the company’s own debt.', must: true },
      { id: 'unlever', text: 'Unlevering leaves the risk of the business alone, so companies can be compared.', must: true },
      { id: 'relever', text: 'Relevering puts in the debt of the company being valued.' },
      { id: 'numbers', text: 'Gives an example, such as 1.3 to 1.0 to 1.15.' },
    ],
    trap: 'Using the competitor’s 1.3 as it stands. That gives your company the risk of someone else’s loans.',
    follow: [
      { ask: 'Same business, twice the debt. What happens to the cost of equity?', answer: 'It goes up. Lenders are paid first, so shareholders take all of the swing in profit, and there’s now more of it for each dollar they own. The unlevered beta hasn’t changed.' },
      { ask: 'What does that formula take for granted?', answer: 'That the debt itself carries no market risk, that the company owes the same amount year after year, and that it can always use the tax saving. That’s fine for moderate debt. For a heavily indebted company it puts the relevered beta too high, so some people use a version that gives the debt a beta of its own.' },
    ],
    options: [
      { text: 'To compare how risky businesses are without their different amounts of debt', correct: true, why: 'Debt makes shares swing more. Take each company’s debt out, then put your own back in.' },
      { text: 'To take the effect of the whole market’s ups and downs out of the number', why: 'Moving with the market is exactly what beta measures, before and after unlevering.' },
      { text: 'To turn a beta based on past prices into a forecast of the future', why: 'Unlevering changes the debt in the number. It is still based on past returns.' },
      { text: 'To correct for companies that pay different rates of tax on their profit', why: 'Tax is in the formula, but only because it changes how much the debt matters.' },
    ],
  },
  {
    id: 'dcf.capm-04', skills: ['dcf.capm', 'dcf.wacc'], level: 2, asks: 4,
    ask: 'A private company has no beta. What do you do?',
    short: 'I use the betas of listed companies in the same business. I take each one’s debt out of its beta first. Say three competitors come out at 0.8, 1.0 and 1.2 with no debt in them. I’d take the middle one, 1.0. Then I put in the debt this company would normally carry. At 40% debt to equity and a 25% tax rate, that makes 1.3. With a 4% risk-free rate and a 5% premium, its cost of equity is 10.5%.',
    full: 'Beta comes from watching a share price, and a private company has none. The business still has the same kind of risk as its listed competitors, so measure it on them.\n\n| Competitor | Beta | Debt to equity | With no debt |\n|---|---:|---:|---:|\n| A | 1.04 | 40% | 0.80 |\n| B | 1.15 | 20% | 1.00 |\n| C | 1.20 | none | 1.20 |\n\nThe middle one is 1.00. Now put in a sensible amount of debt for the private company. There is no market value for its shares, so use what companies like it carry: 40% of equity here.\n\n{{ 1.00 * (1 + 0.75 * 40%) = 1.30 }}\n\nThen [[CAPM]] as usual: 4% + 1.3 × 5% = 10.5%.',
    points: [
      { id: 'peers', text: 'Uses listed companies in the same business.', must: true },
      { id: 'unlever', text: 'Unlevers each one with its own debt.', must: true },
      { id: 'middle', text: 'Takes the median or average of the unlevered betas.' },
      { id: 'relever', text: 'Relevers at the debt this kind of company normally carries.', must: true },
    ],
    trap: 'Averaging the competitors’ betas as published, which gives 1.13 here. Each one has that company’s own debt in it, so the average fits nobody.',
    follow: [
      { ask: 'What if no listed company really matches?', answer: 'I’d go wider and look for companies whose sales depend on the same things: the same customers, the same ups and downs. I’d say openly that it’s a rough match, and show how much the answer moves if beta is 0.2 higher or lower.' },
      { ask: 'Does it matter that its shares can’t be sold easily?', answer: 'Yes. Buyers pay less for something they can’t sell quickly. Some people take a discount off the final value, and others add a point or two to the rate. I’d do one of them, on its own line, so the same worry isn’t counted twice.' },
    ],
    options: [
      { text: 'Take betas from listed peers, adjusted for their debt', correct: true, why: 'Unlever each one, take the middle, and relever at this company’s normal debt.' },
      { text: 'Use a beta of 1, since the market average is 1', why: 'That says the business is as risky as the average company, whatever it does.' },
      { text: 'Work it out from how its yearly profits have moved', why: 'A few yearly profits are far too few to measure how it moves with the market.' },
      { text: 'Skip it and use the interest rate on its bank loans', why: 'That is what lenders want. Shareholders are paid last and want more.' },
    ],
  },
  {
    id: 'dcf.capm-05', skills: ['dcf.capm'], level: 2, asks: 3,
    ask: 'Which interest rate do you use as risk-free, and why that one?',
    short: 'The yield on a long US government bond, usually the ten-year Treasury. A US government bond is about as sure to be paid as anything is, and the company’s cash flows run for many years, so the rate should be a long one too. A three-month bill only tells me about the next three months. Many valuation firms use the twenty-year bond. Either is fine, as long as the equity risk premium was measured against the same one.',
    full: 'You are asking what an investor could earn for certain over the same stretch of time. A DCF covers decades, once you count the [[terminal value]], so the right comparison is a long bond.\n\nPicking the wrong one changes the answer a lot. Take a company with a beta of 1 and a 5% premium, making $20m next year and growing 3%.\n\n| Risk-free rate from | Rate | Discount rate | Value |\n|---|---:|---:|---:|\n| A three-month bill | 2% | 7% | $500m |\n| A ten-year bond | 4% | 9% | $333m |\n\nBills often pay less than long bonds. Use one here and the company looks worth half as much again.\n\nThe currency has to match too. Cash flows in dollars go with US Treasuries.',
    points: [
      { id: 'long', text: 'A long government bond, usually the ten-year Treasury.', must: true },
      { id: 'match', text: 'Because the cash flows being discounted also run for many years.', must: true },
      { id: 'twenty', text: 'Knows some firms use the twenty-year, and that the premium has to match.' },
      { id: 'currency', text: 'The bond has to be in the same currency as the cash flows.' },
    ],
    trap: 'Choosing the three-month bill because it is the safest. Its rate could double or halve within a year, and most of the cash you are discounting comes much later than that.',
    follow: [
      { ask: 'The company earns everything in Brazil. Do you still use US Treasuries?', answer: 'Only if the forecast is in dollars, and then I’d add something for the extra risk of the country. If the cash flows are in reais, the rate has to be a Brazilian one, because local inflation is in both.' },
      { ask: 'Today’s yield, or an average of the last few years?', answer: 'Today’s. The valuation is as of today, and an investor could buy the bond today. I’d look it up on the day, because it can move by a point or more in a year. Some valuation firms use a smoothed rate when yields look unusually low, and they say so when they do.' },
    ],
  },
  {
    id: 'dcf.capm-06', skills: ['dcf.capm'], level: 2, asks: 3,
    ask: 'What’s the equity risk premium, and what number would you use?',
    short: 'It’s the extra return investors want for owning shares in general instead of government bonds. I’d use about 5%. Anything from 4.5% to 6% is common, so I’d check what my bank uses. You can estimate it from history, by how much shares have beaten bonds over many decades. Or you can work out what return today’s share prices imply. The two don’t match exactly. It matters: at a beta of 1.2, one more point of premium adds 1.2 points to the cost of equity.',
    full: 'If a long government bond pays 4% and investors expect about 9% from shares, the premium is 5%. It is the price of accepting that shares can fall by a third in a bad year.\n\nThere are two ways to estimate it:\n\n- **Look back.** Take the average yearly return on US shares over many decades and subtract the return on long government bonds. Depending on the years and the kind of average, that gives anything from about 4% to 7%.\n- **Look at today’s prices.** Find the discount rate at which all the dividends and buybacks people expect add up to what the market costs today, then subtract the bond yield.\n\nThere is one premium for the whole market. [[Beta]] is what makes it larger or smaller for one company.\n\n> say: I would use my bank’s number and show the value with the premium half a point higher and lower.',
    points: [
      { id: 'what', text: 'The extra return for owning shares over government bonds.', must: true },
      { id: 'number', text: 'Gives a number in a sensible range, such as 4.5% to 6%.', must: true },
      { id: 'how', text: 'Names a way to estimate it: past returns, or what today’s prices imply.' },
      { id: 'same', text: 'It is the same for every company in the market.' },
    ],
    trap: 'Giving the whole return on shares. If shares are expected to return 9% and government bonds pay 4%, the premium is 5%.',
    follow: [
      { ask: 'Is it different for a risky company?', answer: 'No. It belongs to the whole market. The risky company has a higher beta, and that multiplies the same premium.' },
      { ask: 'Does it ever change?', answer: 'Yes. When investors are frightened they want more for holding shares, and prices fall until the return on offer is high enough. In a crisis, the numbers that valuation firms publish have gone up by half a point or a point.' },
    ],
  },
  {
    id: 'dcf.capm-07', skills: ['dcf.capm', 'dcf.sens'], level: 3, asks: 2,
    ask: 'Our client is a $150m company. Should its cost of equity be higher because it’s small?',
    short: 'Many banks and valuation firms would add a size premium, often a few points for a company this small, because very small companies have historically earned more than CAPM predicts. The evidence since the 1980s is much weaker, so some people refuse to. I’d add it, as many banks do, and show the value without it as well. It matters: with cash flow growing 3%, going from 10% to 12% takes about 22% off the value. And once it’s in, I wouldn’t also cut the forecast for the same risk.',
    full: 'Small companies really are riskier in ways you can name. They may have one plant, one big customer, and few banks willing to lend.\n\nThere are two ways to deal with that.\n\n**Raise the rate.** Valuation firms publish tables of how much more small companies have earned than [[CAPM]] predicts. The [[size premium]] in them is close to nothing for large companies and several points for the smallest.\n\n**Change the forecast.** Put the risk where it belongs: a case in which the big customer leaves, weighted by how likely that is.\n\nThe size of the choice, on $10m of cash flow next year growing 3%:\n\n| Cost of equity | Value |\n|---|---:|\n| 10% | $143m |\n| 12% | $111m |\n\nIn practice you will see the first way more often. People who study the data argue for the second, because small companies have not reliably beaten CAPM for decades.',
    points: [
      { id: 'what', text: 'Explains the size premium: extra return added for very small companies.', must: true },
      { id: 'doubt', text: 'Says the evidence for it is disputed.' },
      { id: 'stance', text: 'Takes a position and shows the value both ways.', must: true },
      { id: 'twice', text: 'Avoids counting the same risk in the rate and in the forecast.' },
    ],
    trap: 'Adding a point for size, a point for the big customer and a point for the new CEO. Each is a guess, and three extra points here take about 30% off the value.',
    follow: [
      { ask: 'Would you add anything for a $5bn company?', answer: 'A little or nothing. In the published tables the extra return shrinks as companies get bigger, and it’s about zero for the largest.' },
      { ask: 'If you add nothing for size, how do you show the risk?', answer: 'In the cash flows. If half of sales come from one customer, I’d run a case where that customer leaves and weight it by how likely that is. The client can look at that and tell me where I’m wrong.' },
    ],
  },
  {
    id: 'dcf.capm-08', skills: ['dcf.capm'], level: 2, asks: 3,
    ask: 'This company has never paid a dividend. So its equity is free, isn’t it?',
    short: 'No. Shareholders bought in because they expect a return, and they get it through the share price. Say the stock is at $50 and investors want 10% for this kind of risk. They expect it to be worth about $55 in a year. If the company puts their money into something that earns 4%, the price falls, because they could do better elsewhere. So the cost is the return they give up. It never shows up on the income statement, which is why it’s easy to miss.',
    full: 'The cost of a loan is written in a contract. The cost of equity is written nowhere, so people forget it is there.\n\nSee what happens when a company ignores it. It raises $100m by selling shares and builds a plant that earns $4m a year. Shareholders could have earned 10% on shares just as risky. At 10%, a plant that makes $4m a year is worth $40m. The company took in $100m and turned it into $40m, and the share price will show it, even though no bill ever arrived.\n\nSo the [[cost of equity]] is what shareholders could earn somewhere else at the same risk. A [[dividends|dividend]] is one way to pay them. A rising share price is the other.',
    points: [
      { id: 'expect', text: 'Shareholders expect a return, through the share price or later dividends.', must: true },
      { id: 'elsewhere', text: 'The cost is what they could earn elsewhere at the same risk.', must: true },
      { id: 'falls', text: 'If the company earns less than that, the share price falls.' },
      { id: 'hidden', text: 'It does not appear on the income statement.' },
    ],
    trap: 'Using the dividend yield as the cost of equity. The dividend is only the part of the return that comes in cash.',
    follow: [
      { ask: 'So is it more or less expensive than debt?', answer: 'More. Lenders are paid first and the amount is fixed. Shareholders get whatever is left, so they want more for taking that risk.' },
      { ask: 'Then what should a company do with spare cash?', answer: 'Put it into projects that earn more than shareholders could get elsewhere. If it has none, it should hand the cash back with a dividend or a buyback.' },
    ],
    options: [
      { text: 'No. Shareholders still expect the price to go up', correct: true, why: 'If the company earns less than they could get elsewhere, the price falls.' },
      { text: 'Yes. No dividend means the money costs nothing', why: 'Nothing is paid in cash, but shareholders are still owed a return and will sell if they do not get it.' },
      { text: 'Yes, until the day it starts to pay a dividend', why: 'Starting a dividend only changes how the return is paid. The return was expected all along.' },
      { text: 'No. It has to pay shareholders interest instead', why: 'Interest goes to lenders. Nothing obliges a company to pay its shareholders in cash.' },
    ],
  },
];
