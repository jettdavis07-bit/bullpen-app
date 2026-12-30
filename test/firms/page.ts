/** Reads an open page the way a person or a screen reader would. For the tests that open whole screens. */
import { fireEvent } from '@testing-library/preact';
import { expect } from 'vitest';
import { problems } from '../helpers/text';

/** Words that push, count or scold. This person fights procrastination, and none of these help. */
export const NAGS = /\b(overdue|streak|don.t forget|hurry|last chance|falling behind|you haven.t|you have not|too late|neglect|should have|days? (since|without)|missed (your|a) (day|call|deadline))\b/i;

export const words = (el: Element | null | undefined): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
export const all = (q: string, from: ParentNode = document.body): HTMLElement[] => [...from.querySelectorAll<HTMLElement>(q)];
export const named = (el: Element): string => el.getAttribute('aria-label') || words(el);
/** The first thing to press with this name. */
export const button = (name: RegExp, from: ParentNode = document.body): HTMLElement | undefined => all('button', from).find((b) => name.test(named(b)));
export function press(el: Element | null | undefined): void { expect(el, 'something to press').toBeTruthy(); fireEvent.click(el!); }
export function type(el: Element | null | undefined, value: string): void { expect(el, 'somewhere to type').toBeTruthy(); fireEvent.input(el!, { target: { value } }); }

/** Plain words, whole sentences, nothing broken and nothing that pushes. `theirs` is what the person wrote, which is theirs to phrase. */
export function reads(where: string, theirs: RegExp = /$^/): void {
  const texts = all('p, h1, h2, h3, button, figcaption > span, td, th, dt, legend, label, summary, li > strong, li > span, small').filter((x) => !x.querySelector('p, button, table')).map(words).filter((t) => t && !theirs.test(t));
  expect(texts.length, where).toBeGreaterThan(2);
  expect(texts.flatMap((t) => problems(t.replace(/^\+/, ''), where))).toEqual([]);
  expect(texts.filter((t) => NAGS.test(t)), where).toEqual([]);
}
/** Prose ends like prose. `least` is how many words make something prose and not a label, and whatever is `inside` this is skipped. */
export function sentences(from: ParentNode, theirs: RegExp = /$^/, least = 2, inside = ''): void {
  for (const t of all('p', from).filter((x) => !x.querySelector('button') && !(inside && x.closest(inside))).map(words).filter((x) => x.split(' ').length >= least && !theirs.test(x))) expect(t, 'a whole sentence').toMatch(/^[A-Z0-9“].*[.?!”]$/);
}
/** A name on everything that can be pressed or filled in, headings in order, and no id twice. */
export function speaks(where: string): void {
  for (const b of all('button, a, summary')) expect(named(b), `${where}: ${b.outerHTML.slice(0, 90)}`).toBeTruthy();
  for (const s of all('svg')) expect(s.getAttribute('aria-hidden') === 'true' || !!s.getAttribute('aria-label') || !!s.closest('[aria-hidden=true]'), `${where}: ${s.outerHTML.slice(0, 90)}`).toBe(true);
  for (const i of all('input, textarea, select')) expect(i.getAttribute('aria-label') || words(i.closest('label')) || (i.id && words(document.querySelector(`label[for="${i.id}"]`))) || (i.getAttribute('aria-labelledby') ?? '').split(' ').map((id) => words(document.getElementById(id))).join(''), `${where}: ${i.outerHTML.slice(0, 120)}`).toBeTruthy();
  const heads = all('h1, h2, h3, h4').map((h) => +h.tagName[1]), ids = all('[id]').map((x) => x.id);
  expect([where, heads[0], heads.filter((h) => h === 1).length]).toEqual([where, 1, 1]);
  heads.forEach((h, i) => { if (i) expect(h - heads[i - 1], `${where}: heading ${i + 1}, ${words(all('h1, h2, h3, h4')[i])}`).toBeLessThanOrEqual(1); });
  expect(ids.filter((x, i) => ids.indexOf(x) !== i), where).toEqual([]);
}
/** Every link leads to a page over https and tells the other site nothing. */
export function links(where: string): number {
  const xs = all('a[href]') as HTMLAnchorElement[];
  for (const a of xs) { expect(a.getAttribute('href'), where).toMatch(/^https:\/\//); expect(a.rel, where).toMatch(/noopener.*noreferrer/); }
  return xs.length;
}
