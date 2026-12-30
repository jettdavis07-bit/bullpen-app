/** Every lesson there is, by topic, in the order to take them. */
import { done, isDone, me } from '~/core/app';
import { minutes } from '~/core/fmt';
import { go } from '~/core/router';
import { slug } from '~/core/skills';
import { lessonList } from '~/generated/catalog';
import { Empty, LinkButton } from '~/ui/controls';
import { useSource, useTitle } from '~/ui/hooks';
import { Icon } from '~/ui/Icon';
import { PenTick } from '~/ui/Pen';
import { bookmarks } from './bookmarks';
import { byTopic, nextLesson } from './order';

export function LessonList() {
  const begun = useSource(bookmarks), { also } = useSource(me);
  useSource(done);
  useTitle('Lessons');
  const latest = [...begun].filter(([id]) => lessonList.some((l) => l.id === id)).sort((a, b) => b[1].at - a[1].at)[0], here = latest && lessonList.find((l) => l.id === latest[0]);
  const next = here ?? nextLesson(lessonList, (id) => isDone('lesson', id), { also });
  return (
    <div class="page">
      <header class="page-head"><h1>Lessons</h1></header>
      {next && <p class="lead">{here ? 'You are partway through' : 'Next one'}: <LinkButton onClick={() => go('lesson', slug(next.id))}>{next.title}</LinkButton></p>}
      <div class="topics">
        {byTopic(lessonList).map(({ topic, lessons }) => (
          <section key={topic.id} aria-labelledby={`t-${topic.id}`}>
            <div class="topic-head"><div><h2 id={`t-${topic.id}`}>{topic.name}</h2><p>{topic.blurb}</p></div></div>
            <ol class="skill-rows">
              {lessons.map((l) => (
                <li key={l.id}>
                  <button type="button" class="skill-row lesson-row" onClick={() => go('lesson', slug(l.id))}>
                    <span><strong>{l.title}</strong><small>{l.blurb}</small></span>
                    <span class="lesson-time">{begun.has(l.id) ? 'Started' : minutes(l.minutes)}</span>
                    {isDone('lesson', l.id) ? <span class="lesson-done"><PenTick ok seed={l.id} size={20} /></span> : <Icon name="right" />}
                  </button>
                </li>
              ))}
            </ol>
          </section>
        ))}
        {!lessonList.length && <Empty title="No lessons yet." />}
      </div>
    </div>
  );
}
