/** One model, opened from its address and carried on where it was left. */
import { useEffect, useState } from 'preact/hooks';
import { go, router } from '~/core/router';
import { modelFor } from '~/practice/library';
import { Button, Empty, Waiting } from '~/ui/controls';
import { toast } from '~/ui/dialogs';
import { useLoad, useSource } from '~/ui/hooks';
import { useDesk } from './Desk';
import { Fix } from './Fix';
import { Lab } from './Lab';
import { listed, openWork, type Work } from './state';
import { Test } from './Test';

export function ModelPage() {
  const { arg } = useSource(router), found = arg ? listed(arg) : undefined;
  const { value, error, again } = useLoad(async () => { const task = found ? await modelFor(found.id) : null; return task ? openWork(task) : null; }, [found?.id]);
  if (error) return <div class="page read stack"><h1>This model did not load</h1><p>Check your connection and try again. What you built is kept.</p><div class="row"><Button kind="main" onClick={again}>Try again</Button><Button onClick={() => go('models')}>All models</Button></div></div>;
  if (value === undefined) return <div class="page"><Waiting>Opening the sheet</Waiting></div>;
  if (!value || !found) return <div class="page read"><Empty page title="There is no model here." action={<Button onClick={() => go('models')}>All models</Button>} /></div>;
  return <Table key={found.id} first={value} />;
}

/** Holds the sheet that is on the table, and swaps it for a new one when they start again. */
function Table({ first }: { first: Work }) {
  const [{ work, version }, show] = useState({ work: first, version: 0 });
  const open = (work: Work) => show(s => ({ work, version: s.version + 1 }));
  useEffect(() => { if (first.renewed) toast('This model has been improved since you started it, so it begins again with new numbers.'); }, []);
  return <One key={version} work={work} open={open} />;
}
function One({ work, open }: { work: Work; open(w: Work): void }) {
  const desk = useDesk(work, open), { kind } = work.task;
  return kind === 'lab' ? <Lab desk={desk} /> : kind === 'fix' ? <Fix desk={desk} /> : <Test desk={desk} />;
}
