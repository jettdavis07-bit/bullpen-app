/** Turns an accounting event into questions. The engine supplies the numbers, the reasons and the mistakes; this decides what to ask. */
import type { Drill, Level, Step } from '~/core/exercise';
import { delta } from '~/core/fmt';
import type { Rng } from '~/core/rng';
import { flowLines, sampleValues, startValues, type EventKind, type Walk } from '~/finance/events';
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

/** All three statements, filled in line by line. */
export function walkDrill(e: EventKind): Drill {
  const stages = movingStages(e);
  return drill(`${e.skill}/walk-${e.id}`, e.name, [e.level], (rng) => {
    const v = sampleValues(e, rng), stage = rng.pick(stages), w = e.walk(v, stage);
    return {
      kind: 'flow', prompt: e.ask(v, stage),
      lines: flowLines(w, { ask: 'movers', decoys: 2, rng, still: e.still?.(v, stage) }),
      hints: ['Go in order: the income statement, then the cash flow statement, then the balance sheet.', 'Start the cash flow statement from net income, take out anything that used no cash, and carry the change in cash to the balance sheet.'],
      solution: solution(w.summary, walkSteps(w), undefined, w.say),
    };
  }, e.skill === 'acct.link' ? [] : ['acct.link']);
}

/** The short version an interviewer asks first: net income and cash, and nothing else. */
export function quickDrill(e: EventKind): Drill | null {
  const v0 = startValues(e), stages = movingStages(e).filter((i) => { const m = e.walk(v0, i).moves; return (m['is.netIncome'] ?? 0) !== (m['bs.cash'] ?? 0); });
  if (!stages.length) return null; // the same answer twice is not worth asking
  const level = Math.max(1, e.level - 1) as Level;
  return drill(`${e.skill}/quick-${e.id}`, `${e.name}: profit and cash`, [level], (rng: Rng) => {
    const v = sampleValues(e, rng), stage = rng.pick(stages), w = e.walk(v, stage), slips = e.slips?.(v, stage) ?? [], ni = w.moves['is.netIncome'] ?? 0, cash = w.moves['bs.cash'] ?? 0;
    const traps = (line: string) => slips.filter((s) => s.line === line).map((s) => ({ value: s.value, note: s.note }));
    return {
      kind: 'number', prompt: `${e.ask(v, stage)}\n\nFor now, just two numbers: the change in net income, and the change in cash.`,
      fields: [field('ni', 'Change in net income', ni, 'usdm', { traps: traps('is.netIncome') }), field('cash', 'Change in cash', cash, 'usdm', { traps: traps('bs.cash') })],
      hints: ['Net income first. Is there a cost or a sale here at all?', 'Then cash: start from net income and undo everything that did not use or bring in cash.'],
      solution: solution(`Net income: ${delta(ni)}. Cash: ${delta(cash)}.`, walkSteps(w).slice(0, 2), undefined, w.say),
      seconds: 60,
    };
  }, e.skill === 'acct.link' ? [] : ['acct.link']);
}
