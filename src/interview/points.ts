/** Says what an answer left out. The marking points are written for whoever marks ("Says who gets paid first"), and these turn them into something to say about a person, or to them. */
import { text } from '~/core/rich';
import type { Turn } from './types';

/** The marking points say what a good answer does: "Says who gets paid first", "Takes the tax off". Someone who missed one did not say it, or did not take it off. */
const DOES = 'say|name|give|show|take|add|ask|get|use|check|know|work|compare|mention|put|explain|pick|look|start|divide|turn|count|test|find|keep|discount|go|leave|include|write|raise|offer|value|split|call|see|point|contrast|treat|cover|remember|multiply|run|cut|tie|tell|suggest|record|separate|set|link|note|avoid|measure|build|break|follow|make|subtract|apply|place|bring|aim|weigh|forecast|adjust|describe|estimate|open|move|match|rank|spread|land|arrive|unlever|relever|blend|agree|notice|finish'.split('|');
const plain = (w: string): string | undefined => { const x = w.toLowerCase(); return DOES.find((v) => x === `${v}s` || x === `${v}es` || (v.endsWith('y') && x === `${v.slice(0, -1)}ies`)); };
/** "they did not say who gets paid first". Empty when the point is a statement and not something to do. */
export function didNot(point: string): string {
  const p = text(point).trim().replace(/\.$/, ''), first = p.split(/\s/)[0], verb = plain(first);
  if (!verb) return '';
  // What was to be said is kept whole up to a colon. For anything else the first step is enough, with all of a list if it has one.
  const rest = p.slice(first.length).split(verb === 'say' ? /[:;] |\. / : /[:;] |\. |, (?=(?:so|because|or|and|with|such|which|not|then|but|usually|about|where|since|as|at|here|less|from|for)\b)/)[0].replace(/\b(and|or|then) ([a-z]+)\b/g, (all, and: string, w: string) => { const v = w === 'taxes' ? 'tax' : plain(w); return v ? `${and} ${v}` : all; });
  return `they did not ${verb}${rest}`;
}

/** The same, said to the person: "You did not say what you did yourself." In questions about the person, "they" in a point means the person. */
export function youDidNot(point: string, slot: Turn['item']['slot']): string {
  const said = didNot(point), them = slot !== 'tech' && slot !== 'judge';
  if (!said) { const p = text(point).trim().replace(/\.$/, ''); return `What was missing: ${/^[A-Z][a-z]/.test(p) ? p[0].toLowerCase() + p.slice(1) : p}.`; }
  const rest = said.replace(/^they did not /, '');
  return `You did not ${them ? rest.replace(/\bthemselves\b/g, 'yourself').replace(/\btheirs\b/g, 'yours').replace(/\btheir\b/g, 'your').replace(/\bthe(?:y|m)\b/g, 'you') : rest}.`;
}
