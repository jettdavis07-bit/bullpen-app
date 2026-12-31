/** When a company cannot pay everybody: who gets what, who ends up owning it, the ways out before court, the two kinds of bankruptcy, an offer to swap bonds, lending to a bankrupt company, the vote, and how many weeks the cash lasts. */
import { planOf, sevenOrEleven, waterfall, type Claim } from '~/finance/credit/waterfall';
import { many } from '~/core/fmt';
import { a as an, companyName, drill, list, options, pct, plain, roundTo, spare, solution, step, trap, type Drill, type Rng } from '~/drills/kit';
import { ask, blank, cardSteps, deal, draw, maker, mx, usd, whole, type Card } from './_kit';

const LINE = 'Costs first, because the lenders agree to it, then loans with a claim on the assets, then bonds, then junior bonds, then the owners. Each one is paid in full before the next gets anything.';
/** "53 cents", for a part of each dollar owed. */
const cents = (x: number): string => many(roundTo(x * 100, 1), 'cent');
const paid = (claims: Claim[], value: number) => { const w = waterfall(claims, value); return { of: (id: string) => w.rows.find((r) => r.id === id)?.paid ?? 0, rest: w.common }; };

/** What a company in trouble can do, from the mildest to the hardest, with a plain case and a harder one for each. */
const WAYS: { name: string; easy: string; hard: string; why: string }[] = [
  { name: 'A waiver', easy: 'A strike cost it one quarter of earnings, and it broke a test in its loan. The business is fine', hard: 'Its debt is 4.6 times EBITDA, the loan allows 4.5, and next quarter will look better', why: 'The lenders agree to overlook a broken promise once, usually for a fee.' },
  { name: 'A new loan from other lenders', easy: 'It earns well, and its loan just happens to fall due next spring', hard: 'It pays its interest four times over, and has $90m of bonds falling due in fourteen months', why: 'New lenders repay the old ones, as long as they believe in the business.' },
  { name: 'Selling a division', easy: 'It owes too much, and one of its three businesses is one that competitors have always wanted', hard: 'One part of it has two interested buyers, and the price would repay most of the loan', why: 'The price repays debt. The loan agreement has to allow the sale.' },
  { name: 'New money from the owners', easy: 'It is short of cash for a year, and the fund that owns it believes that its shares are still worth a lot', hard: 'The lenders say that the shares are worthless. The fund that holds them disagrees, and wants to keep them', why: 'Owners put in more when they think that there is something to protect.' },
  { name: 'An exchange offer', easy: 'It cannot repay its bonds in full, and nearly every holder would take less, due later', hard: 'Its bonds trade at 45 cents. Every large holder would rather have $70 of better bonds than wait for a judge', why: 'New bonds are swapped for old ones, without a court. It binds only the holders who accept.' },
  { name: 'A prepackaged bankruptcy', easy: 'Holders of 85% of its bonds have signed the plan, and the last few refuse', hard: 'The plan is agreed. All it still needs is something that binds the people who said no', why: 'The votes are in before the case starts, so it is often over within weeks. The judge’s approval binds those who refused.' },
  { name: 'Chapter 11', easy: 'It is a good business with far too much debt, and its creditors agree on nothing', hard: 'It wants to get out of forty leases and keep its other stores open, and three creditors have sued it already', why: 'Nobody may collect or sue while it keeps running and works out a plan.' },
  { name: 'Chapter 7', easy: 'It has no orders and no cash for wages, and nobody wants to buy it as a whole', hard: 'Every week that it stays open it loses more, and its machines are worth more than its business', why: 'The business stops, and a trustee sells what there is and pays the line in order.' },
];

const CHAPTERS: Card[] = [
  ['A trustee sells the trucks, the desks and the brand', 'seven', 'In Chapter 7 a trustee turns everything into cash.'],
  ['When it is over, the business is gone', 'seven', 'Chapter 7 closes it and sells what it owned.'],
  ['Creditors can only be paid by selling the assets, and nobody gets shares', 'seven', 'Nothing is left that shares could be a part of.'],
  ['It suits a business that has no cash to go on and that nobody wants to buy', 'seven', 'Keeping it open would only use up what is left for creditors.'],
  ['The managers hand over the keys to somebody whom the court’s system picks', 'seven', 'That person is the trustee, whose job is to sell what there is.'],
  ['The same managers usually keep running the company', 'eleven', 'That is why it is called the debtor in possession.'],
  ['Creditors vote on a plan, group by group', 'eleven', 'The plan says who gets cash, new debt or shares.'],
  ['Some creditors are paid in shares of the new company', 'eleven', 'The business goes on, so parts of it can be handed out.'],
  ['The stores stay open, and most customers never notice', 'eleven', 'The point is to keep the business running while its debts are changed.'],
  ['It can borrow new money to pay wages while the case goes on', 'eleven', 'Only a business that keeps running needs that. The new loan is paid first.'],
  ['It suits a good business with too much debt', 'eleven', 'The business is worth more alive than in pieces. Only the debts have to change.'],
  ['From the first day, creditors have to stop suing and collecting', 'both', 'The law stops them the moment the company files, in either chapter.'],
  ['The costs of the case are paid before the bondholders', 'both', 'Lawyers and advisers come ahead of creditors without a claim on any asset, in either chapter.'],
  ['Shareholders are last in line', 'both', 'Owners get something only after every creditor is paid.'],
  ['A lender with a claim on the building is paid from the building first', 'both', 'A claim on an asset holds in either chapter.'],
];

/** Who votes, how many of them there are, and how much they are owed, in millions of dollars. */
const VOTERS: { who: string; heads: readonly [number, number]; owed: readonly [number, number] }[] = [
  { who: 'The banks', heads: [6, 14], owed: [120, 300] }, { who: 'The bondholders', heads: [30, 90], owed: [150, 400] }, { who: 'The suppliers', heads: [60, 240], owed: [30, 90] },
  { who: 'The landlords', heads: [16, 50], owed: [24, 60] }, { who: 'The junior bondholders', heads: [12, 40], owed: [60, 150] }, { who: 'Customers who paid in advance', heads: [40, 160], owed: [15, 45] },
];
type Vote = { owed: number; voted: number; yes: number; heads: number; ayes: number };
/** A group accepts when those who say yes hold at least two-thirds of the money that votes and are more than half of the voters. */
const enoughMoney = (v: Vote): boolean => v.yes * 3 >= v.voted * 2, enoughVoters = (v: Vote): boolean => v.ayes * 2 > v.heads;
/** Six ways a vote can go. In half of them the group accepts. */
const VOTES: Record<string, (v: Vote) => boolean> = {
  clear: (v) => v.yes >= 0.72 * v.voted && v.yes <= 0.95 * v.voted && v.ayes >= 0.56 * v.heads && v.ayes < v.heads,
  exactly: (v) => v.yes * 3 === v.voted * 2 && v.ayes >= 0.53 * v.heads && v.ayes <= 0.8 * v.heads,
  absent: (v) => v.yes >= 0.7 * v.voted && v.yes <= 0.95 * v.voted && v.yes < 0.6 * v.owed && v.ayes >= 0.55 * v.heads && v.ayes <= 0.9 * v.heads,
  money: (v) => v.yes >= 0.5 * v.voted && v.yes <= 0.64 * v.voted && v.ayes >= 0.7 * v.heads && v.ayes < v.heads,
  heads: (v) => v.yes >= 0.75 * v.voted && v.yes <= 0.95 * v.voted && v.ayes >= 0.3 * v.heads && v.ayes <= 0.47 * v.heads,
  half: (v) => v.yes >= 0.7 * v.voted && v.yes <= 0.9 * v.voted && v.ayes * 2 === v.heads,
};
function ballot(rng: Rng, who: (typeof VOTERS)[number], how: string) {
  const v = draw(rng, (r) => { const owed = r.int(who.owed[0], who.owed[1]), voted = how === 'absent' ? Math.round(owed * r.step(0.4, 0.7, 0.05)) : Math.round(owed * r.step(0.8, 1, 0.05)), heads = r.int(who.heads[0], who.heads[1]); return { owed, voted, yes: r.int(Math.floor(voted / 2), voted), heads, ayes: r.int(Math.floor(heads * 0.3), heads) }; }, (v) => v.voted < v.owed && VOTES[how](v));
  const money = v.yes * 3 === v.voted * 2 ? 'exactly two-thirds' : pct(v.yes / v.voted, 0), enough = enoughMoney(v), most = enoughVoters(v);
  return {
    text: `${who.who} are owed ${usd(v.owed)}. ${usd(v.voted)} of that votes, and ${usd(v.yes)} says yes. In all, ${v.ayes} of ${v.heads} voters say yes`, bin: enough && most ? 'yes' : 'no',
    why: `${money.charAt(0).toUpperCase()}${money.slice(1)} of the money that voted says yes${enough ? '' : ', which is less than two-thirds'}. ${v.ayes} of ${v.heads} voters is ${most ? 'more than half' : v.ayes * 2 === v.heads ? 'exactly half, and it has to be more than half' : 'less than half'}.${how === 'absent' ? ` The ${usd(v.owed - v.voted)} that stayed away does not count.` : ''}`,
  };
}

/** The four groups that could end up with a company, first in line first. */
const GROUPS = ['The lenders behind the loan', 'The bondholders', 'The junior bondholders', 'The family that owns the shares today'];

export const drills: Drill[] = [
  drill('mkts.rx/line', 'Down the line', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const loan = rng.step(100, 300, 20), bonds = rng.pick([100, 200, 300, 400]), parts = rng.some([0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.75, 0.8, 0.9], 4);
      const values = rng.shuffle([...parts.map((p) => loan + p * bonds), loan - rng.step(20, 60, 10), loan + bonds + rng.step(20, 100, 20)]), claims: Claim[] = [{ id: 'loan', kind: 'secured', owed: loan }, { id: 'bonds', kind: 'senior', owed: bonds }];
      const items = values.map((v) => ({ v, part: roundTo(paid(claims, v).of('bonds') / bonds, 6) }));
      return {
        kind: 'rapid', prompt: `${name} is bankrupt. It owes ${usd(loan)} on a loan with a claim on everything it has, and ${usd(bonds)} on bonds that come after it. How many cents on the dollar do the bondholders get at each of these values? Leave out the costs of the case.`,
        items: items.map(({ v, part }) => ({ ask: `The company is worth ${usd(v)}`, answer: roundTo(part * 100, 4), unit: 'num' as const })),
        hints: ['Pay the loan first. Is anything left?', `Take ${usd(loan)} off, and compare what is left with the ${usd(bonds)} that the bonds are owed.`],
        solution: solution(`Take off the ${usd(loan)}, and divide what is left by ${usd(bonds)}.`, items.map(({ v, part }) => (v <= loan ? step(`**${usd(v)}.** The loan takes everything, so the bonds get 0 cents.`) : v >= loan + bonds ? step(`**${usd(v)}.** There is enough for both, so the bonds get 100 cents and not more.`) : step(`**${usd(v)}.** ${usd(v - loan)} is left for the bonds.`, `(${usd(v)} - ${usd(loan)}) // ${usd(bonds)} = ${pct(part)}`))),
          'What is left after the loan, over what the bonds are owed. Never below 0, never above 100.', `The bonds get nothing until the company is worth more than ${usd(loan)}, and they are paid in full at ${usd(loan + bonds)}. In between, every ${usd(bonds / 10)} of value is another ten cents. That is why a small change in the value matters so much to them.`),
        seconds: 60,
      };
    }
    if (level === 2) {
      const at = rng.pick([1, 1, 1, 2]), v = draw(rng, (r) => ({ value: r.step(150, 600, 10), costs: r.step(10, 40, 5), loan: r.step(80, 300, 10), bonds: r.step(50, 300, 10), junior: r.step(40, 150, 10) }), (v) => { const left = v.value - v.costs - v.loan, part = at === 1 ? left / v.bonds : (left - v.bonds) / v.junior; return part >= 0.1 && part <= 0.92 && whole(part * 100) && v.costs <= 0.08 * v.value && v.costs >= 0.03 * v.value; });
      const w = paid([{ id: 'costs', kind: 'admin', owed: v.costs }, { id: 'loan', kind: 'secured', owed: v.loan }, { id: 'bonds', kind: 'senior', owed: v.bonds }, { id: 'junior', kind: 'subordinated', owed: v.junior }], v.value), left = v.value - v.costs - v.loan, bonds = w.of('bonds'), junior = w.of('junior'), owed = v.loan + v.bonds + v.junior;
      const row = (label: string, is: number, gets: number, before: number) => ({ label: `${label}, owed ${usd(is)}`, cells: [
        ask(gets, 'usdm', { decimals: 0, traps: [trap(Math.max(0, Math.min(is, before + v.costs)), `The costs of ${usd(v.costs)} come off first.`), trap(((v.value - v.costs) * is) / owed, 'You shared it out in proportion. They are paid one after the other.'), spare(is, 'There is not enough left for that.')] }),
        ask((gets / is) * 100, 'num', { decimals: 0, traps: [trap(Math.max(0, Math.min(1, (before + v.costs) / is)) * 100, `The costs of ${usd(v.costs)} come off first.`), trap(100 - (gets / is) * 100, 'Those are the cents they lose.'), trap(((v.value - v.costs) / owed) * 100, 'You shared it out in proportion. They are paid one after the other.')] }),
      ] });
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} is bankrupt, and a buyer pays ${usd(v.value)} for all of it. The case has cost ${usd(v.costs)}, which is paid first. The loan has a claim on everything the company owns. The bonds come after it, and the junior bonds after them. What does each group get, in dollars and in cents on the dollar?`,
        head: ['$ in millions', 'Gets', 'Cents on the dollar'], rows: [row('Loan', v.loan, w.of('loan'), v.value - v.costs), row('Bonds', v.bonds, bonds, left), row('Junior bonds', v.junior, junior, left - v.bonds)],
        hints: ['Go down the line one at a time, costs first.', `After the costs and the loan, ${usd(left)} is left.`],
        solution: solution(at === 1 ? `The loan is paid in full, the bonds get ${cents(bonds / v.bonds)} on the dollar, and the junior bonds get nothing.` : `The loan and the bonds are paid in full, and the junior bonds get ${cents(junior / v.junior)} on the dollar.`, [
          step('Take off the costs and the loan.', `${usd(v.value)} - ${usd(v.costs)} - ${usd(v.loan)} = ${usd(left)}`),
          ...(at === 1 ? [step(`The bonds are owed ${usd(v.bonds)}, so they get everything that is left.`, `${usd(bonds)} // ${usd(v.bonds)} = ${pct(bonds / v.bonds)}`), step('Nothing is left for the junior bonds or for the owners.')] : [step('The bonds are paid in full.', `${usd(left)} - ${usd(v.bonds)} = ${usd(junior)}`), step(`The junior bonds are owed ${usd(v.junior)} and get what is left.`, `${usd(junior)} // ${usd(v.junior)} = ${pct(junior / v.junior)}`), step('Nothing is left for the owners.')]),
        ], LINE, `${usd(v.value)} comes in. ${usd(v.costs)} goes to the lawyers and advisers, and ${usd(v.loan)} to the loan. That leaves ${usd(left)}. ${at === 1 ? `The bonds are owed ${usd(v.bonds)}, so they get ${cents(bonds / v.bonds)} on the dollar, and everybody behind them gets nothing.` : `The bonds take ${usd(v.bonds)} of it, and the junior bonds get the last ${usd(junior)}, or ${cents(junior / v.junior)} on the dollar.`} The money runs out at the ${at === 1 ? '' : 'junior '}bonds, so a dollar more or less of costs is theirs.`),
        seconds: 100,
      };
    }
    const firm = maker(rng), v = draw(rng, (r) => ({ land: r.step(40, 160, 10), loan: r.step(80, 260, 10), rest: r.step(100, 400, 10), value: r.step(120, 420, 10), costs: r.step(10, 20, 5) }), (v) => { const pool = v.value - v.costs - v.land, owed = v.loan - v.land + v.rest, part = pool / owed; return v.land >= 0.35 * v.loan && v.land <= 0.8 * v.loan && part >= 0.15 && part <= 0.75 && whole(part * 100, part * (v.loan - v.land)); });
    const w = paid([{ id: 'costs', kind: 'admin', owed: v.costs }, { id: 'loan', kind: 'secured', owed: v.loan, collateral: v.land }, { id: 'rest', kind: 'unsecured', owed: v.rest }], v.value), short = v.loan - v.land, pool = v.value - v.costs - v.land, all = short + v.rest, part = w.of('rest') / v.rest, lender = w.of('loan');
    return {
      kind: 'number', prompt: `${firm} is bankrupt and is sold for ${usd(v.value)}. ${usd(v.land)} of that is for its land, and ${usd(v.value - v.land)} for everything else. It owes ${usd(v.loan)} on a loan with a claim on the land and on nothing else. It also owes ${usd(v.rest)} to suppliers and bondholders, who have no claim on any asset. The case has cost ${usd(v.costs)}, paid out of everything else. Who gets what?`,
      fields: [
        blank('pool', 'Left to share, after the land and the costs', pool, 'usdm', { decimals: 0, traps: [trap(pool + v.costs, 'Take off the costs as well.'), trap(v.value - v.costs, `The ${usd(v.land)} for the land goes to the lender.`), trap(v.value - v.costs - v.loan, 'The lender has a claim on the land only, so only that comes off for it.')] }),
        blank('owed', 'Owed to everyone who shares it', all, 'usdm', { decimals: 0, traps: [trap(v.rest, `The land does not cover the loan. The lender is still owed ${usd(short)}, and stands with the others for that.`), trap(v.rest + v.loan, `The land has already paid ${usd(v.land)} of the loan.`)] }),
        blank('cents', 'Cents on the dollar for the suppliers', part * 100, 'num', { decimals: 0, traps: [trap((pool / v.rest) * 100, `The lender shares in it too, for the ${usd(short)} that the land did not cover.`), trap(((v.value - v.costs - v.loan) / v.rest) * 100, 'The loan has no claim on anything besides the land.'), trap(part, 'That is in dollars. In cents it is a hundred times as much.')] }),
        blank('loan', 'The lender gets in all', lender, 'usdm', { decimals: 0, traps: [trap(v.loan, 'Its claim is on the land only, and the land does not cover it.'), trap(v.land, `It also gets a share of the rest, for the ${usd(short)} it is still owed.`), trap(part * v.loan, 'It gets all of the money for the land first.')] }),
      ],
      hints: ['The lender has two claims: one on the land, and one for whatever the land did not cover.', `The land pays ${usd(v.land)} of ${usd(v.loan)}. For the other ${usd(short)} the lender stands in line with the suppliers.`],
      solution: solution(`The suppliers and bondholders get ${cents(part)} on the dollar. The lender gets ${usd(lender)}, or ${cents(lender / v.loan)}.`, [
        step('The money for the land goes to the lender, and the costs come out of everything else.', `${usd(v.value)} - ${usd(v.land)} - ${usd(v.costs)} = ${usd(pool)}`), step('The land does not cover the loan, so the rest of the loan shares with everybody else.', `${usd(short)} + ${usd(v.rest)} = ${usd(all)}`),
        step('Everyone in that group gets the same part.', `${usd(pool)} // ${usd(all)} = ${pct(part)}`), step('The lender gets the land and its share.', `${usd(v.land)} + ${pct(part)} * ${usd(short)} = ${usd(lender)}`),
      ], 'A loan is ahead of the others only up to what its asset brings. For the rest it stands in line with them.', `The lender gets the ${usd(v.land)} for the land. It is still owed ${usd(short)}, and for that it is a creditor like any other. ${usd(pool)} is left for ${usd(all)} of claims, so each of them gets ${cents(part)} on the dollar. The first thing I ask about a secured loan is what it is secured by.`),
      seconds: 170,
    };
  }),

  drill('mkts.rx/owner', 'Who ends up owning it?', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const at = rng.pick([0, 1, 1, 1, 2, 2, 3]), v = draw(rng, (r) => ({ value: r.step(100, 600, 10), loan: r.step(100, 300, 10), bonds: r.step(80, 300, 10), junior: r.step(40, 150, 10) }), (v) => { const marks = [0, v.loan, v.loan + v.bonds, v.loan + v.bonds + v.junior, 1e9]; return v.value >= marks[at] + 20 && v.value <= marks[at + 1] - 20 && (at !== 0 || v.value >= 0.6 * v.loan) && (at !== 3 || v.value <= 1.25 * marks[3]); });
      const w = paid([{ id: 'loan', kind: 'secured', owed: v.loan }, { id: 'bonds', kind: 'senior', owed: v.bonds }, { id: 'junior', kind: 'subordinated', owed: v.junior }], v.value), owed = [v.loan, v.bonds, v.junior], got = [w.of('loan'), w.of('bonds'), w.of('junior'), w.rest], total = v.loan + v.bonds + v.junior;
      const before = [v.value, v.value - v.loan, v.value - v.loan - v.bonds, v.value - total], they = ['the loan', 'the bonds', 'the junior bonds'];
      const why = (i: number): string => (i === at
        ? i === 3 ? `Everybody ahead of the family can be paid in full, and ${usd(w.rest)} is left. The company needs time, and it is still worth more than it owes.` : i === 0 ? `They are owed ${usd(v.loan)}, and the whole company is worth ${usd(v.value)}. Nothing is left for anybody else.` : `${list(they.slice(0, i)).replace(/^t/, 'T')} ${i > 1 ? 'take' : 'takes'} ${usd(v.value - before[i])}. The ${usd(before[i])} that is left does not cover the ${usd(owed[i])} they are owed, so all of it is theirs.`
        : i < at ? `They are paid in full, ${usd(owed[i])}. After that the rest of the company is not theirs.` : i === 3 ? `The company is worth ${usd(v.value)} and owes ${usd(total)}. The family is last in line, so nothing is left for it.` : `They wait until ${list(they.slice(0, i))} ${i > 1 ? 'are' : 'is'} paid in full, and nothing is left by then.`);
      return {
        kind: 'choice', prompt: `${name} has filed for bankruptcy. As a running business it is worth ${usd(v.value)}, and nobody will pay that in cash. It owes ${usd(v.loan)} on a loan with a claim on everything, ${usd(v.bonds)} on bonds that come next, and ${usd(v.junior)} on junior bonds after that. One family holds all the shares. Who will own the company when the case is over? Leave out the costs.`,
        options: options(GROUPS[at], why(at), GROUPS.map((g, i) => [g, why(i)] as [string, string]).filter((_, i) => i !== at)),
        hints: ['Go down the line and look for the group where the money runs out.', `The loan is owed ${usd(v.loan)}, and the company is worth ${usd(v.value)}. ${at === 0 ? 'Is that enough?' : `That leaves ${usd(v.value - v.loan)}.`}`],
        solution: solution(`${GROUPS[at]}.`, [
          ...(at === 0 ? [step('The loan comes first, and the company is worth less than the loan.', `${usd(v.value)} - ${usd(v.loan)} = -${usd(v.loan - v.value)}`)] : [step('The loan comes first and is paid in full.', `${usd(v.value)} - ${usd(v.loan)} = ${usd(before[1])}`)]),
          ...(at === 1 ? [step(`The bonds are next. They are owed ${usd(v.bonds)}, and only ${usd(before[1])} is left. The money runs out here.`)] : at > 1 ? [step('The bonds are next, and they are paid in full too.', `${usd(before[1])} - ${usd(v.bonds)} = ${usd(before[2])}`)] : []),
          ...(at === 2 ? [step(`The junior bonds are owed ${usd(v.junior)}, and only ${usd(before[2])} is left. The money runs out here.`)] : at === 3 ? [step('Even the junior bonds are paid in full.', `${usd(before[2])} - ${usd(v.junior)} = ${usd(w.rest)}`), step('What is left belongs to the family. The lenders may want more time or a higher rate, but the shares stay where they are.')] : []),
          ...(at < 3 ? [step(`${at === 0 ? '' : at === 1 ? 'A new loan can replace the old one. ' : 'New debt can replace the loan and the bonds. '}Nobody buys the company, so there is no cash for ${['the lenders', 'the bondholders', 'the junior bondholders'][at]}. They are paid in shares, and that makes them the owners.`)] : []),
        ], 'The group where the money runs out is paid in shares. It is called the fulcrum security.', at === 3
          ? `It is worth ${usd(v.value)} and owes ${usd(total)}, so everybody can be paid in full and the family keeps it. It ran out of cash, and that is different from being worth less than it owes. New loans can replace the old ones.`
          : `I go down the line. ${at === 0 ? `The loan alone is ${usd(v.loan)}, and the company is worth ${usd(v.value)}, so the lenders get all of it.` : `${at === 1 ? 'The loan is' : 'The loan and the bonds are'} paid in full, and then ${usd(got[at])} is left for ${usd(owed[at])} of ${at === 1 ? 'bonds' : 'junior bonds'}.`} That is where the money runs out, so that group gets the shares. With another value it could be another group, and that is what they will fight about.`),
        seconds: 50,
      };
    }
    if (level === 2) {
      const v = draw(rng, (r) => ({ value: r.step(150, 600, 10), loan: r.step(100, 400, 10), bonds: r.step(100, 400, 10), debt: r.step(60, 300, 10) }), (v) => { const equity = v.value - v.debt; return v.debt < v.loan && v.debt >= 0.4 * v.loan && v.value > v.loan && v.value - v.loan >= 0.25 * v.bonds && v.value - v.loan <= 0.85 * v.bonds && whole(((v.loan - v.debt) / equity) * 100) && (v.loan - v.debt) / equity >= 0.1 && (v.loan - v.debt) / equity <= 0.6 && Math.abs((v.loan - v.debt) / equity - 0.5) > 0.01; });
      const p = planOf({ value: v.value, newDebt: v.debt, claims: [{ id: 'loan', kind: 'secured', owed: v.loan }, { id: 'bonds', kind: 'senior', owed: v.bonds }] }), row = (id: string) => p.rows.find((r) => r.id === id)!, loan = row('loan'), bonds = row('bonds');
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} is worth ${usd(v.value)}. Under the plan it leaves bankruptcy with ${usd(v.debt)} of new debt, and all of that goes to the old lenders. Everything else is paid in shares. The lenders are owed ${usd(v.loan)} and come first. The bondholders are owed ${usd(v.bonds)}, and the old owners get nothing. What does each group get?`,
        head: ['$ in millions', 'Lenders', 'Bondholders'],
        rows: [
          { label: 'New debt', cells: [ask(loan.debt, 'usdm', { decimals: 0 }), ask(bonds.debt, 'usdm', { decimals: 0 })] },
          { label: 'Shares worth', cells: [ask(loan.stock, 'usdm', { decimals: 0, traps: [trap(0, `The new debt does not cover what they are owed. They come first, so the other ${usd(v.loan - v.debt)} is theirs too.`), trap(v.loan, `They already have ${usd(v.debt)} of new debt.`)] }), ask(bonds.stock, 'usdm', { decimals: 0, traps: [trap(p.equity, `Those are all of the shares. The lenders are still owed ${usd(v.loan - v.debt)}.`), spare(v.bonds, 'There is not enough left for that.')] })] },
          { label: 'Part of the company', cells: [ask(loan.share, 'pct', { decimals: 0, traps: [trap(v.loan / (v.loan + v.bonds), 'That is their part of what is owed. What counts is their part of the shares.'), trap(bonds.share, 'That is what the bondholders own.')] }), ask(bonds.share, 'pct', { decimals: 0, traps: [trap(v.bonds / (v.loan + v.bonds), 'That is their part of what is owed. What counts is their part of the shares.'), trap(bonds.stock / v.value, 'Divide by what the shares are worth. The debt comes off the value first.')] })] },
        ],
        hints: ['Settle first what each group is due out of the whole value. Then see how it is paid.', `The shares are worth ${usd(v.value)} less ${usd(v.debt)}. The lenders are due ${usd(v.loan)} in all, and ${usd(v.debt)} of that is new debt.`],
        solution: solution(`The lenders own ${pct(loan.share)} and the bondholders ${pct(bonds.share)}.`, [
          step('All of the shares together.', `${usd(v.value)} - ${usd(v.debt)} = ${usd(p.equity)}`), step('The lenders come first, so they get shares for what the new debt does not cover.', `${usd(v.loan)} - ${usd(v.debt)} = ${usd(loan.stock)}`),
          step('The bondholders get the other shares.', `${usd(p.equity)} - ${usd(loan.stock)} = ${usd(bonds.stock)}`), step('As parts of the company.', `${usd(loan.stock)} // ${usd(p.equity)} = ${pct(loan.share)}`),
        ], 'First what each group is due, then how it is paid: cash, new debt, and shares for the rest.', `The shares are worth ${usd(p.equity)} after the new debt. The lenders are still owed ${usd(loan.stock)} once they have that debt, so they get ${pct(loan.share)} of the shares. The bondholders get ${pct(bonds.share)}, worth ${usd(bonds.stock)}, or ${cents(bonds.stock / v.bonds)} on the dollar.${bonds.share > 0.5 ? ' They have the majority, so they pick the board.' : ' The lenders have the majority, so they pick the board.'} With more debt on the company, the lenders would own less of it.`),
        seconds: 120,
      };
    }
    const v = draw(rng, (r) => ({ loan: r.step(100, 300, 10), bonds: r.step(100, 400, 10), price: r.step(0.2, 0.5, 0.05), value: r.step(150, 600, 10), later: r.step(250, 900, 10), debt: r.step(60, 280, 10) }), (v) => { const cost = v.bonds * v.price, gets = v.value - v.loan, times = (v.later - v.debt) / cost; return whole(cost, times * 10) && gets >= 1.15 * cost && gets <= 0.85 * v.bonds && v.later >= 1.15 * v.value && v.later <= 1.7 * v.value && v.debt <= 0.95 * v.loan && v.debt >= 0.5 * v.loan && times >= 1.8 && times <= 6; });
    const cost = roundTo(v.bonds * v.price, 6), p = planOf({ value: v.value, newDebt: v.loan, claims: [{ id: 'loan', kind: 'secured', owed: v.loan }, { id: 'bonds', kind: 'senior', owed: v.bonds }] }), gets = p.rows.find((r) => r.id === 'bonds')!.stock, times = (v.later - v.debt) / cost, even = v.loan + cost;
    return {
      kind: 'number', prompt: `A fund buys all ${usd(v.bonds)} of the bonds of ${name} at ${cents(v.price)} on the dollar. Ahead of them is a loan of ${usd(v.loan)}. In the plan a new loan of the same size replaces the old one, and the bondholders get all of the shares. The company is worth ${usd(v.value)} that day. Three years later it is sold for ${usd(v.later)} and owes ${usd(v.debt)}. How does the fund do? You may need a calculator.`,
      fields: [
        blank('cost', 'The fund pays', cost, 'usdm', { decimals: 1, traps: [trap(v.bonds, `It pays ${cents(v.price)} for each dollar.`)] }), blank('gets', 'Its shares are worth, on the first day', gets, 'usdm', { decimals: 0, traps: [trap(v.value, 'Take off the new loan.'), trap(v.bonds, 'That is what the bonds were owed. The shares are worth what is left after the loan.')] }),
        blank('times', 'Times its money, after three years', times, 'x', { decimals: 1, traps: [trap(v.later / cost, 'Take off what the company still owes.'), trap((v.later - v.debt) / v.bonds, `The fund paid ${usd(cost)} for the bonds.`), trap((v.later - v.debt) / gets, 'That is the gain since the first day. Compare with what the fund paid.')] }),
        blank('even', 'Value on the first day at which it would have gained nothing', even, 'usdm', { decimals: 1, traps: [trap(v.loan, 'Then the shares would be worth nothing.'), trap(v.loan + v.bonds, 'That is where the bonds are paid in full. The fund paid less than that.'), trap(cost, 'The loan is paid first.')] }),
      ],
      hints: ['What does the fund pay, and what is left for it after the loan?', `It pays ${usd(cost)}. On the first day ${usd(v.value)} less the loan of ${usd(v.loan)} is left.`],
      solution: solution(`It pays ${usd(cost)}, has shares worth ${usd(gets)} on the first day, and makes ${mx(times)} its money in three years.`, [
        step('What it pays.', `${usd(v.bonds)} * ${pct(v.price)} = ${usd(cost)}`), step('What it holds on the first day.', `${usd(v.value)} - ${usd(v.loan)} = ${usd(gets)}`), step('What it holds after three years, over what it paid.', `(${usd(v.later)} - ${usd(v.debt)}) // ${usd(cost)} = ${mx(times)}`), step('Where it would have gained nothing: the loan, and what it paid.', `${usd(v.loan)} + ${usd(cost)} = ${usd(even)}`),
      ], 'Buy the debt where the money runs out, for less than what is left for it, and you own the company.', `The fund pays ${usd(cost)} for bonds of ${usd(v.bonds)}. They turn into shares worth ${usd(gets)}, and after three years into ${usd(v.later - v.debt)}, so it makes ${mx(times)} its money. It only works if the value is right. At ${usd(even)} the fund gains nothing, and at ${usd(v.loan)} the loan takes everything and it loses all of it.`),
      seconds: 170,
    };
  }),

  drill('mkts.rx/way-out', 'What should it do?', [1, 2], (rng, level) => {
    const name = companyName(rng), picks = rng.some(WAYS, level === 1 ? 5 : 7), used = picks.slice(0, level === 1 ? 4 : 5), left = picks.slice(used.length), lower = (s: string) => (/^(A|An|New|Selling) /.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
    return {
      kind: 'match', prompt: level === 1 ? `The team that advises ${name} has four clients in trouble. Which way out fits each of them?` : `You read notes about five clients of the team that also advises ${name}. None of them says what the client should do. Which way out fits each one?`,
      pairs: used.map((w) => ({ left: level === 1 ? w.easy : w.hard, right: w.name })), extra: left.map((w) => w.name),
      hints: ['Is the business fine or in trouble? Do the creditors agree? Start with the mildest thing that would do.', `One of them does not fit anybody: ${lower(left[left.length - 1].name)}.`],
      solution: solution('Take the mildest way that still solves the problem.', used.map((w) => step(`**${w.name}.** ${level === 1 ? w.easy : w.hard}. ${w.why}`)), 'A good business with a small problem needs a signature. One with too much debt needs a deal. If a few people refuse, it needs a court.',
        'I start with what is wrong. If the business is fine and only a date or a test is the problem, the lenders can fix it. If there is too much debt, somebody has to take less, and the question is whether they agree. If nearly all of them do, a short case binds the rest. If nobody agrees, it is Chapter 11. If the business has no future, it is Chapter 7.'),
      seconds: level === 1 ? 60 : 85,
    };
  }),

  drill('mkts.rx/seven-eleven', 'Chapter 7 or Chapter 11?', [1, 2], (rng, level) => {
    if (level === 1) {
      const name = companyName(rng), cards = deal(rng, CHAPTERS, { seven: 2, eleven: 3, both: 2 });
      return {
        kind: 'sort', prompt: `${name} is about to file for bankruptcy, and its staff ask what that means. Which of these is true in Chapter 7, which in Chapter 11, and which in both?`,
        bins: [{ id: 'seven', label: 'Chapter 7' }, { id: 'eleven', label: 'Chapter 11' }, { id: 'both', label: 'Both' }], cards,
        hints: ['In one the business stops, and in the other it keeps running.', 'Two of them are true in both. Look for the ones about who is paid first and who may collect.'],
        solution: solution('Chapter 7 closes the business and sells what it owns. Chapter 11 keeps it running and changes its debts.', cardSteps(cards), 'Seven sells, eleven runs. The line is the same in both.', 'In Chapter 7 a trustee closes the business, sells what it owns and pays the creditors in order. In Chapter 11 the business keeps running, usually with the same managers, while creditors vote on a plan. In both, nobody may collect once the case has started, and the line is the same.'),
        seconds: 60,
      };
    }
    const name = maker(rng), v = draw(rng, (r) => ({ stock: r.step(40, 160, 10), machines: r.step(60, 240, 10), bills: r.step(20, 100, 10), a: r.pick([0.3, 0.4, 0.5]), b: r.pick([0.2, 0.3, 0.4]), c: r.pick([0.7, 0.8, 0.9]), running: r.step(150, 500, 10), extra: r.step(10, 30, 5), loan: r.step(80, 300, 10), bonds: r.step(80, 300, 10) }),
      (v) => { const net = (v.stock * v.a + v.machines * v.b + v.bills * v.c) * 0.9, run = v.running - v.extra; return whole(net, v.stock * v.a, v.machines * v.b, v.bills * v.c) && net >= 0.45 * v.loan && net <= 1.25 * v.loan && Math.abs(net - v.loan) >= 10 && run >= 1.35 * net && run > v.loan + 20 && run < v.loan + v.bonds - 15; });
    const t = sevenOrEleven({ claims: [{ id: 'loan', kind: 'secured', owed: v.loan }, { id: 'bonds', kind: 'senior', owed: v.bonds }], pieces: [{ name: 'Inventory', book: v.stock, brings: v.a }, { name: 'Machines', book: v.machines, brings: v.b }, { name: 'Unpaid customer bills', book: v.bills, brings: v.c }], costs: 0.1, running: v.running, caseCosts: v.extra });
    const net = roundTo(t.pieces.value, 6), run = t.running.value, at = (id: string) => t.rows.find((r) => r.id === id)!, loan = at('loan'), bonds = at('bonds');
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} can close and sell what it owns, or keep running. Selling brings only a part of what the books say, and 10% of that goes to the trustee and the people who run the sale. As a running business it is worth ${usd(v.running)}, and the longer case costs ${usd(v.extra)}. It owes ${usd(v.loan)} on a loan with a claim on everything, and ${usd(v.bonds)} on bonds. What does each group get?`,
      show: [{ type: 'table', decimals: 0, head: ['$ in millions', 'On the books', 'A sale brings'], rows: [['Inventory', v.stock, pct(v.a)], ['Machines', v.machines, pct(v.b)], ['Unpaid customer bills', v.bills, pct(v.c)]] }],
      head: ['$ in millions', 'Chapter 7', 'Chapter 11'],
      rows: [
        { label: 'Left for creditors', cells: [ask(net, 'usdm', { decimals: 0, traps: [trap(t.gross, 'Take off the 10% that selling costs.'), trap((v.stock + v.machines + v.bills) * 0.9, 'A sale brings only a part of what the books say.')] }), ask(run, 'usdm', { decimals: 0, traps: [trap(v.running, `The case costs ${usd(v.extra)}.`)] })] },
        { label: 'The loan gets', cells: [ask(loan.pieces, 'usdm', { decimals: 0, traps: [trap(v.loan, 'The pieces do not bring that much.'), trap((net * v.loan) / (v.loan + v.bonds), 'You shared it out in proportion. The loan is paid first.')] }), ask(loan.running, 'usdm', { decimals: 0, traps: [trap(run, 'It gets no more than it is owed.'), trap((run * v.loan) / (v.loan + v.bonds), 'You shared it out in proportion. The loan is paid first.')] })] },
        { label: 'The bonds get', cells: [ask(bonds.pieces, 'usdm', { decimals: 0, traps: [trap((net * v.bonds) / (v.loan + v.bonds), 'You shared it out in proportion. The loan is paid first.')] }), ask(bonds.running, 'usdm', { decimals: 0, traps: [spare(v.bonds, 'There is not enough left for that.'), trap(run, 'The loan is paid first.'), trap(v.running - v.loan, `The case costs ${usd(v.extra)}.`)] })] },
      ],
      hints: ['Work out what there is to share in each case. Then go down the line twice.', `The pieces bring ${usd(t.gross)} before the 10%.`],
      solution: solution(`Kept running, it is worth ${usd(run - net)} more to its creditors.`, [
        step('What the pieces bring.', `${usd(v.stock)} * ${pct(v.a)} + ${usd(v.machines)} * ${pct(v.b)} + ${usd(v.bills)} * ${pct(v.c)} = ${usd(t.gross)}`), step('After the costs of selling.', `${usd(t.gross)} * (1 - 10%) = ${usd(net)}`),
        step(bonds.pieces > 0 ? 'In Chapter 7 the loan is paid in full, and the bonds get what is left.' : 'In Chapter 7 the loan takes all of it, and the bonds get nothing.', bonds.pieces > 0 ? `${usd(net)} - ${usd(v.loan)} = ${usd(bonds.pieces)}` : undefined),
        step('In Chapter 11 the case costs more, but there is more to share.', `${usd(v.running)} - ${usd(v.extra)} = ${usd(run)}`), step('The loan is paid in full, and the bonds get what is left.', `${usd(run)} - ${usd(v.loan)} = ${usd(bonds.running)}`),
      ], 'In a plan, everybody who votes no has to get at least what Chapter 7 would have brought them.', `In pieces it brings ${usd(net)} after costs. ${bonds.pieces > 0 ? `The loan is covered and the bonds get ${usd(bonds.pieces)}` : `All of that goes to the loan, and it is still short by ${usd(v.loan - loan.pieces)}`}. Kept running there is ${usd(run)}, so the loan is paid in full and the bonds get ${usd(bonds.running)}, or ${cents(bonds.running / v.bonds)} on the dollar. ${loan.pieces < v.loan ? 'So both groups want it to stay open.' : 'The loan is paid either way, so it is the bondholders who want it to stay open.'}`),
      seconds: 170,
    };
  }),

  drill('mkts.rx/exchange', 'Take the offer?', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const v = draw(rng, (r) => ({ offer: r.step(60, 90, 5), trades: r.pick([0.8, 0.85, 0.9, 0.95]), court: r.step(0.35, 0.7, 0.05), holds: r.step(10, 60, 10), all: r.step(200, 500, 50) }), (v) => { const worth = v.offer * v.trades, gap = worth - v.court * 100; return whole(worth * 2, (v.holds * worth) / 10, (v.all * (100 - v.offer)) / 100) && Math.abs(gap) >= 4 && gap <= 25 && gap >= -12; });
      const worth = roundTo(v.offer * v.trades, 6), gap = roundTo(worth - v.court * 100, 6), yes = gap > 0, mine = roundTo((v.holds * worth) / 100, 6), court = roundTo(v.holds * v.court, 6), cut = roundTo((v.all * (100 - v.offer)) / 100, 6);
      return {
        kind: 'number', prompt: `${name} cannot repay ${usd(v.all)} of bonds that are due next year. For each $100 it offers $${v.offer} of new bonds, due in five years, with a claim on its assets. The new bonds should trade at ${pct(v.trades)} of what they promise. Your client holds ${usd(v.holds)} of the old ones. If the company goes to court instead, you expect ${cents(v.court)} on the dollar. What is the offer worth, is it better than court, and what does it do for the company if everyone accepts?`,
        fields: [
          blank('worth', 'The offer is worth, for each $100', worth, 'usd', { decimals: 2, traps: [trap(v.offer, `The new bonds trade at ${pct(v.trades)} of what they promise.`), trap(v.trades * 100, `The client gets only $${v.offer} of new bonds for each $100.`)] }),
          blank('gap', 'Better than court, for each $100 (minus if worse)', gap, 'usd', { decimals: 2, traps: [trap(v.offer - v.court * 100, `The new bonds trade at ${pct(v.trades)} of what they promise.`), trap(-gap, 'The size is right. Which of the two is worth more?')] }),
          blank('mine', 'Your client would have', mine, 'usdm', { decimals: 1, traps: [trap((v.holds * v.offer) / 100, `That is what the new bonds promise. They trade at ${pct(v.trades)} of it.`), trap(court, 'That is what court would bring.')] }),
          blank('cut', 'The company would owe less by', cut, 'usdm', { decimals: 0, traps: [trap((v.all * worth) / 100, 'That is what the new bonds are worth in the market. The company owes what they promise.'), trap((v.all * v.offer) / 100, 'That is what it would still owe.'), trap(v.all - (v.all * worth) / 100, 'The company owes what the new bonds promise, whatever they trade at.')] }),
        ],
        hints: ['There are two prices here: what the new bonds promise, and what they would sell for today.', `$${v.offer} of new bonds, sold at ${pct(v.trades)}. In court the same $100 brings $${plain(v.court * 100, 0)}.`],
        solution: solution(yes ? `Take it. The offer is worth ${ps2(worth)} for each $100, and court ${ps2(v.court * 100)}.` : `Say no and ask for more. The offer is worth ${ps2(worth)} for each $100, and court ${ps2(v.court * 100)}.`, [
          step('What the new bonds would sell for.', `$${v.offer} * ${pct(v.trades)} = ${ps2(worth)}`), step('Against court.', `${ps2(worth)} - ${ps2(v.court * 100)} = ${gap < 0 ? '-' : ''}${ps2(Math.abs(gap))}`), step('For your client.', `${usd(v.holds)} * ${pct(worth / 100)} = ${usd(mine)}`), step('For the company, only what the bonds promise counts.', `${usd(v.all)} * (100% - ${v.offer}%) = ${usd(cut)}`),
        ], 'Compare what the offer would sell for with what court would bring. The cut in debt is about the face value.', yes
          ? `For each $100 my client gets $${v.offer} of new bonds, and they would sell for about ${ps2(worth)}. In court I expect ${ps2(v.court * 100)}, and that comes later and is less certain. So I would take it. The company would owe ${usd(cut)} less.`
          : `For each $100 my client gets $${v.offer} of new bonds, and they would sell for only about ${ps2(worth)}. In court I expect ${ps2(v.court * 100)}. So I would not sign yet. Going to court takes time and costs money, so there is room for a better offer that is good for both sides.`),
        seconds: 150,
      };
    }
    const v = draw(rng, (r) => ({ all: r.step(200, 500, 20), offer: r.step(60, 85, 5), trades: r.pick([0.85, 0.9, 0.95]), yes: r.step(0.8, 0.95, 0.05), cash: r.step(4, 40, 2) }), (v) => { const old = v.all * (1 - v.yes), made = v.all * v.yes * (v.offer / 100); return whole(old, made, 100 * (v.cash / v.all) * 2) && v.cash / v.all >= 0.015 && v.cash < 0.8 * old && whole(v.offer * v.trades * 2); });
    const old = roundTo(v.all * (1 - v.yes), 6), made = roundTo((v.all * v.yes * v.offer) / 100, 6), worth = roundTo(v.offer * v.trades, 6), least = 1 - v.cash / v.all;
    return {
      kind: 'number', prompt: `${name} has ${usd(v.all)} of bonds due next year. It offers $${v.offer} of new bonds, due in six years, for each $100. Holders of ${pct(v.yes)} say yes. The others keep the old bonds and want their $100 in cash next year. The new bonds trade at ${pct(v.trades)} of what they promise, and next year the company will have ${usd(v.cash)} to spare. What does it owe after the offer, what does saying no bring if it is paid, and how many holders have to accept?`,
      fields: [
        blank('made', 'New bonds', made, 'usdm', { decimals: 1, traps: [trap((v.all * v.offer) / 100, `Only ${pct(v.yes)} of the holders accepted.`), trap(v.all * v.yes, `They get $${v.offer} for each $100.`)] }), blank('old', 'Old bonds, still due next year', old, 'usdm', { decimals: 1, traps: [trap(v.all * v.yes, 'Those have been swapped.'), trap((old * v.offer) / 100, 'They did not accept, so they are owed all of it.')] }),
        blank('gain', 'What a holder who said no gains, for each $100, if the company can pay', 100 - worth, 'usd', { decimals: 2, traps: [trap(100 - v.offer, `The ones who said yes hold bonds that trade at ${pct(v.trades)} of what they promise.`), trap(worth, 'That is what the ones who said yes have.')] }),
        blank('least', 'The least part of the bonds that has to accept', least, 'pct', { decimals: 1, within: { abs: 0.0011 }, traps: [trap(v.cash / v.all, 'That is the part that may say no.')] }),
      ],
      hints: ['Everyone who says no is owed the full amount in cash. How much of that can the company pay?', `It can pay ${usd(v.cash)} of old bonds. What part of ${usd(v.all)} is that?`],
      solution: solution(`At least ${pct(least)} have to accept. With ${pct(v.yes)} the company still cannot pay the others.`, [
        step('New bonds for those who accept.', `${usd(v.all)} * ${pct(v.yes)} * ${v.offer}% = ${usd(made)}`), step('What is still due next year.', `${usd(v.all)} * (1 - ${pct(v.yes)}) = ${usd(old)}`), step('Who said yes has this, for each $100.', `$${v.offer} * ${pct(v.trades)} = ${ps2(worth)}`), step('Who said no wants $100.', `$100 - ${ps2(worth)} = ${ps2(100 - worth)}`), step('The company can pay only this part of the bonds in cash. All the others have to accept.', `1 - ${usd(v.cash)} // ${usd(v.all)} = ${pct(least)}`),
      ], 'Each holder does best if everybody else accepts. So an offer counts only if nearly everyone does.', `The holders who say no hope to be paid in full, and that is worth ${ps2(100 - worth)} more for each $100 than the new bonds. If too many of them think so, the company cannot pay, and everybody ends up in court. With ${usd(v.cash)} of cash it needs ${pct(least)} to accept. So I would make the offer count only above that, and have a prepackaged bankruptcy ready, where a vote binds everyone.`),
      seconds: 170,
    };
  }),

  drill('mkts.rx/dip', 'Lend to a bankrupt company?', [2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 2) {
      const v = draw(rng, (r) => ({ running: r.step(150, 500, 10), pieces: r.step(60, 260, 10), fresh: r.step(20, 70, 5), loan: r.step(100, 350, 10), rest: r.step(80, 250, 10) }), (v) => { const left = v.running - v.fresh; return v.pieces <= 0.9 * v.loan && v.pieces >= 0.35 * v.loan && left > v.pieces + 20 && left < v.loan + 0.9 * v.rest && Math.abs(left - v.loan) >= 10 && left >= 0.85 * v.loan; });
      const claims: Claim[] = [{ id: 'loan', kind: 'secured', owed: v.loan }, { id: 'rest', kind: 'unsecured', owed: v.rest }], on = paid([{ id: 'fresh', kind: 'dip', owed: v.fresh }, ...claims], v.running), off = paid(claims, v.pieces), left = v.running - v.fresh, whole1 = on.of('loan') >= v.loan;
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${name} is bankrupt and cannot pay its staff on Friday. With a new loan of ${usd(v.fresh)} it keeps running and is worth ${usd(v.running)}. The new loan would be paid back first. Without it the company closes, and its assets bring ${usd(v.pieces)}. An old lender is owed ${usd(v.loan)} and has a claim on everything. Suppliers and others are owed ${usd(v.rest)}. Who gets what?`,
        head: ['$ in millions', 'With the new loan', 'Without it'],
        rows: [
          { label: 'New lender', cells: [ask(on.of('fresh'), 'usdm', { decimals: 0 }), ask(0, 'usdm', { decimals: 0, traps: [trap(v.fresh, 'Without the loan there is no new lender.')] })] },
          { label: 'Old lender', cells: [ask(on.of('loan'), 'usdm', { decimals: 0, traps: [trap(Math.min(v.loan, v.running), `The new loan of ${usd(v.fresh)} is paid first.`), trap(left, 'It gets no more than it is owed.'), spare(v.loan, 'There is not enough left for that.')] }), ask(off.of('loan'), 'usdm', { decimals: 0, traps: [trap(v.pieces - v.fresh, 'Without the new loan there is nobody ahead of it.'), trap(v.loan, 'The assets do not bring that much.')] })] },
          { label: 'Everyone else', cells: [ask(on.of('rest'), 'usdm', { decimals: 0, traps: [trap(v.running - v.loan, `The new loan of ${usd(v.fresh)} is paid first.`), spare(v.rest, 'There is not enough left for that.')] }), ask(off.of('rest'), 'usdm', { decimals: 0 })] },
        ],
        hints: ['Go down the line twice. In the first column the new loan stands at the front.', `With the loan, ${usd(v.running)} less ${usd(v.fresh)} is left for the old lender and the others.`],
        solution: solution(`The old lender gets ${usd(on.of('loan'))} with the new loan and ${usd(off.of('loan'))} without it, so it should agree.`, [
          step('With the new loan, what is left after it.', `${usd(v.running)} - ${usd(v.fresh)} = ${usd(left)}`), step(whole1 ? 'That pays the old lender in full, and the others get the rest.' : 'All of that goes to the old lender, and nothing is left for the others.', whole1 ? `${usd(left)} - ${usd(v.loan)} = ${usd(on.of('rest'))}` : undefined), step(`Without it the assets bring ${usd(v.pieces)}, and the old lender takes all of it.`),
          step('What agreeing brings the old lender.', `${usd(on.of('loan'))} - ${usd(off.of('loan'))} = ${usd(on.of('loan') - off.of('loan'))}`),
        ], 'A new loan at the front is good for those behind it when it saves more value than it takes.', `The new loan goes to the front, and that sounds bad for the old lender. But it keeps the company alive, and alive it is worth ${usd(v.running)} instead of ${usd(v.pieces)}. After the ${usd(v.fresh)} the old lender gets ${usd(on.of('loan'))}, against ${usd(off.of('loan'))} if it closes. So it should agree, or make the new loan itself.`),
        seconds: 110,
      };
    }
    const v = draw(rng, (r) => ({ works: r.step(200, 500, 10), fails: r.step(60, 200, 10), pieces: r.step(80, 240, 10), fresh: r.step(20, 80, 10), loan: r.step(150, 400, 10) }), (v) => { const good = Math.min(v.loan, v.works - v.fresh), bad = v.fails - v.fresh, chance = (v.pieces - bad) / (good - bad); return bad >= 20 && v.fails < v.pieces && v.pieces <= 0.85 * v.loan && good >= v.pieces + 30 && chance >= 0.1 && chance <= 0.8 && whole(chance * 100) && Math.abs(v.works - v.fresh - v.loan) >= 10; });
    const back = (value: number, fresh: number) => paid([{ id: 'fresh', kind: 'dip', owed: fresh }, { id: 'loan', kind: 'secured', owed: v.loan }], value).of('loan'), good = back(v.works, v.fresh), bad = back(v.fails, v.fresh), now = back(v.pieces, 0), chance = (now - bad) / (good - bad), full = v.works - v.fresh >= v.loan;
    return {
      kind: 'number', prompt: `${name} is bankrupt. Your client is owed ${usd(v.loan)} and has a claim on everything. If the company closes today, its assets bring ${usd(v.pieces)}. A fund offers a loan of ${usd(v.fresh)} to keep it running, and wants to be paid before your client. If that works, the company is worth ${usd(v.works)}. If it fails, the assets bring only ${usd(v.fails)} by then. What does your client get in each case, and how likely does success have to be before the client should agree?`,
      fields: [
        blank('good', 'If it works', good, 'usdm', { decimals: 0, traps: [trap(Math.min(v.loan, v.works), `The new loan of ${usd(v.fresh)} is paid first.`), trap(v.works - v.fresh, 'It gets no more than it is owed.'), spare(v.loan, 'There is not enough left for that.')] }), blank('bad', 'If it fails', bad, 'usdm', { decimals: 0, traps: [trap(v.fails, `The new loan of ${usd(v.fresh)} is paid first here too.`)] }),
        blank('now', 'If it closes today', now, 'usdm', { decimals: 0, traps: [trap(v.pieces - v.fresh, 'Then there is no new loan.')] }),
        blank('chance', 'Chance of success at which both are the same', chance, 'pct', { decimals: 0, within: { abs: 0.006 }, traps: [trap(1 - chance, 'That is the chance of failure.'), trap(now / good, `If it fails the client still gets ${usd(bad)}.`)] }),
      ],
      hints: ['Compare a sure amount with two that depend on luck. What does the client gain if it works, and what does it lose if it fails?', `It gains ${usd(good - now)} if it works, and loses ${usd(now - bad)} if it fails.`],
      solution: solution(`The client should agree if it thinks that success is more likely than ${pct(chance)}.`, [
        step(full ? 'If it works, the client is paid in full.' : 'If it works, the new loan is paid first.', full ? `${usd(v.works)} - ${usd(v.fresh)} = ${usd(v.works - v.fresh)}` : `${usd(v.works)} - ${usd(v.fresh)} = ${usd(good)}`), step('If it fails, the new loan is still paid first.', `${usd(v.fails)} - ${usd(v.fresh)} = ${usd(bad)}`),
        step(`If it closes today, the client gets the ${usd(now)}.`), step('What it risks, over the distance between the two results.', `(${usd(now)} - ${usd(bad)}) // (${usd(good)} - ${usd(bad)}) = ${pct(chance)}`),
      ], 'The old lender carries the risk that the rescue fails. The new one is paid either way.', `If the rescue works, my client gets ${usd(good)} instead of ${usd(now)}. If it fails, only ${usd(bad)}, because the new loan is paid first. So it comes out even at a chance of ${pct(chance)}. If I believed less than that, I would say no, or ask to make the new loan ourselves, because whoever makes it is paid either way.`),
      seconds: 170,
    };
  }),

  drill('mkts.rx/vote', 'Did they accept the plan?', [2], (rng) => {
    const name = companyName(rng), cards = rng.shuffle(rng.some(Object.keys(VOTES), 5)).map((how, i, all) => ({ how, i, all })), who = rng.some(VOTERS, 5), done = cards.map(({ how, i }) => ballot(rng, who[i], how)), yes = done.filter((c) => c.bin === 'yes').length;
    return {
      kind: 'sort', prompt: `The creditors of ${name} have voted on the plan that would take it out of Chapter 11. They vote in groups. Which groups have accepted it?`,
      bins: [{ id: 'yes', label: 'Accepted' }, { id: 'no', label: 'Did not accept' }], cards: done,
      hints: ['There are two tests, and a group has to pass both. One is about money and the other about people.', 'At least two-thirds of the money that voted, and more than half of the people who voted. Whoever stayed away does not count.'],
      solution: solution(`${yes === 2 ? 'Two' : 'Three'} of the five groups accepted.`, cardSteps(done), 'At least two-thirds of the money, and more than half of the voters. Only those who vote count.', 'A group has accepted if the people who say yes hold at least two-thirds of the money that voted, and are more than half of those who voted. One large holder cannot push a plan through alone, and many small ones cannot either. But whoever holds more than a third of the money can block it. If one group says no, the judge can still approve the plan, as long as another group that gives something up has said yes. Then nobody behind the group that said no may get anything until it is paid in full. Bankers call that a cramdown.'),
      seconds: 110,
    };
  }),

  drill('mkts.rx/weeks', 'How long does the cash last?', [1, 2], (rng, level) => {
    const name = companyName(rng);
    if (level === 1) {
      const v = draw(rng, (r) => ({ cash: r.step(12, 60, 1), comes: r.step(4, 20, 1), goes: r.step(5, 26, 1), floor: r.step(3, 12, 1), more: r.pick([1, 1.5, 2]) }), (v) => { const burn = v.goes - v.comes, weeks = (v.cash - v.floor) / burn, faster = (v.cash - v.floor) / (burn + v.more); return burn >= 1 && burn <= 6 && whole(weeks, faster) && weeks >= 4 && weeks <= 16 && faster >= 3; });
      const burn = v.goes - v.comes, weeks = (v.cash - v.floor) / burn, faster = (v.cash - v.floor) / (burn + v.more);
      return {
        kind: 'number', prompt: `${name} has ${usd(v.cash)} in the bank. Each week it takes in ${usd(v.comes)} and pays out ${usd(v.goes)}. It cannot run with less than ${usd(v.floor)} in the account. How many weeks does it have? And how many if its suppliers get nervous and want ${usd(v.more)} more each week?`,
        fields: [
          blank('burn', 'Cash it loses each week', burn, 'usdm', { decimals: 1, traps: [trap(v.goes, `It also takes in ${usd(v.comes)}.`)] }), blank('weeks', 'Weeks it has', weeks, 'num', { decimals: 0, traps: [trap(v.cash / burn, `It has to stop at ${usd(v.floor)}, well before zero.`), trap(v.cash / v.goes, 'Money comes in as well. What counts is what it loses each week.')] }),
          blank('faster', 'Weeks, with nervous suppliers', faster, 'num', { decimals: 0, traps: [trap(v.cash / (burn + v.more), `It has to stop at ${usd(v.floor)}.`)] }),
        ],
        hints: ['How much can it use up, and how much does it use up each week?', `It can use ${usd(v.cash)} less ${usd(v.floor)}, or ${usd(v.cash - v.floor)}.`],
        solution: solution(`It has ${many(weeks, 'week')}, and ${faster === 1 ? 'one' : faster} if suppliers want ${usd(v.more)} more.`, [step('What it loses each week.', `${usd(v.goes)} - ${usd(v.comes)} = ${usd(burn)}`), step('What it can use up, over what it loses each week.', `(${usd(v.cash)} - ${usd(v.floor)}) // ${usd(burn)} = ${plain(weeks, 0)}`), step('And with the suppliers.', `(${usd(v.cash)} - ${usd(v.floor)}) // (${usd(burn)} + ${usd(v.more)}) = ${plain(faster, 0)}`)],
          'Weeks left = cash above the least it needs, over what it loses each week.', `It loses ${usd(burn)} a week and can use up ${usd(v.cash - v.floor)}, so it has ${weeks} weeks. The first thing I would ask in a restructuring is how much cash there is. Once suppliers hear about it they want to be paid sooner, and then it is ${faster} weeks.`),
        seconds: 65,
      };
    }
    const v = draw(rng, (r) => ({ cash: r.step(12, 40, 1), comes: r.step(8, 24, 1), goes: r.step(5, 22, 1), wages: r.step(4, 14, 1), interest: r.step(6, 24, 1), due: r.pick([3, 4, 5]), floor: r.pick([5, 6, 8, 10]) }), (v) => { const e = weekly(v), low = Math.min(...e); return v.comes - v.goes >= 1 && v.comes - v.goes <= 6 && v.wages > v.comes - v.goes && low < v.floor - 1 && low >= -14 && e[0] >= v.floor && e[1] >= v.floor && e.filter((x) => x === low).length === 1; });
    const ends = weekly(v), low = Math.min(...ends), worst = ends.indexOf(low) + 1, need = v.floor - low, shown = (x: number) => (x < 0 ? `-${usd(-x)}` : usd(x)), moves = ends.map((e, i) => roundTo(e - (i ? ends[i - 1] : v.cash), 6)), say = moves.map((m, i) => `week ${i + 1}: ${m < 0 ? '-' : '+'}${usd(Math.abs(m))}`);
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `You build a cash plan for ${name}. It has ${usd(v.cash)} today. Each week it takes in ${usd(v.comes)} and pays suppliers ${usd(v.goes)}. In weeks 2, 4 and 6 it also pays ${usd(v.wages)} of wages, and in week ${v.due} interest of ${usd(v.interest)}. It needs at least ${usd(v.floor)} in the account at the end of every week. How much is there each week, and how big a new loan does it need today? Put a minus in front of cash that is missing.`,
      head: ['$ in millions', 'Cash at the end'],
      rows: [
        ...ends.map((e, i) => ({ label: `Week ${i + 1}`, cells: [ask(e, 'usdm', { decimals: 0, traps: [i === 0 && trap(v.cash, 'Something comes in and goes out in the first week too.'), i + 1 === v.due && trap(e + v.interest, 'The interest is due this week.'), i % 2 === 1 && trap(e + v.wages, 'Wages are due this week.'), e < 0 && trap(-e, 'That much is missing. Put a minus in front.')] })] })),
        { label: 'New loan it needs', cells: [ask(need, 'usdm', { decimals: 0, traps: [low < 0 && trap(-low, `That only brings it back to zero. It needs ${usd(v.floor)} in the account.`), trap(v.floor - ends[5], 'Look for the worst week. It may come before the last one.'), trap(v.interest, 'Start from the worst week. How far below the least amount is it?')] })] },
      ],
      hints: [`In a plain week it gains ${usd(v.comes - v.goes)}. Then take off the wages and the interest where they fall.`, `The changes are ${list(say)}.`],
      solution: solution(`Week ${worst} is the worst, with ${shown(low)}, so it needs a loan of ${usd(need)}.`, [
        step('A plain week.', `${usd(v.comes)} - ${usd(v.goes)} = ${usd(v.comes - v.goes)}`), ...ends.map((e, i) => step(i % 2 === 1 && i + 1 === v.due ? `Week ${i + 1}, with wages and interest.` : i % 2 === 1 ? `Week ${i + 1}, with wages.` : i + 1 === v.due ? `Week ${i + 1}, with interest.` : `Week ${i + 1}.`, `${shown(i ? ends[i - 1] : v.cash)} ${moves[i] < 0 ? '-' : '+'} ${usd(Math.abs(moves[i]))} = ${shown(e)}`)),
        step(`From the worst week up to ${usd(v.floor)}.`, low < 0 ? `${usd(v.floor)} + ${usd(-low)} = ${usd(need)}` : `${usd(v.floor)} - ${usd(low)} = ${usd(need)}`),
      ], 'Size the loan to the worst week. The total over all the weeks can hide it.', `Week ${worst} is the low point, at ${shown(low)}. The company needs ${usd(v.floor)} to run, so it has to have ${usd(need)} more by then. Bankers do this for thirteen weeks, which is one quarter, and they update it every week. I would ask for somewhat more than ${usd(need)}, because customers in this situation tend to pay late.`),
      seconds: 150,
    };
  }),

  drill('mkts.rx/say-it', 'Say it: who gets what?', [2], (rng) => {
    const v = draw(rng, (r) => ({ value: r.step(200, 600, 10), costs: r.step(10, 30, 5), loan: r.step(100, 350, 10), bonds: r.step(100, 400, 10), junior: r.step(50, 150, 10) }), (v) => { const left = v.value - v.costs - v.loan, part = left / v.bonds; return part >= 0.2 && part <= 0.85 && whole(part * 100); });
    const name = companyName(rng), left = v.value - v.costs - v.loan, part = paid([{ id: 'costs', kind: 'admin', owed: v.costs }, { id: 'loan', kind: 'secured', owed: v.loan }, { id: 'bonds', kind: 'senior', owed: v.bonds }, { id: 'junior', kind: 'subordinated', owed: v.junior }], v.value).of('bonds') / v.bonds, whole2 = v.costs + v.loan + v.bonds;
    return {
      kind: 'recall', prompt: `The interviewer says: “${name} has filed for Chapter 11. It is worth ${usd(v.value)}. It owes ${usd(v.loan)} on a secured loan, ${usd(v.bonds)} on bonds and ${usd(v.junior)} on junior bonds, and the case will cost ${usd(v.costs)}. Who gets what, and who will own it?” Say your answer out loud, then check it.`,
      points: [
        { id: 'costs', text: `The costs of the case come first: ${usd(v.costs)}.`, must: true }, { id: 'loan', text: `The secured loan is paid in full, ${usd(v.loan)}.`, must: true }, { id: 'bonds', text: `The bonds get the ${usd(left)} that is left, or ${cents(part)} on the dollar.`, must: true },
        { id: 'none', text: 'The junior bonds and the old owners get nothing.', must: true }, { id: 'owner', text: 'The bondholders will own it, because they are paid in shares.', must: true }, { id: 'fight', text: 'Says that all of this depends on what the company is worth, and that they will argue about it.' },
      ],
      talk: 50,
      follow: [
        { ask: 'At what value do the junior bondholders start to get something?', answer: `Above ${usd(whole2)}. That is the costs, the loan and the bonds together.` },
        { ask: `A fund offers to buy the bonds at ${cents(roundTo(part * 0.6, 2))} on the dollar. Why would it?`, answer: `The bonds should turn into shares worth ${cents(part)} on the dollar. The fund would own the company for less than that. It is betting that ${usd(v.value)} is about right. If it is worth ${usd(v.costs + v.loan)} or less, the fund gets nothing.` },
        { ask: 'Who would say that the company is worth more?', answer: `The junior bondholders and the old owners, because at a higher value something is left for them. The bondholders are happy with a low number, since they get all of the shares.` },
      ],
      hints: ['Costs, loan, bonds, junior bonds, owners. Stop when the money runs out.', `After the costs and the loan, ${usd(left)} is left for ${usd(v.bonds)} of bonds.`],
      solution: solution(`The loan is paid in full, the bonds get ${cents(part)} on the dollar in shares, and nobody behind them gets anything.`, [
        step('Costs and the loan first.', `${usd(v.value)} - ${usd(v.costs)} - ${usd(v.loan)} = ${usd(left)}`), step('That goes to the bonds.', `${usd(left)} // ${usd(v.bonds)} = ${pct(part)}`), step('The money has run out, so the junior bonds and the owners get nothing.'), step('A new loan can replace the old one. The bondholders cannot be paid in cash, so they get the shares.'),
      ], LINE, `The costs come first, ${usd(v.costs)}. Then the secured loan, which gets its ${usd(v.loan)} in full. That leaves ${usd(left)} for the bonds, which are owed ${usd(v.bonds)}, so they get ${cents(part)} on the dollar. The junior bonds and the owners get nothing. The bondholders are paid in shares, so they will own the company. All of it depends on the ${usd(v.value)}, so I would expect a fight about that number.`),
      seconds: 80,
    };
  }),
];

/** "$72.00", for a price per $100. */
function ps2(x: number): string { return `$${x.toFixed(2)}`; }
/** Cash at the end of each of six weeks. Wages fall in every second one. */
function weekly(v: { cash: number; comes: number; goes: number; wages: number; interest: number; due: number }): number[] {
  let cash = v.cash;
  return Array.from({ length: 6 }, (_, i) => (cash = cash + v.comes - v.goes - (i % 2 === 1 ? v.wages : 0) - (i + 1 === v.due ? v.interest : 0)));
}
