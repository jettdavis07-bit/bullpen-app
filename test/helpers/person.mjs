/** A made-up person with firms, stories and a history of answers, as the account would hold it. For looking at screens with something in them: see look.mjs. */
import { readFileSync } from 'node:fs';
const DAY = 86_400_000;
export const rows = readFileSync(new URL('../../src/generated/catalog.ts', import.meta.url), 'utf8').split('\n').filter((l) => /^\s*\["[dq]:/.test(l)).map((l) => JSON.parse(l.trim().replace(/,$/, '')));
const two = (n) => String(n).padStart(2, '0');
// Days on the clock of the person (New York in these pictures).
export const dayAt = (t, off = 0) => { const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(t - 4 * 3_600_000 + off * DAY); return p; };
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
export function person({ at, firms = true, log = 'month', name = 'Alex', stories = true, pitch = false, today = 'call', more = 0 }) {
  const docs = {}, put = (doc, cells) => { docs[`data/users/someone/${doc}`] = { v: 1, c: Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, Array.isArray(v) && typeof v[0] === 'number' && v.length === 2 && v[2] === undefined && k.includes('.') && false ? v : [at - 60_000, v]])) }; };
  put('me', { name, school: '', year: 'Sophomore', target: 'Summer analyst, energy', start: 'some', also: ['energy'], minutes: 5, since: at - 60 * DAY, plate: 3 });
  const d = (n) => dayAt(at, n);
  if (firms) {
    const dates = {}, F = (id, cells) => put(`firm-${id}`, { added: at - 20 * DAY, ...cells });
    F('f1', { name: 'Grackle & Pine', city: 'Houston, TX', kind: 'energy', group: 'Upstream', role: 'Summer analyst', term: 'Summer 2028', url: 'https://example.com/jobs/114', stage: 'interviewing', why: 'I grew up near Beaumont, and my neighbor sold his service company to a larger one in 2023. I watched him not know who to trust. Marisol told me that half your clients are owners like him, and I love the culture. I would learn a lot here.', 
      'p:p1': { name: 'Marisol Vance', role: 'Analyst', who: '', alum: true, met: 'Career fair in October. She joined out of college two years ago.', ask: 'Did the pipeline deal she mentioned close?' }, 'p:p2': { name: 'Tomas Reyburn', role: 'Managing Director', who: '', alum: false, met: '', ask: '' },
      't:t1': { person: 'p1', day: d(-9), notes: 'Said the first week is all formatting.\nTold me to read a reserve report before the interview.', asked: ['How does work get handed out here? Does one person assign it, or do people come to you?'], thanked: d(-9) },
      'f:what': { text: 'Advises owners of oil and gas companies on selling fields and whole companies. About 45 people in Houston and Denver.', url: 'https://example.com/about', from: 'claude', checked: true },
      'f:deal1': { text: 'Advised Pinyon Fork Energy on the sale of its acreage in the Delaware Basin in September 2026.', url: 'https://example.com/pinyon', from: 'claude', checked: true },
      'f:deal2': { text: 'Raised a $75m reserve-based loan for a family-owned producer in June 2026.', url: 'https://example.com/loan', from: 'claude', checked: false },
      'd:d1': { zone: 'America/Chicago', minutes: 45, place: '', link: 'https://example.com/call/88', people: ['p1', 'p2'], version: 1, after: '' }, 'd:d9': { zone: 'America/New_York', minutes: 30, place: '', link: '', people: ['p1'], version: 0, after: '' } });
    dates.d1 = { kind: 'interview', title: 'First round', day: today === 'interview' ? d(0) : d(2), time: '10:00', firm: 'Grackle & Pine' }; dates.d9 = { kind: 'call', title: 'Call', day: d(-9), time: '15:00', firm: 'Grackle & Pine' };
    F('f2', { name: 'Thistle & Wren', city: 'New York', kind: 'boutique', group: 'Healthcare', stage: 'talking', 'p:p3': { name: 'Ty Okafor', role: 'Associate, Healthcare', who: '', alum: false, met: 'Wrote to him in November.', ask: '' }, 'd:d2': { zone: 'America/New_York', minutes: 20, place: '555 0142', link: '', people: ['p3'], version: 0, after: '' } });
    if (today !== 'none') dates.d2 = { kind: 'call', title: 'Call', day: d(0), time: today === 'interview' ? '16:00' : '10:00', firm: 'Thistle & Wren' };
    F('f3', { name: 'Oxbow Lantern Partners', city: 'Dallas, TX', kind: 'middle', stage: 'applied', next: 'Write to someone there', nextOn: d(1) });
    F('f4', { name: 'Quillback Partners', city: 'Houston, TX', kind: 'boutique', stage: 'looking', 'd:d3': { zone: '', minutes: 0, place: '', link: '', people: [], version: 0, after: '' }, 'in:#4': { id: '4', firm: 'Quillback Partners', role: 'Summer Analyst', term: 'Summer 2028', city: 'Houston, TX', url: 'https://example.com/q', deadline: d(6), status: 'target', source: 'Career center' } });
    dates.d3 = { kind: 'deadline', title: 'Application deadline for Quillback Partners', day: d(6) };
    F('f5', { name: 'Marrow Creek Advisors', city: 'Austin, TX', stage: 'talking' });
    F('f6', { name: 'Saltmarsh & Rook', city: 'Houston, TX', kind: 'credit', stage: 'offer', next: 'Call them back', nextOn: d(3) });
    F('f7', { name: 'Ember Hollow Capital', kind: 'fund', city: 'Dallas, TX', stage: 'looking' });
    F('f8', { name: 'Cobalt Heron Securities', kind: 'large', city: 'New York', stage: 'applied' });
    F('f9', { name: 'Two Cranes Advisory', stage: 'looking' });
    F('f10', { name: 'Fallowfield Stroud', city: 'Chicago', kind: 'sector', stage: 'closed' });
    F('f11', { name: 'Juniper Slate & Co.', city: 'Charlotte', kind: 'middle', stage: 'closed' });
    F('f12', { name: 'Harbor Thistle Partners of the Upper Gulf Coast', city: 'Corpus Christi, TX', kind: 'energy', stage: 'looking', next: 'Find someone to talk to' });
    const STAGES = ['looking', 'applied', 'talking', 'looking', 'applied', 'interviewing', 'looking', 'closed'], CITIES = ['Houston, TX', 'Dallas, TX', 'New York', 'Denver', 'Austin, TX', 'Tulsa'], A = ['Alder', 'Birchmoor', 'Cinder', 'Dovecote', 'Elkhorn', 'Fenwick', 'Gannet', 'Hollow', 'Ironwood', 'Kestrel'], B = ['Partners', 'Advisors', 'Capital', '& Co.', 'Securities'];
    for (let i = 0; i < more; i++) { const id = `m${i}`, stage = STAGES[i % STAGES.length]; F(id, { name: `${A[i % A.length]} ${B[(i * 3 + Math.floor(i / 10)) % B.length]}`, city: CITIES[i % CITIES.length], kind: ['energy', 'boutique', 'middle', 'fund', ''][i % 5], stage, ...(i % 3 === 0 && stage !== 'closed' ? { next: ['Write to someone there', 'Send the application', 'Ask for a call'][i % 3], nextOn: d(i % 9) } : {}) }); }
    put('dates', dates);
    put('opening', { text: 'I grew up near Beaumont, where my parents run a hardware store, and I have kept its books since I was sixteen. That got me into accounting and then into how companies are sold. This year I ran the energy group of our student fund. I want to do that work with real owners, close to home, and that is why I am here.' });
  }
  if (stories) put('stories', { s1: { title: 'The shift that lost its organizer', what: 'Three days before Thanksgiving our food bank shift had nobody in charge.', task: 'Someone had to find twenty people by Thursday.', did: 'I took the list and called everyone that evening.', result: 'All 20 places were filled by nine.', learned: 'I ask who is in charge on the first day now.', themes: ['leadership', 'pressure'], at: at - 9 * DAY }, s2: { title: 'The bills that were always a little high', what: 'At my summer job I found that one supplier had overcharged us for five months.', task: '', did: '', result: '', learned: '', themes: ['detail', 'mistake'], at: at - 5 * DAY } });
  if (pitch) put('pitch', { story: ['I grew up near Beaumont, where my parents run a hardware store, and I have kept its books since I was sixteen.', 'That got me into accounting, and then into how companies are sold.', 'This year I ran the energy group of our student fund.', 'I want to do that work with real owners, close to home, and that is why I am here.'], why: ['', '', '', ''] });
  // Answers: people get better at what they practice.
  const n = { none: 0, one: 1, week: 60, month: 420, year: 10_000, wrong: 80 }[log], span = { none: 1, one: 1, week: 6, month: 34, year: 360, wrong: 20 }[log] * DAY, logs = {};
  const pool = rows.filter((r) => !r[2].startsWith('founder')), level = {};
  const times = Array.from({ length: n }, () => at - 3_600_000 - rnd() * span).sort((a, b) => a - b);
  times.forEach((t, i) => {
    const r = pool[Math.floor(rnd() ** 1.6 * pool.length)], skill = r[2].split(',')[0];
    level[skill] = (level[skill] ?? 0) + 1;
    const p = log === 'wrong' ? 0 : Math.min(0.92, 0.35 + level[skill] * 0.05 - (r[7] - 1) * 0.1), right = rnd() < p, sure = rnd() < 0.15 ? -1 : right ? (rnd() < 0.6 ? 2 : 1) : rnd() < 0.3 ? 2 : rnd() < 0.6 ? 1 : 0;
    const tt = Math.floor(t), day = dayAt(tt);
    (logs[day] ??= {})[`${tt.toString(36)}.${(i % 1296).toString(36).padStart(4, '0')}`] = [tt, [r[0], right ? 100 : Math.floor(rnd() * 60), Math.round(15_000 + rnd() * 80_000), sure, rnd() < 0.1 ? 1 : 0, 0, Math.floor(rnd() * 1e9)]];
  });
  for (const [day, c] of Object.entries(logs)) { const e = Object.entries(c); for (let k = 0; k * 1200 < e.length; k++) docs[`data/users/someone/log-${day}${k ? `.${k + 1}` : ''}`] = { v: 1, c: Object.fromEntries(e.slice(k * 1200, (k + 1) * 1200)) }; }
  if (log === 'month' || log === 'year') {
    put('done', { 'lesson:acct.link': { kind: 'lesson', at: at - 12 * DAY, times: 2 }, 'lesson:ev.bridge': { kind: 'lesson', at: at - 3 * DAY, times: 1 }, 'interview:first-1': { kind: 'interview', at: at - 6 * DAY, times: 1, score: 0.64, best: 0.64, ms: 22 * 60_000 }, 'interview:super-1': { kind: 'interview', at: at - 2 * DAY, times: 1, score: 0.7, best: 0.7, ms: 48 * 60_000 }, 'sheet:three-statement': { kind: 'sheet', at: at - 5 * DAY, times: 1, score: 0.9, best: 0.9, ms: 31 * 60_000 }, 'deal:harbor': { kind: 'deal', at: at - 1 * DAY, times: 1 } });
    put('toys', { t1: { shape: 'plate', title: 'Harbor Freightways', line: '$140m sale to Alder Foods', note: 'Advisor to the seller', at: at - 1 * DAY, tint: 2, seed: 5, from: 'deal' }, t2: { shape: 'arch', title: 'Superday', line: 'Four interviews in one evening', at: at - 2 * DAY, tint: 1, seed: 8, from: 'interview' }, t3: { shape: 'hex', title: 'Three statements', line: 'Built in 31 minutes', at: at - 5 * DAY, tint: 3, seed: 3, from: 'sheet' } });
  }
  return docs;
}
