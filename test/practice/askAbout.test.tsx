// @vitest-environment happy-dom
/** Regression test for rough-19: Stop must abort once, restore the question, and never submit Ask again. */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { forgetPlatform, type Sample } from '~/core/platform';
import type { Exercise } from '~/core/exercise';
import { AskAbout } from '~/practice/AskAbout';
import type { Result } from '~/ui/task/TaskView';

const sampleExercise: Exercise = {
  id: 'test:rough-19',
  item: 'test:rough-19',
  title: 'Depreciation and cash',
  seconds: 45,
  skills: ['acct.link'],
  level: 1,
  kind: 'choice',
  prompt: 'What happens to cash when depreciation rises by $10m?',
  options: [
    { text: 'Cash rises by $2.5m.', correct: true, why: 'The tax shield saves $2.5m.' },
    { text: 'Cash falls by $10m.', correct: false, why: 'Depreciation is non-cash.' },
  ],
  solution: {
    answer: 'Cash rises by $2.5m.',
    steps: [{ say: 'Taxes fall by $2.5m.' }],
  },
};

const wrongResult: Result = {
  response: { kind: 'choice', picked: [1] },
  verdict: { score: 0, right: false, headline: 'Not quite.', marks: [{ at: 'choice', ok: false, want: 'Cash rises by $2.5m.' }] },
  ms: 1000,
  hints: 0,
};

let calls = 0;

beforeEach(() => {
  calls = 0;
  forgetPlatform();
  const sample: Sample = Object.assign(
    (_input: unknown, o?: { signal?: AbortSignal }) => {
      calls++;
      return new Promise<never>((_resolve, reject) => {
        if (o?.signal?.aborted) {
          reject({ code: 'cancelled' });
          return;
        }
        o?.signal?.addEventListener('abort', () => reject({ code: 'cancelled' }), { once: true });
      });
    },
    {
      json: async () => { throw new Error('unused'); },
      limits: async () => ({ maxPromptBytes: 100_000 }),
    },
  );
  (globalThis as { claude?: unknown }).claude = {
    use: async (name: string) => (name === 'sample' ? sample : null),
  };
});

afterEach(() => {
  cleanup();
  forgetPlatform();
  delete (globalThis as { claude?: unknown }).claude;
});

describe('AskAbout Stop button (rough-19)', () => {
  it('stops a hanging request with one click, sends no second request, restores the question and Ask button', async () => {
    const { getByRole, queryByRole } = render(<AskAbout ex={sampleExercise} r={wrongResult} />);

    fireEvent.click(getByRole('button', { name: 'Where did I go wrong?' }));
    await waitFor(() => expect(calls).toBe(1));

    const stopBtn = getByRole('button', { name: 'Stop' });
    expect(stopBtn.getAttribute('type')).toBe('button');

    fireEvent.click(stopBtn);

    await waitFor(() => {
      expect(getByRole('button', { name: 'Ask' })).toBeTruthy();
      expect(queryByRole('button', { name: 'Stop' })).toBeNull();
    });

    const box = getByRole('textbox', { name: 'Your question' }) as HTMLTextAreaElement;
    expect(box.value).toBe('Where did I go wrong?');
    expect(calls).toBe(1);
    const askBtn = getByRole('button', { name: 'Ask' });
    expect(askBtn).not.toBe(stopBtn);
  });
});
