/** Minh fixed something at work and tells it so that nobody can see what he did. Find what is missing, share out the credit, and put it back together. */
import { ask, countOf, dial, keep, options, out, play, secondsOf, solution, step, text, type Lesson } from './_kit';

const FIRST = '“At the pharmacy where I worked, things kept expiring on the shelf. Every month there was a whole cart of it. So we talked about it, and we came up with a system, and everybody worked really hard on it. It went really well in the end, and I learned a lot about teamwork.”';

/** What happened, told with "we". Turned into "I" from the top, the first three are true. */
const WHO: { rest: string; note: string }[] = [
  { rest: 'saw that the same three brands were on the cart every month.', note: 'Now you know who noticed.' },
  { rest: 'moved whatever would expire within 90 days to the front.', note: 'Now you know what he did about it.' },
  { rest: 'showed our manager the three brands, and she ordered less of them.', note: 'Everything that was his says “I”, and the rest still says “we”.' },
  { rest: 'did the cold shelves at night.', note: 'That was Rosa, and she would be surprised to hear it.' },
  { rest: 'got the cart from $600 a month to under $100.', note: 'It took three people. He sounds like somebody who forgets who helped him.' },
];
const HIS = 3;

/** The second telling, one part after the other. Each is a multiple of five words, two seconds, so that the parts add up to the whole on the page. */
const PARTS: { part: string; says: string; /** The same with less in it, for putting in order on a phone. */ short?: string }[] = [
  { part: 'What was going on', says: 'At the pharmacy where I worked, we threw out a cart of expired stock every month, about $600 of it.' },
  { part: 'What the problem was', says: 'The same three brands were always on it, and it was nobody’s job to look.' },
  { part: 'What he did', says: 'I went along every shelf with a notebook and moved whatever would expire within 90 days to the front. Rosa, who worked nights, did the same for the cold shelves.', short: 'I went along every shelf with a notebook and moved whatever would expire within 90 days to the front.' },
  { part: 'What he did next', says: 'Then I showed our manager the three brands. She thought it was bad luck, so I brought the notebook, and she ordered less of them.', short: 'Then I showed our manager the three brands, and she ordered less of them.' },
  { part: 'How it ended', says: 'By May we threw out less than $100 a month.' },
  { part: 'What he would do now', says: 'Next time I’d ask the night shift first. Rosa noticed it a year before me.' },
];
const SECOND = PARTS.map((p) => p.says).join(' ');

export const lesson: Lesson = {
  id: 'fit.behav',
  title: '“Nice story. And how did it end?”',
  blurb: 'Minh fixed something at work, and nobody who hears about it can tell what he did. Help him tell it again.',
  minutes: 6,
  steps: [
    text(`Somebody says to Minh: “Tell me about a time you fixed something that was going wrong.” He has a true story for that, and this is how it comes out.\n\n${FIRST}`),
    ask({
      kind: 'choice', many: true, seconds: 30,
      prompt: 'He looks up, and he is finished. Which two things do you still not know?',
      options: [
        { text: 'What he did himself', correct: true, why: '“We” came up with it, and “everybody” worked hard. He may have done all of it, or none.' },
        { text: 'What was different afterward', correct: true, why: '“It went really well” says how he feels about it. Was the cart smaller? By how much?' },
        { text: 'What the problem was', why: 'He told you that. Things expired on the shelf, a whole cart of them every month.' },
        { text: 'Where it happened', why: 'He told you that too, and he did it well: a few words were enough.' },
      ],
      solution: solution('What he did, and how it ended. Those are the two things the question was about.', [step('Everybody who hears it has to ask, or gives up and goes to the next question.')]),
    }),
    text('So you ask him, and it turns out that he knows.\n\n**What did you do yourself?** “I went along every shelf with a notebook, and moved whatever would expire within 90 days to the front, so that it would sell first. And I showed our manager the three brands that came back every month.”\n\n**Who else was there?** “Rosa. She works nights, so she did the cold shelves.”\n\n**What was on that cart, in dollars?** “About $600 a month. By May it was under $100.”\n\nAll of that was true the first time as well. He had it in his head, and left it there.'),
    play({
      title: 'I, or we?',
      text: 'Here is what happened, in five sentences. At first all five say “we”. Move the dial, and one after another they say “I”.',
      dials: [dial('mine', 'Sentences that say “I”', 'int', 0, [0, WHO.length, 1])],
      work: ({ mine }) => ({
        out: [out('Things you know he did', Math.min(mine, HIS), { unit: 'int', strong: true }), out('Not his alone', Math.max(0, mine - HIS), { unit: 'int' })],
        say: mine === 0 ? `“We ${WHO[0].rest}” Was that Minh, or somebody else?` : `“I ${WHO[mine - 1].rest}” ${WHO[mine - 1].note}`,
      }),
      goal: {
        text: 'Make it as clear as you can what Minh did, and keep every sentence true.',
        done: ({ mine }) => mine === HIS,
        hint: 'Who did the cold shelves?',
        after: 'Say “I” for what you did, use a name for what somebody else did, and say “we” for how it ended. People say “we” to be polite. Here it hides the only thing they asked about.',
      },
    }),
    ask({
      kind: 'order', seconds: 60, first: 'First', last: 'Last',
      prompt: 'Now he tells it again. Put his sentences in order.',
      items: PARTS.map((p) => p.short ?? p.says),
      hints: ['What was going on, the problem, what he did, how it ended, and what he would do now.'],
      solution: solution('What was going on, the problem, what he did, how it ended, what he would do now.', [
        step(`With Rosa and the manager in it, it takes ${secondsOf(countOf(SECOND))} seconds, and about half of that is what he did. The same five parts work for every question that starts with “tell me about a time”.`, undefined, { type: 'table', head: ['Part', 'Seconds'], rows: PARTS.map((p) => [p.part, secondsOf(countOf(p.says))]), unit: 'int' }),
        step('Career offices call this STAR: situation, task, action, result. The last sentence is a fifth part, and it shows that something stayed with him.'),
      ]),
    }),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'Colton’s story has no number in it. He helped a ninth grader with math every Wednesday. How should he end it?',
      options: options('“He passed in May, and now his sister comes too.”', 'Two facts, and somebody could check both. That is as good as a number.', [
        ['“His grades went up by something like 40%.”', 'Nobody measured that. When they ask how he got to 40%, the whole story is in doubt.'],
        ['“It was a really rewarding experience for us both.”', 'It may have been. They asked what happened, and this is how it felt.'],
        ['“I think I really made a difference in his life.”', 'That is for the ninth grader to say. What did he do in May that he could not do in January?'],
      ]),
      solution: solution('With something that happened. A number is one kind of fact, and there are others.', [step('Never make a number up. Ask yourself what somebody else would have seen: who came back, what stopped going wrong, who asked for more.')]),
    }),
    ask({
      kind: 'recall', talk: 60, seconds: 75,
      prompt: 'Your turn, out loud, with something true. “Tell me about a time you fixed something that was going wrong.” A small one from a job, a class or your kitchen is fine.',
      points: [
        { id: 'scene', text: 'Says what was going on and what the problem was, in two or three sentences.' },
        { id: 'did', must: true, text: 'Says what you did yourself, step by step, with “I”.' },
        { id: 'end', must: true, text: 'Says how it ended, with a number or a fact.' },
        { id: 'others', text: 'Says who helped.' },
        { id: 'now', text: 'Ends with what you would do differently now.' },
      ],
      solution: solution(`This is Minh’s, the second time. “${SECOND}”`, [step('He did not have to make it bigger. He put back what he had left out.')]),
      follow: [
        { ask: '“How do you know it was you?”', answer: 'Minh could say: “I can’t be sure. Our manager ordered less, so part of it was her. But it started going down in the first month I checked the shelves.” Saying what you cannot prove makes the rest easier to believe.' },
        { ask: '“Tell me about a time you failed.”', answer: 'The same parts, and your own part in it comes early, in plain words. Pick something that cost you time, money or somebody’s trust. Then say what you changed, and how you know that it worked.' },
        { ask: '“Tell me about somebody who didn’t do their share.”', answer: 'Give facts about the work and no verdict on the person: “His section was empty on day ten.” Then say that you went to him first, and what changed after that.' },
      ],
    }),
    text('**One small thing to write down.** Open Interviews, then Your stories, and press “Write a story”. Give it a name, and fill in only the box called “How it ended”. If you cannot think of an ending, ask somebody who was there.'),
    keep('Say “I” for what you did and “we” for how it ended. The story is finished when there is a number or a fact at the end.'),
  ],
};
