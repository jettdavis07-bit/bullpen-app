/** What the merger lessons say, worked out by hand, and every dial turned through its whole range to see that each sentence stays true. */
import { describe, expect, it } from 'vitest';
import type { Draft } from '~/core/exercise';
import type { Lesson, Play } from '~/core/lesson';
import { Rng } from '~/core/rng';
import { lastPrice, pill } from '~/content/lessons/ma/_kit';
import { lesson as accretion } from '~/content/lessons/ma/accretion';
import { lesson as ppa } from '~/content/lessons/ma/ppa';
import { lesson as process } from '~/content/lessons/ma/process';
import { lesson as listed } from '~/content/lessons/ma/public';
import { lesson as rules } from '~/content/lessons/ma/rules';
import { lesson as structure } from '~/content/lessons/ma/structure';
import { lesson as synergy } from '~/content/lessons/ma/synergy';

type Dials = Record<string, number>;
const plays = (l: Lesson): Play[] => l.steps.flatMap((s) => (s.type === 'play' ? [s.play] : []));
const start = (p: Play): Dials => Object.fromEntries(p.dials.map((d) => [d.id, d.value]));
/** Every setting of every dial, in every combination. */
const stops = (p: Play): Dials[] => p.dials.reduce<Dials[]>((all, d) => all.flatMap((v) => Array.from({ length: Math.round((d.max - d.min) / d.step) + 1 }, (_, i) => ({ ...v, [d.id]: +(d.min + i * d.step).toFixed(6) }))), [{}]);

/** Turns some dials, leaves the others where they start, and checks every result against numbers worked out by hand. */
function shows(p: Play, turned: Dials, byHand: number[], say?: RegExp) {
  const r = p.work({ ...start(p), ...turned });
  expect(r.out).toHaveLength(byHand.length);
  r.out.forEach((o, i) => expect(o.value, `${o.label} at ${JSON.stringify(turned)}`).toBeCloseTo(byHand[i], 4));
  if (say) expect(r.say).toMatch(say);
}
/** The same for every combination there is: `work` does the sum again without the engine and says what the sentence has to claim. */
function everywhere(p: Play, count: number, work: (v: Dials) => { out: number[]; say: RegExp; not?: RegExp; money?: number[] }, slack = 0.05) {
  const all = stops(p);
  expect(all).toHaveLength(count);
  for (const v of all) {
    const want = work(v), at = JSON.stringify(v), r = p.work(v);
    r.out.forEach((o, i) => expect(o.value, `${o.label} at ${at}`).toBeCloseTo(want.out[i], 6));
    expect(r.out, at).toHaveLength(want.out.length);
    expect(r.say, at).toMatch(want.say);
    if (want.not) expect(r.say, at).not.toMatch(want.not);
    if (want.money) near(r.say, want.money, slack);
  }
}
/** The amounts in a sentence, in order, are the ones worked out by hand, up to the last digit shown. */
function near(say: string | undefined, byHand: number[], slack: number) {
  const got = amounts(say ?? '');
  expect(got, say).toHaveLength(byHand.length);
  got.forEach((x, i) => expect(Math.abs(x - byHand[i]), `${say} (by hand ${byHand[i]})`).toBeLessThanOrEqual(slack + 1e-9));
}
/** Every setting that meets the goal, written as the values of the dials in order. */
const met = (p: Play): number[][] => stops(p).filter((v) => p.goal!.done(v)).map((v) => p.dials.map((d) => v[d.id]));

/** Every question of one kind in a lesson, drawn sixty times. */
const drawn = <K extends Draft['kind']>(l: Lesson, kind: K): Extract<Draft, { kind: K }>[] => {
  const all = Array.from({ length: 60 }, (_, i) => i + 1).flatMap((seed) => l.steps.flatMap((s) => (s.type === 'try' ? [typeof s.task === 'function' ? s.task(new Rng(seed)) : s.task] : []))).filter((t): t is Extract<Draft, { kind: K }> => t.kind === kind);
  expect(all).toHaveLength(60); // a question that has gone missing must not pass unseen
  return all;
};
/** A wrong number has to point at one mistake, so no two of them may end at the same one. */
it('tells every mistake from every other in each question', () => {
  for (const l of [accretion, rules, synergy, process, ppa, structure, listed]) for (const t of drawn(l, 'number')) for (const f of t.fields) {
    const ends = [f.answer, ...(f.traps ?? []).map((x) => x.value)].map((x) => x.toFixed(3));
    expect(new Set(ends).size, `${l.id}, ${f.label}: ${ends.join(', ')}`).toBe(ends.length);
  }
});
/** The dollar amounts in a sentence, in order. */
const amounts = (s: string): number[] => [...s.matchAll(/\$([\d,.]*\d)/g)].map((m) => Number(m[1].replace(/,/g, '')));
const percents = (s: string): number[] => [...s.matchAll(/([\d.]*\d)%/g)].map((m) => Number(m[1]) / 100);
/** The numbers in the box of facts, in order. */
const box = (t: Extract<Draft, { kind: 'number' }>): number[] => { const b = t.show![0]; if (b.type !== 'facts') throw new Error('The facts are gone.'); return b.items.map((i) => Number(i.value)); };
/** What the sentence about one share has to say: "the same" exactly when the number shown is $2.00. */
const share = (eps: number) => (Math.abs(eps - 2) < 0.005 + 1e-9 ? { say: /, the same as without the deal/, money: [eps] } : { say: /Without the deal it would earn/, money: [eps, 2] });

describe('accretion: hardware stores buy garden centers', () => {
  const [mix, change] = plays(accretion);
  it('falls to $1.85 in stock and is back at $2.00 with 60% in cash', () => {
    // new shares, interest lost, net income, earnings per share
    shows(mix, {}, [20, 0, 185, 1.85]);
    shows(mix, { cash: 0.6 }, [8, 9, 176, 2], /the same as without the deal/);
    shows(mix, { cash: 1 }, [0, 15, 170, 2.125]);
    expect(met(mix)).toEqual([[0.6]]);
  });
  it('is right at every part in cash, and 60% is the smallest that works', () => {
    everywhere(mix, 11, ({ cash }) => {
      const issued = 20 * (1 - cash), lost = 500 * cash * 0.04 * 0.75, income = 185 - lost, eps = income / (80 + issued);
      expect(eps >= 2 - 1e-9).toBe(cash >= 0.6 - 1e-9);
      return { out: [issued, lost, income, eps], ...share(eps) };
    }, 0.005);
  });
  it('gets back to $2.00 with a loan and savings of $6m, and not with less', () => {
    // new shares, savings after tax, net income, earnings per share. The loan of $300m costs $13.5m a year after tax.
    shows(change, {}, [8, 0, 171.5, 171.5 / 88], /\$1\.95/);
    shows(change, { saved: 6 }, [8, 4.5, 176, 2], /the same/);
    shows(change, { price: 300 }, [0, 0, 171.5, 171.5 / 80]);
    shows(change, { price: 600, saved: 20 }, [12, 15, 186.5, 186.5 / 92]);
    expect(met(change)).toEqual([[500, 6]]);
    expect((160 + 30 - 13.5) / 88).toBeGreaterThan(2); // "each share is back above $2.00"
    expect((160 + 29 - 13.5) / 88).toBeLessThan(2);
  });
  it('says the same as the number it shows at every price and every saving', () => {
    everywhere(change, 13 * 11, ({ price, saved }) => {
      const issued = (price - 300) / 25, income = 185 - 300 * 0.06 * 0.75 + 0.75 * saved, eps = income / (80 + issued);
      if (price === 500) expect(eps >= 2 - 1e-9).toBe(saved >= 6);
      return { out: [issued, 0.75 * saved, income, eps], ...share(eps) };
    }, 0.005);
  });
  it('works the fresh question out again from its facts', () => {
    const ways = new Set<boolean>();
    for (const t of drawn(accretion, 'number')) {
      const [total] = amounts(t.prompt), [earns, shares, price, target, rate] = box(t), issued = total / 2 / price, together = earns + target - (total / 2) * rate * 0.75, after = together / (shares + issued), up = after > earns / shares;
      [issued, together, after].forEach((x, i) => expect(t.fields[i].answer).toBeCloseTo(x, 6));
      near(t.solution.answer, [after, earns / shares], 0.005); expect(t.solution.answer).toMatch(up ? /accretive/ : /dilutive/);
      ways.add(up);
    }
    expect(ways.size).toBe(2);
  });
});

describe('rules: two P/Es, and what they leave out', () => {
  const [pe, list] = plays(rules);
  it('turns a P/E upside down', () => {
    // profit in $100 of its stock, profit that $100 buys, change
    shows(pe, {}, [100 / 12, 100 / 18, 125 / 137.5 - 1], /\$8\.33 of profit and gets \$5\.56.*dilutive/);
    shows(pe, { mine: 25 }, [4, 100 / 18, 125 / 118 - 1], /gives up \$4 .*accretive/);
    shows(pe, { mine: 16, paid: 16 }, [6.25, 6.25, 0], /nothing changes/);
    expect(met(pe)).toEqual(Array.from({ length: 12 }, (_, i) => [19 + i, 18])); // any P/E of its own above 18
  });
  it('agrees with the full sum at every pair from 8 to 30', () => {
    everywhere(pe, 23 * 23, ({ mine, paid }) => {
      // The buyer earns $1 a share on 100 million shares. The target earns $25m and costs 25 times the P/E paid.
      const change = 125 / (100 + (25 * paid) / mine) - 1;
      return { out: [100 / mine, 100 / paid, change], say: mine === paid ? /nothing changes/ : change > 0 ? /is accretive/ : /is dilutive/, not: change > 0 ? /dilutive/ : /accretive/, money: mine === paid ? [] : [100, 100 / mine, 100 / paid] };
    }, 0.005);
  });
  it('loses all of the gain to a write-off of $8m a year', () => {
    const byRule = 144 / 46 / 3 - 1; // $144m on 46 million shares, against $3.00
    shows(list, {}, [byRule, 0, 0, byRule], /agree/);
    shows(list, { list: 80 }, [byRule, 8, 6, 0], /exactly/);
    shows(list, { list: 200, years: 15 }, [byRule, 200 / 15, 10, 134 / 46 / 3 - 1], /dilutive/);
    expect(met(list)).toEqual([[40, 5], [80, 10], [120, 15]]);
  });
  it('is right about every list and every number of years', () => {
    everywhere(list, 21 * 3, (v) => {
      const off = v.list / v.years, change = (144 - 0.75 * off) / 46 / 3 - 1;
      return { out: [144 / 138 - 1, off, 0.75 * off, change], say: Math.abs(off - 8) < 1e-9 ? /exactly/ : off > 8 ? /The deal is dilutive/ : off === 0 ? /agree/ : /still accretive/ };
    });
  });
  it('works the fresh questions out again from their words', () => {
    const ways = new Set<boolean>();
    for (const t of drawn(rules, 'number')) {
      const [mine, paid] = [...t.prompt.matchAll(/([\d.]+) times/g)].map((x) => Number(x[1])), cost = (100 / mine + percents(t.prompt)[0] * 75) / 2, up = 100 / paid > cost;
      expect(t.fields[0].answer).toBeCloseTo(cost, 6); expect(t.fields[1].answer).toBeCloseTo(100 / paid, 6);
      expect(t.fields.every((f) => Math.abs(f.answer * 200 - Math.round(f.answer * 200)) < 1e-6)).toBe(true); // half cents at the finest
      expect(t.solution.answer).toMatch(up ? /accretive/ : /dilutive/); ways.add(up);
    }
    expect(ways.size).toBe(2);
    for (const t of drawn(rules, 'recall')) {
      const [mine, paid] = [...t.prompt.matchAll(/at ([\d.]+) times/g)].map((x) => Number(x[1]));
      expect(t.points[0].text).toBe(`Says ${mine > paid ? 'accretive' : 'dilutive'}, because ${mine} is ${mine > paid ? 'higher' : 'lower'} than ${paid}.`);
      expect(amounts(t.points[1].text)).toEqual([100, 100 / mine, 100, 100 / paid]);
      expect(t.solution.answer).toMatch(mine > paid ? /^Accretive/ : /^Dilutive/);
    }
  });
  it('has the right five quick ones', () => { expect(drawn(rules, 'rapid')[0].items.map((i) => i.answer)).toEqual([100 / 20, 8 * 0.75, 100 / 10, 4 * 0.75, 100 / 12.5]); });
});

describe('synergy: two dairies', () => {
  const [need, share] = plays(synergy);
  it('takes $10m a year to earn back $75m', () => {
    // savings after tax, what they are worth, the premium, what is left
    shows(need, {}, [0, 0, 75, -75], /less than the premium/);
    shows(need, { saved: 10 }, [7.5, 75, 75, 0], /exactly/);
    shows(need, { saved: 20 }, [15, 150, 75, 75], /\$75m more/);
    shows(need, { saved: 30, premium: 150 }, [22.5, 225, 150, 75]);
    expect(met(need)).toEqual([[10, 75]]);
  });
  it('is right about who gains at every saving and every premium', () => {
    everywhere(need, 16 * 11, ({ saved, premium }) => {
      const left = 7.5 * saved - premium;
      expect(Number.isInteger(left)).toBe(true); // shown without decimals
      return { out: [0.75 * saved, 7.5 * saved, premium, left], say: left === 0 ? /exactly/ : left > 0 ? /more than the premium.*buyer’s gain/ : /less than the premium.*lose/, money: left === 0 ? [] : [Math.abs(left)] };
    });
  });
  it('splits the savings with sellers who are paid in shares', () => {
    // what the savings are worth, what the sellers gain, what the buyer’s owners gain
    shows(share, {}, [150, 75, 75], /Both sides gain/);
    shows(share, { stock: 1 }, [150, 1575 / 4 - 300, 56.25]); // a quarter of $1,125m + $300m + $150m
    shows(share, { here: 0, stock: 1 }, [0, 1425 / 4 - 300, -56.25], /still gain \$56\.3m.*lose \$56\.3m/);
    shows(share, { here: 0 }, [0, 75, -75], /lose \$75m/);
    expect(met(share)).toEqual([[0, 1]]);
  });
  it('adds up at every mix, and shares always cost the owners less when nothing arrives', () => {
    everywhere(share, 11 * 5, ({ here, stock }) => {
      const cash = 375 * (1 - stock), issued = (375 * stock) / 15, whole = 1125 + 300 + 150 * here - cash, sellers = cash + (whole * issued) / (75 + issued) - 300, owners = 150 * here - sellers;
      expect(sellers).toBeGreaterThan(0);
      if (here === 0) expect(owners).toBeCloseTo(-75 * (75 / (75 + issued)), 6); // each side carries its part of the loss
      return { out: [150 * here, sellers, owners], say: Math.abs(owners) < 1e-6 ? /only cover the premium/ : owners > 0 ? /Both sides gain/ : /still gain .* owners lose/, money: Math.abs(owners) < 1e-6 ? [] : owners > 0 ? [sellers, 150 * here] : [sellers, -owners] };
    });
  });
  it('works the fresh questions out again', () => {
    const ways = new Set<boolean>();
    for (const t of drawn(synergy, 'number')) {
      const [premium, saved, cost, tax, back] = box(t), value = (saved * (1 - tax)) / back - cost, gain = value - premium;
      expect(t.fields.map((f) => +f.answer.toFixed(6))).toEqual([value, gain].map((x) => +x.toFixed(6)));
      expect(premium).toBeGreaterThan(0); near(t.solution.answer, [value, Math.abs(gain)], 0); expect(t.solution.answer).toMatch(gain > 0 ? /owners gain/ : /owners lose/); ways.add(gain > 0);
    }
    expect(ways.size).toBe(2);
    for (const t of drawn(synergy, 'recall')) {
      const [premium, saved] = amounts(t.prompt), left = saved * 7.5 - premium;
      expect(amounts(t.points[0].text)).toEqual([saved * 0.75, saved * 7.5]);
      near(t.points[1].text, [Math.abs(left)], 0); expect(t.points[1].text).toMatch(left > 0 ? /is left/ : /is missing/);
      expect(t.solution.answer).toMatch(left > 0 ? /^Yes, if they arrive/ : /^No\./);
    }
  });
});

describe('process: seats for school buses', () => {
  const [race] = plays(process);
  it('goes to the price at which the last rival stops', () => {
    // buyers still bidding, what the best would pay, what it has to pay
    shows(race, {}, [4, 92, 86], /stops at \$86m/);
    shows(race, { gone: 1 }, [3, 92, 80], /stops at \$80m/);
    shows(race, { gone: 2 }, [2, 92, 71], /stops at \$71m/);
    shows(race, { gone: 3 }, [1, 92, 65], /Nobody is bidding/);
    expect(met(race)).toEqual([[3]]);
    expect(92 - 65).toBe(27); // "for $27m less"
  });
  it('sums up a sale the way the auction does', () => {
    expect(lastPrice([92, 86, 80, 71], 65)).toBe(86);
    expect(lastPrice([71, 80, 92, 86], 65)).toBe(86); // the order they come in does not matter
    expect(lastPrice([115, 105, 100, 95, 85], 0)).toBe(105); // the interview question ma.synergy-06
    expect(lastPrice([92], 65)).toBe(65);
    expect(lastPrice([92, 60], 65)).toBe(65); // a rival below the owner’s own price does not count
    expect(lastPrice([60, 50], 65)).toBe(0); // nobody pays enough, and nothing is sold
  });
  it('has a second letter that is worth more with a lower number on it', () => {
    for (const t of drawn(process, 'number')) {
      const [total, now, later, safe] = amounts(t.prompt), worth = now + later * percents(t.prompt)[0];
      expect(now + later).toBe(total); expect(safe).toBeLessThan(total); expect(safe).toBeGreaterThan(worth);
      expect(t.fields[0].answer).toBeCloseTo(worth, 6); expect(t.fields[1].answer).toBeCloseTo(safe - worth, 6);
    }
  });
});

describe('purchase price: a hot sauce maker', () => {
  const [name, years] = plays(ppa);
  it('needs $240m of names to fill a gap of $180m', () => {
    // added to the books, deferred tax, everything with a name, goodwill
    shows(name, {}, [0, 0, 120, 180], /The other \$180m is goodwill/);
    shows(name, { names: 120 }, [120, 30, 210, 90], /worth \$210m\. The other \$90m/);
    shows(name, { names: 200, machines: 40 }, [240, 60, 300, 0], /has a name/);
    shows(name, { names: 200, machines: 60 }, [260, 65, 315, 0], /\$15m more than the price/);
    expect(met(name)).toEqual([[180, 60], [200, 40]]);
  });
  it('is right at every value', () => {
    everywhere(name, 11 * 4, ({ names, machines }) => {
      const up = names + machines, net = 120 + 0.75 * up, rest = 300 - net;
      return { out: [up, up / 4, net, Math.max(0, rest)], say: rest < 0 ? /more than the price/ : rest === 0 ? /has a name/ : /is goodwill/, money: rest < 0 ? [-rest] : rest === 0 ? [] : [300, net, rest] };
    });
  });
  it('lowers profit by three quarters of the write-off and moves no cash', () => {
    // written off, off net income, deferred tax used up, cash tax saved
    shows(years, {}, [16, 12, 4, 0], /\$12m lower every year for 10 years/);
    shows(years, { years: 20 }, [8, 6, 2, 0]);
    shows(years, { names: 200, years: 5 }, [40, 30, 10, 0]);
    shows(years, { names: 0 }, [0, 0, 0, 0], /stays as it was/);
    expect(met(years)).toEqual([[160, 20]]);
    everywhere(years, 11 * 4, (v) => { const off = v.names / v.years; return { out: [off, 0.75 * off, off / 4, 0], say: off === 0 ? /stays as it was/ : new RegExp(`lower every year for ${v.years} years, and no cash moves`), money: off === 0 ? [] : [0.75 * off] }; });
  });
  it('works the fresh questions out again', () => {
    for (const t of drawn(ppa, 'number')) {
      const [price, book, names, machines, rate] = box(t), tax = rate * (names + machines), rest = price - (book + names + machines - tax);
      expect(rest).toBeGreaterThan(0); expect(t.fields[0].answer).toBeCloseTo(tax, 6); expect(t.fields[1].answer).toBeCloseTo(rest, 6);
    }
    for (const t of drawn(ppa, 'recall')) {
      const [price, book, names, gap] = amounts(t.prompt), rest = gap - 0.75 * names;
      expect(price - book).toBe(gap); expect(rest).toBeGreaterThan(0);
      expect(t.points.slice(0, 3).flatMap((p) => amounts(p.text))).toEqual([names, names / 4, rest]);
      expect(amounts(t.solution.answer)).toEqual([names, names / 4, price - rest, rest]);
    }
  });
});

describe('structure: driving schools, and a price in shares', () => {
  const [both, risk] = plays(structure);
  it('finds the deals that both sides sign', () => {
    // what the buyer thinks it costs, what the owner thinks it is worth
    shows(both, {}, [60, 60], /The buyer says yes\. The owner wants more/);
    shows(both, { now: 50, later: 50 }, [60, 90], /and so does the owner/);
    shows(both, { now: 40, later: 60 }, [52, 88], /The owner wants more/);
    shows(both, { now: 80, later: 70 }, [94, 136], /too much/);
    shows(both, { now: 65 }, [65, 65], /Both of them say no/);
    expect(met(both)).toEqual([[40, 65], [40, 70], [45, 60], [45, 65], [45, 70], [50, 50]]);
    expect(0.8 * 100 + 0.2 * 50).toBe(90); expect(0.2 * 100 + 0.8 * 50).toBe(60); // the two opinions in the opening text
  });
  it('is right about who says yes at every offer, in whole dollars', () => {
    everywhere(both, 9 * 15, ({ now, later }) => {
      const costs = now + later / 5, gets = now + (later * 4) / 5, yes = costs <= 60, sold = gets >= 90;
      expect([costs, gets].every(Number.isInteger)).toBe(true);
      expect(both.goal!.done({ now, later })).toBe(yes && sold);
      return { out: [costs, gets], say: yes && sold ? /yes, and so does the owner/ : yes ? /The owner wants more/ : sold ? /The buyer says it is too much/ : /Both of them say no/ };
    });
  });
  it('moves the value or the number of shares, and never both', () => {
    // with the number fixed: worth. With the value fixed: worth, shares
    shows(risk, {}, [28, 28, 0.7], /On the day of signing/);
    shows(risk, { price: 30 }, [21, 28, 28 / 30], /down 25%/);
    shows(risk, { price: 60 }, [42, 28, 28 / 60], /up 50%/);
    shows(risk, { price: 20 }, [14, 28, 1.4], /down 50%/);
    expect(met(risk)).toEqual([[30]]);
    everywhere(risk, 21, ({ price }) => ({
      out: [0.7 * price, 28, 28 / price],
      say: price === 40 ? /On the day of signing/ : new RegExp(price < 40 ? `down ${Math.round((1 - price / 40) * 100)}%.*lose that.*more shares` : `up ${Math.round((price / 40 - 1) * 100)}%.*gain that.*fewer shares`),
    }));
  });
  it('works the fresh questions out again', () => {
    for (const t of drawn(structure, 'number')) {
      const [offer, stock, then] = amounts(t.prompt);
      expect(offer).toBeLessThan(stock); // "less than one"
      expect(t.fields[0].answer).toBeCloseTo(offer / stock, 6); expect(t.fields[1].answer).toBeCloseTo((offer / stock) * then, 6);
      expect(t.solution.steps!.at(-1)!.say).toMatch(new RegExp(`${then > stock ? 'up' : 'down'} by ${Math.round(Math.abs(then / stock - 1) * 100)}%`));
    }
    for (const t of drawn(structure, 'recall')) { const [wants, pays] = amounts(t.prompt); expect(wants).toBeGreaterThan(pays); expect(amounts(t.solution.answer)).toEqual([pays, wants - pays, wants - pays]); expect(amounts(t.points[0].text)).toEqual([pays]); }
  });
});

describe('listed company: camping stoves, and a pill', () => {
  const [odds, poison] = plays(listed);
  it('reads a chance of 70% off a price of $44', () => {
    // with the deal, without it, today
    shows(odds, {}, [50, 30, 30], /Nobody believes/);
    shows(odds, { chance: 0.7 }, [50, 30, 44], /adds \$20 .* 70%, \$14 /);
    shows(odds, { chance: 0.5, back: 20 }, [50, 20, 35]);
    expect(met(odds)).toEqual([[0.7, 30]]);
    everywhere(odds, 21 * 11, ({ chance, back }) => ({
      out: [50, back, chance * 50 + (1 - chance) * back],
      say: chance === 0 ? /Nobody believes/ : chance === 1 ? /Everybody is sure/ : new RegExp(`chance of ${Math.round(chance * 100)}%`),
      money: chance === 0 || chance === 1 ? [] : [50 - back, chance * (50 - back)],
    }), 0.005);
  });
  it('costs the buyer $138m at 15% and nothing at 14%', () => {
    // shares in all, the buyer’s part, one share, what it lost
    shows(poison, {}, [100, 0.05, 40, 0], /nothing happens/);
    shows(poison, { stake: 0.15 }, [185, 15 / 185, 5700 / 185, 15 * (40 - 5700 / 185)], /85 million shares/); // $4,000m and $1,700m of new money
    shows(poison, { stake: 0.2 }, [180, 1 / 9, 5600 / 180, 20 * (40 - 5600 / 180)], /11\.1%/);
    expect(poison.work({ stake: 0.15 }).out[3].value).toBeCloseTo(137.84, 2);
    expect(met(poison)).toEqual([[0.15]]);
  });
  it('takes from the buyer exactly what the others gain, at every stake', () => {
    everywhere(poison, 31, ({ stake }) => {
      const off = stake < 0.15 - 1e-9, bought = off ? 0 : 100 - 100 * stake, all = 100 + bought, each = (4000 + 20 * bought) / all, lost = 100 * stake * (40 - each);
      expect((100 - 100 * stake) * 40 + 20 * bought + lost).toBeCloseTo((100 - 100 * stake + bought) * each, 6); // what the others had, paid and won is what they hold
      return { out: [all, (100 * stake) / all, each, lost], say: off ? /nothing happens/ : new RegExp(`buy ${Math.round(bought)} million shares.*owns ${((100 * stake) / all * 100).toFixed(1).replace('.0', '')}% .*worth less`), money: off ? [] : [20] };
    });
    const asked = pill({ shares: 100, price: 50, stake: 0.2, line: 0.2 }); // the interview question ma.public-04
    expect([asked.each, asked.stake, asked.lost].map((x) => +x.toFixed(3))).toEqual([38.889, 0.111, 222.222]);
  });
  it('works the fresh question out again', () => {
    for (const t of drawn(listed, 'number')) {
      const [before, offer, now, back] = amounts(t.prompt);
      expect(back).toBe(before); expect(now).toBeGreaterThan(before); expect(now).toBeLessThan(offer);
      expect(t.fields[0].answer).toBeCloseTo(offer / before - 1, 6); expect(t.fields[1].answer).toBeCloseTo((now - before) / (offer - before), 6);
    }
  });
});
