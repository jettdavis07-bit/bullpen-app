/** Your questions for them: a thin one and a better one, whom to ask, how to follow up on an answer, what two offers are worth, and two questions out loud. */
import { drill, pct, solution, step, trap, type Drill, type Rich, type Rng } from '~/drills/kit';
import { blank, cardSteps, choose, deal, draw, notes, student, whole, type Card } from './_kit';

/** A question that gets a pleasant answer with nothing in it, one on the same subject that asks for something real, and what it gets you. Two of one group are too close to stand side by side. */
const THIN: { thin: string; better: string; why: string; group?: string }[] = [
  { thin: 'What is the culture like?', better: 'What happened the last time somebody made a mistake?', why: 'How they treat a mistake is the culture. You will make one, too.', group: 'here' },
  { thin: 'Do you like working here?', better: 'What made you stay after your second year?', why: 'The first one gets a yes. The second needs a reason.', group: 'here' },
  { thin: 'What does a typical day look like?', better: 'What did you do yesterday, from when you got in?', why: 'There is no typical day. Yesterday really happened.', group: 'days' },
  { thin: 'How are the hours?', better: 'When did you last cancel a plan because of work?', why: '“Long” tells you nothing. A canceled dinner does. Ask an analyst, and leave it alone with whoever runs the firm.', group: 'days' },
  { thin: 'Is there good training?', better: 'Who showed you how to build your first model?', why: 'If there is a name in the answer, somebody teaches.' },
  { thin: 'What are my chances of an offer?', better: 'How many of last summer’s interns did you ask back?', why: 'It is a number, and it is about people they know.' },
  { thin: 'Do you have any advice for me?', better: 'What should I be better at before June?', why: 'They can answer it in one sentence, and you can start tonight.', group: 'good' },
  { thin: 'What makes a good analyst?', better: 'What did the last new person do to earn your trust?', why: 'You get a story about one person, and it is easier to follow than a list.', group: 'good' },
  { thin: 'Do interns get real work?', better: 'What did last summer’s intern make that a client saw?', why: 'Either something comes to mind or it doesn’t. Both tell you a lot.' },
  { thin: 'What are the trends in your industry?', better: 'What worried the last owner you met?', why: 'Trends are in every newspaper. What that owner said is not.' },
  { thin: 'What is the biggest challenge of the job?', better: 'What was the hardest week of your last deal?', why: 'A week has days in it, and people. They will tell you what went wrong.' },
  { thin: 'How do you find your clients?', better: 'How did you meet the last owner who hired you?', why: '“Through our network” becomes one phone call that you can picture.' },
];

const ASK: Card[] = [
  ['What did you do yesterday, from when you got in?', 'ask', 'It happened, so you get a real answer.'],
  ['How many of last summer’s interns did you ask back?', 'ask', 'No website has it, and you need to know it.'],
  ['Who showed you how to build your first model here?', 'ask', 'You find out whether anybody teaches, and who.'],
  ['What should I be better at before June?', 'ask', 'You can use the answer, and it shows that you will.'],
  ['What surprised you in your first month?', 'ask', 'Only this person can tell you.'],
  ['What happens here when somebody makes a mistake?', 'ask', 'You will make one, so it is good to know.'],
  ['How do you decide which clients to turn down?', 'ask', 'It asks for their judgment, and that is not written down anywhere.'],
];
const LOOK: Card[] = [
  ['What does your firm do?', 'look', 'It is the first sentence on their website. They expect that you have read it.'],
  ['How many offices do you have?', 'look', 'One click. Use the minute for something else.'],
  ['Which industries do you work in?', 'look', 'Read their list of deals. Then ask about one of them.'],
  ['Who are the partners?', 'look', 'There is a page about them. Read it the evening before.'],
  ['Have you sold any companies lately?', 'look', 'Count them before you go, and tell them what you noticed.'],
  ['When was the firm founded?', 'look', 'It is on the website, and nothing you would do depends on it.'],
];
const LEAVE: Card[] = [
  ['What was your bonus last year?', 'leave', 'What they earn is their business. Your own pay comes up with an offer.'],
  ['Who here is the worst to work for?', 'leave', 'It asks them to talk about a colleague to somebody they have just met.'],
  ['Which client was the most annoying?', 'leave', 'They can’t tell you, and a good one would mind the question.'],
  ['Is it really as bad as people say?', 'leave', 'It asks them to complain about their employer. Ask about one week instead.'],
  ['So, did I get the job?', 'leave', 'They have to talk to each other first. Ask when you will hear from them.'],
  ['Can I see the numbers of a deal you’re working on?', 'leave', 'Nobody outside may see them, and you are expected to know that.'],
  ['How did the other candidates do?', 'leave', 'They won’t say, and they will wonder what you would tell others.'],
];
const ANALYST: Card[] = [
  ['What did you do yesterday, from when you got in?', 'analyst', 'Their yesterday is your next summer.'],
  ['Who showed you how to build your first model?', 'analyst', 'For an analyst it was a few months ago. A managing director may not remember.'],
  ['How long did your first set of pages take you?', 'analyst', 'It is the work that you would do, and they still know how it felt.'],
  ['What did they give you to do in your first week?', 'analyst', 'It was only months ago, and your own first week may look much like it.'],
  ['What time did you leave each night last week?', 'analyst', 'It is a fair question to somebody with the same hours that you would have.'],
];
const BOSS: Card[] = [
  ['How did you meet the last owner who hired you?', 'md', 'Bringing in clients is most of an MD’s job.'],
  ['What do owners ask at the first meeting?', 'md', 'An MD is in that room. The others mostly hear about it.'],
  ['Which deal taught you the most in all these years?', 'md', 'An MD has many years of deals to choose from.'],
  ['When did you last turn down a client, and why?', 'md', 'It is an MD who says no.'],
  ['How have the buyers changed since you started?', 'md', 'It needs somebody who has watched them for a long time.'],
];
const HR: Card[] = [
  ['How many people applied for this summer?', 'hr', 'The applications arrive on their desk. The others would be guessing.'],
  ['When will I hear from you?', 'hr', 'HR keeps the dates, and you will not bother anybody with it.'],
  ['What are the first and the last day of the internship?', 'hr', 'It is in a calendar that HR keeps.'],
  ['Is overtime paid?', 'hr', 'It belongs to the offer, and HR writes the offer.'],
  ['Who will I meet in the next round?', 'hr', 'HR sets up the rounds, and is glad if you ask early.'],
];

/** Something that a person says in passing, two ways to go on from there, and four that let it drop. */
interface Moment { said: string; right: [string, string][]; wrong: [string, string][] }
const MOMENTS: Moment[] = [
  {
    said: 'We lost a deal in March, two days before signing. The buyer just stopped calling.',
    right: [['When did you first feel that something was wrong?', 'It stays with the story, and it asks for the part that nobody writes down.'], ['What do you do earlier now because of it?', 'It asks what they learned, and you can use the answer yourself.']],
    wrong: [['Which company was it?', 'They can’t tell you. Now they have to say no to you.'], ['That must have been really frustrating', 'It is kind, and it is no question. The story ends there.'], ['And what does a typical day look like?', 'It was next on your list. They notice that you weren’t listening.'], ['How many deals do you close in a year?', 'It goes from their story to a number that you could have looked up.']],
  },
  {
    said: 'Honestly, my first three months here were rough.',
    right: [['What changed in the fourth?', 'One small question, and it follows from what they said.'], ['Who helped you through it?', 'You find out who teaches here, and they get to thank somebody.']],
    wrong: [['I work well under pressure, so I’d be fine', 'They told you something about themselves, and you answered with an advertisement.'], ['So would you say it’s a bad place to work?', 'They didn’t say that. Now they have to defend the firm.'], ['And what do you like most about your job?', 'It sounds as if you didn’t want to hear the first answer.'], ['Mine were hard too, at the restaurant', 'It may be true. It takes the turn away from them.']],
  },
  {
    said: 'I was an accountant for six years before I came here.',
    right: [['What do you still use from those six years?', 'It asks for something concrete that only this person has.'], ['What was the hardest thing to learn when you switched?', 'You will have to learn it as well, so you want to know.']],
    wrong: [['I’ve taken two accounting classes myself', 'It is about you, and there is nothing in it to answer.'], ['So is banking better?', 'One word is enough to answer it, and you have learned nothing.'], ['How many people work here?', 'It is on the website, and it has nothing to do with what they said.'], ['Six years is a long time', 'It is polite. A question would keep them talking.']],
  },
  {
    said: 'The last company we sold had been in one family for 70 years.',
    right: [['What was hardest for the family to let go of?', 'It asks about the part that no announcement mentions.'], ['What did they ask you that had nothing to do with price?', 'You learn what an owner worries about, and you will meet owners.']],
    wrong: [['What did it sell for?', 'If the price isn’t public, they can’t say it, and you should know that.'], ['Wow, 70 years. That’s amazing', 'It is a nice thing to say, and then it is quiet.'], ['My family has a company too', 'It may be a good story. This was theirs.'], ['Do you also sell software companies?', 'Their list of deals says so. The family was the interesting part.']],
  },
  {
    said: 'The interns who do well here ask early.',
    right: [['What should somebody have asked earlier last summer?', 'It turns a rule into a story, and you can learn from the story.'], ['Whom do they ask first?', 'You will need to know that on your first morning.']],
    wrong: [['Good, I ask a lot of questions', 'Many or early is not the same thing. And it is about you again.'], ['And how are the hours?', 'They have opened a door, and you walked past it.'], ['What does it take to do well here?', 'They have just told you.'], ['That makes sense', 'It does. Now ask for an example.']],
  },
  {
    said: 'I check every page twice, because of something that happened in my second year.',
    right: [['What happened?', 'Two words. They have offered you the story, so take it.'], ['What did you miss back then?', 'It goes straight to the story, and it helps you to avoid the same mistake.']],
    wrong: [['I’m very detail-oriented too', 'They were about to tell you something. Now they won’t.'], ['Do you do that on paper or on the screen?', 'It asks about the tool and walks past the story.'], ['How does the firm train new people?', 'It is a fine question for later. This one was for now.'], ['That’s a good habit', 'You are giving a grade to somebody who is thinking about giving you a job.']],
  },
  {
    said: 'We told a client no last month. It wasn’t easy.',
    right: [['What would have had to be different for a yes?', 'It asks how they think, and it needs no names.'], ['How do you say that to somebody who wants to hire you?', 'It is a skill, and they have just used it.']],
    wrong: [['Who was it?', 'Clients’ names stay in the house, and the ones they turned down do too.'], ['I would have said yes', 'You know one sentence about it. They know the rest.'], ['Do you have enough work without them?', 'It sounds as if you doubted them. They told you about a principle.'], ['What other questions should I ask?', 'That is your job. They have just given you one.']],
  },
  {
    said: 'I’ve been here for eleven years. I only wanted to stay for two.',
    right: [['What kept you in the third?', 'It takes their own words and asks for the turning point.'], ['When did you know that you would stay?', 'There was a moment, and they will like to be asked about it.']],
    wrong: [['Where do you see yourself in five years?', 'It is an old question from the other side of the table. They told you about the last eleven.'], ['Eleven years is impressive', 'It is polite, and it doesn’t lead anywhere.'], ['Would you ever leave?', 'Nobody can say that to somebody they have just met.'], ['And what does the firm do for its interns?', 'It is a good question for later. It drops what they just said.']],
  },
  {
    said: 'Owners don’t want to hear about multiples. They want to know what happens to their people.',
    right: [['What do you tell them when you don’t know that yet?', 'It is the hard part of what they said, and it shows that you saw it.'], ['How early in the sale do they ask that?', 'You learn how the first meeting goes, and it follows from their sentence.']],
    wrong: [['What multiples do companies like that sell for?', 'They have just told you that this is not the point.'], ['I agree, people are very important', 'Everybody agrees. What do you want to know about it?'], ['What exactly is a multiple?', 'You are expected to know that one. Learn it before you go.'], ['And what about their customers?', 'It changes the subject before you have heard about the people.']],
  },
];

/** Somebody you have talked with for half an hour: what they told you, what the website says anyway, two good questions, and how it goes on. */
interface Person { who: string; facts: [string, string, string]; web: string; uses: string; answer: string; next: { ask: string; answer: string } }
const PEOPLE: Person[] = [
  { who: 'an associate', facts: ['Was an engineer for four years', 'Said: “I read the page with the assumptions first”', 'Has worked on two sales of machine shops'], web: '14 people, two offices', uses: 'the assumptions page, or the four years as an engineer', answer: 'Two, if that’s all right. You said that you read the page with the assumptions first. What was the last thing on one that made you stop? And you were an engineer for four years. What did you have to unlearn when you came here?', next: { ask: 'Growth of 12% a year, at a company that had never grown more than 3%. What would you have done?', answer: 'Asked where the 12% came from before I changed it. There may be a new contract that I haven’t heard of. If there isn’t, I’d show both versions side by side and say which one I believe.' } },
  { who: 'the managing director', facts: ['Started the firm in a spare room, with one partner', 'Said: “Half of my job is telling people to wait”', 'Drives to every first meeting, however far it is'], web: 'Sells companies worth $10m to $80m', uses: 'telling people to wait, or driving to the first meeting', answer: 'Two things. You said that half of your job is telling people to wait. How do you say that to an owner who has already decided to sell? And you drive to every first meeting. What do you see there that you wouldn’t hear on the phone?', next: { ask: 'I look at the parking lot. What do you think it tells me?', answer: 'How many people really work there, and how early they come. Maybe also whether the trucks are looked after. I’d go on an ordinary Tuesday, when nobody has cleaned up for me.' } },
  { who: 'a first-year analyst', facts: ['Started in July', 'Said: “I made the same page nine times”', 'Studied history'], web: 'Three analysts, two of them hired last year', uses: 'the page that was made nine times, or studying history', answer: 'You made the same page nine times. What was different between the first one and the ninth? I’d like to know what to look for. And you studied history, so who taught you the accounting, and how long did it take until it felt normal?', next: { ask: 'Mostly I taught myself. How are you learning it?', answer: 'I rebuild one company at a time from its annual report. I’m on my third. I get stuck on the taxes every time, so that’s what I’m working on this month.' } },
  { who: 'the person who runs the summer program', facts: ['Reads every application', 'Said: “We had nine interns last summer”', 'Used to work at a hospital'], web: 'Applications close in October', uses: 'the nine interns of last summer, or reading every application', answer: 'Yes, two. You had nine interns last summer. How many of them did you ask back, and what did those have in common? And you read every application. What makes you stop and read one twice?', next: { ask: 'We asked six back. The other three were fine. What do you make of that?', answer: 'That fine isn’t enough, and that two out of three is a good chance. I’d want to know by the third week which group I’m in, while I can still do something about it.' } },
  { who: 'a vice president', facts: ['Has sold eleven companies, all to listed buyers', 'Said: “I’m home for dinner, and back online at nine”', 'Started here as an intern'], web: 'One office, 11 people', uses: 'being home for dinner, or the eleven listed buyers', answer: 'A couple. You said that you’re home for dinner and back online at nine. Did you have to fight for that, or does everybody here do it? And all eleven of your sales went to listed companies. What do they ask for that a family would never ask?', next: { ask: 'They want three years of audited numbers. A family asks who runs it. Which would you rather sell to?', answer: 'It depends on what the owner wants. If it’s the price, I’d start with the listed ones, because they can save costs. If it’s the people, I’d want the family in the room as well.' } },
  { who: 'an associate', facts: ['Moved here from another city for this job', 'Said: “I learned the most from the deal that died”', 'Works for two of the partners'], web: 'Nine of 14 deals were repair companies', uses: 'the deal that died, or moving here for the job', answer: 'Yes, two. You said that you learned the most from the deal that died. What did you do differently on the next one? And you moved here from another city for this job. What did you know about the firm by then that made it worth it?', next: { ask: 'On the next one I asked for the contracts on day one. Why would that matter?', answer: 'Because that’s where a buyer can find a way out. If the largest customer can leave when the owner changes, I’d want to know it before we name a price, and not in week ten.' } },
  { who: 'the managing director', facts: ['Ran a pipe company for twenty years before this', 'Said: “Owners notice when you haven’t read the numbers”', 'Meets a new owner every week'], web: 'Works for sellers in four out of five deals', uses: 'the twenty years with a pipe company, or reading the numbers', answer: 'Two. You ran a company for twenty years before this. What did bankers get wrong when they came to see you? And you said that owners notice when somebody hasn’t read the numbers. What do you read first, the night before?', next: { ask: 'Most of them talked for an hour before they asked me anything. How long would you talk?', answer: 'Two minutes. Then I’d ask what they want to do in the year after the sale. I’d learn more from that than they would from my pages.' } },
  { who: 'a second-year analyst', facts: ['Was an intern here before starting full time', 'Said: “Nobody minds a question at ten in the morning”', 'Works with three associates at once'], web: 'The internship lasts ten weeks', uses: 'being an intern here, or asking at ten in the morning', answer: 'You were an intern here before you started full time. What did you do in the first two weeks that got you asked back? And you said that nobody minds a question at ten in the morning. What about at ten at night, when it’s due the next day?', next: { ask: 'At night you make the best guess you can. Would you be all right with that?', answer: 'Yes, if I can mark it. I’d put the guess in, color it, and write next to it what I wasn’t sure about. Then whoever opens it at seven sees that first.' } },
];

const wage = (x: number): string => `$${whole(x) ? x.toLocaleString('en-US') : x.toFixed(2)}`;
/** Two summer offers: one pays by the week whatever the hours, the other by the hour with more for overtime. */
function offers(rng: Rng) {
  return draw(rng, (r) => {
    const week = r.step(1500, 2400, 50), hoursA = r.step(55, 75, 5), rate = r.step(24, 40, 2), hoursB = r.step(48, 60, 2), classA = r.int(5, 12), classB = r.int(4, 8), backA = r.int(1, classA - 2), backB = r.int(2, classB);
    return { week, hoursA, rate, hoursB, classA, classB, backA, backB, perHour: week / hoursA, payB: 40 * rate + (hoursB - 40) * rate * 1.5 };
  }, (o) => whole(o.perHour * 2) && whole(o.payB) && Math.abs(o.payB - o.week) >= 60 && Math.abs(o.backA / o.classA - o.backB / o.classB) >= 0.15 && whole((o.backA / o.classA) * 1000) && whole((o.backB / o.classB) * 1000));
}

export const drills: Drill[] = [
  drill('fit.ask/thin', 'Turn it into a real question', [1, 2], (rng, level) => {
    const one = new Set<string>(), picks = rng.shuffle(THIN).filter((t) => !t.group || (!one.has(t.group) && one.add(t.group))), count = level === 1 ? 4 : 6, used = picks.slice(0, count), extra = picks.slice(count, count + 1), name = student(rng);
    return {
      kind: 'match', prompt: `${name} has ${level === 1 ? 'four' : 'six'} questions for the end of an interview, and any student could ask them. Find the one on the same subject that gets a real answer.`,
      pairs: used.map((t) => ({ left: t.thin, right: t.better })), extra: extra.map((t) => t.better),
      hints: ['Read the thin question and ask yourself what you would really like to know.', 'The better ones ask about something that has happened: yesterday, last summer, the last deal.'],
      solution: solution('Ask about something that happened. Then the answer has to be true.', used.map((t) => step(`**${t.thin}** ${t.better} ${t.why}`)), '“Typical”, “culture” and “trends” get you a brochure. “Yesterday”, “the last time” and “how many” get you an answer.', 'I don’t ask what a typical day looks like, because there isn’t one. I ask what they did yesterday, from when they got in. Then I ask about something in the answer.'),
      seconds: level === 1 ? 45 : 70,
    };
  }),

  drill('fit.ask/who', 'Ask it, and whom?', [1, 2], (rng, level) => {
    const name = student(rng), people = rng.int(8, 20), cards = level === 1 ? deal(rng, [...ASK, ...LOOK, ...LEAVE], { ask: 3, look: 2, leave: 2 }) : deal(rng, [...ANALYST, ...BOSS, ...HR], { analyst: 2, md: 3, hr: 2 });
    return {
      kind: 'sort', prompt: level === 1
        ? `${name} has an interview at a bank with ${people} people, and seven questions on a card. Which are good to ask, which should ${name} look up before, and which are better left alone?`
        : `${name} will meet three people at a mid-sized bank: a first-year analyst, a managing director (MD) and somebody from HR. Who can best answer each question?`,
      bins: level === 1 ? [{ id: 'ask', label: 'Ask it' }, { id: 'look', label: 'Look it up' }, { id: 'leave', label: 'Leave it' }] : [{ id: 'analyst', label: 'Analyst' }, { id: 'md', label: 'MD' }, { id: 'hr', label: 'HR' }], cards,
      hints: level === 1 ? ['First: is it on their website?', 'Then: could a stranger ask it over dinner without making the table go quiet?'] : ['Who has lived it this month?', 'An analyst knows the days, an MD knows the owners, and HR knows the dates.'],
      solution: solution(level === 1 ? 'Ask what only they can tell you. The rest you look up or leave alone.' : 'Ask the analyst about the days, the MD about owners and deals, and HR about dates and numbers.', cardSteps(cards), level === 1 ? 'A good question is one that nobody else could answer, and that you would want to know before saying yes.' : 'Keep a different question for each person. Nobody there knows everything.', level === 1
        ? 'I read their website first, so I don’t spend my questions on it. Then I ask what isn’t on it: what they did yesterday, what surprised them, how many interns they asked back.'
        : 'I sort my questions by who can answer them. The analyst tells me about the days, the managing director about owners, and HR about the dates. If I ask a managing director when the internship starts, I’ve wasted the one person who could tell me about owners.'),
      seconds: 60,
    };
  }),

  drill('fit.ask/follow', 'They said something. Now what?', [2], (rng) => {
    const m = rng.pick(MOMENTS), right = rng.pick(m.right), name = student(rng), quoted = ([text, why]: [string, string]): [Rich, Rich] => [`“${text}${/[?]$/.test(text) ? '' : '.'}”`, why];
    return {
      kind: 'choice', prompt: `${name} is talking with ${rng.pick(['a vice president', 'a director', 'a managing director'])}, who says: “${m.said}” What should ${name} say next?`,
      options: choose(rng, quoted(right), m.wrong.map(quoted)),
      hints: ['Which of them could only be asked by somebody who was listening?', 'Leave your list alone for a moment. What would you like to know about what they just said?'],
      solution: solution(quoted(right)[0], [step(right[1]), step('It takes something from their sentence, and it is short. Then be quiet and let them talk.')], 'The best question is the one about the answer you just got.', 'I write down four questions before I go, and I’m happy if I don’t need them. When they say something interesting, I ask about that. It shows that I listened, and I learn more.'),
      seconds: 45,
    };
  }),

  drill('fit.ask/offer', 'What are the two offers worth?', [2], (rng) => {
    const o = offers(rng), name = student(rng), extra = o.hoursB - 40, a = o.backA / o.classA, b = o.backB / o.classB, more = o.payB > o.week;
    return {
      kind: 'number', prompt: `${name} has asked two firms the same questions about the summer. What does firm B pay for a week of ${o.hoursB} hours? What does firm A pay for each hour that ${name} works? And what part of last summer’s interns did each firm ask back?`,
      show: [{ type: 'table', head: ['What they said', 'Firm A', 'Firm B'], rows: [['Pay', `${wage(o.week)} a week`, `$${o.rate} an hour`], ['Hours above 40', 'Nothing extra', '1.5 times the pay'], ['A usual week', `${o.hoursA} hours`, `${o.hoursB} hours`], ['Asked back', `${o.backA} of ${o.classA}`, `${o.backB} of ${o.classB}`]] }],
      fields: [
        blank('payB', 'B: pay for a week', o.payB, 'usd', { decimals: 0, traps: [trap(o.rate * o.hoursB, `The ${extra} hours above 40 are paid at 1.5 times.`), trap(o.rate * 1.5 * o.hoursB, 'Only the hours above 40 are paid at 1.5 times.')] }),
        blank('perHour', 'A: pay for each hour', o.perHour, 'usd', { decimals: 2, traps: [trap(o.week / 40, `The week has ${o.hoursA} hours, and all of them are worked.`)] }),
        blank('backA', 'A: part asked back', a, 'pct', { decimals: 1 }),
        blank('backB', 'B: part asked back', b, 'pct', { decimals: 1 }),
      ],
      hints: [`For B, take 40 hours at $${o.rate} and ${extra} hours at ${wage(o.rate * 1.5)}.`, `For A, divide the week by all ${o.hoursA} hours.`],
      solution: solution(`B pays ${wage(o.payB)} for the week. A pays ${wage(o.perHour)} for each hour. A asked ${pct(a)} back, and B ${pct(b)}.`, [
        step('The first 40 hours at B.', `40 * $${o.rate} = ${wage(40 * o.rate)}`), step(`The ${extra} hours above that.`, `${extra} * ${wage(o.rate * 1.5)} = ${wage(extra * o.rate * 1.5)}`), step('Together.', `${wage(40 * o.rate)} + ${wage(extra * o.rate * 1.5)} = ${wage(o.payB)}`),
        step('An hour at A.', `${wage(o.week)} // ${o.hoursA} = ${wage(o.perHour)}`), step('Asked back.', `${o.backA} // ${o.classA} = ${pct(a)}, ${o.backB} // ${o.classB} = ${pct(b)}`),
        step(`${more ? 'B' : 'A'} pays more for the week, and ${a > b ? 'A' : 'B'} asks more of its interns back.${more === b > a ? ' Here both point the same way.' : ' The second can be worth more than the first.'}`),
      ], 'Before you say yes, ask four things: the pay, whether overtime is paid, the usual hours, and how many interns came back.', `I asked both of them the same four questions, so I could compare. ${more ? 'B pays more for a usual week, because overtime counts there' : 'A pays more for the week, even without overtime'}. And ${a > b ? `A asked ${o.backA} of ${o.classA} interns back, against ${o.backB} of ${o.classB}` : `B asked ${o.backB} of ${o.classB} interns back, against ${o.backA} of ${o.classA}`}. I’d still choose by the people I’d sit with.`),
      seconds: 120,
    };
  }),

  drill('fit.ask/say', 'Say it: two questions for them', [1], (rng) => {
    const p = rng.pick(PEOPLE), name = student(rng);
    return {
      kind: 'recall', prompt: `${name} has talked with ${p.who} for half an hour and written this down. Now they ask: “What questions do you have for me?” Ask two of them out loud, in about 25 seconds.`,
      show: [notes(rng.shuffle([...p.facts, `From the website: ${p.web}`]))],
      points: [
        { id: 'theirs', text: `Asks about something that this person said or did: ${p.uses}.`, must: true },
        { id: 'real', text: 'Asks for something that happened or that they do. Not “What is it like here?”', must: true },
        { id: 'web', text: `Doesn’t ask what the website says: ${p.web}.` },
        { id: 'short', text: 'Says each question in one or two sentences, without a speech in front of it.' },
        { id: 'two', text: 'Stops after two.' },
      ],
      talk: 25, follow: [p.next],
      hints: ['Take their own words, and ask what is behind them.', `Try it with this: ${p.facts[1]}`],
      solution: solution(p.answer, [step('**Their own words first.** It shows that you listened, and nobody else can ask it.'), step('**Then something they have done.** One sentence of it, and one question.'), step('**Then stop.** The answer is the part that matters, and you will want to ask about it.')], 'Say what they told you in one sentence. Ask about it in the next.'),
      seconds: 60,
    };
  }),
];
