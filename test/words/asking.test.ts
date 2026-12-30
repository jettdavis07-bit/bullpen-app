import { beforeEach, describe, expect, it } from 'vitest';
import { glossary, type Term } from '~/content/glossary';
import { Rng } from '~/core/rng';
import { askFor, choose, hidden, known, wasRight, type Known } from '~/words/asking';
import { problems } from '../helpers/text';

const inside = (text: string, name: string): boolean => new RegExp(`(?<![A-Za-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9])`, /^[A-Z&/0-9]+$/.test(name) ? '' : 'i').test(text);

describe('which word is it', () => {
  it('never shows the word it asks for', () => {
    for (const t of glossary) {
      const text = hidden(t);
      for (const n of [t.name, ...(t.aka ?? [])].filter((x) => x.length > 1)) expect(inside(text, n), `${t.name}: ${text}`).toBe(false);
      expect(text).not.toMatch(/\[\[|\]\]/);
      expect(text.length).toBeGreaterThan(20);
      expect(problems(text.replace(/___/g, 'it'))).toEqual([]);
    }
  });

  it('gives four different names, and one of them is right', () => {
    const rng = new Rng(4);
    for (const t of glossary) {
      const q = askFor(t, glossary, rng);
      expect(new Set(q.options.map((o) => o.id)).size).toBe(4);
      expect(q.options.filter((o) => o.id === t.id)).toHaveLength(1);
      // A name that stands in the text itself would be a wasted choice.
      for (const o of q.options) if (o.id !== t.id) expect(inside(q.text, o.name), `${t.name} / ${o.name}: ${q.text}`).toBe(false);
    }
  });

  it('puts the right one in every place', () => {
    const at = [0, 0, 0, 0], rng = new Rng(9);
    for (const t of glossary) at[askFor(t, glossary, rng).options.findIndex((o) => o.id === t.id)]++;
    for (const n of at) expect(n / glossary.length).toBeCloseTo(0.25, 0.9);
  });

  it('asks what was missed, then what is new, then what was known longest ago', () => {
    const terms = glossary.slice(0, 40), memory: Record<string, Known> = {}, k = (last: boolean, at: number): Known => ({ yes: 1, no: 1, last, at });
    terms.slice(0, 8).forEach((t, i) => { memory[t.id] = k(false, 100 + i); });
    terms.slice(8, 20).forEach((t, i) => { memory[t.id] = k(true, 200 + i); });
    const ids = (xs: Term[]) => xs.map((t) => terms.indexOf(t)).sort((a, b) => a - b), round = ids(choose(terms, memory, 10, new Rng(1)));
    // Five repeats at most, the oldest misses, and five new ones.
    expect(round.slice(0, 5)).toEqual([0, 1, 2, 3, 4]); expect(round.slice(5).every((i) => i >= 20)).toBe(true);
    // Nothing new left: all the misses, then the two that were known longest ago.
    expect(ids(choose(terms.slice(0, 20), memory, 10, new Rng(1)))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(choose(terms.slice(0, 3), memory, 10, new Rng(1))).toHaveLength(3);
  });
});

describe('what is remembered', () => {
  beforeEach(() => { known.set({ 'net-debt': { yes: 0, no: 0, last: false, at: 0 } }); });
  it('counts both ways and keeps the last answer', () => {
    wasRight('net-debt', true, 5); wasRight('net-debt', true, 6); wasRight('net-debt', false, 7);
    expect(known.get()['net-debt']).toEqual({ yes: 2, no: 1, last: false, at: 7 });
  });
});
