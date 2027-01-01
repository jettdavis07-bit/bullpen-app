/**
 * Drills about an analyst's day, with the answers worked out a second way.
 * - Numbers are read back from the page and worked out here, without the drill's own figures.
 * - For sorting, matching and choosing there is a key written by hand, one line for every card, so a card that lands in the wrong bin is found, and so is a new one that nobody has looked at.
 * - `hand` holds answers worked out on paper from the question alone, one for every level of every drill.
 */
import { describe, expect, it } from 'vitest';
import type { Exercise } from '~/core/exercise';
import { clockTime, ended, gaveUp } from '~/drills/desk/_kit';
import { drills as docs } from '~/drills/desk/docs';
import { drills as email } from '~/drills/desk/email';
import { drills as excel } from '~/drills/desk/excel';
import { drills as format } from '~/drills/desk/format';
import { drills as role } from '~/drills/desk/role';
import { asked, drillBook, fact, near, numbers, page, pick, row, sum } from '../helpers/drillbook';

const { cases, same, chosen, sorted, matched, ordered, hand, everyDrill } = drillBook('desk', [...role, ...docs, ...excel, ...format, ...email], gaveUp);

/** The option that a key written by hand names: the first pattern fits the question, the second the answer. Both have to fit exactly once. */
const says = (key: [question: RegExp, answer: RegExp][]) => (t: Exercise): string => {
  const line = key.filter(([q]) => q.test(page(t)));
  expect(line.length, t.prompt).toBe(1);
  const fits = t.kind === 'choice' ? t.options.map((o) => String(o.text)).filter((o) => line[0][1].test(o)) : [];
  expect(fits.length, `${t.prompt} ${line[0][1]}`).toBe(1);
  return fits[0];
};
/** The one option that a pattern fits. */
const option = (t: Exercise, re: RegExp): string => { const fits = t.kind === 'choice' ? t.options.map((o) => String(o.text)).filter((o) => re.test(o)) : []; expect(fits.length, `${page(t)} ${re}`).toBe(1); return fits[0]; };
/** Minutes after midnight, from the way people write a time. */
const minutes = (text: string): number => {
  if (/noon/.test(text)) return 720;
  if (/midnight/.test(text)) return 1440;
  const m = /(\d+)(?::(\d\d))? ([ap])\.m\./.exec(text);
  if (!m) throw new Error(`no time in "${text}"`);
  return (Number(m[1]) % 12) * 60 + Number(m[2] ?? 0) + (m[3] === 'p' ? 720 : 0);
};
const TIME = String.raw`(?:noon|midnight|\d+(?::\d\d)? [ap]\.m\.)`;

// ------------------------------------------------------------------------------------------------ whose job is what

describe('what an analyst does', () => {
  it('whose job is it', () => {
    sorted('role/who', 1, {
      analyst: [/Types three years of sales/, /first version of the model/, /Makes twelve pages/, /list of which buyers have signed/, /four hundred files/, /who promised what/],
      associate: [/Checks the model line by line/, /into five tasks/, /in red and sends it back/, /first to hear when the analyst/, /whether they are what was asked for/],
      vp: [/has to finish this week/, /Monday call with the client/, /Sets the timetable/, /finance chief to say what will happen/],
      md: [/Has lunch with an owner/, /what the bank will be paid/, /at home from the owner/, /how many new clients/],
    });
    for (const t of cases('role/who', 1)) if (t.kind === 'sort') expect(new Set(t.cards.map((c) => c.bin)).size, 'one of each at least').toBe(4);
    sorted('role/who', 2, {
      associate: [/wrong on page 9/, /it will take until 10/, /wants a chart taken out/, /read the task twice/, /annual report show different sales/, /comment from Dana changes a number/],
      staffer: [/Two teams each need/, /20 free hours/, /A third team asks/, /nothing to do since Tuesday/, /next deal to be in oil/],
      compliance: [/father owns shares/, /a stranger lets slip/, /want to buy shares/, /because of something you said/],
    });
  });
  it('whether the night is long enough', () => {
    same('role/hours', 1, (t) => {
      const [now, due, list, model, sleep] = pick(t.prompt, /It is (\d+) p\.m\. .*? by (\d+) a\.m\., .*? takes (\d+) hours\. .*? takes (\d+) hours\. You want an hour to eat and (\d+) hours of sleep/), have = 12 - now + due, can = have - sleep - 1;
      return [have, can, list + model, list + model - can];
    });
    same('role/hours', 2, (t) => {
      const m = new RegExp(`It is (${TIME}), and the book on .* at the printer by (${TIME})`).exec(t.prompt)!, have = minutes(m[2]) - minutes(m[1]);
      const [pages, small, each, big, hard, again] = pick(t.prompt, /It has (\d+) pages\. Dana has marked (\d+) of them with small changes, which take (\d+) minutes a page, and (\d+) others with big ones, which take (\d+) minutes a page\. At the end you read all (\d+) pages/);
      const work = small * each + big * hard + pages, give = (work - have) / hard;
      expect(again).toBe(pages);
      expect(small + big, 'marked pages are in the book').toBeLessThanOrEqual(pages);
      expect(give, 'Theo gets less than all of it').toBeLessThan(big);
      expect(give * hard + pages, 'he can finish before the last read has to start').toBeLessThanOrEqual(have);
      return [work, have, work - have, give];
    });
  });
  it('what to do next', () => {
    chosen('role/next', 1, says([
      [/You can only finish one/, /^Write to both now/], [/went to the client an hour ago/, /^Call Dana/], [/Dana has crossed out/, /^Call her with the filing open/], [/You promised Renata/, /^Write to her now with the new time/],
      [/Renata walks past your desk/, /^Write back in one line/], [/You have made three pages of/, /^Send her the three rough pages now/], [/An AI tool/, /^Open the filing/], [/You are the summer analyst/, /^Tell Dana that the list is done/],
    ]));
    chosen('role/next', 2, says([
      [/wrong number is on page 3/, /^Call Renata, and then Hollis/], [/Renata wants it to stay/, /^Do it Renata’s way, and say so/], [/which buyer has offered the most/, /^Say that Renata will call him back/],
      [/looks up from his phone/, /^Say “I can’t talk about any company,”/], [/Your balance sheet is off/, /^Show Theo/], [/two digits were swapped/, /^Check the other numbers/],
    ]));
    // Two jobs for tomorrow morning: each fits by itself, and the two together don’t, not even without sleep
    const both = cases('role/next', 1, 80).filter((t) => /You can only finish one/.test(t.prompt));
    expect(both.length).toBeGreaterThan(3);
    for (const t of both) {
      const [list, model] = pick(t.prompt, /buyer list by 8 a\.m\., which takes (\d+) hours\. Another team wants a model by 8 a\.m\., which takes (\d+)\./), left = 32 - minutes(new RegExp(`^It is (${TIME}) Dana`).exec(t.prompt)![1]) / 60;
      expect(list + model, t.prompt).toBeGreaterThan(left);
      expect(Math.max(list, model), t.prompt).toBeLessThan(left);
      expect(JSON.stringify(t)).toContain(`Together they take ${list + model} hours. There are ${left} hours until 8 a.m.`);
    }
    // The good answer is never the longest one by much, and never the only one with a number in it
    for (const level of [1, 2] as const) for (const t of cases('role/next', level)) if (t.kind === 'choice') { const [good, ...rest] = [...t.options].sort((a, b) => Number(!!b.correct) - Number(!!a.correct)).map((o) => String(o.text).length); expect(good).toBeLessThan(1.6 * Math.max(...rest)); }
  });
  it('what may be said', () => {
    sorted('role/quiet', 1, {
      fine: [/the sale of a company in/, /I can’t say which one/, /We help owners/, /any company that I might/, /car washes in March/, /Mostly spreadsheets/, /a long week/],
      much: [/watch the news on Monday/, /where my aunt lives/, /drink their coffee/, /wouldn’t sell those shares/, /at the client’s plant/, /Guess again/, /in Louisiana who make them/, /as soon as it’s signed/, /your dad works for/],
    });
    sorted('role/quiet', 2, {
      fine: [/phone ring in the elevator/, /model v4” is the name/, /that the bank has approved/, /through the shredder/, /sign at the hotel/, /bank’s own system from home/, /lock your screen/],
      leak: [/on a plane/, /post a photo/, /to your own address/, /free AI tool/, /client’s website/, /resume says/, /friend who works at the company/, /on the printer and go to lunch/, /in the client’s name/],
    });
    // One deal has one code name
    for (const t of cases('role/quiet', 2, 80)) expect(new Set(page(t).match(/Project [A-Z][a-z]+/g)).size, page(t)).toBe(1);
  });
  it('how much a wrong number matters', () => {
    same('role/mistake', 2, (t) => { const [wrong, right, price] = pick(t.prompt, /its EBITDA is \$([\d,.]+m)\. .*? it was \$([\d,.]+m)\. The price is \$([\d,.]+m)/); return [Math.abs(wrong - right), price / wrong, price / right]; });
    same('role/mistake', 3, (t) => {
      const [times, debt, shares, wrong, right] = pick(t.prompt, /at (\d+) times EBITDA, takes off \$([\d,.]+m) of debt, and divides by (\d+) million shares\. You typed \$([\d,.]+m) of EBITDA, and the filing says \$([\d,.]+m)/), a = (times * wrong - debt) / shares, b = (times * right - debt) / shares;
      expect(Math.abs(a / b - 1), 'with debt, the price moves further than EBITDA').toBeGreaterThan(Math.abs(wrong / right - 1));
      return [a, b, wrong / right - 1, a / b - 1];
    });
  });
  it('the words of the trade', () => {
    const plain: [RegExp, string][] = [
      [/mandate/, 'An owner has hired us'], [/pitch/i, 'We go and ask to be hired'], [/teaser/, 'We sent out one page that doesn’t say who it is about'], [/NDA/, 'They promised in writing to keep it secret'], [/CIM/, 'We are writing the long book about the company'],
      [/data room/, 'Buyers can start to read the company’s files'], [/diligence/, 'The buyer checks everything before it pays'], [/strategic/, 'The buyer is in the same business'], [/sponsor/, 'The buyer is a fund that will sell the company again in some years'],
      [/xclusivity/, 'For now the owner may talk to only one buyer'], [/everage/, 'The company has borrowed a lot'], [/success fee/, 'We are paid when the company is sold'], [/IPO/, 'Anybody will be able to buy a small piece of the company'],
      [/earnout/, 'A part of the price comes later, if the business does well'], [/closing|closed/, 'The money has been paid, and the company has a new owner'],
    ];
    matched('role/plain', 1, plain);
    matched('role/plain', 2, plain);
    const teams = {
      coverage: [/makes valves/, /oil and gas conference/, /Calls a hospital group/, /pitches for software/, /owner of grocery stores/, /every bank in the state/],
      product: [/loans for buyouts/, /forty sales of companies/, /want new shares this week/, /cannot pay their debts/, /bonds for a railroad/, /mix of shares and cash/],
    };
    sorted('role/teams', 1, teams);
    sorted('role/teams', 2, { ...teams, neither: [/which stocks to buy/, /for pension funds/, /whether you may own a stock/, /savings of rich families/] });
  });
  it('times of day read as people write them', () => {
    expect([420, 720, 870, 0, 1440, 1290, 765].map(clockTime)).toEqual(['7 a.m.', 'noon', '2:30 p.m.', 'midnight', 'midnight', '9:30 p.m.', '12:45 p.m.']);
    expect(['It is noon', 'It is 9 a.m.', 'Is it?', '“Yes.”', 'Say “yes”'].map(ended)).toEqual(['It is noon.', 'It is 9 a.m.', 'Is it?', '“Yes.”', 'Say “yes”.']);
  });

  hand('role/who', 1, 0, ['Kestwick Controls', 'Gets a call at home'], ['md', 'vp', 'associate', 'analyst', 'analyst', 'md']);
  hand('role/who', 2, 0, ['Medbourne Dental', 'the filing says that yours was right'], ['associate', 'compliance', 'staffer', 'associate', 'staffer', 'compliance']);
  hand('role/hours', 1, 0, ['It is 7 p.m.', 'by 9 a.m.', 'takes 3 hours', 'takes 7 hours', '5 hours of sleep'], [14, 8, 10, 2]);
  hand('role/hours', 2, 0, ['It is 2:15 p.m.', 'by 5:15 p.m.', '50 pages', '20 of them', '2 minutes a page', '15 others', '10 minutes a page'], [240, 180, 60, 6]);
  hand('role/next', 1, 0, ['Get me something on Tannersby Systems'], ['Write back in one line']);
  hand('role/next', 2, 0, ['Her meeting starts in 45 minutes'], ['Call Renata, and then Hollis']);
  hand('role/quiet', 1, 0, ['Your roommate asks', 'watch the news on Monday'], ['much', 'much', 'much', 'fine', 'fine', 'fine']);
  hand('role/quiet', 2, 0, ['Project Kestrel', 'You lock your screen'], ['fine', 'fine', 'leak', 'leak', 'fine', 'leak']);
  hand('role/mistake', 2, 0, ['$39m', '$48m', '$312m'], [9, 8, 6.5]);
  hand('role/mistake', 3, 0, ['8 times EBITDA', '$90m of debt', '30 million shares', '$28.5m', '$30m'], [4.6, 5, -0.05, -0.08]);
  hand('role/plain', 1, 0, ['Brockhurst Brands', 'Due diligence', 'A pitch'], ['checks everything', 'only one buyer', 'has hired us', 'ask to be hired', 'has borrowed a lot']);
  hand('role/plain', 2, 0, ['Yarrow Tool', 'IPO instead'], ['Anybody will be able to buy', 'promised in writing', 'one page', 'We are paid when', 'has hired us']);
  hand('role/teams', 1, 0, ['superday', 'makes valves'], ['product', 'coverage', 'coverage', 'coverage', 'product', 'product']);
  hand('role/teams', 2, 0, ['video call', 'savings of rich families'], ['product', 'neither', 'coverage', 'coverage', 'neither', 'product']);
});

// ------------------------------------------------------------------------------------------------ the papers

describe('documents', () => {
  it('who reads which page', () => {
    sorted('docs/which', 1, {
      pitch: [/the bank has run in this industry/, /worked out three ways/, /might want to buy it/, /good year to sell/, /How a sale works/, /A guess at EBITDA/],
      cim: [/^Customer A, Customer B/, /managers expect to earn/, /Every unusual cost/, /each of its locations does/, /five managers/, /promised to keep all of this secret/, /sales for each product/],
    });
    sorted('docs/which', 2, {
      page: [/Sales of about \$\d0m/, /A maker of/, /more than forty years/, /About \d00 employees/, /high teens/, /Whom to call/],
      book: [/^The company’s name/, /Exact sales/, /“Customer A is/, /managers expect for the next/, /photo of the main plant/, /names of the managers/],
      never: [/other buyers have offered/, /owner would accept/, /one other buyer is left/, /everybody who got the first page/, /has to sell by June/],
    });
  });
  it('the fourth quarter', () => {
    same('docs/quarter', 1, (t) => { const year = fact(t, /10-K/), nine = fact(t, /nine months/); expect(fact(t, /three months/), 'the third quarter is inside the nine months').toBeLessThan(nine); return [year - nine, (year - nine) / year]; });
    same('docs/quarter', 2, (t) => {
      const [year, before] = row(t, /10-K/), [nine, nineBefore] = row(t, /nine months/), now = year - nine, old = before - nineBefore, [said] = pick(t.prompt, /sales grew ([\d.]+%) last year/);
      expect(Math.abs(year / before - 1 - said), 'Hollis has read the year correctly').toBeLessThan(0.00051);
      // The worked answer says whether the last three months grew faster than the first nine
      expect(JSON.stringify(t.solution).includes('growth was higher in the last three months'), t.prompt).toBe(now / old > nine / nineBefore);
      return [now, old, now / old - 1];
    });
  });
  it('the line that gives a company away', () => {
    const clues = { 1: [/by two brothers/, /only maker of its kind/, /largest employer/, /exporter of the year/, /is also the mayor/, /new airport/], 2: [/^Sales of \$[\d.]+m, up from/, /^\d+ employees/, /Moved to a new plant/, /customer is the city of/, /Known for its promise/, /Holds the patent/] };
    const safe = [/more than forty years/, /^Sales of about \$\d0m/, /high teens/, /^About \d00 employees/, /above 10% of sales/, /^Based in the/, /like to retire/, /buy again every year/];
    for (const level of [1, 2] as const) {
      chosen('docs/teaser', level, (t) => { const lines = t.kind === 'choice' ? t.options.map((o) => String(o.text)) : [], bad = lines.filter((x) => clues[level].some((re) => re.test(x))); expect(lines.filter((x) => safe.some((re) => re.test(x))).length, lines.join(' | ')).toBe(3); expect(bad.length).toBe(1); return bad[0]; });
      // The safer line keeps the size and drops the detail
      for (const t of cases('docs/teaser', level, 80)) { const said = JSON.stringify(t.solution), exact = /“(?:Sales of \$)?([\d.]+)(?:m, up| employees)/.exec(said), round = /Safer: “(?:Sales of about \$|About )(\d+)/.exec(said); if (exact && round) expect(Math.abs(Number(round[1]) / Number(exact[1]) - 1), said).toBeLessThan(0.08); }
    }
  });
  it('which filing', () => {
    const key = {
      '10k': [/A full year of sales/, /What it sells, to whom/, /full list of what could go wrong/, /debt comes due/], '10q': [/April to June/, /Cash on March 31/, /first nine months/, /early November/],
      '8k': [/finance chief resigned/, /contract to buy a rival/, /changed its auditor/, /press release/, /nobody should rely on them/],
    };
    sorted('docs/filing', 1, key);
    sorted('docs/filing', 2, { ...key, proxy: [/chief executive was paid/, /up for election/, /more than 5%/, /will vote on in May/] });
  });
  it('a guess at a private company', () => {
    same('docs/guess', 1, (t) => { const [here, sales, people] = pick(t.prompt, /says that (\d+) people work there\. .*? had sales of \$([\d,.]+m) with ([\d,]+) people/); return [(sales / people) * 1000, (sales / people) * here]; });
    same('docs/guess', 2, (t) => {
      const [here] = pick(t.prompt, /It has (\d+) people/), [margin] = pick(t.prompt, /about ([\d.]+%) of sales/), table = (t.show ?? []).find((b) => b.type === 'table')!, each = table.rows.map((r) => Number(String(r[1]).replace(/[$,m]/g, '')) / Number(String(r[2]).replace(/,/g, ''))).sort((a, b) => a - b);
      return [here * each[0], here * each[1], here * each[0] * margin, here * each[1] * margin];
    });
    // All three names end in the same words, so they are in the same business
    for (const t of cases('docs/guess', 2)) { const kind = /^\S+ (.+?) is private/.exec(t.prompt)![1]; expect(page(t).split(kind).length - 1, page(t)).toBe(3); }
  });
  it('where to look in an annual report', () => {
    matched('docs/parts', 1, [
      [/What does it sell/, 'Item 1, the business'], [/could go wrong/, 'Item 1A, the risk factors'], [/Why did sales go up/, 'Item 7, management’s discussion'], [/turn into cash/, 'The cash flow statement'], [/pay back in two years/, 'The note on debt'],
      [/makes the money/, 'The note on segments'], [/suing it/, 'The note on lawsuits'], [/since December 31/, 'The note on events after year-end'], [/How many options/, 'The note on stock options'], [/a day in February/, 'The cover'],
    ]);
    matched('docs/parts', 2, [
      [/its competitors/, 'Item 1, the business'], [/there a year ago/, 'Item 1A, the risk factors'], [/margin went down/, 'Item 7, management’s discussion'], [/on its own shares/, 'The cash flow statement'], [/highest rate/, 'The note on debt'],
      [/each of its divisions sell/, 'The note on segments'], [/case goes badly/, 'The note on lawsuits'], [/buy anything in January/, 'The note on events after year-end'], [/new shares could come/, 'The note on stock options'], [/newest share count/, 'The cover'],
    ]);
  });

  hand('docs/which', 1, 0, ['Ravensholt Tool', 'A guess at EBITDA'], ['cim', 'cim', 'pitch', 'pitch', 'cim', 'pitch']);
  hand('docs/which', 2, 0, ['Project Maple', 'Customer A is 19% of sales'], ['book', 'never', 'book', 'never', 'page', 'page']);
  hand('docs/quarter', 1, 0, ['830', '188', '664'], [166, 0.2]);
  hand('docs/quarter', 2, 0, ['grew 12.9% last year', '1298 1150', '303 267', '890 810'], [408, 340, 0.2]);
  hand('docs/teaser', 1, 0, ['Project Maple', '40 buyers'], ['The only maker of its kind in Arkansas']);
  hand('docs/teaser', 2, 0, ['Project Cedar', '50 buyers'], ['187 employees']);
  hand('docs/filing', 1, 0, ['Ravensholt Data', 'Cash on March 31'], ['10q', '10k', '8k', '10k', '10q', '8k']);
  hand('docs/filing', 2, 0, ['Ibis Controls', 'early November'], ['8k', '10q', 'proxy', '8k', '10k', 'proxy']);
  hand('docs/guess', 1, 0, ['280 people work there', '$1,200m with 4,000 people'], [300, 84]);
  hand('docs/guess', 2, 0, ['200 people', '10% of sales', '$2,550m 7,500', '$775m 2,500'], [62, 68, 6.2, 6.8]);
  hand('docs/parts', 1, 0, ['Juneberry Foods', 'turn into cash'], ['cash flow statement', 'Item 1A', 'Item 1, the business', 'segments', 'stock options']);
  hand('docs/parts', 2, 0, ['Cinderford Fasteners', 'the case goes badly'], ['stock options', 'cash flow statement', 'lawsuits', 'segments', 'Item 7']);
});

// ------------------------------------------------------------------------------------------------ Excel, worked out here without the sheet engine

/** An address with its dollar signs, and what becomes of it when the formula is copied. */
const copied = (address: string, across: number, down: number): string => {
  const [, c, col, r, line] = /^(\$?)([A-Z])(\$?)(\d+)$/.exec(address)!;
  return `${c}${c ? col : String.fromCharCode(col.charCodeAt(0) + across)}${r}${r ? line : Number(line) + down}`;
};
const bare = (address: string): string => address.replace(/\$/g, '');
const place = (address: string): [col: number, row: number] => { const m = /^([A-Z])(\d+)$/.exec(address)!; return [m[1].charCodeAt(0) - 64, Number(m[2])]; };
/** The lines of the sheet on the page: the name in column A, and the numbers after it. */
const lines = (t: Exercise): { name: string; values: number[] }[] => (t.show ?? []).flatMap((b) => (b.type === 'table' ? b.rows.map((r) => ({ name: String(r[1]), values: r.slice(2).map(Number) })) : []));

describe('Excel', () => {
  it('which key', () => {
    matched('excel/key', 1, [
      [/last number in this column/, 'Ctrl+Down'], [/everything to the right/, 'Ctrl+Shift+Right'], [/the sum of the numbers above/, 'Alt+='], [/down through the selection/, 'Ctrl+D'], [/rest of the row/, 'Ctrl+R'], [/Open a cell/, 'F2'], [/dollar signs/, 'F4'],
      [/Take back/, 'Ctrl+Z'], [/as a percentage/, 'Ctrl+Shift+%'], [/next sheet/, 'Ctrl+Page Down'], [/window for number formats/, 'Ctrl+1'],
    ]);
    matched('excel/key', 2, [
      [/what to paste/, 'Ctrl+Alt+V'], [/formulas in place of the numbers/, 'Ctrl and the key left of the 1'], [/whole row/, 'Shift+Space'], [/whole column/, 'Ctrl+Space'], [/^Delete the rows/, 'Ctrl+Minus'], [/^Insert as many rows/, 'Ctrl+Shift+Plus'], [/first cell of the sheet/, 'Ctrl+Home'],
      [/lowest row/, 'Ctrl+End'], [/work everything out again/, 'F9'], [/typing its address/, 'F5'], [/every selected cell/, 'Ctrl+Enter'], [/new line inside/, 'Alt+Enter'],
    ]);
  });
  it('what a total shows', () => {
    const kinds = new Map<string, number>();
    const work = (t: Exercise): number[] => {
      const states = lines(t).filter((r) => !/Sales|Total/.test(r.name)).map((r) => ({ name: r.name, v: r.values[0] })), all = sum(states.map((x) => x.v)), q = t.prompt, of = (name: string) => states.findIndex((x) => x.name === name), has = (re: RegExp): RegExpExecArray | null => re.exec(q);
      const say = (kind: string, shown: number, real: number): number[] => { kinds.set(kind, (kinds.get(kind) ?? 0) + 1); return [shown, real]; };
      let m: RegExpExecArray | null;
      expect(states.length).toBe(5);
      if ((m = has(/insert a row between (\w+) and (\w+), and type \w+ with (\d+)/))) { expect(of(m[2]) - of(m[1]), 'they are next to each other').toBe(1); return say('between', all + Number(m[3]), all + Number(m[3])); }
      if ((m = has(/insert a row above (\w+), the first line, and type \w+ with (\d+)/))) { expect(of(m[1])).toBe(0); return say('above', all, all + Number(m[2])); }
      if ((m = has(/business in (\w+) has been sold/))) return say('sold', all - states[of(m[1])].v, all - states[of(m[1])].v);
      if (has(/you hide the row/)) return say('hidden', all, all);
      if ((m = has(/(\w+) is corrected from (\d+) to (\d+)/))) { expect(states[of(m[1])].v).toBe(Number(m[2])); return say('value', all, all - Number(m[2]) + Number(m[3])); }
      if ((m = has(/The (\d+) for (\w+) was copied from a website/))) { expect(states[of(m[2])].v).toBe(Number(m[1])); return say('text', all - Number(m[1]), all); }
      if ((m = has(/You cut the (\d+) for (\w+) and paste it into D(\d)/))) { expect([states[of(m[2])].v, of(m[2]) + 2]).toEqual([Number(m[1]), Number(m[3])]); return say('cut', all - Number(m[1]), all); }
      if ((m = has(/the cell for (\w+) has been emptied/))) return say('gap', sum(states.slice(of(m[1]) + 1).map((x) => x.v)), all);
      if ((m = has(/under (\w+) for a subtotal, and the subtotal adds up everything from (\w+) to (\w+)/))) { expect([of(m[2]), m[1]]).toEqual([0, m[3]]); return say('subtotal', all + sum(states.slice(0, of(m[1]) + 1).map((x) => x.v)), all); }
      throw new Error(`nobody has looked at this one: ${q}`);
    };
    same('excel/total', 1, work, 80);
    same('excel/total', 2, work, 80);
    expect([...kinds.keys()].sort()).toEqual(['above', 'between', 'cut', 'gap', 'hidden', 'sold', 'subtotal', 'text', 'value']);
  });
  it('what a copied formula says', () => {
    chosen('excel/dollars', 1, (t) => {
      const [, from, a, b, by, way, to] = /^([A-Z]\d+) holds `=([$A-Z\d]+)\*([$A-Z\d]+)`\. You copy it (\d+) (?:rows?|columns?) (down|to the right), to ([A-Z]\d+)/.exec(t.prompt)!, across = way === 'down' ? 0 : Number(by), down = way === 'down' ? Number(by) : 0;
      expect(copied(from, across, down)).toBe(to);
      return `\`=${copied(a, across, down)}*${copied(b, across, down)}\``;
    }, 80);
    // For the formula that has to work everywhere: what each cell of the table has to read, from the words of the question, and which of the four formulas does
    const seen = new Set<string>();
    chosen('excel/dollars', 2, (t) => {
      const q = t.prompt, [first, last] = /one formula in ([A-Z]\d+) and copy it as far as ([A-Z]\d+)/.exec(q)!.slice(1).map(place), cell = (c: number, r: number): string => `${String.fromCharCode(64 + c)}${r}`;
      let m: RegExpExecArray | null, needs: (x: number, y: number) => [string, string];
      if ((m = /Order sizes stand in A(\d+) to A(\d+), and prices in B(\d+) to ([A-Z])\3/.exec(q))) { seen.add('sizes'); const top = Number(m[3]); expect([last[1], cell(last[0], top)]).toEqual([Number(m[2]), `${m[4]}${top}`]); needs = (x, y) => [cell(1, first[1] + y), cell(first[0] + x, top)]; }
      else if ((m = /Profits stand in B(\d+) to ([A-Z])(\d+), and the one tax rate is in ([A-Z]\d+)/.exec(q))) { seen.add('tax'); const top = Number(m[1]), rate = m[4]; expect([last[0], last[1] - first[1]]).toEqual([place(`${m[2]}1`)[0], Number(m[3]) - top]); needs = (x, y) => [cell(2 + x, top + y), rate]; }
      else if ((m = /Sales stand in B(\d+) to ([A-Z])(\d+), .*margin of each year is in row (\d+)/.exec(q))) { seen.add('margin'); const top = Number(m[1]), line = Number(m[4]); expect([last[0], last[1] - first[1]]).toEqual([place(`${m[2]}1`)[0], Number(m[3]) - top]); needs = (x, y) => [cell(2 + x, top + y), cell(2 + x, line)]; }
      else if ((m = /price in column B, and the units sold in C(\d+) to ([A-Z])(\d+)/.exec(q))) { seen.add('price'); const top = Number(m[1]); expect([last[0], last[1] - first[1]]).toEqual([place(`${m[2]}1`)[0], Number(m[3]) - top]); needs = (x, y) => [cell(3 + x, top + y), cell(2, top + y)]; }
      else throw new Error(q);
      const works = (option: string): boolean => {
        const [, a, b] = /^`=([$A-Z\d]+)\*([$A-Z\d]+)`$/.exec(option)!;
        for (let x = 0; x <= last[0] - first[0]; x++) for (let y = 0; y <= last[1] - first[1]; y++) if (String([bare(copied(a, x, y)), bare(copied(b, x, y))]) !== String(needs(x, y))) return false;
        return true;
      };
      const good = t.kind === 'choice' ? t.options.map((o) => String(o.text)).filter(works) : [];
      expect(good.length, q).toBe(1);
      return good[0];
    }, 80);
    expect(seen.size).toBe(4);
    same('excel/dollars', 3, (t) => {
      const table = (t.show ?? []).find((b) => b.type === 'table')!, rate = (i: number): number => Number(String(table.rows[i][3]).replace('%', '')) / 100, sales = [4, 5, 6].map((i) => Number(table.rows[i][2]));
      expect(table.rows.slice(0, 3).map((r) => r[1])).toEqual(['Growth', 'Tax rate', 'Margin']);
      return [sales[1] * (1 + rate(1)), sales[1] * (1 + rate(0)), sales[2] * (1 + rate(2)), sales[2] * (1 + rate(0))];
    });
  });
  it('what a lookup brings back', () => {
    const list = (t: Exercise) => lines(t).slice(1);
    same('excel/lookup', 1, (t) => {
      const [, a, col, d, b] = /VLOOKUP\("(.+?)",A2:D5,(\d),FALSE\)`.*INDEX\(([CD])2:\3?[CD]5,MATCH\("(.+?)",A2:A5,0\)\)/.exec(t.prompt)!, of = (name: string) => list(t).find((r) => r.name === name)!.values;
      return [of(a)[Number(col) - 2], of(b)['BCD'.indexOf(d)]];
    });
    same('excel/lookup', 2, (t) => {
      const [, a, col] = /VLOOKUP\("(.+?)",A2:D5,(\d),FALSE\)/.exec(t.prompt)!, [people] = pick(t.prompt, /has ([\d,]+)\. What does each/), old = list(t).find((r) => r.name === a)!.values;
      return [[old[0], people, old[1], old[2]][Number(col) - 2], old[Number(col) - 2]];
    });
    same('excel/lookup', 3, (t) => {
      const [, a, col] = /VLOOKUP\("(.+?)",A2:D5,(\d)\)/.exec(t.prompt)!, names = list(t).map((r) => r.name), before = names.filter((n) => n < a).length;
      expect(names).toEqual([...names].sort());
      expect(names, 'it is not in the list').not.toContain(a);
      expect(before).toBeGreaterThan(0);
      return [before + 1, list(t)[before - 1].values[Number(col) - 2]];
    });
  });
  it('what the size of a gap says', () => {
    // Each option is turned into what it would do to the total. Only one of them may explain the gap.
    const kinds = new Set<string>();
    for (const level of [1, 2] as const) chosen('excel/gap', level, (t) => {
      const [mine, theirs] = pick(t.prompt, /spent is \$([\d,.]+m)\. The company says \$([\d,.]+m)/), costs = (t.show ?? []).flatMap((b) => (b.type === 'facts' ? b.items : [])), of = (name: string): number => costs.find((c) => c.label === name)!.value as number;
      near(sum(costs.map((c) => c.value as number)), theirs, 'the lines add up to what the company says');
      const does = (o: string): number => {
        let m: RegExpExecArray | null;
        if ((m = /^(\w+), \$(\d+)m, is missing$/.exec(o))) { expect(of(m[1])).toBe(Number(m[2])); return -of(m[1]); }
        if ((m = /^(\w+), \$(\d+)m, is in there twice$/.exec(o))) { expect(of(m[1])).toBe(Number(m[2])); return of(m[1]); }
        if ((m = /^The refund, \$(\d+)m, was added instead of taken off$/.exec(o))) { expect(of('Refund from a supplier')).toBe(-Number(m[1])); return 2 * Number(m[1]); }
        if ((m = /^(\w+) was typed as \$(\d)(\d)m$/.exec(o))) { expect(`${of(m[1])}`, 'the two digits are swapped').toBe(m[3] + m[2]); return Number(m[2] + m[3]) - of(m[1]); }
        throw new Error(o);
      };
      const all = t.kind === 'choice' ? t.options.map((o) => String(o.text)) : [], fits = all.filter((o) => does(o) === mine - theirs);
      expect(all.length, t.prompt).toBe(4);
      expect(fits.length, `${t.prompt} ${all.join(' | ')}`).toBe(1);
      kinds.add(/missing|twice|added|typed/.exec(fits[0])![0]);
      // The same has to hold for the mistakes that aren't offered: nothing else on the page explains the gap as well
      const every = costs.filter((c) => (c.value as number) > 0).flatMap((c) => { const v = c.value as number; return [-v, v, (v % 10) * 10 + Math.floor(v / 10) - v]; });
      expect([...every, -2 * of('Refund from a supplier')].filter((x) => x === mine - theirs).length, t.prompt).toBe(1);
      return fits[0];
    }, 80);
    expect(kinds.size).toBe(4);
  });
  it('a data table with its two inputs swapped', () => {
    same('excel/sides', 3, (t) => { const [debt] = pick(t.prompt, /debt of (\d+) times EBITDA/), [ebitda, times] = pick(t.prompt, /cell for \$([\d.]+m) and (\d+)x/); return [ebitda * (times - debt), times * (ebitda - debt)]; });
  });
  it('how many times F4', () => {
    const turn = (a: string): string => { const [, c, col, r, line] = /^(\$?)([A-Z])(\$?)(\d+)$/.exec(a)!; return !c && !r ? `$${col}$${line}` : c && r ? `${col}$${line}` : r ? `$${col}${line}` : `${col}${line}`; };
    for (const level of [1, 2] as const) same('excel/f4', level, (t) => (t.kind === 'rapid' ? t.items.map((q) => { const [, from, to] = /^It says (\S+), and you want (\S+)$/.exec(q.ask)!; let at = from, presses = 0; do { at = turn(at); presses++; } while (at !== to && presses < 9); return presses; }) : []));
    for (const t of cases('excel/f4', 1)) if (t.kind === 'rapid') expect(t.items.every((q) => /^It says [A-Z]\d+,/.test(q.ask)), 'level 1 begins without dollar signs').toBe(true);
  });

  hand('excel/key', 1, 0, ['Ibis Medical Supply', '1,600 rows'], ['Ctrl+Shift+Right', 'Alt+=', 'Ctrl+1', 'Ctrl+Down', 'Ctrl+Page Down']);
  hand('excel/key', 2, 0, ['Copperwick Security', '500 rows'], ['Ctrl and the key left of the 1', 'F9', 'F5', 'Ctrl+Home', 'Ctrl+End']);
  hand('excel/total', 1, 0, ['above Oregon, the first line, and type Ohio with 25', 'Oregon 30', 'Texas 65', 'Nevada 165', 'Kansas 105', 'Iowa 130'], [495, 520]);
  hand('excel/total', 2, 0, ['from Maine to Nevada', 'Maine 35', 'Oregon 95', 'Georgia 105', 'Nevada 90', 'Idaho 120'], [770, 445]);
  hand('excel/dollars', 1, 0, ['F5 holds `=$A$5*C1`', '1 row down'], ['`=$A$5*C2`']);
  hand('excel/dollars', 2, 0, ['Profits stand in B4 to D6', 'tax rate is in C1'], ['`=B4*$C$1`']);
  hand('excel/dollars', 3, 0, ['grows 5%', 'Tax rate  20%', 'Margin  35%', 'South 140', 'West 540'], [168, 147, 729, 567]);
  hand('excel/lookup', 1, 0, ['VLOOKUP("Juneberry Home Health",A2:D5,3,FALSE)', 'INDEX(D2:D5,MATCH("Kestwick Medical Supply",A2:A5,0))', '590 59 175', '190 21 30'], [59, 30]);
  hand('excel/lookup', 2, 0, ['VLOOKUP("Birchmoor Tool",A2:D5,4,FALSE)', '570 51 80', 'has 2,000'], [51, 80]);
  hand('excel/lookup', 3, 0, ['VLOOKUP("Nettlebrook Data",A2:D5,3)', 'Lynwick Machine Works 260 36 55'], [5, 36]);
  hand('excel/gap', 1, 0, ['is $160m', 'says $249m', 'Service 89'], ['Service, $89m, is missing']);
  hand('excel/gap', 2, 0, ['is $194m', 'says $255m', 'Engineering 61'], ['Engineering, $61m, is missing']);
  hand('excel/sides', 3, 0, ['debt of 4 times EBITDA', '$26m and 8x'], [104, 176]);
  hand('excel/f4', 1, 0, ['It says C10, and you want C$10', 'you want $E$15'], [2, 2, 3, 1, 3, 1]);
  hand('excel/f4', 2, 0, ['It says $B$21, and you want B$21', 'It says $A$9, and you want A9'], [1, 2, 3, 1, 3, 3]);
});

// ------------------------------------------------------------------------------------------------ how a page looks, and what is wrong with it

/** The numbers of the table above the question, without its labels. */
const table = (t: Exercise): number[][] => (t.show ?? []).flatMap((b) => (b.type === 'table' ? b.rows.map((r) => r.slice(1).map((x) => (typeof x === 'number' ? x : numbers(x)[0]))) : []));

describe('formatting and checking', () => {
  it('blue, black and green', () => {
    const blue = [/typed from the annual report/, /Renata’s guess/, /tax rate, typed in once/, /cover of the 10-Q/, /typed in this morning/], green = [/^`=Debt![B-F]12`$/, /`=Inputs![B-F]4`$/, /^Interest, `=Debt!/, /^Net income, `=Income!/];
    const black = [/^`=SUM\([B-F]5:[B-F]9\)`$/, /^Next year’s sales, `=[B-F]5\*\(1\+[C-G]4\)`$/, /^Last year’s growth, `=[C-G]5\/[B-F]5-1`$/, /^EBITDA, `=[B-F]9-[B-F]15`$/, /^A check that should be zero/];
    sorted('format/ink', 1, { blue, black, green });
    sorted('format/ink', 2, { blue, black: [...black, /\/12`$/, /\/1000`$/], green, split: [/^`=[B-F]5\*1\.0\d`$/, /\*25%`$/, /^`=SUM\([B-F]5:[B-F]9\)\+\d`$/, /12\*[789]\.5`$/, /^`=[B-F]7-[B-F]8-\d\.\d`$/] });
    // A formula that reads two cells reads neighbors in the right order: growth is the later year over the earlier one
    for (const t of cases('format/ink', 1, 80)) for (const m of page(t).matchAll(/`=([B-G])5\/([B-F])5-1`/g)) expect(m[1].charCodeAt(0) - m[2].charCodeAt(0)).toBe(1);
  });
  it('one wrong number in a table', () => {
    // Every one of the sixteen numbers is tried: is there a value for it that makes all rows and all columns add up?
    const wrongOne = (t: Exercise): number[] => {
      const g = table(t), found: number[][] = [], rowOk = (m: number[][], i: number) => m[i][0] + m[i][1] + m[i][2] === m[i][3], colOk = (m: number[][], j: number) => m[0][j] + m[1][j] + m[2][j] === m[3][j], fits = (m: number[][]) => [0, 1, 2, 3].every((i) => rowOk(m, i) && colOk(m, i));
      expect([g.length, ...g.map((r) => r.length)]).toEqual([4, 4, 4, 4, 4]);
      expect(fits(g), 'something has to be wrong').toBe(false);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const need = j === 3 ? g[i][0] + g[i][1] + g[i][2] : g[i][3] - (g[i][0] + g[i][1] + g[i][2] - g[i][j]), fixed = g.map((r) => [...r]); fixed[i][j] = need; if (fits(fixed)) found.push([g[i][j], need]); }
      expect(found.length, 'only one number can be blamed').toBe(1);
      return found[0];
    };
    same('format/adds', 1, wrongOne);
    same('format/adds', 2, wrongOne);
  });
  it('what each rule is for', () => {
    matched('format/rules', 1, [
      [/all the inputs in one place/, 'Somebody changes one input and never sees the other'], [/same column on every sheet/, 'A link picks up the wrong year'], [/one formula for the whole row/, 'A strange cell in the fourth year goes unnoticed'], [/Write the units/, 'Somebody is off by a factor of a thousand'],
      [/Put a source/, 'In the spring nobody knows where the number came from'], [/Put the checks/, 'The model is off, and nobody scrolls down far enough to see it'], [/Save a new version/, 'You want to go back, and there is nothing to go back to'],
      [/guess a cell of its own/, 'You are asked for 4%, and one of the five formulas stays at 5%'], [/in parentheses/, 'A reader misses the small minus sign in front of a loss'], [/only where it changes the answer/, 'There are three hundred lines, and most of them do nothing'],
    ]);
    matched('format/rules', 2, [
      [/two tax rates/, 'Keep all the inputs in one place'], [/2027 on one sheet and 2028/, 'Keep each year in the same column on every sheet'], [/typed a number over the formula/, 'Use one formula for the whole row'], [/took \d\d,000 for dollars/, 'Write the units at the top of every sheet'],
      [/The client asks why/, 'Put a source beside every input'], [/the only sign of it is in row/, 'Put the checks at the top of the first sheet'], [/can’t get the old model back/, 'Save a new version before a big change'],
      [/old rate inside them/, 'Give every guess a cell of its own'], [/minus sign is so thin/, 'Put negative numbers in parentheses'], [/one of them is for coffee/, 'Add a line only where it changes the answer'],
    ]);
  });
  it('the number that doesn’t fit the others', () => {
    // Sales, EBITDA, price and the three ratios between them. Each is taken out in turn: can another value make all three ratios true?
    const seen = new Set<string>(), odd = (t: Exercise): string => {
      const labels = (t.show ?? []).flatMap((b) => (b.type === 'table' ? b.rows.map((r) => String(r[0])) : [])), [s1, e, p, m, x, y] = table(t).map((r) => r[0]), eq = (a: number, b: number): boolean => Math.abs(a / b - 1) < 0.004, blame: string[] = [];
      expect(labels).toEqual(['Sales', 'EBITDA', 'Price', 'EBITDA margin', 'Price to EBITDA', 'Price to sales']);
      if (eq(e / m, p / y) && eq(p / e, x)) blame.push('Sales');
      if (eq(s1 * m, p / x) && eq(p / s1, y)) blame.push('EBITDA');
      if (eq(e * x, s1 * y) && eq(e / s1, m)) blame.push('Price');
      if (eq(p / e, x) && eq(p / s1, y)) blame.push('EBITDA margin');
      if (eq(e / s1, m) && eq(p / s1, y)) blame.push('Price to EBITDA');
      if (eq(e / s1, m) && eq(p / e, x)) blame.push('Price to sales');
      expect(blame.length, `${page(t)}: ${blame.join(', ')}`).toBe(1);
      seen.add(blame[0]);
      return option(t, new RegExp(`^${blame[0]}, `));
    };
    chosen('format/fit', 1, odd, 80);
    expect([...seen].sort()).toEqual(['EBITDA margin', 'Price to EBITDA', 'Price to sales']);
    seen.clear();
    chosen('format/fit', 2, odd, 80);
    expect([...seen].sort()).toEqual(['EBITDA', 'Price', 'Sales']);
  });
  it('since when a balance sheet is off', () => {
    const steps = (t: Exercise): [year: number, size: number][] => { const r = table(t)[0]; return r.flatMap((v, i) => (v !== (i ? r[i - 1] : 0) ? [[i + 1, Math.abs(v - (i ? r[i - 1] : 0))] as [number, number]] : [])); };
    same('format/check', 1, (t) => { const all = steps(t); expect(all.length).toBe(1); expect(all[0][0], 'it is carried along for a year at least').toBeLessThan(5); return [all[0][0], all[0][1], all[0][1] / 2]; });
    same('format/check', 2, (t) => { const all = steps(t); expect(all.length).toBe(2); return all.flat(); });
  });
  it('what rounding can explain', () => {
    // Half of the last digit for each number that was rounded. The 100% was not.
    for (const level of [1, 2] as const) for (const t of cases('format/rounding', level, 80)) if (t.kind === 'sort') {
      expect(t.cards.map((c) => c.bin).sort()).toEqual(['mistake', 'mistake', 'round', 'round']);
      for (const c of t.cards) {
        const [parts, whole] = String(c.text).split('. Total: ').map(numbers), gap = Math.abs(sum(parts) - whole[0]), most = level === 1 ? 0.005 * parts.length : 0.05 * (parts.length + 1);
        expect(gap, String(c.text)).toBeGreaterThan(1e-9);
        // Nothing near the line: a gap that rounding could only just explain would be a matter of opinion
        expect(gap < 0.75 * most || gap > 1.5 * most, String(c.text)).toBe(true);
        expect(c.bin, String(c.text)).toBe(gap < most ? 'round' : 'mistake');
        near(numbers(/add up to (\S+?),? /.exec(String(c.why) + ' ')![1])[0], sum(parts), 'the sum that the card explains');
      }
    }
  });

  hand('format/ink', 1, 0, ['`=Income!D30`', '`=D5/C5-1`', '$126.5m'], ['green', 'black', 'black', 'blue', 'blue', 'green']);
  hand('format/ink', 2, 0, ['`=B14/12`', '`=D18*25%`', '`=E7-E8-0.8`'], ['black', 'split', 'split', 'green', 'blue', 'black']);
  hand('format/adds', 1, 0, ['Seats 14 70 69 153', 'Tables 16 67 24 107', 'Lamps 87 68 70 215', 'Total 107 205 163 475'], [87, 77]);
  hand('format/adds', 2, 0, ['Pumps 268 210 256 734', 'Valves 204 367 160 731', 'Repairs 351 187 282 830', 'Total 823 764 698 2285'], [830, 820]);
  hand('format/rules', 1, 0, ['Garrowby Pet Supply', 'Write the units'], ['the wrong year', 'a factor of a thousand', 'In the spring', 'asked for 4%', 'A strange cell']);
  hand('format/rules', 2, 0, ['Edgerly Home Health', '24,000 for dollars'], ['Write the units', 'Put the checks', 'Keep all the inputs', 'Give every guess', 'Put a source']);
  hand('format/fit', 1, 0, ['Sales $236m', 'EBITDA $59m', 'Price $590m', 'EBITDA margin 30%'], ['EBITDA margin, 30%']);
  hand('format/fit', 2, 0, ['Sales $216m', 'EBITDA $48m', 'Price $336m', 'EBITDA margin 20%', 'Price to EBITDA 7x', 'Price to sales 1.4x'], ['Sales, $216m']);
  hand('format/check', 1, 0, ['Difference 0 0 6 6 6'], [3, 6, 3]);
  hand('format/check', 2, 0, ['Difference -11 3 3 3 3'], [1, 11, 2, 14]);
  hand('format/rounding', 1, 0, ['10%, 25%, 15%, 19%, 32%', '20%, 56%, 11%, 9%'], ['round', 'round', 'mistake', 'mistake']);
  hand('format/rounding', 2, 0, ['$27.6m, $5.6m, $9.8m. Total: $41.2m', '$5.7m, $9.7m, $37.3m. Total: $52.6m'], ['mistake', 'mistake', 'round', 'round']);
});

// ------------------------------------------------------------------------------------------------ writing to people who are busy

const MONEY = String.raw`\$([\d.]+)m`;
/** The day of a year, from "March 14", by the calendar of a year with 365 days. */
const dayOf = (text: string): number => { const t = Date.parse(`${text} 2026 UTC`); if (Number.isNaN(t)) throw new Error(`no date in "${text}"`); return Math.round(t / 86_400_000); };

describe('writing', () => {
  it('what can go', () => {
    const who = [/^I’m a (?:sophomore|junior) studying/, /^I study \w+ in/], why = [/^I read about the sale of/, /^Your firm sold/], what = [/^Could I ask you about it/, /^Would you have \w+ minutes for a call/], when = [/^I’m free \w+day and \w+day after/, /^\w+day and \w+day after \w+ would work/];
    sorted('email/cut', 1, {
      stays: [...who, ...why, ...what, ...when],
      goes: [/finds you well|wonderful weekend/, /followed your career|admired your work/, /how busy you must be|feel free to ignore/, /attached my resume/, /My GPA/, /hard worker|good under pressure/, /fascinated me|dreamed of/, /one of the finest/, /love to learn more|grateful for any advice/, /other bankers this week/],
    });
    // Each of the four jobs is done, and done once, so that nothing on the page has to do two
    for (const t of cases('email/cut', 1, 80)) if (t.kind === 'sort') for (const job of [who, why, what, when]) expect(t.cards.filter((c) => job.some((re) => re.test(String(c.text)))).length, page(t)).toBe(1);
    const need = [/need your OK by|Could you OK/], change = [/^EBITDA (?:is|goes from)/], price = [/off the price|the price drops by/], pages = [/^Pages [\d, and]+ (?:change|are new)/];
    sorted('email/cut', 2, {
      stays: [...need, ...change, ...price, ...pages],
      goes: [/going through the client’s new file/, /working on this since/, /As you may remember/, /has \d+ tabs/, /mistake was in our own model/, /Sorry to bother|really sorry/, /numbers have moved|a few changes/, /any thoughts|how you would like to proceed/, /hope the meeting/, /took me a while/],
    });
    for (const t of cases('email/cut', 2, 80)) if (t.kind === 'sort') {
      for (const job of [need, change, price, pages]) expect(t.cards.filter((c) => job.some((re) => re.test(String(c.text)))).length, page(t)).toBe(1);
      const [was, now] = pick(t.prompt, new RegExp(`from ${MONEY} to ${MONEY}`)), line = String(t.cards.find((c) => /price/.test(String(c.text)))!.text), [times, off] = pick(line, new RegExp(`(\\d+) times EBITDA.*?${MONEY}`));
      near(off, (was - now) * times, line);
    }
  });
  it('what a changed number does to the price', () => {
    same('email/price', 1, (t) => { const [now, was, times] = pick(t.prompt, new RegExp(`EBITDA is ${MONEY}, and it was ${MONEY}\\. .*? at (\\d+) times EBITDA`)); return [Math.abs(was - now), Math.abs(was * times - now * times)]; });
    // Both prices per share from the top, and then the distance between them
    same('email/price', 2, (t) => { const [now, was, times, debt, shares] = pick(t.prompt, new RegExp(`EBITDA is ${MONEY}, and it was ${MONEY}\\. .*? takes (\\d+) times EBITDA, less ${MONEY} of net debt, and divides by (\\d+) million shares`)), worth = (e: number) => (e * times - debt) / shares; return [Math.abs(was - now) * times, Math.abs(worth(was) - worth(now)), worth(now)]; });
    for (const level of [1, 2] as const) for (const t of cases('email/price', level)) if (t.kind === 'number') { const [now, was] = pick(t.prompt, new RegExp(`EBITDA is ${MONEY}, and it was ${MONEY}`)); for (const f of t.fields) if (/ by$/.test(f.label)) expect(f.label).toMatch(now < was ? /falls by$/ : /rises by$/); }
  });
  it('the subject line', () => {
    chosen('email/subject', 1, says([
      [/She has never heard of you/, /^Student in .*, question about the sale of/], [/has changed its results/, /EBITDA is .*, not .*OK to send at/], [/which is later than promised/, /pages at .*, because the client’s file comes at/], [/a copy to keep/, /for your files$/], [/The lawyers can only come/, /can we move \w+day’s call from .* to/],
    ]), 80);
    chosen('email/subject', 2, says([
      [/Three things are new/, /EBITDA cut to .*, need your OK by/], [/went to the client an hour ago/, /of the book we sent is wrong/], [/confidentiality agreement/, /^Project \w+: confidentiality agreement, please sign by/], [/one email to Dana and Theo/, /Dana, page \d+ by .* Theo, page \d+ by/], [/one more has dropped out/, /one buyer is out, \w+ left/], [/what its company could sell for/, /OK to tell the client/],
    ]), 80);
    // The right line has the numbers of the question in it, and the right way around
    for (const t of cases('email/subject', 1, 80)) if (t.kind === 'choice' && /has changed its results/.test(t.prompt)) { const [now, was] = pick(t.prompt, new RegExp(`EBITDA is ${MONEY}, and it was ${MONEY}`)); expect(option(t, /OK to send/)).toContain(`EBITDA is $${now}m, not $${was}m`); }
    for (const t of cases('email/subject', 2, 80)) if (t.kind === 'choice' && /an hour ago/.test(t.prompt)) { const [says, should] = pick(t.prompt, new RegExp(`says ${MONEY} for the whole company\\. It should say ${MONEY}`)); expect(option(t, /is wrong/)).toContain(`$${should}m and not $${says}m`); }
    const left = ['one', 'two', 'three', 'four', 'five'];
    for (const t of cases('email/subject', 2, 80)) if (t.kind === 'choice' && /dropped out/.test(t.prompt)) expect(option(t, /is out/)).toContain(`${left[left.indexOf(/thinks that (\w+) buyers/.exec(t.prompt)![1]) - 1]} left`);
  });
  it('what comes first', () => {
    ordered('email/order', 1, [/^You read that her firm/, /first email of five|could you have fifteen minutes/, /two lines in the same thread|one short reminder/, /at three|offers you a time/, /The evening before the call|The night before you talk/, /thank her for picking up|She picks up/, /two minutes left|Before you hang up/, /the evening of the call|A few hours after the call/, /The day after the call|The next morning/, /Two months later|In the next season/]);
    ordered('email/order', 2, [/^Could you OK|^OK to send/, /^EBITDA/, /off the price|^The price drops/, /^It is on pages|^Pages/, /say yes|it is a yes/]);
    for (const t of cases('email/order', 2)) if (t.kind === 'order') { const text = t.items.join(' '), [ok] = pick(text, /(?:by|at) (\d+) p\.m\.\?/), [printer] = pick(text, /printer.*?(\d+) p\.m\./), a = pick(String(t.items[1]), new RegExp(`${MONEY}.*?${MONEY}`)), [times] = pick(text, /(\d+) times EBITDA/), [off] = pick(String(t.items[2]), new RegExp(MONEY)); expect(ok, text).toBeLessThan(printer); near(off, Math.abs(a[0] - a[1]) * times, text); }
  });
  it('when to write again, by the calendar', () => {
    const DATE = String.raw`((?:January|February|March|April|May|June|July|August|September|October|November|December) \d+)`, seen = new Set<string>();
    for (const level of [1, 2] as const) for (const t of cases('email/again', level, 80)) if (t.kind === 'sort') {
      const today = dayOf(new RegExp(`^It is ${DATE}\\.`).exec(t.prompt)![1]), ago = (text: string) => today - dayOf(text);
      for (const c of t.cards) {
        const text = String(c.text), both = new RegExp(`^You wrote to .* on ${DATE} and sent a reminder on ${DATE}\\. No answer\\.$`).exec(text), once = new RegExp(`^You wrote to .* on ${DATE}\\. No answer\\.$`).exec(text), talked = new RegExp(`^You talked to .* on ${DATE}, and said thank you`).exec(text);
        const kind = both ? 'both' : once ? 'once' : talked ? 'talked' : /this morning|today at noon|wrote back/.test(text) ? 'today' : 'none';
        expect(kind, text).not.toBe('none');
        seen.add(kind);
        if (both) expect(ago(both[1]) - ago(both[2]), `${text} The first reminder comes after a week`).toBeGreaterThanOrEqual(7);
        // Two months are 59 to 62 days. No card lies near them.
        if (talked) { const d = ago(talked[1]); expect(d <= 45 || d >= 63, text).toBe(true); expect(/followed the advice/.test(text), text).toBe(d >= 63); }
        const want = kind === 'today' ? 'write' : both ? (ago(both[2]) >= 7 ? 'stop' : 'wait') : once ? (ago(once[1]) >= 7 ? 'write' : 'wait') : ago(talked![1]) >= 63 ? 'write' : 'wait';
        expect(c.bin, `${t.prompt} ${text}`).toBe(want);
        for (const m of String(c.why).matchAll(/(\d+) days/g)) expect(Number(m[1]), `${text} ${c.why}`).toBe(ago((both ? both[2] : once ? once[1] : talked![1])));
        for (const m of String(c.why).matchAll(new RegExp(`(?:due on|Give it until) ${DATE}`, 'g'))) expect(dayOf(m[1]) - dayOf(both ? both[2] : once![1]), text).toBe(7);
      }
      expect(String(t.hints![1])).toContain('Seven days ago was');
      expect(ago(new RegExp(DATE).exec(String(t.hints![1]))![1])).toBe(7);
    }
    expect([...seen].sort()).toEqual(['both', 'once', 'talked', 'today']);
  });
  it('what is wrong with the email', () => {
    const count = ['no', 'one', 'two', 'three', 'four', 'five'], seen = new Set<string>();
    const flaw = (t: Exercise): string => {
      const text = page(t).split(' | '), line = (start: string) => text.find((x) => x.startsWith(`${start} `))!.slice(start.length + 1), body = line('Text'), subject = line('Subject');
      const [now, was, times, price] = pick(body, new RegExp(`EBITDA is ${MONEY}, and it was ${MONEY}\\. At (\\d+) times EBITDA, the price falls by ${MONEY}`)), said = pick(subject, new RegExp(`cut by ${MONEY}`))[0], pages = /(\w+) pages change: ([\d, and]+)\./.exec(body)!, version = /in version (\d+), attached/.exec(body)![1];
      const off = (a: number, b: number) => Math.abs(a - b) > 1e-9;
      const found = [
        !body.startsWith('Renata, ') && 'It greets the wrong person', line('To') !== 'Renata Cruz' && 'It goes to somebody who must not read it', line('Attached') !== `Book, version ${version}` && 'The file isn’t the one that the text promises',
        minutes(subject) > minutes(body.slice(body.indexOf('printer'))) && 'The answer would come too late', off(said, was - now) && 'The subject line has a different change in EBITDA than the text', off(price, (was - now) * times) && 'The change in the price is worked out wrong',
        count.indexOf(pages[1].toLowerCase()) !== numbers(pages[2]).length && 'The number of pages doesn’t fit the list of pages',
      ].filter((x): x is string => typeof x === 'string');
      expect(found.length, `${page(t)}: ${found.join(', ')}`).toBe(1);
      seen.add(found[0]);
      return found[0];
    };
    chosen('email/before', 1, flaw, 80);
    expect(seen.size).toBe(5);
    seen.clear();
    chosen('email/before', 2, flaw, 80);
    expect(seen.size).toBe(5);
  });
  it('what has to be said out loud', () => {
    for (const t of cases('email/say', 1)) if (t.kind === 'recall') {
      const said = String(t.solution.say), given = (re: RegExp) => { for (const b of t.show ?? []) if (b.type === 'facts') { const f = b.items.find((i) => re.test(i.label)); if (f) return String(f.value); } throw new Error(`no ${re}`); };
      const [, year, city] = /^an? (\w+) in (.+)$/.exec(given(/^You are$/))!;
      for (const part of [year, city, given(/^You study/), given(/firm sold$/), given(/^The buyer/), given(/^You are free/)]) expect(said).toContain(part);
      expect(said).toMatch(/fifteen-minute call/);
    }
    for (const t of cases('email/say', 2)) if (t.kind === 'recall') {
      const was = fact(t, /before$/), now = fact(t, /now$/), [times] = pick(page(t), /(\d+) times EBITDA/), off = Math.round((was - now) * times * 10) / 10, printer = minutes(page(t).split('The printer gets the book at')[1]), said = String(t.solution.say), points = t.points.filter((p) => p.must).map((p) => String(p.text)).join(' ');
      for (const text of [said, points]) { expect(text).toContain(`$${now}m, and it was $${was}m`); expect(text).toContain(`$${off}m off the price`); }
      expect(minutes(said.slice(said.indexOf('OK by')))).toBe(printer - 60);
    }
  });

  hand('email/cut', 1, 0, ['I’m free Tuesday and Friday after three.', 'whose firm sold Larkhollow Pet Supply'], ['goes', 'stays', 'goes', 'stays', 'stays', 'goes', 'stays', 'goes']);
  hand('email/cut', 2, 0, ['from $28.6m to $25.4m', 'At 7 times EBITDA, that takes $22.4m off the price.'], ['stays', 'stays', 'stays', 'goes', 'goes', 'goes', 'goes', 'stays']);
  hand('email/price', 1, 0, ['EBITDA is $9.9m, and it was $9.4m', '8 times'], [0.5, 4]);
  hand('email/price', 2, 0, ['EBITDA is $38.6m, and it was $39.8m', '11 times EBITDA, less $55m', '15 million shares'], [13.2, 0.88, 24.64]);
  hand('email/subject', 1, 0, ['Version 9 of the Project Willow book', 'She has nothing to do.'], ['Project Willow: version 9 of the book, as sent to the client']);
  hand('email/subject', 2, 0, ['$350m to $410m', 'about lunch'], ['OK to tell the client $350m to $410m? Need it by 2 p.m.']);
  hand('email/order', 1, 0, ['Kestwick Cloud'], ['She offers you a time', 'thank her for picking up', 'Before you hang up', 'A few hours after the call', 'her old boss', 'In the next season']);
  hand('email/order', 2, 0, ['Project Willow'], ['Could you OK the new pages by 4 p.m.?', 'EBITDA goes from $18.3m to $16.9m', 'The price drops by $12.6m', 'It is on pages 5, 7, and 14', 'the printer has the book at 5 p.m.']);
  hand('email/again', 1, 0, ['It is September 20.', 'on September 13. No answer.', 'on September 8 and sent a reminder on September 17'], ['write', 'wait', 'stop', 'stop', 'write', 'wait']);
  hand('email/again', 2, 0, ['It is April 8.', 'on January 20', 'on March 20 and sent a reminder on March 29'], ['write', 'write', 'write', 'wait', 'wait', 'stop']);
  hand('email/before', 1, 0, ['Two pages change: 7, 11, and 17.', 'EBITDA is $32.2m, and it was $33.7m', 'falls by $13.5m'], ['The number of pages']);
  hand('email/before', 2, 0, ['Five pages change: 8, 11, 12, and 14.', 'EBITDA is $24.5m, and it was $26.4m', 'falls by $11.4m'], ['The number of pages']);
  hand('email/say', 1, 0, ['You are a sophomore in Baton Rouge', 'You study accounting', 'Edgerly Controls', 'an investment firm'], ['who you are', 'the sale of Edgerly Controls', 'a call', 'times', 'Leave out the resume']);
  hand('email/say', 2, 0, ['EBITDA before 11.9', 'EBITDA now 10.3', '6 times EBITDA', 'at 6 p.m.'], ['EBITDA is $10.3m, and it was $11.9m', '$9.6m off the price', 'before 6 p.m.', 'second warehouse', '9, 11, and 15']);
});

// ------------------------------------------------------------------------------------------------ the sentences around the numbers

/** The answer in a sentence, and the one to say out loud, have the numbers of the blanks in the right places. A # is a number, and `a` holds the blanks in the order of the page. */
const LINES: [id: string, level: 1 | 2 | 3, where: 'answer' | 'say', sentence: (a: number[]) => string, want: (a: number[]) => number[]][] = [
  ['role/hours', 1, 'answer', () => '^# hours? do(?:n’t|esn’t) fit', (a) => [a[3]]], ['role/hours', 1, 'say', () => 'Together that is # hours, and I have # good ones before then\\.', (a) => [a[2], a[1]]],
  ['role/hours', 2, 'answer', () => '^# pages?\\.', (a) => [a[3]]], ['role/hours', 2, 'say', () => 'come to # minutes, and I have #\\. I am # minutes over, so I need somebody to take # page', (a) => a],
  ['role/mistake', 2, 'answer', () => 'It shows #x, and it should show #x', (a) => [a[1], a[2]]], ['role/mistake', 2, 'say', () => 'on page \\d+ from #x to #x', (a) => [a[1], a[2]]],
  ['role/mistake', 3, 'answer', () => 'The page says # and should say #\\. EBITDA is # too \\w+, and the price is # too', (a) => a], ['role/mistake', 3, 'say', () => 'per share says #, and it should be #\\. That is # too', (a) => [a[0], a[1], a[3]]],
  ['docs/quarter', 1, 'answer', () => '^#m, which is # of the year', (a) => a], ['docs/quarter', 1, 'say', () => 'less #m, so #m\\.$', (a) => [(a[0] / a[1]) * (1 - a[1]), a[0]]],
  ['docs/quarter', 2, 'answer', () => '^The fourth quarter \\w+ #, from #m to #m', (a) => [a[2], a[1], a[0]]], ['docs/quarter', 2, 'say', () => 'the last quarter \\w+ #', (a) => [a[2]]],
  ['docs/guess', 1, 'answer', () => '^About #m', (a) => [a[1]]], ['docs/guess', 1, 'say', () => 'about # for each person, .* guess roughly #m', (a) => [a[0] * 1000, a[1]]],
  ['docs/guess', 2, 'answer', () => '^Sales of #m to #m, and EBITDA of #m to #m', (a) => a], ['docs/guess', 2, 'say', () => 'sales of #m to #m, and at an? # margin, EBITDA of #m to #m', (a) => [a[0], a[1], a[2] / a[0], a[2], a[3]]],
  ...([1, 2] as const).flatMap((level): (typeof LINES)[number][] => [
    ['excel/total', level, 'answer', (a) => (a[0] === a[1] ? '^Both are #\\.' : '^It shows #, and the real total is #\\.'), (a) => (a[0] === a[1] ? [a[0]] : a)], ['excel/total', level, 'say', (a) => (a[0] === a[1] ? 'I’d expect #, and that is right' : 'I’d expect #, and it should be #\\.'), (a) => (a[0] === a[1] ? [a[0]] : a)],
    ['format/adds', level, 'answer', () => 'says #, and it should say #\\.$', (a) => a], ['format/adds', level, 'say', () => 'is off by #, and so is .* It says #, and it should be #\\.', (a) => [Math.abs(a[0] - a[1]), ...a]],
  ]),
  ['excel/dollars', 3, 'answer', () => 'C6 shows # and should show #\\. C7 shows # and should show #\\.', (a) => a],
  ['excel/lookup', 1, 'answer', () => '^# and #\\.$', (a) => a], ['excel/lookup', 1, 'say', () => ', #\\. The other one .* That’s #\\.$', (a) => a],
  ['excel/lookup', 2, 'answer', () => 'brings back #, .* still brings back #\\.$', (a) => a], ['excel/lookup', 2, 'say', () => 'so it gives #\\. .* still gives #\\.', (a) => a],
  ['excel/lookup', 3, 'answer', () => 'brings back #, which belongs to .*, in row #\\.$', (a) => [a[1], a[0]]], ['excel/lookup', 3, 'say', () => 'gives me its \\w+, #\\.', (a) => [a[1]]],
  ['excel/sides', 3, 'answer', () => 'should show #m, and it shows #m', (a) => a], ['excel/sides', 3, 'say', () => 'check that it says #m', (a) => [a[0]]],
  ['format/check', 1, 'answer', () => '^Year #\\. Look for #m that is missing, and then for #m with the wrong sign', (a) => a], ['format/check', 1, 'say', () => 'start in year #, .* an? #m line .* for #m with the wrong sign', (a) => a],
  ['format/check', 2, 'answer', () => '^#m in year #, and another #m in year #', (a) => [a[1], a[0], a[3], a[2]]], ['format/check', 2, 'say', () => 'In year # it goes to #m, and in year # it moves by another #m', (a) => a],
  ['email/price', 1, 'answer', () => 'by #m\\.$', (a) => [a[1]]], ['email/price', 1, 'say', () => 'makes the price #m (?:lower|higher)', (a) => [a[1]]],
  ['email/price', 2, 'answer', () => 'by #, to #\\.$', (a) => [a[1], a[2]]], ['email/price', 2, 'say', () => 'per share # (?:lower|higher), so it is now #\\.', (a) => [a[1], a[2]]],
];
describe('what the answer says in words', () => {
  it.each(LINES)('%s %i: %s', (id, level, where, sentence, want) => {
    for (const t of cases(id, level)) {
      const a = asked(t), text = String(t.solution[where]), found = new RegExp(sentence(a).replaceAll('#', String.raw`(?:about )?-?\$?([\d,]+(?:\.\d+)?%?)`)).exec(text);
      if (!found) throw new Error(`"${text}" does not fit ${sentence(a)}`);
      found.slice(1).forEach((x, i) => near(Number(x.replace(/[,%]/g, '')) / (x.endsWith('%') ? 100 : 1), Math.abs(want(a)[i]), text));
    }
  });
});

everyDrill({ sums: 700 });
