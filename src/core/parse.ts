/** Reads the numbers people type: "1,250", "$1.2bn", "(4.5)", "12%", "3.5x", "-40 bps", "2/3", "=12*4.5". */
import type { Unit } from './fmt';

const SCALE: Record<string, number> = { k: 1e3, thousand: 1e3, m: 1e6, mm: 1e6, mn: 1e6, million: 1e6, b: 1e9, bn: 1e9, billion: 1e9, t: 1e12, tn: 1e12, trillion: 1e12 };

/** Arithmetic with + - * / ^ and parentheses. Returns null for anything else. */
export function arithmetic(src: string): number | null {
  let i = 0;
  const s = src.replace(/\s+/g, '').replace(/[×]/g, '*').replace(/[÷]/g, '/');
  const peek = () => s[i];
  function atom(): number {
    if (peek() === '(') { i++; const v = addsub(); if (peek() !== ')') throw 0; i++; return post(v); }
    if (peek() === '-') { i++; return -power(); }
    if (peek() === '+') { i++; return power(); }
    const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
    if (!m) throw 0;
    i += m[0].length;
    return post(parseFloat(m[0]));
  }
  const post = (v: number): number => { while (peek() === '%') { i++; v /= 100; } return v; };
  function power(): number { const b = atom(); if (peek() === '^') { i++; return b ** power(); } return b; }
  function muldiv(): number { let v = power(); for (;;) { const c = peek(); if (c === '*') { i++; v *= power(); } else if (c === '/') { i++; v /= power(); } else return v; } }
  function addsub(): number { let v = muldiv(); for (;;) { const c = peek(); if (c === '+') { i++; v += muldiv(); } else if (c === '-') { i++; v -= muldiv(); } else return v; } }
  try { const v = addsub(); return i === s.length && Number.isFinite(v) ? v : null; } catch { return null; }
}

/** A sum typed where a percentage goes. "1/6" and "30/120" are parts of one, so they are 16.7% and 25%. "12+3" is 15%. A percent sign settles it. */
function percentSum(v: number, typed: string): number { return typed.includes('%') || (typed.includes('/') && Math.abs(v) <= 1) ? v : v / 100; }

/** Half of the last digit that was typed, in the scale of the unit: 0.05 for "12.5", and 50 for "$1.2bn" in millions. Nothing for a sum like "2/3". */
export function typedTo(text: string, unit: Unit = 'num'): number {
  const m = /^[^\d.]*(?:\d+\.?(\d*)|\.(\d+))[^\d]*$/.exec(text.replace(/[,\s]/g, '')), got = m && readNumber(text, unit), raw = parseFloat(text.replace(/[^\d.]/g, ''));
  return m && got && raw ? 0.5 * 10 ** -(m[1] ?? m[2] ?? '').length * Math.abs(got / raw) : 0;
}

/**
 * Reads what was typed as a number in the given unit, or null when it is not a number.
 * The result is in the unit's own scale: with 'pct' both "12.5" and "12.5%" give 0.125, with 'usdm' both "$450m" and "0.45bn" give 450.
 */
export function readNumber(text: string, unit: Unit = 'num'): number | null {
  let s = text.trim().toLowerCase().replace(/(\d)\s+(\d\d?)\s*\/\s*(\d\d?)(?!\d)/, (all, last: string, top: string, bottom: string) => (+top < +bottom ? last + String(+top / +bottom).slice(1) : all)).replace(/[,\s$]|usd|dollars?/g, '').replace(/[−–—]/g, '-');
  if (!s) return null;
  let sign = 1;
  if (/^\(.*\)$/.test(s) && !/[*/^+]/.test(s) && !/\).*\(/.test(s)) { sign = -1; s = s.slice(1, -1); }
  if (s.startsWith('=')) { const v = arithmetic(s.slice(1)); return v == null ? null : unit === 'pct' ? percentSum(v, s) : v; }
  if (s.startsWith('-(') && s.endsWith(')')) { sign = -sign; s = s.slice(2, -1); }
  // a negative with the sign inside or outside: "-$4", "$-4"
  const m = /^([+-]?)(\d+\.?\d*|\.\d+)(e[+-]?\d+)?(.*)$/.exec(s);
  if (!m) return null;
  let v = parseFloat(m[2] + (m[3] ?? '')) * (m[1] === '-' ? -1 : 1) * sign;
  let tail = m[4].replace(/\/(bbl|boe|mcf|mmbtu|share|sh|unit|d|day)s?$/, '');
  if (/^%?[*/^+-]/.test(tail)) { const a = arithmetic(m[1] + m[2] + tail); return a == null ? null : (unit === 'pct' ? percentSum(a, s) : a) * sign; }
  tail = tail.replace(/(boe|bbls?|shares?|pershare|years?|yrs?|days?)$/, '').replace(/^(boe\/d|boed)$/, '');
  if ((tail === '%' || tail === 'percent' || tail === 'pct') && (unit === 'pct' || unit === 'bps' || unit === 'num')) return unit === 'bps' ? v * 100 : v / 100;
  if ((tail === 'bps' || tail === 'bp') && (unit === 'bps' || unit === 'pct' || unit === 'num')) return unit === 'pct' ? v / 1e4 : v;
  if ((tail === 'x' || tail === 'times') && (unit === 'x' || unit === 'num')) return v;
  if (tail && tail in SCALE) {
    const k = SCALE[tail];
    if (unit === 'usdm' || unit === 'shares') v = (v * k) / 1e6;
    else if (unit === 'usdb') v = (v * k) / 1e9;
    else if (unit === 'mmboe') v = tail === 'm' || tail === 'mm' ? v : (v * k) / 1e6;
    else v *= k;
    return v;
  }
  if (tail) return null;
  return unit === 'pct' ? v / 100 : v;
}
