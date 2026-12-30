/** Every screen under the Interviews tab. The ones where someone is being interviewed fill the window. */
import type { Screen } from '~/ui/Shell';

export const screens: Record<string, Screen> = {
  interviews: { load: async () => (await import('./Interviews')).Interviews },
  interview: { load: async () => (await import('./RoomScreen')).Room, full: true },
  debrief: { load: async () => (await import('./Debrief')).Debrief },
  camera: { load: async () => (await import('./CameraScreen')).Camera, full: true },
  superday: { load: async () => (await import('./Superday')).Superday, full: true },
  stories: { load: async () => (await import('./StoriesScreen')).Stories },
};
