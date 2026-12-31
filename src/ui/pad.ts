/** Which cell the on-screen number pad is typing into. Phones have no minus sign on their own number pad, so Bullpen brings one. */
import type { Unit } from '~/core/fmt';

export interface PadTarget { input: HTMLInputElement; unit: Unit; label: string; enter?: () => void }
let target: PadTarget | null = null, closing = 0;
const ears = new Set<() => void>(), fire = () => ears.forEach((f) => f());

export const keypad = {
  get: (): PadTarget | null => target,
  on: (f: () => void) => { ears.add(f); return () => void ears.delete(f); },
  open(input: HTMLInputElement, o: Omit<PadTarget, 'input'>) { clearTimeout(closing); target = { input, ...o }; fire(); },
  /** Waits a moment: going from one cell to the next should not make the pad jump. */
  close(input: HTMLInputElement | null) {
    if (!input || target?.input !== input) return;
    clearTimeout(closing);
    closing = window.setTimeout(() => { if (target?.input === input) { target = null; fire(); } }, 60);
  },
  press(key: string) {
    if (!target) return;
    const { input } = target, from = input.selectionStart ?? input.value.length, to = input.selectionEnd ?? from, v = input.value;
    let next = v, at = from;
    if (key === 'back') { if (from !== to) { next = v.slice(0, from) + v.slice(to); } else if (from > 0) { next = v.slice(0, from - 1) + v.slice(from); at = from - 1; } }
    else if (key === 'clear') { next = ''; at = 0; }
    else if (key === '-') { const neg = v.startsWith('-'); next = neg ? v.slice(1) : '-' + v; at = Math.max(0, from + (neg ? -1 : 1)); } // flips the sign, wherever the cursor is
    else if (key === '.') {
      const kept = v.slice(0, from) + v.slice(to);
      if (kept.includes('.')) return;
      next = v.slice(0, from) + '.' + v.slice(to);
      at = from + 1;
    }
    else { next = v.slice(0, from) + key + v.slice(to); at = from + key.length; }
    if (next.length > 40) return;
    input.value = next;
    input.setSelectionRange(at, at);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  },
};
