/** Work that is open here and went on somewhere else: another device, or another tab. The newer one is shown, and the person is told. */
import { useEffect } from 'preact/hooks';
import { toastOnReturn } from './dialogs';
import { useEvent } from './hooks';

export const sayElsewhere = (): void => toastOnReturn('You went on with this on another device.');

/**
 * Looks each time something is kept, and calls `act` when `newer` says that it was not this page. A page that is out of sight waits with it
 * until somebody comes back, so until then whoever uses this asks `newer` before writing anything.
 */
export function useElsewhere(on: (f: () => void) => () => void, newer: () => boolean, act: () => void): void {
  const look = useEvent(() => { if (document.visibilityState !== 'hidden' && newer()) act(); });
  useEffect(() => {
    look();
    const off = on(look);
    document.addEventListener('visibilitychange', look);
    return () => { off(); document.removeEventListener('visibilitychange', look); };
  }, []);
}
