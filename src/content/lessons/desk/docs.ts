/** Selling a company that nobody may name. How two harmless clues become a name, and what a buyer gets to see at each step. */
import { ask, dial, keep, options, out, play, scene, solution, step, text, type Lesson } from '~/learn/kit';

/** A made-up country with 240 makers of boat trailers. Each clue leaves one company in so many. */
const MAKERS = 240;
const PLACES = [{ says: '', leaves: 1 }, { says: ' on the Gulf Coast', leaves: 6 }, { says: ' in Alabama', leaves: 24 }, { says: ' in Pine Ferry, Alabama', leaves: 240 }];
const SIZES = [{ says: '', leaves: 1 }, { says: 'about 300 employees', leaves: 5 }, { says: '312 employees', leaves: 240 }];
const fits = (place: number, size: number): number => Math.max(1, Math.round(MAKERS / PLACES[place].leaves / SIZES[size].leaves));
const line = (place: number, size: number): string => `A maker of boat trailers${PLACES[place].says}${size ? `${place === 3 ? ',' : ''} with ${SIZES[size].says}` : ''}.`;

/** Lines for a first page. The ones that give a company away can each be searched for. */
const FINE = ['In business for more than forty years', 'Sales of about $50m, higher every year', 'Sells through more than 200 dealers', 'A third of sales comes from parts and repairs', 'The managers would like to stay'];
const GIVES_AWAY: [line: string, why: string][] = [
  ['Founded in 1974 by two brothers', 'A year and a story like that are easy to search for. “More than forty years” says enough.'],
  ['The only maker of airboat trailers in the region', 'If there is only one, that is its name. “One of a few” says enough.'],
  ['Named the state’s best exporter in 2024', 'The list of winners is public, and there is one for each year.'],
  ['Sales of $51.7m last year', 'An exact number may be in the local paper. “About $50m” says enough.'],
  ['Trailers for the Coast Guard since 1998', 'Government contracts are public, and anybody can search them.'],
];

export const lesson: Lesson = {
  id: 'desk.docs',
  title: 'How do you sell a company without saying which one?',
  blurb: 'Write the one line that forty strangers may read, and decide who gets to see the rest.',
  minutes: 7,
  steps: [
    text('The owner of a company that makes boat trailers wants to sell it. You are allowed to help on one condition: nobody may find out. Not the staff, not the customers, and least of all the competitor across the road.\n\nTomorrow the first page goes to forty possible buyers. None of them has signed anything.'),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'How much do you put on that page?',
      options: options('The kind of business, the region, and round numbers.', 'A buyer can tell whether it fits, and nobody can tell which company it is.', [
        ['The name, with “strictly confidential” at the top.', 'Those words stop nobody. The buyers have not signed anything yet.'],
        ['Everything except the name, so that good buyers call.', 'With the town, the year and the exact sales, anybody can look up the name.'],
        ['Only that a company is for sale, and your phone number.', 'It is safe, and nobody calls. Buyers need to know whether it could be right for them.'],
      ]),
      solution: solution('What it does, roughly where, and roughly how big.', [step('This page is called a [[teaser]]. It is a page or two, it has no name on it, and it is there to find out who is interested.')]),
    }),
    play({
      title: 'Write the first line',
      text: `Say there are ${MAKERS} makers of boat trailers in the country. Each dial starts at saying nothing and ends at the exact answer.`,
      dials: [dial('place', 'Detail about the place', 'int', 0, [0, 3, 1]), dial('size', 'Detail about the size', 'int', 0, [0, 2, 1])],
      work: ({ place, size }) => {
        const left = fits(place, size);
        return {
          out: [out('Companies that fit', left, { unit: 'int', strong: true }), out('A blind guess is right', 1 / left, { unit: 'pct' })],
          say: `“${line(place, size)}” ${left === 1 ? 'Only one company fits, so you have told them the name.' : left < 5 ? 'Two companies fit. Everybody in the business knows both of them.' : left < 100 ? `It could be any of ${left} companies.` : `It could be any of ${left} companies, so no buyer can tell whether to call.`}`,
        };
      },
      goal: {
        text: 'Say something about the place and something about the size, and leave at least five companies that it could be.',
        done: ({ place, size }) => place > 0 && size > 0 && fits(place, size) >= 5,
        hint: 'Say both of them only roughly.',
        after: 'The Gulf Coast, about 300 employees: eight companies. Now try Alabama. Alone it leaves ten, and “about 300” alone leaves 48. Both together leave two. Each clue is harmless alone, and the two of them are nearly a name. So read the lines of a page together.',
      },
    }),
    ask((rng) => {
      const [bad, why] = rng.pick(GIVES_AWAY), right = bad.startsWith('Sales') ? FINE.filter((x) => !x.startsWith('Sales')) : FINE;
      return {
        kind: 'choice', seconds: 30,
        prompt: 'The rest of the page. Dana circles one of these lines in red. Which one?',
        options: options(bad, why, rng.some(right, 3).map((x): [string, string] => [x, 'Many companies could write that line.'])),
        solution: solution(`“${bad}.”`, [
          step('Paste each line into a search engine. If the company comes up, the line goes.'),
          step('Then look at the file itself. Its name, its author and an old comment can all have the real name in them.'),
        ]),
      };
    }),
    scene(
      ['hollis', 'A buyer called me an hour after it went out. “Hollis, I know exactly who this is.”'],
      ['theo', 'What did you tell him?'],
      ['hollis', 'That I can’t say yes and I can’t say no, and that he is welcome to sign the [[NDA]]. Then I told the team, because if one has guessed, others may have too.'],
      ['dana', 'The NDA is his promise to keep it private and to use it for nothing but this deal. Nobody gets the name before they sign.'],
    ),
    ask({
      kind: 'sort', seconds: 50,
      prompt: 'Buyers who sign get the [[CIM]], the full book about the company. When does a buyer first see each of these: on the first page, in the book, or never?',
      bins: [{ id: 'page', label: 'First page' }, { id: 'book', label: 'Book' }, { id: 'never', label: 'Never' }],
      cards: [
        { text: 'Sales of about $50m', bin: 'page', why: 'Rounded, so it tells them the size and nothing else.' },
        { text: 'The company’s name', bin: 'book', why: 'The first thing they get for signing.' },
        { text: '“Customer A is 18% of sales”', bin: 'book', why: 'They have to know that one customer is so big. Its real name often comes later, when few buyers are left.' },
        { text: 'What the managers expect for the next few years', bin: 'book', why: 'Buyers build their first offer on the forecast.' },
        { text: 'What the other buyers have offered', bin: 'never', why: 'They may know that there are others. The numbers stay with you and the owner.' },
        { text: 'The least the owner would take', bin: 'never', why: 'Say it once, and nobody offers more.' },
      ],
      solution: solution('Each step shows more, to fewer people.', [step('There is normally no asking price in the book either. Leave it out, and each buyer has to say what the company is worth to them.')]),
    }),
    ask({
      kind: 'match', seconds: 50,
      prompt: 'The book often runs to fifty pages or more. Each part answers something that a buyer is thinking. Which part answers which?',
      pairs: [
        { left: 'Should I keep reading?', right: 'Summary and reasons to buy' },
        { left: 'What if the biggest one leaves?', right: 'Customers' },
        { left: 'Who runs it, and are they staying?', right: 'People' },
        { left: 'Is it growing, and who else is in it?', right: 'Industry' },
        { left: 'What does it earn in a normal year?', right: 'Results and forecast' },
      ],
      solution: solution('Summary, customers, people, industry, numbers. The business itself comes right after the summary.', [step('You draft most of it, and the numbers take longest. Every figure has to match the model, and everything unusual in [[EBITDA]] needs a reason and a proof.')]),
    }),
    ask({
      kind: 'choice', seconds: 35,
      prompt: 'The first offers are in. Four buyers are invited to spend a day with the managers. What do they get there that the book could not give them?',
      options: options('A look at the people, and answers to their own questions.', 'They would be working with these people. That cannot be judged from a book.', [
        ['The bad news that you left out of the book.', 'Then the book was not true. Bad news belongs in it, with an explanation, because buyers check everything later.'],
        ['The names of the other three buyers.', 'Those stay with you. It is enough to know that there are others.'],
        ['The price that the owner has in mind.', 'You want each of them to name a price. This day is there to make them name a higher one.'],
      ]),
      solution: solution('The people, and answers.', [step('The day is called a [[management presentation]]. Only those with good first offers are invited, and the company’s files are opened to them at about the same time. A competitor may have to wait for the most sensitive ones.')]),
    }),
    ask({
      kind: 'recall', talk: 40, seconds: 75,
      prompt: 'Your turn, out loud. “What goes into a CIM?”',
      points: [
        { id: 'who', must: true, text: 'It goes to buyers who have signed an NDA.' },
        { id: 'business', must: true, text: 'The business: what it sells, who buys it, who runs it, and its industry.' },
        { id: 'numbers', must: true, text: 'The numbers: past results and the managers’ forecast.' },
        { id: 'reasons', text: 'A summary at the front, with the reasons to buy.' },
        { id: 'price', text: 'There is normally no asking price in it.' },
      ],
      solution: solution('It’s the full book about a company that is for sale, and buyers get it once they’ve signed an NDA. It starts with a summary and the reasons to buy. Then what the company sells, who its customers are and who runs it. Then the industry. Then the numbers: usually about three years of results and a forecast, with everything unusual explained. There’s normally no price in it, because we want each buyer to name one.', [step('Who gets it, the business, the industry, the numbers, and no price.')]),
      follow: [
        { ask: 'And how is that different from a pitch book?', answer: 'A pitch book comes first, and it’s for the owner. It sells the bank: what your company might be worth, who might buy it, and why you should hire us. A CIM comes after we’re hired. It’s for buyers, and it sells the company.' },
        { ask: 'Nobody can know who it is. What do you put on the first page?', answer: 'What kind of business it is, the region, and sales and margins in round numbers. Two or three reasons why it’s a good business, and who to call. Then I’d search for each line, to see whether the company comes up.' },
        { ask: 'Would you send that page to the biggest competitor?', answer: 'Only if the owner says so. It may pay the most, and it can do the most harm, by calling customers and staff. Some owners leave it out, or bring it in late.' },
      ],
    }),
    keep('Each document says more than the one before, and fewer people get it. On the first page, read all the clues together, because two harmless ones can add up to a name.'),
  ],
};
