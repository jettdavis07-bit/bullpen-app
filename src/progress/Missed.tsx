/** What went wrong and has not gone right since. Each one can be asked again exactly as it was, or swapped for another like it. */
import { useMemo } from 'preact/hooks';
import { catalog, me, mindSource } from '~/core/app';
import { cap, many } from '~/core/fmt';
import type { Mind, Where } from '~/core/mastery';
import { go } from '~/core/router';
import { skill, slug } from '~/core/skills';
import { near } from '~/core/time';
import { begin, pick, type Line } from '~/practice/run';
import { Button, LinkButton } from '~/ui/controls';
import { useSource, useTitle } from '~/ui/hooks';
import { Icon } from '~/ui/Icon';
import { another, bySkill, misses, type Miss, type Misses } from './misses';
import { lower } from './parts';
import { count } from './say';
import { dayAt } from './stand';

export const useMisses = (m: Mind): Misses => useMemo(() => misses(m.attempts, catalog(), m.at), [m]);
/** Exactly the one that was missed: same numbers. Someone who prefers not to type gets the multiple-choice version where there is one. */
const same = (x: Miss): Line => pick(x.item.item, { seed: x.seed, quick: me.get().silent && x.item.quick });
const PLACE: Partial<Record<Where, string>> = { interview: ' in a practice interview', deal: ' in a deal', test: ' in a timed test', lesson: ' in a lesson', lab: ' in a lab' };
/** "Missed yesterday in a lesson. You were sure." */
const story = (x: Miss): string => `${x.times === 1 ? `Missed ${near(dayAt(x.at))}` : `Missed ${x.times === 2 ? 'twice' : `${count(x.times)} times`}, most recently ${near(dayAt(x.at))}`}${PLACE[x.where] ?? ''}.${x.sure ? ' You were sure.' : ''}`;
/** Up to ten at once, the ones that matter most first. */
export const goOver = (xs: readonly Miss[], back: string): void => begin({ title: 'The ones you missed', lines: xs.slice(0, 10).map(same), back });

export function MissRow({ x, m, back, named }: { x: Miss; m: Mind; back: string; /** Say which skill it is on. */ named?: boolean }) {
  const other = () => begin({ title: 'Another like it', lines: [pick(another(x, catalog(), m.attempts), { quick: me.get().silent && x.item.quick })], back });
  return (
    <li class="miss">
      <div><strong>{x.item.name}</strong><p class="soft">{named && `${skill(x.item.skills[0]).name}. `}{story(x)}</p></div>
      <div class="row"><Button size="s" aria-label={`The same one again: ${x.item.name}`} onClick={() => begin({ title: 'The same one again', lines: [same(x)], back })}>The same one again</Button><Button size="s" aria-label={`Another like it: ${x.item.name}`} onClick={other}>Another like it</Button></div>
    </li>
  );
}

/** With more than a screenful, only the skills that weigh most start open. */
const FEW = 12, OPEN = 2;
export function Missed() {
  const m = useSource(mindSource), { open, cleared } = useMisses(m), groups = bySkill(open);
  useTitle('What you got wrong');
  return (
    <div class="page missed">
      <LinkButton onClick={() => go('progress')}><Icon name="left" size={16} />Progress</LinkButton>
      <header class="missed-head">
        <h1>What you got wrong</h1>
        {open.length > 0 ? <p class="lead">{cap(many(open.length, 'question'))} you missed and have not got right since. {open.length === 1 ? 'It leaves' : 'Each one leaves'} this page once you answer it right.</p> : <p class="lead">{m.attempts.length ? 'There is nothing here right now. A question you miss shows up on this page, and leaves it once you answer it right.' : 'A question you miss will show up here, and leave once you answer it right.'}</p>}
        {cleared > 0 && <p class="soft">{cleared === 1 ? 'One that you missed has gone right since.' : `${cap(count(cleared))} that you missed have gone right since.`}</p>}
        {open.length > 1 && <div class="row"><Button kind="main" onClick={() => goOver(open, 'missed')}>{open.length > 10 ? 'Go over ten of them' : `Go over all ${count(open.length)}`}</Button></div>}
        {!open.length && <div class="row"><Button kind="main" onClick={() => go('practice')}>Find something to practice</Button></div>}
      </header>
      {groups.map((g, i) => (
        <details key={g.id} class="missed-skill" open={i < OPEN || open.length <= FEW}>
          <summary><h2>{skill(g.id).name}</h2><span class="soft">{g.misses.length}</span><Icon name="down" size={18} /></summary>
          <ul class="misses">{g.misses.map((x) => <MissRow key={x.key} x={x} m={m} back="missed" />)}</ul>
          <p><LinkButton onClick={() => go('skill', slug(g.id))}>Everything on {lower(g.id)}</LinkButton></p>
        </details>
      ))}
    </div>
  );
}
