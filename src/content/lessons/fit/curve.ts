/** Joelle’s answer about her C is good for four sentences, and then it goes on. The reader says where she should have stopped. */
import { ask, keep, options, scale, scene, solution, step, text, type Lesson } from './_kit';

const SAID = [
  'I earned that one.',
  'I was working four nights a week and thought I could catch up on Sundays.',
  'I couldn’t, and I asked for help only after the second exam.',
  'The next semester I worked two nights, saw the professor every week, and got an A minus in the class that builds on it.',
  'The professor is known as a hard grader, though.',
  'About half of the class got a C or lower.',
  'And one grade doesn’t really say much about a person.',
];

export const lesson: Lesson = {
  id: 'fit.curve',
  title: 'You got a C. What do you say when they ask?',
  blurb: 'Four sentences, about twenty seconds, and then the hard part, which is to stop talking.',
  minutes: 5,
  steps: [
    text('Almost everybody has one question they hope nobody asks. It may be a grade, an empty summer, or a school that nobody in the building has heard of.\n\nJoelle’s is a C in statistics. It is on her transcript, so somebody may ask. The first time it happened, she had an answer, and she kept going.'),
    ask({
      kind: 'choice', fixed: true, seconds: 45,
      prompt: '“You got a C in statistics. What happened?” This is what Joelle said, one sentence at a time. Where should she have stopped?',
      show: [{ type: 'text', text: SAID.map((s, i) => `${i + 1}. “${s}”`).join('\n') }],
      options: scale(['After 1', 'After 3', 'After 4', 'After 7, as she did'], 2, [
        'It is honest, and it takes two seconds. But she did something about it, and nobody would hear that.',
        'Now they know what went wrong. They will wonder whether it could happen again.',
        'Her part in it, what she changed, and what shows that it worked. That is everything they wanted to know.',
        'The last three may all be true. But they take back the first one. She earned it, then the professor did it, and then it did not count.',
      ]),
      solution: solution('After the fourth.', [step('In four sentences she says what was her fault, what she changed, and what shows that it worked. In the next three she looks for somebody else to blame.')]),
    }),
    scene(
      ['dana', 'I can read. I know what grade you got. I want to hear how you talk about something that was your fault, because one day it will be a number on one of my pages.'],
      ['renata', 'One reason explains it. By the third one I have stopped believing the first.'],
      ['theo', 'The quiet afterward is the hard part. I used to fill it, and nothing I said in there ever helped.'],
    ),
    ask({
      kind: 'choice', seconds: 35,
      prompt: 'Minh got his C last semester. He has no better grade to show yet, so he needs another last sentence. Which one would you believe?',
      options: options('“I’ve been through the whole book again since. Ask me something from it.”', 'He did something about it, and they can find out right now whether it is true. He has to be ready, because they may well ask.', [
        ['“I’ve learned my lesson, and I can promise you it won’t happen again.”', 'He means it. But a promise is about next year, and they cannot check it today. What has he done since?'],
        ['“I’ve always been better at real work than at sitting in an exam.”', 'That may be so. They have only seen the exam, so what can he show them?'],
        ['“It was really closer to a C plus, if you look at the exams.”', 'The transcript says C. Now there are two things to ask about, and the second one is worse.'],
      ]),
      solution: solution('The one they can check.', [step('If there is no better grade yet, offer something you can do today. And do it before you say it, so that it is true.')]),
    }),
    ask({
      kind: 'sort', seconds: 55,
      prompt: 'It works for other questions too. Yesenia hears: “There is nothing here for last summer. What were you doing?” What belongs in her answer?',
      bins: [{ id: 'part', label: 'Her part' }, { id: 'since', label: 'Since then' }, { id: 'out', label: 'Leave out' }],
      cards: [
        { text: '“Not much, and I’d like it back.”', bin: 'part', why: 'It is short, and it is true. Nobody can find her out afterward.' },
        { text: '“I applied in March, heard no by May, and had no other plan.”', bin: 'part', why: 'One reason, and she is the one who had no plan.' },
        { text: '“Since September a friend and I have studied two evenings a week.”', bin: 'since', why: 'She changed something, and you can picture it.' },
        { text: '“We’ve done 24 so far.”', bin: 'since', why: 'A number they can ask about. It shows that she kept it up.' },
        { text: '“I took some time for my personal development.”', bin: 'out', why: 'What does that mean? They will ask, and she has no answer.' },
        { text: '“It was a bad year for summer jobs.”', bin: 'out', why: 'It may have been. It does what the hard grader did for Joelle: it moves the fault to somebody else.' },
      ],
      solution: solution('What was her part, and what she has done since. Then she stops.', [step('An empty summer is a small thing. A story that covers one up is a bigger one.')]),
    }),
    ask({
      kind: 'recall', talk: 20, seconds: 60,
      prompt: 'Your turn, out loud. Think of the question you hope nobody asks you. Answer it in about twenty seconds. Then count to three without saying a word.',
      points: [
        { id: 'part', must: true, text: 'Starts with your own part in it.' },
        { id: 'change', must: true, text: 'Says what you changed, so that somebody can picture it.' },
        { id: 'shows', must: true, text: 'Gives something that shows it, or that they can check.' },
        { id: 'stop', must: true, text: 'Stops there. You left the quiet alone.' },
      ],
      solution: solution(`This is Joelle’s, a week later. “${SAID.slice(0, 4).join(' ')}”`, [step('They are the same words as before, without the last three sentences.')]),
      follow: [
        { ask: '“What’s your biggest weakness?”', answer: 'It has the same parts: a real one, what it cost you, and what you do about it now. “I hold on to work too long. Once a whole weekend was wasted, because nobody had seen the mistake on page one. Now I send a rough version on the second day.”' },
        { ask: '“There’s somebody in the lobby with better grades. Why you?”', answer: 'Leave the other person alone: “I haven’t met them.” Then say two things about yourself that can be checked, such as a job you kept for two years, and name somebody who will vouch for you.' },
        { ask: '“We don’t usually hire from your school.”', answer: 'Don’t defend the school, and don’t say sorry for it. Say what you did: “Nobody comes to our campus, so I’ve called 14 people who do this work. Five called back.”' },
      ],
    }),
    text('**One small thing to do.** Open Interviews, then Your stories, and press “Write a story”. Choose “A mistake” as what it can answer, and fill in only the last box, “What you learned”. Two sentences are enough: what you do differently now, and what shows it.\n\nIf there is nothing to put there yet, that is worth knowing today. Do one thing about it this week, and then write it down.'),
    keep('Say what your part was, what you changed, and what shows it. Then stop, and let it be quiet.'),
  ],
};
