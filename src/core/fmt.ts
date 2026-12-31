/** How numbers are written, everywhere. Bankers put negatives in parentheses, multiples end in "x", and money in models is in millions. */
import { roundTo } from './num';

/** What a number is. It decides how it is written, how it is read back, and how close an answer has to be. */
export type Unit =
  | 'num' //      1,234.5
  | 'usd' //      $1,234.50   dollars as they are
  | 'usdm' //     $1,234.5m   the number is already in millions
  | 'usdb' //     $12.3bn     the number is already in billions
  | 'pct' //      12.5%       the number is a fraction: 0.125
  | 'bps' //      125 bps     the number is in basis points
  | 'x' //        11.2x
  | 'years' //    3.2 years
  | 'days' //     45 days
  | 'shares' //   120.0m      shares, already in millions
  | 'ps' //       $3.42       dollars per share
  | 'bbl' //      $71.50/bbl
  | 'mcf' //      $3.10/mcf
  | 'boed' //     25,400 boe/d
  | 'mmboe' //    112.0 mmboe
  | 'int'; //     1,234

export const DECIMALS: Record<Unit, number> = { num: 1, usd: 2, usdm: 1, usdb: 1, pct: 1, bps: 0, x: 1, years: 1, days: 0, shares: 1, ps: 2, bbl: 2, mcf: 2, boed: 0, mmboe: 1, int: 0 };

const PARTS: Record<Unit, [before: string, after: string]> = {
  num: ['', ''], usd: ['$', ''], usdm: ['$', 'm'], usdb: ['$', 'bn'], pct: ['', '%'], bps: ['', ' bps'], x: ['', 'x'], years: ['', ' years'], days: ['', ' days'],
  shares: ['', 'm'], ps: ['$', ''], bbl: ['$', '/bbl'], mcf: ['$', '/mcf'], boed: ['', ' boe/d'], mmboe: ['', ' mmboe'], int: ['', ''],
};

export const unitParts = (u: Unit): readonly [string, string] => PARTS[u];

/** Making a formatter is slow and using one is fast, so each kind is made once. */
const makers = new Map<number, Intl.NumberFormat>();
function maker(decimals: number, trim: boolean): Intl.NumberFormat {
  const key = decimals * 2 + (trim ? 1 : 0);
  let f = makers.get(key);
  if (!f) makers.set(key, (f = new Intl.NumberFormat('en-US', { minimumFractionDigits: trim ? 0 : decimals, maximumFractionDigits: decimals })));
  return f;
}

/** 1234.5 as "1,234.5". A plain minus sign, no currency, no parentheses. */
export function plain(x: number, decimals = 1, trim = false): string {
  if (Number.isNaN(x)) return 'n/a';
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '-∞';
  const s = maker(decimals, trim).format(roundTo(x, decimals));
  return s === '-0' ? '0' : s;
}

/** Prices in dollars and cents, where cents come in twos. */
const PRICED: ReadonlySet<Unit> = new Set<Unit>(['usd', 'ps', 'bbl', 'mcf']);

export interface FmtOptions {
  decimals?: number;
  /** Drop trailing zeros: "$12m", not "$12.0m". Good in sentences, bad in tables. A price keeps both cents or neither: "$31.50" and "$31". */
  trim?: boolean;
  /** Write negatives as (12.0). On by default. */
  parens?: boolean;
  /** Put a plus sign on positives: "+$4.0m". For changes. */
  sign?: boolean;
  /** Leave the unit marks off: "12.5" and not "12.5%". For cells under a heading that says the unit. */
  bare?: boolean;
}

/** The one formatter. `fmt(0.125, 'pct')` is "12.5%", `fmt(-4, 'usdm')` is "($4.0m)", `fmt(11.24, 'x')` is "11.2x". */
export function fmt(x: number | null | undefined, unit: Unit = 'num', o: FmtOptions = {}): string {
  if (x == null || Number.isNaN(x)) return 'n/a';
  const d = o.decimals ?? DECIMALS[unit], v = unit === 'pct' ? x * 100 : x;
  const [a, b] = o.bare ? ['', ''] : PARTS[unit];
  const r = roundTo(v, d), body = a + plain(Math.abs(r), d, o.trim && (d !== 2 || !PRICED.has(unit) || Number.isInteger(r))) + (unit === 'years' && !o.bare && plain(Math.abs(r), d, true) === '1' && o.trim ? ' year' : b);
  if (r < 0) return o.sign ? '-' + body : o.parens === false ? '-' + body : `(${body})`;
  return (o.sign && r > 0 ? '+' : '') + body;
}

/** For sentences: no trailing zeros, a minus sign and not parentheses. `say(12, 'usdm')` is "$12m". */
export const say = (x: number, unit: Unit = 'num', decimals?: number): string => fmt(x, unit, { trim: true, parens: false, decimals });

/** With the right article in front: "a $10m", "an $8m", "an 11%". Eight, eleven and eighteen start with a vowel. */
export const a = (x: string | number): string => (/^\$?(8|1[18](?![\d,]))/.test(String(x)) ? 'an ' : 'a ') + x;

/** For drawing: "-$40m" and "5 - 3" with a real minus sign that stays with its number. Hyphens inside words are left alone. */
export const minus = (s: string): string => s.replace(/(^|[\s(=:/])-(?=[$.\d])/g, '$1−\u2060').replace(/ - /g, ' − ');

/** A change, with its sign: "+$10m", "-$4m", "no change". */
export function delta(x: number, unit: Unit = 'usdm', decimals?: number): string {
  return roundTo(x, (decimals ?? DECIMALS[unit]) + (unit === 'pct' ? 2 : 0)) === 0 ? 'no change' : fmt(x, unit, { trim: true, sign: true, decimals });
}

/** Large dollar amounts at a sensible scale: 1_250_000_000 is "$1.25bn", 48_000 is "$48,000". */
export function money(dollars: number, decimals?: number): string {
  const a = Math.abs(dollars), s = dollars < 0 ? '-' : '';
  if (a >= 1e9) return `${s}$${plain(a / 1e9, decimals ?? 2, true)}bn`;
  if (a >= 1e6) return `${s}$${plain(a / 1e6, decimals ?? 1, true)}m`;
  return `${s}$${plain(a, decimals ?? 0, true)}`;
}

/** Millions at a sensible scale, for prose: 1250 is "$1.25bn", 48 is "$48m". */
export const millions = (m: number, decimals?: number): string => money(m * 1e6, decimals);

/** "1 year", "3 years", "1.5 years": the number with at most one decimal, and the word that goes with it. */
export const many = (n: number, one: string, more = one + 's'): string => {
  const shown = roundTo(n, 1);
  return `${plain(shown, 1, true)} ${shown === 1 ? one : more}`;
};
export const ordinal = (n: number): string => { const t = n % 100; return n + (t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'); };
export const list = (xs: readonly string[], and = 'and'): string => (xs.length < 2 ? xs.join('') : xs.length === 2 ? `${xs[0]} ${and} ${xs[1]}` : `${xs.slice(0, -1).join(', ')}, ${and} ${xs[xs.length - 1]}`);
/** A name in the middle of a sentence: "free cash flow", but "EBITDAX and producer multiples", "P/E" and "D&A". */
export const uncap = (s: string): string => (/^\p{Lu}(?!\p{Lu}|[/&])/u.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
export const cap = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s);
/** 95 as "1:35", 3725 as "1:02:05". */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}
/** 4 as "4 min", 95 as "1 h 35 min". */
export function minutes(min: number): string {
  if (min > 0 && min < 0.75) return 'under a minute';
  const m = Math.max(0, Math.round(min)), h = Math.floor(m / 60);
  return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`;
}
