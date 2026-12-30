/** The four people at Brandt & Cruz. Drawn, so they match the rest of the page. */
import type { JSX } from 'preact';
import type { CastId } from '~/core/exercise';
import { CAST } from '~/core/cast';

const INK = '#0c0d12', L = { fill: 'none', stroke: INK, 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;

const FACES: Record<CastId, JSX.Element> = {
  theo: (
    <>
      <path d="M8 66c2-11 10-15 24-15s22 4 24 15z" fill="#fff" />
      <path d="M26 44h12v9l-6 6-6-6z" fill="#efb98f" />
      <path d="M26 51l6 8 6-8 5 3-8 12h-6l-8-12z" fill="#dfe4ff" />
      <path d="M20 26c0-9 5-13 12-13s12 4 12 13c0 5 0 10-3 14-2 4-5 6-9 6s-7-2-9-6c-3-4-3-9-3-14z" fill="#f6c9a4" />
      <path d="M18 27c-3-9 2-18 12-19 3-3 13-1 16 4 4 4 3 11 1 15l-3-1c0-4-2-7-5-8-5 2-11 1-14-1-2 3-4 5-4 9z" fill="#c98a3c" />
      <g {...L}><rect x="22" y="27" width="8.5" height="7.5" rx="3" fill="#fff" fill-opacity=".55" /><rect x="33.5" y="27" width="8.5" height="7.5" rx="3" fill="#fff" fill-opacity=".55" /><path d="M30.5 30h3M28 40.5c2.5 2 5.5 2 8 0" /></g>
      <circle cx="26.5" cy="31" r="1.3" fill={INK} /><circle cx="37.5" cy="31" r="1.3" fill={INK} />
    </>
  ),
  dana: (
    <>
      <path d="M7 66c2-11 11-15 25-15s23 4 25 15z" fill="#20222c" />
      <path d="M26 44h12v8l-6 7-6-7z" fill="#6d4028" />
      <path d="M26 51l6 8 6-8 3 2-6 13h-6l-6-13z" fill="#fff" />
      <circle cx="32" cy="10" r="6.5" fill="#17141a" />
      <path d="M20 27c0-10 5-14 12-14s12 4 12 14c0 5-1 9-3 13-2 4-5 6-9 6s-7-2-9-6c-2-4-3-8-3-13z" fill="#83502f" />
      <path d="M19 28c-1-11 5-16 13-16s14 5 13 16c-2-7-6-10-13-10s-11 3-13 10z" fill="#17141a" />
      <g {...L}><path d="M23.5 26.5l5.5-.8M35 25.7l5.5.8M29 40.5h6.5M32 31v4.5" /></g>
      <circle cx="26.7" cy="30" r="1.4" fill={INK} /><circle cx="37.3" cy="30" r="1.4" fill={INK} />
      <circle cx="19.7" cy="36" r="1.5" fill="#ffe83d" /><circle cx="44.3" cy="36" r="1.5" fill="#ffe83d" />
      <path d="M41.5 30L51.5 21" stroke="#e0233a" stroke-width="2.2" stroke-linecap="round" /><path d="M40.5 31l1.2-1.1" stroke="#0c0d12" stroke-width="1.6" stroke-linecap="round" />
    </>
  ),
  renata: (
    <>
      <path d="M7 66c2-11 11-15 25-15s23 4 25 15z" fill="#ffe83d" />
      <path d="M16 45c-2-8-3-20 1-27C20 11 25 8 32 8s13 3 16 11c3 7 2 18 0 26l-9 1H25z" fill="#2b1a16" />
      <path d="M26 44h12v8l-6 6-6-6z" fill="#c68457" />
      <path d="M21 27c0-8 5-12 11-12s11 4 11 12c0 5-1 9-3 13-2 4-4 6-8 6s-6-2-8-6c-2-4-3-8-3-13z" fill="#dc9d6e" />
      <path d="M20 29c0-9 3-15 11-16 9 0 13 6 13 16-2-4-4-7-6-10-5 4-12 5-18 10z" fill="#2b1a16" />
      <g {...L}><path d="M23.5 27.5l5.5-1M35 24.5c2-.8 4-.6 5.5.8M28.5 40c3 1.6 5 1.2 7-.6M32 31.5v4" /></g>
      <circle cx="26.7" cy="31" r="1.4" fill={INK} /><circle cx="37.3" cy="30.5" r="1.4" fill={INK} />
      <path d="M24 53l8 7 8-7" {...L} />
    </>
  ),
  hollis: (
    <>
      <path d="M6 66c2-11 11-15 26-15s24 4 26 15z" fill="#5b4632" />
      <path d="M25 44h14v8l-7 7-7-7z" fill="#e0a583" />
      <path d="M25 50l7 9 7-9 4 3-7 13h-8l-7-13z" fill="#fff" />
      <path d="M19 27c0-10 5-15 13-15s13 5 13 15c0 5-1 10-3 14-2 3-6 5-10 5s-8-2-10-5c-2-4-3-9-3-14z" fill="#efbb9a" />
      <path d="M18 29c-3-12 4-21 14-21s17 9 14 21l-2 1c0-6-2-11-5-13-5 1-10 1-14 0-3 2-5 7-5 13z" fill="#eceef3" />
      <path d="M23.5 38.5c2-3.5 5-4 8.5-2.5 3.5-1.5 6.5-1 8.5 2.5-3 1.8-6 1.6-8.5.6-2.5 1-5.5 1.2-8.5-.6z" fill="#eceef3" stroke={INK} stroke-width="1.2" stroke-linejoin="round" />
      <g {...L}><path d="M23 26c2-1.5 4-1.5 6-.5M35 25.5c2-1 4-1 6 .5M29.5 42.5h5M21.5 33.5l1.5 1M42.5 33.5l-1.5 1M32 28.5v5" /></g>
      <circle cx="26.5" cy="29.5" r="1.3" fill={INK} /><circle cx="37.5" cy="29.5" r="1.3" fill={INK} />
      <path d="M32 59v7M32 57.5l-3-2M32 57.5l3-2" {...L} /><rect x="30" y="55.5" width="4" height="4.5" rx="1" fill="#1f33ff" stroke={INK} stroke-width="1" />
    </>
  ),
};

export function Face({ who, size = 48 }: { who: CastId; size?: number }) {
  return (
    <svg class="face" width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={CAST[who].name}>
      <rect width="64" height="64" rx="5" fill="#9db0ff" />
      {FACES[who]}
    </svg>
  );
}
