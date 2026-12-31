/** What they wish a real interviewer would tell them: the decision, three things to work on, the conversation marked up in pen, and how it was said. */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ai, askClaude } from '~/core/ai';
import { CAST } from '~/core/cast';
import { many, minus, minutes, uncap } from '~/core/fmt';
import { framed } from '~/core/platform';
import { hash } from '~/core/rng';
import { go } from '~/core/router';
import { skill, slug } from '~/core/skills';
import { fetchTask } from '~/practice/library';
import { startSession } from '~/practice/run';
import { Button, Check, Empty, Waiting } from '~/ui/controls';
import { Face } from '~/ui/Face';
import { useLoad, usePhone } from '~/ui/hooks';
import { PenMark, PenTick } from '~/ui/Pen';
import { penPath } from '~/ui/pen-path';
import { Rich } from '~/ui/Rich';
import { Solution } from '~/ui/task/TaskView';
import type { Measure } from './delivery';
import { countWords, covered } from './marks';
import { CallWord, nameOf, whenWas } from './parts';
import { against, callLine, decisionPrompt, marginOf, reportOn, usable, written, type Work, type Written } from './findings';
import { aloud } from './script';
import { markMyself, unmarked } from './self';
import { file, keptOf, pastOnes, tapes, teach, type Kept } from './tape';
import type { Item, Line, Tape, Turn } from './types';

export interface ReportProps { /** The interview, by the id it was filed under. */ id: string; /** Above the decision, on the blue. */ top?: ComponentChildren; /** At the very end. */ after?: ComponentChildren; /** Where practice comes back to. The report itself, unless something else is said. */ back?: string }

export function Report(p: ReportProps) {
  const { value, error, again } = useLoad(async () => ({ tape: await tapes.get(p.id) }), [p.id]);
  if (error) return <div class="page rep-alone">{p.top}<Empty page title="This report did not load." action={<Button kind="main" onClick={again}>Try again</Button>}>Your interview is saved. Check your connection and try once more.</Empty></div>;
  if (!value) return <div class="page"><Waiting>Getting the notes</Waiting></div>;
  if (!value.tape?.turns?.length) return <div class="page rep-alone">{p.top}<Empty page title="The conversation is not on this device.">It may have been deleted, or it was held on another device that has not finished saving.</Empty></div>;
  return <Opened key={value.tape.id} {...p} from={value.tape} />;
}

/** Curly quotes and real minus signs, for text that was written in code. */
const neat = (s: string): string => minus(s).replace(/"([^"]*)"/g, '“$1”');

function Opened({ from, top, after, back = `debrief-${from.id}` }: ReportProps & { from: Tape }) {
  const [tape, keep] = useState(from), [marking, mark] = useState<number[] | null>(null), open = unmarked(tape.turns), r = useMemo(() => reportOn(tape), [tape.turns]), { who } = tape.plan, me = CAST[who], phone = usePhone();
  const waits = r.verdict.call === 'short' && open.length > 0, { words, busy } = useWords(tape, r.verdict, waits || open.length > 0, keep);
  const before = useMemo(() => lastTime(tape), [tape.id]);
  if (marking) {
    return <Marking tape={tape} which={marking} onDone={() => { mark(null); scrollTo(0, 0); }} onMark={(i, hit) => {
      // The marks can change the decision, so what was said about the old one goes.
      const { words: _, ...rest } = tape, next: Tape = { ...rest, turns: teach(tape.turns.map((t, j) => (j === i ? markMyself(t, hit) : t))) };
      keep(next);
      void file(next).catch(() => {});
    }} />;
  }
  const facts = [nameOf({ mode: tape.mode, kind: tape.plan.kind, who }), minutes(Math.max(1, tape.clock / 60)), whenWas(tape.at)];
  return (
    <article class="rep">
      <header class="rep-top on-field">
        <div class="rep-in">
          {top}
          <div class="rep-call">
            <Face who={who} size={phone ? 76 : 132} />
            <div>
              <p class="rep-what">{facts.join(', ')}.</p>
              <h1>{waits ? 'Your answers still need marking.' : callLine(who, r.verdict.call)}</h1>
              {waits ? (
                <>
                  <p>{tape.live ? `The marks for ${many(open.length, 'answer')} did not come through, so you give them yourself.` : framed() ? `Nobody has judged ${many(open.length, 'answer')} yet, because Claude was not there.` : `Here you judge ${many(open.length, 'answer')} yourself.`} For each one you see a strong answer and tick what you really said. Then {me.first} gives you the decision.</p>
                  <div class="row"><Button kind="main" size="l" onClick={() => mark(open)}>Mark {many(open.length, 'answer')}</Button></div>
                </>
              ) : busy ? <p role="status">{me.first} is finding the words<span class="btn-dots" aria-hidden="true"><i /><i /><i /></span></p> : words && <p>{neat(words)}</p>}
              {!waits && <p class="rep-sign">{me.name}, {me.role.toLowerCase()}</p>}
            </div>
          </div>
        </div>
      </header>
      <div class="page rep-body">
        {!waits && open.length > 0 && <div class="rep-open"><p>{open.length === 1 ? 'One answer was not marked, so it does not count yet.' : `${open.length} answers were not marked, so they do not count yet.`}</p><Button size="s" onClick={() => mark(open)}>Mark {open.length === 1 ? 'it' : 'them'} yourself</Button></div>}
        {!waits && r.work.length > 0 && (
          <section>
            <h2>{['', 'One thing', 'Two things', 'Three things'][r.work.length]} to work on</h2>
            <ol class={`rep-work rep-work-${r.work.length}`}>{r.work.map((w) => <li key={w.id}><h3>{neat(w.title)}</h3><p>{neat(w.why)}</p><p class="rep-todo">{neat(w.todo)}</p>{w.link && <Leads link={w.link} back={back} />}</li>)}</ol>
          </section>
        )}
        <section>
          <h2>What was said</h2>
          <ol class="rep-turns">{tape.turns.map((t, i) => <Asked key={t.item.id} t={t} tape={tape} back={back} onMark={open.includes(i) ? () => mark([i]) : undefined} />)}</ol>
        </section>
        <div class="rep-two">
          {r.delivery.measures.length > 0 && <section><h2>How you said it</h2><dl class="rep-how">{r.delivery.measures.map((m) => <How key={m.id} m={m} />)}</dl></section>}
          {!waits && before && <Beside now={keptOf(tape)} before={before} />}
        </div>
        {after}
      </div>
    </article>
  );
}

/** The decision in that person's own words. Claude writes them once and they are kept; without Claude, or when what came back cannot be used, ours are shown. */
function useWords(tape: Tape, v: ReturnType<typeof reportOn>['verdict'], unfinished: boolean, keep: (t: Tape) => void): { words: string; busy: boolean } {
  const ours = useMemo(() => written(tape, v), [tape.turns]), ask = !tape.words && !unfinished && v.call !== 'short' && tape.turns.some((t) => t.score != null), [busy, wait] = useState(() => ask && ai.get() === 'ready'), tried = useRef(false);
  useEffect(() => {
    if (!ask || tried.current || ai.get() !== 'ready') { wait(false); return; }
    tried.current = true;
    wait(true);
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25_000);
    let here = true;
    void askClaude(decisionPrompt(tape, v), { signal: stop.signal }).then((a) => { const words = usable(a.text, v.call); if (words) { const next = { ...tape, words }; void tapes.put(tape.id, next).catch(() => {}); if (here) keep(next); } }, () => {}).finally(() => { clearTimeout(t); if (here) wait(false); });
    return () => { here = false; stop.abort(); clearTimeout(t); };
  }, [ask]);
  return { words: tape.words ?? ours, busy };
}

// ------------------------------------------------------------------------------------------------ where advice leads

const LEADS = { stories: 'Write the story down', 'pitch-story': 'Write your story', 'pitch-why': 'Write your reasons' } as const;
function Leads({ link, back, quiet }: { link: NonNullable<Work['link']>; back: string; quiet?: boolean }) {
  const name = link.to === 'skill' ? skill(link.skill).name : '', label = link.to === 'skill' ? `Practice ${uncap(name)}` : LEADS[link.to];
  const open = () => { if (link.to !== 'skill') go('stories', link.to === 'stories' ? undefined : link.to); else if (!startSession({ only: { skill: link.skill }, title: name, back })) go('skill', slug(link.skill)); };
  return <Button size="s" kind={quiet ? 'quiet' : 'plain'} onClick={open}>{label}</Button>;
}
const leadFor = (t: Turn): NonNullable<Work['link']> => (t.item.slot === 'story' ? { to: 'stories' } : t.item.slot === 'open' ? { to: 'pitch-story' } : t.item.slot === 'why' ? { to: 'pitch-why' } : { to: 'skill', skill: t.item.skills[0] });

// ------------------------------------------------------------------------------------------------ the marked-up page

const outOfTen = (score: number): number => Math.round(score * 10);
/** Their side is kept to what changed the conversation: a follow-up, a hint, cutting in, or a remark with something in it. */
const worthReading = (l: Line): boolean => l.as === 'follow' || l.as === 'hint' || l.as === 'cut' || (l.as === 'react' && countWords(l.text) > 5);

function Asked({ t, tape, back, onMark }: { t: Turn; tape: Tape; back: string; onMark?: () => void }) {
  const notes = marginOf(t), first = CAST[tape.plan.who].first, have = covered(t), low = t.score != null && t.score < 0.7, wants = t.lines.filter((l) => l.want);
  return (
    <li class="rep-turn">
      <div class="rep-q"><h3>{t.item.ask}</h3>{t.score != null && <span class={`rep-grade${low ? '' : ' ok'}`}><PenMark kind="circle" seed={t.item.id} color={low ? 'red' : 'green'} /><span aria-hidden="true">{outOfTen(t.score)}/10</span><span class="vh">{outOfTen(t.score)} out of 10</span></span>}</div>
      {t.lines.map((l, i) => (l.by === 'you' ? <Said key={i} l={l} notes={notes.filter((n) => n.line === i)} seed={`${t.item.id}${i}`} /> : worthReading(l) ? <p key={i} class="rep-them"><b>{first}</b> {neat(l.text)}</p> : null))}
      <details open={low}>
        <summary>What a strong answer says</summary>
        <div class="rep-good">
          <Strong item={t.item} />
          {t.score != null && t.item.points.length > 0 && <ul class="points">{t.item.points.map((p) => <li key={p.id}><PenTick ok={have.has(p.id)} seed={p.id} /><span class={have.has(p.id) ? undefined : 'points-miss'}><Rich text={p.text} line /></span></li>)}</ul>}
          {wants.map((l, i) => <p key={i}><b>And to the follow-up:</b> {l.want}</p>)}
          {low && t.item.trap && <p class="soft">The usual mistake: {t.item.trap}</p>}
        </div>
      </details>
      <div class="row rep-next">{onMark && <Button size="s" onClick={onMark}>Mark it yourself</Button>}{(low || onMark) && <Leads link={leadFor(t)} back={back} quiet={!!onMark} />}</div>
    </li>
  );
}

/** What a strong answer says. For a sum it is worked out again from the bank, with the numbers they were asked, because the tape keeps only a short version. */
function Strong({ item }: { item: Item }) {
  const { value, error } = useLoad(async () => {
    const ex = item.seed == null ? null : await fetchTask({ item: item.id, seed: item.seed });
    return { sum: ex && aloud(ex)?.ask === item.ask ? ex.solution : null }; // the bank may have changed since, and then its numbers are not the ones they were asked
  }, [item.id]);
  if (!value && !error) return null;
  const sum = value?.sum, short = item.good.length < 900 ? item.good : item.good.slice(0, item.good.lastIndexOf('. ') + 1);
  if (!sum) return <p>{short}</p>;
  return <><p><b><Rich text={sum.answer} line /></b></p>{sum.say && <Rich text={sum.say} />}{sum.steps.length > 0 && <Solution of={{ ...sum, say: undefined }} open={false} name="Every step" />}</>;
}

interface Stroke { n: number; x: number; y: number; w: number; h: number }
/** One answer in black, with a line drawn under the words each note is about, and the note in the margin beside them. */
function Said({ l, notes, seed }: { l: Line; notes: Written[]; seed: string }) {
  const box = useRef<HTMLDivElement>(null), [ink, draw] = useState<{ strokes: Stroke[]; down: number[] }>({ strokes: [], down: [] });
  const parts = useMemo(() => cutUp(l.text, notes), [l.text, notes.length]);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const look = () => {
      const p = el.querySelector('p')!, at = p.getBoundingClientRect(), strokes = [...p.querySelectorAll<HTMLElement>('[data-n]')].flatMap((s) => [...s.getClientRects()].filter((q) => q.width > 2).map((q): Stroke => ({ n: +s.dataset.n!, x: q.left - at.left, y: q.top - at.top, w: q.width, h: q.height })));
      // In a margin of its own, each note starts level with its words unless the one above is in the way.
      const margin = el.querySelector<HTMLElement>('.rep-margin'), wide = margin ? margin.getBoundingClientRect().left > at.left + 40 : false;
      let foot = 0;
      const down = margin ? [...margin.children].map((c, i) => { const y = strokes.find((s) => s.n === i)?.y ?? 0, top = wide ? Math.max(0, y - 2 - foot) : 0; foot += top + (c as HTMLElement).offsetHeight + 8; return Math.round(top); }) : [];
      draw((was) => { const now = { strokes, down }; return JSON.stringify(was) === JSON.stringify(now) ? was : now; });
    };
    look();
    if (typeof ResizeObserver === 'undefined') return;
    const o = new ResizeObserver(look);
    o.observe(el);
    void document.fonts?.ready.then(look);
    return () => o.disconnect();
  }, [parts]);
  if (!l.text) return <p class="rep-aloud">You said this one out loud{l.ms && l.ms > 5000 ? ` for about ${Math.round(l.ms / 5000) * 5} seconds` : ''}. Nothing was listening, so there are no words to show.</p>;
  return (
    <div class="rep-said" ref={box}>
      <p>
        {parts.map((x, i) => (x.n == null ? x.text : <span key={i} data-n={x.n}>{x.text}</span>))}
        {ink.strokes.map((s, i) => { const kind = notes[s.n]?.kind === 'good' ? 'green' : 'red', round = kind === 'red' && s.w < 90 && ink.strokes.filter((o) => o.n === s.n).length === 1; return <svg key={i} class={`rep-ink pen-${kind}`} aria-hidden="true" width={s.w} height={s.h} style={{ left: `${s.x}px`, top: `${s.y}px` }}><path d={penPath(round ? 'circle' : 'under', s.w, s.h - (round ? 0 : 2), hash(`${seed}${i}`) % 9973)} pathLength={1} /></svg>; })}
      </p>
      {notes.length > 0 && <div class="rep-margin">{notes.map((n, i) => <p key={i} class={`pen-note${n.kind === 'good' ? ' pen-note-green' : ''}`} style={{ marginBlockStart: `${ink.down[i] ?? 0}px` }}>{neat(n.text)}</p>)}</div>}
    </div>
  );
}
/** The answer in pieces: plain words, and the words a note is about. */
function cutUp(text: string, notes: readonly Written[]): { text: string; n?: number }[] {
  const out: { text: string; n?: number }[] = [], marks = notes.map((x, n) => ({ n, from: x.from ?? -1, to: x.to ?? -1 })).filter((x) => x.from >= 0).sort((a, b) => a.from - b.from);
  let at = 0;
  for (const m of marks) { if (m.from < at) continue; if (m.from > at) out.push({ text: text.slice(at, m.from) }); out.push({ text: text.slice(m.from, m.to), n: m.n }); at = m.to; }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

// ------------------------------------------------------------------------------------------------ how it was said, and last time

const How = ({ m }: { m: Measure }) => <div class={`rep-how-${m.state}`}><dt>{neat(m.name)}</dt><dd><strong>{neat(m.value)}</strong><span>{neat(m.line)}</span>{m.todo && m.state !== 'good' && <p class="pen-note">{neat(m.todo)}</p>}</dd></div>;

/** The one to hold this against: the newest earlier one of the same sort that got far enough to be judged. */
function lastTime(t: Tape): Kept | null {
  const xs = pastOnes().filter((k) => k.at < t.at && k.id !== t.id && k.mode === t.mode && k.call !== 'short' && (!t.day || k.day !== t.day));
  return xs.find((k) => k.kind === t.plan.kind && (t.mode !== 'superday' || k.who === t.plan.who)) ?? xs[0] ?? null;
}
const WAY = { up: 'Better', down: 'Worse', same: 'About the same' } as const;
function Beside({ now, before }: { now: Kept; before: Kept }) {
  const rows = against(now, before);
  return (
    <section>
      <h2>Next to last time</h2>
      <p class="soft">{nameOf(before)}, {whenWas(before.at)}: <CallWord call={before.call} />{now.call === before.call ? ', the same as now.' : '.'}</p>
      <div class="table-scroll"><table class="table rep-beside">
        <thead><tr><th scope="col"><span class="vh">What</span></th><th scope="col" class="r">Then</th><th scope="col" class="r">Now</th><th scope="col"><span class="vh">Which way</span></th></tr></thead>
        <tbody>{rows.map((x) => <tr key={x.name}><th scope="row">{x.name}</th><td class="r">{x.before}</td><td class="r"><b>{x.now}</b></td><td class={`rep-way-${x.way}`}>{WAY[x.way]}</td></tr>)}</tbody>
      </table></div>
    </section>
  );
}

// ------------------------------------------------------------------------------------------------ marking yourself

/** One answer at a time, beside a strong one. */
function Marking({ tape, which, onMark, onDone }: { tape: Tape; which: number[]; onMark(turn: number, hit: string[]): void; onDone(): void }) {
  const [at, step] = useState(0), [hit, tick] = useState<string[]>([]), t = tape.turns[which[at]], last = at === which.length - 1, head = useRef<HTMLHeadingElement>(null), said = t.lines.filter((l) => l.by === 'you'), text = said.map((l) => l.text).filter(Boolean);
  useEffect(() => { scrollTo(0, 0); head.current?.focus({ preventScroll: true }); }, [at]);
  const next = () => { onMark(which[at], hit); tick([]); if (last) onDone(); else step(at + 1); };
  return (
    <div class="page rep-alone rep-mark">
      <p class="soft">Answer {at + 1} of {which.length}</p>
      <h1 ref={head} tabIndex={-1}>{t.item.ask}</h1>
      <div class="rep-mark-said"><h2>What you said</h2>{text.length ? text.map((x, i) => <p key={i}>{x}</p>) : <p class="soft">You said it out loud. Only you know how it went.</p>}</div>
      <div class="rep-mark-good"><h2>A strong answer</h2><Strong key={t.item.id} item={t.item} /></div>
      <fieldset class="points-tick">
        <legend class="label">What did you cover? Be strict. Nobody else sees this.</legend>
        {t.item.points.map((p) => <Check key={p.id} checked={hit.includes(p.id)} onChange={(on) => tick(on ? [...hit, p.id] : hit.filter((x) => x !== p.id))}><Rich text={p.text} line />{p.must && <span class="must"> Needed</span>}</Check>)}
      </fieldset>
      <div class="row"><Button kind="main" size="l" onClick={next}>{!last ? 'Next answer' : which.length > 1 ? 'See the decision' : 'Done'}</Button>{hit.length < t.item.points.length && <Button kind="quiet" onClick={() => tick(t.item.points.map((p) => p.id))}>I had all of it</Button>}</div>
    </div>
  );
}
