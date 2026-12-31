/** Walking between equity value and enterprise value. */
import { $, chain, companyName, drill, fact, facts, field, options, ps, solution, step, trap, type Drill } from '~/drills/kit';

export const drills: Drill[] = [
  drill('ev.bridge/to-ev', 'Share price to enterprise value', [1, 2, 3], (rng, level) => {
    const name = companyName(rng), price = rng.step(10, 60, 2), shares = rng.step(20, 150, 5), equity = price * shares;
    const debt = rng.step(0.15, 0.5, 0.05) * equity, cash = rng.step(0.03, 0.12, 0.01) * equity;
    const round = (v: number) => Math.max(10, Math.round(v / 10) * 10);
    const D = round(debt), C = round(cash), P = level === 3 ? round(equity * 0.06) : 0, N = level === 3 ? round(equity * 0.04) : 0, ev = equity + D + P + N - C;
    return {
      kind: 'number',
      prompt: level === 1 ? `${name} has an equity value of ${$(equity)}. What is its enterprise value?` : `${name} trades at ${ps(price)} a share. What are its equity value and enterprise value?`,
      show: [facts([
        level === 1 ? null : fact('Share price', price, 'ps'), level === 1 ? fact('Equity value', equity, 'usdm', 0) : fact('Diluted shares', shares, 'shares', 0),
        fact('Debt', D, 'usdm', 0), P ? fact('Preferred stock', P, 'usdm', 0) : null, N ? fact('Noncontrolling interest', N, 'usdm', 0) : null, fact('Cash', C, 'usdm', 0),
      ])],
      fields: [
        ...(level === 1 ? [] : [field('eq', 'Equity value', equity, 'usdm', { decimals: 0 })]),
        field('ev', 'Enterprise value', ev, 'usdm', { decimals: 0, traps: [
          trap(equity - D + C, 'You took debt off and added cash. That is the way back, from enterprise value to equity value. Going up, debt is added.'),
          trap(equity + D + P + N + C, 'You added the cash. A buyer gets the cash along with the company, so it comes off the price.'),
          trap(equity + D + P + N, 'You stopped one step early. The cash still has to come off.'),
          trap(equity + D - C, 'You left out the preferred stock and the noncontrolling interest. Preferred holders are paid before the common shareholders, and outside owners hold a part of a subsidiary whose results are counted in full.'),
        ] }),
      ],
      hints: ['Start from what the shares are worth. Then ask who else has a claim on this business.', 'Everyone else with a claim is added. Cash the buyer gets back is taken away.'],
      solution: solution(
        `Enterprise value is ${$(ev)}.`,
        [
          ...(level === 1 ? [] : [step('Price times diluted shares gives what the shareholders own.', `${ps(price)} * ${shares}m = ${$(equity)}`)]),
          step(P ? 'Add everyone else with a claim: lenders, preferred holders, and the outside owners of any subsidiary that is counted in full.' : 'Add the debt, because a buyer of the whole company takes it on or pays it off.', chain([['Equity value', equity], ['Debt', D], ['Preferred', P], ['NCI', N]]) + ` = ${$(equity + D + P + N)}`),
          step('Take off the cash, because the buyer gets it.', `${$(equity + D + P + N)} - ${$(C)} = ${$(ev)}`),
        ],
        '[[Enterprise value]] = [[equity value]] + debt + [[preferred stock|preferred]] + [[noncontrolling interest]] - cash.',
        'I start with equity value, add debt, preferred and any noncontrolling interest because those holders also have a claim on the business, and subtract cash because a buyer would get it back.',
      ),
    };
  }),

  drill('ev.bridge/to-price', 'Enterprise value to share price', [2, 3], (rng, level) => {
    const name = companyName(rng), ebitda = rng.step(40, 200, 10), mult = rng.step(6, 14, 0.5), ev = ebitda * mult, turns = rng.step(1, 3.5, 0.5), debt = ebitda * turns, cash = rng.step(10, 60, 10), equity = ev - debt + cash;
    const shares = rng.pick([20, 25, 40, 50, 80, 100]), price = equity / shares;
    return {
      kind: 'number',
      prompt: `You think ${name} is worth **${mult}x** EBITDA. What is that per share?`,
      show: [facts([fact('EBITDA', ebitda, 'usdm', 0), fact('Debt', level === 3 ? `${turns}x EBITDA` : debt, 'usdm', 0), fact('Cash', cash, 'usdm', 0), fact('Diluted shares', shares, 'shares', 0)])],
      fields: [
        field('ev', 'Enterprise value', ev, 'usdm', { decimals: 0 }),
        field('eq', 'Equity value', equity, 'usdm', { decimals: 0, traps: [trap(ev + debt - cash, 'That is the walk up. Coming down from enterprise value, debt comes off and cash is added back.'), trap(ev - debt - cash, 'Debt comes off, but cash belongs to the shareholders, so add it.')] }),
        field('px', 'Price per share', price, 'ps', { traps: [trap(ev / shares, 'You divided enterprise value by the shares. Shareholders only own what is left after the lenders.')] }),
      ],
      hints: ['An EBITDA multiple gives you the value of the whole business, lenders included.', 'Pay the lenders first. What is left belongs to the shares.'],
      solution: solution(
        `About ${ps(price)} a share.`,
        [
          step('EBITDA times the multiple is the value of the whole business.', `${$(ebitda)} * ${mult}x = ${$(ev)}`),
          step(level === 3 ? `Debt is ${turns} times EBITDA, or ${$(debt)}. Take it off and add the cash.` : 'Take off the debt and add the cash to get to what shareholders own.', `${$(ev)} - ${$(debt)} + ${$(cash)} = ${$(equity)}`),
          step('Divide by the diluted shares.', `${$(equity)} / ${shares}m = ${ps(price)}`),
        ],
        'From a multiple to a price: [[enterprise value]], less [[net debt]], divided by [[diluted shares]].',
      ),
    };
  }),

  drill('ev.bridge/which-items', 'What belongs in the bridge', [1, 2], (rng, level) => {
    const add: [string, string][] = [['Term loan', 'Lenders have a claim on the business.'], ['High-yield bonds', 'Debt, whatever it is called.'], ['Preferred stock', 'Paid before the common shareholders.'], ['Noncontrolling interest', 'The part of a subsidiary someone else owns. All of its EBITDA is in the numbers, so its value has to be too.'], ['Finance lease liability', 'Borrowing by another name.'], ['Drawn revolver', 'Money borrowed is debt, even on a credit line.']];
    const off: [string, string][] = [['Cash', 'The buyer gets it.'], ['Treasury bills it holds', 'As good as cash.'], ['A 20% stake in another company', 'Worth something, but none of its EBITDA is in the numbers, so it comes out.']];
    const none: [string, string][] = [['Accounts payable', 'Part of running the business every day, so it stays inside working capital.'], ['Inventory', 'An operating asset. Its value is already in the EBITDA it helps earn.'], ['Goodwill', 'A leftover from a past deal. Nobody has a claim on it.'], ['Undrawn revolver', 'Nothing has been borrowed.'], ['Accrued wages', 'An everyday operating cost not yet paid.']];
    const cards = rng.shuffle([...rng.some(add, level === 1 ? 2 : 3).map((c) => [c, 'add'] as const), ...rng.some(off, level === 1 ? 1 : 2).map((c) => [c, 'off'] as const), ...rng.some(none, 2).map((c) => [c, 'none'] as const)]);
    return {
      kind: 'sort',
      prompt: 'You are walking from equity value up to enterprise value. Where does each item go?',
      bins: [{ id: 'add', label: 'Add it' }, { id: 'off', label: 'Take it off' }, { id: 'none', label: 'Leave it out' }],
      cards: cards.map(([[text, why], bin]) => ({ text, bin, why })),
      hints: ['Ask two questions of each one. Does somebody other than the common shareholders have a claim here? Would a buyer get cash for it?'],
      solution: solution('Other people’s claims are added. Cash and things like it come off. Everyday operating items stay out.', cards.map(([[text, why]]) => step(`**${text}.** ${why}`)), 'Add other people’s claims, take off cash, and leave working capital alone.'),
    };
  }),

  drill('ev.bridge/why-cash', 'Why cash comes off', [1], (rng) => {
    const price = rng.step(200, 900, 50), cash = rng.step(20, 90, 10);
    return {
      kind: 'choice',
      prompt: `You buy a company for ${$(price)} and find ${$(cash)} sitting in its bank account. It has no debt. What did the business itself really cost you?`,
      options: options($(price - cash), 'You paid the price and got the cash straight back.', [[$(price + cash), 'You did not pay for the cash twice. It is yours now.'], [$(price), 'Close, but the cash in the account is now yours, and it lowers what you really spent.'], [$(cash), 'That is only what you found in the bank.']]),
      solution: solution(`${$(price - cash)}.`, [step('The cash comes with the company, so it pays back part of the price.', `${$(price)} - ${$(cash)} = ${$(price - cash)}`)], 'Cash comes off because a buyer gets it back on day one.', 'We subtract cash because it is not part of operations and a buyer could use it to pay for part of the deal.'),
    };
  }),
];
