/** What every lesson is checked for, whoever wrote it. Returns what is wrong in words, so the writer can go straight to it. */
import { SECONDS, type Block, type Draft } from '~/core/exercise';
import { fmt, type Unit } from '~/core/fmt';
import type { Lesson, LessonStep, Play } from '~/core/lesson';
import { same } from '~/core/num';
import { readNumber } from '~/core/parse';
import { text } from '~/core/rich';
import { Rng } from '~/core/rng';
import { isSkill, topicOf } from '~/core/skills';
import { markOf, taskFor } from '~/learn/place';
import { mathProblems, problems } from '../helpers/text';
import { sumProblems } from '../helpers/sums';
import { blockProblems, taskProblems } from '../helpers/task';

type Values = Record<string, number>;
const DRAWS = Number(process.env.DRAWS ?? 20), SETTINGS = 60, SEARCH = 20_000;
/** Steps where the reader has something to do. A line-by-line working and a conversation are both reading. */
const DOING: ReadonlySet<LessonStep['type']> = new Set(['try', 'play']);
const seeds = Array.from({ length: DRAWS }, (_, i) => i + 1);
const count = (s: string | undefined): number => (s ? text(s).split(/\s+/).filter(Boolean).length : 0);
const blockWords = (b: Block | undefined): number => (!b ? 0 : b.type === 'text' || b.type === 'quote' ? count(b.text) : b.type === 'facts' ? b.items.reduce((n, i) => n + count(i.label) + 1, 0) : b.type === 'table' ? b.rows.flat().length : 20);

/** How long a lesson takes: 200 words a minute, the time each question is given, and a minute for each thing to play with. */
export function honestMinutes(l: Lesson): number {
  const words = l.steps.reduce((n, s) => {
    switch (s.type) {
      case 'text': case 'keep': return n + count(s.text);
      case 'show': return n + count(s.text) + blockWords(s.block) + count(s.after);
      case 'scene': return n + s.lines.reduce((m, x) => m + count(x.text), 0);
      case 'walk': return n + count(s.title) + s.lines.reduce((m, x) => m + count(x.say) + count(x.math) + blockWords(x.show), 0);
      case 'play': return n + count(s.play.title) + count(s.play.text) + count(s.play.goal?.text) + count(s.play.goal?.after);
      case 'try': return n;
    }
  }, count(l.title) + count(l.blurb));
  const asked = l.steps.reduce((n, s) => { if (s.type !== 'try') return n; const t = taskFor(s, new Rng(1)); return n + (t.seconds ?? SECONDS[t.kind]); }, 0);
  return words / 200 + asked / 60 + l.steps.filter((s) => s.type === 'play').length;
}

export function lessonProblems(l: Lesson, path?: string): string[] {
  const out: string[] = [], say = (s: string | undefined, at: string) => { if (s !== undefined) out.push(...problems(s, at)); };
  if (!isSkill(l.id)) out.push(`${l.id} is not a skill`);
  else if (path !== undefined && !path.endsWith(`/lessons/${topicOf(l.id)}/${l.id.split('.')[1]}.ts`)) out.push(`filed in ${path.split('/lessons/')[1]}, but its id is ${l.id}`);
  say(l.title, 'title'); say(l.blurb, 'blurb');
  if (text(l.title).length > 70) out.push(`title: ${text(l.title).length} characters; it has to fit a phone, so keep it to 70`);

  const n = l.steps.length, keeps = l.steps.filter((s) => s.type === 'keep').length;
  if (n < 5 || n > 14) out.push(`${n} steps; a lesson has 5 to 14`);
  if (keeps !== 1 || l.steps[n - 1]?.type !== 'keep') out.push(`${keeps} keep steps, the last step is ${l.steps[n - 1]?.type}; there is one keep step, at the end`);
  let quiet = 0;
  l.steps.forEach((s, i) => { quiet = DOING.has(s.type) ? 0 : quiet + 1; if (quiet === 3) out.push(`steps ${i - 1} to ${i + 1} give the reader nothing to do; ask or play at least every second step`); });
  const marks = l.steps.map(markOf);
  marks.forEach((m, i) => { const j = marks.indexOf(m); if (j < i) out.push(`steps ${j + 1} and ${i + 1} say the same thing, so a kept place cannot tell them apart`); });

  const honest = honestMinutes(l);
  if (!Number.isInteger(l.minutes) || l.minutes < 3 || l.minutes > 7) out.push(`minutes: ${l.minutes}; a lesson takes 3 to 7, in whole minutes`);
  if (Math.abs(l.minutes - honest) > honest / 3) out.push(`minutes: says ${l.minutes}, but an honest estimate is ${honest.toFixed(1)}`);

  l.steps.forEach((s, i) => {
    const at = `step ${i + 1}`;
    if (s.type !== 'try') out.push(...sumProblems(s, at));
    switch (s.type) {
      case 'text': say(s.text, at); break;
      case 'keep': say(s.text, at); if (sentences(s.text) > 2) out.push(`${at}: the line to keep has ${sentences(s.text)} sentences; one or two can be remembered`); break;
      case 'show': say(s.text, at); say(s.after, `${at} after`); out.push(...blockProblems(s.block, `${at} block`)); break;
      case 'scene':
        if (!s.lines.length) out.push(`${at}: nobody says anything`);
        s.lines.forEach((x, j) => { say(x.text, `${at} line ${j + 1}`); if (count(x.text) >= 50) out.push(`${at} line ${j + 1}: ${count(x.text)} words; keep what one person says under 50`); });
        break;
      case 'walk':
        say(s.title, `${at} title`);
        if (s.lines.length < 2) out.push(`${at}: a working needs two lines or more`);
        s.lines.forEach((x, j) => { say(x.say, `${at} line ${j + 1}`); if (x.math !== undefined) out.push(...mathProblems(x.math, `${at} line ${j + 1}`)); if (x.show) out.push(...blockProblems(x.show, `${at} line ${j + 1}`)); });
        break;
      case 'try': out.push(...tryProblems(s.task, at)); break;
      case 'play': out.push(...playProblems(s.play, at)); break;
    }
  });
  return [...new Set(out)];
}
/** Counts the ends of sentences, leaving out decimal points and the dots inside an abbreviation. */
const sentences = (s: string): number => text(s).trim().split(/(?<=[^.\s][.!?]["”’)]?)\s+(?=["“]?[A-Z$\d])/).length;

function tryProblems(task: Draft | ((rng: Rng) => Draft), at: string): string[] {
  const out: string[] = [], draw = (seed: number) => (typeof task === 'function' ? task(new Rng(seed)) : task);
  for (const seed of typeof task === 'function' ? seeds : [1]) {
    const t = draw(seed), here = `${at} (seed ${seed})`;
    out.push(...taskProblems(t, here));
    if (JSON.stringify(draw(seed)) !== JSON.stringify(t)) out.push(`${here}: the same seed gives a different question; take every random choice from rng`);
    t.show?.forEach((b) => out.push(...hidden(b, here)));
    if (t.kind === 'recall') t.follow?.forEach((f, i) => out.push(...problems(f.ask, `${here} follow ${i + 1}`), ...problems(f.answer, `${here} follow ${i + 1} answer`)));
    if (t.kind === 'choice') {
      const len = (right: boolean) => t.options.filter((o) => !!o.correct === right).map((o) => text(o.text).length);
      if (Math.min(...len(true)) > 1.9 * Math.max(...len(false))) out.push(`${here}: the right option is much longer than the others, which gives it away`);
    }
    if (out.length) break; // One bad draw says enough.
  }
  return out;
}

/** Numbers a question gives that are not quite what it shows: $112.5m shown as $113m. Someone working from the page would get a different answer. */
function hidden(b: Block, at: string): string[] {
  const off = (label: string, v: number, unit: Unit, decimals?: number) => { const shown = fmt(v, unit, { decimals, trim: true, parens: false }), read = readNumber(shown, unit); return read !== null && !same(read, v, 1e-6) ? [`${at}: ${label} is shown as ${shown} but is really ${v}; draw numbers that can be shown exactly`] : []; };
  if (b.type === 'facts') return b.items.flatMap((i) => (typeof i.value === 'number' ? off(i.label, i.value, i.unit ?? 'num', i.decimals) : []));
  return b.type === 'table' ? b.rows.flatMap((r) => r.flatMap((c) => (typeof c === 'number' ? off(String(r[0]), c, b.unit ?? 'num', b.decimals) : []))) : [];
}

/** "Costs of $14.9m, more than the rent of $14.9m" is true before rounding and makes no sense to read. */
function comparesWithItself(s: string): boolean {
  const numbers = (x: string | undefined) => x?.match(/\$?\d[\d,]*(?:\.\d+)?(?:m|bn|x|%)?/g) ?? [];
  return text(s).split(/(?<=[.!?])\s+/).some((x) => { const [before, after] = x.split(/\b(?:more|less|higher|lower|bigger|smaller|larger|fewer) than\b/); return numbers(after).length > 0 && numbers(before).at(-1) === numbers(after)[0]; });
}

export function playProblems(p: Play, at: string): string[] {
  const out: string[] = [], bad = (what: string) => { if (!out.includes(what)) out.push(what); }, d = p.dials;
  const words = (s: string | undefined, where: string) => { if (s !== undefined) problems(s, where).forEach(bad); };
  words(p.title, `${at} title`); words(p.text, at); words(p.goal?.text, `${at} goal`); words(p.goal?.hint, `${at} hint`); words(p.goal?.after, `${at} after`);
  if (!d.length || d.length > 4) bad(`${at}: ${d.length} dials; one to four can be followed`);
  if (new Set(d.map((x) => x.id)).size !== d.length || new Set(d.map((x) => x.label)).size !== d.length) bad(`${at}: two dials share an id or a label`);
  for (const x of d) {
    words(x.label, `${at} dial ${x.id}`);
    if (!(x.min < x.max) || !(x.step > 0)) { bad(`${at}: dial ${x.id} has nowhere to go`); return out; }
    const on = (v: number) => same((v - x.min) / x.step, Math.round((v - x.min) / x.step), 1e-6);
    if (x.value < x.min || x.value > x.max || !on(x.value) || !on(x.max)) bad(`${at}: dial ${x.id} starts at ${x.value}, which its steps of ${x.step} from ${x.min} to ${x.max} do not all land on`);
  }

  const start: Values = Object.fromEntries(d.map((x) => [x.id, x.value])), rng = new Rng(at), stops = d.map((x) => Math.round((x.max - x.min) / x.step) + 1);
  const spot = (x: Play['dials'][number], i: number) => +(x.min + i * x.step).toFixed(10);
  const anywhere = (): Values => Object.fromEntries(d.map((x, i) => [x.id, spot(x, rng.int(0, stops[i] - 1))]));
  const corners: Values[] = d.reduce<Values[]>((vs, x) => vs.flatMap((v) => [{ ...v, [x.id]: x.min }, { ...v, [x.id]: x.max }]), [{}]);
  const tried = [start, ...corners, ...Array.from({ length: SETTINGS }, anywhere)], show = (v: Values) => JSON.stringify(v);
  let labels: string | undefined;
  for (const v of tried) {
    const r = p.work(v), here = `${at} at ${show(v)}`;
    if (show(r as never) !== show(p.work({ ...v }) as never)) bad(`${here}: the same dials give two different results`);
    const now = r.out.map((o) => `${o.label}|${o.unit}`).join(', ');
    labels ??= now;
    if (now !== labels) bad(`${here}: the results are ${now} but started as ${labels}; keep the same ones in the same order`);
    if (!r.out.length) bad(`${at}: no results`);
    if (new Set(r.out.map((o) => o.label)).size !== r.out.length) bad(`${at}: two results share a label`);
    if (r.out.filter((o) => o.strong).length > 1) bad(`${at}: more than one result is marked as the one to look at`);
    for (const o of r.out) { if (!Number.isFinite(o.value)) bad(`${here}: ${o.label} is ${o.value}`); words(o.label, `${at} result`); }
    words(r.say, `${here} say`);
    if (r.say && comparesWithItself(r.say)) bad(`${here} say: a number is more or less than itself, because both were rounded; say that they are about the same`);
    if (r.chart) blockProblems({ type: 'chart', chart: r.chart }, `${here} chart`).forEach(bad);
    if (r.table) blockProblems(r.table, `${here} table`).forEach(bad);
    if (out.length > 8) return out; // The first few say what is wrong.
  }
  for (const [i, x] of d.entries()) {
    const others = [start, anywhere(), anywhere()], moves = others.some((v) => new Set(Array.from({ length: Math.min(stops[i], 40) }, (_, k) => show(p.work({ ...v, [x.id]: spot(x, Math.round((k * (stops[i] - 1)) / (Math.min(stops[i], 40) - 1))) }) as never))).size > 1);
    if (!moves) bad(`${at}: dial ${x.id} changes nothing`);
  }

  if (p.goal) {
    const { done } = p.goal, all = stops.reduce((a, b) => a * b, 1);
    if (done(start)) bad(`${at}: the goal is met before anyone touches a dial`);
    let met = false;
    for (let i = 0; i < Math.min(all, SEARCH) && !met; i++) {
      let left = i;
      met = done(all <= SEARCH ? Object.fromEntries(d.map((x, k) => { const at = left % stops[k]; left = Math.floor(left / stops[k]); return [x.id, spot(x, at)]; })) : anywhere());
    }
    if (!met) bad(`${at}: no setting of the dials meets the goal`);
  }
  return out;
}
