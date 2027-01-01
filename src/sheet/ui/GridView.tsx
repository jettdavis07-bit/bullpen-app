/** The grid itself: what can be seen of the sheet, frozen panes and headers that stay put, the cell being typed in, and everything the mouse and fingers do. */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { a1, cellAt, dependents, LAST_COL, LAST_ROW, rangeOf, type Range, type Ref } from '~/sheet/engine';
import { clamp } from '~/core/num';
import { useEvent, useSize } from '~/ui/hooks';
import { CellMenu } from './CellMenu';
import { ColumnHeads, drawCells, RowHeads, type Pane } from './Cells';
import type { CommandId } from './commands';
import { Over, type Layers, type MarkOn } from './Over';
import { reveal, Shape, type Rect, type Sizes } from './shape';
import { sameSpot, type SheetState, type Spot } from './state';
import { TypingBox } from './TypingBox';
import { colored } from './typing';

interface Props {
  s: SheetState;
  label: string;
  describedBy?: string;
  marks: readonly MarkOn[];
  touch: boolean;
  mac: boolean;
  sizes: Sizes;
  keyboard: 'text' | 'decimal';
  input: { current: HTMLTextAreaElement | null };
  /** Gives the focus back to the box that is typed in. */
  focus(): void;
  /** Carries out what is chosen from the menu on the right mouse button. */
  give(id: CommandId): void;
  /** Shown right under the cell while typing: suggestions, the arguments of a function, or what is wrong. */
  under: ComponentChildren;
  /** How far down the window can be seen: on a phone the keyboard covers the rest. */
  floor: number;
  /** A sentence about the active cell, at the bottom of the grid. */
  word: ComponentChildren;
}
type Drag = { kind: 'cells' | 'cols' | 'rows' | 'fill' | 'grip'; from: Range } | { kind: 'wide'; col: number; x: number; w: number };
const NONE: Spot = { row: -1, col: -1 };
const span = (r: Omit<Range, 'sheet'>) => ({ cols: [r.left, r.right] as const, rows: [r.top, r.bottom] as const });

export function GridView({ s, label, describedBy, marks, touch, mac, sizes, keyboard, input, focus, give, under, floor, word }: Props) {
  const { book, sheet, version } = s, [ref, room] = useSize<HTMLDivElement>(), scroller = useRef<HTMLDivElement>(null), [scroll, setScroll] = useState({ x: 0, y: 0 });
  const [filling, setFilling] = useState<Range | null>(null), [pull, setPull] = useState<{ col: number; w: number } | null>(null), kept = useRef(new Map<string, { x: number; y: number }>()), formulas = s.showsFormulas, [menu, setMenu] = useState<(Rect & { covered?: boolean }) | null>(null), away = useRef(false);
  const shape = useMemo(() => new Shape(book, sheet, sizes, formulas, s.measure), [book, sheet, version, sizes, formulas, s.measure]), layout = book.layout(sheet), groups = layout.groups ?? {};
  const deepest = Math.max(book.used(sheet)?.bottom ?? 0, 99), head = { w: Math.round(String(deepest + 40).length * sizes.digit + 14 + (groups.rows?.length ? 16 : 0)), h: touch ? 28 : 23 };
  const wide = Math.max(0, room.w - head.w), high = Math.max(0, room.h - head.h);

  // On a phone only as many columns are held still as leave room for the rest of the sheet: the labels, and not always the units after them.
  let fc = shape.frozen.col;
  while (fc > 0 && shape.colX(fc) > wide * 0.55) fc--;
  const fr = shape.rowY(shape.frozen.row) > high * 0.6 ? 0 : shape.frozen.row, held = { w: shape.colX(fc), h: shape.rowY(fr) };
  const r0 = shape.rowAt(scroll.y + held.h), r1 = shape.rowAt(scroll.y + high), c0 = shape.colAt(scroll.x + held.w), c1 = shape.colAt(scroll.x + wide);
  // The window moves in steps, so that a small scroll draws nothing new.
  const top = Math.max(fr, Math.floor(r0 / 12) * 12 - 6), bottom = Math.min(LAST_ROW, Math.ceil((r1 + 1) / 12) * 12 + 6), left = Math.max(fc, Math.floor(c0 / 4) * 4 - 2), right = Math.min(LAST_COL, Math.ceil((c1 + 1) / 4) * 4 + 2);
  const end = s.block.end, last = { row: Math.min(LAST_ROW, Math.max(book.used(sheet)?.bottom ?? 0, r1, s.block.span === 'cells' ? end.row : 0, s.active.row) + 24), col: Math.min(LAST_COL, Math.max(book.used(sheet)?.right ?? 0, c1, s.block.span === 'cells' ? end.col : 0, s.active.col) + 3) };
  const full = { w: head.w + shape.colX(last.col + 1), h: head.h + shape.rowY(last.row + 1) };

  const panes = useMemo(() => {
    const rows = shape.rows(top, bottom), still = shape.rows(0, fr - 1), make = (p: Pane) => ({ pane: p, cells: drawCells(book, sheet, shape, p, s.measure, formulas) });
    return { main: make({ rows, left, right }), top: make({ rows: still, left, right }), left: make({ rows, left: 0, right: fc - 1 }), both: make({ rows: still, left: 0, right: fc - 1 }), cols: shape.cols(left, right), heldCols: shape.cols(0, fc - 1), rows, heldRows: still };
  }, [book, sheet, version, shape, formulas, top, bottom, left, right, fr, fc, s.measure]);

  // ------------------------------------------------------------------------------------------------ keeping the right part in view

  const t = s.typing, point = t?.point && t.point.sheet === sheet ? t.point.block : null, block = point ?? s.block, seen = useRef({ sheet, active: NONE, end: NONE, shown: -1, floor, wide: 0, high: 0, fr: -1, fc: -1, near: false });
  useLayoutEffect(() => {
    const el = scroller.current, was = seen.current;
    if (!el || !room.w || !room.h) return;
    // Under an open menu nothing moves: the cell would slide away from the pointer, and scrolling closes the menu. What was missed is made up for afterwards.
    if (menu) return;
    const left = away.current;
    away.current = false;
    if (was.sheet !== sheet) { kept.current.set(was.sheet, { x: el.scrollLeft, y: el.scrollTop }); const back = kept.current.get(sheet) ?? { x: 0, y: 0 }; el.scrollTo(back.x, back.y); }
    const moved = !sameSpot(was.active, s.active) || was.shown !== s.shown || was.sheet !== sheet || was.fr !== fr || was.fc !== fc, to = point ? point.end : moved && s.block.span === 'cells' && !sameSpot(s.active, s.block.anchor) ? s.active : block.end;
    // When the grid gets smaller, because a sentence appears above it or a panel opens beside it, the cell in use must not end up outside.
    if (!left && (moved || !sameSpot(was.end, block.end) || was.floor !== floor || (was.near && (was.high !== high || was.wide !== wide)))) {
      const free = floor === Infinity ? high : Math.max(held.h + sizes.row, Math.min(high, floor - el.getBoundingClientRect().top - head.h)), box = shape.rect({ top: to.row, bottom: to.row, left: to.col, right: to.col });
      if (block.span === 'cells' || block.span === 'cols') { if (to.col >= fc) el.scrollLeft = reveal(el.scrollLeft, wide, held.w, box.x, box.x + Math.min(box.w, wide - held.w)); }
      if (block.span === 'cells' || block.span === 'rows') { if (to.row >= fr) el.scrollTop = reveal(el.scrollTop, free, held.h, box.y, box.y + box.h + 4, sizes.row); }
    }
    const y = shape.rowY(to.row), x = shape.colX(to.col), near = (to.row < fr || (y >= el.scrollTop + held.h - sizes.row && y < el.scrollTop + high)) && (to.col < fc || (x >= el.scrollLeft && x < el.scrollLeft + wide));
    seen.current = { sheet, active: s.active, end: block.end, shown: s.shown, floor, wide, high, fr, fc, near };
    s.page = { rows: Math.max(2, Math.floor((high - held.h) / sizes.row)), cols: Math.max(2, shape.colAt(scroll.x + wide) - shape.colAt(scroll.x + held.w)) };
  });
  // A press elsewhere or scrolling closes the menu. The grid stays where it is then, or the press would land on another cell and the scrolling be undone.
  // This listens before Popover does, which draws the grid again before the press gets there.
  useLayoutEffect(() => {
    if (!menu) return;
    const f = (e: Event) => { if (!(e.target instanceof Element && e.target.closest('[role=menu]'))) away.current = true; };
    away.current = false;
    window.addEventListener('pointerdown', f, true); window.addEventListener('scroll', f, true);
    return () => { window.removeEventListener('pointerdown', f, true); window.removeEventListener('scroll', f, true); };
  }, [menu]);

  // ------------------------------------------------------------------------------------------------ mouse and fingers

  const drag = useRef<Drag | null>(null), pointer = useRef<{ x: number; y: number; kind: string }>({ x: 0, y: 0, kind: 'mouse' }), timer = useRef(0);
  const spotAt = (x: number, y: number): Spot => {
    const el = scroller.current!, b = el.getBoundingClientRect(), px = Math.max(0, x - b.left - head.w), py = Math.max(0, y - b.top - head.h);
    return { row: shape.rowAt(py < held.h ? py : py + el.scrollTop), col: shape.colAt(px < held.w ? px : px + el.scrollLeft) };
  };
  const follow = useEvent(() => {
    const d = drag.current, p = pointer.current;
    if (!d) return;
    if (d.kind === 'wide') { setPull({ col: d.col, w: Math.max(0, d.w + p.x - d.x) }); return; }
    const to = spotAt(p.x, p.y), f = d.from;
    if (d.kind === 'fill') {
      const down = Math.max(to.row - f.bottom, f.top - to.row, 0), across = Math.max(to.col - f.right, f.left - to.col, 0);
      setFilling(!down && !across ? null : down * sizes.row >= across * 60 ? { ...f, top: Math.min(f.top, to.row), bottom: Math.max(f.bottom, to.row) } : { ...f, left: Math.min(f.left, to.col), right: Math.max(f.right, to.col) });
    } else s.drag(d.kind === 'cols' ? { row: s.block.end.row, col: to.col } : d.kind === 'rows' ? { row: to.row, col: s.block.end.col } : to);
  });
  const release = useEvent((e: PointerEvent, done: boolean) => {
    const d = drag.current;
    clearTimeout(timer.current);
    drag.current = null;
    if (!d) return;
    if (d.kind === 'fill') { setFilling(null); if (done && filling) { s.fillTo(filling, e.ctrlKey || e.metaKey); s.told('drag-fill', 'pointer'); } }
    if (d.kind === 'wide') {
      setPull(null);
      if (done && pull && Math.abs(pull.w - d.w) > 1) { const r = s.range, many = s.block.span === 'cols' && d.col >= r.left && d.col <= r.right; s.width(many ? r.left : d.col, many ? r.right : d.col, Math.max(0, Math.round(((pull.w - sizes.pad * 2) / sizes.digit) * 100) / 100)); s.told('column-width', 'pointer'); }
    }
    if (!touch) focus();
  });
  const start = (e: PointerEvent, d: Drag) => {
    drag.current = d;
    scroller.current?.setPointerCapture?.(e.pointerId);
    clearTimeout(timer.current);
    // Holding still past the edge starts slowly after a short pause, then speeds up the further out the pointer moves.
    const tick = () => {
      if (!drag.current) return;
      const b = scroller.current?.getBoundingClientRect(), p = pointer.current;
      const over = b ? Math.max(0, p.x - (b.right - 4), (b.left + head.w) - p.x, p.y - (b.bottom - 4), (b.top + head.h) - p.y) : 0;
      if (over > 0) follow();
      timer.current = window.setTimeout(tick, over > 0 ? clamp(Math.round(240 - over * 2), 35, 220) : 120);
    };
    timer.current = window.setTimeout(tick, 250);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  const what = (e: Event) => (e.target as Element).closest<HTMLElement>('[data-do]'), pressed = useRef<{ job?: string; i: number }>({ i: 0 });
  const down = (e: PointerEvent) => {
    pointer.current = { x: e.clientX, y: e.clientY, kind: e.pointerType };
    // On a Mac a click with Ctrl is a right click, and the browser sends that message as well.
    if (e.button !== 0 || (mac && e.ctrlKey) || (e.target as Element).closest('.sh-editor')) return;
    const on = what(e), job = on?.dataset.do, i = Number(on?.dataset.i);
    pressed.current = { job, i };
    if (job === 'fold') return;
    // A finger scrolls. Its taps arrive as clicks, and only the handles are dragged.
    if (e.pointerType === 'touch' && job !== 'grip-start' && job !== 'grip-end' && job !== 'fill' && job !== 'wide') return;
    e.preventDefault();
    if (job === 'wide') start(e, { kind: 'wide', col: i, x: e.clientX, w: shape.colW(i) });
    else if (job === 'fill') start(e, { kind: 'fill', from: s.range });
    else if (job === 'grip-start' || job === 'grip-end') {
      const r = s.range, a = { row: r.top, col: r.left }, b = { row: r.bottom, col: r.right };
      s.draw(job === 'grip-end' ? { anchor: a, end: b, span: s.block.span } : { anchor: b, end: a, span: s.block.span });
      start(e, { kind: 'grip', from: r });
    } else if (job === 'col' || job === 'row') { if (s.pressHead(job === 'col' ? 'cols' : 'rows', i, e.shiftKey)) { start(e, { kind: job === 'col' ? 'cols' : 'rows', from: s.range }); if (!s.typing) s.told(job === 'col' ? 'select-column' : 'select-row', 'pointer'); } }
    else if (job === 'all') { if (!s.typing || s.settle()) { s.draw({ anchor: { row: 0, col: 0 }, end: { row: 0, col: 0 }, span: 'all' }); s.told('select-all', 'pointer'); } }
    else if (s.press(spotAt(e.clientX, e.clientY), e.shiftKey)) start(e, { kind: 'cells', from: s.range });
    if (!touch) focus();
  };
  const click = (e: MouseEvent) => {
    const on = what(e), job = on?.dataset.do;
    if (job === 'fold') { const { axis, a } = on!.dataset, g = (groups[axis as 'rows' | 'cols'] ?? []).find(([from, to]) => from === Number(a) && to === Number(on!.dataset.b)); if (g) { const shut = !g[2]; s.edit(shut ? 'Fold away' : 'Open', (ed) => ed.fold(sheet, axis as 'rows' | 'cols', g[0], g[1], shut)); s.told(shut ? 'hide-group' : 'show-group', 'pointer'); } return; }
    if (pointer.current.kind !== 'touch' || (e.target as Element).closest('.sh-editor')) return;
    if (job === 'col' || job === 'row') { s.pressHead(job === 'col' ? 'cols' : 'rows', Number(on!.dataset.i)); return; }
    if (job === 'all') { s.draw({ anchor: { row: 0, col: 0 }, end: { row: 0, col: 0 }, span: 'all' }); return; }
    if (job) return;
    const at = spotAt(e.clientX, e.clientY);
    // The first tap selects, and one more opens the cell.
    if (!s.typing && sameSpot(at, s.active) && a1(s.range) === a1(rangeOf(s.at))) { if (s.begin('edit')) { s.told('edit', 'pointer'); input.current?.focus({ preventScroll: true }); } return; }
    s.press(at);
  };
  const twice = (e: MouseEvent) => {
    if (pointer.current.kind === 'touch') return;
    // The button was held by the whole grid, so a double click arrives there and not at the corner or the edge it was meant for.
    const { job, i } = pressed.current;
    if (job === 'wide') { const r = s.range, many = s.block.span === 'cols' && i >= r.left && i <= r.right; s.fit(many ? { from: r.left, to: r.right } : { from: i, to: i }); s.told('fit-column', 'pointer'); }
    else if (job === 'fill') { s.fillAlong(); s.told('drag-fill', 'pointer'); }
    else if (!job && !s.typing && !(e.target as Element).closest('.sh-editor') && s.begin('edit')) s.told('edit', 'pointer');
    focus();
  };
  /** Whether something that is no part of the spreadsheet lies over this cell, or over the edge of the grid nearest to it when the cell is out of sight. */
  const isCovered = (cell: DOMRect): boolean => {
    const g = scroller.current!.getBoundingClientRect(), x = clamp(cell.left + cell.width / 2, g.left + 1, Math.min(g.right, innerWidth) - 1), y = clamp(cell.top + cell.height / 2, g.top + 1, Math.min(g.bottom, innerHeight) - 1);
    const hit = document.elementFromPoint?.(x, y);
    return !!hit && !hit.closest('.sh')?.contains(scroller.current);
  };
  const askMenu = (e: MouseEvent) => {
    const on = e.target as Element, editor = on.closest('.sh-editor');
    // Only a scroll bar has nothing of the sheet under the pointer.
    if (s.typing || on === e.currentTarget) return;
    // The menu key and Shift+F10 reach the box that has the focus. The mouse goes through that box, which only takes clicks while something is typed.
    if (editor) {
      e.preventDefault();
      const el = scroller.current!, open = () => { const b = editor.getBoundingClientRect(); setMenu({ x: b.left, y: b.top, w: b.width, h: b.height, covered: isCovered(b) }); };
      // The browser has just scrolled a cell that was out of sight back in, and says so in the next frame. That would close a menu that is open by then.
      if (el.scrollLeft === scroll.x && el.scrollTop === scroll.y) open(); else requestAnimationFrame(open);
      return;
    }
    if (((e as PointerEvent).pointerType || pointer.current.kind) === 'touch') return;
    e.preventDefault();
    // The left button is still down and drags.
    if (drag.current) return;
    const head = on.closest<HTMLElement>('[data-do=col], [data-do=row], [data-do=all]'), job = head?.dataset.do, i = Number(head?.dataset.i), r = s.range, { span } = s.block;
    if (job === 'all') { if (span !== 'all') { s.draw({ anchor: { row: 0, col: 0 }, end: { row: 0, col: 0 }, span: 'all' }); s.told('select-all', 'pointer'); } }
    else if (job === 'col') { if (span !== 'all' && (span !== 'cols' || i < r.left || i > r.right)) { s.pressHead('cols', i); s.told('select-column', 'pointer'); } }
    else if (job === 'row') { if (span !== 'all' && (span !== 'rows' || i < r.top || i > r.bottom)) { s.pressHead('rows', i); s.told('select-row', 'pointer'); } }
    // The handles belong to the selection, though they stick out over the cells beside it.
    else if (!what(e)) { const at = spotAt(e.clientX, e.clientY); if (at.row < r.top || at.row > r.bottom || at.col < r.left || at.col > r.right) s.press(at); }
    setMenu({ x: e.clientX, y: e.clientY, w: 0, h: 0 });
  };

  // ------------------------------------------------------------------------------------------------ what lies over the cells

  const here = <T extends { sheet: string }>(r: T): boolean => r.sheet === sheet, words = (r: Ref): boolean => typeof book.value(r) === 'string';
  const refs = t ? colored(book, t.text, t.at.sheet) : [], live = point && t?.point ? t.point : null;
  const layers: Layers = {
    range: s.range, active: s.active, quiet: !!t && t.at.sheet !== sheet,
    refs: refs.filter((r) => here(r.cells)).map((r) => ({ cells: r.cells, color: r.color, live: !!live && r.from === live.from })),
    copied: s.copied && here(s.copied.range) ? s.copied.range : null, filling,
    marks: marks.filter((m) => here(m.at)), wanted: s.wanted.filter(here).map((w) => ({ ...w, filled: book.typed(w) !== '' })),
    notes: Object.keys(layout.notes ?? {}).map((k) => cellAt(k)).filter((n) => n !== null),
    arrows: s.traces.flatMap((x) => (x.way === 'from' ? (here(x.at) ? x.blocks.filter(here).map((from) => ({ from, to: x.at })) : []) : here(x.at) ? dependents(book, x.at).filter(here).map((to) => ({ from: rangeOf(x.at), to })) : [])),
    right: (r) => !words(r) || book.look(r).align === 'right', handle: t || s.still ? null : touch ? 'grips' : 'corner',
  };
  const view: Rect = { x: scroll.x, y: scroll.y, w: wide, h: high }, chosen = layers.quiet ? { cols: [-1, -1] as const, rows: [-1, -1] as const } : span(s.range), lines = s.showsLines ? '' : ' plain';
  const paneOf = (key: 'main' | 'top' | 'left' | 'both') => {
    const p = panes[key].pane, cols = key === 'main' || key === 'top' ? panes.cols : panes.heldCols;
    return (
      <>
        {shape.bands(p.rows).map((b) => (
          <div key={b.y} class={`sh-lines${lines}`} aria-hidden="true" style={{ top: `${b.y}px`, blockSize: `${b.h}px`, inlineSize: `${shape.colX(p.right + 1)}px`, backgroundSize: `100% ${b.each}px` }}>{cols.map((c) => <i key={c} style={{ left: `${shape.colX(c + 1) - 1}px` }} />)}</div>
        ))}
        {panes[key].cells}
        <Over shape={shape} view={key === 'main' ? view : { x: key === 'top' ? scroll.x : 0, y: key === 'left' ? scroll.y : 0, w: wide, h: high }} on={layers} />
      </>
    );
  };
  const at = t?.at ?? s.at, onPage = at.sheet === sheet, x = head.w + shape.colX(at.col) + (at.col < fc ? scroll.x : 0), y = head.h + shape.rowY(at.row) + (at.row < fr ? scroll.y : 0), room2 = Math.max(shape.colW(at.col), room.w - (x - scroll.x) - 6), low = y - scroll.y + sizes.row + 250 > room.h && y - scroll.y > room.h / 2;
  const used = book.used(sheet);
  return (
    <div class="sh-grid" ref={ref} role="grid" aria-label={label} aria-describedby={describedBy} aria-rowcount={Math.max((used?.bottom ?? 0) + 1, 100)} aria-colcount={Math.max((used?.right ?? 0) + 1, 26)} aria-multiselectable="true" aria-readonly={s.still || undefined}>
      <div class="sh-scroll" ref={scroller} role="rowgroup" tabIndex={-1} onScroll={(e) => { const { scrollLeft, scrollTop } = e.currentTarget; setScroll((p) => (p.x === scrollLeft && p.y === scrollTop ? p : { x: scrollLeft, y: scrollTop })); }}
        onPointerDown={down} onPointerMove={(e) => { if (drag.current) { pointer.current = { x: e.clientX, y: e.clientY, kind: e.pointerType }; follow(); } }} onPointerUp={(e) => release(e, true)} onPointerCancel={(e) => release(e, false)} onClick={click} onDblClick={twice} onContextMenu={askMenu}
        onMouseDown={(e) => { if (!(e.target as Element).closest('.sh-editor')) e.preventDefault(); }}>
        <div class="sh-size" style={{ inlineSize: `${full.w}px`, blockSize: `${full.h}px` }}>
          <div class="sh-main" style={{ left: `${head.w}px`, top: `${head.h}px` }}>{paneOf('main')}</div>
          <div class="sh-stick to-top">
            {fr > 0 && <div class="sh-clip edge-b" style={{ left: `${head.w}px`, top: `${head.h}px`, inlineSize: `${full.w - head.w}px`, blockSize: `${held.h}px` }}>{paneOf('top')}</div>}
            <div class="sh-heads across" role="row" style={{ paddingLeft: `${head.w}px`, inlineSize: `${full.w}px`, blockSize: `${head.h}px` }}><span class="sh-zero"><ColumnHeads shape={shape} cols={panes.cols} chosen={chosen.cols} groups={groups.cols ?? []} still={s.still} /></span></div>
          </div>
          <div class="sh-stick to-left">
            {fc > 0 && <div class="sh-clip edge-r" style={{ left: `${head.w}px`, top: `${head.h}px`, inlineSize: `${held.w}px`, blockSize: `${full.h - head.h}px` }}>{paneOf('left')}</div>}
            <div class="sh-heads down" style={{ paddingTop: `${head.h}px`, inlineSize: `${head.w}px`, blockSize: `${full.h}px` }}><span class="sh-zero"><RowHeads shape={shape} rows={panes.rows} chosen={chosen.rows} groups={groups.rows ?? []} /></span></div>
          </div>
          <div class="sh-stick to-top to-left">
            {fr > 0 && fc > 0 && <div class="sh-clip edge-b edge-r" style={{ left: `${head.w}px`, top: `${head.h}px`, inlineSize: `${held.w}px`, blockSize: `${held.h}px` }}>{paneOf('both')}</div>}
            {fc > 0 && <div class="sh-heads across edge-r" role="row" style={{ left: `${head.w}px`, inlineSize: `${held.w}px`, blockSize: `${head.h}px` }}><span class="sh-zero"><ColumnHeads shape={shape} cols={panes.heldCols} chosen={chosen.cols} groups={groups.cols ?? []} still={s.still} /></span></div>}
            {fr > 0 && <div class="sh-heads down edge-b" style={{ top: `${head.h}px`, inlineSize: `${head.w}px`, blockSize: `${held.h}px` }}><span class="sh-zero"><RowHeads shape={shape} rows={panes.heldRows} chosen={chosen.rows} groups={groups.rows ?? []} /></span></div>}
            <div role="row" class="sh-as"><div role="columnheader" class="sh-as"><button type="button" tabIndex={-1} class="sh-corner" data-do="all" aria-label="Select everything" style={{ inlineSize: `${head.w}px`, blockSize: `${head.h}px` }} /></div></div>
          </div>
          {pull && <div class="sh-pull" aria-hidden="true" style={{ left: `${head.w + shape.colX(pull.col) + pull.w}px`, blockSize: `${full.h}px` }} />}
          <div role="row" class="sh-as"><div role="gridcell" class="sh-as"><div class={`sh-editor${t && onPage ? ' open' : ''}${t && !onPage ? ' away' : ''}${low ? ' low' : ''}${x - scroll.x > room.w - 320 ? ' far' : ''}`} style={{ left: `${x}px`, top: `${y}px`, minInlineSize: `${shape.colW(at.col) - 1}px`, minBlockSize: `${(shape.rowH(at.row) || sizes.row) - 1}px`, maxInlineSize: `${room2}px` }}>
            <TypingBox box={input} label={`${label}, spreadsheet`} text={t ? t.text : ''} caret={t && !t.bar ? t : null} refs={refs} trouble={t?.trouble} mode={keyboard} onInput={(text, from, to) => s.input(text, from, to)} />
            {t && !touch && under && <div class="sh-under">{under}</div>}
          </div></div></div>
        </div>
      </div>
      {word && !t && <div class="sh-word">{word}</div>}
      {menu && <CellMenu s={s} mac={mac} at={menu} covered={!!menu.covered} onClose={() => { setMenu(null); focus(); }} give={give} />}
    </div>
  );
}
