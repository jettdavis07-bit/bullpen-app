/** Deals that fall apart: what the last page says of each choice has to be true without a sale as well. */
import { describe, expect, it } from 'vitest';
import { roundTo } from '~/core/num';
import { Rng } from '~/core/rng';
import { text as plain } from '~/core/rich';
import { engine } from '~/deals/engine';
import { bestOf, playOut } from '~/deals/engine/judge';
import { without, type Fell, type Spec, type State } from '~/deals/engine/model';
import { has } from '~/deals/engine/money';
import { fits, run, sceneOf, type Chooser } from '~/deals/engine/run';
import type { Deal, Move, Outcome } from '~/deals/types';
import { gap, story } from '~/deals/words';
import { anyMove, byId, MANDATES } from './play';

type Row = Outcome['judgments'][number];
const specs: readonly Spec[] = [...(MANDATES as readonly Spec[]), engine.fresh(3) as Spec, engine.fresh(8) as Spec];

/** A deal played at random. Two times out of three every number is wrong, which is the quickest way to lose an owner. */
function through(spec: Spec, seed: number): { s: State; moves: Move[] } {
  const moves: Move[] = [];
  const { s } = run(spec, (step, at) => { const scene = sceneOf(step, at), move = anyMove(scene, new Rng(1000 * seed + moves.length)); if (scene.ask.kind === 'task') move.score = seed % 3 ? 0 : 1; moves.push(move); return move; }, { quiet: false });
  return { s, moves };
}
function play(spec: Spec, seed: number): { deal: Deal; moves: Move[] } { const { moves } = through(spec, seed); return { deal: engine.play(spec, moves), moves }; }
const LOST = specs.flatMap((spec) => [1, 2, 3, 4, 5, 6].map((seed) => ({ spec, seed, ...play(spec, seed) }))).filter((x) => !x.deal.outcome!.sold);
const rows: { at: string; row: Row }[] = LOST.flatMap(({ spec, seed, deal }) => deal.outcome!.judgments.map((row) => ({ at: `${spec.id} ${seed} ${row.scene}`, row })));

/** The same deal with one choice changed, played through from the first call. The person’s own moves stay until a scene offers something new or their move does not fit. From there a sensible person plays on, and `turned` says from where. `stop` starts that at a given scene. */
function again(spec: Spec, moves: readonly Move[], changed: Move | null, stop?: string): { s: State; turned?: string } {
  const own = new Map(moves.map((m) => [m.scene, m])), open = new Map<string, string[]>();
  run(spec, (step, s) => { if (step.choice) open.set(step.id, step.choice(s).ids); return own.get(step.id)!; });
  let turned: string | undefined, past = false;
  const choose: Chooser = (step, s) => {
    if (changed && step.id === changed.scene) { past = true; return changed; }
    const mine = own.get(step.id);
    if (step.id === stop) turned = step.id;
    if (past && !turned && step.choice && (!mine || !fits(step, s, mine) || step.choice(s).ids.some((id) => open.has(step.id) && !open.get(step.id)!.includes(id)))) turned = step.id;
    if (!turned && mine && fits(step, s, mine)) return mine;
    return spec.usual?.[step.id]?.(s) ?? step.usual?.(s) ?? { scene: step.id, score: 1 };
  };
  const { s } = run(spec, choose);
  return { s, ...(turned ? { turned } : {}) };
}

describe('what another choice would have done for a deal that fell apart', () => {
  const spec = byId('bolts') as Spec, sold = bestOf(spec).s, gone = { ...sold, over: 'unsold' as const, chosen: null, bid: null, day: 100 } as State;
  const say = (x: Partial<Fell>): string => without({ at: gone, move: { scene: 'x' }, mine: gone, own: gone, money: 0, sells: false, ...x }), who = spec.client.short;
  it('names the buyer and the price when there would have been a sale, and says whether it was worth having', () => {
    const buyer = `to ${sold.chosen!.name} for $${roundTo(sold.bid!.headline, 1)}m`;
    expect(sold.over).toBe('sold');
    expect(say({ theirs: sold, money: 12.3, sells: true })).toBe(`The better choice would have ended in a sale, ${buyer}. ${who} would have had about $12.3m more than a company that nobody bought is worth.`);
    expect(say({ theirs: sold, money: -4, sells: true })).toBe(`The other choice would have ended in a sale, ${buyer}. ${who} would have had about $4m less than a company that nobody bought is worth.`);
    expect(say({ theirs: sold, money: 0, sells: true })).toBe(`The other choice would have ended in a sale, ${buyer}, and left ${who} with as much as a company that nobody bought is worth.`);
  });
  it('says that the sale was lost later when a sensible person would still have sold it from there', () => {
    expect(say({ own: sold, theirs: sold, money: 2.5, sells: true })).toBe(`The sale was lost later. Had the rest gone well, the better choice here would have brought ${who} about $2.5m more.`);
    expect(say({ own: sold, theirs: sold, money: -2.5, sells: true })).toBe(`The sale was lost later. Had the rest gone well, the other choice here would have brought ${who} about $2.5m less.`);
    expect(say({ own: sold, theirs: sold, sells: true })).toBe('The sale was lost later. Had the rest gone well, this would have made no difference.');
    expect(say({ own: sold, theirs: gone, money: -8 })).toBe('The sale was lost later. Had the rest gone well, this choice would still have led to one, and the other one would not.');
  });
  it('says so when nothing here would have saved it', () => {
    expect(say({})).toBe('No other choice here would have saved the sale.');
    expect(say({ theirs: gone })).toBe('No other choice here would have saved the sale.');
    expect(say({ theirs: gone, sells: true })).toBe('Another choice here would have ended in a sale, for less than the company is worth unsold.');
  });
  it('counts the days of an owner whose money has to earn a return', () => {
    const fund = byId('candles') as Spec, slow = { ...gone, spec: fund } as State, quick = { ...slow, day: 69 } as State, one = { ...slow, day: 101 } as State;
    expect(fund.hurdle).toBeGreaterThan(0);
    expect(say({ mine: slow, own: slow, theirs: quick, money: 1.8 })).toBe('No other choice here would have saved the sale. The best other one would have been over 31 days sooner. A fund counts every day, so Corinne would have had about $1.8m more.');
    expect(say({ mine: slow, own: slow, theirs: one, money: -0.1 })).toBe('No other choice here would have saved the sale. The best other one would have taken 1 day longer. A fund counts every day, so Corinne would have had about $0.1m less.');
    // Money that does not come from the days is not explained by them.
    expect(say({ mine: slow, own: slow, theirs: one, money: 0.4 })).toBe('No other choice here would have saved the sale. The best other one would have left Corinne with about $0.4m more.');
    expect(say({ theirs: { ...gone, day: 60 } as State, money: 0.4 })).toBe(`No other choice here would have saved the sale. The best other one would have left ${who} with about $0.4m more.`);
  });
});

describe('the last page of a deal that fell apart', () => {
  it('is looked at in enough deals, and in nearly every scene that has a judgment', () => {
    expect(LOST.length).toBeGreaterThan(30); expect(new Set(LOST.map((x) => x.spec.id)).size).toBeGreaterThan(8);
    expect(new Set(rows.map((x) => x.row.scene)).size).toBeGreaterThan(12);
    expect(rows.filter((x) => x.row.saves).length).toBeGreaterThan(20); expect(rows.filter((x) => x.row.later).length).toBeGreaterThan(5);
  });
  it('never speaks of a sale, a closing or a price as if there had been one', () => {
    const wrong = /the closing\b(?! can also break| the two are competitors)|got the company|ended up with the company|nobody had to explain|for the same money|brought the same money|the owner (?:would have had|about)|cost (?:the owner )?about|worth about \$[\d.]+m more\.$|That was worth|there would have been no sale|keep each of them honest|In the end it was sold|would have brought more/;
    const bad = rows.filter(({ row }) => wrong.test(plain(row.say).replace('There was no closing', ''))).map(({ at, row }) => `${at}: ${plain(row.say)}`);
    expect(bad).toEqual([]);
  });
  it('says in every row what the other choice would have done for the sale, in the direction of the money', () => {
    for (const { at, row } of rows) {
      const say = plain(row.say), about = [...say.matchAll(/about \$([\d.]+)m (more|less)/g)];
      expect(say, at).toMatch(/The sale was lost later\.|would have ended in a sale|No other choice here would have saved the sale\./);
      expect(/The sale was lost later\./.test(say), at).toBe(!!row.later);
      expect(/The better choice would have ended in a sale, to /.test(say), at).toBe(!!row.saves);
      expect(row.saves && row.later, at).toBeFalsy();
      if (row.saves) expect(row.money, at).toBeGreaterThan(0);
      // One amount at the most, and it is the amount beside the bar.
      expect(about.length, `${at}: ${say}`).toBeLessThanOrEqual(1);
      if (about.length) { expect(Number(about[0][1]), at).toBeCloseTo(Math.abs(row.money), 6); expect(about[0][2], at).toBe(row.money > 0 ? 'more' : 'less'); }
      // A way that sells nothing cannot be the better one where this one still led to a sale.
      else if (Math.abs(row.money) > 0.05) { expect(say, at).toMatch(/and the other one would not/); expect(row.money, at).toBeLessThan(0); }
      // Without a difference there is nothing to recommend.
      if (!row.money && !row.later && /No other choice/.test(say)) expect(row.instead, at).toBeNull();
    }
  });
  it('is right about it: every choice is changed by hand and the deal played again', () => {
    let saved = 0, later = 0, none = 0, cheap = 0;
    for (const { spec, seed, deal, moves } of LOST.filter((_, i) => i % 2 === 0)) {
      const ends = new Map<string, Move[]>();
      run(spec, (step, s) => { if (step.tries) ends.set(step.id, step.tries(s).filter((m) => fits(step, s, m))); return moves.find((m) => m.scene === step.id)!; });
      for (const row of deal.outcome!.judgments) {
        const at = `${spec.id} ${seed} ${row.scene}`, mine = moves.find((m) => m.scene === row.scene)!, same = (m: Move): boolean => JSON.stringify([[...(m.picks ?? [])].sort(), m.values]) === JSON.stringify([[...(mine.picks ?? [])].sort(), mine.values]);
        const others = ends.get(row.scene)!.filter((m) => !same(m)).map((m) => { const x = again(spec, moves, m), own = x.turned ? again(spec, moves, null, x.turned).s : again(spec, moves, null).s; return { x: x.s, own, money: roundTo(has(x.s) - has(own), 1) }; });
        expect(again(spec, moves, null).s.over, at).toBe('unsold');
        const saves = others.filter((o) => o.x.over === 'sold' && o.own.over === 'unsold' && o.money > 0), say = plain(row.say);
        if (row.saves) { saved++; expect(Math.max(...saves.map((o) => o.money)), at).toBeCloseTo(row.money, 6); }
        if (row.later) { later++; expect(others.some((o) => o.own.over === 'sold'), at).toBe(true); }
        if (/No other choice here would have saved the sale/.test(say)) { none++; expect(others.some((o) => o.x.over === 'sold'), at).toBe(false); }
        if (/Another choice here would have ended in a sale, for less/.test(say)) { cheap++; expect(others.some((o) => o.x.over === 'sold'), at).toBe(true); expect(saves, at).toEqual([]); }
      }
    }
    expect(saved).toBeGreaterThan(10); expect(later).toBeGreaterThan(2); expect(none).toBeGreaterThan(40); expect(cheap).toBeGreaterThan(0);
  });
  it('puts a choice that would have saved the deal before one that cost more, and Renata names the same one', () => {
    let first = 0, over = 0;
    for (const { spec, seed, deal } of LOST) {
      const o = deal.outcome!, at = `${spec.id} ${seed}`, { costs, most } = gap(o), saves = costs.filter((j) => j.saves), say = plain(o.say);
      if (!saves.length) { if (!/numbers were wrong the first time/.test(say)) expect(say, at).toContain('No single change would have brought a sale worth having'); continue; }
      first++; expect(most!.saves, at).toBe(true); expect(most!.money, at).toBe(Math.max(...saves.map((j) => j.money))); expect(say, at).toContain(`“${plain(most!.title)}”`);
      if (costs.some((j) => j.money > most!.money)) over++;
    }
    expect(first).toBeGreaterThan(10); expect(over).toBeGreaterThan(0);
  });
  it('only calls a choice one that worked when the sale was lost after it', () => {
    for (const { spec, seed, deal } of LOST) {
      const o = deal.outcome!, worked = story(deal, o).find((s) => s.head === 'A decision that worked');
      if (worked) expect(plain(worked.text), `${spec.id} ${seed}`).toContain('The sale was lost later.');
    }
  });
  it('says that all of the numbers were wrong when they were', () => {
    const say = LOST.filter((x) => x.deal.outcome!.numbers.right === 0 && x.deal.outcome!.numbers.of > 1).map((x) => plain(x.deal.outcome!.say)).filter((t) => /numbers were wrong/.test(t));
    expect(say.length).toBeGreaterThan(5); for (const t of say) expect(t).toMatch(/All (two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) numbers were wrong the first time/);
  });
});

describe('an owner who was told too much', () => {
  it('is said to refuse the price when it is below what was named, and what the offer is worth when only that is', () => {
    const seen = { price: 0, worth: 0 };
    for (let seed = 0; seed < 46; seed++) {
      const { s } = through(byId('bolts') as Spec, seed), m = /^Amparo had been told \$([\d.]+)m at the least, and would not sign for \$([\d.]+)m(?:, which is worth about \$([\d.]+)m once the risk in it is counted)?\.$/.exec(plain(s.end));
      expect(!!m, `${seed}: ${plain(s.end)}`).toBe(!!s.notes.refused);
      if (!m) continue;
      const [low, price, worth] = m.slice(1).map(Number);
      if (price < low) { seen.price++; expect(m[3], String(seed)).toBeUndefined(); } else { seen.worth++; expect(worth, String(seed)).toBeLessThan(low); }
    }
    expect(seen.price).toBeGreaterThan(3); expect(seen.worth).toBeGreaterThan(0);
  });
  it('sells when a sensible person plays', () => { expect(playOut(byId('bolts') as Spec, new Map()).s.over).toBe('sold'); });
});
