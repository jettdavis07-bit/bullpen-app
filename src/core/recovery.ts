/** Two devices can answer the same interview independently. A single conversation
 * stays live. Keep the words that would otherwise fall out of it, without scoring
 * a second interview or repeating the answers both devices already knew. */
import { hash } from './rng';
import type { Cell, Cells, Json } from './store';

export type Recovered = { at: number; question: string; answer: string };
const record = (x: Json): x is Record<string, Json> => !!x && typeof x === 'object' && !Array.isArray(x);

function answers(turns: Json[]): Map<string, { question: string; answer: string }> {
  const out = new Map<string, { question: string; answer: string }>();
  for (const [i, turn] of turns.entries()) {
    if (!record(turn) || !Array.isArray(turn.lines)) continue;
    let question = '', n = 0;
    for (const line of turn.lines) {
      if (!record(line) || typeof line.text !== 'string') continue;
      if (line.by === 'them' && (line.as === 'ask' || line.as === 'follow')) question = line.text;
      if (line.by === 'you' && line.as === 'answer' && line.text.trim()) {
        out.set(`${i}-${n++}`, { question, answer: line.text });
      }
    }
  }
  return out;
}

export function missingAnswers([at, other]: Cell, [, current]: Cell): Cells {
  if (!record(other) || !record(current) || typeof other.id !== 'string' || !other.id || other.id !== current.id ||
      !Array.isArray(other.turns) || !Array.isArray(current.turns)) return {};
  const present = answers(current.turns), copies: Record<string, Cell> = {};
  for (const [place, words] of answers(other.turns)) {
    const seen = present.get(place);
    if (seen?.answer === words.answer && seen.question === words.question) continue;
    // Both devices choose the same key and time. Replaying an old update cannot undo a removal.
    const key = `answer-${place}-${hash(JSON.stringify([other.id, words]))}`;
    copies[key] = [at, { at, ...words }];
  }
  return copies;
}
