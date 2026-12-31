/** What the accounting lessons share: the engine's events, as things to play with and things to answer. */
import type { Draft } from '~/core/exercise';
import type { Rng } from '~/core/rng';
import { onPage, walkSteps } from '~/drills/walks';
import { eventById, flowLines, sampleValues, settle, type Line, type Values, type Walk } from '~/finance/events';
import { solution } from '~/learn/kit';

export * from '~/learn/kit';
export { $, a, by, signed } from '~/finance/events/words';
export type { Line } from '~/finance/events';

/** What one event does to any line: `moved('depreciation-up', v)('bs.cash')`. It writes no words, so it is quick enough for a dial. */
export function moved(id: string, v: Values, stage = 0): (line: Line) => number {
  const { moves } = settle(eventById(id).entry(v, stage));
  return (line) => moves[line] ?? 0;
}
/** The same event with its explanations. `of` reads a line: `run('depreciation-up', v).of('bs.cash')`. */
export function run(id: string, v: Values, stage = 0): Walk & { of(line: Line): number } {
  const w = eventById(id).walk(v, stage);
  return { ...w, of: (line) => w.moves[line] ?? 0 };
}

/** The three statements to fill in for one event, with fresh numbers unless some are given. */
export function statements(rng: Rng, id: string, o: { stage?: number; v?: Values; prompt?: (v: Values) => string; decoys?: number } = {}): Draft {
  const e = eventById(id), stage = o.stage ?? 0, { v, w, lines } = onPage(e, { ...sampleValues(e, rng), ...o.v }, stage);
  return {
    kind: 'flow', prompt: o.prompt?.(v) ?? e.ask(v, stage),
    lines: lines(flowLines(w, { ask: 'movers', decoys: o.decoys ?? 1, rng, still: e.still?.(v, stage) })),
    hints: ['Income statement first, then the cash flow statement, then the balance sheet.', 'Start the cash flow statement from net income. Whatever cash does there, it does on the balance sheet too.'],
    solution: solution(w.summary, walkSteps(w), undefined, w.say),
  };
}
