/** Quick keys: twenty things to do, and you press the keys for each. On a phone they are cards to turn over. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { many } from '~/core/fmt';
import { newSeed, Rng } from '~/core/rng';
import { back, go } from '~/core/router';
import { now } from '~/core/time';
import { command, type CommandId } from '~/sheet/ui/commands';
import { keyOf, onMac } from '~/sheet/ui/keys';
import { Button, IconButton } from '~/ui/controls';
import { useEvent, useSource, useStopwatch, useTitle, useTouch } from '~/ui/hooks';
import { PenTick } from '~/ui/Pen';
import { Board, Caps, Tap } from './Caps';
import { keysIn } from './board';
import { added, asks, comeBack, deal, gradeOf, heard, instead, type Turn } from './quick';
import { answered, cards, finishRound, met } from './state';
import { counter, shortest, tapsIn } from './ways';

export function Quick() {
  const [seed, again] = useState(newSeed);
  useTitle('Quick keys');
  return <Round key={seed} seed={seed} again={() => again(newSeed())} />;
}

/** ask: waiting for the keys. shown: the keys are on the screen and wait to be pressed. right: on to the next one in a moment. */
type Phase = 'ask' | 'shown' | 'right';
interface Now { line: Turn[]; at: number; phase: Phase; taps: string[]; wrong: string[] | null }
const PAUSE = 650;

function Round({ seed, again }: { seed: number; again(): void }) {
  const mac = useMemo(onMac, []), touch = useTouch(), first = useMemo(() => deal(cards.get(), met(), now(), new Rng(seed)), []);
  const [t, set] = useState<Now>(() => ({ line: first.map((id) => ({ id, again: false })), at: 0, phase: 'ask', taps: [], wrong: null })), it = t.line[t.at], over = !it;
  const missed = useRef(new Set<CommandId>()), from = useRef(0), wait = useRef(0), head = useRef<HTMLHeadingElement>(null), [held, hold] = useState<ReadonlyMap<string, string>>(new Map()), watch = useStopwatch(!over);
  useEffect(() => { from.current = performance.now(); head.current?.focus({ preventScroll: true }); }, [t.at]);
  useEffect(() => () => clearTimeout(wait.current), []);
  useEffect(() => { if (over) finishRound(first.length - missed.current.size, first.length, watch.ms()); }, [over]);

  const onward = (x: Now): Now => { clearTimeout(wait.current); return { ...x, at: x.at + 1, phase: 'ask', taps: [], wrong: null }; };
  const later = () => { wait.current = window.setTimeout(() => set((x) => (x.phase === 'right' ? onward(x) : x)), PAUSE); };
  const miss = (x: Now, wrong: string[] | null): Now => { const { id, again: second } = x.line[x.at]; missed.current.add(id); if (!second) answered(id, 1); return { ...x, line: comeBack(x.line, x.at), phase: 'shown', taps: [], wrong }; };
  const hit = (x: Now, now: string[]): Now => {
    const { id, again: second } = x.line[x.at], taps = added(x.taps, now), says = heard(id, taps, mac);
    if (says === 'more') return { ...x, taps };
    if (says === 'wrong') return x.phase === 'shown' ? { ...x, taps: [] } : miss(x, taps);
    // Only the first go at a key says how well it is known.
    if (x.phase === 'ask' && !second) answered(id, gradeOf(id, performance.now() - from.current, mac));
    later();
    return { ...x, taps, phase: 'right' };
  };
  const press = useEvent((now: string[]) => { if (!now.length) return; set((x) => { const y = x.phase === 'right' ? onward(x) : x; return y.line[y.at] ? hit(y, now) : y; }); });
  useEffect(() => {
    if (over || touch) return;
    const c = counter(), quiet = (e: KeyboardEvent) => !!document.querySelector('dialog[open]') || e.key === 'Tab' || e.key === 'F12' || ((e.key === 'Enter' || e.key === ' ') && !e.ctrlKey && !e.metaKey && (e.target as HTMLElement).tagName === 'BUTTON');
    const down = (e: KeyboardEvent) => {
      if (quiet(e)) return;
      e.preventDefault(); e.stopPropagation();
      const names = keysIn(keyOf(e) ?? ''), name = { Control: 'Ctrl', Shift: 'Shift', Alt: 'Alt', Meta: 'Cmd' }[e.key] ?? names[names.length - 1];
      hold((h) => new Map(h).set(e.code || e.key, name));
      if (!e.repeat) press(c.down(e)); else c.down(e);
    };
    const up = (e: KeyboardEvent) => { hold((h) => { const n = new Map(h); n.delete(e.code || e.key); return n; }); if (quiet(e)) return; e.preventDefault(); press(c.up(e)); }, off = () => hold(new Map());
    addEventListener('keydown', down, true); addEventListener('keyup', up, true); addEventListener('blur', off);
    return () => { removeEventListener('keydown', down, true); removeEventListener('keyup', up, true); removeEventListener('blur', off); };
  }, [over, touch]);

  const down = useMemo(() => new Set(held.values()), [held]);
  if (over) return <Result asked={first} missed={missed.current} ms={watch.ms()} mac={mac} again={again} />;
  const c = command(it.id), keys = shortest(it.id, mac), ways = tapsIn(keys), showing = t.phase !== 'ask', next = t.phase === 'shown' ? ways[t.taps.length] : undefined, name = t.wrong && instead(t.wrong, mac);
  const knew = (yes: boolean) => { if (yes) { if (!it.again) answered(it.id, 3); set(onward); } else set((x) => onward(miss(x, null))); };
  return (
    <div class="session quick">
      <header class="session-top">
        <IconButton icon="close" label="Stop here" onClick={() => back('keys')} />
        <ol class="session-steps" aria-hidden="true">{t.line.map((l, i) => <li key={i} class={i < t.at ? (missed.current.has(l.id) ? 'done' : 'ok') : i === t.at ? 'now' : undefined} />)}</ol>
        <span class="session-count">{t.at + 1} of {t.line.length}</span>
      </header>
      <div class="quick-body">
        <p class="dim">{c.group}{it.again && ', once more'}</p>
        <h1 ref={head} tabIndex={-1} class="quick-name">{asks(it.id)}</h1>
        <div class="quick-keys" role="status">
          {t.phase === 'ask' ? (t.taps.length ? <span class="caps caps-l">{t.taps.map((k, i) => <Tap key={i} tap={k} mac={mac} />)}</span> : <p class="soft">{touch ? 'Which keys are they?' : 'Press the keys.'}</p>)
            : t.phase === 'right' ? <><Caps keys={t.taps.length > 1 ? `Alt, ${t.taps.slice(1).join(', ')}` : t.taps[0]} mac={mac} size="l" done={t.taps.length} /><PenTick ok seed={t.at} size={34} /></>
              : <><Caps keys={keys} mac={mac} size="l" done={t.taps.length} />{t.wrong && <p>You pressed <span class="caps caps-s">{t.wrong.map((k, i) => <Tap key={i} tap={k} mac={mac} />)}</span>{name ? `, which is “${name.charAt(0).toLowerCase()}${name.slice(1)}”.` : '.'}</p>}</>}
        </div>
        {touch ? (
          <div class="row quick-do">{showing ? <><Button kind="main" size="l" onClick={() => knew(true)}>I knew it</Button><Button size="l" onClick={() => knew(false)}>I did not</Button></> : <Button kind="main" size="l" onClick={() => set((x) => ({ ...x, phase: 'shown' }))}>Show the keys</Button>}</div>
        ) : (
          <>
            <div class="row quick-do">{t.phase === 'shown' ? <p><strong>Press {ways.length > 1 ? 'them one after another' : 'it'} once, and it comes back in a moment.</strong></p> : t.phase === 'ask' && <Button kind="quiet" onClick={() => { set((x) => miss(x, null)); head.current?.focus({ preventScroll: true }); }}>Show me</Button>}</div>
            <Board mac={mac} down={down} want={new Set(next ? keysIn(next) : [])} />
          </>
        )}
      </div>
    </div>
  );
}

function Result({ asked, missed, ms, mac, again }: { asked: readonly CommandId[]; missed: ReadonlySet<CommandId>; ms: number; mac: boolean; again(): void }) {
  const head = useRef<HTMLHeadingElement>(null), right = asked.length - missed.size, fast = Math.round((ms / asked.length / 1000) * 10) / 10;
  useSource(cards);
  useEffect(() => { head.current?.focus({ preventScroll: true }); scrollTo(0, 0); }, []);
  return (
    <div class="page read stack quick-end">
      <h1 ref={head} tabIndex={-1}>{missed.size ? `You knew ${right} of ${asked.length}.` : `You knew all ${asked.length}.`}</h1>
      <p class="soft">{missed.size ? `${missed.size === 1 ? 'This one comes' : 'These come'} back next time.` : 'They come back when you are about to forget them.'} {fast < 30 && `It took you about ${fast} seconds for each.`}</p>
      {missed.size > 0 && <dl class="key-list">{[...missed].map((id) => <div key={id}><dt><Caps keys={shortest(id, mac)} mac={mac} /></dt><dd>{asks(id)}</dd></div>)}</dl>}
      <div class="row"><Button kind="main" onClick={again}>Another round</Button><Button onClick={() => go('keys')}>Back to the keyboard</Button></div>
      <p class="dim small">{many(asked.length, 'key')} in this round.</p>
    </div>
  );
}
