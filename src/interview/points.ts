/** Says what an answer left out. The marking points are written for whoever marks ("Says who gets paid first"), and these turn them into something to say about a person, or to them. */
import { text } from '~/core/rich';
import type { Turn } from './types';

/** The marking points say what a good answer does: "Says who gets paid first", "Takes the tax off". Someone who missed one did not say it, or did not take it off. */
const DOES = 'say|name|give|show|take|add|ask|get|use|check|know|work|compare|mention|put|explain|pick|look|start|divide|turn|count|test|find|keep|discount|go|leave|include|write|raise|offer|value|split|call|see|point|contrast|treat|cover|remember|multiply|run|cut|tie|tell|suggest|record|separate|set|link|note|avoid|measure|build|break|follow|make|subtract|apply|place|bring|aim|weigh|forecast|adjust|describe|estimate|open|move|match|rank|spread|land|arrive|unlever|relever|blend|agree|notice|finish|admit|end|allow|accept|question|thank|stop|stay|back|state|prefer|respect|own|sound|answer|connect|comment|phase|doubt|round|weight|talk|speak'.split('|');
const plain = (w: string): string | undefined => { const x = w.toLowerCase(); return DOES.find((v) => x === `${v}s` || x === `${v}es` || (v.endsWith('y') && x === `${v.slice(0, -1)}ies`)); };
const ODD: Record<string, string> = { has: 'have', told: 'tell', spoke: 'speak' };
const stem = (w: string): string | undefined => { const x = w.toLowerCase(); return ODD[x] ?? plain(x) ?? DOES.find((v) => x === `${v}ed`); };
const bare = (point: string): string => text(point).trim().replace(/\.$/, '');
/** What was to be said is kept whole up to a colon. For anything else the first step is enough, with all of a list if it has one. */
const step = (rest: string, whole: boolean): string => rest.split(whole ? /[:;] |\. / : /[:;] |\. | and (?=doesn’t)|, (?=(?:so|because|or|and|with|without|such|which|not|then|but|usually|about|where|since|as|at|here|less|from|for)\b)/)[0]
  .replace(/\b(and|or|then) ([a-z]+)\b/g, (all, and: string, w: string) => { const v = w === 'taxes' ? 'tax' : plain(w); return v ? `${and} ${v}` : all; });

/** What somebody who missed this point did not do, after "they" or "you". Empty when the point is a statement and not something to do. */
function gone(point: string): { did: 'did not' | 'were not' | 'rather'; rest: string } | null {
  const p = bare(point), first = p.split(/\s/)[0], after = p.slice(first.length), verb = stem(first);
  if (verb) return { did: 'did not', rest: `${verb}${step(verb === 'have' || verb === 'admit' ? after.replace(/^ something\b/, ' anything') : after, verb === 'say')}` };
  if (first === 'Is') return { did: 'were not', rest: step(after, false).trim() };
  if (first === 'Doesn’t') return { did: 'rather', rest: after.split(/[:;] |\. /)[0].trim() };
  if (first === 'Would') return { did: 'did not', rest: `say they would${step(after, false)}` };
  if (first === 'Can') return { did: 'did not', rest: `show that they can${step(after, false)}` };
  return null;
}
/** "they did not say who gets paid first". Empty when the point is a statement and not something to do. */
export function didNot(point: string): string {
  const g = gone(point);
  return !g ? '' : g.did === 'rather' ? `I would rather they did not ${g.rest}` : `they ${g.did} ${g.rest}`;
}

/** The same, said to the person: "You did not say what you did yourself." In questions about the person, "they" in a point means the person. */
export function youDidNot(point: string, slot: Turn['item']['slot']): string {
  const g = gone(point), them = slot !== 'tech' && slot !== 'judge', close = (s: string) => (/[.!?][”’"]$/.test(s) ? s : `${s}.`);
  const you = (s: string) => (them ? s.replace(/\bthemselves\b/g, 'yourself').replace(/\btheirs\b/g, 'yours').replace(/\btheir\b/g, 'your').replace(/\bthe(?:y|m)\b/g, 'you') : s);
  // "Low end: $660m" is a number of ours, and anything else is a statement.
  if (!g) { const p = bare(point).replace(/^([^:]{2,60}): (?=[^a-z]*\d[^:]*$)/, '$1, '); return close(`What was missing: ${you(/^(?!Chapter \d)(?:[A-Z][a-z]|A )/.test(p) ? p[0].toLowerCase() + p.slice(1) : p)}`); }
  const said = them ? you(g.rest) : g.rest.replace(/^(say|show that) they (would|can)\b/, '$1 you $2');
  return close(g.did === 'rather' ? `Next time, don’t ${said}` : `You ${g.did} ${said}`);
}
