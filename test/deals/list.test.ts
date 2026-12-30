/** The short list of deals that every page can load, and which of them is next. */
import { beforeEach, describe, expect, it } from 'vitest';
import { store } from '~/core/app';
import { ALL_SKILLS } from '~/core/skills';
import { MANDATES } from '~/deals/engine/mandates';
import { dealsOn, keep, nextListed, type Kept } from '~/deals/shelf';
import { dealList } from '~/generated/catalog';

beforeEach(async () => { await store.startOver(); });
const kept = (over: Partial<Kept> = {}): Kept => ({ moves: [{ scene: 'call.owner' }], read: 1, seed: 1, at: 5, ms: 0, stage: 'papers', day: 42, ...over });
const over = { sold: true, price: 80, toOwner: 70, best: 75, days: 240, at: 9, moves: [{ scene: 'call.owner' }] };

describe('the list of deals', () => {
  it('says what the engine says. If this fails, run "npm run index"', () => {
    expect(dealList).toEqual(MANDATES.map((m) => ({ id: m.id, title: m.title, hook: m.hook, company: m.company().name, level: m.level, minutes: m.minutes, teaches: m.teaches })));
    for (const d of dealList) for (const s of d.teaches) expect(ALL_SKILLS.some((x) => x.id === s)).toBe(true);
  });
  it('begins with the first one, and goes on with whatever lies open', () => {
    expect(nextListed()).toMatchObject({ slug: dealList[0].id, on: false, kept: null });
    keep(dealList[0].id, kept({ ended: over }));
    expect(nextListed()).toMatchObject({ slug: dealList[1].id, on: false });
    keep(dealList[3].id, kept()); expect(nextListed()).toMatchObject({ slug: dealList[3].id, deal: dealList[3], on: true, kept: { day: 42 } });
    keep('new-abc', kept({ at: 6, day: 7 })); expect(nextListed()).toMatchObject({ slug: 'new-abc', on: true, kept: { day: 7 } }); expect(nextListed()!.deal).toBeUndefined();
  });
  it('has nothing to point at when all of them are done', () => { for (const d of dealList) keep(d.id, kept({ ended: over })); expect(nextListed()).toBeNull(); });
  it('knows which deals use a skill', () => { expect(dealsOn('ma.process').length).toBe(dealList.length); expect(dealsOn('desk.excel')).toEqual([]); });
});
