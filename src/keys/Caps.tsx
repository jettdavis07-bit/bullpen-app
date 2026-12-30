/** Keys drawn as keys, alone and as a whole keyboard. */
import { keyWords } from '~/sheet/ui/says';
import { HIGH, keyboard, keysIn, WIDE } from './board';
import { tapsIn } from './ways';

const TURN: Record<string, number> = { Up: 0, Right: 90, Down: 180, Left: 270 };
const SIGN: Record<string, string> = { Ctrl: '⌃', Alt: '⌥', Shift: '⇧', Cmd: '⌘' }, WORDS: Record<string, string> = { PageUp: 'Page Up', PageDown: 'Page Down' };
const Arrow = ({ to }: { to: string }) => <svg class="cap-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13.5V3M3.6 7.2 8 2.8l4.4 4.4" transform={`rotate(${TURN[to]} 8 8)`} /></svg>;

/** One press: the keys that go down together. */
export function Tap({ tap, mac }: { tap: string; mac: boolean }) {
  return <span class="tap">{keysIn(tap).map((k, i) => <kbd key={i}>{k in TURN ? <Arrow to={k} /> : mac && SIGN[k] ? SIGN[k] : (WORDS[k] ?? k)}</kbd>)}</span>;
}
/** "Ctrl+Shift+Right", or "Alt, H, O, I", which is four presses. `done` colors the first ones, that have been pressed already. */
export function Caps({ keys, mac, done = 0, size = 'm' }: { keys: string; mac: boolean; done?: number; size?: 's' | 'm' | 'l' }) {
  return (
    <span class={`caps caps-${size}`}>
      <span class="vh">{keyWords(keys, mac)}</span>
      <span aria-hidden="true">{tapsIn(keys).map((t, i) => <span key={i} class={i < done ? 'tap-done' : undefined}><Tap tap={t} mac={mac} /></span>)}</span>
    </span>
  );
}

const U = 40, GAP = 4;
/**
 * The whole keyboard, for the eye alone: everything it shows is said in words next to it.
 * Yellow keys are the ones to press, blue ones are down or known.
 */
export function Board({ mac, want, down, known, chosen, onPick }: { mac: boolean; want?: ReadonlySet<string>; down?: ReadonlySet<string>; known?: ReadonlySet<string>; chosen?: string | null; onPick?(name: string): void }) {
  return (
    <svg class={`board${onPick ? ' board-live' : ''}`} viewBox={`0 0 ${WIDE * U} ${HIGH * U}`} aria-hidden="true">
      {keyboard(mac).map((k, i) => {
        const look = !k.name ? 'off' : down?.has(k.name) ? 'down' : want?.has(k.name) ? 'want' : chosen === k.name ? 'down' : known?.has(k.name) ? 'known' : '', w = k.w * U - GAP, x = k.x * U + GAP / 2, y = k.y * U + GAP / 2, h = U - GAP;
        return (
          <g key={i} class={`bk ${look}`} onClick={onPick && k.name ? () => onPick(k.name!) : undefined}>
            <rect x={x} y={y} width={w} height={h} rx="4" />
            {k.name && k.name in TURN ? <path d="M8 13.5V3M3.6 7.2 8 2.8l4.4 4.4" transform={`translate(${x + w / 2 - 8} ${y + h / 2 - 8}) rotate(${TURN[k.name]} 8 8)`} />
              : <text x={x + w / 2} y={y + h / 2} class={k.says.length > 1 ? 'word' : undefined}>{k.says}</text>}
          </g>
        );
      })}
    </svg>
  );
}
