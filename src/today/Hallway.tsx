/** One question a day, from someone who stops you in the hall. No session, no score to chase. */
import { useEffect, useState } from 'preact/hooks';
import { catalog, me, mindSource, remember } from '~/core/app';
import { CAST, EVERYONE } from '~/core/cast';
import type { CatalogItem } from '~/core/catalog';
import { chance } from '~/core/mastery';
import { Rng } from '~/core/rng';
import { topicOf } from '~/core/skills';
import { today } from '~/core/time';
import { kit } from '~/core/app';
import { fetchTask } from '~/practice/library';
import { Button } from '~/ui/controls';
import { Face } from '~/ui/Face';
import { useLoad, useSource } from '~/ui/hooks';
import { Rich } from '~/ui/Rich';
import { draftItem } from '~/ui/task/draft';
import { TaskView } from '~/ui/task/TaskView';

const asked = kit.record<{ day: string; item: string }>('hallway', { day: '', item: '' });

const offered = kit.record<{ day: string; item: string }>('hall-offer', { day: '', item: '' });

/** The same question all day, a different one tomorrow, not far above what this person can do. */
function choose(items: readonly CatalogItem[], day: string, p: (c: CatalogItem) => number): CatalogItem | null {
  const rng = new Rng(`hall${day}`), xs = items.filter((c) => c.type === 'question' && p(c) > 0.3);
  return xs.length ? rng.weighted(xs, (c) => c.asks ** 1.5) : null;
}

export function Hallway() {
  const day = today(), done = useSource(asked), mind = useSource(mindSource), also = me.get().also, [open, set] = useState(() => !!draftItem(`hall${day}`)), [answered, mark] = useState(false);
  const [item] = useState(() => {
    const seen = offered.get(), pending = draftItem(`hall${day}`);
    const id = done.day === day ? done.item : pending ?? (seen.day === day ? seen.item : '');
    const kept = id && catalog().find(c => c.item === id);
    if (kept) return kept;
    const pool = catalog().filter(c => !['energy', 'founder'].includes(topicOf(c.skills[0])) || also.includes(topicOf(c.skills[0])));
    const pick = (items: CatalogItem[]) => choose(items, day, c => chance(mind.skills.get(c.skills[0])!, c.level));
    return pick(pool.filter(c => !mind.cards.has(c.item))) ?? pick(pool);
  });
  useEffect(() => { if (item && done.day !== day) offered.set({ day, item: item.item }); }, [day, item]);
  const { value: ex } = useLoad(() => (item ? fetchTask({ item: item.item, seed: 1 }) : Promise.resolve(null)), [item?.item]);
  if (!item || !ex || !mind.attempts.length) return null;
  const who = CAST[EVERYONE[new Rng(`who${day}`).int(0, 3)]], finished = done.day === day && !answered;
  return (
    <section class="hall">
      <Face who={who.id} size={64} />
      <div class="stack">
        <p class="soft">{who.first} stops you in the hall.</p>
        <p class="hall-ask"><Rich text={ex.prompt} line /></p>
        {finished ? <p class="soft">You answered this one today. There will be another tomorrow.</p> : open ? <TaskView task={ex} id={`hall${day}`} draftItem={item.item} quietPrompt onResult={(r) => { mark(true); remember({ ex, verdict: r.verdict, ms: r.ms, hints: r.hints, where: 'skill' }); asked.set({ day, item: item.item }); }} /> : <div class="row"><Button onClick={() => set(true)}>Answer</Button></div>}
      </div>
    </section>
  );
}
