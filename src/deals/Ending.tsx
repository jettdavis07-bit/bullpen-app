/** How it came out: what the owner got and how it got there, what each judgment was worth, and what somebody can say about all this in an interview. */
import { useEffect, useRef } from 'preact/hooks';
import { cap, fmt, many, minus, say } from '~/core/fmt';
import { clamp, sum } from '~/core/num';
import { newSeed } from '~/core/rng';
import { go } from '~/core/router';
import { skill, slug as slugOf, type SkillId } from '~/core/skills';
import { Glass } from '~/lucite/Glass';
import { Quote } from '~/ui/Blocks';
import { Button, LinkButton } from '~/ui/controls';
import { useMedia, usePhone, useTitle } from '~/ui/hooks';
import { Icon } from '~/ui/Icon';
import { Rich } from '~/ui/Rich';
import type { Came } from './shelf';
import { glassFor, newSlug, nextDeal, trustAtFirst, type Open } from './state';
import { STAGES, type Deal, type Outcome } from './types';
import { count, gap, nothing, numbersLine, owned, process, short, stageAt, story, trustLedger, worth, type Judgment } from './words';

export function Ending({ o, onBack, onAgain }: { o: Open; onBack(scene: string): void; onAgain(): void }) {
  const { deal, mandate, kept, slug } = o, x = deal.outcome, head = useRef<HTMLHeadingElement>(null), next = nextDeal(slug);
  useTitle(`${mandate.title}, how it ended`);
  useEffect(() => { head.current?.focus({ preventScroll: true }); scrollTo(0, 0); }, []);
  if (!x) return <div class="page read stack"><h1>{mandate.title}</h1><p>This deal is over, and what came of it could not be worked out. What you decided is kept.</p><div class="row"><Button kind="main" onClick={onAgain}>Start over</Button><Button onClick={() => go('deals')}>All deals</Button></div></div>;
  const who = short(deal.client.name), judged = x.judgments.length > 0;
  return (
    <div class="deal-end">
      <Hero deal={deal} x={x} before={kept.before} head={head} />
      <div class="page deal-end-page">
        <div class={x.sold && x.wire.length > 0 ? 'deal-end-two' : undefined}>
          <div class="deal-end-say"><Quote who="renata" text={x.say} /><Numbers deal={deal} x={x} /><Trust deal={deal} who={who} began={trustAtFirst(o)} /></div>
          {x.sold && x.wire.length > 0 && <Wire x={x} owners={deal.client.owners} />}
        </div>
        {judged && <Judged x={x} owners={deal.client.owners} onBack={onBack} />}
        <Aloud deal={deal} x={x} />
        <section class="section stack">
          <h2>What now</h2>
          <div class="row">
            {next ? <Button kind="main" size="l" onClick={() => go('deal', next.slug)}>{next.on ? 'Carry on' : 'Next'}: {next.mandate.title}</Button> : <Button kind="main" size="l" onClick={() => go('deal', newSlug(newSeed()))}>A company nobody has seen</Button>}
            <Button size="l" onClick={onAgain}>This one again from the first call</Button>
            <Button size="l" kind="quiet" onClick={() => go('deals')}>All deals</Button>
          </div>
        </section>
      </div>
    </div>
  );
}

function Hero({ deal, x, before, head }: { deal: Deal; x: Outcome; before?: Came; head: { current: HTMLHeadingElement | null } }) {
  const phone = usePhone(), { owners } = deal.client, more = x.best.toOwner - x.toOwner, last = before && (before.sold ? `The time before, it was ${say(before.toOwner, 'usdm')}.` : 'The time before, it did not sell.'), toy = glassFor(deal);
  return (
    <section class="deal-end-hero on-field" aria-label="How it ended">
      <div class="deal-end-inner">
        <div class="deal-end-words">
          {x.sold ? <h1 ref={head} tabIndex={-1}><span class="deal-end-sum">{say(x.toOwner, 'usdm')}</span> <span>to {owners}</span></h1> : <h1 ref={head} tabIndex={-1}><span>{deal.company.name} was not sold</span></h1>}
          {x.sold ? <p>{x.buyer ?? 'The buyer'} bought {deal.company.name} for {say(x.price, 'usdm')}, {many(x.days, 'day')} after the first call. The sum above is before tax.</p> : <p>{cap(owners)} still {/s$/.test(owners) ? 'own' : 'owns'} it, {many(x.days, 'day')} after the first call.{x.kept !== undefined && ` After a sale that failed, it is worth about ${say(x.kept, 'usdm')} to them.`}</p>}
          <p class="deal-end-best">{nothing(more) || more < 0 ? 'No other way of running this sale would have brought more.' : `The best this sale could have brought ${owners} is ${say(x.best.toOwner, 'usdm')}.`}{last ? ` ${last}` : ''}</p>
        </div>
        {x.sold && <figure class="deal-end-glass"><Glass toy={toy} field="#1f33ff" width={phone ? 240 : 320} height={(phone ? 250 : 340) * (toy.shape === 'plate' ? 0.62 : 1)} /><figcaption>For your shelf</figcaption></figure>}
      </div>
    </section>
  );
}

/** The questions with a right answer, and where to practice the ones that slipped. */
function Numbers({ deal, x }: { deal: Deal; x: Outcome }) {
  const line = numbersLine(x.numbers), slipped = [...new Set(deal.past.flatMap(({ scene: { ask }, move }) => (ask.kind === 'task' && (move.score ?? 0) < 0.995 ? ask.skills : [])))].slice(0, 3);
  if (!line) return null;
  return <div class="deal-end-numbers"><p><strong>{line}</strong></p>{slipped.length > 0 && <div class="row"><span>Practice what slipped:</span>{slipped.map((id: SkillId) => <LinkButton key={id} onClick={() => go('skill', slugOf(id))}>{skill(id).name}</LinkButton>)}</div>}</div>;
}

/** What the owner came to think of the bank, and what did it. A deal can be lost on wrong numbers alone, and no judgment would show that. */
function Trust({ deal, who, began }: { deal: Deal; who: string; began: number }) {
  const { from, to, rows, rest } = trustLedger(deal, began), by = (x: number) => <dd class="deal-by">{minus(fmt(x, 'num', { sign: true, trim: true, decimals: 0 }))}</dd>;
  if (!rows.length) return null;
  return (
    <section class="deal-changes">
      <h2>{owned(who)} trust {from === to ? `began and ended at ${to}` : `went from ${from} to ${to}`} of 100</h2>
      <dl>
        {rows.map((r) => <div key={r.why}><dt><Rich text={r.say} line />{r.times > 1 && ` ${cap(count(r.times))} times.`}</dt>{by(r.by)}</div>)}
        {rest !== 0 && <div><dt>Everything else</dt>{by(rest)}</div>}
      </dl>
    </section>
  );
}

// ------------------------------------------------------------------------------------------------ from the price to the account

function Wire({ x, owners }: { x: Outcome; owners: string }) {
  let run = 0;
  const rows = x.wire.map((w) => { const from = run; run += w.amount; return { ...w, lo: Math.min(from, run), hi: Math.max(from, run) }; }), top = Math.max(...rows.map((r) => r.hi), 0.1), bar = (lo: number, hi: number) => ({ insetInlineStart: `${(lo / top) * 100}%`, inlineSize: `max(2px, ${((hi - lo) / top) * 100}%)` });
  return (
    <section class="deal-paper deal-wire" aria-label="The wire">
      <header class="deal-letterhead"><p>The wire</p><span>Day {x.days}</span></header>
      <h2 class="deal-paper-title">From the price to {owners}</h2>
      <ol>
        {rows.map((r, i) => (
          <li key={i}>
            <p><span>{r.label}</span><b>{minus(money(r.amount, i > 0))}</b></p>
            <div class="deal-run" aria-hidden="true"><i class={i === 0 ? 'is-price' : r.amount < 0 ? 'is-out' : 'is-in'} style={bar(r.lo, r.hi)} /></div>
            {r.say && <p class="deal-wire-say"><Rich text={r.say} line /></p>}
          </li>
        ))}
        <li class="deal-wire-total"><p><span>Reached {owners}</span><b>{minus(money(sum(x.wire.map((w) => w.amount))))}</b></p><div class="deal-run" aria-hidden="true"><i class="is-total" style={bar(0, run)} /></div></li>
      </ol>
    </section>
  );
}
/** One decimal in every row, so that the column adds up by eye. */
const money = (v: number, sign = false): string => `${v <= -0.05 ? '-' : sign && v >= 0.05 ? '+' : ''}$${Math.abs(v).toFixed(1)}m`;

// ------------------------------------------------------------------------------------------------ what each judgment was worth

/** What to make of the costs in a deal that fell apart: how many of them would have saved it alone. */
function alone(costs: Judgment[]): string {
  const n = costs.filter((j) => j.saves).length;
  if (!n) return 'Do not add these up. None of them would have saved the deal alone.';
  return n === costs.length ? 'Do not add these up, because any one of them could have saved the deal.' : `Do not add these up. ${cap(count(n))} of them could have saved the deal alone.`;
}

/**
 * A waterfall lying on its side. The line is how it ended. What a better choice would have added runs to the right of it, one after the other, up to the best sale
 * there could have been. What a choice brought over the best other one is to the left. Each row opens to say what was done and why it came out that way.
 * Without a sale they do not add up, so there every bar starts at the line, and the ones that would have saved it are marked.
 */
function Judged({ x, owners, onBack }: { x: Outcome; owners: string; onBack(scene: string): void }) {
  const { costs, sum: cost, most, more, rest } = gap(x), gains = x.judgments.map((j) => Math.max(0, -j.money)).sort((a, b) => b - a), right = Math.max(more, x.sold ? cost : (most?.money ?? 0), 0.1);
  // One choice can be worth the whole deal. Its bar runs off the edge, or nobody could see the others.
  const left = Math.min(gains[0] ?? 0, Math.max(right, gains[1] ?? 0)), lo = -Math.max(left, right * 0.08), hi = Math.max(right, left * 0.08), at = (v: number): number => clamp(((v - lo) / (hi - lo)) * 100, 0, 100);
  let run = 0;
  const bar = (j: Judgment) => { if (nothing(j.money)) return null; const [a, b] = j.money < 0 ? [j.money, 0] : x.sold ? [run, (run += j.money)] : [0, j.money]; return <i class={`${j.money > 0 ? 'is-cost' : 'is-won'}${a < lo - 1e-9 ? ' is-cut' : ''}`} style={{ insetInlineStart: `${at(a)}%`, inlineSize: `max(3px, ${at(b) - at(a)}%)` }} />; };
  const lines = <><s style={{ insetInlineStart: `${at(0)}%` }} />{more > 0 && <s class="is-best" style={{ insetInlineStart: `${at(more)}%` }} />}</>, late = at(0) > 34;
  // The best sale is named beside its line: before it where there is room, else after it. The two labels need about this much of the width each.
  const tight = useMedia('(max-width: 1099px)'), need = tight ? 28 : 16, from = late ? at(0) : at(0) + need, end = (v: number) => ({ insetInlineEnd: `${100 - v}%` }), named = at(more) - from >= need ? end(at(more)) : 100 - Math.max(at(more), from) >= need ? { insetInlineStart: `${Math.max(at(more), from)}%` } : end(100);
  return (
    <section class="section deal-judged">
      <div class="stack">
        <h2>What each judgment was worth</h2>
        <p class="deal-judged-how">Each choice is compared with the best other one, with the rest of the deal played as you played it for as long as that still makes sense. {gains[0] >= 0.05 && 'Blue is what yours brought. '}{costs.length > 0 && 'Grey is what the other one would have added.'}</p>
      </div>
      <div class="deal-worth-head" aria-hidden="true"><div class="deal-worth"><span class={late ? 'is-end' : undefined} style={late ? end(at(0)) : { insetInlineStart: `${at(0)}%` }}>As it ended{(x.sold || x.kept !== undefined) && <b>{say(x.sold ? x.toOwner : x.kept!, 'usdm')}</b>}</span>{more > 0 && at(0) < 74 && <span class={'insetInlineEnd' in named ? 'is-end' : undefined} style={named}>The best sale<b>{say(x.best.toOwner, 'usdm')}</b></span>}</div></div>
      <ol>
        {x.judgments.map((j) => (
          <li key={j.scene}>
            <details class={`deal-judgment${j === most ? ' is-most' : ''}`} open={j === most || (!most && j === x.judgments[0])}>
              <summary>
                <Icon name="right" size={16} />
                <span class="deal-judgment-name"><h3>{j.title}</h3><small>{STAGES[stageAt(j.stage)].name}</small>{j.saves ? <mark>Could have saved it</mark> : j === most && costs.length > 1 && <mark>Cost the most</mark>}</span>
                <span class="deal-worth" aria-hidden="true">{lines}{bar(j)}</span>
                <span class="deal-judgment-sum">{worth(j)}</span>
              </summary>
              <div class="deal-judgment-words">
                <dl><div><dt>What you did</dt><dd><Rich text={j.did} line /></dd></div>{j.instead && <div><dt>{j.money > 0 && !nothing(j.money) ? 'What was better' : 'The best other way'}</dt><dd><Rich text={j.instead} line /></dd></div>}</dl>
                <Rich text={j.say} />
                <p><Button size="s" icon="undo" onClick={() => onBack(j.scene)}>Play on from here<span class="vh">: {j.title}</span></Button></p>
              </div>
            </details>
          </li>
        ))}
      </ol>
      <p class="deal-judged-how">{!costs.length ? (more > 0 ? `No single change would have brought more. Several together would have, up to ${say(more, 'usdm')}.` : 'No single change would have brought more.') : !x.sold ? `${more > 0 ? `Played the best way all through, ${owners} would have had ${say(more, 'usdm')} more than the company is worth now. ` : ''}${costs.length > 1 ? `${alone(costs)} ` : ''}Going back to one of them keeps everything before it as it was.` : more > 0 && rest ? `Played the best way all through, the sale comes to ${say(more, 'usdm')} more. That is ${say(Math.abs(rest), 'usdm')} ${rest > 0 ? 'more' : 'less'} than ${costs.length > 1 ? 'these added up' : 'that one alone'}, because one choice changes what the others are worth.` : 'Going back to one of them keeps everything before it as it was.'}</p>
    </section>
  );
}

// ------------------------------------------------------------------------------------------------ in an interview

function Aloud({ deal, x }: { deal: Deal; x: Outcome }) {
  return (
    <section class="section deal-aloud">
      <div class="stack">
        <h2>How to talk about this in an interview</h2>
        <p>Say that it was a practice deal. What counts is that you can explain every decision in it.</p>
      </div>
      <dl>
        <div><dt>“How does the sale of a private company work?”</dt><dd>{process(deal)}</dd></div>
        {story(deal, x).map((s) => <div key={s.head}><dt>{s.head}</dt><dd><Rich text={s.text} line /></dd></div>)}
      </dl>
    </section>
  );
}
