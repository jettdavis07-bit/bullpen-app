/** @vitest-environment happy-dom */
/** A number typed next to a dial goes to one of the dial's stops, because what a dial moves is only made for those. */
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import type { Unit } from '~/core/fmt';
import { Slider } from '~/ui/controls';

function typed(o: { value: number; min: number; max: number; step: number; unit?: Unit }, words: string): number | null {
  const root = document.createElement('div');
  document.body.append(root);
  let got: number | null = null;
  act(() => render(<Slider label="A dial" {...o} onChange={(v) => { got = v; }} />, root));
  const box = root.querySelector<HTMLInputElement>('.slider-value')!;
  act(() => { box.focus(); });
  act(() => { box.value = words; box.dispatchEvent(new Event('input', { bubbles: true })); });
  act(() => { box.blur(); });
  act(() => render(null, root));
  root.remove();
  return got;
}

describe('typing next to a dial', () => {
  it('goes to the nearest stop', () => {
    expect(typed({ value: 2, min: 1, max: 5, step: 1 }, '3.7')).toBe(4);
    expect(typed({ value: 60, min: 40, max: 100, step: 5 }, '72')).toBe(70);
    expect(typed({ value: 0.08, min: 0.05, max: 0.12, step: 0.0025, unit: 'pct' }, '8.3%')).toBe(0.0825);
    expect(typed({ value: -2, min: -5, max: 5, step: 0.5 }, '-1.3')).toBe(-1.5);
  });
  it('stays between the two ends, and on a stop there as well', () => {
    expect(typed({ value: 2, min: 1, max: 5, step: 1 }, '400')).toBe(5);
    expect(typed({ value: 2, min: 1, max: 5, step: 1 }, '0')).toBe(1);
    expect(typed({ value: 10, min: 0, max: 100, step: 30 }, '99')).toBe(90);
  });
  it('leaves the dial alone when it is not a number', () => expect(typed({ value: 2, min: 1, max: 5, step: 1 }, 'three')).toBeNull());
});
