/** The list of commands: every one has a key that reaches a web page or says why not, and no key means two things at once. */
import { describe, expect, it } from 'vitest';
import { BROWSER_KEEPS, commands, type Command } from '~/sheet/ui/commands';
import { commandFor, isSequence, keyOf, nextLetters, press, sequenceOf, tidyKey } from '~/sheet/ui/keys';
import { keysShown, keyWords } from '~/sheet/ui/says';
import type { Told } from '~/sheet/ui/state';
import { hit, stateOf, where } from './hands';

const kept = new Set(BROWSER_KEEPS.map((k) => tidyKey(k.keys))), keysOf = (c: Command, mac: boolean) => [...(mac ? c.mac : c.win), ...(c.here ?? [])], single = (c: Command, mac: boolean) => keysOf(c, mac).filter((k) => !isSequence(k)), sequences = (c: Command) => keysOf(c, false).filter(isSequence);
const modes = (c: Command): boolean[] => (c.when === 'typing' ? [true] : c.when === 'always' ? [false, true] : [false]);

describe('the list of commands', () => {
  it('is long enough to work in, and each has its own id and a name in plain words', () => {
    expect(commands.length).toBeGreaterThanOrEqual(80);
    expect(new Set(commands.map((c) => c.id)).size).toBe(commands.length);
    for (const c of commands) { expect(c.name, c.id).toMatch(/^[A-Z][^—–→←!]*[^.\s]$/); expect(c.name.length, c.id).toBeLessThan(60); }
  });
  it('gives every command a key that works in a browser, or says why there is none', () => {
    for (const c of commands) {
      const works = keysOf(c, false).filter((k) => !kept.has(tidyKey(k)));
      expect(works.length > 0 || !!c.noKey, c.id).toBe(true);
      if (c.noKey) expect(c.noKey, c.id).toMatch(/^[A-Z].*\.$/);
    }
  });
  it('says honestly which of Excel\'s keys the browser takes', () => {
    for (const c of commands) expect(!!c.taken, c.id).toBe(c.win.length > 0 && kept.has(tidyKey(c.win[0])));
    expect(commands.filter((c) => c.taken).map((c) => c.id).sort()).toEqual(['next-sheet', 'previous-sheet']);
  });
  it.each([['Windows', false], ['a Mac', true]] as const)('never gives one key to two commands in the same mode on %s', (_, mac) => {
    for (const typing of [false, true]) {
      const seen = new Map<string, string>();
      for (const c of commands) if (modes(c).includes(typing)) for (const k of single(c, mac)) { const key = tidyKey(k); expect(seen.get(key) ?? c.id, `${k} while ${typing ? 'typing' : 'ready'}`).toBe(c.id); seen.set(key, c.id); }
    }
  });
  it.each([['Windows', false], ['a Mac', true]] as const)('finds the command for each of its keys on %s', (_, mac) => {
    for (const c of commands) for (const typing of modes(c)) for (const k of single(c, mac)) expect(commandFor(tidyKey(k), typing, mac)?.id, `${k} while ${typing ? 'typing' : 'ready'}`).toBe(c.id);
  });
  it('can tell every ribbon sequence from the start of a longer one', () => {
    const all = commands.flatMap((c) => sequences(c).map((k) => ({ id: c.id, path: sequenceOf(k).join(' ') })));
    expect(all.length).toBeGreaterThan(40);
    for (const a of all) for (const b of all) if (a !== b) expect(`${b.path} `.startsWith(`${a.path} `), `${a.path} (${a.id}) and ${b.path} (${b.id})`).toBe(false);
  });
  it('plays every ribbon sequence key by key and gives the right command', () => {
    for (const c of commands) for (const k of sequences(c)) {
      const s = stateOf({ A1: 1, B1: 2, A2: 3, B2: '=A1+B1' }, { start: 'B2' }), told: Told[] = [];
      s.watch((t) => told.push(t));
      hit(s, 'Alt');
      sequenceOf(k).forEach((letter, i, all) => { expect(nextLetters(s.ribbon ?? []).map((n) => n.letter), `${k} at ${letter}`).toContain(letter); hit(s, letter.toLowerCase()); if (i < all.length - 1) expect(s.ribbon, k).toEqual(all.slice(0, i + 1)); });
      expect(told.at(-1)?.id, k).toBe(c.id);
      expect(told.at(-1)?.by).toBe('keys');
      expect(s.ribbon, k).toBeNull();
    }
  });
});

describe('the letters after Alt', () => {
  const s = () => stateOf({ A1: 1 });
  it('says what each letter leads to, and nothing else', () => {
    expect(nextLetters([]).map((n) => n.letter)).toEqual(['A', 'E', 'H', 'M', 'W']);
    expect(nextLetters(['H', 'O']).map((n) => [n.letter, n.command])).toEqual([['I', 'fit-column'], ['R', 'rename-sheet'], ['W', 'column-width']]);
    const walk = (path: string[]): void => { for (const n of nextLetters(path)) { expect(n.name, [...path, n.letter].join(' ')).toMatch(/^[A-Z][^.]*$/); expect(n.name).not.toBe('More'); if (!n.command) walk([...path, n.letter]); } };
    walk([]);
  });
  it('stays where it is on a letter that leads nowhere, and goes back with Esc', () => {
    const t = s();
    hit(t, 'Alt'); hit(t, 'h'); hit(t, 'q');
    expect(t.ribbon).toEqual(['H']);
    hit(t, 'Esc');
    expect(t.ribbon).toEqual([]);
    hit(t, 'Esc');
    expect(t.ribbon).toBeNull();
    expect(t.typing).toBeNull();
  });
  it('also works with Alt held down on the first letter', () => { const t = s(); hit(t, 'Alt+h'); expect(t.ribbon).toEqual(['H']); });
  it('closes on any other key, which then does what it always does', () => {
    const t = s(); hit(t, 'Alt'); hit(t, 'h'); hit(t, 'Right'); expect([t.ribbon, where(t)]).toEqual([null, 'B1']);
    hit(t, 'Left'); hit(t, 'Down'); hit(t, 'Alt'); hit(t, 'Alt+='); expect([t.ribbon, t.typing?.text]).toEqual([null, '=SUM(A1)']);
  });
  it('is no Alt when Ctrl or Shift is held with it', () => { for (const [held, key] of [[{}, 'Alt'], [{ ctrlKey: true }, null], [{ shiftKey: true }, null], [{ metaKey: true }, null]] as const) expect(keyOf({ key: 'Alt', code: 'AltLeft', ctrlKey: false, altKey: true, shiftKey: false, metaKey: false, ...held })).toBe(key); });
});

describe('keys in words', () => {
  it('shows the key that works here', () => {
    expect(keysShown('fill-right', false)).toBe('Ctrl+R');
    expect(keysShown('next-sheet', false)).toBe('Ctrl+Alt+Page Down');
    expect(keysShown('fit-column', false)).toBe('Alt, H, O, I');
    expect(keysShown('ink-blue', false)).toBe('');
  });
  it('writes Mac keys with their names', () => { expect(keyWords('Cmd+Shift+T', true)).toMatch(/T$/); });
  it('leaves keys it does not know to the browser', () => {
    const t = stateOf({ A1: 1 });
    for (const k of ['Ctrl+P', 'Ctrl+L', 'F12', 'Ctrl+Shift+J', 'Ctrl+K']) expect(press(t, k, { mac: false }), k).toBe(false);
  });
});
