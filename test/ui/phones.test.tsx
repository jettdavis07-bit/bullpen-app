// @vitest-environment happy-dom
/** Phone and input regressions (H4). */
import { readFileSync } from 'node:fs';
import { cleanup, render } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AiError } from '~/core/ai';
import { check } from '~/core/check';
import { build } from '~/core/exercise';
import { remember, setCatalog, store } from '~/core/app';
import { readCatalog } from '~/core/catalog';
import { go, router } from '~/core/router';
import { drills as discountDrills } from '~/drills/dcf/discount';
import { rows } from '~/generated/catalog';
import { setRun } from '~/practice/run';
import { SkillPage } from '~/practice/SkillPage';
import { Progress } from '~/progress/Progress';
import { lookBack } from '~/progress/week';
import { Today } from '~/today/Today';
import { Welcome } from '~/today/Welcome';
import { EstimateAnswer } from '~/ui/task/answers';
import { keypad } from '~/ui/pad';
import { ready } from '~/ui/task/types';
import { answer, AT, HAS } from '../progress/made';
import { think } from '~/core/mastery';
import { readiness } from '~/core/mastery';
import { all, button, press, words } from '../firms/page';

vi.mock('node:fs', async (real) => { const fs = await real<typeof import('node:fs')>(); return { ...fs, readFileSync: (p: string | URL, how: 'utf8') => fs.readFileSync(typeof p !== 'string' && p.protocol === 'http:' ? `.${p.pathname}` : p, how) }; });

const catalog = readCatalog(rows);
beforeEach(async () => { await store.startOver(); setCatalog(catalog); setRun(null); window.scrollTo = () => {}; });
afterEach(() => { cleanup(); });

describe('H4 phone fixes', () => {
  it('phone-1: reserves space for the on-screen number pad when scrolling a field into view', () => {
    const css = readFileSync('src/ui/rich.css', 'utf8');
    expect(css).toMatch(/\.pad-up\s*\{[^}]*scroll-padding-block-end:\s*250px/);
  });

  it('phone-7: ignores a second decimal point in the same number on the keypad', () => {
    const input = document.createElement('input');
    document.body.append(input);
    keypad.open(input, { unit: 'usdm', label: 'NPV' });
    keypad.press('2'); keypad.press('7'); keypad.press('.'); keypad.press('.'); keypad.press('6');
    expect(input.value).toBe('27.6');
    input.remove();
  });

  it('phone-7 / keys-24: refuses to enable Check when a filled number field cannot be read', () => {
    const task = { kind: 'number' as const, prompt: '', solution: { answer: '', steps: [] }, fields: [{ id: 'a', label: 'A', unit: 'usdm' as const, answer: 10 }] };
    expect(ready(task, { kind: 'number', values: { a: '27..6' } })).toBe(false);
    expect(ready(task, { kind: 'number', values: { a: 'abc' } })).toBe(false);
    expect(ready(task, { kind: 'number', values: { a: '3,10x' } })).toBe(false);
    expect(ready(task, { kind: 'number', values: { a: '27.6' } })).toBe(true);
    const est = { kind: 'estimate' as const, prompt: '', solution: { answer: '', steps: [] }, label: 'E', unit: 'usdm' as const, answer: 10, factor: 1.1 };
    expect(ready(est, { kind: 'estimate', value: 'abc' })).toBe(false);
    expect(ready(est, { kind: 'estimate', value: '10' })).toBe(true);
    render(<EstimateAnswer task={est} value={{ kind: 'estimate', value: '0' }} onChange={() => {}} verdict={null} onSubmit={() => {}} onLast={() => {}} seed={1} />);
    expect(words(document.querySelector('.field-problem'))).toBe('Enter a positive number.');
    cleanup();
    render(<EstimateAnswer task={est} value={{ kind: 'estimate', value: '-5' }} onChange={() => {}} verdict={null} onSubmit={() => {}} onLast={() => {}} seed={1} />);
    expect(words(document.querySelector('.field-problem'))).toBe('Enter a positive number.');
  });

  it('phone-4: puts the Next button before the decorative name plate on step 0 of Welcome', () => {
    render(<Welcome />);
    const form = document.querySelector('.welcome-in')!;
    const btn = button(/^Next$/, form)!;
    const plate = form.querySelector('.glass, .glass-plain')!;
    expect(Boolean(btn.compareDocumentPosition(plate) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  });

  it('phone-22: scales the Welcome title down for 360px phones', () => {
    const css = readFileSync('src/today/today.css', 'utf8');
    expect(css).toMatch(/\.welcome h1\s*\{[^}]*clamp\(min\(/);
  });

  it('phone-9: does not show a checkmark for a drill whose last answer was wrong', async () => {
    const d = catalog.find((c) => c.type === 'drill' && c.skills[0] === 'acct.wc' && c.level === 1)!;
    remember({ ex: { item: d.item, skills: [...d.skills], level: d.level }, seed: 1, verdict: { score: 0, right: false }, ms: 10_000, where: 'session' });
    go('skill', 'acct-wc');
    render(<SkillPage />);
    const b = all('.drill-levels button').find((x) => x.getAttribute('aria-label')?.startsWith(`${d.name}, warm-up`))!;
    expect(b.querySelector('svg')).toBeNull();
    expect(b.getAttribute('aria-label')).toContain('tried before');
  });

  it('phone-25a: uses singular "1 time in 10" on SkillPage', () => {
    const d = catalog.find((c) => c.type === 'drill' && c.skills[0] === 'acct.wc' && c.level === 1)!;
    for (let i = 0; i < 8; i++) remember({ ex: { item: d.item, skills: [...d.skills], level: d.level }, seed: i, verdict: { score: 0, right: false }, ms: 10_000, where: 'session' });
    go('skill', 'acct-wc');
    render(<SkillPage />);
    expect(words(document.body)).not.toMatch(/\b1 times in 10\b/);
  });

  it('phone-13: Progress offers Carry on when a session is open', () => {
    setRun({ id: 'r1', where: 'session', lines: [{ item: catalog[0].item, seed: 1, why: 'pick', score: 1 }, { item: catalog[1].item, seed: 2, why: 'pick' }, { item: catalog[2].item, seed: 3, why: 'pick' }], at: 1, title: 'Warm-up' });
    render(<Progress />);
    expect(button(/^Carry on, 2 left$/)).toBeTruthy();
    press(button(/^Carry on, 2 left$/));
    expect(router.get().screen).toBe('session');
  });

  it('phone-12 and phone-14: Today counts down remaining answers and hides plan line while a session is open', () => {
    for (let i = 0; i < 7; i++) remember({ ex: { item: catalog[i % catalog.length].item, skills: [...catalog[i % catalog.length].skills], level: 1 }, seed: i, verdict: { score: 1, right: true }, ms: 10_000, where: 'session' });
    setRun({ id: 'r1', where: 'session', lines: [{ item: catalog[0].item, seed: 1, why: 'pick', score: 1 }, { item: catalog[1].item, seed: 2, why: 'pick' }, { item: catalog[2].item, seed: 3, why: 'pick' }], at: 1, title: 'Warm-up' });
    render(<Today />);
    expect(words(document.querySelector('.hero-sub'))).toMatch(/13 more answers/);
    expect(document.querySelector('.hero-plan')).toBeNull();
  });

  it('phone-16: says "not fully right" instead of "missed" when most non-right attempts scored at least half', () => {
    const xs = [
      ...Array.from({ length: 5 }, (_, i) => ({ ...answer('d:acct.is/one:1', 1 - i / 100, false), score: 0.6 })),
    ];
    const m = think(xs, { at: AT, start: 'some' });
    const r = lookBack(m, readiness(m), { start: 'some', also: [] }, [], HAS)!;
    expect(r.says.join(' ')).toContain('not fully right');
    expect(r.says.join(' ')).not.toContain('five of five missed');
  });

  it('phone-18: names the simple-discount mistake on one-year NPV drills', () => {
    const d = discountDrills.find((x) => x.id === 'dcf.discount/npv')!;
    let found = false;
    for (let seed = 1; seed < 200 && !found; seed++) {
      const ex = build(d, seed, 1);
      if (ex.kind !== 'number' || !ex.prompt.includes('in one year')) continue;
      const m = /\$(\d+(?:\.\d+)?)m in one year.*?(?:earn|want) (\d+(?:\.\d+)?)%/.exec(ex.prompt);
      if (!m) continue;
      const gets = +m[1], rate = +m[2] / 100;
      const v = check(ex, { kind: 'number', values: { back: String(gets * (1 - rate)), npv: '0' } });
      expect(v.marks[0].note).toMatch(/Dividing by 1\./);
      found = true;
    }
    expect(found).toBe(true);
  });

  it('phone-20: lesson rows keep three columns on narrow phones', () => {
    const css = readFileSync('src/practice/practice.css', 'utf8');
    expect(css).toMatch(/\.skill-row\.lesson-row\s*\{[^}]*minmax\(0,\s*1fr\)\s+auto\s+auto/);
  });

  it('phone-25e: invalid_json error in ai.ts does not say "Try again." before "Mark it yourself"', () => {
    const src = readFileSync('src/core/ai.ts', 'utf8');
    expect(src).not.toMatch(/invalid_json:\s*'[^']*Try again\./);
    expect(new AiError('invalid_json', 'The answer came back garbled.').say).not.toContain('Try again');
  });
});
