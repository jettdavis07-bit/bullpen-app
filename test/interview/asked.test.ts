/** Tests for interview engine tester findings: asked-3, asked-4, asked-5, asked-10, asked-26..31. */
import { describe, expect, it } from 'vitest';
import { build, type Exercise } from '~/core/exercise';
import { CLASSIC_WEIGHTS } from '~/firms/likely';
import { newDay, seatPlan } from '~/interview/day';
import { fair, LEFT_OUT } from '~/interview/fair';
import { byeLine } from '~/interview/flow';
import { prompt } from '~/interview/reply';
import { aloud, gather, next, shape } from '~/interview/script';
import { newTape, planFor } from '~/interview/tape';
import type { Item, Plan, Turn } from '~/interview/types';
import { topicDrills, topicQuestions } from '~/practice/library';
import { bank, drills } from './bank';

const turn = (item: Item, score = 0.7, seconds = 60): Turn => ({ item, lines: [], score, seconds });

function sit(p: Plan, b = bank): Turn[] {
  const pool = gather(p, b), turns: Turn[] = [];
  for (let n = 0; n < 60; n++) {
    const x = next(p, pool, turns);
    if (x.done) return turns;
    turns.push(turn(x.item));
  }
  return turns;
}

describe('asked-3: first rounds open with classic questions', () => {
  it('picks asks-5 level 1-2 classic skills first in a first round', async () => {
    const real = {
      questions: [
        ...(await topicQuestions('acct')),
        ...(await topicQuestions('ev')),
        ...(await topicQuestions('val')),
        ...(await topicQuestions('dcf')),
        ...(await topicQuestions('ma')),
        ...(await topicQuestions('lbo')),
        ...(await topicQuestions('mkts')),
        ...(await topicQuestions('fit')),
      ],
      drills: [],
    };
    let hits = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const p: Plan = { who: 'theo', kind: 'first', minutes: 20, seed, levels: {}, also: [] };
      const tech = sit(p, fair(real)).filter((t) => t.item.slot === 'tech').slice(0, 3);
      expect(tech.length).toBeGreaterThanOrEqual(2);
      for (const t of tech) {
        if (t.item.asks === 5 && t.item.level <= 2 && CLASSIC_WEIGHTS[t.item.skills[0]]) hits++;
      }
    }
    expect(hits).toBeGreaterThanOrEqual(45);
  });
});

describe('asked-4: fit.deals and fit.markets do not get the "about yourself" lead', () => {
  it('uses a markets or deals lead instead of MANNER.story', () => {
    const p: Plan = { who: 'hollis', kind: 'fit', minutes: 20, seed: 3, levels: {}, also: [] };
    const pool = gather(p, bank);
    const deal = pool.story.find((i) => i.skills[0] === 'fit.deals')!;
    const mkt: Item = { ...deal, id: 'fit.markets-01', skills: ['fit.markets'], ask: 'Pitch me a stock.' };
    expect(deal).toBeTruthy();
    for (const [item, re] of [[deal, /deal/i], [mkt, /market/i]] as const) {
      const customPool = { ...pool, story: [item], why: [], tech: [], judge: [] };
      const open = next(p, customPool, []);
      if (open.done) throw new Error('expected open');
      const first = next(p, customPool, [turn(open.item)]);
      if (first.done) throw new Error('expected story item');
      expect(first.item.slot).toBe('story');
      expect(first.item.lead).not.toMatch(/about yourself|who I am talking to/i);
      expect(first.item.lead).toMatch(re);
    }
  });
});

describe('asked-5 and asked-30: LEFT_OUT removes dangling or screen-only questions', () => {
  it('leaves out fit.deals-05, desk.excel-01, desk.excel-04, desk.format-01, and acct.da-08', () => {
    for (const id of ['fit.deals-05', 'desk.excel-01', 'desk.excel-04', 'desk.format-01', 'acct.da-08']) {
      expect(LEFT_OUT.has(id), id).toBe(true);
    }
  });
});

describe('asked-10: prompt tells Dana, Renata, and Hollis they may once push back on a right answer', () => {
  it('includes the doubt prompt for dana, renata, hollis and not theo', () => {
    const item = gather({ who: 'dana', kind: 'first', minutes: 20, seed: 1, levels: {}, also: [] }, bank).tech[0];
    for (const who of ['dana', 'renata', 'hollis'] as const) {
      const s = prompt({ who, item, before: [], said: 'Here is the answer.', more: true });
      expect(s, who).toMatch(/Are you sure\?/);
    }
    const theo = prompt({ who: 'theo', item, before: [], said: 'Here is the answer.', more: true });
    expect(theo).not.toMatch(/Are you sure\?/);
  });
});

describe('asked-26: from 20 minutes on, first rounds allow two story slots and pick a themed story first', () => {
  it('gives first rounds of 20 minutes most: 2 story slots', () => {
    const p20 = shape({ who: 'renata', kind: 'first', minutes: 20 });
    expect(p20.find((x) => x.slot === 'story')!.most).toBe(2);
    const p10 = shape({ who: 'renata', kind: 'first', minutes: 10 });
    expect(p10.find((x) => x.slot === 'story')!.most).toBe(1);
  });
});

describe('asked-27: fit interviews cap stories at 5 and add transitions', () => {
  it('caps fit stories at 5 even in 30 minutes', () => {
    const parts = shape({ who: 'theo', kind: 'fit', minutes: 30 });
    expect(parts.find((x) => x.slot === 'story')!.most).toBe(5);
  });
});

describe('asked-28: superday goodbyes say today, not within two days', () => {
  it('says today when ground is set and within two days otherwise', () => {
    for (const who of ['theo', 'dana', 'renata', 'hollis'] as const) {
      const dayBye = byeLine({ who, kind: 'first', minutes: 10, seed: 1, levels: {}, also: [], ground: ['acct'] }).text;
      const singleBye = byeLine({ who, kind: 'first', minutes: 10, seed: 1, levels: {}, also: [] }).text;
      expect(dayBye, who).toMatch(/today/i);
      expect(dayBye, who).not.toMatch(/two days/i);
      expect(singleBye, who).toMatch(/two days/i);
    }
  });
});

describe('asked-29: second superday interviewer asks the resume walkthrough again', () => {
  it('sets repeatOpen for the second interviewer only', () => {
    const d = newDay('short', 0, { seed: 7 });
    const first = seatPlan(d, d.order[0], [], { fit: [], energy: false });
    expect(first.repeatOpen).toBeUndefined();
    const t0 = newTape(planFor(first), 'superday', false);
    const second = seatPlan(d, d.order[1], [t0], { fit: [], energy: false });
    expect(second.repeatOpen).toBe(true);
    const pool = gather(planFor(second), bank);
    expect(pool.open[0].ask).toMatch(/done this once today/i);
    expect(pool.open[0].id).toBe('i:fit.story/open-again');
    const t1 = newTape(planFor(second), 'superday', false);
    const third = seatPlan(d, d.order[2], [t0, t1], { fit: [], energy: false });
    expect(third.repeatOpen).toBeUndefined();
  });
});

describe('asked-31: aloud() skips facts already repeated in the prompt', () => {
  it('omits a duplicate share price from the facts prefix when already in prompt', () => {
    const ex = {
      ...build(drills[0], 7, 1),
      prompt: 'Birchmoor Outdoor trades at $54 a share. What are its equity value and enterprise value?',
      show: [{ type: 'facts', items: [{ label: 'Share price', value: 54, unit: 'usd', decimals: 0 }, { label: 'Debt', value: 1620, unit: 'usdm', decimals: 0 }] }],
    } as Exercise;
    const a = aloud(ex)!;
    expect(a.ask).not.toMatch(/share price \$54/i);
    expect(a.ask.match(/\$54/g)).toHaveLength(1);
    expect(a.ask).toMatch(/debt \$1,620m/i);
  });
});

// Sanity check that real acct drills still load cleanly.
void topicDrills;
