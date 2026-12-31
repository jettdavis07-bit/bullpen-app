// @vitest-environment happy-dom
/** Saving and opening deals, and the sentences around them, without a page. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { done, store, toys } from '~/core/app';
import { allKept, keep, keptOf, movesFrom, read, standing, type Kept } from '~/deals/shelf';
import { backTo, glassFor, goOn, isOver, lastTime, madeUp, mandateFor, move, newSlug, nextDeal, openDeal, sameTask, shareOf, shown, startOver, toTheEnd, type Open } from '~/deals/state';
import type { Effect, Move, Outcome } from '~/deals/types';
import { bidText, buyersIn, changed, dayLine, ended, gap, moved, process, short, starts, story, trustLedger, trustOf, trusts, worth, type Judgment } from '~/deals/words';
import { problems } from '../helpers/text';
import { engine, KEPT, SOLD } from './standin';

vi.mock('node:fs', async (real) => { const fs = await real<typeof import('node:fs')>(); return { ...fs, readFileSync: (p: string | URL, how: 'utf8') => fs.readFileSync(typeof p !== 'string' && p.protocol === 'http:' ? `.${p.pathname}` : p, how) }; });
vi.mock('~/deals/open', async () => await import('./standin'));
beforeEach(async () => { await store.startOver(); vi.useRealTimers(); });

const concrete = engine.mandates[0], blank: Kept = { moves: [], read: 0, seed: concrete.seed, at: 1, ms: 0, stage: 'call', day: 1 };
/** Plays moves the way the page does: each one, and then on from what it changed. */
const play = (o: Open, moves: readonly Move[]): Open => moves.reduce((x, m) => { let y = move(x, m)!; expect(y, m.scene).toBeTruthy(); while (y.kept.read < y.kept.moves.length) y = goOn(y); return y; }, o);

describe('a deal in storage', () => {
  it('puts any stored value in order', () => {
    expect([null, undefined, 3, 'x'].map(read)).toEqual([null, null, null, null]);
    expect(read({})).toEqual({ moves: [], read: 0, seed: 0, at: 0, ms: 0, day: 1, stage: 'call' });
    expect(movesFrom([{ scene: 'a', picks: ['x', 4, 'y'], values: { low: 3, high: 'no', odd: Infinity }, score: 7 }, { scene: 'b' }, { picks: [] }, { scene: 'c' }])).toEqual([{ scene: 'a', picks: ['x', 'y'], values: { low: 3 }, score: 1 }, { scene: 'b' }]);
    for (const hole of [null, 0, 'a', [], { scene: '' + 1, picks: 'x' }]) expect(movesFrom([{ scene: 'a' }, hole, { scene: 'b' }]).length).toBe(hole && typeof hole === 'object' && 'scene' in hole ? 3 : 1);
    expect(read({ moves: [{ scene: 'a' }], read: 5, ms: -4, stage: 'bids', ended: { sold: 1, toOwner: 4, moves: 'x' }, before: 'no' })).toMatchObject({ read: 1, ms: 0, stage: 'bids', ended: { sold: true, toOwner: 4, price: 0, moves: [] } });
    expect(read({ before: 'no' })).not.toHaveProperty('before');
  });
  it('says how somebody stands with it', () => {
    expect(standing('concrete')).toMatchObject({ state: 'new', stages: 0 });
    keep('concrete', blank); expect(standing('concrete').state).toBe('new');
    keep('concrete', { ...blank, moves: SOLD.slice(0, 7), read: 7, stage: 'bids' }); expect(standing('concrete')).toMatchObject({ state: 'started', stages: 4 });
    const ended = { sold: true, price: 60, toOwner: 40, best: 50, days: 100, at: 1, moves: SOLD };
    keep('concrete', { ...blank, moves: SOLD, read: SOLD.length, stage: 'close', ended }); expect(standing('concrete')).toMatchObject({ state: 'done', stages: 8 });
    // Opened again at one judgment, and begun again from nothing.
    keep('concrete', { ...blank, moves: SOLD.slice(0, 8), read: 8, stage: 'meetings', branch: true, ended }); expect(standing('concrete').state).toBe('started');
    keep('concrete', { ...blank, ended }); expect(standing('concrete').state).toBe('done');
  });
  it('never writes a field that is not there, which the storage of the account refuses', () => {
    keep('concrete', { ...blank, before: undefined, branch: undefined });
    expect(Object.keys(keptOf('concrete')!)).not.toContain('before');
  });
});

describe('a deal in play', () => {
  it('does not replace a newer deal when an old screen makes one more move', () => {
    const stale = openDeal('concrete')!;
    let fresh = openDeal('concrete')!;
    for (const m of SOLD.slice(0, 3)) fresh = move(fresh, m)!;
    expect(move(stale, SOLD[0])!.kept.moves).toEqual(fresh.kept.moves);
    expect(keptOf('concrete')!.moves).toEqual(fresh.kept.moves);
  });
  it('goes from the first move to the end, stops at what every move changed, and is saved all the way', () => {
    let o = openDeal('concrete')!;
    for (const [i, m] of SOLD.entries()) {
      expect(shown(o.deal, o.kept.read)!.scene.id).toBe(m.scene);
      o = move(o, m)!;
      expect(keptOf('concrete')!.moves.length).toBe(i + 1);
      const p = o.deal.past[i], loud = p.after.length + p.effects.length > 0 || p.scene.ask.kind === 'task';
      expect(o.kept.read, m.scene).toBe(loud ? i : i + 1);
      // Somebody who closes the page here finds the same thing again.
      expect(JSON.stringify(shown(openDeal('concrete')!.deal, openDeal('concrete')!.kept.read))).toBe(JSON.stringify(shown(o.deal, o.kept.read)));
      if (loud) o = goOn(o);
    }
    expect(isOver(o)).toBe(true); expect(o.kept.ended).toMatchObject({ sold: true, toOwner: o.deal.outcome!.toOwner, moves: SOLD });
  });
  it('does not take a move that the engine would not', () => {
    const o = openDeal('concrete')!;
    expect(move(o, { scene: 'peg', score: 1 })).toBeNull(); expect(keptOf('concrete')).toBeNull();
  });
  it('does not end before the last thing has been seen', () => {
    let o = play(openDeal('concrete')!, KEPT.slice(0, -1));
    o = move(o, KEPT.at(-1)!)!;
    expect(o.deal.scene).toBeNull(); expect(isOver(o)).toBe(false); expect(o.kept.ended).toBeUndefined(); expect(done.get().size).toBe(0);
    o = goOn(o); expect(isOver(o)).toBe(true); expect(o.kept.ended).toMatchObject({ sold: false, toOwner: o.deal.outcome!.toOwner }); expect(done.one('deal:concrete')!.score).toBe(0); expect(toys.get().size).toBe(0);
  });
  it('keeps what still works of a deal that was rewritten, and forgets one about another company', () => {
    keep('concrete', { ...blank, moves: [...SOLD.slice(0, 4), { scene: 'gone' }, ...SOLD.slice(4)], read: 14, ms: 9 });
    const o = openDeal('concrete')!;
    expect(o.cut).toBe(true); expect(o.kept.moves).toEqual(SOLD.slice(0, 4)); expect(o.kept.read).toBe(4); expect(o.kept.ms).toBe(9);
    keep('concrete', { ...blank, moves: SOLD.slice(0, 4), read: 4, seed: 15 });
    expect(openDeal('concrete')!.kept.moves).toEqual([]); expect(openDeal('concrete')!.cut).toBe(true);
    keep('concrete', { ...blank, moves: SOLD.slice(0, 4), read: 4 }); expect(openDeal('concrete')!.cut).toBe(false);
  });
  it('goes back to a judgment, remembers what was done there, and can return to how it ended', () => {
    const first = play(openDeal('concrete')!, SOLD), back = backTo(first, 'found');
    expect(back.deal.scene!.id).toBe('found'); expect(back.kept.moves).toEqual(SOLD.slice(0, 8)); expect(back.kept.branch).toBe(true);
    const was = lastTime(back);
    expect(was(back.deal.scene!)!.move.picks).toEqual(['wait']);
    expect(lastTime(first)(back.deal.scene!)).toBeUndefined();
    const again = toTheEnd(back);
    expect(isOver(again)).toBe(true); expect(again.kept.moves).toEqual(SOLD); expect(done.one('deal:concrete')!.times).toBe(1); expect(again.kept.before).toBeUndefined();
    const over = startOver(again);
    expect(over.kept.moves).toEqual([]); expect(over.kept.ended!.toOwner).toBe(first.deal.outcome!.toOwner);
    // Played from the first call once more, it is another deal done, and the ending before it is there to compare with.
    const twice = play(over, SOLD.map((m) => (m.scene === 'found' ? { scene: 'found', picks: ['all'] } : m)));
    expect(done.one('deal:concrete')!.times).toBe(2); expect(twice.kept.before!.toOwner).toBe(first.deal.outcome!.toOwner); expect(twice.kept.ended!.toOwner).toBe(twice.deal.outcome!.toOwner);
  });
  it('knows whether a question is the one from last time', () => {
    const t = engine.play(concrete, SOLD).past.find((p) => p.scene.ask.kind === 'task')!.scene.ask;
    if (t.kind !== 'task') throw new Error('no question');
    expect(sameTask(t.task, structuredClone(t.task))).toBe(true); expect(sameTask(t.task, { ...t.task, prompt: 'Another one.' })).toBe(false); expect(sameTask(undefined, t.task)).toBe(false);
  });
  it('makes up a company from a number in the address, the same one every time', () => {
    for (const seed of [0, 1, 35, 123_456, 4_294_967_295]) { const slug = newSlug(seed); expect(slug).toMatch(/^new-[0-9a-z]{1,7}$/); expect(mandateFor(slug)!.seed).toBe(engine.fresh(seed).seed); }
    expect(mandateFor('new-')).toBeNull(); expect(mandateFor('new-zz zz')).toBeNull(); expect(mandateFor('moon')).toBeNull();
    keep('new-a', { ...blank, seed: 10, moves: [{ scene: 'call' }], read: 1, at: 5 }); keep('new-b', { ...blank, seed: 11, moves: [{ scene: 'call' }], read: 1, at: 9 }); keep('new-c', { ...blank, seed: 12 });
    expect(madeUp().map((x) => x.slug)).toEqual(['new-b', 'new-a']); expect(allKept().length).toBe(3);
  });
  it('points at what is open, then at the first that is new, then at nothing', () => {
    expect(nextDeal()).toMatchObject({ slug: 'concrete', on: false }); expect(nextDeal('concrete')).toMatchObject({ slug: 'two-sisters', on: false });
    keep('oil-moves', { ...blank, seed: 23, moves: [{ scene: 'call' }], read: 1 }); expect(nextDeal()).toMatchObject({ slug: 'oil-moves', on: true });
    const ended = { sold: false, price: 0, toOwner: 0, best: 5, days: 9, at: 1, moves: KEPT };
    for (const m of engine.mandates) keep(m.id, { ...blank, seed: m.seed, moves: KEPT, read: KEPT.length, ended });
    expect(nextDeal()).toBeNull();
  });
  it('puts a name on the glass that fits it', () => {
    const d = engine.play(concrete, SOLD), named = (name: string) => glassFor({ ...d, company: { ...d.company, name } }).shape;
    expect(glassFor(d)).toMatchObject({ title: d.company.name, line: d.outcome!.line, from: 'deal' });
    expect(named('Lowry Concrete Products')).not.toBe('plate'); expect(named('Hendricks Instrumentation')).toBe('plate'); expect(named('One Two Three Four Five Six Seven Eight Nine')).toBe('plate');
    expect([shareOf({ sold: true, toOwner: 45, best: 50 }), shareOf({ sold: false, toOwner: 45, best: 50 }), shareOf({ sold: true, toOwner: 60, best: 50 }), shareOf({ sold: true, toOwner: -2, best: 50 }), shareOf({ sold: true, toOwner: 1, best: 0 })]).toEqual([0.9, 0, 1, 0, 0]);
  });
});

describe('the words around it', () => {
  it('says when things happen', () => {
    expect([dayLine(0), dayLine(1), dayLine(5, 4), dayLine(19, 11), dayLine(33, 19), dayLine(61, 33), dayLine(94, 64), dayLine(4, 4)]).toEqual(['The day of the first call', 'Day 1', 'Day 5, the next day', 'Day 19, eight days later', 'Day 33, two weeks later', 'Day 61, four weeks later', 'Day 94, 30 days later', 'Day 4']);
    const d = engine.play(concrete, SOLD.slice(0, 6));
    expect([...starts(d)]).toEqual([['call', d.past[0].scene.day], ['pitch', d.past[3].scene.day], ['papers', d.past[4].scene.day], ['buyers', d.past[5].scene.day], ['bids', d.scene!.day]]);
  });
  it('calls people what they are called', () => { expect(['June Lowry', 'The Hendricks family', 'Mrs. Lowry', 'Alder Capital', 'Cher', 'Ana Maria Ruiz'].map(short)).toEqual(['June', 'The Hendricks family', 'Mrs. Lowry', 'Alder Capital', 'Cher', 'Ana Maria Ruiz']); });
  it('says what changed in plain numbers with their sign, and leaves out a change that rounds to nothing', () => {
    const e = (kind: Effect['kind'], by: number): Effect => ({ kind, by, say: 'Why.' }), all = [e('trust', 3.4), e('trust', -10), e('days', 6), e('days', 1), e('days', -4), e('money', -1.44), e('money', 0.8), e('secret', 0.12), e('buyer', -2)];
    expect(all.map((x) => Object.values(changed(x, 'June')).join(': '))).toEqual(['June’s trust: +3', 'June’s trust: -10', 'Time: 6 days', 'Time: 1 day', 'Time: 4 days sooner', 'What June can expect: -$1.4m', 'What June can expect: +$0.8m', 'Chance that word gets out: +12 points', 'Buyers: -2']);
    expect(all.every(moved)).toBe(true); expect([e('trust', 0.2), e('days', 0), e('money', 0.04), e('money', -0.02), e('secret', 0.001), e('buyer', 0)].map(moved)).toEqual([false, false, false, false, false, false]);
  });
  it('says how much somebody believes the bank, less and less as the number falls', () => { const xs = [95, 70, 50, 30, 5].map(trusts); expect(new Set(xs).size).toBe(5); for (const x of xs) expect(problems(`June ${x}.`, 'trust')).toEqual([]); });
  it('writes a bid as a range, or as one number when it is one', () => { expect([bidText({ low: 66.9, high: 70.9 }), bidText({ low: 60, high: 60 }), bidText({ low: 60.01, high: 60.04 })]).toEqual(['$66.9m to $70.9m', '$60m', '$60m']); });
  it('puts the same reason for more or less trust on one line, the largest first', () => {
    const d = engine.play(concrete, SOLD), at = (effects: Effect[]) => ({ ...d, past: d.past.map((p, i) => ({ ...p, effects: i < 3 ? effects : [] })) }), t = (by: number, say: string): Effect => ({ kind: 'trust', by, say });
    expect(trustOf(at([t(-4, 'A wrong number.'), t(1, 'A right one.'), { kind: 'days', by: 90, say: 'Rain.' }, t(0.1, 'Nothing much.')])).map(({ why, by, times }) => [why, by, times])).toEqual([['A wrong number.', -12, 3], ['A right one.', 3, 3]]);
    expect(trustOf(d).reduce((a, r) => a + r.by, 0)).toBe(d.past.flatMap((p) => p.effects).filter((e) => e.kind === 'trust').reduce((a, e) => a + e.by, 0));
  });
  it('adds the trust up from where it began to where it ended, with everything smaller on one line', () => {
    const d = engine.play(concrete, SOLD), began = engine.play(concrete, []).trust, all = trustLedger(d, began), t = (by: number, say: string): Effect => ({ kind: 'trust', by, say });
    expect(all.from + all.rows.reduce((a, r) => a + r.by, 0) + all.rest).toBe(all.to);
    const many = { ...d, trust: 40, past: d.past.map((p, i) => ({ ...p, effects: i ? [] : [t(-9, 'One.'), t(8, 'Two.'), t(-7, 'Three.'), t(6, 'Four.'), t(-5, 'Five.'), t(-4, 'Six.'), t(1, 'Seven.')] })) };
    expect(trustLedger(many, 50)).toMatchObject({ from: 50, to: 40, rest: -3 }); expect(trustLedger(many, 50).rows.map((r) => r.why)).toEqual(['One.', 'Two.', 'Three.', 'Four.', 'Five.']);
  });
  it('counts only buyers who were called and are still there', () => { const b = engine.play(concrete, SOLD.slice(0, 8)).bidders; expect(buyersIn(b).length).toBe(2); expect(buyersIn(b.map((x) => ({ ...x, state: 'on the list' as const })))).toEqual([]); });

  const j = (money: number, more: Partial<Judgment> = {}): Judgment => ({ scene: `s${money}`, stage: 'bids', title: 'Who meets the managers', did: 'You asked two of them.', instead: 'Ask all four', money, days: 0, say: 'Fewer buyers pushed the price less.', ...more });
  const outcome = (judgments: Judgment[], o: Partial<Outcome> = {}): Outcome => ({ ...engine.play(concrete, SOLD).outcome!, toOwner: 50, best: { toOwner: 56, price: 70, days: 100 }, judgments, ...o });
  it('adds the costs up and says what is left between them and the best sale', () => {
    expect([j(2), j(-1.25), j(0.02), j(0)].map(worth)).toEqual(['Cost $2m', 'Brought $1.3m', 'No difference', 'No difference']);
    const g = gap(outcome([j(2), j(-3), j(2.5), j(0.04)]));
    expect(g).toMatchObject({ sum: 4.5, more: 6, rest: 1.5 }); expect(g.costs.length).toBe(2); expect(g.most!.money).toBe(2.5);
    expect(gap(outcome([j(4), j(4)]))).toMatchObject({ sum: 8, more: 6, rest: -2 });
    // No sale: what the owner has instead of money is not in the outcome, so nothing is compared with the best one.
    expect(gap(outcome([j(12)], { sold: false, toOwner: 0 }))).toMatchObject({ sum: 12, more: 0, rest: 0 });
  });
  it('gives something to say that is true of this deal, in whole sentences', () => {
    for (const moves of [SOLD, KEPT]) {
      const d = engine.play(concrete, moves), o = outcome([j(2), j(-3, { title: 'Which one?', ...(moves === KEPT ? { later: true as const } : {}) })], moves === KEPT ? { sold: false } : {}), told = story(d, o), y = d.company.history.at(-1)!.is;
      expect(told.map((x) => x.head)).toEqual(['What it was', 'A decision that worked', 'A decision you would change']);
      for (const t of [process(d), ...told.map((x) => x.text)]) { expect(problems(t, 'story')).toEqual([]); expect(t).toMatch(/[.?!”]$/); expect(t).not.toMatch(/\.\.|undefined|NaN/); }
      expect(told[0].text).toContain(`$${Number(y.revenue.toFixed(1))}m of revenue`); expect(told[0].text.includes('It did not sell')).toBe(moves === KEPT);
      expect(told[1].text).toMatch(/^\*\*Which one\?\*\* You asked two of them\./); expect(told[2].text).toContain('The better way: ask all four. Fewer buyers');
    }
    expect(story(engine.play(concrete, SOLD), outcome([])).length).toBe(1);
    // Without a sale a choice only worked if the sale was lost after it.
    expect(story(engine.play(concrete, KEPT), outcome([j(2), j(-3)], { sold: false })).map((x) => x.head)).toEqual(['What it was', 'A decision you would change']);
    // A deal that never got to final bids has no week for them.
    expect(process(engine.play(concrete, SOLD.slice(0, 8)))).not.toContain('final bids, in week'); expect(process(engine.play(concrete, SOLD))).toContain('final bids, in week');
    expect([ended('Yes'), ended('Yes.'), ended('Yes?'), ended('He said “yes”')]).toEqual(['Yes.', 'Yes.', 'Yes?', 'He said “yes”']);
  });
});
