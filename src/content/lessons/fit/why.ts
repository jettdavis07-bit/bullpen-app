/** You are the one who asked, and your notes have lost their names. Whose line is this? The same test works on the name of the bank. */
import type { Block } from '~/core/exercise';
import type { Rng } from '~/core/rng';
import { ask, field, keep, options, scale, scene, solution, step, text, trap, type Lesson } from './_kit';

const STUDENTS = [['Yesenia', 'Kept the books at a laundromat while it was being sold'], ['Minh', 'Stocked shelves at a pharmacy that a chain bought'], ['Colton', 'Weighed trucks at a grain elevator'], ['Joelle', 'Worked the night desk at a motel']];
const who: Block = { type: 'table', head: ['Who', 'What they did'], rows: STUDENTS };

/** What a made-up bank has sold lately. One line of business comes up most, and six of the eight clients are families. */
const LINES = [
  { name: 'repair companies', one: 'a repair company', sold: ['Pump repair', 'Crane repair', 'Forklift repair', 'Valve repair', 'Engine repair'] },
  { name: 'food companies', one: 'a food company', sold: ['Tortilla bakery', 'Sausage maker', 'Pecan sheller', 'Cheese maker', 'Hot sauce maker'] },
  { name: 'health companies', one: 'a health company', sold: ['Dental lab', 'Home nursing', 'Hearing aid shops', 'Eye clinics', 'Physical therapy'] },
];
const OTHERS = ['Sign maker', 'Bowling alleys', 'Pallet maker', 'Uniform rental', 'School buses'], NOT_FAMILY = ['Investment fund', 'Listed company'], DEALS = 8, FAMILIES = 6, SPOKEN: Record<number, string> = { 4: 'Four', 5: 'Five' };
function website(rng: Rng) {
  // The last deal is outside the line and no family sold it. So the families in the line are never two, the number of clients who are no family, and each wrong count is one mistake.
  const line = rng.pick(LINES), many = rng.int(4, 5), clients = [...rng.shuffle(Array.from({ length: DEALS - 1 }, (_, i) => (i < FAMILIES ? 'Family' : rng.pick(NOT_FAMILY)))), rng.pick(NOT_FAMILY)];
  const sold = [...rng.some(line.sold, many), ...rng.some(OTHERS, DEALS - many)], rows = rng.shuffle(sold.map((x, i) => [x, clients[i]])), both = rows.filter(([x, c]) => c === 'Family' && line.sold.includes(x)).length;
  return { line, many, rows, both };
}

export const lesson: Lesson = {
  id: 'fit.why',
  title: '“Why banking?” Could the next person say the same thing?',
  blurb: 'Sit on the other side of the table for five minutes, and find out which answers have a person in them.',
  minutes: 5,
  steps: [
    text('Today you are the one asking. Four students came in, and all of them got the same question: “Why do you want to do this?”\n\nYou wrote down some of what they said. Now it is five o’clock, and you see that you forgot to write down who said it.'),
    ask({
      kind: 'choice', fixed: true, seconds: 25, show: [who],
      prompt: 'The first line on your page says: “I want a steep learning curve, and to work with smart people.” Whose is it?',
      options: scale(['Minh’s', 'Joelle’s', 'Colton’s', 'I cannot tell'], 3, [
        'It would suit him. It would suit the other three as well.',
        'She may have said it. So may Yesenia, and nothing in the line tells them apart.',
        'He could mean every word of it. That does not make it his.',
        'All four could have said it, and so could anybody else who came in this week.',
      ]),
      solution: solution('Nobody can tell. It would fit all four of them.', [step('It is probably true. But you learned nothing about the person who said it, and tomorrow you will not remember who it was.')]),
    }),
    ask({
      kind: 'match', seconds: 45,
      prompt: 'Here are four other lines from the same page. Whose are they?',
      pairs: [
        { left: '“The buyer asked for three years of records, and all we had was a shoebox.”', right: 'Yesenia, the laundromat' },
        { left: '“They kept two people and changed everything else. I wanted to know what they had paid for.”', right: 'Minh, the pharmacy' },
        { left: '“Every driver at my window had to decide whether to sell that day or wait.”', right: 'Colton, the grain elevator' },
        { left: '“We were full by six, and the place across the road charged twice as much.”', right: 'Joelle, the motel' },
      ],
      solution: solution('You never met them, and you could place all four.', [step('Each line has something in it that happened to one person. None of these jobs was in finance, and that did not matter. What counts is that they were there, and noticed.')]),
    }),
    scene(
      ['theo', 'When I applied, I kept saying that I wanted to learn a lot. It was true.'],
      ['dana', 'It was true of everybody in the hallway. When did you last learn something fast that nobody had asked you to learn?'],
      ['theo', 'I spent a weekend finding out why a company had bought its own supplier.'],
      ['dana', 'Then say that.'],
    ),
    ask({
      kind: 'choice', seconds: 45,
      prompt: 'Two whole answers. Both start with something that happened. Whose is harder to argue with?',
      show: [
        { type: 'text', text: '**Minh:** “The pharmacy where I worked was bought by a chain. They kept two people and changed everything else, and I wanted to know what they had paid for. That is what I want to work on. I know I would love it, and I am ready to give it everything I have.”' },
        { type: 'text', text: '**Yesenia:** “I kept the books at a laundromat while it was being sold. The buyer asked for three years of records, and all we had was a shoebox, so the price came down. Since then I’ve asked three analysts what their week is like. A lot of it is checking, late at night. I did that with a shoebox, and I’d like to get good at it.”' },
      ],
      options: options('Yesenia’s, because she went and asked what the work is like.', 'She names the hard part herself. Somebody who wants to know if she will stay already has an answer.', [
        ['Yesenia’s, because she has worked closer to finance.', 'A laundromat’s shoebox is not much closer than a pharmacy’s shelf. Look at what each of them did after the moment that got them interested.'],
        ['Minh’s, because he is more certain that he would love it.', 'He sounds sure, and he does not say what it is that he would love. Has he asked anybody?'],
        ['Minh’s, because a chain buying a pharmacy is a bigger deal.', 'The size of the deal says nothing about him. You want to know if he will still be here in a year.'],
      ]),
      solution: solution('Yesenia’s. She has a moment, what she did to find out more, and the hard part.', [step('Minh’s beginning is just as good as hers. What he can add by next week is the middle: two or three calls with people who do the work, and one thing they told him.')]),
    }),
    ask((rng) => {
      const { line, many, rows, both } = website(rng);
      return {
        kind: 'number', seconds: 60,
        prompt: 'Then comes the second question: “And why us?” The same test works here. Put another bank’s name into the answer, and see if it still sounds right.\n\nThis is what one bank’s website lists. Count before you praise anything.',
        show: [{ type: 'table', title: 'Its last eight deals', head: ['What was sold', 'Who hired the bank'], rows }],
        fields: [
          field('line', `How many were ${line.name}?`, many, 'int', { within: { abs: 0.1 }, traps: [trap(both, `Those are the ${line.name} that a family sold. Count all of them.`)] }),
          field('family', 'How often was the client a family?', FAMILIES, 'int', { within: { abs: 0.1 }, traps: [trap(both, `Those are only the families that sold ${line.one}. Count every family.`), trap(DEALS - FAMILIES, 'That is how often it was somebody else.')] }),
        ],
        hints: ['Go down one column at a time.'],
        solution: solution(`${many} ${line.name}, and ${FAMILIES} families.`, [
          step(`Now there is a sentence in it: “${SPOKEN[many]} of your last eight deals were ${line.name}, and in six of the eight you worked for a family.” Put another bank’s name in, and it is wrong.`),
          step('Then add what it has to do with you. “You have a great culture and a strong reputation” works for every bank there is, so it answers nothing.'),
        ]),
      };
    }),
    ask({
      kind: 'recall', talk: 45, seconds: 70,
      prompt: 'Your turn, out loud, about you. “Why investment banking?” If you can, add why this bank.',
      points: [
        { id: 'moment', must: true, text: 'Starts from something that happened to you.' },
        { id: 'work', must: true, text: 'Gives a reason about the work itself: deals, what companies are worth, owners who sell.' },
        { id: 'check', must: true, text: 'Says what you did to find out what the job is like.' },
        { id: 'hard', text: 'Names the hard or dull part before they do.' },
        { id: 'us', text: 'Says one thing about the bank that is not true of the next one.' },
      ],
      solution: solution('This is Yesenia’s. “I kept the books at a laundromat while it was being sold. The buyer asked for three years of records, and all we had was a shoebox, so the price came down. I want to do that work properly, before the buyer asks. I’ve talked to three analysts since. A lot of it is checking, late at night, and I still want it. And six of your last eight clients were families, so I think I’d meet more people with a shoebox.”', [step('A moment, the work, what she did to find out, the hard part, and one thing she counted.')]),
      follow: [
        { ask: '“Wouldn’t you rather be at one of the big banks?”', answer: 'If you applied to some, say so. Then name one thing you would get here, as a task: seeing a whole sale, from the first meeting to the closing. And say what you would give up, such as a name that everybody knows.' },
        { ask: '“Where do you see yourself in five years?”', answer: 'Be exact about the near part and honest about the far one. Yesenia could say: “In two years I’d like to be the person you hand a shoebox to. After that I still want to work with owners. Further out I’d be guessing.”' },
        { ask: '“Why not consulting?”', answer: 'Say something fair about it first. Then a real difference: a consultant is asked for an answer, and a banker stays with a deal until somebody signs. Say which of the two suits you, and how you know.' },
      ],
    }),
    text('**One small thing to write down.** Open Interviews, then Your stories, then “Why banking”. Fill in only the first box: when did a deal, a price or a company first make you curious? One true sentence is enough for today.'),
    keep('Put somebody else’s name on your answer. If it still sounds right, ask yourself “when?” and say what happened.'),
  ],
};
