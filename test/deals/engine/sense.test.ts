/** The things a careful reader would stop at: a contract that ends in the wrong month, a town in the wrong state, a price that nothing on the page supports. */
import { describe, expect, it } from 'vitest';
import { text as plain } from '~/core/rich';
import { engine } from '~/deals/engine';
import { bestOf } from '~/deals/engine/judge';
import type { Spec, State } from '~/deals/engine/model';
import { findings } from '~/deals/engine/stages/meetings';
import type { Move, Scene } from '~/deals/types';
import { worthOf } from '~/finance/company';
import { PLACES } from '~/finance/company/places';
import { byId, MANDATES, through } from './play';

const written = MANDATES as readonly Spec[], spec = (id: string): Spec => byId(id) as Spec;
/** Every deal starts in the middle of January 2027: the books for 2026 are closed, and past deals run to December 2026. */
const month = (day: number): number => new Date(Date.UTC(2027, 0, 15) + day * 864e5).getUTCMonth() + 1;
/** What the student is told about the weeks in which buyers had the book. */
function copies(id: string, pace: string): string {
  const moves: Move[] = [];
  through(spec(id), 3, { 'buyers.list': ['b1', 'b2', 'b3'], 'buyers.pace': [pace] }, () => {}, moves);
  return engine.play(byId(id), moves).past.flatMap((p) => p.effects).map((e) => plain(e.say)).find((t) => /book out there/.test(t)) ?? '';
}
const said = (scene: Scene): string => scene.lines.map((l) => plain(l.text)).join(' ');
/** The day on which a scene is reached, and what is said in it. */
function scenes(id: string, fixed: Record<string, string[]>, seed = 3): { at: Record<string, number>; say: Record<string, string>; asks: Record<string, Scene>; s: State } {
  const at: Record<string, number> = {}, say: Record<string, string> = {}, asks: Record<string, Scene> = {};
  const s = through(spec(id), seed, fixed, (scene, now) => { at[scene.id] = now.day; say[scene.id] = said(scene); asks[scene.id] = scene; });
  return { at, say, asks, s };
}

describe('the calendar', () => {
  it('ends the contract of the film studio in the weeks when the last bids are written', () => {
    const { s } = bestOf(spec('studio')), { at } = scenes('studio', { 'buyers.list': ['b1', 'b2', 'b3', 'b4'] });
    expect(spec('studio').snag.told).toContain('June 30'); expect(month(at['final.compare'])).toBeGreaterThanOrEqual(6); expect(month(at['final.compare'])).toBeLessThanOrEqual(8);
    // Three months before the closing it is summer, which is when crews film outside.
    expect(month(s.day)).toBeGreaterThanOrEqual(9); expect(month(s.day)).toBeLessThanOrEqual(11);
  });
  it('closes every written deal within the year, so nobody signs on a holiday that has already passed', () => { for (const m of written) { const { s } = bestOf(m); expect([m.id, month(s.day) >= 7]).toEqual([m.id, true]); expect(s.day).toBeLessThan(350); } });
  it('has churches pay for the year in January', () => {
    const m = spec('gifts'), { s } = bestOf(m), january = m.season.findIndex((x) => x === Math.max(...m.season));
    // The list starts twelve months before the closing, so its first month is the month of the closing, a year earlier.
    expect((month(s.day) - 1 + january) % 12 + 1).toBeLessThanOrEqual(2);
  });
  it('counts the weeks that a hurried sale really gave its buyers', () => {
    for (const [pace, weeks, days] of [['short', 'Three', 21], ['full', 'Five', 35]] as const) {
      const { at } = scenes('wells', { 'buyers.pace': [pace], 'buyers.list': ['b1', 'b2', 'b3'] });
      expect([pace, at['bids.letters'] - at['buyers.list']]).toEqual([pace, days]);
      expect(copies('wells', pace)).toMatch(new RegExp(`^${weeks} weeks with that many copies of the book out there\\.$`));
    }
  });
});

describe('the map', () => {
  it('names the town of the company where a deal names its own building', () => {
    const own: Record<string, string> = { bolts: 'Albuquerque', gifts: 'Dallas', name: 'Lincoln', studio: 'Shreveport', wells: 'Houston' };
    for (const [id, town] of Object.entries(own)) { expect(spec(id).company().city).toContain(town); expect(PLACES.some((p) => p.city === town)).toBe(true); }
  });
});

describe('what a made-up deal is worth', () => {
  it('can be seen on the page: two of the three ways to look at it reach the price', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const c = (engine.fresh(seed) as Spec).company(), w = worthOf(c);
      expect([c.name, w.ways.filter((x) => w.ev >= x.low * 0.94 && w.ev <= x.high * 1.06).length >= 2]).toEqual([c.name, true]);
    }
  });
  it('is described in whole sentences', () => { for (let seed = 1; seed <= 25; seed++) { const m = engine.fresh(seed) as Spec; expect(m.hook.startsWith(`${m.title} `)).toBe(true); expect(m.hook[m.title.length + 1]).toMatch(/[a-z]/); } });
});

describe('the family with the boots', () => {
  const list = { 'buyers.list': ['b1', 'b2', 'b3', 'b4'], 'bids.invite': ['b1', 'b2', 'b3'], 'final.pick': ['b1'] };
  it('can go back to whoever keeps the name, even if that buyer was second and has been told no', () => {
    const { asks, s } = scenes('name', { ...list, 'pitch.table': ['ruth'], 'final.kitchen': ['switch'] });
    const kitchen = asks['final.kitchen'];
    if (kitchen?.ask.kind !== 'choose') throw new Error('nobody argued');
    const back = kitchen.ask.options.find((o) => o.id === 'switch')!;
    expect(back.shut).toBeUndefined(); expect(s.chosen?.keeps).toBe(true); expect(s.suits.filter((x) => x.state === 'chosen' || x.state === 'final')).toHaveLength(1);
  });
});

describe('the findings about the bulldozers', () => {
  it('are counted out loud as many times as there are, and each of them has its name', () => {
    for (const speak of ['early', 'never']) for (const cut of ['hold', 'split', 'give']) {
      const { say, s } = scenes('wells', { 'papers.snag': [speak], 'meet.found': [cut] });
      expect(findings(s).rows).toBe(3); expect(say['meet.price']).toMatch(/^Three findings\. The bonus .*, the ground in Odessa, and four bulldozers .*multiplied all three by/);
    }
  });
});
