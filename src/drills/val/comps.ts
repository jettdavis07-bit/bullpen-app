/** Comparable companies: who belongs in the group, what the group says, and the walk from there to a price per share. */
import { cap, list, millions } from '~/core/fmt';
import { makeCompany, peersOf, usualEbitda, type PeerCompany } from '~/finance/company';
import { applyMultiple, compsTable, statsOf, type Peer } from '~/finance/multiples';
import { companyName, companyNames, drill, fact, facts, options, ps, solution, step, trap, type Draft, type Drill, type Rich, type Rng } from '~/drills/kit';
import { $, ask, blank, cardSteps, clean, deal, draw, normal, num, pct, places, row, slips, sorted, times, whole, type Card, type Item } from './_kit';

/** A client and the companies somebody has suggested. The first three on each side are the plain ones. */
interface Client { what: string; in: [text: Rich, why: Rich][]; out: [text: Rich, why: Rich][] }
const CLIENTS: Client[] = [
  { what: 'runs a chain of low-price gyms', in: [
    ['Runs climbing gyms with monthly members', 'Members pay every month and cancel in the same months of the year, and rent is one of the largest costs.'],
    ['Runs yoga studios with monthly members', 'It lives on the same thing: how many members join, and how many stay.'],
    ['Runs swim clubs with monthly members', 'A building, a monthly fee and people who may cancel. The numbers move for the same reasons.'],
    ['Lends its brand to gym owners and runs 200 gyms itself', 'Part of its income is fees, so look at that part, but most of what moves it is the same.'],
  ], out: [
    ['Makes treadmills', 'It sells each machine once. When gyms stop opening, its orders stop, and a gym keeps its members.'],
    ['Sells protein shakes in supermarkets', 'It is a food company. The word “fitness” is all they share.'],
    ['Runs hospitals', 'Insurers pay most of its bills, and its patients do not choose to come.'],
    ['Runs luxury hotels, each with a gym', 'Guests pay for the room. In a slump people cut travel first.'],
  ] },
  { what: 'distributes plumbing parts to contractors', in: [
    ['Distributes electrical supplies to contractors', 'It has the same customers and the same work: buy in bulk, store it, deliver tomorrow.'],
    ['Distributes roofing materials to builders', 'It keeps a thin slice of each sale and has its money in stock, just like the client.'],
    ['Distributes heating and cooling parts to repair crews', 'Repair work goes on in bad years too, and so do orders for parts.'],
    ['Distributes lumber and doors to builders', 'It leans more on new homes, so expect rougher years, but it earns its money the same way.'],
  ], out: [
    ['Makes faucets in its own factories', 'A factory keeps far more of each sale than a warehouse, and has to pay for machines.'],
    ['Runs home improvement stores for homeowners', 'It sells to other people, from stores that need rent and staff on every corner.'],
    ['Sells software to plumbing companies', 'It has no warehouse and almost no cost for one more customer.'],
    ['Fixes pipes with its own crews and vans', 'It sells hours of work. The client sells the parts.'],
  ] },
  { what: 'sells software that dentists pay for every month', in: [
    ['Sells software that vets pay for every month', 'The customers are small clinics that hardly ever switch, and they pay the same way.'],
    ['Sells billing software to eye doctors by subscription', 'Investors ask it the same two questions: how fast it grows, and how many customers leave.'],
    ['Sells booking software to physical therapists by subscription', 'The customer is a small practice with a monthly fee and no wish to learn a new system.'],
    ['Sells payroll software to small companies by subscription', 'It serves other customers, and they pay every month and rarely leave.'],
  ], out: [
    ['Runs 300 dental offices', 'It sells care. Every extra patient needs a chair and a dentist.'],
    ['Makes dental X-ray machines', 'It sells a machine once every ten years, from a factory.'],
    ['Installs software for hospitals, billed by the hour', 'It sells hours, so growing means hiring. The client can grow without that.'],
    ['Makes video games', 'It is software, but one game sells and the next one does not. Players spend when they feel like it, and a dentist pays every month.'],
  ] },
  { what: 'makes crackers and cookies for supermarkets', in: [
    ['Makes breakfast cereal for supermarkets', 'It has the same buyers, the same shelves, and people eat it in good years and bad.'],
    ['Makes nuts and dried fruit in small bags', 'It is a packaged snack with a brand, sold through the same stores.'],
    ['Makes frozen pizza for supermarkets', 'Supermarkets decide its price and its shelf space, as they do for the client.'],
    ['Makes chips under its own brand and for store brands', 'Store brands earn less, so its margin may be lower. The business is the same.'],
  ], out: [
    ['Runs a chain of supermarkets', 'It keeps a few cents of each dollar it sells. It is the customer.'],
    ['Grows potatoes and wheat', 'It sells a crop at whatever the market pays that day. It has no brand and no say in the price.'],
    ['Makes cardboard boxes for food companies', 'It sells to factories, and its profit follows the price of paper.'],
    ['Runs a chain of doughnut shops', 'It sells to people at the counter, and pays rent and staff in every shop.'],
  ] },
  { what: 'tests elevators, because the law asks for it every year', in: [
    ['Tests fire alarms on a schedule set by law', 'Its customers pay because the test is due, in good years and bad.'],
    ['Inspects boilers on a schedule set by law', 'It sends people out in vans to do work that nobody can put off.'],
    ['Tests water valves for towns every year', 'The work comes back every year without anyone having to sell it again.'],
    ['Inspects bridges for state governments', 'The contracts are larger, and the work is as steady.'],
  ], out: [
    ['Makes elevators for new towers, and leaves the upkeep to others', 'It sells when towers go up. In a building slump its orders fall and the tests go on.'],
    ['Builds office towers', 'Its work depends on new projects, and one bad contract can cost it a year of profit.'],
    ['Paints buildings', 'An owner who is short of money can wait another year to paint.'],
    ['Owns office buildings and rents them out', 'It earns rent on property. Elevators are one of its costs.'],
  ] },
  { what: 'runs a chain of clinics for pets', in: [
    ['Runs animal emergency hospitals', 'It has the same patients and the same scarce staff, and owners pay on the spot.'],
    ['Runs dental offices in the suburbs', 'It is a chain of small clinics that buys out local owners and lives on repeat visits.'],
    ['Runs eye care clinics', 'It has the same kind of site and staff, and patients who come back every year.'],
    ['Runs grooming and boarding for pets in 400 places', 'It serves the same owners from small sites like a clinic’s, and they come back every few weeks. Grooming is easier to put off than a sick dog, so say on the page that this one fits less well.'],
  ], out: [
    ['Makes pet food', 'It runs factories and sells through stores.'],
    ['Sells pet insurance', 'It takes money first and pays claims later, so EBITDA hardly describes it.'],
    ['Is testing its first drug for dogs', 'It has no sales yet. Its value hangs on whether one drug is approved.'],
    ['Sells pet toys online', 'It is a store, and any other website can sell the same toy. Nobody comes back because of the vet.'],
  ] },
  { what: 'hauls groceries for supermarkets under yearly contracts', in: [
    ['Hauls refrigerated food for supermarkets in other states', 'It has the same trucks, the same customers and the same kind of contract.'],
    ['Hauls packaged goods for food makers under contract', 'Its trucks are full in good years and bad, because people keep eating.'],
    ['Hauls restaurant supplies on set routes', 'Restaurants slow down more in a slump, and otherwise it is the same work.'],
    ['Hauls mail and parcels between warehouses under contract', 'The load is different. The trucks, the drivers and the fuel bill are the same.'],
  ], out: [
    ['Makes trucks', 'Its orders double in a boom and halve in a slump.'],
    ['Finds truckers for shippers and owns no trucks', 'It takes a small cut of each load and has almost no equipment, so its EBITDA is close to cash. A trucker has to replace its trucks.'],
    ['Runs a chain of supermarkets', 'It is the customer.'],
    ['Leases ships to oil companies', 'It moves things for a living, and that is where it ends. Its rates follow world trade and oil.'],
  ] },
];
const cardsOf = (c: Client, plain: boolean): Card[] => (['in', 'out'] as const).flatMap((bin) => c[bin].slice(0, plain ? 3 : 4).map(([text, why]): Card => [text, bin, why]));
const BINS = [{ id: 'in', label: 'Use it for the range' }, { id: 'out', label: 'Leave it out' }];

/** Whole made-up companies from a screen: three in the same line of work, and one or two that a careful analyst takes out for a reason that can be seen on the card. */
function screen(rng: Rng): { name: string; what: string; revenue: number; margin: number; good: PeerCompany[]; odd: PeerCompany[] } {
  return draw(rng, (r) => {
    const c = makeCompany(r.int(1, 2 ** 31), { listed: false, size: r.pick(['small', 'mid'] as const), health: r.pick(['strong', 'steady'] as const) }), all = peersOf(c), { revenue } = c.history[c.history.length - 1].is, margin = usualEbitda(c).ebitda / revenue;
    const apart = (p: PeerCompany): number => Math.max(p.revenue / revenue, revenue / p.revenue), off = (p: PeerCompany): number => Math.abs(p.margin - margin);
    const good = all.filter((p) => p.belongs && p.fit !== 'loose' && p.debtToEbitda < 3.5 && apart(p) < 6 && off(p) < 0.1);
    // An offer is a question of its own: that company stays in, at its old price. Another line of work has to show in the margin.
    const odd = all.filter((p) => !p.belongs && (/^Debt|^Its revenue/.test(p.why) || (/runs a different business/.test(p.why) && off(p) >= 0.1)));
    return { name: c.name, what: c.what, revenue, margin, good: r.some(good, Math.min(3, good.length)), odd };
  }, (s) => s.good.length === 3 && s.odd.length > 0, 200);
}

interface Line { name: string; price: number; shares: number; netDebt: number; ebitda: number; /** A one-time cost inside that EBITDA. */ charge: number }
const equityOf = (l: Line): number => l.price * l.shares, evOf = (l: Line): number => equityOf(l) + l.netDebt, usual = (l: Line): number => l.ebitda + l.charge;
const asPeer = (l: Line): Peer => ({ name: l.name, ev: evOf(l), equity: equityOf(l), metrics: { ebitda: usual(l) } });

/** Four peers close together, and one that is not. */
interface Odd { fact: Rich; ev: number; ebitda: number; right: [Rich, Rich]; wrong: [Rich, Rich][]; steps: { say: Rich; math?: string }[]; rule: Rich; say: Rich }
type Story = (rng: Rng, name: string, mid: number, others: readonly number[]) => Odd;
const DROP: [Rich, Rich] = ['Take it off the page and say nothing', 'A client who finds it first will wonder what else was left out. Fix the number, and put a note under the table.'];
const middle = (xs: readonly number[]): number => statsOf(xs).median;
const STORIES: Story[] = [
  // A bad year.
  (rng, name, mid) => {
    const v = draw(rng, (r) => ({ usual: r.step(60, 180, 10), now: r.step(20, 90, 5), m: mid + r.pick([-0.5, 0, 0.5]) }), (v) => clean(0.5, (v.usual * v.m) / v.now) && (v.usual * v.m) / v.now >= mid * 1.9 && (v.usual * v.m) / v.now <= mid * 3.2), ev = v.usual * v.m, m = ev / v.now;
    return {
      fact: `A fire closed its largest site for half a year, and that site is open again. ${name} makes about ${$(v.usual)} of EBITDA in a normal year.`, ev, ebitda: v.now,
      right: [`Show it on a normal year, at ${times(v.m)}, with a note`, 'The value hardly moved and EBITDA fell for one year. On a normal year it is priced like the others.'],
      wrong: [[`Leave it at ${times(m)}, because that is what the market pays`, `Nobody pays ${times(m)} for a normal year of this business. They pay ${$(ev)}, and they expect EBITDA to come back.`], DROP, ['Keep it as it is and use the average, so that every peer counts', 'An average takes the fire at full weight. A fire in another state would then help to set the price of your client.']],
      steps: [{ say: 'The enterprise value did not collapse. Only this year’s EBITDA did.', math: `${$(ev)} / ${$(v.now)} = ${times(m)}` }, { say: 'Put the same value over a normal year.', math: `${$(ev)} / ${$(v.usual)} = ${times(v.m)}` }],
      rule: 'A very high multiple is most often a bad year for EBITDA.', say: `${name} is at ${times(m)} because a fire took EBITDA down to ${$(v.now)}. On its normal ${$(v.usual)} it is at ${times(v.m)}, so I would show that with a footnote.`,
    };
  },
  // Somebody has made an offer.
  (rng, name, mid) => {
    const v = draw(rng, (r) => ({ before: r.step(20, 50, 2), premium: r.pick([0.25, 0.3, 0.35, 0.4, 0.5]), shares: r.step(20, 80, 5), debt: r.step(40, 300, 20), e: r.step(40, 200, 10) }), (v) => { const old = v.before * v.shares + v.debt, now = old + v.before * v.premium * v.shares; return clean(0.5, old / v.e) && Math.abs(old / v.e - mid) <= 1 && whole(v.before * v.premium * 2) && now / v.e >= mid + 2; }), old = v.before * v.shares + v.debt, offer = v.before * (1 + v.premium), now = offer * v.shares + v.debt;
    return {
      fact: `On Tuesday a buyer offered ${ps(offer)} a share for it, and the price jumped to that. It was at ${ps(v.before)} the day before, with ${num(v.shares)}m diluted shares and ${$(v.debt)} of net debt.`, ev: now, ebitda: v.e,
      right: [`Use its price from before the offer, which gives ${times(old / v.e)}`, 'That is what investors paid for ordinary shares. Once the deal is signed, it goes on the page with past deals.'],
      wrong: [['Use today’s price, because it is the latest', 'Today’s price has a takeover premium in it. The other four do not.'], ['Take it out, because the offer shows it was never a fair peer', 'It was a fair peer last week, and you know what it traded at then. Some teams do leave such a company out, because its price now follows the offer, and say so in a footnote.'], [`Add ${pct(v.premium)} to the share prices of the other four`, 'Nobody has offered to buy the others, so nothing is added to them.']],
      steps: [{ say: `Go back to the last price before the news, ${ps(v.before)}, and work out the value again.`, math: `${ps(v.before)} * ${num(v.shares)}m + ${$(v.debt)} = ${$(old)}` }, { say: 'Divide by the same EBITDA. Nothing about the business changed overnight.', math: `${$(old)} / ${$(v.e)} = ${times(old / v.e)}` }],
      rule: 'A price with an offer in it is what one buyer pays for all of it. The page is about what investors pay for a few shares.', say: `I keep ${name} at its price from before the offer, which is ${times(old / v.e)}, and footnote the date. If the deal is signed, it goes on the page of past deals.`,
    };
  },
  // A charge that will not come back.
  (rng, name, mid) => {
    const v = draw(rng, (r) => ({ e: r.step(40, 150, 5), charge: r.step(10, 60, 5), m: mid + r.pick([-0.5, 0, 0.5]) }), (v) => { const now = ((v.e + v.charge) * v.m) / v.e; return clean(0.1, now) && now >= mid + 2.5 && now <= mid * 2; }), ev = (v.e + v.charge) * v.m, m = ev / v.e, twice = v.e - v.charge;
    return {
      fact: `Its ${$(v.e)} of EBITDA is after a cost of ${$(v.charge)} to settle a lawsuit, the first in its history.`, ev, ebitda: v.e,
      right: [`Add the ${$(v.charge)} back, which gives ${times(v.m)}`, 'The multiple should show what people pay for a normal year, and this cost will not come again.'],
      wrong: [[`Leave it at ${times(m)}, because ${$(v.e)} is what it reported`, 'Then somebody else’s lawsuit makes your client look worth more.'], [twice > 0 ? `Take the ${$(v.charge)} off, which gives ${times(ev / twice)}` : `Take the ${$(v.charge)} off EBITDA as well`, 'It has come off once already. That is why EBITDA is low.'], DROP],
      steps: [{ say: 'Put EBITDA back to a normal year.', math: `${$(v.e)} + ${$(v.charge)} = ${$(v.e + v.charge)}` }, { say: 'Divide the value by that.', math: `${$(ev)} / ${$(v.e + v.charge)} = ${times(v.m)}` }],
      rule: 'One-time costs go back on before you work out a multiple. Check that they really happen once, and do the same for every peer.', say: `I add the ${$(v.charge)} back, so EBITDA is ${$(v.e + v.charge)} and the multiple is ${times(v.m)}. I would look at a few earlier years to make sure it really is a one-off.`,
    };
  },
  // A gain that will not come back.
  (rng, name, mid) => {
    const v = draw(rng, (r) => ({ e: r.step(40, 180, 5), gain: r.step(10, 80, 5), m: mid + r.pick([0, 0.5]) }), (v) => { const now = ((v.e - v.gain) * v.m) / v.e; return v.e > v.gain * 1.5 && clean(0.1, now) && now <= mid - 2; }), ev = (v.e - v.gain) * v.m, m = ev / v.e;
    return {
      fact: `Its ${$(v.e)} of EBITDA includes ${$(v.gain)} from selling an old building for more than it stood at in the books.`, ev, ebitda: v.e,
      right: [`Take the ${$(v.gain)} out, which gives ${times(v.m)}`, 'It does not sell buildings for a living, and this one is gone.'],
      wrong: [[`Leave it at ${times(m)}: it is simply the cheapest of the five`, 'It looks cheap because of money it can only make once.'], [`Add the ${$(v.gain)} to EBITDA, which gives ${times(ev / (v.e + v.gain))}`, 'It is in there already. Adding it again makes the multiple even less true.'], DROP],
      steps: [{ say: 'Take the gain out of EBITDA.', math: `${$(v.e)} - ${$(v.gain)} = ${$(v.e - v.gain)}` }, { say: 'Divide the value by what is left.', math: `${$(ev)} / ${$(v.e - v.gain)} = ${times(v.m)}` }],
      rule: 'Good surprises come out just as bad ones go back in.', say: `The ${$(v.gain)} came from selling a building, so I take it out. On ${$(v.e - v.gain)} the multiple is ${times(v.m)}, close to the others.`,
    };
  },
  // One company counts stock pay in another way.
  (rng, name, mid) => {
    const v = draw(rng, (r) => ({ e: r.step(40, 180, 5), stock: r.step(10, 60, 5), m: mid + r.pick([0, 0.5]) }), (v) => { const now = ((v.e - v.stock) * v.m) / v.e; return v.e > v.stock * 1.6 && clean(0.1, now) && now <= mid - 2; }), ev = (v.e - v.stock) * v.m, m = ev / v.e;
    return {
      fact: `It pays staff ${$(v.stock)} a year in stock and adds that back to get to ${$(v.e)} of EBITDA. The other four count stock pay as a cost.`, ev, ebitda: v.e,
      right: [`Count its stock pay as a cost too, which gives ${times(v.m)}`, 'Then all five are measured the same way. Without the stock it would have to pay those people more cash.'],
      wrong: [[`Leave it at ${times(m)}, because companies may add stock pay back`, 'They may, and many do. On this page the other four do not, so the five are not measured alike.'], [`Add the ${$(v.stock)} back once more, which gives ${times(ev / (v.e + v.stock))}`, 'It has been added back already. That is why EBITDA is high.'], DROP],
      steps: [{ say: 'Take the stock pay off, so that all five treat it the same way.', math: `${$(v.e)} - ${$(v.stock)} = ${$(v.e - v.stock)}` }, { say: 'Divide the value by that.', math: `${$(ev)} / ${$(v.e - v.stock)} = ${times(v.m)}` }],
      rule: 'Before you compare multiples, make sure that EBITDA means the same thing in every row.', say: `It adds back ${$(v.stock)} of stock pay and the others do not. On the same basis its EBITDA is ${$(v.e - v.stock)} and it is at ${times(v.m)}.`,
    };
  },
  // A loss.
  (rng, name, mid, others) => {
    const v = draw(rng, (r) => ({ loss: r.step(10, 40, 5), m: r.int(8, 30) }), (v) => v.loss * v.m >= 200), ev = v.loss * v.m, med = middle(others), withIt = middle([...others, -v.m]);
    return {
      fact: 'It lost a large customer in the spring and has not replaced it.', ev, ebitda: -v.loss,
      right: [`Write “n/m” for it, and take the median of the other four, ${times(med)}`, 'The letters stand for “not meaningful”. The company stays on the page, and its multiple is not counted.'],
      wrong: [[`Count it as ${times(-v.m)}, which makes the median ${times(withIt)}`, 'A negative multiple says nothing about price. It would only drag the middle down.'], ['Count it as 0.0x, because it earns nothing', 'Zero would say that the company is free. It costs ' + $(ev) + '.'], [`Leave the minus sign off and count it as ${times(v.m)}`, 'The number comes from a loss. Without the sign it looks like an expensive company that makes money.']],
      steps: [{ say: 'A multiple asks how many years of EBITDA you pay for. With a loss there is no answer to that.' }, { say: `Take the middle of the other four: ${row(sorted(others))}.`, math: `(${times(sorted(others)[1])} + ${times(sorted(others)[2])}) / 2 = ${times(med)}` }],
      rule: 'A multiple of a loss means nothing. Write n/m and leave it out of the median.', say: `I write n/m for ${name} and use the other four, which gives ${times(med)}. If the loss is only for this year, I could use next year’s EBITDA for all five.`,
    };
  },
];

export const drills: Drill[] = [
  drill('val.comps/belongs', 'Pick the peer group', [1, 2, 3], (rng, level) => {
    const hints = ['For each one, ask who pays it and what for. Then ask what a bad year looks like.', 'The same word in the description proves little. A company that sells to your client is not like your client.'], rule = 'Pick peers by how they make money: who pays, how often, and what it takes to serve them.';
    if (level === 3) {
      const s = screen(rng), about = (p: PeerCompany): Rich => `**${p.company.name}** ${p.does}. Revenue ${millions(p.revenue)}, EBITDA margin ${pct(Math.round(p.margin * 100) / 100)}, debt ${times(Math.round(p.debtToEbitda * 10) / 10)} EBITDA`;
      const cards = rng.shuffle([...s.good.map((p) => ({ text: about(p), bin: 'in', why: p.why })), ...s.odd.map((p) => ({ text: about(p), bin: 'out', why: p.why }))]);
      return {
        kind: 'sort', prompt: `**${s.name}** is a private company. What it does: ${s.what} It has ${millions(s.revenue)} of revenue and an EBITDA margin of ${pct(Math.round(s.margin * 100) / 100)}. A search by industry code turned up ${s.odd.length === 1 ? 'four' : 'five'} listed companies. Which would you use for the range of multiples?`,
        bins: BINS, cards, hints: [`${s.odd.length === 1 ? 'One of them does' : 'Two of them do'} not belong. Look at what each one does and at its margin, then at its size and its debt.`, 'Take out one that runs another kind of business, one that is many times larger or smaller, and one whose lenders have become the story.'],
        solution: solution(`Use ${s.good.map((p) => p.company.name).join(', ')}.`, cardSteps(cards.map((c) => ({ ...c, text: /\*\*(.+?)\*\*/.exec(c.text)![1] }))), 'An industry code finds names. What a company does, its size and its debt decide whether it belongs.', 'I start from what each company does, then look at size and debt. The ones I take out stay in my notes with the reason, because somebody will ask.'),
        seconds: 120,
      };
    }
    const c = rng.pick(CLIENTS), cards = deal(rng, cardsOf(c, level === 1), level === 1 ? { in: 2, out: 2 } : { in: 3, out: 3 });
    return {
      kind: 'sort', prompt: `Your client ${c.what}. ${rng.pick(['Which of these listed companies would you compare it with?', 'Somebody has suggested these listed companies as peers. Which ones would you use?', 'Which of these belong in its peer group?'])}`, bins: BINS, cards, hints,
      solution: solution(`Use the ones that make their money the way the client does.`, cardSteps(cards), rule, `I look for companies with the same kind of customer and the same good and bad years. My client ${c.what}, so I want peers I can explain in one sentence each.`),
      seconds: level === 1 ? 45 : 70,
    };
  }),

  drill('val.comps/table', 'Fill in the comps table', [2, 3], (rng, level): Draft => {
    const names = companyNames(rng, 3, rng.pick(['industrial', 'consumer', 'health', 'services'] as const)), odd = rng.int(0, 1), rich = 1 - odd;
    const seen: number[] = [], lines = names.map((name, i): Line => {
      const l = draw(rng, (r) => ({ name, price: r.step(10, 60, 2), shares: r.step(20, 120, 5), netDebt: level === 3 && i === rich ? -r.step(20, 120, 10) : r.step(40, 600, 20), ebitda: r.step(40, 300, 10), charge: level === 3 && i === odd ? r.step(10, 60, 10) : 0 }), (l) => { const m = evOf(l) / usual(l); return clean(0.5, m) && m >= 6 && m <= 13 && !seen.includes(m) && l.netDebt < equityOf(l) && l.charge < l.ebitda * 0.4; });
      seen.push(evOf(l) / usual(l));
      return l;
    });
    const col = compsTable(lines.map(asPeer), ['ebitda']).columns[0], ms = col.values as number[], median = col.all!.median, mine = lines.slice(0, 2), each = <T,>(f: (l: Line, i: number) => T): T[] => mine.map(f), charged = lines[odd], hard = level === 3, done = `${names[2]} is done, at ${times(ms[2])}.`;
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, head: ['$ in millions', ...mine.map((l) => l.name.split(' ')[0])],
      prompt: hard ? `Finish the comps page. The EBITDA of ${names[odd]} is after a one-time cost of ${$(charged.charge)} for closing a site, and ${names[rich]} has more cash than debt. ${done}` : `Finish the comps page for ${names[0]} and ${names[1]}: from the share price to enterprise value, and from there to a multiple. ${done}`,
      rows: [
        { label: 'Share price', cells: each((l) => ({ given: l.price, unit: 'ps' })) }, { label: 'Diluted shares', cells: each((l) => ({ given: l.shares, unit: 'shares', decimals: 0 })) },
        { label: 'Equity value', cells: each((l) => ask(equityOf(l), 'usdm', { decimals: 0 })) },
        { label: 'Net debt', cells: each((l) => l.netDebt) },
        { label: 'Enterprise value', total: true, cells: each((l) => ask(evOf(l), 'usdm', { decimals: 0, traps: [l.netDebt > 0 ? trap(equityOf(l) - l.netDebt, 'You took the net debt off. A buyer of the whole company has to deal with the lenders too, so it goes on top.') : trap(equityOf(l) - l.netDebt, 'Net debt below zero means more cash than debt. The buyer gets that cash, so the value of the business is lower than the value of the shares.'), trap(equityOf(l), 'That is only the shares. The net debt is still missing.')] })) },
        { label: 'EBITDA, last twelve months', cells: each((l) => l.ebitda) },
        ...(hard ? [{ label: 'EBITDA in a normal year', cells: each((l) => ask(usual(l), 'usdm', { decimals: 0, traps: [trap(l.ebitda - l.charge, 'The cost has come off already. It goes back on.'), trap(l.ebitda, 'The site closes only once. Put the cost back, so that this shows a normal year.')] })) }] : []),
        { label: 'EV/EBITDA', cells: each((l) => ask(evOf(l) / usual(l), 'x', { traps: [trap(equityOf(l) / usual(l), 'You divided equity value. EBITDA is there for lenders and shareholders, so it goes with enterprise value.'), trap(evOf(l) / l.ebitda, 'That is on the EBITDA it reported, with the one-time cost still in it.'), trap(usual(l) / evOf(l), 'You turned it upside down. The value goes on top.')] })) },
        { label: 'Median of the three', total: true, cells: ['', ask(median, 'x', { traps: [trap((ms[0] + ms[1] + ms[2]) / 3, 'That is the average. The median is the one in the middle when you line them up.'), trap((ms[0] + ms[1]) / 2, `That is halfway between these two. ${names[2]} counts as well.`)] })] },
      ],
      hints: ['Price times diluted shares is what the shareholders own. The lenders come on top of that.', hard ? 'The cost of closing the site goes back on before you divide. Net debt below zero comes off.' : `For ${names[0]}, equity value is ${$(equityOf(lines[0]))} and enterprise value is ${$(evOf(lines[0]))}.`],
      solution: solution(`They trade at ${row(ms)} EBITDA, and the median is ${times(median)}.`, [
        ...mine.map((l, i) => step(`**${l.name}.** Price times shares, then plus net debt, over EBITDA${l.charge ? ' with the one-time cost put back' : l.netDebt < 0 ? '. It has more cash than debt, so that comes off' : ''}.`, `${ps(l.price)} * ${l.shares}m = ${$(equityOf(l))}, (${$(equityOf(l))} ${l.netDebt < 0 ? '-' : '+'} ${$(Math.abs(l.netDebt))}) / ${l.charge ? `(${$(l.ebitda)} + ${$(l.charge)})` : $(l.ebitda)} = ${times(ms[i])}`)),
        step(`Line them up with the ${times(ms[2])} of ${names[2]}: ${row(sorted(ms))}. The middle one is ${times(median)}.`),
      ], 'Equity value, plus net debt, over the EBITDA of a normal year. Do the same thing in every column.', `They trade at ${times(sorted(ms)[0])} to ${times(sorted(ms)[2])}, with a median of ${times(median)}.${hard ? ` I put the ${$(charged.charge)} for closing a site back into EBITDA for ${charged.name}, because it happens once.` : ''}`),
      seconds: hard ? 200 : 150,
    };
  }, ['ev.pairs']),

  drill('val.comps/middle', 'Find the median and quartiles', [1, 2, 3], (rng, level): Draft => {
    const client = companyName(rng), e = rng.step(20, 90, 10);
    if (level === 3) {
      const xs = draw(rng, (r) => { const m = r.step(8, 11, 0.5); return r.shuffle([-3, -2, -1, 0, 1, 2, 3].map((k) => m + k * 1 + r.pick([-0.5, 0, 0.5]))); }, (xs) => { const s = sorted(xs); return new Set(xs).size === 7 && s[0] >= 5 && s[6] <= 16 && s[1] !== s[2] && s[4] !== s[5]; }), s = sorted(xs), t = statsOf(xs), debt = e * rng.pick([1, 1.5, 2, 2.5]), ends = [{ at: 'Low end', m: t.q1, words: 'the second and the third from the bottom', near: [s[1], s[2]], far: s[0] }, { at: 'High end', m: t.q3, words: 'the second and the third from the top', near: [s[4], s[5]], far: s[6] }];
      return {
        kind: 'grid', unit: 'usdm', decimals: 1, head: ['', '25th', '75th'],
        prompt: `Seven peers trade at ${row(xs)} EBITDA. ${client} has ${$(e)} of EBITDA and ${$(debt)} of net debt. Fill in the range you would show, from the 25th to the 75th percentile. With seven numbers in order, the 25th is halfway between the second and the third, the way Excel’s QUARTILE does it.`,
        rows: [
          { label: 'Multiple', cells: ends.map((x) => ask(x.m, 'x', { decimals: 2, traps: [...x.near.map((n) => trap(n, `Take the halfway point between ${x.words}. That is only one of them.`)), trap(x.far, 'That is the end of the whole group. The middle half starts further in.'), trap(t.median, 'That is the median, in the middle of the whole group.')] })) },
          { label: 'Enterprise value', cells: ends.map((x) => ask(x.m * e, 'usdm', { decimals: places(x.m * e) })) },
          { label: 'Equity value', total: true, cells: ends.map((x) => ask(x.m * e - debt, 'usdm', { decimals: places(x.m * e - debt), traps: [trap(x.m * e + debt, 'Coming down from the business to the shares, net debt comes off.'), trap(x.m * e, 'Net debt still has to come off.')] })) },
        ],
        hints: [`Line them up first: ${row(s)}.`, `The 25th percentile is halfway between ${times(s[1])} and ${times(s[2])}. The 75th is halfway between ${times(s[4])} and ${times(s[5])}.`],
        solution: solution(`${times(t.q1)} to ${times(t.q3)}. For the shares that is ${$(t.q1 * e - debt)} to ${$(t.q3 * e - debt)}.`, [
          step(`In order: ${row(s)}.`), step('The 25th percentile lies halfway between the second and the third.', `(${times(s[1])} + ${times(s[2])}) / 2 = ${times(t.q1)}`), step('The 75th lies halfway between the fifth and the sixth.', `(${times(s[4])} + ${times(s[5])}) / 2 = ${times(t.q3)}`),
          ...ends.map((x) => step(`${x.at}: multiply by EBITDA and take off net debt.`, `${times(x.m)} * ${$(e)} - ${$(debt)} = ${$(x.m * e - debt)}`)),
        ], 'The middle half of the group, from the 25th to the 75th percentile, is a fair range to show. It leaves out the oddest companies at both ends without anybody having to argue about them.', `The middle half of the peers trades at ${times(t.q1)} to ${times(t.q3)}. On ${$(e)} of EBITDA, less ${$(debt)} of net debt, the shares are worth ${$(t.q1 * e - debt)} to ${$(t.q3 * e - debt)}.`),
        seconds: 170,
      };
    }
    const far = level === 2, v = draw(rng, (r) => { const m = r.step(7, 10, 0.5), near = far ? r.some([-2, -1.5, -1, -0.5, 0.5, 1, 1.5, 2], 5) : r.some([-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2], 5); return r.shuffle([...near.map((k) => m + k), ...(far ? [r.step(18, 30, 1)] : [])]); }, (xs) => { const t = statsOf(xs), s = sorted(xs); return clean(far ? 0.25 : 0.5, t.median) && clean(0.1, t.mean) && Math.abs(t.mean - t.median) >= (far ? 1.5 : 0.2) && (far || xs[2] !== t.median) && s[1] !== s[2] && s[2] !== s[3]; }), t = statsOf(v), s = sorted(v), out = s[s.length - 1];
    const wantsMean = blank('mean', 'Average', t.mean, 'x', { traps: [trap(t.median, 'That is the median.')] });
    return {
      kind: 'number',
      prompt: far ? `${rng.pick([`Six peers of ${client} trade at ${row(v)} EBITDA.`, `Theo has the multiples for the six peers of ${client}: ${row(v)}.`])} ${client} makes ${$(e)} of EBITDA. What are the median and the average, and what is the business worth at the median?` : `${rng.pick([`Five peers of ${client} trade at ${row(v)} EBITDA.`, `The five peers of ${client} have EV/EBITDA of ${row(v)}.`])} What is the median, and what does it say about ${client}, which makes ${$(e)} of EBITDA?`,
      fields: [
        blank('median', 'Median', t.median, 'x', { decimals: far ? 2 : 1, traps: far ? [trap(s[2], 'With six numbers there is no single one in the middle. Take the halfway point between the third and the fourth.'), trap(s[3], 'With six numbers there is no single one in the middle. Take the halfway point between the third and the fourth.'), trap(statsOf(s.slice(0, 5)).median, `You left out the ${times(out)}. The median hardly minds it, so keep it in and write a note.`), trap(t.mean, 'That is the average, and one company has pulled it up.')] : [trap(v[2], 'That is the middle one as they are printed. Put them in order first.'), trap(t.mean, 'That is the average. The median is the one in the middle.')] }),
        ...(far ? [wantsMean] : []),
        blank('ev', `What ${client} is worth at the median`, t.median * e, 'usdm', { decimals: places(t.median * e), traps: [trap(t.mean * e, far ? `You used the average. One company at ${times(out)} pulled it up.` : 'You used the average.')] }),
      ],
      hints: [`Put them in order: ${row(s)}.`, far ? `The median is halfway between ${times(s[2])} and ${times(s[3])}.` : 'The median is the third of five.'],
      solution: solution(`The median is ${times(t.median)}, which makes the business worth ${$(t.median * e)}.`, [
        step(`In order: ${row(s)}.`), far ? step('With six, the median is halfway between the third and the fourth.', `(${times(s[2])} + ${times(s[3])}) / 2 = ${times(t.median)}`) : step(`The third of five is ${times(t.median)}.`),
        ...(far ? [step(`Add all six and divide by six. The one at ${times(out)} pulls the average ${num(t.mean - t.median)} turns above the median.`, `${num(t.mean * 6)} / 6 = ${times(t.mean)}`)] : []),
        step('Multiply by EBITDA.', `${times(t.median)} * ${$(e)} = ${$(t.median * e)}`),
      ], far ? 'One strange company moves the average a lot and the median hardly at all.' : 'The median is the one in the middle once they are in order.', far ? `I would use the median, ${times(t.median)}, so about ${$(t.median * e)}. The average is ${times(t.mean)}, but only because of the one at ${times(out)}, and I would find out why it is there.` : `The median is ${times(t.median)}, so on ${$(e)} of EBITDA the business is worth about ${$(t.median * e)}, before taking off net debt.`),
      seconds: far ? 80 : 45,
    };
  }),

  drill('val.comps/to-price', 'Turn peers into a share price', [1, 2, 3], (rng, level): Draft => {
    const name = companyName(rng);
    if (level === 3) {
      const v = draw(rng, (r) => { const e = r.step(60, 240, 10), da = e * r.pick([0.2, 0.25, 0.3]), debt = r.step(50, 600, 50), interest = debt * r.pick([0.06, 0.08]); return { e, ni: (e - da - interest) * 0.75, debt, m: r.step(7, 11, 0.5), pe: r.step(11, 20, 1), shares: r.pick([20, 25, 30, 40, 50, 60]) }; }, (v) => { const one = (v.e * v.m - v.debt) / v.shares, two = (v.ni * v.pe) / v.shares; return whole(v.ni) && clean(0.05, one, two) && one > 8 && two > 8 && Math.abs(one / two - 1) > 0.06 && Math.abs(one / two - 1) < 0.35 && v.ni * v.pe > v.debt * 1.3; });
      const one = applyMultiple('ebitda', v.e, { low: v.m, high: v.m }, { claims: { debt: v.debt }, stack: { basicShares: v.shares } }).mid, two = applyMultiple('netIncome', v.ni, { low: v.pe, high: v.pe }, { claims: { debt: v.debt }, stack: { basicShares: v.shares } }).mid, p1 = one.price!, p2 = two.equity / v.shares; // The engine’s own price for a P/E is 0 for about one draw in fifty: see “A mistake in the engine” in docs/reports/d2b.md.
      return {
        kind: 'number', prompt: `The peers of ${name} trade at a median of ${times(v.m)} EBITDA and ${times(v.pe)} earnings. What does each one say a share of ${name} is worth?`,
        show: [facts([fact('EBITDA', v.e, 'usdm', 0), fact('Net income', v.ni, 'usdm', 0), fact('Net debt', v.debt, 'usdm', 0), fact('Diluted shares', v.shares, 'shares', 0)])],
        fields: [
          blank('one', 'Per share, from EV/EBITDA', p1, 'ps', { traps: [trap(one.ev / v.shares, 'You divided enterprise value by the shares. The lenders are paid before the shareholders.'), trap((one.ev + v.debt) / v.shares, 'Coming down from the business to the shares, net debt comes off.')] }),
          blank('two', 'Per share, from P/E', p2, 'ps', { traps: [trap((two.equity - v.debt) / v.shares, 'You took off net debt. Net income is what is left after the lenders have had their interest, so P/E gives the value of the shares straight away.'), trap((two.equity + v.debt) / v.shares, 'P/E already gives the value of the shares. There is no bridge to walk.')] }),
        ],
        hints: ['Ask of each number whether interest has been paid yet.', 'EBITDA is before interest, so that multiple gives the whole business. Net income is after interest, so that one gives the shares.'],
        solution: solution(`${ps(p1)} from EV/EBITDA, and ${ps(p2)} from P/E.`, [
          step('EBITDA is before interest, so this is the value of the whole business.', `${times(v.m)} * ${$(v.e)} = ${$(one.ev)}`), step('Take off net debt and divide by the shares.', `(${$(one.ev)} - ${$(v.debt)}) / ${v.shares}m = ${ps(p1)}`),
          step('Net income is after interest, so P/E gives the value of the shares. No net debt comes off.', `${times(v.pe)} * ${$(v.ni)} = ${$(two.equity)}`), step('Divide by the shares.', `${$(two.equity)} / ${v.shares}m = ${ps(p2)}`),
        ], 'EV/EBITDA gives the business, so take net debt off. P/E gives the shares, so do not.', `EV/EBITDA points to ${ps(p1)} and P/E to ${ps(p2)}. They differ because P/E also picks up how much debt and D&A the company has compared with its peers. I would lean on EV/EBITDA and ask what explains the gap.`),
        seconds: 110,
      };
    }
    const v = draw(rng, (r) => { const m = r.step(6, 11, 0.5), half = r.pick([0.5, 1, 1.5]); return { e: r.step(20, 200, 10), low: m - half, high: m + half, debt: r.step(30, 500, 10), cash: level === 1 ? 0 : r.step(10, 90, 10), shares: r.pick([10, 20, 25, 40, 50]) }; }, (v) => { const lo = v.e * v.low - v.debt + v.cash, hi = v.e * v.high - v.debt + v.cash; return v.cash < v.debt && lo > v.debt * 0.8 && clean(level === 1 ? 5 : 0.1, level === 1 ? lo : lo / v.shares, level === 1 ? hi : hi / v.shares) && (level === 1 || lo / v.shares >= 6); });
    const r = applyMultiple('ebitda', v.e, { low: v.low, high: v.high }, { claims: { debt: v.debt, cash: v.cash }, stack: { basicShares: v.shares } });
    if (level === 1) return {
      kind: 'number', prompt: `The peers of ${name} trade at ${times(v.low)} to ${times(v.high)} EBITDA. ${name} makes ${$(v.e)} of EBITDA and has ${$(v.debt)} of net debt. What range does that give for the value of its shares, all of them together?`,
      fields: [
        blank('low', 'Low end', r.low.equity, 'usdm', { decimals: 0, traps: [trap(r.low.ev, 'That is the whole business. The lenders are paid first, so net debt comes off.'), trap(r.low.ev + v.debt, 'Net debt comes off on the way down to the shares.')] }),
        blank('high', 'High end', r.high.equity, 'usdm', { decimals: 0, traps: [trap(r.high.ev, 'That is the whole business. The lenders are paid first, so net debt comes off.'), trap(r.high.ev + v.debt, 'Net debt comes off on the way down to the shares.')] }),
      ],
      hints: ['An EBITDA multiple gives you the whole business, lenders included.', `At the low end the business is worth ${$(r.low.ev)}.`],
      solution: solution(`${$(r.low.equity)} to ${$(r.high.equity)}.`, [step('Low end: the multiple times EBITDA, less net debt.', `${times(v.low)} * ${$(v.e)} - ${$(v.debt)} = ${$(r.low.equity)}`), step('High end, the same way.', `${times(v.high)} * ${$(v.e)} - ${$(v.debt)} = ${$(r.high.equity)}`)], 'A multiple of EBITDA gives the whole business. Take off net debt to get to the shares.', `At ${times(v.low)} to ${times(v.high)}, the business is worth ${$(r.low.ev)} to ${$(r.high.ev)}. Less ${$(v.debt)} of net debt, that is ${$(r.low.equity)} to ${$(r.high.equity)} for the shareholders.`),
      seconds: 45,
    };
    const [lo, hi] = [r.low, r.high], wide = v.high / v.low - 1, wider = hi.price! / lo.price! - 1;
    return {
      kind: 'number', prompt: `You think ${name} belongs with peers that trade at ${times(v.low)} to ${times(v.high)} EBITDA. What range of prices per share does that give?`,
      show: [facts([fact('EBITDA', v.e, 'usdm', 0), fact('Debt', v.debt, 'usdm', 0), fact('Cash', v.cash, 'usdm', 0), fact('Diluted shares', v.shares, 'shares', 0)])],
      fields: ([['low', 'Low end', lo], ['high', 'High end', hi]] as const).map(([id, label, x]) => blank(id, label, x.price!, 'ps', { traps: [trap(x.ev / v.shares, 'You divided enterprise value by the shares. First take off the debt and add the cash.'), trap((x.ev - v.debt) / v.shares, 'You took off the debt and forgot the cash. It belongs to the shareholders, so add it.'), trap((x.ev + v.debt - v.cash) / v.shares, 'That is the walk up. Coming down, debt comes off and cash goes on.')] })),
      hints: ['Two walks, one for each end: business, then shares, then one share.', `At the low end the business is worth ${$(lo.ev)} and the shares ${$(lo.equity)}.`],
      solution: solution(`${ps(lo.price!)} to ${ps(hi.price!)} a share.`, [
        step('Low end: from the multiple to the business.', `${times(v.low)} * ${$(v.e)} = ${$(lo.ev)}`), step('Take off the debt, add the cash, and divide by the shares.', `(${$(lo.ev)} - ${$(v.debt)} + ${$(v.cash)}) / ${v.shares}m = ${ps(lo.price!)}`),
        step('High end, the same way.', `(${times(v.high)} * ${$(v.e)} - ${$(v.debt)} + ${$(v.cash)}) / ${v.shares}m = ${ps(hi.price!)}`),
        step(`The multiple is ${pct(Math.round(wide * 1000) / 1000)} higher at the top of the range, and the share price is ${pct(Math.round(wider * 1000) / 1000)} higher. The debt is the same at both ends, so the shares feel all of the difference.`),
      ], 'Debt makes the range of prices wider than the range of multiples.', `${times(v.low)} to ${times(v.high)} gives ${$(lo.ev)} to ${$(hi.ev)} for the business. After ${$(v.debt - v.cash)} of net debt and over ${v.shares} million shares, that is ${ps(lo.price!)} to ${ps(hi.price!)} a share.`),
      seconds: 90,
    };
  }, ['ev.bridge']),

  drill('val.comps/odd-one', 'Find the peer that sticks out', [2, 3], (rng, level): Draft => {
    const mid = rng.step(8, 11, 0.5);
    if (level === 3) {
      const name = companyName(rng);
      const pool: ((r: Rng) => Item)[] = [
        (r) => ({ label: 'Cost of settling a lawsuit, the first it has had', amount: r.step(5, 30, 5), way: 1, why: 'The lawsuit will not come back, so its cost goes back on.' }),
        (r) => ({ label: 'Storm damage to a warehouse, not insured', amount: r.step(5, 25, 5), way: 1, why: 'A storm is not part of a normal year, so the damage goes back on.' }),
        (r) => ({ label: 'Gain from selling an old office', amount: r.step(5, 30, 5), way: -1, why: 'It can sell that office only once, so the gain comes out.' }),
        (r) => ({ label: 'Stock pay it has added back, which the other peers count as a cost', amount: r.step(5, 25, 5), way: -1, why: 'Measure every peer the same way. The others count stock pay as a cost, so it comes off here too.' }),
        (r) => ({ label: 'Restructuring charge, the fifth in five years', amount: r.step(5, 25, 5), way: 0, why: 'A cost that comes every year is an ordinary cost, whatever it is called. Leave it in.' }),
      ];
      const v = draw(rng, (r) => { const picked = [r.pick(pool.slice(0, 2)), r.pick(pool.slice(2, 4)), ...(r.chance(0.6) ? [pool[4]] : [])], items = r.shuffle(picked.map((f) => f(r))), reported = r.step(60, 200, 5), e = normal(reported, items), price = r.step(12, 60, 2), shares = r.step(20, 100, 5), debt = r.step(40, 500, 20); return { items, reported, e, price, shares, debt, ev: price * shares + debt }; }, (v) => clean(0.5, v.ev / v.e) && v.ev / v.e >= 7 && v.ev / v.e <= 13 && v.e !== v.reported && Math.abs(v.ev / v.reported - v.ev / v.e) >= 0.3), m = v.ev / v.e;
      return {
        kind: 'number', prompt: `${name} is one of your peers, and its multiple looks odd. The notes to its accounts explain some of what is in its EBITDA of ${$(v.reported)}. What does it make in a normal year, and what multiple belongs on the page?`,
        show: [facts([fact('Share price', v.price, 'ps'), fact('Diluted shares', v.shares, 'shares', 0), fact('Net debt', v.debt, 'usdm', 0), fact('EBITDA as it reports it', v.reported, 'usdm', 0)]), facts(v.items.map((i) => fact(i.label, i.amount, 'usdm', 0)), 'Inside that EBITDA')],
        fields: [
          blank('e', 'EBITDA in a normal year', v.e, 'usdm', { decimals: 0, traps: [trap(v.reported, 'That is what it reported. Go through the notes one by one: will this happen again?'), ...slips(v.reported, v.items), trap(v.items.reduce((s, i) => s + i.amount, v.reported), 'You added everything back. Good surprises come out, and costs that come every year stay in.')] }),
          blank('m', 'EV/EBITDA', m, 'x', { traps: [trap(v.ev / v.reported, 'That is on the EBITDA it reported.'), trap((v.price * v.shares) / v.e, 'You divided equity value. EBITDA goes with enterprise value, so add the net debt.'), ...slips(v.reported, v.items, (e) => v.ev / e)] }),
        ],
        hints: ['For each note, ask two things. Will it happen again next year? Do the other peers count it the same way?', `Enterprise value is ${$(v.ev)}. ${v.items.filter((i) => i.way !== 0).length === 1 ? 'One of the notes changes' : 'Two of the notes change'} EBITDA${v.items.some((i) => i.way === 0) ? ', and one does not' : ''}.`],
        solution: solution(`${$(v.e)} of EBITDA, and ${times(m)}.`, [...v.items.map((i) => step(`**${i.label}.** ${i.why}`)), step('Put them together.', `${$(v.reported)}${v.items.filter((i) => i.way).map((i) => ` ${i.way > 0 ? '+' : '-'} ${$(i.amount)}`).join('')} = ${$(v.e)}`), step('Enterprise value over that.', `(${ps(v.price)} * ${v.shares}m + ${$(v.debt)}) / ${$(v.e)} = ${times(m)}`)], 'Bad surprises go back on, good ones come off, and a cost that comes every year stays.', `It reported ${$(v.reported)}, and a normal year looks more like ${$(v.e)}. On an enterprise value of ${$(v.ev)}, that is ${times(m)}. I would go through the same notes for every peer.`),
        seconds: 120,
      };
    }
    const names = companyNames(rng, 5, rng.pick(['industrial', 'consumer', 'health', 'services'] as const)), odd = names[4], ms = draw(rng, (r) => r.some([-1.5, -1, -0.5, 0, 0.5, 1, 1.5], 4).map((k) => mid + k), (xs) => Math.abs(statsOf(xs).median - mid) <= 0.5), rest = names.slice(0, 4).map((name, i) => { const e = rng.step(40, 200, 10); return { name, ev: e * ms[i], e, m: ms[i] }; });
    const s = rng.pick(STORIES)(rng, odd, mid, ms), rows = rng.shuffle([...rest.map((r) => [r.name, $(r.ev), $(r.e), times(r.m)]), [odd, $(s.ev), $(s.ebitda), times(s.ev / s.ebitda)]]);
    return {
      kind: 'choice', prompt: `Four of these peers sit close together, and ${odd} does not. ${s.fact} What do you do with its multiple?`, show: [{ type: 'table', head: ['', 'Enterprise value', 'EBITDA', 'EV/EBITDA'], rows }],
      options: options(s.right[0], s.right[1], s.wrong), hints: ['Find out why it is there before you decide what to do. Did the value move, or did EBITDA?', 'You want every row to answer the same question: what do people pay for a normal year of a business like this?'],
      solution: solution(cap(s.right[0]) + '.', s.steps.map((x) => step(x.say, x.math)), s.rule, s.say), seconds: 60,
    };
  }),
];
