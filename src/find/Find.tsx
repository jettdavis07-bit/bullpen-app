/** Find anything: one box for every page, word, topic, lesson, question and firm. Opens with Ctrl+K from any page with tabs. */
import { useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';
import { catalog } from '~/core/app';
import type { CatalogItem } from '~/core/catalog';
import { wordsOf } from '~/core/find';
import { go } from '~/core/router';
import { firms } from '~/firms/data';
import { dealList, lessonList, modelList } from '~/generated/catalog';
import { loadGlossary } from '~/generated/glossary';
import { begin, pick } from '~/practice/run';
import { openDialog } from '~/ui/dialogs';
import { useLoad } from '~/ui/hooks';
import { Icon } from '~/ui/Icon';
import { words as inWords } from '~/ui/Rich';
import { deals, KIND, lessons, look, models, pages, practice, skills, words, type Entry } from './entries';

let open = false;
export function openFind(): void {
  if (open) return;
  open = true;
  void openDialog<Entry>('Find anything', (close) => <Find pick={close} />, { wide: true }).then((e) => { open = false; e?.open(); });
}

const one = (c: CatalogItem): void => begin({ title: c.type === 'drill' ? c.name : 'One question', lines: [pick(c.item)], back: 'practice' });

function Find({ pick: choose }: { pick(e: Entry): void }) {
  const [query, type] = useState(''), [at, move] = useState(0), id = useId(), list = useRef<HTMLUListElement>(null), box = useRef<HTMLInputElement>(null);
  const { value: g } = useLoad(loadGlossary, []);
  const all = useMemo<Entry[]>(() => [
    ...pages,
    ...firms().map((f): Entry => ({ id: `firm:${f.id}`, kind: 'firm', name: f.name, note: [f.city, f.group].filter(Boolean).join(', '), open: () => go('firm', f.id) })),
    ...(g ? words(g.glossary) : []), ...skills, ...lessons(lessonList), ...models(modelList), ...deals(dealList), ...practice(catalog(), one),
  ], [g]);
  const found = useMemo(() => (query.trim() ? look(all, query) : pages.slice()), [all, query]), on = Math.min(at, found.length - 1);
  useEffect(() => { box.current?.focus(); }, []);
  useEffect(() => { list.current?.children[on]?.scrollIntoView({ block: 'nearest' }); }, [on, found]);
  const key = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step && found.length) { e.preventDefault(); move((on + step + found.length) % found.length); }
    if (e.key === 'Enter' && found[on]) { e.preventDefault(); choose(found[on]); }
  };
  return (
    <div class="find">
      <label class="find-box">
        <Icon name="search" size={22} />
        <span class="vh">Find anything</span>
        <input ref={box} type="search" role="combobox" aria-expanded={found.length > 0} aria-controls={id} aria-activedescendant={found[on] ? `${id}-${on}` : undefined} aria-autocomplete="list" autocomplete="off" spellcheck={false} enterkeyhint="go" placeholder="A word, a topic, a question, a firm" value={query} onInput={(e) => { type(e.currentTarget.value); move(0); }} onKeyDown={key} />
      </label>
      <ul ref={list} id={id} role="listbox" aria-label="What was found" class="find-list">
        {found.map((e, i) => (
          <li key={e.id} id={`${id}-${i}`} role="option" aria-selected={i === on} class="find-row" onPointerMove={() => { if (i !== on) move(i); }} onClick={() => choose(e)}>
            <span class="find-name">{e.name}</span>
            <span class="find-kind">{query.trim() ? KIND[e.kind] : ''}</span>
            {e.note && <span class="find-note">{inWords(e.note)}</span>}
          </li>
        ))}
      </ul>
      <div role="status" aria-live="polite" class={found.length ? 'vh' : undefined}>
        {found.length
          ? `${found.length} ${found.length === 1 ? 'result' : 'results'}`
          : <p class="soft find-none">{wordsOf(query).length ? `Nothing is called “${query.trim()}”. Try one word of it, or a shorter one.` : 'Type a letter or a number.'}</p>}
      </div>
    </div>
  );
}
