/** Finds the numbers in what someone said, whether a microphone wrote "$7.5 million" or "seven and a half million", and checks them against the answer. */
import { close, diagnose } from '~/core/check';
import type { Within, Trap } from '~/core/exercise';
import { fmt, type Unit } from '~/core/fmt';
import { roundTo } from '~/core/num';
import { text } from '~/core/rich';

export interface Heard { value: number; /** What came with it: "million", "%", "x"... */ mark: '' | 'k' | 'm' | 'bn' | '%' | 'x' | 'bps'; /** Where it stands in the text. */ at: number; end: number; /** "four eighty", which may mean 480 or 4.80. */ loose?: number }

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const small = new Map<string, number>([...ONES.map((w, i): [string, number] => [w, i]), ...TENS.map((w, i): [string, number] => [w, 20 + i * 10]), ['fourty', 40]]);
const SCALES: Record<string, Heard['mark']> = { thousand: 'k', k: 'k', grand: 'k', million: 'm', millions: 'm', mm: 'm', m: 'm', mil: 'm', billion: 'bn', billions: 'bn', bn: 'bn', b: 'bn', percent: '%', '%': '%', percentage: '%', pct: '%', times: 'x', x: 'x', turns: 'x', bps: 'bps', basis: 'bps' };

/** Every number in the text, in order. "Zero" and "one" alone are left out: they are nearly always just words. */
export function numbersIn(said: string): Heard[] {
  const out: Heard[] = [], re = /(-\s?)?\(?\$?\s?(\d[\d,]*\.?\d*|\.\d+)\)?|[a-z]+(?:-[a-z]+)*|%/gi, words: { w: string; at: number; end: number; n?: number }[] = [];
  for (let m = re.exec(said); m; m = re.exec(said)) {
    if (m[2] != null) words.push({ w: '#', at: m.index, end: m.index + m[0].length, n: parseFloat(m[2].replace(/,/g, '')) * (m[1] || /^\(.*\)$/.test(m[0]) ? -1 : 1) });
    else { let at = m.index; for (const w of m[0].toLowerCase().split('-')) { words.push({ w, at, end: at + w.length }); at += w.length + 1; } }
  }
  for (let i = 0; i < words.length; ) {
    const start = i;
    let value: number | null = null, loose: number | undefined;
    if (words[i].w === '#') value = words[i++].n!;
    else if (small.has(words[i].w) || (/^an?$/.test(words[i].w) && words[i + 1]?.w === 'hundred')) {
      // Groups under a thousand, then an optional thousand: "two hundred and forty", "one thousand two hundred".
      const group = (): number | null => {
        let v: number | null = null, any = false;
        const parts: number[] = [];
        for (; i < words.length; i++) {
          const w = words[i].w, n = small.get(w);
          if (n != null) {
            const last = parts[parts.length - 1];
            if (any && last != null && !(last >= 20 && last % 10 === 0 && last < 100 && n < 10 && n > 0)) { if (v == null && parts.length === 1 && last > 0 && last < 10 && n >= 10) { loose = last + n / 100; parts[0] = last * 100; parts.push(n); continue; } break; }
            parts.push(n); any = true;
          } else if (w === 'hundred' && (any || /^an?$/.test(words[i - 1]?.w ?? ''))) { v = (v ?? 0) + (parts.reduce((a, b) => a + b, 0) || 1) * 100; parts.length = 0; any = false; loose = undefined; }
          else if (/^an?$/.test(w) && words[i + 1]?.w === 'hundred' && v == null && !any) continue;
          else if (w === 'and' && v != null && small.has(words[i + 1]?.w ?? '')) continue;
          else break;
        }
        return parts.length || v != null ? (v ?? 0) + parts.reduce((a, b) => a + b, 0) : null;
      };
      value = group();
      if (value != null && words[i]?.w === 'thousand' && small.has(words[i + 1]?.w ?? '')) { i++; const rest = group(); value = value * 1000 + (rest ?? 0); }
      if (value != null && words[i]?.w === 'point' && small.has(words[i + 1]?.w ?? '')) { let d = ''; for (i++; small.has(words[i]?.w ?? ''); i++) d += String(small.get(words[i].w)); value += parseFloat(`0.${d}`); loose = undefined; }
    }
    if (value == null) { i = start + 1; continue; }
    if (words[i]?.w === 'and' && /^an?$/.test(words[i + 1]?.w ?? '') && /^(half|quarter)$/.test(words[i + 2]?.w ?? '')) { value += words[i + 2].w === 'half' ? 0.5 : 0.25; i += 3; }
    let mark: Heard['mark'] = '';
    const next = words[i], gap = next ? said.slice(words[i - 1].end, next.at) : '', known = next && SCALES[next.w];
    if (known && /^[\s,-]*$/.test(gap) && !(next.w.length === 1 && gap.length > 1)) { mark = known; i++; if (next.w === 'basis' && /^points?$/.test(words[i]?.w ?? '')) i++; }
    // "seven and a half million" and "seven million and a half" both turn up.
    if (mark && words[i]?.w === 'and' && /^an?$/.test(words[i + 1]?.w ?? '') && words[i + 2]?.w === 'half') { value += 0.5; i += 3; }
    const alone = start === i - 1 && words[start].w !== '#' && value < 2 && !mark;
    if (!alone) out.push({ value: roundTo(value, 6), mark, at: words[start].at, end: words[i - 1].end, ...(loose != null ? { loose } : {}) });
  }
  return out;
}

/** What a heard number could mean in the unit of the answer. */
function meanings(h: Heard, unit: Unit): number[] {
  const v = h.value, both = (xs: number[]): number[] => (h.loose != null && !h.mark ? [...xs, h.loose] : xs);
  switch (unit) {
    case 'pct': return h.mark === 'bps' ? [v / 1e4] : h.mark === '%' || v >= 1 || v === 0 ? [v / 100] : [v / 100, v];
    case 'bps': return h.mark === '%' ? [v * 100] : [v];
    case 'usdm': case 'shares': return h.mark === 'bn' ? [v * 1000] : h.mark === 'k' ? [v / 1000] : h.mark === '%' || h.mark === 'x' ? [] : h.mark === 'm' ? [v] : both([v, ...(v >= 1e5 ? [v / 1e6] : [])]);
    case 'usdb': return h.mark === 'm' ? [v / 1000] : h.mark === '%' || h.mark === 'x' ? [] : [v];
    case 'x': return h.mark === '%' || h.mark === 'm' || h.mark === 'bn' ? [] : both([v]);
    case 'years': case 'days': return h.mark ? [] : [v];
    default: return h.mark === '%' ? [] : h.mark === 'k' ? [v * 1000] : h.mark === 'm' ? [v, v * 1e6] : h.mark === 'bn' ? [v, v * 1e9] : both([v]);
  }
}

export interface Checked { right: boolean; /** What they said, as it would be written. */ got?: string; /** The words it was said in. */ words?: string; note?: string }
export interface Wanted { label: string; unit: string; answer: number; within?: Within; decimals?: number; traps?: Trap[] }
/** Did they say the figure? Any number that is close enough counts. If none is, the last one that could have been it is taken as their answer. */
export function saidFigure(said: string, f: Wanted, given: readonly number[] = []): Checked {
  const unit = f.unit as Unit, heard = numbersIn(said);
  let last: { v: number; h: Heard } | null = null;
  for (const h of heard) for (const v of meanings(h, unit)) {
    // "Down seven and a half" says the direction in words, so the size is enough.
    if (close(v, f.answer, unit, f.within, f.decimals) || (f.answer < 0 && v > 0 && close(-v, f.answer, unit, f.within, f.decimals) && /\b(down|fall|falls|fell|drop|drops|lower|less|negative|minus|lose|decrease)\w*\b/i.test(said))) return { right: true, got: fmt(f.answer, unit, { decimals: f.decimals, trim: true, parens: false }), words: said.slice(h.at, h.end).trim() };
    if (!given.some((g) => close(v, g, unit))) last = { v, h };
  }
  if (!last) return { right: false };
  const note = diagnose(last.v, { answer: f.answer, unit, within: f.within, traps: f.traps, decimals: f.decimals });
  return { right: false, got: fmt(last.v, unit, { trim: true, parens: false }), words: said.slice(last.h.at, last.h.end).trim(), note: note && text(note) };
}
