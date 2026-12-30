/** Every deal there is, as folders on a desk. One lies open: the one to go on with. */
import { done } from '~/core/app';
import { FIRM } from '~/core/cast';
import { say } from '~/core/fmt';
import { newSeed } from '~/core/rng';
import { go } from '~/core/router';
import { Button } from '~/ui/controls';
import { useSource, useTitle } from '~/ui/hooks';
import { Rich } from '~/ui/Rich';
import { engine } from './open';
import { deals, standing, type Standing } from './shelf';
import { madeUp, newSlug, nextDeal } from './state';
import { STAGES, type Mandate } from './types';
import { stageAt } from './words';

const HARD: Record<Mandate['level'], string> = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };

export function Deals() {
  useTitle('Deals');
  useSource(deals); useSource(done);
  const all = engine.mandates, next = nextDeal(), mine = madeUp(), rest = all.filter((m) => m.id !== next?.slug);
  return (
    <div class="page deal-list">
      <header class="stack">
        <h1>Deals</h1>
        <p class="lead">An owner wants to sell their company, and you run the sale: from the first call to the day the money arrives. Stop wherever you like and carry on later.</p>
      </header>
      {!all.length ? <div class="stack"><p>The deals are still being written.</p><div class="row"><Button onClick={() => go('models')}>Build a model instead</Button></div></div> : (
        <>
          {next && <Folder open slug={next.slug} m={next.mandate} />}
          <ul class="deal-folders">
            {rest.map((m) => <li key={m.id}><Folder slug={m.id} m={m} /></li>)}
            {mine.filter((x) => x.slug !== next?.slug).map((x) => <li key={x.slug}><Folder slug={x.slug} m={x.mandate} made /></li>)}
            <li><New /></li>
          </ul>
        </>
      )}
    </div>
  );
}

/** One folder: the tab says how hard and how long, the cover what it is about, and the bottom how it stands. */
function Folder({ slug, m, open = false, made = false }: { slug: string; m: Mandate; open?: boolean; made?: boolean }) {
  const s = standing(slug), { state } = s, press = () => go('deal', slug);
  return (
    <article class={`deal-folder${open ? ' is-open' : ''} is-${state}`}>
      <p class="deal-folder-tab"><span>{HARD[m.level]}</span><span>{m.minutes} minutes</span>{made && <span>Made up</span>}</p>
      <div class={`deal-folder-cover${open ? ' on-field' : ''}`}>
        {open && <Pages />}
        {open && <p class="deal-folder-tag"><mark>{state === 'started' ? 'On your desk' : state === 'done' ? 'Play it again' : 'Next'}</mark></p>}
        <h2>{open ? m.title : <button type="button" onClick={press}>{m.title}</button>}</h2>
        <Rich text={m.hook} />
        <Stand s={s} />
        {open && <div class="row"><Button kind="main" size="l" onClick={press}>{state === 'started' ? `Carry on from day ${s.kept!.day}` : 'Pick up the phone'}</Button></div>}
      </div>
    </article>
  );
}
function Stand({ s: { state, kept, stages } }: { s: Standing }) {
  const e = kept?.ended;
  return (
    <div class="deal-folder-stand">
      {e && <p class="deal-stamp"><strong>{e.sold ? `Sold for ${say(e.price, 'usdm')}` : 'Not sold'}</strong>{e.sold && <span>{say(e.toOwner, 'usdm')} to the owner</span>}</p>}
      {state === 'started' && <p class="deal-folder-now"><span class="deal-bits" aria-hidden="true">{STAGES.map((x, i) => <i key={x.id} class={i < stages ? 'done' : i === stages ? 'now' : undefined} />)}</span><span>{STAGES[stageAt(kept!.stage)].name}, day {kept!.day}</span></p>}
    </div>
  );
}

/** Two sheets lying in the open folder: a page of values, and a letter on top. */
function Pages() {
  return (
    <div class="deal-folder-pages" aria-hidden="true">
      <svg viewBox="0 0 268 316" aria-hidden="true">
        <g transform="rotate(5 134 158)"><path d="M36 14h206v284H36z" fill="#dfe3f6" /><path d="M58 40h80M58 52h50" stroke="#8d94b3" stroke-width="4" /><path d="M150 84h64M126 110h70M170 136h50" stroke="#1f33ff" stroke-width="12" /></g>
        <g transform="rotate(-3 134 158)">
          <path d="M20 16h216v290H20z" fill="#fff" />
          <text x="40" y="54" font-family="var(--engrave)" font-size="21" fill="#0c0d12">{FIRM}</text>
          <path d="M40 67h176M40 70.500h176" stroke="#0c0d12" />
          <path d="M40 92h58M40 114h176M40 127h168M40 140h176M40 153h104" stroke="#c3c7d3" stroke-width="5" />
          <path d="M40 184h176M40 206h176M40 228h176" stroke="#e2e4eb" />
          <path d="M40 195h72M40 217h92" stroke="#c3c7d3" stroke-width="5" /><path d="M184 195h32M176 217h40" stroke="#0c0d12" stroke-width="5" />
          <path d="M42 274c8-22 16-26 15-10-1 10-8 12-6 3 3-12 14-16 16-6 1 7 6 5 9-1 4-8 9-6 8 1 0 5 5 4 8 0 5-7 12-9 13-1 1 6 9 4 16-2" fill="none" stroke="#1f33ff" stroke-width="2.200" stroke-linecap="round" />
        </g>
      </svg>
    </div>
  );
}

/** Another company, another owner, other buyers: as many as anybody wants. */
function New() {
  return (
    <article class="deal-folder deal-folder-blank">
      <p class="deal-folder-tab"><span>Made up on the spot</span></p>
      <div class="deal-folder-cover">
        <h2><button type="button" onClick={() => go('deal', newSlug(newSeed()))}>A company nobody has seen</button></h2>
        <p>Another owner, other books, other buyers. There is always one more.</p>
      </div>
    </article>
  );
}
