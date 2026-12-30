import { describe, expect, it } from 'vitest';
import { Rng } from '~/core/rng';
import { calendarFile, escaped, fold, type CalendarEvent } from '~/firms/ics';

const STAMP = Date.UTC(2026, 11, 30, 15, 4, 5), size = (s: string) => new TextEncoder().encode(s).length;
const unfold = (file: string) => file.replace(/\r\n[ \t]/g, '');
/** Reads a file back the way a calendar does, by the rules of the standard and without using any of our code. */
function read(file: string) {
  expect(file.endsWith('\r\n')).toBe(true);
  expect(file.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  for (const l of file.split('\r\n')) expect(size(l), l).toBeLessThanOrEqual(75);
  const words = (s: string) => s.replace(/\\([\\;,nN])/g, (_, c: string) => (c === 'n' || c === 'N' ? '\n' : c)), events: Record<string, string>[] = [], open: string[] = [];
  for (const l of unfold(file).split('\r\n').filter(Boolean)) {
    const [, name, args, value] = /^([A-Z-]+)((?:;[^:]*)?):(.*)$/.exec(l) ?? [];
    expect(name, l).toBeTruthy();
    if (name === 'BEGIN') { open.push(value); if (value === 'VEVENT') events.push({}); continue; }
    if (name === 'END') { expect(open.pop()).toBe(value); continue; }
    if (open.at(-1) === 'VEVENT') { expect(events.at(-1)![name], `${name} twice`).toBeUndefined(); events.at(-1)![name] = args + '|' + (['SUMMARY', 'LOCATION', 'DESCRIPTION'].includes(name) ? words(value) : value); }
    if (open.at(-1) === 'VALARM') events.at(-1)![`ALARM-${name}`] = value;
  }
  expect(open).toEqual([]);
  return events;
}
const one = (e: Partial<CalendarEvent>) => read(calendarFile([{ id: 'd1', title: 'Interview with Quillback Partners', day: '2027-01-15', ...e }], STAMP))[0];

describe('a calendar file', () => {
  it('starts and ends the way the standard wants', () => {
    const lines = calendarFile([], STAMP).split('\r\n');
    expect(lines).toEqual(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bullpen//Interview dates//EN', 'CALSCALE:GREGORIAN', 'END:VCALENDAR', '']);
  });
  it('writes a time in another city as the one moment it is', () => {
    expect(one({ time: '10:00', zone: 'America/Chicago', minutes: 45, remind: 60, version: 2 })).toEqual({ UID: '|d1@bullpen', DTSTAMP: '|20261230T150405Z', SEQUENCE: '|2', DTSTART: '|20270115T160000Z', DTEND: '|20270115T164500Z', SUMMARY: '|Interview with Quillback Partners', 'ALARM-ACTION': 'DISPLAY', 'ALARM-DESCRIPTION': 'Interview with Quillback Partners', 'ALARM-TRIGGER': '-PT60M' });
    expect(one({ day: '2027-07-15', time: '09:00', zone: 'America/New_York' }).DTSTART).toBe('|20270715T130000Z');
    // Late in the evening in the West is already the next day in UTC.
    expect(one({ time: '18:00', zone: 'America/Los_Angeles' })).toMatchObject({ DTSTART: '|20270116T020000Z', DTEND: '|20270116T030000Z' });
  });
  it('writes a deadline as a whole day that does not block the calendar', () => {
    const e = one({ title: 'Application deadline for Quillback', day: '2027-12-31' });
    expect(e).toMatchObject({ DTSTART: ';VALUE=DATE|20271231', DTEND: ';VALUE=DATE|20280101', TRANSP: '|TRANSPARENT' });
  });
  it('keeps commas, semicolons, backslashes and new lines in words', () => {
    const place = 'Floor 3; 12 Harbor St, Houston\\Annex', about = 'Ask for the front desk.\r\nBring two copies,\nand a pen.';
    const e = one({ place, about });
    expect([e.LOCATION, e.DESCRIPTION]).toEqual(['|' + place, '|Ask for the front desk.\nBring two copies,\nand a pen.']);
    expect(escaped('a\\nb')).toBe('a\\\\nb');
    expect(escaped('x\u0007\u0000y')).toBe('xy');
  });
  it('folds long lines at 75 bytes and never inside a letter', () => {
    const title = 'Café ☕ naïve “quotes” 🙂 '.repeat(12), folded = fold('SUMMARY:' + title);
    expect(folded.split('\r\n').length).toBeGreaterThan(4);
    for (const l of folded.split('\r\n')) { expect(size(l)).toBeLessThanOrEqual(75); expect(l).not.toContain('\ufffd'); }
    expect(one({ title }).SUMMARY).toBe('|' + title);
  });
  it('only takes safe links, and nothing can break out of its line', () => {
    expect(one({ url: 'https://example.com/call?id=1,2;3' }).URL).toBe('|https://example.com/call?id=1,2;3');
    expect(one({ url: 'javascript:alert(1)' }).URL).toBeUndefined();
    const e = read(calendarFile([{ id: 'd1', title: 'A\r\nEND:VEVENT\r\nBEGIN:VEVENT', day: '2027-01-15', place: 'x\nATTENDEE:mailto:a@example.com' }], STAMP));
    expect(e).toHaveLength(1);
    expect(Object.keys(e[0])).not.toContain('ATTENDEE');
  });
  it('reads back whatever goes in', () => {
    const rng = new Rng(9), bits = ['Meet', ' ', ',', ';', '\\', '\n', 'é', '🙂', ':', '"', 'https://x.example', '漢字', '\\n', 'A long word that goes on'];
    for (let i = 0; i < 300; i++) {
      const words = Array.from({ length: rng.int(1, 40) }, () => rng.pick(bits)).join('');
      expect(one({ title: words, about: words, place: words })).toMatchObject({ SUMMARY: '|' + words, DESCRIPTION: '|' + words, LOCATION: '|' + words });
    }
  });
  it('puts several days in one file, each with its own number', () => {
    const e = read(calendarFile([{ id: 'a', title: 'A', day: '2027-01-15' }, { id: 'b', title: 'B', day: '2027-01-16', time: '08:00', zone: 'Europe/London' }], STAMP));
    expect(e.map((x) => x.UID)).toEqual(['|a@bullpen', '|b@bullpen']);
  });
});
