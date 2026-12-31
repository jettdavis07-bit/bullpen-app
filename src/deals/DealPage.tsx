/** One deal, from the first call to the closing dinner: the track across the top, the conversation, and the desk beside it. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { remember } from '~/core/app';
import { go, router } from '~/core/router';
import { Button, IconButton, Menu, Waiting } from '~/ui/controls';
import { askFirst, toast } from '~/ui/dialogs';
import { sayElsewhere, useElsewhere } from '~/ui/elsewhere';
import { useEvent, useKeys, useLoad, useMedia, useSource, useTitle } from '~/ui/hooks';
import type { Result } from '~/ui/task/TaskView';
import { boardOpen, Desk, openBuyers, openFile } from './Desk';
import { GO } from './Decide';
import { Ending } from './Ending';
import { SceneView } from './SceneView';
import { deals } from './shelf';
import { backTo, goOn, isOver, lastTime, move, openDeal, shown, startOver, toTheEnd, wentOn, type Open } from './state';
import { STAGES, type Deal, type Move, type Scene } from './types';
import { buyersIn, short, stageAt, stageName, starts } from './words';

export function DealPage() {
  const { arg } = useSource(router);
  // Adding up a finished deal takes a moment, so the page says what it is doing first.
  const { value, error, again } = useLoad(async () => { await new Promise((ok) => setTimeout(ok, 20)); return arg ? openDeal(arg) : null; }, [arg]);
  if (error) return <div class="page read stack"><h1>This deal did not open</h1><p>What you decided is kept. Try again, and if it still does not open, try another one.</p><div class="row"><Button kind="main" onClick={again}>Try again</Button><Button onClick={() => go('deals')}>All deals</Button></div></div>;
  if (value === undefined) return <div class="page"><Waiting>Opening the folder</Waiting></div>;
  if (!value) return <div class="page read stack"><h1>Deals</h1><p>There is no deal by that name.</p><div class="row"><Button kind="main" onClick={() => go('deals')}>All deals</Button></div></div>;
  return <Room key={value.slug} first={value} />;
}

function Room({ first }: { first: Open }) {
  const [o, show] = useState(first), open = useRef(first), [busy, wait] = useState(false), narrow = useMedia('(max-width: 999px)'), { slug, mandate, deal, kept } = o, over = isOver(o), now = shown(deal, kept.read), old = useMemo(() => lastTime(o), [kept.ended, over, slug]);
  const set = (x: Open) => { open.current = x; show(x); }, newer = () => wentOn(open.current);
  /** Is this still the deal that the press was about? Going on from an older one would write over what was done since. */
  const same = () => open.current === o && !newer();
  useElsewhere(deals.on, newer, () => { const x = openDeal(slug); if (x) { set(x); scrollTo(0, 0); sayElsewhere(); } });
  useTitle(mandate.title);
  useEffect(() => { if (first.cut) toast(first.kept.moves.length ? 'This deal has been improved since you were here. You go on from the last thing that is still the same.' : 'This deal has been improved since you were here, so it begins again.'); }, []);

  /** The last move of a deal takes the engine a second or two, so the button says it is busy before that starts. */
  const slowly = (f: () => Open | null) => {
    if (busy) return;
    wait(true);
    setTimeout(() => {
      if (same()) try { const next = f(); if (next) set(next); else toast('That did not go through. Try something else here.'); } catch (e) { console.error(e); toast('Something went wrong there. What you decided so far is kept.'); }
      wait(false);
    }, 30);
  };
  const act = useEvent((m: Move) => slowly(() => move(o, m)));
  const marked = useEvent((r: Result) => {
    const s = now!.scene, a = s.ask;
    if (a.kind !== 'task') return;
    // The first time through is the one that says something about them.
    if (typeof old(s)?.move.score !== 'number') remember({ ex: { item: `deal:${slug.startsWith('new-') ? 'new' : slug}/${s.id}`, skills: a.skills, level: a.level }, verdict: r.verdict, ms: r.ms, hints: r.hints, where: 'deal' });
    if (!same()) return;
    let next: Open | null = null;
    try { next = move(o, { scene: s.id, score: r.verdict.score }); } catch (e) { console.error(e); }
    if (next) set(next); else toast('That did not go through. Leave the deal and open it again.');
  });
  const back = useEvent((scene: string) => { if (!same()) return; set(backTo(o, scene)); scrollTo(0, 0); });
  const again = useEvent(async () => { if (await askFirst({ title: 'Start this deal over?', text: kept.ended ? 'It begins again with the first call. How it ended last time stays on the folder.' : 'It begins again with the first call, and what you decided so far is dropped.', yes: 'Start over', no: 'Keep going' }) && same()) { set(startOver(o)); scrollTo(0, 0); } });
  useKeys((k, e) => {
    if (k === 'Escape') { go('deals'); return true; }
    if (k !== 'Enter' || (e.target as Element).closest?.('button, a, summary, textarea, select, input:not([type=range]):not([type=radio]):not([type=checkbox])')) return;
    // While people talk, Enter brings the next line. After that it is the button that goes on.
    const b = document.querySelector<HTMLElement>('.deal-live') ?? document.getElementById(GO);
    b?.click();
    return !!b;
  });
  if (over || !now) return <Ending key={kept.ended?.at} o={o} onBack={back} onAgain={() => void again()} />;

  const { scene } = now, last = deal.past[now.n - 1]?.scene, soon = now.past ? shown(deal, now.n + 1)?.scene : null, n = buyersIn(deal.bidders).length;
  const onward = !soon ? 'See how it ended' : soon.stage !== scene.stage ? `On to ${stageName(soon.stage)}` : 'Go on';
  return (
    <div class="deal">
      <header class="deal-top">
        <IconButton icon="close" label="Leave the deal" onClick={() => go('deals')} />
        <p class="deal-name">{mandate.title}</p>
        <p class="deal-now"><span class="deal-now-stage">{STAGES[stageAt(scene.stage)].name}, {stageAt(scene.stage) + 1} of {STAGES.length}</span><span>Day {scene.day}</span></p>
        {!narrow && <p class="deal-trust">{short(deal.client.name)}’s trust <strong>{Math.round(deal.trust)}</strong> of 100</p>}
        {narrow && <div class="deal-tools">{boardOpen(deal) && <Button size="s" kind="quiet" onClick={() => openBuyers(deal)}>Buyers {n}</Button>}<Button size="s" kind="quiet" onClick={() => openFile(deal, scene)}>File</Button></div>}
        <Menu label="More" items={[!!kept.ended && { label: 'Back to how it ended', icon: 'flag', onClick: () => slowly(() => toTheEnd(o)) }, { label: 'Start over', icon: 'undo', onClick: () => void again() }, { label: 'All deals', icon: 'left', onClick: () => go('deals') }]} />
        <Track deal={deal} now={scene} />
      </header>
      <div class="deal-body">
        <SceneView key={`${kept.moves.length - (now.past ? 1 : 0)}-${scene.id}`} slug={slug} now={now} since={last?.day} opens={last?.stage !== scene.stage} client={deal.client.name} before={old(scene)} narrow={narrow} busy={busy} onward={onward} onMove={act} onTask={marked} onGo={() => slowly(() => goOn(o))} />
        {!narrow && <Desk deal={deal} scene={scene} />}
      </div>
    </div>
  );
}

/** The eight stages and the day each one began. */
function Track({ deal, now }: { deal: Deal; now: Scene }) {
  const at = stageAt(now.stage), days = starts(deal, now);
  return (
    <ol class="deal-track" aria-label="The stages of a sale">
      {STAGES.map((s, i) => <li key={s.id} class={i < at ? 'done' : i === at ? 'now' : undefined} aria-current={i === at ? 'step' : undefined}><span>{s.name}</span><small>{i <= at && days.has(s.id) ? `Day ${days.get(s.id)}` : ''}</small></li>)}
    </ol>
  );
}
