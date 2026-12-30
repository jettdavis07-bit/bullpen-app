/** People from outside the bank, drawn the way the four in `src/ui/Face.tsx` are. What somebody looks like follows from their name, so they look the same every time. */
import type { JSX } from 'preact';
import { Rng } from '~/core/rng';
import { Face } from '~/ui/Face';
import type { Speaker } from './types';

const INK = '#0c0d12', PEN = { fill: 'none', stroke: INK, 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;
/** Skin, and the same in the shade of the chin. */
const SKIN: readonly (readonly [string, string])[] = [['#f6c9a4', '#e9b48c'], ['#efbb9a', '#dfa381'], ['#dc9d6e', '#c68457'], ['#a86b43', '#8f5733'], ['#83502f', '#6d4028'], ['#5f3b26', '#4c2e1c']];
const HAIR = ['#17141a', '#2b1a16', '#5a3b22', '#8a5a2c', '#c9ccd4', '#eceef3'], CLOTH = ['#20435c', '#74383a', '#3f5a45', '#30343f', '#7a6238', '#51507e'], CAPS = ['#20435c', '#74383a', '#3f5a45'];
/** Behind them: the owner's side is warm, buyers are cool, and everybody else is grey. The four at the bank stand in front of blue. */
const WALL = { client: '#f3d9ad', buyer: '#b4d3cd', other: '#d3d6df' } as const;

const HAIRCUTS: readonly ((c: string) => JSX.Element)[] = [
  (c) => <path d="M19 28c-2-11 4-18 13-18s15 7 13 18l-2 .5c0-5-1.500-8-4-10.500-5 2-10 2-14.500 0-2.200 2.500-3.500 5.500-3.500 10.500z" fill={c} />,
  (c) => <path d="M18 27c-3-9 2-18 12-19 3-3 13-1 16 4 4 4 3 11 1 15l-3-1c0-4-2-7-5-8-5 2-11 1-14-1-2 3-4 5-4 9z" fill={c} />,
  (c) => <path d="M19 28c-1-11 5-16 13-16s14 5 13 16c-2-7-6-10-13-10s-11 3-13 10z" fill={c} />,
  (c) => <g fill={c}>{[[20.5, 21, 4.5], [22.500, 15, 5], [28, 11.500, 5.200], [34.500, 11.200, 5.300], [40.500, 14.500, 5], [43.500, 20.500, 4.500]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>,
];
const LOOKS: readonly (() => JSX.Element)[] = [
  () => <path d="M23.500 26.500l5.500-.8M35 25.700l5.500.8M29 40.500h6.500M32 31v4.500" />,
  () => <path d="M23 26.200c2-1.200 4-1.200 6-.3M35 25.900c2-.9 4-.9 6 .3M28.500 40c2.300 1.800 4.700 1.800 7 0M32 31v4.200" />,
  () => <path d="M23.500 27l5.500-1.300M35 25.700l5.500 1.300M29 41c2-1 4-1 6 0M32 30.500v5" />,
];

function drawn(name: string): JSX.Element {
  const r = new Rng(`face|${name}`), [skin, shade] = r.pick(SKIN), hair = r.pick(HAIR), cloth = r.pick(CLOTH), cut = r.int(0, HAIRCUTS.length - 1), look = r.pick(LOOKS), glasses = r.chance(0.3), cap = r.chance(0.16), open = r.chance(0.5);
  return (
    <>
      <path d="M7 66c2-11 11-15 25-15s23 4 25 15z" fill={cloth} />
      <path d="M26 44h12v8l-6 7-6-7z" fill={shade} />
      {open ? <path d="M26 51l6 8 6-8 4 2-7 13h-6l-7-13z" fill="#fff" /> : <path d="M25 50.500c1.500 5 12.500 5 14 0l3 1.500c-1.500 8-18.500 8-20 0z" fill="#fff" fill-opacity=".55" />}
      <path d="M20 27c0-10 5-14 12-14s12 4 12 14c0 5-1 9-3 13-2 4-5 6-9 6s-7-2-9-6c-2-4-3-8-3-13z" fill={skin} />
      {HAIRCUTS[cut](hair)}
      {cap && <><path d="M18.500 23.500c0-9 5-14.500 13.500-14.500s13.500 5.500 13.500 14.500z" fill={r.pick(CAPS)} /><path d="M17 23.300h27.500c4 0 6 1 6.500 2.700H18.500c-1.500 0-2.500-1.500-1.500-2.700z" fill="#fff" stroke={INK} stroke-width="1" /></>}
      <g {...PEN}>{look()}{glasses && <><rect x="22" y="27.500" width="8.500" height="6.500" rx="3" fill="#fff" fill-opacity=".45" /><rect x="33.500" y="27.500" width="8.500" height="6.500" rx="3" fill="#fff" fill-opacity=".45" /><path d="M30.500 30h3" /></>}</g>
      <circle cx="26.700" cy="30.500" r="1.350" fill={INK} /><circle cx="37.300" cy="30.500" r="1.350" fill={INK} />
    </>
  );
}

export function Portrait({ who, size = 44 }: { who: Speaker; size?: number }) {
  if (typeof who === 'string') return <Face who={who} size={size} />;
  return (
    <svg class="face" width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={who.name}>
      <rect width="64" height="64" rx="5" fill={WALL[who.side]} />
      {drawn(who.name)}
    </svg>
  );
}
