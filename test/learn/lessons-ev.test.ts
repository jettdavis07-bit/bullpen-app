/** What the enterprise value lessons say, worked out by hand and compared with what their dials show, and every sentence next to a dial held against the numbers at every setting. */
import { describe, expect, it } from 'vitest';
import type { Draft } from '~/core/exercise';
import type { Lesson, Play } from '~/core/lesson';
import { text } from '~/core/rich';
import { Rng } from '~/core/rng';
import { lesson as bridge } from '~/content/lessons/ev/bridge';
import { lesson as diluted } from '~/content/lessons/ev/diluted';
import { lesson as moves } from '~/content/lessons/ev/moves';
import { lesson as other } from '~/content/lessons/ev/other';
import { lesson as pairs } from '~/content/lessons/ev/pairs';

type Dials = Record<string, number>;
type Shown = { say: string; out: number[] };
const DRAWS = Number(process.env.DRAWS ?? 60);
const plays = (l: Lesson): Play[] => l.steps.flatMap((s) => (s.type === 'play' ? [s.play] : []));
const start = (p: Play): Dials => Object.fromEntries(p.dials.map((d) => [d.id, d.value]));
/** Turns some dials, leaves the others where they start, and checks every result against numbers worked out by hand. */
function shows(p: Play, turned: Dials, byHand: number[], say?: RegExp) {
  const r = p.work({ ...start(p), ...turned });
  expect(r.out).toHaveLength(byHand.length);
  r.out.forEach((o, i) => expect(o.value, `${o.label} at ${JSON.stringify(turned)}`).toBeCloseTo(byHand[i], 6));
  if (say) expect(text(r.say!)).toMatch(say);
}
/** Every setting of every dial, the long way round. */
function settings(p: Play): Dials[] {
  return p.dials.reduce<Dials[]>((all, d) => all.flatMap((v) => Array.from({ length: Math.round((d.max - d.min) / d.step) + 1 }, (_, i) => ({ ...v, [d.id]: +(d.min + i * d.step).toFixed(6) }))), [{}]);
}
/** The settings that meet the goal. */
const meets = (p: Play): Dials[] => settings(p).filter((v) => p.goal!.done(v));
/** Holds the sentence and the results against `check` at every setting. */
function everywhere(p: Play, check: (v: Dials, r: Shown) => void) {
  for (const v of settings(p)) { const r = p.work(v); check(v, { say: text(r.say!), out: r.out.map((o) => o.value) }); }
}
/** The amounts in a sentence, in order, whatever they are followed by. A minus sign in front counts. */
const amounts = (s: string): number[] => [...s.matchAll(/(-?)\$([\d,]+(?:\.\d+)?)/g)].map((m) => Number(m[2].replace(/,/g, '')) * (m[1] ? -1 : 1));

/** Every question of one kind in a lesson, drawn many times. `which` picks one when there are more. */
function drawn<K extends Draft['kind']>(l: Lesson, kind: K, which = 0): Extract<Draft, { kind: K }>[] {
  const all = Array.from({ length: DRAWS }, (_, i) => l.steps.flatMap((s) => (s.type === 'try' ? [typeof s.task === 'function' ? s.task(new Rng(i + 1)) : s.task] : [])).filter((t): t is Extract<Draft, { kind: K }> => t.kind === kind)[which]);
  expect(all.every(Boolean)).toBe(true); // a question that has gone missing must not pass unseen
  return all;
}
/** The values of a box of facts, in order. */
const given = (t: Draft): number[] => { const box = t.show?.[0]; if (box?.type !== 'facts') throw new Error('The facts are gone.'); return box.items.map((i) => Number(i.value)); };

describe('the bridge: two car wash chains and a listed one', () => {
  const [check, rival] = plays(bridge);
  it('pays lenders first and pays for the cash on top', () => {
    // price, lenders, cash, her check
    shows(check, {}, [80, -50, 5, 35]);
    shows(check, { debt: 20, cash: 20 }, [80, -20, 20, 80], /covers the debt exactly/);
    shows(check, { debt: 0, cash: 0 }, [80, 0, 0, 80], /Nobody else has a claim/);
    shows(check, { debt: 80, cash: 0 }, [80, -80, 0, 0], /nothing is left/);
    shows(check, { debt: 10, cash: 40 }, [80, -10, 40, 110], /more cash than debt/);
    expect(text(bridge.title)).toContain('$45m smaller'); // 80 less 35
  });
  it('reaches the first check only with as much cash as debt', () => {
    expect(meets(check)).toEqual([20, 25, 30, 35, 40].map((x) => ({ debt: x, cash: x })));
  });
  it('says what is so at every setting of her chain', () => {
    everywhere(check, ({ debt, cash }, { say, out }) => {
      const left = 80 - debt + cash;
      expect(out[3]).toBeCloseTo(left, 6);
      expect(/nothing is left/.test(say)).toBe(left === 0);
      expect(/more cash than debt/.test(say)).toBe(cash > debt);
      expect(/whole \$80m/.test(say)).toBe(cash === debt);
      if (left > 0 && cash < debt) expect(amounts(say)).toEqual([80, ...(debt === 80 ? [] : [debt]), ...(cash ? [cash] : []), left]);
    });
  });
  it('gets the listed chain and its rival to $800m', () => {
    // equity value, debt, cash, enterprise value
    shows(rival, {}, [600, 280, -80, 800]); // 24 * 25
    shows(rival, { price: 30 }, [750, 280, -80, 950], /\$150m more/);
    shows(rival, { price: 30, debt: 130 }, [750, 130, -80, 800]);
    shows(rival, { price: 10, debt: 0 }, [250, 0, -80, 170], /\$630m less/);
    expect(meets(rival)).toEqual([{ price: 30, debt: 130 }]);
    expect(text(rival.goal!.after!)).toMatch(/^It owes \$130m\. One share costs \$6 more/);
  });
  it('says what is so at every price and debt', () => {
    everywhere(rival, ({ price, debt }, { say, out }) => {
      const equity = 25 * price, ev = equity + debt - 80, gap = ev - 800;
      expect(out).toEqual([equity, debt, -80, ev]);
      expect(amounts(say)).toEqual(gap ? [price, equity, ev, Math.abs(gap)] : [price, equity, ev]);
      expect(/more than/.test(say)).toBe(gap > 0); expect(/less than/.test(say)).toBe(gap < 0);
    });
  });
  it('asks for a share price that comes out right from what it shows', () => {
    for (const t of drawn(bridge, 'number')) {
      const [debt, cash, shares] = given(t), [ev] = amounts(t.prompt), equity = ev - debt + cash;
      expect(t.fields[0].answer).toBeCloseTo(equity, 6); expect(t.fields[1].answer).toBeCloseTo(equity / shares, 6);
      expect(t.fields[1].answer * 2 % 1).toBe(0);
    }
  });
  it('has the walk to say out loud right', () => {
    for (const t of drawn(bridge, 'recall')) {
      const [price, debt, cash] = amounts(text(t.prompt)), shares = Number(/(\d+) million/.exec(t.prompt)![1]), ev = price * shares + debt - cash;
      expect(amounts(text(t.points[0].text))).toEqual([price * shares]);
      expect(amounts(text(t.points[2].text))).toEqual([cash, ev]);
      expect(amounts(text(t.solution.answer))).toEqual([ev, price, price * shares, debt, cash]);
    }
  });
});

describe('what moves each value: a ferry company raises $100m', () => {
  const [raise, buy] = plays(moves);
  it('starts where it was last night, with $100m more of debt and of cash', () => {
    // debt, cash, equity value, enterprise value. Last night: 600 + 150 - 100 = 650
    shows(raise, {}, [250, 200, 600, 650], /No shareholder put money in/);
    shows(raise, { stock: 100 }, [150, 200, 700, 650]);
    shows(raise, { ferries: 100 }, [250, 100, 600, 750]);
    shows(raise, { stock: 60, ferries: 60 }, [190, 140, 660, 710]);
    expect(meets(raise)).toEqual([{ stock: 60, ferries: 60 }]);
  });
  it('lets stock move equity value alone, and ferries enterprise value alone, at every setting', () => {
    everywhere(raise, ({ stock, ferries }, { say, out }) => {
      expect(out).toEqual([250 - stock, 200 - ferries, 600 + stock, 650 + ferries]);
      expect(amounts(say)).toEqual([stock, ferries].filter(Boolean));
      expect(/No shareholder/.test(say)).toBe(stock === 0);
      expect(/no new ferries/.test(say)).toBe(ferries === 0);
    });
  });
  it('gives the business what the ferries are worth, and the shareholders the difference', () => {
    // changes in cash, equity value and enterprise value
    shows(buy, {}, [-100, 0, 100], /no better and no worse off/);
    shows(buy, { cost: 140, worth: 120 }, [-140, -20, 120], /\$20m worse off/);
    shows(buy, { cost: 60, worth: 140 }, [-60, 80, 140], /\$80m better off/);
    expect(meets(buy)).toEqual([{ cost: 140, worth: 120 }]);
    everywhere(buy, ({ cost, worth }, { say, out }) => {
      expect(out).toEqual([-cost, worth - cost, worth]);
      expect(amounts(say)).toEqual([worth, cost, ...(cost === worth ? [] : [Math.abs(worth - cost)])]);
      expect(/m better off/.test(say)).toBe(worth > cost);
      expect(/m worse off/.test(say)).toBe(worth < cost);
    });
  });
  it('has the quick ones right', () => {
    // What each does to the value it asks about, as a part of the amount in it: nothing, all of it, or all of it downwards.
    const effect = [0, 1, -1, 0, -1, 0, 1], word = (e: number) => (e === 0 ? 'No change.' : e > 0 ? 'Up $' : 'Down $');
    for (const t of drawn(moves, 'rapid')) {
      expect(t.items).toHaveLength(effect.length);
      t.items.forEach((q, i) => expect(q.answer, q.ask).toBeCloseTo(effect[i] * amounts(q.ask)[0], 6));
      t.solution.steps.forEach((s, i) => expect(text(s.say)).toContain(word(effect[i])));
    }
  });
  it('takes borrowed money that goes to shareholders off equity value, and leaves enterprise value', () => {
    const seen = new Set<boolean>();
    for (const t of drawn(moves, 'recall')) {
      const [n] = amounts(text(t.prompt)), buyback = t.prompt.includes('buy back');
      seen.add(buyback);
      expect(text(t.points[0].text)).toContain(`falls by $${n}m`);
      expect(amounts(text(t.points[2].text))).toEqual([n, n]);
      expect(text(t.solution.answer)).toContain(`Equity value falls by $${n}m and enterprise value stays the same`);
      expect(t.points[3].text.includes('fewer shares')).toBe(buyback);
    }
    expect(seen.size).toBe(2);
  });
});

describe('matching multiples: a loan moves the P/E and leaves EV/EBITDA', () => {
  const [ways, turn] = plays(pairs);
  it('gets from 16 to 13 with a loan and no change in the business', () => {
    // equity value, net income, P/E, EV/EBITDA. EBITDA 120, D&A 40, 5% interest, 25% tax
    shows(ways, {}, [960, 60, 16, 8], /no debt/);
    shows(ways, { debt: 350 }, [610, 46.875, 610 / 46.875, 8], /debt alone/);
    shows(ways, { debt: 400 }, [560, 45, 560 / 45, 8]);
    shows(ways, { worth: 600 }, [600, 60, 10, 5], /both multiples are lower/);
    shows(ways, { worth: 1320, debt: 200 }, [1120, 52.5, 1120 / 52.5, 11], /EV\/EBITDA is higher/);
    expect(meets(ways)).toEqual([{ worth: 960, debt: 350 }, { worth: 960, debt: 400 }]);
    expect(text(pairs.title)).toContain('from 16 to 13');
  });
  it('says what is so at every price and every loan', () => {
    everywhere(ways, ({ worth, debt }, { say, out }) => {
      const income = 0.75 * (80 - 0.05 * debt), pe = (worth - debt) / income;
      [worth - debt, income, pe, worth / 120].forEach((v, i) => expect(out[i]).toBeCloseTo(v, 6));
      expect(/EV\/EBITDA has not moved/.test(say)).toBe(worth === 960 && debt > 0);
      if (worth === 960) return;
      expect(say).toContain(out[3] > 8 ? 'higher' : 'lower');
      expect(say).not.toContain(out[3] > 8 ? 'lower' : 'higher');
      if (!debt) { expect(say).toContain('both multiples'); expect(Math.sign(pe - 16)).toBe(Math.sign(out[3] - 8)); }
    });
  });
  it('says in the text what one part of the sum over the other comes to', () => {
    const words = text(pairs.steps.flatMap((s) => (s.type === 'text' ? [s.text] : []))[1]);
    expect(words).toContain('was 8.0x before this loan and is 5.1x after it'); // 960 and 610 over 120
    const [guess] = drawn(pairs, 'choice'), said = guess.solution.steps.map((s) => text(s.say) + (s.math ?? '')).join(' ');
    expect(said).toContain('fell by 36% and net income by 22%'); // 350 of 960, and 13.125 of 60
    expect(said).toContain('$13.1m');
  });
  it('turns around where the company costs more than its loan', () => {
    // P/E with no debt, the lenders’ part, P/E with the debt
    shows(turn, {}, [16, 80 / 3, 610 / 46.875], /lower than the whole/);
    shows(turn, { times: 13 }, [26, 80 / 3, 1210 / 46.875], /lower/);
    shows(turn, { times: 14 }, [28, 80 / 3, 1330 / 46.875], /higher/);
    shows(turn, { rate: 0.09 }, [16, 1 / 0.0675, 610 / 36.375], /higher/);
    expect(meets(turn)).toEqual(settings(turn).filter(({ times, rate }) => 2 * times > 1 / (0.75 * rate)));
    everywhere(turn, ({ times, rate }, { say, out }) => {
      const said = [...say.matchAll(/\d+\.\d/g)].map(Number);
      expect(said).toEqual([out[0], out[1], out[2]].map((v) => +v.toFixed(1)));
      expect(said[0]).not.toBe(said[2]); // never "13.0, which is lower than 13.0"
      expect(say.includes('higher')).toBe(2 * times > 1 / (0.75 * rate));
    });
  });
  it('puts every line on its own side of the interest', () => {
    const above = ['Revenue', 'EBITDA', 'EBIT', 'Cash flow before interest'], below = ['Pre-tax income', 'Net income', 'Cash flow after interest'];
    const [t] = drawn(pairs, 'sort'), of = (bin: string) => t.cards.filter((c) => c.bin === bin).map((c) => c.text).sort();
    expect(of('ev')).toEqual([...above].sort()); expect(of('equity')).toEqual([...below].sort());
  });
});

describe('counting everybody: a stove maker, two groups of options and a bond', () => {
  const [one, all] = plays(diluted), labels = (t: Draft) => { const box = t.show?.[0]; return box?.type === 'facts' ? box.items.map((i) => text(i.label)) : []; };
  it('is $75m short, counted in money and counted in shares', () => {
    expect(4 * (25 - 10) + 5 * (25 - 22)).toBe(75);
    expect(text((diluted.steps[0] as { text: string }).text)).toContain('You are $75m short');
    expect(43 * 25 - 40 * 25).toBe(75); // 40 basic, 2.4 and 0.6 from the options
    // basic, from options, from the bond, diluted, price for all of them, bond as debt
    shows(all, {}, [40, 3, 0, 43, 1075, 120], /Both groups.*worth \$100m.*want their money/);
  });
  it('turns the older options into shares', () => {
    // shares they get, money paid in, bought back, new
    shows(one, {}, [4, 40, 1.6, 2.4], /buys back 1.6 million shares.*2.4 million are new, worth \$60m/);
    shows(one, { offer: 20 }, [4, 40, 2, 2]);
    shows(one, { offer: 40 }, [4, 40, 1, 3]);
    shows(one, { offer: 10 }, [0, 0, 0, 0], /gains anything/);
    shows(one, { offer: 5 }, [0, 0, 0, 0], /for a share that fetches \$5/);
    expect(meets(one)).toEqual([{ offer: 20 }]);
    everywhere(one, ({ offer }, { say, out }) => {
      expect(out[3]).toBeCloseTo(offer > 10 ? 4 - 40 / offer : 0, 9);
      expect(/add nothing/.test(say)).toBe(offer <= 10);
      if (offer > 10) expect(amounts(say)).toEqual([offer, 40, 4 * (offer - 10)]);
    });
  });
  it('wakes the groups up one at a time', () => {
    shows(all, { offer: 22 }, [40, 48 / 22, 0, 40 + 48 / 22, 928, 120], /Only the \$10 options/);
    shows(all, { offer: 30 }, [40, 4, 0, 44, 1320, 120], /gain nothing by swapping/); // 80 / 30 and 40 / 30
    shows(all, { offer: 32 }, [40, 4.3125, 4, 48.3125, 1546, 0], /worth \$128m, so its holders want the shares/);
    expect(meets(all)).toEqual([{ offer: 31 }]);
    everywhere(all, ({ offer: p }, { say, out }) => {
      const gains = 4 * (p - 10) + 5 * Math.max(0, p - 22), bond = p > 30 ? 4 : 0;
      [40, gains / p, bond, 40 + gains / p + bond, 40 * p + gains + bond * p, p > 30 ? 0 : 120].forEach((v, i) => expect(out[i], `result ${i + 1} at $${p}`).toBeCloseTo(v, 6));
      expect(/Both groups/.test(say)).toBe(p > 22);
      expect(say).toContain(`worth $${4 * p}m`);
      expect(/want the shares/.test(say)).toBe(p > 30); expect(/want their money/.test(say)).toBe(p < 30);
    });
  });
  it('draws the three groups at the first offer and at the one on the dial', () => {
    for (const { offer } of settings(all)) {
      const { chart, out } = all.work({ offer });
      if (chart?.kind !== 'stack') throw new Error('The chart is gone.');
      expect(chart.labels).toEqual(['First offer, $25', `This offer, $${offer}`]);
      const [older, newer, bond] = chart.series.map((s) => s.values);
      expect([older[0], newer[0], bond[0]]).toEqual([2.4, 0.6, 0].map((v) => expect.closeTo(v, 9)));
      expect(older[1]).toBeCloseTo(4 - 40 / offer, 9); expect(older[1] + newer[1]).toBeCloseTo(out[1].value, 9); expect(bond[1]).toBe(out[2].value);
    }
  });
  it('asks for a count that comes out by hand', () => {
    for (const t of drawn(diluted, 'number')) {
      const [basic, count, more, units] = given(t), [price] = amounts(text(t.prompt)), [strike, high] = [1, 2].map((i) => amounts(labels(t)[i])[0]);
      const added = count - (count * strike) / price;
      expect(high).toBeGreaterThan(price); expect(strike).toBeLessThan(price);
      expect(t.fields.map((f) => f.answer)).toEqual([expect.closeTo(added, 9), expect.closeTo(basic + added + units, 9)]);
      const average = (count * strike + more * high) / (count + more);
      expect(t.fields[0].traps!.some((x) => Math.abs(x.value - (count + more) * (1 - average / price)) < 1e-9), 'the note on averaging').toBe(true);
    }
  });
  it('says the same numbers in the answer to say out loud', () => {
    for (const t of drawn(diluted, 'recall')) {
      const [basic, count] = [...text(t.prompt).matchAll(/(\d+) million/g)].map((m) => Number(m[1])), [price, strike] = amounts(text(t.prompt)), paid = count * strike, back = paid / price;
      expect(back % 1).toBe(0);
      expect(text(t.points[1].text)).toContain(`pay in $${paid}m, and at today’s $${price} that buys back ${back} million`);
      expect(text(t.points[2].text)).toContain(`leaves ${count - back} million new shares, so ${basic + count - back} million in all`);
      const [ask, answer] = [t.follow![0].ask, t.follow![0].answer].map(text), then = paid / (price * 1.5), [b, n] = [...answer.matchAll(/([\d.]+) million/g)].map((m) => Number(m[1]));
      expect(amounts(ask)).toEqual([price * 1.5]);
      expect(b).toBeCloseTo(then, 0.9); expect(n).toBeCloseTo(count - then, 0.9);
      expect(answer.includes('about')).toBe(Math.abs(then * 10 - Math.round(then * 10)) > 1e-9);
      expect(strike < price * 1.5).toBe(true);
    }
  });
});

describe('odd items: a cracker company with part of a factory', () => {
  const [fair] = plays(other), percent = (s: string) => Number(s.match(/(\d+)%/)![1]) / 100;
  it('looks like 8.1 times, and the family’s part makes it 9', () => {
    // EBITDA, value of the shares, enterprise value, multiple
    shows(fair, {}, [100, 810, 810, 8.1], /shares cover only the company’s part/); // 540 + 270
    shows(fair, { fix: 90 }, [100, 810, 900, 9], /Fair again.*the family’s \$90m is in the value/);
    shows(fair, { share: 1 }, [100, 900, 900, 9], /same thing already/);
    expect(text(other.title)).toContain('9 times EBITDA. Why does the whole show 8.1');
    const [guess] = drawn(other, 'choice');
    expect(guess.solution.steps[1].math).toBe('9 * $60m + 75% * 9 * $40m = $810m');
  });
  it('looks like 10.5 times with a small stake, and taking the stake off makes it 9', () => {
    shows(fair, { share: 0.25 }, [60, 630, 630, 10.5], /shares include the company’s part/); // 540 + 90
    shows(fair, { share: 0.25, fix: -90 }, [60, 630, 540, 9], /Fair again.*the \$90m stake is out of the value/);
    shows(fair, { share: 0.5, fix: -180 }, [60, 720, 540, 9], /the \$180m stake/);
    shows(fair, { share: 0.25, fix: 90 }, [60, 630, 720, 12]); // the wrong way
    expect(meets(fair)).toEqual([{ share: 0.25, fix: -90 }]);
  });
  it('calls it fair only when it is nine times', () => {
    everywhere(fair, ({ share, fix }, { say, out }) => {
      const control = share > 0.5, ebitda = control ? 100 : 60, market = 540 + 360 * share;
      [ebitda, market, market + fix, (market + fix) / ebitda].forEach((v, i) => expect(out[i]).toBeCloseTo(v, 6));
      const nine = Math.abs(market + fix - 9 * ebitda) < 1e-6;
      expect(/Fair again|same thing already/.test(say)).toBe(nine);
      expect(/the whole factory/.test(say)).toBe(share === 1);
      if (share < 1) { expect(say).toContain(control ? 'All of the factory is in the EBITDA' : 'None of the factory is in the EBITDA'); if (nine) expect(amounts(say)).toEqual([control ? 360 * (1 - share) : 360 * share]); }
    });
  });
  it('asks for a multiple that both parts of the group sell at', () => {
    const ways = new Set<boolean>();
    for (const t of drawn(other, 'number')) {
      const [market, ebitda, worth] = given(t), share = percent(text(t.prompt)), control = share > 0.5, ev = control ? market + (1 - share) * worth : market - share * worth, times = ev / ebitda;
      ways.add(control);
      expect(t.fields.map((f) => f.answer)).toEqual([expect.closeTo(ev, 6), expect.closeTo(times, 9)]);
      expect(times).toBeCloseTo(Math.round(times), 9); expect([6, 7, 8, 10, 11, 12]).toContain(Math.round(times));
      expect(market).toBeCloseTo((ebitda - (control ? worth / times : 0)) * times + share * worth, 6); // its own business, and its part of the other one
      expect(text(t.solution.steps[0].say)).toContain(control ? 'has control, so all' : 'has no control, so none');
    }
    expect(ways.size).toBe(2);
  });
  it('sorts what EBITDA has paid for from what it has not', () => {
    const [t] = drawn(other, 'sort'), of = (bin: string) => t.cards.filter((c) => c.bin === bin).map((c) => c.text).sort();
    expect(of('in')).toEqual(['A gap in the pension plan', 'A lawsuit settled, not paid', 'Trucks on a finance lease']);
    expect(of('out')).toEqual(['Bills from suppliers', 'Stores on an operating lease']);
  });
  it('says the same numbers in the answer to say out loud', () => {
    for (const t of drawn(other, 'recall')) {
      const share = percent(text(t.prompt)), [worth] = amounts(text(t.prompt)), rest = Math.round((1 - share) * 100);
      expect(text(t.points[2].text)).toContain(`Adds the other ${rest}%, which is $${Math.round((worth * rest) / 100)}m`);
      expect(amounts(text(t.follow![0].answer))).toEqual([0.3 * worth, 0.3 * worth].map((v) => expect.closeTo(v, 6)));
    }
    const pension = text((drawn(other, 'recall')[0].follow![1]).answer);
    expect(pension).toContain('$60m'); expect(80 * (1 - 0.25)).toBe(60);
  });
});
