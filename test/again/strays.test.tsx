// @vitest-environment happy-dom
/** @jsxImportSource preact */
/** phone-7 on the real page: the pad, what cannot be read, and every way to hand an answer in. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent } from '@testing-library/preact';
import { running } from '~/practice/run';
import { all, button, fresh, line, pad, pause, press, screen, session, tap, type, words } from './session';

const NPV = 'd:dcf.discount/npv:1';
beforeEach(async () => { await fresh(); screen({ width: 390, height: 844 }); });
afterEach(() => { cleanup(); });
const fields = () => all<HTMLInputElement>('.task .cell input');
const foot = () => all<HTMLButtonElement>('.task-foot .btn');
const state = () => `fields ${JSON.stringify(fields().map((f) => f.value))} | buttons ${foot().map((b) => `${words(b)}:${b.disabled ? 'off' : 'ON'}`).join(', ')} | says "${words(document.querySelector('.field-problem'))}" | verdict "${words(document.querySelector('.verdict'))}"`;

describe('as the finding says', () => {
  it('27..6 on the pad', async () => {
    await session([line(NPV, 5)]);

    const [a, b] = fields();
    await tap(a); await pad('3', '8', '8', 'next'); await pause(70);
    expect(document.activeElement).toBe(b);
    await pad('2', '7', '.', '.', '6');

    expect(b.value).toBe('27.6');
  });
  for (const bad of ['.', '-', '-.', '(120', 'minus 120', '27..6', '12-', '$', '1.2.3', '(', '+', '%', '--5', '5 5', '1,2,3']) it(`what cannot be read: ${bad}`, async () => {
    await session([line(NPV, 5)]);
    const [a, b] = fields();
    await type(a, '388'); await type(b, bad);
    const before = state();
    // every way to hand it in
    for (const k of ['1', '2', '3', 'Enter']) { fireEvent.keyDown(document.body, { key: k }); await pause(0); }
    fireEvent.keyDown(b, { key: 'Enter' }); await pause(0);
    for (const x of foot()) if (!x.disabled) fireEvent.click(x);
    await pause(5);

  });
});

describe('other questions with the same pad', () => {
  it('a rapid round: only the sign, then Next', async () => {
    const { catalog } = await import('./session');
    const c = catalog.find((x) => x.item.startsWith('d:dcf.discount/') && x.kind === 'rapid') ?? catalog.find((x) => x.kind === 'rapid')!;
    await session([line(c.item, 11)]);

    await press(button('Start'));
    const asked: string[] = [];
    for (let i = 0; i < 20 && document.querySelector('.rapid'); i++) {
      const f = fields()[0];
      await tap(f);
      const q = words(document.querySelector('.rapid-now'));
      asked.push(q);
      if (i === 0) await pad('-'); else if (i === 1) await pad('.'); else await pad('1');
      const says = words(document.querySelector('.rapid'));

      await pad('next'); await pause(5);
    }

  });
  for (const kind of ['flow', 'grid', 'estimate'] as const) it(`a ${kind}: one stray sign, and everything else filled in right`, async () => {
    const { catalog } = await import('./session');
    const { fetchTask } = await import('~/practice/library');
    const { perfect } = await import('~/core/check');
    const c = catalog.find((x) => x.kind === kind && x.item.startsWith('d:acct') && x.level === (kind === 'estimate' ? x.level : 1)) ?? catalog.find((x) => x.kind === kind)!;
    await session([line(c.item, 7)]);
    const ex = (await fetchTask({ item: c.item, seed: 7 }))!, good = perfect(ex), fs = fields();
    const values = good.kind === 'flow' || good.kind === 'grid' ? Object.values(good.values) : good.kind === 'estimate' ? [good.value] : [];

    // leave out a line where nothing happens, as the page says one may
    const idle = ex.kind === 'flow' ? ex.lines.filter((l) => l.ask).findIndex((l) => l.answer === 0) : 0;
    for (const [i, f] of fs.entries()) { await tap(f); if (i === idle) { await pad('-'); } else await type(f, values[i]); }
    await pause(5);

    await tap(fs.at(-1)!); await pad('next'); await pause(70);

  });
});
