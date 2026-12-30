/** Which twelve months: the last ones, the next ones, and the same ones for every company on the page. */
import { cap } from '~/core/fmt';
import { calendarize, ltm, ntm } from '~/finance/multiples';
import { companyName, companyNames, drill, fact, facts, solution, step, trap, type Draft, type Drill, type Rng } from '~/drills/kit';
import { $, ask, blank, cardSteps, clean, deal, draw, num, places, times, whole, type Card } from './_kit';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const span = (k: number): string => `January to ${MONTHS[k - 1]}`;
const NUMBER = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const mo = (k: number): string => `${NUMBER[k]} month${k === 1 ? '' : 's'}`;

const DATES: Card[] = [
  ['Revenue', 'year', 'It builds up day by day, so you need a full year of it.'], ['EBITDA', 'year', 'It builds up over a year, so you roll it forward each quarter.'], ['Capital spending', 'year', 'It is what was spent over a period.'],
  ['Net income', 'year', 'It is what was earned over a period, so take the last twelve months.'], ['Free cash flow', 'year', 'It is cash that came in over a period.'], ['D&A', 'year', 'It is a cost of a whole year of wear.'], ['Interest expense', 'year', 'Interest is paid for a period. The debt itself is an amount on one date.'], ['Stock pay', 'year', 'It is a cost that builds up over the year, like wages.'],
  ['Cash', 'date', 'It is what is in the bank on one day. Adding up balances would count the same money again.'], ['Debt', 'date', 'It is what is owed on one day, so take the latest balance sheet.'], ['Diluted shares', 'date', 'Count them as they are now, at today’s share price.'], ['Preferred stock', 'date', 'It is an amount on the balance sheet, so take the latest one.'],
  ['Share price', 'date', 'Use today’s. Enterprise value is always as of today.'], ['Noncontrolling interest', 'date', 'It is an amount on the balance sheet, so take the latest one.'], ['Inventory', 'date', 'It is what lies in the warehouse on one day.'],
];

/** Last fiscal year, this year so far, and the same months of last year. */
interface Window { k: number; full: number; now: number; then: number }
const windowOf = (r: Rng): Window => { const k = r.pick([3, 6, 9]), full = r.step(60, 400, 10), then = Math.round((full * k * r.float(0.85, 1.15)) / 60) * 5; return { k, full, then, now: Math.round((then * r.float(0.85, 1.3)) / 5) * 5 }; };
const lastTwelve = (w: Window): number => ltm({ fiscalYear: w.full, thisYear: w.now, lastYear: w.then }).value;
const sane = (w: Window): boolean => w.now !== w.then && w.then > 0 && w.then < w.full * 0.95;

export const drills: Drill[] = [
  drill('val.ltm/which-date', 'Choose a year or a date', [1], (rng) => {
    const cards = deal(rng, DATES, { year: 3, date: 3 });
    return {
      kind: 'sort', prompt: 'You bring a comps page up to date after a new quarterly report. Which of these do you add up over the last twelve months, and which do you take from the latest date?',
      bins: [{ id: 'year', label: 'Last twelve months' }, { id: 'date', label: 'Latest date' }], cards,
      hints: ['Does it build up over time, or is it an amount you can count on one day?', 'What comes from the income statement or the cash flow statement builds up. What is on the balance sheet is one day.'],
      solution: solution('Add up what builds up over a year. Take balances and prices from the latest date.', cardSteps(cards), 'Flows get twelve months. Balances get the latest date.', 'Revenue, EBITDA and capex build up over a period, so I take the last twelve months. Cash, debt and the share count are balances, so I take the latest ones.'),
      seconds: 45,
    };
  }),

  drill('val.ltm/build', 'Build the last twelve months', [1, 2, 3], (rng, level): Draft => {
    const name = companyName(rng);
    if (level === 1) {
      const w = draw(rng, windowOf, sane), r = ltm({ fiscalYear: w.full, thisYear: w.now, lastYear: w.then });
      return {
        kind: 'number', prompt: `${name} made ${$(w.full)} of EBITDA last year. From ${span(w.k)} this year it made ${$(w.now)}, against ${$(w.then)} in the same months last year. What is its EBITDA over the last twelve months?`,
        fields: [blank('ltm', 'EBITDA, last twelve months', r.value, 'usdm', { decimals: 0, traps: [
          trap(w.full + w.now, `That is a year and ${mo(w.k)}. Take off the same months of last year.`), trap((w.now * 12) / w.k, 'You stretched this year so far to a full year. That guesses months for which you have real figures.'),
          trap(w.full - w.now + w.then, 'The wrong way round. The new months go in, and the old ones come out.'), trap(w.full, `That is last year as printed. ${cap(mo(w.k))} of it are more than a year old.`),
        ] })],
        hints: ['Picture a window twelve months wide. New months come in at one end, and old ones drop out at the other.', `The full year already has ${span(w.k)} of last year in it. Those are the months that drop out.`],
        solution: solution(`${$(r.value)}.`, [step('Start with the last full year.'), step(`Add ${span(w.k)} of this year, and take off the same months of last year.`, `${$(w.full)} + ${$(w.now)} - ${$(w.then)} = ${$(r.value)}`), step(`What is left is ${mo(12 - w.k)} of last year and ${mo(w.k)} of this year.`)], 'Last full year, plus this year so far, less the same months of last year.', `I take last year’s ${$(w.full)}, add ${$(w.now)} for this year so far, and take off ${$(w.then)} for the same months last year. That is ${$(r.value)}.`),
        seconds: 45,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => {
        const e = windowOf(r), margin = r.pick([10, 12.5, 15, 16, 20, 25, 30]) / 100, whole12 = Math.round(lastTwelve(e) / margin), full = Math.round((whole12 * r.float(0.88, 1.02)) / 10) * 10, then = Math.round((full * e.k * r.float(0.92, 1.08)) / 120) * 10;
        return { e, margin, m: r.step(6, 14, 0.5), sales: { k: e.k, full, then, now: whole12 - full + then } };
      }, (v) => {
        const e = lastTwelve(v.e), s = lastTwelve(v.sales), up = v.sales.now / v.sales.then, fair = (['full', 'now', 'then'] as const).every((p) => Math.abs(v.e[p] / v.sales[p] / v.margin - 1) < 0.35);
        return sane(v.e) && sane(v.sales) && v.sales.now % 5 === 0 && up > 0.93 && up < 1.4 && fair && whole(e * v.m) && clean(0.05, (e * v.m) / s);
      });
      const { e: w, sales } = v, e = lastTwelve(w), s = lastTwelve(sales), ev = e * v.m, LONG = 'That is longer than a year. The same months of last year still have to come off.';
      const column = (x: Window) => ask(lastTwelve(x), 'usdm', { decimals: 0, traps: [trap(x.full + x.now, LONG), trap(x.full - x.now + x.then, 'The wrong way round. The new months go in, and the old ones come out.'), trap(x.full, 'That is last year as printed.')] });
      const over = (x: Window) => ask(ev / lastTwelve(x), 'x', { decimals: 2, traps: [trap(ev / x.full, 'That is on last year. Use the last twelve months.'), trap(ev / (x.full + x.now), 'What you divided by is longer than a year.'), trap(lastTwelve(x) / ev, 'Upside down. Enterprise value goes on top.')] });
      const down = (x: Window): string => `${$(x.full)} + ${$(x.now)} - ${$(x.then)} = ${$(lastTwelve(x))}`;
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, head: ['$ in millions', 'Revenue', 'EBITDA'],
        prompt: `${name} has an enterprise value of ${$(ev)}. Roll its revenue and its EBITDA forward to the last twelve months, and work out both multiples.`,
        rows: [
          { label: 'Last fiscal year', cells: [sales.full, w.full] }, { label: `${span(w.k)}, this year`, cells: [sales.now, w.now] }, { label: `${span(w.k)}, last year`, cells: [sales.then, w.then] },
          { label: 'Last twelve months', total: true, cells: [column(sales), column(w)] }, { label: 'Enterprise value over that', cells: [over(sales), over(w)] },
        ],
        hints: ['Down each column: first line, plus the second, less the third.', `Revenue comes to ${$(s)}.`],
        solution: solution(`${times(ev / s)} revenue, and ${times(v.m)} EBITDA.`, [step('Down the revenue column.', down(sales)), step('Down the EBITDA column, with the same months.', down(w)), step('Enterprise value over revenue.', `${$(ev)} / ${$(s)} = ${times(ev / s)}`), step('And over EBITDA.', `${$(ev)} / ${$(e)} = ${times(v.m)}`)],
          'Roll every line forward the same way, and put today’s value over it.', `The last twelve months come to ${$(s)} of revenue and ${$(e)} of EBITDA, so it trades at ${times(ev / s)} revenue and ${times(v.m)} EBITDA. On last year’s ${$(w.full)} it would look like ${times(ev / w.full)}.`),
        seconds: 110,
      };
    }
    const v = draw(rng, (r) => { const w = windowOf(r), inside = r.chance(0.5), month = inside ? r.int(w.k + 1, 12) : r.int(1, w.k); return { w, inside, month, cost: r.step(10, 40, 5), m: r.step(6, 12, 0.5) }; }, (v) => { const e = lastTwelve(v.w) + (v.inside ? v.cost : 0); return sane(v.w) && v.cost < v.w.then * 0.35 && whole(e * v.m) && e % 5 === 0; });
    const { w } = v, raw = lastTwelve(w), e = raw + (v.inside ? v.cost : 0), ev = e * v.m, wrong = v.inside ? raw : raw + v.cost;
    return {
      kind: 'number', prompt: `${name} paid ${$(v.cost)} to settle a lawsuit in ${MONTHS[v.month - 1]} of last year, the first in its history. The cost is inside EBITDA. What is its EBITDA over the last twelve months without one-time costs, and what multiple does it trade at?`,
      show: [facts([fact('EBITDA, last year', w.full, 'usdm', 0), fact(`EBITDA, ${span(w.k)} this year`, w.now, 'usdm', 0), fact(`EBITDA, ${span(w.k)} last year`, w.then, 'usdm', 0), fact('Enterprise value', ev, 'usdm', 0)])],
      fields: [
        blank('e', 'EBITDA, last twelve months, cleaned up', e, 'usdm', { decimals: 0, traps: [
          v.inside ? trap(raw, `The ${$(v.cost)} from ${MONTHS[v.month - 1]} is still inside the twelve months. Put it back.`) : trap(raw + v.cost, `${MONTHS[v.month - 1]} of last year has dropped out of the twelve months, and the lawsuit went with it. There is nothing left to put back.`),
          trap(raw - v.cost, 'The cost has come off EBITDA already. Taking it off again counts it twice.'), trap(w.full + w.now + v.cost, 'That is longer than a year. Take off the same months of last year.'), trap(w.full + w.now, 'That is longer than a year. Take off the same months of last year.'), trap(w.full + v.cost, 'That is last year, cleaned up. The window has moved on since then.'),
        ] }),
        blank('m', 'EV/EBITDA', v.m, 'x', { traps: [trap(ev / wrong, v.inside ? 'That is with the lawsuit still inside EBITDA.' : 'You put the lawsuit back, and it is no longer inside the twelve months.'), trap(ev / w.full, 'That is on last year as printed.')] }),
      ],
      hints: [`Which months are in the last twelve? Is ${MONTHS[v.month - 1]} of last year one of them?`, `The window runs from ${MONTHS[w.k]} of last year to ${MONTHS[w.k - 1]} of this year.`],
      solution: solution(`${$(e)}, and ${times(v.m)}.`, [
        step('Roll the year forward.', `${$(w.full)} + ${$(w.now)} - ${$(w.then)} = ${$(raw)}`),
        v.inside ? step(`The window runs from ${MONTHS[w.k]} of last year to ${MONTHS[w.k - 1]} of this year. ${MONTHS[v.month - 1]} is inside it, so the lawsuit is still pulling EBITDA down. Put it back.`, `${$(raw)} + ${$(v.cost)} = ${$(e)}`) : step(`The window runs from ${MONTHS[w.k]} of last year to ${MONTHS[w.k - 1]} of this year. ${MONTHS[v.month - 1]} of last year is outside it. The cost sits in last year and in the months you took off, so it has gone already.`),
        step('Enterprise value over that.', `${$(ev)} / ${$(e)} = ${times(v.m)}`),
      ], 'Before you put a one-time cost back, check that its month is still inside the window.', v.inside ? `The lawsuit was in ${MONTHS[v.month - 1]}, which is still in the last twelve months, so I put the ${$(v.cost)} back. That gives ${$(e)} and ${times(v.m)}.` : `The lawsuit was in ${MONTHS[v.month - 1]} of last year, and that month has dropped out. So I add nothing back: ${$(e)}, and ${times(v.m)}.`),
      seconds: 100,
    };
  }),

  drill('val.ltm/year-end', 'Line up different year ends', [1, 2, 3], (rng, level): Draft => {
    if (level === 3) {
      const names = companyNames(rng, 2, rng.pick(['industrial', 'consumer', 'health', 'software', 'services'] as const)), target = rng.pick([6, 9]);
      const ends = rng.some([3, 6, 9, 12].filter((m) => m !== target), 2), peers = ends.map((end) => { const v = draw(rng, (r) => { const first = r.step(40, 240, 10); return { first, second: Math.round((first * r.float(1.05, 1.3)) / 10) * 10, m: r.step(7, 13, 0.5) }; }, (v) => { const e = calendarize({ yearEnd: end, first: v.first, second: v.second, target }).value; return whole(e) && v.second > v.first && whole(e * v.m) && clean(0.1, (e * v.m) / v.first); }); return { ...v, end, c: calendarize({ yearEnd: end, first: v.first, second: v.second, target }) }; });
      const ev = peers.map((p) => p.c.value * p.m), year = (end: number, next: boolean): string => { const back = end > target; return `${MONTHS[end - 1]} ${back ? (next ? 'this year' : 'last year') : next ? 'next year' : 'this year'}`; };
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, head: ['$ in millions', ...names.map((n) => n.split(' ')[0])],
        prompt: `Your client’s year ends in ${MONTHS[target - 1]}. ${names[0]} closes its books in ${MONTHS[ends[0] - 1]}, and ${names[1]} in ${MONTHS[ends[1] - 1]}. Put both on the twelve months to this ${MONTHS[target - 1]}, and work out their multiples.`,
        rows: [
          { label: 'First year ends in', cells: peers.map((p) => year(p.end, false)) }, { label: 'EBITDA, first year', cells: peers.map((p) => p.first) }, { label: 'EBITDA, the year after', cells: peers.map((p) => p.second) },
          { label: `EBITDA to this ${MONTHS[target - 1]}`, total: true, cells: peers.map((p) => ask(p.c.value, 'usdm', { decimals: 0, traps: [trap((p.c.months[1] * p.first + p.c.months[0] * p.second) / 12, 'You gave each year the other one’s months.'), trap(p.first, 'That is the first year as printed. Part of the twelve months lies in the year after.'), trap(p.second, 'That is the second year as printed. It has not all happened by then.')] })) },
          { label: 'Enterprise value', cells: ev },
          { label: 'EV/EBITDA', cells: peers.map((p, i) => ask(p.m, 'x', { traps: [trap(ev[i] / p.first, 'That is on the first year as printed.'), trap(ev[i] / p.second, 'That is on the year after.')] })) },
        ],
        hints: ['For each one, count how many of your client’s twelve months fall in its first year. The rest come from the year after.', `For ${names[0]}, ${mo(peers[0].c.months[0])} come from the first year and ${mo(peers[0].c.months[1])} from the next.`],
        solution: solution(`${names[0]} is at ${times(peers[0].m)}, and ${names[1]} at ${times(peers[1].m)}.`, peers.flatMap((p, i) => [
          step(`**${names[i]}.** Its first year ends ${mo(p.c.months[1])} before your client’s. So ${mo(p.c.months[0])} come from the first year, and ${mo(p.c.months[1])} from the next.`, `${p.c.months[0]}/12 * ${$(p.first)} + ${p.c.months[1]}/12 * ${$(p.second)} = ${$(p.c.value)}`), step('Enterprise value over that.', `${$(ev[i])} / ${$(p.c.value)} = ${times(p.m)}`),
        ]), 'Count the months that fall inside the window, and take that part of each year.', `I put both on the twelve months to ${MONTHS[target - 1]}. ${names[0]} then trades at ${times(peers[0].m)} and ${names[1]} at ${times(peers[1].m)}. This treats every month alike, so for a seasonal business I would use quarters.`),
        seconds: 170,
      };
    }
    const name = companyName(rng), v = draw(rng, (r) => { const first = r.step(40, 300, 10); return { end: r.pick([3, 6, 9]), first, second: Math.round((first * r.float(1.05, 1.35)) / 10) * 10, m: r.step(7, 14, 0.5) }; }, (v) => { const e = calendarize({ yearEnd: v.end, first: v.first, second: v.second }).value; return whole(e) && v.second > v.first && (level === 1 || (whole(e * v.m) && clean(0.1, (e * v.m) / v.first) && (e * v.m) / v.first - v.m >= 0.3)); });
    const c = calendarize({ yearEnd: v.end, first: v.first, second: v.second }), ev = c.value * v.m, month = MONTHS[v.end - 1], [a, b] = c.months, sum = `${a}/12 * ${$(v.first)} + ${b}/12 * ${$(v.second)} = ${$(c.value)}`;
    const cal = blank('e', 'EBITDA, this calendar year', c.value, 'usdm', { decimals: places(c.value), traps: [trap((b * v.first + a * v.second) / 12, `You gave each year the other one’s months. Only ${mo(a)} of this calendar year fall in the year that ends in ${month}.`), a !== b && trap((v.first + v.second) / 2, `Half and half is right only for a year that ends in June. This one ends in ${month}.`), trap(v.first, `That is the year to ${month} as printed. The rest of this calendar year is not in it.`), trap(v.second, `That is the year to next ${month}. Part of it falls in next year.`)] });
    const why = step(`Its year ends in ${month}. ${cap(mo(a))} of this calendar year fall in the year that ends then, and the other ${mo(b)} in the one after.`, sum);
    return {
      kind: 'number',
      prompt: level === 1 ? `Your client’s year ends in December. A peer, ${name}, closes its books in ${month}. It made ${$(v.first)} of EBITDA in the year to this ${month}, and should make ${$(v.second)} in the year to next ${month}. What is its EBITDA for this calendar year?` : `Your client and all of its peers close their books in December, except ${name}, which closes in ${month}. It made ${$(v.first)} of EBITDA in the year to this ${month}, and should make ${$(v.second)} in the year to next ${month}. Its enterprise value is ${$(ev)}. What is its EV/EBITDA as printed, and what is it on this calendar year?`,
      fields: level === 1 ? [cal] : [blank('was', `On the year to this ${month}`, ev / v.first, 'x', { traps: [trap(ev / v.second, `That is on the year to next ${month}.`)] }), blank('m', 'On this calendar year', v.m, 'x', { traps: [trap(ev / ((b * v.first + a * v.second) / 12), 'You gave each year the other one’s months.'), a !== b && trap(ev / ((v.first + v.second) / 2), `Half and half is right only for a year that ends in June. This one ends in ${month}.`), trap(ev / v.second, `That is on the year to next ${month}. Part of it falls in next year.`)] })],
      hints: [`How many months of this calendar year come before the end of ${month}?`, `${cap(mo(a))} from the first year, and ${mo(b)} from the next.`],
      solution: solution(level === 1 ? `${$(c.value)}.` : `${times(ev / v.first)} as printed, and ${times(v.m)} on this calendar year.`, level === 1 ? [why, step('This treats all months alike. For a seasonal business, use its quarters instead.')] : [step('As printed.', `${$(ev)} / ${$(v.first)} = ${times(ev / v.first)}`), why, step('On the same twelve months as everybody else.', `${$(ev)} / ${$(c.value)} = ${times(v.m)}`)],
        'Take from each fiscal year the months that fall inside the year you want.', level === 1 ? `Its year ends in ${month}, so I take ${a} twelfths of the first year and ${b} twelfths of the next. That is ${$(c.value)}.` : `As printed it looks like ${times(ev / v.first)}. On the calendar year, like the others, it is ${times(v.m)}. It is growing, and its printed year stops ${mo(b)} earlier than theirs.`),
      seconds: level === 1 ? 55 : 85,
    };
  }),

  drill('val.ltm/bought', 'Count a business it just bought', [2, 3], (rng, level): Draft => {
    const name = companyName(rng), hard = level === 3;
    const v = draw(rng, (r) => ({ said: r.step(60, 300, 1), has: r.int(1, 10), e: r.step(12, 72, 6), sold: r.step(12, 60, 6), kept: r.int(2, 10), m: r.step(7, 12, 0.5) }), (v) => { const add = (v.e * (12 - v.has)) / 12, off = hard ? (v.sold * v.kept) / 12 : 0, e = v.said + add - off; return whole(add, off) && v.e <= v.said * 0.4 && v.sold <= v.said * 0.35 && whole(e * v.m) && e % 5 === 0 && Math.abs(e / v.said - 1) * v.m >= 0.2 && v.has !== v.kept && v.has !== 12 - v.has; });
    const add = (v.e * (12 - v.has)) / 12, off = hard ? (v.sold * v.kept) / 12 : 0, e = v.said + add - off, ev = e * v.m, all = v.said + v.e;
    const line = `${$(v.said)} + ${12 - v.has}/12 * ${$(v.e)}${hard ? ` - ${v.kept}/12 * ${$(v.sold)}` : ''} = ${$(e)}`;
    return {
      kind: 'number',
      prompt: hard ? `${name} reports ${$(v.said)} of EBITDA for the last twelve months. ${cap(mo(v.has))} ago it bought a rival that makes ${$(v.e)} a year. It also sold a division that makes ${$(v.sold)} a year, and that division was still in the numbers for the first ${mo(v.kept)}. Its enterprise value of ${$(ev)} counts the debt after both deals. What EBITDA goes with that value, and what is the multiple?` : `${name} reports ${$(v.said)} of EBITDA for the last twelve months. ${cap(mo(v.has))} ago it bought a rival that makes ${$(v.e)} a year, and borrowed to pay for it. Its enterprise value is ${$(ev)}. What EBITDA goes with that value, and what is the multiple?`,
      fields: [
        blank('e', 'EBITDA for the group as it is now', e, 'usdm', { decimals: 0, traps: [
          trap(all - off, `You added the whole year. ${cap(mo(v.has))} of the rival ${v.has === 1 ? 'is' : 'are'} in the numbers already.`), trap(v.said + (v.e * v.has) / 12 - off, `That adds the ${mo(v.has)} already in there. The ones before the deal are missing.`), trap(v.said, 'That is as reported. All of the new debt is in the enterprise value, and only part of the rival’s year is in EBITDA.'),
          hard && trap(v.said + add, 'The division is gone. Take out the months it was still in the numbers.'), hard && trap(v.said + add - v.sold, `You took off a whole year of the division. Only ${mo(v.kept)} of it ${v.kept === 1 ? 'was' : 'were'} in the numbers.`), hard && trap(v.said + add + off, 'The division is gone, so its months come out.'),
        ] }),
        blank('m', 'EV/EBITDA', v.m, 'x', { traps: [trap(ev / v.said, 'That is on EBITDA as reported, with only part of the rival in it.'), trap(ev / all, `You counted ${mo(v.has)} of the rival twice.`)] }),
      ],
      hints: ['The debt is all there from day one. How many months of the rival are in EBITDA?', `${cap(mo(v.has))} of the rival ${v.has === 1 ? 'is' : 'are'} in. The other ${mo(12 - v.has)} are missing.${hard ? ` ${cap(mo(v.kept))} of the division have to come out.` : ''}`],
      solution: solution(`${$(e)}, and ${times(v.m)}.`, [
        step(`${cap(mo(v.has))} of the rival ${v.has === 1 ? 'is' : 'are'} in the numbers. Add the ${mo(12 - v.has)} from before the deal.`, `${12 - v.has}/12 * ${$(v.e)} = ${$(add)}`), ...(hard ? [step(`The division is gone, and ${mo(v.kept)} of it are still in the numbers. Take them out.`, `${v.kept}/12 * ${$(v.sold)} = ${$(off)}`)] : []), step('The group as it is today, over twelve months.', line), step('Enterprise value over that.', `${$(ev)} / ${$(e)} = ${times(v.m)}`),
      ], 'If the debt for a deal is in enterprise value, a full year of what it bought belongs in EBITDA.', `EBITDA as reported has only ${mo(v.has)} of the rival in it, and enterprise value has all of the debt. With a full year${hard ? ', and without the division it sold,' : ''} it is ${$(e)}, so ${times(v.m)}. On the reported number it would look like ${times(ev / v.said)}.`),
      seconds: hard ? 120 : 80,
    };
  }),

  drill('val.ltm/next', 'Compare last and next twelve months', [1, 2, 3], (rng, level): Draft => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ last: r.step(40, 250, 10), next: r.step(50, 300, 10), m: r.step(6, 12, 0.5) }), (v) => v.next / v.last >= 1.1 && v.next / v.last <= 1.35 && whole(v.next * v.m) && clean(0.1, (v.next * v.m) / v.last)), ev = v.next * v.m;
      return {
        kind: 'number', prompt: `${name} has an enterprise value of ${$(ev)}. It made ${$(v.last)} of EBITDA in the last twelve months and should make ${$(v.next)} in the next twelve. What multiple does it trade at on each?`,
        fields: [blank('last', 'On the last twelve months', ev / v.last, 'x', { traps: [trap(v.m, 'That is on the next twelve months.')] }), blank('next', 'On the next twelve months', v.m, 'x', { traps: [trap(ev / v.last, 'That is on the last twelve months.')] })],
        hints: ['Both use today’s enterprise value. Only EBITDA changes.', `Divide ${$(ev)} by each of the two.`],
        solution: solution(`${times(ev / v.last)} on the last twelve months, and ${times(v.m)} on the next.`, [step('On what it made.', `${$(ev)} / ${$(v.last)} = ${times(ev / v.last)}`), step('On what it should make.', `${$(ev)} / ${$(v.next)} = ${times(v.m)}`), step('For a company that grows, the multiple on next year is always the lower one. The value on top is today’s in both.')], 'Say which twelve months a multiple is on, every time.', `It trades at ${times(ev / v.last)} the last twelve months and ${times(v.m)} the next. I would put both on the page, each with its label.`),
        seconds: 45,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const a = r.step(40, 300, 10); return { a, b: Math.round((a * r.float(1.05, 1.35)) / 10) * 10, passed: r.pick([2, 3, 4, 5, 7, 8, 9, 10]), m: r.step(7, 13, 0.5) }; }, (v) => { const e = ntm({ passed: v.passed, thisYear: v.a, nextYear: v.b }).value; return v.b > v.a && whole(e, e * v.m); }), n = ntm({ passed: v.passed, thisYear: v.a, nextYear: v.b }), ev = n.value * v.m, left = 12 - v.passed;
      return {
        kind: 'number', prompt: `It is the end of ${MONTHS[v.passed - 1]}. Analysts expect ${name} to make ${$(v.a)} of EBITDA this calendar year and ${$(v.b)} next year. Its enterprise value is ${$(ev)}. What is its EBITDA for the next twelve months, and what multiple is that?`,
        fields: [
          blank('e', 'EBITDA, next twelve months', n.value, 'usdm', { decimals: 0, traps: [trap((v.passed * v.a + left * v.b) / 12, `You gave each year the other one’s months. ${cap(mo(left))} of this year are still ahead.`), trap(v.a, `That is this calendar year. ${cap(mo(v.passed))} of it are over.`), trap(v.b, 'That is next calendar year. The next twelve months start now.'), trap((v.a + v.b) / 2, `Half and half is right only at the end of June. It is the end of ${MONTHS[v.passed - 1]}.`)] }),
          blank('m', 'EV/EBITDA, next twelve months', v.m, 'x', { traps: [trap(ev / v.a, 'That is on this calendar year.'), trap(ev / v.b, 'That is on next calendar year.')] }),
        ],
        hints: ['How many months of this year are still ahead? The rest of the twelve come from next year.', `${cap(mo(left))} from this year, and ${mo(v.passed)} from next year.`],
        solution: solution(`${$(n.value)}, and ${times(v.m)}.`, [...n.steps, step('Enterprise value over that.', `${$(ev)} / ${$(n.value)} = ${times(v.m)}`)], 'The next twelve months are what is left of this year, plus the start of next year.', `${cap(mo(left))} of this year are still ahead, so I take ${left} twelfths of ${$(v.a)} and ${v.passed} twelfths of ${$(v.b)}. That is ${$(n.value)}, so ${times(v.m)}.`),
        seconds: 80,
      };
    }
    const v = draw(rng, (r) => { const last = r.step(40, 250, 10); return { last, next: Math.round((last * r.float(1.1, 1.4)) / 10) * 10, ml: r.step(8, 14, 0.5), mn: r.step(6, 13, 0.5) }; }, (v) => v.next > v.last && v.ml - v.mn >= 1 && v.ml / v.mn <= v.next / v.last + 0.05 && v.ml / v.mn >= 1.05 && whole(v.last * v.ml, v.next * v.mn, v.next * v.ml) && v.last * v.ml !== v.next * v.mn), one = v.last * v.ml, two = v.next * v.mn, mixed = v.next * v.ml;
    return {
      kind: 'number', prompt: `The peers of ${name} trade at ${times(v.ml)} EBITDA of the last twelve months and ${times(v.mn)} of the next. ${name} made ${$(v.last)} in the last twelve and should make ${$(v.next)} in the next. Theo put ${times(v.ml)} on ${$(v.next)}. What is ${name} worth on each measure, and how far is Theo above the higher of the two?`,
      fields: [
        blank('one', 'On the last twelve months', one, 'usdm', { decimals: 0, traps: [trap(mixed, 'That is Theo’s number: last year’s multiple on next year’s EBITDA.'), trap(v.last * v.mn, 'That is next year’s multiple on last year’s EBITDA. The two have to be for the same months.')] }),
        blank('two', 'On the next twelve months', two, 'usdm', { decimals: 0, traps: [trap(mixed, 'That is Theo’s number: last year’s multiple on next year’s EBITDA.'), trap(v.last * v.mn, 'That is next year’s multiple on last year’s EBITDA. The two have to be for the same months.')] }),
        blank('over', 'Theo is too high by', mixed - Math.max(one, two), 'usdm', { decimals: 0, traps: [trap(mixed - Math.min(one, two), 'That is measured from the lower of the two.'), trap(mixed, 'That is his number. Take off the higher of your two.')] }),
      ],
      hints: ['A multiple and the EBITDA under it have to be for the same twelve months.', `Last with last, next with next. Theo’s number is ${$(mixed)}.`],
      solution: solution(`${$(one)} and ${$(two)}. Theo is ${$(mixed - Math.max(one, two))} too high.`, [step('Last with last.', `${times(v.ml)} * ${$(v.last)} = ${$(one)}`), step('Next with next.', `${times(v.mn)} * ${$(v.next)} = ${$(two)}`), step('Theo mixed the two. The higher multiple already pays for the growth, and he put it on EBITDA that has the growth in it.', `${times(v.ml)} * ${$(v.next)} - ${$(Math.max(one, two))} = ${$(mixed - Math.max(one, two))}`)], 'Last with last, next with next. Mixing them pays for the growth twice.', `On the last twelve months it is worth ${$(one)}, and on the next ${$(two)}. ${times(v.ml)} on next year’s EBITDA would be ${$(mixed)}, which pays for the growth twice.`),
      seconds: 90,
    };
  }),
];
