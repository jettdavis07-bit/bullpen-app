import { describe, expect, it } from 'vitest';
import { roundTo } from '~/core/num';
import { text } from '~/core/rich';
import { Rng } from '~/core/rng';
import { applyMove, EV_MOVES, moveById, sampleMove, type Claims, type Move, type MoveKind } from '~/finance/bridge';
import type { Values } from '~/finance/events/kit';
import { broken, complaint, near, sentences } from './helpers';

/** The starting values, every corner of the dials, and a spread in between. */
function spread(m: MoveKind, draws = 25): Values[] {
  const corners = m.inputs.reduce<Values[]>((all, d) => all.flatMap((v) => [{ ...v, [d.id]: d.min }, { ...v, [d.id]: d.max }]), [{}]), rng = new Rng(`moves/${m.id}`);
  return [start(m), ...corners, ...Array.from({ length: draws }, () => sampleMove(m, rng))];
}
const start = (m: MoveKind): Values => Object.fromEntries(m.inputs.map((d) => [d.id, d.value]));
const every = (look: (m: MoveKind, v: Values, r: Move) => string[]): string[] => EV_MOVES.flatMap((m) => spread(m).flatMap((v) => look(m, v, m.result(v)).map((s) => `${m.id} ${JSON.stringify(v)}: ${s}`))).slice(0, 8);

/** The answers, reasoned out one event at a time without calling the engine: what equity value does, then what enterprise value does. */
const KEY: Record<string, (v: Values) => [equity: number, ev: number]> = {
  // Money raised or paid back and nothing bought with it: the business cannot change.
  'borrow-hold': () => [0, 0], 'repay-debt': () => [0, 0], 'preferred-hold': () => [0, 0], split: () => [0, 0], 'issue-dividend': () => [0, 0],
  'borrow-buyback': (v) => [-v.amount, 0], 'borrow-dividend': (v) => [-v.amount, 0], 'buyback-cash': (v) => [-v.amount, 0], 'dividend-cash': (v) => [-v.amount, 0], 'preferred-buyback': (v) => [-v.amount, 0],
  'convert-debt': (v) => [v.amount, 0], 'issue-hold': (v) => [v.amount, 0], 'issue-repay': (v) => [v.amount, 0],
  'options-exercised': (v) => [v.options * v.strike, 0], 'issue-with-fee': (v) => [v.amount - v.amount * v.fee, 0],
  // Something that is part of the business comes in or goes out. Shareholders only gain when they put money in, or when the price was not fair.
  'borrow-factory': (v) => [0, v.amount], 'issue-factory': (v) => [v.amount, v.amount], 'factory-cash': (v) => [0, v.amount], 'project-npv': (v) => [v.gain, v.amount + v.gain],
  'inventory-cash': (v) => [0, v.amount], 'collect-receivables': (v) => [0, -v.amount], 'customers-prepay': (v) => [0, -v.amount], 'revolver-suppliers': (v) => [0, v.amount],
  'sale-leaseback': (v) => [0, -v.amount], 'finance-lease': (v) => [0, v.amount], 'operating-lease': () => [0, 0],
  'buy-cash': (v) => [0, v.amount], 'buy-debt': (v) => [0, v.amount], 'buy-stock': (v) => [v.amount, v.amount], 'buy-indebted': (v) => [v.amount, v.amount + v.debt],
  overpay: (v) => [-v.extra, v.worth], synergies: (v) => [v.savings - v.worth * v.premium, v.worth + v.savings],
  'sell-division': (v) => [0, -v.amount], 'sell-division-above': (v) => [v.extra, -v.worth], 'sell-pay-dividend': (v) => [-v.amount, -v.amount], 'spin-off': (v) => [-v.amount, -v.amount],
  // Consolidated companies count in full, stakes do not count at all.
  'buy-stake': () => [0, 0], 'stake-rises': (v) => [v.amount, 0], 'buy-control': (v) => [0, v.worth], 'buy-out-owners': () => [0, 0], 'sell-part': () => [0, 0], 'cross-half': (v) => [0, v.worth],
  // News about the business moves both by the same. One-off cash moves only what shareholders have. Accounting moves nothing.
  'beats-earnings': (v) => [v.equity * v.jump, v.equity * v.jump], 'market-falls': (v) => [-v.equity * v.fall, -v.equity * v.fall], 'takeover-bid': (v) => [v.equity * v.premium, v.equity * v.premium],
  'cuts-costs': (v) => [v.saved * v.multiple, v.saved * v.multiple], fire: (v) => [-v.amount, -v.amount],
  lawsuit: (v) => [-v.amount + v.amount * v.tax, 0], 'fine-owed': (v) => [-v.amount, 0], 'tax-refund': (v) => [v.amount, 0], 'pension-gap': (v) => [-v.amount, 0],
  goodwill: () => [0, 0], 'depreciation-change': () => [0, 0],
};

describe('what an event does to each value', () => {
  it('covers more than fifty, the classics among them', () => {
    expect(EV_MOVES.length).toBeGreaterThanOrEqual(50);
    expect(new Set(EV_MOVES.map((m) => m.id)).size).toBe(EV_MOVES.length);
    expect(new Set(EV_MOVES.map((m) => m.name)).size).toBe(EV_MOVES.length);
    expect(Object.keys(KEY).sort()).toEqual(EV_MOVES.map((m) => m.id).sort());
    for (const level of [1, 2, 3]) expect(EV_MOVES.filter((m) => m.level === level).length, `level ${level}`).toBeGreaterThanOrEqual(8);
  });
  it('gives the answers worked out by hand, over the whole range of every dial', () => {
    expect(every((m, v, r) => { const [equity, ev] = KEY[m.id](v); return near(r.equity, equity, 1e-9) && near(r.ev, ev, 1e-9) ? [] : [`${r.equity} and ${r.ev}, not ${equity} and ${ev}`]; })).toEqual([]);
  });
  it('gets the ones with awkward numbers right', () => {
    const say = (id: string, v: Values) => { const r = moveById(id).result(v); return [r.equity, r.ev, r.items]; };
    expect(say('overpay', { worth: 100, extra: 20 })).toEqual([-20, 100, { cash: -120 }]);
    expect(say('synergies', { worth: 200, premium: 0.3, savings: 100 })).toEqual([40, 300, { cash: -260 }]);
    expect(say('synergies', { worth: 200, premium: 0.5, savings: 100 })).toEqual([0, 300, { cash: -300 }]);
    expect(say('buy-control', { worth: 150, share: 0.6 })).toEqual([0, 150, { nci: 60, cash: -90 }]);
    expect(say('cross-half', { worth: 100 })).toEqual([0, 100, { nci: 40, cash: -20, investments: -40 }]);
    expect(say('cuts-costs', { saved: 15, multiple: 9 })).toEqual([135, 135, {}]);
    expect(say('market-falls', { equity: 600, debt: 400, fall: 0.15 })).toEqual([-90, -90, {}]);
    expect(say('lawsuit', { amount: 70, tax: 0.3 })).toEqual([-49, 0, { cash: -49 }]);
    expect(say('issue-with-fee', { amount: 250, fee: 0.06 })).toEqual([235, 0, { cash: 235 }]);
    expect(say('buy-indebted', { amount: 90, debt: 30 })).toEqual([90, 120, { debt: 30 }]);
  });
  it('leaves enterprise value alone when only the way of paying changes', () => {
    const financing = EV_MOVES.filter((m) => m.financing);
    expect(financing.length).toBeGreaterThanOrEqual(15);
    expect(financing.flatMap((m) => spread(m).filter((v) => m.result(v).ev !== 0).map(() => m.id))).toEqual([]);
  });
  it('ties: enterprise value is equity value plus every claim, less cash and stakes', () => {
    expect(every((_, __, r) => {
      const i = (id: keyof Claims) => r.items[id] ?? 0, ev = r.equity + i('debt') + i('financeLeases') + i('convertibles') + i('preferred') + i('nci') + i('pension') + i('owed') - i('cash') - i('investments');
      return near(ev, r.ev, 1e-9) ? [] : [`${ev} and ${r.ev}`];
    })).toEqual([]);
  });
});

/** An ordinary company: 100m shares at $50, and some of everything in between. */
const COMPANY = { equity: 5000, debt: 1600, convertibles: 600, preferred: 100, nci: 300, cash: 1800, investments: 400 };
const EV = 5000 + 1600 + 600 + 100 + 300 - 1800 - 400;

describe('put through a company', () => {
  it('moves the whole bridge and still ties', () => {
    expect(every((_, __, r) => {
      const { before, after } = applyMove(COMPANY, r);
      return [...(near(before.ev, EV) ? [] : [`starts at ${before.ev}`]), ...(near(after.ev - before.ev, r.ev, 1e-7) ? [] : [`enterprise value moved ${after.ev - before.ev}`]), ...(near(after.equity - before.equity, r.equity, 1e-7) ? [] : ['equity value is off'])];
    })).toEqual([]);
  });
  it('moves one share the way it says, and by the right amount', () => {
    const price = (id: string, v: Values) => applyMove(COMPANY, moveById(id).result(v), 100).price!.after;
    expect(price('dividend-cash', { amount: 200 })).toBeCloseTo(48, 9); // $2 a share
    expect(price('borrow-dividend', { amount: 200 })).toBeCloseTo(48, 9);
    expect(price('buyback-cash', { amount: 200 })).toBeCloseTo(50, 9); // 4m fewer shares, $4,800m left for 96m
    expect(price('issue-hold', { amount: 500 })).toBeCloseTo(50, 9); // $5,500m for 110m
    expect(price('issue-dividend', { amount: 200 })).toBeCloseTo(48, 9); // the old holders got the $2
    expect(price('issue-with-fee', { amount: 400, fee: 0.05 })).toBeCloseTo(49.8, 9); // $20m of fees over 100m shares
    expect(price('split', { equity: 5000, ratio: 4 })).toBeCloseTo(12.5, 9);
    expect(price('project-npv', { amount: 100, gain: 50 })).toBeCloseTo(50.5, 9);
    expect(price('options-exercised', { options: 10, strike: 30 })).toBeCloseTo(50, 9);
    expect(price('buy-stock', { amount: 300 })).toBeCloseTo(50, 9);
    expect(every((_, __, r) => { const p = applyMove(COMPANY, r, 100).price!, way = near(p.after, p.before, 1e-9) ? 'same' : p.after > p.before ? 'up' : 'down'; return way === r.price.way ? [] : [`says ${r.price.way}, and it goes ${way}`]; })).toEqual([]);
  });
  it('says so when the company cannot do it', () => {
    expect(complaint(() => applyMove({ equity: 1000, cash: 50 }, moveById('dividend-cash').result({ amount: 100 })))).toBe('This needs $100m of cash, and the company has $50m.');
    expect(complaint(() => applyMove({ equity: 100, cash: 500 }, moveById('dividend-cash').result({ amount: 200 })))).toBe('This costs shareholders $200m, and the shares are worth $100m.');
    complaint(() => applyMove(COMPANY, moveById('split').result({ equity: 5000, ratio: 2 }), 0));
    complaint(() => moveById('nothing'));
    expect(applyMove(COMPANY, moveById('goodwill').result({ amount: 100 })).price).toBeNull();
  });
});

// ------------------------------------------------------------------------------------------------ sentences against numbers

const UP = /up|ris|more/, ITEMS: Record<string, keyof Claims> = { debt: 'debt', cash: 'cash', 'preferred stock': 'preferred' };
const amounts = (x: number) => [0, 1, 2, 3].map((d) => roundTo(Math.abs(x), d));
/** Every "enterprise value goes up by $100m", "cash is down $30m" or "neither one changes" that the numbers do not back up, and how many of them there are. */
function falseClaims(src: string, r: Move): { wrong: string[]; read: number } {
  const s = text(src), wrong: string[] = [];
  let read = 0;
  const check = (said: string, name: string, dir: string, amount: string) => {
    read++;
    const x = name === 'net debt' ? (r.items.debt ?? 0) - (r.items.cash ?? 0) : /enterprise/.test(name) ? r.ev : /equity/.test(name) ? r.equity : r.items[ITEMS[name]] ?? 0, n = Number(amount.replace(/,/g, ''));
    if (Math.sign(x) !== (UP.test(dir) ? 1 : -1) || !amounts(x).some((a) => Math.abs(a - n) < 1e-9)) wrong.push(`"${said}", but it moves by ${x}`);
  };
  for (const m of s.matchAll(/(enterprise value|equity value|net debt|debt|cash)(?: itself)? (goes up|go up|rises|falls|is up|is down) (?:by )?\$([\d,.]*\d)m/gi)) check(m[0], m[1].toLowerCase(), m[2], m[3]);
  for (const m of s.matchAll(/(enterprise value|equity value) (goes up|rises|falls) by \$[\d,.]*\d?m(?:, [^.,]*,)? and (enterprise value|equity value) by \$([\d,.]*\d)m/gi)) check(m[0], m[3].toLowerCase(), m[2], m[4]);
  for (const m of s.matchAll(/both (go up|rise|fall) by \$([\d,.]*\d)m/gi)) for (const name of ['enterprise value', 'equity value']) check(m[0], name, m[1], m[2]);
  for (const m of s.matchAll(/company (?:also )?has \$([\d,.]*\d)m (more|less) (cash|debt)/gi)) check(m[0], m[3].toLowerCase(), m[2], m[1]);
  for (const m of s.matchAll(/there is (?:also )?\$([\d,.]*\d)m (more|less) (cash|debt|preferred stock)/gi)) check(m[0], m[3].toLowerCase(), m[2], m[1]);
  for (const m of s.matchAll(/(enterprise value|equity value) (?:stays the same|does not change)/gi)) { read++; if ((/enterprise/i.test(m[1]) ? r.ev : r.equity) !== 0) wrong.push(`"${m[0]}", and it moves`); }
  for (const m of s.matchAll(/neither (?:one|value) changes/gi)) { read++; if (r.ev || r.equity) wrong.push(`"${m[0]}", and one does`); }
  return { wrong, read };
}

describe('what it says', () => {
  it('writes clean sentences at every setting of the dials', () => {
    expect(every((m, v, r) => [
      ...sentences([m.ask(v), r.summary, r.say, r.practice, r.price.why, ...Object.values(r.why), ...Object.values(r.still), ...m.slips(v).map((s) => s.note)]),
      ...broken(r), ...(/(?:\?|Walk me through what happens to equity value and enterprise value\.)$/.test(m.ask(v)) && /enterprise value/.test(m.ask(v)) && /equity value/.test(m.ask(v)) ? [] : ['the question does not ask for both values']), ...(r.practice.startsWith('In practice') ? [] : ['the practice note starts another way']),
    ])).toEqual([]);
  });
  it('can be said out loud in half a minute', () => {
    expect(every((_, __, r) => { const words = text(r.say).split(/\s+/).length; return words >= 40 && words <= 90 ? [] : [`${words} words`]; })).toEqual([]);
  });
  it('says nothing that the numbers contradict', () => {
    let read = 0;
    expect(every((_, __, r) => [r.say, r.summary, ...Object.values(r.why), r.price.why].flatMap((s) => { const f = falseClaims(s, r); read += f.read; return f.wrong; }))).toEqual([]);
    expect(read).toBeGreaterThan(5000);
    // Every answer states both values in a form the reader can check.
    expect(EV_MOVES.filter((m) => { const r = m.result(start(m)); return falseClaims(r.say, r).read < (r.ev === r.equity ? 1 : 2); }).map((m) => m.id)).toEqual([]);
    const r = moveById('borrow-hold').result({ amount: 100 });
    expect(falseClaims('Enterprise value goes up by $100m, and debt is up $90m.', r).wrong).toHaveLength(2);
    expect(falseClaims('Both rise by $5m. Equity value stays the same.', r)).toMatchObject({ read: 3 });
  });
  it('gives a reason for both values and for every item that moves, and for nothing else', () => {
    expect(every((_, __, r) => {
      const why = Object.keys(r.why).sort(), want = ['ev', 'equity', ...Object.keys(r.items)].sort(), both = Object.keys(r.still).filter((id) => id in r.items);
      return [...(why.join() === want.join() ? [] : [`${why} for ${want}`]), ...both.map((id) => `${id} moves and stays put`)];
    })).toEqual([]);
  });
  it('knows the mistakes, and none of them is right', () => {
    expect(EV_MOVES.filter((m) => m.slips(start(m)).length < 2).map((m) => m.id)).toEqual([]);
    expect(every((m, v, r) => { const s = m.slips(v), keys = s.map((x) => `${x.line} ${x.value}`); return [...s.filter((x) => near(x.value, r[x.line], 1e-9)).map((x) => `${x.line} ${x.value} is right`), ...(new Set(keys).size === keys.length ? [] : ['the same mistake twice']), ...broken(s)]; })).toEqual([]);
    const notes = (id: string, line: string, value: number, v: Values) => moveById(id).slips(v).find((s) => s.line === line && near(s.value, value))?.note;
    expect(notes('borrow-hold', 'ev', 100, { amount: 100 })).toBe('You left out cash. There is $100m more cash, so there is more to take off on the way up to enterprise value.');
    expect(notes('borrow-hold', 'ev', 200, { amount: 100 })).toMatch(/^You added the cash/);
    expect(notes('repay-debt', 'ev', -100, { amount: 100 })).toContain('There is $100m less cash');
    expect(notes('lawsuit', 'equity', -40, { amount: 40, tax: 0.25 })).toContain('You left out the tax');
  });
});

describe('fresh numbers', () => {
  it('stay on the dials', () => {
    const rng = new Rng('sample');
    for (const m of EV_MOVES) for (let k = 0; k < 20; k++) for (const [id, x] of Object.entries(sampleMove(m, rng))) {
      const d = m.inputs.find((i) => i.id === id)!;
      expect(x, `${m.id} ${id}`).toBeGreaterThanOrEqual(d.min);
      expect(x, `${m.id} ${id}`).toBeLessThanOrEqual(d.max);
      expect(near((x - d.min) / d.step, Math.round((x - d.min) / d.step), 1e-6), `${m.id} ${id} at ${x}`).toBe(true);
    }
  });
});
