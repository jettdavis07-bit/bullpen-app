/** Why banking, and why this firm: which reasons fit anybody, what a list of deals tells you, the worry behind a question, the part an answer still lacks, and half a minute out loud. */
import { list, many } from '~/core/fmt';
import { median, sum } from '~/core/num';
import { drill, pct, scale, solution, step, trap, type Drill, type Level, type Rich, type Rng } from '~/drills/kit';
import { blank, cardSteps, deal, draw, notes, student, usd, whole, type Card } from './_kit';

/** The bank that a question is about. Every number on a card belongs to it. */
const firm = (rng: Rng) => { const deals = rng.int(12, 18); return { people: rng.int(8, 15), deals, alike: rng.int(7, deals - 4), what: rng.pick(['trucking companies', 'machine shops', 'dental groups', 'companies that repair equipment', 'food makers', 'companies that look after pipes and tanks']) }; };
const onlyHere = (f: ReturnType<typeof firm>): Card[] => [
  [`You sold ${f.deals} companies in three years, and ${f.alike} of them were ${f.what}`, 'only', 'You counted it. With another name in it, the count is wrong.'],
  [`You are ${f.people} people in one office, so I would sit next to whoever runs the deal`, 'only', 'It is a fact about this firm, and it says why that matters to you.'],
  ['One of your analysts told me that she called a client in her second month', 'only', 'Only somebody who talked to one of your people can say it.'],
  ['You sold a pump repair company to its own managers, and I worked for one of its customers', 'only', 'It names one deal, and it has you in it.'],
  ['Two of your partners ran companies of their own before they became bankers', 'only', 'It is about these two people. You looked them up.'],
  ['I read that you told an owner last year to wait with the sale, and I’d like to know why', 'only', 'It is something this firm did, and it leads to a real question.'],
  ['Your last three deals were all within an hour of the town I grew up in', 'only', 'It is about their deals and about your life, in one sentence.'],
  ['When your partner came to our class, he told us about the week a sale fell apart', 'only', 'You were there, and you remember what was said.'],
  ['You opened this office to be close to the refineries, and I grew up next to one', 'only', 'It says why the firm is here, and why you are.'],
];
const ANY_BANK: Card[] = [
  ['You have an excellent reputation', 'any', 'Every bank likes to hear it, and every bank has heard it.'],
  ['I really like your culture', 'any', 'What did you see that made you think so? Say that.'],
  ['You work on very interesting deals', 'any', 'Which one? Name it, and the sentence is yours.'],
  ['I want to learn from the best people in the business', 'any', 'It is a compliment. They asked for a reason.'],
  ['Everyone I met here was so friendly', 'any', 'It is kind, and the people at the next firm are friendly too. What did one of them tell you?'],
  ['You always put your clients first', 'any', 'Banks write that about themselves. Which client, and what did they do?'],
  ['You are a leader in your field', 'any', 'It sounds like the first line of a website, and that is all it shows.'],
  ['I’m looking for a firm where I can grow', 'any', 'It is about you. Nothing in it is about them.'],
  ['On a small team, an analyst gets more responsibility', 'any', 'That is true of any small firm. Say which task you want, and for whose clients.'],
  ['Your website made a great impression on me', 'any', 'What on it? One fact would show that you read it.'],
  ['I have only heard good things about you', 'any', 'From whom, and what? That is the part worth saying.'],
];
const BANKING: Card[] = [
  ['I like that a deal ends, with a price and two signatures', 'bank', 'Few jobs have that. Every bank that sells companies does.'],
  ['I want to know what a company is worth, and who would pay it', 'bank', 'It is about the work itself. Next they will ask why you want to do it here.'],
  ['I’d like to write the pages that a buyer reads before making an offer', 'bank', 'Analysts do that wherever companies are sold. It is a good reason for the job.'],
  ['I watched an owner nearly sell for too little, and I’d like to help the next one', 'bank', 'It is your own reason, and a strong one. Any bank that works for owners could hear it.'],
  ['I’d rather work on one sale for months than on something new every morning', 'bank', 'It says why you don’t want to trade. It says nothing yet about this firm.'],
  ['I want to see how two sides get from two prices to one', 'bank', 'That happens in every sale, at every bank.'],
];
const ANY_JOB: Card[] = [
  ['I want to learn a lot in a short time', 'job', 'So does everybody who starts anywhere.'],
  ['I want to work with smart, driven people', 'job', 'A hospital has them, and so does a newspaper.'],
  ['I work well under pressure', 'job', 'A cook could say it. What is it about selling companies?'],
  ['I’m looking for a challenge', 'job', 'Most jobs are one. Which one do you want?'],
  ['I love solving problems', 'job', 'So does a mechanic. Which problems?'],
  ['I want to use what I’ve learned in class', 'job', 'That fits an accountant, a teacher and a banker.'],
  ['I like working with numbers', 'job', 'So do engineers and accountants. What should the numbers decide?'],
  ['I want a job with good prospects', 'job', 'It is about what comes afterward, and it fits many other jobs.'],
];

/** Companies on a bank's list. The first kind keeps other people's machines running. */
const MACHINES = ['Repairs forklifts', 'Services elevators', 'Fixes kitchen equipment', 'Inspects cranes', 'Repairs pumps', 'Repairs cold trucks', 'Services boilers', 'Repairs farm machines'];
const OTHERS = ['Bakes bread for schools', 'Makes garden furniture', 'Runs dental offices', 'Sells pet food', 'Prints labels', 'Grows lettuce indoors', 'Runs a few gyms', 'Makes candles'];
interface Sold { what: string; machines: boolean; price: number; seller: boolean }
function sales(rng: Rng, level: Level): Sold[] {
  const rows = level === 1 ? 8 : 9, machines = level === 1 ? rng.pick([4, 5, 6]) : rng.int(5, 6), what = [...rng.some(MACHINES, machines), ...rng.some(OTHERS, rows - machines)], large = level === 2 ? rng.int(0, rows - 1) : -1;
  return rng.shuffle(what.map((w, i) => ({ what: w, machines: i < machines, price: i === large ? rng.step(160, 400, 10) : rng.step(15, 75, 5), seller: rng.chance(0.75) })));
}

/** A question, what the person asking may be afraid of, and what helps against it. Two of one group are too close to stand side by side. */
const WORRIES: { ask: [string, string]; worry: string; help: string; group?: string }[] = [
  { ask: ['You could work anywhere. Why this city?', 'Have you spent any time here?'], worry: 'You will move away as soon as you are trained', help: 'Give one reason from the work here and one from your own life.' },
  { ask: ['You’ve heard about the hours. Why do this to yourself?', 'When did you last have far too much to do?'], worry: 'You will be worn out by spring', help: 'Tell them about a stretch when you had too much on, and how you got through it.' },
  { ask: ['Where do you see yourself in five years?', 'What do you want to do after this?'], worry: 'This is only a stop on the way to something else', help: 'Be exact about the first two years and honest about the rest.' },
  { ask: ['Wouldn’t you rather be at one of the big banks?', 'Did you apply to the famous names as well?'], worry: 'We are your second choice', help: 'Say what you would get here, and name what you would give up for it.', group: 'rank' },
  { ask: ['There are a lot of banks. Why us?', 'So what do you know about us?'], worry: 'Forty other firms got the same answer this week', help: 'Name something that is true of this firm and few others.', group: 'rank' },
  { ask: ['Why not consulting?', 'Why don’t you want to trade?'], worry: 'You can’t say how this job differs from the one next door', help: 'Name one real difference, and say something fair about the other job.', group: 'job' },
  { ask: ['Is it the money?', 'What would you do if it paid half as much?'], worry: 'You are only here for the pay, and you won’t say so', help: 'Say in one sentence that pay matters. Then give a reason that has nothing to do with it.' },
  { ask: ['You’ve never set foot on a rig. Why energy?', 'What happens to you if oil falls by half?'], worry: 'You like this industry only while prices are high', help: 'Say what interests you about how these companies work, and that you know the bad years come.' },
  { ask: ['Where else are you interviewing?', 'How far along are you with the others?'], worry: 'Your list makes no sense, or nobody else wants you', help: 'Give the number, the kind and the stage. The list has to fit your reasons.', group: 'rank' },
  { ask: ['Why investment banking?', 'What do you think an analyst does all day?'], worry: 'You will find out in the third month what the work is', help: 'Say what you did to find out, and name the dull part before they do.', group: 'job' },
];

/** The three pieces of an answer to “Why us?”, and what people say when a piece is not there. */
const PIECES = {
  fact: ['In three years you’ve sold nine companies that repair equipment.', 'You closed fourteen deals in three years with eleven people.', 'Every deal on your list is within 200 miles of this office.', 'Four of the last six companies you sold went to their own managers.', 'The last five companies you sold all had fewer than 100 employees.'],
  heard: ['One of your analysts told me that she called a client in her second month.', 'Your associate told me that he still calls the owner of the first company he sold.', 'At the career fair, one of your partners said that he tells two owners out of three to wait.', 'When I called in October, one of your analysts told me what she gets wrong most often.'],
  me: ['My family sold a small company, and I was the one who scanned the contracts.', 'I’ve kept the books of a body shop for two years, and I like owners who know every customer by name.', 'I grew up twenty minutes from here, and I want to stay.', 'I spent a summer behind the counter of a parts dealer, so I know what a day without a part costs.'],
} as const;
type Piece = keyof typeof PIECES;
const EMPTY: Record<Piece, string[]> = { fact: ['You have an excellent reputation in the market.', 'You are one of the leading firms in the region.', 'You do very interesting work.'], heard: ['Everybody I’ve met here has been great.', 'I’ve heard only good things about the people here.', 'Your team seems really close.'], me: ['It would be an honor to work here.', 'I think I would be a great fit.', 'I would give it everything I have.'] };
/** What each piece is called on the page. */
const PIECE_NAME: Record<Piece, string> = { fact: 'Something about its deals that is true of few others', heard: 'Something that a person there told them', me: 'What it has to do with them' };
const PIECE_FIX: Record<Piece, string> = {
  fact: 'Put another name in, and it still works. Count their last ten deals and say what you found.', heard: 'It could all come from the website. Call one person there, and say what you heard.', me: 'They know what they do. Say why that matters to you, with something you have done.',
};

/** Seven visits to a small bank: what somebody wrote down before, and what they then said. */
interface Visit { fact: string; heard: string; me: string; answer: string; next: { ask: string; answer: string } }
const VISITS: Visit[] = [
  { fact: 'Sold nine companies in three years that repair equipment', heard: 'Call with an analyst in October: she was on the phone with a client in her second month', me: 'A summer at a dealer that buys from companies like these', answer: 'Two reasons. In the last three years you’ve sold nine companies that repair equipment. I spent a summer at a dealer that buys from companies like those, so I know how they make money and what their owners worry about. The other is something one of your analysts told me in October. She was on the phone with a client in her second month. That’s how I’d like to learn it.', next: { ask: 'So what do those owners worry about?', answer: 'Their technicians. At the dealer we lost a whole week when one man retired. A buyer will ask who else can do the work, so I’d want that answer ready.' } },
  { fact: 'Twelve of the last fourteen clients were family companies', heard: 'Partner at the career fair: “We tell two owners out of three to wait”', me: 'Keeps the books for an aunt’s bakery, which she may sell one day', answer: 'Because of who you work for. Twelve of your last fourteen clients were family companies. I keep the books for my aunt’s bakery. She talks about selling it one day, so I know how hard that question is for an owner. And at the career fair, one of your partners told me that you tell two owners out of three to wait. I’d like to learn from people who can say that.', next: { ask: 'And what do you tell your aunt?', answer: 'That I don’t know what the bakery is worth yet. First we have to know what it earns once somebody is paid for the hours she works. We’re working that out now.' } },
  { fact: 'Sold four trucking companies in two years, each to a larger one', heard: 'Associate: still calls the owner of the first company he sold', me: 'Drove a delivery van for two summers', answer: 'You’ve sold four trucking companies in two years, and each of them went to a larger one. I drove a delivery van for two summers, and I saw how hard it is for a small company when the big one next door wants its customers. I’d like to know how an owner decides that it’s time. And your associate told me that he still calls the owner of the first company he sold. I’d like to work with people who do that.', next: { ask: 'What did the small one do about it?', answer: 'It took the early mornings that the big one didn’t want. That was a good answer for two years. Then the big one wanted those too.' } },
  { fact: 'Seven of its ten deals were signed in years when oil was falling', heard: 'Analyst: she builds the first model on each deal, and gets it back covered in red', me: 'Grew up in a town where half of the jobs were on rigs', answer: 'You kept working when oil was falling. Seven of the ten deals on your list were signed in those years. I grew up in a town where half of the jobs were on rigs, so I’ve seen what those years do to a company, and I’d like to learn what can be done about it. One of your analysts also told me that she builds the first model on each deal and gets it back covered in red. That’s how I learn best.', next: { ask: 'What do those years do to a company?', answer: 'The work stops within weeks, and the loan on the trucks goes on. The ones I remember that got through had very little debt. I’d like to see the numbers behind that.' } },
  { fact: 'Three of its sales went to the company’s own managers', heard: 'Partner in class: “The staff should hear it from the owner first”', me: 'Worked in a print shop that was sold over a weekend', answer: 'Three of the companies you sold went to their own managers. I worked in a print shop that was sold over a weekend, and we read about it in the paper, so I know what the other way feels like. When your partner spoke to our class, he said that the staff should hear it from the owner first. I’d like to learn how you run a sale in which that happens.', next: { ask: 'Why would an owner sell to the managers?', answer: 'They know the business, and the staff knows them. The hard part is the money. If they don’t have it, the owner may have to lend them a part of the price, and I’d want to know how safe that is.' } },
  { fact: 'Every deal on its list is within 100 miles of the office', heard: 'Analyst: they drive out to a company before they write about it', me: 'Grew up here, wants to stay', answer: 'Every deal on your list is within 100 miles of this office. I grew up here and I want to stay, so I’d like to learn from people who know these companies by name. And one of your analysts told me that you drive out to a company before you write a word about it. I like that. I only understood inventory on the day I had to count some.', next: { ask: 'What did you learn when you counted it?', answer: 'That the number in the books is an opinion until somebody opens the boxes. The books said 900 of one part, and we found 640.' } },
  { fact: 'Sold six software companies, none with more than 50 people', heard: 'Associate: founders ask about the team before they ask about the price', me: 'Built the app that shows students where the campus shuttle is', answer: 'You’ve sold six software companies, and none of them had more than 50 people. I built the app that shows students where the campus shuttle is, so I know how much of a small software company sits in two or three heads. Your associate told me that founders ask what happens to the team before they ask about the price. I’d like to hear those conversations, and one day I’d like to lead one.', next: { ask: 'What if one of those heads leaves?', answer: 'Then nobody can change the part that they wrote. So a buyer will want them to stay, and may hold back a part of the price until they have. I’d bring that up early.' } },
];
const WEBSITE = ['“A leading advisory firm with a client-first approach”', '“Excellence, integrity, teamwork”', '“Trusted by owners since the day we opened”', '“Our people are our greatest strength”'];

export const drills: Drill[] = [
  drill('fit.why/swap', 'Put another name in', [1, 2], (rng, level) => {
    const f = firm(rng), name = student(rng), cards = deal(rng, level === 1 ? [...onlyHere(f), ...ANY_BANK] : [...onlyHere(f), ...BANKING, ...ANY_JOB], level === 1 ? { only: 3, any: 3 } : { only: 2, bank: 2, job: 3 });
    return {
      kind: 'sort', prompt: level === 1
        ? `“There are a lot of banks. Why us?” ${name} is about to visit one with ${f.people} people. Put another bank’s name into each sentence. Does it still work?`
        : `“Why banking? And why us?” ${name} is about to visit a bank with ${f.people} people, and has seven sentences. Which would do for any job, which for any bank, and which only for this one?`,
      bins: level === 1 ? [{ id: 'only', label: 'Only this one' }, { id: 'any', label: 'Any bank' }] : [{ id: 'job', label: 'Any job' }, { id: 'bank', label: 'Any bank' }, { id: 'only', label: 'Only this one' }], cards,
      hints: [level === 1 ? 'Praise fits everybody. A fact fits one firm.' : 'First ask whether a cook, a teacher or an accountant could say it. Then ask whether the bank across the street could hear it.', 'Look for something that was counted, something that somebody said, or one deal.'],
      solution: solution(level === 1 ? 'What works with any name says nothing about them.' : 'Start with a reason for the work, then give one for this firm. What fits any job can go.', cardSteps(cards), 'Put another bank’s name in your answer. If it still works, you don’t have an answer yet.', `I count their deals before I go. “You sold ${f.deals} companies in three years, and ${f.alike} of them were ${f.what}” only works for them. Then I say what that has to do with me.`),
      seconds: level === 1 ? 45 : 60,
    };
  }),

  drill('fit.why/list', 'What does their list of deals say?', [1, 2], (rng, level) => {
    const ok = (xs: Sold[]): boolean => { const by = xs.filter((x) => x.seller).length, mid = median(xs.map((x) => x.price)), avg = sum(xs.map((x) => x.price)) / xs.length; return level === 1 ? by >= 5 && by <= 7 : whole(avg) && avg >= 1.4 * mid && by >= 6; };
    const xs = draw(rng, (r) => sales(r, level), ok), prices = xs.map((x) => x.price), machines = xs.filter((x) => x.machines).length, sellers = xs.filter((x) => x.seller).length, name = student(rng);
    const show = [{ type: 'table' as const, head: ['What the company does', 'Price', 'Hired by'], rows: xs.map((x) => [x.what, usd(x.price), x.seller ? 'Seller' : 'Buyer']) }];
    if (level === 1) return {
      kind: 'number', prompt: `${name} is getting ready for “Why us?” and has looked up the last ${xs.length} deals of a small bank. How many of the companies keep other people’s machines running, what part of all the deals is that, and how often did the seller hire the bank?`, show,
      fields: [
        blank('machines', 'Deals with companies that look after machines', machines, 'int', { traps: [trap(xs.length - machines, 'Those are the others.')] }),
        blank('part', 'Part of all the deals', machines / xs.length, 'pct', { decimals: 1, traps: [trap(machines / (xs.length - machines), 'Divide by all of the deals, and not by the others only.')] }),
        blank('sellers', 'Deals where the seller hired the bank', sellers, 'int', { traps: [trap(xs.length - sellers, 'That is how often the buyer did.')] }),
      ],
      hints: ['Repairing, servicing and inspecting all keep machines running. Baking and printing do not.', `Go down the list once for each question. There are ${xs.length} deals in all.`],
      solution: solution(`${machines} of ${xs.length}, or ${pct(machines / xs.length)}. The seller hired the bank ${sellers} times.`, [
        step(`These keep machines running: ${list(xs.filter((x) => x.machines).map((x) => x.what.toLowerCase()))}.`), step('As a part of all the deals.', `${machines} // ${xs.length} = ${pct(machines / xs.length)}`), step(`The last column says “Seller” ${sellers} times.`),
      ], 'Count before you praise. A number that you counted yourself is a better first sentence than any compliment.', `${machines} of your last ${xs.length} deals were companies that keep machines running, and ${sellers} times you worked for the seller. So you know what a buyer of such a company asks about. I spent a summer at a dealer that sends its machines to companies like that, and I’d like to see them from your side.`),
      seconds: 75,
    };
    const mid = median(prices), avg = sum(prices) / prices.length, most = Math.max(...prices), sorted = [...prices].sort((a, b) => a - b);
    return {
      kind: 'number', prompt: `${name} has looked up the last ${xs.length} deals of a small bank and wants to say what size of company it sells. What is the average price, and what is the middle one, with as many deals above it as below? And how many of the companies keep other people’s machines running?`, show,
      fields: [
        blank('average', 'Average price', avg, 'usdm', { decimals: 0, traps: [trap(sum(prices), `That is all of them together. Divide by ${prices.length}.`)] }),
        blank('middle', 'Middle price', mid, 'usdm', { decimals: 0, traps: [trap(prices[(prices.length - 1) / 2], 'That is the one in the middle of the list. Put the prices in order first.')] }),
        blank('machines', 'Deals with companies that look after machines', machines, 'int', { traps: [trap(xs.length - machines, 'Those are the others.')] }),
      ],
      hints: ['For the middle price, write the prices down from low to high and take the fifth.', `All of them together come to ${usd(sum(prices))}.`],
      solution: solution(`The average is ${usd(avg)} and the middle one is ${usd(mid)}. ${machines} of the ${xs.length} keep machines running.`, [
        step('The average.', `${usd(sum(prices))} // ${prices.length} = ${usd(avg)}`), step(`In order: ${list(sorted.map((x) => usd(x)))}. The fifth is ${usd(mid)}.`), step(`One deal of ${usd(most)} pulls the average up. Only ${prices.filter((x) => x >= avg).length} of the ${prices.length} ${prices.filter((x) => x >= avg).length === 1 ? 'is' : 'are'} as large as that average.`), step(`These keep machines running: ${list(xs.filter((x) => x.machines).map((x) => x.what.toLowerCase()))}.`),
      ], 'One large deal moves the average and leaves the middle where it was. To say what they normally do, use the middle.', `You mostly sell companies for around ${usd(mid)}, and ${machines} of the last ${xs.length} keep machines running. The one for ${usd(most)} is a different kind of deal, and I’d like to hear how you got it. If I had said that your deals average ${usd(avg)}, you would have known that I only did the sum.`),
      seconds: 100,
    };
  }),

  drill('fit.why/worry', 'What are they worried about?', [2], (rng) => {
    const one = (group: string) => rng.pick(WORRIES.filter((w) => w.group === group)), picks = rng.shuffle([one('job'), one('rank'), ...rng.some(WORRIES.filter((w) => !w.group), 4)]), used = picks.slice(0, 5), name = student(rng), asks = used.map((w) => rng.pick(w.ask));
    return {
      kind: 'match', prompt: `${name} writes down five questions after an interview at a small firm. What might the person asking have been worried about each time?`, pairs: used.map((w, i) => ({ left: `“${asks[i]}”`, right: w.worry })), extra: picks.slice(5).map((w) => w.worry),
      hints: ['Sit in the other chair. You are about to train somebody for months. What could go wrong with this person?', 'Look at what each question is about: a place, the years ahead, the hours, the other firms, the work itself.'],
      solution: solution('Answer the worry as well as the question.', used.map((w, i) => step(`**“${asks[i]}”** ${w.worry}. ${w.help}`)), 'Before you answer, ask yourself what would worry you in their chair. Then say the thing that settles it.', 'Most of these questions have a worry behind them. When they ask about the big banks, they want to know if they are my second choice. So I say what I would get here, and what I would give up for it.'),
      seconds: 60,
    };
  }),

  drill('fit.why/needs', 'What is still missing?', [1, 2], (rng, level) => {
    const name = student(rng), keys: Piece[] = ['fact', 'heard', 'me'], gone: Piece | null = rng.pick([...keys, ...(level === 1 ? [null] : [])]), said = Object.fromEntries(keys.map((k) => [k, k === gone ? (level === 1 ? '' : rng.pick(EMPTY[k])) : rng.pick(PIECES[k])])) as Record<Piece, string>;
    const text = keys.map((k) => said[k]).filter(Boolean).join(' '), right = gone ? keys.indexOf(gone) : 3;
    const why: Rich[] = keys.map((k) => (k !== gone ? `It is there: “${said[k]}”` : `${said[k] ? `“${said[k]}” fills the place and says nothing. ` : ''}${PIECE_FIX[k]}`));
    return {
      kind: 'choice', prompt: `“Why us?” A good answer has three parts: a fact about the firm’s deals, something a person there said, and what it has to do with you. ${name} says: “${text}” ${level === 1 ? 'Which part is missing, if any?' : 'One of the parts is empty words. Which one?'}`,
      options: scale([...keys.map((k) => PIECE_NAME[k]), ...(level === 1 ? ['Nothing. All three are there'] : [])], right, level === 1 ? [...why, gone ? `Look again. ${{ fact: 'Nothing in it is about their deals.', heard: 'Nobody from the firm is in it.', me: 'The student is not in it.' }[gone]}` : 'A fact about them, a person who works there, and a line about the student.'] : why), fixed: true,
      hints: ['Go through the sentences one by one. Which of the three jobs does each of them do?', level === 1 ? 'One sentence is about what the firm has sold, one starts with a person who works there, and one is about the student.' : 'Put another firm’s name in. The sentence that still works is the empty one.'],
      solution: solution(gone ? `${PIECE_NAME[gone]} is missing. ${PIECE_FIX[gone]}` : 'Nothing is missing. It has a fact, a person and the student.', keys.map((k) => step(`**${PIECE_NAME[k]}.** ${why[keys.indexOf(k)]}`)), 'A fact about them, a person who told you something, and why it matters to you.', `I check three things before I go in. What did I count, whom did I talk to, and what does it have to do with me? If one of them is empty, I know what to do this afternoon.`),
      seconds: 40,
    };
  }),

  drill('fit.why/say', 'Say it: why us?', [2], (rng) => {
    const v = rng.pick(VISITS), name = student(rng), empty = rng.pick(WEBSITE);
    return {
      kind: 'recall', prompt: `The interviewer leans back and says: “There are a lot of banks. Why us?” These are ${name}’s notes from the evening before. Pretend they are yours and answer out loud. You have about 35 seconds.`,
      show: [notes(rng.shuffle([v.fact, v.heard, `You: ${v.me[0].toLowerCase()}${v.me.slice(1)}`, `From the website: ${empty}`]))],
      points: [
        { id: 'fact', text: `Names something that is true of this firm and few others. In the notes: “${v.fact}.”`, must: true },
        { id: 'me', text: `Says what that has to do with them. In the notes: “${v.me}.”`, must: true },
        { id: 'heard', text: 'Says what somebody from the firm told them, and who it was.' },
        { id: 'praise', text: `Leaves out what every firm says about itself: ${empty}.` },
        { id: 'short', text: 'Begins with the reason. No “that’s a great question”, and no thank-you first.' },
      ],
      talk: 35, follow: [v.next],
      hints: ['Three parts: a fact about them, what it has to do with you, and what somebody there told you.', `Begin with their deals: “${v.fact}.”`],
      solution: solution(v.answer, [step('**A fact about them.** You counted it or read it, and it is true of few others.'), step('**What it has to do with you.** Something you did, in one sentence.'), step('**A person.** One conversation is worth more than the whole website.')], 'A fact about them, a line about you, and a person who told you something. Then stop.'),
      seconds: 70,
    };
  }),
];
