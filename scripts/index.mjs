// Finds every drill, question, lesson and model and writes src/generated: one file per topic, loaded only when it is needed,
// and a short list of everything there is, so the planner can choose without loading any of it.
//   node scripts/index.mjs [--quiet] [--skip-broken]
// With --skip-broken, a file that does not compile or throws is left out and named, so one half-written file does not stop everybody.
// Something belongs to the topic its id starts with, whatever folder its file is in. Files starting with "_" are helpers.
import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), src = join(root, 'src'), out = join(src, 'generated'), quiet = process.argv.includes('--quiet'), skip = process.argv.includes('--skip-broken');
const NOTE = '// Written by scripts/index.mjs. Do not edit: run "npm run index" instead.\n';
const KINDS = [
  { dir: 'drills', name: 'drills', export: 'drills', type: 'Drill', from: '~/core/exercise' },
  { dir: 'content/questions', name: 'questions', export: 'questions', type: 'Question', from: '~/core/exercise' },
  { dir: 'content/lessons', name: 'lessons', export: 'lesson', type: 'Lesson', from: '~/core/lesson' }, // one to a file
  { dir: 'content/models', name: 'models', export: 'models', type: 'ModelTask', from: '~/core/model' },
];

async function files(dir) {
  const at = join(src, dir), found = [];
  if (!existsSync(at)) return found;
  for (const t of (await readdir(at, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name).sort())
    for (const f of (await readdir(join(at, t))).filter((n) => /\.tsx?$/.test(n) && !n.startsWith('_')).sort()) found.push(`~/${dir}/${t}/${f.replace(/\.tsx?$/, '')}`);
  return found;
}

/** Written beside the old file and swapped in, and only when something changed, so a build going on next door never sees half a file. */
const written = new Set();
async function put(name, body) {
  written.add(name);
  const at = join(out, name);
  if ((await readFile(at, 'utf8').catch(() => null)) === body) return;
  await writeFile(`${at}.${process.pid}`, body);
  await rename(`${at}.${process.pid}`, at);
}

export async function index() {
  await mkdir(out, { recursive: true });
  await mkdir(join(root, '.tmp'), { recursive: true });
  const found = (await Promise.all(KINDS.map(async (k) => (await files(k.dir)).map((path) => ({ ...k, path }))))).flat();
  const { all, rows, lessons, models, ids } = await look(found), deals = await mandates();

  const seen = new Set();
  for (const r of rows) { if (seen.has(r[0])) throw new Error(`Two things are called ${r[0]}`); seen.add(r[0]); }

  const loaders = [], topic = (id) => id.slice(0, id.indexOf('.'));
  for (const k of KINDS) {
    const mine = all.map((f, i) => ({ ...f, topics: new Set(ids[i].map(topic)) })).filter((f) => f.name === k.name), topics = [...new Set(mine.flatMap((f) => [...f.topics]))].sort();
    for (const t of topics) {
      const here = mine.filter((f) => f.topics.has(t)), one = k.export === 'lesson', mixed = here.some((f) => f.topics.size > 1);
      await put(`${k.name}-${t}.ts`, `${NOTE}import type { ${k.type} } from '${k.from}';\n${here.map((f, i) => `import { ${f.export} as x${i} } from '${f.path}';`).join('\n')}\n${mixed ? `const here = (x: ${k.type}): boolean => x.id.startsWith('${t}.');\n` : ''}export const ${k.name}: ${k.type}[] = [${here.map((f, i) => (one ? `x${i}` : f.topics.size > 1 ? `...x${i}.filter(here)` : `...x${i}`)).join(', ')}];\n`);
    }
    loaders.push(`export const ${k.name}By: Partial<Record<TopicId, () => Promise<{ ${k.name}: ${k.type}[] }>>> = {\n${topics.map((t) => `  ${t}: () => import('./${k.name}-${t}'),`).join('\n')}\n};`);
  }
  await put('content.ts', `${NOTE}import type { Drill, Question } from '~/core/exercise';\nimport type { Lesson } from '~/core/lesson';\nimport type { ModelTask } from '~/core/model';\nimport type { TopicId } from '~/core/skills';\n\n${loaders.join('\n')}\n`);
  const hasGlossary = existsSync(join(src, 'content/glossary/index.ts'));
  await put('glossary.ts', hasGlossary
    ? `${NOTE}type Glossary = typeof import('~/content/glossary/index');\nexport const loadGlossary = (): Promise<Glossary | null> => import('~/content/glossary/index');\n`
    : `${NOTE}import type { Rich } from '~/core/exercise';\nimport type { SkillId } from '~/core/skills';\ninterface Term { id: string; name: string; aka?: string[]; def: Rich; example?: Rich; formula?: string; watch?: Rich; skill: SkillId; see: string[] }\ninterface Glossary { glossary: readonly Term[]; term(id: string): Term | undefined; searchTerms(q: string, max?: number): Term[] }\nexport const loadGlossary = (): Promise<Glossary | null> => Promise.resolve(null);\n`);
  await put('catalog.ts', `${NOTE}import type { Row } from '~/core/catalog';\nimport type { ModelTask } from '~/core/model';\nimport type { SkillId } from '~/core/skills';\nexport const rows: Row[] = [\n${rows.map((r) => `  ${JSON.stringify(r)},`).join('\n')}\n];\nexport const lessonList: { id: SkillId; title: string; blurb: string; minutes: number }[] = [\n${lessons.map((l) => `  ${JSON.stringify(l)},`).join('\n')}\n];\nexport const modelList: Omit<ModelTask, 'make' | 'note' | 'say' | 'from'>[] = [\n${models.map((m) => `  ${JSON.stringify(m)},`).join('\n')}\n];\n/** The deals written by hand, without the engine that plays them. */\nexport const dealList: { id: string; title: string; hook: string; company: string; level: 1 | 2 | 3; minutes: number; teaches: SkillId[] }[] = [\n${deals.map((d) => `  ${JSON.stringify(d)},`).join('\n')}\n];\n`);
  for (const f of await readdir(out)) if (!written.has(f) && !/\.\d+$/.test(f)) await rm(join(out, f), { force: true });
  if (!quiet) console.log(`${rows.filter((r) => r[0][0] === 'd').length} drill levels, ${rows.filter((r) => r[0][0] === 'q').length} questions, ${lessons.length} lessons, ${models.length} models, ${deals.length} deals${hasGlossary ? ', glossary' : ''} in ${relative(root, out)}`);
}

/** What each deal is about, so that a page can name it without loading the engine. */
async function mandates() {
  const from = join(src, 'deals/engine/mandates/index.ts'), tmp = join(root, '.tmp', `deals-${process.pid}.mjs`);
  if (!existsSync(from)) return [];
  try {
    await build({
      stdin: { resolveDir: root, loader: 'ts', contents: `import { MANDATES } from '~/deals/engine/mandates';\nexport const deals = MANDATES.map((m) => ({ id: m.id, title: m.title, hook: m.hook, company: m.company().name, level: m.level, minutes: m.minutes, teaches: m.teaches }));` },
      bundle: true, format: 'esm', platform: 'node', outfile: tmp, alias: { '~': src }, logLevel: skip ? 'silent' : 'error',
    });
    return (await import(pathToFileURL(tmp).href)).deals;
  } catch (e) {
    if (!skip) throw e;
    console.warn(`Left out, the deals: ${e}`);
    return [];
  } finally { await rm(tmp, { force: true }); }
}

/** Runs everything once, to learn what each file holds, what kind of question each drill asks, and how long it takes. */
async function look(all, go = 1) {
  const tmp = join(root, '.tmp', `catalog-${process.pid}-${go}.mjs`);
  try {
    await build({
      stdin: { resolveDir: root, loader: 'ts', contents: `${all.map((f, i) => `import { ${f.export} as x${i} } from '${f.path}';`).join('\n')}
import { build as make } from '~/core/exercise';
import { skill } from '~/core/skills';
const lists: { rows: unknown[][]; lessons: unknown[]; models: unknown[]; ids: string[] | null; error?: string }[] = [];
const drills = (xs: any) => { const rows = []; for (const d of xs) for (const lv of d.levels) { const e = make(d, 1, lv); rows.push([e.item, d.name, d.skills.join(','), e.seconds, e.kind, skill(d.skills[0]).asks, 0, lv]); } return { rows, lessons: [], models: [], ids: xs.map((d: any) => d.id) }; };
const questions = (xs: any) => ({ rows: xs.map((q: any) => ['q:' + q.id, q.ask, q.skills.join(','), 75, 'recall', q.asks, q.options ? 1 : 0, q.level]), lessons: [], models: [], ids: xs.map((q: any) => q.id) });
const lesson = (l: any) => ({ rows: [], lessons: [{ id: l.id, title: l.title, blurb: l.blurb, minutes: l.minutes }], models: [], ids: [l.id] });
const models = (xs: any) => ({ rows: [], lessons: [], models: xs.map((m: any) => ({ id: m.id, kind: m.kind, title: m.title, blurb: m.blurb, skills: m.skills, level: m.level, minutes: m.minutes })), ids: xs.map((m: any) => m.id) });
const tried = (f: () => any) => { try { lists.push(f()); } catch (e) { lists.push({ rows: [], lessons: [], models: [], ids: null, error: String(e) }); } };
${all.map((f, i) => `tried(() => ${f.export}(x${i}));`).join('\n')}
export { lists };` },
      bundle: true, format: 'esm', platform: 'node', outfile: tmp, alias: { '~': src }, logLevel: skip ? 'silent' : 'error',
    });
  } catch (e) {
    const bad = new Set((e.errors ?? []).map((x) => x.location?.file && relative(src, join(root, x.location.file)).replaceAll('\\', '/').replace(/\.tsx?$/, '')).filter(Boolean)), rest = all.filter((f) => !bad.has(f.path.slice(2)));
    if (!skip || rest.length === all.length) throw e;
    console.warn(`Left out, does not compile: ${[...bad].join(', ')}`);
    return look(rest, go + 1);
  }
  const { lists } = await import(pathToFileURL(tmp).href);
  await rm(tmp, { force: true });
  const broken = all.filter((_, i) => !lists[i].ids);
  if (broken.length) {
    const words = lists.flatMap((l, i) => (l.ids ? [] : [`${all[i].path}: ${l.error}`])).join('\n');
    if (!skip) throw new Error(words);
    console.warn(`Left out:\n${words}`);
    return look(all.filter((f) => !broken.includes(f)), go + 1);
  }
  return { all, rows: lists.flatMap((l) => l.rows), lessons: lists.flatMap((l) => l.lessons), models: lists.flatMap((l) => l.models), ids: lists.map((l) => l.ids) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await index();
