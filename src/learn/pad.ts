/**
 * Three things the number pad gets wrong on a phone, put right inside a lesson.
 * A cell hands the pad its "Next" when it is touched, and that "Next" does not know what was typed afterwards. A real Enter does.
 * Each quick question has a cell of its own, and the pad goes on typing into the one that has gone, so the next answer starts with the last one.
 * And when a cell turns into a mark, the pad stays up with nothing to type into.
 * All of it belongs in src/ui: NumberCell.tsx, and the quick questions in task/talk.tsx. Once it is there, this file can go.
 */
import { useEffect } from 'preact/hooks';
import { keypad } from '~/ui/pad';

/** When the cell the pad types into has gone, gives the pad the cell that took its place, or puts it away. */
function follow(): void {
  const t = keypad.get();
  if (!t || t.input.isConnected) return;
  const next = document.querySelector<HTMLInputElement>('.rapid .cell input');
  if (next) next.focus({ preventScroll: true });
  else keypad.close(t.input);
}

export function usePad(turn: unknown): void {
  useEffect(() => {
    const off = keypad.on(() => {
      const t = keypad.get();
      if (t?.enter) t.enter = () => void t.input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    });
    // After a tap anywhere, once the page has drawn what the tap did.
    const tapped = () => void setTimeout(follow, 0);
    document.addEventListener('click', tapped);
    return () => { off(); document.removeEventListener('click', tapped); };
  }, []);
  useEffect(follow, [turn]);
}
