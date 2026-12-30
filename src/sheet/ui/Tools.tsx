/** The buttons along the top: few of them, because the keys are what somebody is here to learn. Everything else sits in one menu, with its key beside it. */
import type { ComponentChildren } from 'preact';
import { show, STANDARD_WIDTH, type Ink } from '~/sheet/engine';
import { IconButton, Menu, type MenuItem } from '~/ui/controls';
import { command, type CommandId } from './commands';
import { FORMATS, formatName } from './formats';
import { keysShown } from './says';
import type { SheetState } from './state';

const MORE: readonly (readonly [title: string, ids: readonly CommandId[]])[] = [
  ['Cells', ['copy', 'cut', 'paste', 'paste-special', 'sum', 'fill-down', 'fill-right', 'fill-color', 'line-above', 'total-lines', 'format-cells', 'note', 'clear', 'clear-looks']],
  ['Rows, columns and sheets', ['insert-row', 'insert-column', 'delete-row', 'delete-column', 'fit-column', 'column-width', 'group', 'ungroup', 'freeze', 'gridlines', 'new-sheet', 'rename-sheet', 'delete-sheet']],
  ['Checking', ['formulas', 'steps', 'trace-sources', 'trace-readers', 'untrace', 'table', 'seek', 'keys']],
];
const INKS: readonly { ink: Ink | undefined; id: CommandId }[] = [{ ink: 'blue', id: 'ink-blue' }, { ink: undefined, id: 'ink-black' }, { ink: 'green', id: 'ink-green' }];

interface Props { s: SheetState; mac: boolean; touch: boolean; narrow: boolean; tools?: ComponentChildren; give(id: CommandId): void; again(): void }
export function Tools({ s, mac, touch, narrow, tools, give, again }: Props) {
  const { book, still } = s, look = book.look(s.at), tip = (id: CommandId): string => { const k = keysShown(id, mac); return `${command(id).name}${k ? ` (${k})` : ''}`; };
  const item = (id: CommandId): MenuItem => ({ label: command(id).name, note: touch ? undefined : keysShown(id, mac) || undefined, onClick: () => give(id) });
  const few = (id: CommandId, face: ComponentChildren, on?: boolean) => <button type="button" class="sh-tool" aria-label={command(id).name} title={tip(id)} aria-pressed={on} disabled={still} onClick={() => give(id)}>{face}</button>;
  return (
    <div class="sh-tools" role="toolbar" aria-label="Spreadsheet tools">
      <IconButton icon="undo" label={tip('undo')} disabled={still || !book.canUndo} onClick={() => give('undo')} />
      <IconButton icon="redo" label={tip('redo')} disabled={still || !book.canRedo} onClick={() => give('redo')} />
      {!still && (
        <>
          <hr />
          <Menu label="Number format" align="start" items={FORMATS.map((f) => ({ label: f.name, note: show(f.sample, f.num, STANDARD_WIDTH + 4).text.trim(), checked: f.num === look.num, onClick: () => { s.style({ num: f.num }, f.name); s.told('format-cells', 'menu'); again(); } }))}><span class="sh-format">{formatName(look.num)}</span></Menu>
          {!narrow && few('fewer-decimals', <span aria-hidden="true">.0<small>less</small></span>)}
          {!narrow && few('more-decimals', <span aria-hidden="true">.00<small>more</small></span>)}
          <hr />
          {few('bold', <b aria-hidden="true">B</b>, !!look.bold)}
          <Menu label="Color of the numbers" align="start" items={INKS.map((k) => ({ label: command(k.id).name, checked: (look.ink ?? undefined) === k.ink || (!k.ink && look.ink === 'black'), onClick: () => give(k.id) }))}><span class={`sh-ink ink-${look.ink ?? 'black'}`} aria-hidden="true">A</span></Menu>
          <hr />
        </>
      )}
      <Menu label="More" align={narrow ? 'end' : 'start'} items={still ? [item('copy'), item('formulas'), item('steps'), item('trace-sources'), item('trace-readers'), item('untrace'), item('keys')] : [...(narrow ? [item('fewer-decimals'), item('more-decimals')] : []), ...MORE.flatMap(([, ids]) => ids.map(item))]} />
      {tools && <div class="sh-own">{tools}</div>}
    </div>
  );
}
