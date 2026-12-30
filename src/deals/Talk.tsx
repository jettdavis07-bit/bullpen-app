/** People talking, one line at a time and quickly. Pressing Enter, or the words, brings the next line at once. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { CAST } from '~/core/cast';
import { LinkButton } from '~/ui/controls';
import { useStill } from '~/ui/hooks';
import { Rich, words } from '~/ui/Rich';
import { Portrait } from './Portrait';
import type { Line, Speaker } from './types';

export const nameOf = (who: Speaker): string => (typeof who === 'string' ? CAST[who].first : who.name);
const roleOf = (who: Speaker): string => (typeof who === 'string' ? CAST[who].role : who.role);
/** How long a line is the newest one, in milliseconds: less than it takes to read, because the next one can wait on the page. */
export const pace = (text: string): number => Math.min(3600, 400 + words(text).split(/\s+/).length * 110);
/** Brings a new line into view, and never so far that the one before it, which somebody is still reading, slides under the bar at the top. */
function follow(line: HTMLElement, smooth: boolean): void {
  const need = line.getBoundingClientRect().bottom + 110 - innerHeight, bar = document.querySelector('.deal-top')?.getBoundingClientRect().bottom ?? 0, room = (line.previousElementSibling ?? line).getBoundingClientRect().top - bar - 16, by = Math.min(need, Math.max(0, room));
  if (by > 0) scrollBy({ top: by, behavior: smooth ? 'smooth' : 'auto' });
}

export function Talk({ lines, live, onDone, label = 'What people say' }: { lines: readonly Line[]; /** They have not been heard yet. */ live: boolean; onDone?(): void; label?: string }) {
  const still = useStill(), [shown, show] = useState(live && !still ? Math.min(1, lines.length) : lines.length), end = useRef<HTMLLIElement>(null), left = shown < lines.length, told = useRef(false);
  useEffect(() => {
    if (!left) { if (!told.current) { told.current = true; onDone?.(); } return; }
    const t = setTimeout(() => show((n) => n + 1), pace(lines[shown - 1].text));
    return () => clearTimeout(t);
  }, [shown]);
  useEffect(() => { if (live && left && shown > 1 && end.current) follow(end.current, !still); }, [shown]);
  if (!lines.length) return null;
  return (
    <div class="deal-talk">
      <div role="log" class={left ? 'deal-live' : undefined} aria-live="polite" aria-label={label} onClick={left ? () => show((n) => n + 1) : undefined}>
        <ol class="deal-lines">
          {lines.slice(0, shown).map((l, i) => <Said key={i} l={l} more={i > 0 && nameOf(lines[i - 1].who) === nameOf(l.who) && l.by !== 'email' && lines[i - 1].by !== 'email'} last={i === shown - 1 ? end : undefined} fresh={live && i > 0} />)}
        </ol>
      </div>
      {left && <p class="deal-rest"><LinkButton onClick={() => show(lines.length)}>Show the rest</LinkButton></p>}
    </div>
  );
}

function Said({ l, more, last, fresh }: { l: Line; /** The same person goes on. */ more: boolean; last?: { current: HTMLLIElement | null }; fresh: boolean }) {
  const name = nameOf(l.who), email = l.by === 'email';
  return (
    <li ref={last} class={`deal-line${more ? ' deal-line-more' : ''}${fresh ? ' deal-line-new' : ''}`}>
      <span class="deal-line-face">{!more && <Portrait who={l.who} />}</span>
      {email ? (
        <div class="deal-email">
          <dl><div><dt>From</dt><dd><strong>{name}</strong>, {roleOf(l.who)}</dd></div><div><dt>Subject</dt><dd>{l.subject ? <Rich text={l.subject} line /> : 'No subject'}</dd></div></dl>
          <Rich text={l.text} />
        </div>
      ) : (
        <div class="deal-said">
          {more ? <span class="vh">{name}</span> : <p class="deal-who"><strong>{name}</strong> <span>{roleOf(l.who)}{l.by === 'phone' ? ', on the phone' : ''}</span></p>}
          <Rich text={l.text} />
        </div>
      )}
    </li>
  );
}
