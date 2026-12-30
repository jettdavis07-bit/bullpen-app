// Finds every drill, question and lesson and writes src/generated: one file per topic, loaded only when it is needed,
// and a short list of everything there is, so the planner can choose without loading any of it.
//   node scripts/index.mjs [--quiet]
// Something belongs to the topic its id starts with, whatever folder its file is in. Files starting with "_" are helpers.
import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), src = join(root, 'src'), out = join(src, 'generated'), quiet = process.argv.includes('--quiet');
const NOTE = '// Written by scripts/index.mjs. Do not edit: run "npm run index" instead.\n';
const KINDS = [
  { dir: 'drills', name: 'drills', export: 'drills', type: 'Drill', from: '~/core/exercise' },
  { dir: 'content/questions', name: 'questions', export: 'questions', type: 'Question', from: '~/core/exercise' },
  { dir: 'content/lessons', name: 'lessons', export: 'lesson', type: 'Lesson', from: '~/core/lesson' }, // one to a file
];

async function files(dir) {
  const at = join(src, dir), found = [];
  if (!existsSync(at)) return found;
  for (const t of (await readdir(at, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name).sort())
    for (const f of (await readdir(join(at, t))).filter((n) => /\.tsx?$/.test(n) && !n.startsWith('_')).sort()) found.push(`~/${dir}/${t}/${f.replace(/\.tsx?$/, '')}`);
  return found;
}

export async function index() {
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  await mkdir(join(root, '.tmp'), { recursive: true });
  const all = (await Promise.all(KINDS.map(async (k) => (await files(k.dir)).map((path) => ({ ...k, path }))))).flat();

  // Run everything once, to learn what each file holds, what kind of question each drill asks, and how long it takes.
  const tmp = join(root, '.tmp', `catalog-${process.pid}.mjs`);
  await build({
    stdin: { resolveDir: root, loader: 'ts', contents: `${all.map((f, i) => `import { ${f.export} as x${i} } from '${f.path}';`).join('\n')}\nimport { build as make } from '~/core/exercise';\nimport { skill } from '~/core/skills';
const rows: unknown[][] = [], lessons: unknown[] = [], ids: string[][] = [];
const drills = (xs: any) => { for (const d of xs) for (const lv of d.levels) { const e = make(d, 1, lv); rows.push([e.item, d.name, d.skills.join(','), e.seconds, e.kind, skill(d.skills[0]).asks, 0, lv]); } return xs.map((d: any) => d.id); };
const questions = (xs: any) => { for (const q of xs) rows.push(['q:' + q.id, q.ask, q.skills.join(','), 75, 'recall', q.asks, q.options ? 1 : 0, q.level]); return xs.map((q: any) => q.id); };
const lesson = (l: any) => { lessons.push({ id: l.id, title: l.title, blurb: l.blurb, minutes: l.minutes }); return [l.id]; };
${all.map((f, i) => `ids[${i}] = ${f.export}(x${i});`).join('\n')}
export { rows, lessons, ids };` },
    bundle: true, format: 'esm', platform: 'node', outfile: tmp, alias: { '~': src }, logLevel: 'error',
  });
  const { rows, lessons, ids } = await import(pathToFileURL(tmp).href);
  await rm(tmp, { force: true });
  const seen = new Set();
  for (const r of rows) { if (seen.has(r[0])) throw new Error(`Two things are called ${r[0]}`); seen.add(r[0]); }

  const loaders = [], topic = (id) => id.slice(0, id.indexOf('.'));
  for (const k of KINDS) {
    const mine = all.map((f, i) => ({ ...f, topics: new Set(ids[i].map(topic)) })).filter((f) => f.name === k.name), topics = [...new Set(mine.flatMap((f) => [...f.topics]))].sort();
    for (const t of topics) {
      const here = mine.filter((f) => f.topics.has(t)), one = k.export === 'lesson', mixed = here.some((f) => f.topics.size > 1);
      await writeFile(join(out, `${k.name}-${t}.ts`), `${NOTE}import type { ${k.type} } from '${k.from}';\n${here.map((f, i) => `import { ${f.export} as x${i} } from '${f.path}';`).join('\n')}\n${mixed ? `const here = (x: ${k.type}): boolean => x.id.startsWith('${t}.');\n` : ''}export const ${k.name}: ${k.type}[] = [${here.map((f, i) => (one ? `x${i}` : f.topics.size > 1 ? `...x${i}.filter(here)` : `...x${i}`)).join(', ')}];\n`);
    }
    loaders.push(`export const ${k.name}By: Partial<Record<TopicId, () => Promise<{ ${k.name}: ${k.type}[] }>>> = {\n${topics.map((t) => `  ${t}: () => import('./${k.name}-${t}'),`).join('\n')}\n};`);
  }
  await writeFile(join(out, 'content.ts'), `${NOTE}import type { Drill, Question } from '~/core/exercise';\nimport type { Lesson } from '~/core/lesson';\nimport type { TopicId } from '~/core/skills';\n\n${loaders.join('\n')}\n`);
  const hasGlossary = existsSync(join(src, 'content/glossary/index.ts'));
  await writeFile(join(out, 'glossary.ts'), hasGlossary
    ? `${NOTE}type Glossary = typeof import('~/content/glossary/index');\nexport const loadGlossary = (): Promise<Glossary | null> => import('~/content/glossary/index');\n`
    : `${NOTE}import type { Rich } from '~/core/exercise';\nimport type { SkillId } from '~/core/skills';\ninterface Term { id: string; name: string; aka?: string[]; def: Rich; example?: Rich; formula?: string; watch?: Rich; skill: SkillId; see: string[] }\ninterface Glossary { glossary: readonly Term[]; term(id: string): Term | undefined; searchTerms(q: string, max?: number): Term[] }\nexport const loadGlossary = (): Promise<Glossary | null> => Promise.resolve(null);\n`);
  await writeFile(join(out, 'catalog.ts'), `${NOTE}import type { Row } from '~/core/catalog';\nimport type { SkillId } from '~/core/skills';\nexport const rows: Row[] = [\n${rows.map((r) => `  ${JSON.stringify(r)},`).join('\n')}\n];\nexport const lessonList: { id: SkillId; title: string; blurb: string; minutes: number }[] = [\n${lessons.map((l) => `  ${JSON.stringify(l)},`).join('\n')}\n];\n`);
  if (!quiet) console.log(`${rows.filter((r) => r[0][0] === 'd').length} drill levels, ${rows.filter((r) => r[0][0] === 'q').length} questions, ${lessons.length} lessons${hasGlossary ? ', glossary' : ''} in ${relative(root, out)}`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await index();
