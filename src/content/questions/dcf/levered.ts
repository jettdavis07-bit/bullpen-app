/** Valuing the shares directly from cash after lenders, and when that is the right way round. */
import type { Question } from '~/core/exercise';

export const questions: Question[] = [
  {
    id: 'dcf.levered-01', skills: ['dcf.levered'], level: 2, asks: 3,
    ask: 'What’s the difference between a levered and an unlevered DCF?',
    short: 'Whose cash you’re counting. An unlevered DCF takes cash before any payment to lenders, discounts it at WACC, and gives the value of the whole company. You then subtract net debt to get to the shares. A levered DCF takes what’s left after interest and loan payments, discounts it at the cost of equity, and gives the value of the shares directly. Say a company makes $100m before lenders. It pays $15m of interest after tax and $25m on its loans. Levered cash flow is $60m.',
    full: 'Two people can own a rental house together: you and the bank. You can ask what the house is worth, or what your part of it is worth. Those are the two kinds of DCF.\n\n| | Unlevered | Levered |\n|---|---|---|\n| Cash flow | before interest and loan payments | after them, plus any new loans |\n| It belongs to | lenders and shareholders | shareholders |\n| Discount rate | [[WACC]] | [[cost of equity]] |\n| Gives you | enterprise value | equity value |\n| Last step | subtract net debt | none |\n\nEach column has to stay together. Cash that belongs to shareholders goes with the return shareholders want.\n\nBankers use the unlevered one for nearly everything. It lets you compare companies that borrowed different amounts, and you do not have to guess what loans the company will take out over the next ten years.',
    points: [
      { id: 'cash', text: 'Unlevered is cash before lenders are paid. Levered is cash after.', must: true },
      { id: 'rate', text: 'Unlevered goes with WACC, levered with the cost of equity.', must: true },
      { id: 'result', text: 'Unlevered gives enterprise value, levered gives equity value.', must: true },
      { id: 'use', text: 'Unlevered is the usual one.' },
    ],
    trap: 'Subtracting net debt at the end of a levered DCF. The lenders were already paid out of the cash flows, so you would be paying them twice.',
    follow: [
      { ask: 'New loans count as cash coming in. Can a company raise its levered value just by borrowing more?', answer: 'Not for long. The cash today comes with bigger payments later, and the shares get riskier, so the cost of equity goes up. Those take back nearly all of it.' },
      { ask: 'Which one goes with EV to EBITDA, and which with price to earnings?', answer: 'Unlevered goes with EV to EBITDA, because both look at the company before lenders are paid. Levered goes with price to earnings, because both look only at what belongs to shareholders.' },
    ],
    options: [
      { text: 'Unlevered counts cash before lenders are paid, levered counts it after', correct: true, why: 'So one gives the value of the whole company, and the other the value of the shares.' },
      { text: 'Unlevered leaves tax out of the cash flows, and levered puts it in', why: 'Both are after tax. Unlevered works tax out as if there were no debt.' },
      { text: 'Unlevered is for companies with no debt, and levered is for the rest', why: 'You can do either for any company. Unlevered is the usual choice even with a lot of debt.' },
      { text: 'Unlevered starts from EBITDA, and levered starts from sales', why: 'Where you start is a matter of taste. What counts is whether lenders have been paid.' },
    ],
  },
  {
    id: 'dcf.levered-02', skills: ['dcf.levered', 'dcf.wacc'], level: 3, asks: 2,
    ask: 'Should a levered and an unlevered DCF give you the same answer?',
    short: 'Yes, if every assumption matches. Take a company with $100m of EBIT and no growth. It has $250m of debt at 8%, and shareholders want 12%. Unlevered, it makes $75m after tax. At a 10% WACC that’s $750m, and less the debt it’s $500m of equity. Levered, it makes $60m after interest and tax. At 12% that’s also $500m. In practice they usually come out a bit apart, because debt changes over the years and people keep one WACC all the way through.',
    full: 'In $ millions, with a 25% tax rate:\n\n| | Unlevered | Levered |\n|---|---:|---:|\n| EBIT | 100 | 100 |\n| Interest | 0 | (20) |\n| Tax | (25) | (20) |\n| Cash flow | 75 | 60 |\n| Rate | 10% | 12% |\n| Value | 750 | 500 |\n| Less debt | (250) | 0 |\n| Equity value | 500 | 500 |\n\nThe 10% is not an accident. The company is worth $750m, a third of it debt. So [[WACC]] is two thirds of 12% plus one third of 6%, which is 8% plus 2%.\n\nThat is also where it goes wrong in a real model. If the forecast pays the debt down while WACC still says one third debt, the two versions describe different companies. The levered one would need a lower [[cost of equity]] each year as the debt shrinks, and hardly anyone does that.',
    points: [
      { id: 'yes', text: 'Yes, if the assumptions behind them match.', must: true },
      { id: 'numbers', text: 'Shows it with numbers that agree.' },
      { id: 'why', text: 'In practice they differ, because debt changes and the rates are not updated.', must: true },
    ],
    trap: 'Saying the levered one is lower because interest comes out. The cash flow is lower. The answer is the value of the shares only, and the other one gets there after subtracting debt.',
    follow: [
      { ask: 'They come out 15% apart. Where do you look first?', answer: 'At the debt. I’d check whether the levered version pays it down while WACC keeps the old mix. Then I’d check that the shares in WACC match the value I got: if WACC says a third debt, debt should be a third of the answer.' },
      { ask: 'Which one would you trust more?', answer: 'The unlevered one, for an ordinary company. It needs fewer guesses, because I don’t have to forecast loans or change the cost of equity every year.' },
    ],
  },
  {
    id: 'dcf.levered-03', skills: ['dcf.levered'], level: 2, asks: 2,
    ask: 'When would you actually use a levered DCF?',
    short: 'For a bank or an insurance company. A bank takes in deposits and lends them out, so borrowing is the business, and cash before interest means nothing. I’d forecast what it can pay out to shareholders and still hold the capital that regulators require. Say a bank earns $100m and has to keep $40m to support new lending. The other $60m can go to shareholders. At a 10% cost of equity, growing 4%, the shares are worth $1bn.',
    full: 'Take the interest out of a factory’s accounts and you still have a factory: it buys steel and sells pipes. Take the interest out of a bank’s accounts and most of the business is gone. It pays interest to depositors and charges interest to borrowers, and it lives on the gap.\n\nSo you go straight to the shareholders:\n\n{{ (100 - 40) / (10% - 4%) = 1000 }}\n\nThe $40m is the part people forget. A bank must hold a certain amount of equity against its loans. If it wants to lend more next year, it has to keep back some of this year’s profit. What it could pay out is what counts, and that is why this version is often called a [[dividend discount model]].\n\nYou may also see levered cash flows in real estate and in big projects such as toll roads. There the loan is fixed on the first day, and investors want to know what is left for them each year.',
    points: [
      { id: 'banks', text: 'Banks and insurance companies.', must: true },
      { id: 'why', text: 'Because borrowing is their business, so cash before interest has no meaning.', must: true },
      { id: 'capital', text: 'Counts only what can be paid out after keeping the capital regulators require.' },
    ],
    trap: 'Valuing a bank on EV to EBITDA. Its interest is like a factory’s cost of steel, so a profit measure before interest makes no sense.',
    follow: [
      { ask: 'Say you get $1bn for a bank that earns $100m a year. How would you check it?', answer: 'I’d divide it by earnings and by book value and compare with similar banks. $1bn on $100m of profit is 10 times earnings. Banks are usually compared on price to book as well.' },
      { ask: 'What happens to a bank’s value if regulators ask it to hold more capital?', answer: 'It falls. The bank has to keep more of its profit, so less can be paid out. Say it earns $100m, keeps $40m of it and is worth $1bn. If it had to keep $50m and nothing else changed, the shares would be worth $833m.' },
    ],
  },
  {
    id: 'dcf.levered-04', skills: ['dcf.levered', 'dcf.wacc'], level: 3, asks: 2,
    ask: 'An analyst takes free cash flow after interest, discounts it at WACC, and then subtracts net debt. How many mistakes is that?',
    short: 'Two, and they pull in opposite directions. Cash after interest belongs to shareholders, so it needs the cost of equity. WACC is lower, and that makes the value too high. Then subtracting net debt takes the lenders’ money out a second time, and that makes it too low. Say cash after interest is $60m, WACC is 10% and net debt is $250m. The analyst gets $350m. With a 12% cost of equity, the right answer is $500m.',
    full: 'Put the two versions side by side:\n\n| | The analyst | Done right |\n|---|---:|---:|\n| Cash flow after interest | $60m | $60m |\n| Discount rate | 10% | 12% |\n| Value | $600m | $500m |\n| Less net debt | ($250m) | none |\n| Equity value | $350m | $500m |\n\nThe other way to repair it is to go back to the start. If the interest was $15m after tax, cash before lenders is $75m. At 10% that is $750m, and less $250m of debt it is $500m again.\n\nIt helps to think of two complete routes that never cross:\n\n1. Cash before lenders, [[WACC]], [[enterprise value]], then subtract [[net debt]].\n2. Cash after lenders, [[cost of equity]], and you are at equity value.\n\nThe analyst started on the second route and finished on the first.',
    points: [
      { id: 'two', text: 'Finds both mistakes.', must: true },
      { id: 'rate', text: 'Cash after interest needs the cost of equity, so WACC gives too high a value.', must: true },
      { id: 'debt', text: 'Subtracting net debt counts the lenders twice, so the answer comes out too low.', must: true },
    ],
    trap: 'Finding one and stopping. Fix only the discount rate, and the answer goes to $250m, which is further from the truth than before.',
    follow: [
      { ask: 'Would the mistake show up if the company had no debt?', answer: 'No. There’s no interest to take off, WACC is the cost of equity, and there’s nothing to subtract. It only appears once there’s debt, and it grows with it.' },
      { ask: 'How would you spot this in someone else’s model?', answer: 'I’d look at the top line of the cash flow. If it starts from net income and nobody adds the interest back, it’s cash for shareholders. Then I’d check the rate and the last step against that.' },
    ],
    options: [
      { text: 'Two, and they pull in opposite directions', correct: true, why: 'The rate is too low, which lifts the value, and the debt is taken out twice, which cuts it.' },
      { text: 'One: the rate should be the cost of equity', why: 'True, but the net debt was also subtracted after lenders had been paid in the cash flows.' },
      { text: 'One: net debt should not be subtracted', why: 'True, but WACC is also the wrong rate for cash that belongs only to shareholders.' },
      { text: 'None: that’s how a levered DCF works', why: 'A levered DCF uses the cost of equity and stops there.' },
    ],
  },
  {
    id: 'dcf.levered-05', skills: ['dcf.levered', 'dcf.wacc'], level: 3, asks: 2,
    ask: 'What’s adjusted present value, and when would you use it instead of WACC?',
    short: 'It values a company in two parts: the business as if it had no debt, and then what the debt adds. Say the business makes $60m a year after tax, and with no debt its shareholders would want 12%. That’s $500m. It has $200m of debt at 8%, so interest of $16m saves $4m of tax a year, worth $50m. Together that’s $550m. I’d use it when debt is going to change a lot, as in a buyout, because one WACC assumes the mix stays the same.',
    full: '1. **The business alone.** Discount [[unlevered free cash flow]] at the return shareholders would want if there were no debt.\n\n{{ 60 / 12% = 500 }}\n\n2. **The tax the debt saves.** $200m at 8% is $16m of interest, which saves $4m of tax a year. The saving is about as safe as the debt itself, so discount it at 8%.\n\n{{ 4 / 8% = 50 }}\n\n3. **Add them up:** $550m. With a lot of debt you would also subtract something for the chance of bankruptcy, which is hard to put a number on.\n\n[[WACC]] does steps 1 and 2 in one go, by hiding the [[tax shield]] in the rate. That works if the company keeps the same share of debt every year. In a buyout, debt may go from 60% of the value to 30% in five years, so the right WACC would be different each year. With [[adjusted present value|APV]] you put in each year’s tax saving, and the rate for the business stays the same.',
    points: [
      { id: 'parts', text: 'Values the business with no debt, then adds the value of the tax saving.', must: true },
      { id: 'when', text: 'Useful when the amount of debt will change a lot, as in a buyout.', must: true },
      { id: 'why', text: 'Because a single WACC assumes the same mix of debt and equity every year.' },
    ],
    trap: 'Discounting at WACC and then adding the tax saving. WACC already has the saving in it, so it would be counted twice.',
    follow: [
      { ask: 'Then why does everyone use WACC?', answer: 'It’s one rate and one step, and clients know it. Most companies keep roughly the same mix of debt over time, and then the two give nearly the same answer.' },
      { ask: 'Why discount the tax saving at the cost of debt?', answer: 'Because it’s about as certain as the interest payments it comes from. If the company will keep borrowing in step with its value, the saving is as risky as the business, and a higher rate fits better.' },
    ],
  },
];
