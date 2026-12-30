// @vitest-environment happy-dom
/** The first page: what it offers somebody new, and what it offers somebody in the middle of something. */
import { cleanup, render } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { remember, setCatalog, store } from '~/core/app';
import { readCatalog } from '~/core/catalog';
import { router } from '~/core/router';
import { keep } from '~/deals/shelf';
import { dealList, modelList, rows } from '~/generated/catalog';
import { kept } from '~/models/shelf';
import { Today } from '~/today/Today';
import { button, press, reads, speaks, words } from '../firms/page';

vi.mock('node:fs', async (real) => { const fs = await real<typeof import('node:fs')>(); return { ...fs, readFileSync: (p: string | URL, how: 'utf8') => fs.readFileSync(typeof p !== 'string' && p.protocol === 'http:' ? `.${p.pathname}` : p, how) }; });
/** Somebody who has answered one question. */
const catalog = readCatalog(rows), answered = () => remember({ ex: { item: catalog[0].item, skills: catalog[0].skills, level: 1 }, verdict: { score: 1, right: true }, ms: 30_000, where: 'session' } as Parameters<typeof remember>[0]);
const rowTitles = (): string[] => [...document.querySelectorAll('.today-row h2')].map((h) => words(h));

beforeEach(async () => { await store.startOver(); setCatalog(catalog); window.scrollTo = () => {}; });
afterEach(() => { cleanup(); });
describe('the first page', () => {
  it('asks somebody new for five minutes, and for nothing long', () => {
    render(<Today />); reads('today'); speaks('today');
    expect(button(/^Start with 5 minutes/)).toBeTruthy(); expect(button(/^(Deal|Model), /)).toBeFalsy();
  });
  it('offers one longer thing to somebody who has started: a deal or a model', () => {
    answered(); render(<Today />); reads('today');
    const long = [button(/^Deal, \d+ min/), button(/^Model, \d+ min/)].filter(Boolean);
    expect(long).toHaveLength(1); expect(rowTitles().some((t) => t === dealList[0].title || modelList.some((m) => m.title === t))).toBe(true);
  });
  it('goes on with the deal on the desk, whatever the day', () => {
    answered(); keep('studio', { moves: [{ scene: 'call.owner' }], read: 1, seed: 1, at: 50, ms: 0, stage: 'papers', day: 42 });
    render(<Today />); expect(rowTitles()).toContain('The last day of June'); press(button(/^Carry on from day 42$/)); expect(router.get()).toEqual({ screen: 'deal', arg: 'studio' });
  });
  it('goes on with the model instead when that was touched last', () => {
    const m = modelList[0];
    answered(); keep('studio', { moves: [{ scene: 'call.owner' }], read: 1, seed: 1, at: 50, ms: 0, stage: 'papers', day: 42 });
    kept.put(m.id, { seed: 1, print: '', at: 60, ms: 0, step: 1, hints: {}, missed: [], shown: [], begun: true });
    render(<Today />); expect(rowTitles()).toContain(m.title); expect(button(/^Carry on with the model$/)).toBeTruthy(); expect(button(/^Carry on from day 42$/)).toBeFalsy();
  });
  it('has a name even for a deal that nobody wrote', () => {
    answered(); keep('new-abc', { moves: [{ scene: 'call.owner' }], read: 1, seed: 1, at: 50, ms: 0, stage: 'call', day: 6 });
    render(<Today />); expect(rowTitles()).toContain('A company nobody has seen'); reads('today');
  });
});
