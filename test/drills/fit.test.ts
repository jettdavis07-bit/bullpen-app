/**
 * Drills about yourself, with the answers worked out a second way.
 * - Numbers are read back from the page and worked out again here.
 * - Every card, pair, sentence and option has a key written by hand, one line for each. A card that no line knows is an error.
 * - A spoken answer has to fit into the time that the question gives, and the points have to match what is on the page.
 * - `hand` holds answers worked out on paper from the question alone, at least one for every drill and level.
 */
import { describe, expect, it } from 'vitest';
import type { Exercise } from '~/core/exercise';
import { gaveUp } from '~/drills/fit/_kit';
import { drills as ask } from '~/drills/fit/ask';
import { drills as behav } from '~/drills/fit/behav';
import { drills as curve } from '~/drills/fit/curve';
import { drills as deals } from '~/drills/fit/deals';
import { drills as markets } from '~/drills/fit/markets';
import { drills as story } from '~/drills/fit/story';
import { drills as why } from '~/drills/fit/why';
import { asked, drillBook, fact, numbers, page, pick, right } from '../helpers/drillbook';

const all = [...story, ...why, ...behav, ...deals, ...ask, ...markets, ...curve];
const { cases, same, chosen, sorted, matched, ordered, hand, everyDrill } = drillBook('fit', all, gaveUp);

/** What a text block above the question says, one entry for each note. */
const noted = (t: Exercise): string[] => (t.show ?? []).flatMap((b) => (b.type === 'text' ? b.text.split('\n').map((x) => x.replace(/^- /, '')) : []));
const words = (s: string): number => s.split(/\s+/).filter(Boolean).length;
/** Seconds at two and a half words each. */
const runs = (s: string): number => words(s) / 2.5;
const pointsOf = (t: Exercise): string => (t.kind === 'recall' ? t.points.map((p) => p.text).join(' | ') : '');

// ------------------------------------------------------------------------------------------------ fit.story

const OWN = [/uncle’s body shop/, /cash at a tire shop/, /what a gas field is worth/, /grain truck/, /sold their restaurant/, /41 tax returns/, /took me three tries/, /list of every deal/, /repair bikes/, /called 19 people/, /schedule for 22 students/, /sold my lawn business/, /translated for my mother/, /four roommates paid for food/];
const ANYBODY = [/hard worker/, /passionate/, /good with numbers/, /love working in a team/, /learn and grow/, /followed the markets/, /smart, driven people/, /very detail-oriented/, /strong foundation/, /travel and spend time/, /people person/, /as long as I can remember/, /under pressure/, /makes me a great fit/];
const ON_THE_PAGE = [/^My GPA/, /secretary of the finance club/, /dean’s list/, /from June to August/, /two accounting classes/, /treasurer of my dorm/, /three years of volunteering/];
const STRAY = /tennis team|speak Spanish|dean’s list|marketing club|brother is a lawyer|half marathons|photography|another state/;

describe('fit.story', () => {
  it('who could say it', () => {
    sorted('story/anybody', 1, { own: OWN, any: ANYBODY });
    sorted('story/anybody', 2, { own: OWN, any: ANYBODY, page: ON_THE_PAGE });
  });
  it('how long it runs', () => {
    same('story/clock', 1, (t) => { const [count, limit] = pick(t.prompt, /It has (\d+) words, and \w+ wants to be done after (\d+) seconds/); return [count / 2.5, count - limit * 2.5]; });
    same('story/clock', 2, (t) => {
      const parts = (t.show ?? []).flatMap((b) => (b.type === 'facts' ? b.items.map((i) => numbers(String(i.value))[0]) : [])), total = parts.reduce((a, b) => a + b, 0), [limit] = pick(t.prompt, /done after (\d+) seconds/);
      expect(parts).toHaveLength(4);
      expect((total - parts[3]) / 2.5).toBeGreaterThan(limit); // the answer says that they never get to hear the last part
      return [total / 2.5, (total - parts[3]) / 2.5, limit * 2.5 - parts[1] - parts[2] - parts[3]];
    });
  });
  it('the line that leads nowhere', () => {
    chosen('story/cut', 2, (t) => { const m = t.kind === 'choice' ? t.options.filter((o) => STRAY.test(o.text)) : []; expect(m).toHaveLength(1); expect(t.prompt).toContain(m[0].text); return m[0].text; });
  });
  it('the order of a story', () => {
    ordered('story/order', 1, [
      /parents(’| run a) feed store/, /could not pay for hay/, /took accounting a year early/, /opens that sheet/, /that store buys from/,
      /at a marina/, /buyers walked the docks/, /yearly reports of two listed/, /read my two pages/, /next time an owner sells/,
      /driving for a pharmacy|deliver prescriptions/, /two small pharmacies/, /what her suppliers charged/, /\$900 a month/, /do that with whole companies/,
      /family grows peaches/, /a frost took half/, /through our loan agreement/, /two pages that the bank/, /agreements like that one/,
      /college radio station/, /\$14,000 short/, /rent for a tower/, /still on the air/, /finding things like that/,
      /lifeguard at the same pool/, /a chain bought the pool/, /sign-in sheets/, /lost a fifth/, /looked at a price that way/,
      /loaded trucks/, /what we would fix/, /returned goods sat/, /about \$60,000/, /That sale was/,
      /repair phones/, /buy my customer list/, /asked for \$1,500/, /We agreed on \$1,200/, /a conversation like that/,
      /my grandmother/, /When she got ill/, /list of the trucks/, /all four buyers/, /hard summer/,
    ]);
    ordered('story/order', 2, [
      /^I started (in|at) /, /gas plant|food truck|student café|print shop|for a roofer|fill a gap/, /signed up/,
      /rents out generators|tax help program|a job? at a lender|summer job at a lender|books of small manufacturers|office of a dairy/, /every third one|Those 38 people|most sales were|My best week|two bills a month/, /That’s why I’m here|so I’m here|So I called you/,
    ]);
  });
  it('said out loud', () => {
    for (const t of cases('story/say', 2, 80)) {
      const lines = noted(t), left = lines.filter((x) => /tennis|Spanish|Dean’s list|marketing club|lawyer|marathons|photography|Moved twice/.test(x));
      expect(lines).toHaveLength(6);
      expect(left).toHaveLength(1);
      expect(pointsOf(t)).toContain(`Leaves out “${left[0]}”`);
      expect(t.solution.answer).not.toMatch(/tennis|Spanish|dean’s|marketing|lawyer|marathon|photography/);
      // Every other note is in one of the points or in the worked answer, word for word
      for (const x of lines.filter((l) => l !== left[0] && !/^(Second|Third) year/.test(l))) expect(pointsOf(t) + JSON.stringify(t.solution.steps)).toContain(x);
    }
  });

  hand('story/anybody', 1, 0, ['Cora and five other', 'uncle’s body shop'], ['own', 'own', 'any', 'any', 'any', 'own']);
  hand('story/anybody', 2, 0, ['Ben and six other', 'My GPA is 3.6'], ['own', 'page', 'any', 'any', 'any', 'page', 'own']);
  hand('story/clock', 1, 0, ['“Why this firm?”', '160 words', 'after 40 seconds'], [64, 60]);
  hand('story/clock', 2, 0, ['135 words', '55 words', '70 words', '40 words'], [120, 104, 60]);
  hand('story/cut', 2, 0, ['boats at a marina', 'secretary of the marketing club'], ['I’m the secretary of the marketing club']);
  hand('story/order', 1, 0, ['Leo’s answer'], ['I’m in my third year of accounting', 'Two summers ago', 'I wanted to know what they', 'I’d like to be there the next time']);
  hand('story/order', 2, 0, ['Zoe’s answer'], ['I started in nursing', 'In my first summer I wrote the bills', 'Nothing before that', 'With a few finance classes', 'Some of the shops', 'I’d like to do that kind of work']);
  hand('story/say', 2, 0, ['Maya’s notes', 'about 45 seconds'], ['“Repairs phones in a dorm room.”', '“A shop offered to buy the customer list.”', 'asked for $1,500', 'Ties the parts together', 'Ends on why', '“A class in photography”']);
});

// ------------------------------------------------------------------------------------------------ fit.why

const ONLY = [/^You sold \d+ companies in three years/, /people in one office/, /called a client in her second month/, /pump repair company/, /Two of your partners ran/, /told an owner last year to wait/, /within an hour of the town/, /came to our class/, /close to the refineries/];
const PRAISE = [/excellent reputation/, /like your culture/, /very interesting deals/, /best people in the business/, /so friendly/, /put your clients first/, /leader in your field/, /where I can grow/, /gets more responsibility/, /Your website/, /only heard good things/];
const BANK = [/a deal ends/, /what a company is worth/, /pages that a buyer reads/, /nearly sell for too little/, /one sale for months/, /two prices to one/];
const JOB = [/learn a lot in a short time/, /smart, driven people/, /work well under pressure/, /looking for a challenge/, /solving problems/, /learned in class/, /working with numbers/, /good prospects/];
/** Three kinds of sentence in an answer to “Why us?”, and the empty words that stand in for one of them. */
const FACT = /nine companies that repair equipment\.|fourteen deals in three years|within 200 miles|Four of the last six|fewer than 100 employees/, HEARD = /^(One of your analysts|Your associate) told me|^At the career fair|^When I called in October/, ME = /^My family sold|^I’ve kept the books|^I grew up twenty minutes|^I spent a summer/;
const HOLLOW: [RegExp, string][] = [[/excellent reputation|leading firms|very interesting work/, 'Something about its deals'], [/has been great|only good things|seems really close/, 'Something that a person there'], [/be an honor|a great fit|everything I have/, 'What it has to do with them']];
const machine = (name: string): boolean => /^(Repairs|Services|Fixes|Inspects) /.test(name);

describe('fit.why', () => {
  it('whose sentence it is', () => {
    sorted('why/swap', 1, { only: ONLY, any: PRAISE });
    sorted('why/swap', 2, { only: ONLY, bank: BANK, job: JOB });
    for (const level of [1, 2] as const) for (const t of cases('why/swap', level)) if (t.kind === 'sort') for (const c of t.cards) { const m = /You are (\d+) people/.exec(c.text); if (m) expect(t.prompt).toContain(`with ${m[1]} people`); }
  });
  it('what a list of deals says', () => {
    const rowsOf = (t: Exercise): string[][] => (t.show ?? []).flatMap((b) => (b.type === 'table' ? b.rows.map((x) => x.map(String)) : []));
    same('why/list', 1, (t) => { const rows = rowsOf(t), n = rows.filter((x) => machine(x[0])).length; return [n, n / rows.length, rows.filter((x) => x[2] === 'Seller').length]; });
    same('why/list', 2, (t) => { const rows = rowsOf(t), prices = rows.map((x) => numbers(x[1])[0]).sort((a, b) => a - b); expect(prices).toHaveLength(9); const avg = prices.reduce((a, b) => a + b, 0) / 9; expect(pick(JSON.stringify(t.solution.steps), /One deal of (\S+) pulls the average up\. Only (\d) of the 9 (?:is|are) as large/)).toEqual([prices[8], prices.filter((x) => x >= avg).length]); return [avg, prices[4], rows.filter((x) => machine(x[0])).length]; });
  });
  it('the worry behind a question', () => matched('why/worry', 2, [
    [/Why this city|spent any time here/, 'You will move away as soon as you are trained'], [/heard about the hours|far too much to do/, 'You will be worn out by spring'], [/in five years|do after this/, 'This is only a stop on the way to something else'],
    [/one of the big banks|the famous names/, 'We are your second choice'], [/Why us\?|know about us/, 'Forty other firms got the same answer this week'], [/Why not consulting|want to trade/, 'You can’t say how this job differs from the one next door'],
    [/the money\?|half as much/, 'You are only here for the pay, and you won’t say so'], [/foot on a rig|oil falls by half/, 'You like this industry only while prices are high'], [/else are you interviewing|with the others/, 'Your list makes no sense, or nobody else wants you'],
    [/Why investment banking|analyst does all day/, 'You will find out in the third month what the work is'],
  ]));
  it('the part that an answer still lacks', () => {
    const said = (t: Exercise): string[] => { const m = / says: “([^”]+)”/.exec(t.prompt); return (m?.[1] ?? '').split(/(?<=\.) /); };
    chosen('why/needs', 1, (t) => { const xs = said(t), has = [FACT, HEARD, ME].map((re) => xs.filter((x) => re.test(x)).length); expect(has.reduce((a, b) => a + b, 0)).toBe(xs.length); return !has[0] ? 'Something about its deals that is true of few others' : !has[1] ? 'Something that a person there told them' : !has[2] ? 'What it has to do with them' : 'Nothing. All three are there'; });
    chosen('why/needs', 2, (t) => { const xs = said(t), hollow = HOLLOW.filter(([re]) => xs.some((x) => re.test(x))); expect(xs).toHaveLength(3); expect(hollow).toHaveLength(1); expect(xs.filter((x) => FACT.test(x) || HEARD.test(x) || ME.test(x))).toHaveLength(2); return right(t).find((x) => x.startsWith(hollow[0][1])) ?? hollow[0][1]; });
  });
  it('said out loud', () => {
    for (const t of cases('why/say', 2, 60)) {
      const lines = noted(t), web = lines.filter((x) => x.startsWith('From the website')), rest = lines.filter((x) => !x.startsWith('From the website')).map((x) => x.replace(/^You: /, ''));
      expect([lines.length, web.length]).toEqual([4, 1]);
      expect(pointsOf(t)).toContain(web[0].replace('From the website: ', ''));
      expect(t.solution.answer).not.toMatch(/client-first|Excellence|Trusted by|greatest strength/);
      expect(rest.filter((x) => pointsOf(t).toLowerCase().includes(x.toLowerCase()))).toHaveLength(2);
    }
  });

  hand('why/swap', 1, 0, ['Priya is about to visit one with 11 people'], ['any', 'any', 'any', 'only', 'only', 'only']);
  hand('why/swap', 2, 0, ['Leo is about to visit a bank with 11 people'], ['job', 'job', 'only', 'bank', 'bank', 'job', 'only']);
  hand('why/list', 1, 0, ['Uma is getting ready', 'last 8 deals', 'Grows lettuce indoors $70m Seller'], [4, 0.5, 6]);
  hand('why/list', 2, 0, ['Kira has looked up the last 9 deals', 'Services elevators $330m'], [75, 45, 6]);
  hand('why/worry', 2, 0, ['Ines writes down five questions'], ['only a stop on the way', 'only while prices are high', 'only here for the pay', 'worn out by spring', 'makes no sense, or nobody else']);
  hand('why/needs', 1, 0, ['Jonah says', 'Four of the last six'], ['Something that a person there told them']);
  hand('why/needs', 2, 0, ['Uma says', 'has been great'], ['Something that a person there told them']);
  hand('why/say', 2, 0, ['Victor’s notes', 'about 35 seconds'], ['“Sold nine companies in three years that repair equipment.”', '“A summer at a dealer that buys from companies like these.”', 'somebody from the firm told them', '“Excellence, integrity, teamwork”', 'Begins with the reason']);
});

// ------------------------------------------------------------------------------------------------ fit.behav

/** One pattern for each of the twelve stories, part by part, and the empty words that stand in for a part. */
const TOLD: [name: string, there: RegExp, hollow: RegExp][] = [
  ['What was going on', /for a charity run|at a food pantry|hospital fundraiser|at a bike shop|tutoring hour for statistics|report due on a Monday|fell on the same Friday|After a debate that we lost|sign the lease for a house|sign him in, because|lemonade stand for a street fair|choir’s bus broke down/, /difficult situation in a group|really challenging time|didn’t go as planned/],
  ['What they did themselves', /sew a patch|with a watch|rubber stamps|marked every repair|called the eleven|offered a trade|came to 31 hours|kept my pen down|On page nine|wrote back that I wouldn’t|run a cable|stood on a bench/, /pulled together|stayed calm|didn’t give up/],
  ['How it ended', /patches cost us|down to 20 minutes|140 pledges|Sundays for repairs only|fourteen of them|a B plus|it earned one|won four of six|all \$2,400 back|make up two of the days|sold 310 cups|during the second song/, /it all worked out|a great success|happy with how it went/],
  ['What they do differently now', /Since then two people|Now I find out where|I still call every number|Now I look at the receipts|Now I ask people when|Now I ask on the second|Now I add up the hours|I still put the pen|Now I read the last pages|Now when I say no|Now I ask on the first|When something breaks/, /taught me a lot about|how important it is to work hard|grow as a person/],
];
const DOES = [/called printers until/, /with a watch/, /after class, just the two of us/, /first 90 cards/, /three weeks of receipts/, /eleven people who had stopped/, /within the hour/, /ten days early/, /80 feet of cable/, /list on the wall/];
const NOBODY = [/solution was found/, /was decided that/, /team really came together/, /good communication/, /very committed/, /Mistakes were made/, /numbers were checked/, /process was improved/, /took a lot of effort/, /handled professionally/];
const WE = [/^We (raised|moved|finished|called|decided|sold|asked) /], TITLE = [/responsible for a team/, /vice president/, /head of logistics/, /one of two captains/, /main contact/, /in charge of the budget/, /project manager/];
/** The question, how the stronger answer can be known, and the reason that belongs to it. */
const STRONGER: [asks: RegExp, strong: RegExp, reason: RegExp][] = [
  [/a mistake you made/, /told the organizer within the hour/, /Somebody was told/], [/time you failed/, /because that suited me/, /says plainly what \w+ did wrong/], [/doing their share/, /asked him about it after class/, /first step was to talk/],
  [/good with details/, /a pizza place answered/, /one thing that was found/], [/hard to hear/, /watched the recording/, /went to check/], [/under pressure/, /added up the hours/, /what had to move/],
  [/proud of/, /called the bank herself/, /that the resume can’t/], [/learn something fast/, /line by line/, /how \w+ goes about it/], [/disagreed with your boss/, /asked her for ten minutes/, /left the decision with her/], [/two things at once/, /with a list\./, /the others knew it early/],
  [/changed someone’s mind/, /asked for his receipts/, /could check/], [/thought was wrong/, /could have my notes/, /what was asked, and what/], [/led something/, /who rides with whom/, /and others join in/],
];
const BLAME = /rude on the phone|should have seen it|always careless|bad with numbers|were lazy|out until four|known to be unfair|the easier side|never read anything|His name, and|did nothing all week|lost her temper/;

describe('fit.behav', () => {
  const quoted = (t: Exercise): string => / says: “(.*)” (?:A story like this|All four parts)/.exec(t.prompt)?.[1] ?? '';
  it('the part that is missing, or there in name only', () => {
    chosen('behav/missing', 1, (t) => { const gone = TOLD.filter(([, there]) => !there.test(quoted(t))); expect(gone, t.prompt).toHaveLength(1); return gone[0][0]; }, 80);
    chosen('behav/missing', 2, (t) => {
      const empty = TOLD.filter(([, , hollow]) => hollow.test(quoted(t)));
      expect(empty, t.prompt).toHaveLength(1);
      expect(TOLD.filter(([name, there]) => there.test(quoted(t)) === (name === empty[0][0]))).toEqual([]);
      return empty[0][0];
    }, 80);
  });
  it('who did it', () => {
    sorted('behav/whose', 1, { own: DOES, open: NOBODY });
    sorted('behav/whose', 2, { own: DOES, we: WE, title: TITLE });
  });
  it('the stronger of two answers, and the reason', () => {
    chosen('behav/better', 2, (t) => {
      const m = /^“(.+?)” (\w+) says: “(.*)” (\w+) says: “(.*)” Whose start/.exec(t.prompt), key = STRONGER.filter(([asks]) => asks.test(m?.[1] ?? ''));
      expect(key, t.prompt).toHaveLength(1);
      const strong = [[m?.[2], m?.[3]], [m?.[4], m?.[5]]].filter(([, said]) => key[0][1].test(said ?? ''));
      expect(strong).toHaveLength(1);
      const fits = t.kind === 'choice' ? t.options.filter((o) => o.text.startsWith(`${strong[0][0]}’s. `) && key[0][2].test(o.text)) : [];
      expect(fits, t.prompt).toHaveLength(1);
      return fits[0].text;
    }, 80);
  });
  it('words for each part', () => {
    same('behav/weight', 1, (t) => { const [secs] = pick(t.prompt, /talk for (\d+) seconds/), [start, end] = pick(t.prompt, /has written (\d+) words about what was going on and (\d+) about/), total = secs * 2.5; return [total, total / 2, total / 2 - start - end]; });
    same('behav/weight', 2, (t) => {
      const [start, did, end, now] = [/going on/, /did$/, /ended/, /different now/].map((re) => fact(t, re)), total = start + did + end + now;
      // The cut is found by trying: how many words have to go until what they did is half of the rest?
      let cut = 0; while (did / (total - cut) < 0.5) cut++;
      expect(start - cut).toBeGreaterThanOrEqual(20);
      return [total / 2.5, did / total, cut];
    });
  });
  it('said out loud', () => {
    for (const t of cases('behav/say', 2, 80)) {
      const lines = noted(t), left = lines.filter((x) => BLAME.test(x));
      expect(lines).toHaveLength(5);
      expect(left).toHaveLength(1);
      expect(pointsOf(t)).toContain(`Leaves out “${left[0]}”`);
      expect(t.solution.answer).not.toMatch(BLAME);
      for (const x of lines.filter((l) => l !== left[0])) { expect(pointsOf(t)).toContain(x); for (const n of x.match(/\$?\d(?:[\d,]*\d)?/g) ?? []) expect(t.solution.answer, x).toContain(n); }
      // About half of the answer is what they did themselves
      const four = TOLD.map(([, there]) => there.test(t.solution.answer));
      expect(four).toEqual([true, true, true, true]);
    }
  });

  hand('behav/missing', 1, 0, ['Ben says: “I asked him about it after class'], ['What was going on']);
  hand('behav/missing', 2, 0, ['Kira says', 'It took a lot of hard work, but we didn’t give up.'], ['What they did themselves']);
  hand('behav/whose', 1, 0, ['Victor has written down six', 'with 4 people'], ['own', 'open', 'open', 'own', 'own', 'open']);
  hand('behav/whose', 2, 0, ['Victor tells the story', 'with 9 people'], ['own', 'we', 'we', 'own', 'title', 'title', 'we']);
  hand('behav/better', 2, 0, ['disagreed with your boss', 'Noor says: “My manager wanted to drop the early shift, and everybody knew', 'Yusuf says: “My manager wanted to drop the early shift. I asked her for ten minutes'], ['Yusuf’s. Yusuf brought something to look at, and left the decision with her']);
  hand('behav/weight', 1, 0, ['Jonah wants to talk for 76 seconds', '45 words', '30 about how it ended'], [190, 95, 20]);
  hand('behav/weight', 2, 0, ['Yusuf has written an answer', '110 words', '70 words', '15 words'], [84, 0.3333, 70]);
  hand('behav/say', 2, 0, ['Grace’s notes', 'about 60 seconds'], ['“Report due on Monday', '“Asked him alone, then traded', '“Handed in on Sunday night, B plus.”', '“Now: ask on the second day.”', '“He had been out until four the night before”']);
});

// ------------------------------------------------------------------------------------------------ fit.deals

/** Whether a sentence about a deal can be true, from the numbers in it alone. One line for each kind of sentence. */
const CAN_BE: [RegExp, (n: number[]) => boolean][] = [
  [/sales of (\S+) and EBITDA of (\S+)$/, ([s, e]) => e < s],
  [/are paying (\S+): (\S+) in cash and (\S+) in stock$/, ([p, c, k]) => p === c + k],
  [/paid (\S+) for (\S+) of EBITDA, so (\d+) times$/, ([p, e, m]) => Math.abs(p / e - m) < 0.01],
  [/paid (\S+) times sales and (\S+) times EBITDA$/, ([s, m]) => m > s],
  [/owed (\S+), borrows the whole price of (\S+) on top, and will owe (\S+)$/, ([d, p, x]) => x === d + p],
  [/customers are (\S+), (\S+) and (\S+) of sales$/, (xs) => xs.reduce((a, b) => a + b, 0) <= 1],
  [/fell by (\S+) last year$/, ([f]) => f <= 1],
  [/issuing (\d+) million new shares at (\S+), so (\S+) of stock$/, ([c, p, v]) => Math.abs(c * p - v) < 0.01],
];
const said = (text: string): string => /“(.*)”/.exec(text)?.[1] ?? text;

describe('fit.deals', () => {
  const four = (t: Exercise): number[] => [/^Price/, /^Sales/, /^EBITDA/, /^Savings/].map((re) => fact(t, re));
  it('what they paid for', () => {
    same('deals/multiple', 1, (t) => { const [p, s, e, v] = four(t); return [p / e, p / (e + v), p / s]; });
    // The savings needed, another way: with them the price is the usual multiple again
    same('deals/multiple', 2, (t) => { const [p, k] = pick(t.prompt, /is paying (\S+) for .* trade at about (\d+) times/), e = fact(t, /^EBITDA/); return [k * e, p - k * e, p / k - e]; });
    same('deals/multiple', 3, (t) => { const [worth, up, target, down] = pick(t.prompt, /was worth (\S+) on the stock market\. It offered (\S+) more .* was worth (\S+), and its own shares fell (\S+) that/); return [worth * down, target * up, (worth * down) / (target * up)]; });
  });
  it('and what that says', () => {
    for (const t of cases('deals/multiple', 2)) { const need = asked(t)[2], expected = fact(t, /^Savings/), told = JSON.stringify(t.solution); expect(told).toContain(expected > need ? 'more than they need' : 'the price is too high'); expect(String(t.solution.say).startsWith(expected > need ? 'Not if' : 'I think so')).toBe(true); }
    for (const t of cases('deals/multiple', 3)) { const part = asked(t)[2]; expect(JSON.stringify(t.solution.steps)).toContain(part < 0.9 ? 'less than the premium' : part <= 1.1 ? 'about the whole premium' : 'more than the premium'); }
  });
  it('five sentences in order, with numbers that fit each other', () => {
    ordered('deals/order', 1, [/ is buying .* in cash\.$/, /^That’s \d+ times EBITDA/, /^Most of those savings/, /^I think it’s worth that/, /^I’d change my mind/]);
    for (const t of cases('deals/order', 1)) if (t.kind === 'order') {
      const [price] = pick(t.items[0], /for \$(\d+) million/), [m, v] = pick(t.items[1], /^That’s (\d+) times .* save \$(\d+) million/), [less] = pick(t.items[2], /more like ([\d.]+) times/);
      expect(price / (price / m + v)).toBeCloseTo(less, 6);
      expect(t.prompt).toContain(`$${price}m`);
    }
  });
  it('the number that cannot be right', () => {
    chosen('deals/off', 2, (t) => {
      const bad = t.kind === 'choice' ? t.options.filter((o) => { const text = said(o.text), key = CAN_BE.filter(([re]) => re.test(text)); expect(key, text).toHaveLength(1); return !key[0][1](pick(text.replace(/,(?= )|:(?= )/g, ''), new RegExp(key[0][0].source.replace(/,(?= )|:(?= )/g, '')))); }) : [];
      expect(bad, t.prompt).toHaveLength(1);
      return bad[0].text;
    }, 80);
    chosen('deals/off', 3, (t) => {
      const [p, s, e, v] = four(t), fits: [RegExp, number][] = [[/are paying (\S+) times EBITDA/, p / e], [/price is (\S+) times sales/, p / s], [/keeps (\S+) of its sales/, e / s], [/savings it would be (\S+) times/, p / (e + v)]];
      const bad = t.kind === 'choice' ? t.options.filter((o) => { const key = fits.filter(([re]) => re.test(o.text)); expect(key).toHaveLength(1); return Math.abs(pick(o.text, key[0][0])[0] - key[0][1]) > 0.006 * key[0][1]; }) : [];
      expect(bad, t.prompt).toHaveLength(1);
      return bad[0].text;
    }, 80);
  });
  it('what is known, worked out or guessed', () => {
    sorted('deals/known', 2, {
      said: [/^They are paying/, /^Sales were/, /^They expect to save/, /^It should close/, /^The founder stays/, /people work there$/], worked: [/^The price is .* times sales$/, /^The savings are/, /^It takes \d+ years/, /for each person$/],
      guess: [/^They paid about/, /is left as EBITDA$/, /wanted to retire/, /Nobody else/, /customers will stay/, /really want is the people/, /had it for less/],
    });
    for (const t of cases('deals/known', 2)) if (t.kind === 'sort') {
      const p = fact(t, /^Price/), s = fact(t, /^Sales/), v = fact(t, /^Savings/), n = fact(t, /^Employees/), told = page(t);
      const sums: [RegExp, number][] = [[/^They are paying (\$\S+)$/, p], [/^Sales were (\S+)/, s], [/^They expect to save (\S+)/, v], [/^(\d+) people work/, n], [/^The price is (\S+) times sales/, p / s], [/^The savings are (\S+) of/, v / s], [/^It takes (\d+) years/, p / v], [/^That is (\S+) of sales for each/, (s * 1e6) / n]];
      for (const c of t.cards) for (const [re, want] of sums) if (re.test(c.text)) expect(Math.abs(pick(c.text, re)[0] - want), c.text).toBeLessThan(0.006 * want);
      expect(told).not.toMatch(/\| EBITDA/);
    }
  });
  it('said out loud', () => {
    let asides = 0;
    for (const t of cases('deals/say', 2, 60)) {
      const lines = noted(t), [e] = pick(lines[1], /EBITDA of (\S+)$/), [p] = pick(lines[2], /^Price: (\S+),/), [v] = pick(lines[3], /^Savings: (\S+) a year/), empty = /“.*”/.exec(lines[6])?.[0] ?? '-';
      expect(lines).toHaveLength(7);
      expect(lines.join(' ')).not.toContain(`${p / e} times`);
      expect(pointsOf(t)).toContain(`is ${p / e} times EBITDA`);
      expect(pointsOf(t)).toContain(empty);
      expect(t.solution.answer).toContain(`That’s ${p / e} times EBITDA.`);
      expect(t.solution.answer).toContain(`it’s more like ${Math.round((p / (e + v)) * 10) / 10} times.`);
      expect(t.solution.answer).not.toContain(empty.slice(1, -1));
      expect(t.solution.answer).toMatch(/I think .* because /);
      const told = (re: RegExp): string => (t.kind === 'recall' ? t.follow ?? [] : []).find((f) => re.test(f.ask))?.answer ?? '', how = told(/^How do you get to/), over = told(/Did they overpay\?$/);
      if (how) { const [price, was, save, then, times] = pick(how, /The price is (\S+) million\. It made (\S+) million .* with (\S+) million of savings that would be (\S+) million\. .* about (\S+)\. It leaves/); expect([price, was, save, then]).toEqual([p, e, v, e + v]); expect(Math.abs(p / (e + v) - times)).toBeLessThan(0.0501); }
      if (over) {
        const [worth, extra, times, need, hope] = pick(over, /worth (\S+) million, so they pay (\S+) million extra\. At (\d+) times, they need (\S+) million of savings a year to come out even\. They expect (\S+) million\./);
        expect([worth, extra, hope]).toEqual([times * e, p - times * e, v]);
        expect((e + need) * times).toBeCloseTo(p, 6);
        expect(over.includes('So it works')).toBe(v > need);
        asides++;
      }
    }
    expect(asides).toBeGreaterThan(5);
  });

  hand('deals/multiple', 1, 0, ['Dev wants to talk', 'Price $297m', 'Sales last year $270m', 'EBITDA last year $27m', '$3m a year'], [11, 9.9, 1.1]);
  hand('deals/multiple', 2, 0, ['paying $252m', 'about 10 times EBITDA', 'EBITDA last year $21m'], [210, 42, 4.2]);
  hand('deals/multiple', 3, 0, ['worth $1,800m', '30% more', 'worth $800m', 'fell 6%'], [108, 240, 0.45]);
  hand('deals/order', 1, 0, ['Ben has five sentences', '$120m'], ['A company that rents out forklifts is buying', 'That’s 12 times EBITDA', 'Most of those savings', 'I think it’s worth that', 'I’d change my mind']);
  hand('deals/off', 2, 0, ['Quinn, Ines, Zoe and Wendy'], ['Zoe: “They paid $4.4bn for $40m of EBITDA, so 11 times”']);
  hand('deals/off', 3, 0, ['Victor says four things', 'Price $120m', 'Sales last year $75m', 'EBITDA last year $12m', '$4m a year'], ['They are paying 7.5 times EBITDA']);
  hand('deals/known', 2, 0, ['Ana has read the press release', 'Price $312m in cash', 'Employees 600'], ['guess', 'said', 'said', 'guess', 'guess', 'worked', 'worked']);
  hand('deals/say', 2, 0, ['Grace’s notes about one for $204m'], ['a trucking company, and a smaller one with refrigerated trucks', '$204m is 12 times EBITDA', 'food has to be shipped in bad years too', '“I think”', 'the drivers going to a competitor', '“a transformational deal for both teams”']);
});

// ------------------------------------------------------------------------------------------------ fit.ask

const BETTER: [RegExp, string][] = [
  [/culture/, 'What happened the last time somebody made a mistake?'], [/^Do you like working/, 'What made you stay after your second year?'], [/typical day/, 'What did you do yesterday, from when you got in?'], [/How are the hours/, 'When did you last cancel a plan because of work?'],
  [/good training/, 'Who showed you how to build your first model?'], [/chances of an offer/, 'How many of last summer’s interns did you ask back?'], [/any advice/, 'What should I be better at before June?'], [/a good analyst/, 'What did the last new person do to earn your trust?'],
  [/get real work/, 'What did last summer’s intern make that a client saw?'], [/trends/, 'What worried the last owner you met?'], [/biggest challenge/, 'What was the hardest week of your last deal?'], [/find your clients/, 'How did you meet the last owner who hired you?'],
];
/** What each person in the drill says, and the two ways to go on that follow from it. */
const NEXT: [RegExp, RegExp][] = [
  [/lost a deal in March/, /something was wrong|do earlier now/], [/first three months here were rough/, /in the fourth|helped you through/], [/accountant for six years/, /still use from|when you switched/], [/one family for 70 years/, /to let go of|nothing to do with price/],
  [/do well here ask early/, /have asked earlier|ask first/], [/check every page twice/, /What happened|miss back then/], [/told a client no/, /for a yes|wants to hire you/], [/eleven years\. I only/, /in the third|you would stay/], [/hear about multiples/, /don’t know that yet|How early/],
];

describe('fit.ask', () => {
  it('a thin question and a better one', () => { matched('ask/thin', 1, BETTER); matched('ask/thin', 2, BETTER); });
  it('two questions that are too close never stand side by side', () => {
    const close = [[/culture/, /^Do you like/], [/typical day/, /How are the hours/], [/any advice/, /a good analyst/]];
    for (const level of [1, 2] as const) for (const t of cases('ask/thin', level, 80)) if (t.kind === 'match') { const left = [...t.pairs.map((p) => p.left), ...(t.extra ?? []).map((x) => BETTER.find(([, b]) => b === x)?.[0].source ?? '-')]; for (const [a, b] of close) expect(left.some((x) => a.test(x) || x === a.source) && left.some((x) => b.test(x) || x === b.source), left.join(' | ')).toBe(false); }
  });
  it('whether to ask it, and whom', () => {
    sorted('ask/who', 1, {
      ask: [/do yesterday/, /did you ask back/, /your first model here/, /before June/, /surprised you/, /makes a mistake/, /to turn down/], look: [/your firm do/, /many offices/, /Which industries/, /the partners/, /sold any companies/, /firm founded/],
      leave: [/your bonus/, /worst to work for/, /most annoying/, /as bad as people say/, /get the job/, /numbers of a deal/, /other candidates/],
    });
    sorted('ask/who', 2, {
      analyst: [/do yesterday/, /build your first model/, /first set of pages/, /in your first week/, /each night last week/], md: [/owner who hired you/, /owners ask at/, /deal taught you/, /turn down a client/, /buyers changed/], hr: [/applied for this summer/, /hear from you/, /first and the last day/, /overtime paid/, /the next round/],
    });
  });
  it('the question that follows from what was said', () => chosen('ask/follow', 2, (t) => { const key = NEXT.filter(([said]) => said.test(t.prompt)); expect(key, t.prompt).toHaveLength(1); const fits = t.kind === 'choice' ? t.options.filter((o) => key[0][1].test(o.text)) : []; expect(fits, t.prompt).toHaveLength(1); return fits[0].text; }, 80));
  it('what two offers are worth', () => same('ask/offer', 2, (t) => {
    const rows = (t.show ?? []).flatMap((b) => (b.type === 'table' ? b.rows.map((x) => x.map(String)) : [])), of = (re: RegExp): string[] => rows.find((x) => re.test(x[0]))?.slice(1) ?? [];
    const [week] = numbers(of(/^Pay/)[0]), [rate] = numbers(of(/^Pay/)[1]), [hoursA, hoursB] = of(/^A usual week/).map((x) => numbers(x)[0]), [a, b] = of(/^Asked back/).map((x) => { const [back, all] = numbers(x); return back / all; });
    expect(of(/^Hours above/)).toEqual(['Nothing extra', '1.5 times the pay']);
    expect(t.prompt).toContain(`a week of ${hoursB} hours`);
    // Every hour above 40 counts as an hour and a half
    return [rate * (hoursB + (hoursB - 40) / 2), week / hoursA, a, b];
  }));
  it('and which of the two is better', () => {
    for (const t of cases('ask/offer', 2, 60)) {
      const [payB, , a, b] = asked(t), rows = (t.show ?? []).flatMap((x) => (x.type === 'table' ? x.rows.map((r) => r.map(String)) : [])), [weekA] = numbers(rows[0][1]), told = JSON.stringify(t.solution.steps), say = String(t.solution.say);
      expect(told).toContain(`${payB > weekA ? 'B' : 'A'} pays more for the week, and ${a > b ? 'A' : 'B'} asks more of its interns back.${payB > weekA === b > a ? ' Here both' : ' The second'}`);
      expect(say).toContain(payB > weekA ? 'B pays more for a usual week' : 'A pays more for the week');
      const [back, of, less, all] = pick(say, /asked (\d+) of (\d+) interns back, against (\d+) of (\d+)/);
      expect(back / of).toBeGreaterThan(less / all);
    }
  });
  it('said out loud', () => {
    for (const t of cases('ask/say', 1, 60)) {
      const lines = noted(t), web = lines.filter((x) => x.startsWith('From the website: ')), quote = lines.map((x) => /^Said: “(.*)”$/.exec(x)?.[1]).filter(Boolean);
      expect([lines.length, web.length, quote.length]).toEqual([4, 1, 1]);
      expect(pointsOf(t)).toContain(web[0].replace('From the website: ', ''));
      // Two questions, and one of them takes up what the person said
      expect(t.solution.answer.match(/\?/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
      const theirs = new Set((quote[0] ?? '').toLowerCase().match(/[a-z’]{5,}/g) ?? []), mine = t.solution.answer.toLowerCase().match(/[a-z’]{5,}/g) ?? [];
      expect(mine.filter((w) => theirs.has(w)).length, `${quote[0]} / ${t.solution.answer}`).toBeGreaterThanOrEqual(1);
    }
  });

  hand('ask/thin', 1, 0, ['Tess has four questions'], ['What did last summer’s intern make that a client saw?', 'What worried the last owner you met?', 'When did you last cancel a plan because of work?', 'Who showed you how to build your first model?']);
  hand('ask/thin', 2, 0, ['Cora has six questions'], ['What made you stay after your second year?', 'What worried the last owner you met?', 'Who showed you how to build your first model?', 'What should I be better at before June?', 'When did you last cancel a plan because of work?', 'How many of last summer’s interns did you ask back?']);
  hand('ask/who', 1, 0, ['Jonah has an interview at a bank with 15 people'], ['ask', 'leave', 'look', 'leave', 'ask', 'ask', 'look']);
  hand('ask/who', 2, 0, ['Felix will meet three people at a bank with 9 people'], ['md', 'hr', 'md', 'analyst', 'md', 'hr', 'analyst']);
  hand('ask/follow', 2, 0, ['We lost a deal in March'], ['“What do you do earlier now because of it?”']);
  hand('ask/offer', 2, 0, ['Leo has asked two firms', '$1,800 a week', '$38 an hour', '60 hours 56 hours', '7 of 10', '6 of 6'], [2432, 30, 0.7, 1]);
  hand('ask/say', 1, 0, ['the person who runs the summer program', 'about 25 seconds'], ['the nine interns of last summer, or reading every application', 'Asks for something that happened', 'Applications close in October', 'one or two sentences', 'Stops after two']);
});

// ------------------------------------------------------------------------------------------------ fit.markets

/** The company in the question, and the three things that nobody next door has to fear. */
const THIS_ONE: [RegExp, RegExp[]][] = [
  [/an ice cream company/, [/wet July/, /same freezer/, /^Milk/]], [/car washes with monthly passes/, [/coming twice as often/, /limits water/, /with a full tank/]], [/publisher of school books/, [/another publisher/, /handing out tablets/, /putting off new books/]],
  [/wedding halls/, [/stop at ten/, /small parties/, /rainy Saturdays/]], [/hearing aids/, [/Ordinary earphones/, /every six years/, /one battery/]], [/one toll road/, [/free road/, /freezing the toll/, /largest employer/]],
  [/Christmas trees/, [/One dry summer/, /Snowstorms/, /Plastic trees/]], [/cleans office buildings/, [/working from home/, /their own cleaners/, /wash the floors/]],
];
const FOR_ALL = [/a recession/, /Competition could/, /whole stock market/, /^Costs could/, /^Taxes on/, /management could/, /Something unexpected/, /Customers could spend/];

describe('fit.markets', () => {
  const of = (t: Exercise): number[] => [/^Share price/, /^EBITDA/, /^Net debt/, /^Shares/].map((re) => fact(t, re));
  /** One share: what the company is worth at so many times EBITDA, less what it owes. Shares are printed as "40 million". */
  const each = (times: number, ebitda: number, debt: number, shares: number): number => (times * ebitda - debt) / shares;
  it('five sentences in order, with one worth in them', () => {
    ordered('markets/order', 1, [/^I’d buy .* worth about/, /^It (makes|takes|rents|runs|prints|sells) /, /^People .*, but /, /^That makes it more like/, /^What would prove me wrong is/]);
    for (const t of cases('markets/order', 1)) if (t.kind === 'order') { const [price, worth] = pick(t.items[0], /at (\$[\d.]+), and .* about (\$[\d.]+)\.$/), [fair, now, again] = pick(t.items[3], /at their (\d+) times EBITDA, against its (\d+) today, I come to (\$[\d.]+)\.$/);
      expect(again).toBe(worth);
      expect(worth).toBeGreaterThan(price);
      expect(numbers(t.prompt)).toContain(price);
      expect(fair).toBeGreaterThan(now);
      // Two prices at two multiples say how much debt there is. It has to be a debt that such a company can have.
      const owed = ((worth / price) * now - fair) / (worth / price - 1);
      expect(owed, t.items[3]).toBeGreaterThan(0.49);
      expect(owed, t.items[3]).toBeLessThan(4.01);
    }
  });
  it('what a share is worth', () => {
    same('markets/pitch', 1, (t) => {
      const [now, fair] = pick(t.prompt, /trades at (\d+) times EBITDA and companies like it get (\d+) times/), [price, e, d, n] = of(t);
      expect(each(now, e, d, n)).toBeCloseTo(price, 6); // the multiple in the question and the price on the page are the same company
      return [fair * e - d, each(fair, e, d, n), each(fair, e, d, n) / price - 1];
    });
    same('markets/pitch', 2, (t) => {
      const [fair, fall, now] = pick(t.prompt, /gets (\d+) times EBITDA. If it goes badly, EBITDA falls by (\S+) and it stays at (\d+) times/), [price, e, d, n] = of(t), good = each(fair, e, d, n), bad = each(now, e - e * fall, d, n);
      expect(each(now, e, d, n)).toBeCloseTo(price, 6);
      const say = String(t.solution.say), [risk, make] = pick(say, /I risk (\$[\d.]+) to make (\$[\d.]+)\. /);
      expect(risk).toBeCloseTo(price - bad, 6);
      expect(make).toBeCloseTo(good - price, 6);
      expect(say).toContain(make >= 2 * risk ? 'That’s good, if' : make >= risk ? 'That’s all right, and no better' : 'I’d wait for a lower price');
      return [good, bad, (good - price) / (price - bad)];
    });
    // The chance, another way: with it, the average of the two prices is what a share costs today
    same('markets/pitch', 3, (t) => { const [price, good, bad] = pick(t.prompt, /at (\$[\d.]+)\. If it goes well, a share is worth (\$[\d.]+), and if it goes badly, (\$[\d.]+)\. /), chance = asked(t)[2]; expect(chance * good + (1 - chance) * bad).toBeCloseTo(price, 6); return [good - price, price - bad, 1 / (1 + (good - price) / (price - bad))]; });
  });
  it('whose risk it is', () => {
    sorted('markets/risk', 2, { any: FOR_ALL, own: THIS_ONE.flatMap(([, own]) => own) });
    for (const t of cases('markets/risk', 2, 80)) if (t.kind === 'sort') { const key = THIS_ONE.filter(([what]) => what.test(t.prompt)); expect(key, t.prompt).toHaveLength(1); for (const c of t.cards.filter((x) => x.bin === 'own')) expect(key[0][1].some((re) => re.test(c.text)), `${t.prompt} ${c.text}`).toBe(true); }
  });
  it('the number beside the headline', () => {
    const seen = new Set<string>();
    same('markets/beside', 2, (t) => {
      if (/^“Cheap at/.test(t.prompt)) { seen.add('once'); const [pe, price, eps, once] = pick(t.prompt, /^“Cheap at (\d+) times earnings!” The shares cost (\S+), and the company earned (\S+) for each .* that (\S+) of it came from selling/); expect(price / eps).toBeCloseTo(pe, 6); return [eps - once, price / (eps - once)]; }
      const rows = (t.show ?? []).flatMap((b) => (b.type === 'table' ? b.rows.map((x) => x.map(String)) : [])), [s0, s1] = rows[0].slice(1).map((x) => numbers(x)[0]), [up] = pick(t.prompt, /up (\S+?)!”/);
      expect(Math.abs(s1 / s0 - 1 - up)).toBeLessThan(0.0006);
      if (/^“Sales of/.test(t.prompt)) { seen.add('prices'); const [p1] = numbers(rows[1][2]), [n0] = numbers(rows[2][1]); expect(numbers(rows[1][1])[0] * n0).toBeCloseTo(s0, 6); return [s1 / p1, s1 / p1 / n0 - 1]; }
      seen.add('sites');
      const [n0, n1] = rows[1].slice(1).map(Number);
      return [(n1 - n0) / n0, s1 / n1 / (s0 / n0) - 1];
    }, 80);
    expect([...seen].sort()).toEqual(['once', 'prices', 'sites']);
  });
  it('said out loud', () => {
    for (const t of cases('markets/say', 2, 60)) {
      const lines = noted(t), [e, now] = pick(lines[1], /^EBITDA (\S+), trades at (\d+) times/), [fair] = pick(lines[2], /^Should be (\d+) times/), [d, n] = pick(lines[3], /^Net debt (\S+), (\d+) million shares/), [price] = pick(t.prompt, /costs (\$[\d.]+) a share today/), worth = each(fair, e, d, n), printed = `$${worth % 1 ? worth.toFixed(2) : worth}`;
      expect(each(now, e, d, n)).toBeCloseTo(price, 6);
      expect(lines.join(' ').match(/\$[\d.]+\w*/g)).not.toContain(printed);
      expect(pointsOf(t)).toContain(`and ${printed}.`);
      expect(t.solution.answer).toContain(`I think it’s worth about ${printed}.`);
      expect(t.solution.answer).toContain(`each share comes to ${printed}.`);
      expect(t.solution.answer.startsWith('I’d buy ')).toBe(true);
    }
  });

  hand('markets/order', 1, 0, ['Ben has a made-up one', 'at $44 a share'], ['I’d buy the portable toilet company at $44', 'It rents out portable toilets', 'People think of concerts', 'That makes it more like', 'What would prove me wrong']);
  hand('markets/pitch', 1, 0, ['trades at 10 times EBITDA', 'Share price today $31', 'EBITDA $200m', 'Net debt $450m', '50 million'], [1950, 39, 0.2581]);
  hand('markets/pitch', 2, 0, ['at $14.75', 'gets 12 times EBITDA', 'falls by 20%', 'stays at 9 times', 'EBITDA $110m', 'Net debt $400m', '40 million'], [23, 9.8, 1.6667]);
  hand('markets/pitch', 3, 0, ['at $50', 'worth $60', 'badly, $38'], [10, 12, 0.5455]);
  hand('markets/risk', 2, 0, ['Jonah has pitched an ice cream company'], ['own', 'any', 'any', 'own', 'own', 'any']);
  hand('markets/beside', 2, 0, ['Shoe stores: sales up 17%', 'Sales $200m $234m', 'Number of shoe stores 200 260'], [0.3, -0.1]);
  hand('markets/say', 2, 0, ['Ana’s notes on the label company', '$23 a share', 'about 45 seconds'], ['$23 and $29', 'prints the labels on medicine bottles', 'a new label has to be checked and approved', '11 times $150m, less $200m of debt, over 50 million shares', 'its largest customer, with 30% of sales']);
});

// ------------------------------------------------------------------------------------------------ fit.curve

const USEFUL = [/^I say yes too fast/, /^I talk too fast/, /^I ask for help too late/, /^I interrupt people/, /^I explain too much/, /^I’m shy on the phone/, /^I’m quiet in large groups/, /^I start before I’ve understood/];
const FLATTERY = [/perfectionist$/, /^I work too hard$/, /care too much about quality/, /expect too much of myself/, /^I’m too honest/, /end up doing everything/, /hard to stop working/];
const THE_JOB = [/careless mistakes/, /marks up my pages/, /miss deadlines/, /^Spreadsheets bore me/, /keeping things to myself/, /sloppy when it’s late/, /being told what to do/];
/** For each question, the sentences that one may begin with. */
const BEGIN: [RegExp, RegExp[]][] = [
  [/GPA is below/, [/^“It is\. It’s a 3\.2/, /^“You’re right\. May I show/]], [/seem nervous/, [/^“I am\. I’ve worked/, /^“A little, yes/]], [/answer was wrong/, [/^“Thank you\. Where/, /^“Then let me start again/]],
  [/competitor of ours/, [/^“I can’t tell you that/, /^“What’s on their website/]], [/last boss/, [/^“We worked at different speeds/, /^“I had to show drafts/]], [/offered you the internship/, [/^“I’d love to\. I have one more talk/, /^“I’m close to it/]],
  [/let go/, [/That was my own doing/, /At the next job I never was/]], [/ready for this job/, [/^“What would you need to see/, /^“You may be right\. What is missing/]],
];
/** For each question, the note that stays out, and what one has to hear in the answer. */
const ALOUD: [RegExp, RegExp, RegExp[]][] = [
  [/biggest weakness/, /perfectionist/, [/say yes too fast/, /two days late/, /the next morning/, /said no twice since October/]],
  [/no finance experience/, /fast learner/, [/that’s true/, /stockroom .* two years/, /built a model/, /4,000 items.* eleven/]],
  [/better grades/, /Grades don’t say much/, [/can’t tell you that I’m better/, /four in the morning/, /every deal on your website/, /three semesters.* never late/i, /number is on the page/]],
  [/hire from your school/, /underrated/, [/known that from the start/, /26 people/, /a semester early/, /nine of them answered/, /one page/]],
  [/C in calculus/, /hard to understand/, [/I earned it/, /wasn’t graded/, /every problem set/, /two friends on Mondays/, /B plus/]],
  [/last summer/, /personal growth/, [/^Nothing that belongs/, /six places in April/, /Once a month I read the yearly report/, /done three, and the last one is in this folder/]],
  [/turned you down/, /bad day/, [/you were right/, /couldn’t explain it/, /second accounting class/, /every Friday/]],
  [/rowing team/, /favorites/, [/did quit/, /at five, and my job ended at one/, /add up the hours/, /three years ago.* since the spring/]],
];

describe('fit.curve', () => {
  it('a weakness you can use', () => {
    sorted('curve/weakness', 1, { use: USEFUL, praise: FLATTERY });
    sorted('curve/weakness', 2, { use: USEFUL, praise: FLATTERY, job: THE_JOB });
  });
  it('the order of a calm answer', () => {
    ordered('curve/calm', 1, [
      /^I did, and I earned it/, /^I stopped going/, /^The next fall I took/, /^That time I got a B plus/, /see whether it stuck/,
      /^It is, and most of that/, /^I worked 30 hours/, /^So in my second year/, /^With the shorter weeks/, /^You’ll find all of them/,
      /^I quit, and I would/, /^The work wasn’t what/, /^So before I took the next job/, /^I stayed at that one/, /^They’ll tell you/,
      /^Yes, twice/, /^I had picked the first two/, /^Before the third one/, /^That was two years ago/, /^If you ask me about cost/,
      /^You did, and you were right/, /^You asked me what a balance sheet/, /^So I took two accounting/, /^Both of them balance/, /^I have that one with me/,
      /^No, I didn’t, and I told them/, /^I had planned four weeks/, /^Now I write a date/, /^The last two projects/, /^One of the lists/,
      /^It did\. I saw it/, /^I had changed an old letter/, /^Since then I start each one/, /^She has read twelve/, /^I’ve brought the one/,
      /^I did, by 40 votes/, /^I had only talked/, /^The next year I went to see/, /^That time I won/, /^Every member can look/,
      /^It did, and it was my idea/, /^I had put half/, /^After that, no idea got/, /^So when one of them fell/, /^I wrote a page on each/,
      /^I know\. I’ve heard it/, /^I was always the youngest/, /^Last year I started to read out/, /^By the second month/, /^If I get too quiet/,
      /^Yes, one year longer/, /^My father got ill/, /^When he was back/, /^I did that twice in a row/, /^He still calls me/,
      /^I did\. I had 41 points/, /^I had learned the rules/, /^After that I wrote down/, /^On the final I had 88/, /^Pick any rule/,
      /^Almost\. I worked at their/, /^They needed somebody/, /^So last summer I took a job/, /^That place asked me back/, /^My manager has offered/,
      /^We did, and by a lot/, /^We had 40 slides/, /^The next time we wrote/, /^With those eight/, /^I have them with me/,
      /^That’s true\. I’ve never had/, /^At the warehouse the leads/, /^So I took the night shift/, /^It ran that way/, /^Two people from that shift/,
      /^No, I study biology/, /^I chose it at eighteen/, /^Last year I noticed/, /^I got an A minus in the last/, /^Ask me something from it/,
    ]);
  });
  it('the first sentence', () => {
    chosen('curve/first', 2, (t) => {
      const key = BEGIN.filter(([asks]) => asks.test(t.prompt)), good = t.kind === 'choice' ? t.options.filter((o) => key[0][1].some((re) => re.test(o.text))) : [];
      expect(key, t.prompt).toHaveLength(1);
      expect(good, t.prompt).toHaveLength(1);
      return good[0].text;
    }, 80);
  });
  it('what the GPA is, and what it can still become', () => {
    const POINTS: Record<string, number> = { A: 4, 'A minus': 3.7, 'B plus': 3.3, B: 3, 'B minus': 2.7, C: 2 };
    same('curve/gpa', 2, (t) => {
      const rows = (t.show ?? []).flatMap((b) => (b.type === 'table' ? b.rows.map((x) => x.map(String)) : [])).map(([name, credits, grade]) => ({ name, credits: Number(credits), letter: grade.replace(/ \(.*/, ''), printed: grade.replace(/.*\(|\)/g, '') }));
      const [old, before] = pick(t.prompt, /had a (\S+) after (\d+) credits/), now = rows.reduce((a, x) => a + x.credits, 0), term = rows.reduce((a, x) => a + (x.credits / now) * POINTS[x.letter], 0), low = rows.filter((x) => x.letter === 'C');
      for (const x of rows) expect(x.printed).toBe(POINTS[x.letter].toFixed(1));
      expect(low).toHaveLength(1);
      expect(t.prompt).toContain(`has a C in ${low[0].name.toLowerCase()} in it`);
      expect(String(t.solution.say)).toContain(term > old ? 'It went up a little' : `It was a ${old.toFixed(2)} before`);
      return [term, old + ((term - old) * now) / (before + now)]; // from the old average toward the new one, by this semester’s share of all credits
    });
    let kept = 0, broken = 0;
    same('curve/gpa', 3, (t) => {
      const [now, done, goal] = pick(t.prompt, /has a (\S+) after (\d+) credits and tells people that it will be (\S+) by/), [left, top] = pick(t.prompt, /There are (\d+) credits until then, and the best grade counts (\S+)\. What/), need = goal + ((goal - now) * done) / left; // each credit still to come has to make up for what the old ones lack
      if (need > top) broken++; else kept++;
      expect(t.solution.answer.includes('Nobody can get that')).toBe(need > top);
      expect(t.solution.answer.includes('That is possible')).toBe(need <= top);
      return [now + ((top - now) * left) / (done + left), need];
    });
    expect(kept).toBeGreaterThan(3);
    expect(broken).toBeGreaterThan(3);
  });
  it('said out loud', () => {
    for (const t of cases('curve/say', 2, 60)) {
      const key = ALOUD.filter(([asks]) => asks.test(t.prompt)), lines = noted(t);
      expect(key, t.prompt).toHaveLength(1);
      const [, stray, heard] = key[0], out = lines.filter((x) => stray.test(x));
      expect(lines).toHaveLength(5);
      expect(out).toHaveLength(1);
      expect(pointsOf(t)).toContain(`Leaves out “${out[0]}”.`);
      for (const x of lines) if (x !== out[0]) expect(pointsOf(t)).toContain(`“${x}.”`);
      expect(t.solution.answer).not.toMatch(stray);
      for (const re of heard) expect(t.solution.answer).toMatch(re);
    }
  });

  hand('curve/weakness', 1, 0, ['Noor has written down six answers'], ['use', 'praise', 'praise', 'use', 'praise', 'use']);
  hand('curve/weakness', 2, 0, ['Cora has written down seven answers'], ['job', 'use', 'praise', 'job', 'praise', 'use', 'use']);
  hand('curve/calm', 1, 0, ['says to Omar', 'Your GPA is only 3.1'], ['It is, and most of that', 'I worked 30 hours a week', 'So in my second year', 'With the shorter weeks', 'You’ll find all of them']);
  hand('curve/first', 2, 0, ['You seem nervous', 'Victor is nervous'], ['“I am. I’ve worked toward this for a year.”']);
  hand('curve/gpa', 2, 0, ['Ines had a 2.94 after 45 credits', 'a C in business law', 'History 4 B minus (2.7)', 'Statistics 5 B minus (2.7)', 'Finance 3 A (4.0)', 'Business law 3 C (2.0)'], [2.82, 2.91]);
  hand('curve/gpa', 3, 0, ['Jonah has a 3.04 after 90 credits', 'will be 3.40', '30 credits until then'], [3.28, 4.48]);
  hand('curve/say', 2, 0, ['You quit the rowing team', 'Ana’s notes', 'about 30 seconds'], ['Did quit, and told the coach in person', 'Practice at five, and a job that ended at one', 'Kept the job, and adds up the hours', 'Three years in the same job', 'The coach had favorites']);
});

// ------------------------------------------------------------------------------------------------ all of them

describe('spoken answers', () => {
  it('fit into the time that the question gives, and the question says how long that is', () => {
    for (const d of all) for (const level of d.levels) for (const t of cases(d.id.slice(4), level, 60)) if (t.kind === 'recall') {
      const said = t.talk ?? 0;
      expect(t.prompt, d.id).toMatch(new RegExp(`${said} seconds|${said === 60 ? 'one minute|a minute' : `${said} seconds`}`));
      expect(runs(t.solution.answer), `${d.id}: ${words(t.solution.answer)} words in ${said} seconds`).toBeLessThanOrEqual(said * 1.05);
      expect(runs(t.solution.answer), `${d.id}: ${words(t.solution.answer)} words in ${said} seconds`).toBeGreaterThan(said * 0.5);
      expect(t.points.length).toBeLessThanOrEqual(6);
      for (const f of t.follow ?? []) expect(runs(f.answer), f.answer).toBeLessThanOrEqual(35);
    }
  });
});

describe('notes and what is said', () => {
  const WORDS = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  /** Every number in a text, also those in words. “One” stays out, because it is mostly not a number. */
  const counted = (s: string): number[] => [...numbers(s), ...s.toLowerCase().replace(/He was the sixth/i, 'six').split(/[^a-z]+/).filter(Boolean).map((w) => WORDS.indexOf(w)).filter((n) => n > 1)];
  const has = (xs: number[], n: number): boolean => xs.some((x) => Math.abs(x - n) < 1e-6 * Math.max(1, Math.abs(n)));

  /** Details that somebody adds when they talk. Nothing on the page speaks against them, and none of them is asked for. */
  const DETAIL = /^Two reasons\.$|sits in two or three heads\.$|a permit for a generator takes five days\.$|ready at seven on race day|^It cost \$26\.$|ten days ahead, .* three more days\.$|the same eight questions each week\.$|called the eleven who had stopped, and seven of them told me|^Three hands went up\.$|^I asked those three to call|ten minutes into a class .* a tenth of the grade\.$|^By then I was four weeks behind|met with two friends on Mondays/;

  it('agree on every number', () => {
    const lost = new Set<string>(), added = new Set<string>();
    for (const d of all) for (const level of d.levels) for (const t of cases(d.id.slice(4), level, 80)) if (t.kind === 'recall') {
      const kept = noted(t).filter((x) => !pointsOf(t).includes(`Leaves out “${x}”`)), said = counted(t.solution.answer), known = counted(`${page(t)} ${kept.join(' ')} ${JSON.stringify(t.solution.steps)}`);
      // For a deal, a stock or a question, the notes hold what the sum starts from or what need not be asked. Those have checks of their own.
      const own = /story|why|behav|curve/.test(d.id);
      if (own) for (const x of kept) for (const n of counted(x)) if (!has(said, n)) lost.add(`${d.id} ${n}: ${x}`);
      for (const s of t.solution.answer.split(/(?<=[.?]) /)) for (const n of counted(s)) if (!has(known, n) && !DETAIL.test(s)) added.add(`${d.id} ${n}: ${s}`);
      // There the next question goes back to what was said. In the others the interviewer brings facts of their own.
      if (own) for (const f of t.follow ?? []) for (const n of counted(f.ask)) if (!has([...said, ...known], n)) added.add(`${d.id} ${n}: ${f.ask}`);
    }
    expect({ lost: [...lost], added: [...added] }).toEqual({ lost: [], added: [] });
  });
});

describe('numbers in a hint', () => {
  it('stand on the page, in the steps or in the answer', () => {
    const strange = new Set<string>();
    for (const d of all) for (const level of d.levels) for (const t of cases(d.id.slice(4), level, 60)) if (t.kind === 'number') {
      const known = [...numbers(page(t)), ...numbers(JSON.stringify(t.solution.steps)), ...asked(t)];
      for (const h of t.hints ?? []) {
        // Three hints do a small sum of their own
        const product = /(\S+) times (\S+) points, which is (\S+)\.$/, rest = /^Without the first part there are (\d+) words\.$/, way = /^From the bad price to the good one it is (\$[\d.]+)\. /;
        if (product.test(h)) { const [a, b, c] = pick(h, product); expect(a * b, h).toBeCloseTo(c, 6); }
        if (rest.test(h)) { const parts = (t.show ?? []).flatMap((b) => (b.type === 'facts' ? b.items.map((i) => numbers(String(i.value))[0]) : [])); expect(pick(h, rest)[0]).toBe(parts[1] + parts[2] + parts[3]); }
        if (way.test(h)) { const [good, low] = pick(t.prompt, /goes well, a share is worth (\$[\d.]+), and if it goes badly, (\$[\d.]+)\. /); expect(pick(h, way)[0]).toBeCloseTo(good - low, 6); }
        for (const x of numbers(h.replace(/, which is .*/, '').replace(rest, '').replace(way, ''))) if (!known.some((k) => Math.abs(k - x) < 1e-6 * Math.max(1, Math.abs(x)))) strange.add(`${d.id} ${level}: ${h.replace(/\d[\d,.]*/g, '#')}`);
      }
    }
    expect([...strange]).toEqual([]);
  });
});

everyDrill({ sums: 1500 });
