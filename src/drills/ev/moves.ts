/** What happens to equity value and enterprise value when a company borrows, buys, sells or pays out. The events, their reasons and the usual mistakes come from `~/finance/bridge`. */
import { bridgeBack, bridge, EV_MOVES, moveById, sampleMove, type Move, type MoveKind } from '~/finance/bridge';
import type { Values } from '~/finance/events/kit';
import { companyName, drill, fact, facts, ps, spare, solution, step, trap, type Drill, type Option, type Rng, type Trap } from '~/drills/kit';
import { ask, blank, cardSteps, draw, low, whole } from '../acct/_kit';
import { $, between, deed, event, goes, moveSteps, pct, plus, sh, shareDeal, slipTraps, walkUp } from './_kit';

const OURS = EV_MOVES.filter((m) => m.skill === 'ev.moves');
const byIds = (...ids: string[]): MoveKind[] => ids.map(moveById);
const SIGNS = 'Use a minus for a fall, and 0 for no change.';
const TWO_QUESTIONS = 'Ask two things. Did the business itself get bigger, smaller or better? Did shareholders put money in, take it out, or get richer or poorer?';
const rule = (m: MoveKind): string => (m.financing && m.id !== 'split' ? 'Raising, repaying or paying out money changes who owns the business. The business is the same, so enterprise value is too.' : 'Enterprise value moves when the business changes. Equity value moves when shareholders gain, lose, put money in or take it out.');

// ------------------------------------------------------------------------------------------------ sorting

/** Events with one amount and nothing else, so that all the cards of a question can be about the same number of dollars. */
const PLAIN = EV_MOVES.filter((m) => m.inputs.length === 1 && m.inputs[0].id === 'amount' && m.id !== 'tax-refund');
type Bin = 'equity' | 'ev' | 'both' | 'neither';
const binOf = (r: Move): Bin => (r.equity && r.ev ? 'both' : r.equity ? 'equity' : r.ev ? 'ev' : 'neither');
const EASY_BOTH = byIds('buy-stock', 'issue-factory', 'fire', 'spin-off');
function cardsOf(rng: Rng, pool: readonly MoveKind[], counts: Record<Bin, number>, amount: number) {
  const all = rng.shuffle(pool).map((m) => { const r = m.result({ amount }); return { text: m.name, bin: binOf(r), why: `${r.why.equity} ${r.why.ev}` }; });
  return rng.shuffle((Object.keys(counts) as Bin[]).flatMap((b) => all.filter((c) => c.bin === b).slice(0, counts[b])));
}

// ------------------------------------------------------------------------------------------------ before and after

const FIRST = byIds('borrow-hold', 'repay-debt', 'issue-hold', 'buyback-cash', 'dividend-cash', 'factory-cash', 'buy-cash');
const NEXT = byIds('borrow-buyback', 'borrow-dividend', 'borrow-factory', 'issue-repay', 'issue-factory', 'buy-debt', 'buy-stock', 'sell-division', 'inventory-cash');
/** Somebody gains or loses in these, because a price is not fair or a bill comes in. */
const UNEVEN = byIds('overpay', 'project-npv', 'issue-with-fee', 'lawsuit', 'tax-refund', 'buy-indebted');
interface Books { equity: number; debt: number; cash: number }
const evOf = (b: Books): number => bridge(b).ev;
const after = (b: Books, r: Move): Books => ({ equity: b.equity + r.equity, debt: b.debt + (r.items.debt ?? 0), cash: b.cash + (r.items.cash ?? 0) });

// ------------------------------------------------------------------------------------------------ one share

interface Holding { shares: number; price: number }
/** The company after an event: what all the shares are worth, how many there are, and what one is worth. New shares go out, and old ones come back, at the price after the news. */
function perShare({ shares, price }: Holding, r: Move) {
  const equity = shares * price + r.equity, now = (equity - r.issued) / shares / r.split;
  return { equity, price: now, shares: shares * r.split + r.issued / now };
}
const cents = (x: number): boolean => whole(x * 20);

// ------------------------------------------------------------------------------------------------ somebody else's answer

/** What an intern says about an event, one sentence for each thing, with the way it goes wrong. No wrong version means that this sentence is always right. */
interface Said { right: string; wrong: string; note: string; why: string }
/** The notes on a mistake talk to the person who made it. Here that is the intern. */
const theirs = (note: string): string => note.replace(/\bYou\b/g, 'They').replace(/\byou\b/g, 'they').replace(/\byour\b/g, 'their');
function sentences(rng: Rng, m: MoveKind, v: Values, r: Move): Said[] {
  const slip = (line: 'ev' | 'equity') => { const s = m.slips(v).filter((x) => x.line === line); return s.length ? rng.pick(s) : null; };
  const out: Said[] = [], size = Math.max(...Object.values(r.items).map((x) => Math.abs(x)), Math.abs(r.equity), Math.abs(r.ev)) || v[m.inputs[0].id];
  for (const id of ['cash', 'debt'] as const) {
    const x = r.items[id] ?? 0, name = id === 'cash' ? 'Cash' : 'Debt', still = r.still[id];
    if (x) out.push({ right: `${goes(name, x)}.`, wrong: `${goes(name, 0)}.`, note: `${goes(name, x)}. ${r.why[id]}`, why: r.why[id]! });
    else if (still) out.push({ right: `${goes(name, 0)}.`, wrong: `${goes(name, size)}.`, note: still, why: still });
    else if (id === 'debt' && m.id !== 'convert-debt') out.push({ right: `${goes(name, 0)}.`, wrong: '', note: '', why: 'The company does not borrow anything or pay anything back.' });
  }
  const eq = slip('equity'), ev = slip('ev');
  out.push({ right: `${goes('Equity value', r.equity)}.`, wrong: `${goes('Equity value', eq ? eq.value : -r.equity || size)}.`, note: `${goes('Equity value', r.equity)}. ${eq ? theirs(eq.note) : r.why.equity}`, why: r.why.equity });
  out.push({ right: `${goes('Enterprise value', r.ev)}.`, wrong: `${goes('Enterprise value', ev ? ev.value : -r.ev || size)}.`, note: `${goes('Enterprise value', r.ev)}. ${ev ? theirs(ev.note) : r.why.ev}`, why: r.why.ev });
  const worth = { up: 'Each share is worth more than before.', down: 'Each share is worth less than before.', same: 'Each share is worth what it was before.' };
  out.push({ right: worth[r.price.way], wrong: worth[r.price.way === 'same' ? (r.issued < 0 ? 'up' : 'down') : 'same'], note: r.price.why, why: r.price.why });
  return out;
}

export const drills: Drill[] = [
  drill('ev.moves/both-values', 'One event, both values', [1, 2, 3], (rng, level) => {
    const m = rng.pick(OURS.filter((x) => x.level === level)), v = sampleMove(m, rng), r = m.result(v), moving = between(r);
    return {
      kind: 'number', prompt: `${m.ask(v)} ${SIGNS}`,
      fields: [
        blank('equity', 'Change in equity value', r.equity, 'usdm', { traps: [...slipTraps(m, v, 'equity'), spare(r.ev, 'That is what enterprise value does. Equity value is only the shareholders’ part.')] }),
        blank('ev', 'Change in enterprise value', r.ev, 'usdm', { traps: [...slipTraps(m, v, 'ev'), spare(r.equity, 'That is what equity value does. Now walk up the bridge: add the change in debt and take off the change in cash.')] }),
      ],
      hints: [TWO_QUESTIONS, moving ? `Between the two values, ${moving}.` : 'Nothing moves between the two values, so they change by the same amount.'],
      solution: solution(r.summary, moveSteps(r), rule(m), r.say),
      seconds: [35, 45, 60][level - 1],
    };
  }, ['ev.bridge']),

  drill('ev.moves/sort', 'Sort events by what moves', [1, 2, 3], (rng, level) => {
    const amount = rng.step(50, 300, 50);
    const cards = level === 1 ? cardsOf(rng, [...PLAIN.filter((m) => m.level === 1), ...EASY_BOTH], { equity: 2, ev: 1, both: 1, neither: 1 }, amount)
      : level === 2 ? cardsOf(rng, PLAIN.filter((m) => m.level < 3), { equity: 2, ev: 2, both: 1, neither: 2 }, amount) : cardsOf(rng, PLAIN.filter((m) => m.level > 1), { equity: 2, ev: 2, both: 1, neither: 3 }, amount);
    return {
      kind: 'sort', prompt: `Take these one at a time. Each is for ${$(amount)}, prices are fair, ${level === 3 ? 'US accounting rules apply, ' : ''}and there are no fees or taxes. Which value changes?`,
      bins: [{ id: 'equity', label: 'Equity value only' }, { id: 'ev', label: 'Enterprise value only' }, { id: 'both', label: 'Both of them' }, { id: 'neither', label: 'Neither one' }], cards,
      hints: [TWO_QUESTIONS, 'Money that only changes hands with lenders or shareholders leaves enterprise value alone. Buying or selling something the business uses at a fair price leaves equity value alone.'],
      solution: solution('Enterprise value follows the business. Equity value follows what belongs to the shareholders.', cardSteps(cards), 'Did the business change? Then enterprise value moves. Did the shareholders put in, take out, gain or lose? Then equity value moves.', 'I ask whether the business itself changed, and whether the shareholders put money in or took it out. The first moves enterprise value and the second moves equity value. Then I check it with the bridge.'),
      seconds: [50, 75, 100][level - 1],
    };
  }),

  drill('ev.moves/before-and-after', 'Redo the bridge after an event', [1, 2, 3], (rng, level) => {
    const name = companyName(rng), size = (m: MoveKind, r: Rng): Values => (m.inputs.length === 1 && m.inputs[0].id === 'amount' ? { amount: r.step(20, 200, 10) } : sampleMove(m, r));
    const v = draw(rng, (r) => {
      const books: Books = { equity: r.step(400, 2000, 50), debt: r.step(100, 600, 50), cash: r.step(40, 300, 10) }, first = r.pick(level === 3 ? [...FIRST, ...NEXT] : FIRST), second = level === 1 ? null : r.pick(level === 3 ? UNEVEN : NEXT.concat(FIRST));
      const deeds = [first, second].filter((m): m is MoveKind => !!m).map((m) => { const values = size(m, r); return { m, values, r: m.result(values) }; }), states = [books];
      for (const d of deeds) states.push(after(states[states.length - 1], d.r));
      return { deeds, states };
    }, ({ deeds, states }) => (deeds.length < 2 || deeds[0].m !== deeds[1].m) && states.every((b) => b.cash >= 0 && b.debt >= 0 && b.equity >= 200 && whole(b.equity, b.debt, b.cash)));
    const { deeds, states } = v, cell = (x: number, traps: Trap[]) => ask(x, 'usdm', { decimals: 0, traps }), cells = (put: (i: number) => ReturnType<typeof cell>, first: number) => [first, ...deeds.map((_, i) => put(i))];
    const moved = (id: 'debt' | 'cash') => (i: number) => { const { r } = deeds[i], x = r.items[id] ?? 0, old = states[i][id], big = Math.max(Math.abs(r.equity), Math.abs(r.ev), ...Object.values(r.items).map(Math.abs)), why = r.still[id]; return cell(old + x, x ? [trap(old, `${goes(id === 'cash' ? 'Cash' : 'Debt', x)} here. ${r.why[id]}`), trap(old - x, `${id === 'cash' ? 'Cash' : 'Debt'} goes the other way. ${r.why[id]}`)] : why ? [trap(old + big, why), trap(old - big, why)] : []); };
    const value = (line: 'equity' | 'ev') => (i: number) => { const { m, values, r } = deeds[i], old = line === 'equity' ? states[i].equity : evOf(states[i]); return cell(old + r[line], [...slipTraps(m, values, line, old), ...(line === 'ev' && states[i].cash ? [trap(states[i + 1].equity + states[i + 1].debt + states[i + 1].cash, 'You added the cash. It comes off, because a buyer gets it with the company.')] : [])]); };
    const end = states[states.length - 1], told = deeds.map((d, i) => `${i ? 'Then it' : name} ${deed(d.m, d.values)}`).join(' ');
    return {
      kind: 'grid', unit: 'usdm', decimals: 0, prompt: `${told} Fill in the bridge${deeds.length > 1 ? ' up to enterprise value (EV) after each of them' : ' after that'}. Write every amount as a plus.`,
      head: ['$ in millions', 'Before', ...(deeds.length > 1 ? ['After the first', 'After the second'] : ['After'])],
      rows: [
        { label: 'Equity value', cells: cells(value('equity'), states[0].equity) }, { label: 'Plus debt', cells: cells(moved('debt'), states[0].debt) },
        { label: 'Less cash', cells: cells(moved('cash'), states[0].cash) }, { label: deeds.length > 1 ? 'EV' : 'Enterprise value', cells: cells(value('ev'), evOf(states[0])), total: true },
      ],
      hints: ['Start with the two lines in the middle. What happens to debt, and what happens to cash?', deeds.map((d, i) => `${deeds.length > 1 ? `${i ? 'The second' : 'The first'}: ` : ''}${d.r.summary}`).join(' ')],
      solution: solution(`Equity value ends at ${$(end.equity)} and enterprise value at ${$(evOf(end))}.`, deeds.flatMap((d, i) => [step(`**${deeds.length > 1 ? `The ${i ? 'second' : 'first'}. ` : ''}${d.r.summary}** ${d.r.why.equity} ${d.r.why.ev}`, walkUp(states[i + 1].equity, { debt: states[i + 1].debt, cash: states[i + 1].cash }))]), deeds.length > 1 ? 'Take events one at a time, and let the bridge check each one.' : rule(deeds[0].m), deeds.length > 1 ? `I take them one at a time. First, ${deeds.map((d) => low(d.r.summary)).join(' Then ')}` : deeds[0].r.say),
      seconds: [60, 110, 130][level - 1],
    };
  }, ['ev.bridge']),

  drill('ev.moves/per-share', 'Work out the new share price', [1, 2, 3], (rng, level) => {
    const name = companyName(rng);
    if (level === 3) {
      const v = draw(rng, (r) => { const sells = r.chance(0.5), shares = r.pick([20, 30, 36, 40, 45, 50, 60, 80, 90, 100]), price = r.step(10, 60, 2), count = r.pick([4, 5, 6, 8, 9, 10, 12, 15, 20]), other = price + (sells ? -1 : 1) * r.int(2, Math.max(2, Math.floor(price / 4))); return { sells, shares, price, count, other, amount: count * other, ...{ deal: shareDeal(shares * price, shares, (sells ? 1 : -1) * count * other, other) } }; }, (x) => cents(x.deal.price) && x.count <= x.shares / 3 && x.amount % 5 === 0 && Math.abs(x.deal.price - x.price) >= 0.25);
      const { sells, shares, price, count, other, amount, deal } = v, before = shares * price, lost = price - deal.price;
      return {
        kind: 'number', prompt: `${name} has ${shares} million shares that trade at ${ps(price)}. ${sells ? `To raise ${$(amount)} in a hurry, it sells new shares at ${ps(other)}, below the market, and keeps the cash.` : `It spends ${$(amount)} of its cash on buying back shares, and to get them it pays ${ps(other)}, above the market.`} What should one share be worth after that?`,
        fields: [
          blank('equity', 'Equity value after', deal.equity, 'usdm', { decimals: 0, traps: [trap(before, `The company ${sells ? 'has' : 'spent'} ${$(amount)} ${sells ? 'more cash' : 'of cash'}, and that is the shareholders’ money.`), trap(before + (sells ? 1 : -1) * count * price, `Use the money that really changed hands, ${$(amount)}.`), trap(before - (sells ? 1 : -1) * amount, sells ? 'Cash came in, so equity value goes up.' : 'Cash went out, so equity value goes down.')] }),
          blank('shares', 'Shares after', deal.shares, 'shares', { traps: [trap(shares + ((sells ? 1 : -1) * amount) / price, `The shares changed hands at ${ps(other)}, so divide the money by that.`), trap(shares, `${sells ? 'New shares went out' : 'Shares came back'}, so the count changes.`), trap(shares - (sells ? 1 : -1) * count, sells ? 'New shares are added to the old ones.' : 'Shares that were bought back come off.')] }),
          blank('price', 'What one share is worth', deal.price, 'ps', { traps: [trap(price, `That would be right at the market price. ${sells ? 'New holders paid less than their shares are worth, and the old holders bear the difference.' : 'Those who sold got more than their shares were worth, and those who stayed bear the difference.'}`), trap(other, 'That is the price of the deal. Divide what all the shares are worth by how many there are.'), trap(deal.equity / shares, 'You divided by the old number of shares.')] }),
        ],
        hints: [`How many shares ${sells ? 'does it sell' : 'does it get back'} for ${$(amount)}?`, `${sells ? 'New shares' : 'Shares bought back'}: ${count} million. Now work out what all the shares are worth together.`],
        solution: solution(`${ps(deal.price)}, down from ${ps(price)}.`, [
          step('Start with what the shares are worth today.', `${shares}m * ${ps(price)} = ${$(before)}`), step(`${sells ? 'The cash that comes in belongs to all the shareholders' : 'The cash that goes out belonged to all the shareholders'}.`, `${$(before)} ${sells ? '+' : '-'} ${$(amount)} = ${$(deal.equity)}`), step(`At ${ps(other)} each, that is ${count} million shares.`, `${$(amount)} / ${ps(other)} = ${count}m`),
          step(sells ? 'Add them to the old ones.' : 'Take them off the count.', `${shares}m ${sells ? '+' : '-'} ${count}m = ${deal.shares}m`), step('Divide.', `${$(deal.equity)} / ${deal.shares}m = ${ps(deal.price)}`),
          step(`${sells ? 'The old holders gave the new ones a discount' : 'The holders who stayed paid the others extra'}, and it costs them ${ps(lost)} a share. Enterprise value does not change, because the business is the same.`),
        ], sells ? 'Shares sold below the market move value from the old holders to the new ones.' : 'Shares bought back above the market move value from the holders who stay to the ones who sell.', `Equity value goes from ${$(before)} to ${$(deal.equity)}, and ${count} million shares ${sells ? 'go out' : 'come back'} at ${ps(other)}, so there are ${deal.shares} million. That makes ${ps(deal.price)} each. ${sells ? 'The old holders lose a little to the new ones, who bought at a discount.' : 'The holders who stay lose a little to the ones who sold at a premium.'} Enterprise value is the same.`),
        seconds: 100,
      };
    }
    const pool = level === 1 ? byIds('dividend-cash', 'dividend-cash', 'borrow-dividend', 'spin-off', 'split') : rng.chance(0.65) ? byIds('buyback-cash', 'borrow-buyback', 'issue-hold', 'issue-repay', 'buy-stock') : byIds('project-npv', 'overpay', 'tax-refund');
    const v = draw(rng, (r) => {
      const m = r.pick(pool), held: Holding = { shares: r.pick([20, 25, 40, 50, 60, 80, 100]), price: r.step(12, 60, level === 1 ? 2 : 1) }, values: Values = m.id === 'split' ? { equity: held.shares * held.price, ratio: r.pick([2, 3, 4]) } : m.inputs.length === 1 ? { amount: r.step(20, 300, 10) } : sampleMove(m, r), move = m.result(values);
      return { m, held, values, move, now: perShare(held, move) };
    }, ({ held, move, now }) => cents(now.price) && whole(now.shares) && Math.abs(move.equity) <= held.shares * held.price * 0.4 && now.price > 3);
    const { m, held, values, move, now } = v, before = held.shares * held.price, gain = move.equity - move.issued, count = Math.round(now.shares - held.shares);
    const said = m.id === 'split' ? `splits its stock ${values.ratio} for 1.` : deed(m, values).replace(/ The price is fair, and the competitor has no debt and no cash\./, ' The price is fair.');
    return {
      kind: 'number', prompt: `${name} has ${held.shares} million shares that trade at ${ps(held.price)}. It ${said} What should one share be worth after that?`,
      fields: [
        blank('equity', 'Equity value after', now.equity, 'usdm', { decimals: 0, traps: [...(m.id === 'split' ? [trap(before * values.ratio, 'You multiplied the shares and left the price alone.')] : slipTraps(m, values, 'equity', before)), spare(before + move.ev, 'That uses the change in enterprise value. The shares only get what is left for shareholders.')] }),
        ...(level === 2 ? [blank('shares', 'Shares after', now.shares, 'shares', { traps: [trap(held.shares, 'The number of shares changes here.'), trap(held.shares - count, move.issued > 0 ? 'New shares are added.' : 'Shares that were bought back come off.')] })] : []),
        blank('price', 'What one share is worth', now.price, 'ps', { traps: [
          spare(now.equity / held.shares, move.issued ? 'You divided by the old number of shares.' : m.id === 'split' ? 'You divided by the old number of shares.' : ''), trap(held.price, m.id === 'split' ? 'Each old share is now several new ones, so each is worth less.' : gain ? `All the shares together are worth ${$(Math.abs(gain))} ${gain > 0 ? 'more' : 'less'}, and there are as many of them as before, so the price moves.` : `${move.price.why}`),
          spare(before / now.shares, 'You changed the number of shares and left equity value where it was.'),
        ].filter((t) => t.note) }),
      ],
      hints: ['Find what all the shares are worth after the event. Then find how many there are.', `${goes('Equity value', move.equity)}. ${count ? `The number of shares goes ${count > 0 ? 'up' : 'down'} by ${Math.abs(count)} million.` : 'The number of shares stays the same.'}`],
      solution: solution(`${ps(now.price)}${now.price === held.price ? ', the same as before' : `, ${now.price > held.price ? 'up' : 'down'} from ${ps(held.price)}`}.`, [
        step('Start with what the shares are worth today.', `${held.shares}m * ${ps(held.price)} = ${$(before)}`),
        step(move.why.equity, move.equity ? `${plus([before, move.equity])} = ${$(now.equity)}` : undefined),
        ...(m.id === 'split' ? [step('There are more shares now.', `${held.shares}m * ${values.ratio} = ${now.shares}m`)] : count ? [step(`At ${ps(held.price)} a share, ${$(Math.abs(move.issued))} is ${Math.abs(count)} million shares.`, `${held.shares}m ${count > 0 ? '+' : '-'} ${$(Math.abs(move.issued))} / ${ps(held.price)} = ${now.shares}m`)] : []),
        step('Divide by the shares.', `${$(now.equity)} / ${now.shares}m = ${ps(now.price)}`), step(move.price.why),
      ], move.issued || m.id === 'split' ? 'Shares that change hands at the market price leave the price alone. The value and the count move together.' : 'The price moves by what shareholders gain, lose or are paid, divided by the number of shares.', `${goes('Equity value', move.equity)}, to ${$(now.equity)}. ${count && m.id !== 'split' ? `The count goes to ${now.shares} million, so` : m.id === 'split' ? `There are ${now.shares} million shares, so` : `Over ${now.shares} million shares,`} each one is worth ${ps(now.price)}. ${move.price.why}`.replace('Equity value does not change, to', 'Equity value stays at')),
      seconds: level === 1 ? 45 : 70,
    };
  }, ['ev.bridge']),

  drill('ev.moves/in-percent', 'Compare the moves in percent', [1, 2, 3], (rng, level) => {
    if (level === 3) {
      const names = ['A', 'B', 'C'], v = draw(rng, (r) => { const ev = r.pick([500, 800, 1000, 1200, 1500, 2000]), move = r.pick([-0.3, -0.2, -0.1, 0.1, 0.2, 0.25]), net = [0, ...r.some([0.2, 0.25, 0.4, 0.5, 0.6, 0.75], 1), -r.pick([0.2, 0.25, 0.5])].map((s) => s * ev); return { ev, move, net }; }, (x) => whole(x.ev * x.move, ...x.net) && x.net.every((d) => whole((x.ev * x.move * 1000) / (x.ev - d))));
      const change = v.ev * v.move, equity = v.net.map((d) => bridgeBack(v.ev, d >= 0 ? { debt: d } : { cash: -d }).equity), way = change > 0 ? 'more' : 'less';
      return {
        kind: 'grid', unit: 'usdm', decimals: 0, prompt: `Companies A, B and C own the same kind of business, worth ${$(v.ev)} each. B has borrowed. C has more cash than debt, so its net debt is negative. Then the outlook changes, and each business is worth ${pct(Math.abs(v.move))} ${way}. How far does each stock move? Use a minus for a fall.`,
        head: ['', 'Net debt', 'Equity before', 'Stock moves'],
        rows: names.map((label, i) => ({ label, cells: [
          v.net[i],
          ask(equity[i], 'usdm', { decimals: 0, traps: [trap(v.ev + v.net[i], v.net[i] < 0 ? 'Net cash belongs to the shareholders on top of the business.' : 'Lenders are paid first, so net debt comes off.'), trap(equity[i] + change, 'That is after the news. This column asks for before.')] }),
          ask(change / equity[i], 'pct', { traps: [trap(v.move, `That is how far the business moved. The shares take all ${$(Math.abs(change))} of it, whatever they were worth before.`), trap(change / (equity[i] + change), 'Measure the change against where the stock started.'), trap(change / (v.ev + v.net[i]), 'The method is right, and the equity value under it is not.'), trap(-change / equity[i], 'The size is right and the sign is not.')] }),
        ] })),
        hints: ['Every business gains or loses the same dollars. Who takes them?', `Each business is worth ${$(Math.abs(change))} ${way}, and net debt stays where it is.`],
        solution: solution(`${names.map((x, i) => `Company ${x}: ${pct(change / equity[i])}`).join('. ')}.`, [step('The business moves by the same dollars in all three.', `${$(v.ev)} * ${pct(Math.abs(v.move))} = ${$(Math.abs(change))}`), ...names.map((x, i) => step(v.net[i] > 0 ? `Company ${x} owes ${$(v.net[i])}. Lenders are owed that whatever happens, so the smaller amount of equity takes all of it.` : v.net[i] < 0 ? `Company ${x} has ${$(-v.net[i])} of net cash, which does not move with the business.` : `Company ${x} has no debt, so the stock moves exactly as far as the business.`, `${change < 0 ? '-' : ''}${$(Math.abs(change))} / ${$(equity[i])} = ${pct(change / equity[i])}`))], 'Debt makes a stock move further than the business, both ways. Net cash makes it move less.', `The business moves by ${$(Math.abs(change))} in all three, and net debt does not move, so shareholders take all of it. With no debt the stock moves ${pct(Math.abs(v.move))}. With debt the same dollars fall on a smaller amount of equity, so it moves ${pct(Math.abs(change / equity[1]))}. With net cash it moves ${pct(Math.abs(change / equity[2]))}.`),
        seconds: 120,
      };
    }
    const name = companyName(rng), v = draw(rng, (r) => { const equity = r.step(200, 2000, 100), net = r.chance(0.3) ? -r.step(50, 600, 50) : r.step(100, 1500, 50), move = r.pick([0.05, 0.1, 0.15, 0.2, 0.25, 0.3]) * (r.chance(0.5) ? 1 : -1); return { equity, net, move, ev: equity + net }; }, (x) => x.ev >= 200 && x.ev <= 3000 && (level === 1 ? whole(x.equity * x.move) && whole((x.equity * x.move * 1000) / x.ev) : whole(x.ev * x.move) && whole((x.ev * x.move * 1000) / x.equity) && Math.abs((x.ev * x.move) / x.equity) <= 0.8) && Math.abs(x.equity / x.ev - 1) > 0.08);
    const fromStock = level === 1, base = fromStock ? v.equity : v.ev, other = fromStock ? v.ev : v.equity, change = base * v.move, share = change / other, up = v.move > 0, net = v.net > 0 ? fact('Net debt', v.net, 'usdm', 0) : fact('Net cash', -v.net, 'usdm', 0);
    return {
      kind: 'number', prompt: fromStock ? `The shares of ${name} ${up ? 'rise' : 'fall'} ${pct(Math.abs(v.move))} in a day. What does that do to its enterprise value? ${SIGNS}` : `Investors decide that the whole business of ${name} is worth ${pct(Math.abs(v.move))} ${up ? 'more' : 'less'} than they thought. What does that do to its shares? ${SIGNS}`,
      show: [facts([fact(fromStock ? 'Equity value before' : 'Enterprise value before', base, 'usdm', 0), net])],
      fields: [
        blank('dollars', fromStock ? 'Change in enterprise value' : 'Change in equity value', change, 'usdm', { traps: [trap(other * v.move, `You moved ${fromStock ? 'enterprise value' : 'equity value'} by ${pct(Math.abs(v.move))} as well. ${v.net > 0 ? 'Net debt' : 'Net cash'} has not moved, so the dollars are the same and the percentages differ.`)] }),
        blank('percent', 'The same in percent', share, 'pct', { traps: [trap(v.move, `That is how far ${fromStock ? 'the shares' : 'the business'} moved. The same dollars are a different share of ${fromStock ? 'enterprise value' : 'equity value'}.`), trap(change / (base + v.net * (fromStock ? -1 : 1)), v.net > 0 ? `Net debt goes the other way: ${fromStock ? 'add it to get to enterprise value' : 'take it off to get to equity value'}.` : `Net cash goes the other way: ${fromStock ? 'take it off to get to enterprise value' : 'add it to get to equity value'}.`), trap(change / (other + change), 'Measure the change against where it started.')] }),
      ],
      hints: ['Work in dollars first. Does net debt move when the price does?', `The dollars are the same for both: ${$(Math.abs(change))}. What was ${fromStock ? 'enterprise value' : 'equity value'} before?`],
      solution: solution(`${fromStock ? 'Enterprise value' : 'Equity value'} ${up ? 'rises' : 'falls'} by ${$(Math.abs(change))}, or ${pct(Math.abs(share))}.`, [
        step(`${pct(Math.abs(v.move))} of ${fromStock ? 'equity value' : 'enterprise value'}, in dollars.`, `${$(base)} * ${pct(Math.abs(v.move))} = ${$(Math.abs(change))}`), step(`${v.net > 0 ? 'What it owes' : 'Its cash'} has not moved, so ${fromStock ? 'enterprise value' : 'equity value'} changes by the same dollars. Find where it started.`, `${$(base)} ${(v.net > 0) === fromStock ? '+' : '-'} ${$(Math.abs(v.net))} = ${$(other)}`), step('Compare the two.', `${$(Math.abs(change))} / ${$(other)} = ${pct(Math.abs(share))}`),
      ], 'The two values move by the same dollars. With net debt, that is a bigger percentage for the shares than for the business. With net cash, it is a smaller one.', `The dollars are the same, ${$(Math.abs(change))}, because ${v.net > 0 ? 'net debt' : 'net cash'} does not move. On ${fromStock ? 'an enterprise value' : 'an equity value'} of ${$(other)} that is ${pct(Math.abs(share))}, ${Math.abs(share) > Math.abs(v.move) ? 'more' : 'less'} than the ${pct(Math.abs(v.move))} for ${fromStock ? 'the shares' : 'the business'}.`),
      seconds: 60,
    };
  }, ['ev.bridge']),

  drill('ev.moves/wrong-sentence', 'Find the wrong sentence', [2, 3], (rng, level) => {
    const m = rng.pick(OURS.filter((x) => (level === 2 ? x.level < 3 : x.level === 3) && x.id !== 'split')), v = sampleMove(m, rng), r = m.result(v), all = sentences(rng, m, v, r), bad = rng.pick(all.flatMap((s, i) => (s.wrong && s.wrong !== s.right ? [i] : [])));
    const options: Option[] = all.map((s, i) => (i === bad ? { text: s.wrong, correct: true, why: s.note } : { text: s.right, why: `This one is right. ${s.why}` }));
    return {
      kind: 'choice', fixed: true, prompt: `${event(m, v)} An intern says what happens, at least on paper. One sentence is wrong. Which one?`, options,
      hints: ['Work out your own answer first. Then read theirs.', between(r) ? `Between the two values, ${between(r)}.` : 'Nothing moves between equity value and enterprise value.'],
      solution: solution(`“${all[bad].wrong}” ${all[bad].note}`, moveSteps(r), rule(m), r.say),
      seconds: level === 2 ? 45 : 60,
    };
  }),
];
