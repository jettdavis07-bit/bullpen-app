/** What every piece of text in the app is checked for. Returns the problems found, in words. */
import { readFileSync } from 'node:fs';
import { math, parse, terms, termId, text, type BlockNode, type Inline } from '~/core/rich';

const KNOWN = new Set(
  readFileSync(new URL('../../docs/terms.md', import.meta.url), 'utf8').split('\n').filter((l) => /^\*\*[^*]+\*\* /.test(l)).flatMap((l) => l.replace(/^\*\*[^*]+\*\*\s*/, '').split(', ')).map((s) => termId(s)),
);
export const knownTerms = (): ReadonlySet<string> => KNOWN;

/** "$31.5": cents take two digits. "$31.5m" is fine. */
const CENTS = /\$\d[\d,]*\.\d(?!\d)(?!\s?(?:k|m|mm|bn|tn|x|million|billion|trillion|thousand)\b)/;
const BANNED: [RegExp, string][] = [
  [/—|–(?!\d)/, 'a long dash (use a comma, a colon or a new sentence)'],
  [/→|⇒|➜/, 'an arrow'],
  [/undefined|NaN|\[object|Infinity/, 'a broken value'],
  [/\$-|\$\(|--\d|\+ -|- -/, 'an odd sign'],
  [/\b(delve|crucial|leverage your|robust|seamless|unlock|elevate|game.?changer|deep dive|dive in|landscape of|testament|in today's|it's worth noting|it is worth noting|importantly,|simply put|at the end of the day)\b/i, 'filler'],
  [/\p{Extended_Pictographic}/u, 'an emoji'],
  [/ {3,}\S/, 'stray spaces'],
  [/\b(\w{3,}) \1\b(?! (?:capital|that))/i, 'a doubled word'],
  // Eight, eleven and eighteen start with a vowel, and so does eighty: "an $8m loan", "a $1.8m loan".
  [/\ba \$?(?:8|1[18](?![\d,]))/i, '"a" where it should be "an"'],
  [/\ban \$?(?!8|1[18](?![\d,]))\d/i, '"an" where it should be "a"'],
  [/(?:^|[^\d.,$])1 (?:years|months|weeks|days|points|buyers|companies|shares|questions|barrels|wells|others)\b/, 'one of something, written as many'],
  [/\bby (?:only |just |about )?\$?0(?:m|%|bps)?\b(?![.,]\d)/i, 'a change of nothing'],
  [CENTS, 'dollars with one digit of cents'],
  [/\d\.\d{5}/, 'five decimals or more, which nobody reads'],
];
const OK_DOUBLE = /\b(had had|that that|very very)\b/i;

export function problems(src: string, where = ''): string[] {
  const out: string[] = [], at = where ? `${where}: ` : '';
  if (typeof src !== 'string') return [`${at}not text`];
  if (!src.trim()) return [`${at}empty`];
  const words = text(src);
  for (const [re, what] of BANNED) { const m = re.exec(words); if (m && !(what === 'a doubled word' && OK_DOUBLE.test(m[0]))) out.push(`${at}${what}: "${words.slice(Math.max(0, m.index - 25), m.index + 35).replace(/\n/g, ' ')}"`); }
  for (const t of terms(src)) if (!KNOWN.has(t)) out.push(`${at}unknown glossary term [[${t}]]`);
  if ((src.match(/\*\*/g)?.length ?? 0) % 2) out.push(`${at}unbalanced **`);
  if ((src.match(/\{\{/g)?.length ?? 0) !== (src.match(/\}\}/g)?.length ?? 0)) out.push(`${at}unbalanced {{ }}`);
  const seen = terms(src);
  if (new Set(seen).size !== seen.length) out.push(`${at}links the same term twice`);
  walk(parse(src), (s) => { if (/\*\*|==|\[\[|\]\]|\{\{|\}\}/.test(s)) out.push(`${at}markup that did not parse: "${s.slice(0, 60)}"`); });
  return out;
}
export function mathProblems(src: string, where = ''): string[] {
  const out: string[] = [];
  try { math(src); } catch (e) { out.push(`${where}: math does not parse: ${src}`); }
  if (/NaN|undefined|Infinity|—|–/.test(src)) out.push(`${where}: broken value in math: ${src}`);
  if (CENTS.test(src)) out.push(`${where}: dollars with one digit of cents: ${src}`);
  if ((src.match(/\(/g)?.length ?? 0) !== (src.match(/\)/g)?.length ?? 0)) out.push(`${where}: unbalanced brackets in math: ${src}`);
  return out;
}
function walk(b: BlockNode[], f: (s: string) => void): void {
  const inl = (xs: Inline[]): void => xs.forEach((x) => (x.t === 'text' ? f(x.v) : 'c' in x ? inl(x.c) : undefined));
  for (const x of b) if (x.t === 'p' || x.t === 'h') inl(x.c); else if (x.t === 'ul' || x.t === 'ol') x.items.forEach(inl); else if (x.t === 'table') [...(x.head ? [x.head] : []), ...x.rows].flat().forEach(inl); else if (x.t === 'call') walk(x.c, f);
}
