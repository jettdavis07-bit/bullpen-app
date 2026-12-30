// @vitest-environment happy-dom
/** The three screens of the keyboard trainer, opened and used with real key events. How they look was checked in a browser. */
import { act, cleanup, fireEvent, render } from '@testing-library/preact';
import type { FunctionComponent } from 'preact';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { done, mind, store } from '~/core/app';
import { go, router } from '~/core/router';
import { setClock } from '~/core/time';
import { mission, missions } from '~/keys/missions';
import { asks, QUICK } from '~/keys/quick';
import { screens } from '~/keys/screens';
import { bestOf, cards, counted, finishMission } from '~/keys/state';
import { par, shortest, tapsIn } from '~/keys/ways';
import { command, type CommandId } from '~/sheet/ui/commands';
import { all, button, press, reads, speaks, words } from '../firms/page';
import { pressOf } from '../sheet/ui/hands';

// The text checker looks its glossary up next to itself, and in a test with a page that place turns into http://localhost:3000/docs/terms.md.
vi.mock('node:fs', async (real) => { const fs = await real<typeof import('node:fs')>(); return { ...fs, readFileSync: (p: string | URL, how: 'utf8') => fs.readFileSync(typeof p !== 'string' && p.protocol === 'http:' ? `.${p.pathname}` : p, how) }; });
beforeAll(() => { vi.stubGlobal('ResizeObserver', class { constructor(private readonly f: (e: { contentRect: { width: number; height: number } }[]) => void) {} observe() { this.f([{ contentRect: { width: 900, height: 500 } }]); } unobserve() {} disconnect() {} }); });
const NOW = new Date(2026, 11, 30, 10).getTime(), real = window.matchMedia;
beforeEach(async () => { await store.startOver(); setClock(NOW); window.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {}; });
afterEach(() => { cleanup(); window.matchMedia = real; document.body.innerHTML = ''; });
/** A phone: nothing hovers, and the finger is wide. */
const onPhone = () => { window.matchMedia = ((q: string) => ({ matches: q.includes('coarse'), addEventListener() {}, removeEventListener() {} })) as never; };

async function open(name: 'keys' | 'mission' | 'quickkeys', arg?: string) {
  go(name, arg); const Page = (await screens[name].load()) as FunctionComponent;
  return render(<Page />);
}
const HELD: Record<string, [key: string, flag: keyof KeyboardEventInit]> = { Ctrl: ['Control', 'ctrlKey'], Alt: ['Alt', 'altKey'], Shift: ['Shift', 'shiftKey'], Cmd: ['Meta', 'metaKey'] };
/** Presses a key the way fingers do: what is held goes down first and comes up last, and the key goes to whatever has the focus. */
function strike(...keys: string[]): void {
  const at = () => document.activeElement ?? document.body;
  for (const word of keys) {
    const e = pressOf(word), held = Object.entries(HELD).filter(([, [, flag]]) => e[flag as 'ctrlKey']), flags: KeyboardEventInit = {};
    if (word === 'Alt') { fireEvent.keyDown(at(), { key: 'Alt', code: 'AltLeft', altKey: true }); fireEvent.keyUp(at(), { key: 'Alt', code: 'AltLeft' }); continue; }
    for (const [, [key, flag]] of held) { Object.assign(flags, { [flag]: true }); fireEvent.keyDown(at(), { ...flags, key, code: `${key}Left` }); }
    fireEvent.keyDown(at(), { ...e }); fireEvent.keyUp(at(), { ...e });
    for (const [, [key, flag]] of held.reverse()) { Object.assign(flags, { [flag]: false }); fireEvent.keyUp(at(), { ...flags, key, code: `${key}Left` }); }
  }
}
const page = () => words(document.body), status = () => all('[role=status]').map(words).join(' ');

describe('a mission', () => {
  it('says what to do and which keys do it, and is done with the last one', async () => {
    await open('mission', 'corner');
    expect(words(all('h1')[0])).toBe('The far corner'); expect(page()).toContain('2 of 36'); expect(page()).toContain('Go to net income in 2031.');
    expect(all('.key-list dd').map(words)).toEqual(['edge-down', 'edge-right'].map((id) => command(id as CommandId).name));
    speaks('mission'); reads('mission');
    strike('Ctrl+Down'); expect(page()).not.toContain('shortest way there is'); expect(all('.key-last .tap')).toHaveLength(1);
    strike('Ctrl+Right');
    expect(status()).toContain('That is the shortest way there is.'); expect(status()).toContain('2 keys, and none of them wasted.');
    expect(bestOf('corner')).toBe(1); speaks('mission, done'); reads('mission, done');
    press(button(/^Next$/)); expect(router.get()).toMatchObject({ screen: 'mission', arg: missions[2].id });
  });
  it('shows the shorter way when there was one', async () => {
    await open('mission', 'corner'); strike('Down', 'Up', 'Ctrl+Down', 'Ctrl+Right');
    expect(status()).toContain('You took 4 keys. It can be done in 2:'); expect(all('.key-way li')).toHaveLength(2); expect(bestOf('corner')).toBe(0.5);
    press(button(/^Once more$/)); expect(page()).toContain('The keys you press show up here.'); strike('Ctrl+Down', 'Ctrl+Right'); expect(bestOf('corner')).toBe(1);
  });
  it('goes through the ribbon with letters, and Alt counts as a key', async () => {
    await open('mission', 'fit'); strike('Alt', 'H', 'O', 'I');
    expect(status()).toContain('4 keys, and none of them wasted.'); expect(bestOf('fit')).toBe(1);
  });
  it('says what went wrong with a red pen, and lets go of it when it is put right', async () => {
    await open('mission', 'line'); strike('Ctrl+Shift+Left');
    expect(words(all('.key-slip')[0])).toBe('');
    strike('Left', 'Ctrl+Shift+Right'); expect(words(all('.key-slip')[0])).toContain('Start at the first number.');
    strike('Right', 'Ctrl+Shift+Right'); expect(status()).toMatch(/You took \d+ keys/);
  });
  it('has no mouse', async () => {
    await open('mission', 'edge'); fireEvent.mouseDown(all('.key-shield')[0]);
    expect(status()).toContain('The mouse is off in here.'); expect(document.activeElement?.tagName).toBe('TEXTAREA');
    strike('Ctrl+Down'); expect(page()).not.toContain('The mouse is off'); expect(bestOf('edge')).toBe(1);
  });
  it('shows the way when asked, and then it is not known yet', async () => {
    await open('mission', 'edge'); press(button(/^Show me the way$/));
    expect(all('.key-way li').map(words)).toEqual([expect.stringContaining(command('edge-down').name)]); expect(button(/^Show me the way$/)).toBeUndefined();
    strike('Ctrl+Down'); expect(bestOf('edge')).toBe(1); expect(mind().attempts).toMatchObject([{ item: 'k:edge', right: false, hints: 1 }]);
  });
  it('keeps the keys to itself in the last chapter until they are asked for', async () => {
    await open('mission', 'ebitda'); expect(all('.key-list')).toEqual([]);
    press(button(/^Which keys\?$/)); expect(all('.key-list dd').length).toBeGreaterThan(0);
  });
  it('ends with the last one, and says when there is no such mission', async () => {
    for (const m of missions) finishMission(m, { presses: 1, par: 1, ms: 1, shown: false });
    await open('mission', missions.at(-1)!.id); press(button(/^Skip it$/)); expect(router.get().screen).toBe('keys');
    cleanup(); await open('mission', 'nothing'); expect(page()).toContain('There is no such mission.'); press(button(/^The keyboard$/)); expect(router.get().screen).toBe('keys');
  });
  it('is for reading on a phone, and comes alive when a keyboard is plugged in', async () => {
    onPhone(); await open('mission', 'corner');
    expect(page()).toContain('How it is done'); expect(all('.key-way li')).toHaveLength(2); expect(page()).toContain('Do this one on a laptop'); expect(button(/^Next$/)).toBeTruthy(); expect(bestOf('corner')).toBeUndefined();
    speaks('mission on a phone'); reads('mission on a phone');
    // The key that wakes it up does not count.
    strike('Down'); expect(page()).not.toContain('Do this one on a laptop'); strike('Ctrl+Down', 'Ctrl+Right'); expect(bestOf('corner')).toBe(1);
  });
});

describe('quick keys', () => {
  const now = (): CommandId => QUICK.find((id) => asks(id) === words(all('h1')[0]))!;
  const answer = (id = now()) => strike(...tapsIn(shortest(id, false)));
  /** The tick stands for a moment before the next one comes. */
  const moment = () => { act(() => { vi.advanceTimersByTime(700); }); };
  beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); });
  afterEach(() => { vi.useRealTimers(); });
  it('is a round of ten to begin with', async () => {
    await open('quickkeys'); expect(page()).toContain('1 of 10'); speaks('quick keys'); reads('quick keys');
    const asked: CommandId[] = [];
    for (let i = 0; i < 10; i++) { const id = now(); asked.push(id); answer(); expect(now()).toBe(id); expect(all('.quick-keys .tap-done').length).toBeGreaterThan(0); moment(); }
    expect(words(all('h1')[0])).toBe('You knew all 10.');
    expect(new Set(asked)).toEqual(new Set(QUICK.slice(0, 10))); expect(counted().known).toBe(10); expect(done.one('shortcut:round')).toMatchObject({ times: 1, score: 1 });
    speaks('quick keys, done'); reads('quick keys, done');
    press(button(/^Another round$/)); expect(page()).toContain('1 of 20');
  });
  it('shows the keys after a wrong one, waits until they are pressed, and asks again', async () => {
    await open('quickkeys'); const id = now(), line = () => all('.session-steps li').length;
    strike('Ctrl+I');
    expect(status()).toContain('You pressed'); expect(status()).toContain('italic'); expect(line()).toBe(11); expect(cards.one(id)?.lapses).toBe(1);
    strike('Ctrl+I'); expect(now()).toBe(id);
    answer(id); moment(); expect(now()).not.toBe(id);
    const seen: CommandId[] = [];
    while (!words(all('h1')[0]).startsWith('You knew')) { const at = now(); seen.push(at); if (at === id) expect(page()).toContain('once more'); answer(at); moment(); expect(seen.length).toBeLessThan(12); }
    // It came back after three others, and getting it right then does not make it known.
    expect(seen.indexOf(id)).toBe(3); expect(words(all('h1')[0])).toBe('You knew 9 of 10.'); expect(page()).toContain('This one comes back next time.');
    expect(all('.key-list dd').map(words)).toEqual([asks(id)]); expect(cards.one(id)?.lapses).toBe(1); expect(counted().known).toBe(9);
  });
  it('does not wait for somebody who is quick', async () => {
    await open('quickkeys'); const id = now(); answer(id); strike('Ctrl+Shift+Q');
    expect(now()).not.toBe(id); expect(status()).toContain('You pressed');
  });
  it('is a stack of cards on a phone', async () => {
    onPhone(); await open('quickkeys'); const first = now();
    expect(all('.board')).toEqual([]); speaks('quick keys on a phone');
    press(button(/^Show the keys$/)); press(button(/^I knew it$/)); expect(cards.one(first)?.lapses).toBe(0);
    const second = now(); press(button(/^Show the keys$/)); press(button(/^I did not$/)); expect(cards.one(second)?.lapses).toBe(1); expect(all('.session-steps li')).toHaveLength(11);
  });
});

describe('the page of the keyboard', () => {
  it('lists the missions and starts with the first', async () => {
    await open('keys'); expect(all('.key-row')).toHaveLength(missions.length); expect(page()).toContain('Start here'); expect(page()).toContain(`There are ${QUICK.length}, ten new ones at a time.`);
    speaks('keys'); reads('keys', /^[A-Z] ?=|^`/);
    press(button(/^Do it/)); expect(router.get()).toMatchObject({ screen: 'mission', arg: missions[0].id });
  });
  it('shows how each one went', async () => {
    finishMission(mission('edge')!, { presses: 1, par: 1, ms: 1000, shown: false }); finishMission(mission('corner')!, { presses: 5, par: 2, ms: 1000, shown: false });
    await open('keys'); expect(all('.key-row .stand').slice(0, 3).map(words)).toEqual(['Shortest way', 'Done', `${par(missions[2], false)} key`]);
    expect(words(all('.models-next h2')[0])).toBe(missions[2].title); expect(page()).not.toContain('Start here');
  });
  it('says what a key is good for', async () => {
    await open('keys'); const cap = (name: string) => all('.board g').find((g) => words(g) === name)!;
    act(() => { fireEvent.click(cap('F4')); }); expect(status()).toMatch(/^F4 is in \d+ commands\./); expect(all('.key-uses dd').map(words).join(' ')).toContain(command('dollars').name);
    act(() => { fireEvent.click(cap('Shift')); }); expect(status()).toContain('Shift is held down with another key.');
    press(button(/^All the keys$/)); expect(all('.key-uses')).toEqual([]);
  });
  it('sends nobody on a phone to a keyboard they do not have', async () => { onPhone(); await open('keys'); expect(page()).toContain('There are no such keys on a phone.'); expect(button(/^See how it is done$/)).toBeTruthy(); speaks('keys on a phone'); reads('keys on a phone'); });
});
