/** A bet about birthdays. The quick answer is wrong, so test it on two people, then three, and change your mind out loud. One puzzle, slowly. */
import { cap, list } from '~/core/fmt';
import { ask, dial, field, keep, n, options, out, pct, play, scene, solution, step, text, trap, word, type Lesson, type Rng } from './_kit';

/** People on the floor, days in a year, and what each side puts on the table. */
const FLOOR = 30, DAYS = 365, BET = 20;
const pairs = (people: number): number => (people * (people - 1)) / 2;
/** The chance that at least two of them share a day, when every day is as likely as the next: 1 less the chance that nobody does. */
const match = (people: number, days = DAYS): number => 1 - Array.from({ length: people }, (_, i) => (days - i) / days).reduce((a, b) => a * b, 1);

export const lesson: Lesson = {
  id: 'math.teasers',
  title: 'Would you bet that 30 people all have different birthdays?',
  blurb: 'A puzzle where the first thought is wrong. Say it anyway, test it on something small, and change your mind out loud.',
  minutes: 6,
  steps: [
    text(`The interview is nearly over. Hollis looks through the glass at the floor. “Thirty people work out there. I bet you $${BET} that two of them have the same birthday.”\n\nHe puts a $${BET} bill on the table. “Do you take it?”`),
    ask({
      kind: 'choice', seconds: 25,
      prompt: 'First thought, no math. Do you take the bet?',
      options: options('No. He probably wins.', `He wins about ${pct(match(FLOOR), 0)} of the time. It does not feel like that, and this is why he offers the bet.`, [
        [`Yes. ${FLOOR} people and ${DAYS} days, so he wins about ${pct(FLOOR / DAYS, 0)} of the time.`, `${FLOOR} out of ${DAYS} is about the chance that one of them has your birthday. He did not say whose. Any two people will do.`],
        ['Yes. He would need about 180 people for an even chance.', 'That is half as many people as there are days. But he wins as soon as any two of them match each other, and that comes much sooner.'],
        ['It is a coin flip. Two of them match, or they do not.', 'There are two results, but nothing makes them equally likely. With only two people out there he would almost never win.'],
      ]),
      solution: solution(`No. With ${FLOOR} people he wins about ${pct(match(FLOOR), 0)} of the time.`, [
        step('If your first thought was 8%, keep it for a moment. A first answer may be wrong. What counts is that you test it.'),
      ]),
    }),
    scene(
      ['theo', `I said 8%, out loud. ${FLOOR} people, ${DAYS} days.`],
      ['renata', 'I don’t mind a wrong first answer. I mind one that nobody tests. What if there were only two people out there?'],
      ['theo', `Then it’s 1 in ${DAYS}. The first one can have any birthday, and the second one has to hit that day.`],
      ['hollis', 'And now a third one walks in.'],
    ),
    ask((rng) => {
      const mid = rng.pick([4, 5, 6]);
      return {
        kind: 'number', seconds: 40,
        prompt: 'Every pair of people is one chance to match. Count the pairs. Start with three people, where you can use your fingers.',
        fields: [
          field('three', 'Pairs among three people', pairs(3), 'int', { traps: [trap(6, 'You counted each pair from both sides. A with B is the same pair as B with A.'), trap(2, 'Those are the pairs with the new person in them. The first two are still a pair as well.')] }),
          field('mid', `Among ${word(mid)}`, pairs(mid), 'int', { traps: [trap(mid * (mid - 1), 'You counted each pair from both sides.')] }),
          field('all', `Among all ${FLOOR}`, pairs(FLOOR), 'int', { traps: [trap(FLOOR * (FLOOR - 1), 'You counted each pair from both sides. Take half.'), trap(FLOOR * FLOOR / 2, 'Nobody makes a pair with themselves, so each person has 29 others.'), trap(FLOOR - 1, 'Those are the pairs that one person is in.')] }),
        ],
        hints: ['A with B, A with C, and B with C.', `Each of the ${FLOOR} has ${FLOOR - 1} others to match. That counts every pair twice.`],
        solution: solution(`${pairs(3)}, ${pairs(mid)} and ${pairs(FLOOR)} pairs.`, [
          step('Three people are three pairs. Count them on your fingers.'),
          step(`For ${word(mid)}, each one has ${word(mid - 1)} others. That counts every pair from both sides, so take half.`, `(${mid} * ${mid - 1}) / 2 = ${pairs(mid)}`),
          step(`The same way for all ${FLOOR}. That is more pairs than there are days in a year.`, `(${FLOOR} * ${FLOOR - 1}) / 2 = ${pairs(FLOOR)}`),
        ], 'Before you trust a rule on 30, try it on three.'),
      };
    }),
    play({
      title: 'How many people does he need?',
      text: 'Let them walk in one at a time. Take every day of the year to be equally likely.',
      dials: [dial('people', 'People out there', 'int', 2, [2, 60, 1])],
      work: ({ people }) => {
        const p = match(people), c = pairs(people);
        return {
          out: [out('Pairs', c, { unit: 'int' }), out('Chance that two match', p, { unit: 'pct', strong: true }), out('Worth to you, on average', BET * (1 - 2 * p), { unit: 'usd' })],
          say: `${c === 1 ? `One pair, with 1 chance in ${DAYS}.` : `${n(c)} pairs, and each has 1 chance in ${DAYS}.`} ${p < 0.5 ? 'You would win this bet more often than he does.' : 'He would win this bet more often than you do.'}`,
          chart: { kind: 'bar', title: 'Who wins', unit: 'pct', labels: ['Hollis', 'You'], values: [p, 1 - p], highlight: 0 },
        };
      },
      goal: {
        text: 'Guess first. From how many people on does he win more often than you do?',
        done: ({ people }) => people === 23,
        hint: 'It is far smaller than 180.',
        after: `23 people. They make ${pairs(23)} pairs, or about ${n((10 * pairs(23)) / DAYS, 0)} pairs for every 10 days, and from there on a match is more likely than not. With ${FLOOR} people there are more pairs than days, and he wins ${pct(match(FLOOR), 0)} of the time. So count the pairs, and hold them against the days. You can do that out loud.`,
      },
    }),
    scene(
      ['hollis', 'And if I ask for the exact number?'],
      ['theo', `Then I turn it around and ask how often nobody matches. The second person has ${DAYS - 1} free days out of ${DAYS}, the third has ${DAYS - 2}, and so on for all ${FLOOR}. I multiply those, and ${pct(1 - match(FLOOR), 0)} is left. That is how often you lose.`],
    ),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'Theo said 8% in front of everybody. Now he knows better, and Hollis is still waiting with his $20. What should he say?',
      options: options(`“I take back the 8%. Any two can match, and ${FLOOR} people make ${pairs(FLOOR)} pairs. You probably win, so I pass.”`, 'It says what was wrong, why, and what he thinks now. It takes ten seconds.', [
        [`“I still say 8%. It is ${FLOOR} people over ${DAYS} days, and that is simple math.”`, 'It feels safer to stand by an answer. But he tested it, and the test said no.'],
        ['“Sorry, I’m bad at probability. I should have thought before I said anything.”', 'It is honest, but it leaves them with nothing. They want the better answer, and he has one.'],
        [`“${pct(match(FLOOR), 0)}. I knew that all along. I just wanted to start with something simple.”`, 'Everybody heard the 8%. A wrong number that is taken back is soon forgotten. One that is covered up makes people check all the others.'],
      ]),
      solution: solution('Take it back, say why, and give the new answer.', [
        step('“I take that back” is a full sentence. After it comes the reason, and then the new answer.'),
      ]),
    }),
    ask((rng: Rng) => {
      const [people, days, what, one, free] = rng.pick([[5, 12, 'were born in the same month', 'month', 'months'], [6, 12, 'were born in the same month', 'month', 'months'], [4, 7, 'were born on the same day of the week', 'day', 'days']] as const), p = match(people, days), left = Array.from({ length: people - 1 }, (_, i) => days - 1 - i), c = pairs(people);
      return {
        kind: 'recall', talk: 40, seconds: 80,
        prompt: `Renata has one more. Think out loud, and start with your first guess, even if you do not trust it. “There are ${word(people)} of us in this room. What are the odds that two of us ${what}?”`,
        points: [
          { id: 'small', text: `Tests the first guess on two people: 1 in ${days}.` },
          { id: 'pairs', must: true, text: `Counts the pairs: ${word(people)} people make ${c}, against ${days} ${free}.` },
          { id: 'odds', must: true, text: `Says that a match is more likely than not. The exact number is about ${pct(p, 0)}.` },
          { id: 'none', text: `Gets the exact number from the chance that nobody matches, about ${pct(1 - p, 0)}.` },
        ],
        solution: solution(`My first guess is ${word(people)} out of ${word(days)}. But that asks about one ${one} that you name, and here any two of us can match. So let me test it. With two people it’s 1 in ${days}, if every ${one} is equally likely. With ${word(people)} there are ${c} pairs, against ${days} ${free}. That’s more than seven for every ten, so a match is more likely than not. To be exact, I turn it around. The second person has ${left[0]} free ${free} out of ${days}, and after that it’s ${list(left.slice(1).map(String))}. Multiplied, that’s about ${pct(1 - p, 0)} for no match. So two of us match about ${pct(p, 0)} of the time.`, [
          step('The chance that nobody matches.', `${left.map((x) => `${x}/${days}`).join(' * ')} = ${pct(1 - p)}`),
          step('The chance that somebody does.', `1 - ${pct(1 - p)} = ${pct(p)}`),
        ]),
        follow: [
          { ask: 'How many of us would it take before you are certain?', answer: `${cap(word(days + 1))}. ${cap(word(days))} people could have a ${one} each, and the next one has to double up. For birthdays it takes 367 people, because of February 29.` },
          { ask: 'What would Hollis have to put up before you took his bet?', answer: `About $50 against my $${BET}. He wins ${n(100 * match(FLOOR), 0)} times in a hundred and I win ${n(100 - 100 * match(FLOOR), 0)}, so I need about two and a half times my own money just to come out even.` },
          { ask: 'It is twenty past four. What is the angle between the hands of the clock? Start talking, even if you do not see it yet.', answer: 'I don’t see it yet, so let me start at four o’clock, where it’s easy. The hour hand is on the 4. Twenty minutes later the minute hand gets there too, but the hour hand hasn’t waited. It’s a third of the way to the 5. There are 30 degrees between two numbers, so that’s 10 degrees.' },
        ],
      };
    }),
    keep(`Do not bet on it: with ${FLOOR} people there are ${pairs(FLOOR)} pairs, and somebody matches about ${pct(match(FLOOR), 0)} of the time. Say your first answer, test it on two or three people, and if it breaks, change it out loud.`),
  ],
};
