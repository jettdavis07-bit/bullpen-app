// @vitest-environment happy-dom
/** The Practice page and the page of every skill, opened with everything the app really has in it. */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { finish, setCatalog, store } from '~/core/app';
import { readCatalog } from '~/core/catalog';
import { go, router } from '~/core/router';
import { ALL_SKILLS, slug } from '~/core/skills';
import { dealsOn } from '~/deals/shelf';
import { dealList, lessonList, modelList, rows } from '~/generated/catalog';
import { modelsOn, slugOf } from '~/models/shelf';
import { Practice } from '~/practice/Practice';
import { running, setRun } from '~/practice/run';
import { Session } from '~/practice/Session';
import { SkillPage } from '~/practice/SkillPage';
import { all, button, named, press, reads, speaks, type, words } from '../firms/page';

// The text checker looks its glossary up next to itself, and in a test with a page that place turns into http://localhost:3000/docs/terms.md.
vi.mock('node:fs', async (real) => { const fs = await real<typeof import('node:fs')>(); return { ...fs, readFileSync: (p: string | URL, how: 'utf8') => fs.readFileSync(typeof p !== 'string' && p.protocol === 'http:' ? `.${p.pathname}` : p, how) }; });

const catalog = readCatalog(rows);
beforeEach(async () => { await store.startOver(); setCatalog(catalog); setRun(null); window.scrollTo = () => {}; });
afterEach(() => { cleanup(); });
const open = async (id: string) => { go('skill', slug(id as never)); render(<SkillPage />); await waitFor(() => { if (catalog.some((c) => c.type === 'question' && c.skills[0] === id)) expect(all('.q-list > li').length).toBeGreaterThan(0); }); };
const section = (title: string) => all('section').find((s) => words(s.querySelector('h2')) === title);

describe('the page of a skill', () => {
  it('reads well and can be used without seeing it, for every skill there is', async () => {
    for (const s of ALL_SKILLS) {
      await open(s.id);
      speaks(s.id);
      expect(words(document.querySelector('h1'))).toBe(s.name);
      expect(all('.q-list > li').length, `${s.id}: questions`).toBe(catalog.filter((c) => c.type === 'question' && c.skills[0] === s.id).length);
      expect(!!button(/^Lesson, \d+ min/), `${s.id}: lesson`).toBe(lessonList.some((l) => l.id === s.id));
      // The questions have tests of their own. The rest of the page has to read well too.
      document.querySelector('.q-list')?.remove();
      reads(s.id);
      cleanup();
    }
  }, 60_000);

  it('lists a drill once, with its levels side by side, and starts three questions at the level that was pressed', async () => {
    await open('acct.wc');
    const drills = catalog.filter((c) => c.type === 'drill' && c.skills[0] === 'acct.wc'), rowsShown = all('.drill-row'), hard = drills.find((d) => d.level === 3 && drills.some((x) => x.name === d.name && x.level === 1))!;
    expect(rowsShown.length).toBe(new Set(drills.map((d) => d.item.replace(/:\d$/, ''))).size);
    expect(all('button', section('Drills')).length).toBe(drills.length);
    press(all('button', section('Drills')).find((b) => named(b) === `${hard.name}, hard follow-up`));
    expect(router.get().screen).toBe('session');
    expect(running.get()!.lines.map((l) => l.item)).toEqual([hard.item, hard.item, hard.item]);
    expect(new Set(running.get()!.lines.map((l) => l.seed)).size, 'other numbers each time').toBe(3);
    expect(running.get()!.back).toBe('skill-acct-wc');
  });

  it('resumes the same drill and draft when Escape returns to the skill', async () => {
    await open('acct.wc');
    const drill = catalog.find(c => c.item === 'd:acct.wc/days:2')!;
    press(all('button', section('Drills')).find(b => named(b) === drill.name + ', interview level'));
    const first = running.get()!;
    cleanup();
    render(<Session />);
    await waitFor(() => expect(document.querySelector('.session input')).toBeTruthy());
    const field = document.querySelector<HTMLInputElement>('.session input')!;
    field.focus();
    type(field, '21');
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(document.activeElement).not.toBe(field);
    expect(router.get().screen).toBe('session');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(router.get().screen).toBe('skill');
    cleanup();
    await open('acct.wc');
    const resume = all('button', section('Drills')).filter(b => named(b).includes('carry on'));
    expect(resume).toHaveLength(1);
    press(resume[0]);
    expect(running.get()).toEqual(first);
    expect(router.get().screen).toBe('session');
    cleanup();
    render(<Session />);
    await waitFor(() => expect(document.querySelector<HTMLInputElement>('.session input')?.value).toBe('21'));
  });

  it('leads to the models on the skill, guided ones first, and says which are done', async () => {
    const id = 'founder.captable', list = modelsOn(id);
    expect(list.length).toBeGreaterThan(1); expect(list[0].kind).toBe('lab');
    finish('sheet', list[1].id, { score: 0.9, ms: 60_000 });
    await open(id);
    const buttons = all('button', section('Build it'));
    expect(buttons.map((b) => words(b.querySelector('strong')))).toEqual(list.map((m) => m.title));
    expect(buttons.map((b) => words(b.querySelector('.stand')))).toEqual(list.map((_, i) => (i === 1 ? 'Done before' : 'New')));
    press(buttons[0]);
    expect(router.get()).toEqual({ screen: 'model', arg: slugOf(list[0].id) });
  });

  it('leads to the deals in which the skill is used', async () => {
    // Most deals need this one. The page shows three of them, because a longer list is no help.
    const list = dealsOn('ma.structure').slice(0, 3);
    expect(list.length).toBe(3); expect(dealsOn('ma.structure').length).toBeLessThan(dealList.length);
    await open('ma.structure');
    const buttons = all('button', section('Use it in a deal'));
    expect(buttons.map((b) => words(b.querySelector('strong')))).toEqual(list.map((d) => d.title)); expect(buttons.map((b) => words(b.querySelector('.stand')))).toEqual(list.map(() => 'New'));
    press(buttons.at(-1)); expect(router.get()).toEqual({ screen: 'deal', arg: list.at(-1)!.id });
    cleanup(); await open('desk.excel'); expect(section('Use it in a deal')).toBeUndefined();
  });

  it('has a model for every skill that a model is about', () => { for (const m of modelList) for (const s of m.skills) expect(modelsOn(s).some((x) => x.id === m.id)).toBe(true); });

  it('says so when there is no such skill', () => { go('skill', 'nothing-here'); render(<SkillPage />); expect(words(document.body)).toContain('There is no skill by that name.'); });
});

describe('the Practice page', () => {
  it('has every topic, reads well, and finds a skill by its name', async () => {
    render(<Practice />);
    reads('practice'); speaks('practice');
    const before = all('.topics button').length;
    expect(before).toBeGreaterThan(80);
    type(document.querySelector('#find'), 'working capital');
    await waitFor(() => expect(all('.topics button').length).toBeLessThan(6));
    expect(words(document.querySelector('.topics'))).toContain('Working capital');
    type(document.querySelector('#find'), 'zebra');
    await waitFor(() => expect(all('.topics button').length).toBe(0));
  });
});
