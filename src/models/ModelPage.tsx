/** One model, opened from its address and carried on where it was left. */
import { useEffect, useState } from 'preact/hooks';
import { go, router } from '~/core/router';
import { modelFor } from '~/practice/library';
import { Button, Empty, Waiting } from '~/ui/controls';
import { toast } from '~/ui/dialogs';
import { sayElsewhere } from '~/ui/elsewhere';
import { useLoad, useSource } from '~/ui/hooks';
import { useDesk } from './Desk';
import { Fix } from './Fix';
import { Lab } from './Lab';
import { listed, openWork, type Work } from './state';
import { Test } from './Test';

export function ModelPage() {
  const { arg } = useSource(router), found = arg ? listed(arg) : undefined, [turn, renew] = useState(0);
  const { value, error, again } = useLoad(async () => { const task = found ? await modelFor(found.id) : null; return task ? openWork(task) : null; }, [found?.id, turn]);
  if (error) return <div class="page read stack"><h1>This model did not load</h1><p>Check your connection and try again. What you built is kept.</p><div class="row"><Button kind="main" onClick={again}>Try again</Button><Button onClick={() => go('models')}>All models</Button></div></div>;
  if (value === undefined) return <div class="page"><Waiting>Opening the sheet</Waiting></div>;
  if (!value || !found) return <div class="page read"><Empty page title="There is no model here." action={<Button onClick={() => go('models')}>All models</Button>} /></div>;
  return <Table key={found.id} first={value} newer={() => { sayElsewhere(); renew(turn + 1); }} />;
}

/** Holds the sheet that is on the table, and swaps it for a new one when they start again. */
function Table({ first, newer }: { first: Work; newer(): void }) {
  const [work, open] = useState(first);
  useEffect(() => { if (first.renewed) toast('This model has been improved since you started it, so it begins again with new numbers.'); else if (first.behind) toast('What you did last on another device has not arrived here. This is the sheet from before that.', undefined, 10_000); }, []);
  return <One key={work.kept.seed} work={work} open={open} newer={newer} />;
}
function One({ work, open, newer }: { work: Work; open(w: Work): void; newer(): void }) {
  const desk = useDesk(work, open, newer), { kind } = work.task;
  return kind === 'lab' ? <Lab desk={desk} /> : kind === 'fix' ? <Fix desk={desk} /> : <Test desk={desk} />;
}
