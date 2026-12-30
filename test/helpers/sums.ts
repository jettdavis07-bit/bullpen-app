/** Reads the sums printed in a worked answer and works them out again: "$900m + $2,170m = $3,069m" is off by one, and a reader who adds it up stops trusting the page. */
import { arithmetic } from '~/core/parse';

const NUMBER = /-?\$?\d[\d,]*(?:\.\d+)?(?:\s?(?:bn|m|k|billion|million|thousand|x|%|bps)(?![a-z]))?/gi;
const SCALE: Record<string, number> = { bn: 1e9, billion: 1e9, m: 1e6, million: 1e6, k: 1e3, thousand: 1e3, x: 1, '%': 0.01, bps: 0.0001 };
/** In dollars, or in units. */
export function read(text: string): number {
  const m = /^(-?)\$?([\d,]*\.?\d*)\s?([a-z%]*)$/i.exec(text.trim());
  if (!m || !m[2]) return NaN;
  return (m[1] ? -1 : 1) * Number(m[2].replace(/,/g, '')) * (SCALE[m[3].toLowerCase()] ?? (m[3] ? NaN : 1));
}
const found = (s: string): string[] => s.match(NUMBER) ?? [], places = (s: string): number => /\.(\d+)/.exec(s)?.[1].length ?? 0;
/** What one of its last printed digit is worth. */
const digit = (s: string): number => 10 ** -places(s) * Math.abs(read(s.replace(/[\d,.]+/, '1')));
function worked(side: string): number | null {
  let s = side.replace(NUMBER, (x) => String(read(x)));
  for (let m = /sqrt\(([^()]+)\)/.exec(s); m; m = /sqrt\(([^()]+)\)/.exec(s)) { const v = arithmetic(m[1]); if (v == null) return null; s = s.replace(m[0], String(Math.sqrt(v))); }
  return arithmetic(s);
}

/** What is wrong with a printed sum, or null. Anything with words in it is left alone. */
export function untrue(math: string): string | null {
  for (const one of math.split(/,\s(?=.*=)/)) {
    const sides = one.split(/\s=\s/), got = sides.map(worked);
    if (sides.length < 2 || got.some((v) => v == null)) continue;
    // Plain adding and taking away has to be right to the last digit, because everybody can check it by eye.
    if (sides.length === 2 && / [+-] /.test(sides[0]) && !/[*/^()]/.test(sides[0]) && found(sides[1]).length === 1) {
      const fine = Math.min(...found(one).map(digit));
      if (Math.abs(got[0]! - got[1]!) > 0.05 * fine) return `"${one}" comes to ${+got[0]!.toPrecision(8)}`;
    }
    for (let i = 1; i < got.length; i++) {
      const a = got[i - 1]!, b = got[i]!, give = found(sides[i]).length > 1 ? 0 : digit((found(sides[i])[0] ?? '1')) * 0.51;
      if (Math.abs(a - b) > give + 0.004 * Math.abs(b) + 1e-9) return `"${one}" comes to ${+a.toPrecision(8)}`;
    }
  }
  return null;
}

export const UNTRUE = 'a sum that is not true';
/** The sums that are not true, anywhere inside: in the text between {{ and }}, and in the lines of a worked answer. The engines' own sentences are left out of this, because on odd numbers their parts are rounded one by one. What a student gets to see has to add up. */
export function sumProblems(x: unknown, where = ''): string[] {
  const out: string[] = [], tell = (sum: string, at: string): void => { const w = untrue(sum); if (w) out.push(`${at}: ${UNTRUE}: ${w}`); if (/\d\.\d{5}/.test(sum)) out.push(`${at}: five decimals or more: ${sum}`); };
  const go = (v: unknown, at: string): void => {
    if (typeof v === 'string') for (const [, sum] of v.matchAll(/\{\{(.+?)\}\}/g)) tell(sum, at);
    else if (Array.isArray(v)) v.forEach((y) => go(y, at));
    else if (v && typeof v === 'object') for (const [k, y] of Object.entries(v)) if (k === 'math' && typeof y === 'string') tell(y, at); else go(y, at);
  };
  go(x, where);
  return out;
}
