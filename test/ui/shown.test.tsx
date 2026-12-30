// @vitest-environment happy-dom
/** Small things that every page relies on: which columns line up on the right, what an axis says, and a period that stays with its word. */
import { render } from 'preact';
import { describe, expect, it } from 'vitest';
import { axis, tickText, wide } from '~/ui/charts/scale';
import { onTheRight } from '~/ui/Blocks';
import { Rich } from '~/ui/Rich';

describe('tables', () => {
  const rows = [['Heron Bedding', '$1,145m', '5%', 'March 2026', '17.5x', '$8.1m to $9m'], ['Ridge Boots', '−$3.8m', '11%', '45 days', '6x', '$60m']];
  it('lines amounts up on the right, also when they come written out, and leaves words alone', () => {
    expect(onTheRight({ type: 'table', rows })).toEqual([false, true, true, false, true, true]);
    expect(onTheRight({ type: 'table', rows: [...rows, ['Alder Tools', 'cash', '7%', '', '9.1x', '$4m']] })).toEqual([false, false, true, false, true, true]);
    expect(onTheRight({ type: 'table', rows: [['2026', 10.5, 'n/m'], ['2027', 'n/a', '(4.2x)']] })).toEqual([false, true, true]);
    expect([onTheRight({ type: 'table', rows: [] }), onTheRight({ type: 'table', rows: [['One', ''], ['Two', '']] })]).toEqual([[], [false, false]]);
  });
});

describe('an axis', () => {
  it('stands still when the numbers differ only by rounding', () => {
    const a = axis([0.1 + 0.2, 0.3, 0.3], 0, 100);
    expect(a.ticks.length).toBeLessThan(12); expect(a.lo).toBeLessThan(0.3); expect(a.hi).toBeGreaterThan(0.3);
    expect(axis([0, 0], 0, 100, { zero: true }).ticks.length).toBeLessThan(12);
  });
  it('writes each step as it is', () => {
    const says = (from: number, to: number, step: number, unit: Parameters<typeof tickText>[2]) => { const ts = Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => +(from + i * step).toFixed(10)); return ts.map((t) => tickText(t, ts, unit)); };
    expect(says(10, 15, 2.5, 'x')).toEqual(['10x', '12.5x', '15x']);
    expect(says(0, 0.05, 0.025, 'pct')).toEqual(['0%', '2.5%', '5%']);
    expect(says(0, 5000, 2500, 'usdm')).toEqual(['$0.0bn', '$2.5bn', '$5.0bn']);
    expect(says(0, 100, 50, 'usdm')).toEqual(['$0m', '$50m', '$100m']);
    expect(says(20, 22, 0.5, 'ps')).toEqual(['$20.00', '$20.50', '$21.00', '$21.50', '$22.00']);
  });
  it('knows about how wide a label is', () => { expect(wide('10%')).toBeGreaterThan(26); expect(wide('Illinois')).toBeLessThan(45); });
});

describe('a linked word', () => {
  it('keeps the period behind it in the same piece', () => {
    const box = document.createElement('div');
    render(<Rich text="It is [[enterprise value]]. Take [[net debt]], then ([[cash]]) off [[EBITDA]] too." />, box);
    expect([...box.querySelectorAll('.term-wrap')].map((x) => x.textContent)).toEqual(['enterprise value.', 'net debt,', 'cash)', 'EBITDA']);
    expect(box.textContent).toBe('It is enterprise value. Take net debt, then (cash) off EBITDA too.');
  });
});
