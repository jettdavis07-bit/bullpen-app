// Prints the interview questions of one skill or one topic, with or without the answers, for somebody checking them.
//   node scripts/ask.mjs acct.link [--answers]
//   node scripts/ask.mjs acct
import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import { mkdir, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), src = join(root, 'src'), want = process.argv[2] ?? '', answers = process.argv.includes('--answers'), [topic, skill] = want.split('.'), dir = join(src, 'content/questions', topic ?? '');
if (!topic || !existsSync(dir)) { console.error('Say which: node scripts/ask.mjs acct.link, or a whole topic with node scripts/ask.mjs acct'); process.exit(1); }
const files = (await readdir(dir)).filter((f) => f.endsWith('.ts') && !f.startsWith('_') && (!skill || f === `${skill}.ts`)), out = join(root, '.tmp', `ask-${process.pid}.mjs`);
if (!files.length) { console.error(`There is no ${want}. ${topic} has: ${(await readdir(dir)).filter((f) => !f.startsWith('_')).map((f) => f.replace('.ts', '')).join(', ')}`); process.exit(1); }
await mkdir(join(root, '.tmp'), { recursive: true });
await build({ stdin: { resolveDir: root, loader: 'ts', contents: `${files.map((f, i) => `import { questions as q${i} } from '~/content/questions/${topic}/${f.replace('.ts', '')}';`).join('\n')}\nexport const all = [${files.map((_, i) => `...q${i}`).join(', ')}];` }, bundle: true, format: 'esm', platform: 'node', outfile: out, alias: { '~': src }, logLevel: 'error' });
const { all } = await import(pathToFileURL(out).href);
await rm(out, { force: true });
for (const q of all) {
  console.log(`\n${q.id}  (level ${q.level}, asked ${q.asks} of 5)\n  ${q.ask}`);
  if (answers) console.log(`  Say: ${q.short}\n  More: ${q.full.replace(/\n/g, '\n        ')}\n  Has to touch:\n${q.points.map((p) => `    ${p.must ? 'must' : '    '} ${p.text}`).join('\n')}${q.trap ? `\n  Mistake: ${q.trap}` : ''}`);
  for (const o of q.options ?? []) console.log(`    ${answers ? (o.correct ? '[x]' : '[ ]') : ' - '} ${o.text}${answers && o.why ? `\n        ${o.why}` : ''}`);
  for (const f of q.follow ?? []) console.log(`  Then: ${f.ask}${answers ? `\n    ${f.answer}` : ''}`);
}
console.log(`\n${all.length} questions`);
