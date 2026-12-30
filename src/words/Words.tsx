/** Every word in the glossary, to look up or to be asked. On a wide screen the card stands beside the list; on a phone it is a page of its own. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { many, plain } from '~/core/fmt';
import { back, go, router } from '~/core/router';
import { TOPICS, topicOf, type TopicId } from '~/core/skills';
import { loadGlossary } from '~/generated/glossary';
import type { Term } from '~/content/glossary';
import { Button, Choices, LinkButton, Waiting } from '~/ui/controls';
import { useLoad, useMedia, useSource, useTitle } from '~/ui/hooks';
import { Icon } from '~/ui/Icon';
import { Rich } from '~/ui/Rich';
import { TermCard } from '~/ui/Term';
import { Quiz } from './Quiz';
import { known } from './asking';

const QUIZ = 'quiz';
/** Kept while the app is open, so that coming back from a card finds the list as it was. */
let kept: { query: string; topic: TopicId | '' } = { query: '', topic: '' };
/** On a phone a card takes the place of the list. This is how far down the list they were. */
let left = 0;

export function Words() {
  const { arg } = useSource(router), { value: g, error, again } = useLoad(loadGlossary, []), wide = useMedia('(min-width: 900px)');
  const [query, find] = useState(kept.query), [topic, only] = useState<TopicId | ''>(kept.topic), list = useRef<HTMLUListElement>(null);
  kept = { query, topic };
  const counts = useMemo(() => { const n = new Map<TopicId, number>(); for (const t of g?.glossary ?? []) { const id = topicOf(t.skill); n.set(id, (n.get(id) ?? 0) + 1); } return n; }, [g]);
  const here = useMemo(() => (g?.glossary ?? []).filter((t) => !topic || topicOf(t.skill) === topic), [g, topic]);
  const shown = useMemo(() => (query.trim() ? (g?.searchTerms(query, 60) ?? []).filter((t) => !topic || topicOf(t.skill) === topic) : [...here].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }))), [g, here, query, topic]);
  const chosen = arg && arg !== QUIZ ? g?.term(arg) : undefined, now = chosen ?? (wide ? shown[0] : undefined);
  useTitle(arg === QUIZ ? 'Which word is it?' : chosen?.name ?? 'Words');
  useEffect(() => { if (chosen && wide) list.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }); }, [chosen?.id, wide]);
  useLayoutEffect(() => { if (wide) return; if (arg) scrollTo(0, 0); else if (left) { scrollTo(0, left); left = 0; } }, [arg, wide, !!g]);
  if (error) return <div class="page read stack"><h1>Words</h1><p>The glossary did not load. Check your connection and try again.</p><div class="row"><Button kind="main" onClick={again}>Try again</Button></div></div>;
  if (!g) return <div class="page"><Waiting>Opening the glossary</Waiting></div>;
  if (arg === QUIZ) return <div class="page read"><LinkButton onClick={() => go('words')}><Icon name="left" size={16} />Words</LinkButton><Quiz from={here} all={g.glossary} title={topic ? TOPICS.find((t) => t.id === topic)!.name : 'All topics'} onDone={() => go('words')} /></div>;
  if (!wide && arg) {
    return (
      <div class="page read words-one">
        <LinkButton onClick={() => back('words')}><Icon name="left" size={16} />Back</LinkButton>
        {chosen ? <TermCard key={chosen.id} id={chosen.id} as="h1" onSee={(id) => go('words', id)} /> : <><h1>There is no word by that name</h1><div class="row"><Button onClick={() => go('words')}>See all words</Button></div></>}
      </div>
    );
  }
  return (
    <div class="page words">
      <header class="page-head">
        <h1>Words</h1>
        <div class="page-tools"><label class="vh" for="word">Find a word</label><input id="word" class="input" type="search" placeholder="Find a word" value={query} autocomplete="off" spellcheck={false} onInput={(e) => { find(e.currentTarget.value); if (arg) go('words', undefined, { replace: true }); }} onKeyDown={(e) => { if (e.key === 'Enter' && shown[0]) go('words', shown[0].id); }} /></div>
      </header>
      <p class="lead">{plain(g.glossary.length, 0)} words from the interview and the job, each with what it means and an example.</p>
      <Choices<TopicId | ''> label="Topic" hideLabel wrap value={topic} onChange={only} options={[{ value: '', label: 'All' }, ...TOPICS.filter((t) => counts.get(t.id)).map((t) => ({ value: t.id, label: t.name }))]} />
      <div class="spread words-tools"><p class="soft">{query.trim() ? `${many(shown.length, 'word')} for “${query.trim()}”` : <Standing of={here} />}</p><Button icon="dice" onClick={() => go('words', QUIZ)}>Ask me {Math.min(10, here.length)} of them</Button></div>
      <div class="words-in">
        <ul class="words-list" ref={list}>
          {shown.map((t) => <li key={t.id}><button type="button" aria-current={now?.id === t.id ? 'true' : undefined} onClick={() => { left = scrollY; go('words', t.id, { replace: wide && !!arg }); }}><strong>{t.name}</strong><span><Rich text={t.def} line /></span></button></li>)}
        </ul>
        {!shown.length && <p class="soft">Nothing is called “{query.trim()}”{topic ? ' in this topic' : ''}. Try a shorter word, or one that means about the same.</p>}
        {wide && now && <aside class="words-card" aria-live="polite"><TermCard key={now.id} id={now.id} as="h2" onSee={(id) => go('words', id)} /></aside>}
      </div>
    </div>
  );
}

function Standing({ of }: { of: readonly Term[] }) {
  const k = useSource(known), asked = of.filter((t) => k[t.id]), right = asked.filter((t) => k[t.id].last).length;
  return <>{asked.length ? `${many(asked.length, 'word')} asked so far, ${plain(right, 0)} known the last time.` : `${many(of.length, 'word')}, in order of the alphabet.`}</>;
}
