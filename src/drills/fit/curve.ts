/** Questions that throw people: a weakness you can use, the order of a calm answer, the first sentence, what a GPA can still become, and thirty seconds out loud. */
import { roundTo, sum } from '~/core/num';
import { drill, n, solution, step, trap, type Drill, type Rich, type Rng } from '~/drills/kit';
import { blank, cardSteps, choose, deal, draw, notes, student, whole, type Card } from './_kit';

const USE: Card[] = [
  ['I say yes too fast. Now I look at my week before I answer', 'use', 'It is real, and one can picture what has changed.'],
  ['I talk too fast when I’m nervous, so I count to two before I answer', 'use', 'They can hear it, and they can hear you working on it.'],
  ['I ask for help too late. After thirty minutes an alarm tells me to ask', 'use', 'It has cost you time, and an alarm is something that anybody can check.'],
  ['I interrupt people. My roommate taps the table when I do it', 'use', 'Somebody who knows you would nod. That is how they know that it is true.'],
  ['I explain too much. Now I give the answer first, and then I stop', 'use', 'They will notice it within ten minutes, and then they will notice what you do about it.'],
  ['I’m shy on the phone. I make my two hardest calls before lunch', 'use', 'It costs you something, and two calls a day are a plan.'],
  ['I’m quiet in large groups, so I say one thing in the first ten minutes', 'use', 'A friend would nod. One sentence in ten minutes is small, and it can be done.'],
  ['I start before I’ve understood the question. Now I say it back first', 'use', 'It is a real fault, and they can watch you do something about it in this very talk.'],
];
const PRAISE: Card[] = [
  ['I’m a perfectionist', 'praise', 'They have heard it so many times that they take it as “I’d rather not say.”'],
  ['I work too hard', 'praise', 'It is praise. They asked what is hard for you.'],
  ['I care too much about quality', 'praise', 'Has it ever cost you anything? Then tell them about that day.'],
  ['I expect too much of myself', 'praise', 'It sounds modest, and it says how good you are.'],
  ['I’m too honest sometimes', 'praise', 'It is a compliment to yourself, and it doesn’t name one thing that went wrong.'],
  ['I always end up doing everything', 'praise', 'It makes the others look bad, and you look good.'],
  ['I find it hard to stop working', 'praise', 'They have heard it many times, and they don’t believe it.'],
];
const JOB: Card[] = [
  ['I make careless mistakes with numbers', 'job', 'Numbers without mistakes are what an analyst is there for.'],
  ['I don’t like it when somebody marks up my pages', 'job', 'It will happen to every page that you make in the first year.'],
  ['I often miss deadlines', 'job', 'The whole team waits for the page that you are making.'],
  ['Spreadsheets bore me', 'job', 'You would look at one for most of the day.'],
  ['I’m not good at keeping things to myself', 'job', 'Everything that you would work on is secret.'],
  ['I get sloppy when it’s late', 'job', 'Much of the work is done late, and that is when they need you to be careful.'],
  ['I don’t like being told what to do', 'job', 'An analyst gets the work from other people, all day.'],
];

/** Hard questions with a calm answer in five sentences: the plain fact, one reason, what changed, what shows that it worked, and an offer to look closer. */
const CALM: { asks: string; said: [string, string, string, string, string] }[] = [
  { asks: 'You got a D in statistics.', said: ['I did, and I earned it.', 'I stopped going after the second week, because I thought the book would be enough.', 'The next fall I took the class again and sat in the front row, three times a week.', 'That time I got a B plus.', 'If you’d like to see whether it stuck, ask me what a standard deviation is.'] },
  { asks: 'Your GPA is only 3.1.', said: ['It is, and most of that is my first year.', 'I worked 30 hours a week back then and took five classes on top of it.', 'So in my second year I cut the job to 12 hours.', 'With the shorter weeks I’ve had a 3.6 every semester.', 'You’ll find all of them on the transcript, one by one.'] },
  { asks: 'You left this job after two months.', said: ['I quit, and I would do it differently today.', 'The work wasn’t what I had expected, and I had never asked.', 'So before I took the next job, I asked to spend a day there.', 'I stayed at that one for two years.', 'They’ll tell you about it if you call. The number is on the page.'] },
  { asks: 'You’ve changed your major twice.', said: ['Yes, twice, and it cost me a semester.', 'I had picked the first two because my friends did.', 'Before the third one I sat in on classes for two weeks and talked to people who had the job.', 'That was two years ago, and I haven’t looked around since.', 'If you ask me about cost accounting, you’ll see why.'] },
  { asks: 'We turned you down last year.', said: ['You did, and you were right.', 'You asked me what a balance sheet is, and I couldn’t explain it.', 'So I took two accounting classes, and I built balance sheets for two companies.', 'Both of them balance, and I know why the first one didn’t at the start.', 'I have that one with me, if you want to see it.'] },
  { asks: 'You didn’t finish your internship project.', said: ['No, I didn’t, and I told them too late.', 'I had planned four weeks for something that takes six.', 'Now I write a date next to every step and send the list to whoever is waiting for it.', 'The last two projects that I ran with such a list were done a day early.', 'One of the lists is in my folder, if you’d like to see how it looks.'] },
  { asks: 'Your letter had the name of another bank in it.', said: ['It did. I saw it ten minutes after I had sent it.', 'I had changed an old letter, because it was late and that was faster.', 'Since then I start each one from an empty page, and a friend reads it before it goes out.', 'She has read twelve so far, and she had to stop only one.', 'I’ve brought the one that I should have sent you, if you’d like to have it.'] },
  { asks: 'You ran for treasurer of your club and lost.', said: ['I did, by 40 votes.', 'I had only talked to people who already knew me.', 'The next year I went to see all the others, table by table.', 'That time I won, and I’ve kept the books for two semesters.', 'Every member can look at them. I’ve brought a page, if you’d like to see how I keep them.'] },
  { asks: 'You speak very quietly.', said: ['I know. I’ve heard it before.', 'I was always the youngest at the table, so I got used to waiting.', 'Last year I started to read out the announcements in our dining hall, every day at noon.', 'By the second month the people at the back had stopped asking what I said.', 'If I get too quiet today, raise a hand, and I’ll turn it up.'] },
  { asks: 'It took you five years to finish.', said: ['Yes, one year longer than I had planned.', 'My father got ill in my second year, and I ran his shop for two semesters.', 'When he was back on his feet, I went back to college and took six classes at a time.', 'I did that twice in a row, and my grades were better than before.', 'He still calls me about the books on Sundays, so ask me how the shop is doing.'] },
  { asks: 'You failed your first exam in accounting.', said: ['I did. I had 41 points out of 100.', 'I had learned the rules by heart, and the exam asked what they were for.', 'After that I wrote down, next to every rule, what would go wrong without it.', 'On the final I had 88.', 'Pick any rule you like, and I’ll tell you what it’s for.'] },
  { asks: 'You have only ever worked for your parents.', said: ['Almost. I worked at their restaurant from the age of fourteen.', 'They needed somebody on weekends, and I never looked any further.', 'So last summer I took a job at a place where nobody knew my name.', 'That place asked me back for the winter, and now I train the new people there.', 'My manager has offered to talk to you. Her number is on the page.'] },
  { asks: 'Your team lost the case competition in the first round.', said: ['We did, and by a lot.', 'We had 40 slides for ten minutes, and nobody got to hear our answer.', 'The next time we wrote the last slide first, and we stopped at eight.', 'With those eight we came in second out of 22 teams.', 'I have them with me. In ten minutes you would hear the answer in the first one.'] },
  { asks: 'You have never led a team.', said: ['That’s true. I’ve never had the title.', 'At the warehouse the leads were always people who had been there for ten years.', 'So I took the night shift, which had no lead, and wrote the list of who does what.', 'It ran that way for five months, and nobody quit.', 'Two people from that shift said that you may call them. Their names are on the page.'] },
  { asks: 'You’re not a finance major.', said: ['No, I study biology.', 'I chose it at eighteen, because I liked the lab.', 'Last year I noticed that I always read the business pages first, so I’ve taken three accounting classes since.', 'I got an A minus in the last one, and that was the hard one.', 'Ask me something from it. I’d rather show you than tell you.'] },
  { asks: 'The student fund that you ran lost a third of its money.', said: ['It did, and it was my idea that lost it.', 'I had put half of the money into one company, because I liked its product.', 'After that, no idea got more than five percent of the money.', 'So when one of them fell by half the next year, it cost the fund two and a half percent.', 'I wrote a page on each of them. Pick one, and I’ll tell you why I bought it.'] },
];

/** A hard question, what is true, two ways to begin, and four that sensible people try. */
interface First { asks: string; truth: (name: string) => string; right: [string, string][]; wrong: [string, string][] }
const FIRSTS: First[] = [
  {
    asks: 'Your GPA is below what we usually take.', truth: (x) => `${x}’s GPA is 3.2, and the last two semesters were 3.6.`,
    right: [['It is. It’s a 3.2, and the last two semesters were 3.6', 'It gives the number as the transcript has it, and then says what has changed.'], ['You’re right. May I show you what changed after my first year?', 'It agrees, and it offers something they can check.']],
    wrong: [['It’s nearly a 3.3', '“Nearly” makes them look it up. Say the number that is on the transcript.'], ['Grades don’t say much about a person', 'It sounds like an excuse, and they do use grades.'], ['My school grades very hard', 'It may be true. It still puts the reason on somebody else.'], ['I had a lot going on back then', 'It raises a question and leaves it open.']],
  },
  {
    asks: 'You seem nervous.', truth: (x) => `${x} is nervous, and everybody can see it.`,
    right: [['I am. I’ve worked toward this for a year', 'It is true, and it says why. Now both of you can go on.'], ['A little, yes. It gets better after the second question', 'It is honest and light, and it asks for nothing.']],
    wrong: [['No, not at all', 'They can see that it isn’t true, and it is one of the first things you have told them.'], ['Sorry, I’m usually much better than this', 'Nobody had asked for an apology. Now they wonder what is wrong.'], ['The person before you was a little scary', 'They may tell that person this afternoon. And it makes somebody else the reason.'], ['It’s only the coffee', 'It is small, and it isn’t true. They will think of it when you tell them something large.']],
  },
  {
    asks: 'No. That answer was wrong.', truth: (x) => `${x} had mixed something up.`,
    right: [['Thank you. Where did I go wrong?', 'It takes one second, and you learn something.'], ['Then let me start again and say each step', 'They see how you work when something is wrong. That is a large part of the job.']],
    wrong: [['That’s how we learned it in class', 'Now it is the fault of the class. They wanted to see what you do next.'], ['Are you sure?', 'They are. If you have a reason to doubt it, show the reason.'], ['I’m so sorry, that was stupid of me', 'It is too much. Now they have to cheer you up.'], ['Yes, that’s what I meant', 'You said something else, and they heard it.']],
  },
  {
    asks: 'You were with a competitor of ours last summer. What are they working on?', truth: (x) => `${x} knows about two of their deals that are not public.`,
    right: [['I can’t tell you that, and I’d keep your deals to myself as well', 'It says no, and it gives a good reason to hire you.'], ['What’s on their website, and a few things that aren’t mine to tell', 'It is friendly and true, and the door is closed.']],
    wrong: [['They’re selling a pump company, but it isn’t going well', 'Now they know something about that deal, and something about you.'], ['I can tell you about the small ones', 'Small deals are secret too.'], ['I’ll tell you if I get the job', 'It puts a price on somebody else’s secret.'], ['I’m not supposed to say, but it’s a big one', 'Half a secret is a secret told. And you have said that you know better.']],
  },
  {
    asks: 'What didn’t you like about your last boss?', truth: (x) => `${x}’s boss always wanted to see drafts much earlier than ${x} liked.`,
    right: [['We worked at different speeds, so I learned to show things earlier', 'There was a real difference, nobody looks bad, and something came of it.'], ['I had to show drafts before I was happy with them. I do that by myself now', 'It is honest, and in the end the boss was right.']],
    wrong: [['There was never any time for the staff', 'It isn’t what happened, and they will wonder what you would say about them.'], ['Nothing. I had the perfect boss', 'Nobody is perfect. It sounds as if you were hiding something.'], ['How much time do you have?', 'It is a joke, and somebody who isn’t here pays for it.'], ['I knew the business better than my boss did', 'It makes you large and somebody else small. The person asking is a boss, too.']],
  },
  {
    asks: 'If we offered you the internship right now, would you say yes?', truth: (x) => `${x} would like to work there, and has one more interview on Thursday that ${x} wants to go to.`,
    right: [['I’d love to. I have one more talk on Thursday, and you’d have my final answer on Friday', 'It is true, it has a day in it, and it can be kept.'], ['I’m close to it. May I finish one conversation on Thursday and call you on Friday?', 'It is honest about the other firm, and it asks for one day.']],
    wrong: [['Yes, absolutely', 'It isn’t true yet. If you take it back on Friday, they may remember it for years.'], ['I already have three other offers', 'It isn’t true, and they may ask which ones.'], ['That depends on what you pay', 'It tells them what comes first for you. The pay is a fair question once there is an offer.'], ['I’d have to think about it', 'About what, and until when? Give them the reason and the day.']],
  },
  {
    asks: 'It says here that you were let go. Why?', truth: (x) => `${x} was late three times in one month. At the next job ${x} never was.`,
    right: [['I was late three times in one month. That was my own doing', 'It is the whole story in one breath, and nobody else is in it.'], ['I was late three times. At the next job I never was', 'What happened, what is different now, and a stop.']],
    wrong: [['It was a misunderstanding', 'They may call and ask. Then you have two problems.'], ['They were cutting staff anyway', 'It isn’t true, and one phone call shows it.'], ['The manager never liked me', 'Maybe so. It leaves out the three mornings.'], ['I’d rather talk about my strengths', 'Now they will think that it was worse than it was.']],
  },
  {
    asks: 'I don’t think you’re ready for this job.', truth: () => 'They have not said why.',
    right: [['What would you need to see from me?', 'It turns a judgment into something that you can do.'], ['You may be right. What is missing the most?', 'It doesn’t argue, and you will get an answer that you can use.']],
    wrong: [['I disagree. I’m more than ready', 'It is your word against theirs, and they decide.'], ['I’m a fast learner', 'Everybody says so. They have a doubt, so ask what it is.'], ['Okay. Thank you for your time', 'You have agreed and left. There may have been a way.'], ['Then why did you invite me?', 'Now they have to defend themselves, and the talk is over.']],
  },
];

/** The same kind of question, with the evening's notes. `stray` is the excuse or the boast that has to stay out. */
interface Hard { asks: string; fact: string; cost: string; change: string; proof: string; stray: [note: string, why: string]; answer: string; next: { ask: string; answer: string } }
const HARD: Hard[] = [
  { asks: 'What’s your biggest weakness?', fact: 'Says yes too fast', cost: 'Three group projects in one month, one of them two days late', change: 'Looks at the week first and answers the next morning', proof: 'Said no twice since October, and nothing has been late', stray: ['Also a bit of a perfectionist', 'It turns a real weakness into praise.'], answer: 'I say yes too fast. In the spring I joined three group projects in the same month, and one of them went in two days late because of me. My partner had to explain it to the professor. Now I look at my week first, and I answer the next morning. I’ve said no twice since October, and nothing has been late. It still feels rude every time.', next: { ask: 'And if I need a yes right away?', answer: 'Then I’ll say yes, and I’ll tell you what has to wait for it. If that’s the wrong thing to move, you can say so while there’s still time.' } },
  { asks: 'You have no finance experience. Why should I believe you can do this?', fact: 'True, no finance job yet', cost: 'Two years in the stockroom of a hardware store', change: 'Built a model of a listed hardware chain', proof: 'Counted 4,000 items in January and was off by eleven', stray: ['Is a very fast learner', 'Everybody says so. The model shows it.'], answer: 'I haven’t had a job in finance, that’s true. I worked in the stockroom of a hardware store for two years. In January we counted 4,000 items, and we were off by only eleven, because I went back over the screws. That isn’t finance. It’s being careful when it’s late and boring. And I’ve started on the finance. I built a model of a listed hardware chain, and I can show you where it breaks.', next: { ask: 'So where does it break?', answer: 'At the leases. The chain rents all of its stores, and I first treated the rent like any other cost. Then I compared my debt with theirs, and mine was far too low. I’m rebuilding that part now.' } },
  { asks: 'There’s somebody in the lobby with better grades. Why you?', fact: 'Can’t speak for them', cost: 'Opened up a bakery at four in the morning', change: 'Has read about every deal on the firm’s website', proof: 'Three semesters without being late, and the manager’s number is on the resume', stray: ['Grades don’t say much anyway', 'It makes somebody else’s work small, and that somebody isn’t in the room.'], answer: 'I haven’t met them, so I can’t tell you that I’m better. I can tell you what you’d get. For three semesters I opened up a bakery at four in the morning, and I was never late. I’ve read about every deal on your website, so I know what I’m asking for. My old manager’s number is on the page I gave you. Please call her before you decide.', next: { ask: 'What will she say about you?', answer: 'That I’m quiet before six. And that I once made 200 rolls without salt, and told her before the first one was sold. She tells that story better than I do.' } },
  { asks: 'We don’t usually hire from your school. Why should we look at you?', fact: 'Has known it from the start', cost: 'Wrote to 26 people in the business since September', change: 'Took accounting a semester early', proof: 'Nine of the 26 answered, and there is a page about the firm’s last deal in the folder', stray: ['The program is really underrated', 'It defends the school, and they asked about you.'], answer: 'I’ve known that from the start, so I didn’t wait for anybody to come to us. Since September I’ve written to 26 people who do this work, and nine of them answered. I took accounting a semester early, to be ready for your questions. And I wrote one page about the last company you sold. It’s in this folder. Tell me where I’m wrong, and you’ll know more about me than a school’s name can tell you.', next: { ask: 'What did the nine tell you?', answer: 'Most of them told me to learn accounting before anything else. One told me to stop writing long emails. My first ones had four paragraphs. The ones that got answers had four sentences.' } },
  { asks: 'You got a C in calculus. What happened?', fact: 'Earned it', cost: 'Skipped the homework, because it wasn’t graded', change: 'Every problem set since then, and a study group on Mondays', proof: 'B plus in statistics the next semester', stray: ['The professor was hard to understand', 'It puts the reason on somebody else.'], answer: 'I earned it. The homework wasn’t graded, so I skipped it, and at the first exam I found out what it was for. By then I was four weeks behind, and I never caught up. The next semester I took statistics. I did every problem set, graded or not, and I met with two friends on Mondays to compare. That was a B plus. I still do the homework first, and I still don’t enjoy it.', next: { ask: 'What if there’s no homework here to warn you?', answer: 'Then I’ll make my own. I’d ask to see how somebody else built the last one, do it myself, and compare. It would be like my Mondays, with other people.' } },
  { asks: 'There’s nothing here for last summer. What were you doing?', fact: 'Nothing that belongs on a resume', cost: 'Applied to six places in April, too late for most', change: 'Once a month, reads the yearly report of a listed company and writes a page about it', proof: 'Three pages so far, the last one is in the folder', stray: ['Took time for personal growth', 'It dresses up an empty summer, and they will ask what it means.'], answer: 'Nothing that belongs on a resume. I applied to six places in April, too late for most of them, so I painted fences for a neighbor. In September I started over. Once a month I read the yearly report of a listed company and write a page about it. I’ve done three, and the last one is in this folder. And for next summer I applied in the first week.', next: { ask: 'What’s on the last page?', answer: 'A company that rents out scaffolding. Its sales grew by a tenth, and the cash from its business fell, because builders paid later than the year before. I don’t know yet if that was one bad year. It’s the question at the bottom of the page.' } },
  { asks: 'We turned you down last year. Why are you back?', fact: 'It was the right decision', cost: 'Couldn’t explain how a cash flow statement works', change: 'Took the second accounting class', proof: 'Explains one statement to a roommate every Friday', stray: ['It was just a bad day', 'It takes back the first sentence, which says that they were right.'], answer: 'Because you were right. Last year you asked me how a cash flow statement works, and I couldn’t explain it. I wrote your question down in the parking lot. Since then I’ve taken the second accounting class, and every Friday I explain one statement to my roommate, who studies music. Once she can follow it, I know that I’ve understood it. So please ask me again.', next: { ask: 'All right. Why isn’t profit the same as cash?', answer: 'Because profit counts a sale when we deliver, and the customer may pay sixty days later. And it spreads the price of a machine over ten years, although the money went out on the first day.' } },
  { asks: 'You quit the rowing team after one season. Do you give up easily?', fact: 'Did quit, and told the coach in person', cost: 'Practice at five, and a job that ended at one in the morning', change: 'Kept the job, and adds up the hours before joining anything', proof: 'Three years in the same job, shift lead since the spring', stray: ['The coach had favorites', 'It puts the reason on somebody who isn’t here to answer.'], answer: 'I did quit, and I told the coach in person. Practice started at five, and my job ended at one in the morning. I tried both for a season, and I was bad at both. I needed the job, so I kept the job. That was three years ago. I’m still there, and since the spring I’ve been running the shift. Now I add up the hours before I join anything.', next: { ask: 'The hours here are worse. Have you added those up?', answer: 'Yes, with one of your analysts on the phone. That’s why I’d stop the other job in May. I can do one thing at that pace, and I’ve learned that I can’t do two.' } },
];

const GRADES: [string, number][] = [['A', 4], ['A minus', 3.7], ['B plus', 3.3], ['B', 3], ['B minus', 2.7], ['C', 2]];
const CLASSES = ['Accounting', 'Finance', 'Statistics', 'Economics', 'Writing', 'Marketing', 'History', 'Business law'];
const two = (x: number): string => roundTo(x, 2).toFixed(2);
const clean = (x: number): boolean => whole(roundTo(x * 100, 6));
/** A semester of four classes with one C in it, on top of what was there before. */
function semester(rng: Rng) {
  return draw(rng, (r) => {
    const credits = r.shuffle([3, 3, 4, 5]), grades = [GRADES[5], ...Array.from({ length: 3 }, () => r.pick(GRADES.slice(0, 5)))], before = r.pick([30, 45, 60, 75]), gpa = r.int(290, 375) / 100;
    const rows = r.some(CLASSES, 4).map((name, i) => ({ name, credits: credits[i], grade: grades[i] })), points = sum(rows.map((x) => x.credits * x.grade[1])), all = before + 15;
    return { rows: r.shuffle(rows), before, gpa, points, all, term: points / 15, after: (before * gpa + points) / all };
  }, (s) => clean(s.term) && clean(s.after) && whole(roundTo(s.before * s.gpa * 10, 6)) && Math.abs(s.term - s.gpa) >= 0.1);
}

export const drills: Drill[] = [
  drill('fit.curve/weakness', 'A weakness you can use', [1, 2], (rng, level) => {
    const name = student(rng), cards = deal(rng, level === 1 ? [...USE, ...PRAISE] : [...USE, ...PRAISE, ...JOB], level === 1 ? { use: 3, praise: 3 } : { use: 3, praise: 2, job: 2 });
    return {
      kind: 'sort', prompt: `“What’s your biggest weakness?” ${name} has written down ${level === 1 ? 'six' : 'seven'} answers. ${level === 1 ? `Which could ${name} use, and which are praise in disguise?` : `Which could ${name} use, which are praise in disguise, and which would make them doubt that ${name} can do the job?`}`,
      bins: level === 1 ? [{ id: 'use', label: 'Use it' }, { id: 'praise', label: 'Praise' }] : [{ id: 'use', label: 'Use it' }, { id: 'praise', label: 'Praise' }, { id: 'job', label: 'The job' }], cards,
      hints: ['Would somebody who knows this person well nod, and has it cost them something?', level === 1 ? 'A useful one says what is being done about it.' : 'What does an analyst do all day? Numbers, pages, corrections and secrets.'],
      solution: solution('A real fault that has cost you something, and something you do about it that one can picture.', cardSteps(cards), 'Four tests: a friend would nod, it cost you something, you do something about it, and it isn’t the job itself.', 'I ask for help too late. In the spring I lost a whole Sunday to one formula, and then a friend found the mistake in two minutes. Now an alarm goes off after half an hour, and I ask. I still don’t like it when it rings.'),
      seconds: level === 1 ? 45 : 60,
    };
  }),

  drill('fit.curve/calm', 'A hard question, answered calmly', [1], (rng) => {
    const c = rng.pick(CALM), name = student(rng), who = rng.pick(['An associate', 'A vice president', 'A partner', 'A director']);
    return {
      kind: 'order', prompt: `${who} looks up from the page and says to ${name}: “${c.asks}” Put the five sentences of a calm answer in order.`, items: [...c.said],
      hints: ['First say that it is true. Then give one reason, and only one.', 'After the reason comes what changed, and then what shows that it worked.'],
      solution: solution('It is true, one reason, what changed, what shows that it worked, and an offer to look closer.', [
        step(`**It is true.** “${c.said[0]}” They have it in front of them, so there is nothing to win by arguing.`), step(`**One reason.** “${c.said[1]}” With three it becomes an excuse.`), step(`**What changed.** “${c.said[2]}”`), step(`**What shows it.** “${c.said[3]}”`), step(`**An offer.** “${c.said[4]}” Then stop.`),
      ], 'Say it is true, give one reason, say what changed and what shows it. Then stop.', 'When they put a finger on something weak, I say yes first. Then one reason, and then what I did about it. The longer I explain, the worse it sounds.'),
      seconds: 60,
    };
  }),

  drill('fit.curve/first', 'What do you say first?', [2], (rng) => {
    const q = rng.pick(FIRSTS), name = student(rng), quoted = ([text, why]: [string, string]): [Rich, Rich] => [`“${text}${/[?]$/.test(text) ? '' : '.'}”`, why], right = quoted(rng.pick(q.right));
    return {
      kind: 'choice', prompt: `“${q.asks}” What is true: ${q.truth(name)} How should ${name} begin?`, options: choose(rng, right, q.wrong.map(quoted)),
      hints: ['Cross out what isn’t true, and what puts the reason on somebody else.', 'What would you like to hear if you had asked?'],
      solution: solution(right[0], [step(right[1]), step('It is honest and short, and nobody else gets the blame. After a sentence like that the hard part is over.')], 'Begin with what is true, in one sentence. The rest gets easier.', 'I don’t need a clever answer to a hard question. I need a true first sentence. After that they mostly want to know what I did about it.'),
      seconds: 50,
    };
  }),

  drill('fit.curve/gpa', 'What can the GPA still become?', [2, 3], (rng, level) => {
    const name = student(rng);
    if (level === 2) {
      const s = semester(rng), low = s.rows.find((x) => x.grade[1] === 2) ?? s.rows[0];
      return {
        kind: 'number', prompt: `${name} had a ${two(s.gpa)} after ${s.before} credits. This semester has a C in ${low.name.toLowerCase()} in it. What is the average of this semester, and what is the GPA now? Weight each grade by its credits, and use two decimals.`,
        show: [{ type: 'table', head: ['Class', 'Credits', 'Grade'], rows: s.rows.map((x) => [x.name, `${x.credits}`, `${x.grade[0]} (${x.grade[1].toFixed(1)})`]) }],
        fields: [
          blank('term', 'Average of this semester', s.term, 'num', { decimals: 2, within: { abs: 0.011 }, traps: [trap(sum(s.rows.map((x) => x.grade[1])) / 4, 'That counts every class the same. A class with more credits weighs more.')] }),
          blank('after', 'GPA now', s.after, 'num', { decimals: 2, within: { abs: 0.011 }, traps: [trap((s.gpa + s.term) / 2, `That counts one semester as much as all ${s.before} credits before it.`)] }),
        ],
        hints: ['Multiply each grade by its credits, add them up, and divide by 15.', `Before this semester there were ${s.before} times ${two(s.gpa)} points, which is ${n(roundTo(s.before * s.gpa, 1))}.`],
        solution: solution(`The semester is a ${two(s.term)}, and the GPA is now ${two(s.after)}.`, [
          step('The points of this semester.', `${s.rows.map((x) => `${x.credits} * ${x.grade[1].toFixed(1)}`).join(' + ')} = ${n(roundTo(s.points, 1))}`), step('Over its 15 credits.', `${n(roundTo(s.points, 1))} // 15 = ${two(s.term)}`), step('All the points so far.', `${s.before} * ${two(s.gpa)} + ${n(roundTo(s.points, 1))} = ${n(roundTo(s.before * s.gpa + s.points, 1))}`), step('Over all the credits.', `${n(roundTo(s.before * s.gpa + s.points, 1))} // ${s.all} = ${two(s.after)}`),
        ], 'Write the GPA the way your transcript has it. They can ask for the transcript, and then a number that is too high is the larger problem.', `It’s a ${two(s.after)}, and there’s a C in it. I’d rather say so before you find it. ${s.after < s.gpa ? `It was a ${two(s.gpa)} before this semester, so I know what I have to work on.` : `It went up a little all the same, because the other classes went well.`}`),
        seconds: 150,
      };
    }
    const d = draw(rng, (r) => { const before = r.pick([45, 60, 75, 90]), left = r.pick([15, 30]), gpa = r.int(290, 345) / 100, goal = r.pick([3.3, 3.4, 3.5, 3.6]), all = before + left; return { before, left, gpa, goal, all, best: (before * gpa + left * 4) / all, need: (all * goal - before * gpa) / left }; }, (x) => clean(x.best) && clean(x.need) && whole(roundTo(x.before * x.gpa * 10, 6)) && x.goal - x.gpa >= 0.05 && x.need >= 3.5 && x.need <= 4.9 && Math.abs(x.need - 4) >= 0.05);
    const can = d.need <= 4, when = d.left === 15 ? 'by the end of next semester' : 'by the end of next year';
    return {
      kind: 'number', prompt: `${name} has a ${two(d.gpa)} after ${d.before} credits and tells people that it will be ${two(d.goal)} ${when}. There are ${d.left} credits until then, and the best grade counts 4.0. What is the highest GPA that ${name} can still reach by then? And what average would ${name} need for the ${two(d.goal)}? You may need a calculator.`,
      fields: [
        blank('best', 'Highest GPA possible', d.best, 'num', { decimals: 2, within: { abs: 0.011 }, traps: [trap((d.gpa + 4) / 2, `That counts the next ${d.left} credits as much as the ${d.before} before them.`)] }),
        blank('need', 'Average needed', d.need, 'num', { decimals: 2, within: { abs: 0.011 }, traps: [trap(2 * d.goal - d.gpa, `That counts the next ${d.left} credits as much as the ${d.before} before them.`)] }),
      ],
      hints: [`So far there are ${d.before} times ${two(d.gpa)} points. With nothing but the best grade, ${d.left} times 4.0 would come on top.`, `For the ${two(d.goal)} it takes ${d.all} times ${two(d.goal)} points in all.`],
      solution: solution(`The highest is ${two(d.best)}, and the ${two(d.goal)} would take an average of ${two(d.need)}. ${can ? 'That is possible, and hard.' : 'Nobody can get that, so the promise can’t be right.'}`, [
        step('The points so far.', `${d.before} * ${two(d.gpa)} = ${n(roundTo(d.before * d.gpa, 1))}`), step('With the best grade in every class.', `(${n(roundTo(d.before * d.gpa, 1))} + ${d.left} * 4.0) // ${d.all} = ${two(d.best)}`), step(`The points it takes for a ${two(d.goal)}.`, `${d.all} * ${two(d.goal)} = ${n(roundTo(d.all * d.goal, 1))}`), step(`Those still to come, over ${d.left} credits.`, `(${n(roundTo(d.all * d.goal, 1))} - ${n(roundTo(d.before * d.gpa, 1))}) // ${d.left} = ${two(d.need)}`),
      ], 'Work a promise out before you make it. An interviewer can do this sum in a minute.', can
        ? `It’s a ${two(d.gpa)} today. If I average ${two(d.need)} from here, it’ll be ${two(d.goal)}. I can’t promise you that, so please go by the ${two(d.gpa)}.`
        : `It’s a ${two(d.gpa)}. Even with the best grade in every class it would be ${two(d.best)} ${when}, so I won’t tell you that it’ll be a ${two(d.goal)}. What I can show you is which way it’s going.`),
      seconds: 150,
    };
  }),

  drill('fit.curve/say', 'Say it: the question you hoped not to get', [2], (rng) => {
    const h = rng.pick(HARD), name = student(rng);
    return {
      kind: 'recall', prompt: `“${h.asks}” These are ${name}’s notes. Pretend that they are yours and answer out loud, calmly, in about 30 seconds. One of the notes is better left out.`,
      show: [notes(rng.shuffle([h.fact, h.cost, h.change, h.proof, h.stray[0]]))],
      points: [
        { id: 'fact', text: `Begins with what is true, without a detour. In the notes: “${h.fact}.”`, must: true },
        { id: 'cost', text: `Says what happened or what they did, with something one can picture: “${h.cost}.”` },
        { id: 'change', text: `Says what they do or did about it: “${h.change}.”`, must: true },
        { id: 'proof', text: `Gives something that can be checked: “${h.proof}.”`, must: true },
        { id: 'stray', text: `Leaves out “${h.stray[0]}”. ${h.stray[1]}` },
      ],
      talk: 30, follow: [h.next],
      hints: ['Say what is true in the first sentence. Then what you did about it, and what shows it.', `Begin with the plain fact: “${h.fact}.”`],
      solution: solution(h.answer, [step('**What is true,** in the first sentence. After that nobody has to pull it out of you.'), step('**What you did about it.** Something that one can picture.'), step('**What shows it.** A number, a name or a thing you brought along.'), step('**Then stop.** Whoever goes on explaining begins to sound sorry.')], 'Yes, this is what happened. This is what I did about it. This shows it. Stop.'),
      seconds: 75,
    };
  }),
];
