/** One set of line icons, drawn on a 24 grid. An icon next to words is decoration; an icon alone needs a label on its button. */
const D = {
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  up: 'M5 15l7-7 7 7',
  down: 'M5 9l7 7 7-7',
  back: 'M20 12H5M11 6l-6 6 6 6',
  check: 'M5 12.5l4.5 4.5L19 7',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M8.5 5.5v13M15.5 5.5v13',
  stop: 'M7 7h10v10H7z',
  speaker: 'M4 10v4h3.5L12 18V6L7.5 10zM15.5 9.2a4 4 0 010 5.6M18 6.8a7.4 7.4 0 010 10.4',
  mic: 'M12 4a2.5 2.5 0 012.5 2.5v5a2.5 2.5 0 01-5 0v-5A2.5 2.5 0 0112 4zM6.5 11.5a5.5 5.5 0 0011 0M12 17v3M9 20h6',
  clock: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 8v4.3l3 1.7',
  calendar: 'M5 6.5h14V19H5zM5 10.5h14M9 4.5v4M15 4.5v4',
  search: 'M10.5 5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM14.6 14.6L19.5 19.5',
  gear: 'M12 9a3 3 0 100 6 3 3 0 000-6zM12 4v2.2M12 17.8V20M4 12h2.2M17.8 12H20M6.3 6.3l1.6 1.6M16.1 16.1l1.6 1.6M17.7 6.3l-1.6 1.6M7.9 16.1l-1.6 1.6',
  undo: 'M8 5L4 9l4 4M4.5 9H14a5 5 0 010 10h-4',
  redo: 'M16 5l4 4-4 4M19.5 9H10a5 5 0 000 10h4',
  copy: 'M9 9h10v10H9zM15 9V5H5v10h4',
  save: 'M12 4v10M7.5 10L12 14.5 16.5 10M5 19h14',
  open: 'M14 5h5v5M19 5l-8 8M17 14v5H5V7h5',
  trash: 'M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10.3 10.5v5.5M13.7 10.5v5.5',
  pencil: 'M5 19l1-4L16.5 4.5l3 3L9 18zM14.5 6.5l3 3',
  puzzle: 'M5 9h4a2.3 2.3 0 114 0h4v3.5a2.3 2.3 0 110 4v3H5z',
  hint: 'M9.5 17.5h5M10.5 20.5h3M12 3.5a5.5 5.5 0 00-3.2 10c.6.5.9 1 .9 1.7v.3h4.6v-.3c0-.7.3-1.2.9-1.7a5.5 5.5 0 00-3.2-10z',
  book: 'M12 6.5C10.3 5.3 8 5 4.5 5v13c3.5 0 5.8.3 7.5 1.5 1.7-1.2 4-1.5 7.5-1.5V5c-3.5 0-5.8.3-7.5 1.5zM12 6.5V19.5',
  keyboard: 'M3.5 7h17v10.5h-17zM7 10.2h.01M10.3 10.2h.01M13.7 10.2h.01M17 10.2h.01M7.5 14h9',
  phone: 'M8.6 4.5L5 5.4C5 12.9 11.1 19 18.6 19l.9-3.6-4.2-1.9-1.8 2c-2.2-1.100-3.900-2.800-5-5l2-1.800z',
  sheet: 'M4.5 5h15v14h-15zM4.5 9.7h15M4.5 14.3h15M10 5v14',
  folder: 'M4 18.5V6h5.5l1.8 2.3H20v10.2z',
  building: 'M6 20V4.500h9V20M15 10h4v10M4 20h16.500M9 8h.01M12 8h.01M9 11.500h.01M12 11.500h.01M9 15h.01M12 15h.01',
  chart: 'M4.500 19.500h15M5.500 15.500l4.500-4.500 3 3 6-7',
  talk: 'M4 5h11.500v8H9.500l-3 3v-3H4zM18 9.500h2v7h-2v3l-3-3h-3.500',
  person: 'M12 4.5a3.7 3.7 0 100 7.4 3.7 3.7 0 000-7.4zM5 19.5c.6-3.7 3.3-5.5 7-5.5s6.4 1.8 7 5.5',
  camera: 'M4 8h3.5L9 6h6l1.5 2H20v10.5H4zM12 10a3.2 3.2 0 100 6.4 3.2 3.2 0 000-6.4z',
  more: 'M6 12h.01M12 12h.01M18 12h.01',
  flag: 'M6 20V5M6 5.5h11l-2.5 3.7L17 13H6',
  dice: 'M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01',
  move: 'M8 6.5h.01M8 12h.01M8 17.5h.01M15 6.5h.01M15 12h.01M15 17.5h.01',
  eye: 'M3 12c2.3-4 5.3-6 9-6s6.7 2 9 6c-2.3 4-5.3 6-9 6s-6.7-2-9-6zM12 9.3a2.7 2.7 0 100 5.4 2.7 2.7 0 000-5.4z',
  link: 'M10 14a4 4 0 005.7 0l3-3A4 4 0 0013 5.3l-1 1M14 10a4 4 0 00-5.7 0l-3 3A4 4 0 0011 18.7l1-1',
  info: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 11v5M12 8h.01',
} as const;
export type IconName = keyof typeof D;

export function Icon({ name, size = 20, label }: { name: IconName; size?: number; label?: string }) {
  const dots = name === 'more' || name === 'move' || name === 'dice';
  return (
    <svg class="icon" width={size} height={size} viewBox="0 0 24 24" fill={name === 'play' || name === 'stop' ? 'currentColor' : 'none'} stroke="currentColor" stroke-width={dots ? 2.4 : 1.7} stroke-linecap="round" stroke-linejoin="round" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>
      <path d={D[name]} />
    </svg>
  );
}
