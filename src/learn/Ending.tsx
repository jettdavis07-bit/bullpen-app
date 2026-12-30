/** The end of a lesson: the one thing to keep, on its own, and where to go from here. */
import { useMemo } from 'preact/hooks';
import { isDone, me } from '~/core/app';
import type { Lesson } from '~/core/lesson';
import { minutes } from '~/core/fmt';
import { go } from '~/core/router';
import { skill, slug } from '~/core/skills';
import { lessonList } from '~/generated/catalog';
import { modelsOn, slugOf } from '~/models/shelf';
import { startSession } from '~/practice/run';
import { Button, LinkButton } from '~/ui/controls';
import { toast } from '~/ui/dialogs';
import { Rich } from '~/ui/Rich';
import { nextLesson } from './order';

export function Ending({ lesson, n }: { lesson: Lesson; n: number }) {
  const { id, steps } = lesson, step = steps[n], next = useMemo(() => nextLesson(lessonList, (x) => isDone('lesson', x), { from: id, also: me.get().also }), [id]);
  const build = modelsOn(id).find((m) => m.kind === 'lab');
  const practice = () => { if (!startSession({ only: { skill: id }, title: skill(id).name, back: 'lesson' })) toast('There is nothing to practice on this yet.'); };
  return (
    <section class="end-field on-field lesson-end" id={`step-${n}`} tabIndex={-1} aria-label={`Step ${n + 1} of ${steps.length}. The one to keep`}>
      <div class="end-inner">
        <h2>Keep this</h2>
        <div class="lesson-keep">{step.type === 'keep' && <Rich text={step.text} />}</div>
        <div class="row">
          <Button kind="main" size="l" onClick={practice}>Practice this</Button>
          <Button size="l" onClick={() => go('lesson')}>All lessons</Button>
        </div>
        {next && <p class="lesson-next">Next lesson, {minutes(next.minutes)}: <LinkButton onClick={() => go('lesson', slug(next.id))}>{next.title}</LinkButton></p>}
        {build && <p class="lesson-next">Build it in a spreadsheet, {minutes(build.minutes)}: <LinkButton onClick={() => go('model', slugOf(build.id))}>{build.title}</LinkButton></p>}
      </div>
    </section>
  );
}
