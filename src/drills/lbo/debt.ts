/** The loans in a buyout: which is which, who is paid first, what a sale for too little does to each of them, covenants, and where a year's cash goes. */
import { waterfall, type Claim } from '~/finance/credit/waterfall';
import { DEBT_KINDS, loan, runLbo, type DebtKind } from '~/finance/lbo';
import { companyName, drill, pct, roundTo, spare, solution, step, trap, type Drill } from '~/drills/kit';
import { ask, blank, draw, mx, usd, whole } from './_kit';

const LINE = 'Loans with a claim on the assets are paid first, then notes, then junior debt. The owners come last.';
const label = (kind: DebtKind): string => DEBT_KINDS[kind].name;

/** What somebody might say about each kind. Every line fits one kind only. */
const TOLD: Partial<Record<DebtKind, string[]>> = {
  revolver: ['The company draws on it when cash is short and pays it back as soon as it can', 'It works like a credit card, and is usually empty on the day of the deal', 'It costs a small fee even when nobody has borrowed anything'],
  termA: ['Banks hold it themselves and want a good part of it back every year', 'It is repaid in real steps, more each year, over about five years'],
  termB: ['It is sold to loan funds. About 1% is due each year, and the rest at the end', 'Many loan funds own a piece of it. Only 1% a year has to be repaid, but spare cash usually goes to it as well'],
  seniorNotes: ['Bonds with a fixed rate. Paying them back in the first years costs a premium', 'Bonds that rank ahead of the junior debt. Only interest is paid on them until the end'],
  mezzanine: ['It waits behind all the senior debt, and often comes with a small share of the equity', 'Part of its interest is usually added to the loan. A special fund lends it, behind all the senior debt'],
  unitranche: ['One loan from a private lender that takes the place of a senior and a junior one', 'One lender, one contract, and a rate between those of senior and junior debt'],
  secondLien: ['It has a claim on the same assets as the first loan, and is paid out of them second'],
  sellerNote: ['The old owner lends the buyer part of the price and waits to be paid back', 'No bank and no fund lends it. It comes from the person who sold the company'],
};
const KINDS = Object.keys(TOLD) as DebtKind[];

/** Layers for the order drill, first in line at the top. One of each group, so that no two of them can trade places. */
const LAYERS: { name: string; told: string }[][] = [
  [{ name: 'Term loan A', told: 'A bank loan with first claim on the company’s assets' }, { name: 'Term loan B', told: 'A loan from loan funds with first claim on the company’s assets' }, { name: 'Revolver', told: 'A credit line with first claim on the company’s assets' }],
  [{ name: 'Second lien loan', told: 'A loan with second claim on the same assets' }],
  [{ name: 'Senior notes with no claim on assets', told: 'Bonds with no claim on any asset, ranked as senior' }],
  [{ name: 'Subordinated notes', told: 'Bonds whose holders agreed to wait for all the senior debt' }, { name: 'Mezzanine debt', told: 'Junior debt that adds part of its interest to the loan and comes with a few shares' }],
  [{ name: 'The fund’s equity', told: 'The shares that the fund and the managers own' }],
];

const paid = (claims: Claim[], value: number) => { const w = waterfall(claims, value); return { of: (id: string) => w.rows.find((r) => r.id === id)?.paid ?? 0, rest: w.common }; };

/** One company that only has to carry its loans for a year or two: free cash is what the question says it is. */
function carry(ebitda: number, cash: number, debt: Parameters<typeof runLbo>[0]['debt'], sweep = 1, extra: Partial<Parameters<typeof runLbo>[0]> = {}) {
  const interest = (debt ?? []).reduce((a, t) => a + t.amount! * (t.rate as number), 0);
  return runLbo({ revenue: ebitda * 5, ebitda, price: 14, debt, exit: { year: 2 }, plan: { taxRate: 0, capex: (ebitda - interest - cash) / (ebitda * 5), sweep }, ...extra }).years;
}

export const drills: Drill[] = [
  drill('lbo.debt/which-loan', 'Name the loan', [1], (rng) => {
    const kinds = rng.some(KINDS, 6), used = kinds.slice(0, 5);
    return {
      kind: 'match', prompt: rng.pick([`These lines describe the loans in five buyouts, and the names have fallen off. What is each one called?`, `Someone at ${companyName(rng)} asks what all these loans are. Match each line with a name.`, `A lender walks you through five loans, one line each, for ${companyName(rng)}. Which loan is which?`]),
      pairs: used.map((k) => ({ left: rng.pick(TOLD[k]!), right: label(k) })), extra: kinds.slice(5).map(label),
      hints: ['Ask who lends it, how it is paid back, and who is ahead of it.', 'A is repaid in real steps, B about 1% a year. Notes are bonds. Mezzanine is junior debt.'],
      solution: solution('Who lends it, how it is paid back, and where it stands in line tell them apart.', used.map((k) => step(`**${label(k)}.** ${DEBT_KINDS[k].what}`)), 'Term loan A comes from banks and is repaid in steps. Term loan B comes from loan funds, with about 1% a year. Notes are bonds. They pay interest every year and are repaid all at once at the end.', 'I tell them apart by three things: who lends the money, how it is paid back, and who is paid before them.'),
      seconds: 60,
    };
  }),

  drill('lbo.debt/rank', 'Who is paid first?', [1, 2], (rng, level) => {
    const name = companyName(rng), picks = LAYERS.map((g) => rng.pick(g)), skip = level === 1 ? rng.pick([1, 2]) : -1, layers = picks.filter((_, i) => i !== skip);
    const why = (l: (typeof layers)[number]) => ['Paid out of the assets before anybody else.', 'A claim on the same assets, but after the first one.', 'No assets stand behind them, but they rank ahead of the junior debt.', 'Has to wait for all the senior debt.', 'Owners get what is left, and here that may be nothing.'][picks.indexOf(l)];
    return {
      kind: 'order', prompt: `${name} cannot pay everybody back${rng.pick([' and is being sold', ', and a buyer has made an offer', ' and has filed for bankruptcy'])}. ${level === 1 ? 'Put these in line, first to be paid at the top.' : 'Nobody has written the names down, only what each one is. Put them in line, first to be paid at the top.'}`,
      first: 'Paid first', last: 'Paid last', items: layers.map((l) => (level === 1 ? l.name : l.told)),
      hints: ['Who has a claim on the assets? They come first.', 'Among the rest, look for who agreed to wait. Owners are always last.'],
      solution: solution('Claims on assets first, then senior debt, then junior debt, then the owners.', layers.map((l) => step(`**${level === 1 ? l.name : `${l.told}: ${l.name.charAt(0).toLowerCase()}${l.name.slice(1).replace(' with no claim on assets', '')}`}.** ${why(l)}`)),
        LINE, 'First the loans with a claim on the assets, then the senior notes, then junior debt such as mezzanine, and the owners last. Each step down waits longer, so it charges more.'),
      seconds: level === 1 ? 35 : 55,
    };
  }),

  drill('lbo.debt/shortfall', 'Who gets what in a bad sale', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ loan: r.step(100, 400, 10), notes: r.step(50, 250, 10), sale: r.step(80, 600, 10) }), (v) => v.sale !== v.loan && v.sale < v.loan * 1.9 + v.notes && Math.abs(v.sale - v.loan) >= 20 && Math.abs(v.sale - v.loan - v.notes) >= 20 && v.sale > 0.6 * v.loan && v.sale < v.loan + 1.5 * v.notes);
      const w = paid([{ id: 'loan', kind: 'secured', owed: v.loan }, { id: 'notes', kind: 'senior', owed: v.notes }], v.sale), a = w.of('loan'), b = w.of('notes'), all = a + b;
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} owes ${usd(v.loan)} on a term loan and ${usd(v.notes)} on notes that rank behind it. ${rng.pick(['After two bad years it is sold', 'A buyer takes the whole company'])} for ${usd(v.sale)}. Who gets what?`,
        head: ['$ in millions', 'Owed', 'Gets'],
        rows: [
          { label: 'Term loan', cells: [v.loan, ask(a, 'usdm', { decimals: 0, traps: [trap(v.sale, 'It gets no more than it is owed.'), trap((v.sale * v.loan) / (v.loan + v.notes), 'You shared it out in proportion. The loan is ahead in line, so it is paid in full first.')] })] },
          { label: 'Notes', cells: [v.notes, ask(b, 'usdm', { decimals: 0, traps: [trap(v.notes, 'There is not enough for that. The loan is paid first, and the notes get what is left.'), trap((v.sale * v.notes) / (v.loan + v.notes), 'You shared it out in proportion. The loan is ahead in line, so it is paid in full first.')] })] },
          { label: 'The fund', cells: ['', ask(w.rest, 'usdm', { decimals: 0, traps: [v.sale > v.loan && trap(v.sale - v.loan, 'The notes are paid before the fund.'), trap(v.sale, 'Lenders are paid first.')] })] },
        ],
        hints: ['Pay them one at a time, first in line first.', `The loan is owed ${usd(v.loan)}. ${v.sale > v.loan ? `That leaves ${usd(v.sale - v.loan)}.` : 'Is there enough for it?'}`],
        solution: solution(`${usd(a)} to the loan, ${b ? usd(b) : 'nothing'} to the notes, ${w.rest ? usd(w.rest) : 'nothing'} to the fund.`, [
          step(v.sale > v.loan ? 'The loan is first in line and is paid in full.' : 'The loan is first in line, and the sale does not even cover it. It takes everything.', v.sale > v.loan ? `${usd(v.sale)} - ${usd(v.loan)} = ${usd(v.sale - v.loan)}` : undefined),
          step(v.sale <= v.loan ? 'Nothing is left for the notes.' : v.sale - v.loan >= v.notes ? 'The notes come next, and there is enough for them too.' : `The notes come next. They are owed ${usd(v.notes)} and get what is left.`, v.sale - v.loan > v.notes ? `${usd(v.sale - v.loan)} - ${usd(v.notes)} = ${usd(w.rest)}` : undefined), step(w.rest ? 'The fund owns the company, so the rest is its own.' : 'The fund owns the company, so it is last. It gets nothing.'),
        ], LINE, `The loan comes first and gets ${usd(a)}. ${b ? `The notes get ${b < v.notes ? 'what is left, ' : ''}${usd(b)}` : 'The notes get nothing'}, and the fund ${w.rest ? `keeps ${usd(w.rest)}` : `gets nothing, because lenders are owed ${usd(v.loan + v.notes)} and the sale brings ${usd(all)}`}.`),
        seconds: 45,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ a: r.step(150, 400, 10), b: r.step(50, 150, 10), c: r.step(50, 200, 10), e: r.step(30, 90, 5), m: r.pick([4, 5, 5.5, 6, 6.5, 7]) }), (v) => { const s = v.e * v.m, gap = s - v.a; return whole(s) && gap > 20 && Math.abs(gap - v.b) > 10 && gap < v.b + v.c - 10 && whole(((gap > v.b ? gap - v.b : 0) / v.c) * 200, ((gap < v.b ? gap : v.b) / v.b) * 200) && v.b !== v.c; });
      const sale = v.e * v.m, w = paid([{ id: 'a', kind: 'secured', owed: v.a }, { id: 'b', kind: 'secondLien', owed: v.b }, { id: 'c', kind: 'senior', owed: v.c }], sale), get = ['a', 'b', 'c'].map(w.of), owed = [v.a, v.b, v.c], who = ['The first loan', 'The second loan', 'The notes'];
      const last = get[2] > 0 ? 2 : 1, total = v.a + v.b + v.c;
      const cents = (i: number) => ask(get[i] / owed[i], 'pct', { traps: [get[i] < owed[i] && get[i] > 0 && trap(1 - get[i] / owed[i], 'That is the part they lose.'), get[i] < owed[i] && trap(sale / total, 'You shared it out in proportion. They are paid one after the other.')] });
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} has EBITDA of ${usd(v.e)}, and a buyer pays ${mx(v.m)} for it. A first loan and a second loan have claims on its assets, in that order. The notes have none. Who gets what, and what part of their money do they get back?`,
        head: ['$ in millions', 'Owed', 'Gets', 'Part paid'],
        rows: [...owed.map((o, i) => ({ label: ['First loan', 'Second loan', 'Notes'][i], cells: [o, ask(get[i], 'usdm', { decimals: 0, traps: [trap((sale * o) / total, 'You shared it out in proportion. They are paid one after the other.'), spare(o, 'There is not enough left for that.'), i === 2 && trap(sale - v.a, 'The second loan is ahead of the notes.')] }), cents(i)] })), { label: 'The fund', cells: ['', ask(w.rest, 'usdm', { decimals: 0, traps: [trap(sale - v.a, 'Every lender is paid before the fund.')] }), ''] }],
        hints: [`What is the company sold for? Then go down the line.`, `It brings ${usd(sale)}. The first loan takes ${usd(v.a)}, so ${usd(sale - v.a)} is left for the next one.`],
        solution: solution(`${who[last]} ${last === 2 ? 'are' : 'is'} where the money runs out, with ${pct(get[last] / owed[last])} paid back.`, [
          step('What the sale brings.', `${v.m} * ${usd(v.e)} = ${usd(sale)}`), step('The first loan is paid in full.', `${usd(sale)} - ${usd(v.a)} = ${usd(sale - v.a)}`),
          ...(last === 2 ? [step('So is the second one.', `${usd(sale - v.a)} - ${usd(v.b)} = ${usd(get[2])}`), step('The notes get what is left.', `${usd(get[2])} / ${usd(v.c)} = ${pct(get[2] / v.c)}`)] : [step(`The second loan is owed ${usd(v.b)} and gets what is left.`, `${usd(get[1])} / ${usd(v.b)} = ${pct(get[1] / v.b)}`), step('Nothing is left for the notes.')]), step('The fund is last and gets nothing.'),
        ], LINE, `At ${mx(v.m)} the company brings ${usd(sale)}, and it owes ${usd(total)}. The first loan is paid in full. ${last === 2 ? `So is the second. The notes get ${usd(get[2])} of ${usd(v.c)}` : `The second gets ${usd(get[1])} of ${usd(v.b)}, and the notes get nothing`}. The fund loses all of its money.`),
        seconds: 80,
      };
    }
    const tight = rng.pick([true, false]), v = draw(rng, (r) => ({ line: r.step(20, 100, 10), a: r.step(150, 400, 10), c: r.step(60, 200, 20), e: r.step(30, 90, 5), m: r.pick([3.5, 4, 4.5, 5, 5.5, 6]), cost: r.step(4, 20, 2) }), (v) => { const s = v.e * v.m - v.cost, top = v.line + v.a, k = s / top; return whole(v.e * v.m) && k < 1 === tight && (tight ? k > 0.55 && k < 0.95 && whole(v.line * k, v.a * k) : s - top > 15 && s - top < v.c - 15); });
    const sale = v.e * v.m, value = sale - v.cost, w = paid([{ id: 'line', kind: 'secured', owed: v.line, rank: 1 }, { id: 'a', kind: 'secured', owed: v.a, rank: 1 }, { id: 'c', kind: 'senior', owed: v.c, rank: 2 }], value), [l, a, c] = ['line', 'a', 'c'].map(w.of), top = v.line + v.a, short = value < top;
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} has EBITDA of ${usd(v.e)} and is sold for ${mx(v.m)}. Bankers and lawyers take ${usd(v.cost)} of that first. The revolver and the term loan rank the same, and the notes rank behind them. Who gets what?`,
      head: ['$ in millions', 'Owed', 'Gets'],
      rows: [
        { label: 'Left after costs', cells: ['', ask(value, 'usdm', { decimals: 0, traps: [trap(sale, 'Take off the bankers and lawyers. They are paid first here.')] })] },
        { label: 'Revolver', cells: [v.line, ask(l, 'usdm', { decimals: 0, traps: [short && trap(v.line, 'The revolver does not go ahead of the term loan. They rank the same, so they share.'), trap(0, 'It ranks the same as the term loan, so it gets its part.'), short && trap(value / 2, 'They share by how much each is owed, and not half and half.')] })] },
        { label: 'Term loan', cells: [v.a, ask(a, 'usdm', { decimals: 0, traps: [short && trap(value - v.line, 'You paid the revolver in full first. They rank the same, so they share.'), short && trap(value, 'The revolver ranks the same, so the two of them share.'), short && trap(value / 2, 'They share by how much each is owed, and not half and half.')] })] },
        { label: 'Notes', cells: [v.c, ask(c, 'usdm', { decimals: 0, traps: [spare(v.c, 'There is not enough left for that.'), trap((value * v.c) / (top + v.c), 'You shared it with everybody. The notes wait until the other two are paid in full.')] })] },
        { label: 'The fund', cells: ['', ask(w.rest, 'usdm', { decimals: 0 })] },
      ],
      hints: ['Take the costs off first. Then see if there is enough for the two loans together.', `${usd(value)} is left, and the two loans are owed ${usd(top)}. ${short ? 'What part of that can be paid?' : 'So both are paid in full.'}`],
      solution: solution(`${usd(l)} for the revolver, ${usd(a)} for the term loan, ${c ? usd(c) : 'nothing'} for the notes.`, [
        step('The sale, less what it costs.', `${v.m} * ${usd(v.e)} - ${usd(v.cost)} = ${usd(value)}`), step('The two loans rank the same, so add them up.', `${usd(v.line)} + ${usd(v.a)} = ${usd(top)}`),
        ...(short ? [step('There is not enough for both. Each gets the same part of what it is owed.', `${usd(value)} / ${usd(top)} = ${pct(value / top)}`), step('The revolver.', `${pct(value / top, 2)} * ${usd(v.line)} = ${usd(l)}`), step('The term loan.', `${pct(value / top, 2)} * ${usd(v.a)} = ${usd(a)}`), step('Nothing is left for the notes or the fund.')] : [step('Both are paid in full, and the notes get what is left.', `${usd(value)} - ${usd(top)} = ${usd(c)}`), step('The fund gets nothing.')]),
      ], 'Lenders with the same rank share in proportion to what they are owed. Everybody else waits.', `After costs there is ${usd(value)}. The revolver and the term loan rank the same and are owed ${usd(top)} together, so ${short ? `each gets ${pct(value / top)} of its money. The notes get nothing` : `both are paid in full. The notes get the other ${usd(c)}`}.`),
      seconds: 100,
    };
  }),

  drill('lbo.debt/covenant', 'How far until the covenant breaks?', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ e: r.step(20, 150, 5), t: r.pick([4, 4.5, 5, 5.5]), limit: r.pick([5, 5.5, 6, 6.5, 7]) }), (v) => v.limit - v.t >= 0.5 && v.limit - v.t <= 2 && whole((v.e * v.t * 2) / v.limit, v.e * v.t) && whole((1 - v.t / v.limit) * 200)), debt = v.e * v.t;
      const y = carry(v.e, 0, [{ id: 'l', name: 'Loan', kind: 'termB', amount: debt, rate: 0.08 }], 1, { covenants: [{ kind: 'leverage', limit: v.limit }] })[0], fall = y.tests[0].headroom!, low = v.e * (1 - fall);
      return {
        kind: 'number', prompt: `${name} owes ${usd(debt)} and has EBITDA of ${usd(v.e)}. It promised its lenders that debt stays at or below ${mx(v.limit)} EBITDA. How low can EBITDA go before it breaks that promise, and how big a fall is that?`,
        fields: [
          blank('low', 'EBITDA can go down to', low, 'usdm', { decimals: 1, traps: [trap(v.e - low, 'That is how far it can fall. The question is where it ends up.'), trap(debt / v.t, 'That is today’s EBITDA. Use the limit.')] }),
          blank('fall', 'A fall of', fall, 'pct', { traps: [trap(1 - fall, 'That is the part that is left.'), trap(v.limit / v.t - 1, 'That is how much the debt could grow. EBITDA has less room than that.')] }),
        ],
        hints: ['The debt stays the same. Which EBITDA makes it exactly the limit?', `${usd(debt)} divided by ${v.limit}.`],
        solution: solution(`Down to ${usd(low)}, a fall of ${pct(fall)}.`, [step('Today.', `${usd(debt)} / ${usd(v.e)} = ${mx(v.t)}`), step('The debt does not change, so ask which EBITDA puts it at the limit.', `${usd(debt)} / ${v.limit} = ${usd(low)}`), step('How big a fall that is.', `(${usd(v.e)} - ${usd(low)}) / ${usd(v.e)} = ${pct(fall)}`)], 'Divide the debt by the limit. Below that EBITDA the covenant is broken, even if every payment was made.', `At ${mx(v.limit)}, ${usd(debt)} of debt needs ${usd(low)} of EBITDA. It makes ${usd(v.e)} now, so it has room for a fall of ${pct(fall)}. Below that the lenders can act, even if it has paid every bill.`),
        seconds: 40,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ e: r.step(30, 150, 10), t: r.pick([4, 4.5, 5, 5.5, 6]), limit: r.pick([5, 5.5, 6, 6.5, 7]), fall: r.pick([0.1, 0.15, 0.2, 0.25, 0.3]) }), (v) => { const e1 = v.e * (1 - v.fall), d = v.e * v.t, cure = d - v.limit * e1; return v.limit - v.t >= 0.5 && v.limit - v.t <= 2 && whole(e1, d, cure) && cure >= 4 && cure < 0.25 * d; });
      const e1 = v.e * (1 - v.fall), debt = v.e * v.t, y = carry(v.e, 0, [{ id: 'l', name: 'Loan', kind: 'termB', amount: debt, rate: 0.08 }], 1, { plan: { taxRate: 0, margin: e1 / (v.e * 5), capex: (e1 - debt * 0.08) / (v.e * 5) }, covenants: [{ kind: 'leverage', limit: v.limit }] })[0], now = y.tests[0].actual!, most = v.limit * y.ebitda, cure = y.debt - most;
      return {
        kind: 'number', prompt: `${name} owes ${usd(debt)}. EBITDA was ${usd(v.e)} and falls by ${pct(v.fall)}. A covenant says that debt has to stay at or below ${mx(v.limit)} EBITDA. How many times EBITDA does it owe now, and how much debt would the owners have to pay off with new money to get back to the limit?`,
        fields: [
          blank('now', 'Debt over EBITDA now', now, 'x', { decimals: 2, traps: [trap(v.t, 'That was before the fall. Use the new EBITDA.')] }), blank('most', 'Most debt allowed now', most, 'usdm', { decimals: 0, traps: [trap(v.limit * v.e, 'Use the new EBITDA.')] }),
          blank('cure', 'New money from the owners', cure, 'usdm', { decimals: 0, traps: [trap(most, 'That is what it may owe. How much more does it owe?'), trap(debt - v.t * e1, 'That takes it back to where it was before. It only has to get to the limit.')] }),
        ],
        hints: [`EBITDA is now ${usd(e1)}.`, `At the limit it may owe ${v.limit} times that.`],
        solution: solution(`${mx(now)}, so the owners need ${usd(cure)}.`, [step('The new EBITDA.', `${usd(v.e)} * (1 - ${pct(v.fall)}) = ${usd(e1)}`), step(`That is over the limit of ${mx(v.limit)}.`, `${usd(debt)} / ${usd(e1)} = ${mx(now)}`), step('What it may owe at this EBITDA.', `${v.limit} * ${usd(e1)} = ${usd(most)}`), step('The rest has to be paid off.', `${usd(debt)} - ${usd(most)} = ${usd(cure)}`)], `You can get back to the limit by paying off debt or by earning more. At a limit of ${mx(v.limit)}, one more dollar of EBITDA does as much as ${v.limit} dollars of debt paid off.`, `EBITDA is down to ${usd(e1)}, so debt is ${mx(now)} and the covenant is broken. At ${mx(v.limit)} it may owe ${usd(most)}, so the owners would have to pay off ${usd(cure)} of debt. In most US contracts their money may count as EBITDA instead, and then about ${usd(roundTo(cure / v.limit, 1))} is enough. Or the lenders agree to wait, for a fee or a higher rate.`),
        seconds: 60,
      };
    }
    const v = draw(rng, (r) => ({ e: r.step(40, 200, 10), t: r.pick([4, 4.5, 5, 5.5, 6]), limit: r.pick([5.5, 6, 6.5, 7, 7.5]), rate: r.pick([0.07, 0.08, 0.09, 0.1, 0.11]), cover: r.pick([1.5, 1.75, 2]) }), (v) => { const d = v.e * v.t, i = d * v.rate, lev = d / v.limit, cov = i * v.cover; return v.limit > v.t && whole(d, i, lev * 2, cov * 2) && Math.min(1 - lev / v.e, 1 - cov / v.e) > 0.06 && Math.max(1 - lev / v.e, 1 - cov / v.e) < 0.45 && Math.abs(lev - cov) / v.e > 0.04; });
    const debt = v.e * v.t, i = debt * v.rate, y = carry(v.e, 0, [{ id: 'l', name: 'Loan', kind: 'termB', amount: debt, rate: v.rate }], 1, { covenants: [{ kind: 'leverage', limit: v.limit }, { kind: 'coverage', limit: v.cover }] })[0], [lev, cov] = y.tests.map((q) => v.e * (1 - q.headroom!)), first = Math.max(lev, cov), room = 1 - first / v.e, by = lev > cov ? 'debt' : 'interest';
    return {
      kind: 'number', prompt: `${name} owes ${usd(debt)} at ${pct(v.rate)} and has EBITDA of ${usd(v.e)}. Two covenants are tested every quarter. Debt may not be more than ${mx(v.limit)} EBITDA, and EBITDA has to be at least ${mx(v.cover)} the yearly interest. How far can EBITDA fall before one of them breaks?`,
      fields: [
        blank('lev', 'EBITDA the debt test needs', lev, 'usdm', { decimals: 1, traps: [trap(cov, 'That is what the interest test needs.')] }), blank('cov', 'EBITDA the interest test needs', cov, 'usdm', { decimals: 1, traps: [trap(i, 'That only just pays the interest. The covenant asks for more.'), trap(lev, 'That is what the debt test needs.'), trap(i / v.cover, 'You divided. EBITDA has to be larger than the interest.')] }),
        blank('room', 'EBITDA can fall by', room, 'pct', { within: { abs: 0.006 }, traps: [trap(1 - Math.min(lev, cov) / v.e, 'The other test breaks before that. The one that needs more EBITDA comes first.'), trap(1 - room, 'That is the part that is left.')] }),
      ],
      hints: ['Work out for each test how much EBITDA it needs at the least.', `Interest is ${usd(i)} a year. The test that needs more EBITDA breaks first.`],
      solution: solution(`A fall of ${pct(room)}. The ${by} test breaks first.`, [step('The debt test: which EBITDA puts the debt at the limit?', `${usd(debt)} / ${v.limit} = ${usd(lev)}`), step('The interest test: interest first.', `${pct(v.rate)} * ${usd(debt)} = ${usd(i)}`), step(`EBITDA has to be ${mx(v.cover)} that.`, `${v.cover} * ${usd(i)} = ${usd(cov)}`), step(`The ${by} test needs more EBITDA, so it breaks first.`, `(${usd(v.e)} - ${usd(first)}) / ${usd(v.e)} = ${pct(room)}`)], 'With two covenants, the one that needs more EBITDA breaks first. That one sets the room you have.', `The debt test needs ${usd(lev)} of EBITDA and the interest test needs ${usd(cov)}. The higher one comes first, so the room is ${usd(v.e - first)}, or ${pct(room)}. If the rate is floating, I would also check what happens to the interest test when rates go up.`),
      seconds: 90,
    };
  }),

  drill('lbo.debt/sweep', 'Where a year’s cash goes', [2, 3], (rng, level) => {
    const name = companyName(rng);
    const v = draw(rng, (r) => ({ e: r.step(60, 200, 10), term: r.step(200, 700, 50), notes: r.step(100, 300, 50), rt: r.pick([0.07, 0.08, 0.09]), rn: r.pick([0.09, 0.1, 0.11]), cash: r.step(20, 90, 5), line: r.step(5, 40, 5), share: r.pick([0.5, 0.5, 0.75]) }), (v) => {
      const lev = (v.term + v.notes) / v.e, must = 0.01 * v.term, spare = v.cash - must - (level === 3 ? v.line : 0), take = level === 3 ? spare * v.share : spare;
      return lev > 4 && lev < 6.5 && v.rn > v.rt && whole(must * 2) && spare > 10 && take < 0.3 * v.term && whole(take * 2) && whole((v.term - must - take) * v.rt * 100) && v.cash < 0.5 * v.e && v.term * v.rt + v.notes * v.rn + v.cash < 0.92 * v.e;
    });
    const debt = [...(level === 3 ? [loan('revolver', { amount: v.line, limit: 100, rate: 0.07, unusedFee: 0, fee: 0 })] : []), loan('termB', { amount: v.term, rate: v.rt, fee: 0 }), loan('seniorNotes', { amount: v.notes, rate: v.rn, fee: 0 })];
    const years = carry(v.e, v.cash, debt, level === 3 ? v.share : 1), y = years[0], term = y.loans[level === 3 ? 1 : 0], notes = y.loans[level === 3 ? 2 : 1], must = term.required, spare = v.cash - must, line = level === 3 ? y.loans[0].swept : 0, kept = v.cash - must - line - term.swept, next = v.rt * term.closing + v.rn * notes.closing;
    const open = { type: 'table' as const, title: 'What it owes on January 1', head: ['', 'Owed', 'Rate'], rows: [...(level === 3 ? [['Revolver', usd(v.line), '7%']] : []), ['Term loan B', usd(v.term), pct(v.rt)], ['Senior notes', usd(v.notes), pct(v.rn)]] };
    return {
      kind: 'grid', unit: 'usdm', decimals: 1, prompt: `${name} has ${usd(v.cash)} left this year after interest, tax and capital spending. The term loan needs 1% of its amount paid back. ${level === 2 ? 'Its contract says that all spare cash goes to it as well.' : `After that the revolver is paid off, and ${pct(v.share)} of what is still left goes to the term loan. The company keeps the rest.`} The notes cannot be paid back yet. Where does the money go?`, show: [open],
      head: ['$ in millions', 'Amount'],
      rows: [
        { label: 'Has to be repaid on the term loan', cells: [ask(must, 'usdm', { decimals: 1, traps: [trap(0.01 * (v.term + v.notes), 'The notes need no payment yet. Take 1% of the term loan.'), trap(0.01 * v.cash, 'It is 1% of the loan. You took 1% of the cash.')] })] },
        ...(level === 3 ? [{ label: 'Goes to the revolver', cells: [ask(line, 'usdm', { decimals: 1 })] }] : []),
        { label: 'Extra for the term loan', cells: [ask(term.swept, 'usdm', { decimals: 1, traps: [trap(v.cash, 'The payment that is due comes out first.'), level === 3 && trap(spare - line, `The contract takes ${pct(v.share)} of that. The company keeps the rest.`), level === 3 && trap(spare * v.share, 'The revolver is paid off before this.')] })] },
        ...(level === 3 ? [{ label: 'The company keeps', cells: [ask(kept, 'usdm', { decimals: 1, traps: [trap(spare - line, 'Part of that goes to the term loan.')] })] }] : []),
        { label: 'Term loan at the end of the year', total: true, cells: [ask(term.closing, 'usdm', { decimals: 1, within: { abs: 0.5 }, traps: [trap(v.term - must, 'The extra payment comes off as well.'), trap(v.term - term.swept, 'You left out the 1% that had to be paid.'), trap(v.term - v.cash, level === 3 ? 'Part of the cash went to the revolver, and part was kept.' : 'Look again at how the cash was used.')] })] },
        { label: 'Notes at the end of the year', cells: [ask(notes.closing, 'usdm', { decimals: 1, traps: [trap(v.notes - spare, 'The notes cannot be paid back yet, although they cost more.'), trap(v.notes * (1 + v.rn), 'Their interest was paid in cash. It is not added to what is owed.')] })] },
        { label: 'Interest next year', cells: [ask(next, 'usdm', { decimals: 1, within: { rel: 0.015 }, traps: [trap(v.rt * v.term + v.rn * v.notes, 'Interest is on what is still owed. The term loan is smaller now.')] })] },
      ],
      hints: ['First what is due. Then what the contract says about the rest.', `${usd(must)} is due, so ${usd(spare)} is left${level === 3 ? `. The revolver takes ${usd(line)} of that` : ', and all of it goes to the term loan'}.`],
      solution: solution(`The term loan ends at ${usd(term.closing)}, and the notes stay at ${usd(v.notes)}.`, [
        step('What is due.', `1% * ${usd(v.term)} = ${usd(must)}`), step(level === 3 ? 'What is left after that and the revolver.' : 'What is left goes to the term loan too.', level === 3 ? `${usd(v.cash)} - ${usd(must)} - ${usd(line)} = ${usd(spare - line)}` : `${usd(v.cash)} - ${usd(must)} = ${usd(term.swept)}`),
        ...(level === 3 ? [step(`${pct(v.share)} of that goes to the term loan, and the company keeps ${usd(kept)}.`, `${pct(v.share)} * ${usd(spare - line)} = ${usd(term.swept)}`)] : []), step('The term loan at the end.', `${usd(v.term)} - ${usd(must)} - ${usd(term.swept)} = ${usd(term.closing)}`),
        step('The notes have not moved. Next year’s interest is on what is still owed.', `${pct(v.rt)} * ${usd(term.closing)} + ${pct(v.rn)} * ${usd(v.notes)} = ${usd(roundTo(next, 1))}`),
      ], level === 2 ? 'Spare cash goes where the contracts send it, and that is the term loan first. The notes wait, although they cost more.' : 'Spare cash goes where the contracts send it: what is due, then the revolver, then the term loan. The notes wait, although they cost more.', `${usd(must)} is due on the term loan${level === 3 ? `, the revolver takes ${usd(line)}, and ${pct(v.share)} of the rest goes to the term loan` : ', and the rest goes to it too'}. So it ends the year at ${usd(term.closing)}. I would like to pay off the ${pct(v.rn)} notes first, but the contracts do not allow it.`),
      seconds: level === 2 ? 90 : 130,
    };
  }),

  drill('lbo.debt/pik', 'Interest that is added to the loan', [1, 2], (rng, level) => {
    const name = companyName(rng), v = draw(rng, (r) => ({ owed: r.step(50, 300, 10), rate: r.pick([0.08, 0.1, 0.12, 0.14, 0.15]), years: level === 1 ? r.pick([2, 3]) : r.pick([4, 5]) }), (v) => level === 2 || whole(v.owed * v.rate, v.owed * (1 + v.rate) ** 2 * 10));
    const y = runLbo({ revenue: v.owed * 5, ebitda: v.owed, price: 10, debt: [{ id: 'm', name: 'Mezzanine debt', kind: 'mezzanine', amount: v.owed, rate: 0, pik: v.rate }], exit: { year: v.years }, plan: { taxRate: 0, capex: 0.2 } }).years, end = y[v.years - 1].debt, flat = v.owed * v.rate * v.years, extra = end - v.owed;
    const answer = blank('end', `Owed after ${v.years} years`, end, 'usdm', { decimals: 1, within: { rel: 0.012 }, traps: [trap(v.owed + flat, 'You added the same interest every year. Here interest is charged on the interest as well.'), trap(extra, 'That is only the interest. The loan itself has to be paid back too.'), trap(v.owed * (1 + v.rate), 'That is after one year.'), trap(v.owed, 'Nothing is paid along the way, so the interest is added to the loan.')] });
    const walk = step('The balance grows by the rate every year.', `${usd(v.owed)} * (1 + ${pct(v.rate)})^${v.years} = ${usd(roundTo(end, 1))}`);
    return level === 1 ? {
      kind: 'number', prompt: `${name} has a loan of ${usd(v.owed)} at ${pct(v.rate)}. It pays no interest in cash. The interest is added to the loan every year. How much does it owe after ${v.years} years?`, fields: [answer],
      hints: [`After one year it owes ${usd(v.owed * (1 + v.rate))}.`, 'In the next year the rate is charged on that larger amount.'],
      solution: solution(usd(roundTo(end, 1)), [step('After one year.', `${usd(v.owed)} + ${pct(v.rate)} * ${usd(v.owed)} = ${usd(v.owed * (1 + v.rate))}`), walk], 'Interest that is added to the loan is called PIK, for paid in kind. The loan grows, and so does the interest on it.', `The interest is added to the loan, so it grows by ${pct(v.rate)} a year. After ${v.years} years that is about ${usd(roundTo(end, 1))}. All of it is repaid before the owners get anything.`),
      seconds: 45,
    } : {
      kind: 'number', prompt: `${name} can choose how to pay ${pct(v.rate)} a year on a loan of ${usd(v.owed)}: in cash every year, or by adding it to the loan. In both cases the loan is paid back after ${v.years} years. How much does it pay in all, each way? Within 1% counts.`,
      fields: [
        blank('cash', 'In all, with cash interest', v.owed + flat, 'usdm', { decimals: 1, traps: [trap(flat, 'That is only the interest. The loan has to be paid back too.')] }), answer,
        blank('more', 'Extra cost of adding it', end - v.owed - flat, 'usdm', { decimals: 1, within: { rel: 0.06 }, traps: [trap(extra, 'That is all of the interest. Compare the two ways.')] }),
      ],
      hints: [`In cash, ${usd(v.owed * v.rate)} is paid every year, and the loan stays at ${usd(v.owed)}.`, `Added to the loan, it grows by ${pct(v.rate)} a year for ${v.years} years.`],
      solution: solution(`${usd(v.owed + flat)} in cash, or ${usd(roundTo(end, 1))} at the end.`, [step('Interest in cash, and the loan at the end.', `${v.years} * ${usd(v.owed * v.rate)} + ${usd(v.owed)} = ${usd(v.owed + flat)}`), walk, step('The difference is interest on interest.', `${usd(roundTo(end, 1))} - ${usd(v.owed + flat)} = ${usd(roundTo(end - v.owed - flat, 1))}`)], 'Adding interest to the loan keeps cash in the company now and takes more at the end.', `Paid in cash it is ${usd(v.owed * v.rate)} a year, ${usd(v.owed + flat)} in all. Added to the loan, it is ${usd(roundTo(end, 1))} on the last day. That is worth it only if the company earns more than ${pct(v.rate)} with the cash it keeps.`),
      seconds: 90,
    };
  }),
];
