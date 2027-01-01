// @vitest-environment happy-dom
/** rough-8: offline notes and a laptop question tick on the same day must merge and show as one talk. */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setCatalog, store } from '~/core/app';
import { go } from '~/core/router';
import { setClock } from '~/core/time';
import { addFirm, firm, savePerson, writeCells } from '~/firms/data';
import { PersonPage } from '~/firms/Person';
import { CATALOG } from '../progress/made';

vi.mock('node:fs', async (real) => { const fs = await real<typeof import('node:fs')>(); return { ...fs, readFileSync: (p: string | URL, how: 'utf8') => fs.readFileSync(typeof p !== 'string' && p.protocol === 'http:' ? `.${p.pathname}` : p, how) }; });

const TODAY = '2026-12-30', NOW = new Date(2026, 11, 30, 10).getTime();
beforeEach(async () => { await store.startOver(); setClock(NOW); setCatalog(CATALOG); window.scrollTo = () => {}; });
afterEach(() => { cleanup(); setClock(null); });

describe('same-day talks merge cleanly (rough-8)', () => {
  it.each([
    ['notes id sorts before tick id', 'taaaa', 'tzzzz'],
    ['tick id sorts before notes id', 'tzzzz', 'taaaa'],
  ])('shows phone notes and laptop tick as one talk when %s', (_label, notesId, tickId) => {
    const fid = addFirm({ name: 'Alder Partners' });
    const pid = savePerson(fid, { name: 'Pat Lee', role: 'Analyst', who: 'analyst', alum: false, met: '', ask: '' });
    writeCells(fid, { [`t:${notesId}`]: { person: pid, day: TODAY, notes: 'Great call about energy M&A.', asked: [], thanked: '' } });
    writeCells(fid, { [`t:${tickId}`]: { person: pid, day: TODAY, notes: '', asked: ['How did you pick this group?'], thanked: '' } });

    go('person', `${fid}-${pid}`, { replace: true });
    const view = render(<PersonPage />);
    const ta = view.container.querySelector('textarea') as HTMLTextAreaElement;
    expect(ta.value).toBe('Great call about energy M&A.');
    expect(view.container.querySelector('details.closed')).toBeNull();
    const checkedLabels = [...view.container.querySelectorAll('.ask-list label')]
      .filter((l) => (l.querySelector('input') as HTMLInputElement).checked)
      .map((l) => l.textContent?.trim());
    expect(checkedLabels).toContain('How did you pick this group?');
  });

  it('consolidates split same-day talks into one stored talk when edited', async () => {
    const fid = addFirm({ name: 'Alder Partners' });
    const pid = savePerson(fid, { name: 'Pat Lee', role: 'Analyst', who: 'analyst', alum: false, met: '', ask: '' });
    writeCells(fid, { 't:t1': { person: pid, day: TODAY, notes: 'Phone note.', asked: [], thanked: '' } });
    writeCells(fid, { 't:t2': { person: pid, day: TODAY, notes: '', asked: ['Question A'], thanked: TODAY } });

    go('person', `${fid}-${pid}`, { replace: true });
    const view = render(<PersonPage />);
    const ta = view.container.querySelector('textarea') as HTMLTextAreaElement;
    fireEvent.input(ta, { target: { value: 'Phone note, edited.' } });
    fireEvent.focusOut(ta);

    await waitFor(() => {
      const talks = firm(fid)!.talks.filter((t) => t.person === pid && t.day === TODAY);
      expect(talks).toHaveLength(1);
      expect(talks[0].notes).toBe('Phone note, edited.');
      expect(talks[0].asked).toEqual(['Question A']);
      expect(talks[0].thanked).toBe(TODAY);
    });
  });

  it('merges split earlier-day talks into one entry under Earlier talks', () => {
    const fid = addFirm({ name: 'Alder Partners' });
    const pid = savePerson(fid, { name: 'Pat Lee', role: 'Analyst', who: 'analyst', alum: false, met: '', ask: '' });
    writeCells(fid, { 't:te1': { person: pid, day: '2026-12-20', notes: 'Talked about power.', asked: [], thanked: '' } });
    writeCells(fid, { 't:te2': { person: pid, day: '2026-12-20', notes: '', asked: ['How do you staff deals?'], thanked: '' } });

    go('person', `${fid}-${pid}`, { replace: true });
    const view = render(<PersonPage />);
    const cards = view.container.querySelectorAll('details.closed .talk');
    expect(cards).toHaveLength(1);
    expect(cards[0].textContent).toContain('Talked about power.');
    expect(cards[0].textContent).toContain('How do you staff deals?');
  });
});
