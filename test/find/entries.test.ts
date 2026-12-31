import { describe, expect, it } from 'vitest';
import { glossary } from '~/content/glossary';
import { readCatalog, type CatalogItem } from '~/core/catalog';
import { placeOf } from '~/core/router';
import { screens as firms } from '~/firms/screens';
import { screens as dealScreens } from '~/deals/screens';
import { dealList, lessonList, modelList, rows } from '~/generated/catalog';
import { screens as interviews } from '~/interview/screens';
import { screens as keys } from '~/keys/screens';
import { screens as lessonScreens } from '~/learn/screens';
import { screens as models } from '~/models/screens';
import { screens as progress } from '~/progress/screens';
import { screens as puzzle } from '~/puzzle/screens';
import { screens as wordScreens } from '~/words/screens';
import { deals, lessons, look, models as modelEntries, pages, practice, skills, words, type Entry } from '~/find/entries';
import { problems } from '../helpers/text';

const started: CatalogItem[] = [], catalog = readCatalog(rows);
const all: Entry[] = [...pages, ...words(glossary), ...skills, ...lessons(lessonList), ...modelEntries(modelList), ...deals(dealList), ...practice(catalog, (c) => started.push(c))];
const ids = (q: string): string[] => look(all, q).map((e) => e.id), first = (q: string): string | undefined => ids(q)[0];

describe('find anything', () => {
  it('puts the word that was typed first', () => {
    expect(['net debt', 'Net Debt', 'nwc', 'ebitda', 'goodwill', 'wacc', 'accretion', 'covenant'].map(first)).toEqual(['word:net-debt', 'word:net-debt', 'word:net-working-capital', 'word:ebitda', 'word:goodwill', 'word:wacc', expect.stringMatching(/^word:accreti/), 'word:covenant']);
  });
  it('knows a page by what people call it', () => {
    expect(['mock interview', 'settings', 'dark mode', 'behavioral questions', 'glossary', 'mistakes', 'networking', 'puzzle', 'camera', 'excel', 'modeling test', 'shortcuts', 'keyboard', 'lessons'].map(first)).toEqual(['page:interviews', 'page:preferences', 'page:preferences', 'page:stories', 'page:words', 'page:missed', 'page:firms', 'page:puzzle', 'page:interviews', 'page:models', 'page:models', 'page:keys', 'page:keys', 'page:lesson']);
    expect(ids('modeling test')).toContain('model:acct.five-years'); expect(ids('balance sheet does not balance')[0]).toBe('model:acct.unbalanced');
  });
  it('knows a deal by its title and by its company', () => { expect(['deals', 'simulation', 'larch ridge', 'the name on the box'].map(first)).toEqual(['page:deals', 'page:deals', 'deal:studio', 'deal:name']); });
  it('brings both the topic and the place to write it down', () => { expect(ids('tell me about yourself')).toEqual(expect.arrayContaining(['skill:fit.story', 'page:stories'])); });
  it('forgives a typo', () => { expect(['goodwil', 'mock intervew', 'covenent'].map(first)).toEqual(['word:goodwill', 'page:interviews', 'word:covenant']); });
  it('finds questions by the words in them, and shows at most five', () => {
    const qs = look(all, 'depreciation goes up by').filter((e) => e.kind === 'question');
    expect(qs.length).toBeGreaterThan(0); expect(qs.length).toBeLessThanOrEqual(5);
    for (const q of qs) expect(q.name.toLowerCase()).toContain('depreciation');
    expect(look(all, 'debt').filter((e) => e.kind === 'question')).toHaveLength(5);
    expect(look(all, 'debt').length).toBeLessThanOrEqual(18);
  });
  it('brings the word, the topic and the lesson for one idea', () => { expect(new Set(look(all, 'goodwill').map((e) => e.kind))).toEqual(new Set(['word', 'skill', 'lesson', 'drill', 'question'])); });
  it('says nothing rather than something silly', () => { expect([ids(''), ids('   '), ids('zzxqv'), ids('?!')]).toEqual([[], [], [], []]); });
  it('is quick enough for every key pressed', () => {
    look(all, 'warm');
    const from = performance.now();
    for (const q of ['w', 'wo', 'wor', 'work', 'worki', 'workin', 'working', 'working c', 'working ca', 'working cap']) look(all, q);
    expect((performance.now() - from) / 10).toBeLessThan(60);
  });
  it('lists everything once, and every page leads somewhere', () => {
    expect(new Set(all.map((e) => e.id)).size).toBe(all.length);
    const there = new Set(['today', 'practice', 'preferences', ...[dealScreens, firms, interviews, keys, lessonScreens, models, progress, puzzle, wordScreens].flatMap(Object.keys)]);
    for (const p of pages) { expect(there.has(placeOf(`#${p.id.slice(5)}`).screen), p.id).toBe(true); expect(problems(`${p.note}`)).toEqual([]); }
  });
  it('starts the drill or the question that was picked', () => {
    look(all, 'what is goodwill').find((e) => e.kind === 'question')!.open();
    expect(started.at(-1)).toMatchObject({ type: 'question' }); expect(started.at(-1)!.name.toLowerCase()).toContain('goodwill');
  });
});
