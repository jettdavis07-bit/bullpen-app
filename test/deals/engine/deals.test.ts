/** Whole deals. `PLAYS=2000 npx vitest run test/deals/engine` plays more of them. */
import { describe, expect, it } from 'vitest';
import type { Rich } from '~/core/exercise';
import { sum } from '~/core/num';
import { text as plain } from '~/core/rich';
import { engine } from '~/deals/engine';
import { bestOf, playMoves } from '~/deals/engine/judge';
import type { Spec } from '~/deals/engine/model';
import { stepsOf } from '~/deals/engine/run';
import { STAGES, type Deal, type Line, type Mandate, type Move, type Scene } from '~/deals/types';
import { blockProblems, taskProblems } from '../../helpers/task';
import { problems } from '../../helpers/text';
import { MANDATES, playRandom } from './play';

const PLAYS = Number(process.env.PLAYS ?? 40);
const seen = new Set<string>();
/** Each text is checked once, however many deals it turns up in. */
const once = (key: string, check: () => string[]): string[] => { if (seen.has(key)) return []; seen.add(key); return check(); };
const words = (t: Rich, at: string): string[] => once(t, () => problems(t, at));
const count = (t: string): number => plain(t).split(/\s+/).filter(Boolean).length;

function lineProblems(l: Line, at: string): string[] {
  const out = words(l.text, at);
  if (typeof l.who === 'string' && count(l.text) > 50) out.push(...once(`long ${l.text}`, () => [`${at}: ${l.who} talks for ${count(l.text)} words`]));
  if (l.subject) out.push(...words(l.subject, `${at} subject`));
  return out;
}
export function sceneProblems(s: Scene, at: string): string[] {
  const out: string[] = [], a = s.ask;
  if (!s.lines.length) out.push(`${at}: nobody says anything`);
  s.lines.forEach((l) => out.push(...lineProblems(l, at)));
  s.papers.forEach((p) => { out.push(...words(p.title, `${at} paper`)); p.blocks.forEach((b) => out.push(...once(JSON.stringify(b), () => blockProblems(b, `${at} ${p.title}`)))); });
  if (new Set(s.papers.map((p) => p.id)).size !== s.papers.length) out.push(`${at}: two papers with one id`);
  if (a.kind === 'task') out.push(...once(JSON.stringify(a.task), () => taskProblems(a.task, at)));
  if (a.kind === 'choose') {
    out.push(...words(a.prompt, at));
    if (a.options.filter((o) => !o.shut).length < a.min || a.min > a.max || new Set(a.options.map((o) => o.id)).size !== a.options.length) out.push(`${at}: options that cannot be picked`);
    a.options.forEach((o) => { out.push(...words(o.label, `${at} option`)); if (o.note) out.push(...words(o.note, `${at} note`)); if (o.shut) out.push(...words(o.shut, `${at} shut`)); o.facts?.forEach((f) => out.push(...words(f.label, `${at} fact`), ...words(f.value, `${at} fact`))); });
  }
  if (a.kind === 'set') {
    out.push(...words(a.prompt, at));
    a.dials.forEach((d) => { if (!(d.min < d.max && d.value >= d.min && d.value <= d.max && d.step > 0)) out.push(`${at}: dial ${d.id} does not work`); });
    const w = a.work(Object.fromEntries(a.dials.map((d) => [d.id, d.value])));
    if (w.stop || !w.out.length || w.out.some((x) => !Number.isFinite(x.value))) out.push(`${at}: the dials start somewhere that is not allowed`);
  }
  return out;
}
export function dealProblems(d: Deal, at: string): string[] {
  const out: string[] = [], o = d.outcome;
  let day = -1;
  for (const p of d.past) {
    const here = `${at} ${p.scene.id}`;
    out.push(...sceneProblems(p.scene, here));
    p.after.forEach((l) => out.push(...lineProblems(l, `${here} after`)));
    p.effects.forEach((e) => { out.push(...words(e.say, `${here} effect`)); if (!Number.isFinite(e.by)) out.push(`${here}: an effect without a number`); });
    if (p.scene.day < day) out.push(`${here}: day ${p.scene.day} comes after day ${day}`);
    day = p.scene.day;
  }
  if (d.day < day) out.push(`${at}: ends before its last scene`);
  if (!(d.trust >= 0 && d.trust <= 100 && d.secret >= 0 && d.secret <= 1)) out.push(`${at}: trust ${d.trust}, secret ${d.secret}`);
  d.bidders.forEach((b) => { if (b.bid && !(b.bid.low > 0 && b.bid.low <= b.bid.high)) out.push(`${at}: ${b.name} bids ${b.bid.low} to ${b.bid.high}`); if (b.why) out.push(...words(b.why, `${at} ${b.name}`)); });
  const order = d.past.map((p) => STAGES.findIndex((s) => s.id === p.scene.stage));
  if (order.some((x, i) => i > 0 && x < order[i - 1])) out.push(`${at}: stages out of order`);
  if (!o) return [...out, `${at}: no outcome`];
  if (d.scene) out.push(`${at}: over, and there is a scene`);
  if ([o.price, o.toOwner, o.days, o.best.toOwner, o.best.price, o.best.days].some((x) => !Number.isFinite(x) || x < 0)) out.push(`${at}: a broken outcome ${JSON.stringify([o.price, o.toOwner, o.best])}`);
  if (o.sold && (Math.abs(sum(o.wire.map((w) => w.amount)) - o.toOwner) > 0.051 || !o.price || !o.buyer)) out.push(`${at}: the wire comes to ${sum(o.wire.map((w) => w.amount))} and the owner gets ${o.toOwner}`);
  if (!o.sold && (o.price || o.toOwner || o.wire.length || o.buyer)) out.push(`${at}: not sold, and there is money`);
  if (o.best.toOwner < o.toOwner - 1e-9) out.push(`${at}: better than the best`);
  o.wire.forEach((w) => { out.push(...words(w.label, `${at} wire`)); if (w.say) out.push(...words(w.say, `${at} wire`)); if (!Number.isFinite(w.amount)) out.push(`${at}: ${w.label} is not a number`); });
  o.judgments.forEach((j) => { [j.did, j.say, j.title, ...(j.instead ? [j.instead] : [])].forEach((t) => out.push(...words(t, `${at} ${j.scene} judged`))); if (!Number.isFinite(j.money) || !Number.isFinite(j.days)) out.push(`${at}: ${j.scene} was worth ${j.money}`); });
  out.push(...words(o.say, `${at} last words`), ...words(o.line, `${at} line`));
  return out;
}

describe.each(MANDATES.map((m) => [m.id, m] as const))('%s', (id, m) => {
  const spec = m as Spec;
  it('can be played to the end in every way', { timeout: 120_000 }, () => {
    const found: string[] = [], ends = { sold: 0, unsold: 0 };
    for (let i = 0; i < PLAYS; i++) { const { deal } = playRandom(m, i * 7 + 1); found.push(...dealProblems(deal, `${id} play ${i}`)); ends[deal.outcome!.sold ? 'sold' : 'unsold']++; }
    expect(found.slice(0, 25)).toEqual([]);
    expect(ends.sold).toBeGreaterThan(PLAYS / 4);
  });
  it('has the right shape', () => {
    const { deal } = playRandom(m, 5), top = bestOf(spec), d = engine.play(m, top.moves), scenes = d.past.map((p) => p.scene), kinds = scenes.map((s) => s.ask.kind);
    expect(scenes.length).toBeGreaterThanOrEqual(18); expect(scenes.length).toBeLessThanOrEqual(26);
    expect(kinds.filter((k) => k === 'task').length).toBeGreaterThanOrEqual(8); expect(kinds.filter((k) => k === 'choose' || k === 'set').length).toBeGreaterThanOrEqual(8);
    expect(new Set(scenes.map((s) => s.stage))).toEqual(new Set(STAGES.map((s) => s.id)));
    expect(d.outcome!.sold).toBe(true); expect(d.outcome!.toOwner).toBe(d.outcome!.best.toOwner);
    expect(problems(m.title)).toEqual([]); expect(problems(m.hook)).toEqual([]);
    expect(deal.mandate.id).toBe(id);
  });
  it('gives the same deal for the same moves, and stops at a move that does not fit', () => {
    const { deal, moves } = playRandom(m, 11), again = engine.play(m, moves);
    expect(JSON.stringify(again)).toBe(JSON.stringify(deal));
    const n = moves.findIndex((x) => x.picks), odd: Move[] = [...moves.slice(0, n), { ...moves[n], picks: ['nobody'] }, ...moves.slice(n + 1)], cut = engine.play(m, odd);
    expect(cut.past.length).toBe(n); expect(cut.scene?.id).toBe(moves[n].scene); expect(cut.outcome).toBeUndefined();
  });
  it('is never worth less for saying the awkward thing early than for hiding it', () => {
    const luck = 0.15;
    for (let i = 0; i < 25; i++) {
      // Something a competitor could use belongs in the data room. Saying it there is the open way.
      // The owner trusts the bank all the way here. Otherwise a play in which bad advice is ignored makes hiding look clever.
      const { moves } = playRandom(m, 1000 + i), said = spec.snag.guarded ? 'asked' : 'early', trusting = { ...spec, trust: 100 }, early = moves.filter((x) => !/^(final.pick|close)/.test(x.scene)).map((x) => (x.score === undefined ? x : { ...x, score: 1 }));
      const money = (how: string): number => playMoves(trusting, early.map((x) => (x.scene === 'papers.snag' ? { ...x, picks: [how] } : x))).money;
      if (!moves.some((x) => x.scene === 'papers.snag' && x.picks)) continue;
      expect(money(said), `play ${i}`).toBeGreaterThanOrEqual(money('never') - luck);
    }
  });
  it('compares every judgment in the end, in under two seconds', () => {
    const { deal, moves } = playRandom(m, 3), t = performance.now(), again = engine.play(m, moves), judged = deal.past.filter((p) => p.scene.ask.kind === 'choose' || p.scene.ask.kind === 'set');
    expect(performance.now() - t).toBeLessThan(2000);
    expect(again.outcome!.judgments.map((j) => j.scene)).toEqual(judged.map((p) => p.scene.id));
  });
  it('knows every scene it has words for', () => {
    const ids = new Set(stepsOf(spec).map((s) => s.id));
    expect(Object.keys(spec.words).filter((k) => k !== 'leak' && !ids.has(k.split(':')[0]))).toEqual([]);
    expect([...(spec.skip ?? []), ...Object.keys(spec.usual ?? {})].filter((k) => !/^[a-z]+\.[a-z]+$/.test(k))).toEqual([]);
  });
});

const FRESH = Number(process.env.FRESH ?? 12);
describe('a mandate made from a number', () => {
  it('can be played to the end in every way, whatever the number', { timeout: 120_000 }, () => {
    const found: string[] = [], made = new Set<string>();
    for (let seed = 1; seed <= FRESH; seed++) {
      const m = engine.fresh(seed) as Spec, top = bestOf(m);
      made.add(m.title);
      if (top.s.over !== 'sold') found.push(`fresh ${seed}: the best way does not end in a sale`);
      if (!(m.snag.once || m.snag.yearly) || m.client.name.split(' ').length < 2) found.push(`fresh ${seed}: ${m.client.name}, ${JSON.stringify(m.snag)}`);
      found.push(...[m.title, m.hook, m.client.wants].flatMap((t) => words(t, `fresh ${seed}`)));
      for (let i = 0; i < 4; i++) found.push(...dealProblems(playRandom(m, seed * 100 + i).deal, `fresh ${seed} play ${i}`));
    }
    expect(found.slice(0, 25)).toEqual([]);
    expect(made.size).toBeGreaterThan(FRESH * 0.8);
  });
  it('comes out the same again, and from a saved game', () => {
    for (const m of [engine.fresh(4), engine.mandates[2]]) {
      const { deal, moves } = playRandom(m, 9), saved = JSON.parse(JSON.stringify(m)) as Mandate;
      expect(JSON.stringify(engine.play(saved, moves).outcome)).toBe(JSON.stringify(deal.outcome));
    }
    expect(JSON.stringify(engine.fresh(4))).toBe(JSON.stringify(engine.fresh(4)));
  });
});
