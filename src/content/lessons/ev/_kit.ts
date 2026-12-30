/** What the enterprise value lessons share: the short ways to write a lesson, and the walk between the two values as a picture. */
import type { ChartSpec } from '~/core/exercise';
import type { Bridge, BridgeStep } from '~/finance/bridge';

export * from '~/learn/kit';
export { n, ps } from '~/drills/kit';

/** A walk as a waterfall, with a lesson’s own words under the bars, in the order they are given. A bar for nothing stays in its place, so the others do not jump when a dial reaches zero. */
export function picture(b: Bridge, names: Partial<Record<BridgeStep['id'], string>>, title?: string): ChartSpec {
  return {
    kind: 'waterfall', title, unit: 'usdm',
    steps: Object.entries(names).map(([id, label]) => {
      const s = b.steps.find((x) => x.id === id), total = id === 'ev' || id === 'equity';
      return { label, value: (total ? s?.total : s?.change) ?? 0, ...(total ? { total } : {}) };
    }),
  };
}
