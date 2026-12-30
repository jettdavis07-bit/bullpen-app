/**
 * The missions of the keyboard trainer. Each way is played key by key, for Windows and for a Mac: the goal has to be out of reach until the last key and
 * reached with it. That keeps the count of presses honest, and it shows that the mission can be done at all.
 */
import { describe, expect, it } from 'vitest';
import { chapters, mission, missions, reached, slipOf, type Mission, type Step } from '~/keys/missions';
import { counter, keysOf, linesOf, par, shortest, tapsOf, withKeys } from '~/keys/ways';
import { a1, Book, ref } from '~/sheet/engine';
import { command, commands, type CommandId } from '~/sheet/ui/commands';
import { SheetState } from '~/sheet/ui/state';
import { problems } from '../helpers/text';
import { hit, play, pressOf } from '../sheet/ui/hands';

export function begin(m: Mission): SheetState {
  const book = new Book(m.book()), s = new SheetState(book);
  s.select(ref(m.from, book.sheets()[0]));
  return s;
}
/** Carries out one step and calls `after` with every press. */
export function take(s: SheetState, step: Step, mac: boolean, after: (key: string) => void = () => {}): void {
  const taps = tapsOf(step, mac);
  if (typeof step === 'object' && 'window' in step) {
    expect(s.ask).toEqual({ kind: 'window', name: 'go-to' });
    for (const t of taps.slice(0, -1)) after(t.key);
    expect(s.goTo(step.window)).toBe(true); s.shut(); after('Enter');
    return;
  }
  for (const t of taps) { hit(s, t.char === ' ' ? 'Space' : t.key, mac); after(t.key); }
}
const each = missions.map((m) => [m.id, m] as const);

describe.each([['Windows', false], ['a Mac', true]] as const)('the shortest way on %s', (_, mac) => {
  it.each(each)('%s: gets there with the last key and not before', (id, m) => {
    const s = begin(m);
    expect(reached(m, s), `${id} is done before it starts`).toBe(false);
    let n = 0; const total = par(m, mac), early: number[] = [], told: string[] = [];
    for (const step of m.way) take(s, step, mac, () => { n++; if (n < total && reached(m, s)) early.push(n); const slip = slipOf(m, s); if (slip) told.push(`${n}: ${slip}`); });
    expect(told, `${id} complains about the right way`).toEqual([]);
    expect(n).toBe(total);
    expect(early, `${id} is done after ${early[0]} of ${total}`).toEqual([]);
    expect(reached(m, s), `${id}: ${a1(s.at, { sheet: true })}, ${a1(s.range)}, ${s.say ?? ''}`).toBe(true);
    expect(s.typing, id).toBeNull();
    expect(s.ask, id).toBeNull();
  });
});

describe('the list of missions', () => {
  it('has enough of them, in every chapter, each with its own name', () => {
    expect(missions.length).toBeGreaterThanOrEqual(35);
    expect(new Set(missions.map((m) => m.id)).size).toBe(missions.length);
    expect(new Set(missions.map((m) => m.title)).size).toBe(missions.length);
    for (const c of chapters) expect(missions.filter((m) => m.chapter === c.id).length, c.id).toBeGreaterThanOrEqual(3);
    for (const m of missions) expect(chapters.some((c) => c.id === m.chapter), m.id).toBe(true);
    expect(mission('edge')?.title).toBe('The last price');
    expect(mission('nothing')).toBeUndefined();
  });
  it('keeps the missions of a chapter together, in the order of the chapters', () => {
    const order = missions.map((m) => chapters.findIndex((c) => c.id === m.chapter));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });
  it('writes plainly', () => {
    const bad: string[] = [];
    for (const c of chapters) for (const t of [c.name, c.about]) bad.push(...problems(t).map((p) => `${c.id}: ${p}`));
    expect(problems(withKeys(spilled, false))).toEqual([]);
    for (const mac of [false, true]) for (const m of missions) for (const t of [m.title, m.say, m.after, ...(m.tip ? [m.tip] : []), ...(m.slips ?? []).map((x) => x.say)]) {
      for (const [, id] of t.matchAll(/\{([^}]*)\}/g)) expect(command(id as CommandId), `${m.id} names {${id}}`).toBeDefined();
      bad.push(...problems(withKeys(t, mac)).map((p) => `${m.id}: ${p}`));
    }
    expect(bad).toEqual([]);
    for (const m of missions) { expect(m.title.length, m.id).toBeLessThan(40); expect(m.title, m.id).not.toMatch(/\.$/); expect(m.say.length, m.id).toBeLessThan(210); expect(m.after.length, m.id).toBeLessThan(330); }
  });
  it('teaches keys that the way really uses', () => {
    // EBITDA has two good ways, and the text beside it names both.
    for (const m of missions) for (const k of m.keys) if (m.id !== 'ebitda' || k !== 'fill-right') expect(m.way, `${m.id} teaches ${k}`).toContain(k);
  });
  it('starts on a page without errors', () => {
    for (const m of missions) {
      const book = new Book(m.book());
      for (const sheet of book.sheets()) for (const { at } of book.cells(sheet)) { const shown = book.text(at); expect(/^#(REF|NAME|VALUE|N\/A)/.test(shown), `${m.id} ${a1(at)} shows ${shown}`).toBe(false); }
    }
  });
});

describe('the keys of a way', () => {
  it('never asks for a key that the browser keeps, or for one that is not there', () => {
    for (const mac of [false, true]) for (const c of commands) if (!c.noKey) expect(keysOf(c.id, mac).length, `${c.id} ${mac}`).toBeGreaterThan(0);
    expect(shortest('next-sheet', false)).toBe('Ctrl+Alt+PageDown');
    expect(keysOf('dollars', true)).not.toContain('Cmd+T');
  });
  it('takes the shortest key, and the better known one when two are as short', () => {
    expect(shortest('paste-values', false)).toBe('Ctrl+Shift+V');
    expect(shortest('percent', false)).toBe('Ctrl+Shift+5');
    expect(shortest('go-to', false)).toBe('F5');
    expect(shortest('fit-column', false)).toBe('Alt, H, O, I');
    expect(shortest('fit-column', true)).toBe('Alt, H, O, I');
    expect(shortest('line-above', true)).toBe('Cmd+Option+Up');
  });
  it('puts the keys of this computer into a text', () => {
    expect(withKeys('Undo it with {undo}.', false)).toBe('Undo it with `Ctrl+Z`.');
    expect(withKeys('{fit-column} and {paste-values}', true)).toBe('`Alt, H, O, I` and `⌘ ⇧ V`');
  });
  it('counts a ribbon walk by its letters and typing by its characters', () => {
    expect(par({ way: ['line-above'] }, false)).toBe(4);
    expect(par({ way: ['line-above'] }, true)).toBe(1);
    expect(par({ way: [{ type: '6%' }, 'fill-selection'] }, false)).toBe(3);
    expect(par({ way: ['go-to', { window: 'C61' }] }, false)).toBe(5);
    expect(par({ way: ['ink', { pick: 'B' }] }, false)).toBe(6);
  });
  it('writes the same key once, with how often it is pressed', () => {
    expect(linesOf({ way: ['select-right', 'select-right', 'fill-right'] }, false)).toEqual([{ keys: 'Shift+Right', says: 'One column more, to the right', times: 2 }, { keys: 'Ctrl+R', says: 'Copy right from the first column', times: 1 }]);
    expect(linesOf({ way: ['go-to', { window: 'C61' }] }, false)).toEqual([{ keys: 'F5', says: 'Go to a cell by its address or name', times: 1 }, { text: 'C61', enter: true, says: 'Type it into the box', times: 1 }]);
    expect(linesOf({ way: ['ink', { pick: 'B' }] }, true).map((l) => l.keys ?? l.text)).toEqual(['Alt, H, F, C', 'B']);
  });
  it('counts what a person presses the same way', () => {
    const presses = (line: string): string[] => {
      const c = counter(), out: string[] = [];
      // Holding a key for another one: the key that is held goes down first and comes up last.
      for (const word of line.split(' ')) {
        const e = { ...pressOf(word), repeat: false };
        if (word !== 'Alt' && e.altKey) out.push(...c.down({ ...pressOf('Alt'), repeat: false }));
        out.push(...c.down(e));
        if (word === 'Alt' || e.altKey) out.push(...c.up({ key: 'Alt' }));
      }
      return out;
    };
    expect(presses('Ctrl+Down Ctrl+Right')).toEqual(['Ctrl+Down', 'Ctrl+Right']);
    expect(presses('Alt h o i')).toEqual(['Alt', 'H', 'O', 'I']);
    expect(presses('Alt+h o i')).toEqual(['Alt', 'H', 'O', 'I']);
    expect(presses('Alt+= Enter')).toEqual(['Alt+=', 'Enter']);
    expect(presses('Alt+Shift+Right')).toEqual(['Alt+Shift+Right']);
    expect(counter().down({ ...pressOf('Down'), key: 'Shift', repeat: false })).toEqual([]);
  });
});

const spilled = (() => { const m = mission('across')!, s = begin(m); play(s, 'Ctrl+Shift+End Ctrl+R'); return slipOf(m, s)!; })();
/** Mission, the keys somebody presses by mistake, and how the sentence about it begins. */
const SLIPS: [id: string, line: string, says: string][] = [
  ['edge', 'Left Ctrl+Down', 'This is the last week'],
  ['line', 'Shift+Space', 'That is the whole row'],
  ['line', 'Left Ctrl+Shift+Right', 'The name of the line'],
  ['numbers', 'Ctrl+A', 'That is the whole table'],
  ['numbers', 'Ctrl+Shift+End', 'The median came along'],
  ['block', 'Ctrl+A Ctrl+A', 'That is the whole sheet'],
  ['point', '37.8 Enter', 'The number is right, but'],
  ['point', '=b6-b5 Enter', 'That is the cost less'],
  ['sum', '44.1 Enter', 'The number is right, but'],
  ['sum', '=sum(b4:b8) Enter', 'This leaves something out'],
  ['part', '87.78 Enter', 'The number is right, but'],
  ['hold', '3.6 Enter', 'The number is right, but'],
  ['hold', '=b5*b2 Enter', 'The tax is right, but'],
  ['hold', '=$b$5*$b$2 Enter', 'Now both cells are held'],
  ['across', 'Ctrl+Shift+Right Ctrl+R', 'This ran to the last column'],
  ['down', 'Ctrl+Shift+Down Ctrl+D', 'This ran to the bottom'],
  ['down', 'Ctrl+Shift+End Ctrl+D', 'This went on past the last week'],
  ['across', 'Ctrl+Shift+End Ctrl+R', 'That worked, but it also changed'],
  ['total', 'Ctrl+Shift+Right Ctrl+b Alt h b p Dallas Enter', 'That worked, but it also changed'],
  ['everywhere', 'Ctrl+Shift+Right 6% Ctrl+Enter', 'This ran to the last column'],
  ['everywhere', '6% Enter', 'Only the first year'],
  ['again', 'Alt h b o', 'This line is below'],
  ['again', 'Alt h b p Down Down F4', 'Denver is a shop'],
  ['date', '=today() Enter', 'This is a formula, and tomorrow'],
  ['looks', 'Ctrl+A Ctrl+C Ctrl+Down Ctrl+Down Ctrl+V', 'The shops of Texas'],
  ['swap', 'Ctrl+A Ctrl+C Right Right Right Ctrl+V', 'This is a copy the same way'],
  ['percent', 'Ctrl+Shift+Right Ctrl+Shift+5 Alt h 0 Alt h 0', 'That is one decimal too many'],
  ['blue', 'Ctrl+Shift+Down Alt h f c b Enter', 'The total is blue as well'],
  ['total', 'Shift+Space Ctrl+b', 'This went on past 2026'],
  ['total', 'Right Ctrl+Shift+Right Ctrl+b', 'The name belongs'],
  ['room', 'Shift+Space Ctrl+Shift+= Ctrl+Shift+=', 'That is one row too many'],
  ['room', 'Up Shift+Space Ctrl+Shift+=', 'The empty row is in another place'],
  ['away', 'Ctrl+Space Shift+Right Delete', 'The numbers are gone'],
  ['away', 'Left Ctrl+Space Ctrl+-', 'A column that you need'],
  ['fold', 'Ctrl+Space Shift+Right Shift+Right Shift+Right Shift+Right Alt+Shift+Right', 'The full year is in the group'],
  ['freeze', 'Alt w f r', 'That holds another part'],
  ['typed-over', 'Right Right Right', 'That is the one'],
  ['short-sum', '44.1 Enter', 'The number is right, but'],
  ['ebitda', 'Ctrl+Shift+Right =b7-b8-b9 Ctrl+Enter', 'This ran to the last column'],
  ['ebitda', '18.5 Enter', 'The number is right, but'],
  ['multiples', 'Left Ctrl+Down Right Ctrl+Shift+Up Ctrl+D Down Down =average(g4:g12) Enter', 'That is the average'],
  ['multiples', 'Shift+Down Shift+Down Shift+Down Shift+Down Shift+Down Shift+Down Shift+Down Shift+Down Shift+Down Ctrl+D', 'There is something in the empty row'],
];
describe('mistakes that get a sentence', () => {
  it.each(SLIPS)('%s: %s', (id, line, says) => {
    const m = mission(id)!, s = begin(m);
    expect(slipOf(m, s), 'before anything happened').toBeNull();
    play(s, line);
    expect(slipOf(m, s)?.slice(0, says.length)).toBe(says);
    expect(reached(m, s)).toBe(false);
  });
  it('tries every one of them', () => {
    for (const m of missions) for (const x of m.slips ?? []) expect(SLIPS.some(([id, , says]) => id === m.id && x.say.startsWith(says)), `${m.id}: ${x.say}`).toBe(true);
  });
});

describe('other ways that people take', () => {
  const does = (id: string, line: string): boolean => { const m = mission(id)!, s = begin(m); play(s, line); return reached(m, s); };
  it('counts them too', () => {
    expect(does('point', '=b5-b6 Enter')).toBe(true);
    expect(does('point', '=B5-B6 Ctrl+Enter')).toBe(true);
    expect(does('sum', '=sum( Up Ctrl+Shift+Up ) Enter')).toBe(true);
    expect(does('sum', '=b4+b5+b6+b7+b8+b9 Enter')).toBe(true);
    expect(does('hold', '=b5*$b$2 Enter')).toBe(true);
    expect(does('hold', '=$b$2*b5 Enter')).toBe(true);
    expect(does('hold', '=b5*$b2 Enter')).toBe(true);
    expect(does('across', 'Ctrl+C Right Shift+Right Shift+Right Shift+Right Shift+Right Ctrl+V')).toBe(true);
    expect(does('everywhere', '6% Tab 6% Tab 6% Tab 6% Tab 6% Enter')).toBe(true);
    expect(does('values', 'Ctrl+C Alt h v v')).toBe(true);
    expect(does('values', 'Ctrl+C Alt e s v Enter')).toBe(true);
    expect(does('room', 'Alt h i r')).toBe(true);
    expect(does('ebitda', '=b7-b8-b9 Enter Up Shift+Right Shift+Right Shift+Right Shift+Right Shift+Right Ctrl+R')).toBe(true);
  });
  it('does not count what only looks right', () => {
    expect(does('point', '37.8 Enter')).toBe(false);
    expect(does('sum', '44.1 Enter')).toBe(false);
    expect(does('hold', '=b5*b2 Enter')).toBe(false);
    expect(does('hold', '=$b$5*$b$2 Enter')).toBe(false);
    expect(does('sum', '=sum(b4:b8) Enter')).toBe(false);
    expect(does('date', '=today() Enter')).toBe(false);
    expect(does('room', 'Ctrl+Shift+= c Enter')).toBe(false);
  });
});
