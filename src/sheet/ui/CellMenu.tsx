/** The menu on the right mouse button: what can be done with the cells, columns or rows that are selected, each with its key. */
import { useEffect, useRef } from 'preact/hooks';
import { Popover } from '~/ui/Popover';
import { command, type CommandId } from './commands';
import { keysShown } from './says';
import type { Rect } from './shape';
import type { Block, SheetState } from './state';

const ITEMS: Record<Block['span'], readonly CommandId[]> = {
  cells: ['copy', 'cut', 'paste', 'paste-special', 'insert-row', 'insert-column', 'delete-row', 'delete-column', 'clear', 'note', 'format-cells'],
  cols: ['copy', 'cut', 'paste', 'paste-special', 'insert-column', 'delete-column', 'clear', 'format-cells', 'column-width', 'fit-column'],
  rows: ['copy', 'cut', 'paste', 'paste-special', 'insert-row', 'delete-row', 'clear', 'format-cells'],
  all: ['copy', 'paste', 'clear', 'format-cells'],
};
const STILL: readonly CommandId[] = ['copy', 'steps', 'trace-sources', 'trace-readers'];

/** `at` is a place in the window: the pointer, which has no size, or the active cell. `onClose` has to give the focus back, because no button opened this. */
export function CellMenu({ s, mac, at, covered, onClose, give }: { s: SheetState; mac: boolean; at: Rect; covered: boolean; onClose(): void; give(id: CommandId): void }) {
  const first = useRef<HTMLButtonElement>(null);
  // Popover asks for the focus while its box is still hidden, and the browser refuses, with reduced motion for a frame longer. Without the focus, letters would be typed into the cell under the open menu.
  useEffect(() => {
    let frame = 0;
    const take = () => {
      const el = first.current;
      if (!el || el.closest('[role=menu]')?.contains(document.activeElement)) return;
      el.focus({ preventScroll: true });
      if (document.activeElement !== el) frame = requestAnimationFrame(take);
    };
    take();
    return () => cancelAnimationFrame(frame);
  }, []);
  // The menu lies above whatever covers the grid. The keyboard trainer covers it to keep the mouse out and counts keys alone, so a click here would solve a mission for free. A click made by a key has no `detail`.
  const barred = (e: MouseEvent) => covered && e.detail > 0, hold = (e: MouseEvent) => { if (covered) e.preventDefault(); };
  return (
    <span class="sh-spot" style={{ left: `${at.x}px`, top: `${at.y}px`, inlineSize: `${at.w}px`, blockSize: `${at.h}px` }}>
      <Popover role="menu" label="What to do with the cells" onClose={onClose} width={248}>
        {(s.still ? STILL : ITEMS[s.block.span]).map((id, i) => {
          const keys = keysShown(id, mac);
          return <button key={id} ref={i ? undefined : first} type="button" role="menuitem" class="menu-item" onMouseDown={hold} onClick={(e) => { if (barred(e)) return; onClose(); give(id); }}><span>{command(id).name}{keys && <small>{keys}</small>}</span></button>;
        })}
      </Popover>
    </span>
  );
}
