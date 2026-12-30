// @vitest-environment happy-dom
/** The deal screens, played through with a stand-in engine: every kind of scene, paper, choice, dial, question, bidder and ending. */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { done, kit, mind, store, toys } from '~/core/app';
import type { Draft } from '~/core/exercise';
import { go, router } from '~/core/router';
import { DealPage } from '~/deals/DealPage';
import { Deals } from '~/deals/Deals';
import { lined } from '~/deals/Paper';
import { keep, keptOf, standing, type Kept } from '~/deals/shelf';
import { STAGES, type Deal, type Move } from '~/deals/types';
import { Dialogs, Toasts } from '~/ui/dialogs';
import { all, button, named, press, reads, sentences, speaks, type, words } from '../firms/page';
import { engine, KEPT, SOLD } from './standin';

// The text checker looks its glossary up next to itself, and in a test with a page that place turns into http://localhost:3000/docs/terms.md.
vi.mock('node:fs', async (real) => { const fs = await real<typeof import('node:fs')>(); return { ...fs, readFileSync: (p: string | URL, how: 'utf8') => fs.readFileSync(typeof p !== 'string' && p.protocol === 'http:' ? `.${p.pathname}` : p, how) }; });
vi.mock('~/deals/open', async () => await import('./standin'));

const real = window.matchMedia;
/** A laptop that asks for no motion, unless a test says otherwise. */
const screen = ({ narrow = false, still = true }: { narrow?: boolean; still?: boolean } = {}) => { window.matchMedia = ((q: string) => ({ matches: q.includes('reduced-motion') ? still : /max-width/.test(q) ? narrow : false, addEventListener() {}, removeEventListener() {} })) as never; };
beforeEach(async () => { await store.startOver(); window.scrollTo = () => {}; window.scrollBy = () => {}; Element.prototype.scrollIntoView = () => {}; screen(); });
afterEach(() => { cleanup(); vi.useRealTimers(); window.matchMedia = real; document.querySelectorAll('dialog').forEach((d) => d.remove()); });

const concrete = engine.mandates[0], main = () => document.querySelector('.deal-scene')!, h1 = () => words(document.querySelector('h1')), goButton = () => document.getElementById('deal-go') as HTMLButtonElement | null, key = (k: string, on: Element = document.body) => fireEvent.keyDown(on, { key: k });
/** Effects run a moment after the page is drawn. */
const settle = () => new Promise((ok) => setTimeout(ok, 25));
const open = async (slug = 'concrete', ready = '#deal-go, .deal-ask, .deal-decided, .deal-task, .deal-end, .page h1') => { go('deal', slug); render(<><DealPage /><Dialogs /><Toasts /></>); await waitFor(() => expect(document.querySelector(ready)).toBeTruthy()); await settle(); };
const saved = (moves: Move[], more: Partial<Kept> = {}): void => keep('concrete', { moves, read: moves.length, seed: concrete.seed, at: 1, ms: 0, stage: 'call', day: 1, ...more });
const at = (moves: readonly Move[]): Deal => engine.play(concrete, moves);
const steady = async () => { await waitFor(() => expect(document.querySelector('[aria-busy=true]')).toBeNull()); await settle(); };

/** Answers the question on the page, right or wrong, the way a person would. */
function answer(task: Draft, right: boolean): void {
  if (task.kind === 'choice') press(all('.deal-task .option input').find((i) => words(i.closest('label')).includes(task.options.find((o) => !!o.correct === right)!.text)));
  else {
    const want = task.kind === 'grid' ? task.rows.flatMap((r) => r.cells.flatMap((c) => (typeof c === 'object' && 'answer' in c ? [c.answer] : []))) : task.kind === 'number' ? task.fields.map((f) => f.answer) : [], boxes = all('.deal-task input');
    expect(boxes.length).toBe(want.length);
    boxes.forEach((b, i) => type(b, String((want[i] as number) + (right ? 0 : 3))));
  }
  press(button(/^Check$/));
}
/** Does one scene of the stand-in deal by hand, up to what it changed. */
async function act(m: Move): Promise<void> {
  const ask = at([]) && deal().scene!.ask;
  if (ask.kind === 'task') answer(ask.task, (m.score ?? 0) === 1);
  else if (ask.kind === 'choose') { for (const p of m.picks!) press(all('.deal-option input')[ask.options.findIndex((o) => o.id === p)]); press(goButton()); }
  else { if (ask.kind === 'set') for (const [i, d] of ask.dials.entries()) type(all('.deal-dials input[type=range]')[i], String(m.values![d.id])); press(goButton()); }
  await waitFor(() => expect(keptOf('concrete')!.moves.length).toBeGreaterThan(played));
  played++; await steady();
}
let played = 0;
/** The options of a marked question, which are drawn by the question and tested with it. */
const OPTIONS = /^[A-F][A-Z]/;
const deal = (): Deal => at(keptOf('concrete')?.moves ?? []);
async function onward(): Promise<void> { if (document.querySelector('.deal-after')) { const n = keptOf('concrete')!.read; await waitFor(() => expect(goButton()).toBeTruthy()); press(goButton()); await waitFor(() => expect(keptOf('concrete')!.read).toBe(n + 1)); await steady(); } }

describe('the list of deals', () => {
  it('shows every folder, points at one, and says how each of them stands', async () => {
    saved(SOLD.slice(0, 6), { stage: 'buyers', day: 27 });
    keep('two-sisters', { moves: SOLD, read: SOLD.length, seed: 21, at: 5, ms: 1, stage: 'close', day: 131, ended: { sold: true, buyer: 'A', price: 64.1, toOwner: 48.2, best: 51, days: 131, at: 5, moves: SOLD } });
    keep('one-customer', { moves: KEPT, read: KEPT.length, seed: 22, at: 5, ms: 1, stage: 'final', day: 104, ended: { sold: false, price: 0, toOwner: 0, best: 51, days: 104, at: 5, moves: KEPT } });
    render(<Deals />);
    speaks('deals'); reads('deals');
    expect(all('.deal-folder').length).toBe(engine.mandates.length + 1);
    const next = document.querySelector('.deal-folder.is-open')!;
    expect(words(next)).toContain('On your desk'); expect(words(next)).toContain(concrete.title); expect(words(next)).toContain('The list, day 27');
    expect(words(all('.deal-folder').find((f) => words(f).includes('Two sisters')))).toMatch(/Sold for \$64\.1m\s*\$48\.2m to the owner/);
    expect(words(all('.deal-folder').find((f) => words(f).includes('One customer')))).toContain('Not sold');
    press(button(/^Carry on from day 27$/));
    expect(router.get()).toEqual({ screen: 'deal', arg: 'concrete' });
  });
  it('begins with the easiest one, and makes up a new company when asked', async () => {
    render(<Deals />);
    expect(words(document.querySelector('.deal-folder.is-open mark'))).toBe('Next');
    expect(words(document.querySelector('.deal-folder.is-open h2'))).toBe(concrete.title);
    press(button(/nobody has seen/));
    const { screen: s, arg } = router.get();
    expect(s).toBe('deal'); expect(arg).toMatch(/^new-[0-9a-z]+$/);
    cleanup(); await open(arg!);
    speaks('a made-up deal');
    // Nothing is kept of a deal that was only looked at, and it is on the list once it has been begun.
    expect(keptOf(arg!)).toBeNull();
    press(goButton()); await waitFor(() => expect(keptOf(arg!)?.moves.length).toBe(1));
    cleanup(); render(<Deals />);
    expect(words(document.querySelector('.deal-folder.is-open'))).toContain('On your desk');
  });
});

describe('a deal from the first call to the wire', () => {
  it('can be played to the end, reads well in every scene, and never says at the moment whether a choice was good', async () => {
    played = 0;
    await open();
    for (const [i, m] of SOLD.entries()) {
      const sc = deal().scene!, where = `${m.scene}, before`;
      expect(h1()).toBe(sc.title);
      speaks(where); reads(where);
      expect(document.activeElement?.tagName).toBe('H1');
      // Who speaks, and what they say, is in a place that is read out as it changes.
      const talk = document.querySelector('.deal-talk [role=log]')!;
      expect(talk.getAttribute('aria-live')).toBe('polite');
      expect(all('.deal-line', talk).length).toBe(sc.lines.length);
      const now = all('.deal-track li'), step = STAGES.findIndex((s) => s.id === sc.stage);
      expect(now.map((x) => x.getAttribute('aria-current'))).toEqual(STAGES.map((_, k) => (k === step ? 'step' : null)));
      expect(words(now[step])).toContain('Day ');
      // The papers of the scene lie on the desk, the first one on top.
      if (sc.papers.length) expect(words(document.querySelector('.deal-top-sheet .deal-paper-title'))).toBe(sc.papers[0].title);
      await act(m);
      const past = deal().past[i], made = past.after.length + past.effects.length > 0;
      if (made || sc.ask.kind === 'task') {
        speaks(`${m.scene}, after`); reads(`${m.scene}, after`, OPTIONS);
        const said = words(document.querySelector('.deal-after'));
        for (const l of past.after) expect(said).toContain(l.text.slice(0, 20));
        for (const e of past.effects) if (typeof e.say === 'string') expect(said).toContain(e.say.slice(0, 24));
        // People may say what they like. The page itself keeps its opinion to itself.
        if (sc.ask.kind !== 'task') expect(all('.deal-decided, .deal-changes h2, .deal-changes dt, .deal-by, .deal-after .deal-foot', main()).map(words).join(' ')).not.toMatch(/\b(right|wrong|correct|mistake|well done|good|better|bad)\b/i);
      }
      await onward();
    }
    await waitFor(() => expect(document.querySelector('.deal-end')).toBeTruthy());
  }, 40_000);

  it('ends with the money, the wire, what each judgment was worth, and something to say in an interview', async () => {
    saved(SOLD); played = SOLD.length;
    await open();
    const x = at(SOLD).outcome!, page = words(document.querySelector('.deal-end'));
    speaks('the end'); reads('the end'); sentences(document.querySelector('.deal-aloud')!);
    expect(h1()).toBe(`$${x.toOwner.toFixed(1)}m to June Lowry`);
    expect(page).toContain(x.buyer!); expect(page).toContain(`${x.days} days after the first call`);
    // The column adds up by eye, in the numbers as they are printed.
    const amounts = all('.deal-wire li b').map((b) => Number(words(b).replace('−', '-').replace(/[$m,+\u2060]/g, '')));
    expect(amounts.length).toBe(x.wire.length + 1);
    expect(amounts.slice(0, -1).reduce((a, b) => a + b, 0)).toBeCloseTo(amounts.at(-1)!, 5);
    expect(amounts.at(-1)).toBeCloseTo(x.toOwner, 5);
    const rows = all('.deal-judgment');
    expect(rows.length).toBe(x.judgments.length);
    x.judgments.forEach((j, i) => { const t = words(rows[i].querySelector('.deal-judgment-sum')); expect(t).toMatch(Math.abs(j.money) < 0.05 ? /^No difference$/ : j.money > 0 ? /^Cost \$/ : /^Brought \$/); expect(rows[i].querySelectorAll('.is-cost').length).toBe(j.money >= 0.05 ? 1 : 0); expect(rows[i].querySelectorAll('.is-won').length).toBe(j.money <= -0.05 ? 1 : 0); });
    // One of them is marked as the one that cost most, and it lies open.
    const most = x.judgments.reduce((a, j) => (j.money > a.money ? j : a)), marked = all('.deal-judgment.is-most');
    expect(marked.map((m) => words(m.querySelector('h3')))).toEqual([most.title]);
    expect(rows.filter((r) => (r as HTMLDetailsElement).open)).toEqual(marked);
    expect(words(document.querySelector('.deal-aloud'))).toContain('practice deal');
    expect(document.querySelector('.deal-end-hero')!.classList.contains('on-field')).toBe(true);
  });
  it('says what the owner came to think of the bank, in a list that adds up', async () => {
    saved(SOLD); await open();
    const box = document.querySelector('.deal-end-say .deal-changes')!, [from, to] = words(box.querySelector('h2')).match(/\d+/g)!.map(Number), by = all('.deal-end-say .deal-by').map((e) => Number(words(e).replace(/\u2060/g, '').replace('\u2212', '-')));
    expect(from).toBe(Math.round(at([]).trust)); expect(to).toBe(Math.round(at(SOLD).trust)); expect(by.length).toBeGreaterThan(0);
    expect(by.reduce((a, x) => a + x, from)).toBe(to);
  });

  /** Where a bar starts and how long it is, in percent. */
  const px = (e: Element | null | undefined) => { const s = (e as HTMLElement).style; return [parseFloat(s.insetInlineStart || s.getPropertyValue('inset-inline-start')), parseFloat(/([\d.]+)%/.exec(s.inlineSize || s.getPropertyValue('inline-size'))?.[1] ?? '0')]; };
  // A waterfall has to add up on the screen too.
  it('lines the costs up one after the other, from what the owner got to the best sale', async () => {
    saved(SOLD); await open();
    const x = at(SOLD).outcome!, costs = all('.deal-worth .is-cost').map(px), zero = px(document.querySelector('.deal-judgment .deal-worth s'))[0], best = px(document.querySelector('.deal-judgment .deal-worth .is-best'))[0], per = (best - zero) / (x.best.toOwner - x.toOwner), want = x.judgments.filter((j) => j.money >= 0.05);
    expect(costs.length).toBe(want.length);
    let from = zero;
    costs.forEach(([a, w], i) => { expect(a).toBeCloseTo(from, 1); expect(w).toBeCloseTo(want[i].money * per, 1); from = a + w; });
    for (const e of all('.deal-worth .is-won')) { const [a, w] = px(e); expect(a + w).toBeCloseTo(zero, 1); expect(a).toBeGreaterThanOrEqual(0); }
  });

  it('puts a sale on the record and on the shelf, once', async () => {
    saved(SOLD.slice(0, -1)); played = SOLD.length - 1;
    await open(); await act(SOLD.at(-1)!); await onward();
    await waitFor(() => expect(document.querySelector('.deal-end')).toBeTruthy());
    const x = at(SOLD).outcome!;
    expect(toys.one('deal:concrete')).toMatchObject({ title: 'Lowry Concrete Products', line: x.line, from: 'deal' });
    expect(done.one('deal:concrete')).toMatchObject({ kind: 'deal' });
    expect(done.one('deal:concrete')!.best).toBeCloseTo(x.toOwner / x.best.toOwner, 6);
    const times = done.one('deal:concrete')!.times;
    cleanup(); await open();
    expect(h1()).toContain('to June Lowry');
    expect(done.one('deal:concrete')!.times).toEqual(times);
  });

  it('ends without a sale too, and gives no glass for it', async () => {
    saved(KEPT.slice(0, -1)); played = KEPT.length - 1;
    await open(); await act(KEPT.at(-1)!); await onward();
    await waitFor(() => expect(document.querySelector('.deal-end')).toBeTruthy());
    speaks('no sale'); reads('no sale');
    expect(h1()).toBe('Lowry Concrete Products was not sold');
    expect(document.querySelector('canvas')).toBeNull(); expect(document.querySelector('.deal-wire')).toBeNull(); expect(document.querySelector('.deal-worth .is-best')).toBeNull();
    expect(toys.get().size).toBe(0);
    expect(standing('concrete').state).toBe('done');
  });
  it('does not line the costs up when there was no sale, because any one of them might have saved it', async () => {
    // In the stand-in nothing would have changed the ending, so the costs are put in by hand.
    const real = engine.play, spy = vi.spyOn(engine, 'play').mockImplementation((m, moves) => { const d = real(m, moves); return d.outcome ? { ...d, outcome: { ...d.outcome, judgments: d.outcome.judgments.map((x, i) => ({ ...x, money: [3, 7.5, 0, -1.5][i] ?? 0 })) } } : d; });
    saved(KEPT); await open();
    const costs = all('.deal-worth .is-cost').map(px), won = all('.deal-worth .is-won').map(px), zero = px(document.querySelector('.deal-judgment .deal-worth s'))[0], unit = (100 - zero) / 7.5;
    expect(costs.length).toBe(2); expect(won.length).toBe(1);
    [3, 7.5].forEach((money, i) => { expect(costs[i][0]).toBeCloseTo(zero, 1); expect(costs[i][1]).toBeCloseTo(money * unit, 1); });
    expect(won[0][0] + won[0][1]).toBeCloseTo(zero, 1); expect(won[0][1]).toBeCloseTo(1.5 * unit, 1);
    expect(words(document.querySelector('.deal-judged'))).toContain('Do not add these up');
    spy.mockRestore();
  });
});

describe('going back at the end', () => {
  it('plays on from a judgment with everything before it kept, says what was done last time, and compares the two endings', async () => {
    saved(SOLD.slice(0, -1)); played = SOLD.length - 1;
    await open(); await act(SOLD.at(-1)!); await onward();
    await waitFor(() => expect(document.querySelector('.deal-end')).toBeTruthy());
    const first = at(SOLD).outcome!, row = all('.deal-judgment').find((r) => words(r).includes('They found the kiln'))!, i = SOLD.findIndex((m) => m.scene === 'found'), glass = toys.one('deal:concrete')!.line;
    press(button(/Play on from here/, row));
    await waitFor(() => expect(h1()).toBe('They found the kiln'));
    expect(keptOf('concrete')!.moves).toEqual(SOLD.slice(0, i));
    expect(all('.deal-last').map((e) => words(e.closest('.deal-option')?.querySelector('strong')))).toEqual(['Say that you will look into it, and wait']);
    // How it ended is not lost until there is another ending.
    expect(standing('concrete').state).toBe('started'); expect(keptOf('concrete')!.ended!.toOwner).toBe(first.toOwner);
    played = i;
    const again: Move[] = [...SOLD.slice(0, i), { scene: 'found', picks: ['all'] }, ...SOLD.slice(i + 1)];
    for (const m of again.slice(i)) {
      // A question that is the same as last time can be taken over.
      const over = button(/^Use it again$/);
      if (over) { press(over); await waitFor(() => expect(keptOf('concrete')!.moves.length).toBe(played + 1)); played++; await steady(); } else await act(m);
      await onward();
    }
    await waitFor(() => expect(document.querySelector('.deal-end')).toBeTruthy());
    const second = at(again).outcome!;
    expect(second.toOwner).toBeGreaterThan(first.toOwner);
    expect(words(document.querySelector('.deal-end-hero'))).toContain(`The time before, it was $${String(first.toOwner).replace(/\.0$/, '')}m.`);
    // The same deal seen again is not one more deal done, and the glass shows the better sale.
    expect(done.one('deal:concrete')!.best).toBeCloseTo(second.toOwner / second.best.toOwner, 6);
    expect(done.one('deal:concrete')!.times).toBe(1);
    expect(toys.one('deal:concrete')!.line).toBe(second.line); expect(second.line).not.toBe(glass);
    expect(toys.get().size).toBe(1);
  }, 20_000);
});

describe('leaving and coming back', () => {
  it('goes on from any scene, and from what a decision changed', async () => {
    for (let n = 0; n < SOLD.length; n++) {
      saved(SOLD.slice(0, n)); await open();
      expect(h1(), `after ${n} moves`).toBe(at(SOLD.slice(0, n)).scene!.title);
      cleanup();
      if (!n) continue;
      saved(SOLD.slice(0, n), { read: n - 1 }); await open();
      const past = at(SOLD.slice(0, n)).past[n - 1];
      expect(h1(), `what move ${n} changed`).toBe(past.scene.title);
      expect(document.querySelector('.deal-after')).toBeTruthy();
      speaks(`back in ${past.scene.id}`); reads(`back in ${past.scene.id}`);
      await waitFor(() => expect(goButton()).toBeTruthy()); press(goButton()); await waitFor(() => expect(keptOf('concrete')!.read).toBe(n));
      cleanup();
    }
  }, 30_000);
  it('opens a save that is broken, from another company, or from a mandate that has changed, as far as it goes', async () => {
    const shelf = kit.shelf<never>('deals');
    for (const junk of [null, 7, 'deal', [], {}, { moves: 'x' }, { moves: [{ scene: 3 }], read: 'a' }, { moves: [{ scene: 'call' }], read: -4, seed: 14, stage: 'moon', ended: 9 }, { moves: [{ scene: 'call' }, { scene: 'adjust', score: NaN }], seed: 14, read: 99 }]) {
      shelf.put('concrete', junk as never); await open();
      expect(h1(), JSON.stringify(junk)).toBeTruthy(); speaks(JSON.stringify(junk)); cleanup();
      render(<Deals />); expect(all('.deal-folder').length).toBeGreaterThan(4); cleanup();
    }
    // Another company: the moves mean nothing now.
    saved(SOLD.slice(0, 5), { seed: 999 }); await open(); expect(h1()).toBe('June Lowry wants to talk'); cleanup();
    // One move in the middle is no longer possible: everything before it still counts.
    saved([...SOLD.slice(0, 5), { scene: 'list', picks: ['b9'] }, ...SOLD.slice(6)]); await open();
    expect(h1()).toBe('Who gets a call?');
    expect(keptOf('concrete')!.moves.length).toBe(SOLD.length);
    press(all('.deal-option input')[1]); press(all('.deal-option input')[2]); press(goButton());
    await waitFor(() => expect(keptOf('concrete')!.moves.length).toBe(6));
  });
  it('says so when there is no such deal', async () => {
    await open('no-such-deal'); speaks('no such deal'); expect(words(document.body)).toContain('There is no deal by that name.');
    cleanup(); await open('new-zzzzzzzzzzz'); expect(words(document.body)).toContain('There is no deal by that name.');
  });
  it('starts over only after asking', async () => {
    saved(SOLD.slice(0, 5)); await open();
    press(button(/^More$/)); press(all('[role=menuitem], .menu-item').find((x) => words(x) === 'Start over'));
    await waitFor(() => expect(words(document.body)).toContain('Start this deal over?'));
    press(button(/^Keep going$/)); expect(keptOf('concrete')!.moves.length).toBe(5);
    press(button(/^More$/)); press(all('[role=menuitem], .menu-item').find((x) => words(x) === 'Start over'));
    await waitFor(() => expect(button(/^Start over$/)).toBeTruthy()); press(all('dialog button').find((x) => words(x) === 'Start over'));
    await waitFor(() => expect(h1()).toBe('June Lowry wants to talk')); expect(keptOf('concrete')!.moves).toEqual([]);
  });
});

describe('without a mouse, and with people talking', () => {
  it('picks with letters, goes on with Enter and leaves with Escape', async () => {
    saved(SOLD.slice(0, 5)); await open();
    key('b'); key('D'); key('d');
    expect(all('.deal-option input').map((x) => (x as HTMLInputElement).checked)).toEqual([false, true, false, false, false, false]);
    expect(goButton()!.disabled).toBe(true); key('Enter'); expect(keptOf('concrete')!.moves.length).toBe(5);
    key('c'); expect(goButton()!.disabled).toBe(false); key('Enter');
    await waitFor(() => expect(keptOf('concrete')!.moves[5]).toEqual({ scene: 'list', picks: ['b1', 'b2'] })); await steady();
    key('Enter'); await waitFor(() => expect(h1()).toBe('Letters that look alike'));
    // In a box for a number, Enter belongs to the box.
    const box = document.querySelector('.deal-task input')!; key('Enter', box); expect(keptOf('concrete')!.moves.length).toBe(6);
    key('Escape'); expect(router.get().screen).toBe('deals');
  });
  it('will not pick what is shut, more than it may, or a second one where one is asked', async () => {
    saved(SOLD.slice(0, 4)); await open();
    key('e'); expect(all('.deal-option.on').length).toBe(0);
    for (const k of 'abcd') key(k);
    expect(all('.deal-option.on').length).toBe(3); expect(words(all('.deal-option')[4])).toContain('Not possible.');
    cleanup(); saved(SOLD.slice(0, 8)); await open(); key('a'); key('c');
    expect(all('.deal-option.on').map((x) => words(x.querySelector('strong')))).toEqual(['Say that you will look into it, and wait']);
    expect(all('#deal-go').length).toBe(1);
  });
  it('lets people talk one at a time, quickly, and brings the next line on Enter', async () => {
    screen({ still: false });
    // One that nobody has opened on this visit yet.
    await open('oil-moves', '.deal-line');
    const lines = engine.play(engine.mandates[3], []).scene!.lines;
    expect(all('.deal-line').length).toBe(1); expect(goButton()).toBeNull();
    key('Enter'); await waitFor(() => expect(all('.deal-line').length).toBe(2));
    const rest = button(/^Show the rest$/)!;
    rest.focus(); press(rest); await waitFor(() => expect(all('.deal-line').length).toBe(lines.length));
    await waitFor(() => expect(goButton()).toBeTruthy()); expect(button(/^Show the rest$/)).toBeUndefined();
    await waitFor(() => expect(document.activeElement).toBe(goButton()));
    // Somebody who has heard it does not have to hear it again.
    cleanup(); await open('oil-moves'); expect(all('.deal-line').length).toBe(lines.length);
  });
  it('stops a range that nobody could defend, and says what the dials mean', async () => {
    saved(SOLD.slice(0, 3)); await open();
    const [low, high] = all('.deal-dials input[type=range]');
    fireEvent.input(high, { target: { value: '7' } });
    await waitFor(() => expect(words(document.querySelector('.deal-means'))).toBe('The low end has to be below the high end.'));
    expect(goButton()!.disabled).toBe(true); key('Enter'); expect(keptOf('concrete')!.moves.length).toBe(3);
    fireEvent.input(high, { target: { value: '9' } }); fireEvent.input(low, { target: { value: '7.5' } });
    await waitFor(() => expect(goButton()!.disabled).toBe(false));
    expect(document.querySelector('.deal-means')!.getAttribute('role')).toBe('status');
  });
});

describe('on a phone', () => {
  it('hands the papers over in the conversation, and opens the buyers and the file over the page', async () => {
    screen({ narrow: true });
    saved(SOLD.slice(0, 6)); await open();
    expect(document.querySelector('.deal-desk')).toBeNull(); speaks('phone'); reads('phone');
    const papers = at(SOLD.slice(0, 6)).scene!.papers;
    expect(all('.deal-hand button').length).toBe(papers.length);
    press(all('.deal-hand button')[0]);
    await waitFor(() => expect(document.querySelector('dialog .deal-letterhead')).toBeTruthy());
    expect(words(document.querySelector('dialog .deal-letterhead'))).toContain(papers[0].from!); expect(words(document.querySelector('dialog'))).toContain(`1 of ${papers.length}`);
    press(button(/^Next$/, document.querySelector('dialog')!)); await waitFor(() => expect(words(document.querySelector('dialog .deal-letterhead'))).toContain(papers[1].from!));
    press(all('dialog button').find((b) => /close/i.test(named(b)))); await waitFor(() => expect(document.querySelector('dialog[open]')).toBeNull());
    press(button(/^Buyers 4$/)); await waitFor(() => expect(all('dialog .deal-buyer').length).toBe(4));
  });
});

describe('tables on paper', () => {
  it('lines amounts up on the right, also when they come written out, and leaves words alone', () => {
    const rows = [['Heron Bedding', '$1,145m', '5%', 'March 2026', '17.5x', '$8.1m to $9m'], ['Ridge Boots', '−$3.8m', '11%', '45 days', '6x', '$60m']];
    expect(lined({ type: 'table', rows })).toBe('deal-r2 deal-r3 deal-r5 deal-r6');
    expect(lined({ type: 'table', rows: [...rows, ['Alder Tools', 'cash', '7%', '', '9.1x', '$4m']] })).toBe('deal-r3 deal-r5 deal-r6');
    // Numbers are lined up by the shared table, and a name in the first column never is.
    expect([lined({ type: 'table', rows: [['2026', 10.5], ['2027', 11]] }), lined({ type: 'table', rows: [] }), lined({ type: 'text', text: '$5m' }), lined(undefined)]).toEqual(['', '', '', '']);
  });
});

describe('what goes on the record', () => {
  it('counts the first try of a question, under practice, and only the first time through', async () => {
    played = 0; await open(); await act({ scene: 'call' });
    await onward();
    await act({ scene: 'adjust', score: 0 });
    const score = keptOf('concrete')!.moves[1].score!;
    expect(score).toBeLessThan(1); expect(mind().attempts).toMatchObject([{ item: 'deal:concrete/adjust', skills: ['acct.qoe'], where: 'deal', right: false }]);
    // The second time through is the same question again, so it says nothing new about them.
    keep('concrete', { ...keptOf('concrete')!, moves: SOLD.slice(0, 1), read: 1, ended: { sold: true, price: 1, toOwner: 1, best: 2, days: 1, at: 1, moves: [SOLD[0], { scene: 'adjust', score }, ...SOLD.slice(2)] } });
    cleanup(); await open(); press(button(/^Work it out again$/)); played = 1; await act({ scene: 'adjust', score: 1 });
    expect(keptOf('concrete')!.moves[1].score).toBe(1); expect(mind().attempts.length).toBe(1);
  });
});
