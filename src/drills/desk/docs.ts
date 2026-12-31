/** The papers an analyst makes and reads: what goes to an owner and what to buyers, which line gives a company away, where a number is filed, the quarter that nobody files, and a guess at a company that files nothing. */
import { a as an, companyName, companyNames, drill, facts, fact, options, pct, solution, step, trap, type Drill } from '~/drills/kit';
import type { Rich } from '~/core/exercise';
import { fmt } from '~/core/fmt';
import type { Rng } from '~/core/rng';
import { blank, cardSteps, deal, draw, project, usd, whole, type Card } from './_kit';

/** Pages from the book that wins the owner, and from the book that goes to buyers. */
const PAGES: Card[] = [
  ['Five sales that the bank has run in this industry', 'pitch', 'It is there to sell the bank.'],
  ['What the company might be worth, worked out three ways', 'pitch', 'The owner wants to know. Buyers have to say it themselves.'],
  ['Twenty companies that might want to buy it', 'pitch', 'The owner should see that the bank knows whom to call. Buyers never get that list.'],
  ['Why this is a good year to sell', 'pitch', 'That is a question for the owner.'],
  ['How a sale works, for somebody who has never sold a company', 'pitch', 'The owner may do this once in a lifetime. The buyers have done it before.'],
  ['A guess at EBITDA, from what can be found in public', 'pitch', 'The bank hasn’t been hired yet, so it hasn’t seen the company’s books.'],
  [(r) => `Customer A, Customer B and Customer C, who buy ${r.int(34, 48)}% of everything`, 'cim', 'A buyer has to know that. The letters keep the names back for now.'],
  ['What the managers expect to earn in each of the next five years', 'cim', 'Buyers build their first offer on the managers’ forecast.'],
  ['Every unusual cost of the last three years, with a reason and a proof', 'cim', 'It shows buyers what EBITDA is in a normal year.'],
  ['What each of its locations does, and how many people work there', 'cim', 'Only the company can tell you that, and only people who have signed may read it.'],
  ['The five managers, and how long each of them has been there', 'cim', 'A buyer wants to know who would stay.'],
  ['A notice that the reader has promised to keep all of this secret', 'cim', 'It goes only to buyers who have signed an NDA.'],
  ['Three years of sales for each product, from the company’s own books', 'cim', 'Before it is hired, a bank rarely has these.'],
];
/** When does a buyer first see it? */
const WHEN: Card[] = [
  [(r) => `“Sales of about ${usd(r.step(50, 90, 10))}.”`, 'page', 'It is rounded, so it tells them the size and nothing else.'],
  [(r) => `“A maker of ${r.pick(['pumps', 'boat trailers', 'steel doors', 'pet food'])} in the ${r.pick(['Southwest', 'Southeast', 'Midwest'])}.”`, 'page', 'What it does, and roughly where. A buyer can tell whether it fits.'],
  ['“In business for more than forty years.”', 'page', 'Many companies can say that.'],
  [(r) => `“About ${r.step(200, 400, 100)} employees.”`, 'page', 'A round number fits many companies.'],
  ['“EBITDA margin in the high teens.”', 'page', 'It is good enough to call about, and too rough to look up.'],
  ['Whom to call at the bank', 'page', 'That is what the page is for: the right buyers should call.'],
  ['The company’s name', 'book', 'It is the first thing that they get for signing.'],
  ['Exact sales for each of the last three years', 'book', 'An exact number can be matched with one that was printed somewhere, so it waits until they have signed.'],
  [(r) => `“Customer A is ${r.int(14, 28)}% of sales.”`, 'book', 'They have to know that one customer is so big. Its real name often comes later.'],
  ['What the managers expect for the next few years', 'book', 'Buyers build their first offer on it.'],
  ['A photo of the main plant', 'book', 'Somebody would know the building, so there is none on the first page.'],
  ['The names of the managers', 'book', 'Put one of them into a search engine, and you have the company.'],
  ['What the other buyers have offered', 'never', 'They may know that there are others. The numbers stay with you and the owner.'],
  ['The least that the owner would accept', 'never', 'Say it once, and nobody offers more.'],
  ['That only one other buyer is left', 'never', 'They would offer less if they knew.'],
  ['The list of everybody who got the first page', 'never', 'The others don’t want to be named either.'],
  ['That the owner has to sell by June', 'never', 'It would tell them to wait until May.'],
];

/** A line on the page that goes to strangers. Two lines about the same thing never stand on one page. */
interface Line { about: string; make: (r: Rng) => string }
const SAFE: Line[] = [
  { about: 'age', make: () => 'In business for more than forty years' },
  { about: 'size', make: (r) => `Sales of about ${usd(r.step(50, 90, 10))}, and growing` },
  { about: 'margin', make: () => 'EBITDA margin in the high teens' },
  { about: 'people', make: (r) => `About ${r.step(200, 400, 100)} employees` },
  { about: 'customers', make: (r) => `More than ${r.pick([200, 300, 500])} customers, and none of them above 10% of sales` },
  { about: 'place', make: (r) => `Based in the ${r.pick(['Southwest', 'Southeast', 'Midwest'])}` },
  { about: 'founder', make: () => 'The founder would like to retire' },
  { about: 'repeat', make: () => 'Most customers buy again every year' },
];
const TOWNS = ['Midland', 'Waco', 'Lubbock', 'Tulsa', 'Mobile', 'Shreveport', 'Amarillo', 'Beaumont'], STATES = ['Louisiana', 'Oklahoma', 'Arkansas', 'Alabama', 'Kansas'];
interface Clue { level: 1 | 2; about: string; make: (r: Rng) => [line: string, safer: string]; why: string }
const CLUES: Clue[] = [
  { level: 1, about: 'age', make: (r) => [`Founded in ${r.int(1951, 1984)} by two brothers in ${r.pick(TOWNS)}`, 'In business for more than forty years'], why: 'A year, a town and a family: one search finds it.' },
  { level: 1, about: 'place', make: (r) => [`The only maker of its kind in ${r.pick(STATES)}`, 'One of a few in the region'], why: 'There is only one of those, so it is a name.' },
  { level: 1, about: 'people', make: (r) => [`The largest employer in ${r.pick(['Snyder', 'Pampa', 'Childress', 'Perryton'])} after the hospital`, 'Several hundred employees'], why: 'Anybody in that town can say which one it is.' },
  { level: 1, about: 'prize', make: (r) => [`Named exporter of the year in ${r.pick(STATES)} in ${r.pick([2022, 2023, 2024])}`, 'Sells in more than a dozen countries'], why: 'There is one winner a year, and the list is public.' },
  { level: 1, about: 'founder', make: (r) => [`The founder is also the mayor of ${r.pick(TOWNS)}`, 'The founder would like to retire'], why: 'A town has one mayor.' },
  { level: 1, about: 'customers', make: (r) => [`Built the seats in the new airport in ${r.pick(['Tulsa', 'Mobile', 'Wichita', 'El Paso'])}`, 'Supplies large public buildings'], why: 'It is easy to find out who built the seats there.' },
  { level: 2, about: 'size', make: (r) => { const now = r.pick([51.7, 38.4, 62.3, 41.9, 73.6]); return [`Sales of ${usd(now)}, up from ${usd(Math.round(now * 9.3) / 10)}`, `Sales of about ${usd(Math.round(now / 10) * 10)}, and growing`]; }, why: 'It says no name, but an exact number can be matched with one that was printed somewhere.' },
  { level: 2, about: 'people', make: (r) => { const n = r.pick([312, 187, 289, 418, 533]); return [`${n} employees`, `About ${Math.round(n / 100) * 100} employees`]; }, why: 'The company’s own website may give the same number. A round one fits many companies.' },
  { level: 2, about: 'place', make: (r) => [`Moved to a new plant near ${r.pick(TOWNS)} in ${r.pick([2021, 2022, 2023])}`, 'Works from a new plant'], why: 'Local papers write about new plants, and the story has the name in it.' },
  { level: 2, about: 'customers', make: (r) => [`Its largest customer is the city of ${r.pick(['Omaha', 'Tulsa', 'Boise'])}`, 'A few large customers'], why: 'What a city buys is public, and so are the names of the companies it buys from.' },
  { level: 2, about: 'words', make: (r) => [`Known for its promise: “${r.pick(['We answer before it rings twice', 'Fixed by Friday or it’s free', 'If it squeaks, we come back'])}”`, 'Known for fast service'], why: 'Put a slogan in quotation marks into a search engine, and the company’s own page comes up.' },
  { level: 2, about: 'patent', make: (r) => [`Holds the patent on the ${r.pick(['folding boat ramp', 'two-sided dock plate', 'self-closing barn door'])}`, 'Its product is patented'], why: 'Patents are public, and the owner’s name is on them.' },
];

/** What somebody wants to know, and the filing to open for it. The company's year ends in December. */
const FILED: Card[] = [
  ['A full year of sales, checked by an auditor', '10k', 'Only the annual report is audited.'],
  ['What it sells, to whom, and who else sells it', '10k', 'That is Item 1 of the annual report.'],
  ['The full list of what could go wrong', '10k', 'That is Item 1A. A 10-Q only adds what has changed since.'],
  ['How much debt comes due in each of the next five years', '10k', 'The notes to the yearly statements have that table.'],
  ['Sales from April to June', '10q', 'That is the second quarter, and each of the first three has its own report.'],
  ['Cash on March 31', '10q', 'The balance sheet in the first 10-Q of the year is from that day.'],
  ['Net income for the first nine months', '10q', 'The third 10-Q has the quarter and the nine months side by side.'],
  ['The number of shares on a day in early November', '10q', 'It is on the cover of the third 10-Q. The annual report is from February.'],
  ['The finance chief resigned yesterday', '8k', 'The company has four business days to say so in an 8-K.'],
  ['It has just signed a contract to buy a rival', '8k', 'A big contract is news, and it can’t wait for the next quarter.'],
  ['It changed its auditor last week', '8k', 'That always gets an 8-K. Investors want to know why.'],
  ['The press release with the results, days before the full report', '8k', 'The release goes to the SEC with an 8-K.'],
  ['The results for last year were wrong, and nobody should rely on them', '8k', 'The company has to say so in an 8-K, within four business days.'],
  ['What the chief executive was paid', 'proxy', 'Shareholders vote on the board and on pay, so they get the numbers before the meeting.'],
  ['Who is up for election to the board', 'proxy', 'It is what shareholders are asked to vote on.'],
  ['Everybody who owns more than 5% of the shares', 'proxy', 'The table of owners is there, with the directors’ own shares.'],
  ['The questions that shareholders will vote on in May', 'proxy', 'It goes out ahead of the annual meeting.'],
];

/** The parts of an annual report, and what a person could want from each: an easy question first. */
const PARTS: { part: string; asks: [string, string] }[] = [
  { part: 'Item 1, the business', asks: ['What does it sell, and who buys it?', 'Who are its competitors, and what does it say it does better?'] },
  { part: 'Item 1A, the risk factors', asks: ['What does it say could go wrong?', 'What is it warning about that wasn’t there a year ago?'] },
  { part: 'Item 7, management’s discussion', asks: ['Why did sales go up this year?', 'Sales went up, and the margin went down. What is the reason?'] },
  { part: 'The cash flow statement', asks: ['Did the profit turn into cash?', 'How much did it spend on its own shares?'] },
  { part: 'The note on debt', asks: ['How much does it have to pay back in two years?', 'Which of its bonds has the highest rate, and when does it end?'] },
  { part: 'The note on segments', asks: ['Which part of the company makes the money?', 'What did each of its divisions sell, and what did it earn?'] },
  { part: 'The note on lawsuits', asks: ['Is anybody suing it?', 'What could it cost if the case goes badly?'] },
  { part: 'The note on events after year-end', asks: ['What has happened since December 31?', 'Did it buy anything in January, before the report came out?'] },
  { part: 'The note on stock options', asks: ['How many options do its people hold?', 'How many new shares could come, and at what price?'] },
  { part: 'The cover', asks: ['How many shares were there on a day in February?', 'What is the newest share count in the whole report?'] },
];

export const drills: Drill[] = [
  drill('desk.docs/which', 'Who is it for?', [1, 2], (rng, level) => {
    if (level === 1) {
      const name = companyName(rng), cards = deal(rng, PAGES, { pitch: 3, cim: 3 });
      return {
        kind: 'sort', prompt: `There are two books about ${name}. The pitch book was made to win its owner as a client. The CIM was made for buyers, after the bank had been hired. Which book is each of these pages from?`,
        bins: [{ id: 'pitch', label: 'Pitch book' }, { id: 'cim', label: 'CIM' }], cards,
        hints: ['Who is reading: an owner who has to choose a bank, or a buyer who has signed an NDA?', 'One of them sells the bank. The other sells the company.'],
        solution: solution('The pitch book sells the bank to an owner. The CIM sells the company to buyers.', cardSteps(cards), 'Ask who reads the page, and what they have to decide.', 'A pitch book comes first, and it’s for the owner: what your company might be worth, who might buy it, and why you should hire us. A CIM comes after we’re hired. It’s for buyers who have signed an NDA, and it has the business, the people, the results and the forecast. There is normally no price in it.'),
        seconds: 50,
      };
    }
    const cards = deal(rng, WHEN, { page: 2, book: 2, never: 2 });
    return {
      kind: 'sort', prompt: `${project(rng)} is the sale of a private company. Buyers first get one page without a name on it. Those who sign an NDA get the book, the CIM. When does a buyer first see each of these?`,
      bins: [{ id: 'page', label: 'First page' }, { id: 'book', label: 'The book' }, { id: 'never', label: 'Never' }], cards,
      hints: ['What does somebody need to know before they call? What do they need before they can name a price?', 'The first page has nothing on it that could be searched for. And some things help only the buyer.'],
      solution: solution('First roughly, then exactly after they have signed, and never what would hurt the owner’s price.', cardSteps(cards), 'Each step shows more, to fewer people.', 'On the first page I’d put the kind of business, the region, and sales and margins in round numbers. The name and the exact figures come after the NDA. I’d never tell a buyer what the others have offered or what the owner would accept, because the next offer would be built on it.'),
      seconds: 55,
    };
  }),

  drill('desk.docs/quarter', 'The quarter without a report', [1, 2], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ q: [r.step(150, 400, 2), r.step(150, 400, 2), r.step(150, 400, 2), r.step(150, 400, 2)] }), ({ q }) => { const mean = (q[0] + q[1] + q[2] + q[3]) / 4, part = q[3] / (mean * 4); return q.every((x) => Math.abs(x / mean - 1) <= 0.25) && whole(part * 200) && Math.abs(q[3] - q[2]) >= 10 && Math.abs(part - 0.25) > 0.004; });
      const nine = v.q[0] + v.q[1] + v.q[2], year = nine + v.q[3], last = v.q[3];
      return {
        kind: 'number', prompt: `${name} has a year that ends on December 31. There is no 10-Q for the last quarter, and you want the sales from October to December. What were they?`,
        show: [facts([fact('10-K: sales, full year', year, 'usdm', 0), fact('Third 10-Q: sales, three months to September 30', v.q[2], 'usdm', 0), fact('Third 10-Q: sales, nine months to September 30', nine, 'usdm', 0)])],
        fields: [
          blank('q4', 'Sales in the fourth quarter', last, 'usdm', { decimals: 0, traps: [trap(year - v.q[2], 'That takes off one quarter. Three have to come off.'), trap(year / 4, 'That is an average quarter. The two filings give you the real one.'), trap(year - nine - v.q[2], 'The nine months already have the third quarter in them.')] }),
          blank('part', 'As a part of the whole year', last / year, 'pct', { decimals: 1, traps: [trap(last / nine, 'That is measured against nine months. Use the whole year.')] }),
        ],
        hints: ['The 10-K has twelve months, and the third 10-Q has the first nine of them.', `The nine months were ${usd(nine)}.`],
        solution: solution(`${usd(last)}, which is ${pct(last / year)} of the year.`, [
          step('Twelve months less the first nine.', `${usd(year)} - ${usd(nine)} = ${usd(last)}`), step('Against the year.', `${usd(last)} // ${usd(year)} = ${pct(last / year)}`),
          step('Take the column that says nine months. The one next to it is for three.'),
        ], 'Fourth quarter: the full year less the first nine months.', `There’s no 10-Q for the fourth quarter, so I’d take the full year from the 10-K and subtract the nine months from the third 10-Q. That’s ${usd(year)} less ${usd(nine)}, so ${usd(last)}.`),
        seconds: 55,
      };
    }
    const v = draw(rng, (r) => ({ nine: r.step(450, 1200, 10), three: r.pick([0.32, 0.33, 0.34, 0.35]), nineOld: r.step(450, 1200, 10), old: r.step(150, 400, 5), up: r.pick([-0.2, -0.15, -0.12, -0.1, -0.08, -0.05, 0.02, 0.04, 0.2, 0.25, 0.3]) }), (v) => { const now = v.old * (1 + v.up), year = (v.nine + now) / (v.nineOld + v.old) - 1; return whole(now) && Math.abs(year - v.up) >= 0.06 && year >= 0.02 && year <= 0.2 && v.old / v.nineOld > 0.28 && v.old / v.nineOld < 0.42; });
    const now = v.old * (1 + v.up), year = v.nine + now, yearOld = v.nineOld + v.old, growth = year / yearOld - 1, three = Math.round(v.nine * v.three), threeOld = Math.round(v.nineOld * 0.33), way = (g: number): string => (g < 0 ? `fell ${pct(-g)}` : `grew ${pct(g)}`);
    return {
      kind: 'number', prompt: `Hollis is about to call ${name}, whose year ends on December 31. “Their sales ${way(growth)} last year,” he says. “How did the year end?” Find the fourth quarter.`,
      show: [{ type: 'table', title: 'Sales, from two filings', head: ['', 'Last year', 'Year before'], rows: [['10-K: full year', year, yearOld], ['Third 10-Q: three months', three, threeOld], ['Third 10-Q: nine months', v.nine, v.nineOld]], unit: 'usdm', decimals: 0 }],
      fields: [
        blank('now', 'Fourth quarter, last year', now, 'usdm', { decimals: 0, traps: [trap(year - three, 'That takes off one quarter. Three have to come off.')] }),
        blank('old', 'Fourth quarter, the year before', v.old, 'usdm', { decimals: 0, traps: [trap(yearOld - threeOld, 'That takes off one quarter. Three have to come off.')] }),
        blank('up', 'Change, in percent', v.up, 'pct', { decimals: 1, traps: [trap(growth, 'That is the whole year. The question is about its last three months.'), trap(now / three - 1, 'That compares it with the summer. Compare it with the same quarter a year before.'), trap(v.old / now - 1, 'Divide by the older one.')] }),
      ],
      hints: ['There is no 10-Q for the fourth quarter. Twelve months less nine gives it to you.', 'Do it for both years, and compare the two fourth quarters.'],
      solution: solution(`The fourth quarter ${way(v.up)}, from ${usd(v.old)} to ${usd(now)}. The whole year ${way(growth)}.`, [
        step('Last year: twelve months less nine.', `${usd(year)} - ${usd(v.nine)} = ${usd(now)}`), step('The same for the year before.', `${usd(yearOld)} - ${usd(v.nineOld)} = ${usd(v.old)}`), step('One against the other.', `${usd(now)} // ${usd(v.old)} - 1 = ${pct(v.up)}`),
        step(`The full year hides it: growth was ${v.up < growth ? 'lower' : 'higher'} in the last three months than in the first nine.`),
      ], 'Fourth quarter: the full year less the first nine months. Then compare it with the same quarter a year earlier.', `Sales ${way(growth)} for the year, but the last quarter ${way(v.up)}. There’s no 10-Q for that quarter, so I took the full year and subtracted the first nine months, for both years. Before the call I’d check it against the press release with the year’s results, which usually shows the quarter too, and find out why the last quarter was different.`),
      seconds: 100,
    };
  }),

  drill('desk.docs/teaser', 'Which line gives it away?', [1, 2], (rng, level) => {
    const clue = rng.pick(CLUES.filter((c) => c.level === level)), [bad, safer] = clue.make(rng), others = rng.some(SAFE.filter((s) => s.about !== clue.about), 3).map((s) => s.make(rng)), buyers = rng.pick([30, 40, 50, 60]);
    return {
      kind: 'choice', prompt: `The first page about ${project(rng)} goes to ${buyers} buyers tomorrow, and none of them has signed anything. One of these lines can’t stay. Which one?`,
      options: options(bad, clue.why, others.map((line) => [line, 'Many companies could write that line.'] as [Rich, Rich])),
      hints: ['Read each line as a competitor would, who knows everybody in the business.', 'How many companies does the line fit? If it is one, it is a name.'],
      solution: solution(`“${bad}.”`, [step(clue.why), step(`Safer: “${safer}.”`), step('Then look at the file itself. Its name, its author and an old comment can all have the real name in them.')], 'If a line fits only one company, that line is its name.', `I’d take out “${bad}” and write “${safer}.” ${clue.why} Then I’d put every other line into a search engine, to see whether the company comes up, and I’d check the file’s own name and author. The owner approves the page before it goes out.`),
      seconds: 35,
    };
  }),

  drill('desk.docs/filing', 'Which filing do you open?', [1, 2], (rng, level) => {
    const name = companyName(rng), cards = deal(rng, FILED, level === 1 ? { '10k': 2, '10q': 2, '8k': 2 } : { '10k': 1, '10q': 1, '8k': 2, proxy: 2 });
    return {
      kind: 'sort', prompt: `${name} is listed, and its year ends in December. Everything here is free on the SEC’s website. In which of its filings do you look for each?`,
      bins: [{ id: '10k', label: '10-K' }, { id: '10q', label: '10-Q' }, { id: '8k', label: '8-K' }, ...(level === 1 ? [] : [{ id: 'proxy', label: 'Proxy statement' }])], cards,
      hints: ['Is it about a whole year, about one quarter, or about something that has just happened?', level === 1 ? 'The 10-K comes once a year, the 10-Q after each of the first three quarters, and the 8-K when there is news.' : 'The proxy statement goes to shareholders before they vote: on directors, and on what the top people are paid.'],
      solution: solution(`A year is in the 10-K, a quarter in the 10-Q, and news in an 8-K.${level === 1 ? '' : ' What shareholders vote on is in the proxy statement.'}`, cardSteps(cards), 'Go to the filing itself. Finance websites copy from it, and some of them are late.', 'For a full year I’d open the 10-K. For the first three quarters there is a 10-Q. If something big has happened since, like a deal or a new boss, there is an 8-K, usually within four business days. And pay, directors and the biggest owners are in the proxy statement, which goes out before the annual meeting.'),
      seconds: 50,
    };
  }),

  drill('desk.docs/guess', 'It says nothing about sales', [1, 2], (rng, level) => {
    const [name, ...rest] = companyNames(rng, 3).map((c) => c.replace(/ (?:Home Health|Facility Services|Staffing|Security)$/, ' Medical Supply')), kind = name.slice(name.indexOf(' ')), [big, second] = rest.map((c) => c.slice(0, c.indexOf(' ')) + kind);
    if (level === 1) {
      const v = draw(rng, (r) => ({ people: r.step(2, 12, 0.5), per: r.step(120, 400, 10), here: r.step(60, 400, 10) }), (v) => whole(v.people * v.per, (v.here * v.per) / 1000) && v.people * v.per >= 400 && v.here * v.per >= 12000);
      const sales = v.people * v.per, guess = (v.here * v.per) / 1000, heads = v.people * 1000;
      return {
        kind: 'number', prompt: `You write one page about ${name}, a private company. Nobody has ever printed its sales. Its website says that ${v.here} people work there. ${big} is listed, does the same thing, and had sales of ${usd(sales)} with ${fmt(heads, 'num', { decimals: 0 })} people. What would you guess?`,
        fields: [
          blank('per', `${big}: sales for each person, in thousands of dollars`, v.per, 'num', { decimals: 0, traps: [trap(v.per / 1000, 'That is in millions. The question asks for thousands.'), trap(v.per * 1000, 'That is in dollars. The question asks for thousands.'), trap(heads / sales, 'Divide the sales by the people.')] }),
          blank('guess', `${name}: sales`, guess, 'usdm', { decimals: 0, traps: [trap(v.here * v.per, 'That is in thousands of dollars. In millions it is a thousand times smaller.')] }),
        ],
        hints: ['How much does one person bring in at the company that has to publish its numbers?', `At ${big}, each person stands for $${v.per},000 of sales.`],
        solution: solution(`About ${usd(guess)}, marked as your own estimate.`, [
          step('What one person brings in there.', `${usd(sales)} // ${fmt(heads, 'num', { decimals: 0 })} = $${v.per},000`), step('The same for each person here.', `${v.here} * $${v.per},000 = ${usd(guess)}`),
          step('On the page: “Not disclosed. Our estimate from sales per person at a listed competitor,” with both numbers beside it.'),
        ], 'Where a fact is missing, say so, and show how you got to your guess.', `Its sales aren’t public. A listed company in the same business brings in about $${v.per},000 for each person, and this one has ${v.here} people, so I’d guess roughly ${usd(guess)}. I’d write that it’s my estimate, and ask them in the meeting.`),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => { const a = r.step(140, 320, 10); return { a, b: a + r.step(30, 120, 10), pa: r.step(2, 9, 0.5), pb: r.step(2, 9, 0.5), here: r.step(80, 400, 10), margin: r.pick([0.1, 0.12, 0.15, 0.2]) }; }, (v) => whole(v.a * v.pa, v.b * v.pb, (v.here * v.a) / 1000, (v.here * v.b) / 1000, (v.here * v.a * v.margin) / 100, (v.here * v.b * v.margin) / 100) && v.pa !== v.pb && v.here * v.a >= 15000);
    const low = (v.here * v.a) / 1000, high = (v.here * v.b) / 1000, flip = rng.pick([true, false]), first = flip ? { name: big, per: v.b, people: v.pb } : { name: big, per: v.a, people: v.pa }, other = flip ? { name: second, per: v.a, people: v.pa } : { name: second, per: v.b, people: v.pb };
    return {
      kind: 'number', prompt: `${name} is private, and nothing about its sales is public. It has ${v.here} people. Two listed companies do the same thing. Renata wants a range for sales and for EBITDA on the page, and in this business EBITDA is about ${pct(v.margin)} of sales. What do you write?`,
      show: [{ type: 'table', head: ['', 'Sales', 'People'], rows: [first, other].map((c) => [c.name, usd(c.per * c.people), fmt(c.people * 1000, 'num', { decimals: 0 })]) }],
      fields: [
        blank('low', 'Sales, low end', low, 'usdm', { decimals: 0, traps: [trap(high, 'That is with the other company. The low end uses the smaller of the two.')] }),
        blank('high', 'Sales, high end', high, 'usdm', { decimals: 0, traps: [trap(low, 'That is with the other company. The high end uses the larger of the two.')] }),
        blank('elow', 'EBITDA, low end', low * v.margin, 'usdm', { decimals: 1, traps: [trap(low / v.margin, 'Multiply by the margin.')] }),
        blank('ehigh', 'EBITDA, high end', high * v.margin, 'usdm', { decimals: 1, traps: [trap(high / v.margin, 'Multiply by the margin.')] }),
      ],
      hints: ['First work out what one person brings in at each of the two.', `At ${first.name} it is $${first.per},000 for each person, and at ${other.name} $${other.per},000.`],
      solution: solution(`Sales of ${usd(low)} to ${usd(high)}, and EBITDA of ${usd(low * v.margin)} to ${usd(high * v.margin)}, marked as an estimate.`, [
        step(`${first.name}, for each person.`, `${usd(first.per * first.people)} // ${fmt(first.people * 1000, 'num', { decimals: 0 })} = $${first.per},000`), step(`${other.name}, for each person.`, `${usd(other.per * other.people)} // ${fmt(other.people * 1000, 'num', { decimals: 0 })} = $${other.per},000`),
        step(`Times the people at ${name}.`, `${v.here} * $${v.a},000 = ${usd(low)}, ${v.here} * $${v.b},000 = ${usd(high)}`), step('And the margin on each.', `${usd(low)} * ${pct(v.margin)} = ${usd(low * v.margin)}, ${usd(high)} * ${pct(v.margin)} = ${usd(high * v.margin)}`),
      ], 'Give a range, and say what it rests on. One number would look as if you knew it.', `It’s private, so this is an estimate. Two listed competitors bring in $${v.a},000 and $${v.b},000 for each person. With ${v.here} people, that suggests sales of ${usd(low)} to ${usd(high)}, and at ${an(pct(v.margin))} margin, EBITDA of ${usd(low * v.margin)} to ${usd(high * v.margin)}. I’d mark it as ours and say how we got there.`),
      seconds: 120,
    };
  }),

  drill('desk.docs/parts', 'Two hundred pages, twenty minutes', [1, 2], (rng, level) => {
    const picks = rng.some(PARTS, 6), used = picks.slice(0, 5), name = companyName(rng), long = rng.step(140, 260, 10), at = level === 1 ? 0 : 1;
    return {
      kind: 'match', prompt: `The annual report of ${name} has ${long} pages, and you have twenty minutes. In which part do you look for each answer?`,
      pairs: used.map((p) => ({ left: p.asks[at], right: p.part })), extra: picks.slice(5).map((p) => p.part),
      hints: ['The numbered items come first. The financial statements are in Item 8, and the notes come right after them.', 'Management’s discussion says why the numbers moved. The notes say what is behind a single number.'],
      solution: solution('Go straight to the part that answers your question.', used.map((p) => step(`**${p.asks[at]}** ${p.part}.`)), 'Every 10-K has the same numbered parts, nearly always in the same order, so you can learn the way once.', 'I’d skip around. Five minutes on the business, for what it sells and who buys it. Five on management’s discussion, for why sales moved. Then the cash flow statement, to see whether the profit turned into cash. Then the notes on debt and on segments. If two minutes were left, I’d look for a risk that wasn’t there a year ago.'),
      seconds: level === 1 ? 55 : 65,
    };
  }),
];
