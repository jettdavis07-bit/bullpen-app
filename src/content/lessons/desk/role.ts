/** One evening at Theo's desk. Four people want something, it does not all fit, and what matters is the hour at which you say so. */
import { many } from '~/drills/kit';
import { ask, dial, keep, options, out, play, scene, solution, step, text, type Lesson } from '~/learn/kit';

/** Hours of work. The list and the comments fill the evening from six until one, and the pages do not fit. */
const LIST = 2, COMMENTS = 5, PAGES = 3, HOME = 10;
/** The other team's analyst does a page an hour and goes home at ten. */
const help = (at: number) => { const left = Math.max(0, HOME - at), done = Math.min(PAGES, left); return { left, done, missing: PAGES - done }; };

export const lesson: Lesson = {
  id: 'desk.role',
  title: 'Four people want something by morning. Whose goes first?',
  blurb: 'One evening at an analyst’s desk: who asks for what, and what to do when it does not all fit.',
  minutes: 7,
  steps: [
    text('Theo is on a plane tonight, so his desk is yours. It is six on a Tuesday evening. The meetings are over, and four messages come in at once.'),
    scene(
      ['hollis', 'When you have a moment, could I get one page on the pump company? I am having lunch with the owner.'],
      ['renata', 'I need the buyer list. Who called back, who didn’t, who signed.'],
      ['dana', 'My comments on the sale book are on your desk. There are forty.'],
      ['theo', 'Boarding now. I promised another team three pages for their pitch, and I forgot. Could you?'],
    ),
    ask({
      kind: 'choice', seconds: 25,
      prompt: 'Whose do you start on?',
      options: options('Nobody’s yet. I ask all four by when, and what for.', 'Not one of them said when. It takes two minutes to ask, and the answers decide the whole evening.', [
        ['Hollis’s. He is the most senior person here.', 'His title tells you who is asking. It does not tell you when he needs it.'],
        ['Dana’s. Forty comments will take the longest.', 'Long jobs do need an early start. But she may want them back tonight, or on Friday, and you don’t know which.'],
        ['Renata’s. She sounds as if she is in a hurry.', 'She sounds like that on quiet days, too. Ask her by when.'],
      ]),
      solution: solution('Ask first: by when, and what for.', [step('“For the call at eight” and “so I can look at it tomorrow” are different deadlines. People often forget to say which one they mean.')]),
    }),
    ask({
      kind: 'order', seconds: 45, first: 'First', last: 'Last',
      prompt: 'Ten minutes later you have all four answers, and you have written down how long each job takes. Put them in the order you will do them.',
      items: [
        `The buyer list, ${LIST} hours. Renata has the client on the phone at 7:30 a.m.`,
        `The forty comments, ${COMMENTS} hours. Dana reads the book again at 8 a.m.`,
        `The three pages, ${PAGES} hours. The other team prints its pitch at 9 a.m.`,
        'The page on the pump company, 2 hours. Hollis has his lunch on Friday.',
      ],
      hints: ['Leave the titles out of it. What is needed first?'],
      solution: solution('The list, the comments, the three pages, and Hollis’s page last.', [
        step('The most senior person comes last here, and he would tell you the same. His lunch is on Friday.'),
        step('When two jobs are due at the same time, the one that a client is waiting for goes first.'),
      ]),
    }),
    play({
      title: 'It does not all fit',
      text: `The list and the comments keep you busy from six until one in the morning, and then you have to sleep. That leaves three pages, at an hour each, and nobody to make them.\n\nThe other team has an analyst of its own. She is free tonight and goes home at ten. Move the hour at which you tell them.`,
      dials: [dial('at', 'You tell them at (p.m.)', 'int', 11, [6, 11, 1])],
      work: ({ at }) => {
        const { left, done, missing } = help(at);
        return {
          out: [out('Hours she can still help', left, { unit: 'int' }), out('Pages she finishes', done, { unit: 'int' }), out('Pages missing', missing, { unit: 'int', strong: true })],
          say: left > PAGES ? 'She finishes all three pages and still has an hour to spare.'
            : left === PAGES ? 'She has exactly the three hours that the pages take.'
              : left ? `She finishes ${many(done, 'page')} and goes home. ${missing === 1 ? 'One is' : 'Two are'} missing in the morning.`
                : 'She has gone home. All three pages are missing in the morning, and there is nobody left to ask.',
        };
      },
      goal: {
        text: 'Find the latest hour at which all three pages still get done.',
        done: ({ at }) => at === HOME - PAGES,
        hint: 'She goes home at ten, and three pages take three hours.',
        after: 'Seven. The amount of work is the same all evening. What runs out is the time in which somebody else can help. So add up the hours first, and say early what will not fit.',
      },
    }),
    ask({
      kind: 'choice', seconds: 35,
      prompt: 'It is twenty past six. Which message do you send to the other team?',
      options: options('“I’m busy until one, and your three pages are three more hours. Could your analyst take them? I can send her what Theo has.”', 'It says what is missing and how much, and it comes with a way out. They can answer in one word.', [
        ['“No problem, you’ll have all three pages in the morning. I’ll get to them as soon as I’m done with the rest of tonight’s work.”', 'You have added it up, and it is not true. They find out in the morning, when it is too late to do anything about it.'],
        ['“Sorry, I’m completely buried tonight and won’t get to your pages. Theo should never have promised them to you.”', 'They hear it early, which is good. But there is no number in it and no way out, and it blames somebody.'],
        ['“Just so you know, tonight might get a little tight. I’ll do my best with your pages and keep you posted as I go.”', 'Nobody can do anything with “a little tight.” Say how many hours are missing, and what you suggest.'],
      ]),
      solution: solution('The one with the hours in it, and a way out.', [step('If neither side can move, you do not have to choose between two bosses yourself. Take it to the [[staffer]], who decides who works on what.')]),
    }),
    scene(
      ['renata', 'Why not just stay up and do all of it?'],
      ['dana', 'Because I have read what people send at five in the morning. I would much rather get the message at six in the evening.'],
      ['hollis', 'I have waited for a good many pages. The ones I remember are those that nobody told me would be late.'],
    ),
    ask({
      kind: 'match', seconds: 45,
      prompt: 'Dana’s forty comments are not all hers. Four people wrote on this page. Who wrote which?',
      pairs: [
        { left: '“This sales number isn’t in the filing. I’ll find out where it came from.”', right: 'Theo, analyst' },
        { left: '“You fixed the margin here. Page 3 still has the old one.”', right: 'Dana, associate' },
        { left: '“Their board meets on Thursday, so they get this on Wednesday at noon.”', right: 'Renata, vice president' },
        { left: '“His brother owns half of it. Start with what the brother worries about.”', right: 'Hollis, managing director' },
      ],
      hints: ['One of them has known the owner for years. One runs the deal from day to day.'],
      solution: solution('Each of them looks at the same page with a different question.', [
        step('Work comes down this chain, and it gets checked on the way back up.', undefined, {
          type: 'table', head: ['Who', 'What they ask about your page'],
          rows: [['Analyst', 'Is every number right?'], ['Associate', 'Does it all agree, and is it what was asked for?'], ['Vice president', 'Is it what this client needs this week?'], ['Managing director', 'Will it win the client, or keep them?']],
        }),
      ]),
    }),
    ask({
      kind: 'sort', seconds: 45,
      prompt: 'That was one evening. Now a whole week. It is mostly numbers, pages and lists. Which is which?',
      bins: [{ id: 'numbers', label: 'Numbers' }, { id: 'pages', label: 'Pages' }, { id: 'lists', label: 'Lists' }],
      cards: [
        { text: 'Trace a sales figure back to the filing it came from', bin: 'numbers', why: 'A figure that nobody can trace cannot be used.' },
        { text: 'Add a year to the forecast', bin: 'numbers', why: 'The [[model]] is yours to keep up to date.' },
        { text: 'Work through Dana’s forty comments', bin: 'pages', why: 'You fix them, she reads it again, and more come back.' },
        { text: 'Tell Hollis on one page who he is having lunch with', bin: 'pages', why: 'It is called a profile, and you will make many.' },
        { text: 'Note which buyers have signed and which have not', bin: 'lists', why: 'Renata will ask, and the answer has to be right today.' },
        { text: 'Ask the client for the files that are still missing', bin: 'lists', why: 'Somebody has to know what is missing. That is you.' },
      ],
      solution: solution('Getting numbers right, making pages, and keeping track.', [step('That is also a good answer to “What do you think you’d be doing here all day?”')]),
    }),
    ask((rng) => {
      const list = rng.int(1, 3), model = rng.int(10, 11), both = many(list + model, 'hour');
      return {
        kind: 'recall', talk: 40, seconds: 75,
        prompt: `Your turn, out loud. “It’s six in the evening. I want a buyer list by eight tomorrow. Another team wants a model, also by eight. You can only finish one. What do you do?” You think the list takes ${many(list, 'hour')} and the model ${many(model, 'hour')}.`,
        points: [
          { id: 'early', must: true, text: 'You tell both of them now, before you start.' },
          { id: 'hours', must: true, text: `You say how long each one takes: ${list} and ${model}, so ${both} together.` },
          { id: 'order', text: 'You suggest an order, with a time for each.' },
          { id: 'why', text: 'You ask what each one is for, in case one of them can wait.' },
          { id: 'staffer', text: 'If neither can move, you take it to the staffer.' },
        ],
        solution: solution(`I’d ask what each one is for, because one of them may be able to wait. Then I’d tell both of you before half past six. The list is about ${many(list, 'hour')} and the model about ${many(model, 'hour')}, so together that’s ${both}, and I can’t do both of them well tonight. I’d suggest that I finish your list tonight and they get the model by two tomorrow afternoon. If that doesn’t work for either of you, I’d ask the staffer, because it isn’t for me to choose between you.`, [step('Ask what for, add up the hours, tell both, suggest an order.')]),
        follow: [
          { ask: 'What do you think you’d be doing here all day?', answer: 'Three things, mostly. Numbers: building the model, and tracing every figure to where it came from. Pages: the book, the pitches, and round after round of comments. And lists: who has signed, who has asked what, and what the client still owes us.' },
          { ask: 'You sent a page to the client an hour ago, and now you find a mistake in it.', answer: 'I tell the associate right away: what is wrong, what is right, and every page it is on. I get the corrected pages ready. How the client hears about it is not my decision.' },
          { ask: 'Your roommate asks what kept you up so late.', answer: '“The sale of a manufacturing company.” I don’t say which one, and I give no hints. If one of the companies is listed, a hint can even break the law.' },
        ],
      };
    }),
    keep('Before you start, ask what each job is for and add up the hours. Then say what will not fit while somebody can still help.'),
  ],
};
