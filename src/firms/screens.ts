/** The screens this part adds. Kept tiny: it loads with the first page, and everything else waits until it is wanted. */
import type { Screen } from '~/ui/Shell';

export const screens: Record<string, Screen> = {
  firms: { load: async () => (await import('./Firms')).Firms },
  firm: { load: async () => (await import('./Firm')).FirmPage },
  prep: { load: async () => (await import('./Prep')).PrepPage },
  person: { load: async () => (await import('./Person')).PersonPage },
  day: { load: async () => (await import('./Day')).Day },
  bring: { load: async () => (await import('./Bring')).Bring },
};
