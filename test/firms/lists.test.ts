import { beforeEach, describe, expect, it } from 'vitest';
import { dates, store } from '~/core/app';
import { Rng } from '~/core/rng';
import { setClock } from '~/core/time';
import { bringIn, firmKey, guessColumns, kindOf, planList, planWords, readList, stageOf, understand, type Field } from '~/firms/lists';
import { addFirm, cellsOf, datesOf, firms, removeDate, setFirm, type Firm } from '~/firms/data';

const TODAY = '2026-12-30', HEAD = 'id,date_found,firm,role,program_term,city,url,deadline,status,source';
const ROW = (id: number, firm: string, o: Partial<Record<'found' | 'role' | 'term' | 'city' | 'url' | 'deadline' | 'status' | 'source', string>> = {}) => [id, o.found ?? '2026-12-20', firm, o.role ?? 'Summer Analyst', o.term ?? 'Summer 2028', o.city ?? 'Houston', o.url ?? 'https://example.com/jobs', o.deadline ?? '2027-01-15', o.status ?? 'target', o.source ?? 'Career fair'].join(',');

/** Everything between a file and what it would do. */
function look(text: string, columns?: Field[]) {
  const t = readList(text), g = guessColumns(t.rows, TODAY), u = understand(t, columns ?? g.columns, g.head, TODAY);
  return { t, ...g, ...u, plan: planList(u.lines, firms(), dates.get(), TODAY) };
}
const bring = (text: string, o?: Parameters<typeof bringIn>[1]) => { const l = look(text); return { ...l, undo: bringIn(l.plan, o) }; };
const by = (name: string): Firm => firms().find((f) => f.name === name)!;
/** Everything that is kept, to see whether anything at all has changed. */
const kept = () => JSON.stringify(store.dump().docs);

beforeEach(async () => { await store.startOver(); setClock(new Date(2026, 11, 30, 10).getTime()); });

describe('the list this page is made for', () => {
  const file = [HEAD, ROW(1, 'Grackle & Pine'), ROW(2, '"Thistle, Wren & Co."', { city: '"Dallas, TX"', status: 'contacted', deadline: '' }), ROW(3, 'Oxbow Lantern Partners', { status: 'closed', deadline: '2027-02-01', source: 'A friend' })].join('\n');
  it('finds every column', () => {
    expect(look(file).columns).toEqual(['id', 'found', 'firm', 'role', 'term', 'city', 'url', 'deadline', 'status', 'source']);
  });
  it('makes a firm of each row', () => {
    const { plan, left, notes, undo } = bring(file);
    expect(plan.add).toHaveLength(3);
    expect([left, notes]).toEqual([[], []]);
    expect(by('Grackle & Pine')).toMatchObject({ city: 'Houston', role: 'Summer Analyst', term: 'Summer 2028', url: 'https://example.com/jobs', stage: 'looking', source: 'Career fair' });
    expect(by('Thistle, Wren & Co.')).toMatchObject({ city: 'Dallas, TX', stage: 'talking' });
    expect(by('Oxbow Lantern Partners').stage).toBe('closed');
    const d = datesOf(by('Grackle & Pine'));
    expect(d).toMatchObject([{ kind: 'deadline', day: '2027-01-15', title: 'Application deadline for Grackle & Pine' }]);
    undo();
    expect([firms().length, dates.all().length]).toEqual([0, 0]);
  });
  it('knows all seven statuses', () => {
    expect(['new', 'target', 'researched', 'drafted', 'approved', 'contacted', 'closed'].map(stageOf)).toEqual(['looking', 'looking', 'looking', 'looking', 'looking', 'talking', 'closed']);
    expect(['Applied', 'Not applied', 'Phone screen done', 'Superday Jan 9', 'Offer!', 'Rejected after first round', 'Reached out', 'To do', 'Passed first round', 'waiting']).toHaveLength(10);
    expect(['Applied', 'Not applied', 'Phone screen done', 'Superday Jan 9', 'Offer!', 'Rejected after first round', 'Reached out', 'To do', 'Passed first round', 'waiting'].map(stageOf)).toEqual(['applied', 'looking', 'interviewing', 'interviewing', 'offer', 'closed', 'talking', 'looking', 'interviewing', '']);
  });
  it('reads it the same with every kind of line ending, a byte order mark and blank lines', () => {
    const want = look(file).plan.add.map((s) => s.name);
    for (const end of ['\r\n', '\r', '\n']) expect(look('\uFEFF' + file.split('\n').join(end + end) + end).plan.add.map((s) => s.name)).toEqual(want);
  });
});

describe('other lists', () => {
  const names = (text: string) => look(text).plan.add.map((s) => s.name);
  it('reads cells copied from a spreadsheet, with and without headings', () => {
    expect(look('Company\tLocation\tStage\tNext step\nQuillback Partners\tAustin, TX\tApplied\tFollow up').plan.add[0].cells).toMatchObject({ name: 'Quillback Partners', city: 'Austin, TX', stage: 'applied', next: 'Follow up' });
    const l = look('Quillback Partners\tAustin, TX\thttps://example.com/a\t1/20/2027\tapplied\nEmber Hollow Capital\tDallas, TX\thttps://example.com/b\t2/1/2027\tnew\nTwo Cranes Advisory\tNew York\t\t\tcontacted');
    expect([l.head, l.columns]).toEqual([false, ['firm', 'city', 'url', 'deadline', 'status']]);
    expect(l.plan.add).toHaveLength(3);
  });
  it('reads a plain list of names, with or without a heading', () => {
    expect(names('Quillback Partners\nThistle, Wren & Co.\nTwo Cranes Advisory')).toEqual(['Quillback Partners', 'Thistle, Wren & Co.', 'Two Cranes Advisory']);
    expect(names('Firm\nQuillback Partners')).toEqual(['Quillback Partners']);
    expect(names('Quillback Partners')).toEqual(['Quillback Partners']);
  });
  it('reads semicolons, and short rows', () => {
    expect(look('Firm;City;Status\nQuillback;Austin;applied\nTwo Cranes\nEmber;Dallas').plan.add.map((s) => [s.name, s.city])).toEqual([['Quillback', 'Austin'], ['Two Cranes', ''], ['Ember', 'Dallas']]);
  });
  it('tells the company from the person', () => {
    expect(look('Name,Company,Email\nMarisol Vance,Quillback Partners,m@example.com').columns).toEqual(['person', 'firm', 'skip']);
    bring('Name,Company\nMarisol Vance,Quillback Partners');
    expect(by('Quillback Partners').people.map((p) => p.name)).toEqual(['Marisol Vance']);
  });
  it('takes one firm once, with both of its openings', () => {
    bring([HEAD, ROW(1, 'Quillback Partners', { status: 'new' }), ROW(2, '"Quillback Partners, LLC"', { role: 'Off-cycle Intern', status: 'contacted', deadline: '2027-03-01' })].join('\n'));
    expect(firms()).toHaveLength(1);
    expect(firms()[0]).toMatchObject({ role: 'Summer Analyst, Off-cycle Intern', stage: 'talking' });
    expect(datesOf(firms()[0]).map((d) => d.day)).toEqual(['2027-01-15', '2027-03-01']);
  });
  it('keeps two offices apart', () => {
    bring([HEAD, ROW(1, 'Quillback Partners', { city: 'Houston' }), ROW(2, 'Quillback Partners', { city: 'New York' })].join('\n'));
    expect(firms().map((f) => f.city).sort()).toEqual(['Houston', 'New York']);
  });
  it('lets the columns be put right by hand', () => {
    const t = readList('Alpha,Beta\nHouston,Quillback Partners\nDallas,Two Cranes');
    const u = understand(t, ['city', 'firm'], true, TODAY);
    expect(u.lines.map((l) => [l.name, l.raw.city])).toEqual([['Quillback Partners', 'Houston'], ['Two Cranes', 'Dallas']]);
  });
  it('knows firms by other spellings', () => {
    for (const [a, b] of [['The Alder & Co., LLC', 'Alder'], ['Quillback Partners Inc', 'quillback partners'], ['Café Rook L.P.', 'Cafe Rook'], ["O'Dell & Finch", 'ODell and Finch']]) expect(firmKey(a)).toBe(firmKey(b));
    for (const [a, b] of [['Quillback Partners', 'Quillback Capital'], ['Alder', 'Alder & Finch']]) expect(firmKey(a)).not.toBe(firmKey(b));
    expect(['Elite boutique', 'Lower middle market', 'Bulge bracket', 'Energy IB', 'PE fund', 'Restructuring', 'Middle-market bank', ''].map(kindOf)).toEqual(['boutique', 'middle', 'large', 'energy', 'fund', 'credit', 'middle', '']);
  });
});

describe('lists with something wrong in them', () => {
  it('puts a name back together when nobody put quotation marks around it', () => {
    const l = look([HEAD, ROW(1, 'Grackle & Pine'), ROW(2, 'Thistle, Wren & Co.'), ROW(3, 'Quillback', { city: 'Dallas, TX' }), ROW(4, 'Oxbow', { role: 'Analyst, Summer' }), ROW(5, 'Ember'), ROW(6, 'Rook')].join('\n'));
    expect(l.plan.add.map((s) => [s.name, s.city, s.cells.role])).toEqual([['Grackle & Pine', 'Houston', 'Summer Analyst'], ['Thistle, Wren & Co.', 'Houston', 'Summer Analyst'], ['Quillback', 'Dallas, TX', 'Summer Analyst'], ['Oxbow', 'Houston', 'Analyst, Summer'], ['Ember', 'Houston', 'Summer Analyst'], ['Rook', 'Houston', 'Summer Analyst']]);
    expect(l.notes[0]).toBe('Line 3 has a comma with no quotation marks around it. It was read as “Thistle, Wren & Co.”.');
    expect(look('Firm,City\nThistle, Wren & Co.,Houston').plan.add.map((s) => [s.name, s.city])).toEqual([['Thistle, Wren & Co.', 'Houston']]);
  });
  it('leaves out a row with a comma too many when it cannot tell where, and says which', () => {
    const l = look('Firm,Group,Next step\nQuillback,Energy,Write back\nThistle, Wren,Tech,Call');
    expect(l.plan.add.map((s) => s.name)).toEqual(['Quillback']);
    expect(l.left).toEqual(['Line 3 has one piece too many. That usually means a comma inside a name, with no quotation marks around the name.']);
  });
  it('does not mind when the headings are what is short', () => {
    expect(look('Firm,City,Status\nQuillback,Houston,applied,x,y\nEmber,Dallas,new,z\nRook,Austin,closed,q').plan.add.map((s) => [s.name, s.city, s.cells.stage])).toEqual([['Quillback', 'Houston', 'applied'], ['Ember', 'Dallas', 'looking'], ['Rook', 'Austin', 'closed']]);
  });
  it('leaves out rows without a name', () => {
    const l = look([HEAD, ROW(1, ''), ROW(2, '---'), ROW(3, 'https://example.com'), ROW(4, 'Quillback')].join('\n'));
    expect(l.plan.add.map((s) => s.name)).toEqual(['Quillback']);
    expect(l.left).toHaveLength(3);
  });
  it('only takes links that start with https', () => {
    const l = bring([HEAD, ROW(1, 'A Rook', { url: 'http://example.com' }), ROW(2, 'B Rook', { url: 'javascript:alert(1)' }), ROW(3, 'C Rook', { url: 'HTTPS://Example.com/x' }), ROW(4, 'D Rook', { url: 'https://user:pass@example.com' }), ROW(5, 'E Rook', { url: 'example.com' })].join('\n'));
    expect(firms().map((f) => f.url).sort()).toEqual(['', '', '', '', 'https://example.com/x']);
    expect(l.notes).toEqual(['4 links do not start with https://, so they are left out.']);
  });
  it('says when it does not know a status, and takes the firm anyway', () => {
    const l = bring([HEAD, ROW(1, 'A Rook', { status: 'waiting' }), ROW(2, 'B Rook', { status: 'waiting' })].join('\n'));
    expect(l.notes).toEqual(['“waiting” is not a status this page knows, so 2 firms come in without one.']);
    expect(firms().map((f) => [f.stage, f.staged])).toEqual([['looking', false], ['looking', false]]);
  });
  it('keeps words that are not a day, and leaves passed deadlines off the dates', () => {
    const l = bring([HEAD, ROW(1, 'A Rook', { deadline: 'Rolling' }), ROW(2, 'B Rook', { deadline: '13/45/2027' }), ROW(3, 'C Rook', { deadline: '2026-11-01' })].join('\n'));
    expect(l.notes).toEqual(['The deadline “13/45/2027” on line 3 is not a day this page can read, so it is kept as words.', 'One deadline has passed, so it stays off your dates.']);
    expect(dates.all()).toEqual([]);
    expect(by('A Rook').rows.get('#1')!.deadline).toBe('Rolling');
  });
  it('takes the later of two rows with the same number', () => {
    expect(look([HEAD, ROW(1, 'A Rook', { status: 'new' }), ROW(1, 'A Rook', { status: 'contacted' })].join('\n')).plan.add.map((s) => s.cells.stage)).toEqual(['talking']);
  });
  it('has something sensible to say about nothing', () => {
    for (const s of ['', '\n\n', HEAD, ',,,\n,,,', '{"a": 1}', '<table><tr><td>x</td></tr></table>']) expect(() => look(s)).not.toThrow();
    expect(planWords(look('').plan)).toBe('There is no firm in this list yet.');
    expect(look(HEAD).plan.add).toEqual([]);
  });
  it('never treats a cell as anything but words', () => {
    bring([HEAD, ROW(1, '<img src=x onerror=alert(1)>'), ROW(2, '=HYPERLINK("https://example.com")')].join('\n'));
    expect(firms().map((f) => f.name)).toContain('<img src=x onerror=alert(1)>');
  });
});

describe('a list that comes in again', () => {
  const file = [HEAD, ROW(1, 'Grackle & Pine'), ROW(2, 'Quillback', { deadline: 'Rolling', status: 'drafted' }), ROW(3, 'Two Cranes', { url: 'http://example.com', deadline: '2026-01-01', status: 'hmm' })].join('\r\n');
  it('changes nothing when it is the same', () => {
    bring(file);
    const was = kept(), again = bring(file);
    expect([again.plan.add.length, again.plan.change.length, again.plan.same]).toEqual([0, 0, 3]);
    expect(kept()).toBe(was);
    expect(planWords(again.plan)).toBe('All 3 firms are here already, just the same. There is nothing to bring in.');
  });
  it('brings a changed status and a moved deadline through', () => {
    bring(file);
    const l = bring(file.replace('target', 'contacted').replace('2027-01-15', '2027-01-20'));
    expect(l.plan.change.map((s) => [s.name, s.said, s.asks])).toEqual([['Grackle & Pine', ['Talking, was looking', 'Deadline Jan 20'], []]]);
    expect(by('Grackle & Pine').stage).toBe('talking');
    expect(datesOf(by('Grackle & Pine')).map((d) => d.day)).toEqual(['2027-01-20']);
  });
  it('says so when only the word in the list has moved on', () => {
    bring(file);
    const l = bring(file.replace('drafted', 'approved'));
    expect(l.plan.change.map((s) => s.said)).toEqual([['Approved in your list, was drafted']]);
    expect(by('Quillback').rows.get('#2')!.status).toBe('approved');
  });
  it('keeps what the person changed, and does not ask when the file has nothing new to say', () => {
    bring(file);
    const f = by('Grackle & Pine');
    setFirm(f.id, { stage: 'interviewing', city: 'The Woodlands', next: 'Call the front desk', role: '' });
    removeDate(by('Grackle & Pine'), datesOf(f)[0].id);
    const was = kept();
    expect(bring(file).plan.change).toEqual([]);
    expect(kept()).toBe(was);
  });
  it('asks when both have changed, and keeps theirs unless told otherwise', () => {
    bring(file);
    setFirm(by('Grackle & Pine').id, { stage: 'interviewing', city: 'The Woodlands' });
    const newer = file.replace('target', 'closed').replace('Houston', 'Katy'), l = look(newer);
    expect(l.plan.change[0].asks.map((a) => [a.label, a.yours, a.file])).toEqual([['City', 'The Woodlands', 'Katy'], ['Where it stands', 'Interviewing', 'Closed']]);
    const undo = bringIn(l.plan);
    expect(by('Grackle & Pine')).toMatchObject({ stage: 'interviewing', city: 'The Woodlands' });
    // Having been asked once, the same file does not ask again.
    expect(look(newer).plan.change).toEqual([]);
    undo();
    bringIn(l.plan, { file: new Set([l.plan.change[0].asks[1].id]) });
    expect(by('Grackle & Pine')).toMatchObject({ stage: 'closed', city: 'The Woodlands' });
  });
  it('asks before moving a deadline the person moved', () => {
    bring(file);
    const f = by('Grackle & Pine'), d = datesOf(f)[0];
    dates.patch(d.id, { day: '2027-01-14' });
    const l = look(file.replace('2027-01-15', '2027-01-22'));
    expect(l.plan.change[0].asks.map((a) => [a.label, a.yours, a.file])).toEqual([['Deadline', 'Jan 14', 'Jan 22']]);
    bringIn(l.plan);
    expect(dates.one(d.id)!.day).toBe('2027-01-14');
    bringIn(l.plan, { file: new Set([l.plan.change[0].asks[0].id]) });
    expect(dates.one(d.id)!.day).toBe('2027-01-22');
  });
  it('finds a firm that was typed in by hand, fills the gaps and asks about the rest', () => {
    const id = addFirm({ name: 'grackle and pine', kind: 'energy' });
    setFirm(id, { role: 'Intern', stage: 'talking' });
    const l = look(file);
    expect([l.plan.add.length, l.plan.change.length]).toEqual([2, 1]);
    expect(l.plan.change[0].asks.map((a) => a.label)).toEqual(['Role', 'Where it stands']);
    bringIn(l.plan);
    expect(firms()).toHaveLength(3);
    expect(firms().find((f) => f.id === id)).toMatchObject({ name: 'grackle and pine', role: 'Intern', stage: 'talking', city: 'Houston', term: 'Summer 2028' });
  });
  it('fixes a name that was fixed in the file, on the first screen too', () => {
    bring(file);
    bring(file.replace('Grackle & Pine', 'Grackle & Pyne'));
    expect(firms()).toHaveLength(3);
    expect(datesOf(by('Grackle & Pyne'))[0].title).toBe('Application deadline for Grackle & Pyne');
  });
  it('does not mix up two lists that both start counting at one', () => {
    bring(file);
    const l = bring([HEAD, ROW(1, 'Ember Hollow Capital', { url: 'https://example.com/other', found: '2026-12-29' })].join('\n'));
    expect([l.plan.add.length, l.plan.change.length]).toEqual([1, 0]);
  });
  it('can be taken back completely', () => {
    addFirm({ name: 'Quillback', city: 'Waco' });
    const values = () => JSON.stringify([firms().map((f) => ({ ...f, changed: 0, more: [...f.more], rows: [...f.rows] })), dates.all()]), was = values(), { undo } = bring(file);
    expect(values()).not.toBe(was);
    undo();
    expect(values()).toBe(was);
  });
  it('leaves out the firms that were unticked', () => {
    const l = look(file);
    bringIn(l.plan, { without: new Set([l.plan.add[0]]) });
    expect(firms().map((f) => f.name).sort()).toEqual(['Quillback', 'Two Cranes']);
  });
});

it('holds for any list: twice is the same as once, and nobody is doubled', async () => {
  const rng = new Rng(4), pick = (xs: string[]) => rng.pick(xs);
  for (let run = 0; run < 40; run++) {
    await store.startOver();
    const n = rng.int(1, 25), file = [HEAD, ...Array.from({ length: n }, (_, i) => ROW(rng.chance(0.1) ? 1 : i + 1, pick(['Quillback', '"Thistle, Wren"', 'Ember Hollow', 'Two Cranes LLC', 'Two Cranes', 'Oxbow', 'Marrow Creek', 'Fallow Rook']), { city: pick(['Houston', 'Dallas', '', '"Houston, TX"']), deadline: pick(['', 'Rolling', '2027-02-02', '1/9/2027', 'Jan 3', '2025-01-01']), status: pick(['new', 'target', 'researched', 'drafted', 'approved', 'contacted', 'closed', '', 'huh']), url: pick(['', 'https://example.com/' + i, 'http://x.com']) }))].join(pick(['\n', '\r\n']));
    bring(file);
    const was = kept(), count = firms().length;
    // The person goes on with a few of them in between.
    const again = look(file);
    expect([again.plan.add.length, again.plan.change.length], file).toEqual([0, 0]);
    bringIn(again.plan);
    expect(kept()).toBe(was);
    for (const f of firms()) if (rng.chance(0.4)) setFirm(f.id, { stage: 'interviewing', city: 'Waco', next: 'Write back' });
    const mine = kept();
    const third = look(file);
    bringIn(third.plan);
    expect([firms().length, kept() === mine || third.plan.change.every((s) => s.asks.length || s.said.length)]).toEqual([count, true]);
    expect(new Set(firms().map((f) => `${firmKey(f.name)}|${f.city}|${f.id}`)).size).toBe(count);
  }
});
expect(cellsOf('nobody')).toEqual({});
