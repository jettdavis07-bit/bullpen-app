/** The report on one interview, on a page of its own. */
import { past } from './tape';
import { go, router } from '~/core/router';
import { Button, LinkButton } from '~/ui/controls';
import { askFirst } from '~/ui/dialogs';
import { useSource, useTitle } from '~/ui/hooks';
import { Icon } from '~/ui/Icon';
import { nameOf } from './parts';
import { Report } from './Report';
import { sitDown } from './start';
import { forget } from './tape';

export function Debrief() {
  const id = useSource(router).arg ?? '', k = useSource(past).get(id);
  useTitle(k ? nameOf(k) : 'Interview report');
  const drop = async () => { if (await askFirst({ title: 'Delete this report?', text: 'The conversation and the notes on it go away. What it taught us about your answers stays.', yes: 'Delete it', no: 'Keep it', danger: true })) { void forget(id); go('interviews', undefined, { replace: true }); } };
  return (
    <Report
      key={id}
      id={id}
      top={<LinkButton onClick={() => go('interviews')}><Icon name="left" size={16} /> Interviews</LinkButton>}
      after={k && (
        <div class="row rep-end">
          {k.mode === 'talk' && <Button kind="main" onClick={() => void sitDown({ who: k.who, kind: k.kind, minutes: k.minutes })}>Same again, new questions</Button>}
          <Button onClick={() => go('interviews')}>Done</Button>
          <Button kind="quiet" onClick={() => void drop()}>Delete this report</Button>
        </div>
      )}
    />
  );
}
