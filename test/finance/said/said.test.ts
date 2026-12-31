/**
 * Every kind of sentence the engines can say, kept in the text files beside this test.
 *
 * When one of these fails, an engine says something new. Read the difference: is each sentence true for the numbers above it? If so, run
 * `npx vitest run test/finance/said -u` and commit the text file with your change. To cover a new sentence, add a line to the .json file.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tell, tellEvents, type Case } from './tell';

describe('what the engines say', () => {
  it.each(['credit', 'energy', 'lbo', 'merger', 'sectors', 'startup', 'value'])('%s', async (area) => {
    const cases = JSON.parse(readFileSync(new URL(`./${area}.json`, import.meta.url), 'utf8')) as Case[];
    await expect(await tell(cases)).toMatchFileSnapshot(`./${area}.txt`);
  });
  it('accounting events', async () => { await expect(tellEvents()).toMatchFileSnapshot('./events.txt'); });
});
