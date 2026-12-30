/** Topic by topic, then skill by skill: how often an interview question would go right, how far off that guess could be, and when it was last tried. */
import { useMemo } from 'preact/hooks';
import type { Me } from '~/core/app';
import { cap } from '~/core/fmt';
import { counted, type Mind } from '~/core/mastery';
import { go } from '~/core/router';
import { slug, topicOf, type SkillId } from '~/core/skills';
import { near } from '~/core/time';
import { startSession } from '~/practice/run';
import { Button } from '~/ui/controls';
import { toast } from '~/ui/dialogs';
import { Icon } from '~/ui/Icon';
import { Part } from './parts';
import { LikelyBar } from './Range';
import { between, count, inTen } from './say';
import { byTopic, dayAt, ENOUGH, type Likely, type SkillStand, type TopicStand } from './stand';

export function Topics({ m, who, has }: { m: Mind; who: Pick<Me, 'also'>; has: ReadonlySet<SkillId> }) {
  const all = useMemo(() => byTopic(m, has), [m, has]), inIt = new Set(counted(who.also).map((c) => topicOf(c.id))), tried = all.filter((t) => t.tries), yes = tried.filter((t) => inIt.has(t.topic.id)), no = tried.filter((t) => !inIt.has(t.topic.id)), fresh = all.filter((t) => !t.tries);
  return (
    <Part title="Where you stand" say={<><p>How often an interview question on each topic would go right today.</p><p class="stand-key soft"><LikelyBar is={{ p: 0.55, low: 0.3, high: 0.8 }} /><span>The mark is the best guess, on a scale from never to always. The band is how far off it could be, and it narrows as you answer more.</span></p></>}>
      {yes.length > 0 && <div class="stands">{yes.map((t) => <OneTopic key={t.topic.id} t={t} />)}</div>}
      {no.length > 0 && <><h3 class="stands-h">Not in the number at the top</h3><div class="stands">{no.map((t) => <OneTopic key={t.topic.id} t={t} />)}</div></>}
      {fresh.length > 0 && <div class="stands-new"><h3 class="stands-h">Not tried yet</h3><p class="soft">{cap(count(ENOUGH))} answers in {fresh.length === 1 ? 'it' : 'any of these'} and it will have a number.</p><div class="row">{fresh.map((t) => <Button key={t.topic.id} size="s" onClick={() => practiceTopic(t)}>{t.topic.name}</Button>)}</div></div>}
    </Part>
  );
}

const practiceTopic = (t: TopicStand): void => { if (!startSession({ only: { topic: t.topic.id }, title: t.topic.name, back: 'progress' })) toast('Nothing here to practice yet.'); };
/** How far off the guess could be, in words, because a band says nothing to someone who cannot see it. */
const range = (x: Likely, last: number): string => `${cap(between(x.low, x.high))}. Last tried ${near(dayAt(last))}.`;
function OneTopic({ t }: { t: TopicStand }) {
  return (
    <details class="stand-topic">
      <summary>
        <strong>{t.topic.name}</strong>
        <span class="stand-n">{t.is ? inTen(t.is.p) : ''}</span>
        <LikelyBar is={t.is} />
        <span class="stand-more soft">{t.is ? range(t.is, t.last!) : `${cap(count(t.need))} more ${t.need === 1 ? 'answer' : 'answers'} here and this will have a number.`}</span>
        <Icon name="down" size={18} />
      </summary>
      <ul class="stand-skills">{t.skills.map((s) => <OneSkill key={s.skill.id} s={s} />)}</ul>
      <div class="row"><Button size="s" onClick={() => practiceTopic(t)}>Practice {t.topic.name.toLowerCase()}</Button></div>
    </details>
  );
}
const OneSkill = ({ s }: { s: SkillStand }) => (
  <li><button type="button" class="stand-skill" onClick={() => go('skill', slug(s.skill.id))}>
    <strong>{s.skill.name}</strong>
    <span class="stand-n">{s.is ? inTen(s.is.p) : ''}</span>
    <LikelyBar is={s.is} />
    <span class="stand-more soft">{s.is ? range(s.is, s.state.last!) : 'Not tried yet.'}</span>
  </button></li>
);
