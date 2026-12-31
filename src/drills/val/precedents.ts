/** Past deals: what a buyer really paid, which deals to use, and the walk from them to a price per share. */
import { applyMultiple, applyPremium, controlPremium, dealPremiums, precedents, statsOf } from '~/finance/multiples';
import { a, companyNames, drill, fact, facts, ps, solution, step, trap, type Draft, type Drill, type Rich, type Rng } from '~/drills/kit';
import { $, ask, blank, cardSteps, clean, draw, num, pct, places, row, sorted, times, whole } from './_kit';

const about = (x: number): string => pct(Math.round(x * 1000) / 1000);
/** Companies in one line of work, so that they can be compared, or buy each other. */
const alike = (rng: Rng, count: number): string[] => companyNames(rng, count, rng.pick(['industrial', 'consumer', 'health', 'software', 'services'] as const));
const OLD_PRICE = 'You divided by the offer. A premium is measured on the price before it.';

/** A business to sell, companies like it, one that only sounds like it, and a giant. */
interface Trade { what: string; same: string[]; near: string; giant: string; /** The lowest and highest multiple of EBITDA, where 8 to 11 would be wrong. */ range?: [number, number] }
const TRADES: Trade[] = [
  { what: 'runs a chain of car washes', same: ['a chain of car washes in Ohio', 'a chain of car washes in Texas', 'a chain of car washes in Arizona', 'a chain of car washes and oil change shops', 'a chain of self-service car washes', 'a chain of truck washes'], near: 'a maker of car wax', giant: 'the largest chain of car washes in the country' },
  { what: 'runs funeral homes', same: ['a group of funeral homes in Iowa', 'a group of funeral homes in Florida', 'a group of funeral homes in Maine', 'a group of funeral homes and cemeteries', 'a group of funeral homes in Oregon', 'a chain of cremation centers'], near: 'a maker of coffins', giant: 'the largest group of funeral homes in the country' },
  { what: 'makes ice cream for supermarkets', same: ['a maker of frozen desserts', 'a maker of ice cream bars', 'a maker of frozen yogurt', 'a maker of sorbet and ice pops', 'a maker of ice cream for store brands', 'a maker of frozen pies'], near: 'a chain of ice cream shops', giant: 'the largest maker of ice cream in the country' },
  { what: 'sells software that hotels pay for every month', same: ['a seller of booking software for hotels', 'a seller of housekeeping software for hotels', 'a seller of subscription software for restaurants', 'a seller of subscription software for campgrounds', 'a seller of check-in software for hotels', 'a seller of subscription software for golf clubs'], near: 'a chain of small hotels', giant: 'the largest seller of hotel software in the world', range: [14, 17] },
  { what: 'distributes electrical supplies to contractors', same: ['a distributor of electrical supplies', 'a distributor of plumbing parts', 'a distributor of heating and cooling parts', 'a distributor of lighting to contractors', 'a distributor of roofing materials', 'a distributor of tools to contractors'], near: 'a maker of light bulbs', giant: 'the largest distributor of electrical supplies in the country' },
  { what: 'runs dental offices', same: ['a group of dental offices in Utah', 'a group of dental offices in Georgia', 'a group of eye care clinics', 'a group of dental offices in Nevada', 'a group of skin care clinics', 'a group of children’s dental offices'], near: 'a maker of dental chairs', giant: 'the largest group of dental offices in the country' },
  { what: 'delivers bottled water to offices', same: ['a company that delivers water to offices', 'a company that delivers coffee to offices', 'a company that delivers water and ice to restaurants', 'a company that delivers snacks to offices', 'a company that rents water coolers to offices', 'a company that delivers fruit to offices'], near: 'a brand of bottled water sold in supermarkets', giant: 'the largest office water company in the country' },
];
interface Told { text: Rich; bin: string; why: Rich }
type Tell = (rng: Rng, x: string, e: number, m: number, t: Trade) => Told;
const sized = (rng: Rng, e: number): string => $(Math.round((e * rng.float(0.6, 2.4)) / 5) * 5);
const GOOD: Tell[] = [
  (r, x, e, m) => ({ text: `Last spring a fund bought all of ${x}, with ${sized(r, e)} of EBITDA, for ${times(m)}`, bin: 'in', why: 'It is the same kind of business, about as large, sold whole, and recent.' }),
  (r, x, e, m) => ({ text: `Two years ago a rival bought all of ${x}, with ${sized(r, e)} of EBITDA, for ${times(m)}, and paid in its own shares`, bin: 'in', why: 'Paying in shares changes nothing. Count them at what they were worth when the deal was announced.' }),
  (r, x, e, m) => ({ text: `Last year a listed company bought all of ${x}, with ${sized(r, e)} of EBITDA, for ${times(m)}, after three others had bid`, bin: 'in', why: 'Several bidders are normal when a whole company is for sale. Somebody did pay this price.' }),
  (r, x, e, m) => ({ text: `Three years ago a founder who was retiring sold all of ${x}, with ${sized(r, e)} of EBITDA, to a fund for ${times(m)}`, bin: 'in', why: 'A healthy company, a seller with time, and a buyer from outside. It is three years old, so put the date next to it.' }),
];
/** The first three are plain. The rest need a second look. */
const BAD: Tell[] = [
  (r, x, e, m) => ({ text: `Twelve years ago a rival bought all of ${x}, with ${sized(r, e)} of EBITDA, for ${times(m)}`, bin: 'out', why: 'Interest rates, lenders and buyers were different twelve years ago. Stay within the last three to five years.' }),
  (r, x, e, m) => ({ text: `Last year a court sold all of ${x}, with ${sized(r, e)} of EBITDA, after it went bankrupt, for ${times(m - 4)}`, bin: 'out', why: 'The seller had no choice and no time. A healthy company gets more.' }),
  (r, _x, e, m, t) => ({ text: `Last year a rival bought all of ${t.near}, with ${sized(r, e)} of EBITDA, for ${times(m)}`, bin: 'out', why: 'It sounds close, and it earns its money in another way.' }),
  (r, x, e, m) => ({ text: `Last year a fund bought 15% of ${x}, with ${sized(r, e)} of EBITDA, at ${times(m - 1.5)}`, bin: 'out', why: 'With 15% the fund cannot decide anything, so this price has no payment for control in it.' }),
  (r, x, e, m) => ({ text: `Last month a buyer offered ${times(m + 1)} for all of ${x}, with ${sized(r, e)} of EBITDA, and the owners have not agreed`, bin: 'out', why: 'So far it is an offer. Nobody has sold at that price.' }),
  (_r, _x, e, m, t) => ({ text: `Last year a foreign group bought all of ${t.giant}, with ${$(e * 20)} of EBITDA, for ${times(m + 3)}`, bin: 'out', why: 'It makes 20 times as much EBITDA. A company that large is safer and can borrow more cheaply, so it sells for more.' }),
  (r, x, e, m) => ({ text: `Last year a mother sold all of ${x}, with ${sized(r, e)} of EBITDA, to her son for ${times(m - 3)}`, bin: 'out', why: 'A family does not bargain the way strangers do. This price says little about what a buyer from outside would pay.' }),
];

export const drills: Drill[] = [
  drill('val.precedents/paid', 'Work out what the buyer paid', [1, 2, 3], (rng, level): Draft => {
    const [target, buyer] = alike(rng, 2);
    const v = draw(rng, (r) => { const premium = r.pick([0.2, 0.25, 0.3, 0.35, 0.4, 0.5]), day = r.step(16, 60, 2); return { premium, day, offer: day * (1 + premium), month: Math.round(day / r.float(1.12, 1.35)), week: 0, shares: r.step(20, 100, 5), debt: r.step(50, 1000, 50), e: r.step(40, 400, 10) }; }, (v) => { const now = (v.offer * v.shares + v.debt) / v.e, was = (v.day * v.shares + v.debt) / v.e; return clean(0.5, v.offer) && clean(level === 2 ? 0.5 : 0.1, now) && (level !== 2 || clean(0.5, was)) && now >= 7 && now <= 15 && v.debt <= v.e * 4; });
    const now = v.offer * v.shares + v.debt, was = v.day * v.shares + v.debt, m = now / v.e, before = was / v.e, buys = `(${ps(v.offer)} * ${v.shares}m + ${$(v.debt)}) / ${$(v.e)} = ${times(m)}`;
    const paid = blank('m', 'EV/EBITDA paid', m, 'x', { traps: [trap((v.offer * v.shares) / v.e, 'That is only the shares. The buyer also takes on the net debt.'), trap(before * (1 + v.premium), `You raised the old multiple of ${times(before)} by ${pct(v.premium)}. The premium is paid on the shares, and the net debt stays as it was.`), trap(before, 'That is on the price before the offer. The buyer pays the offer price.')] });
    const sheet = [fact('Diluted shares', v.shares, 'shares', 0), fact('Net debt', v.debt, 'usdm', 0), fact('EBITDA, last twelve months', v.e, 'usdm', 0)];
    if (level === 1) return {
      kind: 'number', prompt: `${buyer} buys all of ${target} for ${ps(v.offer)} a share. The day before the news, the shares closed at ${ps(v.day)}. What premium does it pay, and what multiple of EBITDA?`, show: [facts(sheet)],
      fields: [blank('premium', 'Premium', v.premium, 'pct', { decimals: 1, traps: [trap(1 - v.day / v.offer, OLD_PRICE)] }), paid],
      hints: ['The premium compares the offer with the last price before the news.', `At the offer price the shares cost ${$(v.offer * v.shares)}. Then add what the buyer takes on.`],
      solution: solution(`A premium of ${pct(v.premium)}, and ${times(m)} EBITDA.`, [step('The offer against the last price before the news.', `${ps(v.offer)} / ${ps(v.day)} - 1 = ${pct(v.premium)}`), step('All the shares at the offer price, plus net debt, over EBITDA.', buys)], 'In a past deal the price is what the buyer paid for all of it, on the EBITDA of the twelve months before.', `It paid ${ps(v.offer)}, ${a(pct(v.premium))} premium. With net debt that is ${$(now)}, or ${times(m)} EBITDA of the last twelve months.`),
      seconds: 70,
    };
    if (level === 2) {
      const c = controlPremium({ equity: v.day * v.shares, claims: { debt: v.debt }, premium: v.premium, ebitda: v.e });
      return {
        kind: 'number', prompt: `${target} traded at ${ps(v.day)} a share. ${buyer} pays ${a(pct(v.premium))} premium for all of it. What was the multiple before the offer, what is it at the offer, and how much more is that for the whole business, in percent?`, show: [facts(sheet)],
        fields: [
          blank('before', 'EV/EBITDA before the offer', c.before, 'x', { traps: [trap((v.day * v.shares) / v.e, 'That is only the shares. Add the net debt first.')] }),
          blank('after', 'EV/EBITDA at the offer', c.after, 'x', { traps: [trap(c.before * (1 + v.premium), `You raised the whole multiple by ${pct(v.premium)}. The premium goes on the shares only.`), trap((v.offer * v.shares) / v.e, 'That is only the shares. The buyer also takes on the net debt.')] }),
          blank('on', 'More for the whole business', c.onEv, 'pct', { decimals: 1, traps: [trap(v.premium, 'That is the premium on the shares. The lenders get nothing extra, so on the whole business it is less.'), trap(1 - c.before / c.after, 'You divided by the new value. Measure it on the value before the offer.')] }),
        ],
        hints: ['The premium goes to the shareholders. Lenders are owed what they were owed.', `The premium is ${$(c.paid)}. The business was worth ${$(was)} before it.`],
        solution: solution(`From ${times(c.before)} to ${times(c.after)}, which is ${about(c.onEv)} more for the whole business.`, [
          step('Before the offer.', `(${ps(v.day)} * ${v.shares}m + ${$(v.debt)}) / ${$(v.e)} = ${times(c.before)}`), step('The premium in dollars. It goes on the shares only.', `${pct(v.premium)} * ${$(v.day * v.shares)} = ${$(c.paid)}`),
          step('At the offer.', `(${$(was)} + ${$(c.paid)}) / ${$(v.e)} = ${times(c.after)}`), step('The premium against the whole business.', `${$(c.paid)} / ${$(was)} = ${about(c.onEv)}`),
        ], 'The more debt a company has, the less a premium on its shares moves the multiple.', `A ${pct(v.premium)} premium on the shares is only ${about(c.onEv)} on the whole business, because lenders get no premium. The multiple goes from ${times(c.before)} to ${times(c.after)}.`),
        seconds: 110,
      };
    }
    const week = Math.round((v.day + v.month) / 2), p = dealPremiums({ offer: v.offer, day: v.day, week, month: v.month });
    return {
      kind: 'number', prompt: `${buyer} pays ${ps(v.offer)} a share for ${target}. Two weeks before the news, a newspaper wrote that ${target} was for sale, and the shares jumped. What premium is it over the last price before the news, what over the price before the story, and what multiple did ${buyer} pay?`,
      show: [facts([fact('A month before the news', v.month, 'ps'), fact('A week before the news', week, 'ps'), fact('The day before the news', v.day, 'ps')], 'Share price'), facts(sheet)],
      fields: [
        blank('day', 'Over the last price before the news', p.day, 'pct', { decimals: 1, traps: [trap(1 - v.day / v.offer, OLD_PRICE), trap(p.month, 'That is over the price a month before.')] }),
        blank('month', 'Over the price before the story', p.month, 'pct', { decimals: 1, traps: [trap(p.day, 'That price already has the story in it.'), trap(p.week, 'The story came out two weeks before the news. A week before, the shares had jumped already.'), trap(1 - v.month / v.offer, OLD_PRICE)] }),
        paid,
      ],
      hints: ['Which of the three prices is from before anybody knew?', `The story came two weeks before the news, so ${ps(v.month)} is the last price here without it.`],
      solution: solution(`${about(p.day)} over the last price, ${about(p.month)} over the price before the story, and ${times(m)} EBITDA.`, [
        step('Against the last price before the news.', `${ps(v.offer)} / ${ps(v.day)} - 1 = ${about(p.day)}`), step('Against the price a month before, when nobody knew.', `${ps(v.offer)} / ${ps(v.month)} - 1 = ${about(p.month)}`), step('The multiple does not depend on any of the old prices.', buys),
      ], 'When word gets out early, measure the premium on the price from before that. Bankers call it the unaffected price. Write down which day you used.', `The headline premium is ${about(p.day)}, but the shares had already jumped on the story. Against the price before it, the buyer paid ${about(p.month)}. I would show both dates.`),
      seconds: 120,
    };
  }, ['ev.bridge']),

  drill('val.precedents/which-deals', 'Pick the deals that count', [1, 2], (rng, level): Draft => {
    const t = rng.pick(TRADES), e = rng.step(20, 60, 10), names = rng.shuffle(t.same), one = level === 1, tells = [...rng.some(GOOD, one ? 2 : 3), ...(one ? rng.some(BAD.slice(0, 3), 2) : [...rng.some(BAD.slice(0, 3), 1), ...rng.some(BAD.slice(3), 2)])];
    const [low, high] = t.range ?? [8, 11], cards = rng.shuffle(tells.map((f, i) => f(rng, names[i], e, rng.step(low, high, 0.5), t)));
    return {
      kind: 'sort', prompt: `Your client ${t.what}. Its EBITDA is ${$(e)}. ${rng.pick(['The owner wants to sell all of it.', 'The owner asks what a buyer would pay for all of it.'])} Which of these belong on the page of past deals?`,
      bins: [{ id: 'in', label: 'Put it on the page' }, { id: 'out', label: 'Leave it out' }], cards,
      hints: ['Ask five things of each: is it the same kind of business, about as large, healthy, sold whole, and recent?', 'A price only counts if somebody from outside really paid it for the whole company.'],
      solution: solution('Use the ones where an outside buyer paid for all of a healthy company like this one, in the last few years.', cardSteps(cards), 'Same business, similar size, healthy, the whole company, the last three to five years.', 'I would keep the deals where somebody bought a whole, healthy company of this kind in the last few years, and put the date next to each one. The rest stay in my notes with the reason.'),
      seconds: one ? 60 : 90,
    };
  }),

  drill('val.precedents/to-value', 'Turn past deals into a price', [1, 2, 3], (rng, level): Draft => {
    const [name, ...others] = alike(rng, 5);
    if (level === 1) {
      const e = rng.step(20, 100, 10), names = others, seen: number[] = [];
      const deals = names.map((n) => { const d = draw(rng, (r) => { const own = r.step(20, 200, 10), m = r.step(7, 13, 0.5); return { name: n, ebitda: own, ev: own * m }; }, (d) => !seen.includes(d.ev / d.ebitda)); seen.push(d.ev / d.ebitda); return d; });
      const c = precedents(deals.map((d) => ({ name: d.name, ev: d.ev, equity: d.ev, metrics: { ebitda: d.ebitda } })), ['ebitda']).comps.columns[0], ms = c.values as number[], med = c.all!.median, s = sorted(ms), mean = c.all!.mean;
      return {
        kind: 'number', prompt: `Four companies like ${name} were sold in the last three years. ${name} makes ${$(e)} of EBITDA. What is the median multiple, and what would ${name} sell for at it?`,
        show: [{ type: 'table', head: ['', 'Price paid', 'EBITDA'], rows: deals.map((d) => [d.name, $(d.ev), $(d.ebitda)]) }],
        fields: [
          blank('median', 'Median multiple', med, 'x', { decimals: 2, traps: [trap(mean, 'That is the average. For four numbers, the median is halfway between the second and the third.'), trap(s[1], 'With four there is no single one in the middle. Go halfway between the second and the third.'), trap(s[2], 'With four there is no single one in the middle. Go halfway between the second and the third.'), trap(1 / med, 'Upside down. The price goes on top.')] }),
          blank('price', `Price for ${name}`, med * e, 'usdm', { decimals: places(med * e), traps: [trap(mean * e, 'You used the average.'), trap(s[1] * e, 'With four, go halfway between the second and the third.'), trap(s[2] * e, 'With four, go halfway between the second and the third.')] }),
        ],
        hints: ['Price over EBITDA, line by line. Then put the four in order.', `In order: ${row(s)}. The median is halfway between the second and the third.`],
        solution: solution(`${times(med)}, which makes ${name} worth ${$(med * e)}.`, [...deals.map((d, i) => step(`${d.name}.`, `${$(d.ev)} / ${$(d.ebitda)} = ${times(ms[i])}`)), step(`In order: ${row(s)}. With four, the median is halfway between the second and the third.`, `(${times(s[1])} + ${times(s[2])}) / 2 = ${times(med)}`), step(`Put it on the EBITDA of ${name}.`, `${times(med)} * ${$(e)} = ${$(med * e)}`)], 'Past deals work like comps. The price is what somebody paid for the whole company.', `Buyers paid a median of ${times(med)}, so ${name} would sell for about ${$(med * e)}, before I look at how it differs from those four.`),
        seconds: 110,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => { const low = r.step(7, 11, 0.5); return { low, high: low + r.pick([1.5, 2, 2.5, 3]), e: r.step(40, 250, 10), debt: r.step(50, 700, 50), shares: r.pick([20, 25, 40, 50, 80]), price: r.step(12, 60, 1) }; }, (v) => { const lo = (v.low * v.e - v.debt) / v.shares, hi = (v.high * v.e - v.debt) / v.shares; return clean(0.25, lo, hi) && lo / v.price >= 1.08 && hi / v.price <= 1.7 && v.debt <= v.e * 4; });
      const r = applyMultiple('ebitda', v.e, { low: v.low, high: v.high }, { claims: { debt: v.debt }, stack: { basicShares: v.shares } }), [lo, hi] = [r.low, r.high];
      return {
        kind: 'number', prompt: `Buyers have paid ${times(v.low)} to ${times(v.high)} EBITDA for companies like ${name}. Its shares are at ${ps(v.price)}. What range per share does that give, and what premium is the low end?`,
        show: [facts([fact('EBITDA, last twelve months', v.e, 'usdm', 0), fact('Net debt', v.debt, 'usdm', 0), fact('Diluted shares', v.shares, 'shares', 0)])],
        fields: [
          ...([['low', 'Low end', lo], ['high', 'High end', hi]] as const).map(([id, label, x]) => blank(id, label, x.price!, 'ps', { traps: [trap(x.ev / v.shares, 'You divided the whole business by the shares. Net debt comes off first.'), trap((x.ev + v.debt) / v.shares, 'Coming down from the business to the shares, net debt comes off.')] })),
          blank('premium', 'Premium at the low end', lo.price! / v.price - 1, 'pct', { decimals: 1, traps: [trap(1 - v.price / lo.price!, OLD_PRICE), trap(lo.ev / v.shares / v.price - 1, 'Net debt has to come off before you divide by the shares.')] }),
        ],
        hints: ['The multiples give the price for the whole business. Lenders are paid out of that first.', `At the low end the business costs ${$(lo.ev)} and the shares ${$(lo.equity)}.`],
        solution: solution(`${ps(lo.price!)} to ${ps(hi.price!)} a share. The low end is ${about(lo.price! / v.price - 1)} above today.`, [
          step('Low end: multiple times EBITDA, less net debt, over the shares.', `(${times(v.low)} * ${$(v.e)} - ${$(v.debt)}) / ${v.shares}m = ${ps(lo.price!)}`), step('High end, the same way.', `(${times(v.high)} * ${$(v.e)} - ${$(v.debt)}) / ${v.shares}m = ${ps(hi.price!)}`),
          step('The low end against today’s price.', `${ps(lo.price!)} / ${ps(v.price)} - 1 = ${about(lo.price! / v.price - 1)}`), step('Do not add a premium. These buyers paid for whole companies, so it is in their multiples already.'),
        ], 'Prices from past deals already have the premium in them.', `Past deals point to ${ps(lo.price!)} to ${ps(hi.price!)}, against ${ps(v.price)} today. Even the low end is ${a(about(lo.price! / v.price - 1))} premium, and I would not add another one on top.`),
        seconds: 100,
      };
    }
    const v = draw(rng, (r) => { const price = r.step(12, 60, 2), premiums = r.some([0.2, 0.22, 0.25, 0.28, 0.3, 0.32, 0.35, 0.4, 0.45], 3), m = r.step(8, 12, 0.5); return { price, premiums, ms: r.shuffle([m, m - r.pick([1, 1.5, 2]), m + r.pick([1, 1.5, 2])]), m, e: r.step(40, 300, 10), debt: r.step(50, 800, 50), shares: r.pick([20, 25, 40, 50, 80]) }; }, (v) => { const mid = statsOf(v.premiums).median, one = (v.m * v.e - v.debt) / v.shares, two = v.price * (1 + mid), back = (two * v.shares + v.debt) / v.e; return clean(0.25, one, two) && clean(0.1, back) && one / v.price >= 1.05 && one / v.price <= 1.6 && Math.abs(one / two - 1) >= 0.03 && v.debt <= v.e * 4; });
    const mid = statsOf(v.premiums).median, stack = { basicShares: v.shares }, claims = { debt: v.debt }, one = applyMultiple('ebitda', v.e, { low: v.m, high: v.m }, { claims, stack }).mid, two = applyPremium(v.price, { low: mid, high: mid }, { claims, stack }).mid, back = two.ev / v.e, names = others.slice(0, 3), mean = statsOf(v.premiums).mean;
    return {
      kind: 'number', prompt: `Three listed companies like ${name} were bought last year. ${name} trades at ${ps(v.price)}. What is a share worth at the median multiple, what is it worth at the median premium, and what multiple of EBITDA does the second price stand for?`,
      show: [{ type: 'table', head: ['Target', 'EV/EBITDA', 'Premium'], rows: names.map((n, i) => [n, times(v.ms[i]), pct(v.premiums[i])]) }, facts([fact('EBITDA, last twelve months', v.e, 'usdm', 0), fact('Net debt', v.debt, 'usdm', 0), fact('Diluted shares', v.shares, 'shares', 0)], name)],
      fields: [
        blank('one', 'Per share, at the median multiple', one.price!, 'ps', { traps: [trap(one.ev / v.shares, 'You divided the whole business by the shares. Net debt comes off first.'), trap(one.price! * (1 + mid), 'You put the premium on top. The multiples of past deals have it in them already.'), trap((v.ms[1] * v.e - v.debt) / v.shares, 'You took the one printed in the middle. Put them in order first.')] }),
        blank('two', 'Per share, at the median premium', two.price, 'ps', { traps: [trap(v.price * (1 + mean), 'You used the average premium.'), trap(v.price * (1 + v.premiums[1]), 'You took the one printed in the middle. Put them in order first.')] }),
        blank('back', 'EV/EBITDA at that second price', back, 'x', { traps: [trap(two.equity / v.e, 'That is only the shares. Add the net debt before you divide.'), trap(((v.price * v.shares + v.debt) * (1 + mid)) / v.e, `You put the ${pct(mid)} on the whole business. A premium is paid on the shares only.`)] }),
      ],
      hints: ['Two roads to a price. One starts from EBITDA, the other from today’s share price.', `The medians are ${times(v.m)} and ${pct(mid)}.`],
      solution: solution(`${ps(one.price!)} from the multiples, and ${ps(two.price)} from the premiums, which is ${times(back)} EBITDA.`, [
        step(`The median multiple is ${times(v.m)}. Take off net debt and divide by the shares.`, `(${times(v.m)} * ${$(v.e)} - ${$(v.debt)}) / ${v.shares}m = ${ps(one.price!)}`), step(`The median premium is ${pct(mid)}. Put it on today’s price.`, `${ps(v.price)} * (1 + ${pct(mid)}) = ${ps(two.price)}`),
        step('Turn that second price back into a multiple, so that you can hold it against the deals.', `(${ps(two.price)} * ${v.shares}m + ${$(v.debt)}) / ${$(v.e)} = ${times(back)}`),
      ], 'Look at a price both ways: as a multiple of EBITDA and as a premium over today.', `The multiples point to ${ps(one.price!)} and the premiums to ${ps(two.price)}. ${two.price > one.price! ? `At that premium a buyer would pay ${times(back)}, above the median deal at ${times(v.m)}, so I would ask why the market pays more for it than it did for those three.` : `At that premium a buyer would pay ${times(back)}, below the median deal at ${times(v.m)}, so a seller will point at the deals and ask for a larger premium.`}`),
      seconds: 130,
    };
  }, ['ev.bridge']),

  drill('val.precedents/savings', 'Judge a price above past deals', [2, 3], (rng, level): Draft => {
    const [target, buyer] = alike(rng, 2), hard = level === 3;
    const v = draw(rng, (r) => { const e = r.step(40, 200, 10), m = r.step(10, 15, 0.5), past = r.step(8, 11, 0.5), save = r.step(10, 100, 5); return { e, m, past, save, cost: r.step(10, 120, 5), ev: e * m }; }, (v) => { const all = v.ev / (v.e + v.save), half = (v.ev + v.cost) / (v.e + v.save / 2), need = v.ev / v.past - v.e; return v.m >= v.past + 1 && v.save <= v.e * 0.6 && all <= v.past && (hard ? clean(10, v.save) && clean(0.1, half) && whole(need) && v.cost >= v.save * 0.5 && v.cost <= v.save * 1.6 && half < v.m - 0.4 && need < v.save : clean(0.1, all)); });
    const all = v.ev / (v.e + v.save), half = (v.ev + v.cost) / (v.e + v.save / 2), need = v.ev / v.past - v.e;
    const recorded = blank('m', 'What you write on the page', v.m, 'x', { traps: [trap(all, 'You counted the savings. The page shows what was paid for the EBITDA the target had, because another buyer would not have the same savings.'), hard && trap((v.ev + v.cost) / v.e, 'The cost of joining the two companies is not part of the price.')] });
    return {
      kind: 'number',
      prompt: hard ? `${buyer} pays ${$(v.ev)} for all of ${target}. The highest past deal was at ${times(v.past)}. ${buyer} expects to save ${$(v.save)} a year, and it will cost ${$(v.cost)} once to get there. What goes on the page of past deals? What is the multiple if only half of the savings come true and you count that cost? And how much would it have to save each year to be down at ${times(v.past)}, cost left out?` : `${buyer} pays ${$(v.ev)} for all of ${target}. The highest past deal was at ${times(v.past)}. ${buyer} expects to save ${$(v.save)} a year once it owns it. What multiple goes on the page of past deals, and what would it be with the savings counted in?`,
      show: [facts([fact(`EBITDA of ${target}, last twelve months`, v.e, 'usdm', 0)])],
      fields: hard ? [recorded,
        blank('half', 'With half the savings, and the cost', half, 'x', { traps: [trap(v.ev / (v.e + v.save / 2), 'You left out the one-time cost. The buyer has to pay it to get the savings.'), trap((v.ev + v.cost) / (v.e + v.save), 'That is with all of the savings.'), trap((v.ev - v.cost) / (v.e + v.save / 2), 'The cost is money the buyer spends on top of the price, so add it.')] }),
        blank('need', `Savings a year to reach ${times(v.past)}`, need, 'usdm', { decimals: 0, traps: [trap(v.ev / v.past, 'That is all the EBITDA it needs. Some of it is there already.'), trap(v.ev - v.past * v.e, `That is how much too much it paid at ${times(v.past)}. Divide it by ${num(v.past)} to get savings a year.`)] }),
      ] : [recorded, blank('all', 'With the savings', all, 'x', { traps: [trap(v.ev / v.save, 'You divided by the savings alone. They come on top of the EBITDA that is there.'), trap((v.ev - v.save) / v.e, 'You took the savings off the price. They come every year, so they go with EBITDA.')] })],
      hints: ['The page records what was paid for what the target had. The savings belong to this buyer.', hard ? `At ${times(v.past)}, the price needs ${$(v.ev / v.past)} of EBITDA.` : `With the savings, EBITDA would be ${$(v.e + v.save)}.`],
      solution: solution(hard ? `${times(v.m)} on the page, ${times(half)} with half the savings and the cost, and ${$(need)} of savings to reach ${times(v.past)}.` : `${times(v.m)} on the page. With the savings, the buyer thinks of it as ${times(all)}.`, [
        step('On the page: the price over the EBITDA that was there.', `${$(v.ev)} / ${$(v.e)} = ${times(v.m)}`),
        ...(hard ? [step('Half of the savings, with the one-time cost added to the price.', `(${$(v.ev)} + ${$(v.cost)}) / (${$(v.e)} + ${$(v.save / 2)}) = ${times(half)}`), step(`To be at ${times(v.past)}, the price needs this much EBITDA:`, `${$(v.ev)} / ${times(v.past)} = ${$(v.ev / v.past)}`), step('The rest has to come from savings.', `${$(v.ev / v.past)} - ${$(v.e)} = ${$(need)}`)]
          : [step('What the buyer sees: the same price over EBITDA with the savings in it.', `${$(v.ev)} / (${$(v.e)} + ${$(v.save)}) = ${times(all)}`), step(`That is ${all < v.past ? 'below' : 'level with'} the highest past deal, and only this buyer can count on it.`)]),
      ], 'Record what was paid on the EBITDA that was there. Savings explain the price, and they do not change the multiple.', hard ? `It is ${times(v.m)} on the page, above every past deal. It needs ${$(need)} of the ${$(v.save)} of savings to get down to ${times(v.past)}. If only half come true, and with the cost, it is ${times(half)}, so I would ask how sure they are.` : `I would write ${times(v.m)} on the page, with a note that the buyer expected ${$(v.save)} of savings, which would make it ${times(all)}. A seller will quote the ${times(v.m)}, and another buyer may not be able to pay it.`),
      seconds: hard ? 130 : 70,
    };
  }, ['ma.synergy']),
];
