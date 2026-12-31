/** Deals with one or two buyers left, deals that fall apart, and what is said before anybody could know it. */
import { describe, expect, it } from 'vitest';
import { roundTo } from '~/core/num';
import { Rng } from '~/core/rng';
import { text as plain } from '~/core/rich';
import { engine } from '~/deals/engine';
import { begin } from '~/deals/engine/base';
import { bestOf, playOut } from '~/deals/engine/judge';
import { bidFrom, onTable, spanOf } from '~/deals/engine/market';
import { called, inState, names, saved, type Compared, type Spec, type State, type Suit } from '~/deals/engine/model';
import { run, sceneOf, type Chooser } from '~/deals/engine/run';
import { findings } from '~/deals/engine/stages/meetings';
import type { Move, Scene } from '~/deals/types';
import { anyMove, byId, MANDATES, through } from './play';

const specs: readonly Spec[] = [...(MANDATES as readonly Spec[]), ...[1, 2, 3, 6, 7, 9].map((n) => engine.fresh(n) as Spec)];
const words = (s: Scene): string[] => [...s.lines.map((l) => plain(l.text)), ...(s.ask.kind === 'choose' ? [s.ask.prompt, ...s.ask.options.flatMap((o) => [o.label, o.note ?? ''])] : s.ask.kind === 'task' ? [s.ask.task.prompt] : [])].map((t) => plain(t));
const real = (s: State): string[] => s.suits.filter((x) => x.limit > 0).map((x) => x.id);

describe('with one or two buyers left', () => {
  it('nobody speaks of several letters, bids or lenders when there is one', () => {
    // Words that only fit when there are two or more.
    const several = /\b(both of them|all of them|each of them|every letter|the letters|their letters|one of the buyers|every buyer|two of them|three of them|the others|highest one|which one|one of these|them all)\b/i, fine = /which one stays|One of them talks|Both of them, with Dana|before all the others|opinions here|do not discuss|Ask the best two/, found = new Set<string>();
    for (const spec of specs) for (let i = 0; i < 12; i++) through(spec, 50 + i, { 'buyers.list': (s) => new Rng(i).shuffle(real(s)).slice(0, 2), 'bids.invite': (s) => [inState(s, 'bidding')[0].id] }, (scene, s) => {
      const left = scene.id === 'final.pick' ? onTable(s).length : { bids: inState(s, 'bidding').length, meetings: inState(s, 'visiting').length, final: inState(s, 'final').length }[scene.stage as 'bids' | 'meetings' | 'final'];
      if (left === 1 && scene.id !== 'final.kitchen') for (const t of words(scene)) if (several.test(t) && !fine.test(t)) found.add(`${spec.id} ${scene.id}: ${t}`);
    });
    expect([...found]).toEqual([]);
  });
  it('what changed and what it cost is told of one buyer as well', () => {
    const several = /\b(the letters|the bids|the final bids are|the others would|another buyer|one of the buyers|their letters)\b|buyers’/i, found = new Set<string>(); let ends = 0;
    for (const spec of specs.slice(0, 10)) {
      const list = engine.play(spec, playOut(spec, new Map()).moves).past.find((p) => p.scene.id === 'bids.invite')!.scene.ask;
      if (list.kind !== 'choose') throw new Error('no list');
      for (const { id } of list.options.slice(0, 3)) {
        const { past, outcome } = engine.play(spec, playOut(spec, new Map([['bids.invite', { scene: 'bids.invite', picks: [id] }], ['meet.found', { scene: 'meet.found', picks: ['give'] }]])).moves);
        for (const p of past.slice(past.findIndex((x) => x.scene.id === 'bids.invite') + 1)) for (const t of [...p.scene.papers.map((x) => x.title), ...p.effects.map((e) => plain(e.say)), ...p.after.map((l) => plain(l.text))]) if (several.test(t)) found.add(`${spec.id} ${p.scene.id}: ${t}`);
        for (const j of outcome!.judgments) if (/^(bids.invite|meet|final|close)/.test(j.scene)) for (const t of [j.did, j.instead ?? '', j.say]) if (several.test(plain(t))) found.add(`${spec.id} judged ${j.scene}: ${plain(t)}`);
        ends++;
      }
    }
    expect([...found]).toEqual([]); expect(ends).toBeGreaterThan(20);
  });
  it('a letter whose range has closed up names one price', () => {
    const spec = byId('bolts') as Spec, past = engine.play(spec, playOut(spec, new Map([['buyers.list', { scene: 'buyers.list', picks: ['b2', 'd1'] }]])).moves).past, { ask, papers } = past.find((p) => p.scene.id === 'bids.letters')!.scene;
    if (ask.kind !== 'task') throw new Error('no task');
    expect(papers.length).toBe(1); expect(JSON.stringify(papers[0])).toContain('we value Cantu Fasteners at **$80m**');
    expect(plain(ask.task.prompt)).toBe('The letter names one price, in cash, for the whole business. What multiple of EBITDA is Delgado Bearing & Supply ready to pay?');
  });
  it('a price for one letter is asked for as one', () => {
    const spec = byId('bolts') as Spec;
    through(spec, 3, { 'buyers.list': ['b1', 'd1'] }, (scene, s) => {
      if (scene.id !== 'bids.letters') return;
      expect(inState(s, 'bidding').map((x) => x.id)).toEqual(['b1']); expect(plain(scene.lines[0].text)).toBe('One of them wrote. It is “excited” twice on one page.');
      if (scene.ask.kind !== 'task') throw new Error('no task'); expect(plain(scene.ask.task.prompt)).toMatch(/^The letter /);
    });
  });
});

describe('what nobody can know yet', () => {
  it('stays unsaid when the bank said nothing, until somebody finds it', () => {
    const found = new Set<string>(); let looked = 0;
    for (const spec of specs) {
      const { snag } = spec, bare = snag.name.toLowerCase().replace(/^the /, ''), until = snag.shows === 'close' ? 'close.retrade' : 'meet.found', order = ['bids', 'meetings', 'final', 'close'];
      for (let i = 0; i < 8; i++) {
        let out = false;
        through(spec, 200 + i, { 'papers.snag': ['never'] }, (scene, s) => {
          if (scene.id === until || (snag.shows === 'meetings' && s.notes.over !== undefined)) out = true;
          if (out || !order.includes(scene.stage)) return;
          looked++;
          // The old plant is on the owner’s own list too, for the severance.
          for (const t of words(scene)) if (t.toLowerCase().replace('severance from the old plant', '').includes(bare)) found.add(`${spec.id} ${scene.id}: ${t}`);
          if (scene.id === 'meet.price' && scene.ask.kind === 'task' && JSON.stringify(scene.ask.task).toLowerCase().includes(bare)) found.add(`${spec.id} ${scene.id} task`);
        });
      }
    }
    expect([...found]).toEqual([]); expect(looked).toBeGreaterThan(200);
  });
  it('the findings are what buyers know, and only what lowers EBITDA for good is multiplied', () => {
    const at = (id: string, spoke: State['spoke'], conceded: number): State => { const s = begin(byId(id) as Spec, true); s.spoke = spoke; s.conceded = conceded; return s; };
    // Bolts: $0.4m of racks, a rent that is $0.3m a year too low, and an argument about $0.2m of freight.
    const told = findings(at('bolts', 'early', 0));
    expect(told.once.map((x) => x.amount)).toEqual([0.4]); expect(told.yearly?.name).toBe('the rent on the warehouse'); expect(told.rows).toBe(2);
    expect(findings(at('bolts', 'never', 0))).toEqual({ yearly: null, once: [{ name: 'the repair', amount: 0.4 }], rows: 1 });
    expect(findings(at('bolts', 'never', 0.2)).yearly).toEqual({ name: 'freight', amount: 0.2, ours: false });
    // The nephew’s restaurant is paid once, so it stands next to the trucks.
    expect(findings(at('boat', 'asked', 0.2))).toEqual({ yearly: { name: 'the hot summer', amount: 0.2, ours: false }, once: [{ name: 'the repair', amount: 0.5 }, { name: 'the nephew’s restaurant', amount: 1.4 }], rows: 3 });
  });
  it('the sum of the findings, by hand', () => {
    // Boat, told early and argued about until $0.2m was left: 0.2 * 8.9 = 1.78, so $1.8m. Then 0.5 + 1.4 = 1.9, and 3.7 together.
    let seen = 0;
    through(byId('boat') as Spec, 4, { 'papers.snag': ['early'], 'meet.found': ['hold'] }, (scene) => {
      if (scene.id !== 'meet.price' || scene.ask.kind !== 'task' || scene.ask.task.kind !== 'number') return;
      seen++; expect(scene.ask.task.fields.map((f) => [f.id, f.answer])).toEqual([['yearly', 1.8], ['once', 1.9], ['all', 3.7]]);
    });
    // Bolts, told nobody and gave nothing away: the racks alone. 0.4 * 9.7 = 3.88, so $3.9m, and $3.5m of it is too much.
    through(byId('bolts') as Spec, 4, { 'papers.snag': ['never'], 'meet.found': ['hold'] }, (scene) => {
      if (scene.id !== 'meet.price' || scene.ask.kind !== 'task' || scene.ask.task.kind !== 'number') return;
      seen++; expect(scene.ask.task.fields.map((f) => [f.id, f.answer])).toEqual([['once', 0.4], ['over', 3.5]]);
    });
    expect(seen).toBe(2);
  });
});

describe('small words', () => {
  it('a range counts at its middle until there is a final number', () => {
    const x: Pick<Suit, 'form'> = { form: { kind: 'cash' } };
    expect(bidFrom(x as Suit, 90, false, 80)).toMatchObject({ headline: 90, low: 80, worth: 85 });
    expect(bidFrom(x as Suit, 90, true)).toMatchObject({ headline: 90, worth: 90 });
    // A range that closes when it is rounded is one price.
    expect(bidFrom(x as Suit, 90.1, false, 90)).toMatchObject({ headline: 90, worth: 90 });
    expect(bidFrom(x as Suit, 90.1, false, 90).low).toBeUndefined();
    for (const spec of specs) { const s = begin(spec, true); for (const y of s.suits.filter((z) => z.letter === 'range' && z.limit > 0)) { const { floor, limit } = spanOf(s, y, s.base.ebitda, true); expect(limit).toBeGreaterThanOrEqual(floor); } }
  });
  it('a buyer without a name of its own is small in the middle of a sentence', () => {
    const of = (name: string): Suit => ({ name }) as Suit;
    expect(['A search fund in Dallas', 'An importer in Long Beach', 'Atlas Bearing'].map((x) => called(of(x)))).toEqual(['a search fund in Dallas', 'an importer in Long Beach', 'Atlas Bearing']);
    expect(names([of('Timber Ferry Fastener'), of('A search fund in Dallas')])).toBe('Timber Ferry Fastener and a search fund in Dallas');
  });
});

describe('a deal that falls apart', () => {
  // The owner is told a number that no letter will reach, and trust is gone before the end.
  const lost = (spec: Spec) => { let deal = engine.play(spec, []); const moves: Move[] = []; for (let i = 0; i < 60 && deal.scene; i++) { const { scene } = deal, move = anyMove(scene, new Rng(i)); if (scene.ask.kind === 'task') move.score = 0; moves.push(move); deal = engine.play(spec, moves); } return deal; };
  it('says what the company is still worth, and never more than the best sale', () => {
    let unsold = 0;
    for (const spec of specs) { const { outcome: o } = lost(spec); if (!o || o.sold) continue; unsold++; expect(o.kept, spec.id).toBeGreaterThan(0); expect(o.kept!).toBeLessThan(o.best.toOwner); expect(o.toOwner).toBe(0); expect(o.price).toBe(0); }
    expect(unsold).toBeGreaterThan(specs.length / 2);
  });
  it('blames the numbers when wrong numbers used up most of the trust', () => {
    const { outcome: o } = lost(byId('bolts') as Spec);
    expect(o!.sold).toBe(false); expect(plain(o!.say)).toMatch(/of the \w+ numbers were wrong the first time/);
  });
  it('tells what another choice would have done, in one sentence with a buyer and a price', () => {
    const spec = byId('bolts') as Spec, good = bestOf(spec).s, bad = { ...good, over: 'unsold' as const, chosen: null, bid: null } as State, x = { mine: bad, theirs: good, money: 12.3 } as Compared;
    expect(saved(x)).toContain(good.chosen!.name); expect(saved(x)).toContain(`$${roundTo(good.bid!.headline, 1)}m`); expect(saved(x)).toContain('$12.3m');
    expect(saved({ ...x, mine: good } as Compared)).toBeNull();
    expect(playOut(spec, new Map()).s.over).toBe('sold');
  });
});
