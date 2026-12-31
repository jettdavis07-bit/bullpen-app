// Prints a lesson or the drills of one skill as plain words, answers included, for somebody checking them.
//   node scripts/read.mjs lesson acct.link [--seed 2]
//   node scripts/read.mjs drill acct.wc [--each 2] [--level 1] [--seed 1] [--short]
//   node scripts/read.mjs drill acct.wc/days
//   node scripts/read.mjs task d:acct.wc/days:2@k3      exactly the question somebody saw. That name is in the form for a wrong answer, under "Where it is".
// With --blind the answers, hints and notes stay out and the choices come in the order of the alphabet: answer first, then print it again without --blind.
import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const seen = process.argv[2] === 'task' ? process.argv[3] ?? '' : '', exact = /^d:([^:]+):(\d)@([0-9a-z]+)$/.exec(seen), written = /^q:(\w+\.\w+)/.exec(seen);
if (written) { console.log(`That is a written question, with the same numbers for everybody: node scripts/ask.mjs ${written[1]} --answers`); process.exit(0); }
if (process.argv[2] === 'task' && !exact) { console.error('Say which, as it stands in the report: node scripts/read.mjs task d:acct.wc/days:2@k3'); process.exit(1); }
const args = exact ? ['drill', exact[1], '--level', exact[2], '--seed', String(parseInt(exact[3], 36)), '--each', '1', ...process.argv.slice(4)] : process.argv.slice(2);
const root = fileURLToPath(new URL('..', import.meta.url)), src = join(root, 'src'), val = (name, d) => (args.includes(name) ? args[args.indexOf(name) + 1] : d), short = args.includes('--short'), blind = args.includes('--blind');
const [kind, id = ''] = args, [topic, rest = ''] = id.split('.'), skill = rest.split('/')[0], from = kind === 'lesson' ? `content/lessons/${topic}/${skill}` : `drills/${topic}/${skill}`;
if (!['lesson', 'drill'].includes(kind) || !existsSync(join(src, `${from}.ts`))) { console.error(kind === 'lesson' || kind === 'drill' ? `There is no ${kind} called ${id}` : 'Say which: node scripts/read.mjs lesson acct.link, or node scripts/read.mjs drill acct.wc'); process.exit(1); }
const out = join(root, '.tmp', `read-${process.pid}.mjs`), P = (s = '') => console.log(s);
await mkdir(join(root, '.tmp'), { recursive: true });
await build({ stdin: { resolveDir: root, loader: 'ts', contents: `import * as it from '~/${from}'; export const made = it as any; export { build } from '~/core/exercise'; export { fmt } from '~/core/fmt'; export { text } from '~/core/rich'; export { Rng } from '~/core/rng'; export { taskFor } from '~/learn/place'; export { honestMinutes } from './test/learn/lesson-check';` }, bundle: true, format: 'esm', platform: 'node', outfile: out, alias: { '~': src }, jsx: 'automatic', jsxImportSource: 'preact', define: { 'import.meta.url': JSON.stringify(pathToFileURL(join(root, 'test/helpers/text.ts')).href) }, logLevel: 'error' });
let all;
try { all = await import(pathToFileURL(out).href); } finally { await rm(out, { force: true }); }
const { made, build: make, fmt, text, Rng, taskFor, honestMinutes } = all;

const pad = (s, n) => String(s).padEnd(n), num = (v, u, d) => fmt(v, u ?? 'num', { decimals: d, trim: d == null });
function block(b) {
  if (b.type === 'facts') return (b.title ? `  [${b.title}]\n` : '') + b.items.map((i) => `    ${pad(i.label, 44)} ${typeof i.value === 'number' ? num(i.value, i.unit, i.decimals) : i.value}`).join('\n');
  if (b.type === 'table') return (b.title ? `  [${b.title}]\n` : '') + [...(b.head ? [b.head] : []), ...b.rows].map((r) => '    ' + r.map((c, j) => pad(typeof c === 'number' ? fmt(c, b.unit ?? 'num', { decimals: b.decimals }) : c, j ? 14 : 40)).join(' ')).join('\n') + (b.note ? `\n    note: ${b.note}` : '');
  if (b.type === 'text') return '    ' + text(b.text);
  if (b.type === 'quote') return `    ${b.who}: "${text(b.text)}"`;
  return '    chart ' + JSON.stringify(b.chart);
}
const cell = (c, t) => (typeof c === 'string' ? c : typeof c === 'number' ? num(c, t.unit, t.decimals) : 'given' in c ? num(c.given, c.unit ?? t.unit, c.decimals ?? t.decimals) : blind ? '____' : `<${num(c.answer, c.unit, c.decimals)}>`);
const abc = (xs) => xs.map((x) => text(x)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
/** The question and nothing else. */
function ask(t) {
  P(text(t.prompt));
  t.show?.forEach((b) => P(block(b)));
  if (t.kind === 'number') t.fields.forEach((f) => P(`  ? ${f.label}: ____ (${f.unit ?? 'num'})`));
  if (t.kind === 'choice') { if (t.many) P('  (more than one can be right)'); abc(t.options.map((o) => o.text)).forEach((o) => P(`  ( ) ${o}`)); }
  if (t.kind === 'flow') t.lines.forEach((l) => P(`  ${l.part} ${pad(l.label, 40)} ${l.ask ? '____' : l.answer}`));
  if (t.kind === 'grid') { P('    ' + t.head.map((h, j) => pad(h, j ? 14 : 40)).join(' ')); t.rows.forEach((r) => P('    ' + [r.label, ...r.cells.map((c) => cell(c, t))].map((c, j) => pad(c, j ? 14 : 40)).join(' '))); }
  if (t.kind === 'sort') { P('  bins: ' + t.bins.map((b) => b.label).join(' | ')); abc(t.cards.map((c) => c.text)).forEach((c) => P(`  - ${c}  => ____`)); }
  if (t.kind === 'order') { P('  put in order:'); abc(t.items).forEach((x) => P(`  - ${x}`)); }
  if (t.kind === 'match') { abc(t.pairs.map((p) => p.left)).forEach((x) => P(`  ${x}  =>  ____`)); P('  choose from: ' + abc([...t.pairs.map((p) => p.right), ...(t.extra ?? [])]).join(' | ')); }
  if (t.kind === 'rapid') t.items.forEach((q) => P(`  ${pad(text(q.ask), 60)} ____ (${q.unit ?? 'num'})`));
  if (t.kind === 'estimate') P(`  ? ${t.label}: ____ (${t.unit ?? 'num'}, within a factor of ${t.factor})`);
  if (t.kind === 'word') P(`  ? ${t.label}: ____`);
  if (t.kind === 'recall') P('  (say it out loud: which points have to be in it?)');
  t.follow?.forEach((f) => P(`  then: ${text(f.ask)} ____`));
}
function task(t) {
  if (blind) return ask(t);
  P(text(t.prompt));
  t.show?.forEach((b) => P(block(b)));
  if (t.kind === 'number') t.fields.forEach((f) => { P(`  ? ${f.label}: <${num(f.answer, f.unit, f.decimals)}>${f.within ? ' within ' + JSON.stringify(f.within) : ''}`); if (!short) f.traps?.forEach((x) => P(`       trap ${num(x.value, f.unit, f.decimals ?? 2)}: ${text(x.note)}`)); });
  if (t.kind === 'choice') t.options.forEach((o) => P(`  ${o.correct ? '(*)' : '( )'} ${text(o.text)}${short || !o.why ? '' : `\n        why: ${text(o.why)}`}`));
  if (t.kind === 'flow') t.lines.forEach((l) => P(`  ${l.part} ${pad(l.label, 40)} ${l.ask ? `<${l.answer}>` : l.answer}  ${short || !l.note ? '' : text(l.note)}`));
  if (t.kind === 'grid') {
    P('    ' + t.head.map((h, j) => pad(h, j ? 14 : 40)).join(' '));
    t.rows.forEach((r) => P('    ' + [r.label, ...r.cells.map((c) => cell(c, t))].map((c, j) => pad(c, j ? 14 : 40)).join(' ')));
    if (!short) t.rows.forEach((r) => r.cells.forEach((c, j) => { if (typeof c === 'object') c.traps?.forEach((x) => P(`       trap [${r.label} / ${t.head[j + 1]}] ${num(x.value, c.unit, c.decimals ?? 2)}: ${text(x.note)}`)); }));
  }
  if (t.kind === 'sort') { P('  bins: ' + t.bins.map((b) => b.label).join(' | ')); t.cards.forEach((c) => P(`  - ${text(c.text)}  => ${t.bins.find((b) => b.id === c.bin).label}${short || !c.why ? '' : `\n        ${text(c.why)}`}`)); }
  if (t.kind === 'order') t.items.forEach((x, i) => P(`  ${i + 1}. ${text(x)}`));
  if (t.kind === 'match') { t.pairs.forEach((p) => P(`  ${text(p.left)}  =>  ${text(p.right)}`)); if (t.extra) P('  extra: ' + t.extra.map((x) => text(x)).join(' | ')); }
  if (t.kind === 'rapid') t.items.forEach((q) => P(`  ${pad(text(q.ask), 60)} ${num(q.answer, q.unit)}${q.within ? ' within ' + JSON.stringify(q.within) : ''}`));
  if (t.kind === 'estimate') P(`  ? ${t.label}: <${num(t.answer, t.unit)}> factor ${t.factor}`);
  if (t.kind === 'word') P(`  ? ${t.label}: ${t.accept.join(' / ')}`);
  if (t.kind === 'recall') t.points.forEach((p) => P(`  * ${p.must ? '(must) ' : ''}${text(p.text)}`));
  if (!short) t.hints?.forEach((h, i) => P(`  hint ${i + 1}: ${text(h)}`));
  P(`  ANSWER: ${text(t.solution.answer)}`);
  if (short) return;
  t.solution.steps.forEach((s, i) => { P(`   ${i + 1}) ${text(s.say)}${s.math ? `\n        { ${s.math} }` : ''}`); if (s.show) P(block(s.show)); });
  if (t.solution.rule) P(`  rule: ${text(t.solution.rule)}`);
  if (t.solution.say) P(`  say: ${text(t.solution.say)}`);
  t.follow?.forEach((f) => P(`  then: ${text(f.ask)} ${text(f.answer)}`));
}

if (kind === 'drill') {
  const each = +val('--each', 2), level = +val('--level', 0), first = +val('--seed', 1), drills = made.drills.filter((d) => !id.includes('/') || d.id === id);
  if (!drills.length) { console.error(`There is no drill ${id}. This skill has: ${made.drills.map((d) => d.id).join(', ')}`); process.exit(1); }
  for (const d of drills) for (const l of d.levels.filter((x) => !level || x === level)) {
    P(`\n${'='.repeat(100)}\n${d.id}  "${d.name}"  level ${l}   ${d.skills.join(', ')}`);
    for (let k = 0; k < each; k++) { const t = make(d, first + k, l); P(`\n--- ${d.id}:${l} seed ${first + k} (${t.kind}, ${t.seconds}s)`); task(t); }
  }
} else {
  const l = made.lesson, rng = new Rng(+val('--seed', 1));
  P(`# ${l.title}\n${text(l.blurb)}\n[says ${l.minutes} min, a fair estimate is ${honestMinutes(l).toFixed(1)}]`);
  l.steps.forEach((s, i) => {
    P(`\n--- ${i + 1}. ${s.type}`);
    if (s.type === 'text' || s.type === 'keep') P(text(s.text));
    if (s.type === 'show') { if (s.text) P(text(s.text)); P(block(s.block)); if (s.after) P(text(s.after)); }
    if (s.type === 'scene') s.lines.forEach((x) => P(`  ${x.who}: ${text(x.text)}`));
    if (s.type === 'walk') { P(text(s.title ?? '')); s.lines.forEach((x) => P(`  - ${text(x.say)}${x.math ? ` { ${x.math} }` : ''}${x.show ? `\n${block(x.show)}` : ''}`)); }
    if (s.type === 'play') {
      const g = s.play, r = g.work(Object.fromEntries(g.dials.map((d) => [d.id, d.value])));
      P(`${g.title}\n${text(g.text ?? '')}\n  dials: ${g.dials.map((d) => `${d.label} ${d.value} (${d.min} to ${d.max})`).join('; ')}\n  shows: ${r.out.map((o) => `${o.label} ${o.value.toFixed(2)}${o.strong ? '*' : ''}`).join('; ')}`);
      if (r.say) P(`  says: ${text(r.say)}`);
      if (g.goal) P(`  goal: ${text(g.goal.text)}${blind ? '' : `\n  hint: ${text(g.goal.hint ?? '')}\n  after: ${text(g.goal.after ?? '')}`}`);
    }
    if (s.type === 'try') { const t = taskFor(s, rng.fork(String(i))); P(`[${t.kind}]`); task(t); }
  });
}
