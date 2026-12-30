/**
 * When firms take applications for a summer. This goes out of date, so it says when it was checked, and it stops saying "now" once the season is over.
 * Next year: look again, and change the dates here.
 */
import { longDay, type Day } from '~/core/time';

interface Season { /** The summer they hire for. */ summer: number; /** The day somebody looked. */ checked: Day; /** Large banks are done by about then. */ until: Day }
const SEASON: Season = { summer: 2028, checked: '2026-12-30', until: '2027-03-31' };

export const LISTS: readonly { name: string; url: string }[] = [
  { name: 'US programs, with the day each one opened', url: 'https://app.the-trackr.com/us-finance' },
  { name: 'Openings in Houston, with deadlines', url: `https://sifter.finance/jobs/city/houston-tx/${SEASON.summer}` },
];

/** What to tell somebody about it on a given day. */
export function season(day: Day, s: Season = SEASON): { open: boolean; text: string[]; note: string } {
  const open = day <= s.until, y = s.summer;
  return {
    open,
    text: [
      `For summer ${y}, the first large banks took applications in September ${y - 2}, and most of the others by Christmas. Several had closed before the year was over, some of them in Houston. ${open ? 'So look this week, and go by the deadline on the posting itself.' : `If they keep to that calendar, summer ${y + 1} starts in September ${y - 1}.`}`,
      'Small local firms go on hiring for months after that, often without a posting. Write to them directly.',
    ],
    note: `Checked on ${longDay(s.checked).replace(/^\w+, /, '')}, ${s.checked.slice(0, 4)}.`,
  };
}
