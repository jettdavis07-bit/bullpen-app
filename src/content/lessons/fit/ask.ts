/** The last three minutes. Hollis has told you three things, and what you ask about them decides how much more he tells you. */
import { ask, keep, options, scene, solution, step, text, type Lesson } from './_kit';

/** The sale took longer than planned, because the list of machines was wrong. */
const PLANNED = 6, TOOK = 14, LISTED = 212, FOUND = 197;
const late = TOOK - PLANNED, missing = LISTED - FOUND;

export const lesson: Lesson = {
  id: 'fit.ask',
  title: '“Any questions for me?” What do you ask?',
  blurb: 'Three minutes are left. One good question gets you a story that is on nobody’s website.',
  minutes: 5,
  steps: [
    text('It went well, and it is almost over. Hollis looks at the clock and says: “We have three minutes. What would you like to ask me?”\n\nThere is a list of questions in your folder. But think back first. In the last half hour he told you three things about himself.'),
    scene(
      ['hollis', 'I have done this for forty years. For the first ten I was sure that it was about the numbers.'],
      ['hollis', `Last spring we sold a company that rents out compressors. It was supposed to take ${PLANNED} months. It took ${TOOK}.`],
      ['hollis', 'Renata looks after the models. I make the phone calls.'],
    ),
    ask({
      kind: 'choice', seconds: 35,
      prompt: 'Which question do you ask?',
      options: options(`“What happened in the ${late} months you had not planned for?”`, 'You were listening, he was there, and the answer is on no website.', [
        ['“What would you say makes the culture here so special?”', 'He will say that people are friendly and work hard. You would have guessed that.'],
        ['“How do you see interest rates affecting what buyers pay next year?”', 'It sounds well prepared. It is also a question about the news, and he has just told you something that was not in the news.'],
        ['“What kinds of companies do you usually work with?”', 'It is a fair thing to want to know. The website would have told you, and now he knows that you did not look.'],
      ]),
      solution: solution('The one about something that happened to him.', [step(`He planned ${PLANNED} months and needed ${TOOK}. Somebody who says that wants to be asked why.`)]),
    }),
    scene(
      ['hollis', `The buyer wanted to count the compressors. The list said ${LISTED}. They found ${FOUND}.`],
    ),
    ask({
      kind: 'choice', seconds: 35,
      prompt: 'He stops there and looks at you. What do you say?',
      options: options(`“Where were the other ${missing}? Did the owner know?”`, 'It is what anybody would want to know, and it keeps him talking about his own story.', [
        ['“Wow. That must have been really frustrating for everybody involved.”', 'It is kind, and it closes the subject. All he can say is yes.'],
        ['“So the details matter. I’m a very careful person myself.”', 'That may be true. But he was telling you about his deal, and now you are talking about yourself again.'],
        ['“Interesting. And what does the training for new interns look like?”', 'That is the next line on your list. He sees that you were waiting for him to finish.'],
      ]),
      solution: solution('Stay with it. Ask about the answer.', [step('You can prepare a first question at home. The second one shows that you listened.')]),
    }),
    scene(
      ['hollis', 'Twelve were with customers who had stopped paying, and nobody had asked for them back. Three we never found. The owner had no idea.'],
      ['hollis', 'So now I walk around the yard before I take on a client. I bring the list, and I count.'],
    ),
    ask({
      kind: 'sort', seconds: 60,
      prompt: 'That took two questions, and you know something about him that is on no website. Next you meet Theo, who is in his second year here. Who gets which question?',
      bins: [{ id: 'theo', label: 'Theo' }, { id: 'hollis', label: 'Hollis' }, { id: 'none', label: 'Nobody' }],
      cards: [
        { text: '“What did you do yesterday, from when you got in?”', bin: 'theo', why: 'You would be doing his work. And “yesterday” gets you more than “a typical day”, because yesterday happened.' },
        { text: '“Who taught you to build your first model here?”', bin: 'theo', why: 'It was not long ago. The answer is a person, and “is there good training?” would have got you a yes.' },
        { text: '“What do owners ask you that has nothing to do with the price?”', bin: 'hollis', why: 'He is the one who makes the phone calls.' },
        { text: '“What was it about, if it was not about the numbers?”', bin: 'hollis', why: 'He left that open himself, half an hour ago.' },
        { text: '“Do you work for the seller or for the buyer?”', bin: 'none', why: 'Their list of deals should tell you. Read it before you come.' },
        { text: '“How big is the bonus?”', bin: 'none', why: 'Not today. Once there is an offer, you can ask about everything that is in it.' },
      ],
      solution: solution('Theo gets the days and the teaching. Hollis gets the owners and the forty years.', [step('Ask people what only they can tell you. What the website knows, you look up. What the offer will say can wait until there is one.')]),
    }),
    ask({
      kind: 'recall', talk: 20, seconds: 60,
      prompt: 'Your turn, out loud. Hollis says: “I have time for one more.” Ask him something, and then stop talking.',
      points: [
        { id: 'his', must: true, text: 'It is about something he did, saw or said.' },
        { id: 'site', must: true, text: 'The website could not answer it.' },
        { id: 'short', must: true, text: 'It is one question, in a sentence or two.' },
        { id: 'quiet', text: 'It ends there. You leave him time to think.' },
      ],
      solution: solution('One that would work: “You said you make the phone calls. When you call an owner who has never heard of you, what do you say in the first minute?”', [step('It starts from his own words, and it is about something he does every week.')]),
      follow: [
        { ask: '“And what do you know about us?”', answer: 'Count something the evening before: “You list 22 sales, and 9 of them were to the company’s own managers.” Then ask about it: “How does that come about?”' },
        { ask: '“You have met three of us already. Is there anything left to ask?”', answer: 'Say yes. Ask this person one thing you have asked the others, and compare the answers later. Then ask one that is only for them.' },
        { ask: '“We’d like to offer you the summer. What do you need to know?”', answer: 'Thank them first. Then ask what the dates and the pay are, who you would be working with, and when they need your answer. If you already know that it is a yes, say yes.' },
      ],
    }),
    text('**One small thing to do.** Open Firms in this app and type in the name of one you would like to talk to. Its prep sheet has a part called “Ask them”, with five questions in it. We wrote those, so anybody could ask them.\n\nChange one of them. Find one thing that this firm has done, or somebody who works there, and ask about that.'),
    keep('Ask about something that happened to the person in front of you. Then ask about the answer.'),
  ],
};
