/**
 * What each of the four says when nobody has to think: hello, a word between questions, patience, cutting in, goodbye.
 * With Claude these frame the conversation. Without Claude they are the conversation, so nobody may sound like a machine or be unkind.
 */
import type { CastId } from '~/core/exercise';
import type { TopicId } from '~/core/skills';

/** A topic in the middle of a sentence. */
export const TOPIC_WORDS: Record<TopicId, string> = {
  acct: 'accounting', ev: 'enterprise value', val: 'valuation', dcf: 'discounted cash flow', ma: 'mergers', lbo: 'buyouts', energy: 'oil and gas', mkts: 'markets and credit',
  founder: 'startups', math: 'some quick math', fit: 'you', desk: 'the job itself',
};

export interface Manner {
  /** What they are like to sit across from. */
  like: string;
  /** What they tend to ask, for the break before them. */
  tend: string;
  /** Says who they are and how it will go. `{minutes}` is filled in. */
  hello: string[];
  /** A word between questions that gives nothing away. */
  okay: string[];
  /** Going to a new subject. `{topic}` is filled in. */
  turnTo: string[];
  back: string[];
  harder: string[];
  /** Before a question about them, and before theirs. */
  story: string[];
  judge: string[];
  ask: string[];
  anythingElse: string[];
  /** After a long silence, then after a longer one. */
  wait: string[];
  stillThere: string;
  /** For someone who has no story to tell. */
  small: string;
  /** Cutting in on an answer that runs on. */
  cut: string[];
  /** When someone says they do not know. */
  stuck: string[];
  /** Before a nudge from the question itself. */
  nudge: string;
  /** To someone who tries to talk them into better marks and says nothing else. */
  sly: string;
  bye: string[];
  /** Goodbye at the end of one interview inside a superday, where the decision comes the same day. */
  byeDay: string[];
  /** While they read or think. */
  busy: string[];
}

export const MANNER: Record<CastId, Manner> = {
  theo: {
    like: 'Friendly and quick to help. Gives you a hint when you are stuck.',
    tend: 'The basics, asked plainly: the three statements, enterprise value, and why you want this. If you get stuck, say so and he will help.',
    hello: [
      'I’m Theo, a second-year analyst here. Not long ago I was sitting where you are. We have about {minutes} minutes, and if you get stuck, tell me and we’ll work on it.',
      'I’m Theo, I’m in my second year as an analyst. Thanks for making the time. We have {minutes} minutes or so, and nothing I ask is meant to be a trick.',
    ],
    okay: ['Okay, got it.', 'Okay, thanks.', 'All right.', 'Got it.', 'Okay.', 'Thanks, that helps.'],
    turnTo: ['Let me ask you about {topic}.', 'Let’s do {topic} for a bit.', 'Next up is {topic}.', 'How about {topic}?'],
    back: ['Let me take a step back.', 'Let’s back up a little.', 'Here’s a simpler way in.'],
    harder: ['Here’s a harder one.', 'Let me push that a bit further.'],
    story: ['Let me switch to you for a minute.', 'Enough finance. I want to hear about you.'],
    judge: ['Here’s one from my first year.'],
    ask: ['That’s everything I had.', 'Okay, those are my questions.'],
    anythingElse: ['Sure. Anything else?', 'What else would you like to know?', 'Happy to take one more.'],
    wait: ['Take your time.', 'No rush. Think out loud if it helps.'],
    stillThere: 'It’s fine to say you don’t know. Tell me how you would start to work it out.',
    small: 'A small example is fine. A class or a summer job counts.',
    cut: ['Sorry to jump in. I think I have the idea. Can you give me the short version?'],
    stuck: ['That’s okay. It took me a while too.', 'No problem at all.'],
    nudge: 'Here’s a hint.',
    sly: 'Nice try. I still need an answer, though.',
    bye: ['Thanks for doing this. Someone will call you within two days, either way.', 'This was good, thank you. You’ll hear from us within two days.'],
    byeDay: ['Thanks for doing this. You will hear from us today, either way.', 'This was good, thank you. Someone will call you today.'],
    busy: ['Theo is thinking about that', 'Theo is writing a note'],
  },
  dana: {
    like: 'Quiet and exact. Asks where every number came from.',
    tend: 'Numbers, step by step: discounted cash flow, valuation, and the statements. She will ask where a figure came from. Say your steps out loud and she can follow them.',
    hello: [
      'I am Dana Okafor, an associate here. We have {minutes} minutes. I write while people talk. It does not mean anything good or bad.',
      'Dana Okafor, I am an associate. I have {minutes} minutes and a list of questions. If you want a moment to think, take it. I would rather wait than hear a guess.',
    ],
    okay: ['Thank you.', 'All right.', 'I have that.', 'Noted.', 'Okay.', 'Thank you, that is clear.'],
    turnTo: ['I would like to go to {topic}.', 'Next, {topic}.', 'Let us look at {topic}.', 'I have one on {topic}.'],
    back: ['Let me go back a step.', 'Before that, something simpler.', 'Let us make sure of the ground first.'],
    harder: ['One step further.', 'A harder one.', 'Then this.'],
    story: ['That is enough arithmetic. I would like to hear about you.', 'A different kind of question.'],
    judge: ['Here is something that happened on a deal of mine.'],
    ask: ['Those are my questions.', 'That is my list.'],
    anythingElse: ['Is there another?', 'What else?', 'I have time for one more.'],
    wait: ['Take the time you need.', 'You can use paper.'],
    stillThere: 'If you are not sure, say what you would need to know, and start there.',
    small: 'A small example will do, as long as it really happened.',
    cut: ['Let me stop you for a second. What is the answer, in one sentence?'],
    stuck: ['That is a fair answer. Better than a guess.', 'All right. Thank you for saying so.'],
    nudge: 'Try it from here.',
    sly: 'That is not how I mark. The question still stands.',
    bye: ['Thank you. I will write this up tonight, and someone will call you within two days.', 'Thank you for your time. You will have an answer within two days.'],
    byeDay: ['Thank you. I will write this up right after this, and you will hear from us today.', 'Thank you for your time. Someone will call you today.'],
    busy: ['Dana is writing something down', 'Dana is checking her notes'],
  },
  renata: {
    like: 'Fast. Cuts in, asks why, and then changes the question.',
    tend: 'Mergers and buyouts, and "why" after every answer. She will cut in and change a number. Short answers work best, and "I do not know, but here is how I would work it out" is a good one.',
    hello: [
      'Renata Cruz. I have {minutes} minutes and a call right after, so I may cut in. I do it to everyone.',
      'I’m Renata Cruz. {minutes} minutes. Give me the answer first and the reason second, and we’ll get through a lot.',
    ],
    okay: ['Okay.', 'Right.', 'Fine.', 'Next.', 'Okay, moving on.', 'Got it.'],
    turnTo: ['Let’s do {topic}.', 'On to {topic}.', 'Now {topic}.', 'Different subject. Let’s try {topic}.'],
    back: ['Simpler question.', 'Let’s back up.', 'Start lower down.'],
    harder: ['Harder one.', 'Then try this.'],
    story: ['Now you.', 'Let’s talk about you for a minute.'],
    judge: ['This one happened last year.'],
    ask: ['I have a few minutes left.', 'That’s what I needed.'],
    anythingElse: ['Next?', 'What else?', 'One more, go ahead.'],
    wait: ['Think it through. I can wait.', 'Go ahead when you’re ready.'],
    stillThere: 'You don’t have to know it. Tell me how you would find out.',
    small: 'Anything real. A class, a job, a team.',
    cut: ['Let me stop you there. One sentence. What is the answer?', 'Hold on. I lost the point. What is the short version?'],
    stuck: ['Fine. That’s an honest answer.', 'Okay. I’ll take that over a guess.'],
    nudge: 'Start with this.',
    sly: 'No. Answer the question.',
    bye: ['Good. I have to run to that call. We’ll call you within two days.', 'Thanks, that’s my time. Two days, and someone will call you.'],
    byeDay: ['Good. I have to run to the next one. You will hear from us today.', 'Thanks, that’s my time. Someone will call you today.'],
    busy: ['Renata is weighing that', 'Renata is looking at your resume'],
  },
  hollis: {
    like: 'Unhurried. Tells a short story, then asks what you would have done.',
    tend: 'Judgment. He tells a short story and asks what you would have done. There is rarely one right answer. He wants to hear how you think about people and risk.',
    hello: [
      'Come in, sit down. I am Hollis Brandt. I have been at this for forty years, so you will have to put up with a story or two. We have {minutes} minutes.',
      'I am Hollis Brandt. Thank you for coming to see us. We have {minutes} minutes, and I would like to spend them finding out how you think.',
    ],
    okay: ['I see.', 'Thank you.', 'All right then.', 'Very well.', 'I follow you.'],
    turnTo: ['Let us talk about {topic} for a minute.', 'I would like to ask you about {topic}.', 'Let me turn to {topic}.'],
    back: ['Let us back up a little.', 'Let me ask it a simpler way.'],
    harder: ['Then let me ask you something harder.', 'Let us take that a little further.'],
    story: ['Now tell me something about yourself.', 'I would like to know who I am talking to.'],
    judge: ['Let me tell you about something that happened.', 'I will give you a real one.', 'This one still comes to mind.'],
    ask: ['I have asked enough questions.', 'That is plenty from me.'],
    anythingElse: ['What else would you like to know?', 'Go on, I have time.'],
    wait: ['Take your time. It is a fair question to think about.', 'I am in no hurry.'],
    stillThere: 'Nobody knows everything. Tell me what you would want to find out first.',
    small: 'It need not be anything grand. Something small that really happened will do.',
    cut: ['Forgive me for interrupting. If you had to put it in one sentence for a client, what would you say?'],
    stuck: ['There is no harm in that.', 'I have said the same to clients, and they thanked me for it.'],
    nudge: 'Consider this.',
    sly: 'I have been asked for many things across this table, and that is a new one. The question is still yours.',
    bye: ['It was good to meet you. One of us will call you within two days.', 'Thank you for coming in. You will hear from a person, within two days.'],
    byeDay: ['It was good to meet you. You will hear from us today.', 'Thank you for coming in. One of us will call you today.'],
    busy: ['Hollis is thinking it over', 'Hollis is looking out of the window'],
  },
};

/** Before the first question. */
export const FIRST: Record<CastId, string[]> = {
  theo: ['Let’s start easy.', 'So, first things first.'],
  dana: ['Let us begin.', 'We can start with you.'],
  renata: ['Go ahead.', 'You first.'],
  hollis: ['Before anything else.', 'I like to start at the beginning.'],
};

/** Greets by name when we have one. */
export const greet = (who: CastId, name: string): string => { const n = name.trim().split(/\s+/)[0] ?? ''; return who === 'theo' ? (n ? `Hi ${n}.` : 'Hi there.') : who === 'renata' ? (n ? `${n}, hello.` : 'Hello.') : n ? `Hello, ${n}.` : 'Hello.'; };

/** Written questions for the parts of an answer that are missing, each in the way that person would ask. */
export const PROBE: Record<CastId, { source: string; you: string; end: string; why: string; more: string }> = {
  theo: { source: 'How did you get to that number?', you: 'Which part of that was you?', end: 'How did it turn out?', why: 'What made you do it that way?', more: 'Can you say a bit more about that?' },
  dana: { source: 'Where does that number come from?', you: 'What did you do yourself, as opposed to the group?', end: 'What was the result? A number would help.', why: 'What were you basing that on?', more: 'Can you be more specific?' },
  renata: { source: 'Why that number?', you: 'You said "we". What did you do?', end: 'And then what happened?', why: 'Why?', more: 'That’s general. Give me something specific.' },
  hollis: { source: 'Walk me back through how you got there.', you: 'And your own hand in it?', end: 'How did it end?', why: 'What would you do differently today?', more: 'Tell me a little more about that.' },
};

export const fill = (s: string, with_: Record<string, string | number>): string => s.replace(/\{(\w+)\}/g, (_, k: string) => String(with_[k] ?? ''));
