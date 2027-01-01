/** What there is to say once a model is finished: how it went, what to notice, how to talk about it, and what to do next. */
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef } from 'preact/hooks';
import { toys } from '~/core/app';
import type { Rich as RichText } from '~/core/exercise';
import { minutes } from '~/core/fmt';
import { go } from '~/core/router';
import { modelList } from '~/generated/catalog';
import { Glass, SHELF } from '~/lucite/Glass';
import { Button, LinkButton } from '~/ui/controls';
import { useDark } from '~/ui/Shell';
import { Rich } from '~/ui/Rich';
import { takeFile, type Desk } from './Desk';
import { nextModel, PASS, slugOf } from './state';
import { blueInputs } from './work';

export function Ending({ desk, just, score, title = 'That is the whole model.', first, children }: { desk: Desk; /** It was finished a moment ago, so the reader lands here. */ just: boolean; /** What they managed: the number and what it is out of, or a sentence. */ score: readonly [number, string] | string; title?: string; /** The first thing to notice. */ first?: RichText; children?: ComponentChildren }) {
  const { work: { task, run, book, key }, kept: k } = desk, next = nextModel(modelList, task.id), head = useRef<HTMLHeadingElement>(null), dark = useDark(), toy = task.kind === 'test' && (k.score ?? 0) >= PASS ? toys.one(`sheet:${task.id}`) : undefined, canTry = useMemo(() => blueInputs(key).length > 0, [key]);
  useEffect(() => { if (just) head.current?.focus({ preventScroll: true }); }, [just]);
  if (desk.trying) {
    return (
      <section class="stack model-end">
        <h2 ref={head} tabIndex={-1}>Try other numbers</h2>
        <p class="soft">Change any blue input to see how the formulas move. Nothing here is saved, and your score and time stay the same.</p>
        <div class="row">
          <Button kind="main" onClick={desk.backToSheet}>Back to my sheet</Button>
          <Button icon="save" onClick={() => void takeFile(desk.trying!, task.title)}>Get the Excel file</Button>
        </div>
      </section>
    );
  }
  return (
    <section class="stack model-end">
      <h2 ref={head} tabIndex={-1}>{title}</h2>
      {typeof score === 'string' ? <p>{score}, in {minutes(k.ms / 60_000)}.</p> : <p class="model-score"><strong>{score[0]}</strong> {score[1]}, in {minutes(k.ms / 60_000)}</p>}
      {toy && <div class="model-toy" style={{ background: dark ? SHELF.dark : SHELF.light }}><Glass toy={toy} width={300} height={260} field={dark ? SHELF.dark : SHELF.light} /></div>}
      {first && <Rich text={first} />}
      <Rich text={run.answer} />
      {children}
      <section class="stack model-talk">
        <h3>How to talk about it</h3>
        <Rich text={task.say} />
      </section>
      <div class="row">
        {next && <Button kind="main" onClick={() => go('model', slugOf(next.id), { replace: true })}>{next.kind === 'test' ? 'Take the test' : next.kind === 'fix' ? 'Next: find the mistakes' : 'Next model'}</Button>}
        {canTry && <Button onClick={desk.tryNumbers}>Try other numbers</Button>}
        <Button icon="save" onClick={() => void takeFile(book, task.title)}>Get the Excel file</Button>
      </div>
      {next && <p class="small soft">Next is “{next.title}”, {minutes(next.minutes)}.</p>}
      <p class="small"><LinkButton onClick={() => void desk.again()}>Do this one again with new numbers</LinkButton></p>
    </section>
  );
}
