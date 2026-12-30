/** The screens this part adds. Kept tiny: it loads with the first page, and everything else waits until it is wanted. */
import type { Screen } from '~/ui/Shell';

export const screens: Record<string, Screen> = {
  models: { load: async () => (await import('./Models')).Models },
  model: { load: async () => (await import('./ModelPage')).ModelPage, full: true },
};
