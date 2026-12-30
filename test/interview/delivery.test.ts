import { describe, expect, it } from 'vitest';
import { deliver, fillers, hedges, pieces, SOON, wordsBefore, type Piece } from '~/interview/delivery';
import { countWords } from '~/interview/marks';
import type { Item, Line, Turn } from '~/interview/types';
import { questions } from './bank';

const wacc = questions.find((q) => q.id === 'dcf.wacc-01')!, item = { ask: wacc.ask, points: wacc.points, good: wacc.short };
const piece = (said: string, o: Partial<Piece> = {}): Piece => ({ said, slot: 'tech', expect: 45, main: true, spoken: true, item, ...o });
const measure = (xs: Piece[], id: string) => deliver(xs).measures.find((m) => m.id === id);

describe('counting', () => {
  // Counted by hand, word by word.
  const rambling = 'So, um, basically it was, like, you know, a blended rate, I think, and, uh, it is kind of the average that, I mean, investors want, right?';
  it('finds the filler words that are really filler', () => {
    expect(fillers([rambling])).toEqual(expect.arrayContaining([{ word: 'um', n: 2 }, { word: 'basically', n: 1 }, { word: 'like', n: 1 }, { word: 'you know', n: 1 }, { word: 'I mean', n: 1 }, { word: 'right?', n: 1 }]));
    expect(fillers([rambling]).reduce((a, x) => a + x.n, 0)).toBe(7);
  });
  it('leaves the same words alone when they mean something', () => {
    expect(fillers(['I would like to work with companies like this. You know what it is like when you know the business. Is that right? It looks like a pipe.'])).toEqual([]);
    expect(hedges(['What kind of company is it? It is a kind of loan, and that sort of loan is common.'])).toEqual([]);
  });
  it('finds hedging', () => {
    expect(hedges([rambling])).toEqual([{ word: 'I think', n: 1 }, { word: 'kind of', n: 1 }]);
    expect(hedges(['I guess it is probably about ten, maybe eleven, or something like that. I am not really sure.'])).toEqual(expect.arrayContaining([{ word: 'I guess', n: 1 }, { word: 'probably', n: 1 }, { word: 'maybe', n: 1 }, { word: 'or something', n: 1 }, { word: 'not sure', n: 1 }]));
  });
});

describe('pace and length', () => {
  const fifty = Array.from({ length: 50 }, () => 'word').join(' ');
  it('is words over minutes, spoken answers only', () => {
    // 100 words in 40 seconds is 150 a minute. The typed answer does not count.
    expect(deliver([piece(fifty, { ms: 20_000 }), piece(fifty, { ms: 20_000 }), piece(fifty, { ms: 200_000, spoken: false })]).wpm).toBe(150);
    expect(measure([piece(fifty, { ms: 20_000 }), piece(fifty, { ms: 20_000 })], 'pace')?.state).toBe('good');
    // 100 words in 30 seconds is 200 a minute.
    expect(measure([piece(fifty, { ms: 15_000 }), piece(fifty, { ms: 15_000 })], 'pace')).toMatchObject({ value: '200 words a minute', state: 'fix' });
    // 100 words in a minute.
    expect(measure([piece(fifty, { ms: 30_000 }), piece(fifty, { ms: 30_000 })], 'pace')?.state).toBe('watch');
  });
  it('says nothing about pace when there is too little to go on, or everything was typed', () => {
    expect(deliver([piece('It is ten.', { ms: 2000 })]).wpm).toBeNull();
    expect(measure([piece(fifty, { spoken: false, ms: 60_000 })], 'pace')).toBeUndefined();
  });
  it('holds each answer against what was asked', () => {
    // Asked for 45 seconds: 100 seconds is long (2.2 times), 50 is fine.
    const long = piece(fifty, { ms: 100_000 }), fine = piece(fifty, { ms: 50_000 });
    expect(measure([long, long, fine], 'length')).toMatchObject({ value: '2 of 3 ran long', line: 'The longest ran about 1:40 on a question that needs 0:45.', state: 'fix' });
    expect(measure([fine, fine, fine, fine, long], 'length')).toMatchObject({ value: '4 of 5 about right', state: 'good' });
    // Typed: 240 words would take 100 seconds to say.
    expect(deliver([piece(Array(240).fill('word').join(' '), { spoken: false })]).long).toBe(1);
    // Follow-ups and their own questions are not held to it.
    expect(deliver([{ ...long, main: false }, { ...long, slot: 'ask' }]).long).toBe(0);
  });
});

describe('answer first', () => {
  it('counts the words before the first one that belongs to the answer', () => {
    // "Weighted" is the first word that is in the answer and not in the question.
    expect(wordsBefore('It is the weighted average of the cost of debt and equity', item)).toBe(3);
    expect(wordsBefore('That is a great question, so let me think about how I want to put this for a second, because I have seen it done in different ways, but it is the weighted average', item)).toBeGreaterThan(SOON);
    expect(wordsBefore('I like dogs', item)).toBeNull();
  });
  it('reports how often', () => {
    const late = piece('That is a great question, so let me think about how I want to put this for a second, because I have seen it done in different ways, but it is the weighted average of both'), soon = piece('The weighted average cost of debt and equity, after tax');
    expect(deliver([late, soon, soon, soon]).first).toEqual({ yes: 3, of: 4 });
    expect(measure([late, late, soon], 'first')).toMatchObject({ value: '1 of 3', state: 'fix' });
  });
});

describe('"we" and "I"', () => {
  // By hand: I'm, my, I = 3; We, our, us, we, we, our = 6.
  const group = "We ran a pitch contest and our team did well. The judges asked us about the model and we answered. I'm proud of my part in it, though we split the work evenly and I checked the last page before our deadline that same evening.";
  it('counts both, in stories only', () => {
    const d = deliver([piece(group, { slot: 'story', expect: 90 })]);
    expect([d.i, d.we]).toEqual([3, 6]);
    expect(d.measures.find((m) => m.id === 'we')).toMatchObject({ value: '3 and 6', state: 'fix' });
    expect(measure([piece(group)], 'we')).toBeUndefined();
  });
});

describe('from an interview to its pieces', () => {
  it('takes the first real answer as the main one and leaves out silence', () => {
    const you = (text: string): Line => ({ by: 'you', as: 'answer', text, spoken: true, ms: 9000 }), they: Line = { by: 'them', as: 'follow', text: 'Why?' }, t = { item: { ...item, slot: 'tech', expect: 45 } as Item, lines: [they, you('I do not know'), they, you('It is the weighted average cost of capital.'), they, you('Because interest saves tax.')], score: null, seconds: 0 } as Turn;
    expect(pieces([t]).map((p) => [p.said, p.main, p.expect])).toEqual([['It is the weighted average cost of capital.', true, 45], ['Because interest saves tax.', false, 25]]);
  });
  it('has nothing to say about an interview with nothing in it', () => expect(deliver([]).measures).toEqual([]));
  it('counts words the way a person would', () => expect(countWords("It's $7.5 million, i.e. three-quarters of P&L.")).toBe(8));
});
