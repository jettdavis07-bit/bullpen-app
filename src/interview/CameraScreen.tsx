/** Answers to a camera: a question, a countdown to think, a countdown to answer, and nobody on the other side. The camera is optional, and what it records never leaves this page. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ai, askClaude } from '~/core/ai';
import { small, store } from '~/core/app';
import { CAST } from '~/core/cast';
import { clock, many } from '~/core/fmt';
import { newSeed } from '~/core/rng';
import { go } from '~/core/router';
import { Button, Choices, IconButton, LinkButton, Waiting } from '~/ui/controls';
import { askFirst } from '~/ui/dialogs';
import { useEvent, useSource, useTick, useTitle, useTouch } from '~/ui/hooks';
import { Icon } from '~/ui/Icon';
import { AnswerBox, useAnswer } from './answer';
import { begun, cameraRun, clipsOf, dropClips, goOn, keepClip, left, markTurn, mayRedo, pickSet, putAnswer, readRun, recordAs, redo, RULES, THINK, toAnswer, toThink, TROUBLE, troubleOf, worthSaying, type CameraRun, type Rules } from './camera';
import { fair } from './fair';
import { openingOf } from './flow';
import { nothingThere } from './marks';
import { saved } from './parts';
import { prompt, readReply, type Reading } from './reply';
import { Report } from './Report';
import type { Answer } from './room';
import { gather } from './script';
import { aboutThem, loadBank } from './start';
import { preparedFor } from './stories';
import { file, newTape, planFor } from './tape';
import type { Tape, Turn } from './types';

const save = (run: CameraRun | null): void => cameraRun.set({ run });

export function Camera() {
  const run = readRun(useSource(cameraRun).run), eye = useEye(), [here, enter] = useState(false), [done, finish] = useState<string | null>(null);
  useTitle('Answers to a camera');
  useEffect(() => () => dropClips(), []);
  if (done) return <Result id={done} onAgain={() => { dropClips(); finish(null); }} />;
  const shut = () => { eye.off(); go('interviews'); };
  return (
    <div class="cam">
      <header class="cam-top">
        <IconButton icon="close" label={run ? 'Stop for now' : 'Back to Interviews'} onClick={shut} />
        {run && run.step !== 'ready' && <ol class="session-steps" aria-label={`Question ${run.at + 1} of ${run.items.length}`}>{run.items.map((_, i) => <li key={i} class={i < run.at || run.step === 'marking' ? 'done' : i === run.at ? 'now' : undefined} />)}</ol>}
        {run && run.step !== 'ready' && <span class="session-count" aria-hidden="true">{run.at + 1} of {run.items.length}</span>}
      </header>
      {!run ? <SetUp eye={eye} onIn={() => enter(true)} /> : run.step === 'marking' ? <MarkAll run={run} onDone={(id) => { eye.off(); finish(id); enter(false); }} /> : !here || run.step === 'ready' ? <Before run={run} eye={eye} onGo={() => { enter(true); if (run.step !== 'after') save(toThink(run)); }} /> : run.step === 'after' ? <After key={`a${run.at}.${run.redone}`} run={run} /> : <Ask key={`q${run.at}.${run.redone}`} run={run} eye={eye} />}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ the camera itself

interface Eye { stream: MediaStream | null; problem: string; asking: boolean; on(): Promise<boolean>; off(): void; /** Starts recording. Gives back a way to stop, which hands over the address of the film. */ record(): (() => Promise<string | null>) | null }
function useEye(): Eye {
  const [stream, set] = useState<MediaStream | null>(null), [problem, tell] = useState(''), [asking, wait] = useState(false), now = useRef<MediaStream | null>(null);
  const off = (): void => { now.current?.getTracks().forEach((t) => t.stop()); now.current = null; set(null); };
  useEffect(() => off, []);
  return {
    stream, problem, asking, off,
    async on() {
      if (now.current) return true;
      const media = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
      if (!media?.getUserMedia || typeof MediaRecorder === 'undefined') { tell(TROUBLE.missing); return false; }
      tell(''); wait(true);
      try {
        // No microphone is no reason to go without a picture.
        const s = await media.getUserMedia({ video: true, audio: true }).catch((e: { name?: string }) => { if (e?.name === 'NotFoundError') return media.getUserMedia({ video: true }); throw e; });
        now.current = s; set(s);
        for (const track of s.getTracks()) track.addEventListener('ended', () => {
          if (now.current !== s) return;
          off();
          tell('Recording stopped. The camera or microphone disconnected. You can finish without the recording.');
        }, { once: true });
        return true;
      } catch (e) { tell(TROUBLE[troubleOf(e)]); return false; } finally { wait(false); }
    },
    record() {
      const s = now.current;
      if (!s) return null;
      const type = recordAs((t) => MediaRecorder.isTypeSupported(t)), parts: Blob[] = [];
      try {
        const r = new MediaRecorder(s, type ? { mimeType: type } : {});
        r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
        r.start(1000);
        return () => new Promise((ok) => { const end = () => ok(parts.length ? URL.createObjectURL(new Blob(parts, { type: r.mimeType || 'video/webm' })) : null); if (r.state === 'inactive') end(); else { r.onstop = end; r.stop(); } });
      } catch { return null; }
    },
  };
}

/** What the camera sees, the way a mirror shows it. */
function Mirror({ stream, live }: { stream: MediaStream; live?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { const v = ref.current; if (!v) return; v.srcObject = stream; void v.play().catch(() => {}); }, [stream]);
  return <div class="cam-mirror"><video ref={ref} muted playsInline aria-label="What the camera sees" />{live && <span class="cam-rec">Recording</span>}</div>;
}

// ------------------------------------------------------------------------------------------------ choosing, and getting ready

const lastRules = (): Rules => { const s = small.get(), c = s['camera.count'], a = s['camera.answer'], g = s['camera.again']; return { count: c === 4 || c === 5 ? c : RULES.count, answer: a === 120 ? 120 : RULES.answer, again: g === 0 ? 0 : RULES.again }; };

function SetUp({ eye, onIn }: { eye: Eye; onIn(): void }) {
  const [rules, set] = useState(lastRules), [busy, work] = useState(false), pick = (p: Partial<Rules>) => set({ ...rules, ...p });
  const start = async (camera: boolean) => {
    if (busy) return;
    work(true);
    small.set({ 'camera.count': rules.count, 'camera.answer': rules.answer, 'camera.again': rules.again });
    // No sums in one of these, and leaving them out saves building every one in the bank.
    const plan = planFor({ who: 'dana', kind: 'first', minutes: Math.ceil((rules.count * (THINK + rules.answer)) / 60), seed: newSeed() }), items = pickSet(gather(plan, { ...fair(await loadBank(plan)), drills: [] }), rules.count, plan.seed, plan.recent), run = { ...begun(newTape(plan, 'camera', ai.get() !== 'off'), items, rules), camera };
    if (!camera) { onIn(); save(toThink(run)); return; }
    // Their place is written down before the question about the camera: allowing it for the first time loads the page again.
    save(run);
    await store.flush();
    if (!(await eye.on())) save({ ...run, camera: false });
  };
  return (
    <div class="cam-in cam-set">
      <div class="cam-words">
        <h1>Answers to a camera</h1>
        <p>Many banks send a link before anyone calls you. A question appears, you get {THINK} seconds to think, and then you talk to a camera with nobody on the other side. It feels odd the first time, so make this the first time.</p>
      </div>
      <div class="cam-rules">
        <Choices label="Questions" options={([3, 4, 5] as const).map((v) => ({ value: v, label: String(v) }))} value={rules.count} onChange={(v) => pick({ count: v as Rules['count'] })} />
        <Choices label="Time for each answer" options={([90, 120] as const).map((v) => ({ value: v, label: v === 90 ? '90 seconds' : '2 minutes' }))} value={rules.answer} onChange={(v) => pick({ answer: v as Rules['answer'] })} />
        <Choices label="Doing one again" options={[{ value: 1, label: 'Once each' }, { value: 0, label: 'Never' }]} value={rules.again} onChange={(v) => pick({ again: v as Rules['again'] })} />
      </div>
      <div class="cam-words">
        <div class="row"><Button kind="main" size="l" icon="camera" busy={busy} onClick={() => void start(true)}>Start with the camera</Button><Button size="l" disabled={busy} onClick={() => void start(false)}>Start without it</Button></div>
        <p class="soft">The recording stays in this page’s memory so you can watch it afterwards. It is not saved or sent anywhere, and it is gone when you leave.</p>
      </div>
    </div>
  );
}

/** Before the first question, and after coming back to a set that was left in the middle. */
function Before({ run, eye, onGo }: { run: CameraRun; eye: Eye; onGo(): void }) {
  const fresh = run.step === 'ready', put = run.step === 'after', head = useRef<HTMLHeadingElement>(null), waits = run.camera && !eye.stream;
  useEffect(() => head.current?.focus({ preventScroll: true }), []);
  const light = async () => { if (!(await eye.on())) save({ ...run, camera: false }); };
  const drop = async () => { if (await askFirst({ title: 'Leave this set?', text: run.tape.turns.length ? 'The answers so far are thrown away.' : undefined, yes: 'Leave it', no: 'Keep it', danger: true })) { eye.off(); dropClips(); save(null); } };
  return (
    <div class="cam-in">
      <div class="cam-words">
        <h1 ref={head} tabIndex={-1}>{eye.asking ? 'Your browser is asking about the camera.' : waits ? 'Your place was kept.' : fresh ? 'Ready when you are.' : put ? `Question ${run.at + 1} of ${run.items.length} is answered.` : `You were on question ${run.at + 1} of ${run.items.length}.`}</h1>
        {eye.problem && <p class="cam-note">{eye.problem}</p>}
        <p>{eye.asking ? 'Allow it to see yourself while you answer. The page may load again once, and you come back to this spot.' : waits ? 'Turn the camera on to go on with it, or go on without it.' : fresh ? `${many(run.items.length, 'question')}. For each one you get ${THINK} seconds to think and ${run.rules.answer} to answer. Look at the lens and not at yourself.` : put ? 'The words were kept. A recording from before the page loaded again is gone.' : 'It starts again with the time to think.'}</p>
        {!eye.asking && <div class="row">{waits ? <><Button kind="main" size="l" icon="camera" onClick={() => void light()}>Turn the camera on</Button><Button size="l" onClick={() => save({ ...run, camera: false })}>Go on without it</Button></> : <Button kind="main" size="l" onClick={onGo}>{fresh ? 'Show the first question' : 'Carry on'}</Button>}</div>}
        <p><LinkButton onClick={() => void drop()}>Leave this set</LinkButton></p>
      </div>
      {eye.stream && <Mirror stream={eye.stream} />}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ one question

function Ask({ run, eye }: { run: CameraRun; eye: Eye }) {
  const item = run.items[run.at], thinking = run.step === 'think', of = thinking ? THINK : run.rules.answer, from = useRef(performance.now()), film = useRef<(() => Promise<string | null>) | null>(null), sent = useRef(false), a = useAnswer(), touch = useTouch(), box = useRef<HTMLTextAreaElement>(null), head = useRef<HTMLHeadingElement>(null);
  const [secs, tick] = useState(of);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, []);
  const start = useEvent(() => { if (run.step !== 'think') return; from.current = performance.now(); tick(run.rules.answer); film.current = eye.record(); if (a.can) a.listen(); save(toAnswer(run)); });
  useEffect(() => { if (!thinking && !a.can && !touch) box.current?.focus({ preventScroll: true }); }, [thinking]);
  const done = useEvent(async () => {
    if (sent.current) return;
    sent.current = true;
    const ms = performance.now() - from.current, deaf = !a.can || !!a.problem, words = await a.take();
    // With nothing listening, an answer said out loud has a length and no words. The person marks it from the recording or from memory.
    const said: Answer = words.text || !deaf ? words : { text: '', ms: ms > 4000 ? Math.round(ms) : 0 }, url = await film.current?.();
    film.current = null;
    if (url) keepClip(run.tape.id, run.at, url);
    save(putAnswer(run, said, ms / 1000));
  });
  useEffect(() => () => { void film.current?.().then((u) => u && URL.revokeObjectURL(u)); }, []);
  useTick(200, true, () => { const n = left(from.current, of, performance.now()); tick(n); if (n === 0) { if (thinking) start(); else void done(); } });
  return (
    <div class={`cam-in cam-ask${eye.stream ? '' : ' alone'}`}>
      <div class="cam-words">
        {eye.problem && <p class="cam-note" role="alert">{eye.problem}</p>}
        <div class={`cam-count${!thinking && secs <= 10 ? ' soon' : ''}`}>
          <strong aria-hidden="true">{clock(secs)}</strong><span>{thinking ? 'to think' : 'to answer'}</span>
          <div class="cam-bar" aria-hidden="true"><i style={{ inlineSize: `${(secs / of) * 100}%` }} /></div>
        </div>
        <h1 ref={head} tabIndex={-1}>{item.ask}</h1>
        {thinking ? (
          <><div class="row"><Button kind="main" size="l" onClick={start}>Start my answer</Button></div><p class="soft">Decide on your first sentence and your last one. When the time runs out, the answer starts by itself.</p></>
        ) : (
          <>
            <AnswerBox a={a} label="Your answer" box={box} rows={4} onSend={() => void done()} />
            <div class="row"><Button kind="main" size="l" onClick={() => void done()}>Done</Button>{a.can && !a.live && <Button size="l" icon="mic" onClick={() => a.listen()}>Turn the microphone on</Button>}</div>
            {!a.can && <p class="soft">Nothing is listening here. Say it out loud{eye.stream ? ' to the camera' : ''} and mark it yourself afterwards, or type it.</p>}
          </>
        )}
        <p class="vh" role="status">{worthSaying(secs, of)}</p>
      </div>
      {eye.stream && <Mirror stream={eye.stream} live={!thinking} />}
    </div>
  );
}

function After({ run }: { run: CameraRun }) {
  const clip = clipsOf(run.tape.id).get(run.at), last = run.at === run.items.length - 1, again = mayRedo(run), head = useRef<HTMLHeadingElement>(null), t = run.tape.turns[run.at];
  useEffect(() => head.current?.focus({ preventScroll: true }), []);
  return (
    <div class="cam-in">
      <div class="cam-words">
        <h1 ref={head} tabIndex={-1}>{last ? 'That was the last one.' : `Question ${run.at + 1} is done.`}</h1>
        <p>{t?.item.ask}</p>
        {again && <p class="soft">You may do this one again once. Only the last try counts.</p>}
        <div class="row"><Button kind="main" size="l" onClick={() => save(goOn(run))}>{last ? 'See how it went' : 'Next question'}</Button>{again && <Button size="l" icon="undo" onClick={() => save(redo(run))}>Do it again</Button>}</div>
      </div>
      {again && clip && <Film url={clip} name="Your answer" />}
    </div>
  );
}

function Film({ url, name }: { url: string; name: string }) {
  const [broken, fail] = useState(false);
  return broken ? <p class="soft">This browser will not play the recording back.</p> : <video class="cam-film" controls playsInline preload="metadata" src={url} aria-label={name} onError={() => fail(true)} />;
}

// ------------------------------------------------------------------------------------------------ the end

/** Marks what can be marked, files it, and moves on to the report. An answer Claude did not get to is left for the person. */
async function markSet(tape: Tape, items: CameraRun['items']): Promise<Tape> {
  const read = async (t: Turn): Promise<Reading | null> => {
    const said = t.lines.find((l) => l.by === 'you')?.text ?? '';
    if (ai.get() === 'off' || nothingThere(said)) return null;
    const stop = new AbortController(), late = setTimeout(() => stop.abort(), 40_000);
    try { return readReply((await askClaude(prompt({ who: tape.plan.who, item: t.item, before: t.lines.slice(0, 1), said, more: false, about: aboutThem(), opening: openingOf(tape.turns), prepared: preparedFor(t.item) }), { signal: stop.signal })).text, t.item, { more: false }); } catch { return null; } finally { clearTimeout(late); }
  };
  const readings = await Promise.all(tape.turns.map(read)), done: Tape = { ...tape, turns: tape.turns.map((t, i) => markTurn(t, readings[i])), ended: tape.turns.length === items.length ? 'finished' : 'cut' };
  await saved(file(done));
  return done;
}
function MarkAll({ run, onDone }: { run: CameraRun; onDone(id: string): void }) {
  const once = useRef(false);
  useEffect(() => { if (once.current) return; once.current = true; void markSet(run.tape, run.items).then((t) => { onDone(t.id); save(null); }); }, []);
  return <div class="cam-in"><div class="cam-words"><h1>{CAST[run.tape.plan.who].first} is watching them now.</h1><Waiting>{`Going through ${many(run.items.length, 'answer')}`}</Waiting></div></div>;
}

function Result({ id, onAgain }: { id: string; onAgain(): void }) {
  const clips = useMemo(() => [...clipsOf(id)].sort((a, b) => a[0] - b[0]), [id]);
  useEffect(() => scrollTo(0, 0), []);
  return (
    <>
      <div class="cam-top cam-end"><LinkButton onClick={() => go('interviews')}><Icon name="left" size={16} />Interviews</LinkButton></div>
      {clips.length > 0 && (
        <section class="page cam-watch">
          <h2>Watch yourself once</h2>
          <p class="soft">Most people find this uncomfortable, and it is the fastest way to notice where you look and how you begin. The recordings are only in this page. They are gone when you leave it.</p>
          <ol>{clips.map(([i, url]) => <li key={i}><Film url={url} name={`Answer ${i + 1}`} /><span>Answer {i + 1}</span></li>)}</ol>
        </section>
      )}
      <Report id={id} after={<div class="row section"><Button kind="main" onClick={onAgain}>Another set</Button><Button onClick={() => go('interviews')}>Done</Button></div>} />
    </>
  );
}
