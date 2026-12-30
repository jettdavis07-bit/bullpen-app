/** The box somebody types into, in the cell and in the formula bar. The words are drawn by a copy underneath, because a text box cannot show several colors. */
import type { Ref as Holder } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import type { Pointing } from '~/sheet/engine';

/** The text in pieces, with each reference in the color of its box on the grid. */
export function Colored({ text, refs, trouble }: { text: string; refs: readonly Pointing[]; trouble?: { from: number; to: number } | null }) {
  const out = [];
  let at = 0;
  for (const r of refs) { if (r.from > at) out.push(text.slice(at, r.from)); out.push(<span key={r.from} class={`word ref-${r.color % 6}`}>{text.slice(r.from, r.to)}</span>); at = r.to; }
  out.push(text.slice(at));
  return <>{trouble && trouble.to > trouble.from && !refs.length ? <>{text.slice(0, trouble.from)}<mark>{text.slice(trouble.from, trouble.to)}</mark>{text.slice(trouble.to)}</> : out}</>;
}

interface Props {
  box: Holder<HTMLTextAreaElement> & { current: HTMLTextAreaElement | null };
  label: string;
  text: string;
  /** What stands there in gray while it is empty. */
  empty?: string;
  /** Where the caret belongs, while this is the box that is being typed in. */
  caret: { from: number; to: number } | null;
  refs: readonly Pointing[];
  trouble?: { from: number; to: number } | null;
  /** Which keyboard a phone brings up: letters, or the big digits. */
  mode: 'text' | 'decimal';
  locked?: boolean;
  onInput(text: string, from: number, to: number): void;
  onFocus?(): void;
}
export function TypingBox({ box, label, text, empty, caret, refs, trouble, mode, locked, onInput, onFocus }: Props) {
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (el.value !== text) el.value = text;
    if (caret && document.activeElement === el && (el.selectionStart !== caret.from || el.selectionEnd !== caret.to)) el.setSelectionRange(caret.from, caret.to);
  });
  return (
    <span class="sh-type">
      <span class="sh-ghost" aria-hidden="true"><Colored text={text} refs={refs} trouble={trouble} />{'\u200b'}</span>
      <textarea ref={box} class="sh-text" rows={1} placeholder={empty || undefined} aria-label={label} inputMode={mode} readOnly={locked} autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck={false} data-gramm="false"
        onInput={(e) => { const t = e.currentTarget; onInput(t.value, t.selectionStart, t.selectionEnd); }}
        // When a dialog closes, Chrome gives the focus back without the caret, and everything typed after that is lost.
        onFocus={(e) => { const t = e.currentTarget; t.setSelectionRange(t.selectionStart, t.selectionEnd); onFocus?.(); }} />
    </span>
  );
}
