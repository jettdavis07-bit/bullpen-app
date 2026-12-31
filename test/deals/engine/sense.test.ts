/** The things a careful reader would stop at: a contract that ends in the wrong month, a town in the wrong state, a price that nothing on the page supports. */
import { describe, expect, it } from 'vitest';
import { text as plain } from '~/core/rich';
import { engine } from '~/deals/engine';
import { sum } from '~/core/num';
import { baseOf, begin } from '~/deals/engine/base';
import { bestOf, playOut } from '~/deals/engine/judge';
import type { Spec, State } from '~/deals/engine/model';
import { STEPS } from '~/deals/engine/stages';
import { findings } from '~/deals/engine/stages/meetings';
import { apartOf, fairOf, pastRange } from '~/deals/engine/stages/pitch';
import type { Move, Scene } from '~/deals/types';
import { peersOf, worthOf } from '~/finance/company';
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

describe('the listed companies beside it', () => {
  it('follow the rule that Dana gives: none that belongs owes five times its EBITDA, and one that owes so much does not belong', () => {
    let deep = 0;
    for (const m of [...written, ...Array.from({ length: 60 }, (_, i) => engine.fresh(i + 1) as Spec)]) for (const p of peersOf(m.company())) { if (p.debtToEbitda >= 5) deep++; expect([m.id, p.company.name, p.belongs && p.debtToEbitda >= 5]).toEqual([m.id, p.company.name, false]); }
    expect(deep).toBeGreaterThan(5);
  });
});

describe('what a made-up deal is worth', () => {
  it('can be seen on the page: two of the three ways to look at it reach the price', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const c = (engine.fresh(seed) as Spec).company(), w = worthOf(c);
      expect([c.name, w.ways.filter((x) => w.ev >= x.low * 0.94 && w.ev <= x.high * 1.06).length >= 2]).toEqual([c.name, true]);
    }
  });
  it('is explained on the page where past deals brought more or less than that', () => {
    let apart = 0;
    for (const m of [...written, ...Array.from({ length: 40 }, (_, i) => engine.fresh(i + 1) as Spec)]) through(m, 2, {}, (scene, s) => {
      if (scene.id !== 'pitch.number') return;
      // The middle of a range from 5% below to 10% above what the business is worth, against the middle half of the sales on the page.
      const at = (fairOf(s) * 1.025) / s.shown, { low, high, from } = pastRange(s.base), why = apartOf(s), page = scene.papers[0].blocks.map((b) => (b.type === 'text' ? plain(b.text) : '')).join(' ');
      expect([m.id, why !== null]).toEqual([m.id, from === 'deals' && (at < low || at > high)]);
      if (!why) return;
      apart++; expect(page).toContain(plain(why)); expect(why).toMatch(at < low ? /^Most of the past deals brought more than that/ : /^Most of the past deals brought less than that/);
      expect(why).toMatch(/Those companies |have a note beside them|a small gap says little/); expect(why).not.toMatch(at < low ? /more slowly|kept less|smaller/ : /faster|kept more|larger/);
    });
    expect(apart).toBeGreaterThan(5);
    // Yarrow keeps 18.2% of its sales as EBITDA, and the companies that were sold kept 22.3% in the middle.
    through(spec('rival'), 2, {}, (scene, s) => { if (scene.id === 'pitch.number') expect(apartOf(s)).toMatch(/^Most of the past deals brought more than that, 13\.8x to 14\.1x in the middle half\. Those companies kept more of each dollar of sales\.$/); });
  });
  it('comes with the past deals that count, and the ones that do not', () => {
    const asked = (id: string): string => { let text = ''; through(spec(id), 2, {}, (scene) => { if (scene.id === 'pitch.value' && scene.ask.kind === 'task' && 'prompt' in scene.ask.task) text = plain(scene.ask.task.prompt); }); return text; };
    // Cantu: two were forced, and one of the other four is more than three years old. Westmere: none was forced, and four of the six have a note.
    expect(asked('bolts')).toMatch(/^Leave out the two sales that were forced\. The others stay in, notes and all, because four are few enough already\. The middle half/); expect(asked('candles')).toMatch(/^All of them stay in, notes and all, because six are few enough already\. The middle half/);
    expect(asked('rival')).toMatch(/^Leave out the sale that was forced\. The others stay in, notes and all, because five are few enough already\. The middle half/);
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

describe('the list of the owner', () => {
  const drawn = Array.from({ length: 40 }, (_, i) => engine.fresh(i + 1) as Spec), all = [...written, ...drawn];
  it('has lines that stand in full or not at all, so that one answer is right for each', () => {
    let two = 0;
    for (const m of all) {
      const { extras } = baseOf(m), sale = extras.find((x) => x.id === 'sale'), usual = extras.find((x) => x.id === 'lawyers');
      expect(new Set(extras.map((x) => x.id)).size).toBe(extras.length); expect(new Set(extras.map((x) => x.what)).size).toBe(extras.length);
      for (const x of extras) { expect([m.id, x.id, x.accepted === 0 || x.accepted === x.amount]).toEqual([m.id, x.id, true]); expect(x.amount).toBeGreaterThan(0.05); expect(x.proof && x.verdict).toBeTruthy(); }
      // The bill for the sale is one line and the bills that come every year are another. Neither talks about both.
      if (sale) { two++; expect([sale.accepted, usual?.accepted]).toEqual([sale.amount, 0]); expect(sale.proof).toMatch(/^One bill/); }
      if (usual) expect(usual.proof).not.toMatch(/getting ready to sell|for the sale/);
    }
    expect(two).toBeGreaterThan(10);
  });
  it('is the same money as before the bills for lawyers were taken apart', () => {
    // Villarreal: pay 1.4, the sale 0.3, land 0.4. Zielinski: nine lines, of which five stand: 1.1 + 0.3 + 0.1 + 0.1 + 0.1.
    const at = (id: string): number[] => { const { extras } = baseOf(spec(id)); return [extras.length, sum(extras.map((x) => x.amount)), sum(extras.map((x) => x.accepted))].map((n) => Math.round(n * 10) / 10); };
    expect(at('wells')).toEqual([3, 2.1, 1.7]); expect(at('boat')).toEqual([9, 2.9, 1.7]);
  });
  it('never pays the owner more for one line put in or left out against the proof', { timeout: 60000 }, () => {
    for (const m of [...written, ...drawn.slice(0, 4)]) {
      const { extras } = baseOf(m), right = extras.filter((x) => x.accepted).map((x) => x.id);
      const pays = (picks: string[]): number => engine.play(m, playOut(m, new Map([['call.addbacks', { scene: 'call.addbacks', picks }]])).moves).outcome!.toOwner;
      const most = pays(right);
      for (const x of extras) expect([m.id, x.id, pays(right.includes(x.id) ? right.filter((id) => id !== x.id) : [...right, x.id]) <= most + 0.05]).toEqual([m.id, x.id, true]);
    }
  });
  it('is tried with one or two lines the other way where it is long, and in every way where it is short', () => {
    const step = STEPS.find((x) => x.id === 'call.addbacks')!, tries = (id: string): string[] => step.tries!(begin(spec(id), true)).map((m) => [...m.picks!].sort().join(' '));
    // Nine lines: the right list, nine with one line turned, 9 * 8 / 2 = 36 with two, all of it and none of it.
    expect(tries('boat')).toHaveLength(48); expect(new Set(tries('boat')).size).toBe(48); expect(new Set(tries('rival')).size).toBe(32); expect(new Set(tries('wells')).size).toBe(8);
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
