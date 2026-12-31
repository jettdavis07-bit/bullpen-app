/** The person's own stories: which question each one answers, what a listener would still ask, and practice at telling them. The two answers everybody needs are built here as well. */
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ai, askClaude } from '~/core/ai';
import { remember } from '~/core/app';
import type { Question } from '~/core/exercise';
import { clock, list, many } from '~/core/fmt';
import { clamp } from '~/core/num';
import { newId, newSeed, Rng } from '~/core/rng';
import { go, router } from '~/core/router';
import { now } from '~/core/time';
import { Bar, Button, Check, LinkButton, TextArea, TextInput } from '~/ui/controls';
import { toast } from '~/ui/dialogs';
import { Face } from '~/ui/Face';
import { useSource, useStopwatch, useTitle, useTouch } from '~/ui/hooks';
import { Icon } from '~/ui/Icon';
import { Rich } from '~/ui/Rich';
import { AnswerBox, useAnswer } from './answer';
import { deliver } from './delivery';
import { countWords, nothingThere, selfMarks, settle } from './marks';
import { FIXED, isTheme, THEMES, themeName, type Theme } from './own';
import { whenWas } from './parts';
import { prompt, readReply } from './reply';
import { askPrompt, itemOf, nothingMissing, readAsks, type Written } from './sharpen';
import { aboutThem } from './start';
import { allStories, EMPTY, fits, gaps, grid, holes, isReady, missingParts, PARTS, pitch, PITCHES, pitchParts, pitchText, practiceTheme, questionFor, secondsFor, stories, storyWords, WORDS_90, type Part, type PitchId, type Story } from './stories';
import type { Item, Marks } from './types';

type Kept = Story & { id: string };
const PITCH: PitchId[] = ['story', 'why'];
const lower = (s: string): string => s[0].toLowerCase() + s.slice(1);

export function Stories() {
  const { arg = '' } = useSource(router);
  useSource(stories);
  const [what, rest] = arg.split('-'), one = allStories().find((s) => s.id === arg), id: PitchId = rest === 'why' ? 'why' : 'story';
  if (what === 'pitch') return <PitchPage id={id} />;
  if (what === 'say') return <SayPitch id={id} />;
  if (what === 'practice') return <Practice first={isTheme(rest) ? rest : undefined} />;
  return one ? <StoryPage s={one} /> : <Home />;
}
const Back = ({ children = 'Your stories' }: { children?: string }) => <LinkButton onClick={() => go('stories')}><Icon name="left" size={16} />{children}</LinkButton>;

// ------------------------------------------------------------------------------------------------ the grid

const write = (themes: Theme[] = []): void => { const id = newId('st'); stories.put(id, { ...EMPTY, themes, at: now() }); go('stories', id); };

function Home() {
  const xs = allStories(), rows = grid(xs), open = gaps(xs), p = useSource(pitch);
  useTitle('Your stories');
  // The squares are one stop for the Tab key, and the arrow keys move between them.
  const [spot, rest] = useState<[row: number, col: number]>([0, 0]), row = Math.min(spot[0], rows.length - 1), col = Math.min(spot[1], xs.length - 1);
  const move = (e: KeyboardEvent & { currentTarget: HTMLElement }) => {
    const by = ({ ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] } as Record<string, [number, number]>)[e.key];
    if (!by || !(e.target instanceof Element) || !e.target.closest('.st-cell')) return;
    e.preventDefault();
    e.currentTarget.querySelectorAll<HTMLElement>('.st-cell')[clamp(row + by[0], 0, rows.length - 1) * xs.length + clamp(col + by[1], 0, xs.length - 1)]?.focus();
  };
  const flip = (s: Kept, t: Theme) => stories.patch(s.id, { themes: s.themes.includes(t) ? s.themes.filter((x) => x !== t) : [...s.themes, t] });
  return (
    <div class="page st">
      <LinkButton onClick={() => go('interviews')}><Icon name="left" size={16} />Interviews</LinkButton>
      <header class="page-head st-head"><h1>Your stories</h1><div class="row">{xs.length > 0 && <Button kind="main" onClick={() => go('stories', 'practice')}>Practice telling them</Button>}<Button kind={xs.length ? 'plain' : 'main'} icon="plus" onClick={() => write()}>Write a story</Button></div></header>
      <p class="lead">{!xs.length ? 'Half of an interview is “tell me about a time”. Six to eight true stories cover nearly everything they ask, because one good story answers several questions.' : open.length ? <>You have something for {rows.length - open.length} of {rows.length} kinds of question. Nothing yet for {open.length > 4 ? `${open.slice(0, 3).map((g) => lower(g.name)).join(', ')} and ${open.length - 3} more` : list(open.map((g) => lower(g.name)))}.</> : 'You have a story for every kind of question. Now it is about how you tell them.'}</p>

      <section aria-labelledby="st-grid">
        <h2 id="st-grid">What they ask for, and what you have</h2>
        <p class="soft">{xs.length ? 'Press a square when a story can answer that kind of question. Press a name on the left to practice it.' : 'Each row is a kind of question. Start with the one you can answer already.'}</p>
        <div class="st-scroll">
          <table class="st-grid" onKeyDown={move} aria-describedby={xs.length > 1 ? 'st-keys' : undefined}>
            {xs.length > 0 && <thead><tr><th scope="col"><span class="vh">What they ask for</span></th>{xs.map((s, i) => <th key={s.id} scope="col"><button type="button" onClick={() => go('stories', s.id)} aria-label={`Story ${i + 1} ${s.title || 'Untitled'}`}><b>{i + 1}</b> <span>{s.title || 'Untitled'}</span></button></th>)}</tr></thead>}
            <tbody>
              {rows.map((g, r) => (
                <tr key={g.id} class={xs.length && g.id === open[0]?.id ? 'next' : undefined}>
                  <th scope="row"><button type="button" onClick={() => go('stories', `practice-${g.id}`)}><span>{g.name}</span></button></th>
                  {xs.map((s, i) => { const on = s.themes.includes(g.id); return <td key={s.id}><button type="button" class="st-cell" tabIndex={r === row && i === col ? 0 : -1} onFocus={() => rest([r, i])} aria-pressed={on} aria-label={`${g.name}, story ${i + 1}${s.title ? `, ${s.title}` : ''}`} onClick={() => flip(s, g.id)}>{on && <Icon name="check" size={18} />}</button></td>; })}
                  <td class="st-none">{!g.stories.length && <button type="button" onClick={() => write([g.id])}>Write one</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {xs.length > 1 && <p id="st-keys" class="vh">On a keyboard, the arrow keys move between the squares and Space presses one.</p>}
      </section>

      {xs.length > 0 && (
        <section class="section">
          <h2>The stories</h2>
          <ol class="st-list st-list-n">{xs.map((s) => { const n = storyWords(s), gone = missingParts(s), told = s.told?.[s.told.length - 1]; return (
            <li key={s.id}><button type="button" onClick={() => go('stories', s.id)}>
              <span><strong>{s.title || 'Untitled'}</strong><small>{s.themes.length ? list(s.themes.map((t) => lower(themeName(t)))) : 'Not matched to a question yet'}</small></span>
              <span class="st-state">{isReady(s) ? `${clock(secondsFor(n))} out loud` : gone.length ? `${many(gone.length, 'part')} to write` : 'Needs a title'}{told && <small>Told {whenWas(told.at)}</small>}</span>
              <Icon name="right" />
            </button></li>); })}</ol>
        </section>
      )}

      <section class="section">
        <h2>The two everybody gets</h2>
        <p class="soft">Each in four short parts that add up to 90 seconds.</p>
        <ol class="st-list">{PITCH.map((id) => { const n = countWords(pitchText(p, id)), full = pitchParts(p, id).filter((x) => countWords(x) > 3).length; return (
          <li key={id}><button type="button" onClick={() => go('stories', `pitch-${id}`)}>
            <span><strong>{PITCHES[id].name}</strong><small>{full === 4 ? 'All four parts written' : full ? `${full} of 4 parts written` : 'Not started'}</small></span>
            <span class="st-state">{n ? `${clock(secondsFor(n))} out loud` : 'Write it'}</span>
            <Icon name="right" />
          </button></li>); })}</ol>
      </section>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ writing one

/** How long it is, against the 90 seconds it should take. */
function Long({ words }: { words: number }) {
  const f = fits(words);
  return (
    <div class="st-long">
      <p><span><strong>{clock(secondsFor(words))}</strong> out loud</span><span class="soft">{many(words, 'word')}</span></p>
      <Bar value={words} max={WORDS_90 * 1.35} label="Length against 90 seconds" tone={f === 'right' ? 'green' : f === 'long' ? 'ink' : 'blue'} />
      <p class="soft small">{f === 'right' ? 'A good length for 90 seconds.' : f === 'long' ? `Longer than 90 seconds. About ${WORDS_90} words fit.` : `About ${WORDS_90} words fill 90 seconds. There is room for ${WORDS_90 - words} more.`}</p>
    </div>
  );
}

/** Claude asks, and never writes. */
function Asks({ parts, use }: { parts: readonly Written[]; use: string }) {
  const state = useSource(ai), [asked, set] = useState<string[] | null>(null), [busy, wait] = useState(false), [problem, tell] = useState(''), stop = useRef<AbortController | null>(null), all = parts.map((p) => p.words).join(' ');
  useEffect(() => () => stop.current?.abort(), []);
  if (state !== 'ready') return null;
  const ask = async () => {
    wait(true); tell('');
    const request = stop.current = new AbortController();
    const late = setTimeout(() => { request.abort(); wait(false); tell('Claude did not answer in time. You can keep writing or try again.'); }, 30000);
    request.signal.addEventListener('abort', () => clearTimeout(late), { once: true });
    try {
      const { text } = await askClaude(askPrompt(parts, use), { signal: request.signal }), xs = readAsks(text, all);
      if (request.signal.aborted) return;
      if (xs.length || nothingMissing(text)) set(xs); else tell('Nothing useful came back. Try again when there is a little more on the page.');
    } catch (e) { if (!request.signal.aborted) tell((e as { say?: string }).say ?? 'Please try again.'); }
    finally { clearTimeout(late); if (stop.current === request) wait(false); }
  };
  return (
    <div class="st-asks">
      {asked && (asked.length ? <ul>{asked.map((q) => <li key={q}>{q}</li>)}</ul> : <p>Claude read it and has no more questions. Say it out loud next.</p>)}
      {problem && <p class="field-problem" role="alert">{problem}</p>}
      <Button size="s" busy={busy} disabled={countWords(all) < 12} onClick={() => void ask()}>{asked ? 'Ask again' : 'Ask Claude what is missing'}</Button>
      {busy && <Button size="s" onClick={() => { stop.current?.abort(); wait(false); }}>Stop</Button>}
      <p class="dim small">Claude only asks questions here. It never adds anything to what you wrote.</p>
    </div>
  );
}

function StoryPage({ s: first }: { s: Kept }) {
  const s = allStories().find((x) => x.id === first.id) ?? first, set = (p: Partial<Story>) => stories.patch(s.id, p), n = storyWords(s), listen = holes(s), begun = n > 12, touch = useTouch(), form = useRef<HTMLDivElement>(null);
  useTitle(s.title || 'A story');
  // A new one starts with its name. On a phone that would bring up the keyboard over the page they have not seen yet.
  useEffect(() => { if (!first.title && !touch) form.current?.querySelector('input')?.focus({ preventScroll: true }); }, []);
  // Opened and never written in: it does not stay in the list.
  useEffect(() => () => { const x = stories.one(first.id); if (x && !`${x.title}${x.what}${x.task}${x.did}${x.result}${x.learned}`.trim()) stories.remove(first.id); }, []);
  const drop = () => { const undo = stories.remove(s.id); go('stories'); toast('The story is gone.', { label: 'Put it back', run: undo }); };
  return (
    <div class="page st">
      <Back />
      <h1 class="vh">{s.title || 'A story'}</h1>
      <div class="st-two">
        <div class="stack st-form" ref={form}>
          <TextInput label="A name for it" value={s.title} onInput={(title) => set({ title })} max={48} placeholder="The food bank" />
          {PARTS.map((p) => <PartBox key={p.id} name={p.name} ask={p.ask} hint={p.hint} about={p.words} rows={p.id === 'did' ? 5 : 2} value={s[p.id as Part]} onInput={(v) => set({ [p.id]: v })} />)}
        </div>
        <aside class="st-side">
          <Long words={n} />
          <section>
            <h2>What it can answer</h2>
            <div class="st-themes" role="group" aria-label="What this story can answer">{THEMES.map((t) => { const on = s.themes.includes(t.id); return <button key={t.id} type="button" aria-pressed={on} onClick={() => set({ themes: on ? s.themes.filter((x) => x !== t.id) : [...s.themes, t.id] })}>{t.name}</button>; })}</div>
          </section>
          <section>
            <h2>{begun ? 'What a listener would still ask' : 'How this works'}</h2>
            {!begun ? <p class="soft">Write it the way you would say it. As you go, this page asks what a listener would still want to know.</p> : listen.length ? <ul class="st-holes">{listen.map((h) => <li key={h}>{h}</li>)}</ul> : <p class="soft">Nothing obvious is missing. It has a beginning, your own part, and an ending with a fact in it.</p>}
            <Asks parts={PARTS.map((p) => ({ name: p.name, words: s[p.id] }))} use={s.themes.length ? `a true story they can use when asked about ${list(s.themes.map((t) => lower(themeName(t))), 'or')}` : 'a true story from their own life'} />
          </section>
          <div class="row"><Button kind="main" disabled={n < 25} onClick={() => go('stories', `practice${s.themes[0] ? `-${s.themes[0]}` : ''}`)}>Tell it out loud</Button><Button kind="quiet" onClick={drop}>Delete</Button></div>
        </aside>
      </div>
    </div>
  );
}
function PartBox({ name, ask, hint, about, rows, value, onInput }: { name: string; ask?: string; hint: string; about: number; rows: number; value: string; onInput(v: string): void }) {
  const n = countWords(value);
  return <TextArea label={<span class="st-part"><span>{name}</span><small>{n ? `${n} of about ${about}` : `About ${about} words`}</small></span>} placeholder={ask} note={hint} rows={rows} max={2400} value={value} onInput={onInput} />;
}

function PitchPage({ id }: { id: PitchId }) {
  const p = useSource(pitch), x = PITCHES[id], mine = pitchParts(p, id), n = countWords(pitchText(p, id)), put = (i: number, v: string) => pitch.set({ [id]: mine.map((y, k) => (k === i ? v : y)) });
  useTitle(x.name);
  return (
    <div class="page st">
      <Back />
      <header class="st-top"><h1>{x.name}</h1><p class="lead">Four short parts. Write them the way you talk, then say them until you no longer need the page.</p></header>
      <div class="st-two">
        <div class="stack st-form">{x.parts.map((part, i) => <PartBox key={part.name} name={part.name} hint={part.hint} about={part.words} rows={3} value={mine[i]} onInput={(v) => put(i, v)} />)}</div>
        <aside class="st-side">
          <Long words={n} />
          <section>
            <h2>What a listener would still ask</h2>
            <Asks parts={x.parts.map((y, i) => ({ name: y.name, words: mine[i] }))} use={`their answer to “${x.ask}”`} />
          </section>
          <div class="row"><Button kind="main" disabled={n < 25} onClick={() => go('stories', `say-${id}`)}>Say it out loud</Button></div>
        </aside>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ telling it

interface Told { seconds: number; words: string; spoken: boolean }
/** A clock that counts up to 90 seconds, a microphone or a box, and the notes out of sight until they are wanted. */
function Telling({ ask, notes, onDone }: { ask: string; notes: readonly Written[]; onDone(t: Told): void }) {
  const a = useAnswer(), w = useStopwatch(true), [peek, set] = useState(false), sent = useRef(false), head = useRef<HTMLHeadingElement>(null), over = w.seconds > 90, has = notes.filter((p) => p.words.trim());
  useEffect(() => head.current?.focus({ preventScroll: true }), []);
  const done = async () => { if (sent.current) return; sent.current = true; const seconds = w.ms() / 1000, r = await a.take(); onDone({ seconds, words: r.text, spoken: !!r.spoken || !r.text }); };
  return (
    <div class="st-tell">
      <div class="st-clock"><strong aria-hidden="true">{clock(w.seconds)}</strong><span>{over ? 'Bring it to an end' : 'of about 1:30'}</span><Bar value={Math.min(w.seconds, 90)} max={90} label="Time used of 90 seconds" tone={over ? 'ink' : 'blue'} /></div>
      <h1 ref={head} tabIndex={-1}>{ask}</h1>
      <AnswerBox a={a} label="Your answer" rows={5} onSend={() => void done()} />
      <div class="row">
        {/* One thing to press at a time: start talking, then say that you are done. */}
        {a.can && !a.live && !a.words && <Button kind="main" size="l" icon="mic" onClick={() => a.listen()}>Say it out loud</Button>}
        <Button kind={a.can && !a.live && !a.words ? 'plain' : 'main'} size="l" onClick={() => void done()}>Done</Button>
        {a.can && (a.live ? <Button size="l" icon="stop" onClick={() => void a.stop()}>Stop listening</Button> : a.words ? <Button size="l" icon="mic" onClick={() => a.listen()}>Go on talking</Button> : null)}
        {has.length > 0 && <Button kind="quiet" onClick={() => set(!peek)}>{peek ? 'Hide your notes' : 'Look at your notes'}</Button>}
      </div>
      {!a.can && <p class="soft">Nothing is listening here, so say it out loud and press Done, or type it.</p>}
      {peek && <dl class="st-notes">{has.map((p) => <div key={p.name}><dt>{p.name}</dt><dd>{p.words}</dd></div>)}</dl>}
    </div>
  );
}

/** How it went: the time, whose work it was, and what a good answer covers. Dana marks it when Claude is there, and the person does when it is not. */
function How({ t, item, children }: { t: Told; item: Item; children: ComponentChildren }) {
  const real = !nothingThere(t.words), [marks, set] = useState<Marks | null>(null), [busy, wait] = useState(() => real && ai.get() === 'ready'), [hit, tick] = useState<string[]>([]), kept = useRef(false), head = useRef<HTMLHeadingElement>(null);
  const n = countWords(t.words), some = n > 0 || t.seconds > 8, secs = t.spoken ? t.seconds : secondsFor(n), d = useMemo(() => deliver(real ? [{ said: t.words, ms: t.seconds * 1000, spoken: t.spoken, slot: item.slot, expect: 90, item, main: true }] : []), [t]), rest = d.measures.filter((m) => m.id !== 'length');
  const keep = (m: Marks) => { if (kept.current) return; kept.current = true; remember({ ex: { item: item.id, skills: item.skills, level: item.level }, verdict: { score: m.score, right: m.score >= 0.8 }, ms: t.seconds * 1000, where: 'interview' }); };
  useEffect(() => {
    head.current?.focus({ preventScroll: true });
    if (!busy) return;
    const stop = new AbortController(), late = setTimeout(() => stop.abort(), 30_000);
    let here = true;
    void askClaude(prompt({ who: 'dana', item, before: [{ by: 'them', as: 'ask', text: item.ask }], said: t.words, more: false, about: aboutThem() }), { signal: stop.signal }).then(({ text }) => { const m = settle(item, t.words, readReply(text, item, { more: false }).marks); if (m && here) { set(m); keep(m); } }, () => {}).finally(() => { clearTimeout(late); if (here) wait(false); });
    return () => { here = false; stop.abort(); clearTimeout(late); };
  }, []);
  const got = marks?.hit ?? hit;
  return (
    <div class="st-tell">
      <h1 ref={head} tabIndex={-1}>{some ? `${t.spoken ? '' : 'About '}${clock(secs)}${secs > 105 ? ', which is long.' : secs < 45 ? ', which is short.' : '. That is a good length.'}` : 'You did not say anything yet.'}</h1>
      <p class="lead">{!some ? 'Start when you are ready. The clock begins again.' : secs > 105 ? 'Give the scene in two sentences and get to what you did sooner.' : secs < 45 ? 'There is room for what you did, step by step, and how it ended.' : 'Long enough to believe, and short enough to leave room for a question.'}</p>
      {busy ? <p role="status">Dana is reading it<span class="btn-dots" aria-hidden="true"><i /><i /><i /></span></p> : marks && (marks.good || marks.fix) ? <div class="st-dana"><Face who="dana" size={44} /><div>{marks.good && <p>{marks.good.text}</p>}{marks.fix && <p class="pen-note">{marks.fix.text}</p>}</div></div> : null}
      {!busy && some && (
        <fieldset class="points-tick"><legend class="label">{marks ? 'What you covered' : 'What did you cover? Be strict.'}</legend>{item.points.map((p) => <Check key={p.id} checked={got.includes(p.id)} disabled={!!marks} onChange={(on) => tick(on ? [...hit, p.id] : hit.filter((x) => x !== p.id))}><Rich text={p.text} line />{p.must && <span class="must"> Needed</span>}</Check>)}
          {!marks && <Button size="s" onClick={() => { const m = selfMarks(item, hit); set(m); keep(m); }}>Keep this</Button>}</fieldset>
      )}
      {rest.length > 0 && <dl class="st-how">{rest.map((m) => <div key={m.id}><dt>{m.name}</dt><dd><strong>{m.value}</strong> {m.line}{m.todo && m.state !== 'good' ? ` ${m.todo}` : ''}</dd></div>)}</dl>}
      <div class="row">{children}</div>
    </div>
  );
}

function Practice({ first }: { first?: Theme }) {
  const xs = allStories().filter((s) => storyWords(s) > 15), rng = useRef(new Rng(newSeed())), [theme, ask] = useState<Theme>(() => first ?? practiceTheme(xs, rng.current)), [pick, choose] = useState<Kept | null>(null), [told, tell] = useState<Told | null>(null), q = questionFor(theme), item = useMemo(() => itemOf(q, 'story', theme), [theme]);
  useTitle('Practice a story');
  const another = () => { ask(practiceTheme(xs, rng.current, theme)); choose(null); tell(null); scrollTo(0, 0); };
  const done = (t: Told) => { tell(t); scrollTo(0, 0); if (pick && (countWords(t.words) > 20 || t.seconds > 20)) stories.patch(pick.id, { told: [...(pick.told ?? []), { at: now(), seconds: Math.round(t.spoken ? t.seconds : secondsFor(countWords(t.words))), words: countWords(t.words) }].slice(-5) }); };
  const fits = pick && (stories.one(pick.id)?.themes ?? []).includes(theme);
  return (
    <div class="page st st-read">
      <Back />
      {told ? (
        <How t={told} item={item}><Button kind="main" onClick={another}>Another question</Button><Button onClick={() => { tell(null); scrollTo(0, 0); }}>Tell it again</Button>{pick && !fits && <Button onClick={() => { stories.patch(pick.id, { themes: [...pick.themes, theme] }); toast(`“${pick.title || 'That story'}” now counts for ${lower(themeName(theme))}.`); }}>Use it for {lower(themeName(theme))} too</Button>}{pick && <Button kind="quiet" onClick={() => go('stories', pick.id)}>Open the story</Button>}</How>
      ) : pick ? <Telling key={pick.id} ask={q.ask} notes={PARTS.map((p) => ({ name: p.name, words: pick[p.id] }))} onDone={done} /> : (
        <div class="st-tell">
          <h1>{q.ask}</h1>
          <p class="lead">{xs.length ? 'Which story would you tell? The clock starts when you pick one.' : 'You have no story written down yet. Write one first, and it takes about ten minutes.'}</p>
          <div class="big-choices on-page">{xs.map((s) => <button key={s.id} type="button" class="big-choice" onClick={() => { choose(s); scrollTo(0, 0); }}><strong>{s.title || 'Untitled'}</strong><span>{s.themes.length ? list(s.themes.map((t) => lower(themeName(t)))) : 'Not matched to a question yet'}</span></button>)}</div>
          <div class="row">{xs.length ? <Button onClick={another}>A different question</Button> : null}<Button kind={xs.length ? 'quiet' : 'main'} onClick={() => write([theme])}>{xs.length ? 'None of them fits. Write one' : 'Write a story'}</Button></div>
        </div>
      )}
    </div>
  );
}

const ASKS: Record<PitchId, Question> = { story: FIXED.open, why: FIXED.why[0] };
function SayPitch({ id }: { id: PitchId }) {
  const [told, tell] = useState<Told | null>(null), [n, again] = useState(0), item = useMemo(() => itemOf(ASKS[id], id === 'story' ? 'open' : 'why'), [id]), mine = pitchParts(pitch.get(), id), notes = PITCHES[id].parts.map((p, i) => ({ name: p.name, words: mine[i] }));
  useTitle(PITCHES[id].name);
  return (
    <div class="page st st-read">
      <LinkButton onClick={() => go('stories', `pitch-${id}`)}><Icon name="left" size={16} />{PITCHES[id].name}</LinkButton>
      {told ? <How t={told} item={item}><Button kind="main" onClick={() => { tell(null); again(n + 1); scrollTo(0, 0); }}>Say it again</Button><Button onClick={() => go('stories', `pitch-${id}`)}>Change the words</Button></How> : <Telling key={n} ask={PITCHES[id].ask} notes={notes} onDone={(t) => { tell(t); scrollTo(0, 0); }} />}
    </div>
  );
}
