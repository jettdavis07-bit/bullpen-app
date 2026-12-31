/** Every model there is to build, the one to do next, and the way to the keyboard trainer. */
import { done } from '~/core/app';
import { minutes } from '~/core/fmt';
import type { ModelKind } from '~/core/model';
import { hash } from '~/core/rng';
import { go } from '~/core/router';
import { topic, topicOf } from '~/core/skills';
import { modelList } from '~/generated/catalog';
import { Button } from '~/ui/controls';
import { usePhone, useSource, useTitle } from '~/ui/hooks';
import { inOrder, kept, KINDS, nextModel, PASS, slugOf, standing, type Listed, type Standing } from './state';

const ORDER: readonly ModelKind[] = ['lab', 'fix', 'test'];

export function Models() {
  useTitle('Models');
  useSource(kept); useSource(done);
  const next = nextModel(modelList), phone = usePhone(), built = modelList.filter((m) => standing(m).state === 'done').length;
  return (
    <div class="page models">
      <header class="stack models-head">
        <h1>Models</h1>
        <p class="lead">Build them yourself, in a spreadsheet that works like Excel under the fingers. Whatever you finish can be saved as a real Excel file.</p>
      </header>
      {next && <Next m={next} first={!built} />}
      <section class="section">
        <div class="topic-head"><div><h2>The keyboard</h2><p>Excel without the mouse, in missions of half a minute. Knowing the keys first makes every model quicker.</p></div><Button onClick={() => go('keys')}>Learn the keys</Button></div>
      </section>
      {ORDER.map((kind) => {
        const list = inOrder(modelList.filter((m) => m.kind === kind));
        return list.length > 0 && (
          <section key={kind} class="section">
            <div class="topic-head"><div><h2>{KINDS[kind].name}</h2><p>{KINDS[kind].about}</p></div></div>
            <ul class="skill-rows">{list.map((m) => <Row key={m.id} m={m} />)}</ul>
          </section>
        );
      })}
      {phone && <p class="soft models-phone">On a phone you type with the row of signs above the keyboard, and copying across is in the menu with the three dots. A laptop is quicker, and your work is on both.</p>}
    </div>
  );
}

function Next({ m, first }: { m: Listed; first: boolean }) {
  const s = standing(m);
  return (
    <section class="models-next" aria-label="Next">
      <Mini m={m} s={s} big />
      <div class="stack">
        <p class="models-tag"><mark>{s.state === 'started' ? 'On your desk' : first ? 'Start here' : 'Next'}</mark></p>
        <h2>{m.title}</h2>
        <p>{m.blurb}</p>
        <div class="row"><Button kind="main" size="l" onClick={() => go('model', slugOf(m.id))}>{s.state === 'started' ? 'Carry on' : `Open it, ${minutes(m.minutes)}`}</Button></div>
      </div>
    </section>
  );
}

function Row({ m }: { m: Listed }) {
  const s = standing(m), k = kept.one(m.id);
  const best = s.best ?? 0, shown = (k?.shown?.length ?? 0) > 0, solid = s.state === 'done' && (m.kind === 'test' ? best >= PASS : !shown);
  const says = s.state === 'started' ? (m.kind === 'lab' ? `On step ${(k?.step ?? 0) + 1}` : 'Started') : s.state === 'new' ? minutes(m.minutes) : m.kind === 'test' ? `${Math.round(best * 100)} points` : shown ? 'Done, some cells shown' : 'Done';
  return (
    <li>
      <button type="button" class="skill-row model-row" onClick={() => go('model', slugOf(m.id))}>
        <Mini m={m} s={s} />
        <span><strong>{m.title}</strong><small>{m.blurb}</small></span>
        <span class="model-topic">{topic(topicOf(m.skills[0])).name}</span>
        <span class={`stand${solid ? ' stand-solid' : ''}`}>{says}</span>
      </button>
    </li>
  );
}

/** The sheet in small. Yellow cells are still to be filled in, and they go blue as the work goes on. A picture: the words beside it say the same. */
function Mini({ m, s, big = false }: { m: Listed; s: Standing; big?: boolean }) {
  const rows = 6, cols = 4, h = hash(m.id), w = big ? 22 : 11, t = big ? 13 : 7, blanks: number[] = [];
  for (let i = 0; i < rows * cols; i++) if (i % cols && (h >> (i % 29)) & 1) blanks.push(i);
  const filled = Math.round(blanks.length * s.part);
  return (
    <svg class="model-mini" width={cols * w + 1} height={rows * t + 1} viewBox={`0 0 ${cols * w + 1} ${rows * t + 1}`} aria-hidden="true">
      {Array.from({ length: rows * cols }, (_, i) => {
        const at = blanks.indexOf(i), x = (i % cols) * w + 0.5, y = Math.floor(i / cols) * t + 0.5;
        return <rect key={i} x={x} y={y} width={w} height={t} class={at < 0 ? undefined : at < filled ? 'full' : 'want'} />;
      })}
      {Array.from({ length: rows }, (_, r) => <path key={r} d={`M${big ? 4 : 2} ${r * t + t / 2 + 0.5}h${((h >> r) % 3) * (big ? 3 : 1.5) + w * 0.5}`} />)}
    </svg>
  );
}
