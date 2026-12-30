/** The things shown above a question: what you know, a table, a chart, someone talking. */
import type { Block, CastId, Rich as RichText } from '~/core/exercise';
import { CAST } from '~/core/cast';
import { fmt } from '~/core/fmt';
import { Chart } from './charts/Chart';
import { Face } from './Face';
import { Rich } from './Rich';

export function Blocks({ of }: { of: readonly Block[] }) {
  return <>{of.map((b, i) => <One key={i} b={b} />)}</>;
}

function One({ b }: { b: Block }) {
  switch (b.type) {
    case 'facts': return <Facts b={b} />;
    case 'table': return <Table b={b} />;
    case 'quote': return <Quote who={b.who} text={b.text} />;
    case 'chart': return <Chart spec={b.chart} />;
    case 'text': return <Rich text={b.text} />;
  }
}

/** What you are given, set like the inputs at the top of a model. */
export function Facts({ b }: { b: Extract<Block, { type: 'facts' }> }) {
  return (
    <div class="facts">
      {b.title && <h3 class="facts-title">{b.title}</h3>}
      <dl>
        {b.items.map((f) => (
          <div key={f.label}>
            <dt>{f.label}</dt>
            <dd class={typeof f.value === 'number' ? 'num' : undefined}>{typeof f.value === 'number' ? fmt(f.value, f.unit ?? 'num', { decimals: f.decimals, trim: true }) : <Rich text={f.value} line />}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function Table({ b }: { b: Extract<Block, { type: 'table' }> }) {
  const width = Math.max(...b.rows.map((r) => r.length), b.head?.length ?? 0), right = Array.from({ length: width }, (_, c) => c > 0 && b.rows.some((r) => typeof r[c] === 'number'));
  return (
    <figure class="stack" style={{ '--gap': '6px' }}>
      {b.title && <figcaption class="facts-title">{b.title}</figcaption>}
      <div class="table-scroll" tabIndex={0} role="group" aria-label={b.title ?? 'Table'}>
        <table class="table">
          {b.head && <thead><tr>{b.head.map((h, i) => <th key={i} scope="col" class={right[i] ? 'r' : undefined}>{h}</th>)}</tr></thead>}
          <tbody>
            {b.rows.map((r, i) => (
              <tr key={i} class={b.totals?.includes(i) ? 'total' : undefined}>
                {r.map((c, j) => (typeof c === 'number' ? <td key={j} class="r">{fmt(c, b.unit ?? 'num', { decimals: b.decimals })}</td> : j ? <td key={j} class={right[j] ? 'r' : undefined}><Rich text={c} line /></td> : <th key={j} scope="row"><Rich text={c} line /></th>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {b.note && <div class="soft small"><Rich text={b.note} /></div>}
    </figure>
  );
}

/** One of the four, saying something. */
export function Quote({ who, text, small = false }: { who: CastId; text: RichText; small?: boolean }) {
  return (
    <figure class={`quote${small ? ' quote-small' : ''}`}>
      <Face who={who} size={small ? 36 : 52} />
      <div>
        <figcaption><strong>{CAST[who].first}</strong> <span class="dim">{CAST[who].role}</span></figcaption>
        <blockquote><Rich text={text} /></blockquote>
      </div>
    </figure>
  );
}
