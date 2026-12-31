/** Adjusted EBITDA: which add-backs stand up, what they are worth in a price, and what a full year would have looked like. */
import { $, companyName, drill, fact, facts, many, n, pct, spare, solution, step, trap, x as times, type Drill, type Rng } from '~/drills/kit';
import { a, ask, blank, cardSteps, deal, draw, named, whole, type Card } from './_kit';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const some = (text: (amount: string) => string, from = 0.4, to = 6) => (r: Rng): string => text($(r.step(from, to, to < 1 ? 0.1 : 0.2)));

/** What a seller wants added back, and what a careful buyer says to it. */
const CLAIMS: Card[] = [
  [some((m) => `${m} for a lawsuit that is settled and paid, the first in ten years`), 'fair', 'It is over, there is a bill, and the business does not get sued every year.'],
  [some((m) => `${m} for the bankers and lawyers working on this sale`), 'fair', 'The next owner will not be selling the company every year.'],
  [some((m) => `${m} of family trips and a boat, paid for by the company`, 0.2, 0.9), 'fair', 'They have nothing to do with the business, and a new owner will not pay for them.'],
  [some((m) => `${m} of owner’s pay above what a hired chief executive would cost`, 0.4, 3), 'fair', 'Someone still has to run it, and the going rate for that stays in.'],
  [some((m) => `${m} of rent on an office that was shut, on a lease that has ended`), 'fair', 'The bill has stopped for good.'],
  [some((m) => `${m} to clean up after a flood, the first in thirty years`), 'fair', 'One event, paid for and finished. Look at the bills and take it.'],
  [some((m) => `${m} a year saved by a layoff last month. One month of it is in the numbers`), 'proof', 'The people are gone, so it may well be true. Check the payroll, and ask who does their work now.'],
  [some((m) => `${m} from a price rise in October, counted for the whole year`), 'proof', 'Look at the invoices since then, and at how many customers left.'],
  [some((m) => `${m} from a cheaper supplier. The contract was signed this week`), 'proof', 'Read the contract, and check how much it assumes the company will buy.'],
  [some((m) => `${m} of start-up losses at a site that opened in May`), 'proof', 'New sites often lose money at first. See how long the older ones took to make a profit.'],
  [some((m) => `${m} for consultants on a computer system that goes live next year`), 'proof', 'The project will end. Find out what the system costs to run, because that part stays.'],
  [some((m) => `${m} of extra freight during a port strike, by the seller’s own estimate`), 'proof', 'Compare freight per order before, during and after the strike.'],
  [some((m) => `${m} of restructuring costs, for the fourth year in a row`), 'wish', 'A cost that comes every year is a cost of doing business.'],
  [some((m) => `${m} the buyer will save by sharing a head office`), 'wish', 'Those are the buyer’s savings. The buyer has to make them, so it should not pay the seller for them.'],
  [some((m) => `${m} of profit lost to a warm winter`), 'wish', 'Those sales never happened, and there will be warm winters again.'],
  [some((m) => `${m} of advertising that did not work`), 'wish', 'Some advertising never does. Next year will have some too.'],
  [some((m) => `${m} from customers who left and are expected back`), 'wish', 'They are gone. If they come back, the profit will show up by itself.'],
  [some((m) => `${m} of customer bills that were never paid, about the same as every year`), 'wish', 'Some customers never pay. That is a normal cost of selling on credit.'],
  [some((m) => `${m} of extra sales that a new app will bring in next year`), 'wish', 'It has not happened. It belongs in the forecast.'],
  [some((m) => `${m} of profit from selling a truck fleet, counted in EBITDA`), 'off', 'The trucks can only be sold once, so this comes out.'],
  [some((m) => `${m} below the market rent, on a building the owner rents to the company`, 0.4, 2), 'off', 'After the sale the rent goes up to market, so the cost is too low today.'],
  [some((m) => `${m} from an insurer, for a fire two years ago`), 'off', 'It is in this year’s profit and has nothing to do with this year.'],
  [some((m) => `${m} a year for a finance chief the company needs and does not have`, 0.2, 0.6), 'off', 'A buyer has to hire one, so the cost has to go in.'],
  [some((m) => `${m} of usual advertising that was stopped before the sale`), 'off', 'It makes this year look better. The next owner has to start it again.'],
];

/** One line of a seller’s list: the name, what the buyer’s accountants find, and how much of it stands. */
interface Item { name: string; find: string; says: number; ok: number; why: string }
const amount = (r: Rng, most = 9) => r.int(1, most);
const all = (name: string, find: string, why: string, most?: number) => (r: Rng): Item => { const m = amount(r, most); return { name, find, says: m, ok: m, why }; };
const none = (name: string, find: string, why: string) => (r: Rng): Item => ({ name, find, says: amount(r), ok: 0, why });
const hidden = (name: string, find: (size: string) => string, why: string, most?: number) => (r: Rng): Item => { const m = amount(r, most); return { name, find: find($(m)), says: 0, ok: -m, why }; };
const part = (name: string, find: (keep: string) => string, why: string, most = 4) => (r: Rng): Item => { const keep = r.int(1, most), over = r.int(1, 6); return { name, find: find($(keep)), says: keep + over, ok: over, why }; };
const FAIR = [all('Lawsuit', 'Settled and paid. The first in ten years.', 'It is over, so all of it goes back.'), all('Family trips', 'Nothing to do with the business.', 'A new owner will not pay for them.', 2), all('Fees for this sale', 'Bills from bankers and lawyers.', 'The company is only sold once.'), all('Shut office', 'The lease has ended.', 'The rent has stopped for good.'), all('Flood repairs', 'The first flood in thirty years.', 'One event, paid for and finished.')];
const NOT = [none('Restructuring', 'The fourth year in a row.', 'A cost that comes every year stays in.'), none('Savings after the deal', 'The buyer would have to make them.', 'They have not happened, and they are the buyer’s.'), none('Warm winter', 'Sales that never happened.', 'Nobody can add back a sale that was not made.'), none('Unpaid customer bills', 'About the same every year.', 'That is a normal cost of selling on credit.'), none('Failed advertising', 'It ran, and few people came.', 'Some advertising never works.')];
const BELOW = [none('Write-down of old machines', 'Charged below EBITDA.', 'It never came off EBITDA, so there is nothing to add back.'), none('Amortization of customer lists', 'Charged below EBITDA.', 'EBITDA is before amortization, so it is out already.'), none('Interest on the owner’s loan', 'Charged below EBITDA.', 'EBITDA is before interest, so it is out already.')];
const GAINS = [hidden('Gain on a land sale', (m) => `${m}, counted in EBITDA. Not on the seller’s list.`, 'The land can only be sold once, so the gain comes out.'), hidden('Insurance payout', (m) => `${m} counted in EBITDA, for a fire two years ago.`, 'It has nothing to do with this year, so it comes out.'), hidden('Missing finance team', (m) => `The company has none, and a buyer must hire one for ${m} a year.`, 'The cost is missing today, so it goes in.', 3)];
const PARTLY = [part('Owner’s pay', (k) => `A hired chief executive would cost ${k}.`, 'Someone has to run it, so only the part above the going rate goes back.', 2), part('Repairs', (k) => `A normal year costs ${k}.`, 'Only the part above a normal year goes back.'), part('Legal bills', (k) => `A normal year costs ${k}.`, 'Only the part above a normal year goes back.'), part('Recruiting', (k) => `A normal year costs ${k}.`, 'Only the part above a normal year goes back.')];

export const drills: Drill[] = [
  drill('acct.qoe/stands-up', 'Fair, needs proof, or wishful?', [1, 2, 3], (rng, level) => {
    const name = companyName(rng), cards = deal(rng, CLAIMS, [{ fair: 3, wish: 3 }, { fair: 2, proof: 3, wish: 2 }, { fair: 2, proof: 2, wish: 2, off: 2 }][level - 1]);
    return {
      kind: 'sort', prompt: `${name} is for sale. ${level === 3 ? 'You go through its EBITDA line by line. Some of this is on the seller’s list and some of it you found yourself.' : 'This is what the seller wants to add back to EBITDA.'} What do you say to each one?`,
      bins: [{ id: 'fair', label: 'Fair, add it' }, ...(level === 1 ? [] : [{ id: 'proof', label: 'Needs proof' }]), { id: 'wish', label: 'Wishful, leave it' }, ...(level === 3 ? [{ id: 'off', label: 'Lowers EBITDA, take it off' }] : [])], cards,
      hints: ['Two questions for each: has it stopped for good, and is there a bill for it?', level === 3 ? 'Then turn it round. What is making this year look better than a normal one?' : 'Things that have not happened yet, or happen every year, do not go back.'],
      solution: solution('A cost goes back when it is over and there is a bill for it. What comes every year, or has not happened yet, does not.', cardSteps(cards), 'Add back what has stopped for good. Ask for proof of what has only just started. Leave out what is hoped for.', `I ask whether the next owner will have to pay for it. If not, and there is a bill, I add it back. A change that has only just been made may be real, so I ask for proof.${level === 3 ? ' And I look for the other direction, because sellers rarely list what made the year look better.' : ' Costs that come back every year stay in.'}`),
      seconds: [50, 70, 90][level - 1],
    };
  }),

  drill('acct.qoe/adjusted', 'From reported to adjusted', [1, 2, 3], (rng, level) => {
    const name = companyName(rng), reported = rng.step(20, 90, 1);
    if (level === 1) {
      const v = draw(rng, (r) => ({ suit: r.int(1, 8), own: r.int(1, 6), gain: r.int(2, 9), revenue: r.step(100, 800, 20) }), (v) => { const a = reported + v.suit + v.own - v.gain; return a !== reported && whole((a / v.revenue) * 200) && a / v.revenue < 0.35; }), adjusted = reported + v.suit + v.own - v.gain, [cost, own] = [rng.pick(['settled a lawsuit, its first in ten years, for', 'cleaned up after a flood, its first in thirty years, for', 'paid lawyers for the sale of the company']), rng.pick(['The owner’s family trips cost it', 'It paid the owner’s children, who do not work there,'])];
      return {
        kind: 'number', prompt: `${name} reports ${$(reported)} of EBITDA on ${$(v.revenue)} of revenue. This year it ${cost} ${$(v.suit)}. ${own} ${$(v.own)}. It also made ${$(v.gain)} on selling a piece of land, and that is in EBITDA. What is adjusted EBITDA, and what is the margin on it?`,
        fields: [
          blank('adj', 'Adjusted EBITDA', adjusted, 'usdm', { decimals: 0, traps: [trap(reported + v.suit + v.own + v.gain, 'The gain made EBITDA higher, and the land is gone. It comes off.'), trap(reported + v.suit + v.own, 'You left the land in. A gain that will not come again has to come out too.'), trap(reported - v.suit - v.own + v.gain, 'The signs are turned round. A cost that is over goes back, so EBITDA rises.')] }),
          blank('margin', 'Adjusted EBITDA margin', adjusted / v.revenue, 'pct', { traps: [trap(reported / v.revenue, 'That is on the reported number.')] }),
        ],
        hints: ['Which of these will not be there next year? Some of them lowered profit, and one raised it.', 'Add the two costs back and take the gain off.'],
        solution: solution(`${$(adjusted)}, a margin of ${pct(adjusted / v.revenue)}.`, [step('Two costs are over or belong to the owner, so they go back. The gain comes out.', `${$(reported)} + ${$(v.suit)} + ${$(v.own)} - ${$(v.gain)} = ${$(adjusted)}`), step('Divide by revenue.', `${$(adjusted)} / ${$(v.revenue)} = ${pct(adjusted / v.revenue)}`)], 'Adjusting goes both ways. Costs that are over go back in, and gains that are over come out.', `I add back ${$(v.suit + v.own)} of costs the next owner will not have, and I take out the ${$(v.gain)} gain on land, because it can only be sold once. That gives ${$(adjusted)}, or ${pct(adjusted / v.revenue)} of revenue.`),
        seconds: 60,
      };
    }
    const items = draw(rng, (r) => r.shuffle((level === 2 ? [...r.some(FAIR, 2), r.pick(NOT), r.pick(BELOW), r.pick(GAINS)] : [r.pick(FAIR), ...r.some(PARTLY, 2), r.pick(NOT), r.pick(BELOW), r.pick(GAINS)]).map((make) => make(r))), (xs) => { const ok = xs.reduce((s, x) => s + x.ok, 0), says = xs.reduce((s, x) => s + x.says, 0); return ok > 0 && ok < says - 3; });
    const says = items.reduce((s, x) => s + x.says, 0), ok = items.reduce((s, x) => s + x.ok, 0), below = items.filter((x) => x.find.startsWith('Charged below')).reduce((s, x) => s + x.says, 0), off = items.filter((x) => x.ok < 0).reduce((s, x) => s + x.ok, 0);
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} reports ${$(reported)} of EBITDA, and the seller says ${$(reported + says)} after adjustments. Your accountants have checked each line. What do you accept? Put 0 where nothing goes back, and a minus where something has to come off.`,
      show: [{ type: 'table', head: ['Line', 'What they found'], rows: items.map((x) => [x.name, x.find]) }], head: ['$ in millions', 'Seller', 'You accept'],
      rows: [
        { label: 'Reported EBITDA', cells: [reported, { given: reported }] },
        ...items.map((x) => ({ label: x.name, cells: [x.says, ask(x.ok, 'usdm', { decimals: 0, traps: [trap(x.says, x.ok < 0 ? `It is missing from the seller’s list. ${x.why}` : x.why), trap(-x.ok, x.ok < 0 ? 'Right size. It makes this year look better, so it comes off.' : 'Right size. It lowered EBITDA, so it goes back in.'), x.ok > 0 && x.ok < x.says && trap(x.says - x.ok, 'That is the normal part, and it stays a cost. The rest goes back.')] })] })),
        { label: 'Adjusted EBITDA', total: true, cells: [reported + says, ask(reported + ok, 'usdm', { decimals: 0, traps: [trap(reported + says, 'That is the seller’s number.'), trap(reported + ok + below, 'One of these was charged below EBITDA. It never came off, so it cannot go back.'), trap(reported + ok - off, 'You left out the line that is missing from the seller’s list.'), trap(ok, 'Add that to reported EBITDA.')] })] },
      ],
      hints: ['For each line, ask two things. Did it lower EBITDA in the first place? Will the next owner have it too?', 'A line that was charged below EBITDA never lowered it, so there is nothing to add back.'],
      solution: solution(`${$(reported + ok)}, against the seller’s ${$(reported + says)}.`, [...items.map((x) => step(`**${x.name}: ${x.ok ? $(x.ok) : 'nothing'}.** ${x.why}`)), step('Add what you accept to reported EBITDA.', `${$(reported)} ${items.filter((x) => x.ok).map((x) => `${x.ok < 0 ? '-' : '+'} ${$(Math.abs(x.ok))}`).join(' ')} = ${$(reported + ok)}`)], 'Only add back what came off EBITDA, is over, and has a bill. Then look for what the seller did not list.', `The seller shows ${$(reported + says)}. I get to ${$(reported + ok)}. One of its lines never came off EBITDA, some of the rest does not stand up, and one item that made the year look better was not on the list.`),
      seconds: level === 2 ? 130 : 160,
    };
  }),

  drill('acct.qoe/at-the-multiple', 'What one add-back is worth', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const add = rng.step(1, 9, 0.5), m = rng.pick([6, 7, 8, 9, 10, 11, 12]), loan = rng.pick([3, 4, 5]);
      return {
        kind: 'number', prompt: `${name} is being sold for ${times(m)} EBITDA. Lenders will lend the buyer ${times(loan)} EBITDA. The seller talks the buyer into one more add-back of ${$(add)}. What does that do to the price, and to the loan?`,
        fields: [blank('price', 'Added to the price', add * m, 'usdm', { traps: [trap(add, 'That is what it adds to EBITDA. The price is a multiple of that.'), trap(add * loan, 'That is what it adds to the loan.')] }), blank('loan', 'Added to the loan', add * loan, 'usdm', { traps: [trap(add * m, 'That is what it adds to the price.')] })],
        hints: ['Every dollar of EBITDA is paid for as many times as the multiple says.'],
        solution: solution(`${$(add * m)} on the price and ${$(add * loan)} on the loan.`, [step('The price counts each dollar of EBITDA at the multiple.', `${$(add)} * ${times(m)} = ${$(add * m)}`), step('So do the lenders.', `${$(add)} * ${times(loan)} = ${$(add * loan)}`)], 'An add-back is worth its size times the multiple. That is why both sides argue over small ones.', `At ${times(m)}, ${a($(add))} add-back is worth ${$(add * m)} of price. If it turns out to be false, the buyer has overpaid by that much, and has borrowed ${$(add * loan)} against profit that is not there.`),
        seconds: 40,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ reported: r.step(20, 90, 2), adds: r.step(6, 30, 1), part: r.pick([0.25, 0.4, 0.5, 0.6, 0.75]), m: r.pick([7, 8, 9, 10, 11, 12]) }), (v) => { const real = v.reported + v.adds * v.part, price = (v.reported + v.adds) * v.m; return whole(v.adds * v.part, (price / real) * 10) && v.adds <= 0.6 * v.reported && price / real - v.m >= 0.5; }), believed = v.adds * v.part, seller = v.reported + v.adds, real = v.reported + believed, price = seller * v.m;
      return {
        kind: 'number', prompt: `${name} reports ${$(v.reported)} of EBITDA. The seller adds back ${$(v.adds)} and asks for ${$(price)}, “only ${times(v.m)}”. You believe ${$(believed)} of the add-backs. What multiple would you really be paying, and what is the company worth at ${times(v.m)}?`,
        fields: [
          blank('real', 'Multiple you would really pay', price / real, 'x', { traps: [trap(v.m, 'That is on the seller’s EBITDA.'), trap(price / v.reported, 'That gives the seller nothing for the add-backs you do believe.')] }),
          blank('worth', `Worth at ${times(v.m)}`, real * v.m, 'usdm', { decimals: 0, traps: [trap(v.reported * v.m, 'You left out the add-backs you believe.'), trap(price - (v.adds - believed), 'You took the add-backs off the price once. Each dollar of them was counted at the multiple.')] }),
        ],
        hints: ['What is EBITDA with only the add-backs you believe?', `You see ${$(real)} of EBITDA.`],
        solution: solution(`Really ${times(price / real)}. At ${times(v.m)} it is worth ${$(real * v.m)}.`, [step('EBITDA you believe.', `${$(v.reported)} + ${$(believed)} = ${$(real)}`), step('The asking price over that.', `${$(price)} / ${$(real)} = ${times(price / real)}`), step('What the same multiple gives on your number.', `${$(real)} * ${times(v.m)} = ${$(real * v.m)}`)], 'A multiple is only as good as the EBITDA under it. Always ask: of which EBITDA?', `The seller’s ${times(v.m)} is on ${$(seller)}. I only believe ${$(real)}, so the same price is ${times(price / real)}. At ${times(v.m)} on my number it is worth ${$(real * v.m)}, which is ${$(price - real * v.m)} less.`),
        seconds: 80,
      };
    }
    const v = draw(rng, (r) => ({ ebitda: r.step(30, 150, 5), share: r.pick([0.2, 0.25, 0.3, 0.4]), lev: r.pick([4, 4.5, 5, 5.5]), more: r.pick([1, 1.5, 2]) }), (v) => { const debt = v.ebitda * v.lev, floor = debt / (v.lev + v.more), adds = v.ebitda * v.share; return whole(debt, floor, adds, ((v.ebitda - floor) / adds) * 20) && v.ebitda - floor < adds; }), debt = v.ebitda * v.lev, limit = v.lev + v.more, floor = debt / limit, adds = v.ebitda * v.share, room = v.ebitda - floor;
    return {
      kind: 'number', prompt: `${name} was bought with debt of ${times(v.lev)} adjusted EBITDA. That EBITDA is ${$(v.ebitda)}, and ${$(adds)} of it is add-backs. The loan says debt may never be more than ${times(limit)} EBITDA. How low can EBITDA go before the company breaks that promise, and what part of the add-backs would have to be false?`,
      fields: [
        blank('floor', 'Lowest EBITDA the loan allows', floor, 'usdm', { traps: [trap(v.ebitda * (1 - v.more / v.lev), 'The multiple moves the other way round from EBITDA. Divide the debt by the limit.'), trap(debt / v.lev, 'That is EBITDA today. Use the limit in the loan.')] }),
        blank('part', 'Part of the add-backs that would have to be false', room / adds, 'pct', { traps: [trap(room / v.ebitda, 'That is the drop as a part of EBITDA. The question is about the add-backs.')] }),
      ],
      hints: ['How much debt is there? The limit then tells you the EBITDA it needs.', `Debt is ${$(debt)}, and the limit is ${times(limit)}.`],
      solution: solution(`EBITDA can fall to ${$(floor)}, so ${pct(room / adds)} of the add-backs being false is enough.`, [step('Debt.', `${$(v.ebitda)} * ${times(v.lev)} = ${$(debt)}`), step('EBITDA at the limit.', `${$(debt)} / ${times(limit)} = ${$(floor)}`), step('Room to fall.', `${$(v.ebitda)} - ${$(floor)} = ${$(room)}`), step('Compare with the add-backs.', `${$(room)} / ${$(adds)} = ${pct(room / adds)}`)], 'Debt set on adjusted EBITDA leaves less room than it looks. Ask how much of the cushion is add-backs.', `There is ${$(debt)} of debt, so at ${times(limit)} the company needs ${$(floor)} of EBITDA. That is ${$(room)} below today. The add-backs are ${$(adds)}, so if ${pct(room / adds)} of them never turn into profit, the promise to lenders is broken even though the business did nothing wrong.`),
      seconds: 100,
    };
  }, ['val.multiples']),

  drill('acct.qoe/run-rate', 'Counting the whole year', [1, 2, 3], (rng, level) => {
    const name = named(rng, rng.pick(['Laundry', 'Coffee', 'Linen', 'Freight', 'Fasteners', 'Dental', 'Bakery', 'Alarm', 'Uniform', 'Packaging'])), at = rng.int(2, 10), started = `${MONTHS[at]} 1`, inside = 12 - at;
    if (level === 1) {
      const v = draw(rng, (r) => ({ sales: r.step(2, 40, 1), rise: r.pick([0.02, 0.03, 0.04, 0.05, 0.06, 0.08, 0.1]) }), (v) => whole(v.sales * v.rise * 10) && v.sales * v.rise >= 0.2), monthly = v.sales * v.rise;
      return {
        kind: 'number', prompt: `${name} sells ${$(v.sales)} a month. On ${started} it raised prices by ${pct(v.rise)}. Customers buy as much as before, and costs did not change. The year ends on December 31. How much of the rise is in this year’s EBITDA, and how much would you add to show a full year of it?`,
        fields: [
          blank('in', 'In the numbers already', monthly * inside, 'usdm', { traps: [trap(monthly * at, 'Those are the months before the rise. They are the ones that are missing.'), trap(monthly * 12, 'That is a full year of it.')] }),
          blank('add', 'To add for a full year', monthly * at, 'usdm', { traps: [trap(monthly * 12, 'That is the whole year. Part of it is in the numbers already, so you would count it twice.'), trap(monthly * inside, 'That part is in the numbers already.'), trap(monthly, 'That is one month.')] }),
        ],
        hints: ['How much more does it make in one month?', `It makes ${$(monthly)} more a month, and the new prices were there for ${many(inside, 'month')}.`],
        solution: solution(`${$(monthly * inside)} is in, and ${$(monthly * at)} is missing.`, [step('One month of the rise.', `${$(v.sales)} * ${pct(v.rise)} = ${$(monthly)}`), step(`The new prices ran for ${many(inside, 'month')}.`, `${inside} * ${$(monthly)} = ${$(monthly * inside)}`), step(`The first ${at} months are missing.`, `${at} * ${$(monthly)} = ${$(monthly * at)}`)], 'Add only the months that are missing. The rest is in the numbers already.', `The rise is worth ${$(monthly)} a month, or ${$(monthly * 12)} a year. ${many(inside, 'month')} of that ${inside === 1 ? 'is' : 'are'} in the numbers, so I add the other ${at}, which is ${$(monthly * at)}. I would want to see that customers stayed.`),
        seconds: 60,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ sales: r.step(4, 60, 2), rise: r.pick([0.05, 0.08, 0.1, 0.12, 0.15, 0.2]), lost: r.pick([0.02, 0.04, 0.05, 0.08, 0.1]), cost: r.pick([0.4, 0.5, 0.6, 0.7]) }), (v) => { const gain = v.sales * ((1 - v.lost) * (1 + v.rise - v.cost) - (1 - v.cost)); return whole(gain * 100, v.sales * (1 + v.rise) * (1 - v.lost) * 100, v.sales * v.cost * (1 - v.lost) * 100) && gain >= 0.1 && gain * at >= 1; }), sold = v.sales * (1 + v.rise) * (1 - v.lost), goods = v.sales * v.cost, less = goods * (1 - v.lost), before = v.sales - goods, now = sold - less, gain = now - before;
      return {
        kind: 'number', prompt: `${name} sold ${$(v.sales)} a month, and the goods it sold cost ${pct(v.cost)} of that. On ${started} it raised prices by ${pct(v.rise)}, and it now sells ${pct(v.lost)} fewer units. Each unit costs it the same as before. How much more does it make in a month, and how much would you add to this year’s EBITDA to show a full year?`,
        fields: [
          blank('gain', 'More profit each month', gain, 'usdm', { decimals: 2, traps: [trap(v.sales * v.rise, 'You left out the customers who stopped buying.'), trap(sold - v.sales, 'That is the change in sales. It also buys fewer goods now, so costs fall too.'), trap(v.sales * v.rise - v.sales * v.lost, 'You took the lost sales off in full. The goods for them were not bought, so that cost went too.')] }),
          blank('add', 'To add for a full year', gain * at, 'usdm', { decimals: 1, traps: [trap(gain * 12, 'That is the whole year. Part of it is in the numbers already.'), trap(gain * inside, 'Those months are in the numbers already.'), trap(v.sales * v.rise * at, 'You left out the customers who stopped buying.')] }),
        ],
        hints: ['Work out one month before and one month after. Both sales and the cost of goods change.', `Before, it made ${$(before)} a month after the cost of goods. Now it sells ${$(sold, 2)}.`],
        solution: solution(`${$(gain, 2)} a month, so add ${$(gain * at)}.`, [step('A month before the rise.', `${$(v.sales)} - ${$(goods)} = ${$(before)}`), step('Sales in a month after it.', `${$(v.sales)} * ${n(1 + v.rise, 2)} * ${n(1 - v.lost, 2)} = ${$(sold, 2)}`), step('Goods for fewer units cost less.', `${$(goods)} * ${n(1 - v.lost, 2)} = ${$(less, 2)}`), step('Compare the two months.', `${$(sold, 2)} - ${$(less, 2)} - ${$(before)} = ${$(gain, 2)}`), step(`The new prices are missing from ${at} months.`, `${at} * ${$(gain, 2)} = ${$(gain * at)}`)], 'A price rise is worth the higher price on what still sells, less the profit on what no longer does.', `The seller will show ${pct(v.rise)} on all sales, which is ${$(v.sales * v.rise)} a month. But ${pct(v.lost)} of the units are gone, so it is really ${$(gain, 2)}. ${many(at, 'month')} are missing from this year, so I would add ${$(gain * at)}.`),
        seconds: 130,
      };
    }
    const left = rng.int(3, 9), v = draw(rng, (r) => ({ reported: r.step(20, 80, 1), sales: r.step(4, 40, 2), margin: r.pick([0.25, 0.3, 0.4, 0.5, 0.6]), saving: r.step(1.2, 12, 0.6) }), (v) => whole((v.sales * v.margin * left) / 12 * 10, (v.saving * at) / 12 * 10) && Math.abs((v.sales * v.margin * left) / 12 - (v.saving * at) / 12) > 0.3), off = (v.sales * v.margin * left) / 12, add = (v.saving * at) / 12;
    return {
      kind: 'number', prompt: `${name} reports ${$(v.reported)} of EBITDA for the year to December 31. On ${started} it cut jobs, which saves ${$(v.saving)} a year. The seller mentions that. The seller does not mention that a customer who bought ${$(v.sales)} a year left at the end of ${MONTHS[left - 1]}. The goods and labor for that customer cost ${pct(1 - v.margin)} of its sales, and that cost stopped too. What would EBITDA be with both changes counted for the whole year?`,
      fields: [
        blank('add', 'Add for the job cuts', add, 'usdm', { traps: [trap(v.saving, `${many(inside, 'month')} of the saving ${inside === 1 ? 'is' : 'are'} in the numbers already.`), trap(v.saving - add, 'Those months are in the numbers already.')] }),
        blank('off', 'Take off for the customer', off, 'usdm', { traps: [trap((v.sales * left) / 12, 'Those are sales. The cost of serving that customer went away too.'), trap(v.sales * v.margin, `The customer was only there for ${many(left, 'month')}, so only that much is in the numbers.`), trap(v.sales * v.margin - off, 'Those months are gone from the numbers already. Take off the ones that are still in.')] }),
        blank('run', 'EBITDA at today’s pace', v.reported + add - off, 'usdm', { traps: [trap(v.reported + add, 'That is the seller’s version. The customer who left is still in it.'), trap(v.reported + add + off, 'The customer is gone, so that profit comes off.')] }),
      ],
      hints: ['Two changes, and each one is partly in the numbers. Which months are wrong for each?', `The saving is missing from ${many(at, 'month')}. The customer’s profit is still in for ${many(left, 'month')}.`],
      solution: solution(`${$(v.reported + add - off)}.`, [step(`The saving started on ${started}, so ${many(at, 'month')} are missing.`, `${$(v.saving)} * ${at} / 12 = ${$(add)}`), step('Profit from the customer in a full year.', `${$(v.sales)} * ${pct(v.margin)} = ${$(v.sales * v.margin)}`), step(`It is still in the numbers for ${many(left, 'month')}, and will not be there next year.`, `${$(v.sales * v.margin)} * ${left} / 12 = ${$(off)}`), step('Count both.', `${$(v.reported)} + ${$(add)} - ${$(off)} = ${$(v.reported + add - off)}`)], 'If good news is counted for a full year, bad news has to be as well.', `I give the seller the ${$(add)} of savings that are missing. But a customer who left is still in the numbers for ${many(left, 'month')}, and that is ${$(off)} of profit that will not come back. With both, EBITDA is ${$(v.reported + add - off)}.`),
      seconds: 120,
    };
  }),

  drill('acct.qoe/owner', 'The owner’s company', [1, 2], (rng, level) => {
    const name = companyName(rng), v = draw(rng, (r) => ({ reported: r.step(4, 15, 0.5), pay: r.step(1, 3, 0.1), base: r.pick([0.3, 0.4, 0.5, 0.6]), bonus: r.pick([0.2, 0.25, 0.5]), feet: r.pick([40, 50, 60, 80, 100, 120]), perFoot: r.pick([8, 9, 10, 12, 15]), rent: r.step(0.1, 0.8, 0.1), kin: r.step(0.1, 0.5, 0.1) }), (v) => whole(v.base * (1 + v.bonus) * 20, (v.feet * v.perFoot) / 100) && v.pay > v.base * (1 + v.bonus) + 0.3 && (v.feet * v.perFoot) / 1000 >= v.rent + 0.2), pay = v.base * (1 + v.bonus), rent = (v.feet * v.perFoot) / 1000, items: [string, number, number, string, string][] = [
      ['Owner’s pay', v.pay, pay, 'A new chief executive will cost less, so the difference goes back.', 'Someone has to run it after the owner leaves.'],
      ['Rent paid to the owner', v.rent, rent, 'The rent goes up to market after the sale, so EBITDA goes down.', 'The owner has been renting it out cheaply. A new owner will pay the market rent.'],
      ['Pay for relatives who do no work', v.kin, 0, 'Nobody has to replace them, so all of it goes back.', 'They do no work, so nobody replaces them.'],
    ], total = v.reported + items.reduce((s, [, b, m]) => s + b - m, 0), d = (x: number) => $(x, 2);
    return {
      kind: 'grid', unit: 'usdm', decimals: 2, prompt: `${name} belongs to one family. It reports ${d(v.reported)} of EBITDA. You want to see it the way a new owner would run it, with every cost at market price. What changes?`,
      show: level === 1 ? undefined : [facts([fact('A hired chief executive', `$${v.base * 1000},000 and a ${pct(v.bonus)} bonus`), fact('The building', `${v.feet},000 square feet`), fact('Market rent', `$${v.perFoot} a square foot a year`)])],
      head: ['$ in millions', 'In the books', 'At market', 'Change in EBITDA'],
      rows: [
        ...items.map(([label, book, market, why, back], i) => ({ label, cells: [book, level === 1 || i === 2 ? market : ask(market, 'usdm', { decimals: 2, traps: [i === 0 && trap(v.base, 'Add the bonus.')] }), ask(book - market, 'usdm', { decimals: 2, traps: [trap(market - book, `The other way round. ${why}`), trap(book, `That is the whole cost. ${back}`)] })] })),
        { label: 'EBITDA for a new owner', total: true, cells: ['', '', ask(total, 'usdm', { decimals: 2, traps: [trap(v.reported + v.pay - pay + v.kin, 'You left out the rent. It is too low today, so EBITDA is too high.'), trap(v.reported + v.pay - pay + v.kin + rent - v.rent, 'The rent goes up, so EBITDA goes down.'), spare(v.reported + v.pay + v.kin - rent, 'Compare each cost with what it will be. Some of it stays.')] })] },
      ],
      hints: ['A cost that will be lower raises EBITDA. A cost that will be higher lowers it.', level === 1 ? 'Take the market price off what is in the books, line by line.' : `Rent at market is ${v.feet},000 times $${v.perFoot}.`],
      solution: solution(`${d(total)}, against ${d(v.reported)} reported.`, [
        ...(level === 1 ? [] : [step('Pay at market, with the bonus.', `${d(v.base)} * ${n(1 + v.bonus, 2)} = ${d(pay)}`), step('Rent at market.', `${v.feet},000 * $${v.perFoot} = $${n(v.feet * v.perFoot, 0)},000`)]),
        ...items.map(([label, book, market, why]) => step(`${label}. ${why}`, `${d(book)} - ${d(market)} = ${d(book - market)}`)), step('Put them together.', `${d(v.reported)} + ${d(v.pay - pay)} - ${d(rent - v.rent)} + ${d(v.kin)} = ${d(total)}`),
      ], 'In a family company, put every deal with the owner at market price. Some of them raise EBITDA and some lower it.', `The owner takes ${d(v.pay)} and a hired chief would cost ${d(pay)}, so ${d(v.pay - pay)} goes back, and so does the ${d(v.kin)} for relatives. But the rent is ${d(rent - v.rent)} below market, and that has to come off. I get ${d(total)}.`),
      seconds: level === 1 ? 90 : 130,
    };
  }),
];
