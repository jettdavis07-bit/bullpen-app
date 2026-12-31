/** Sentences the deal screens put around what the engine says: names, days, what changed, and how to talk about a deal like this one in an interview. */
import { fmt, many, millions, say } from '~/core/fmt';
import { last, roundTo, sum } from '~/core/num';
import { text } from '~/core/rich';
import { STAGES, type Bidder, type Deal, type Effect, type Outcome, type Scene, type StageId } from './types';

/** "June" for June Lowry. A family, a fund or anybody else with a longer name keeps all of it. */
export const short = (name: string): string => { const w = name.trim().split(/\s+/); return w.length === 2 && !/^(the|mr\.?|ms\.?|mrs\.?|dr\.?)$/i.test(w[0]) && !/^(capital|partners|holdings|group|family|equity)$/i.test(w[1]) ? w[0] : name; };
export const owned = (name: string): string => `${name}’s`;
export const stageAt = (id: StageId): number => STAGES.findIndex((s) => s.id === id);
/** "the pitch", "first bids": a stage in the middle of a sentence. */
export const stageName = (id: StageId): string => { const n = STAGES[stageAt(id)].name; return n[0].toLowerCase() + n.slice(1); };

const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const count = (n: number): string => COUNT[n] ?? String(n);
/** "Day 19, eight days later." */
export function dayLine(day: number, before?: number): string {
  const gap = before == null ? 0 : day - before;
  if (!day) return 'The day of the first call';
  return `Day ${day}${gap > 0 ? `, ${gap === 1 ? 'the next day' : `${gap % 7 === 0 && gap >= 14 ? `${count(gap / 7)} weeks` : `${count(gap)} days`} later`}` : ''}`;
}
/** The first day of every stage the deal has reached. */
export function starts(d: Deal, now: Scene | null = d.scene): Map<StageId, number> {
  const out = new Map<StageId, number>();
  for (const s of [...d.past.map((p) => p.scene), ...(now ? [now] : [])]) if (!out.has(s.stage)) out.set(s.stage, s.day);
  return out;
}

/** How much somebody believes the bank, in words. */
export const trusts = (t: number): string => (t >= 80 ? 'takes your word for it' : t >= 60 ? 'trusts you' : t >= 40 ? 'is not sure about you yet' : t >= 20 ? 'checks everything you say' : 'has nearly stopped listening');

/** A changed thing: what it is, by how much, and where that leaves it when that is known. */
export function changed(e: Effect, who: string): { label: string; value: string } {
  const sign = (x: number, d = 0): string => fmt(x, 'num', { sign: true, trim: true, decimals: d });
  switch (e.kind) {
    case 'trust': return { label: `${owned(who)} trust`, value: sign(roundTo(e.by, 0)) };
    case 'days': return { label: 'Time', value: e.by < 0 ? `${many(Math.abs(roundTo(e.by, 0)), 'day')} sooner` : `${many(roundTo(e.by, 0), 'day')}` };
    case 'money': return { label: `What ${who} can expect`, value: fmt(e.by, 'usdm', { sign: true, trim: true }) };
    case 'secret': return { label: 'Chance that word gets out', value: `${sign(roundTo(e.by * 100, 0))} points` };
    case 'buyer': return { label: 'Buyers', value: sign(roundTo(e.by, 0)) };
  }
}
/** Something that rounds to no change at all is not worth a line with a number, and its reason still is. */
export const moved = (e: Effect): boolean => !/^[+-]?\$?0(\.0)?m?( days?| points)?$/.test(changed(e, '').value);

export const STATE: Record<Bidder['state'], string> = { 'on the list': 'On the list', reading: 'Reading the book', bidding: 'Sent a letter', visiting: 'Meeting the managers', final: 'Final bid', chosen: 'Chosen', out: 'Out' };
/** "$66.9m to $70.9m", or one number when it is one. */
export const bidText = (b: { low: number; high: number }): string => (roundTo(b.low, 1) === roundTo(b.high, 1) ? say(b.low, 'usdm') : `${say(b.low, 'usdm')} to ${say(b.high, 'usdm')}`);

// ------------------------------------------------------------------------------------------------ the end

export type Judgment = Outcome['judgments'][number];
/** Too little to show: it rounds to nothing in a sentence with one decimal. */
export const nothing = (x: number): boolean => Math.abs(x) < 0.05;
/** What a choice was worth beside the best other one, in two or three words. */
export const worth = (j: Judgment): string => (nothing(j.money) ? 'No difference' : `${j.money > 0 ? 'Cost' : 'Brought'} ${say(Math.abs(j.money), 'usdm')}`);
/**
 * The judgments that cost something, in the order they came, and how that compares with the best sale there could have been.
 * A company that was not sold is still worth something to its owner, and the judgments are measured against that. There they are not added up, and one that would have saved the deal comes before one that cost more.
 */
export function gap(o: Outcome): { costs: Judgment[]; sum: number; /** What the best sale would have added. */ more: number; /** That, less the sum. */ rest: number; most: Judgment | null } {
  const costs = o.judgments.filter((j) => j.money > 0 && !nothing(j.money)), added = roundTo(sum(costs.map((j) => j.money)), 1), has = o.sold ? o.toOwner : o.kept, more = has === undefined ? 0 : Math.max(0, roundTo(o.best.toOwner - has, 1)), rest = o.sold ? roundTo(more - added, 1) : 0;
  return { costs, sum: added, more, rest, most: costs.filter((j) => !(j.scene === 'close.guard' && /^Leave a tenth/.test(j.instead ?? ''))).reduce<Judgment | null>((a, j) => (!a || (!!j.saves !== !!a.saves ? j.saves : j.money > a.money) ? j : a), null) };
}
const week = (day: number): number => Math.max(1, Math.ceil(day / 7));

/** An answer to "walk me through the sale of a private company", with the days of this one. Around 90 words, to say out loud. */
export function process(d: Deal): string {
  const at = starts(d, null), first = at.get('bids'), fin = at.get('final');
  return [
    'The owner hires a bank, and the bank starts with what the company really earns. Then it writes a one-page teaser that names nobody, and a full book called the CIM for buyers who sign a confidentiality agreement.',
    `Buyers send price ranges, called indications of interest${first ? `. In the one I practiced on they came in week ${week(first)}` : ''}. A few of them meet the managers and go through the data room, and then they send final bids${fin ? `, in week ${week(fin)}` : ''}.`,
    'You pick one on price, on how certain the money is and on terms, and sign a letter of intent. That buyer gets a few weeks alone to finish its checks. Then both sides sign the purchase agreement, and it closes once the approvals are in.',
  ].join(' ');
}
/** Three things to say about a deal, filled in with this one. Everything in it is a number or a sentence that the engine gave. */
/** What to say about it in an interview. In a deal that fell apart, a choice only worked if the sale was lost after it. */
export function story(d: Deal, o: Outcome): { head: string; text: string }[] {
  const y = last(d.company.history).is, { most } = gap(o), it = d.company.what.replace(/\.$/, ''), best = o.judgments.filter((j) => j.money < 0 && !nothing(j.money) && (o.sold || j.later)).sort((a, b) => a.money - b.money)[0];
  const sale = o.sold ? `It sold for ${say(o.price, 'usdm')}${d.shown > 0 ? `, or ${say(o.price / d.shown, 'x')} that EBITDA` : ''}, ${many(o.days, 'day')} after the first call.”` : 'It did not sell.” Then say why, before anybody asks.';
  const out = [{ head: 'What it was', text: `“I ran the sale of a private company in a practice deal. It ${it[0].toLowerCase()}${it.slice(1)}, with ${millions(y.revenue)} of revenue and ${say(d.shown, 'usdm')} of adjusted EBITDA. ${sale}` }];
  if (best) out.push({ head: 'A decision that worked', text: `**${plainly(best.title)}** ${ended(best.did)} ${best.say}` });
  if (most) out.push({ head: 'A decision you would change', text: `**${plainly(most.title)}** ${ended(most.did)}${most.instead ? ` The better way: ${lower(most.instead)}` : ''} ${most.say}` });
  return out;
}
const plainly = (title: string): string => ended(text(title));
/** "Say that…" after a colon. A name keeps its capital, and so does anything that is not plainly an instruction. */
const lower = (s: string): string => ended(/^(Say|Tell|Ask|Put|Leave|Give|Take|Hold|Call|Send|Invite|Keep|Offer|Answer|Meet|Show|Wait|Let|Set|Drop|Add|Pick|Go)\b/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
/** Closes a phrase with a period unless it already ends a sentence. */
export const ended = (s: string): string => { const t = s.trim(); return /[.?!”]$/.test(t) ? t : `${t}.`; };

/** What moved the owner's trust the most over a whole deal. The same reason several times is one line. */
export function trustOf(d: Deal, most = 5): { why: string; say: Effect['say']; by: number; times: number }[] {
  const rows = new Map<string, { why: string; say: Effect['say']; by: number; times: number }>();
  for (const e of d.past.flatMap((p) => p.effects)) if (e.kind === 'trust') { const why = text(e.say), r = rows.get(why) ?? { why, say: e.say, by: 0, times: 0 }; r.by += e.by; r.times++; rows.set(why, r); }
  return [...rows.values()].map((r) => ({ ...r, by: roundTo(r.by, 0) })).filter((r) => r.by).sort((a, b) => Math.abs(b.by) - Math.abs(a.by)).slice(0, most);
}
/** The same as a ledger that adds up: where it began, what moved it, everything smaller on one line, and where it ended. */
export function trustLedger(d: Deal, began: number): { from: number; to: number; rows: ReturnType<typeof trustOf>; rest: number } {
  const from = roundTo(began, 0), to = roundTo(d.trust, 0), rows = trustOf(d);
  return { from, to, rows, rest: to - from - sum(rows.map((r) => r.by)) };
}
/** "3 of 4 numbers right the first time". */
export const numbersLine = (n: Outcome['numbers']): string => (n.of ? `${n.right} of ${n.of} numbers right the first time.` : '');
/** Buyers who have been called and are still there. */
export const buyersIn = (bs: readonly Bidder[]): Bidder[] => bs.filter((b) => b.state !== 'out' && b.state !== 'on the list');
