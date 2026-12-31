/** The page that anyone can open, built the way GitHub builds it. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ADDRESS = 'https://example.github.io/bullpen/', CODE = 'https://github.com/example/bullpen', dir = mkdtempSync(join(tmpdir(), 'bullpen-site-'));
let html = '';
beforeAll(() => { execFileSync(process.execPath, ['scripts/build.mjs', '--quiet', '--out', dir, '--site', ADDRESS.slice(0, -1), '--code', CODE]); html = readFileSync(join(dir, 'index.html'), 'utf8'); }, 60_000);
afterAll(() => rmSync(dir, { recursive: true, force: true }));
/** The width and height a PNG says it has. */
const size = (file: string): number[] => { const b = readFileSync(join(dir, file)); expect(b.subarray(1, 4).toString('latin1'), file).toBe('PNG'); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const meta = (name: string): string => new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(html)?.[1] ?? '';

describe('the web page', () => {
  it('says what it is to whoever shares it or searches for it', () => {
    expect(/<title>(.*)<\/title>/.exec(html)![1]).toBe('Bullpen: get ready for banking interviews, five minutes at a time'); expect(meta('og:title')).toBe(/<title>(.*)<\/title>/.exec(html)![1]);
    expect(meta('description')).toBe(meta('og:description')); expect(meta('description').length).toBeLessThan(200);
    expect(meta('description'), 'numbers go out of date').not.toMatch(/\d/);
    expect(html).toContain(`<link rel="canonical" href="${ADDRESS}" />`); expect(meta('og:url')).toBe(ADDRESS); expect(meta('code')).toBe(CODE);
    expect(meta('og:image')).toBe(`${ADDRESS}preview.png`); expect(size('preview.png')).toEqual([+meta('og:image:width'), +meta('og:image:height')]);
  });
  it('has every file it asks for', () => {
    const asked = [...html.matchAll(/(?:href|src)="([^":]+)"/g)].map((m) => m[1].replace(/\?.*$/, ''));
    expect(asked.length).toBeGreaterThan(4);
    for (const f of asked) expect(existsSync(join(dir, f)), f).toBe(true);
  });
  it('has the pictures a phone needs to keep it on the Home Screen, in the sizes it says', () => {
    const m = JSON.parse(readFileSync(join(dir, 'site.webmanifest'), 'utf8')) as { icons: { src: string; sizes: string; purpose?: string }[]; start_url: string; display: string };
    expect(m.start_url).toBe('./'); expect(m.display).toBe('standalone'); expect(m.icons.some((i) => i.purpose === 'maskable')).toBe(true);
    for (const i of m.icons) expect(size(i.src).join('x'), i.src).toBe(i.sizes);
    expect(size('touch.png')).toEqual([180, 180]);
  });
  it('marks the two files whose names stay the same, so that nobody is left with half of an old version', () => {
    for (const f of ['app.js', 'app.css']) expect(html).toContain(`"${f}?v=${createHash('sha256').update(readFileSync(join(dir, f))).digest('hex').slice(0, 10)}"`);
  });
  it('is built after the check that the workflow names, and only from what is on main', () => {
    const page = readFileSync('.github/workflows/pages.yml', 'utf8'), check = readFileSync('.github/workflows/check.yml', 'utf8');
    expect(/workflows: \[(.*)\]/.exec(page)![1]).toBe(/^name: (.*)$/m.exec(check)![1]);
    expect(page).toMatch(/workflow_run\.event == 'push'/); expect(page).toMatch(/!github\.event\.repository\.private/); expect(page).toMatch(/head_repository\.full_name == github\.repository/);
    expect(page).not.toMatch(/pull_request/);
  });
});
