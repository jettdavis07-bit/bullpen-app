import { describe, expect, it } from 'vitest';
import type { CastId, Exercise } from '~/core/exercise';
import { build } from '~/core/exercise';
import { mean, sum } from '~/core/num';
import { Rng } from '~/core/rng';
import { topicOf } from '~/core/skills';
import { aloud, cost, gather, heat, mayFollow, most, next, shape, topicsFor, wentBadly, wentWell, type Bank } from '~/interview/script';
import { SLOTS, type Item, type Kind, type Plan, type Turn } from '~/interview/types';
import { bank, drills, without } from './bank';

const WHO: CastId[] = ['theo', 'dana', 'renata', 'hollis'], KINDS: Kind[] = ['first', 'tech', 'fit', 'energy'], LONG = [10, 20, 30];
const plan = (o: Partial<Plan> = {}): Plan => ({ who: 'theo', kind: 'first', minutes: 20, seed: 1, levels: {}, also: [], ...o });
const turn = (item: Item, score: number | null, seconds: number, blank = false): Turn => ({ item, lines: [], score, seconds, blank });

/** Sits an interview. `how` gives each answer's mark and how long it took. */
function sit(p: Plan, b: Bank, how: (i: Item, n: number) => { score: number | null; seconds: number; blank?: boolean }): Turn[] {
  const pool = gather(p, b), turns: Turn[] = [];
  for (let n = 0; n < 200; n++) { const x = next(p, pool, turns); if (x.done) return turns; const a = how(x.item, n); turns.push(turn(x.item, a.score, a.seconds, a.blank)); }
  throw new Error('it never ended');
}
const random = (n: number): Plan => { const r = new Rng(`plan${n}`); return plan({ who: r.pick(WHO), kind: r.pick(KINDS), minutes: r.pick(LONG), seed: r.int(1, 1e9), also: r.chance(0.5) ? ['energy'] : [], levels: { 'acct.da': r.next(), 'ev.bridge': r.next(), 'dcf.wacc': r.next(), 'ma.accretion': r.next(), 'lbo.basics': r.next() } }); };

describe('the script', () => {
  it('asks nothing twice, keeps the shape and keeps to the clock, over many random interviews', () => {
    for (let n = 0; n < 600; n++) {
      const p = random(n), r = new Rng(`answers${n}`), slow = r.float(0.5, 1.6), turns = sit(p, bank, (i) => ({ score: r.chance(0.1) ? null : r.next(), seconds: Math.round(cost(i, p.who) * slow * r.float(0.6, 1.4)) })), at = `${n} ${p.who} ${p.kind} ${p.minutes}`;
      const ids = turns.map((t) => t.item.id.replace(/:\d$/, ''));
      expect(new Set(ids).size, at).toBe(ids.length);
      const order = turns.map((t) => SLOTS.indexOf(t.item.slot));
      expect(order, at).toEqual([...order].sort((a, b) => a - b));
      expect(turns[0].item.slot, at).toBe('open');
      expect(turns[turns.length - 1].item.slot, at).toBe('ask');
      for (const part of shape(p)) { const k = turns.filter((t) => t.item.slot === part.slot).length; expect(k, `${at} ${part.slot}`).toBeLessThanOrEqual(part.most); }
      expect(turns.length, at).toBeLessThanOrEqual(most(p.minutes) + 1);
      const time = sum(turns.map((t) => t.seconds)), longest = Math.max(...turns.map((t) => t.seconds));
      expect(time, at).toBeLessThanOrEqual(p.minutes * 60 + longest * 1.6 + 60);
    }
  });

  it('takes about as long as it said it would when answers run the usual length', () => {
    for (const who of WHO) for (const kind of KINDS) for (const minutes of LONG) for (let seed = 1; seed <= 12; seed++) {
      const p = plan({ who, kind, minutes, seed, also: ['energy'] }), time = sum(sit(p, bank, (i) => ({ score: 0.7, seconds: cost(i, who) })).map((t) => t.seconds)) / 60;
      expect(time, `${who} ${kind} ${minutes}`).toBeLessThanOrEqual(minutes * 1.12);
      // The made-up bank is small, so a long interview can run out of things to ask; a short one cannot.
      if (minutes === 10) expect(time, `${who} ${kind} ${minutes}`).toBeGreaterThan(minutes * 0.6);
    }
  });

  it('gives the same interview for the same seed and the same answers, and another for another seed', () => {
    const how = (i: Item, n: number) => ({ score: (n * 37) % 10 / 10, seconds: 60 + n });
    const a = sit(plan({ seed: 5 }), bank, how).map((t) => t.item), b = sit(plan({ seed: 5 }), bank, how).map((t) => t.item), c = sit(plan({ seed: 6 }), bank, how).map((t) => t.item.id);
    expect(a).toEqual(b);
    expect(c).not.toEqual(a.map((i) => i.id));
  });

  it('goes harder after a good answer and easier after a bad one, whenever the bank allows it', () => {
    for (let n = 0; n < 300; n++) {
      const p = { ...random(n), kind: 'first' as Kind }, r = new Rng(`m${n}`), pool = gather(p, bank), turns = sit(p, bank, (i) => ({ score: r.next(), seconds: 50 }));
      turns.forEach((t, k) => {
        const was = turns[k - 1];
        if (!was || t.item.slot !== 'tech' || was.item.slot !== 'tech' || (k > 1 && wentBadly(was) && wentBadly(turns[k - 2]))) return; // after two bad ones a new subject comes first
        const free = pool.tech.filter((i) => !turns.slice(0, k).some((x) => x.item.id.replace(/:\d$/, '') === i.id.replace(/:\d$/, '')));
        if (wentWell(was) && free.some((i) => i.level >= was.item.level)) expect(t.item.level, `${n}/${k} after a good one`).toBeGreaterThanOrEqual(was.item.level);
        const lower = Math.max(1, was.item.level - 1);
        if (wentBadly(was) && free.some((i) => i.level <= lower)) expect(t.item.level, `${n}/${k} after a bad one`).toBeLessThanOrEqual(lower);
      });
    }
    const level = (score: number) => mean(Array.from({ length: 60 }, (_, s) => sit(plan({ seed: s + 1, minutes: 20, kind: 'tech' }), bank, () => ({ score, seconds: 60 })).filter((t) => t.item.slot === 'tech').slice(0, 5).map((t) => t.item.level)).flat());
    expect(level(1)).toBeGreaterThan(level(0) + 0.6);
  });

  it('starts near the level the person is at', () => {
    const first = (p: number) => mean(Array.from({ length: 80 }, (_, s) => { const levels = Object.fromEntries(bank.questions.map((q) => [q.skills[0], p])); return sit(plan({ seed: s + 1, kind: 'tech', levels }), bank, () => ({ score: 0.6, seconds: 60 })).find((t) => t.item.slot === 'tech')!.item.level; }));
    expect(first(0.9)).toBeGreaterThan(first(0.1) + 0.5);
  });

  it('changes the subject after two bad answers in a row', () => {
    for (let s = 1; s < 80; s++) {
      const turns = sit(plan({ seed: s, kind: 'tech' }), bank, () => ({ score: 0, seconds: 60 })).filter((t) => t.item.slot === 'tech');
      for (let k = 2; k < turns.length; k++) expect(topicOf(turns[k].item.skills[0]), `${s}/${k}`).not.toBe(topicOf(turns[k - 1].item.skills[0]));
    }
  });

  it('treats silence as a bad answer and an unmarked one as neither', () => {
    const [i] = gather(plan(), bank).tech;
    expect(wentBadly(turn(i, null, 10, true))).toBe(true);
    expect(wentBadly(turn(i, null, 10))).toBe(false);
    expect(wentWell(turn(i, null, 10))).toBe(false);
    expect(heat([turn(i, 1, 9), turn(i, 1, 9)])).toBeCloseTo(0.9, 6);
    expect(heat([turn(i, 1, 9), turn(i, 0, 9)])).toBeCloseTo(-0.1, 6);
  });

  it('works with any part of the bank missing, and with nothing in it at all', () => {
    const banks: [string, Bank][] = [['nothing', { questions: [], drills: [] }], ['no questions', { questions: [], drills }], ['no drills', { questions: bank.questions, drills: [] }], ...['acct', 'ev', 'val', 'dcf', 'ma', 'lbo', 'energy', 'fit', 'fit.behav', 'fit.story', 'fit.why', 'fit.ask'].map((t): [string, Bank] => [`no ${t}`, without(t)])];
    for (const [name, b] of banks) for (const who of WHO) for (const kind of KINDS) for (const minutes of LONG) {
      const turns = sit(plan({ who, kind, minutes, also: ['energy'], seed: minutes }), b, (i) => ({ score: 0.6, seconds: cost(i, who) })), slots = turns.map((t) => t.item.slot);
      expect(slots[0], name).toBe('open');
      expect(slots[slots.length - 1], name).toBe('ask');
      for (const t of turns) { expect(t.item.ask.length, name).toBeGreaterThan(8); expect(t.item.points.length, `${name} ${t.item.id}`).toBeGreaterThan(0); expect(t.item.good, name).toBeTruthy(); }
      if (kind !== 'tech') expect(slots, `${name} ${kind}`).toContain('story');
    }
  });

  it('never asks what a colleague already asked, and keeps to its own ground', () => {
    const one = sit(plan({ who: 'theo', kind: 'first', ground: ['acct', 'ev'] }), bank, () => ({ score: 0.8, seconds: 60 })), skip = one.map((t) => t.item.id);
    const two = sit(plan({ who: 'dana', kind: 'tech', ground: ['dcf', 'val'], skip, seed: 9 }), bank, () => ({ score: 0.8, seconds: 60 }));
    expect(two.map((t) => t.item.id).filter((i) => skip.includes(i))).toEqual([]);
    const own = two.filter((t) => t.item.slot === 'tech').slice(0, 4).map((t) => topicOf(t.item.skills[0]));
    expect(own.filter((t) => t === 'dcf' || t === 'val').length).toBeGreaterThanOrEqual(3);
  });

  it('gives Hollis his stories and nobody else', () => {
    for (const who of WHO) { const turns = sit(plan({ who, minutes: 20 }), bank, () => ({ score: 0.6, seconds: 70 })); expect(turns.some((t) => t.item.slot === 'judge')).toBe(who === 'hollis'); }
  });

  it('asks about energy when it is an energy interview, and leaves it out when nobody asked for it', () => {
    const share = (o: Partial<Plan>) => { const xs = Array.from({ length: 40 }, (_, s) => sit(plan({ ...o, seed: s + 1 }), bank, () => ({ score: 0.6, seconds: 80 }))).flat().filter((t) => t.item.slot === 'tech'); return xs.filter((t) => topicOf(t.item.skills[0]) === 'energy').length / xs.length; };
    expect(share({ kind: 'energy', minutes: 10 })).toBeGreaterThan(0.5);
    expect(share({ kind: 'first' })).toBe(0);
    expect(topicsFor(plan())).not.toContain('energy');
    expect(topicsFor(plan({ kind: 'energy' }))).toContain('energy');
  });

  it('allows two follow-ups, three for Renata, and none when time is nearly up', () => {
    const item = gather(plan(), bank).tech[0], asked = (n: number): Turn => ({ ...turn(item, null, 0), lines: Array.from({ length: n }, () => ({ by: 'them', as: 'follow', text: 'Why?' })) });
    expect([0, 1, 2].map((n) => mayFollow(plan(), asked(n), 300))).toEqual([true, true, false]);
    expect([2, 3].map((n) => mayFollow(plan({ who: 'renata' }), asked(n), 300))).toEqual([true, false]);
    expect(mayFollow(plan(), asked(0), 19 * 60)).toBe(false);
  });
});

describe('the words around a question', () => {
  const leads = (p: Plan, how: (n: number) => number) => sit(p, bank, (_, n) => ({ score: how(n), seconds: 45 })).map((t) => t.item.lead);
  it('does not say the same thing twice within a few questions', () => {
    for (const who of WHO) for (let seed = 1; seed <= 60; seed++) {
      const xs = leads(plan({ who, seed, minutes: 30, kind: 'tech' }), (n) => (n * 7) % 10 / 10).map((l) => l.replace(/(accounting|enterprise value|valuation|discounted cash flow|mergers|buyouts|markets and credit|some quick math|the job itself)/, '*'));
      xs.forEach((l, i) => { if (l) expect(xs.slice(Math.max(0, i - 4), i), `${who} ${seed}: ${l}`).not.toContain(l); });
    }
  });
  it('lets some questions follow the last one without a word', () => { const xs = Array.from({ length: 40 }, (_, s) => leads(plan({ seed: s + 1, minutes: 30, kind: 'tech' }), () => 0.7)).flat(); const bare = xs.filter((l) => !l).length / xs.length; expect(bare).toBeGreaterThan(0.25); expect(bare).toBeLessThan(0.75); });
});

describe('practice for a real interview', () => {
  const setting = { title: 'Phone call', day: '2027-01-04' as const, firm: 'Pinecrest <b>Partners' };
  it('asks why that firm, in every kind of interview, and whatever was typed as its name cannot do harm', () => {
    for (const who of WHO) for (const kind of KINDS) for (const minutes of LONG) {
      const xs = sit(plan({ who, kind, minutes, setting }), bank, () => ({ score: 0.6, seconds: 60 })).filter((t) => t.item.id === 'i:fit.why/firm');
      expect(xs, `${who} ${kind} ${minutes}`).toHaveLength(1);
      expect(xs[0].item.ask).toContain('You have Pinecrest b Partners coming up.');
    }
  });
  it('is left out without one', () => { for (const s of [undefined, { ...setting, firm: undefined }, { ...setting, firm: ' ' }]) expect(sit(plan({ setting: s }), bank, () => ({ score: 0.6, seconds: 60 })).some((t) => t.item.id === 'i:fit.why/firm')).toBe(false); });
});

it('asks for the stories a person has ready more often than the others', () => {
  const times = (told: string[]) => Array.from({ length: 300 }, (_, s) => sit(plan({ seed: s + 1, minutes: 10, told }), bank, () => ({ score: 0.6, seconds: 60 }))).flat().filter((t) => t.item.theme === 'ethics').length;
  expect(times(['ethics'])).toBeGreaterThan(times([]) * 1.15);
});

describe('sums asked out loud', () => {
  const ex = (o: object): Exercise => ({ ...build(drills[0], 7, 1), ...o }) as Exercise;
  it('says the facts and then the question', () => {
    const a = aloud(build(drills[0], 7, 1))!;
    expect(a.ask).toMatch(/^Here is what you know: equity value \$\d+m, debt \$\d+m, and cash \$\d+m\. What is enterprise value\?$/);
    expect(a.figures).toHaveLength(1);
    expect(a.figures[0].shown).toMatch(/^\$\d+m$/);
  });
  it('leaves out anything that has to be read off a page', () => {
    const f = build(drills[0], 7, 1) as Extract<Exercise, { kind: 'number' }>;
    expect(aloud(ex({ show: [{ type: 'table', rows: [['a', 1]] }] }))).toBeNull();
    expect(aloud(ex({ prompt: 'Work out:\n\n- one\n- two' }))).toBeNull();
    expect(aloud(ex({ prompt: 'Use {{ a / b }}' }))).toBeNull();
    expect(aloud(ex({ fields: [f.fields[0], f.fields[0], f.fields[0]] }))).toBeNull();
    expect(aloud(ex({ prompt: 'word '.repeat(90) }))).toBeNull();
    expect(aloud(ex({ kind: 'choice', options: [] }))).toBeNull();
  });
});
