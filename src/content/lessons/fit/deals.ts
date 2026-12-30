/** Joelle reads one press release, sorts what it says from what she has to work out, and then gets asked six things in a row. */
import { $, ask, fact, facts, keep, options, solution, step, text, x, type Lesson } from './_kit';

/** In $ millions. The buyer washes sheets for hotels, and so does the family business it buys. */
const PRICE = 120, EBITDA = 12, SAVED = 4, PEERS = 8, BUYER = { ebitda: 48, debt: 96 };
const RELEASE = `“We are thrilled to announce an important step. We have agreed to buy a family-owned company that washes sheets and towels for 310 hotels, in three cities where we have plants of our own. We will pay ${$(PRICE)} in cash, all of it borrowed. Last year the company had EBITDA of ${$(EBITDA)}. By the end of the second year we expect to save ${$(SAVED)} a year, mostly by washing in fewer plants. The founder will support the transition.”`;
const paid = PRICE / EBITDA, withSavings = PRICE / (EBITDA + SAVED), alone = PEERS * EBITDA, extra = PRICE - alone, needed = extra / PEERS, before = BUYER.debt / BUYER.ebitda, after = (BUYER.debt + PRICE) / (BUYER.ebitda + EBITDA);

export const lesson: Lesson = {
  id: 'fit.deals',
  title: '“Tell me about a deal.” What if they ask a second question?',
  blurb: 'One press release and one evening. Get enough out of it to talk for five minutes.',
  minutes: 6,
  steps: [
    text('Joelle works nights at the front desk of a motel. Next week she talks to a bank with eleven people, which sells companies worth $20m to $150m. She wants to have one deal ready, and she has one evening to read about it.'),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'Which deal should she pick?',
      options: options('A $120m sale, two months old, in a business she has seen.', 'It is the size this bank works on, it is recent, and she can say something about it that was not in the paper.', [
        ['The biggest deal of the year, because everybody is talking about it.', 'So the person across the table has read about it too, and can ask her ten things she has not thought of.'],
        ['A famous one from her textbook, because its ending is known.', 'It is safe, and it shows that she can study. It does not show that she follows what is happening now.'],
        ['One that may be announced soon, so that she is ahead of everybody.', 'There is nothing to read yet. She could not say what it costs or why anybody wants it.'],
      ]),
      solution: solution('The one that is close to what the bank does, and close to her.', [step('It does not have to be famous. It has to be one that she can explain, and still talk about when the second question comes.')]),
    }),
    ask({
      kind: 'sort', seconds: 75,
      prompt: 'She finds one, and this is the press release. Below it are six things she could say about the deal. Did the companies say it, did she work it out, or is it a guess?',
      show: [{ type: 'text', text: RELEASE }],
      bins: [{ id: 'says', label: 'They said it' }, { id: 'work', label: 'Worked out' }, { id: 'guess', label: 'A guess' }],
      cards: [
        { text: 'The buyer borrows the whole price.', bin: 'says', why: 'It is in the third sentence.' },
        { text: `It pays ${paid} times EBITDA.`, bin: 'work', why: `${$(PRICE)} over ${$(EBITDA)}. The release gives both numbers and leaves the division to you.` },
        { text: `With all the savings, it pays ${withSavings} times.`, bin: 'work', why: `Add the ${$(SAVED)} to the ${$(EBITDA)} first, and then divide.` },
        { text: 'The savings will come on time.', bin: 'guess', why: 'The buyer expects them. That is a promise from somebody who wants the deal to look good.' },
        { text: 'The family sold because nobody wanted to take over.', bin: 'guess', why: 'It may well be so. The release does not say why, so begin with “my guess is”.' },
        { text: 'The founder is staying for now.', bin: 'says', why: 'It says that the founder will “support the transition”. It does not say for how long, and that would be a good question.' },
      ],
      solution: solution('They said two, two are worked out, and two are guesses.', [step('All three kinds belong in a good answer. Say which is which, before somebody asks. “I worked that out” and “that part is my guess” make the facts stronger.')]),
    }),
    ask({
      kind: 'rapid', seconds: 90,
      prompt: 'Joelle also looks up what listed companies like this one trade at, and what the buyer earned and owed before. Then she tells Renata about the deal, and Renata has six more questions. Answer them from her notes.',
      show: [facts([fact('Price', PRICE, 'usdm', 0), fact('EBITDA of the company it buys', EBITDA, 'usdm', 0), fact('Savings expected, a year', SAVED, 'usdm', 0), fact('Listed companies like it trade at', PEERS, 'x', 0), fact('The buyer’s own EBITDA', BUYER.ebitda, 'usdm', 0), fact('The buyer’s debt before the deal', BUYER.debt, 'usdm', 0)], 'Joelle’s notes')],
      items: [
        { ask: 'What multiple of EBITDA are they paying?', answer: paid, unit: 'x' },
        { ask: 'And if all the savings come?', answer: withSavings, unit: 'x' },
        { ask: 'What would it be worth by itself, at the multiple of the others?', answer: alone, unit: 'usdm' },
        { ask: 'So how much extra did they pay?', answer: extra, unit: 'usdm' },
        { ask: 'What do they have to save a year to earn that back, at the same multiple?', answer: needed, unit: 'usdm' },
        { ask: 'They had debt of 2 times EBITDA. What is it now, with the new company in it?', answer: after, unit: 'x' },
      ],
      solution: solution(`${x(paid)}, ${x(withSavings)}, ${$(alone)}, ${$(extra)}, ${$(needed)} a year, and ${x(after)}.`, [
        step('The price over EBITDA, first without the savings and then with them.', `${$(PRICE)} / ${$(EBITDA + SAVED)} = ${x(withSavings)}`),
        step('What it is worth by itself, and what they paid on top.', `${$(PRICE)} - ${PEERS} * ${$(EBITDA)} = ${$(extra)}`),
        step(`Each dollar saved a year is worth ${PEERS} dollars at that multiple. So they need ${$(needed)} of the ${$(SAVED)} they expect. Closing a plant costs money first, and that comes on top.`, `${$(extra)} / ${PEERS} = ${$(needed)}`),
        step('Old debt and new debt, over both companies’ EBITDA.', `(${$(BUYER.debt)} + ${$(PRICE)}) / (${$(BUYER.ebitda)} + ${$(EBITDA)}) = ${x(after)}`),
      ]),
    }),
    ask({
      kind: 'choice', seconds: 35,
      prompt: `Joelle thinks it is a good deal: they need ${$(needed)} of savings and expect ${$(SAVED)}. “What would change your mind?” asks Renata. Which answer is the best one?`,
      options: options('“If one hotel chain is half of its sales, and may leave when the owner changes.”', 'It names one thing, somebody could check it, and it would change the price.', [
        ['“If there is a recession, because then people stop traveling for a while.”', 'True, and it is true of every deal with a hotel in it. What could go wrong with this one?'],
        ['“If the buyer’s stock goes down on the day after the announcement.”', 'That tells you what others think. Which fact about the company would make them right?'],
        ['“Nothing would, because the savings are more than enough to pay for it.”', `Everything rests on savings that nobody has seen yet. If only ${$(needed / 2)} of them come, they overpaid.`],
      ]),
      solution: solution('A fact about this one company that would change what it is worth.', [step('Take a side, and say what would make you wrong. “It depends” is a fine first thought and a poor last word.')]),
    }),
    ask({
      kind: 'recall', talk: 50, seconds: 75,
      prompt: 'Your turn, out loud. “Tell me about a deal you’ve been following.” Use Joelle’s, or one of your own.',
      points: [
        { id: 'who', must: true, text: 'Says who is buying whom, and what each of them does.' },
        { id: 'price', must: true, text: 'Gives the price and a multiple.' },
        { id: 'why', must: true, text: 'Says why the buyer wants it.' },
        { id: 'view', must: true, text: 'Takes a side, with a reason.' },
        { id: 'pay', text: 'Says how it is paid for, and what to watch.' },
      ],
      solution: solution(`This is Joelle’s. “A listed company that washes sheets for hotels is buying a family business that does the same in three of its cities. It pays ${$(PRICE)}, or ${paid} times EBITDA. Others trade at about ${PEERS}, so it has to save ${$(needed)} a year to earn that back, and it expects ${$(SAVED)}, by washing in fewer plants. I think it will, because the hotels will stay. I work at a motel, and we have never changed laundries. A day without sheets is a day without guests. What I’d watch is the debt. All of it is borrowed, so it goes from ${before} times EBITDA to ${after}.”`, [step('Who, how much, why, what she thinks, what she would watch. The part about the motel is hers, and nobody else in the building can say it.')]),
      follow: [
        { ask: '“The company is private. So what multiple did they pay?”', answer: 'Often nobody says. Then give a range and how you got to it: “They paid $90m, and a trade magazine put its sales at $75m. If it keeps 12% to 15% of that as EBITDA, they paid 8 to 10 times. The margin is my guess.”' },
        { ask: '“Tell me about one of our deals.”', answer: 'Pick one from their website. Know what the company does and which side the bank was on. Say what you think was hard about it, call it a guess, and ask whether you are right.' },
        { ask: '“What does the press release leave out?”', answer: 'Who the biggest customers are, how long the founder stays, and how many others wanted to buy it. Say which one could change the price the most.' },
      ],
    }),
    text('**One small thing to do.** Find one deal tonight and read only the press release. Write six lines: who buys whom, what they do, the price, the multiple, how it is paid for, and what you think.\n\nThe bank’s own website is a good place to look, and so is the local business paper. If the buyer is a listed company, search the SEC’s free database, EDGAR.'),
    keep('Take a deal that is close to the bank and close to you. Know what the release says, work out what it leaves to you, and call a guess a guess.'),
  ],
};
