/** The lessons on discounted cash flow, worked out by hand and compared with what they show at every setting of every dial. */
import { describe, expect, it } from 'vitest';
import type { Draft } from '~/core/exercise';
import type { Lesson, Play } from '~/core/lesson';
import { Rng } from '~/core/rng';
import { lesson as capm } from '~/content/lessons/dcf/capm';
import { lesson as discount } from '~/content/lessons/dcf/discount';
import { lesson as fcf } from '~/content/lessons/dcf/fcf';
import { lesson as levered } from '~/content/lessons/dcf/levered';
import { lesson as sens } from '~/content/lessons/dcf/sens';
import { lesson as tv } from '~/content/lessons/dcf/tv';
import { lesson as wacc } from '~/content/lessons/dcf/wacc';

/** How many sets of numbers each fresh question is drawn with. DRAWS=400 for a wide run. */
const DRAWS = Number(process.env.DRAWS ?? 40);
type Dials = Record<string, number>;
const ALL = [fcf, wacc, tv, capm, discount, sens, levered];
const plays = (l: Lesson): Play[] => l.steps.flatMap((s) => (s.type === 'play' ? [s.play] : []));
const start = (p: Play): Dials => Object.fromEntries(p.dials.map((d) => [d.id, d.value]));
const same = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;
/** Every setting of every dial of a play, in every combination. */
const settings = (p: Play): Dials[] => p.dials.reduce<Dials[]>((all, d) => all.flatMap((v) => Array.from({ length: Math.round((d.max - d.min) / d.step) + 1 }, (_, i) => ({ ...v, [d.id]: +(d.min + i * d.step).toFixed(6) }))), [{}]);
const meet = (p: Play): Dials[] => settings(p).filter((v) => p.goal!.done(v));

/** Checks the numbers in a sentence, in order, against numbers worked out here. Each may be off by half of its last digit. Rates are given as fractions. */
function fits(sentence: string, ...byHand: number[]) {
  const found = [...sentence.matchAll(/(\d[\d,]*(?:\.\d+)?)(%?)/g)];
  expect(found.map((m) => m[0]), sentence).toHaveLength(byHand.length);
  found.forEach((m, i) => { const shown = Number(m[1].replace(/,/g, '')), want = m[2] ? byHand[i] * 100 : byHand[i], digits = m[1].split('.')[1]?.length ?? 0; expect(Math.abs(shown - want), `${m[0]} in "${sentence}", by hand ${want}`).toBeLessThanOrEqual(0.5 * 10 ** -digits + 1e-6); });
}
/** Runs a play through its whole range. `byHand` gives the results in order, and `say` checks the sentence under them. */
function everywhere(p: Play, count: number, byHand: (v: Dials) => number[], say: (s: string, v: Dials, r: number[]) => void) {
  const all = settings(p);
  expect(all).toHaveLength(count);
  for (const v of all) {
    const r = p.work(v), want = byHand(v), at = JSON.stringify(v);
    expect(r.out, at).toHaveLength(want.length);
    r.out.forEach((o, i) => expect(o.value, `${o.label} at ${at}`).toBeCloseTo(want[i], 6));
    say(r.say!, v, want);
  }
}
/** The numbers of one setting, typed in from a sheet of paper. */
function shows(p: Play, turned: Dials, byHand: number[], digits = 2) {
  const { out } = p.work({ ...start(p), ...turned });
  expect(out).toHaveLength(byHand.length);
  out.forEach((o, i) => expect(o.value, `${o.label} at ${JSON.stringify(turned)}`).toBeCloseTo(byHand[i], digits));
}

const tasks = (l: Lesson, seed: number): Draft[] => l.steps.flatMap((s) => (s.type === 'try' ? [typeof s.task === 'function' ? s.task(new Rng(seed)) : s.task] : []));
const drawn = <K extends Draft['kind']>(l: Lesson, kind: K, count = DRAWS): Extract<Draft, { kind: K }>[] => {
  const all = Array.from({ length: count }, (_, i) => i + 1).flatMap((seed) => tasks(l, seed)).filter((t): t is Extract<Draft, { kind: K }> => t.kind === kind);
  expect(all).toHaveLength(count); // a question that has gone missing must not pass unseen
  return all;
};
const answers = (t: Extract<Draft, { kind: 'number' }>): number[] => t.fields.map((f) => f.answer);
const close = (got: number[], want: number[]) => { expect(got).toHaveLength(want.length); got.forEach((g, i) => expect(g).toBeCloseTo(want[i], 6)); };
/** The numbers in the box of facts, by their label. */
const box = (t: Draft): Record<string, number> => { const b = t.show?.[0]; if (b?.type !== 'facts') throw new Error('The facts are gone.'); return Object.fromEntries(b.items.map((i) => [i.label, typeof i.value === 'number' ? i.value : Number(String(i.value).replace(/[$,]/g, ''))])); };
const amounts = (s: string): number[] => [...s.matchAll(/\$([\d,.]*\d)/g)].map((m) => Number(m[1].replace(/,/g, '')));
const rates = (s: string): number[] => [...s.matchAll(/([\d.]*\d)%/g)].map((m) => Number(m[1]) / 100);

/** Every string anywhere in something, with the name it is kept under. */
const strings = (x: unknown, key = ''): [string, string][] => (typeof x === 'string' ? [[key, x]] : Array.isArray(x) ? x.flatMap((y) => strings(y, key)) : x && typeof x === 'object' ? Object.entries(x).flatMap(([k, y]) => strings(y, k)) : []);
const words = (l: Lesson): string => [l, tasks(l, 1)].flatMap((x) => strings(x)).map(([, s]) => s).join('\n');
const has = (l: Lesson, ...phrases: string[]) => { const all = words(l); for (const p of phrases) expect(all.includes(p), `"${p}" in ${l.id}`).toBe(true); };

/** Works a line of arithmetic out, as somebody with a calculator would: "$700 * 1.06^5". */
function calculate(line: string): number {
  const t = line.match(/\d[\d,]*(?:\.\d+)?|[-+*/^()%]/g)!; let i = 0;
  const atom = (): number => { const s = t[i++]; let v = s === '(' ? add() : s === '-' ? -atom() : Number(s.replace(/,/g, '')); if (s === '(') i++; if (t[i] === '%') { v /= 100; i++; } return v; };
  const power = (): number => { const v = atom(); return t[i] === '^' ? (i++, v ** atom()) : v; };
  const times = (): number => { let v = power(); while (t[i] === '*' || t[i] === '/') v = t[i++] === '*' ? v * power() : v / power(); return v; };
  const add = (): number => { let v = times(); while (t[i] === '+' || t[i] === '-') v = t[i++] === '+' ? v + times() : v - times(); return v; };
  return add();
}

describe('all seven', () => {
  it('has no long decimals in any text, at any setting or with any numbers', () => {
    for (const l of ALL) {
      const text = [strings(l), ...Array.from({ length: DRAWS }, (_, i) => strings(tasks(l, i + 1))), ...plays(l).flatMap((p) => settings(p).map((v) => strings(p.work(v))))].flat();
      for (const [, s] of text) expect(/\d\.\d{4,}/.test(s), `${l.id}: ${s}`).toBe(false);
    }
  });
  it('names one mistake for one wrong answer', () => {
    for (const l of [fcf, wacc, tv, capm, sens, levered]) for (const t of drawn(l, 'number', Math.max(200, DRAWS))) for (const f of t.fields) {
      const all = [f.answer, ...(f.traps ?? []).map((x) => x.value)], digits = f.unit === 'pct' ? 1e4 : 100;
      expect(new Set(all.map((x) => Math.round(x * digits))).size, `${l.id}, ${f.label}: ${all.join(', ')}`).toBe(all.length);
    }
  });
  it('has working that comes out right on a calculator', () => {
    expect(calculate('$700 * 1.1^5 - (4 + 6) / 50%')).toBeCloseTo(1107.357, 6);
    for (const l of ALL) {
      const lines = [l, ...Array.from({ length: DRAWS }, (_, i) => tasks(l, i + 1))].flatMap((x) => strings(x)).filter(([k]) => k === 'math').map(([, s]) => s);
      expect(lines.length, l.id).toBeGreaterThan(3);
      for (const line of new Set(lines)) {
        const [left, right, more] = line.split(' = ');
        expect(more, line).toBeUndefined();
        const digits = /\.(\d+)/.exec(right)?.[1].length ?? 0, size = right.includes('%') ? 0.01 : 1;
        expect(Math.abs(calculate(left) - calculate(right)), `${l.id}: ${line}, and it is ${calculate(left)}`).toBeLessThanOrEqual((0.5 * 10 ** -digits + 1e-6) * size);
      }
    }
  });
});

describe('free cash flow: ice cream', () => {
  const [lender, growing] = plays(fcf);
  it('goes from EBITDA of 50 to 15 of cash, and the lender takes all of it', () => {
    // EBITDA 50, less tax of 25% on 40, less 18 of freezers, less 7 of stock: 15. The lender gets 8 and 9, and 2 of tax is saved.
    shows(lender, {}, [15, 17, 2, 0]);
    shows(lender, { loan: 0 }, [15, 0, 0, 15]);
    shows(lender, { loan: 40 }, [15, 6.8, 0.8, 9]);
    shows(lender, { loan: 200, freezers: 26 }, [7, 34, 4, -23]);
    everywhere(lender, 99, ({ loan, freezers }) => [33 - freezers, 0.17 * loan, 0.02 * loan, 33 - freezers - 0.15 * loan], (s, { loan }, [flow, , , left]) => {
      if (!loan) fits(s, flow); else if (same(left, 0)) { fits(s); expect(s).toMatch(/does not move/); } else if (left > 0) { fits(s, flow, left); expect(s).toMatch(/stays/); } else { fits(s, -left); expect(s).toMatch(/down by/); }
    });
  });
  it('can only fill the account by owing less, because the business has to stay the same', () => {
    expect(meet(lender)).toEqual([{ loan: 0, freezers: 18 }, { loan: 20, freezers: 18 }]);
  });
  it('makes less cash the faster it grows', () => {
    shows(growing, {}, [50, 18, 7, 15]);
    shows(growing, { growth: 0 }, [40, 8, 0, 24]);
    shows(growing, { growth: 0.35 }, [54, 22, 9.8, 11.4]);
    everywhere(growing, 8, ({ growth: g }) => [40 + 40 * g, 8 + 40 * g, 28 * g, 24 - 36 * g], (s, { growth: g }) => (g ? fits(s, 200 * g, 60 * g) : fits(s)));
    expect(meet(growing)).toEqual([{ growth: 0 }]);
    for (const v of settings(growing)) { const c = growing.work(v).chart!; if (c.kind !== 'bar') throw new Error('The bars are gone.'); expect(c.values[c.highlight!]).toBeCloseTo(24 - 36 * v.growth, 6); expect(c.labels[c.highlight!]).toBe(`${Math.round(v.growth * 100)}%`); }
    has(fcf, 'EBITDA is $10m lower and free cash flow is $9m higher');
  });
  it('taxes EBIT in the fresh question, and puts depreciation back', () => {
    for (const t of drawn(fcf, 'number')) { const [sales, costs, da, capex, tied] = amounts(t.prompt), tax = (sales - costs - da) / 4; close(answers(t), [tax, sales - costs - tax - capex - tied]); }
  });
  it('lands on the same cash when it starts from net income', () => {
    // EBIT 40 less interest of 8 is 32, and 24 after tax. Interest after tax is 6. 24 + 6 + 10 - 18 - 7 = 15.
    has(fcf, 'net income of $24m', '$8m less the $2m of tax it saved, so $6m', 'gives $30m');
  });
});

describe('WACC: parking garages', () => {
  const [borrow, noTax] = plays(wacc);
  /** Shareholders: 4% and 5 points for each point of beta, which is 1.2 and grows with debt over equity. Lenders: 5%, and 7 points more times the square of the share. */
  const owners = (w: number, t: number) => 0.1 + (0.06 * (1 - t) * w) / (1 - w), bank = (w: number) => 0.05 + 0.07 * w * w;
  const mixed = (w: number, t: number) => (1 - w) * owners(w, t) + w * bank(w) * (1 - t);
  const says = (s: string, w: number, t: number) => { if (!w) return fits(s, owners(0, t)); fits(s, 100, 100 * w, bank(w) * (1 - t), 100 - 100 * w, owners(w, t)); expect(s.includes('after tax')).toBe(t > 0); };
  it('falls a little and then climbs', () => {
    // At half: 50% * 14.5% + 50% * 6.75% * 75% = 9.78%, and the founder expected 50% * 10% + 50% * 3.75% = 6.875%.
    shows(borrow, {}, [0.145, 0.050625, 0.06875, 0.0978125], 9);
    shows(borrow, { debt: 0 }, [0.1, 0.0375, 0.1, 0.1], 9);
    shows(borrow, { debt: 0.8 }, [0.28, 0.0711, 0.05, 0.11288], 9);
    everywhere(borrow, 17, ({ debt: w }) => [owners(w, 0.25), bank(w) * 0.75, 0.1 - 0.0625 * w, 0.1 - 0.0175 * w + 0.0525 * w ** 3], (s, { debt }) => says(s, debt, 0.25));
    expect(meet(borrow)).toEqual([{ debt: 0.3 }, { debt: 0.35 }]); // 9.617% and 9.613%: nobody could tell them apart
  });
  it('gains nothing from debt once there is no tax', () => {
    everywhere(noTax, 153, ({ debt: w, tax: t }) => [owners(w, t), bank(w), bank(w) * (1 - t), mixed(w, t)], (s, { debt, tax }) => says(s, debt, tax));
    expect(meet(noTax)).toEqual([{ tax: 0, debt: 0 }]);
    shows(noTax, { tax: 0 }, [0.1 + (0.06 * 0.35) / 0.65, 0.058575, 0.058575, 0.1065], 4);
  });
  it('says what that is worth', () => {
    has(wacc, 'from $375m to $394m', 'worth $394m', 'worth $600m', '9.6%'); // 30 / 8%, 30 / (9.6126% - 2%), and 30 / 5% at the buyer's rate
  });
  it('weighs with the share price and today’s rate in the fresh question', () => {
    for (const t of drawn(wacc, 'number')) { const b = box(t), equity = b.Shares * b['Share price'], share = b.Debt / (b.Debt + equity); close(answers(t), [share, (1 - share) * b['Cost of equity'] + share * b['What a buyer of those bonds earns now'] * 0.75]); }
  });
});

describe('terminal value: elevators', () => {
  const [longer, two] = plays(tv);
  const after = 0.025, r = 0.09, cash = (y: number) => (y <= 5 ? 35 + y : 40 * 1.025 ** (y - 5));
  it('is worth the same however far the forecast goes', () => {
    // 33.03 + 31.14 + 29.34 + 27.63 + 26.00 = 147.14, and 40 * 1.025 / 6.5% / 1.09^5 = 409.96.
    shows(longer, {}, [147.14, 409.96, 0.736, 557.1]);
    everywhere(longer, 16, ({ years }) => { let f = 0; for (let y = 1; y <= years; y++) f += cash(y) / 1.09 ** y; const t = cash(years + 1) / (r - after) / 1.09 ** years; return [f, t, t / (f + t), f + t]; }, (s, { years }, [, t, , all]) => { fits(s, years, t); expect(all).toBeCloseTo(557.095, 3); });
    expect(meet(longer).map((v) => v.years)).toEqual([12, 13, 14, 15, 16, 17, 18, 19, 20]);
    has(tv, '74% of the value', '290.5 + 266.6 = 557.1');
  });
  it('turns a multiple into the growth it needs', () => {
    shows(two, {}, [630.77, 910, 9.01, 0.0441]);
    shows(two, { multiple: 9 }, [630.77, 630, 9.01, 0.0249]);
    shows(two, { growth: 0.05, multiple: 15 }, [1050, 1050, 15, 0.05]);
    everywhere(two, 209, ({ growth: g, multiple: m }) => [(40 * (1 + g)) / (r - g), 70 * m, (40 * (1 + g)) / (r - g) / 70, (70 * m * r - 40) / (70 * m + 40)], (s, { multiple }, [, , , needs]) => {
      fits(s, multiple, Math.abs(needs)); expect(/shrinks/.test(s)).toBe(needs < 0); expect(/faster than the economy/.test(s)).toBe(needs > 0.0405 || (/faster/.test(s) && needs > 0.04));
    });
    // Within 15 of each other, and no growth above 3%: 0% and 6.5x, 1% and 7x, 2% and 8.5x, 2.5% and 9x, 3% and 10x.
    expect(meet(two).map((v) => [v.growth, v.multiple])).toEqual([[0, 6.5], [0.01, 7], [0.02, 8.5], [0.025, 9], [0.03, 10]]);
    has(tv, '13x needs 4.4% a year', '$158m'); // 10 * 1.025 / 6.5%
  });
  it('grows the cash once and goes back five years in the fresh question', () => {
    for (const t of drawn(tv, 'number')) { const [flow] = amounts(t.prompt), [g, k] = rates(t.prompt), value = (flow * (1 + g)) / (k - g); close(answers(t), [value, value / (1 + k) ** 5]); }
  });
});

describe('beta: car washes', () => {
  const [years, borrowed] = plays(capm);
  it('makes every change bigger for the shareholders of the one with a loan', () => {
    shows(years, { debt: 250, change: -0.1 }, [36, 20, 16, -0.2]); // 16 where 20 was normal
    shows(years, { debt: 300, change: -0.1 }, [36, 24, 12, -0.25]);
    shows(years, { debt: 400, change: 0.2 }, [48, 32, 16, 1]);
    everywhere(years, 81, ({ debt, change }) => [40 + 40 * change, 0.08 * debt, 40 + 40 * change - 0.08 * debt, (40 * change) / (40 - 0.08 * debt)], (s, { debt, change }, [, interest, left, moved]) => {
      if (!change) return debt ? fits(s, interest, left) : fits(s, left);
      if (same(left, 0)) { fits(s, -change); expect(s).toMatch(/nothing is left/); } else fits(s, Math.abs(change), Math.abs(moved));
      expect(/less/.test(s)).toBe(change < 0); expect(/more/.test(s)).toBe(change > 0);
    });
    expect(meet(years)).toEqual([{ debt: 300, change: -0.1 }]);
  });
  it('takes one debt out and puts the other in', () => {
    shows(borrowed, {}, [1.4, 0.8, 0.92, 0.086], 9); // 1.4 / 1.75, times 1.15, and 4% + 0.92 * 5%
    shows(borrowed, { theirs: 2, ours: 0 }, [1.4, 0.56, 0.56, 0.068], 9);
    everywhere(borrowed, 121, ({ theirs, ours }) => { const alone = 1.4 / (1 + 0.75 * theirs), beta = alone * (1 + 0.75 * ours); return [1.4, alone, beta, 0.04 + 0.05 * beta]; }, (s, { theirs, ours }, [seen, alone, beta]) => fits(s, ...(theirs ? [seen, alone] : [seen]), ...(ours ? [beta] : [])));
    expect(meet(borrowed)).toEqual([{ theirs: 1, ours: 1 }]);
    has(capm, 'its beta is 0.92 and its shareholders want 8.6%');
  });
  it('uses the tax rate and the premium where they belong in the fresh question', () => {
    for (const t of drawn(capm, 'number')) { const b = box(t), alone = b['The competitor’s beta'] / (1 + 0.75 * b['Its debt to equity']), beta = alone * (1 + 0.75 * b['Your client’s debt to equity']); close(answers(t), [alone, beta, b['Risk-free rate'] + beta * b['Equity risk premium']]); }
  });
});

describe('discounting: $700 or $1,000, and the laundromats', () => {
  const [offer, year] = plays(discount);
  it('finds the rate that makes the two offers equal', () => {
    shows(offer, {}, [851.66, 821.93, 121.93]); // 1.04^5 is 1.21665
    shows(offer, { rate: 0.1 }, [1127.36, 620.92, -79.08]); // 1.1^5 is 1.61051
    shows(offer, { rate: 0 }, [700, 1000, 300]);
    everywhere(offer, 61, ({ rate }) => { const f = (1 + rate) ** 5; return [700 * f, 1000 / f, same(rate, 0.074) ? 0 : 1000 / f - 700]; }, (s, { rate }, [, worth, gain]) => { if (!gain) return fits(s); fits(s, rate, 1000, worth, ...(gain > 0 ? [] : [700])); expect(/Waiting is better/.test(s)).toBe(gain > 0); });
    expect(meet(offer)).toEqual([{ rate: 0.074 }]);
    has(discount, 'At 7.4% it makes no difference'); // (1000 / 700) ^ (1/5) - 1 = 7.394%
  });
  it('puts a year of daily cash in the middle of the year', () => {
    const daily = (r: number) => { const q = (1 + r) ** (-1 / 365); return ((120 / 365) * q * (1 - 1 / (1 + r))) / (1 - q); };
    shows(year, {}, [114.44, 109.09, -5.3]); // 120 / 1.1, and the difference of the two as printed: 109.1 - 114.4
    shows(year, { month: 6 }, [114.44, 114.42, 0]); // 120 / 1.1^0.5
    shows(year, { month: 0 }, [114.44, 120, 5.6]);
    everywhere(year, 91, ({ month, rate }) => { const right = daily(rate), yours = 120 / (1 + rate) ** (month / 12); return [right, yours, Math.round((Math.round(yours * 10) / 10 - Math.round(right * 10) / 10) * 10) / 10 || 0]; }, (s, { month }, [, , off]) => {
      if (month === 6) { fits(s); return expect(s).toMatch(/even out/); }
      fits(s, ...(month ? [month] : []), Math.abs(off)); expect(/too low/.test(s)).toBe(month > 6); expect(/too high/.test(s)).toBe(month < 6);
    });
    expect(meet(year).every((v) => v.month === 6)).toBe(true); expect(meet(year)).toHaveLength(7);
    has(discount, 'worth 5% more than if you count it in December', '$1,200m / 1.1^5 = $745m'); // the square root of 1.1 is 1.0488
  });
  it('has answers that follow from the four quick questions', () => {
    for (const t of drawn(discount, 'rapid')) close(t.items.map((i) => i.answer), t.items.map((i) => { const [a] = amounts(i.ask), [r] = rates(i.ask); return i.ask.includes('forever') ? a / r : a / (1 + r) ** (i.ask.includes('two') ? 2 : 1); }));
  });
});

describe('sensitivity: climbing gyms', () => {
  const [find, offer] = plays(sens);
  /** Cash is 17.75% of sales at a 30% margin, less a tenth of the new sales. It grows with sales, so five years of it add up in one line. */
  const gyms = ({ wacc: k, growth: g, sales: s = 0.05, margin: m = 0.3 }: Dials) => { const first = 220 * (1 + s) * ((m - 0.05) * 0.75 + 0.05 - 0.06) - 0.1 * 220 * s, five = (first / (k - s)) * (1 - ((1 + s) / (1 + k)) ** 5), later = (first * (1 + s) ** 4 * (1 + g)) / (k - g) / (1 + k) ** 5; return [five, later, five + later]; };
  const base = gyms({ wacc: 0.09, growth: 0.025 })[2];
  it('is worth 667, and one point of WACC takes off 90', () => {
    // The first year makes 231 * 17.75% - 1.1 = 39.90. The fifth makes 48.50, so the value after it is 48.50 * 1.025 / 6.5% = 764.8, or 497.1 today.
    shows(find, {}, [170.09, 497.09, 667.18]);
    shows(find, { wacc: 0.1 }, [165.62, 411.58, 577.2]); // 39.90 / 5% * (1 - (1.05 / 1.1)^5), and 49.71 / 7.5% / 1.1^5
    everywhere(find, 625, gyms, (s, _, [, , all]) => (Math.round(all - base) ? fits(s, Math.abs(all - base)) : fits(s)));
    for (const v of settings(find)) { const gap = Math.round(gyms(v)[2] - base); expect(/less/.test(find.work(v).say!)).toBe(gap < 0); expect(/more/.test(find.work(v).say!)).toBe(gap > 0); }
  });
  it('has one dial that explains it', () => {
    expect(meet(find)).toEqual([{ wacc: 0.1, growth: 0.025, sales: 0.05, margin: 0.3 }]);
    const off = (v: Dials) => Math.round(base - gyms({ wacc: 0.09, growth: 0.025, ...v })[2]);
    expect([off({ growth: 0.015 }), off({ margin: 0.29 }), off({ sales: 0.04 })]).toEqual([70, 29, 25]);
    has(sens, 'takes off $70m', 'it is $29m, and on sales growth $25m', '75% of the value', 'That gap is 6.5 points', '49.7 / (9% - 2.5%) = 765', '49.7 / (10% - 2.5%) = 663');
    expect(1 - (231 * 0.17 - 1.1) / (231 * 0.1775 - 1.1)).toBeCloseTo(0.0434, 4); has(sens, 'It takes about 4% off the cash');
  });
  it('answers both versions of ten percent more growth', () => {
    const up = (v: Dials) => Math.round((gyms({ wacc: 0.09, growth: 0.025, ...v })[2] / base - 1) * 100);
    expect([up({ sales: 0.15 }), up({ sales: 0.055 }), up({ wacc: 0.08 })]).toEqual([44, 2, 18]);
    has(sens, 'worth 44% more', '2% more', 'which adds 18%');
  });
  it('needs two wrong guesses before the offer is fair', () => {
    everywhere(offer, 25, (v) => [gyms(v)[2]], (s, _, [all]) => { const gap = Math.round(all - 560); if (gap > 0) fits(s, gap); else expect(s).toMatch(/is fair/); });
    expect(meet(offer).map((v) => [v.wacc, v.growth])).toEqual([[0.095, 0.015], [0.1, 0.015], [0.1, 0.02]]);
    for (const v of settings(offer)) { const c = offer.work(v).chart!; if (c.kind !== 'heat') throw new Error('The table is gone.'); const [row, col] = c.at!; expect([c.rows[row], c.cols[col]]).toEqual([v.wacc, v.growth]); expect(c.values[row][col]).toBe(Math.round(gyms(v)[2])); }
    has(sens, 'from $587m to $776m', 'adds $56m', 'takes off $48m');
  });
  it('counts one saving once and the other one forever in the fresh question', () => {
    for (const t of drawn(sens, 'number')) { const [once, yearly] = amounts(t.prompt), [r] = rates(t.prompt); close(answers(t), [once / (1 + r), yearly / r]); }
  });
});

describe('levered and unlevered: bowling alleys', () => {
  const [intern, repaid] = plays(levered);
  it('gets to 600 both ways', () => {
    // 120 less 30 of tax is 90, over 9%, less 400. Or 90 - 32 + 8 is 66, over 11%.
    shows(intern, {}, [66, 733.33, 333.33]);
    shows(intern, { paid: 0 }, [90, 1000, 600]);
    shows(intern, { rate: 0.11, debt: 0 }, [66, 600, 600]);
    shows(intern, { rate: 0.11 }, [66, 600, 200]);
    everywhere(intern, 12, ({ paid, rate, debt }) => [90 - paid, (90 - paid) / rate, (90 - paid) / rate - debt], (s, { paid, rate, debt }) => {
      fits(s); expect(s.startsWith(paid ? 'Cash for shareholders alone' : 'Cash for the bank and the shareholders')).toBe(true);
      expect(/want together/.test(s)).toBe(same(rate, 0.09)); expect(/shareholders want\b(?! together)/.test(s)).toBe(same(rate, 0.11)); expect(/nobody asked/.test(s)).toBe(same(rate, 0.1));
      expect(/paid twice/.test(s)).toBe(paid > 0 && debt > 0); expect(/still in there/.test(s)).toBe(!paid && !debt);
    });
    expect(meet(intern)).toEqual([{ paid: 0, rate: 0.09, debt: 400 }, { paid: 24, rate: 0.11, debt: 0 }]);
  });
  it('has rates that belong together', () => {
    expect(0.6 * 0.11 + 0.4 * 0.08 * 0.75).toBeCloseTo(0.09, 12); // the WACC
    expect(0.1 + ((0.1 - 0.08) * 0.75 * 400) / 600).toBeCloseTo(0.11, 12); // what a loan that never changes adds to the 10% without one
    expect(90 / 0.1 + (400 * 0.08 * 0.25) / 0.08).toBeCloseTo(1000, 9); // the business, and the tax a loan saves forever
  });
  it('sends the two apart when the loan is paid back', () => {
    const owed = (p: number, y: number) => 400 - p * y;
    everywhere(repaid, 9, ({ back: p }) => {
      let dana = 0; for (let y = 1; y <= 5; y++) dana += (90 - owed(p, y - 1) * 0.06 - p) / 1.11 ** y;
      dana += (90 - owed(p, 5) * 0.06) / 0.11 / 1.11 ** 5;
      return [600, dana, 600 - Math.round(dana)];
    }, (s, { back }) => { if (!back) return fits(s); if (owed(back, 5)) fits(s, owed(back, 5), 400); else { fits(s, 400); expect(s).toMatch(/owes nothing/); } });
    // -14, -9.2, -4.4, 0.4 and 5.2 in the five years, and then 90 a year at 11%.
    shows(repaid, { back: 80 }, [600, 465.6, 134]);
    expect(meet(repaid)).toEqual([{ back: 80 }]);
    // 8, 6.4, 4.8, 3.2 and 1.6 of tax saved, at 8%.
    expect(8 / 1.08 + 6.4 / 1.08 ** 2 + 4.8 / 1.08 ** 3 + 3.2 / 1.08 ** 4 + 1.6 / 1.08 ** 5).toBeCloseTo(20.15, 2);
    has(levered, 'They are $134m apart', 'falls to $200m', '900 + 20 = 920', '920 - 400 = 520', 'worth $100m');
  });
  it('lands on the same shares both ways in the fresh question', () => {
    for (const t of drawn(levered, 'number')) {
      const b = box(t), before = b.EBIT * 0.75, after = before - b.Loan * b['Interest on it'] * 0.75;
      close(answers(t), [before, after, before / b.WACC - b.Loan]); expect(after / b['Cost of equity']).toBeCloseTo(t.fields[2].answer, 6);
    }
  });
});
