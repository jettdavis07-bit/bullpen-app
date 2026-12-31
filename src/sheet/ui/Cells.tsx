/** The cells of one pane, and the letters and numbers along the edges. They are drawn once and kept until the sheet or the window over it changes. */
import type { JSX } from 'preact';
import { colName, isErr, type Book, type Drawn } from '~/sheet/engine';
import type { Shape } from './shape';

/** The rows and columns to draw, and which corner of the sheet the pane starts at. */
export interface Pane { rows: readonly number[]; left: number; right: number }

/** Rows are this high where fingers do the pointing. Words that would be cut off get a second line there, because a phone has no room for a wider column. */
const TWO_LINES = 36;

const side = (c: Drawn): 'left' | 'center' | 'right' => c.look.align ?? (typeof c.value === 'number' ? 'right' : typeof c.value === 'boolean' || isErr(c.value) ? 'center' : 'left');

/** A number format leaves room for a closing bracket after a positive number, so that the digits line up. A real bracket nobody sees is exactly as wide. */
function words(c: Drawn): JSX.Element | string {
  const { text, split } = c;
  if (split !== undefined) return <><span>{text.slice(0, split)}</span><span>{text.slice(split).trimEnd()}<i>)</i></span></>;
  return typeof c.value === 'number' && text.endsWith(' ') ? <>{text.trimEnd()}<i>)</i></> : text;
}

export function drawCells(book: Book, sheet: string, shape: Shape, pane: Pane, measure: (text: string, bold: boolean) => number, formulas: boolean): JSX.Element[] {
  const { rows, left, right } = pane, { digit, pad, row: high } = shape.sizes;
  if (!rows.length || right < left) return [];
  // Words from a column to the left can run over into this pane.
  const from = Math.max(0, left - 12), byRow = new Map<number, Map<number, Drawn>>();
  for (const c of book.view({ sheet, top: rows[0], bottom: rows[rows.length - 1], left: from, right: right + 12 })) { let r = byRow.get(c.row); if (!r) byRow.set(c.row, (r = new Map())); r.set(c.col, c); }
  const free = (r: Map<number, Drawn>, col: number): boolean => { const c = r.get(col); return !c || (c.value === null && !c.formula); };
  return rows.map((row) => {
    const cells = byRow.get(row), y = shape.rowY(row), full = shape.rowH(row);
    if (!cells) return <div key={row} />;
    const out: JSX.Element[] = [], roomy = high >= TWO_LINES;
    let real = false; // a row is one for whoever listens only when it has a cell of its own here
    for (const [col, c] of cells) {
      let x = shape.colX(col), w = shape.colW(col);
      if (!w) continue;
      const { look } = c, text = formulas ? book.typed({ sheet, row, col }) : c.text, where = formulas ? (look.align ?? 'left') : side(c), inside = col >= left && col <= right, wraps = !!look.wrap && full > high;
      let two = false;
      if (!wraps && (typeof c.value === 'string' || formulas)) {
        // Words run on over the empty cells next to them, as in Excel.
        const need = measure(text, !!look.bold) * digit + pad * 2 + (look.indent ?? 0) * 10;
        let a = col, b = col;
        if (where !== 'right') while (w < need && b - col < 24 && free(cells, b + 1)) { b++; w += shape.colW(b); }
        if (where !== 'left') while (w < need && a > 0 && col - a < 24 && free(cells, a - 1)) { a--; x -= shape.colW(a); w += shape.colW(a); }
        if (!inside && (b < left || a > right || !text)) continue;
        two = roomy && need > w && !formulas;
      } else if (!inside) continue;
      const ink = c.ink ?? look.ink;
      real ||= inside;
      out.push(
        <div key={col} role={inside ? 'gridcell' : undefined} aria-colindex={inside ? col + 1 : undefined} aria-hidden={inside ? undefined : true} data-at={inside ? `${colName(col)}${row + 1}` : undefined}
          class={`sh-c sh-${where}${ink ? ` ink-${ink}` : ''}${look.bold ? ' is-bold' : ''}${look.italic ? ' is-italic' : ''}${look.underline ? ' is-under' : ''}${c.split !== undefined && !formulas ? ' is-split' : ''}${text.startsWith('##') ? ' is-tight' : ''}${w > shape.colW(col) ? ' is-over' : ''}${wraps ? ' is-wrap' : ''}${two ? ' is-two' : ''}`}
          style={{ left: `${x}px`, top: `${wraps ? y : y + full - high}px`, inlineSize: `${w}px`, blockSize: `${wraps ? full : high}px`, ...(wraps && { lineHeight: `${shape.line}px` }), ...(look.indent && { [where === 'right' ? 'paddingRight' : 'paddingLeft']: `${pad + look.indent * 10}px` }) }}>
          {two ? <span>{text}</span> : formulas ? text : words(c)}
        </div>,
      );
      if (inside && (look.fill || look.top || look.bottom || look.box)) {
        out.unshift(<b key={`b${col}`} class={`sh-b${look.fill ? ` fill-${look.fill}` : ''}${look.box ? ' line-box' : ''}${look.top ? ` line-top-${look.top}` : ''}${look.bottom ? ` line-bottom-${look.bottom}` : ''}`} style={{ left: `${shape.colX(col) - 1}px`, top: `${y - 1}px`, inlineSize: `${shape.colW(col) + 1}px`, blockSize: `${full + 1}px` }} />);
      }
    }
    return <div key={row} role={real ? 'row' : undefined} aria-rowindex={real ? row + 1 : undefined}>{out}</div>;
  });
}

type Span = readonly [from: number, to: number];
/** The letters along the top. The ones over the selection stand out. */
export function ColumnHeads({ shape, cols, chosen, groups, still }: { shape: Shape; cols: readonly number[]; chosen: Span; groups: readonly (readonly [number, number, boolean?])[]; still: boolean }) {
  return (
    <>
      {cols.map((c) => (
        <div key={c} role="columnheader" aria-colindex={c + 1} data-do="col" data-i={c} class={`sh-h${c >= chosen[0] && c <= chosen[1] ? ' on' : ''}`} style={{ left: `${shape.colX(c)}px`, inlineSize: `${shape.colW(c)}px` }}>
          {groups.some(([a, b, shut]) => !shut && c >= a && c <= b) && <u />}
          {colName(c)}
          {groups.map(([a, b, shut]) => (b + 1 === c ? <button key={`${a}`} type="button" tabIndex={-1} class="sh-fold" data-do="fold" data-axis="cols" data-a={a} data-b={b} aria-label={`${shut ? 'Open' : 'Fold away'} columns ${colName(a)} to ${colName(b)}`}>{shut ? '+' : '−'}</button> : null))}
          {!still && <i class="sh-wide" data-do="wide" data-i={c} />}
        </div>
      ))}
    </>
  );
}
export function RowHeads({ shape, rows, chosen, groups }: { shape: Shape; rows: readonly number[]; chosen: Span; groups: readonly (readonly [number, number, boolean?])[] }) {
  return (
    <>
      {rows.map((r) => (
        <div key={r} role="row" aria-rowindex={r + 1} class="sh-as"><div role="rowheader" data-do="row" data-i={r} class={`sh-h${r >= chosen[0] && r <= chosen[1] ? ' on' : ''}`} style={{ top: `${shape.rowY(r)}px`, blockSize: `${shape.rowH(r)}px` }}>
          {groups.some(([a, b, shut]) => !shut && r >= a && r <= b) && <u />}
          {r + 1}
          {groups.map(([a, b, shut]) => (b + 1 === r ? <button key={`${a}`} type="button" tabIndex={-1} class="sh-fold" data-do="fold" data-axis="rows" data-a={a} data-b={b} aria-label={`${shut ? 'Open' : 'Fold away'} rows ${a + 1} to ${b + 1}`}>{shut ? '+' : '−'}</button> : null))}
        </div></div>
      ))}
    </>
  );
}
