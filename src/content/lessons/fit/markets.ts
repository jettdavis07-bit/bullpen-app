/** The company stays the same while you move the price you pay for it. That is the part “It’s a great company” leaves out. */
import { $, ask, dial, field, keep, options, out, play, solution, step, text, trap, type Lesson } from './_kit';

/** In $ millions, two years from now. The company looks after swimming pools, and others like it sell for the same multiple either way. */
const PEERS = 8, SHARES = 10, WELL = { ebitda: 50, debt: 150 }, BADLY = { ebitda: 40, debt: 190 }, TODAY = 17, SUMMER = 23, PAID_BACK = 25;
const equity = (c: typeof WELL) => PEERS * c.ebitda - c.debt, share = (c: typeof WELL) => equity(c) / SHARES;
const good = share(WELL), bad = share(BADLY);

function atPrice(price: number): string {
  const up = good - price, down = price - bad;
  if (up < 0) return `Even if it goes well, you lose $${-up} a share. It is still a great company.`;
  if (up === 0) return 'If it goes well, you get back what you paid. That is the best you can hope for.';
  if (down < 0) return `You win either way, by at least $${-down} a share. A price like that should make you ask what others know about it.`;
  if (down === 0) return `You could win $${up}. If it goes badly, you get back what you paid.`;
  const both = `You could win $${up} or lose $${down}.`;
  return up < down ? `${both} There is more to lose than to win.` : up === down ? both : `${both} ${up < 2 * down ? 'There is more to win, though less than twice as much.' : up === 2 * down ? 'There is twice as much to win.' : 'There is more than twice as much to win.'}`;
}

export const lesson: Lesson = {
  id: 'fit.markets',
  title: '“It’s a great company.” Is it a good stock?',
  blurb: 'A pitch needs a price. Find the one at which you would really buy.',
  minutes: 6,
  steps: [
    text('Yesenia wants to have one stock ready for her interviews. She has found a company that looks after the swimming pools of hotels and apartment buildings. It hardly grows. But nine in ten customers stay every year, and it has made money in every year she could find.\n\nShe tries it out on Renata: “It’s a great company. I’d buy the stock.” Renata says: “I agree with the first half.”'),
    ask({
      kind: 'choice', seconds: 35,
      prompt: 'What does Renata have against the second half?',
      options: options('If everybody knows that it is good, that is already in the price.', 'Being good and being cheap are two different things, and Yesenia has only talked about one of them.', [
        ['A great company should grow fast, and this one hardly grows.', 'Slow growth is fine, as long as you pay a price that goes with slow growth.'],
        ['The past says nothing about what customers will do next year.', 'It says something. People who have stayed for years will probably stay for another one. But everybody else can see that too.'],
        ['Cleaning pools is too dull a business for a stock pitch.', 'Dull is no fault. It may even help her, because fewer people look at it.'],
      ]),
      solution: solution('She has not heard a price.', [step('What does a share cost, and what is it worth? Without those two numbers it is praise.')]),
    }),
    ask({
      kind: 'number', seconds: 80,
      prompt: `So Yesenia writes down two versions of the next two years. In one, nothing much changes, and the company pays back debt. In the other, a hotel chain leaves and takes a fifth of [[EBITDA]] with it, and closing the depots that served the chain costs $25m after tax.\n\nCompanies like this one sell for ${PEERS} times EBITDA, and it has ${SHARES} million shares. What would one share be worth?`,
      show: [{ type: 'table', head: ['In two years', 'It goes well', 'It goes badly'], rows: [['EBITDA', $(WELL.ebitda), $(BADLY.ebitda)], ['Net debt', $(WELL.debt), $(BADLY.debt)]] }],
      fields: [
        field('good', 'One share, if it goes well', good, 'usd', { traps: [trap((PEERS * WELL.ebitda) / SHARES, 'That is before the debt. The lenders come first, and the shareholders get what is left.')] }),
        field('bad', 'One share, if it goes badly', bad, 'usd', { traps: [trap((PEERS * BADLY.ebitda) / SHARES, 'That is before the debt. The lenders come first, and the shareholders get what is left.')] }),
      ],
      hints: [`First the whole company, at ${PEERS} times EBITDA. Then take off the debt.`],
      solution: solution(`$${good} and $${bad}.`, [
        step('If it goes well.', `(${PEERS} * ${$(WELL.ebitda)} - ${$(WELL.debt)}) / ${SHARES}m = $${good}`),
        step('If it goes badly.', `(${PEERS} * ${$(BADLY.ebitda)} - ${$(BADLY.debt)}) / ${SHARES}m = $${bad}`),
        step('EBITDA is only a fifth lower, and the share is worth about half as much. In the bad case there is less money to pay back debt with, the closing costs take a part of it too, and the lenders still come first.'),
      ]),
    }),
    play({
      title: 'The same company at every price',
      text: `If it goes well, a share is worth $${good} in two years. If it goes badly, $${bad}. Last summer it cost $${SUMMER}. Move the price you pay, and watch what you could win or lose on each share.`,
      dials: [dial('price', 'You pay', 'usd', SUMMER, [9, 29, 1], 0)],
      work: ({ price }) => ({
        out: [out('If it goes well', good - price, { unit: 'usd', decimals: 0, strong: true }), out('If it goes badly', bad - price, { unit: 'usd', decimals: 0 })],
        say: atPrice(price),
      }),
      goal: {
        text: 'Find the highest price at which you could win twice as much as you could lose.',
        done: ({ price }) => price === TODAY,
        hint: 'At $19 you could win as much as you could lose. Go on from there.',
        after: `$${TODAY}, and that happens to be what a share costs today. Last summer it was $${SUMMER}. The pools were the same and so were the customers, but you could win $${good - SUMMER} and lose $${SUMMER - bad}. It was a great company both times.`,
      },
    }),
    ask({
      kind: 'order', seconds: 50, first: 'First', last: 'Last',
      prompt: 'Now she can pitch it. Renata wants to hear first whether she would buy it, and last what could go wrong. Put the five sentences in order.',
      items: [
        `“I’d buy it at $${TODAY}. In two years I think it’s worth $${good}.”`,
        '“It looks after pools for hotels and apartment buildings.”',
        `“It hardly grows, so people pass it by. They miss that it pays back ${$(PAID_BACK)} of debt a year.”`,
        `“At ${PEERS} times EBITDA, less the debt that is left, that makes $${good} a share.”`,
        `“If a hotel chain leaves, EBITDA falls by a fifth, and it’s worth $${bad}.”`,
      ],
      solution: solution('The price, the company, what people miss, the math, what could go wrong.', [step('With the price in front, Renata listens to the rest to find out whether it holds up. With the price at the end, she spends half a minute waiting for it.')]),
    }),
    ask({
      kind: 'recall', talk: 45, seconds: 75,
      prompt: 'Your turn, out loud. “Pitch me a stock.” Use the pool company, or one of your own.',
      points: [
        { id: 'price', must: true, text: 'Starts with buy or sell, what it costs, and what it is worth.' },
        { id: 'miss', must: true, text: 'Says what other people miss about it.' },
        { id: 'math', must: true, text: 'Shows how you got to your number.' },
        { id: 'wrong', must: true, text: 'Says what could go wrong, with a number.' },
        { id: 'does', text: 'Says in one sentence what the company does.' },
      ],
      solution: solution(`This is Yesenia’s. “I’d buy a company that looks after swimming pools. It costs $${TODAY}, and in two years I think it’s worth $${good}. It hardly grows, so nobody talks about it. What they miss is that it pays back ${$(PAID_BACK)} of debt a year, and that leaves more of the company for the shareholders. Others like it sell for ${PEERS} times EBITDA. At that price, less the debt that’s left, I get $${good}. If a big hotel chain leaves, I get $${bad}. So I could win $${good - TODAY} or lose $${TODAY - bad}. I think the chains will stay, because nobody wants to close a pool in July.”`, [step('The numbers say what she could win or lose. Her last sentences say which of the two she expects, and why. She never had to say that it is a great company.')]),
      follow: [
        { ask: '“Now argue against it.”', answer: `Take the bad case, and its number: “If a chain leaves, closing its depots costs money as well, so the company can hardly pay back any debt, and a share is worth $${bad}.” A recession would hurt any company, so name what would hurt this one. Then say what you have not checked.` },
        { ask: '“If it’s that cheap, why hasn’t somebody bought it?”', answer: `Give a reason that can be checked: “All of its shares together cost ${$(TODAY * SHARES)}. A big fund can’t buy enough of them to matter.” And say that you may be the one who is missing something.` },
        { ask: '“What are you watching in the markets right now?”', answer: 'One thing, looked up that morning: what moved, which way, and what it means for the companies this bank works with. If they ask how you keep up, say what you really do, even if it is small: “One paper, fifteen minutes before class.”' },
      ],
    }),
    text('**One small thing to do.** Think of a listed company whose customers you know, because you are one of them or because you serve them. Look up what a share costs today. Then write one sentence: what do most people get wrong about this company?\n\nThe rest can wait until tomorrow. The debt and the number of shares are in its latest [[10-K]].'),
    keep('A great company can be a bad stock at the wrong price. Say what it costs, what you think it is worth, and what would prove you wrong.'),
  ],
};
