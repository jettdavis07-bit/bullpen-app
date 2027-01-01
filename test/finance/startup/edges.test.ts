/** What a second reading of the sentences found, each case worked out by hand in the comments: ties, money that comes in twice, months that end at zero, and what holds only for some. */
import { describe, expect, it } from 'vitest';
import { applyAll, type CapEvent } from '~/finance/startup/captable';
import { breakPoints, sellCompany, type Holding } from '~/finance/startup/exit';
import { cutNowOrLater, forecast, type Plan } from '~/finance/startup/runway';
import { cohortTable, customerValue, marketplace, orderProfit } from '~/finance/startup/unit';
import { scorecard } from '~/finance/startup/valuation';
import { complaint, many, near, wrong } from '../credit/helpers';

type Steps = { steps: { label: unknown; value?: unknown; say?: unknown; math?: unknown }[] };
const step = (x: Steps, label: string) => { const s = x.steps.find((y) => y.label === label); expect(s, label).toBeDefined(); return s!; };
const last = (events: CapEvent[]) => { const { outcomes } = applyAll(events); return outcomes[outcomes.length - 1]!; };
const found = (...holders: [name: string, shares: number][]): CapEvent => ({ type: 'found', holders: holders.map(([name, shares]) => ({ name, shares })) });
const common = (holder: string, shares: number): Holding => ({ holder, name: 'Common', kind: 'common', shares });
const safe = (holder: string, money: number, valuationCap?: number, more: Partial<Holding> = {}): Holding => ({ holder, name: 'SAFE', kind: 'safe', shares: 0, money, valuationCap, ...more });
const fund = (holder: string, shares: number, money: number, more: Partial<Holding> = {}): Holding => ({ holder, name: 'Preferred', kind: 'preferred', shares, money, ...more });
const sold = (value: number, ...holdings: Holding[]) => sellCompany({ value, holdings });

describe('what new money buys', () => {
  it('keeps it apart from what the same person has already', () => {
    // 0.5 / 5 = 10% and 0.5 / 10 = 5%.
    const angel = (...caps: number[]) => last([found(['Ana', 9]), ...caps.map((cap): CapEvent => ({ type: 'safe', from: 'Angel', amount: 0.5, cap }))]);
    expect(angel(5).say).toBe('Angel puts in $500,000 and gets no shares yet. At the $5m cap that is 10% of the company before the next round.');
    expect(angel(5, 10).say).toBe('Angel puts in $500,000 and gets no shares yet. At the $10m cap that is 5% of the company before the next round. With what Angel has already, that makes 15%.');
    // 0.2 / 4 = 5%. Ben has 4 of 9m shares, and 44.44% of the other 95% is 42.22%.
    expect(last([found(['Ana', 5], ['Ben', 4]), { type: 'safe', from: 'Ben', amount: 0.2, cap: 4 }]).say).toBe('Ben puts in $200,000 and gets no shares yet. At the $4m cap that is 5% of the company before the next round. The shares Ben has already go from 44.44% to 42.22%, so that makes 47.22% in all.');
    // Notes count the company before them. $5m / 9m shares gives 900,000 shares for $0.5m, and $10m gives 450,000: 0.45 / 10.35 = 4.35% and 1.35 / 10.35 = 13.04%.
    const note = (cap: number): CapEvent => ({ type: 'note', from: 'Angel', amount: 0.5, rate: 0.06, cap }); expect(last([found(['Ana', 9]), note(5), note(10)]).say).toBe('Angel puts in $500,000 and gets no shares yet. At the $10m cap that would be 4.35% of the company today. With what Angel has already, that would make 13.04%.');
  });
  it('names nobody who is not there', () => {
    // 40 of 48 months are 83.33% of 4m shares. Nobody else holds any, and an option pool belongs to nobody.
    const leaves = (month: number, pool?: number) => last([{ type: 'found', holders: [{ name: 'Partner', shares: 4, vesting: {} }], pool }, { type: 'leave', month, who: 'Partner' }]).say;
    expect(leaves(40)).toBe('Partner leaves with 3.33m of 4m shares. The company buys back the other 666,667 shares.'); expect(leaves(3, 1)).toBe('Partner leaves with nothing. The company buys back all 4m shares.');
    const pool = last([{ type: 'found', holders: [{ name: 'Ana', shares: 8 }], pool: 2 }, { type: 'grant', to: 'Engineer', shares: 2, strike: 0.5 }, { type: 'round', name: 'Seed', amount: 1, pre: 9, lead: 'Fund' }]).changes.find((c) => c.holder === 'Option pool')!; expect([pool.after.shares, pool.why]).toEqual([0, 'It is used up, and nobody has asked for a new one.']);
  });
  it('rounds half a cent up, wherever the number comes from', () => {
    // A paid $5.00 for 2m shares. With p for the new price, p * (10 + added) = 20. At 5 * 11 / (10 + 5 / p) = $4.375 the $10m is 2.2857m shares, so p = 20 / 10.2857 = $1.9444, and 5 / 1.9444 = 2.5714.
    const o = last([found(['Founders', 8]), { type: 'round', name: 'Series A', amount: 10, price: 5, lead: 'A fund' }, { type: 'round', name: 'Series B', amount: 5, pre: 20, lead: 'B fund' }]), s = step(o, 'A fund: price at which it converts');
    expect([s.value, s.math]).toEqual([4.375, '$5.00 * (10m + 1m) / (10m + 2.5714m) = $4.375']); near(o.round!.price, 20 / (72 / 7), 1e-9);
  });
});

describe('who does what in a sale', () => {
  it('says that participating stock takes twice', () => {
    // $2m first, and 10% of the other $1m: $2.1m. Common stock has 90% of that $1m.
    const joins = (value: number, more: Partial<Holding> = {}) => sold(value, common('Ana', 9), fund('Fund', 1, 2, { participating: true, ...more })).say;
    expect(joins(3)).toBe('The owners share $3m. Fund takes its preference and shares in the rest. Common stock gets $900,000, or 30%.');
    // 2 + 10% of 18 = 3.8, and the limit is 1.5 * 2 = 3. As common stock it would have 10% of 20 = 2.
    expect(joins(20, { cap: 1.5 })).toBe('The owners share $20m. Fund takes its preference and shares in the rest, up to 1.5x its money. Common stock gets $17m, or 85%.');
    // At $2m there is no rest.
    expect(joins(2)).toBe('The owners share $2m. Fund takes its preference. Common stock gets nothing.'); expect(sold(3, common('Ana', 9), fund('Fund', 1, 2)).say).toBe('The owners share $3m. Fund takes its preference. Common stock gets $1m, or 33.33%.');
    // 40 - 4 = 36, and 10% of that for each fund is 3.6 on top of its 2. One may have 2x in all, the other 3x: 5.6 is more than 4 and less than 6. Then 40 - 4 - 2 = 34 for 9m shares: 1 / 9 of it is 3.78.
    const two = sold(40, common('Ana', 8), { ...fund('First', 1, 2, { participating: true, cap: 2 }), name: 'Seed' }, { ...fund('Second', 1, 2, { participating: true, cap: 3 }), name: 'Series A' }); expect(two.say).toContain('Second takes its preference and shares in the rest. First takes its preference and shares in the rest, up to 2x its money.'); near(two.holders.find((h) => h.holder === 'Second')!.amount, 2 + 34 / 9);
  });
  it('calls neither way better when both pay the same', () => {
    // At its cap Angel has 0.5 / 5 = 10%, and 10% of $5m is the $500,000 it put in.
    const angel = (value: number, more: Partial<Holding> = {}) => sold(value, common('Ana', 9), safe('Angel', 0.5, 5, more)).say;
    expect(angel(5)).toBe('The owners share $5m. For Angel, turning into common stock pays exactly as much as taking its money back. The other common stock gets $4.5m, or 90%.'); expect(angel(6)).toContain('Angel does better as common stock.'); expect(angel(4)).toBe('The owners share $4m. Angel takes its money back. Common stock gets $3.5m, or 87.5%.');
    // With 20% off, the money buys shares worth 0.5 / 80% = $625,000, and that is 10% of $6.25m.
    expect(angel(6.25, { discount: 0.2 })).toContain('For Angel, turning into common stock pays exactly as much as using its discount.');
    expect(sold(5, common('Ana', 8), safe('Angel', 0.5, 5), safe('Birch', 0.5, 5)).say).toBe('The owners share $5m. For Angel and Birch, turning into common stock pays exactly as much as taking their money back. The other common stock gets $4m, or 80%.');
  });
  it('gives a lender its money, and no preference', () => {
    // 3 - 0.54 = 2.46, which is 82%.
    expect(sold(3, common('Ana', 9), { ...safe('Lender', 0.54), kind: 'note', name: 'Note', rank: -99 }).say).toBe('The owners share $3m. Lender takes its money back. Common stock gets $2.46m, or 82%.');
  });
  it('does not call it common stock while common stock gets nothing', () => {
    // Fund takes 5.5. Birch has 1 / 4 = 25% of the rest, 25% * 4.05 = $1.0125m, and at $9.5m that is the $1m it put in. The discount is worth 2.5 / 80% = 3.125, and only 3.0375 is left.
    const hs = [common('Founders', 8), { ...fund('Fund', 0.5, 5.5), name: 'Seed' }, safe('Birch', 1, 4), safe('Cedar', 2.5, undefined, { discount: 0.2 })];
    expect(sold(9.55, ...hs).say).toBe('The owners share $9.55m. Fund takes its preference. Cedar uses its discount. Birch does better at its cap. Common stock gets nothing.');
    expect(breakPoints(hs).map((p) => p.say)).toContain('Above $9.5m, Birch does better at its cap, before common stock gets anything.'); expect(breakPoints([common('Ana', 9), safe('Angel', 0.5, 5)]).map((p) => p.say)).toContain('Above $5m, Angel does better as common stock, at its cap.');
  });
  it('says "again" only the second time', () => {
    // The SAFE has 10%, so there are 10 / 90% = 11.11m shares with the options. A share gets $1.00 at 11.11 less the $1m that the options pay in.
    const p = breakPoints([common('Ana', 9), { holder: 'Staff', name: 'Options', kind: 'options', shares: 1, strike: 1 }, safe('Angel', 0.5, 5)]).find((x) => x.what === 'exercises')!; near(p.at, 10 / 0.9 - 1); expect(p.say).toBe('Above $10.1m a share gets more than $1.00, so Staff will use the options.');
  });
});

describe('months that come out even', () => {
  const plan = (p: Partial<Plan>) => forecast({ cash: 1, sales: 0.3, growth: 0, costs: 0.2, ...p });
  it('does not call it a profit', () => {
    // Sales of 0.25, 0.3 and 0.36 against 0.3.
    expect(plan({ cash: 1.5, sales: 0.25, growth: 0.2, costs: 0.3 }).say).toBe('It makes money from month 3 on. Until then it loses $50,000 in all, and the least it ever has is $1.45m.');
    // Five people for $20,000 each take the $0.1m that was left every month.
    const later = [{ month: 4, people: 5, each: 0.02 }]; expect(plan({ hires: later, months: 12 }).say).toBe('It makes money in the first 3 months and breaks even after that.'); expect(plan({ hires: [{ ...later[0]!, month: 2 }], months: 12 }).say).toBe('It makes money in the first month and breaks even after that.');
    // Five people from month 2, and $0.1m less from month 4.
    expect(plan({ hires: [{ ...later[0]!, month: 2 }], change: { month: 4, less: 0.1 }, months: 12 }).say).toBe('It makes money or breaks even in every month.'); expect(plan({ months: 12 }).say).toBe('It makes money from the first month.');
    // 0.25, 0.3, 0.36, 0.432, 0.5184 and 0.62208 against 0.3 and then 1.3: 5 - 0.05 + 0.06 + 0.132 - 0.7816 - 0.67792 = 3.68248.
    expect(plan({ cash: 5, sales: 0.25, growth: 0.2, costs: 0.3, hires: [{ month: 5, people: 20, each: 0.05 }], months: 6 }).say).toBe('It makes money from month 3 on, but starts to lose money again in month 5. After 6 months it still does, and $3.7m is left.');
  });
  it('has nothing to say about cash that is not there', () => {
    // Two months at 0.1 pay for two at -0.1, and from month 5 on it is 0.1 again.
    expect(plan({ cash: 0, hires: [{ month: 3, people: 10, each: 0.02 }], change: { month: 5, less: 0.2 }, months: 8 }).say).toBe('It makes money at first, but starts to lose money in month 3. From month 5 on it makes money, and it never needs any cash of its own.');
  });
  it('looks past the last month shown', () => {
    const after = (months: number, p: Partial<Plan>) => step(plan({ months, ...p }), `Left after ${months} months`).say;
    // 14 months at $0.1m are $1.4m. 36 at $50,000 are $1.8m.
    expect(after(2, { cash: 1.4, sales: 0, costs: 0.1 })).toBe('The last month shown still has a loss. If it goes on like this, the money is gone in month 15.'); expect(after(36, { cash: 1.8, sales: 0.6, costs: 0.65 })).toBe('The last month shown still has a loss. Nothing is left to pay for the next one, so this is not enough.');
    // 0.1 * 1.1^12 = 0.314 passes 0.3 in month 13. The twelve months before it lose 3.6 - (1.1^12 - 1) = 1.46.
    expect(after(4, { cash: 3, sales: 0.1, growth: 0.1, costs: 0.3 })).toBe('The last month shown still has a loss. If it goes on like this, month 13 has no loss any more, and the money lasts until then.');
    expect(after(4, { cash: 100, sales: 0.1 })).toBe('The last month shown still has a loss. If it goes on like this, it loses money for another 20 years, and the money lasts that long.');
    // 0.5 - 3 * 0.2 is below zero.
    expect(after(8, { cash: 0.5, sales: 0.1, costs: 0.3, raise: { month: 5, amount: 4 } })).toBe('The last month shown still has a loss. And the cash is gone in month 3, before the new money comes in month 5.');
  });
  it('agrees with the months themselves', () => {
    expect(many('plans', 300, (rng) => {
      const p: Plan = { cash: rng.step(0, 4, 0.5), sales: rng.pick([0.1, 0.2, 0.3]), growth: rng.pick([0, 0, 0.05, -0.05]), costs: rng.pick([0.1, 0.2, 0.3]), hires: rng.chance(0.6) ? [{ month: rng.int(2, 8), people: rng.pick([5, 10]), each: 0.02 }] : [], change: rng.chance(0.4) ? { month: rng.int(2, 9), less: rng.pick([0.1, 0.2]) } : undefined, months: rng.int(6, 14) }, x = forecast(p), say = String(x.say), out = wrong(x), sign = (m: number): number => { const net = x.rows[m - 1]!.net; return Math.abs(net) < 5e-7 ? 0 : Math.sign(net); }, all = (from: number, to: number, ok: (s: number) => boolean): boolean => { for (let m = from; m < to; m++) if (!ok(sign(m))) return false; return true; };
      const end = p.months! + 1, stop = Number(/again in month (\d+)|lose money in month (\d+)/.exec(say)?.slice(1).find(Boolean) ?? end), makes = /^It makes money from month (\d+) on/.exec(say), even = /^It breaks even from month (\d+) on/.exec(say), then = /From month (\d+) on it (makes money|breaks even)(,|$)/.exec(say);
      if (makes && !all(Number(makes[1]), stop, (s) => s > 0)) out.push(`${say} Not in every month.`); if (makes && Number(makes[1]) > 1 && sign(Number(makes[1]) - 1) > 0) out.push(`${say} It did so before.`); if (even && !all(Number(even[1]), stop, (s) => s === 0)) out.push(`${say} Some of them are different.`);
      if (then && !all(Number(then[1]), end, (s) => (then[2] === 'makes money' ? s > 0 : s === 0))) out.push(`${say} Not at the end.`); if (stop < end && sign(stop) >= 0) out.push(`${say} There is no loss in month ${stop}.`); if (/from the first month\.$/.test(say) && !all(1, end, (s) => s > 0)) out.push(say);
      // A plan that runs on for longer says the same about the months that this one could only look ahead to.
      const ahead = x.steps.map((s) => String(s.say)).find((s) => /goes on like this/.test(s)), gone = /gone in month (\d+)/.exec(ahead ?? ''), fine = /month (\d+) has no loss/.exec(ahead ?? '');
      if (gone && forecast({ ...p, months: Number(gone[1]) }).outIn !== Number(gone[1])) out.push(`${ahead} That is another month.`); if (fine) { const long = forecast({ ...p, months: Number(fine[1]) }); if (long.rows[Number(fine[1]) - 1]!.net < -1e-12 || long.rows[Number(fine[1]) - 2]!.net > -1e-12 || long.outIn !== null) out.push(`${ahead} That is another month.`); }
      return out;
    })).toEqual([]);
  });
});

describe('what waiting costs', () => {
  it('is the whole cut for every month', () => {
    const say = (cash: number, burn: number, less: number, ...wait: number[]) => cutNowOrLater({ cash, burn, less, wait }).say;
    // After month 3: 3 - 0.25 + 2 * 0.3 = 3.35 with the early cut and 3 - 0.75 = 2.25 with the late one.
    expect(say(3, 0.25, 0.55, 1, 3)).toBe('Wait 1 month, then cut $550,000 a month, and the company starts to make money. Wait 3 months instead and that costs another $1.1m.');
    // After a month 1.1 against 0.5.
    expect(say(1, 0.5, 0.6, 0, 1)).toBe('Cut $600,000 a month now and the company starts to make money. Wait 1 month and that costs $600,000.'); expect(say(2, 0.3, 0.3, 0, 2)).toBe('Cut $300,000 a month now and the company stops losing money. Wait 2 months and that costs $600,000.');
    expect(complaint(() => say(3, 0.3, 0.1, 4, 0))).toBe('Give the waits from the shortest to the longest.');
  });
});

describe('customers, counted right', () => {
  it('tells one who stays from all of them', () => {
    // 550 / 10 = 55 months. With 1% leaving, 1,000 * (1 - 0.99^n) = 550, so n = ln 0.45 / ln 0.99 = 79.45. After 60 months it is 1,000 * (1 - 0.547157) = $452.84.
    const x = customerValue({ pays: 10, leaves: 0.01, cost: 550, group: [1, 0.99] }); expect(x.say).toContain('That is 1.82x the $550 it costs to win one. A customer who stays has paid it back after 55 months. Counting the ones who leave, it takes 79.5 months.'); expect(x.say).toMatch(/\$452\.84\. That is less than the \$550 it costs to win a customer, so the money is not back by then\.$/);
    // $10 is back after one month in any case.
    expect(customerValue({ pays: 10, leaves: 0.01, cost: 10 }).say).toMatch(/, and the money is back after 1 month\.$/);
  });
  it('does not see a loss in the last digits of a tie', () => {
    // 50 / 4% = 1,250 is exactly what one costs. In five years it is 1,250 * (1 - 0.96^60) = 1,142.06.
    const x = customerValue({ pays: 50, leaves: 0.04, cost: 1250, group: [1, 0.96] }).say; expect(x).toContain('That is exactly what it costs to win one, so nothing is left over.'); expect(x).toMatch(/\$1,142\.06\. That is less than the \$1,250 it costs to win a customer, so the money is not back by then\.$/);
  });
  const say = (...stay: number[]) => String(cohortTable(stay.map((x, i) => ({ name: `Group ${i + 1}`, active: [100, x] }))).say).split('. ').slice(1).join('. ');
  it('compares the newest group with the average, not with the first', () => {
    // (80 + 50 + 70) / 3 = 66.67, (60 + 90 + 70) / 3 = 73.33, (60 + 80 + 70) / 3 = 70.
    expect(say(80, 50, 70)).toBe('The newest one leaves faster than the first. It is still better than the average so far, 66.67%.'); expect(say(60, 90, 70)).toBe('The newest one stays longer than the first. It is still worse than the average so far, 73.33%.'); expect(say(60, 80, 70)).toBe('The newest one stays longer than the first. That is about the average so far, 70%.');
    // Two alike are no step.
    expect(say(60, 60, 80)).toBe('The newest one stays longer. If the next ones do too, the averages will get better.'); expect(say(80, 80, 60)).toBe('The newest one leaves faster. If the next ones do too, the averages will get worse.'); expect(say(80, 70, 60)).toBe('Each group leaves faster than the one before. If that goes on, the averages will get worse.');
    expect(say(60, 80, 60)).toBe('The group in between did not do the same.'); expect(say(60, 80, 90, 60)).toBe('The groups in between did not do the same.'); expect(say(60, 60, 80, 60)).toBe('Not every group in between did the same.');
  });
  it('knows where the average goes', () => {
    expect(many('groups', 300, (rng) => {
      const groups = Array.from({ length: rng.int(2, 5) }, (_, i) => { const size = rng.step(50, 300, 50); return { name: `Group ${i + 1}`, active: [size, Math.round(size * rng.pick([0.4, 0.5, 0.6, 0.6, 0.7, 0.8]))] }; }), x = cohortTable(groups), text = String(x.say), more = cohortTable([...groups, groups[groups.length - 1]!]).average[1]!, stays = x.rows.map((r) => r.stay[1]!), newest = stays[stays.length - 1]!, out = wrong(x);
      const goes = /averages will get (better|worse)/.exec(text)?.[1]; if (goes && (more > x.average[1]!) !== (goes === 'better')) out.push(`${text} It goes from ${x.average[1]} to ${more}.`); if (/^.*Each group/.test(text) && new Set(stays).size < stays.length) out.push(`${text} Two are alike.`);
      const still = /still (better|worse) than the average/.exec(text)?.[1]; if (still && (newest > x.average[1]!) !== (still === 'better')) out.push(text); return out;
    })).toEqual([]);
  });
  it('counts one order as one', () => { const x = orderProfit({ price: 100, making: 60, fixed: 40 }); expect(x.say).toBe('Each order leaves $40, which is 40% of the price. It takes 1 order a month to cover $40 of fixed costs.'); expect(orderProfit({ price: 100, making: 60, fixed: 41000 }).say).toContain('It takes 1,025 orders a month'); });
  it('knows who gets most of what buyers pay', () => {
    // 60% of 50 is 30, and the fees of 1.5 are 5% of that. Of 12% they are a quarter.
    const m = (take: number) => marketplace({ sales: 50, take, costs: 0.03 }), says = (take: number) => m(take).steps.map((s) => s.say);
    expect(says(0.6)).toEqual(['This part is its revenue. The rest belongs to the sellers.', 'Card fees are charged on everything buyers pay, and not only on the part it keeps, so they take 5% of that part.']); expect(says(0.12)).toEqual(['Most of what buyers pay belongs to the sellers. This part is its revenue.', 'Card fees are charged on everything buyers pay, and not only on the part it keeps, so they take 25% of that part.']);
    expect(m(1).say).toBe('Buyers spend $50m, and the company keeps all of it. After costs that follow those sales there is $48.5m for everything else. Put a multiple on what it keeps.'); expect(m(0).say).toBe('Buyers spend $50m, and the company keeps none of it. The costs that follow those sales are $1.5m, so every sale loses money.');
  });
});

describe('what moves a score', () => {
  it('names two that move it alike', () => {
    // 30% * 10 = 3 points and 15% * 20 = 3 points. 30% * 25 = 7.5 up and 25% * 30 = 7.5 down.
    const say = (scores: Record<string, number>) => String(scorecard(2, scores).say).split('. ').slice(2, -1).join('. ');
    expect(say({ Team: 1.1, Product: 1.2 })).toBe('Two things move it by the same amount, more than any other: team at 110% and product at 120%'); expect(say({ Team: 1.25, 'Size of the opportunity': 0.7 })).toBe('What is better than average makes up for what is worse: team at 125% and size of the opportunity at 70%');
    expect(say({ Team: 1.25, 'Size of the opportunity': 0.7, Product: 1.2 })).toBe('Two things move it most, and they cancel each other out: team at 125% and size of the opportunity at 70%'); expect(say({ Team: 1.2, Product: 1.2 })).toBe('What moves it most is this: team, at 120%'); expect(say({ Team: 1 })).toBe('');
    // 10% * 10 for both of these is one point, and 5% * 20 as well.
    expect(say({ Competition: 0.9, 'Marketing and sales': 0.9, Other: 0.8 })).toBe('Several things move it by the same amount, more than any other: competition at 90%, marketing and sales at 90%, and other at 80%');
  });
});
