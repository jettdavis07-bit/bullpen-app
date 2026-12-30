/** Ten words in two minutes: read what it means, pick the word. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { many } from '~/core/fmt';
import { newSeed, Rng } from '~/core/rng';
import { now } from '~/core/time';
import type { Term } from '~/content/glossary';
import { Button } from '~/ui/controls';
import { useKeys } from '~/ui/hooks';
import { Formula, Rich } from '~/ui/Rich';
import { askFor, choose, known, wasRight } from './asking';

export const ROUND = 10;

export function Quiz({ from, all, title, onDone }: { from: readonly Term[]; all: readonly Term[]; title: string; onDone(): void }) {
  const [seed, again] = useState(newSeed), [at, move] = useState(0), [picks, pick] = useState<string[]>([]), head = useRef<HTMLHeadingElement>(null);
  const asks = useMemo(() => { const rng = new Rng(seed); return choose(from, known.get(), ROUND, rng).map((t) => ({ t, q: askFor(t, all, rng) })); }, [seed]);
  const it = asks[at], chosen = picks[at], over = at >= asks.length;
  useEffect(() => { head.current?.focus({ preventScroll: true }); scrollTo(0, 0); }, [at, seed]);
  const take = (id: string) => { if (chosen || !it) return; pick([...picks, id]); wasRight(it.t.id, id === it.t.id, now()); };
  useKeys((k) => {
    if (over) return;
    if (!chosen && /^[1-4]$/.test(k) && it.q.options[Number(k) - 1]) { take(it.q.options[Number(k) - 1].id); return true; }
    if (chosen && k === 'Enter' && document.activeElement?.tagName !== 'BUTTON') { move(at + 1); return true; }
  });
  if (over) {
    const missed = asks.filter((a, i) => picks[i] !== a.t.id);
    return (
      <div class="quiz stack">
        <h1 ref={head} tabIndex={-1}>{missed.length ? `You knew ${asks.length - missed.length} of ${asks.length}.` : `You knew all ${asks.length}.`}</h1>
        {missed.length > 0 && <><p class="soft">{missed.length === 1 ? 'This one comes' : 'These come'} back in a later round.</p><dl class="quiz-missed">{missed.map(({ t }) => <div key={t.id}><dt>{t.name}</dt><dd><Rich text={t.def} line /></dd></div>)}</dl></>}
        <div class="row"><Button kind="main" onClick={() => { pick([]); move(0); again(newSeed()); }}>{ROUND} more</Button><Button onClick={onDone}>Back to the words</Button></div>
      </div>
    );
  }
  const right = chosen === it.t.id;
  return (
    <div class="quiz stack">
      <p class="soft">{title}, {at + 1} of {asks.length}</p>
      <h1 ref={head} tabIndex={-1} class="quiz-text"><Rich text={it.q.text} line /></h1>
      <div class="quiz-options" role="group" aria-label="Which word is it?">
        {it.q.options.map((o, i) => {
          const is = chosen && o.id === it.t.id, was = chosen === o.id;
          return <button key={o.id} type="button" disabled={!!chosen} class={`quiz-option${is ? ' quiz-right' : was ? ' quiz-wrong' : ''}`} onClick={() => take(o.id)}><kbd aria-hidden="true">{i + 1}</kbd><span>{o.name}</span>{is && <span class="vh">, the right one</span>}{was && !is && <span class="vh">, your pick</span>}</button>;
        })}
      </div>
      {chosen && (
        <div class="quiz-after stack" role="status">
          <p><strong>{right ? 'Yes.' : `The word is ${it.t.name}.`}</strong></p>
          {!right && <p>Your pick, <strong>{all.find((t) => t.id === chosen)?.name}</strong>: <Rich text={all.find((t) => t.id === chosen)?.def ?? ''} line /></p>}
          {it.t.formula && <Formula src={it.t.formula} big />}
          {it.t.example && <div class="soft"><Rich text={it.t.example} /></div>}
          {it.t.watch && <div class="soft"><Rich text={it.t.watch} /></div>}
          <div class="row"><Button kind="main" autoFocus onClick={() => move(at + 1)}>{at + 1 < asks.length ? 'Next' : 'See how it went'}</Button></div>
        </div>
      )}
      {!chosen && <p class="dim small">{many(it.q.options.length, 'word')} to choose from. Press the number or tap it.</p>}
    </div>
  );
}
