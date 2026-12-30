/** Your own story: which sentences only you could say, how long it runs, the order of its parts, which line can go, and saying it out loud from a few notes. */
import { drill, fact, facts, solution, step, trap, type Drill, type Rich } from '~/drills/kit';
import { blank, cardSteps, choose, deal, draw, notes, secondsFor, student, whole, wordsIn, type Card } from './_kit';

/** A made-up student's answer in the four parts a good one has. `proof` can be left out. `notes` are the same things as somebody would jot them down: who, the detail, what started it, what they did, what came of it. */
interface Story { who: [string, string]; spark: string; did: string; proof: string; room: string; notes: [string, string, string, string, string]; next: { ask: string; answer: string } }
const STORIES: Story[] = [
  {
    who: ['I’m a sophomore in finance, and I grew up above my parents’ feed store.', 'I study finance, I’m in my second year, and my parents run a feed store.'],
    spark: 'When I was fifteen, the store had its best month ever and still could not pay for hay. I wanted to know how that could be.', did: 'So I took accounting a year early, and then I built a sheet that shows what the store will owe over the next eight weeks.', proof: 'My father still opens that sheet every Monday.',
    room: 'You sell companies like the ones that store buys from, and I’d like to learn what makes one of them worth buying.',
    notes: ['Second year, finance', 'Parents run a feed store', 'At 15: the best month ever, and no money for hay', 'Took accounting early, then built a sheet with what the store owes over the next eight weeks', 'Father opens it every Monday'],
    next: { ask: 'What is on that sheet?', answer: 'One line for each week: what customers should pay us, what we owe, and what is left in the bank. The weeks that go below zero turn red, so we can call a supplier before the bill is due.' },
  },
  {
    who: ['I’m a junior in accounting, and on weekends I work at a marina.', 'I’m in my third year of accounting, and on weekends I pump gas for boats at a marina.'],
    spark: 'Two summers ago the owner sold the place. Three buyers walked the docks, and they asked completely different questions.', did: 'I wanted to know what they had been looking for, so I read the yearly reports of two listed boat companies and wrote down my guesses.', proof: 'The old owner read my two pages and told me which guesses were wrong.',
    room: 'I’d like to be there the next time an owner sells, and from what I’ve read, that is most of what you do.',
    notes: ['Third year, accounting', 'Works weekends at a marina', 'The owner sold it: three buyers, three sets of questions', 'Read two yearly reports to find out what they wanted, and wrote two pages of guesses', 'The old owner said which guesses were wrong'],
    next: { ask: 'What did the three buyers ask about?', answer: 'One asked about the land, one about the waiting list for places, and one about the fuel. The one who asked about the waiting list paid the most, and raised the prices in the first year.' },
  },
  {
    who: ['I’m in my second year of economics, and I pay for it by driving for a pharmacy.', 'I’m a sophomore in economics, and four nights a week I deliver prescriptions.'],
    spark: 'On my route there were two small pharmacies that looked the same to me, and one of them closed.', did: 'I asked the owner of the other one why, and we spent three evenings comparing what her suppliers charged.', proof: 'She changed one supplier, and that saves her about $900 a month.',
    room: 'I’d like to do that with whole companies, and with people who can show me how. That’s why I applied here.',
    notes: ['Second year, economics', 'Drives for a pharmacy to pay for college', 'Two pharmacies that looked the same, and one closed', 'Asked the other owner why, and spent three evenings comparing her suppliers', 'She saves about $900 a month'],
    next: { ask: 'Why did the first one close?', answer: 'From what the other owner told me, it paid its suppliers faster than the insurers paid it. It was selling enough, and it ran out of cash anyway.' },
  },
  {
    who: ['I’m in my second year of finance, and my family grows peaches.', 'My family grows peaches, and I’m the first one in it to study finance.'],
    spark: 'One spring a frost took half of the crop, and the bank still wanted its payment in June.', did: 'My mother took me along to see the bank. Afterward I went through our loan agreement, one definition at a time, until I knew what we had signed.', proof: 'The next year I wrote the two pages that the bank asked for.',
    room: 'Since then I’ve wanted to work on the deals behind agreements like that one, and that’s what brings me here.',
    notes: ['Second year, finance', 'Family grows peaches', 'A frost took half of the crop, and the bank still wanted its payment', 'Went through the loan agreement, one definition at a time', 'Wrote the two pages for the bank the next year'],
    next: { ask: 'And what had you signed?', answer: 'A loan that had to be paid on a date, whatever the crop did. The new one lets us pay after the harvest. It costs a little more, and my mother sleeps better.' },
  },
  {
    who: ['I’m a sophomore in finance, and I came to it through the college radio station.', 'I study finance, I’m in my second year, and I got there by way of the college radio station.'],
    spark: 'In my first year the station was about to close, because it was $14,000 short and nobody could say why.', did: 'I went through two years of receipts and found that a third of its money went to the rent for a tower it no longer used.', proof: 'It gave up the tower, and it is still on the air.',
    room: 'I like finding things like that, and I’ve read that a good part of selling a company is finding them before the buyer does. I’d like to learn that here.',
    notes: ['Second year, finance', 'Came to it through the college radio station', 'The station was $14,000 short, and nobody knew why', 'Went through two years of receipts and found the rent for a tower nobody used', 'The station is still on the air'],
    next: { ask: 'How did you find the tower?', answer: 'I sorted everything by who got paid. One name came up every month, and nobody at the station knew it. So I called the number on the bill.' },
  },
  {
    who: ['I’m in my second year of finance, and I’ve been a lifeguard at the same pool since I was sixteen.', 'I’m a sophomore in finance, and every summer I’m a lifeguard at the same pool.'],
    spark: 'Last year a chain bought the pool, and the first thing it did was raise the price of a season pass by a third.', did: 'I had the sign-in sheets, so in the fall I compared who had left with what everybody else had paid.', proof: 'The pool had lost a fifth of its members, and it took in more money than before.',
    room: 'I had never looked at a price that way. I’d like to do it with people who look at companies before they are bought.',
    notes: ['Second year, finance', 'Lifeguard at the same pool since sixteen', 'A chain bought the pool and raised the price of a pass by a third', 'Used the sign-in sheets to compare who left with what the others paid', 'A fifth of the members left, and it took in more'],
    next: { ask: 'So was it a good idea to raise the price?', answer: 'For one summer, yes. Four out of five stayed and paid a third more, so it took in about 7% more. I’d want to see the second summer before I called it a good idea.' },
  },
  {
    who: ['I’m in my second year of finance, and before that I loaded trucks at a warehouse for two years.', 'I loaded trucks at a warehouse for two years before I came here to study finance.'],
    spark: 'The warehouse was sold while I was there, and the new owner asked each of us what we would fix.', did: 'I showed him the corner where returned goods sat for months, and he had me count what was in it.', proof: 'It came to about $60,000, and most of it could still be sold.',
    room: 'That sale was the most interesting thing I saw in two years. I looked up who works on sales like it, and that’s how I found you.',
    notes: ['Second year, finance', 'Loaded trucks for two years before college', 'The warehouse was sold, and the new owner asked what we would fix', 'Showed him a corner full of returned goods, and counted it for him', 'About $60,000, and most of it could still be sold'],
    next: { ask: 'How do you count a corner of returned goods?', answer: 'Box by box, with the packing slip. I wrote down what each thing had cost, and whether it was still in one piece. Anything broken counted as nothing.' },
  },
  {
    who: ['I’m a finance sophomore, and I repair phones in my dorm room.', 'I repair phones in my dorm room, and I’m in my second year of finance.'],
    spark: 'Last spring a shop in town offered to buy my customer list, and I had no idea what to ask for it.', did: 'So I counted how many customers had come back within a year, worked out what one more repair from each would leave me, and asked for $1,500.', proof: 'We agreed on $1,200, and the owner told me later that she would have paid more.',
    room: 'I’d like to be better prepared for a conversation like that, and preparing owners for it is what you do.',
    notes: ['Second year, finance', 'Repairs phones in a dorm room', 'A shop offered to buy the customer list', 'Counted the customers who had come back, put a price on each, and asked for $1,500', 'Got $1,200, and the owner would have paid more'],
    next: { ask: 'How did you get to $1,500?', answer: 'About 100 customers had come back, and a repair leaves me $15. So I asked for one more repair from each of them.' },
  },
  {
    who: ['I’m a second-year business student, and my grandmother ran a small trucking company.', 'I study business, I’m in my second year, and my grandmother had a small trucking company.'],
    spark: 'When she got ill, we had one summer to find out what it was worth and who might want it.', did: 'I made the list of the trucks: what each one had cost, how old it was and what was still owed on it.', proof: 'That list went to all four buyers, and none of them found a mistake in it.',
    room: 'It was a hard summer, and at the end of it I knew what kind of work I wanted. It’s the work you do here.',
    notes: ['Second year, business', 'Grandmother ran a small trucking company', 'She got ill: one summer to find a price and a buyer', 'Made the list of trucks, with what was still owed on each', 'Four buyers, and no mistake in the list'],
    next: { ask: 'What did the buyers care about most?', answer: 'The drivers. Trucks can be bought anywhere. Three of the four asked first how many of the drivers would stay.' },
  },
];
/** Good lines that lead nowhere in the story they stand in. */
const STRAYS: { line: string; note: string; why: string }[] = [
  { line: 'I was also captain of my high school tennis team, and we won our district twice.', note: 'Captain of the high school tennis team', why: 'It’s a good line, and nothing after it needs it. If they want to hear about it, it is on the page.' },
  { line: 'I speak Spanish as well, and I spent three weeks in Peru last summer.', note: 'Speaks Spanish, three weeks in Peru', why: 'The next sentence goes on as if it had never been said. That is how you find a line that can go.' },
  { line: 'I also made the dean’s list in both semesters of my first year.', note: 'Dean’s list, twice', why: 'They can read it on your resume. Use the time for what is not on it.' },
  { line: 'I’m the secretary of the marketing club, too.', note: 'Secretary of the marketing club', why: 'It is a title with nothing behind it, and it takes them out of the story.' },
  { line: 'My older brother is a lawyer, and he has always given me good advice.', note: 'Brother is a lawyer', why: 'It is about your brother. Nothing in the rest of the answer comes from it.' },
  { line: 'I’ve run two half marathons, and I’m training for the third.', note: 'Two half marathons', why: 'Keep it for the question about what you do outside of class. Here it leads nowhere.' },
  { line: 'I also took a class in photography, which I enjoyed a lot.', note: 'A class in photography', why: 'It is true and pleasant, and the story does not need it.' },
  { line: 'I was born in another state, and we moved twice before I was eight.', note: 'Moved twice as a child', why: 'It starts too far back. Nothing that follows depends on where you were at eight.' },
];
/** What each part is there for. */
const ROLE = {
  who: 'Who you are, in one breath: your year, what you study, and a detail that leads somewhere.', spark: 'What caught your attention. Everything after it follows from this.', did: 'What you did about it. This is the part they will ask about.', proof: 'What came of it. It makes the rest easier to believe.', room: 'Why you are in this room. Whatever else you leave out, this has to be heard.',
};

/** “Walk me through your resume”, put together from links that fit any link before them. Each sentence points back to the last one. */
const START = [
  'I started in engineering, because I liked taking things apart.', 'I started in nursing, because my sister is a nurse and I admire her.', 'I started in biology, because my mother is a dentist and I thought I would be one too.',
  'I started in music, because I had played the trombone since I was nine.', 'I started in history, because I liked finding out how things had come about.', 'I started at a community college, because it was close to home and cost a third as much.',
];
const TURN = [
  'In my second semester a professor had us work out whether a small gas plant would ever pay for itself.', 'Then a friend asked me to look at the numbers of her food truck, and I was still at it at two in the morning.', 'Then the student café lost its grant, and I went through a year of its receipts because nobody else wanted to.',
  'That first spring my uncle had an offer for his print shop, and he asked me to read it with him.', 'In my first summer I wrote the bills for a roofer, and saw that every fifth job lost him money.', 'Then I took accounting to fill a gap in my schedule, and it was the one class I never skipped.',
];
const SWITCH = ['I cared more about that than about anything else I was doing, so I signed up for finance.', 'Nothing before that had kept me busy for so long, so I signed up for finance.', 'I wanted more of that, so I went to the finance department and signed up.'];
const JOB: [job: string, found: string][] = [
  ['With the new major I got a summer job at a company that rents out generators, and they had me look for the ones nobody used.', 'It turned out to be every third one. They sold 40 of them off my list.'],
  ['As a finance student I could join the free tax help program, and I prepared 38 returns in one spring.', 'Those 38 people taught me how to explain a number to somebody who is worried about it.'],
  ['With a few finance classes behind me, I got a summer job at a lender and read the books of shops that wanted a loan.', 'Some of the shops with the most sales were the ones that were short of cash, and I learned to ask why.'],
  ['With the new major I got a summer at a firm that checks the books of small manufacturers.', 'My best week at that firm was the one when a client was being sold, and I carried the contracts to the lawyers.'],
  ['The new major got me a job in the office of a dairy, where I paid the suppliers.', 'At that dairy I noticed two bills a month for the same truck, and we got $3,100 back.'],
];
const END = ['I’d like to do that kind of work on real deals, with somebody who checks it. That’s why I’m here.', 'What I haven’t seen yet is a whole company being sold, from the first call to the last day. You do that, so I’m here.', 'Everyone I asked about the next step told me to look for a small team that sells companies. So I called you.'];
const LINK = [
  'Where it began, with the reason. Without “because” it is only a line on the page.', 'Something happened, and it changed what you wanted.', 'What you did about it. “So” ties it to the line before.', 'What came next, and what they had you do there.', 'What you saw there. This is what they will ask about.', 'Why this job comes next.',
];

/** Sentences from the answers of many students. `own` could only come from one person, `any` from everybody, and `page` can be read on the resume. */
const OWN: Card[] = [
  ['I do the books for my uncle’s body shop on Sundays', 'own', 'There is a person, a place and a day in it. They can ask about all three.'],
  ['I count the cash at a tire shop every night, about $4,000 of it', 'own', 'The number makes it real, and nobody else in the waiting room can say it.'],
  ['I changed my major after a class on what a gas field is worth', 'own', 'It names the moment when things changed.'],
  ['I drove a grain truck through three harvests', 'own', 'Few people can say it. It also shows that you know long days.'],
  ['My parents sold their restaurant when I was sixteen, and I read the contract', 'own', 'It happened to one family, and it leads straight to this job.'],
  ['I prepared 41 tax returns for people who could not pay for help', 'own', 'The count is yours. They will ask what surprised you.'],
  ['I rebuilt a company’s cash flow statement, and it took me three tries', 'own', 'The three tries are what make it easy to believe.'],
  ['I keep a list of every deal I read about, and there are 23 on it', 'own', 'They can ask to see the list, so it had better exist.'],
  ['I repair bikes in my garage, and I know what I make on each one', 'own', 'It is small and exact, and the next question is already clear.'],
  ['I called 19 people who do this job, and seven called back', 'own', 'Two numbers that only you have.'],
  ['I made the schedule for 22 students in a dining hall', 'own', 'It has a size and a place, so somebody can picture it.'],
  ['I sold my lawn business to a neighbor for $3,000', 'own', 'There is a price in it, and they will want to know how you got to it.'],
  ['I translated for my mother when she took out a loan for her salon', 'own', 'It is a scene that somebody can see, and it has to do with money.'],
  ['I tracked what four roommates paid for food for a whole year, in one sheet', 'own', 'Nobody assigned it. That says more than the word “curious”.'],
];
const ANY: Card[] = [
  ['I’m a hard worker and a quick learner', 'any', 'Nobody says the opposite. Say what you worked on, and for how long.'],
  ['I’ve always been passionate about finance', 'any', 'Nobody can check a passion. They can check one thing you did because of it.'],
  ['I’m good with numbers, and I enjoy a challenge', 'any', 'Which numbers, and what did you do with them?'],
  ['I love working in a team, and I can also work alone', 'any', 'It covers everybody, so it tells them nothing about you.'],
  ['I’m looking for a place where I can learn and grow', 'any', 'That is true of every applicant for every job.'],
  ['I’ve followed the markets since I was young', 'any', 'Which one, and what did you see? Until you say so, it is only a claim.'],
  ['I want to work with smart, driven people', 'any', 'So does the next person. It is about them, and they asked about you.'],
  ['I’m very detail-oriented', 'any', 'A story in which you found a mistake would show it. The word does not.'],
  ['My classes have given me a strong foundation', 'any', 'Everyone in the waiting room took classes. What did you do in one of them?'],
  ['I like to travel and spend time with friends', 'any', 'So do many others. One trip would give them something to ask about.'],
  ['I’m a people person with strong communication skills', 'any', 'They can hear how you talk. Tell them what you have done.'],
  ['I’ve wanted to work in finance for as long as I can remember', 'any', 'There is no moment in it, and nothing to ask about.'],
  ['I do my best work under pressure', 'any', 'Say when that was and what happened. Then it belongs to you.'],
  ['I believe my background makes me a great fit', 'any', 'That is for them to decide. Give them the background.'],
];
const PAGE: Card[] = [
  ['My GPA is 3.6', 'page', 'It stands near the top of the page in their hand.'],
  ['I’m the secretary of the finance club', 'page', 'That is a title. What did you do there that the page leaves out?'],
  ['I made the dean’s list twice', 'page', 'It is printed under the name of your school.'],
  ['I was an intern at a tax office from June to August', 'page', 'They can read the dates. Tell them what you did there.'],
  ['I’ve taken two accounting classes and one in statistics', 'page', 'It is a list, and they are looking at it.'],
  ['As you can see here, I was treasurer of my dorm for a year', 'page', 'If they can see it, you do not have to say it. What did the treasurer have to sort out?'],
  ['My resume also shows three years of volunteering', 'page', 'Pointing at the page adds nothing to it.'],
];

/** Questions with a time that a student sets for themselves. */
const TIMED: [ask: string, limit: number][] = [['Tell me about yourself', 90], ['Walk me through your resume', 120], ['Why this firm?', 40], ['Tell me about a time you failed', 60]];

export const drills: Drill[] = [
  drill('fit.story/anybody', 'Could anybody say it?', [1, 2], (rng, level) => {
    const name = student(rng), cards = deal(rng, level === 1 ? [...OWN, ...ANY] : [...OWN, ...ANY, ...PAGE], level === 1 ? { own: 3, any: 3 } : { own: 2, any: 3, page: 2 });
    return {
      kind: 'sort', prompt: level === 1
        ? `${name} and five other students each read out one sentence from their answer to “Tell me about yourself.” Which sentences could anybody say, and which ones only that person?`
        : `${name} and six other students each read out one sentence from their answer to “Tell me about yourself.” The interviewers are holding their resumes. Which sentences are worth saying, which ones could anybody say, and which ones can be read on the page?`,
      bins: level === 1 ? [{ id: 'own', label: 'Only them' }, { id: 'any', label: 'Anybody' }] : [{ id: 'own', label: 'Say it' }, { id: 'any', label: 'Anybody' }, { id: 'page', label: 'On the page' }], cards,
      hints: ['Think of the next person in the waiting room. Could they say the same sentence?', level === 1 ? 'Look for a number, a place, or a thing that happened.' : 'A title, a grade or a list of classes is on the resume already. What happened there is not.'],
      solution: solution(level === 1 ? 'A sentence belongs to you when there is a number, a place or an event in it that nobody else has.' : 'Say what only you can say. Leave out what everybody says, and what they can read for themselves.', cardSteps(cards), 'If the next person in the waiting room could say it too, put a fact in its place.', 'I take each sentence and ask whether the next person could say it. “I work hard” goes. “I drove a grain truck through three harvests” stays, and it shows the same thing.'),
      seconds: level === 1 ? 45 : 55,
    };
  }),

  drill('fit.story/clock', 'How long does it run?', [1, 2], (rng, level) => {
    const name = student(rng);
    if (level === 1) {
      const [ask, limit] = rng.pick(TIMED), fits = wordsIn(limit), words = fits + 5 * rng.int(Math.round(fits / 20), Math.round(fits / 6)), takes = secondsFor(words);
      return {
        kind: 'number', prompt: `${name} has written out an answer to “${ask}${ask.endsWith('?') ? '' : '.'}” It has ${words} words, and ${name} wants to be done after ${limit} seconds. People talk at about ${wordsIn(60)} words a minute. How many seconds does it take now, and how many words have to go?`,
        fields: [
          blank('takes', 'Seconds it takes now', takes, 'int', { traps: [trap(words / wordsIn(60), 'That is in minutes. Times 60 gives seconds.'), trap(words * 2.5, 'You multiplied. Two and a half words fit into a second, so divide.')] }),
          blank('cut', 'Words that have to go', words - fits, 'int', { traps: [trap(takes - limit, 'That is how many seconds it runs over. Each of them is two and a half words.'), trap(fits, `That is how many words fit into ${limit} seconds. How many are too many?`)] }),
        ],
        hints: [`${wordsIn(60)} words a minute is two and a half words a second.`, `${limit} seconds hold ${fits} words.`],
        solution: solution(`It takes ${takes} seconds, and ${words - fits} words have to go.`, [
          step('Words in a second.', `${wordsIn(60)} // 60 = 2.5`), step('How long it takes now.', `${words} // 2.5 = ${takes}`), step(`How many words fit into ${limit} seconds.`, `${limit} * 2.5 = ${fits}`), step('What is too much.', `${words} - ${fits} = ${words - fits}`),
        ], 'Two and a half words a second. A minute is 150 words, and 90 seconds are 225.', `It has ${words} words, so it takes ${takes} seconds. ${limit} seconds hold ${fits} words, so ${words - fits} have to go. I cut whole sentences, because talking faster only makes the numbers harder to follow.`),
        seconds: 55,
      };
    }
    const limit = 90, fits = wordsIn(limit), v = draw(rng, (r) => ({ who: r.step(110, 220, 5), spark: r.step(40, 65, 5), did: r.step(55, 90, 5), room: r.step(25, 40, 5) }), (v) => { const keep = fits - v.spark - v.did - v.room; return keep >= 30 && keep <= 75 && secondsFor(v.who + v.spark + v.did) > limit + 4; });
    const words = v.who + v.spark + v.did + v.room, takes = secondsFor(words), before = secondsFor(words - v.room), keep = fits - (words - v.who);
    return {
      kind: 'number', prompt: `${name}’s answer to “Tell me about yourself” has four parts. ${name} talks at ${wordsIn(60)} words a minute and wants to be done after ${limit} seconds. Only the first part will be made shorter. How long does the answer take now, after how many seconds does the last part begin, and how many words may the first part keep?`,
      show: [facts([fact('Where you grew up and went to school', `${v.who} words`), fact('What caught your attention', `${v.spark} words`), fact('What you did about it', `${v.did} words`), fact('Why you are here', `${v.room} words`)])],
      fields: [
        blank('takes', 'Seconds in all', takes, 'int', { traps: [trap(words, 'Those are words. Two and a half of them fit into a second.'), trap(words * 2.5, 'You multiplied. Two and a half words fit into a second, so divide.')] }),
        blank('before', 'Second at which the last part begins', before, 'int', { traps: [trap(takes, 'That is when it ends. Take off the last part.'), trap(words - v.room, 'Those are words. Divide by two and a half.')] }),
        blank('keep', 'Words the first part may keep', keep, 'int', { traps: [trap(words - fits, 'That is how many have to go. How many are left?'), trap(v.who - (takes - limit), 'You took off seconds. Each second is two and a half words.'), trap(fits, `That is what all four parts may have together.`)] }),
      ],
      hints: [`Add up the words first. ${limit} seconds hold ${fits} of them.`, `Without the first part there are ${words - v.who} words.`],
      solution: solution(`It takes ${takes} seconds, and the last part only begins after ${before}. The first part may keep ${keep} words.`, [
        step('All the words.', `${v.who} + ${v.spark} + ${v.did} + ${v.room} = ${words}`), step('At two and a half words a second.', `${words} // 2.5 = ${takes}`), step('Everything before the last part.', `(${words} - ${v.room}) // 2.5 = ${before}`),
        step(`What ${limit} seconds leave for the first part.`, `${fits} - ${v.spark} - ${v.did} - ${v.room} = ${keep}`),
      ], 'Decide on your last sentence first. Then make the beginning short enough that they get to hear it.', `It runs ${takes} seconds, and I only get to why I’m here after ${before}. Somebody who looks at the clock after ${limit} never hears it. So the first part goes from ${v.who} words to ${keep}. That is ${keep <= 40 ? 'two or three' : 'three or four'} sentences: my year, what I study and one detail.`),
      seconds: 95,
    };
  }),

  drill('fit.story/cut', 'Which sentence can go?', [2], (rng) => {
    const s = rng.pick(STORIES), stray = rng.pick(STRAYS), name = student(rng), who = rng.pick(s.who), early = rng.chance(0.5), parts = early ? [who, stray.line, s.spark, s.did, s.room] : [who, s.spark, s.did, stray.line, s.room];
    const stay: [Rich, Rich][] = [[who, ROLE.who], [s.spark, ROLE.spark], [s.did, ROLE.did], [s.room, ROLE.room]];
    return {
      kind: 'choice', prompt: `${name} has to make the answer shorter: “${parts.join(' ')}” Which part can go without leaving a hole?`,
      options: choose(rng, [stray.line, stray.why], stay),
      hints: ['Cover one sentence with your thumb and read on. Does the next one still make sense?', 'Good news about you is no reason to keep it. Does anything in the story come from it?'],
      solution: solution(`“${stray.line}” ${stray.why}`, [step(`**The first sentence.** ${ROLE.who}`), step(`**Then the moment.** ${ROLE.spark}`), step(`**Then the work.** ${ROLE.did}`), step(`**And the last sentence.** ${ROLE.room}`)], 'Keep what leads to your last sentence. A good line that leads nowhere belongs on the resume.', 'I read it once without each sentence. Where nothing is missing, the sentence can go, even when it is something I’m proud of.'),
      seconds: 50,
    };
  }),

  drill('fit.story/order', 'Put the story back in order', [1, 2], (rng, level) => {
    const name = student(rng);
    if (level === 1) {
      const s = rng.pick(STORIES), parts: [string, Rich][] = [[rng.pick(s.who), ROLE.who], [s.spark, ROLE.spark], [s.did, ROLE.did], ...(rng.chance(0.6) ? [[s.proof, ROLE.proof] as [string, Rich]] : []), [s.room, ROLE.room]];
      return {
        kind: 'order', prompt: `“Tell me about yourself.” ${name}’s answer fell apart. ${rng.pick(['Put it back in order.', 'Which part comes when?'])}`, items: parts.map(([x]) => x), first: 'First', last: 'Last',
        hints: ['Who they are comes first, in one breath. Why they are in the room comes last.', 'Look for words that point back, such as “that sheet” or “the old owner”. What they point to has to come before.'],
        solution: solution('Who you are, what caught your attention, what you did about it, and why you are in this room.', parts.map(([x, why]) => step(`**${x}** ${why}`)), 'Each part is there because of the one before. The last sentence is the reason they are listening.', parts.map(([x]) => x).join(' ')),
        seconds: 50,
      };
    }
    const [job, found] = rng.pick(JOB), items = [rng.pick(START), rng.pick(TURN), rng.pick(SWITCH), job, found, rng.pick(END)];
    return {
      kind: 'order', prompt: `“Walk me through your resume.” ${name}’s answer goes from the first year of college to today, and every step has a reason. Put the six sentences in order.`, items, first: 'First', last: 'Last',
      hints: ['It runs in time, from the beginning to now.', 'Find the sentence that starts with a reason, then ask what “that” in the others points to.'],
      solution: solution('Where it began, what changed, what you did about it, the job that followed, what you saw there, and why this comes next.', items.map((x, i) => step(`**${x}** ${LINK[i]}`)), 'Put “because” or “so” between every two lines of your resume. Where you can’t, they will ask.', items.join(' ')),
      seconds: 65,
    };
  }),

  drill('fit.story/say', 'Say it: tell me about yourself', [2], (rng) => {
    const s = rng.pick(STORIES), stray = rng.pick(STRAYS), name = student(rng), at = rng.int(2, 5), lines: string[] = [...s.notes];
    lines.splice(at, 0, stray.note);
    const answer = [s.who[0], s.spark, s.did, s.proof, s.room].join(' '), [, , spark, did, proof] = s.notes;
    return {
      kind: 'recall', prompt: `The interviewer sits down and says: “So, tell me about yourself.” The firm sells small companies for their owners. These are ${name}’s notes. Pretend they are yours and answer out loud, in about 45 seconds. One of the notes leads nowhere, so leave it out.`, show: [notes(lines)],
      points: [
        { id: 'who', text: `Says the year and what they study right at the start, with one detail. In the notes: “${s.notes[1]}.”` },
        { id: 'spark', text: `Says what started it. In the notes: “${spark}.”`, must: true },
        { id: 'did', text: `Says what they did themselves. In the notes: “${did}.”`, must: true },
        { id: 'joins', text: 'Ties the parts together out loud, with words like “so”, “because” or “after that”.' },
        { id: 'room', text: 'Ends on why they want to be in this room. It is the last thing you said.', must: true },
        { id: 'left', text: `Leaves out “${stray.note}”.` },
      ],
      talk: 45, follow: [s.next],
      hints: ['Four parts: who you are, what started it, what you did, and why you are here. Decide on the last sentence before you begin.', `Leave out “${stray.note}”. Nothing else in the notes comes from it.`],
      solution: solution(answer, [step(`**Who.** ${ROLE.who}`), step(`**What started it.** ${ROLE.spark}`), step(`**What they did.** ${ROLE.did} Here it also says what came of it: “${proof}.”`), step(`**Why here.** ${ROLE.room}`)], 'Know your first and your last sentence by heart. Everything in between can come out a little differently each time.'),
      seconds: 80,
    };
  }),
];
