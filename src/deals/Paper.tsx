/** What lies on the desk: letters with a letterhead, pages of a pitch book, and notes on a pad. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { FIRM } from '~/core/cast';
import type { Block } from '~/core/exercise';
import { many } from '~/core/fmt';
import { Blocks } from '~/ui/Blocks';
import { Button } from '~/ui/controls';
import { openDialog } from '~/ui/dialogs';
import type { Paper } from './types';

export const KIND: Record<Paper['kind'], string> = { letter: 'Letter', page: 'Page', note: 'Note' };
/** What a paper is called in a list. Several letters in one post often have the same title, and then who sent it says more. */
export const called = (p: Paper): string => (p.kind === 'letter' && p.from ? p.from : p.title);

/** An amount that is already written out: “$159m”, “12.4x”, “$8.1m to $9m”. */
const AMOUNT = /^[−-]?\$?\d[\d,.]*(%|x|m)?( to [−-]?\$?\d[\d,.]*(%|x|m)?)?$/;
/** Classes for the columns of a table that hold nothing else, so that they line up on the right. The shared table does that only for amounts that come as numbers. */
export const lined = (b: Block | undefined): string => (b?.type !== 'table' ? '' : (b.rows[0] ?? []).map((_, c) => (c > 0 && b.rows.every((r) => { const x = r[c]; return typeof x === 'string' && AMOUNT.test(x.trim()); }) ? `deal-r${c + 1}` : '')).filter(Boolean).join(' '));

export function PaperView({ paper: p, day, level = 2 }: { paper: Paper; day: number; /** Which heading its title is. */ level?: 2 | 3 }) {
  const Title = level === 2 ? 'h2' : 'h3';
  return (
    <article class={`deal-paper deal-${p.kind}`} aria-label={`${KIND[p.kind]}: ${p.title}`}>
      {p.kind === 'letter' && <header class="deal-letterhead"><p>{p.from ?? FIRM}</p><span>Day {day}</span></header>}
      <Title class="deal-paper-title">{p.title}</Title>
      <div class="deal-paper-body">{p.blocks.map((b, i) => (lined(b) ? <div key={i} class={lined(b)}><Blocks of={[b]} /></div> : <Blocks key={i} of={[b]} />))}</div>
      {p.kind === 'page' && <footer class="deal-page-foot"><span>{FIRM}</span><span>Confidential</span></footer>}
    </article>
  );
}

/** A small drawing of a paper. The words beside it say what it is. */
export function PaperMark({ kind }: { kind: Paper['kind'] }) {
  return (
    <svg class="deal-mark" width="30" height="38" viewBox="0 0 30 38" aria-hidden="true">
      <path class="deal-mark-sheet" d="M1.500 1.500h27v35h-27z" />
      {kind === 'letter' && <><path class="deal-mark-strong" d="M6 7.500h11" /><path d="M6 11h18M6 17h18M6 21h18M6 25h12" /></>}
      {kind === 'page' && <><path class="deal-mark-strong" d="M6 7.500h15" /><path d="M6 31.500h18" /><path class="deal-mark-fill" d="M7 27v-6h4v6zM13 27V16h4v11zM19 27V12.500h4V27z" /></>}
      {kind === 'note' && <><path class="deal-mark-fill" d="M1.500 1.500h27v5h-27z" /><path d="M9 6.500v30M12 13h12M12 18h12M12 23h9M12 28h11" /></>}
    </svg>
  );
}

export interface Filed { paper: Paper; day: number }
/** Goes through papers one at a time, for a screen that has no room for a desk. */
function Leaf({ papers, first }: { papers: readonly Filed[]; first: number }) {
  const [at, turn] = useState(first), top = useRef<HTMLDivElement>(null), moved = useRef(false), one = papers[at];
  useEffect(() => { if (!moved.current) { moved.current = true; return; } top.current?.closest('dialog')?.scrollTo(0, 0); top.current?.focus({ preventScroll: true }); }, [at]);
  return (
    <div class="deal-leaf" ref={top} tabIndex={-1} aria-label={`${called(one.paper)}, ${at + 1} of ${papers.length}`}>
      <p class="deal-leaf-head">{KIND[one.paper.kind]}{papers.length > 1 ? ` ${at + 1} of ${papers.length}` : ''}</p>
      <PaperView paper={one.paper} day={one.day} />
      {papers.length > 1 && (
        <div class="deal-leaf-foot">
          <Button icon="left" disabled={!at} onClick={() => turn(at - 1)}>Before</Button>
          <Button after="right" disabled={at === papers.length - 1} onClick={() => turn(at + 1)}>Next</Button>
        </div>
      )}
    </div>
  );
}
export const openPapers = (papers: readonly Filed[], first: number): void => { void openDialog(papers.length > 1 ? `${many(papers.length, 'paper')}` : called(papers[first].paper), () => <Leaf papers={papers} first={first} />, { wide: true }); };

/** The papers of this scene as things to pick up, where there is no desk beside the conversation. */
export function InHand({ papers, day }: { papers: readonly Paper[]; day: number }) {
  if (!papers.length) return null;
  const all = papers.map((paper) => ({ paper, day }));
  return (
    <section class="deal-hand" tabIndex={-1} aria-label="Papers to read first">
      <p class="deal-hand-say">{papers.length === 1 ? 'Read this first.' : 'Read these first.'}</p>
      <ul>{papers.map((p, i) => <li key={p.id}><button type="button" onClick={() => openPapers(all, i)}><PaperMark kind={p.kind} /><span><strong>{called(p)}</strong><small>{p.kind === 'letter' && p.from ? p.title : KIND[p.kind]}</small></span></button></li>)}</ul>
    </section>
  );
}
