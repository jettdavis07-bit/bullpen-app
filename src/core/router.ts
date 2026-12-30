/**
 * Where you are. The page address can only hold a plain name, so a place is a screen and, if it needs one, what it is about:
 * "#practice", "#skill-acct-link", "#lab-statements".
 */
export interface Place { screen: string; arg?: string }

export const placeOf = (hash: string): Place => {
  const s = hash.replace(/^#/, '').toLowerCase();
  if (!/^[a-z][a-z0-9-]*$/.test(s)) return { screen: 'today' };
  const i = s.indexOf('-');
  return i < 0 ? { screen: s } : { screen: s.slice(0, i), arg: s.slice(i + 1) };
};
export const hashOf = (p: Place): string => '#' + (p.arg ? `${p.screen}-${p.arg}` : p.screen);

let here: Place = { screen: 'today' };
const ears = new Set<() => void>(), trail: Place[] = [];
let guard: (() => string | null) | null = null;

export const router = {
  get: (): Place => here,
  on: (f: () => void) => { ears.add(f); return () => void ears.delete(f); },
};
const same = (a: Place, b: Place): boolean => a.screen === b.screen && a.arg === b.arg;
function move(p: Place): void {
  if (same(p, here)) return;
  trail.push(here);
  if (trail.length > 60) trail.shift();
  here = p;
  ears.forEach((f) => f());
}

export function startRouter(): void {
  here = placeOf(location.hash);
  addEventListener('hashchange', () => move(placeOf(location.hash)));
}
/** Go somewhere. `replace` leaves no step to come back to. */
export function go(screen: string, arg?: string, o: { replace?: boolean } = {}): void {
  const p: Place = arg ? { screen, arg } : { screen };
  if (same(p, here)) { scrollTo(0, 0); return; }
  if (o.replace) { here = p; try { history.replaceState(null, '', hashOf(p)); } catch { location.hash = hashOf(p); } ears.forEach((f) => f()); } else { move(p); try { location.hash = hashOf(p); } catch { /* the move already happened */ } }
}
/** Back to where they came from, or to `fallback` when they landed here directly. */
export function back(fallback = 'today'): void {
  const p = trail.pop();
  if (!p) return go(fallback, undefined, { replace: true });
  here = p;
  try { history.replaceState(null, '', hashOf(p)); } catch { location.hash = hashOf(p); }
  ears.forEach((f) => f());
}
export const cameFrom = (): Place | null => trail[trail.length - 1] ?? null;
/** A screen in the middle of something can ask to be left only on purpose. Returns the words to show, or null. */
export function setGuard(g: (() => string | null) | null): void { guard = g; }
export const blocked = (): string | null => guard?.() ?? null;
