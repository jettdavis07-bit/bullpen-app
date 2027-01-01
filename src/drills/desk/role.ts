/** What an analyst does and for whom: whose job is what, whether tonight's work fits, what to do next, what may be said about a deal, how much a wrong number matters, the trade's words in plain ones, and coverage or product. */
import { many } from '~/core/fmt';
import { a as an, companyName, drill, options, pct, ps, roundTo, solution, step, trap, type Drill } from '~/drills/kit';
import { land } from '~/finance/bridge';
import { blank, cardSteps, clockTime, deal, draw, ended, mx, project, usd, whole, type Card, type Moment } from './_kit';

/** Who does it, on a team with one of each. */
const JOBS: Card[] = [
  ['Types three years of sales from the annual reports, with the page number beside each', 'analyst', 'Numbers go in at the start of the chain, each with its source.'],
  ['Builds the first version of the model', 'analyst', 'The analyst builds it, and the associate checks it.'],
  ['Makes twelve pages for Thursday, and puts in the changes when they come back', 'analyst', 'Pages and rounds of changes are most of the week.'],
  ['Keeps the list of which buyers have signed and what each of them has asked', 'analyst', 'Everybody else works from that list, so it has to be right.'],
  ['Names four hundred files and puts them in order in the data room', 'analyst', 'A deal has many small jobs like this one, and they land with the analyst.'],
  ['Listens to the call, and then sends everybody the list of who promised what', 'analyst', 'Early on you mostly take notes, and they become the list for the next day.'],
  ['Checks the model line by line before anybody more senior opens it', 'associate', 'Work is checked on the way up, and this is the first stop.'],
  ['Turns Renata’s “we need something on buyers” into five tasks, with a time for each', 'associate', 'The associate makes tasks out of what the vice president wants.'],
  ['Marks up the first draft in red and sends it back', 'associate', 'The first round of comments comes from the associate.'],
  ['Is the first to hear when the analyst finds a mistake in something that went out', 'associate', 'The analyst tells the associate, and the two of them take it up from there.'],
  ['Reads the analyst’s pages and asks whether they are what was asked for', 'associate', 'The analyst asks whether every number is right. The associate asks whether it all fits together.'],
  ['Decides what the team has to finish this week', 'vp', 'The vice president runs the deal from day to day.'],
  ['Runs the Monday call with the client, its lawyers and its accountants', 'vp', 'Somebody has to keep all of them moving toward the same date.'],
  ['Sets the timetable for the sale, and changes it when the book is a week late', 'vp', 'The timetable belongs to the person who runs the deal.'],
  ['Calls the client’s finance chief to say what will happen by Friday, and who will do it', 'vp', 'From day to day, the client talks to the person who runs the deal.'],
  ['Has lunch with an owner who might sell in three years', 'md', 'Clients come from the top, and it takes years.'],
  ['Agrees with the owner on what the bank will be paid', 'md', 'Bringing in the work includes the talk about the fee.'],
  ['Gets a call at home from the owner, who cannot decide whether to sell', 'md', 'The owner picked the bank because of this person.'],
  ['Is asked at the end of the year how many new clients came in', 'md', 'Winning clients is what this job is measured by.'],
];
/** Something comes up in an analyst's week. Who has to hear about it first? */
const TELL: Card[] = [
  ['EBITDA is wrong on page 9 of a book that the client already has', 'associate', 'Dana hears it at once: what is wrong, what is right, and which pages it is on.'],
  ['You said that the model would be done by 8, and it will take until 10', 'associate', 'Say it as soon as you know. At 6 Dana can still move something, and at 8 she can’t.'],
  ['Renata wants a chart taken out, and Dana had asked for it', 'associate', 'Dana may not know. Don’t choose between the two quietly.'],
  ['You have read the task twice, and you still don’t know what the page is for', 'associate', 'She made the task. Asking takes a minute, and a wrong page costs an evening.'],
  ['The company’s own file and its annual report show different sales for the same year', 'associate', 'Show her both, with the pages. Which one is used is not yours to decide alone.'],
  ['A comment from Dana changes a number, and the filing says that yours was right', 'associate', 'Call her with the filing open, and ask which one she wants.'],
  ['Two teams each need eight hours from you by tomorrow, and neither can wait', 'staffer', 'The staffer decides who works on what, and can give one of the two to somebody else.'],
  ['You have about 20 free hours this week', 'staffer', 'It helps them most when you say it in hours.'],
  ['A third team asks for you, and both of your deals close this month', 'staffer', 'They know what everybody has on, and they decide who can take a third deal.'],
  ['You have had nothing to do since Tuesday', 'staffer', 'Somebody else has too much. The staffer is the one who knows who.'],
  ['You would like your next deal to be in oil and gas', 'staffer', 'The staffer decides which analyst goes on which deal.'],
  ['Your father owns shares in a listed company that the bank has just started to work for', 'compliance', 'They need to know who owns what. Your father hears nothing about it.'],
  ['At a dinner, a stranger lets slip which listed company is about to be bought', 'compliance', 'You don’t trade on it and you don’t pass it on. They decide what it means.'],
  ['You want to buy shares in an energy company, and the bank works for many of those', 'compliance', 'Ask before you trade. The rule protects you as well as the bank.'],
  ['A friend tells you that he bought a stock because of something you said', 'compliance', 'It may be nothing. That isn’t for you to decide.'],
];

/** What may be said about a deal when the rule is "the industry, and nothing more". */
const WORDS: Card[] = [
  [(r) => `“I’m on the sale of a company in ${r.pick(['healthcare', 'energy', 'software', 'trucking'])}.”`, 'fine', 'The rule allows the industry.'],
  ['“I can’t say which one.”', 'fine', 'It is polite, and it tells them nothing.'],
  ['“We help owners sell their companies.”', 'fine', 'That is what the bank does, and it says so itself.'],
  ['“I can’t talk about any company that I might be working on.”', 'fine', 'If you say it every time, it never gives anything away.'],
  ['“We sold a chain of car washes in March. It was in the paper.”', 'fine', 'That one has been announced.'],
  ['“Mostly spreadsheets, and reading the same page five times.”', 'fine', 'It describes the work, and no company.'],
  ['“It was a long week, and I’m glad that it’s over.”', 'fine', 'Nothing in it is about a client.'],
  ['“I can’t tell you, but watch the news on Monday.”', 'much', 'It says that something is about to happen, and when.'],
  ['“It’s the largest employer in the town where my aunt lives.”', 'much', 'Anybody who knows where your aunt lives has the name.'],
  ['“You drink their coffee every morning.”', 'much', 'That is the name, said another way.'],
  ['“I can’t say, but I wouldn’t sell those shares right now.”', 'much', 'That is a tip. Giving one can be a crime, even if you never trade.'],
  [(r) => `“I’m in ${r.pick(['Tulsa', 'Lubbock', 'Mobile', 'Shreveport'])} again on Tuesday, at the client’s plant.”`, 'much', 'A city and a plant are often enough to find it.'],
  ['“It isn’t the one you think. Guess again.”', 'much', 'Ruling companies out is a way of telling.'],
  ['“They’re the only ones in Louisiana who make them.”', 'much', 'There is only one of those, so that is a name.'],
  ['“I’ll tell you as soon as it’s signed.”', 'much', 'Signed isn’t announced. And now they know that something is about to be signed.'],
  ['“It’s about twice the size of the firm your dad works for.”', 'much', 'The rule allows the industry. The size is one more clue.'],
];
/** What people do on an ordinary day, and whether a secret stays one. */
const habits = (code: string): Card[] => [
  ['You let the phone ring in the elevator, and call back from a room with a door', 'fine', 'Nobody else hears the call.'],
  [`“${code}, model v4” is the name of your file`, 'fine', 'That is what a code name is for.'],
  ['You type the client’s numbers into the AI tool that the bank has approved', 'fine', 'Approved means that the bank has checked where the numbers go.'],
  ['You put the old drafts through the shredder', 'fine', 'Nobody finds them in the trash.'],
  [`The sign at the hotel says that the meeting room is for “${code}” tonight`, 'fine', 'It says nothing to anybody who walks past.'],
  ['You sign in to the bank’s own system from home, and work there', 'fine', 'The files stay where the bank can protect them.'],
  ['You lock your screen before you walk to the printer', 'fine', 'It takes a second, and nobody reads your page.'],
  ['You read the book on a plane, with the screen as bright as it goes', 'leak', 'The person in the next seat can read it too.'],
  ['You post a photo of the view from the client’s office', 'leak', 'People know buildings. It says where you were, and when.'],
  ['You email the model to your own address, so that you can work at home', 'leak', 'Now the numbers are in a place that the bank doesn’t control.'],
  ['You paste the client’s sales into a free AI tool to make a table', 'leak', 'A client’s numbers go only into tools that the bank has approved.'],
  ['You send the book to the address on the client’s website, because it is quicker', 'leak', 'Its staff read that mailbox, and they aren’t supposed to know.'],
  ['Your resume says “sale of a pump maker, not yet announced” under this summer', 'leak', 'It can go on there once the companies have said it in public.'],
  ['You ask a friend who works at the company how business is', 'leak', 'He will wonder why you want to know.'],
  ['You leave your pages on the printer and go to lunch', 'leak', 'Everybody on the floor walks past the printer.'],
  ['You order lunch for the meeting in the client’s name', 'leak', 'The kitchen and the front desk now know who is in the building.'],
];

/** What do you do now? The first line is the good one, and each has its reason. */
const MOMENTS: Moment[] = [
  { level: 1, make: (r) => { const a = r.int(5, 6), b = r.int(10, 11), now = r.pick([1050, 1080, 1110]); return { ask: `It is ${clockTime(now)} Dana wants a buyer list by 8 a.m., which takes ${a} hours. Another team wants a model by 8 a.m., which takes ${b}. You can only finish one.`, right: ['Write to both now: how long each takes, and which one comes first', 'They hear it while there is still time to move a deadline or find somebody else.'], wrong: [['Begin with the list, and write to the other team at midnight if it gets tight', 'At midnight nobody can do anything about it. You already know it now.'], ['Do the one for the more senior person, and explain the other one tomorrow', 'A title doesn’t tell you which one is urgent, and tomorrow is too late to explain.'], ['Say yes to both, and stay up until they are done', `Together they take ${a + b} hours. There are ${32 - now / 60} hours until 8 a.m., even without any sleep.`]] }; } },
  { level: 1, make: (r, n) => { const right = r.pick([12.4, 13.6, 14.2, 15.3, 16.8, 21.7]), wrong = roundTo(right - r.pick([1.8, 0.9, 2.7]), 1); return { ask: `The book on ${n} went to the client an hour ago. On page ${r.int(5, 14)}, EBITDA is ${usd(wrong)}. It should be ${usd(right)}.`, right: ['Call Dana: what is wrong, what is right, and every page that it is on', 'She hears it from her own team first, with everything she needs to decide what to tell the client.'], wrong: [['Send the client a corrected file, with a short apology', 'The client would know before your own team does. How to tell them is for somebody senior to decide.'], ['Look at how much it changes, and mention it if it is a lot', 'Do look, and say how much. Whether it matters is not for you to decide alone.'], ['Put it right in the file, so that the next version is correct', 'Until the next version, the client works with the wrong number.']] }; } },
  { level: 1, make: (r, n) => { const mine = r.pick([12.4, 18.6, 23.7, 31.2, 9.8]), hers = roundTo(mine + r.pick([1.6, 2.4, -1.1]), 1); return { ask: `Dana has crossed out ${usd(mine)} on a page about ${n} and written ${usd(hers)} beside it. The filing on your desk says ${usd(mine)}.`, right: ['Call her with the filing open, and ask which number she wants', 'She may know something new, or she may have misread it. It takes half a minute to find out.'], wrong: [['Change it, because she checks your work and you don’t check hers', 'Then a number that you believe to be wrong goes out with your knowledge.'], [`Leave ${usd(mine)} and send the page back without a word`, 'She will think that you missed the comment.'], ['Change it, and put the number from the filing in a footnote', 'Now the page has two numbers, and the reader has to choose.']] }; } },
  { level: 1, make: (r, n) => { const due = r.pick([420, 480, 540, 360]) + 720, late = r.pick([60, 75, 90]); return { ask: `You promised Renata the pages on ${n} by ${clockTime(due)} It is ${clockTime(due - 45)}, and you can see that they will take until ${clockTime(due + late)}`, right: ['Write to her now with the new time, and say what is holding it up', 'She can plan around a new time. She can’t plan around silence.'], wrong: [['Work faster, and write to her at the deadline if you don’t make it', 'You can see now that it won’t fit, and she has less time to react then.'], ['Send what you have at the deadline, and hope that it is enough', 'She would find the gaps by herself, perhaps in front of the client.'], ['Send the finished pages when they are done, with an apology', 'By then she has spent an hour wondering where they are.']] }; } },
  { level: 1, make: (r, n) => { const day = r.pick(['Tuesday', 'Wednesday', 'Thursday', 'Friday']); return { ask: `Renata walks past your desk and says, “Get me something on ${n} by ${day}.” Then she is gone.`, right: [`Write back in one line: “One page on ${n}, by ${day}, for the meeting with them?”`, 'If it is wrong, she corrects it in ten seconds, before anything has been made.'], wrong: [[`Start right away, and surprise her with a full book on ${day}`, 'She may have wanted one page, or something else altogether.'], ['Ask Theo what she usually wants, and go with that', 'Theo can guess better than you can. She can tell you.'], ['Wait until she has time to explain it properly', `She said ${day}. Until then you would lose days that you need.`]] }; } },
  { level: 1, make: (r, n) => { const pages = r.pick([18, 20, 24, 30]); return { ask: `You have made three pages of ${an(`${pages}-page`)} book on ${n}, and you aren’t sure that it is what Dana wants.`, right: ['Send her the three rough pages now, and ask whether the direction is right', 'If the direction is wrong, only three pages are lost.'], wrong: [['Finish it first, because nobody likes to look at rough pages', `If it is wrong, you lose all ${pages}.`], ['Make two versions, so that she can choose', 'That is twice the work, and both may be off.'], ['Copy the shape of the last book she liked, and carry on', 'That one was for another client, who had another question.']] }; } },
  { level: 1, make: (r, n) => { const sales = r.pick([84, 126, 212, 340, 58]); return { ask: `An AI tool that the bank has approved has drafted a page on ${n} for you. It says that sales were ${usd(sales)} last year.`, right: ['Open the filing, find the number, and write down the page it is on', 'The tool can sound just as sure about a number that isn’t in the filing.'], wrong: [['Use it, because the bank has approved the tool', 'Approved means that you may type a client’s numbers into it. It doesn’t mean that its answers are right.'], ['Ask the tool whether it is sure', 'It will probably say yes, and you still have no source.'], ['Delete the page, and write all of it yourself', 'The draft may be useful. What it needs is somebody who checks it.']] }; } },
  { level: 1, make: (r) => { const at = r.pick([900, 930, 960, 990]); return { ask: `You are the summer analyst. It is ${clockTime(at)} on a ${r.pick(['Tuesday', 'Wednesday', 'Thursday'])}, and everything on your list is done.`, right: ['Tell Dana that the list is done, and name one thing to do next', 'She can answer in one word, and nobody has to guess who has time.'], wrong: [['Wait at your desk until somebody needs you', 'Nobody knows that you are free. They think that you are still working on the list.'], ['Make the finished pages a little prettier', 'They are done. Somebody else may be short of two hands.'], ['Go home, because the work is finished', 'The comments come back in the evening, and nobody knows that you have left.']] }; } },
  { level: 2, make: (r) => { const min = r.pick([30, 40, 45, 50]); return { ask: `A wrong number is on page 3 of what the client has in front of her. Her meeting starts in ${min} minutes, and Dana isn’t picking up.`, right: ['Call Renata, and then Hollis if she doesn’t pick up either', 'It goes up until somebody answers. Interrupting one of them is better than letting the client say a wrong number out loud.'], wrong: [['Write to Dana once more, and mark it as urgent', `She isn’t looking at her phone, and there are only ${min} minutes.`], ['Call the client yourself, and ask her to skip page 3', 'How the client hears about it is for somebody senior to decide.'], ['Wait, because it is Dana who has to decide', 'When she can’t be reached, it goes to the next person up.']] }; } },
  { level: 2, make: (r, n) => ({ ask: `Dana wants the ${r.pick(['chart', 'map', 'table'])} on page ${r.int(3, 12)} of the ${n} book gone, and Renata wants it to stay. The book goes to Renata at nine, and you can’t reach either of them.`, right: ['Do it Renata’s way, and say so at the top of the email, with a copy to Dana', 'It is ready at nine, and both of them can see what was done and why.'], wrong: [['Do it Dana’s way, because she is the one who checks your work', 'Renata asked for it to stay, and it goes to her. She would wonder whether anybody listened.'], ['Do it Renata’s way, and say nothing about it', 'Dana would think that you had missed her comment.'], ['Don’t send it until the two of them agree', 'It is due at nine, and a missing book helps nobody.']] }) },
  { level: 2, make: (r, n) => ({ ask: `You know the head of finance at ${n} from the weekly calls. He phones you and asks, “Between us, which buyer has offered the most?”`, right: ['Say that Renata will call him back, and tell her right away', 'Some managers will work for whoever buys the company, so what he may hear, and when, is for her to decide.'], wrong: [['Tell him, because he works for the company that you are selling', 'The client is the owner. He may soon work for one of those buyers.'], ['Say that no offers have come in yet', 'That is a lie to the client’s own people.'], ['Tell him the price, and leave out the name', 'He could work out the rest, and the price is a secret as well.']] }) },
  { level: 2, make: (r, n) => ({ ask: `Your roommate looks up from his phone. “The company you’re selling. It’s ${n}, isn’t it?” He is right.`, right: ['Say “I can’t talk about any company,” and tell Dana that somebody has guessed', 'He learns nothing from it, and if one person has guessed, others may have too.'], wrong: [['Say no, because it protects the client', 'It is a lie. And the next time you say “I can’t talk about it,” he knows what that means.'], ['Say yes, because he already knows, and ask him to keep it to himself', 'He was guessing. Now he knows, and he heard it from you.'], ['Tell him that it is a different company in the same business', 'You have just told him the industry, and spread a rumor about somebody else.']] }) },
  { level: 2, make: (r) => { const gap = r.pick([0.4, 0.7, 0.9, 1.3]), h = r.int(2, 3); return { ask: `Your balance sheet is off by ${usd(gap)}. You have been looking for it for ${h} hours, it is ${clockTime(r.pick([1290, 1320, 1350]))} and Dana reads the model at 8 a.m.`, right: ['Show Theo what has been checked so far, and ask him for ten minutes', 'He has made most of these mistakes himself. If it still isn’t found, Dana hears that it is off.'], wrong: [[`Put ${usd(gap)} into “other,” and look for it tomorrow`, 'Then the check says OK, and whatever is wrong stays in there for good.'], ['Go on until you have found it, however long it takes', 'After hours alone, somebody else often sees it faster than you do.'], ['Send it and don’t mention it, because it is small', 'A small gap can be two large mistakes that nearly cancel.']] }; } },
  { level: 2, make: (r, n) => ({ ask: `Last night you typed ${r.pick([24, 30, 36, 42])} numbers about ${n} by hand. This morning Dana found that two digits were swapped in one of them, and it is fixed.`, right: ['Check the other numbers from last night against their source', 'What caused one mistake has often caused two.'], wrong: [['Thank her, and go on with the next page', 'The next one may be in the same column, and then the client finds it.'], ['Promise her that it won’t happen again', 'Nobody can promise that. What helps is to look at the rest.'], ['Ask her to check the rest, since she is good at it', 'She would be doing your work a second time.']] }) },
];

/** What bankers say, and what it means to somebody who has never worked in finance. */
const PLAIN: { word: string; said: string; plain: string }[] = [
  { word: 'A mandate', said: '“We got the mandate”', plain: 'An owner has hired us' },
  { word: 'A pitch', said: '“The pitch is on Tuesday”', plain: 'We go and ask to be hired' },
  { word: 'A teaser', said: '“The teaser went to sixty people”', plain: 'We sent out one page that doesn’t say who it is about' },
  { word: 'An NDA', said: '“Thirty have signed the NDA”', plain: 'They promised in writing to keep it secret' },
  { word: 'The CIM', said: '“Dana is still on the CIM”', plain: 'We are writing the long book about the company' },
  { word: 'The data room', said: '“The data room opens on Monday”', plain: 'Buyers can start to read the company’s files' },
  { word: 'Due diligence', said: '“They are deep in diligence”', plain: 'The buyer checks everything before it pays' },
  { word: 'A strategic buyer', said: '“The best offer came from a strategic”', plain: 'The buyer is in the same business' },
  { word: 'A financial sponsor', said: '“Two sponsors are left”', plain: 'The buyer is a fund that will sell the company again in some years' },
  { word: 'Exclusivity', said: '“We gave them four weeks of exclusivity”', plain: 'For now the owner may talk to only one buyer' },
  { word: 'Leverage', said: '“There is a lot of leverage on it”', plain: 'The company has borrowed a lot' },
  { word: 'A success fee', said: '“The success fee is most of it”', plain: 'We are paid when the company is sold' },
  { word: 'An IPO', said: '“They want to do an IPO instead”', plain: 'Anybody will be able to buy a small piece of the company' },
  { word: 'An earnout', said: '“Ten of the fifty is an earnout”', plain: 'A part of the price comes later, if the business does well' },
  { word: 'The closing', said: '“We closed this morning”', plain: 'The money has been paid, and the company has a new owner' },
];

/** Industry or kind of deal, and the parts of a bank that are neither. */
const TEAMS: Card[] = [
  ['Knows every company that makes valves, and who owns it', 'coverage', 'It knows an industry and the companies in it.'],
  ['Flies to every oil and gas conference to meet the same forty bosses', 'coverage', 'It keeps up with the clients of one industry.'],
  ['Calls a hospital group with an idea, although nothing is for sale', 'coverage', 'It brings the client, and that starts long before a deal.'],
  ['Makes most of its pitches for software companies', 'coverage', 'One industry and many kinds of deal.'],
  ['Introduces an owner of grocery stores, whom it has known for years, to the merger team', 'coverage', 'It has the client. The merger team knows how to run the sale.'],
  ['Knows every bank in the state, and which of their owners might sell', 'coverage', 'Banks are an industry too, and this is the group that knows them.'],
  ['Arranges loans for buyouts, whatever the company makes', 'product', 'It does one kind of deal for every industry.'],
  ['Has run forty sales of companies, from bakeries to shipyards', 'product', 'Mergers are a kind of deal, and it runs them for everybody.'],
  ['Knows which investors want new shares this week, and at what price', 'product', 'It sells stock for companies of every kind.'],
  ['Helps companies that cannot pay their debts, in any business', 'product', 'Restructuring is a kind of work, and every industry needs it at some time.'],
  ['Sells bonds for a railroad on Monday and for a drugmaker on Thursday', 'product', 'The deal is the same each time, and the industry changes.'],
  ['Works out the best mix of shares and cash for a merger, for whichever team asks', 'product', 'It knows how that kind of deal is done, and the others know the client.'],
  ['Writes reports that tell investors which stocks to buy', 'neither', 'That is equity research. There, “coverage” means the stocks somebody writes about.'],
  ['Buys and sells shares all day for pension funds', 'neither', 'That is trading.'],
  ['Checks whether you may own a stock', 'neither', 'That is compliance.'],
  ['Manages the savings of rich families', 'neither', 'That is wealth management.'],
];

export const drills: Drill[] = [
  drill('desk.role/who', 'Whose job is it?', [1, 2], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const more = rng.some(['analyst', 'associate', 'vp', 'md'], 2), count = (id: string) => (more.includes(id) ? 2 : 1), cards = deal(rng, JOBS, { analyst: count('analyst'), associate: count('associate'), vp: count('vp'), md: count('md') });
      return {
        kind: 'sort', prompt: `The bank Brandt & Cruz is selling ${name}. Hollis is the managing director, Renata the vice president, Dana the associate and Theo the analyst. Who does what?`,
        bins: [{ id: 'analyst', label: 'Analyst' }, { id: 'associate', label: 'Associate' }, { id: 'vp', label: 'VP' }, { id: 'md', label: 'MD' }], cards,
        hints: ['Start at the two ends. Who brings in the client, and who makes the pages?', 'The vice president runs the deal and its dates. The associate makes tasks out of that, and checks what comes back.'],
        solution: solution('The MD brings the client, the VP runs the deal, the associate checks, and the analyst builds.', cardSteps(cards), 'Work comes down that chain, and it is checked on the way back up.', 'The managing director knows the client and brings in the work. The vice president runs the deal and its timetable. The associate turns that into tasks and checks what comes back. The analyst builds the model, the pages and the lists. At a small bank three people may do all four jobs.'),
        seconds: 55,
      };
    }
    const cards = deal(rng, TELL, { associate: 2, staffer: 2, compliance: 2 });
    return {
      kind: 'sort', prompt: `You are an analyst at Brandt & Cruz, on the sale of ${name}. Dana is your associate, and Renata is the vice president. Six things come up this week. Who has to hear about each of them first?`,
      bins: [{ id: 'associate', label: 'Dana' }, { id: 'staffer', label: 'The staffer' }, { id: 'compliance', label: 'Compliance' }], cards,
      hints: ['Is it about the work itself, about how much work you have, or about what you know and own?', 'The staffer decides which analyst goes on which deal. Compliance looks after secrets and trading.'],
      solution: solution('The work goes to the associate, your hours go to the staffer, and secrets and shares go to compliance.', cardSteps(cards), 'Tell the one who can do something about it, as soon as you know.', 'If it is about the work, I tell the associate, because she checks it and knows who needs it. If I have too much or too little to do, I tell the staffer, in hours. If it is about shares or about something secret that I heard, I tell compliance, and nobody else.'),
      seconds: 55,
    };
  }),

  drill('desk.role/hours', 'Does it all fit?', [1, 2], (rng, level) => {
    if (level === 1) {
      const v = draw(rng, (r) => ({ now: r.int(5, 8), due: r.pick([7, 8, 9]), sleep: r.pick([5, 6, 7]), list: r.int(2, 5), model: r.int(4, 9) }), (v) => { const can = 12 - v.now + v.due - 1 - v.sleep, short = v.list + v.model - can; return v.list <= can && short >= 1 && short <= 5 && short < v.model && v.list < v.model; });
      const have = 12 - v.now + v.due, can = have - 1 - v.sleep, work = v.list + v.model, short = work - can, name = companyName(rng), ready = clockTime((v.due + short) * 60);
      return {
        kind: 'number', prompt: `It is ${v.now} p.m. Dana needs a buyer list for ${name} by ${v.due} a.m., and you think that it takes ${v.list} hours. Another team needs a model by the same time, which takes ${v.model} hours. You want an hour to eat and ${v.sleep} hours of sleep. How much of it fits?`,
        fields: [
          blank('have', `Hours until ${v.due} a.m.`, have, 'num', { decimals: 0, traps: [trap(Math.abs(v.due - v.now), `Count from ${v.now} p.m. to midnight first, and then on to ${v.due} in the morning.`), trap(v.due, 'That leaves out the hours before midnight.')] }),
          blank('can', 'Of those, hours you can work', can, 'num', { decimals: 0, traps: [trap(have, 'Take off the hour to eat and the sleep.'), trap(have - v.sleep, 'You also wanted an hour to eat.')] }),
          blank('work', 'Hours that both jobs take', work, 'num', { decimals: 0 }),
          blank('short', 'Hours that don’t fit', short, 'num', { decimals: 0, traps: [trap(v.model, `A part of the model still fits tonight, after the list.`), work > have && trap(work - have, 'That leaves no time to eat or sleep.')] }),
        ],
        hints: ['Two sums: the hours you have, and the hours you need.', `From ${v.now} p.m. to midnight is ${many(12 - v.now, 'hour')}, and then come another ${v.due}.`],
        solution: solution(`${many(short, 'hour')} ${short === 1 ? 'doesn’t' : 'don’t'} fit. Both people should hear that now.`, [
          step('To midnight, and on to the morning.', `${12 - v.now} + ${v.due} = ${have}`), step('Less the hour to eat and the sleep.', `${have} - 1 - ${v.sleep} = ${can}`), step('Both jobs.', `${v.list} + ${v.model} = ${work}`), step('What is left over.', `${work} - ${can} = ${short}`),
          step(`If you finish the list tonight and go on with the model at ${v.due} in the morning, the model is ready at ${ended(ready)}`),
        ], 'Add up the hours before you say yes, and say what doesn’t fit while somebody can still do something about it.', `I would write to both of them now. “I have your buyer list for ${v.due} a.m., and a model for the other team, also for ${v.due}. Together that is ${work} hours, and I have ${can} good ones before then. I would finish the list tonight and get them the model by ${ended(ready)} Does that work, or should I ask for help?”`),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => ({ small: r.int(10, 30), each: r.int(2, 4), big: r.int(6, 16), hard: r.pick([6, 8, 10, 12, 15]), pages: r.int(30, 60), start: r.step(750, 960, 15), have: r.step(120, 240, 15) }), (v) => { const work = v.small * v.each + v.big * v.hard + v.pages, short = work - v.have; return v.small + v.big <= v.pages && whole(short / v.hard) && short / v.hard >= 2 && short / v.hard <= v.big / 2 && short <= 0.6 * (v.have - v.pages) && v.start + v.have <= 1140; });
    const name = companyName(rng), a = v.small * v.each, b = v.big * v.hard, work = a + b + v.pages, short = work - v.have, give = short / v.hard;
    return {
      kind: 'number', prompt: `It is ${clockTime(v.start)}, and the book on ${name} has to be at the printer by ${clockTime(v.start + v.have)} It has ${v.pages} pages. Dana has marked ${v.small} of them with small changes, which take ${v.each} minutes a page, and ${v.big} others with big ones, which take ${v.hard} minutes a page. At the end you read all ${v.pages} pages once more, a minute for each. How many of the big ones does Theo have to take, so that it is done in time?`,
      fields: [
        blank('work', 'Minutes of work', work, 'num', { decimals: 0, traps: [trap(a + b, `You left out the last read, a minute for each of the ${v.pages} pages.`), trap(a + v.pages, 'The big changes are missing.'), trap(b + v.pages, 'The small changes are missing.')] }),
        blank('have', 'Minutes until then', v.have, 'num', { decimals: 0 }),
        blank('short', 'Minutes too many', short, 'num', { decimals: 0 }),
        blank('give', 'Big pages for Theo', give, 'num', { decimals: 0, traps: [trap(short, `That is in minutes. Each page that he takes saves you ${v.hard} of them.`), trap(short / v.each, 'He takes the big ones, which take longer.')] }),
      ],
      hints: ['Work out all the minutes first, the last read included.', `The changes take ${a} and ${b} minutes, and the last read ${v.pages}. Each big page that Theo takes saves you ${v.hard} minutes.`],
      solution: solution(`${many(give, 'page')}. Ask him now, while he still has time to do them.`, [
        step('The small changes, the big ones and the last read.', `${v.small} * ${v.each} + ${v.big} * ${v.hard} + ${v.pages} = ${work}`), step(`From ${clockTime(v.start)} to ${ended(clockTime(v.start + v.have))}`, `${v.have} // 60 = ${roundTo(v.have / 60, 2)}`),
        step('So this much is too much for one person.', `${work} - ${v.have} = ${short}`), step(`Each big page takes ${v.hard} minutes.`, `${short} // ${v.hard} = ${give}`),
      ], 'Work back from the deadline, and keep the time for the last read. It is the part that people drop.', `The changes and the last read come to ${work} minutes, and I have ${v.have}. I am ${short} minutes over, so I need somebody to take ${many(give, 'page')}. I would ask at ${ended(clockTime(v.start))} An hour later it would be a different question.`),
      seconds: 110,
    };
  }),

  drill('desk.role/next', 'What do you do now?', [1, 2], (rng, level) => {
    const s = rng.pick(MOMENTS.filter((m) => m.level === level)).make(rng, companyName(rng));
    return {
      kind: 'choice', prompt: `${s.ask} What do you do?`, options: options(s.right[0], s.right[1], s.wrong),
      hints: ['Who needs to know, and when can they still do something about it?', 'Say it early, say it to your own team first, and don’t decide alone what isn’t yours to decide.'],
      solution: solution(ended(s.right[0]), [step(s.right[1]), ...s.wrong.map(([text, why]) => step(`**${ended(text)}** ${why}`))], 'Speak up early, to your own team first, and say what you would do about it.', `I would ${s.right[0][0].toLowerCase()}${ended(s.right[0]).slice(1)} ${s.right[1]}`),
      seconds: 45,
    };
  }),

  drill('desk.role/quiet', 'Does the secret stay a secret?', [1, 2], (rng, level) => {
    if (level === 1) {
      const cards = deal(rng, WORDS, { fine: 3, much: 3 }), who = rng.pick(['Your roommate', 'Your aunt', 'Your old boss', 'Somebody at a wedding', 'A friend from class']);
      return {
        kind: 'sort', prompt: `${who} asks what you are working on. Your bank’s rule: until a deal has been announced, you may say which industry it is in, and nothing more. Which of these answers are fine?`,
        bins: [{ id: 'fine', label: 'Fine' }, { id: 'much', label: 'Too much' }], cards,
        hints: ['What would the nosiest person you know do with the answer?', 'A hint is a way of telling: a place, a date, a size, or a company that it isn’t.'],
        solution: solution('The industry is fine. A place, a date, a size or a guess that you rule out is too much.', cardSteps(cards), 'People rarely tell a secret on purpose. They give hints, and somebody puts them together.', '“The sale of a healthcare company.” And if they ask which one, “I can’t say.” I give no hints, because hints are how people work it out. If one of the companies is listed and a friend trades on what I said, we could both have broken the law, even if I never made a cent.'),
        seconds: 45,
      };
    }
    const code = project(rng), cards = deal(rng, habits(code), { fine: 3, leak: 3 }), name = companyName(rng);
    return {
      kind: 'sort', prompt: `You are on the sale of ${name}. Its staff and its customers don’t know about it, and inside the bank it is called ${code}. Which of these keep it that way?`,
      bins: [{ id: 'fine', label: 'Keeps it' }, { id: 'leak', label: 'Leaks it' }], cards,
      hints: ['Ask who else could see it or hear it.', 'A page, a file name, a booking and a photo can all talk.'],
      solution: solution('It stays secret as long as nobody outside the team can see it, hear it or find it.', cardSteps(cards), 'Behave as if the person beside you worked for a competitor.', 'I use the code name everywhere, take calls behind a door, and keep the files in the bank’s own system. I don’t leave pages on the printer, and I don’t work on it on a plane. Most leaks come from ordinary habits, and staff and customers may leave when they hear about a sale.'),
      seconds: 50,
    };
  }),

  drill('desk.role/mistake', 'How much does the mistake matter?', [2, 3], (rng, level) => {
    const name = companyName(rng), page = rng.int(6, 12), other = page + rng.int(2, 6);
    if (level === 2) {
      const v = draw(rng, (r) => ({ price: r.step(60, 480, 6), right: r.step(8, 60, 1), wrong: r.step(8, 60, 1) }), (v) => { const a = v.price / v.wrong, b = v.price / v.right, off = Math.abs(v.wrong - v.right) / v.right; return whole(a * 2, b * 2) && a >= 5 && a <= 14 && b >= 5 && b <= 14 && Math.abs(a - b) >= 1 && off >= 0.08 && off <= 0.4; });
      const shown = v.price / v.wrong, is = v.price / v.right, low = v.wrong < v.right;
      return {
        kind: 'number', prompt: `The book for the board of ${name} went out an hour ago. Page ${page} says that its EBITDA is ${usd(v.wrong)}. That was the ${low ? 'year before' : 'forecast for next year'}. Last year it was ${usd(v.right)}. The price is ${usd(v.price)}, and page ${other} divides it by the EBITDA from page ${page}. What does page ${other} say, and what should it say?`,
        fields: [
          blank('off', 'EBITDA is off by', Math.abs(v.wrong - v.right), 'usdm', { decimals: 0 }),
          blank('shown', `Multiple that page ${other} shows`, shown, 'x', { decimals: 1, traps: [trap(is, `That is with the right EBITDA. Page ${other} used the wrong one.`), trap(v.wrong / v.price, 'Divide the price by EBITDA.')] }),
          blank('is', 'Multiple it should show', is, 'x', { decimals: 1, traps: [trap(shown, 'That is with the wrong EBITDA.')] }),
        ],
        hints: ['One wrong number makes every number wrong that is worked out from it.', `Divide ${usd(v.price)} by each of the two.`],
        solution: solution(`It shows ${mx(shown)}, and it should show ${mx(is)}. The deal looks ${low ? 'more' : 'less'} expensive than it is.`, [
          step('The mistake itself.', `${usd(Math.max(v.wrong, v.right))} - ${usd(Math.min(v.wrong, v.right))} = ${usd(Math.abs(v.wrong - v.right))}`), step('What the client is reading.', `${usd(v.price)} // ${usd(v.wrong)} = ${mx(shown)}`), step('What it should say.', `${usd(v.price)} // ${usd(v.right)} = ${mx(is)}`),
          step('This changes how the deal looks, so somebody senior has to hear it right away. A missing comma could wait for the next version.'),
        ], 'Say how big it is and everywhere it shows up. Somebody senior decides what to tell the client.', `“Dana, EBITDA on page ${page} of the ${name} book says ${usd(v.wrong)}. It should be ${usd(v.right)}. That takes the multiple on page ${other} from ${mx(shown)} to ${mx(is)}. I’ll have both pages corrected in ten minutes. How do you want to tell them?”`),
        seconds: 65,
      };
    }
    const v = draw(rng, (r) => ({ right: r.step(10, 60, 2), off: r.pick([-0.1, -0.05, 0.05, 0.1, 0.2]), multiple: r.step(6, 12, 1), turns: r.pick([2, 2.5, 3, 4]), shares: r.step(5, 40, 5) }), (v) => { const debt = v.right * v.turns, ev = v.right * v.multiple, wrong = v.right * (1 + v.off), good = (ev - debt) / v.shares, bad = (wrong * v.multiple - debt) / v.shares; return v.turns <= v.multiple - 3 && whole(debt, wrong * 10, good * 20, bad * 20, (bad / good - 1) * 1000) && good >= 5; });
    const wrong = roundTo(v.right * (1 + v.off), 2), debt = v.right * v.turns, worth = (ebitda: number) => land(ebitda * v.multiple, { debt }, { basicShares: v.shares }), good = worth(v.right), bad = worth(wrong), gap = bad.price! / good.price! - 1, high = v.off > 0;
    return {
      kind: 'number', prompt: `Page ${page} of the book for the board of ${name} values the company at ${v.multiple} times EBITDA, takes off ${usd(debt)} of debt, and divides by ${v.shares} million shares. You typed ${usd(wrong)} of EBITDA, and the filing says ${usd(v.right)}. How far off is the price per share? Write a minus if the page is too low.`,
      fields: [
        blank('shown', 'Price per share on the page', bad.price!, 'ps', { decimals: 2, traps: [trap((wrong * v.multiple) / v.shares, `Take off the ${usd(debt)} of debt before you divide.`), trap(good.price!, 'That is what it should say. The page used the wrong EBITDA.')] }),
        blank('is', 'Price per share as it should be', good.price!, 'ps', { decimals: 2, traps: [trap((v.right * v.multiple) / v.shares, `Take off the ${usd(debt)} of debt before you divide.`)] }),
        blank('ebitda', 'EBITDA is off by, in percent', v.off, 'pct', { decimals: 1, traps: [trap(wrong / v.right, 'That is the one as a part of the other. How far is it from 100%?')] }),
        blank('price', 'The price is off by, in percent', gap, 'pct', { decimals: 1, traps: [trap(v.off, 'The debt stays the same, so the price moves further than EBITDA does.'), trap(good.price! / bad.price! - 1, 'Measure it from the right price.')] }),
      ],
      hints: ['Work out both prices the same way: times the multiple, less the debt, over the shares.', `With the right EBITDA the business is worth ${usd(v.right * v.multiple)}, and ${usd(good.equity)} of that belongs to the shareholders.`],
      solution: solution(`The page says ${ps(bad.price!)} and should say ${ps(good.price!)}. EBITDA is ${pct(Math.abs(v.off))} too ${high ? 'high' : 'low'}, and the price is ${pct(Math.abs(gap))} too ${high ? 'high' : 'low'}.`, [
        step('What the page says.', `(${v.multiple} * ${usd(wrong)} - ${usd(debt)}) // ${v.shares}m = ${ps(bad.price!)}`), step('What it should say.', `(${v.multiple} * ${usd(v.right)} - ${usd(debt)}) // ${v.shares}m = ${ps(good.price!)}`),
        step('The mistake, from the right number.', `${usd(wrong)} // ${usd(v.right)} - 1 = ${pct(v.off)}`), step('The price, from the right price. The debt doesn’t change, so all of the mistake lands on the shareholders’ part.', `${ps(bad.price!)} // ${ps(good.price!)} - 1 = ${pct(gap)}`),
      ], 'With debt in between, a small mistake in EBITDA is a larger one in the share price.', `“Dana, I typed ${usd(wrong)} for EBITDA on page ${page} of the ${name} book, and the filing says ${usd(v.right)}. So the price per share says ${ps(bad.price!)}, and it should be ${ps(good.price!)}. That is ${pct(Math.abs(gap))} too ${high ? 'high' : 'low'}. I have the corrected page. How do you want to tell them?”`),
      seconds: 130,
    };
  }),

  drill('desk.role/plain', 'Say it to a grandmother', [1, 2], (rng, level) => {
    const picks = rng.some(PLAIN, 6), used = picks.slice(0, 5), who = rng.pick(['your grandmother', 'your little brother', 'a neighbor', 'your uncle, who drives a truck,']), name = companyName(rng);
    return {
      kind: 'match', prompt: level === 1 ? `The sale of ${name} was in the paper, and ${who} asks what you did all summer. What do these words mean, in words that anybody knows?` : `The sale of ${name} was in the paper, and ${who} asks how bankers talk. You say no more about that deal. Here are five sentences that you hear in the office on many deals. What do they mean?`,
      pairs: used.map((p) => ({ left: level === 1 ? p.word : p.said, right: p.plain })), extra: picks.slice(5).map((p) => p.plain),
      hints: ['Think of somebody who sells a house: a meeting to choose the agent, a listing, a buyer who has it inspected, and the day the keys are handed over.', 'Start with the ones that you are sure of.'],
      solution: solution('Each of them can be said without a word from the trade.', used.map((p) => step(`**${level === 1 ? `${p.word}.` : p.said.replace('”', '.”')}** ${p.plain}.`)), 'If they ask you a question back, it worked.', 'Most people sell a house once or twice, so they hire somebody who does it every week. We do that for companies. We write down what is good about it, find people who might want it, and get several of them interested at the same time. When it is sold, we get a small part of the price.'),
      seconds: level === 1 ? 50 : 55,
    };
  }),

  drill('desk.role/teams', 'Coverage or product?', [1, 2], (rng, level) => {
    const cards = deal(rng, TEAMS, level === 1 ? { coverage: 3, product: 3 } : { coverage: 2, product: 2, neither: 2 }), bins = [{ id: 'coverage', label: 'Coverage' }, { id: 'product', label: 'Product' }, ...(level === 1 ? [] : [{ id: 'neither', label: 'Neither' }])];
    return {
      kind: 'sort', prompt: `${rng.pick(['You are at a dinner that a large bank gives for students, and six people tell you what their team does.', 'Six people from a large bank introduce themselves on a video call.', 'On the superday of a large bank you meet six people, and each says what their team does.'])} ${level === 1 ? 'Who is in a coverage group, and who is in a product group?' : 'Who is in a coverage group, who is in a product group, and who isn’t in investment banking at all?'}`,
      bins, cards,
      hints: ['Does the team know one industry, or one kind of deal?', 'Coverage knows the companies in one industry. Product does one thing, for every industry.'],
      solution: solution(`Coverage knows an industry. Product knows a kind of deal.${level === 1 ? '' : ' Research, trading, compliance and wealth management are other parts of a bank.'}`, cardSteps(cards), 'Coverage has the client, and product knows how the deal is done.', 'A coverage group knows one industry, like energy, and everybody in it. A product group does one thing, like mergers or loans, for every industry. On a big deal there are often both. At a small bank it is the same four people, so I would ask who does the modeling, because that is what I want to learn first.'),
      seconds: 50,
    };
  }),
];
