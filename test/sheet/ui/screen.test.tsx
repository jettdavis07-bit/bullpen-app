// @vitest-environment happy-dom
/** The door: what other parts of the app hand to the spreadsheet and what they get back. How it looks was checked in a browser. */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';
import { a1, Book, ref, type Range } from '~/sheet/engine';
import { command } from '~/sheet/ui/commands';
import { Sheet, type CommandId, type SheetControl, type SheetProps } from '~/sheet/ui/Sheet';
import { sheetOf } from './hands';

const MODEL = { A1: 'Year', B1: 2026, C1: 2027, A2: 'Revenue', B2: 100, C2: '=B2*1.1', A3: 'Costs', B3: 60 };
beforeAll(() => { vi.stubGlobal('ResizeObserver', class { constructor(private readonly f: (e: { contentRect: { width: number; height: number } }[]) => void) {} observe() { this.f([{ contentRect: { width: 900, height: 500 } }]); } unobserve() {} disconnect() {} }); });
afterEach(cleanup);

function open(props: Partial<SheetProps> = {}) {
  const book = props.book ?? new Book({ v: 1, sheets: [sheetOf('Model', MODEL), sheetOf('Inputs', { A1: 'Rate', B1: 0.1 })] }), control: { current: SheetControl | null } = { current: null };
  const shown = render(<Sheet book={book} label="Paying down a loan" control={control} {...props} />);
  const cell = () => screen.getByLabelText<HTMLTextAreaElement>('Paying down a loan, spreadsheet'), key = (k: string, more: KeyboardEventInit = {}) => fireEvent.keyDown(cell(), { key: k, code: k.length === 1 ? `Key${k.toUpperCase()}` : k, ...more });
  const type = (text: string) => { const el = cell(); el.value = text; el.setSelectionRange(text.length, text.length); fireEvent.input(el); }, name = () => screen.getByRole<HTMLInputElement>('textbox', { name: /^Active cell/ }).value;
  return { ...shown, book, control, cell, key, type, name, act: (f: () => void) => { f(); shown.rerender(<Sheet book={book} label="Paying down a loan" control={control} {...props} />); } };
}

describe('the spreadsheet on a page', () => {
  it('is a grid with a name, counts, and cells that say where they are', () => {
    open();
    const grid = screen.getByRole('grid', { name: 'Paying down a loan' });
    expect(Number(grid.getAttribute('aria-rowcount'))).toBeGreaterThanOrEqual(3);
    expect(grid.getAttribute('aria-colcount')).toBe('26');
    expect(grid.querySelector('[data-at=C2]')?.textContent).toBe('110');
    expect(grid.querySelector('[data-at=C2]')?.getAttribute('aria-colindex')).toBe('3');
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Model');
  });
  it('gives a label that would be cut off a second line where fingers do the pointing, and only there', () => {
    const long = { A1: 'Production and property tax', B1: 7, A2: 'Costs', B2: 60, A3: 'Words that run on over the empty cell next to them' }, make = () => new Book({ v: 1, sheets: [sheetOf('Model', long)] });
    const two = (c: Element) => [...c.querySelectorAll('.is-two')].map((e) => e.textContent);
    expect(two(open({ book: make() }).container)).toEqual([]);
    cleanup();
    const real = window.matchMedia;
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('coarse'), media: q, addEventListener: () => {}, removeEventListener: () => {} }));
    onTestFinished(() => { vi.stubGlobal('matchMedia', real); });
    expect(two(open({ book: make() }).container)).toEqual([long.A1]);
  });
  it('has one place that Tab can reach in the grid', () => { const { container } = open(); expect([...container.querySelectorAll<HTMLElement>('.sh-grid [tabindex], .sh-grid textarea, .sh-grid button')].filter((e) => e.tabIndex >= 0).map((e) => e.tagName)).toEqual(['TEXTAREA']); });
  it('types into the active cell and tells what was done', () => {
    const told: string[] = [], chosen: string[] = [], { type, key, book, name } = open({ onCommand: (c) => told.push(`${c.id} ${c.by} ${a1(c.range)}`), onSelect: (r) => chosen.push(a1(r)) });
    key('ArrowRight'); key('ArrowDown', { shiftKey: true });
    expect(name()).toBe('B1:B2');
    key('ArrowDown');
    type('75'); key('Enter');
    expect(book.typed(ref('B2', 'Model'))).toBe('75');
    expect(told).toEqual(['right keys B1', 'select-down keys B1:B2', 'down keys B2', 'enter keys B3']);
    expect(chosen).toEqual(['B1', 'B1:B2', 'B2', 'B3']);
  });
  it('knows Alt held down with another key from Alt on its own, which opens the letters', () => {
    const { container, cell, key, book } = open(), up = (k: string) => fireEvent.keyUp(cell(), { key: k }), open_ = () => !!container.querySelector('.sh-letters');
    key('ArrowRight'); key('ArrowDown', { ctrlKey: true }); key('ArrowDown');
    // A keyboard sends Alt first and the other key after it.
    key('Alt', { altKey: true }); expect(open_()).toBe(false);
    key('=', { code: 'Equal', altKey: true }); up('='); up('Alt');
    expect([open_(), cell().value]).toEqual([false, '=SUM(B1:B3)']);
    key('Enter');
    expect(book.typed(ref('B4', 'Model'))).toBe('=SUM(B1:B3)');
    key('Alt', { altKey: true }); key('PageDown', { altKey: true }); up('PageDown'); up('Alt'); expect(open_()).toBe(false);
    // Ctrl first, then Alt, and nothing after it.
    key('Control', { ctrlKey: true }); key('Alt', { ctrlKey: true, altKey: true }); up('Alt'); up('Control'); expect(open_()).toBe(false);
    // Alt with Tab goes to another window, and Alt is let go over there or on the way back.
    key('Alt', { altKey: true }); fireEvent.blur(window); up('Alt'); expect(open_()).toBe(false);
    key('Alt', { altKey: true }); up('Alt'); expect(open_()).toBe(true);
    key('Alt', { altKey: true }); up('Alt'); expect(open_()).toBe(false);
  });
  it('pastes values with Ctrl+Shift+V, and what another program copied since when there is something', () => {
    const told: string[] = [], { cell, key, book } = open({ onCommand: (c) => told.push(c.id) }), clip = { text: '' };
    const send = (type: 'copy' | 'paste') => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { clipboardData: { getData: () => clip.text, setData: (kind: string, t: string) => { if (kind === 'text/plain') clip.text = t; } } }); fireEvent(cell(), e); };
    // The browser sends "paste" only for a key that the page has left to it.
    const paste = () => { if (key('v', { ctrlKey: true, shiftKey: true })) send('paste'); }, at = (a: string) => book.typed(ref(a, 'Model'));
    key('ArrowRight'); key('ArrowRight'); key('ArrowDown'); send('copy');
    key('ArrowDown'); paste(); expect(at('C3')).toBe('110');
    fireEvent.blur(window);
    key('ArrowDown'); paste(); expect(at('C4')).toBe('110');
    clip.text = '99';
    key('ArrowDown'); paste(); expect(at('C5')).toBe('99');
    expect(told.filter((id) => /copy|paste/.test(id))).toEqual(['copy', 'paste-values', 'paste-values', 'paste']);
  });
  it('leaves Cmd+Shift+V to a Mac browser that pastes with it, and does it by itself in Safari', () => {
    const is = (platform: string, vendor: string) => { for (const [k, v] of Object.entries({ platform, vendor })) Object.defineProperty(navigator, k, { value: v, configurable: true }); }, was = [navigator.platform, navigator.vendor] as const;
    try {
      const left = ['Google Inc.', 'Apple Computer, Inc.'].map((vendor) => { is('MacIntel', vendor); const { key, unmount } = open(), yes = key('v', { metaKey: true, shiftKey: true }); unmount(); return yes; });
      expect(left).toEqual([true, false]);
    } finally { is(...was); }
  });
  it('leaves keys that are not its own to the page', () => { const { key } = open(); expect([key('p', { ctrlKey: true }), key('F12'), key('d', { ctrlKey: true })]).toEqual([true, true, false]); });
});

describe('the control', () => {
  it('goes to a sheet and selects', () => {
    const { control, act, name } = open();
    act(() => control.current!.select(ref('B1', 'Inputs')));
    expect([name(), screen.getByRole('tab', { selected: true }).textContent]).toEqual(['B1', 'Inputs']);
    const r: Range = { sheet: 'Model', top: 0, left: 0, bottom: 1, right: 1 };
    act(() => control.current!.select(r));
    expect(name()).toBe('A1:B2');
  });
  it('gives any command, and says it came from a menu', () => {
    const told: string[] = [], { control, act, book } = open({ onCommand: (c) => told.push(`${c.id} ${c.by}`) });
    act(() => control.current!.run('bold'));
    expect([book.look(ref('A1', 'Model')).bold, told]).toEqual([true, ['bold menu']]);
  });
  it('copies and pastes from the menu too, with the formulas moving along', () => {
    const told: string[] = [], { control, act, book } = open({ onCommand: (c) => told.push(`${c.id} ${c.by} ${a1(c.range)}`) }), pick = (name: RegExp) => { fireEvent.click(screen.getByRole('button', { name: 'More' })); fireEvent.click(screen.getByRole('menuitem', { name })); };
    act(() => control.current!.select(ref('C2', 'Model')));
    pick(/^Copy Ctrl/);
    act(() => control.current!.select(ref('C3', 'Model')));
    pick(/^Paste Ctrl/);
    expect(book.typed(ref('C3', 'Model'))).toBe('=B3*1.1');
    expect(told).toEqual(['copy menu C2', 'paste menu C3']);
  });
  it('puts down what is being typed, and says when it cannot be read', () => {
    const { control, type, book, act } = open();
    act(() => control.current!.select(ref('C3', 'Model')));
    type('=B3*');
    let ok = true;
    act(() => { ok = control.current!.settle(); });
    expect([ok, book.typed(ref('C3', 'Model'))]).toEqual([false, '']);
    expect(screen.getByRole('alert').textContent).toMatch(/\.$/);
    type('=B3*2');
    act(() => { ok = control.current!.settle(); });
    expect([ok, book.value(ref('C3', 'Model'))]).toEqual([true, 120]);
    expect(control.current!.settle()).toBe(true);
  });
  it('is taken back when the spreadsheet leaves the page', () => { const { control, unmount } = open(); expect(control.current).not.toBeNull(); unmount(); expect(control.current).toBeNull(); });
});

describe('what a task hangs on it', () => {
  it('shows the sentence of a mark when its cell is selected', () => {
    const { control, act, container } = open({ marks: [{ at: ref('B2', 'Model'), look: 'wrong', say: 'Revenue grows from last year, so this is 110.0.' }, { at: ref('B3', 'Model'), look: 'right', say: 'Right.' }] }), line = () => container.querySelector('.sh-line')?.textContent;
    expect(line()).toBe('');
    act(() => control.current!.select(ref('B2', 'Model')));
    expect(line()).toBe('Revenue grows from last year, so this is 110.0.');
    expect(container.querySelector('.pen-note-red')).not.toBeNull();
    act(() => control.current!.select(ref('B3', 'Model')));
    expect(container.querySelector('.pen-note-green')?.textContent).toBe('Right.');
  });
  it('marks the wanted cells until something is in them', () => {
    const { control, act, type, key, container } = open({ wanted: [ref('C3', 'Model'), ref('D3', 'Model')] }), left = () => container.querySelectorAll('.sh-want').length;
    expect([left(), screen.queryAllByRole('button', { name: '2 to fill in' }).length]).toEqual([2, 1]);
    act(() => control.current!.select(ref('C3', 'Model')));
    type('5'); key('Enter');
    expect(left()).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: '1 to fill in' }));
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: /^Active cell/ }).value).toBe('D3');
  });
  it('changes nothing when it is still, and has no tools for it', () => {
    const { type, key, book } = open({ still: true });
    type('5'); key('Enter');
    expect(book.typed(ref('A1', 'Model'))).toBe('Year');
    expect(screen.queryByRole('button', { name: /^Bold/ })).toBeNull();
    expect(screen.getByRole('grid').getAttribute('aria-readonly')).toBe('true');
  });
  it('puts tools of its own at the end of the toolbar', () => { open({ tools: <button type="button">Check</button> }); expect(screen.getByRole('toolbar').lastElementChild?.textContent).toBe('Check'); });
  it('goes to an address typed into the name box, and names a selection', () => {
    const { book, name } = open(), box = () => screen.getByRole<HTMLInputElement>('textbox', { name: /^Active cell/ }), put = (text: string) => { fireEvent.focus(box()); box().value = text; fireEvent.input(box()); fireEvent.keyDown(box(), { key: 'Enter' }); };
    put('B2'); expect(name()).toBe('B2');
    put('sales'); expect(book.names()).toEqual({ sales: 'Model!$B$2' });
    expect(name()).toBe('sales');
    put('2 words'); expect(screen.getByRole('alert').textContent).toMatch(/no cell of this sheet/);
  });
});

describe('the menu on the right mouse button', () => {
  const NAME = 'What to do with the cells', menu = () => screen.queryByRole('menu', { name: NAME }), items = () => [...menu()!.querySelectorAll('[role=menuitem] > span')].map((e) => e.firstChild!.textContent);
  const names = (ids: string) => ids.split(' ').map((id) => command(id as CommandId).name);
  /** Without a page that is laid out the grid starts at 0, 0, so the pointer can be put anywhere on it. Column B begins after the row numbers and column A. */
  const over = (at: string) => { const el = document.querySelector<HTMLElement>(`.sh-grid ${at}`)!, clip = document.querySelector<HTMLElement>('.sh-main')!, px = (v: string) => parseFloat(v) || 0; return { el, clientX: px(clip.style.left) + px(el.style.left) + 4, clientY: px(clip.style.top) + px(el.style.top) + 4 }; };
  /** Brings back whether the browser would still open its own menu. */
  const right = (at: string, more: PointerEventInit = {}) => { const { el, ...where } = over(at); fireEvent.pointerDown(el, { button: 2, pointerType: 'mouse', ...where, ...more }); return fireEvent.contextMenu(el, { button: 2, ...where }); };
  const at = (address: string) => `[data-at=${address}]`, col = (i: number) => `[data-do=col][data-i="${i}"]`, row = (i: number) => `[data-do=row][data-i="${i}"]`;

  it('selects the cell under the pointer first, and leaves a selection alone when the pointer is inside it', () => {
    const { control, act, name } = open();
    expect(right(at('C2'))).toBe(false);
    expect([name(), !!menu()]).toEqual(['C2', true]);
    act(() => control.current!.select({ sheet: 'Model', top: 0, left: 1, bottom: 2, right: 2 }));
    right(at('C2')); expect(name()).toBe('B1:C3');
    right(at('A2')); expect(name()).toBe('A2');
  });
  it('selects a column or a row the same way', () => {
    const told: string[] = [], { name, key } = open({ onCommand: (c) => told.push(`${c.id} ${c.by}`) });
    right(col(1)); expect(name()).toBe('B:B');
    key('ArrowRight', { shiftKey: true }); expect(name()).toBe('B:C');
    told.length = 0;
    right(col(2)); expect([name(), told]).toEqual(['B:C', []]);
    right(at('B2')); expect(name()).toBe('B:C');
    right(row(1)); expect([name(), told]).toEqual(['2:2', ['select-row pointer']]);
    right(col(0)); expect(name()).toBe('A:A');
  });
  it('offers what fits the selection, each with its key', () => {
    open();
    right(at('B2')); expect(items()).toEqual(names('copy cut paste paste-special insert-row insert-column delete-row delete-column clear note format-cells'));
    expect(screen.getByRole('menuitem', { name: /^Copy/ }).querySelector('small')?.textContent).toBe('Ctrl+C');
    right(col(1)); expect(items()).toEqual(names('copy cut paste paste-special insert-column delete-column clear format-cells column-width fit-column'));
    right(row(1)); expect(items()).toEqual(names('copy cut paste paste-special insert-row delete-row clear format-cells'));
    right('[data-do=all]'); expect(items()).toEqual(names('copy paste clear format-cells'));
    right(at('B2')); expect(items()).toEqual(names('copy paste clear format-cells'));
  });
  it('offers only looking on a sheet that is still, whatever is selected', () => {
    open({ still: true });
    for (const where of [at('B2'), col(1), row(1), '[data-do=all]']) { right(where); expect(items()).toEqual(names('copy steps trace-sources trace-readers')); }
  });
  it('gives the command that is chosen, closes, and hands the focus back', () => {
    const told: string[] = [], { book, cell } = open({ onCommand: (c) => told.push(`${c.id} ${c.by} ${a1(c.range)}`) });
    right(at('B2'));
    fireEvent.click(screen.getByRole('menuitem', { name: /^Empty the cells/ }));
    expect([book.typed(ref('B2', 'Model')), told, menu()]).toEqual(['', ['clear menu B2'], null]);
    expect(document.activeElement).toBe(cell());
  });
  it('closes with Escape, and the arrow keys move the cell again', async () => {
    const { cell, key, name } = open();
    right(at('B2'));
    await waitFor(() => expect(menu()!.contains(document.activeElement)).toBe(true));
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect([menu(), document.activeElement === cell()]).toEqual([null, true]);
    key('ArrowDown'); expect(name()).toBe('B3');
  });
  it('leaves the click to the browser while something is being typed', () => {
    const { type, cell, book, name } = open();
    type('75');
    expect([right(at('B2')), fireEvent.contextMenu(cell())]).toEqual([true, true]);
    expect([menu(), name(), cell().value, book.typed(ref('A1', 'Model'))]).toEqual([null, 'A1', '75', 'Year']);
  });
  it('stays shut for a finger that is held down', () => {
    const { name } = open();
    expect([right(at('B2'), { button: 0, pointerType: 'touch' }), menu(), name()]).toEqual([true, null, 'A1']);
  });
  it('opens from the keyboard at the active cell, and the selection stays', () => {
    const { control, act, name, cell } = open();
    act(() => control.current!.select({ sheet: 'Model', top: 1, left: 1, bottom: 2, right: 2 }));
    expect(fireEvent.contextMenu(cell())).toBe(false);
    expect([name(), items().length]).toEqual(['B2:C3', 11]);
  });
  it('keeps the selection when a Mac is clicked with Ctrl, which is its right click', () => {
    const was = navigator.platform;
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel', configurable: true });
    try {
      const { control, act, name } = open();
      act(() => control.current!.select({ sheet: 'Model', top: 0, left: 1, bottom: 2, right: 2 }));
      right(at('C2'), { button: 0, ctrlKey: true });
      expect([name(), !!menu()]).toEqual(['B1:C3', true]);
    } finally { Object.defineProperty(navigator, 'platform', { value: was, configurable: true }); }
  });
  it('opens from the keyboard after the browser has scrolled the cell back into view', async () => {
    const { cell, container } = open(), scroller = container.querySelector<HTMLElement>('.sh-scroll')!;
    // The place changes at once, and the message about it comes with the next frame.
    scroller.scrollTop = 48;
    fireEvent.contextMenu(cell());
    expect(menu()).toBeNull();
    fireEvent.scroll(scroller);
    await waitFor(() => expect(menu()).not.toBeNull());
  });
  it('leaves a scroll bar of the grid to the browser', () => {
    const { container, name } = open();
    expect([fireEvent.contextMenu(container.querySelector('.sh-scroll')!, { button: 2, clientX: 300, clientY: 60 }), menu(), name()]).toEqual([true, null, 'A1']);
  });
  it('takes keys and no mouse while something lies over the grid, as the shield of the keyboard trainer does', () => {
    const { cell, book, container } = open(), shield = document.createElement('div'), typed = () => book.typed(ref('A1', 'Model')), item = () => screen.getByRole('menuitem', { name: /^Empty the cells/ }), lies = (over: Element) => { document.elementFromPoint = () => over; };
    document.body.append(shield);
    try {
      lies(shield);
      fireEvent.contextMenu(cell());
      // A mouse counts its clicks in `detail`. A click made by Enter or Space has none.
      expect(fireEvent.mouseDown(item())).toBe(false);
      fireEvent.click(item(), { detail: 1 });
      expect([typed(), !!menu()]).toEqual(['Year', true]);
      fireEvent.click(item(), { detail: 0 });
      expect([typed(), menu()]).toEqual(['', null]);
      act(() => { book.undo(); });
      lies(container.querySelector('.sh-main')!);
      fireEvent.contextMenu(cell());
      fireEvent.click(item(), { detail: 1 });
      expect([typed(), menu()]).toEqual(['', null]);
    } finally { shield.remove(); Reflect.deleteProperty(document, 'elementFromPoint'); }
  });
  it('shows a cell that was cut off once the menu has closed, but not after a press elsewhere or scrolling', async () => {
    const wide = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(900), high = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(500);
    onTestFinished(() => { wide.mockRestore(); high.mockRestore(); });
    const { container, name } = open(), scroller = container.querySelector<HTMLElement>('.sh-scroll')!, main = container.querySelector('.sh-main')!, press = (clientY: number) => fireEvent.contextMenu(main, { button: 2, clientX: 100, clientY });
    // Rows of 24 under a heading of 23 in a grid of 500: row 20 is the last one, and its foot is cut off.
    press(484);
    expect([name(), !!menu(), scroller.scrollTop]).toEqual(['A20', true, 0]);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    await waitFor(() => expect(menu()).toBeNull());
    expect(scroller.scrollTop).toBeGreaterThan(0);
    scroller.scrollTop = 0; fireEvent.scroll(scroller);
    // A press elsewhere closes it too, and has to land on the cell that was under the pointer.
    press(30); fireEvent.keyDown(document.body, { key: 'Escape' }); press(484);
    await waitFor(() => expect(menu()!.contains(document.activeElement)).toBe(true));
    fireEvent.pointerDown(document.body, { button: 2 });
    await waitFor(() => expect(menu()).toBeNull());
    expect([name(), scroller.scrollTop]).toEqual(['A20', 0]);
    press(30); expect(name()).toBe('A1');
    await waitFor(() => expect(menu()!.contains(document.activeElement)).toBe(true));
    scroller.scrollTop = 200; fireEvent.scroll(scroller);
    await waitFor(() => expect(menu()).toBeNull());
    expect(scroller.scrollTop).toBe(200);
  });
});
