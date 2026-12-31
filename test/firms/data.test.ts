import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { dates, nextDate, store } from '~/core/app';
import { setClock } from '~/core/time';
import { addFirm, cellsOf, datesOf, firm, firms, giveDate, isOver, looseDates, patchMore, removeDate, removeFirm, removePerson, rename, saveAsks, saveDate, saveFact, savePerson, saveTalk, setFirm, span } from '~/firms/data';
import { board, dateName, dayWords, find, interviewToday, nextOf } from '~/firms/order';

const at = (day: number, hour = 10, min = 0) => setClock(new Date(2026, 11, day, hour, min).getTime()), plain = (s: string) => s.replace(/[\u202f\u00a0]/g, ' ');
beforeEach(async () => { await store.startOver(); at(30); });
afterEach(() => setClock(null));
const f = (id: string) => firm(id)!;

describe('what is kept about a firm', () => {
  it('needs only a name', () => {
    const id = addFirm({ name: 'Quillback Partners' });
    expect(f(id)).toMatchObject({ name: 'Quillback Partners', city: '', stage: 'looking', staged: false, people: [], talks: [], next: '', why: '', asks: null });
    expect(firms()).toHaveLength(1);
    expect(firms()).toBe(firms());
  });
  it('does not lose a stage changed on the phone to a note typed on the laptop', () => {
    const id = addFirm({ name: 'Quillback' });
    setFirm(id, { stage: 'talking' });
    setFirm(id, { why: 'They sold the ferry company.' });
    const p = savePerson(id, { name: 'Marisol Vance', role: 'Analyst', who: '', alum: true, met: 'Career fair', ask: '' });
    saveTalk(id, { person: p, day: '2026-12-29', notes: 'Said to start with the cash flow.', asked: [], thanked: '' });
    saveFact(id, 'deal1', { text: 'Sold a ferry company in May.', url: 'https://example.com/a', from: 'claude', checked: false });
    saveAsks(id, ['One?']);
    expect(f(id)).toMatchObject({ stage: 'talking', staged: true, why: 'They sold the ferry company.', asks: ['One?'], people: [{ name: 'Marisol Vance', alum: true }], talks: [{ person: p, notes: 'Said to start with the cash flow.' }], facts: { deal1: { checked: false } } });
  });
  it('survives whatever is in the storage', () => {
    store.write('firm-odd', { name: 7, stage: 'nonsense', nextOn: 'soon', kind: 'zoo', 'p:1': 'x', 't:1': 4, 'd:1': [1], 'f:what': { text: 5 }, 'f:zzz': { text: 'no' }, 'in:1': null, asks: 'no', ':': 1, added: 'x' });
    expect(f('odd')).toMatchObject({ name: 'Unnamed firm', stage: 'looking', nextOn: '', kind: '', facts: {}, asks: null });
    expect(() => board()).not.toThrow();
  });
  it('comes back exactly as it was after being removed by mistake', () => {
    const id = addFirm({ name: 'Quillback', city: 'Austin' }), p = savePerson(id, { name: 'Marisol', role: '', who: '', alum: false, met: '', ask: '' });
    saveDate(f(id), { kind: 'call', title: 'Call', day: '2027-01-04', time: '09:30' }, { people: [p], zone: 'America/Chicago' });
    const was = JSON.stringify({ ...f(id), changed: 0, more: [...f(id).more] }), day = JSON.stringify(dates.all());
    const back = removeFirm(id);
    expect([firms().length, dates.all().length, firm(id)]).toEqual([0, 0, null]);
    back();
    expect(JSON.stringify({ ...f(id), changed: 0, more: [...f(id).more] })).toBe(was);
    expect(JSON.stringify(dates.all())).toBe(day);
  });
  it('takes a person out together with what was said, and back', () => {
    const id = addFirm({ name: 'Quillback' }), p = savePerson(id, { name: 'Marisol', role: '', who: '', alum: false, met: '', ask: '' });
    saveTalk(id, { person: p, day: '2026-12-29', notes: 'x', asked: [], thanked: '' });
    const back = removePerson(f(id), p);
    expect([f(id).people.length, f(id).talks.length]).toEqual([0, 0]);
    back();
    expect([f(id).people.length, f(id).talks.length]).toEqual([1, 1]);
  });
});

describe('days', () => {
  it('shows on the first screen under the firm\u2019s name, and follows it when it changes', () => {
    const id = addFirm({ name: 'Quillback' });
    saveDate(f(id), { kind: 'interview', title: 'First round', day: '2027-01-08', time: '10:00' }, {});
    expect(nextDate()).toMatchObject({ title: 'First round', firm: 'Quillback', day: '2027-01-08' });
    rename(f(id), 'Quillback Partners');
    expect(nextDate()).toMatchObject({ firm: 'Quillback Partners' });
    expect(datesOf(f(id))).toHaveLength(1);
  });
  it('writes the firm into the title of a deadline', () => {
    const id = addFirm({ name: 'Quillback' });
    saveDate(f(id), { kind: 'deadline', title: '', day: '2027-01-08' }, {});
    expect(nextDate()).toMatchObject({ title: 'Application deadline for Quillback' });
    expect(nextDate()!.firm).toBeUndefined();
    expect(dateName(f(id), datesOf(f(id))[0])).toBe('Application deadline');
    rename(f(id), 'Rook');
    expect(nextDate()!.title).toBe('Application deadline for Rook');
  });
  it('finds the interview named on the first visit, and gives it a firm', () => {
    const id = addFirm({ name: 'Quillback' });
    dates.put('welcome', { kind: 'interview', title: 'Interview', day: '2027-01-08' });
    dates.put('old', { kind: 'interview', title: 'Interview', day: '2026-01-08' });
    expect(looseDates(firms()).map((d) => d.id)).toEqual(['welcome']);
    giveDate(f(id), 'welcome');
    expect(looseDates(firms())).toEqual([]);
    expect(datesOf(f(id))).toMatchObject([{ id: 'welcome', title: 'Interview' }]);
  });
  it('takes in a day that another part of the app put under the firm\u2019s name', () => {
    const id = addFirm({ name: 'Quillback' });
    dates.put('x', { kind: 'call', title: 'Call', day: '2027-01-05', firm: ' quillback ' });
    expect(datesOf(f(id)).map((d) => d.id)).toEqual(['x']);
    expect(looseDates(firms())).toEqual([]);
  });
  it('counts a change up, so that a calendar takes the newer one', () => {
    const id = addFirm({ name: 'Quillback' }), d = saveDate(f(id), { kind: 'interview', title: 'Interview', day: '2027-01-08', time: '10:00' }, { zone: 'America/Chicago', minutes: 45 });
    saveDate(f(id), { kind: 'interview', title: 'Interview', day: '2027-01-09', time: '10:00' }, {}, d);
    expect(f(id).more.get(d)).toMatchObject({ version: 1, zone: 'America/Chicago', minutes: 45 });
    const back = removeDate(f(id), d);
    expect(datesOf(f(id))).toEqual([]);
    back();
    expect(datesOf(f(id))).toMatchObject([{ id: d, day: '2027-01-09', version: 1 }]);
  });
  it('keeps the city and the length with the day, for the first screen', () => {
    const id = addFirm({ name: 'Quillback' }), day = { kind: 'interview', title: 'Interview', day: '2027-01-08' } as const, d = saveDate(f(id), { ...day, time: '10:00' }, { zone: 'America/New_York', minutes: 45 });
    expect(dates.one(d)).toMatchObject({ zone: 'America/New_York', minutes: 45 });
    saveDate(f(id), { ...day, time: '11:00' }, {}, d);
    expect(dates.one(d)).toMatchObject({ time: '11:00', zone: 'America/New_York', minutes: 45 });
    saveDate(f(id), day, {}, d);
    expect(dates.one(d)).not.toHaveProperty('zone'); expect(dates.one(d)).not.toHaveProperty('minutes');
  });
  it('knows when it is over by the clock of the city it is in', () => {
    const d = { day: '2026-12-30', time: '10:00', zone: 'America/Los_Angeles', minutes: 45, kind: 'interview' as const };
    expect(new Date(span(d).from).toISOString()).toBe('2026-12-30T18:00:00.000Z');
    const id = addFirm({ name: 'Quillback' });
    saveDate(f(id), { kind: 'interview', title: 'Interview', day: d.day, time: d.time }, { zone: d.zone, minutes: 45 });
    const x = datesOf(f(id))[0];
    expect([isOver(x, Date.UTC(2026, 11, 30, 18, 44)), isOver(x, Date.UTC(2026, 11, 30, 18, 46))]).toEqual([false, true]);
  });
});

describe('what comes first', () => {
  it('puts the next hour on top, then days, then how far along they are', () => {
    const a = addFirm({ name: 'Alder', stage: 'looking' }), b = addFirm({ name: 'Birch', stage: 'talking', next: 'Write to Marisol', nextOn: '2026-12-31' }), c = addFirm({ name: 'Cedar', stage: 'interviewing' }), d = addFirm({ name: 'Dogwood', stage: 'closed' }), e = addFirm({ name: 'Elm', stage: 'offer' }), g = addFirm({ name: 'Gum', stage: 'applied' });
    saveDate(f(c), { kind: 'interview', title: 'First round', day: '2026-12-30', time: '15:00' }, {});
    saveDate(f(a), { kind: 'deadline', title: '', day: '2026-12-30' }, {});
    saveDate(f(g), { kind: 'deadline', title: '', day: '2027-04-30' }, {});
    const x = board();
    expect(x.soon.map((r) => r.firm.name)).toEqual(['Cedar', 'Alder', 'Birch']);
    expect(x.soon.map((r) => [r.next!.text, plain(r.next!.when)])).toEqual([['First round', 'today, 3:00 PM'], ['Application deadline', 'today'], ['Write to Marisol', 'tomorrow']]);
    expect(x.groups.map((r) => [r.name, r.rows.map((y) => y.firm.name)])).toEqual([['Offer', ['Elm']], ['Applied', ['Gum']]]);
    expect(x.closed.map((r) => r.firm.id)).toEqual([d]);
    expect(e && b).toBeTruthy();
  });
  it('shows a step whose day has passed as a step, and never says it is late', () => {
    const id = addFirm({ name: 'Alder', next: 'Send the application', nextOn: '2026-12-27' }), n = nextOf(f(id))!;
    expect([n.text, n.when]).toEqual(['Send the application', 'Dec 27']);
    expect(board().soon).toHaveLength(1);
    setFirm(id, { nextOn: '2026-11-01' });
    expect(board().soon).toHaveLength(0);
    expect(JSON.stringify(board())).not.toMatch(/overdue|late|ago/i);
  });
  it('takes the step when it comes before the date', () => {
    const id = addFirm({ name: 'Alder', next: 'Read their last deal', nextOn: '2027-01-02' });
    saveDate(f(id), { kind: 'call', title: 'Call', day: '2027-01-04', time: '09:00' }, {});
    expect(nextOf(f(id))!.text).toBe('Read their last deal');
    setFirm(id, { nextOn: '' });
    expect(nextOf(f(id))!.text).toBe('Call');
  });
  it('says days the short way', () => {
    expect(['2026-12-30', '2026-12-31', '2027-01-02', '2027-01-05', '2027-01-06', '2026-12-29'].map((d) => dayWords(d))).toEqual(['today', 'tomorrow', 'Saturday', 'Tuesday', 'Jan 6', 'Dec 29']);
  });
  it('names a call after the people on it', () => {
    const id = addFirm({ name: 'Alder' }), p = savePerson(id, { name: 'Marisol Vance', role: '', who: '', alum: false, met: '', ask: '' }, 'p1'), q = savePerson(id, { name: 'Ty Okafor', role: '', who: '', alum: false, met: '', ask: '' }, 'p2');
    saveDate(f(id), { kind: 'call', title: 'Call', day: '2027-01-04' }, { people: [p, q] });
    expect(dateName(f(id), datesOf(f(id))[0])).toBe('Call with Marisol and Ty');
  });
  it('finds a firm by a few letters, and by who works there', () => {
    for (const n of ['Thistle & Wren', 'Wren Street Capital', 'Grackle & Pine']) addFirm({ name: n });
    savePerson(firms().find((x) => x.name === 'Grackle & Pine')!.id, { name: 'Søren Wrenfield', role: '', who: '', alum: false, met: '', ask: '' });
    expect(find(firms(), 'wren').map((x) => x.name)).toEqual(['Wren Street Capital', 'Thistle & Wren', 'Grackle & Pine']);
    expect(find(firms(), '  ')).toEqual([]);
  });
  it('knows the interview today is about, until they have written how it went', () => {
    const id = addFirm({ name: 'Alder' });
    saveDate(f(id), { kind: 'interview', title: 'Superday', day: '2026-12-30', time: '14:00' }, { minutes: 60 });
    saveDate(f(id), { kind: 'interview', title: 'Early one', day: '2026-12-30', time: '08:00' }, { minutes: 60 });
    expect(interviewToday()?.date.title).toBe('Superday');
    at(30, 14, 30); expect(interviewToday()?.date.title).toBe('Superday');
    at(30, 15, 1); expect(interviewToday()?.date.title).toBe('Superday');
    const last = datesOf(f(id)).find((d) => d.title === 'Superday')!; patchMore(f(id), last.id, { after: 'They asked about debt.' });
    expect(interviewToday()?.date.title).toBe('Early one');
    patchMore(f(id), datesOf(f(id)).find((d) => d.title === 'Early one')!.id, { after: 'Fine.' }); expect(interviewToday()).toBeNull();
    at(29); expect(interviewToday()).toBeNull();
  });
});
it('keeps each firm in a document of its own', () => { const a = addFirm({ name: 'A' }), b = addFirm({ name: 'B' }); expect([cellsOf(a).name[1], cellsOf(b).name[1]]).toEqual(['A', 'B']); });
