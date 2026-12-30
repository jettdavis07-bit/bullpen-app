/** A glossary word in the text. Press it for a small card with what it means. */
import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';
import { loadGlossary } from '~/generated/glossary';
import { go } from '~/core/router';
import { slug } from '~/core/skills';
import { Popover } from './Popover';
import { Formula, Rich } from './Rich';
import { useLoad } from './hooks';

export function Term({ id, tail, children }: { id: string; /** A period or a comma that belongs right behind the word. */ tail?: string; children: ComponentChildren }) {
  const [open, set] = useState(false), pop = useId();
  return (
    <span class="term-wrap">
      <button type="button" class="term" aria-expanded={open} aria-controls={open ? pop : undefined} onClick={(e) => { e.stopPropagation(); set(!open); }}>{children}</button>{tail}
      {open && <Popover id={pop} onClose={() => set(false)} label="What it means"><TermCard id={id} onGo={() => set(false)} /></Popover>}
    </span>
  );
}

/** `onSee` takes the related words somewhere else than into this card. */
export function TermCard({ id, onGo, onSee, as: Head = 'h3' }: { id: string; onGo?: () => void; onSee?: (id: string) => void; as?: 'h1' | 'h2' | 'h3' }) {
  const [at, move] = useState(id), { value: g, error } = useLoad(loadGlossary, []);
  if (error) return <p class="soft">The glossary did not load. Check your connection and try again.</p>;
  if (g === undefined) return <p class="dim">Looking it up…</p>;
  const t = g?.term(at);
  if (!t) return <p class="soft">This word is not in the glossary yet.</p>;
  return (
    <div class="term-card">
      <Head class="term-name">{t.name}</Head>
      <Rich text={t.def} />
      {t.formula && <Formula src={t.formula} big />}
      {t.example && <div class="term-example"><Rich text={t.example} /></div>}
      {t.watch && <div class="soft small"><Rich text={t.watch} /></div>}
      <div class="row term-see">
        {t.see.map((s) => { const o = g?.term(s); return o && <button key={s} type="button" class="link small" onClick={() => (onSee ?? move)(o.id)}>{o.name}</button>; })}
        <button type="button" class="link small" onClick={() => { onGo?.(); go('skill', slug(t.skill)); }}>Practice this</button>
      </div>
    </div>
  );
}
