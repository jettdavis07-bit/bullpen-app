// @vitest-environment happy-dom
/** The interview screens, drawn the way a person meets them: on a page of its own, where there is no Claude at all, and inside Claude on a day when it does not answer. */
import { cleanup, render, waitFor } from '@testing-library/preact';
import type { FunctionComponent } from 'preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ai, findClaude } from '~/core/ai';
import { dates, me, setCatalog, store } from '~/core/app';
import { forgetPlatform } from '~/core/platform';
import { go } from '~/core/router';
import { setClock } from '~/core/time';
import { Camera } from '~/interview/CameraScreen';
import { days, newDay, seatPlan } from '~/interview/day';
import { Debrief } from '~/interview/Debrief';
import { Interviews } from '~/interview/Interviews';
import { Room } from '~/interview/RoomScreen';
import { gather, next } from '~/interview/script';
import { EMPTY, stories } from '~/interview/stories';
import { Stories } from '~/interview/StoriesScreen';
import { Superday } from '~/interview/Superday';
import { file, live, newTape, planFor } from '~/interview/tape';
import type { Item, Tape, Turn } from '~/interview/types';
import { Preferences } from '~/settings/Preferences';
import { all, button, links, press, reads, sentences, speaks, words } from '../firms/page';
import { CATALOG } from '../progress/made';
import { bank } from './bank';

// The text checker looks its glossary up next to itself, and in a test with a page that place turns into http://localhost:3000/docs/terms.md.
vi.mock('node:fs', async (real) => { const fs = await real<typeof import('node:fs')>(); return { ...fs, readFileSync: (p: string | URL, how: 'utf8') => fs.readFileSync(typeof p !== 'string' && p.protocol === 'http:' ? `.${p.pathname}` : p, how) }; });
vi.mock('~/interview/start', async (real) => ({ ...(await real<object>()), loadBank: async () => bank }));

const NOW = new Date(2026, 11, 30, 10).getTime(), G = globalThis as { claude?: unknown };
/** Where the page is open: on its own, or inside Claude with nobody answering. */
const PLACES = { 'on a page of its own': undefined, 'inside Claude, with no answer': { use: async () => null } };

beforeEach(async () => {
  await store.startOver(); setClock(NOW); setCatalog(CATALOG); me.set({ name: 'Sam', start: 'some', also: [], minutes: 5, silent: false, since: NOW });
  window.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {};
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; }; HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
});
afterEach(() => { cleanup(); setClock(null); delete G.claude; forgetPlatform(); });

const SCREENS = { interviews: Interviews, interview: Room, debrief: Debrief, camera: Camera, superday: Superday, stories: Stories, preferences: Preferences } satisfies Record<string, FunctionComponent>;
async function open(name: keyof typeof SCREENS, arg?: string): Promise<string> {
  cleanup();
  go(name, arg, { replace: true });
  const One = SCREENS[name];
  render(<One />);
  await waitFor(() => { expect(all('h1').length).toBeGreaterThan(0); expect(document.querySelector('.waiting')).toBeNull(); });
  return words(document.body);
}
const check = (where: string): void => { reads(where, /^“|marker/); sentences(document.body, /marker/, 8, 'blockquote'); speaks(where); links(where); };

/** What a person said to one question, marked or not. */
const said = (item: Item, score: number | null): Turn => ({
  item, score: item.slot === 'ask' ? null : score, seconds: 60,
  lines: [{ by: 'them', as: 'ask', text: item.ask }, { by: 'you', as: 'answer', text: `marker for ${item.id.replace(/\W/g, ' ')}, said in one breath and then explained a little more`, ms: 30_000, spoken: true, ...(score == null ? {} : { marks: { hit: item.points.slice(0, score > 0.5 ? 3 : 1).map((p) => p.id), score, by: 'claude' as const } }) }],
});
function held(score: number | null, o: Partial<Tape> = {}, plan = planFor({ who: 'dana', kind: 'first', minutes: 10, seed: 7 })): Tape {
  const pool = gather(plan, bank), turns: Turn[] = [];
  for (let n = 0; n < 40; n++) { const x = next(plan, pool, turns); if (x.done) break; turns.push(said(x.item, score)); }
  return { ...newTape(plan, 'talk', score != null), turns, clock: turns.length * 60, ended: 'finished', ...o };
}

for (const [place, claude] of Object.entries(PLACES)) {
  describe(place, () => {
    const alone = !claude;
    beforeEach(async () => { if (claude) G.claude = claude; forgetPlatform(); await findClaude(); expect(ai.get()).toBe('off'); });

    it('offers an interview that needs nobody', async () => {
      const t = await open('interviews');
      check('interviews');
      expect(t).toMatch(/asks from a written list\. You answer out loud, or type, and mark your own answers at the end\./);
      expect(t.includes('Claude is not here')).toBe(!alone);
      expect(t).not.toMatch(/writes the questions/);
    });
    it('lists what is behind them, and knows about the interview that is coming', async () => {
      await file(held(0.9)); await file(held(0.3)); await file(held(null));
      dates.put('d1', { kind: 'interview', title: 'Interview', day: '2027-01-04' });
      const t = await open('interviews');
      check('interviews with a past');
      expect(all('.iv-past tbody tr')).toHaveLength(3);
      expect(t).toMatch(/Your interview is on Monday/);
      if (alone) expect(t).not.toMatch(/Claude/);
    });
    it('sits them down with a question they can answer by typing', async () => {
      live.set({ tape: newTape(planFor({ who: 'theo', kind: 'first', minutes: 10, seed: 3 }), 'talk', false), draft: '' });
      go('interview', undefined, { replace: true });
      render(<Room />);
      await waitFor(() => expect(all('textarea')).toHaveLength(1));
      speaks('the room');
      expect(words(document.body)).toMatch(/Walk me through your resume/);
      expect(words(document.body)).not.toMatch(/Claude/);
    });
    it('asks them to mark what nobody has marked, and says why', async () => {
      const t = held(null), open1 = t.turns.filter((x) => x.item.slot !== 'ask').length;
      await file(t);
      const text = await open('debrief', t.id);
      check('a report with nothing marked');
      expect(text).toContain('Your answers still need marking.');
      expect(text).toContain(alone ? `Here you judge ${t.turns.length} answers yourself.` : `Nobody has judged ${t.turns.length} answers yet, because Claude was not there.`);
      expect(open1).toBeGreaterThan(4);
      if (alone) expect(text).not.toMatch(/Claude/);
      press(button(/^Mark \d+ answers$/));
      await waitFor(() => expect(all('input[type=checkbox]').length).toBeGreaterThan(0));
      speaks('marking'); expect(words(document.body)).not.toMatch(/Claude/);
    });
    it('writes a report on one that went well and on one that did not', async () => {
      for (const score of [0.95, 0.2]) {
        const t = held(score);
        await file(t);
        const text = await open('debrief', t.id);
        check(`a report at ${score}`);
        expect(text).not.toMatch(/still need marking|undefined|NaN/);
        if (alone) expect(text).not.toMatch(/Claude/);
      }
    });
    it('says so when the conversation is somewhere else', async () => {
      const text = await open('debrief', 'iv-nowhere');
      expect(text).toContain('The conversation is not on this device.');
      speaks('a report that is missing');
    });
    it('runs a superday from the paper to the evening', async () => {
      expect(await open('superday')).toMatch(/^One day, all four of them\.|Superday/);
      check('the first page of a superday');
      const day = newDay('short', NOW, { seed: 5 }), id = 'sd1';
      days.put(id, day);
      expect(await open('superday')).toMatch(/is first\./);
      check('before the first one');
      const tapes: Tape[] = [];
      for (const who of day.order) { const t = held(null, { mode: 'superday', day: id, at: NOW + tapes.length }, planFor({ ...seatPlan(day, who, tapes, { fit: [], energy: false }), seed: 11 + tapes.length })); tapes.push(t); await file(t); }
      const text = await open('superday');
      check('the evening');
      expect(text).toContain('Mark your answers, and they can decide.');
      expect(text).toContain(alone ? 'Here you mark your own answers. Each question shows' : 'Claude was not there to mark them, so you do it. Each question shows');
      if (alone) expect(text).not.toMatch(/Claude/);
    });
    it('sets up the camera page', async () => {
      const text = await open('camera');
      check('the camera');
      expect(button(/^Start with the camera$/)).toBeTruthy(); expect(button(/^Start without it$/)).toBeTruthy();
      expect(text).not.toMatch(/Claude/);
    });
    it('keeps their stories without offering what it cannot do', async () => {
      expect(await open('stories')).not.toMatch(/Claude/);
      check('no stories yet');
      stories.put('s1', { ...EMPTY, title: 'The food bank', what: 'marker one two three four five', task: 'marker six seven eight nine', did: 'marker ten eleven twelve thirteen fourteen fifteen sixteen seventeen', result: 'marker we fed ninety families', learned: 'marker ask the driver first', themes: ['lead'] as never, at: NOW });
      expect(await open('stories')).toContain('The food bank'); check('one story');
      const page = await open('stories', 's1');
      speaks('the page of a story');
      if (alone) expect(page).not.toMatch(/Claude/);
    });
    it('says in Preferences where the work is kept', async () => {
      const text = await open('preferences');
      check('preferences');
      expect(text).toContain(alone ? 'Your work is saved in this browser and nowhere else.' : 'It joins your Claude account when this page can reach it.');
      expect(text).toContain(alone ? 'Same as this device' : 'Same as Claude');
      if (alone) expect(text).not.toMatch(/Claude/);
    });
  });
}
