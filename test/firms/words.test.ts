import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { QUESTIONS, WHO } from '~/firms/ask';
import { addFirm, firm, KINDS, setFirm, STAGES, type Kind } from '~/firms/data';
import { thanks, WAYS } from '~/firms/note';
import { readWhy, whyQuestions } from '~/firms/why';
import { problems } from '../helpers/text';

/** The sentences in a source file: quoted ones, templates with their blanks filled, and words between tags. */
export function sentences(source: string): string[] {
  const src = source.replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/ .*$/gm, ' '), out: string[] = [];
  let n = 0; // Each blank gets a word of its own, or two in a row would look like a slip.
  for (const re of [/'((?:[^'\\\n]|\\.)*)'/g, /`((?:[^`\\]|\\.)*)`/g, /"((?:[^"\\\n]|\\.)*)"/g, /[>}]([^<>{}=;]*[a-z]{2,} [^<>{}=;]*)[<{]/g]) for (const m of src.matchAll(re)) out.push(m[1].replace(/\$\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}/g, () => `word${++n}`).replace(/\\(['"`])/g, '$1'));
  return out.map((s) => s.trim()).filter((s) => /[a-z]{2,}[,.?]? [a-z]/i.test(s) && !/[=&|]{2}|=>|\.map\(|\\[a-z]\{|^\W*(const|return|import) |^[a-z-]+ [a-z]+-[a-z-]+$|\bJSON\b/.test(s));
}
/** Words that push, count or scold. This person fights procrastination, and none of these help. */
const NAGS = /\b(overdue|streak|don.t forget|hurry|last chance|falling behind|you haven.t|you have not|too late|neglect|should have|days? (since|without)|missed (your|a) (day|call|deadline))\b/i;
const files = ['firms', 'progress'].flatMap((d) => readdirSync(new URL(`../../src/${d}/`, import.meta.url)).filter((f) => /\.tsx?$/.test(f)).map((f) => ({ name: `${d}/${f}`, src: readFileSync(new URL(`../../src/${d}/${f}`, import.meta.url), 'utf8') })));

describe('the words on the screens', () => {
  it('finds sentences where they are', () => {
    expect(sentences("const a = 'One firm is here.'; // a note to us\n/* and this */ <p>Read this page once, and go.</p> `${n} firms are new.`")).toEqual(['One firm is here.', 'word1 firms are new.', 'Read this page once, and go.']);
  });
  it('are plain, with no long dashes, arrows, emoji or filler', () => {
    const bad = files.flatMap((f) => sentences(f.src).flatMap((s) => problems(s.replace(/\*\*|==/g, ''), f.name)));
    expect(bad).toEqual([]);
    expect(files.flatMap((f) => sentences(f.src)).length).toBeGreaterThan(200);
  });
  it('never nag', () => { expect(files.flatMap((f) => sentences(f.src).filter((s) => NAGS.test(s)).map((s) => `${f.name}: ${s}`))).toEqual([]); });
  it('never open another window, send anything or put text in as HTML', () => { for (const f of files) expect([f.name, /innerHTML|dangerouslySet|\balert\(|\bconfirm\(|window\.open|\bprint\(|fetch\(|sendBeacon|mailto:|XMLHttp|\beval\(|@ts-ignore|:\s*any\b/.exec(f.src)?.[0]]).toEqual([f.name, undefined]); });
});

describe('the questions, the notes and the thank-you letters', () => {
  it('read like something a person would say', () => {
    const bad = [...QUESTIONS.map((q) => q.ask), ...WHO.map((w) => w.name), ...KINDS.map((k) => k.name), ...STAGES.map((s) => s.name)].flatMap((s) => problems(s, s.slice(0, 30)));
    expect(bad).toEqual([]);
    for (const q of QUESTIONS) expect(q.ask).toMatch(/^[A-Z].*[?.]$/);
  });
  it('hold for every kind of firm and every kind of meeting', () => {
    for (const k of [...KINDS.map((x) => x.id), ''] as (Kind | '')[]) { const id = addFirm({ name: 'Thistle & Wren' }); setFirm(id, { kind: k }); expect(whyQuestions(firm(id)!).flatMap((q) => problems(q, `why, ${k}`))).toEqual([]); }
    for (const meeting of ['call', 'interview'] as const) for (let way = 0; way < WAYS; way++) for (const will of ['', 'read the filing']) for (const day of ['2026-12-29', '2026-12-30', '2026-12-02'])
      expect(problems(thanks({ to: 'Marisol Vance', from: 'Sam', day, today: '2026-12-30', meeting, said: 'checking the cash first', will, way }).replace(/\n/g, ' '), `note ${way}`)).toEqual([]);
    const f = firm(addFirm({ name: 'Thistle & Wren' }))!;
    expect(['I love your culture and your people.', 'You are a prestigious bank with great deal flow. I want to learn.', 'I am a fast learner who works hard.', 'x', 'I would be honored.'].flatMap((t) => { const r = readWhy(t, f); return [...r.notes.map((n) => n.note), r.whole].filter(Boolean).flatMap((s) => problems(s, t)); })).toEqual([]);
  });
});
