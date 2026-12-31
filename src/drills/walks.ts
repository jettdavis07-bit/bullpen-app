/** Turns an accounting event into questions. The engine supplies the numbers, the reasons and the mistakes; this decides what to ask. */
import { close } from '~/core/check';
import type { Draft, Drill, FlowLine, Level, Step } from '~/core/exercise';
import { delta } from '~/core/fmt';
import type { Rng } from '~/core/rng';
import { asPrinted, flowLines, lineOf, mixesOf, rounded, sampleValues, settle, startValues, type EventKind, type Line, type Values, type Walk } from '~/finance/events';
import { lineInfo } from '~/finance/accounts';
import { drill, field, solution, step } from './kit';

/** Stages where something moves. A walk where nothing moves would give full marks to an empty page. */
export function movingStages(e: EventKind): number[] {
  const v = startValues(e);
  return e.stages.map((_, i) => i).filter((i) => Object.values(e.walk(v, i).moves).some((x) => x));
}

const PARTS = [['is', 'Income statement'], ['cf', 'Cash flow statement'], ['bs', 'Balance sheet']] as const;
/** Totals worth naming in a worked answer. The rest are only on the way. */
const NAMED = new Set(['is.preTax', 'is.netIncome', 'cf.cfo', 'cf.change', 'bs.assets', 'bs.claims']);
/** The worked answer: one step a statement, naming each line that moves and why. */
export function walkSteps(w: Walk): Step[] {
  return PARTS.map(([part, name]) => {
    const moved = Object.entries(w.moves).filter(([id, x]) => x && lineInfo(id).part === part && (!lineInfo(id).total || NAMED.has(id)));
    if (!moved.length) return step(`**${name}.** Nothing moves.`);
    return step(`**${name}.**\n${moved.map(([id, x]) => `- ${lineInfo(id).name}: ${delta(x)}.${w.why[id] ? ` ${w.why[id]}` : ''}`).join('\n')}`);
  });
}

/**
 * An event as a page asks about it. Everything on the page goes on from the amounts as they are printed. Other ways to work it out are just as right, and can
 * land a tenth away: with all the decimals of an amount that the page rounds, with each line written down to one decimal before the next, and with each line
 * rounded by itself and only the sums added up. `also` has those answers.
 */
export function onPage(e: EventKind, values: Values, stage: number): { v: Values; w: Walk; also(line: Line): number[]; lines(lines: FlowLine[]): FlowLine[] } {
  const v = asPrinted(e, values), w = e.walk(v, stage), entries = mixesOf(e, values).map((x) => e.entry(x, stage));
  const kept = entries.map((x) => settle(x).moves), written = [...entries.map((x) => settle(x, 1).moves), ...kept.map((m) => rounded(m))];
  const also = (line: Line): number[] => {
    const out = [w.moves[line] ?? 0];
    for (const m of kept) if (!out.some((x) => Math.abs(x - (m[line] ?? 0)) < 1e-9)) out.push(m[line] ?? 0);
    for (const m of written) if (!out.some((x) => close(m[line] ?? 0, x, 'usdm'))) out.push(m[line] ?? 0); // these have one decimal already, so nobody rounds them again
    return out.slice(1);
  };
  return { v, w, also, lines: (lines) => lines.map((l) => { const others = also(lineOf(l.id)); return others.length ? { ...l, also: others } : l; }) };
}

/** One event with these numbers: all three statements, to be filled in line by line. */
export function walkTask(e: EventKind, values: Values, stage: number, rng: Rng): Draft {
  const { v, w, lines } = onPage(e, values, stage);
  return {
    kind: 'flow', prompt: e.ask(v, stage),
    lines: lines(flowLines(w, { ask: 'movers', decoys: 2, rng, still: e.still?.(v, stage) })),
    hints: ['Go in order: the income statement, then the cash flow statement, then the balance sheet.', 'Start the cash flow statement from net income, take out anything that used no cash, and carry the change in cash to the balance sheet.'],
    solution: solution(w.summary, walkSteps(w), undefined, w.say),
  };
}
export function walkDrill(e: EventKind): Drill {
  const stages = movingStages(e);
  return drill(`${e.skill}/walk-${e.id}`, e.name, [e.level], (rng) => {
    const values = sampleValues(e, rng);
    return walkTask(e, values, rng.pick(stages), rng);
  }, e.skill === 'acct.link' ? [] : ['acct.link']);
}

/** The short version with these numbers: net income and cash, and nothing else. */
export function quickTask(e: EventKind, values: Values, stage: number): Draft {
  const { v, w, also } = onPage(e, values, stage), slips = e.slips?.(v, stage) ?? [], ni = w.moves['is.netIncome'] ?? 0, cash = w.moves['bs.cash'] ?? 0;
  const traps = (line: string) => slips.filter((s) => s.line === line).map((s) => ({ value: s.value, note: s.note }));
  return {
    kind: 'number', prompt: `${e.ask(v, stage)}\n\nFor now, just two numbers: the change in net income, and the change in cash.`,
    fields: [field('ni', 'Change in net income', ni, 'usdm', { traps: traps('is.netIncome'), also: also('is.netIncome') }), field('cash', 'Change in cash', cash, 'usdm', { traps: traps('bs.cash'), also: also('bs.cash') })],
    hints: ['Net income first. Is there a cost or a sale here at all?', 'Then cash: start from net income and undo everything that did not use or bring in cash.'],
    solution: solution(`Net income: ${delta(ni)}. Cash: ${delta(cash)}.`, walkSteps(w).slice(0, 2), undefined, w.say),
    seconds: 60,
  };
}
/** What an interviewer asks first about an event. */
export function quickDrill(e: EventKind): Drill | null {
  const v0 = startValues(e), stages = movingStages(e).filter((i) => { const m = e.walk(v0, i).moves; return (m['is.netIncome'] ?? 0) !== (m['bs.cash'] ?? 0); });
  if (!stages.length) return null; // the same answer twice is not worth asking
  const level = Math.max(1, e.level - 1) as Level;
  return drill(`${e.skill}/quick-${e.id}`, `${e.name}: profit and cash`, [level], (rng: Rng) => {
    const values = sampleValues(e, rng);
    return quickTask(e, values, rng.pick(stages));
  }, e.skill === 'acct.link' ? [] : ['acct.link']);
}
