/** Talking about a deal: the multiple and what has to come true, the order of a good minute, a number that cannot be right, what is known and what is a guess, and the minute itself. */
import { roundTo } from '~/core/num';
import { controlPremium } from '~/finance/multiples';
import { drill, fact, facts, pct, scale, solution, step, trap, type Drill, type Rich, type Rng } from '~/drills/kit';
import { blank, cardSteps, deal, draw, mx, notes, student, students, usd, whole, type Card } from './_kit';

/** Eight deals between companies that do not exist. `ebitda` is the range that such a business could have, and `margins` what it could keep of its sales. */
interface Talk { buyer: string; target: string; from: string; why: string; risk: string; ebitda: [number, number]; margins: number[]; people: [number, number] }
const TALKS: Talk[] = [
  { buyer: 'a chain of 90 car washes', target: 'a family’s twelve car washes', from: 'one office and one contract for soap', why: 'the two counties are growing together, and land for a new car wash is hard to find', risk: 'members canceling when the sign changes', ebitda: [8, 14], margins: [0.32, 0.4], people: [150, 250] },
  { buyer: 'a company that rents out forklifts', target: 'a company that repairs them', from: 'repairs that it pays other workshops for today', why: 'good mechanics are hard to hire, and this way it gets 400 of them at once', risk: 'the mechanics leaving in the first year', ebitda: [9, 16], margins: [0.1, 0.125], people: [480, 600] },
  { buyer: 'a bakery that sells to grocery stores', target: 'a maker of frozen pizza dough', from: 'trucks that drive to the same stores half empty', why: 'its own bread hasn’t grown in three years, and the dough has', risk: 'the stores asking for lower prices, now that one company sells them both', ebitda: [10, 40], margins: [0.125, 0.15, 0.2], people: [250, 600] },
  { buyer: 'a group of animal hospitals', target: 'a chain of 40 animal clinics', from: 'buying medicine together', why: 'the clinics will send their hard cases to its hospitals', risk: 'the vets leaving once they have been paid', ebitda: [12, 20], margins: [0.16, 0.2], people: [500, 800] },
  { buyer: 'a maker of school desks', target: 'a maker of lockers', from: 'one sales team for the same schools', why: 'a school that adds a building needs both at once', risk: 'schools putting off new buildings', ebitda: [8, 20], margins: [0.125, 0.15], people: [200, 500] },
  { buyer: 'a trucking company', target: 'a smaller one with refrigerated trucks', from: 'fuel and insurance at the larger company’s prices', why: 'food has to be shipped in bad years too', risk: 'the drivers going to a competitor', ebitda: [10, 30], margins: [0.1, 0.125], people: [400, 900] },
  { buyer: 'a company that makes software for dentists', target: 'a company that sends out appointment reminders', from: 'dropping the reminder tool that it was building itself', why: 'its own customers have been asking for this', risk: 'dentists keeping the reminders they already have', ebitda: [8, 20], margins: [0.25, 0.32], people: [80, 200] },
  { buyer: 'a paint maker', target: 'a chain of 60 paint stores', from: 'selling to the stores without a wholesaler', why: 'painters ask the person behind the counter which paint to use', risk: 'other brands taking their paint out of the stores', ebitda: [12, 24], margins: [0.08, 0.1], people: [500, 700] },
];
const tidy = (x: number, decimals = 1): boolean => Math.abs(x - roundTo(x, decimals)) < 1e-9;
const Up = (s: string): string => s[0].toUpperCase() + s.slice(1);
const million = (x: number): string => `$${roundTo(x, 2)} million`;

/** One of the deals with numbers that come out clean. `saved` is the multiple once all the savings are there, `peers` what companies like it trade at. */
function terms(rng: Rng) {
  return draw(rng, (r) => {
    const t = r.pick(TALKS), ebitda = r.int(...t.ebitda), multiple = r.int(8, 14), savings = r.int(1, 10), price = ebitda * multiple, sales = ebitda / r.pick(t.margins), peers = multiple - r.pick([1, 2, 3]);
    return { ...t, ebitda, multiple, savings, price, sales, peers, saved: price / (ebitda + savings), onSales: price / sales, needed: controlPremium({ equity: peers * ebitda, premium: multiple / peers - 1, ebitda }).savings };
  }, (d) => whole(d.sales) && tidy(d.saved) && tidy(d.onSales, 2) && d.savings / d.ebitda >= 0.1 && d.savings / d.ebitda <= 0.36 && d.peers >= 6);
}
/** Like `terms`, with savings that come out even at a clean number as well. */
const fair = (rng: Rng) => draw(rng, terms, (d) => tidy(d.needed) && Math.abs(d.needed - d.savings) >= 0.4);

/** Four students, each with another deal. `ok` can be true. `off` cannot, whatever the deal was. */
interface Claim { id: string; ok: (r: Rng) => [says: string, why: string]; off: (r: Rng) => [says: string, why: string] }
const CLAIMS: Claim[] = [
  {
    id: 'margin',
    ok: (r) => { const s = r.step(80, 200, 20), m = r.pick([0.1, 0.15, 0.2]); return [`It has sales of ${usd(s)} and EBITDA of ${usd(s * m)}`, `${usd(s * m)} out of ${usd(s)} is ${pct(m)}. That can be.`]; },
    off: (r) => { const s = r.step(40, 80, 10), more = r.step(10, 30, 5); return [`It has sales of ${usd(s)} and EBITDA of ${usd(s + more)}`, 'EBITDA is what is left of sales after the costs of running the company. More cannot be left than came in.']; },
  },
  {
    id: 'parts',
    ok: (r) => { const c = r.step(100, 300, 50), k = r.step(50, 200, 50); return [`They are paying ${usd(c + k)}: ${usd(c)} in cash and ${usd(k)} in stock`, `${usd(c)} and ${usd(k)} are ${usd(c + k)}. It adds up.`]; },
    off: (r) => { const c = r.step(100, 300, 50), k = r.step(100, 200, 50), wrong = c + k - 50; return [`They are paying ${usd(wrong)}: ${usd(c)} in cash and ${usd(k)} in stock`, `${usd(c)} and ${usd(k)} are ${usd(c + k)}. One of the three numbers is wrong.`]; },
  },
  {
    id: 'unit',
    ok: (r) => { const e = r.step(20, 60, 10), m = r.int(8, 12); return [`They paid ${usd(e * m)} for ${usd(e)} of EBITDA, so ${m} times`, `${m} times ${usd(e)} is ${usd(e * m)}.`]; },
    off: (r) => { const e = r.step(20, 60, 10), m = r.int(8, 12); const p = `$${roundTo((e * m) / 100, 2)}bn`; return [`They paid ${p} for ${usd(e)} of EBITDA, so ${m} times`, `${m} times ${usd(e)} is ${usd(e * m)}. ${p} is ten times that, so there is a zero too many somewhere.`]; },
  },
  {
    id: 'ratio',
    ok: (r) => { const s = r.pick([1.5, 2, 2.5]), m = r.int(9, 13); return [`They paid ${s} times sales and ${m} times EBITDA`, 'EBITDA is a part of sales, so its multiple has to be the larger one. It is.']; },
    off: (r) => { const m = r.int(6, 8), s = m + r.int(2, 4); return [`They paid ${s} times sales and ${m} times EBITDA`, 'EBITDA is a part of sales, so its multiple has to be the larger one. The two are probably swapped.']; },
  },
  {
    id: 'debt',
    ok: (r) => { const d = r.step(100, 400, 50), p = r.step(150, 500, 50); return [`The buyer owed ${usd(d)}, borrows the whole price of ${usd(p)} on top, and will owe ${usd(d + p)}`, `${usd(d)} and ${usd(p)} are ${usd(d + p)}.`]; },
    off: (r) => { const d = r.step(150, 400, 50), p = d + r.step(100, 200, 50); return [`The buyer owed ${usd(d)}, borrows the whole price of ${usd(p)} on top, and will owe ${usd(p - 50)}`, `The new loan alone is ${usd(p)}. With the old ${usd(d)} it is ${usd(d + p)}.`]; },
  },
  {
    id: 'customers',
    ok: (r) => { const top = r.step(25, 35, 5); return [`Its three largest customers are ${top}%, ${top - 10}% and ${top - 15}% of sales`, `Together that is ${3 * top - 25}%, and the rest comes from smaller ones.`]; },
    off: (r) => { const top = r.step(45, 55, 5); return [`Its three largest customers are ${top}%, ${top - 10}% and ${top - 15}% of sales`, `Together that is ${3 * top - 25}%. Three customers cannot buy more than everything.`]; },
  },
  {
    id: 'fall',
    ok: (r) => { const f = r.int(4, 18); return [`Its sales fell by ${f}% last year`, 'That is a bad year, and it happens.']; },
    off: (r) => { const f = r.step(110, 150, 5); return [`Its sales fell by ${f}% last year`, 'After a fall of 100% there is nothing left that could fall.']; },
  },
  {
    id: 'shares',
    ok: (r) => { const c = r.pick([10, 20, 40]), p = r.pick([15, 20, 25, 30]); return [`They are issuing ${c} million new shares at $${p}, so ${usd(c * p)} of stock`, `${c} million times $${p} is ${usd(c * p)}.`]; },
    off: (r) => { const c = r.pick([10, 20, 40]), p = r.pick([15, 20, 25, 30]); return [`They are issuing ${c} million new shares at $${p}, so ${usd((c * p) / 10)} of stock`, `${c} million times $${p} is ${usd(c * p)}. A zero got lost.`]; },
  },
];

const STAYS = ['The founder stays for two years', 'The founder stays for one year', 'The founder stays for six months'];
/** What a release says, what follows from it, and what nobody has said. The amounts belong to the deal on the page. */
const saidCards = (p: number, s: number, v: number, n: number, stays: string): Card[] => [
  [`They are paying ${usd(p)}`, 'said', 'It is in the release. You can say it as a fact.'], [`Sales were ${usd(s)} last year`, 'said', 'The release says so.'], [`They expect to save ${usd(v)} a year`, 'said', 'They said it. Whether it comes true is another question.'],
  ['They are paying in cash', 'said', 'It is in the release, next to the price.'], ['It should close in the spring', 'said', 'That is their plan, and they have announced it.'], [stays, 'said', 'It is in the release. How much they will still do is not.'], [`${n} people work there`, 'said', 'The release gives the number.'],
];
const workedCards = (p: number, s: number, v: number, n: number): Card[] => [
  [`The price is ${roundTo(p / s, 2)} times sales`, 'worked', `${usd(p)} divided by ${usd(s)}. You can show how you got there.`], [`The savings are ${pct(v / s)} of its sales`, 'worked', `${usd(v)} divided by ${usd(s)}. Both amounts are in the release.`],
  [`It takes ${p / v} years of savings to add up to the price`, 'worked', `${usd(p)} divided by ${usd(v)} a year. It is a sum, and anybody can check it.`], [`That is $${((s * 1e6) / n).toLocaleString('en-US')} of sales for each person`, 'worked', `${usd(s)} divided by ${n} people.`],
];
const guessCards = (times: number, margin: number): Card[] => [
  [`They paid about ${times} times EBITDA`, 'guess', 'EBITDA is not in the release. You took a margin from other companies, so say which ones.'], [`About ${pct(margin)} of its sales is left as EBITDA`, 'guess', 'It comes from companies that you think are like it. Say so.'],
  ['The founder wanted to retire', 'guess', 'Nobody has said it. With “my guess is” in front it is a fair sentence.'], ['Nobody else made an offer', 'guess', 'They would never write that down. It is a good thing to ask about.'],
  ['The customers will stay', 'guess', 'The buyer hopes so. Nobody can know it yet.'], ['What they really want is the people', 'guess', 'It may well be true, and it is your idea. Say that it is.'], ['They could have had it for less', 'guess', 'You don’t know what others would have paid.'],
];

const RELEASE = ['“a transformational deal for both teams”', '“an exciting new chapter for our employees”', '“a perfect fit of two strong brands”', '“a great day for our customers”'];

export const drills: Drill[] = [
  drill('fit.deals/multiple', 'What did they pay for?', [1, 2, 3], (rng, level) => {
    const name = student(rng);
    if (level === 1) {
      const d = terms(rng);
      return {
        kind: 'number', prompt: `${name} wants to talk about a deal: ${d.buyer} is buying ${d.target}. How many times EBITDA is the price? How many times is it once all the savings have come? And how many times sales?`,
        show: [facts([fact('Price', usd(d.price)), fact('Sales last year', usd(d.sales)), fact('EBITDA last year', usd(d.ebitda)), fact('Savings they expect', `${usd(d.savings)} a year`)])],
        fields: [
          blank('multiple', 'Price as a multiple of EBITDA', d.multiple, 'x', { decimals: 1, traps: [trap(d.onSales, 'That is the multiple of sales.')] }),
          blank('saved', 'The same with all the savings', d.saved, 'x', { decimals: 1, traps: [trap((d.price - d.savings) / d.ebitda, 'The savings come every year, so add them to EBITDA. They do not come off the price.'), trap(d.price / (d.ebitda - d.savings), 'Savings make EBITDA larger. Add them.')] }),
          blank('sales', 'Price as a multiple of sales', d.onSales, 'x', { decimals: 2, traps: [trap(d.sales / d.price, 'That is sales divided by the price. Turn it around.')] }),
        ],
        hints: ['Each time the price goes on top. Only what is underneath changes.', `With all the savings, EBITDA would be ${usd(d.ebitda)} plus ${usd(d.savings)}.`],
        solution: solution(`${mx(d.multiple)} EBITDA, ${mx(d.saved)} with all the savings, and ${mx(d.onSales)} sales.`, [
          step('The price over EBITDA.', `${usd(d.price)} // ${usd(d.ebitda)} = ${mx(d.multiple)}`), step('The savings come every year, so they count as EBITDA.', `${usd(d.price)} // (${usd(d.ebitda)} + ${usd(d.savings)}) = ${mx(d.saved)}`), step('The price over sales.', `${usd(d.price)} // ${usd(d.sales)} = ${mx(d.onSales)}`),
        ], 'Say the multiple as it is first. Then say what it becomes if the savings are real.', `They’re paying ${d.multiple} times EBITDA. They say they’ll save ${million(d.savings)} a year, and if all of it comes, it’s more like ${roundTo(d.saved, 1)} times. Most of that would come from ${d.from}.`),
        seconds: 75,
      };
    }
    if (level === 2) {
      const d = fair(rng), alone = d.peers * d.ebitda, extra = d.price - alone, enough = d.savings > d.needed;
      return {
        kind: 'number', prompt: `${Up(d.buyer)} is paying ${usd(d.price)} for ${d.target}, and companies like that trade at about ${d.peers} times EBITDA. ${name} is asked: “Did they overpay?” What is it worth on its own, how much extra are they paying, and how much do they have to save each year to come out even? Value the savings at ${d.peers} times as well.`,
        show: [facts([fact('EBITDA last year', usd(d.ebitda)), fact('Savings they expect', `${usd(d.savings)} a year`)])],
        fields: [
          blank('alone', 'Worth on its own', alone, 'usdm', { traps: [trap(d.price, 'That is the price. Use the multiple of companies like it.')] }),
          blank('extra', 'Extra in the price', extra, 'usdm', { traps: [trap(d.multiple - d.peers, 'That is the gap in multiples. Turn it into dollars.')] }),
          blank('needed', 'Savings needed each year', d.needed, 'usdm', { decimals: 1, traps: [trap(extra, 'That is the extra, once. Savings come every year, and each dollar of them is worth several dollars today.'), trap(extra / d.multiple, `Value the savings at ${d.peers} times, like the company on its own.`)] }),
        ],
        hints: [`On its own it is ${d.peers} times ${usd(d.ebitda)}.`, `One dollar saved every year is worth about ${d.peers} dollars today.`],
        solution: solution(`It is worth ${usd(alone)} on its own, so they pay ${usd(extra)} extra. To come out even they have to save ${usd(d.needed)} a year.`, [
          step('What it is worth on its own.', `${d.peers} * ${usd(d.ebitda)} = ${usd(alone)}`), step('What they pay on top of that.', `${usd(d.price)} - ${usd(alone)} = ${usd(extra)}`), step(`Each dollar saved a year is worth ${d.peers} dollars.`, `${usd(extra)} // ${d.peers} = ${usd(d.needed)}`),
          step(enough ? `They expect ${usd(d.savings)} a year. That is more than they need, so it can work.` : `They expect only ${usd(d.savings)} a year. By this sum the price is too high, even if all of it comes.`),
        ], 'Put what they pay extra next to what the savings are worth. Then take a side.', enough
          ? `Not if the savings are real. On its own it’s worth about ${million(alone)}, so they paid ${million(extra)} extra. They need about ${million(d.needed)} a year to come out even, and they expect ${million(d.savings)}. That leaves out what the savings cost and how long they take.`
          : `I think so. On its own it’s worth about ${million(alone)}, so they paid ${million(extra)} extra. They would need about ${million(d.needed)} a year to come out even, and they only expect ${million(d.savings)}. I’d want to hear what else they get for it.`),
        seconds: 110,
      };
    }
    const d = draw(rng, (r) => ({ worth: r.step(800, 4000, 100), fall: r.int(2, 8) / 100, target: r.step(200, 800, 50), premium: r.pick([0.2, 0.25, 0.3, 0.4]) }), (x) => { const lost = x.worth * x.fall, extra = x.target * x.premium, part = lost / extra; return whole(lost) && whole(extra) && tidy(part * 100, 0) && part >= 0.3 && part <= 2 && Math.abs(part - 1) > 1e-9; });
    const lost = d.worth * d.fall, extra = d.target * d.premium, part = lost / extra;
    const read = part < 0.9 ? 'They took off less than the premium. So they seem to expect some savings, and not enough to pay for all of it.' : part <= 1.1 ? 'That is about the whole premium, as if they expected no savings at all.' : 'They took off more than the premium. Either they think the deal does harm, or it told them something new about the buyer.';
    return {
      kind: 'number', prompt: `A buyer was worth ${usd(d.worth)} on the stock market. It offered ${pct(d.premium)} more than the market price, all in cash, for a company that was worth ${usd(d.target)}, and its own shares fell ${pct(d.fall)} that day. ${name} is asked what that says. How much value did the buyer lose, how much is the premium, and what part of the premium is the loss?`,
      fields: [
        blank('lost', 'Value that the buyer lost', lost, 'usdm', { traps: [trap(d.target * d.fall, 'The buyer’s shares fell, so take the percentage of what the buyer was worth.')] }),
        blank('extra', 'Premium', extra, 'usdm', { traps: [trap(d.target * (1 + d.premium), 'That is the whole price. The premium is only what comes on top.')] }),
        blank('part', 'Loss as a part of the premium', part, 'pct', { decimals: 0, traps: [trap(extra / lost, 'That is the premium as a part of the loss. Turn it around.')] }),
      ],
      hints: ['Turn both percentages into dollars first. Each one belongs to a different company.', `The buyer lost ${pct(d.fall)} of ${usd(d.worth)}.`],
      solution: solution(`The buyer lost ${usd(lost)}, the premium is ${usd(extra)}, and the loss is ${pct(part)} of the premium.`, [
        step('What the buyer lost.', `${pct(d.fall)} * ${usd(d.worth)} = ${usd(lost)}`), step('What it pays on top of the market price.', `${pct(d.premium)} * ${usd(d.target)} = ${usd(extra)}`), step('One next to the other.', `${usd(lost)} // ${usd(extra)} = ${pct(part)}`), step(read),
      ], 'Turn the percentage into dollars, and put it next to the premium.', `${pct(d.fall)} sounds small, but it’s ${million(lost)}, and the whole premium is ${million(extra)}. ${part < 0.9 ? 'So they seem to expect some savings, and not enough to pay for it.' : part <= 1.1 ? 'So it’s as if they expected no savings at all.' : 'So they took off more than the extra it’s paying. Either they think the deal does harm, or it told them something about the buyer.'} It’s one day, though, and I’d check what the market did.`),
      seconds: 120,
    };
  }),

  drill('fit.deals/order', 'A deal in five sentences', [1], (rng) => {
    const d = terms(rng), name = student(rng);
    return {
      kind: 'order', prompt: `“Tell me about a deal you’ve been following.” ${name} has five sentences about one for ${usd(d.price)}. Put them in the order in which ${name} should say them.`,
      items: [
        `${Up(d.buyer)} is buying ${d.target}, for ${million(d.price)} in cash.`, `That’s ${d.multiple} times EBITDA, and they say that they can save ${million(d.savings)} a year.`, `Most of those savings would come from ${d.from}, and with all of them it’s more like ${roundTo(d.saved, 1)} times.`,
        `I think it’s worth that, because ${d.why}.`, `I’d change my mind if I saw ${d.risk}.`,
      ],
      hints: ['Who buys whom, then the price, then what makes it cheaper, then what you think.', 'Look at the small words. “Those savings” and “worth that” need something in front of them.'],
      solution: solution('The facts, the multiple, the savings, your opinion, and what would change your mind.', [
        step('Start with who is buying whom, and for how much. Without that the rest hangs in the air.'), step(`Then say what the price means. ${million(d.price)} says little. ${d.multiple} times EBITDA can be compared.`), step('Say where the savings come from, and what the price is with them.'), step('Now your opinion, with a reason.'), step('Last, what would change your mind. It shows that you have thought about it, and it invites the next question.'),
      ], 'Who and how much, what it means, why it could work, what you think, what would change your mind.', 'I start with the facts, so that they can follow me even if they’ve never heard of the deal. Then I say what I think. If I start with my opinion, they don’t know yet what it is about.'),
      seconds: 60,
    };
  }),

  drill('fit.deals/off', 'Which number can’t be right?', [2, 3], (rng, level) => {
    if (level === 2) {
      const [bad, ...good] = rng.some(CLAIMS, 4), names = students(rng, 4), at = rng.int(0, 3), rows = good.map((c) => c.ok(rng));
      const wrong = bad.off(rng);
      rows.splice(at, 0, wrong);
      return {
        kind: 'choice', prompt: `${names[0]}, ${names[1]}, ${names[2]} and ${names[3]} each talk about another deal. You know none of the deals, and still you can tell that one of the four has a number wrong. Who is it?`,
        options: scale(rows.map(([says], i) => `${names[i]}: “${says}”`), at, rows.map(([, why]) => why)),
        hints: ['You need no calculator. Ask of each sentence whether it can be true at all.', 'A part cannot be larger than the whole, and the parts have to add up to it.'],
        solution: solution(`${names[at]}. ${wrong[1]}`, rows.map(([says, why], i) => step(`**${names[i]}: “${says}.”** ${why}`)), 'Before you say a number, ask what it is a part of. Then ask whether the size can be right.', 'I check my numbers against each other before I go in. Do the parts add up? Is EBITDA smaller than sales? Did I mix up millions and billions? They will do that check in their heads while I talk.'),
        seconds: 60,
      };
    }
    const d = terms(rng), name = student(rng);
    // Each line: what is right, the slip, and where the slip comes from. One of the four gets its slip, and only one where the two are clearly apart.
    const lines: { says: (v: string) => string; right: number; slip: number; show: (v: number) => string; sum: string; how: string }[] = [
      { says: (v) => `They are paying ${v} times EBITDA`, right: d.multiple, slip: d.saved, show: (v) => `${roundTo(v, 1)}`, sum: `${usd(d.price)} divided by ${usd(d.ebitda)} is ${d.multiple}.`, how: 'The savings are already in that number, and they have not come yet.' },
      { says: (v) => `The price is ${v} times sales`, right: d.onSales, slip: d.sales / d.price, show: (v) => `${roundTo(v, 2)}`, sum: `${usd(d.price)} divided by ${usd(d.sales)} is ${roundTo(d.onSales, 2)}.`, how: 'It is sales divided by the price, the wrong way around.' },
      { says: (v) => `It keeps ${v} of its sales as EBITDA`, right: d.ebitda / d.sales, slip: d.ebitda / d.price, show: (v) => pct(roundTo(v, 3)), sum: `${usd(d.ebitda)} out of ${usd(d.sales)} is ${pct(d.ebitda / d.sales)}.`, how: 'It is EBITDA as a part of the price.' },
      { says: (v) => `With all the savings it would be ${v} times EBITDA`, right: d.saved, slip: d.price / (d.ebitda - d.savings), show: (v) => `${roundTo(v, 1)}`, sum: `${usd(d.price)} divided by ${usd(d.ebitda + d.savings)} is ${roundTo(d.saved, 1)}.`, how: 'The savings were taken off EBITDA. They belong on top, and then the multiple goes down.' },
    ];
    const at = rng.pick([0, 1, 2, 3].filter((i) => Math.abs(lines[i].slip / lines[i].right - 1) > 0.05)), order = rng.shuffle([0, 1, 2, 3]), told = (i: number): string => lines[i].says(lines[i].show(i === at ? lines[i].slip : lines[i].right));
    return {
      kind: 'choice', prompt: `${Up(d.buyer)} is buying ${d.target}. ${name} says four things about it from memory, and one of them does not fit the numbers. Which one? You may need a calculator.`,
      show: [facts([fact('Price', usd(d.price)), fact('Sales last year', usd(d.sales)), fact('EBITDA last year', usd(d.ebitda)), fact('Savings they expect', `${usd(d.savings)} a year`)])],
      options: scale(order.map((i) => `“${told(i)}”`), order.indexOf(at), order.map((i): Rich => (i === at ? `${lines[i].sum} ${lines[i].how}` : lines[i].sum))),
      hints: ['Four quick divisions. Start with the price over EBITDA.', 'With the savings the multiple has to come out lower than without them. Does it?'],
      solution: solution(`“${told(at)}.” ${lines[at].sum}`, [
        step('The price over EBITDA.', `${usd(d.price)} // ${usd(d.ebitda)} = ${mx(d.multiple)}`), step('The price over sales.', `${usd(d.price)} // ${usd(d.sales)} = ${mx(d.onSales)}`), step('EBITDA as a part of sales.', `${usd(d.ebitda)} // ${usd(d.sales)} = ${pct(d.ebitda / d.sales)}`), step('The price once all the savings have come.', `${usd(d.price)} // (${usd(d.ebitda)} + ${usd(d.savings)}) = ${mx(d.saved)}`),
        step(`**What went wrong.** ${lines[at].how}`),
      ], 'Learn the price, sales and EBITDA by heart. The multiples you can work out while you talk.', `I’d rather remember three amounts than six ratios. ${million(d.price)}, ${million(d.sales)} of sales, ${million(d.ebitda)} of EBITDA. From those I can get to ${d.multiple} times in my head, and nobody catches me with a number that doesn’t fit.`),
      seconds: 90,
    };
  }),

  drill('fit.deals/known', 'Said, worked out, or guessed?', [2], (rng) => {
    const d = draw(rng, (r) => { const t = terms(r); return { ...t, staff: r.step(...t.people, 10) }; }, (t) => tidy((t.savings / t.sales) * 100, 1) && whole(t.price / t.savings) && whole((t.sales * 1e6) / t.staff / 1000) && t.price / t.savings <= 60);
    const name = student(rng), stays = rng.pick(STAYS), cards = deal(rng, [...saidCards(d.price, d.sales, d.savings, d.staff, stays), ...workedCards(d.price, d.sales, d.savings, d.staff), ...guessCards(d.multiple, d.ebitda / d.sales)], { said: 2, worked: 2, guess: 3 });
    return {
      kind: 'sort', prompt: `${Up(d.buyer)} is buying ${d.target}. ${name} has read the press release and wants to talk about it. What did the companies say, what can ${name} work out from that, and what is a guess?`,
      show: [facts([fact('Price', `${usd(d.price)} in cash`), fact('Sales last year', usd(d.sales)), fact('Savings', `${usd(d.savings)} a year`), fact('Employees', `${d.staff}`), fact('Closing', 'In the spring'), fact('Afterward', stays)], 'In the press release')],
      bins: [{ id: 'said', label: 'They said it' }, { id: 'worked', label: 'Worked out' }, { id: 'guess', label: 'A guess' }], cards,
      hints: ['First look for it in the release. If it is not there, can you get it by dividing two numbers that are?', 'EBITDA is not in the release.'],
      solution: solution('Say facts as facts, show your sums, and put “my guess is” in front of the rest.', cardSteps(cards), 'A guess is fine as long as you call it one. It only hurts when they ask where it comes from and you have no answer.', `The price and the sales are in the release. That’s ${roundTo(d.onSales, 2)} times sales. EBITDA they didn’t give. If I assume that it keeps about ${pct(d.ebitda / d.sales)} of sales, like the companies I looked at, it’s around ${d.multiple} times. That part is my guess.`),
      seconds: 80,
    };
  }),

  drill('fit.deals/say', 'Say it: a deal you’ve followed', [2], (rng) => {
    const d = terms(rng), name = student(rng), empty = rng.pick(RELEASE), alone = d.peers * d.ebitda, clean = tidy(d.needed) && Math.abs(d.needed - d.savings) >= 0.4;
    const next = [
      { ask: `How do you get to ${roundTo(d.saved, 1)} times?`, answer: `The price is ${million(d.price)}. It made ${million(d.ebitda)} of EBITDA last year, and with ${million(d.savings)} of savings that would be ${million(d.ebitda + d.savings)}. One over the other is about ${roundTo(d.saved, 1)}. It leaves out what the savings cost and how long they take.` },
      { ask: 'What did the release not tell you?', answer: 'How many others made an offer, and how much of the sales comes from the largest customer. If one customer is 40% of sales, I’d look at the price differently. That’s the first thing I’d ask.' },
      ...(clean ? [{ ask: `Companies like it trade at about ${d.peers} times. Did they overpay?`, answer: `On its own it would be worth ${million(alone)}, so they pay ${million(d.price - alone)} extra. At ${d.peers} times, they need ${million(d.needed)} of savings a year to come out even. They expect ${million(d.savings)}. ${d.savings > d.needed ? 'So it works if most of it comes.' : 'So by that sum it’s too much, and I’d want to know what else they see in it.'}` }] : []),
    ];
    return {
      kind: 'recall', prompt: `“Tell me about a deal you’ve been following.” These are ${name}’s notes about one for ${usd(d.price)}. The multiple is not in them, so work it out first. Then talk for about 40 seconds.`,
      show: [notes([`Buyer: ${d.buyer}`, `Target: ${d.target}, EBITDA of ${usd(d.ebitda)}`, `Price: ${usd(d.price)}, all cash`, `Savings: ${usd(d.savings)} a year, mostly from ${d.from}`, `Why: ${d.why}`, `Worry: ${d.risk}`, `The release calls it ${empty}`])],
      points: [
        { id: 'who', text: `Says who is buying whom, and what each of them does: ${d.buyer}, and ${d.target}.`, must: true },
        { id: 'price', text: `Gives the price and says what it means: ${usd(d.price)} is ${d.multiple} times EBITDA.`, must: true },
        { id: 'why', text: `Says why the buyer wants it: ${d.why}.`, must: true },
        { id: 'view', text: 'Gives an opinion that starts with “I think” and has a “because” in it.', must: true },
        { id: 'risk', text: `Says what could go wrong: ${d.risk}.` },
        { id: 'empty', text: `Leaves out the words that fit every deal: ${empty}.` },
      ],
      talk: 40, follow: [rng.pick(next)],
      hints: [`Divide ${usd(d.price)} by ${usd(d.ebitda)} before you start.`, 'Who and how much, how many times EBITDA, why it could work, what you think, what could go wrong.'],
      solution: solution(`${Up(d.buyer)} is buying ${d.target}, for ${million(d.price)} in cash. That’s ${d.multiple} times EBITDA. They say they can save ${million(d.savings)} a year, mostly from ${d.from}. If they do, it’s more like ${roundTo(d.saved, 1)} times. I think it makes sense, because ${d.why}. What I’d watch is ${d.risk}. If that happens, the savings won’t help much.`, [
        step('**The multiple.** Work it out before you talk.', `${usd(d.price)} // ${usd(d.ebitda)} = ${mx(d.multiple)}`), step('**With the savings.**', `${usd(d.price)} // (${usd(d.ebitda)} + ${usd(d.savings)}) = ${mx(d.saved)}`), step('**Your opinion.** “I think”, a reason, and what could go wrong.'),
      ], 'Who, how much, how many times, why, what you think, what could go wrong.'),
      seconds: 90,
    };
  }),
];
