// @vitest-environment happy-dom
/** Regression tests for keys-13, keys-21, and keys-22. */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { me, setCatalog, store } from '~/core/app';
import { pack, type Attempt } from '~/core/mastery';
import { dayOf, setClock } from '~/core/time';
import { skill } from '~/core/skills';
import { Progress } from '~/progress/Progress';
import { Statement } from '~/ui/Statement';
import { TaskView } from '~/ui/task/TaskView';
import { AT, CATALOG, PEOPLE } from '../progress/made';

vi.mock('node:fs', async (real) => { const fs = await real<typeof import('node:fs')>(); return { ...fs, readFileSync: (p: string | URL, how: 'utf8') => fs.readFileSync(typeof p !== 'string' && p.protocol === 'http:' ? `.${p.pathname}` : p, how) }; });
vi.mock('~/generated/catalog', () => ({ rows: [], lessonList: [{ id: 'acct.link', title: 'How the three statements link', blurb: 'One change, three places.', minutes: 6 }] }));

beforeEach(async () => { await store.startOver(); setClock(AT); setCatalog(CATALOG); me.set({ start: 'some', also: [], askSure: true, silent: false, minutes: 5 }); window.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {}; });
afterEach(() => { cleanup(); setClock(null); });

describe('D1 UI and keyboard repairs', () => {
  it('keys-13: Enter on the last blank statement line moves focus to the first enabled footer button', () => {
    const task = {
      id: 'd1-flow',
      item: 'd:acct.wc/test:1',
      kind: 'flow' as const,
      title: 'Test flow',
      prompt: 'Walk it through.',
      skills: ['acct.wc' as const],
      level: 1 as const,
      asks: 4 as const,
      unit: 'usdm' as const,
      lines: [
        { id: 'rev', part: 'is' as const, label: 'Revenue', ask: true, answer: 0 },
        { id: 'def', part: 'bs' as const, label: 'Deferred revenue', ask: true, answer: 0 },
      ],
      solution: { answer: '0', steps: [] },
    };
    const view = render(<TaskView task={task} id="k13" askSure onResult={() => {}} />);
    const inputs = [...view.container.querySelectorAll('input')];
    const lastInput = inputs.at(-1)!;
    lastInput.focus();
    fireEvent.keyDown(lastInput, { key: 'Enter' });
    expect(document.activeElement).not.toBe(lastInput);
    expect(document.activeElement?.tagName).toBe('BUTTON');
    expect((document.activeElement as HTMLButtonElement).disabled).toBe(false);
  });

  it('keys-22: Progress Raise buttons include the skill name in aria-label', () => {
    const docs: Record<string, Record<string, [number, unknown]>> = {};
    PEOPLE['a week'].forEach((a: Attempt, i: number) => {
      const at = Math.floor(a.at), day = dayOf(at), name = `log-${day}`;
      (docs[name] ??= {})[`${at.toString(36)}.${i.toString(36)}`] = [at, pack({ ...a })];
    });
    store.restore({ app: 'bullpen', docs });
    const view = render(<Progress />);
    const raiseButtons = [...view.container.querySelectorAll('.raise li button')].filter((b) => !b.classList.contains('raise-name'));
    expect(raiseButtons.length).toBeGreaterThan(0);
    for (const b of raiseButtons) {
      const label = b.getAttribute('aria-label') ?? '';
      expect(label.length).toBeGreaterThan(10);
      expect(label).not.toBe('Practice');
    }
    const firstPractice = view.container.querySelector('.raise li .btn')!;
    const firstName = view.container.querySelector('.raise li .raise-name')!.textContent!.trim();
    expect(firstPractice.getAttribute('aria-label')).toContain(firstName);
  });
});
