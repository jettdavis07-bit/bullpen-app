/**
 * Two things the number pad gets wrong on a phone, put right inside a lesson.
 * A cell hands the pad its "Next" when it is touched, and that "Next" does not know what was typed afterwards. A real Enter does.
 * And when a cell turns into a mark, the pad stays up with nothing to type into.
 * Both belong in src/ui/NumberCell.tsx. Once they are there, this file can go.
 */
import { useEffect } from 'preact/hooks';
import { keypad } from '~/ui/pad';

export function usePad(turn: unknown): void {
  useEffect(() => keypad.on(() => {
    const t = keypad.get();
    if (t?.enter) t.enter = () => void t.input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  }), []);
  useEffect(() => { const t = keypad.get(); if (t && !t.input.isConnected) keypad.close(t.input); }, [turn]);
}
