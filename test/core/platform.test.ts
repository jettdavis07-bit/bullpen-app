import { afterEach, describe, expect, it, vi } from 'vitest';
import { framed, keepHere } from '~/core/platform';

/** A browser that has agreed before, or answers a question, and counts how often it was asked. */
const browser = (before: boolean, answer: boolean | Error) => {
  const persist = vi.fn(async () => { if (answer instanceof Error) throw answer; return answer; });
  vi.stubGlobal('navigator', { storage: { persisted: async () => before, persist } });
  return persist;
};
afterEach(() => vi.unstubAllGlobals());

describe('asking the browser to keep what is saved', () => {
  it('asks once, and says what came of it', async () => {
    const yes = browser(false, true);
    expect(await keepHere()).toBe(true); expect(yes).toHaveBeenCalledTimes(1);
    const no = browser(false, false);
    expect(await keepHere()).toBe(false); expect(no).toHaveBeenCalledTimes(1);
  });
  it('does not ask again once the browser has agreed', async () => {
    const asked = browser(true, false);
    expect(await keepHere()).toBe(true); expect(asked).not.toHaveBeenCalled();
  });
  it('leaves it alone inside Claude, where the account has a second copy', async () => {
    const asked = browser(false, true);
    vi.stubGlobal('claude', { use: async () => null });
    expect(framed()).toBe(true); expect(await keepHere()).toBe(false); expect(asked).not.toHaveBeenCalled();
  });
  it('gets by without it: an old browser, a refusal, no browser at all', async () => {
    browser(false, new Error('not here'));
    expect(await keepHere()).toBe(false);
    vi.stubGlobal('navigator', { storage: {} });
    expect(await keepHere()).toBe(false);
    vi.stubGlobal('navigator', {});
    expect(await keepHere()).toBe(false);
    vi.stubGlobal('navigator', undefined);
    expect(await keepHere()).toBe(false);
  });
});
