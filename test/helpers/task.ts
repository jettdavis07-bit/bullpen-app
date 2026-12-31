/** What every question the app can ask is checked for. */
import { apart, check, perfect, type Response } from '~/core/check';
import type { Block, Draft } from '~/core/exercise';
import { fmt } from '~/core/fmt';
import { text } from '~/core/rich';
import { sumProblems } from './sums';
import { mathProblems, problems } from './text';

const blank = (t: Draft): Response => {
  switch (t.kind) {
    case 'number': case 'flow': case 'grid': return { kind: t.kind, values: {} };
    case 'choice': return { kind: 'choice', picked: [] };
    case 'order': return { kind: 'order', order: t.items.map((_, i) => t.items.length - 1 - i) };
    case 'match': return { kind: 'match', picks: t.pairs.map(() => null) };
    case 'sort': return { kind: 'sort', bins: t.cards.map(() => null) };
    case 'recall': return { kind: 'recall', text: '', hit: [] };
    case 'estimate': case 'word': return { kind: t.kind, value: '' };
    case 'rapid': return { kind: 'rapid', values: t.items.map(() => ''), ms: [] };
  }
};
/** Every name a question may use. The compiler lets a misspelled one through when a drill returns its question from inside a function, and then the page leaves it out without a word. */
const SHARED = ['kind', 'prompt', 'show', 'hints', 'solution', 'seconds', 'item', 'id', 'title', 'skills', 'level'];
const OWN: Record<Draft['kind'], string[]> = {
  number: ['fields'], choice: ['options', 'many', 'fixed'], flow: ['lines', 'unit'], order: ['items', 'first', 'last'], match: ['pairs', 'extra'], sort: ['bins', 'cards'], grid: ['head', 'rows', 'unit', 'decimals'],
  recall: ['points', 'talk', 'follow'], estimate: ['label', 'unit', 'answer', 'factor'], rapid: ['items'], word: ['label', 'accept'],
};
const unknown = (thing: object, known: string[], at: string): string[] => Object.keys(thing).filter((k) => !known.includes(k)).map((k) => `${at}: nothing reads "${k}"`);
const FIELD = ['id', 'label', 'unit', 'answer', 'within', 'decimals', 'traps', 'also'], names = (t: Draft, at: string): string[] => [
  ...unknown(t, [...SHARED, ...OWN[t.kind]], at), ...unknown(t.solution, ['answer', 'steps', 'rule', 'say'], `${at} solution`), ...t.solution.steps.flatMap((s) => unknown(s, ['say', 'math', 'show', 'label', 'value', 'unit'], `${at} step`)),
  ...(t.kind === 'number' ? t.fields.flatMap((f) => unknown(f, FIELD, `${at} field`)) : t.kind === 'choice' ? t.options.flatMap((o) => unknown(o, ['text', 'correct', 'why'], `${at} option`)) : t.kind === 'sort' ? t.cards.flatMap((c) => unknown(c, ['text', 'bin', 'why'], `${at} card`)) : t.kind === 'match' ? t.pairs.flatMap((p) => unknown(p, ['left', 'right'], `${at} pair`))
    : t.kind === 'flow' ? t.lines.flatMap((l) => unknown(l, ['id', 'part', 'label', 'answer', 'ask', 'total', 'note', 'also', 'from'], `${at} line`)) : t.kind === 'recall' ? t.points.flatMap((p) => unknown(p, ['id', 'text', 'must'], `${at} point`)) : t.kind === 'rapid' ? t.items.flatMap((q) => unknown(q, ['ask', 'answer', 'unit', 'within'], `${at} item`))
    : t.kind === 'grid' ? t.rows.flatMap((r) => [...unknown(r, ['label', 'cells', 'total', 'head'], `${at} row`), ...r.cells.flatMap((c) => (typeof c === 'object' ? unknown(c, [...FIELD, 'ask', 'given'], `${at} cell`) : []))]) : []),
];
const finite = (...xs: (number | undefined)[]): boolean => xs.every((x) => x === undefined || Number.isFinite(x));

export function blockProblems(b: Block, at: string): string[] {
  const out: string[] = [];
  if (b.type === 'facts') { if (!b.items.length) out.push(`${at}: empty facts`); b.items.forEach((i) => { if (typeof i.value === 'number' && !finite(i.value)) out.push(`${at}: ${i.label} is not a number`); out.push(...problems(i.label, `${at} label`)); if (typeof i.value === 'string') out.push(...problems(i.value, `${at} ${i.label}`)); }); }
  if (b.type === 'table') { const n = Math.max(...b.rows.map((r) => r.length)); if (!b.rows.length || b.rows.some((r) => r.length !== n) || (b.head && b.head.length !== n)) out.push(`${at}: uneven table`); b.rows.flat().forEach((c) => { if (typeof c === 'number' && !finite(c)) out.push(`${at}: a cell is not a number`); }); }
  if (b.type === 'quote' || b.type === 'text') out.push(...problems(b.text, at));
  if (b.type === 'chart') {
    const c = b.chart;
    const nums = c.kind === 'line' || c.kind === 'stack' ? c.series.flatMap((s) => s.values) : c.kind === 'bar' ? c.values : c.kind === 'waterfall' ? c.steps.map((s) => s.value) : c.kind === 'football' ? c.rows.flatMap((r) => [r.low, r.high]) : c.values.flat();
    if (!nums.length || !finite(...nums)) out.push(`${at}: chart with no numbers or broken ones`);
    if ((c.kind === 'line' && c.series.some((s) => s.values.length !== c.x.length)) || (c.kind === 'bar' && c.values.length !== c.labels.length) || (c.kind === 'stack' && c.series.some((s) => s.values.length !== c.labels.length))) out.push(`${at}: chart lengths do not match`);
  }
  return out;
}

export function taskProblems(t: Draft, at = 'task'): string[] {
  const out: string[] = [...problems(t.prompt, `${at} prompt`), ...sumProblems(t, at), ...names(t, at)];
  t.show?.forEach((b, i) => out.push(...blockProblems(b, `${at} show ${i}`)));
  t.hints?.forEach((h, i) => out.push(...problems(h, `${at} hint ${i}`)));
  out.push(...problems(t.solution.answer, `${at} answer`));
  if (!t.solution.steps.length) out.push(`${at}: no worked steps`);
  t.solution.steps.forEach((s, i) => { out.push(...problems(s.say, `${at} step ${i}`)); if (s.math) out.push(...mathProblems(s.math, `${at} step ${i}`)); if (s.show) out.push(...blockProblems(s.show, `${at} step ${i}`)); });
  if (t.solution.rule) out.push(...problems(t.solution.rule, `${at} rule`));
  if (t.solution.say) out.push(...problems(t.solution.say, `${at} say`));
  switch (t.kind) {
    case 'number':
      if (!t.fields.length || new Set(t.fields.map((f) => f.id)).size !== t.fields.length) out.push(`${at}: fields missing or repeated`);
      for (const f of t.fields) {
        if (!finite(f.answer)) out.push(`${at}: ${f.id} has no finite answer`);
        for (const tr of f.traps ?? []) { out.push(...problems(tr.note, `${at} trap`)); if (!apart(tr.value, f.answer, f.unit, f.within, f.decimals) || [fmt(tr.value, f.unit, { decimals: f.decimals }), f.unit === 'pct' ? `${tr.value * 100}%` : String(tr.value)].every((typed) => check({ ...t, fields: [f] }, { kind: 'number', values: { [f.id]: typed } }).right)) out.push(`${at}: trap ${tr.value} on ${f.id} is close enough to be right (${f.answer})`); }
      }
      break;
    case 'choice': {
      const good = t.options.filter((o) => o.correct).length;
      if (t.options.length < 2 || !good || (!t.many && good !== 1)) out.push(`${at}: ${t.options.length} options, ${good} right`);
      if (new Set(t.options.map((o) => text(o.text))).size !== t.options.length) out.push(`${at}: repeated options`);
      t.options.forEach((o, i) => { out.push(...problems(o.text, `${at} option ${i}`)); if (o.why) out.push(...problems(o.why, `${at} option ${i} why`)); });
      break;
    }
    case 'flow': {
      const sum = (part: string) => t.lines.filter((l) => l.part === part);
      if (!t.lines.some((l) => l.ask)) out.push(`${at}: nothing asked`);
      if (new Set(t.lines.map((l) => l.id)).size !== t.lines.length) out.push(`${at}: repeated line ids`);
      if (!t.lines.every((l) => finite(l.answer))) out.push(`${at}: a line is not a number`);
      const assets = sum('bs').find((l) => l.id === 'assets'), claims = sum('bs').find((l) => l.id === 'claims');
      if (assets && claims && Math.abs(assets.answer - claims.answer) > 1e-6) out.push(`${at}: does not balance (${assets.answer} and ${claims.answer})`);
      t.lines.forEach((l) => l.note && out.push(...problems(l.note, `${at} line ${l.id}`)));
      t.lines.forEach((l, i) => {
        if (!l.from) return;
        const above = new Map(t.lines.slice(0, i).map((x) => [x.id, x.answer])), lost = l.from.filter(([id]) => !above.has(id));
        if (lost.length) out.push(`${at}: ${l.id} is made of ${lost.map(([id]) => id).join(', ')}, which ${lost.length > 1 ? 'are' : 'is'} not above it`);
        else if (Math.abs(l.from.reduce((a, [id, sign]) => a + sign * above.get(id)!, 0) - l.answer) > 1e-6) out.push(`${at}: ${l.id} is not the sum of its parts`);
      });
      break;
    }
    case 'order': if (t.items.length < 3 || new Set(t.items).size !== t.items.length) out.push(`${at}: too few or repeated items`); t.items.forEach((x, i) => out.push(...problems(x, `${at} item ${i}`))); break;
    case 'match': if (t.pairs.length < 3 || new Set(t.pairs.map((p) => p.left)).size !== t.pairs.length) out.push(`${at}: too few or repeated pairs`); t.pairs.forEach((p, i) => out.push(...problems(p.left, `${at} left ${i}`), ...problems(p.right, `${at} right ${i}`))); break;
    case 'sort': if (t.cards.some((c) => !t.bins.some((b) => b.id === c.bin))) out.push(`${at}: a card has no bin`); if (new Set(t.cards.map((c) => c.text)).size !== t.cards.length) out.push(`${at}: repeated cards`); t.cards.forEach((c, i) => { out.push(...problems(c.text, `${at} card ${i}`)); if (c.why) out.push(...problems(c.why, `${at} card ${i} why`)); }); break;
    case 'grid': {
      const cells = t.rows.flatMap((r) => r.cells), asked = cells.filter((c) => typeof c === 'object' && 'ask' in c);
      if (!asked.length) out.push(`${at}: nothing asked`);
      if (t.rows.some((r) => !r.head && r.cells.length !== t.head.length - 1 && r.cells.length !== t.head.length)) out.push(`${at}: uneven grid`);
      for (const c of asked) if (typeof c === 'object' && 'answer' in c && !finite(c.answer)) out.push(`${at}: a cell is not a number`);
      break;
    }
    case 'recall': if (t.points.length < 2 || !t.points.some((p) => p.must)) out.push(`${at}: needs at least two points and one must-have`); t.points.forEach((p) => out.push(...problems(p.text, `${at} point ${p.id}`))); break;
    case 'estimate': if (!(t.answer > 0) || !(t.factor > 1)) out.push(`${at}: estimate needs a positive answer and a factor above 1`); break;
    case 'rapid': if (t.items.length < 4 || !t.items.every((q) => finite(q.answer))) out.push(`${at}: too few or broken items`); break;
    case 'word': if (!t.accept.length) out.push(`${at}: no accepted words`); break;
  }
  const best = check(t, perfect(t));
  if (!best.right || best.score < 0.999) out.push(`${at}: the right answer is not marked right (${best.score})`);
  if (check(t, blank(t)).right) out.push(`${at}: an empty answer is marked right`);
  return out;
}
