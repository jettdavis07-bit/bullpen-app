/** What the buyout lessons say, worked out by hand and compared with what their dials show and what their questions want. */
import { describe, expect, it } from 'vitest';
import type { Draft } from '~/core/exercise';
import type { Lesson, Play } from '~/core/lesson';
import { Rng } from '~/core/rng';
import { parts } from '~/content/lessons/lbo/_kit';
import { lesson as basics } from '~/content/lessons/lbo/basics';
import { lesson as debt } from '~/content/lessons/lbo/debt';
import { lesson as exit } from '~/content/lessons/lbo/exit';
import { lesson as paper } from '~/content/lessons/lbo/paper';
import { lesson as returns } from '~/content/lessons/lbo/returns';
import { lesson as su } from '~/content/lessons/lbo/su';
import { lesson as value } from '~/content/lessons/lbo/value';
import { runLbo, valueBridge } from '~/finance/lbo';

type Dials = Record<string, number>;
const ALL = { basics, returns, su, paper, debt, value, exit };
const plays = (l: Lesson): Play[] => l.steps.flatMap((s) => (s.type === 'play' ? [s.play] : []));
const start = (p: Play): Dials => Object.fromEntries(p.dials.map((d) => [d.id, d.value]));
const words = (p: Play, turned: Dials): string => { const { say } = p.work({ ...start(p), ...turned }); if (!say) throw new Error('It says nothing.'); return say; };
const values = (p: Play, turned: Dials): number[] => p.work({ ...start(p), ...turned }).out.map((o) => o.value);
/** Turns some dials, leaves the others where they start, and checks every result against numbers worked out by hand. */
function shows(p: Play, turned: Dials, byHand: number[], say?: RegExp, digits = 6) {
  const r = p.work({ ...start(p), ...turned });
  expect(r.out).toHaveLength(byHand.length);
  r.out.forEach((o, i) => expect(o.value, `${o.label} at ${JSON.stringify(turned)}`).toBeCloseTo(byHand[i], digits));
  if (say) expect(r.say).toMatch(say);
}
const stops = (d: Play['dials'][number]): number[] => Array.from({ length: Math.round((d.max - d.min) / d.step) + 1 }, (_, i) => +(d.min + i * d.step).toFixed(6));
/** Every place the dials can be in. */
const grid = (p: Play): Dials[] => p.dials.reduce<Dials[]>((all, d) => all.flatMap((v) => stops(d).map((s) => ({ ...v, [d.id]: s }))), [{}]);
const met = (p: Play): Dials[] => grid(p).filter((v) => p.goal!.done(v));

/** Every question of one kind in a lesson, in the order they come, drawn many times. */
const SEEDS = 60;
const drawn = <K extends Draft['kind']>(l: Lesson, kind: K, nth = 0): Extract<Draft, { kind: K }>[] => Array.from({ length: SEEDS }, (_, i) => {
  const all = l.steps.flatMap((s) => (s.type === 'try' ? [typeof s.task === 'function' ? s.task(new Rng(i + 1)) : s.task] : [])).filter((t): t is Extract<Draft, { kind: K }> => t.kind === kind);
  if (!all[nth]) throw new Error('That question is gone.');
  return all[nth];
});
type Numbers = Extract<Draft, { kind: 'number' }>;
/** The numbers in the list of facts, in order, and the ones in the sentence. */
const given = (t: Numbers): number[] => { const box = t.show?.find((b) => b.type === 'facts'); if (box?.type !== 'facts') throw new Error('The facts are gone.'); return box.items.map((i) => Number(i.value)); };
const dollars = (s: string): number[] => [...s.matchAll(/\$([\d.,]+)m/g)].map((m) => Number(m[1].replace(',', '')));
const answers = (t: Numbers, byHand: number[], digits = 6) => { expect(t.fields).toHaveLength(byHand.length); t.fields.forEach((f, i) => expect(f.answer, `${f.label}: ${t.prompt}`).toBeCloseTo(byHand[i], digits)); };

const TAX = 0.25;
/** One loan that takes all the spare cash, a year at a time. Written again here, with no help from the engine. */
function years(o: { ebitda: number[]; loan: number; rate: number; wear: number; spend: number }): { owed: number; cash: number }[] {
  let owed = o.loan, cash = 0;
  return o.ebitda.map((e) => {
    const interest = owed * o.rate, left = e - interest - Math.max(0, e - o.wear - interest) * TAX - o.spend, pay = Math.min(owed, left);
    owed -= pay; cash += left - pay;
    return { owed, cash };
  });
}
const flat = (e: number) => [e, e, e, e, e];
const yearly = (multiple: number, n = 5) => multiple ** (1 / n) - 1;

describe('basics: an elevator company that never changes', () => {
  const [loan, customer] = plays(basics);
  it('pays the loan down with its own cash', () => {
    // each year 27 less 6% of what is owed goes to the loan: 140, 121.4, 101.684, 80.785, 58.632, 35.150
    shows(loan, { loan: 140 }, [100, 35.150070944, 204.849929056, 2.04849929056], /pays off \$105m of the loan/);
    shows(loan, { loan: 200 }, [40, 115.4436056, 124.5563944, 3.11390986], /pays off \$85m/, 5);
    shows(loan, { loan: 0 }, [240, 0, 375, 1.5625], /piles up \$135m/); // 27 a year
    shows(loan, { loan: 20 }, [220, 0, 353.8, 353.8 / 220], /whole loan and has \$114m/); // 27 - 1.2 - 20 = 5.8, then four times 27
  });
  it('agrees with a sum of its own at every loan and in every bad year', () => {
    for (const v of grid(customer)) {
      const end = years({ ebitda: flat(v.later), loan: v.loan, rate: 0.08, wear: 4, spend: 4 })[4], back = Math.max(0, 6 * v.later - end.owed + end.cash), put = 240 - v.loan;
      shows(customer, v, [6 * v.later, end.owed, back, back / put]);
      const say = words(customer, v), [first, second] = dollars(say);
      if (/is gone/.test(say)) expect(back).toBeLessThan(0.5);
      else if (/nothing for five years/.test(say)) expect(Math.abs(back - put)).toBeLessThan(1);
      else { expect([first, second]).toEqual([Math.round(put), Math.round(back)]); expect(/lost money/.test(say)).toBe(back < put); }
    }
    for (const v of grid(loan)) {
      const end = years({ ebitda: flat(40), loan: v.loan, rate: 0.08, wear: 4, spend: 4 })[4], back = 240 - end.owed + end.cash;
      shows(loan, v, [240 - v.loan, end.owed, back, back / (240 - v.loan)], !v.loan ? /pays for all of it/ : end.owed ? /What it no longer owes/ : /pays off the whole loan/);
      expect(dollars(words(loan, v))).toEqual([Math.round(end.owed ? v.loan - end.owed : end.cash)]);
    }
  });
  it('doubles the money from a loan of $140m, and the same loan is the most that survives the bad case', () => {
    expect(met(loan).map((v) => v.loan)).toEqual([140, 160, 180, 200]);
    expect(met(customer)).toEqual([{ later: 30, loan: 140 }]);
    expect(values(customer, { later: 30, loan: 140 })[3]).toBeCloseTo(1.0257173, 6); // 180 - 77.428
    expect(values(customer, { later: 30, loan: 160 })[3]).toBeLessThan(1);
    expect(values(customer, { later: 30, loan: 200 })[3]).toBeCloseTo(0.56, 1); // "loses almost half"
  });
  it('asks for a sale less what is still owed', () => {
    for (const t of drawn(basics, 'number')) { const [before, after, multiple, borrowed, paid] = given(t), back = after * multiple - (borrowed - paid); answers(t, [back, back / (before * multiple - borrowed)]); }
  });
});

describe('returns: a multiple of money as a yearly rate, and back to a price', () => {
  const [grow, bid] = plays(returns);
  it('compounds', () => {
    shows(grow, {}, [36, 102.8196, 445.5516, 3.71293]); // 120 * 1.3^4 = 342.732
    shows(grow, { rate: 0.2 }, [24, 49.7664, 298.5984, 2.48832], /comes to about \$300m/); // 120 * 1.2^4 = 248.832
    shows(grow, { rate: 0.1, years: 1 }, [12, 12, 132, 1.1], /only one year/);
    expect(met(grow)).toEqual([{ rate: 0.2, years: 5 }]);
  });
  it('says the first gain, the last one and the total at every rate and every length', () => {
    for (const v of grid(grow)) {
      const end = 120 * (1 + v.rate) ** v.years, first = 120 * v.rate, last = end - end / (1 + v.rate), say = words(grow, v), all = dollars(say);
      shows(grow, v, [first, last, end, end / 120]);
      if (v.years === 1) { expect(say).toMatch(/only one year/); continue; }
      expect(Math.abs(all[0] - first)).toBeLessThan(0.501); expect(Math.abs(all[1] - last)).toBeLessThan(0.501); expect(say).toContain(`in year ${v.years},`);
      expect(/about \$300m/.test(say), JSON.stringify(v)).toBe(Math.abs(end - 300) <= 3);
    }
  });
  it('never says two gains are the same when one is larger', () => {
    for (const v of grid(grow).filter((g) => g.years > 1)) { const [first, last] = dollars(words(grow, v)); expect(last, JSON.stringify(v)).toBeGreaterThan(first); }
  });
  it('knows its pairs to about a point, and so do the shortcuts', () => {
    for (const [m, r] of [[1.5, 0.08], [2, 0.15], [2.5, 0.2], [3, 0.25], [4, 0.32]]) expect(Math.abs(yearly(m) - r)).toBeLessThan(0.006);
    expect(drawn(returns, 'rapid')[0].items.map((i) => Math.round(100 * i.answer))).toEqual([15, 25, 20, 19, 32, 17]);
    for (const [top, m, n] of [[72, 2, 3], [72, 2, 4], [114, 3, 7]]) { const gap = 100 * yearly(m, n) - top / n; expect(gap).toBeGreaterThan(0); expect(gap).toBeLessThan(2.1); }
  });
  it('turns the return somebody wants into a price', () => {
    shows(bid, {}, [450, 3.0517578125, 147.456, 367.456], /offers \$53m more/); // 450 / 1.25^5
    shows(bid, { want: 0.2 }, [450, 2.48832, 180.8449074, 400.8449074], /offers \$19m more/, 5);
    shows(bid, { want: 0.17 }, [450, 1.17 ** 5, 450 / 1.17 ** 5, 220 + 450 / 1.17 ** 5], /beats the other fund by \$5m/);
    expect(met(bid)).toEqual([{ want: 0.17 }]);
    for (const v of grid(bid)) { const pay = 220 + 450 / (1 + v.want) ** 5; expect(/beats/.test(words(bid, v)), JSON.stringify(v)).toBe(pay > 420); expect(dollars(words(bid, v))).toEqual([Math.round(pay), Math.round(Math.abs(pay - 420))]); }
    expect(values(bid, { want: 0.18 })[3]).toBeLessThan(420); // so 17% is the highest that works
  });
  it('asks for a check and a price that come out within two percent of the exact ones', () => {
    for (const t of drawn(returns, 'number')) {
      const [sale, owed, borrowed] = given(t), want = Number(/(\d+)% a year/.exec(t.prompt)![1]) / 100, put = (sale - owed) / (1 + want) ** 5;
      expect(Math.abs(t.fields[0].answer / put - 1)).toBeLessThan(0.025); expect(t.fields[1].answer).toBeCloseTo(t.fields[0].answer + borrowed, 6);
    }
  });
});

describe('sources and uses: a check that is always what is missing', () => {
  const [short, founder] = plays(su);
  it('adds up the uses, and the fund pays the rest', () => {
    shows(short, {}, [510, 300, 210, 1], /nobody else pays/); // 480 + 12 + 6 + 12
    shows(short, { turns: 4.5 }, [509.4, 270, 239.4, 1], /\$30m less/); // the fee on the loan falls by 0.6
    shows(short, { stay: 40, note: 10 }, [510, 300, 160, 0.8], /own 20%.*back \$10m/);
    shows(short, { stay: 30 }, [510, 300, 180, 180 / 210], /put in \$30m.*14%/);
  });
  it('has two totals that match at every setting', () => {
    for (const v of grid(short)) {
      const { table, out } = short.work(v), rows = table!.rows, uses = 480 + 12 + 1.2 * v.turns + 12, check = uses - 60 * v.turns - v.stay - v.note;
      expect(out[0].value).toBeCloseTo(uses, 6); expect(out[2].value).toBeCloseTo(check, 6); expect(out[3].value).toBeCloseTo(check / (check + v.stay), 6);
      expect(rows[4][1]).toBeCloseTo(uses, 6); expect(rows[rows.length - 1][1]).toBeCloseTo(uses, 6);
      expect(rows.slice(5, -1).reduce((a, r) => a + Number(r[1]), 0)).toBeCloseTo(uses, 6);
      const say = words(short, v);
      expect(out[1].value).toBeCloseTo(60 * v.turns, 6); expect(dollars(say), say).toEqual(v.note ? [v.note] : v.stay ? [v.stay] : v.turns < 5 ? [300 - 60 * v.turns] : []);
      if (v.stay) expect(say).toContain(` ${Math.round((100 * v.stay) / (check + v.stay))}% of the company`);
    }
  });
  it('needs $50m from the managers and the seller, or all they have when half a turn of the loan is gone', () => {
    expect(met(short)).toEqual(grid(short).filter((v) => (v.turns === 5 && v.stay + v.note >= 50) || (v.turns === 4.5 && v.stay + v.note === 80)));
    expect(met(short)).toHaveLength(11);
  });
  it('gives the founder a fifth for $42m of the $96m', () => {
    shows(founder, {}, [96, 210, 0], /all \$96m home/);
    shows(founder, { stay: 42 }, [54, 210, 0.2], /\$42m of the \$210m of equity is 20%/);
    for (const v of grid(founder)) { shows(founder, v, [96 - v.stay, 210, v.stay / 210]); if (v.stay) expect(words(founder, v)).toBe(`$${v.stay}m of the $210m of equity is ${Math.round((100 * v.stay) / 210)}%.`); }
    expect(met(founder)).toEqual([{ stay: 42 }]);
  });
  it('asks for the check, the check with one turn less, and what a seller takes home', () => {
    for (const t of drawn(su, 'number')) { const [ebitda, multiple, turns, fees, till] = given(t), check = ebitda * multiple + fees + till - ebitda * turns; answers(t, [check, check + ebitda]); }
    for (const t of drawn(su, 'number', 1)) { const [price, owed, cash] = dollars(t.prompt); answers(t, [price - owed + cash]); }
  });
});

/** The sums of a paper LBO, a line at a time: interest never changes, and everything left goes to the loan. */
function onPaper(o: { ebitda: number; more: number; price: number; turns: number; rate: number; wear: number; spend: number; exit: number }) {
  const loan = o.ebitda * o.turns, interest = loan * o.rate, check = o.ebitda * o.price - loan;
  let paid = 0;
  for (let n = 1; n <= 5; n++) { const e = o.ebitda + n * o.more; paid += e - interest - (e - o.wear - interest) * TAX - o.spend; }
  const back = (o.ebitda + 5 * o.more) * o.exit - (loan - paid);
  return { check, owed: loan - paid, back, moic: back / check, irr: yearly(back / check) };
}

describe('paper: a whole buyout with a pencil', () => {
  const [sheet] = plays(paper), TOLD = { ebitda: 40, more: 4, price: 10, turns: 5, rate: 0.08, wear: 8, spend: 10, exit: 10 };
  it('asks for each line in turn', () => {
    answers(drawn(paper, 'number')[0], [400, 200]);
    answers(drawn(paper, 'number', 1)[0], [5, 13]); // (44 - 8 - 16) / 4, and 44 - 16 - 5 - 10
    answers(drawn(paper, 'number', 2)[0], [495, 2.475, 0.1987], 4); // 600 less 105, where 105 is 200 less 13, 16, 19, 22 and 25
  });
  it('changes one number at a time', () => {
    shows(sheet, {}, [200, 105, 495, 2.475, yearly(2.475)], /This is your sheet/);
    shows(sheet, { price: 9 }, [160, 105, 495, 3.09375, yearly(3.09375)], /25\.3% a year, and only one number/);
    shows(sheet, { more: 6 }, [200, 82.5, 617.5, 3.0875, yearly(3.0875)], /25\.3% a year, and only one number/); // 14.5, 19, 23.5, 28 and 32.5 of cash
    shows(sheet, { rate: 0.04 }, [200, 75, 525, 2.625, yearly(2.625)], /21\.3% a year\.$/);
    for (const v of grid(sheet)) { // the engine rounds each line of the sheet to a tenth, as a person would
      const s = onPaper({ ...TOLD, price: v.price, more: v.more, rate: v.rate }), [check, owed, back, moic, irr] = values(sheet, v);
      expect(check).toBeCloseTo(s.check, 6); expect(Math.abs(owed - s.owed)).toBeLessThan(0.26); expect(back - s.back).toBeCloseTo(s.owed - owed, 6); expect(moic).toBeCloseTo(back / check, 6); expect(irr).toBeCloseTo(yearly(back / check), 6);
      const n = [v.price !== 10, v.more !== 4, v.rate !== 0.08].filter(Boolean).length, seen = +(100 * irr).toFixed(1), there = seen >= 25, say = words(sheet, v); // what the screen says is what counts
      expect(sheet.goal!.done(v), JSON.stringify(v)).toBe(n === 1 && there);
      if (n > 1 && there) expect(say).toContain(`you changed ${n === 2 ? 'two' : 'three'} things`);
      else if (n) expect(say).toBe(`The fund makes ${seen}% a year${there ? ', and only one number is different' : ''}.`);
      else expect(say).toMatch(/This is your sheet/);
    }
  });
  it('reaches 25% with the price or with growth, and never with the rate', () => {
    expect(met(sheet).filter((v) => v.price !== 10).map((v) => v.price)).toEqual([8, 8.5, 9]);
    expect(met(sheet).filter((v) => v.more !== 4).map((v) => v.more)).toEqual([6, 7, 8]);
    expect(met(sheet).filter((v) => v.rate !== 0.08)).toEqual([]);
    expect(met(sheet)).toHaveLength(6);
  });
  it('says what a full model says', () => {
    // 44, 48, 52, 56 and 60 of EBITDA, with the interest falling: 94.863 owed after five years
    const { owed } = years({ ebitda: [44, 48, 52, 56, 60], loan: 200, rate: 0.08, wear: 8, spend: 10 })[4], said = JSON.stringify(paper.steps.find((s) => s.type === 'scene'));
    expect(owed).toBeCloseTo(94.86314352, 6);
    expect(said).toContain(`${(100 * yearly((600 - owed) / 200)).toFixed(1)}% where the sheet says 19.9%`); expect(yearly((600 - owed) / 200)).toBeCloseTo(0.2036, 4);
    expect(Math.round(1000 * yearly((600 - owed) / 212))).toBe(190); expect(said).toContain('becomes 19%');
  });
  it('gives sheets that work out, every one of them', () => {
    const seen = new Set<string>();
    for (const t of drawn(paper, 'number', 3)) {
      const [ebitda, more, price, turns, rate, wear, spend, tax, sold] = given(t), s = onPaper({ ebitda, more, price, turns, rate, wear, spend, exit: sold });
      expect(tax).toBe(TAX); seen.add([ebitda, more, price, turns].join()); answers(t, [s.check, s.owed, s.back, s.irr]);
      const e = ebitda + more, interest = ebitda * turns * rate, due = (e - wear - interest) * TAX; // the first year, which the hints give away
      expect(t.hints!.map((h) => dollars(h))).toEqual([[e, interest, due], [e - interest - due - spend, more * (1 - TAX)]]);
      expect(Math.min(...[2, 2.5, 3].map((m) => Math.abs(s.irr - yearly(m))))).toBeLessThan(0.0125); // the pair people know is close enough to be marked right
    }
    expect(seen.size).toBeGreaterThanOrEqual(10);
  });
});

describe('debt: a line of lenders, and a promise that breaks first', () => {
  const [line, bad] = plays(debt);
  it('pays the line in order at every price', () => {
    shows(line, {}, [150, 40, 0, 0], /notes get \$40m of their \$70m/);
    shows(line, { price: 240 }, [150, 70, 20, 0], /mezzanine lenders get \$20m of their \$40m/);
    shows(line, { price: 440 }, [150, 70, 40, 180], /left, \$180m\.$/);
    shows(line, { price: 300 }, [150, 70, 40, 40], /left, \$40m, on the \$140m/);
    for (const v of grid(line)) { const take = (before: number, owed: number) => Math.min(owed, Math.max(0, v.price - before)); shows(line, v, [take(0, 150), take(150, 70), take(220, 40), Math.max(0, v.price - 260)]); }
    expect(met(line)).toEqual([{ price: 220 }]);
  });
  it('says who is short, and by how much, at every price', () => {
    for (const { price } of grid(line)) {
      const say = words(line, { price }), all = dollars(say);
      if (price === 0) expect(say).toMatch(/nobody gets anything/);
      else if (price < 150) expect(all).toEqual([150 - price]);
      else if (price === 150 || price === 220 || price === 260) { expect(all).toEqual([]); expect(say).toMatch(/nothing is left|nothing left|nobody behind/); }
      else if (price < 220) expect(all).toEqual([price - 150, 70]);
      else if (price < 260) expect(all).toEqual([price - 220, 40]);
      else expect(all).toEqual(price < 400 ? [price - 260, 140] : [price - 260]);
    }
  });
  it('breaks the promise while every bill is still paid', () => {
    shows(bad, {}, [24, 13.5, 5.2, 6], /\$13\.5m to spare, and the debt is within/); // 12 + 7 + 5 of interest, 4.5 of tax, 8 spent
    shows(bad, { ebitda: 42 }, [24, 7.5, 260 / 42, 6], /\$7\.5m to spare\. But the debt is 6\.2x/);
    shows(bad, { ebitda: 32 }, [24, 0, 8.125, 6], /nothing to spare/);
    shows(bad, { ebitda: 28 }, [24, -4, 260 / 28, 6], /\$4m short/);
    for (const v of grid(bad)) { const left = v.ebitda - 24 - Math.max(0, v.ebitda - 32) * TAX - 8, say = words(bad, v); shows(bad, v, [24, left, 260 / v.ebitda, 6]); expect(/within/.test(say)).toBe(v.ebitda * 6 >= 260); expect(/short/.test(say)).toBe(left < 0); expect(dollars(say)).toEqual(left ? [Math.abs(left)] : []); if (/But the debt/.test(say)) expect(say).toContain(`is ${(260 / v.ebitda).toFixed(1)}x EBITDA`); }
    expect(met(bad).map((v) => v.ebitda)).toEqual([32, 34, 36, 38, 40, 42]);
  });
  it('asks who gets what, and how to keep a promise', () => {
    const whole = new Set<boolean>();
    for (const t of drawn(debt, 'number')) { const [loan, notes] = given(t), [price] = dollars(t.prompt), left = price - loan; whole.add(left >= notes); answers(t, [Math.min(notes, left), Math.max(0, left - notes)]); }
    expect(whole.size).toBe(2); // sometimes the notes are whole, and sometimes they are not
    for (const t of drawn(debt, 'number', 1)) { const [owes, ebitda] = dollars(t.prompt), limit = Number(/allows (\d+) times/.exec(t.prompt)![1]); answers(t, [owes / limit, owes - limit * ebitda]); expect(owes).toBeGreaterThan(limit * ebitda); }
  });
});

describe('value: a gain in three pieces', () => {
  const [again] = plays(value);
  it('splits the garden centers', () => {
    shows(again, {}, [35, 100, 165, 450, 3], /worth \$165m\. Without it the fund would get back \$285m/);
    shows(again, { multiple: 7 }, [35, 100, 0, 285, 1.9], /the multiple adds nothing/);
    shows(again, { multiple: 5, ebitda: 40, debt: 200 }, [-70, 0, -80, 0, 0], /costs \$80m/);
  });
  it('has pieces that add up to the gain wherever the dials are', () => {
    for (const v of grid(again)) { const [growth, paid, multiple, back, moic] = values(again, v); expect(back).toBeCloseTo(v.ebitda * v.multiple - v.debt, 6); expect(growth + paid + multiple).toBeCloseTo(back - 150, 6); expect(back).toBeGreaterThanOrEqual(0); expect(moic).toBeCloseTo(back / 150, 6); expect(growth).toBeCloseTo((v.ebitda - 50) * 7, 6); expect(paid).toBeCloseTo(200 - v.debt, 6); }
    for (const v of grid(again)) { const o = again.work(v).out[4]; expect(again.goal!.done(v), `${o.value} on the screen, ${JSON.stringify(v)}`).toBe(v.multiple === 7 && +o.value.toFixed(o.decimals) >= 3); } // what reads as tripled counts as tripled
    for (const v of grid(again)) { const worth = (v.multiple - 7) * v.ebitda, say = words(again, v); expect(say).toMatch(worth > 0 ? /higher multiple is worth/ : worth < 0 ? /lower multiple costs/ : /multiple adds nothing/); expect(dollars(say), say).toEqual(worth > 0 ? [worth, 7 * v.ebitda - v.debt] : worth < 0 ? [-worth] : []); }
  });
  it('needs EBITDA to grow by 30% to triple the money without the market', () => {
    expect(met(again).length).toBeGreaterThan(0);
    expect(met(again).every((v) => v.multiple === 7 && v.ebitda * 7 - v.debt >= 450)).toBe(true);
    expect(Math.min(...met(again).map((v) => v.ebitda))).toBe(65);
  });
  it('splits a gain the way the engine splits a whole buyout', () => {
    const run = runLbo({ revenue: 250, ebitda: 50, price: 7, debt: [{ id: 'loan', name: 'Loan', kind: 'termB', amount: 200, rate: 0.08, sweep: true }], plan: { growth: 0.05, capex: 0.03, depreciation: 0.03 }, exit: { year: 5, multiple: 9 } });
    const bridge = valueBridge(run), at = (id: string) => bridge.parts.find((p) => p.id === id)!.value, mine = parts({ ebitda: [50, run.years[4].ebitda], multiple: [7, 9], debt: [200, run.exit.debt] });
    expect(mine.growth).toBeCloseTo(at('revenue') + at('margin'), 6); expect(mine.multiple).toBeCloseTo(at('multiple'), 6); expect(mine.debt).toBeCloseTo(at('cash'), 6); expect(mine.gain).toBeCloseTo(bridge.gain, 6);
  });
  it('asks for three pieces, and sometimes the multiple takes away', () => {
    const signs = new Set<number>();
    for (const t of drawn(value, 'number')) {
      const box = t.show![0]; if (box.type !== 'table') throw new Error('The table is gone.');
      const [[e0, e1], [m0, m1], [d0, d1]] = box.rows.map((r) => r.slice(1).map((c) => Number(String(c).replace(/[^\d.]/g, '')))), [put, back, gain] = dollars(t.prompt);
      expect([put, back, gain]).toEqual([e0 * m0 - d0, e1 * m1 - d1, back - put]); signs.add(Math.sign(m1 - m0));
      answers(t, [(e1 - e0) * m0, d0 - d1, (m1 - m0) * e1]); expect(t.fields.reduce((a, f) => a + f.answer, 0)).toBeCloseTo(gain, 6);
    }
    expect([...signs].sort()).toEqual([-1, 1]);
  });
});

describe('exit: money sooner, and what one more year earns', () => {
  const [early, wait] = plays(exit), ebitda = [53, 56, 59, 62, 65, 68, 71], owed = years({ ebitda, loan: 200, rate: 0.08, wear: 8, spend: 8 });
  const stake = (year: number) => 8 * ebitda[year - 1] - owed[year - 1].owed + owed[year - 1].cash;
  it('pays off the first loan as the hand says', () => {
    // each year the loan grows by 6% and falls by three quarters of EBITDA less 8: 178.25, 152.945, 123.8717, 90.804, 53.5022
    [178.25, 152.945, 123.8717, 90.804002, 53.50224212].forEach((d, i) => expect(owed[i].owed).toBeCloseTo(d, 6));
    shows(early, {}, [123.8717 / 59, 466.49775788, 466.49775788, 2.3324887894, yearly(2.3324887894)], /waits until year 5 for its \$466\.5m/);
  });
  it('gets less in all with a dividend, and more a year', () => {
    // 10% on the new loan is 7.5% after tax. The first year's interest then costs 6% more in the second, because the old loan is paid off more slowly
    let before = yearly(2.3324887894);
    for (const { pay } of grid(early).filter((v) => v.pay > 0)) {
      const less = pay * 0.075 * (1 + 1.06), last = 466.49775788 - pay - less, [leverage, end, all, moic, irr] = values(early, { pay });
      expect(leverage).toBeCloseTo((123.8717 + pay) / 59, 6); expect(end).toBeCloseTo(last, 6); expect(all).toBeCloseTo(last + pay, 6); expect(moic).toBeCloseTo((last + pay) / 200, 6);
      expect(pay / (1 + irr) ** 3 + last / (1 + irr) ** 5).toBeCloseTo(200, 6); expect(irr).toBeGreaterThan(before); before = irr;
      const [now, short] = dollars(words(early, { pay })); expect(now).toBe(pay); expect(Math.abs(short - less)).toBeLessThan(0.1);
      expect(+(466.5 - Number(all.toFixed(1))).toFixed(1), `the two totals and the difference in print, at ${pay}`).toBeCloseTo(short, 6);
    }
    shows(early, { pay: 120 }, [(123.8717 + 120) / 59, 327.95775788, 447.95775788, 2.2397887894, 0.201699], /\$120m two years early.*\$18\.5m less/, 4);
    expect(met(early)).toEqual([{ pay: 120 }]);
    expect(values(early, { pay: 100 })[4]).toBeLessThan(0.2); expect(values(early, { pay: 120 })[4]).toBeGreaterThan(0.2);
  });
  it('earns less with every year of waiting, and more than 17% a year since the start in all of them', () => {
    let before = 1;
    for (const { year } of grid(wait)) {
      const next = stake(year + 1) / stake(year) - 1;
      shows(wait, { year }, [stake(year), stake(year) / 200, yearly(stake(year) / 200, year), next]);
      expect(dollars(words(wait, { year }))).toEqual([year, year + 1].map((y) => +stake(y).toFixed(1)));
      expect(next).toBeLessThan(before); before = next; expect(yearly(stake(year) / 200, year)).toBeGreaterThan(0.17); // so the wrong line never leads to the right year
      expect(next < 0.17).toBe(year >= 3);
    }
    expect(met(wait)).toEqual([{ year: 3 }]);
    shows(wait, { year: 3 }, [348.1283, 1.7406415, 0.20289, 0.16393], /\$348\.1m into \$405\.2m/, 4);
  });
  it('asks for a dividend that makes nobody richer, and for what waiting earns', () => {
    for (const t of drawn(exit, 'number')) { const [e, owes, most, worth] = given(t); answers(t, [most * e - owes, (worth - most) * e]); expect(t.fields[0].answer + t.fields[1].answer).toBeCloseTo(worth * e - owes, 6); }
    for (const t of drawn(exit, 'number', 1)) { const [, now, later] = dollars(t.prompt); answers(t, [Math.sqrt(later / now) - 1]); }
  });
});

describe('all seven', () => {
  it('say a whole sentence with clean numbers wherever the dials are', () => {
    let places = 0;
    for (const [name, l] of Object.entries(ALL)) for (const p of plays(l)) for (const v of grid(p)) {
      places++; const say = words(p, v);
      expect(say, `${name} at ${JSON.stringify(v)}`).toMatch(/^[A-Z$].*[.]$/); expect(say, `${name} at ${JSON.stringify(v)}`).not.toMatch(/NaN|undefined|Infinity|\d\.\d{2,}|[-\u2212]\$|\$[-\u2212]/);
    }
    expect(places).toBe(2012); // so that none of them is left out by accident
  });
  it('name one mistake for one wrong number', () => {
    for (const [name, l] of Object.entries(ALL)) for (let seed = 1; seed <= SEEDS; seed++) for (const s of l.steps) {
      const t = s.type !== 'try' ? null : typeof s.task === 'function' ? s.task(new Rng(seed)) : s.task;
      if (t?.kind !== 'number') continue;
      for (const f of t.fields) { const all = [f.answer, ...(f.traps ?? []).map((w) => w.value)].map((n) => n.toFixed(4)); expect(new Set(all).size, `${name}, seed ${seed}, ${f.label}: ${all.join(', ')}`).toBe(all.length); }
    }
  });
});
