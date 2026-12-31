import { describe, expect, it } from 'vitest';
import type { CastId } from '~/core/exercise';
import { topicOf } from '~/core/skills';
import { aFew, fair, FOR_ANYONE, LEFT_OUT, SUMS, toSay, withHints } from '~/interview/fair';
import { hint } from '~/interview/flow';
import { gather, next } from '~/interview/script';
import type { Kind, Plan, Turn } from '~/interview/types';
import { topicDrills, topicQuestions } from '~/practice/library';

const real = { questions: [...(await topicQuestions('fit')), ...(await topicQuestions('acct')), ...(await topicQuestions('desk'))], drills: await topicDrills('acct') }, ours = fair(real);
const personal = ours.questions.filter((q) => topicOf(q.skills[0]) === 'fit');

describe('what can be asked of anyone', () => {
  it('names questions that exist', () => {
    const ids = new Set(real.questions.map((q) => q.id));
    expect([...LEFT_OUT].filter((id) => !ids.has(id))).toEqual([]);
  });
  it('knows most of the follow-ups by their words, which can change', () => {
    const all = new Set(real.questions.flatMap((q) => (q.follow ?? []).map((f) => f.ask))), gone = [...FOR_ANYONE].filter((f) => !all.has(f));
    expect(gone.length, `No longer in the bank: ${gone.join(' | ')}`).toBeLessThan(FOR_ANYONE.size / 4);
  });
  it('states nothing about the person as a fact', () => {
    expect(personal.length).toBeGreaterThan(25);
    for (const q of personal) expect(q.ask).not.toMatch(/^(you(’ve)? (got|ran|built|have no|never|sold|failed)\b|it says|this line|there’s nothing on here)/i);
    expect(personal.find((q) => q.id === 'fit.why-05')?.ask).toBe('Why energy?');
  });
  it('keeps no follow-up about the sample answer', () => {
    const asks = personal.flatMap((q) => (q.follow ?? []).map((f) => f.ask));
    expect(asks).toContain('What if you get here and hate it?');
    for (const a of ['How did your trade-in sheet work?', 'You went straight past the robotics club. Why?', 'What did those analysts tell you?', 'Which of those four deals interested you most?', 'Who else could have bought Juniper?']) expect(asks).not.toContain(a);
  });
  it('leaves the finance questions and the sums alone', () => {
    const tech = (b: typeof real | typeof ours) => b.questions.filter((q) => topicOf(q.skills[0]) !== 'fit' && !LEFT_OUT.has(q.id));
    expect(tech(ours)).toEqual(tech(real)); expect(tech(real).length).toBeGreaterThan(110);
    // A first call with a banker is practiced on its own page. In an interview "Hi, thanks for calling" makes no sense.
    expect(ours.questions.filter((q) => /thanks for calling|don’t really hire interns|have to run in a minute/.test(q.ask))).toEqual([]);
    expect(ours.drills).toBe(real.drills);
  });
  it('still fills every kind of interview with every interviewer', () => {
    for (const who of ['theo', 'dana', 'renata', 'hollis'] as CastId[]) for (const kind of ['first', 'tech', 'fit', 'energy'] as Kind[]) for (const minutes of [10, 30]) {
      const p: Plan = { who, kind, minutes, seed: 7, levels: {}, also: ['energy'] }, pool = gather(p, { ...ours, drills: [] }), turns: Turn[] = [];
      for (let clock = 0; ;) { const x = next(p, pool, turns, clock); if (x.done) break; expect(LEFT_OUT.has(x.item.id.slice(2))).toBe(false); turns.push({ item: x.item, lines: [], score: 0.7, seconds: 80 }); clock += 80; }
      expect(turns.length, `${who} ${kind} ${minutes}`).toBeGreaterThanOrEqual(4);
      expect(new Set(turns.map((t) => t.item.id)).size).toBe(turns.length);
      expect(turns[0].item.slot).toBe('open');
      expect(turns[turns.length - 1].item.slot).toBe('ask');
    }
  });
});

describe('a handful of sums', () => {
  it('takes at most ten from a topic, the same for the same interview and others for another', () => {
    const ids = (seed: number) => aFew(real, seed).drills.map((d) => d.id);
    expect(real.drills.length).toBeGreaterThan(SUMS);
    expect(ids(1)).toHaveLength(SUMS);
    expect(new Set(ids(1)).size).toBe(SUMS);
    expect(ids(1)).toEqual(ids(1));
    expect(ids(1)).not.toEqual(ids(2));
    expect(aFew(real, 1).questions).toBe(real.questions);
  });
  it('takes everything where there is little', () => {
    const few = { ...real, drills: real.drills.slice(0, 4) };
    expect(aFew(few, 1).drills).toEqual(few.drills);
  });
  it('still has sums that can be asked aloud', () => {
    const p: Plan = { who: 'theo', kind: 'first', minutes: 10, seed: 7, levels: {}, also: [] };
    for (const seed of [1, 2, 3]) expect(gather(p, aFew(real, seed)).tech.filter((i) => i.seed != null).length).toBeGreaterThan(0);
  });
});

describe('a hint in words that can be said', () => {
  it('gives a point about an answer a subject, and leaves a plain fact alone', () => {
    expect(toSay('Says the other $20m is only in a note.')).toBe('A good answer says the other $20m is only in a note.');
    expect(toSay('Lands near 3x and 25%.')).toBe('A good answer lands near 3x and 25%.');
    expect(toSay('Can show it by listing the cases.')).toBe('A good answer can show it by listing the cases.');
    for (const s of ['Cash falls and PP&E rises by the same amount.', 'Receivables are down $5m.', 'Lets early owners sell.', 'PP&E falls by $10m.', 'It matches the cost with the revenue.']) expect(toSay(s)).toBe(s);
  });
  it('is what Theo says about every finance question without a hint of its own', () => {
    const p: Plan = { who: 'theo', kind: 'first', minutes: 10, seed: 7, levels: {}, also: [] }, pool = gather(p, aFew(ours, 7)), said = withHints(pool);
    expect(said.tech.length).toBe(pool.tech.length);
    for (const [n, i] of said.tech.entries()) {
      const h = hint('theo', i);
      expect(h).toMatch(/^Here’s a hint\. .+ Does that get you started\?$/);
      expect(h).not.toMatch(/hint\. (Says|Names|Gives|Shows|Explains|Knows|Uses|Checks)\b/);
      if (pool.tech[n].hints.length) expect(i.hints).toEqual(pool.tech[n].hints);
    }
    expect(said.story).toBe(pool.story);
  });
});
