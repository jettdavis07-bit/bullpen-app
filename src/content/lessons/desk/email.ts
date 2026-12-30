/** One email to a stranger, cut from a hundred words to the ones that do something. Then how many of them it takes, and what to do when somebody says yes. */
import { ask, dial, keep, options, out, play, scene, solution, step, type Block, type Lesson } from '~/learn/kit';

/** The draft, one sentence after another. Ms. Reyes, her firm and the sale are invented. */
const DRAFT: { says: string; stays: boolean; why: string }[] = [
  { says: 'I hope this email finds you well.', stays: false, why: 'It could go to anybody. It says nothing about you or about her.' },
  { says: 'I’m a sophomore studying finance in Lubbock, and I’d like to do the work you do.', stays: true, why: 'One line, and she knows who is writing: the year, the subject, the city.' },
  { says: 'I have followed your career for years.', stays: false, why: 'It is not true. If she asks about it on the call, you have nothing to say.' },
  { says: 'I read about the valve distributor your firm sold in May, and I’d like to know why a supplier bought it.', stays: true, why: 'This could only go to her, and it shows that you looked.' },
  { says: 'I know how busy you must be, so I understand if you have no time for me.', stays: false, why: 'It is kind, and it answers no for her. Ask, and let her decide.' },
  { says: 'Could I ask you about it in a fifteen-minute call next week?', stays: true, why: 'It is small, so it is easy to say yes to.' },
  { says: 'I’m free Tuesday and Thursday after two.', stays: true, why: 'Now she can answer in one word.' },
  { says: 'I’ve attached my resume and would be grateful for any openings this summer.', stays: false, why: 'It asks a stranger for the biggest thing first. She cannot give you a job by hitting reply.' },
];
const words = (s: string): number => s.split(/\s+/).length;
const said = (which: (x: (typeof DRAFT)[number]) => boolean): string => DRAFT.filter(which).map((x) => x.says).join(' ');
const ALL = said(() => true), SHORT = said((x) => x.stays);
/** Adults read about 238 words a minute (Brysbaert, 2019), which is four a second. */
const seconds = (s: string): number => Math.round(words(s) / 4);
const letter = (subject: string, body: string): Block => ({ type: 'table', rows: [['To', 'Ms. Reyes'], ['Subject', subject], ['Text', `Dear Ms. Reyes, ${body}`]] });
/** How much of the draft comes before the request. */
const BEFORE = words(said((x) => DRAFT.indexOf(x) < DRAFT.findIndex((y) => y.says.startsWith('Could I'))));

/** One in five answers the first email, and one in ten of the others answers a reminder. Both are guesses, and the lesson says so. */
const quiet = (reminders: number): number => 0.8 * 0.9 ** reminders;

export const lesson: Lesson = {
  id: 'desk.email',
  title: 'She gets fifty of these. Why would she answer yours?',
  blurb: 'Cut an email to a stranger down to what she needs, and know what to do when nobody writes back.',
  minutes: 6,
  steps: [
    {
      type: 'show',
      text: 'You want to talk to a banker you have never met. Ms. Reyes works at a small firm in Houston. It took you an hour to write this:',
      block: letter('Introduction', ALL),
    },
    ask({
      kind: 'choice', seconds: 25,
      prompt: 'She opens it on her phone, between two meetings. What is wrong with it?',
      options: options('Nearly half of it does nothing, and your question comes late.', `She reads ${BEFORE} words before she finds out what you want.`, [
        ['It says too little about you: your grades, your clubs, your jobs.', 'She can ask about those. The more you list, the later she finds out what you want.'],
        ['It is not formal enough for somebody so senior.', 'It is polite, and that is plenty. She is looking for what you want from her.'],
        ['Nothing. It is friendly, and everything is in there.', 'It is friendly. The good parts are hard to find between the others.'],
      ]),
      solution: solution('Nearly half of it could go.', [step(`People read about four words a second. This is ${words(ALL)} words, so it takes her ${seconds(ALL)} seconds, and there are forty-nine others.`)]),
    }),
    ask({
      kind: 'sort', seconds: 55,
      prompt: 'Go through it sentence by sentence. What stays, and what goes?',
      bins: [{ id: 'stays', label: 'Stays' }, { id: 'goes', label: 'Goes' }],
      cards: DRAFT.map((x) => ({ text: x.says, bin: x.stays ? 'stays' : 'goes', why: x.why })),
      hints: ['Four of them stay. For each one, ask what she would miss if it were gone.'],
      solution: solution('Four sentences stay.', [
        step('Who you are, why her, what you want, and when.', undefined, letter('Sophomore in Lubbock, question about the valve sale', `${SHORT} Thank you for reading this.`)),
        step(`The four of them are ${words(SHORT)} words, which is ${seconds(SHORT)} seconds. The subject line is plain, too, and it could only be yours.`),
      ]),
    }),
    play({
      title: 'And if she does not answer?',
      text: 'Many people won’t. Nobody can tell you your own number, so take a guess: one in five answers the first email. A week later you may send one reminder, and one in ten of the others answers that.',
      dials: [dial('people', 'People you write to', 'int', 1, [1, 15, 1]), dial('reminders', 'Reminders to each', 'int', 0, [0, 1, 1])],
      work: ({ people, reminders }) => {
        const none = quiet(reminders) ** people;
        return {
          out: [out('Answers to expect', people * (1 - quiet(reminders)), { unit: 'num' }), out('Chance of hearing nothing', none, { unit: 'pct', decimals: 0, strong: true })],
          say: none > 0.5 ? `You write to ${people === 1 ? 'one person' : `${people} people`}, and most likely you hear nothing. That says nothing about you.`
            : none >= 0.1 ? `You write to ${people} people, and at least one answer is more likely than none.`
              : `You write to ${people} people. It would be bad luck if nobody answered.`,
        };
      },
      goal: {
        text: 'Get the chance of hearing nothing below 10%.',
        done: ({ people, reminders }) => quiet(reminders) ** people < 0.1,
        hint: 'Ten people are almost enough. What does a reminder do?',
        after: 'Eleven people, or eight if you remind each of them once. Either way about two answer, and all the others stay quiet. That is what the numbers look like when it goes well. So write the next one before you know what happened to the last.',
      },
    }),
    ask({
      kind: 'choice', seconds: 30,
      prompt: 'A week has gone by, and Ms. Reyes has not answered. What do you send, in the same thread?',
      options: options('“I know it’s a busy time, so I’m putting this back at the top. I’d still love fifteen minutes when things are quieter.”', 'Two lines, no blame, and what you want is still in it.', [
        ['“I haven’t heard back from you, so I wanted to check whether you received the email I sent you last week.”', 'It is true, and it reads like a complaint. Now she has something to feel bad about.'],
        ['“Following up on this! I’ve attached my transcript as well, and a list of ten questions that I’d like to go through.”', 'The small request has become a big one. Keep it at fifteen minutes.'],
        ['Nothing. If she wanted to talk to me, she would have answered, and one more email would only annoy her.', 'No answer may only mean that she is busy. One reminder is polite. After that, write to somebody else.'],
      ]),
      solution: solution('Two lines, and what you want.', [step('Keep a list: name, firm, the day you wrote, the day to write again. Then you do not have to decide anything when you feel ignored.')]),
    }),
    ask({
      kind: 'order', seconds: 45, first: 'First', last: 'Last',
      prompt: '“Sorry, crazy week. Tuesday at three?” You have fifteen minutes with her. Put it in order.',
      items: [
        'Thank her, and say who you are in two sentences.',
        'Ask your three questions, the most important one first.',
        'Ask who else you should talk to.',
        'Say goodbye on time.',
        'That evening, thank her in writing for one thing she said.',
        'Two months later, tell her what you did with it.',
      ],
      hints: ['Four of these are on the phone. Two come after it.'],
      solution: solution('Thank her, ask, get one name, end on time, and write twice.', [
        step('The first question matters most, because the call may be cut short. “How did you get from accounting to this?” is a good one. Nobody can look that up.'),
        step('The name she gives you is your next email. It starts with “Ms. Reyes suggested that I write to you.”'),
      ]),
    }),
    scene(
      ['theo', 'I still have my list from college. Thirty-one names, and four of them talked to me.'],
      ['dana', 'And one of those four sat in on your interview.'],
    ),
    ask({
      kind: 'recall', talk: 25, seconds: 75,
      prompt: 'Your turn, out loud. “You want to talk to a banker you’ve never met. Read me the email you’d send.” Think of somebody real, and say only what is true of you.',
      points: [
        { id: 'who', must: true, text: 'Who you are, in one sentence.' },
        { id: 'why', must: true, text: 'Why this person: one thing they worked on, and what you want to know about it.' },
        { id: 'small', must: true, text: 'One small request, with a length and two times.' },
        { id: 'true', text: 'Every sentence is true, and you could talk about it on the call.' },
        { id: 'short', text: 'It takes you less than half a minute to read out.' },
      ],
      solution: solution(`“Dear Ms. Reyes, ${SHORT} Thank you for reading this.”`, [step('Who you are, why her, what you want, when. Then write the real one while you still have it in your head.')]),
      follow: [
        { ask: 'Hi, thanks for calling. So, how can I help?', answer: 'Thank you for making the time. I’m a sophomore studying finance, and I’d like to do this work. I have three questions, and the first one is how you got into it yourself.' },
        { ask: 'We’re ten people. We don’t really hire interns.', answer: 'I offer one small, useful thing: ten hours a week until May, on a list that nobody has time for. I bring one finished page of it. And I don’t offer to work for free. In the US a firm has to pay for work that is mainly for its own benefit.' },
        { ask: 'Now you work here. The client has changed its numbers, and your VP is in a meeting, reading email on her phone. What do you write?', answer: 'The point goes in the subject line: “Revised results cut EBITDA by $0.9m. Need your OK by 5.” Under it, the old number and the new one, what that does to the price, and which pages change. She can answer in one word.' },
      ],
    }),
    keep('Say who you are, why you are writing to this person, and ask for one small thing. Many people will not answer, so write to the next one and remind each of them once.'),
  ],
};
