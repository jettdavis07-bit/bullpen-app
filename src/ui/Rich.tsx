/** Draws our small markup: paragraphs, lists, tables, callouts, math and glossary links. */
import type { ComponentChildren, JSX } from 'preact';
import { memo } from 'preact/compat';
import type { Rich as RichText } from '~/core/exercise';
import { minus } from '~/core/fmt';
import { inline, math, parse, text, type BlockNode, type CalloutKind, type Inline, type MathNode } from '~/core/rich';
import { Term } from './Term';

const CALL: Record<CalloutKind, string> = { tip: 'Tip', trap: 'Watch out', rule: 'Remember', say: 'Say it like this', note: 'Note' };

/** What has to stay on the same line as the word before it. */
const TAIL = /^[.,:;!?)”’]+/;
const tailOf = (x: Inline | undefined): string => (x?.t === 'text' ? (TAIL.exec(x.v)?.[0] ?? '') : '');

function Inlines({ of }: { of: Inline[] }): JSX.Element {
  return (
    <>
      {of.map((x, i) => {
        switch (x.t) {
          case 'text': return minus(of[i - 1]?.t === 'term' ? x.v.slice(tailOf(x).length) : x.v);
          case 'b': return <strong key={i}><Inlines of={x.c} /></strong>;
          case 'i': return <em key={i}><Inlines of={x.c} /></em>;
          case 'mark': return <mark key={i}><Inlines of={x.c} /></mark>;
          case 'code': return <code key={i}>{x.v}</code>;
          // A linked word is a button, and a line may break after a button: "enterprise value" on one line and its period on the next.
          case 'term': return <Term key={i} id={x.id} tail={tailOf(of[i + 1])}><Inlines of={x.c} /></Term>;
          case 'math': return <MathLine key={i} node={x.v} src={x.src} />;
        }
      })}
    </>
  );
}

function Blocks({ of }: { of: BlockNode[] }): JSX.Element {
  return (
    <>
      {of.map((b, i) => {
        switch (b.t) {
          case 'p': return <p key={i}><Inlines of={b.c} /></p>;
          case 'h': return <h3 key={i}><Inlines of={b.c} /></h3>;
          case 'ul': return <ul key={i}>{b.items.map((x, j) => <li key={j}><Inlines of={x} /></li>)}</ul>;
          case 'ol': return <ol key={i} start={b.from === 1 ? undefined : b.from}>{b.items.map((x, j) => <li key={j}><Inlines of={x} /></li>)}</ol>;
          case 'math': return <div key={i} class="math-block"><MathLine node={b.v} src={b.src} /></div>;
          case 'table': return (
            <div key={i} class="table-scroll" tabIndex={0} role="group" aria-label="Table">
              <table class="table">
                {b.head && <thead><tr>{b.head.map((c, j) => <th key={j} scope="col" class={b.right[j] ? 'r' : undefined}><Inlines of={c} /></th>)}</tr></thead>}
                <tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k} class={b.right[k] ? 'r' : undefined}><Inlines of={c} /></td>)}</tr>)}</tbody>
              </table>
            </div>
          );
          case 'call': return <aside key={i} class={`call call-${b.kind}`}><strong class="call-head">{CALL[b.kind]}</strong><Blocks of={b.c} /></aside>;
        }
      })}
    </>
  );
}

/** Text with markup. `line` draws it without paragraphs, for labels, buttons and table cells. */
export const Rich = memo(function Rich({ text: src, line = false }: { text: RichText; line?: boolean }) {
  return line ? <Inlines of={inline(src)} /> : <div class="rich"><Blocks of={parse(src)} /></div>;
});

/** A formula typed the plain way: `TV = FCF * (1 + g) / (r - g)`. */
export const Formula = memo(function Formula({ src, big = false }: { src: string; big?: boolean }) {
  return big ? <div class="math-block"><MathLine node={math(src)} src={src} /></div> : <MathLine node={math(src)} src={src} />;
});

function MathLine({ node, src }: { node: MathNode; src: string }): JSX.Element {
  return <span class="math" role="math" aria-label={src}><span aria-hidden="true"><M n={node} /></span></span>;
}
/** One letter is a variable and is set in italics; words are names and stay upright. */
const nameClass = (v: string): string => (/^[A-Za-zα-ωΑ-Ω]$/u.test(v) ? 'mv' : 'mn');
const SPACED = new Set(['+', '−', '×', '=', '≤', '≥', '≠', '≈', '→', '<', '>', '±', ':']);
function M({ n, first = false }: { n: MathNode; first?: boolean }): JSX.Element {
  switch (n.m) {
    case 'row': return <>{n.c.map((x, i) => <M key={i} n={x} first={i === 0 || n.c[i - 1].m === 'op'} />)}</>;
    case 'name': return <span class={nameClass(n.v)}>{n.v}</span>;
    case 'num': return <span class="mnum">{n.v}</span>;
    case 'op': return <span class={SPACED.has(n.v) && !(first && (n.v === '−' || n.v === '+')) ? 'mop' : n.v === ',' ? 'mcomma' : undefined}>{n.v}</span>;
    case 'frac': return <span class="mfrac"><span><M n={n.a} /></span><span><M n={n.b} /></span></span>;
    case 'sup': return <span class="mscript"><M n={n.a} /><sup><M n={n.b} first /></sup></span>;
    case 'sub': return <span class="mscript"><M n={n.a} /><sub><M n={n.b} first /></sub></span>;
    case 'paren': return <span class="mparen"><span class={tall(n.c) ? 'mbig' : undefined}>{n.open}</span><M n={n.c} first /><span class={tall(n.c) ? 'mbig' : undefined}>{n.close}</span></span>;
    case 'sqrt': return <span class="msqrt"><span>√</span><span><M n={n.c} first /></span></span>;
    case 'sum': return <span class="msum"><span class="msum-top"><M n={n.to} first /></span><span class="msum-sign">∑</span><span class="msum-top"><M n={n.from} first /></span><span class="msum-body"><M n={n.c} first /></span></span>;
    case 'call': return <span class="mcall"><span class="mn">{n.f}</span>({n.args.map((a, i) => <span key={i}>{i > 0 && ', '}<M n={a} first /></span>)})</span>;
    case 'blank': return <span class="mblank">?</span>;
  }
}
const tall = (n: MathNode): boolean => n.m === 'frac' || n.m === 'sum' || (n.m === 'row' && n.c.some(tall)) || (n.m === 'paren' && tall(n.c));

/** The words only, for labels and tab titles. */
export const words = (src: RichText): string => text(src);
export type { ComponentChildren };
