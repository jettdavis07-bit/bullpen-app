/** The screens this part adds. Kept tiny: it loads with the first page, and everything else waits until it is wanted. */
import type { Screen } from '~/ui/Shell';

export const screens: Record<string, Screen> = {
  keys: { load: async () => (await import('./Keys')).Keys },
  mission: { load: async () => (await import('./Mission')).MissionPage, full: true },
  quickkeys: { load: async () => (await import('./QuickKeys')).Quick, full: true },
};
