/** Small words that several sentences need: counts written out, and names from the industry files fitted into the middle of a sentence. */
import { plain } from '~/core/fmt';

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** "six", "14", "1,340": the way a sentence writes a count. */
export const inWords = (n: number): string => WORDS[n] ?? plain(n, 0);
/** "six clinics", "one clinic", "14 clinics". */
export function some(n: number, label: string): string {
  const what = midway(label);
  return `${inWords(n)} ${n === 1 ? what.replace(/s( and .*)?$/, '') : what}`;
}
/** A name from a list, fitting in the middle of a sentence. "MRI scans" and "Medicare" keep their capitals. */
export const midway = (s: string): string => (/^([A-Z]{2}|Medicare|Medicaid|Bluetooth|Wi-Fi|Hispanic|Texas|Permian|Gulf|Oklahoma|Louisiana|Appalach|Rock|North|South|East|West)/.test(s) ? s : s[0].toLowerCase() + s.slice(1));
/** The name of a segment where "business" follows: its repair business, its “meat shipped to homes” business. */
export const segment = (s: string): string => (/ (of|to|for|with|from|in|on|at|by|sold|and) /.test(s) ? `“${midway(s)}”` : midway(s));
