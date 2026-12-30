import { afterEach, describe, expect, it } from 'vitest';
import { Rng } from '~/core/rng';
import { allStories, EMPTY, fits, gaps, grid, holes, isReady, missingParts, PARTS, pitch, PITCHES, pitchText, practiceTheme, preparedFor, readStory, secondsFor, stories, storyFor, storyWords, WORDS_90, type Story } from '~/interview/stories';
import { THEMES } from '~/interview/own';

const good: Story = {
  title: 'The food bank', what: 'Our food bank shift lost its organizer three days before Thanksgiving, with forty families on the list.', task: 'Somebody had to get forty boxes packed and out of the door.',
  did: 'I took the list and I called every volunteer that evening. I gave each of them one job in place of a schedule. Two dropped out, so I moved the packing to the night before, when more people were free, and I drove the last six boxes myself.',
  result: 'All forty boxes went out by noon.', learned: 'People say yes to a clear job much faster than to a general request.', themes: ['leadership', 'pressure'], at: 5,
};
afterEach(() => { stories.all().forEach((s) => stories.remove(s.id)); pitch.set({ story: ['', '', '', ''], why: ['', '', '', ''] }); });

describe('a story', () => {
  it('is ready when every part has something in it', () => {
    expect(isReady(good)).toBe(true);
    expect(missingParts(EMPTY)).toEqual(['what', 'task', 'did', 'result', 'learned']);
    expect(isReady({ ...good, learned: 'A lot.' })).toBe(false);
    expect(isReady({ ...good, title: ' ' })).toBe(false);
  });
  it('asks about exactly what is missing', () => {
    expect(holes(good)).toEqual([]);
    expect(holes({ ...good, result: 'It went well for everyone.' })).toEqual(['Is there a number or a fact that shows how it ended? How many, how much, how long?']);
    expect(holes({ ...good, did: 'We split the list and we called everyone. We gave each person one job, and our plan was to pack early. We drove the last boxes to the families ourselves on the day.' })).toEqual(['What did you do yourself? This part says "we" more often than "I".']);
    expect(holes({ ...good, what: 'A shift.' })[0]).toMatch(/^Where were you/);
    expect(holes({ ...good, did: 'I called people.' })[0]).toMatch(/step by step/);
    expect(holes({ ...good, learned: '' })[0]).toMatch(/^What do you do differently/);
    expect(holes({ ...good, did: `${good.did} `.repeat(6) }).at(-1)).toMatch(/Which part could a listener do without\?$/);
    expect(holes(EMPTY)).toHaveLength(4);
  });
  it('survives anything on the shelf', () => {
    expect(readStory(undefined)).toEqual(EMPTY);
    expect(readStory({ title: 4, what: null, themes: ['leadership', 'x', 7], at: 'now' })).toEqual({ ...EMPTY, themes: ['leadership'] });
  });
  it('fits 90 seconds at about 150 words a minute', () => {
    expect(secondsFor(WORDS_90)).toBe(90);
    expect([169, 170, 250, 251].map(fits)).toEqual(['short', 'right', 'right', 'long']);
    expect(PARTS.reduce((a, p) => a + p.words, 0)).toBeGreaterThanOrEqual(170);
    for (const p of Object.values(PITCHES)) expect(p.parts.reduce((a, x) => a + x.words, 0)).toBe(WORDS_90);
  });
});

describe('the grid', () => {
  it('shows what has a story and what does not', () => {
    const xs = [{ ...good, id: 'a' }, { ...good, id: 'b', themes: ['pressure' as const] }];
    expect(grid(xs).find((g) => g.id === 'pressure')?.stories).toEqual(['a', 'b']);
    expect(gaps(xs).map((g) => g.id)).toEqual(THEMES.map((t) => t.id).filter((t) => t !== 'leadership' && t !== 'pressure'));
    expect(gaps([])).toHaveLength(10);
  });
  it('practices mostly on questions there is a story for, and never the same one twice running', () => {
    const xs = [{ ...good, id: 'a' }], rng = new Rng(3), picks = Array.from({ length: 400 }, () => practiceTheme(xs, rng, 'pressure'));
    expect(picks).not.toContain('pressure');
    expect(picks.filter((t) => t === 'leadership').length).toBeGreaterThan(300);
    expect(new Set(picks).size).toBeGreaterThan(4);
    expect(new Set(Array.from({ length: 200 }, () => practiceTheme([], rng))).size).toBe(10);
  });
});

describe('what an interview can use', () => {
  it('finds the readiest story for a question, and the pitch for the two everyone gets', () => {
    stories.put('half', { ...good, title: 'Half', result: '', at: 1 }); stories.put('full', good);
    expect(allStories().map((s) => s.id)).toEqual(['half', 'full']);
    expect(storyFor('leadership')?.id).toBe('full');
    expect(storyFor('ethics')).toBeNull();
    expect(storyFor(undefined)).toBeNull();
    expect(preparedFor({ slot: 'story', ask: 'x', theme: 'pressure' })).toMatch(/^The food bank\. Our food bank shift/);
    expect(storyWords(good)).toBeGreaterThan(80);
    pitch.set({ story: ['I grew up on a farm.', ' ', 'I ran the books.', ''] });
    expect(pitchText(pitch.get(), 'story')).toBe('I grew up on a farm. I ran the books.');
    expect(preparedFor({ slot: 'open', ask: 'Tell me about yourself.' })).toBe('I grew up on a farm. I ran the books.');
    expect(preparedFor({ slot: 'why', ask: 'Why investment banking?' })).toBe('');
    expect(preparedFor({ slot: 'tech', ask: 'What is WACC?' })).toBe('');
  });
});
