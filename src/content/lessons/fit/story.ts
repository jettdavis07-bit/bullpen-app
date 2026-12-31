/** Colton's answer takes two minutes, and the reason he came is at the very end. Find it, then cut what does not lead to it. */
import { ask, clock, countOf, dial, keep, options, out, play, scene, secondsOf, solution, step, text, type Lesson } from './_kit';

/** Everything he says, in the order he says it. `stays` marks what leads to the last sentence, and names the part of an answer it is. */
const SAID: { says: string; card: string; why: string; stays?: string }[] = [
  { says: 'I was born in Amarillo, and when I was four we moved to a farm town about an hour south. I’m the middle one of three. My dad drives a truck, and my mom teaches second grade.', card: 'Born in Amarillo, the middle one of three', why: 'It is a friendly way to begin, and nothing later in the answer needs it.' },
  { says: 'In high school I played baseball for three years, I was in the band, and in my junior year I was on student council, which taught me a lot about teamwork.', card: 'Baseball, band and student council', why: 'None of it leads to the last sentence. If they ask what he does for fun, he has it ready.' },
  { says: 'Every summer I ran the scale at a grain elevator. The farmers who came in had to decide whether to sell that day, or pay to store the grain and wait. I started writing down the price each morning, to see who’d been right.', card: 'The grain scale, where farmers had to sell or wait', why: 'This is where the last sentence comes from. Without it, nobody knows why he cares.', stays: 'What caught his attention' },
  { says: 'After that I worked at a sandwich shop for a few months, where I learned how to deal with all kinds of people.', card: 'The sandwich shop, and all kinds of people', why: 'It is a real job, and a good story when they ask about a difficult customer. Here it leads nowhere.' },
  { says: 'Then I applied to six colleges and visited three of them. I liked the campus here, and I got some financial aid, and a friend of mine was coming here too. I started out undecided.', card: 'How he picked his college', why: 'That is a question of its own. He can answer it when they ask it.' },
  { says: 'I’m a sophomore now, and I’m studying finance.', card: 'A sophomore who studies finance', why: 'They need to know who is talking. It takes three seconds, and it can go to the front.', stays: 'Who he is now' },
  { says: 'This fall I asked the manager for five years of prices, and I built a sheet that shows what a farmer would have made by waiting three months. Waiting won in three of the five years. After paying for storage, it won in two.', card: 'The sheet with five years of prices', why: 'It is what he did about it, with numbers that somebody can ask about.', stays: 'What he did about it' },
  { says: 'I’m also in the investment club, the outdoors club and a group that tutors math on Wednesdays. I’ve made the dean’s list twice, and this semester I’m taking intermediate accounting, statistics and a writing class.', card: 'Three clubs, the dean’s list and his classes', why: 'All of it is on his resume, and they are holding that.' },
  { says: 'What I’d like is to do that for whole companies: work out what one is worth, and help the owner decide whether to sell now or wait. That’s why I’m here.', card: 'Why he is in the room', why: '', stays: 'Why he is in the room' },
];
const WORDS = SAID.map((p) => countOf(p.says)), LAST = SAID.length - 1, ALL = WORDS.reduce((a, b) => a + b, 0), LIMIT = 90;
/** The part he is in after so many seconds, or one past the end when he has finished. */
const at = (seconds: number): number => { let left = (seconds * ALL) / secondsOf(ALL); for (const [i, w] of WORDS.entries()) { if (left < w) return i; left -= w; } return SAID.length; };
/** Where the dial has to be to hear why he came. */
const REASON = Array.from({ length: 25 }, (_, i) => i * 5).find((s) => at(s) === LAST)!;
const kept = SAID.filter((p) => p.stays), KEPT = secondsOf(kept.reduce((n, p) => n + countOf(p.says), 0));
/** The parts that stay, in the order of a good answer: who he is comes first. */
const ORDER = [5, 2, 6, 8], SHORT = ORDER.map((i) => SAID[i].says).join(' ');

export const lesson: Lesson = {
  id: 'fit.story',
  title: '“So, tell me about yourself.” Where do you start?',
  blurb: 'Colton has an answer, and all of it is true. The best part comes when nobody is listening anymore.',
  minutes: 5,
  steps: [
    text('Colton has his first interview on Thursday, and he knows how it will begin. So he writes down everything he could say about himself, and tells it to his sister with a timer on the table.'),
    ask({
      kind: 'choice', seconds: 25,
      prompt: 'He wants to get it down to 90 seconds. Which part of his answer should he settle first?',
      options: options('The end: why he is in that room.', 'Once he knows where he is going, he can ask of every other part whether it leads there.', [
        ['The beginning: where he comes from.', 'It feels natural to start there. But until he knows where it is going, he cannot tell which part of his childhood matters.'],
        ['The middle: the best thing he has done.', 'It has to be in there. Which thing is best depends on what he wants to end with.'],
        ['The first sentence, so that they remember it.', 'A good one helps. It is easier to write once he knows what it leads to.'],
      ]),
      solution: solution('The end, because it decides what else belongs in the answer.', [step('Colton did it the other way around. He started at the beginning and hoped to arrive somewhere. Listen to what happens.')]),
    }),
    play({
      title: 'You are the one listening',
      text: 'Colton is talking. Move through the time and read what he is saying at each moment.',
      dials: [dial('time', 'Seconds so far', 'int', 0, [0, 120, 5])],
      work: ({ time }) => {
        const i = at(time), over = time >= LIMIT;
        return {
          out: [out('Words so far', Math.min(ALL, Math.round((time * ALL) / secondsOf(ALL))), { unit: 'int' }), out('Seconds left of 90', Math.max(0, LIMIT - time), { unit: 'int', strong: true })],
          say: i > LAST ? 'He has finished.' : `${over ? 'His 90 seconds are over. ' : ''}“${SAID[i].says}”`,
        };
      },
      goal: {
        text: 'Find the moment when he says why he is there.',
        done: ({ time }) => at(time) === LAST,
        hint: 'It is the last thing he says.',
        after: `It comes at about ${clock(REASON)}. When the 90 seconds were over, he was still naming clubs. Somebody with a list of questions may have stopped him by then, and the one thing that explains all the rest was never said.`,
      },
    }),
    ask({
      kind: 'sort', seconds: 50,
      prompt: `This is the sentence he wants to end on: “${SAID[LAST].says}”\n\nWhich parts lead to it?`,
      bins: [{ id: 'keep', label: 'Keep' }, { id: 'cut', label: 'Cut' }],
      cards: SAID.slice(0, LAST).map((p) => ({ text: p.card, bin: p.stays ? 'keep' : 'cut', why: p.why })),
      solution: solution(`Three parts stay, and with the last sentence they take ${KEPT} seconds.`, [
        step('Who he is now moves to the front. Then what caught his attention, what he did about it, and why he is in the room. Those are the four parts of a good answer.', undefined, {
          type: 'table', head: ['Part', 'Seconds'], rows: ORDER.map((i) => [SAID[i].stays!, secondsOf(WORDS[i])]), unit: 'int',
        }),
        step('Nothing that he cut is lost. The sandwich shop and the college are good answers to other questions.'),
      ]),
    }),
    scene(
      ['renata', `That took ${KEPT} seconds. He had ninety.`],
      ['theo', 'He can leave the rest empty. Or he says more about the sheet, because that is the part somebody can ask him about.'],
      ['renata', 'And people who never worked at a grain elevator?'],
      ['hollis', 'I once hired a man whose whole story was a paper route. He could tell me which street paid late.'],
    ),
    ask({
      kind: 'choice', seconds: 25,
      prompt: 'Joelle works nights at the front desk of a motel. She told them how she got the owner to charge more on football weekends. How should she end?',
      options: options('“I’d like to do that with companies: find out what one is worth, and explain it to the owner.”', 'It follows from the motel, and it says what she wants to do all day.', [
        ['“So I’m hoping to find a place where I can grow and learn from really smart people.”', 'She may well mean it. It would also fit any other story, so the motel was for nothing.'],
        ['“Finance has always been a passion of mine, so this would be a dream come true for me.”', 'The football weekends just showed that she is interested. Calling it a passion adds nothing to that.'],
        ['“So, yeah. That’s pretty much me.”', 'This is what comes out when nobody has planned the end. The reason she is there goes unsaid.'],
      ]),
      solution: solution('With the reason she is there, in words that come out of her own story.', [step('Read the end and the story next to each other. If the end would also fit under somebody else’s story, it needs another try.')]),
    }),
    ask({
      kind: 'recall', talk: 60, seconds: 75,
      prompt: 'Your turn, out loud, about you. “So, tell me about yourself.” If you have nothing ready yet, say only your last sentence.',
      points: [
        { id: 'now', text: 'Says who you are now, near the start: your year and what you study.' },
        { id: 'did', must: true, text: 'Has one thing you really did, with a detail that somebody could ask about.' },
        { id: 'lead', must: true, text: 'Each part leads to the next. What leads nowhere is gone.' },
        { id: 'end', must: true, text: 'The last sentence says why you want this work.' },
        { id: 'time', text: 'Is over in 90 seconds or less.' },
      ],
      solution: solution(`This is Colton’s, in ${KEPT} seconds. “${SHORT}”`, [step('Yours will be about something else. What it should share with his is the order: who you are, what caught your attention, what you did about it, why you are in the room.')]),
      follow: [
        { ask: '“Walk me through your resume.” Is that the same question?', answer: 'Nearly. Start with the earliest thing that matters and come forward to today, and say why you went from each thing to the next. They can read the lines. They cannot see the reasons.' },
        { ask: '“We have a minute before the next person. What should I know about you?”', answer: 'Three things fit into half a minute: who you are, one thing you did that is close to their work, and one small request, such as fifteen minutes with somebody on the team.' },
        { ask: '“What do you do when you’re not in class?”', answer: 'Something you really did in the last month, with one detail that only a person who does it would know. Leave out what it taught you about leadership.' },
      ],
    }),
    text('**One small thing to write down.** Open Interviews, then Your stories, then “Tell me about yourself”. There are four boxes. Fill in only the last one today: why you are in the room. The other three are easier once it is there.\n\nWhen all four are full, tell it to a camera. “Answers to a camera” is in Interviews too.'),
    keep('Settle your last sentence first: why you are in that room. Then keep only what leads to it.'),
  ],
};
