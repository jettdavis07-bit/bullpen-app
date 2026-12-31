/** Along the bottom: the tabs of the sheets, and one line with the mode and what the selected numbers add up to. */
import { useEffect, useRef } from 'preact/hooks';
import { summaryOf, within, type Look } from '~/sheet/engine';
import { Icon } from '~/ui/Icon';
import type { CommandId } from './commands';
import { inFormat } from './says';
import type { SheetState } from './state';

export function Foot({ s, give, again, leaveId }: { s: SheetState; give(id: CommandId): void; again(): void; leaveId?: string }) {
  const { book } = s, sum = summaryOf(book, s.range), strip = useRef<HTMLDivElement>(null), missing = s.missing.length, t = s.typing;
  useEffect(() => { strip.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); }, [s.sheet]);
  // The sums are written like the numbers they come from, also when the selection begins with a name.
  const look: Look = sum.count > 1 && typeof book.value(s.at) !== 'number' ? (book.cells(s.sheet).find((c) => typeof c.value === 'number' && within(s.range, c.at))?.look ?? {}) : book.look(s.at);
  return (
    <div class="sh-foot">
      <div class="sh-tabs" ref={strip}>
        <div class="sh-as" role="tablist" aria-label="Sheets">{book.sheets().map((name) => <button key={name} type="button" role="tab" tabIndex={-1} class="sh-tab" aria-selected={name === s.sheet} onMouseDown={(e) => e.preventDefault()} onClick={() => { s.openSheet(name); again(); }} onDblClick={() => { if (!t && !s.still) give('rename-sheet'); }}>{name}</button>)}</div>
        {!s.still && <button type="button" class="sh-tab sh-plus" tabIndex={-1} aria-label="New sheet" title="New sheet" onMouseDown={(e) => e.preventDefault()} onClick={() => give('new-sheet')}><Icon name="plus" size={16} /></button>}
      </div>
      <div class="sh-status">
        <span class="sh-mode">{s.ribbon ? `Alt${s.ribbon.map((l) => `, ${l}`).join('')}` : s.mode}</span>
        {leaveId && <span class="sh-leave" id={leaveId}>Shift+F6 leaves the sheet</span>}
        {missing > 0 && !t && <button type="button" class="sh-next" onMouseDown={(e) => e.preventDefault()} onClick={() => { s.nextMissing(); again(); }}>{missing} to fill in</button>}
        {sum.count > 1 && (
          <span class="sh-sums">
            {sum.average !== null && <span>Average <b>{inFormat(sum.average, look)}</b></span>}
            <span>Count <b>{sum.count}</b></span>
            {sum.sum !== null && <span>Sum <b>{inFormat(sum.sum, look)}</b></span>}
          </span>
        )}
      </div>
    </div>
  );
}
