/** Shared by the credit and startup tests: goes through everything an engine gives back and lists what a reader would trip over. */
import type { Block, ChartSpec } from '~/core/exercise';
import { blockProblems } from '../../helpers/task';
import { badly, badSteps } from '../deals/helpers';
import { broken } from '../valuation/helpers';

export { near } from '../deals/helpers';
export { complaint, many } from '../valuation/helpers';

const SENTENCES = new Set(['say', 'why', 'verdict']);
const isChart = (x: object): x is ChartSpec => 'kind' in x && ['line', 'bar', 'stack', 'waterfall', 'football', 'heat'].includes((x as { kind: string }).kind);
type Steps = Parameters<typeof badSteps>[0];

/** Numbers that are not numbers, sentences that break the handbook’s rules, charts that cannot be drawn, and lines of math that do not come out at the number they are for. */
export function wrong(x: unknown, at = 'result'): string[] {
  const out = broken(x, at);
  const walk = (y: unknown, where: string): void => {
    if (Array.isArray(y)) { y.forEach((z, i) => walk(z, `${where}[${i}]`)); return; }
    if (!y || typeof y !== 'object') return;
    if (isChart(y) && ('series' in y || 'values' in y || 'steps' in y || 'rows' in y)) { out.push(...blockProblems({ type: 'chart', chart: y } satisfies Block, where)); return; }
    for (const [k, z] of Object.entries(y)) {
      if (k === 'steps' && Array.isArray(z)) out.push(...badSteps(z as Steps, `${where}.steps`));
      else if (SENTENCES.has(k) && typeof z === 'string') out.push(...badly(z, `${where}.${k}`));
      else walk(z, `${where}.${k}`);
    }
  };
  walk(x, at);
  return out;
}
