/** The desk beside the conversation: the papers of the moment, the board with the buyers, and the file on the company. On a narrow screen the last two open over the page. */
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { fmt, list, say } from '~/core/fmt';
import { clamp } from '~/core/num';
import { openDialog } from '~/ui/dialogs';
import { Rich } from '~/ui/Rich';
import { called, KIND, openPapers, PaperMark, PaperView, type Filed } from './Paper';
import type { Bidder, Deal, Scene } from './types';
import { bidText, buyersIn, short, STATE, trusts } from './words';

/** Every paper from the scenes that are behind, the newest first, each one once. */
export function filed(deal: Deal, now: Scene): Filed[] {
  const seen = new Set(now.papers.map((p) => p.id)), out: Filed[] = [];
  for (const { scene } of [...deal.past].reverse()) for (const paper of scene.papers) if (scene.id !== now.id && !seen.has(paper.id)) { seen.add(paper.id); out.push({ paper, day: scene.day }); }
  return out;
}

export function Desk({ deal, scene }: { deal: Deal; scene: Scene }) {
  const old = filed(deal, scene), known = boardOpen(deal), first = scene.papers[0]?.id ?? (known ? 'buyers' : 'file'), [on, open] = useState(first);
  useEffect(() => open(first), [scene.id]);
  const mine = scene.papers.find((p) => p.id === on), older = mine ? undefined : old.find((f) => f.paper.id === on), n = buyersIn(deal.bidders).length;
  const tab = (id: string, words: string, more?: ComponentChildren) => <li key={id}><button type="button" class="deal-tab" aria-pressed={on === id} title={words} onClick={() => open(id)}>{more}<span>{words}</span></button></li>;
  return (
    <aside class="deal-desk" aria-label="On the desk">
      <ul class="deal-tabs">
        {scene.papers.map((p) => tab(p.id, called(p), <PaperMark kind={p.kind} />))}
        {older && tab(older.paper.id, called(older.paper), <PaperMark kind={older.paper.kind} />)}
        {known && tab('buyers', `Buyers, ${n} in`)}
        {tab('file', 'The company')}
      </ul>
      <div class={`deal-top-sheet${scene.papers.length > 1 && mine ? ' deal-pile' : ''}`} key={on}>
        {mine ? <PaperView paper={mine} day={scene.day} /> : older ? <PaperView paper={older.paper} day={older.day} /> : on === 'buyers' ? <article class="deal-paper"><h2 class="deal-paper-title">The buyers</h2><Board deal={deal} /></article> : <article class="deal-paper"><File deal={deal} old={old} onOpen={(i) => open(old[i].paper.id)} /></article>}
      </div>
    </aside>
  );
}
/** Until somebody has been called there is nothing to put on the board. */
export const boardOpen = (deal: Deal): boolean => deal.bidders.some((b) => b.state !== 'on the list');
/** The same two things where there is no desk. */
export const openBuyers = (deal: Deal): void => { void openDialog('The buyers', () => <div class="stack"><h2>The buyers</h2><Board deal={deal} /></div>, { wide: true }); };
export const openFile = (deal: Deal, scene: Scene): void => { const old = filed(deal, scene); void openDialog('The company', () => <File deal={deal} old={old} onOpen={(i) => openPapers(old, i)} />, { wide: true }); };

// ------------------------------------------------------------------------------------------------ who is in and what they offered

export function Board({ deal: { bidders, told, client } }: { deal: Deal }) {
  const high = (b: Bidder): number => b.bid?.high ?? 0, inside = bidders.filter((b) => b.state !== 'out').sort((a, b) => Number(b.state === 'chosen') - Number(a.state === 'chosen') || high(b) - high(a)), out = bidders.filter((b) => b.state === 'out'), gone = out.filter((b) => b.bid);
  // Whoever left without ever writing a number goes on one line with everybody else who left for the same reason.
  const why = (b: Bidder): string => (typeof b.why === 'string' ? b.why : ''), quiet = [...new Set(out.filter((b) => !b.bid).map(why))].map((w) => ({ w, who: out.filter((b) => !b.bid && why(b) === w) }));
  const all = bidders.flatMap((b) => (b.bid ? [b.bid.low, b.bid.high] : [])).concat(told && bidders.some((b) => b.bid) ? [told.low, told.high] : []), lo = Math.min(...all), hi = Math.max(...all), wide = Math.max(hi - lo, hi * 0.04, 0.1);
  const at = (x: number): number => clamp(((x - lo) / wide) * 92 + 4, 0, 100), span = (l: number, h: number) => ({ insetInlineStart: `${at(l)}%`, inlineSize: `max(5px, ${at(h) - at(l)}%)` }), band = told && all.length ? told : undefined;
  const row = (b: Bidder) => (
    <li key={b.id} class={`deal-buyer${b.state === 'out' ? ' is-out' : ''}${b.state === 'chosen' ? ' is-chosen' : ''}`}>
      <div class="deal-buyer-who"><strong>{b.name}</strong><span>{b.kind === 'strategic' ? 'Company in the trade' : 'Fund'}</span></div>
      <div class="deal-buyer-bid">{b.bid ? <strong>{bidText(b.bid)}</strong> : <span class="dim">No number yet</span>}<span>{STATE[b.state]}</span></div>
      {b.bid && <div class="deal-axis" aria-hidden="true">{band && <i class="deal-told" style={span(band.low, band.high)} />}<i class="deal-bid" style={span(b.bid.low, b.bid.high)} /></div>}
      <div class="deal-buyer-say"><Rich text={b.state === 'out' && b.why ? b.why : b.what} /></div>
    </li>
  );
  return (
    <div class="deal-board">
      {band && <p class="deal-board-told"><i aria-hidden="true" />You told {short(client.name)} {say(band.low, 'usdm')} to {say(band.high, 'usdm')}.</p>}
      <ul>{inside.map(row)}</ul>
      {out.length > 0 && <><h3>Out</h3><ul>{gone.map(row)}{quiet.map(({ w, who }) => <li key={w} class="deal-buyer is-out"><div class="deal-buyer-say"><strong>{list(who.map((b, i) => (i ? b.name.replace(/^An? /, (a) => a.toLowerCase()) : b.name)))}.</strong> <Rich text={w} line /></div></li>)}</ul></>}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ the company and its owner

function File({ deal, old, onOpen }: { deal: Deal; old: readonly Filed[]; onOpen(i: number): void }) {
  const { company: c, client, told } = deal, who = short(client.name), years = c.history.slice(-3);
  return (
    <div class="deal-file">
      <h2 class="deal-paper-title">{c.name}</h2>
      <p>{c.what} {c.city}, since {c.founded}, {fmt(c.employees, 'int')} people.</p>
      <div class="table-scroll" tabIndex={0} role="group" aria-label="The last three years">
        <table class="table"><thead><tr><th scope="col">$ millions</th>{years.map((y) => <th key={y.label} scope="col" class="r">{y.label}</th>)}</tr></thead>
          <tbody><tr><th scope="row">Revenue</th>{years.map((y) => <td key={y.label} class="r">{fmt(y.is.revenue, 'num')}</td>)}</tr><tr><th scope="row">EBITDA in the books</th>{years.map((y) => <td key={y.label} class="r">{fmt(y.is.ebitda, 'num')}</td>)}</tr></tbody>
        </table>
      </div>
      <h3>{client.name}</h3>
      <p class="soft">{client.role}</p>
      <Rich text={client.wants} />
      <Meter value={deal.trust} label={`${who} ${trusts(deal.trust)}.`} say={`Trust ${fmt(deal.trust, 'int')} of 100`} />
      <Meter value={deal.secret * 100} label="How likely it is that word has got out" say={say(deal.secret, 'pct', 0)} />
      {told && <p>You told {who} it could sell for {say(told.low, 'usdm')} to {say(told.high, 'usdm')}.</p>}
      {old.length > 0 && <section class="deal-old"><h3>Earlier papers</h3><ul>{old.map((f, i) => <li key={f.paper.id}><button type="button" onClick={() => onOpen(i)}><PaperMark kind={f.paper.kind} /><span><strong>{called(f.paper)}</strong><small>{f.paper.kind === 'letter' && f.paper.from ? f.paper.title : KIND[f.paper.kind]}, day {f.day}</small></span></button></li>)}</ul></section>}
    </div>
  );
}
export function Meter({ value, label, say: words }: { value: number; label: string; say: string }) {
  return <div class="deal-meter"><p><span>{label}</span> <strong>{words}</strong></p><div aria-hidden="true"><i style={{ inlineSize: `${clamp(value, 0, 100)}%` }} /></div></div>;
}
