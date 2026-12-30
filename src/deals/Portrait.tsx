/**
 * People from outside the bank, drawn the way the four in `src/ui/Face.tsx` are. What somebody looks like follows from their name, so they look the same every
 * time. The people of the written deals were drawn by hand (LIKE), because the story says things about them.
 */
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

type Cut = (c: string) => JSX.Element;
const HAIRCUTS: readonly Cut[] = [
  (c) => <path d="M19 28c-2-11 4-18 13-18s15 7 13 18l-2 .5c0-5-1.500-8-4-10.500-5 2-10 2-14.500 0-2.200 2.500-3.500 5.500-3.500 10.500z" fill={c} />,
  (c) => <path d="M18 27c-3-9 2-18 12-19 3-3 13-1 16 4 4 4 3 11 1 15l-3-1c0-4-2-7-5-8-5 2-11 1-14-1-2 3-4 5-4 9z" fill={c} />,
  (c) => <path d="M19 28c-1-11 5-16 13-16s14 5 13 16c-2-7-6-10-13-10s-11 3-13 10z" fill={c} />,
  (c) => <g fill={c}>{[[20.5, 21, 4.5], [22.500, 15, 5], [28, 11.500, 5.200], [34.500, 11.200, 5.300], [40.500, 14.500, 5], [43.500, 20.500, 4.500]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>,
];
/** Longer hair has a part behind the head, too. */
const LONG: Record<'bob' | 'long' | 'bun' | 'curls', { back: Cut; front: Cut }> = {
  bob: {
    back: (c) => <path d="M17 43c-2-5-3-20 1-27 3-5.500 8-7.500 14-7.500s11 2 14 7.500c4 7 3 22 1 27-2 1.200-5 1.200-7.500 0h-15c-2.500 1.200-5.500 1.200-7.500 0z" fill={c} />,
    front: (c) => <path d="M19 29c-.5-10.500 4-17.500 13-17.500s13.500 7 13 17.500c-1.500-4-3.500-7-6-9.500-5 3.500-14 4-20 9.500z" fill={c} />,
  },
  long: {
    back: (c) => <path d="M13 54c3-7 1-15 2-25 1-13 7-20 17-20s16 7 17 20c1 10-1 18 2 25-4 2-9 1-11.500-1h-15c-2.500 2-7.500 3-11.500 1z" fill={c} />,
    front: (c) => <path d="M19 30.500c-1-11.500 3.500-19 13-19s14 7.500 13 19c-2-6.500-6-10.500-11.500-13.500-3.500 4.500-10.500 7-14.500 13.500z" fill={c} />,
  },
  bun: {
    back: (c) => <circle cx="32" cy="9" r="6" fill={c} />,
    front: (c) => <path d="M19.500 28.500c-1-11 4-16.500 12.500-16.500s13.500 5.500 12.500 16.500c-1-5.500-3-9-5.500-11.500-4 1.500-10 1.500-14 0-2.500 2.500-4.500 6-5.500 11.500z" fill={c} />,
  },
  curls: {
    back: (c) => <g fill={c}>{[[17, 25, 6], [16, 33, 6], [18.500, 40.500, 5.500], [47, 25, 6], [48, 33, 6], [45.500, 40.500, 5.500], [20, 17, 6.500], [44, 17, 6.500], [27, 11.500, 6.500], [37, 11.500, 6.500]].map(([x, y, r]) => <circle key={`${x},${y}`} cx={x} cy={y} r={r} />)}</g>,
    front: (c) => <g fill={c}>{[[21.500, 21, 4], [25.500, 16.500, 4.500], [32, 15, 4.500], [38.500, 16.500, 4.500], [42.500, 21, 4]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>,
  },
};
const LOOKS: readonly (() => JSX.Element)[] = [
  () => <path d="M23.500 26.500l5.500-.8M35 25.700l5.500.8M29 40.500h6.500M32 31v4.500" />,
  () => <path d="M23 26.200c2-1.200 4-1.200 6-.3M35 25.900c2-.9 4-.9 6 .3M28.500 40c2.300 1.800 4.700 1.800 7 0M32 31v4.200" />,
  () => <path d="M23.500 27l5.500-1.300M35 25.700l5.500 1.300M29 41c2-1 4-1 6 0M32 30.500v5" />,
];

const KINDS = ['bob', 'long', 'bun', 'curls', 'long'] as const;
/** First names of made-up people who are mostly drawn with longer hair. Everybody else sometimes is. */
const LONGER = new Set('Adriana Alicia Amara Angela Anita Beth Camille Carla Cheryl Claire Deborah Denise Donna Elena Esther Farah Frances Gail Gloria Hannah Helen Imani Irene Jill Joanne Judith Karen Laila Linda Lorraine Marian Marta Maureen Mina Monique Nadia Olivia Pamela Patrice Priya Rekha Rosa Sandra Simone Stella Theresa Valerie Vivian Wendy Yolanda'.split(' '));

/** Numbers count into the lists above. `cut` is short when it is a number. */
interface Drawn { skin: number; hair: number; cloth: number; cut: number | keyof typeof LONG; look: number; glasses?: boolean; cap?: number; open?: boolean; rings?: string }
const LIKE: Readonly<Record<string, Drawn>> = {
  'Gail Weiss': { skin: 1, hair: 4, cloth: 4, cut: 'bob', look: 0, cap: 0, open: true },
  'Amparo Cantu': { skin: 2, hair: 1, cloth: 1, cut: 'bun', look: 1, open: true, rings: '#ffe83d' },
  'Corinne Haldane': { skin: 3, hair: 0, cloth: 3, cut: 'long', look: 0, open: true },
  'Ruth Hathorne': { skin: 0, hair: 5, cloth: 0, cut: 'bob', look: 1, glasses: true, rings: '#fff' },
  'Doug Hathorne': { skin: 0, hair: 4, cloth: 2, cut: 0, look: 2, open: true },
  'Rosalind Teague': { skin: 4, hair: 0, cloth: 5, cut: 'curls', look: 2, glasses: true },
  'Yolanda Wojcik': { skin: 1, hair: 3, cloth: 3, cut: 'curls', look: 0 },
  'Stan Zielinski': { skin: 1, hair: 5, cloth: 0, cut: 0, look: 1, open: true },
  'Karen Zielinski': { skin: 0, hair: 3, cloth: 2, cut: 'long', look: 1, open: true },
  'Wendell Achterberg': { skin: 1, hair: 4, cloth: 4, cut: 1, look: 1, glasses: true },
};

function fromName(name: string): Drawn {
  const r = new Rng(`face|${name}`), long = r.chance(LONGER.has(name.split(' ')[0]) ? 0.8 : 0.08);
  const skin = r.int(0, SKIN.length - 1), hair = r.int(0, HAIR.length - 1);
  // Brown hair on dark brown skin can not be seen.
  return { skin, hair: skin > 3 && (hair === 2 || hair === 3) ? 0 : hair, cloth: r.int(0, CLOTH.length - 1), cut: long ? r.pick(KINDS) : r.int(0, HAIRCUTS.length - 1), look: r.int(0, LOOKS.length - 1), glasses: r.chance(0.3), cap: r.chance(0.12) ? r.int(0, CAPS.length - 1) : undefined, open: r.chance(0.5) };
}

function drawn(name: string): JSX.Element {
  const like = LIKE[name] ?? fromName(name), [skin, shade] = SKIN[like.skin], hair = HAIR[like.hair], cloth = CLOTH[like.cloth], long = typeof like.cut === 'string' ? LONG[like.cut] : null, look = LOOKS[like.look], { glasses, open, cap, rings } = like;
  return (
    <>
      <path d="M7 66c2-11 11-15 25-15s23 4 25 15z" fill={cloth} />
      {long?.back(hair)}
      <path d="M26 44h12v8l-6 7-6-7z" fill={shade} />
      {open ? <path d="M26 51l6 8 6-8 4 2-7 13h-6l-7-13z" fill="#fff" /> : <path d="M25 50.500c1.500 5 12.500 5 14 0l3 1.500c-1.500 8-18.500 8-20 0z" fill="#fff" fill-opacity=".55" />}
      <path d="M20 27c0-10 5-14 12-14s12 4 12 14c0 5-1 9-3 13-2 4-5 6-9 6s-7-2-9-6c-2-4-3-8-3-13z" fill={skin} />
      {(long?.front ?? HAIRCUTS[like.cut as number])(hair)}
      {cap !== undefined && <><path d="M18.500 23.500c0-9 5-14.500 13.500-14.500s13.500 5.500 13.500 14.500z" fill={CAPS[cap]} /><path d="M17 23.300h27.500c4 0 6 1 6.500 2.700H18.500c-1.500 0-2.500-1.500-1.500-2.700z" fill="#fff" stroke={INK} stroke-width="1" /></>}
      <g {...PEN}>{look()}{glasses && <><rect x="22" y="27.500" width="8.500" height="6.500" rx="3" fill="#fff" fill-opacity=".45" /><rect x="33.500" y="27.500" width="8.500" height="6.500" rx="3" fill="#fff" fill-opacity=".45" /><path d="M30.500 30h3" /></>}</g>
      <circle cx="26.700" cy="30.500" r="1.350" fill={INK} /><circle cx="37.300" cy="30.500" r="1.350" fill={INK} />
      {rings && <><circle cx="19.700" cy="36" r="1.500" fill={rings} /><circle cx="44.300" cy="36" r="1.500" fill={rings} /></>}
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
