/** An American keyboard, key by key: where each one is, how wide it is and what it is called. One unit is the width of a letter. */
export interface KeyAt { /** The name commands use: "Ctrl", "5", "PageDown". Null for keys that no command here uses. */ name: string | null; says: string; x: number; y: number; w: number }

const row = (y: number, x: number, keys: readonly (string | readonly [name: string | null, says: string, w?: number] | number)[]): KeyAt[] => {
  const out: KeyAt[] = [];
  for (const k of keys) {
    // A number is a gap.
    if (typeof k === 'number') { x += k; continue; }
    const [name, says, w = 1] = typeof k === 'string' ? [k, k] : k;
    out.push({ name, says, x, y, w });
    x += w;
  }
  return out;
};
const letters = (s: string): string[] => [...s];
const F = (from: number): string[] => [0, 1, 2, 3].map((i) => `F${from + i}`);
const TOP = 1.35;

/** Laid out like a desk keyboard without its number pad, which is what most laptops come close to. */
export function keyboard(mac: boolean): readonly KeyAt[] {
  const ctrl: readonly [string, string, number] = ['Ctrl', mac ? '⌃' : 'Ctrl', 1.25], alt: readonly [string, string, number] = ['Alt', mac ? '⌥' : 'Alt', 1.25], own: readonly [string | null, string, number] = mac ? ['Cmd', '⌘', 1.25] : [null, '', 1.25];
  return [
    ...row(0, 0, ['Esc', 1, ...F(1), 0.5, ...F(5), 0.5, ...F(9)]),
    ...row(TOP, 0, [...letters('`1234567890-='), ['Backspace', mac ? 'Delete' : 'Back', 2]]),
    ...row(TOP + 1, 0, [['Tab', 'Tab', 1.5], ...letters('QWERTYUIOP[]'), [null, '\\', 1.5]]),
    ...row(TOP + 2, 0, [[null, 'Caps', 1.75], ...letters("ASDFGHJKL;'"), ['Enter', 'Enter', 2.25]]),
    ...row(TOP + 3, 0, [['Shift', 'Shift', 2.25], ...letters('ZXCVBNM,./'), ['Shift', 'Shift', 2.75]]),
    ...row(TOP + 4, 0, mac ? [ctrl, alt, own, ['Space', 'Space', 6.25], own, alt, [null, '', 1.25], ctrl] : [ctrl, own, alt, ['Space', 'Space', 6.25], alt, own, [null, '', 1.25], ctrl]),
    ...row(TOP, 15.35, [[null, 'Ins'], 'Home', ['PageUp', 'Pg up']]),
    ...row(TOP + 1, 15.35, [['Delete', 'Del'], 'End', ['PageDown', 'Pg dn']]),
    ...row(TOP + 3, 16.35, [['Up', 'Up']]),
    ...row(TOP + 4, 15.35, [['Left', 'Left'], ['Down', 'Down'], ['Right', 'Right']]),
  ];
}
export const WIDE = 18.35, HIGH = TOP + 5;
/** "Ctrl+Shift+Right" is three keys, and "Alt, H, O, I" is four. Option is Alt. */
export const keysIn = (tap: string): string[] => tap.split(/\+(?!$)/).map((k) => (k === 'Option' ? 'Alt' : k));
