import { afterEach, describe, expect, it, vi } from 'vitest';
import { clockWords, deviceZone, inZone, isZone, moment, readDay, soonWords, ZONES, zoneName, zoneOf } from '~/firms/when';

const TODAY = '2026-12-30', iso = (t: number) => new Date(t).toISOString().slice(0, 16), plain = (s: string) => s.replace(/[\u202f\u00a0]/g, ' ');

describe('days as people write them', () => {
  it('reads the usual ways', () => {
    for (const s of ['2027-01-15', '2027/1/15', '2027-01-15T17:00:00Z', '1/15/2027', '01/15/27', '1-15-2027', '15/1/2027', '1/15', 'Jan 15', 'January 15th, 2027', 'jan. 15 2027', 'Fri, Jan 15', '15 Jan 2027', '15-Jan-27', '15 January', '1/15/2027 11:59 PM', 'Jan 15, 2027 at 5 pm', '46402']) expect(readDay(s, TODAY), s).toBe('2027-01-15');
  });
  it('gives a day without a year the closest one', () => {
    expect([readDay('12/20', TODAY), readDay('Nov 15', TODAY), readDay('Oct 1', TODAY), readDay('Dec 28', '2027-01-03')]).toEqual(['2026-12-20', '2026-11-15', '2027-10-01', '2026-12-28']);
  });
  it('does not make a day out of anything else', () => {
    for (const s of ['', 'Rolling', 'TBD', '13/45/2027', '2027-02-30', 'soon', 'Mar', '2028', 'Q1 2027', 'Summer 2028', '3', 'week of 1/5', '1/2/3/4']) expect(readDay(s, TODAY), s).toBeNull();
  });
});

describe('time zones', () => {
  it('knows the moment behind a clock in another city, in winter and in summer', () => {
    expect(iso(moment('2027-01-15', '10:00', 'America/New_York'))).toBe('2027-01-15T15:00');
    expect(iso(moment('2027-07-15', '10:00', 'America/New_York'))).toBe('2027-07-15T14:00');
    expect(iso(moment('2027-01-15', '10:00', 'America/Chicago'))).toBe('2027-01-15T16:00');
    expect(iso(moment('2027-07-15', '10:00', 'America/Phoenix'))).toBe('2027-07-15T17:00');
    expect(iso(moment('2027-01-15', '23:30', 'America/Los_Angeles'))).toBe('2027-01-16T07:30');
    expect(iso(moment('2027-07-15', '09:00', 'Europe/London'))).toBe('2027-07-15T08:00');
  });
  it('gets the days when clocks change right', () => {
    // March 14, 2027: 2:00 becomes 3:00. November 7, 2027: 2:00 becomes 1:00.
    expect(iso(moment('2027-03-14', '01:30', 'America/New_York'))).toBe('2027-03-14T06:30');
    expect(iso(moment('2027-03-14', '03:30', 'America/New_York'))).toBe('2027-03-14T07:30');
    expect(inZone(moment('2027-03-14', '02:30', 'America/New_York'), 'America/New_York').time).toBe('03:30');
    expect(iso(moment('2027-11-07', '00:30', 'America/New_York'))).toBe('2027-11-07T04:30');
    expect(iso(moment('2027-11-07', '03:00', 'America/New_York'))).toBe('2027-11-07T08:00');
  });
  it('goes there and back for every hour of a year', () => {
    for (const { id } of ZONES) for (let t = Date.UTC(2027, 0, 1); t < Date.UTC(2028, 0, 1); t += 7 * 3_600_000) {
      const w = inZone(t, id), again = moment(w.day, w.time, id);
      // The one hour that happens twice can come back as either of the two.
      expect(Math.abs(again - t) === 3_600_000 ? w.day : again === t, `${id} ${iso(t)}`).toBeTruthy();
      expect(inZone(again, id)).toEqual(w);
    }
  });
  it('says both hours only when they differ', () => {
    expect(plain(clockWords('2027-01-15', '10:00', 'America/Chicago', 'America/New_York'))).toBe('10:00 AM Central, 11:00 AM for you');
    expect(plain(clockWords('2027-01-15', '10:00', 'America/New_York', 'America/New_York'))).toBe('10:00 AM');
    expect(plain(clockWords('2027-01-15', '10:00', 'America/Detroit', 'America/New_York'))).toBe('10:00 AM');
    expect(plain(clockWords('2027-01-15', '10:00', '', 'America/New_York'))).toBe('10:00 AM');
    expect(plain(clockWords('2027-01-15', '23:30', 'America/Los_Angeles', 'America/New_York'))).toBe('11:30 PM Pacific, 2:30 AM Saturday for you');
  });
  it('knows where people recruit, and leaves the rest alone', () => {
    expect(['Houston, TX', 'New York', 'Washington, D.C.', 'San Francisco', 'London', 'Dallas / Houston', 'Remote', ''].map(zoneOf)).toEqual(['America/Chicago', 'America/New_York', 'America/New_York', 'America/Los_Angeles', 'Europe/London', 'America/Chicago', null, null]);
    expect(ZONES.every((z) => isZone(z.id))).toBe(true);
    expect([isZone('Mars/Base'), isZone(''), isZone(null), isZone(deviceZone())]).toEqual([false, false, false, true]);
    expect([zoneName('America/Chicago'), zoneName('Asia/Tokyo')]).toEqual(['Central', 'Japan']);
  });
  it('counts down only when it is close', () => {
    const at = (min: number) => soonWords(min * 60_000, 0);
    expect([1, 7, 41, 99, 125, 700, 721, -5].map(at)).toEqual(['now', 'in 7 minutes', 'in 40 minutes', 'in 100 minutes', 'in about 2 hours', 'in about 12 hours', '', '']);
  });
});
afterEach(() => vi.restoreAllMocks());
