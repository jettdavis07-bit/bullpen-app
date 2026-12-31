/** A deal toy you can turn with a finger or a pointer. Drawn once and left alone until it is touched. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Toy } from '~/core/app';
import { clamp } from '~/core/num';
import { useMedia, useStill } from '~/ui/hooks';
import { canDraw, drawToy, type Color, type Look } from './render';

const rgb = (hex: string): Color => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Color;
/** Clear, amber, smoke and ruby. The numbers are what the acrylic takes out of red, green and blue. */
const TINTS: Color[] = [[0.05, 0.03, 0.02], [0.02, 0.06, 0.9], [0.5, 0.45, 0.4], [0.05, 0.9, 0.7]];
const BODY: Record<Toy['shape'], Pick<Look, 'size' | 'round'> & Partial<Look>> = {
  plate: { size: [1.18, 0.46, 0.3], round: 0.05, labelZ: 0.12 }, block: { size: [0.78, 1, 0.26], round: 0.045 }, arch: { size: [0.74, 1.05, 0.2], round: 0.05 },
  hex: { size: [0.92, 0.92, 0.28], round: 0.06 }, wedge: { size: [0.8, 0.95, 0.36], round: 0.05 }, disc: { size: [0.92, 0.92, 0.26], round: 0.06 },
};

/** What stands behind the shelf. Colored acrylic only shows its color against something light. */
export const SHELF = { light: '#e4e7f4', dark: '#a3abce' };
const isLight = (field: string): boolean => { const [r, g, b] = rgb(field); return 0.21 * r + 0.72 * g + 0.07 * b > 0.4; };

/** The sheet cast inside: engraved words, sized to fit. */
function label(t: Pick<Toy, 'shape' | 'title' | 'line' | 'note'>, light: boolean): HTMLCanvasElement {
  const [a, b] = BODY[t.shape].size, w = 720, h = Math.round((w * b) / a), c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d')!, ink = light ? '#14151c' : '#ffffff', fit = (text: string, font: (px: number) => string, px: number, most: number) => { let s = px; for (; s > 14; s -= 2) { x.font = font(s); if (x.measureText(text).width <= most) break; } return s; };
  x.textAlign = 'center'; x.fillStyle = ink; x.textBaseline = 'alphabetic';
  if (t.shape === 'plate') {
    fit(t.title, (s) => `400 ${s}px "Libre Caslon Text", Georgia, serif`, h * 0.42, w * 0.84);
    x.fillText(t.title, w / 2, h * 0.52);
    fit(t.line, (s) => `500 ${s}px Archivo, sans-serif`, h * 0.13, w * 0.8);
    x.fillText(t.line, w / 2, h * 0.76);
    return c;
  }
  const lines = wrap(t.title), size = Math.min(...lines.map((l) => fit(l, (s) => `400 ${s}px "Libre Caslon Display", Georgia, serif`, w * 0.15, w * 0.72))), top = h * (t.shape === 'arch' ? 0.4 : 0.34);
  if (t.note) { fit(t.note, (s) => `400 ${s}px "Libre Caslon Text", Georgia, serif`, w * 0.065, w * 0.6); x.fillText(t.note, w / 2, top - size * 1.05); }
  x.font = `400 ${size}px "Libre Caslon Display", Georgia, serif`;
  lines.forEach((l, i) => x.fillText(l, w / 2, top + i * size * 1.06));
  const words = wrap(t.line, 24);
  words.forEach((l, i) => { fit(l, (s) => `italic 400 ${s}px "Libre Caslon Text", Georgia, serif`, w * 0.058, w * 0.72); x.fillText(l, w / 2, top + lines.length * size * 1.06 + i * w * 0.075); });
  x.font = `600 ${w * 0.04}px Archivo, sans-serif`;
  x.fillText('BRANDT & CRUZ', w / 2, h * 0.88);
  return c;
}
const wrap = (s: string, max = 13): string[] => { const out: string[] = []; for (const p of s.split(' ')) { const l = out[out.length - 1]; if (l && `${l} ${p}`.length <= max) out[out.length - 1] = `${l} ${p}`; else out.push(p); } return out.slice(0, 3); };

export function Glass({ toy, width = 220, height = 240, field }: { toy: Pick<Toy, 'shape' | 'title' | 'line' | 'note' | 'tint' | 'seed'>; width?: number; height?: number; /** The color behind it, which the glass bends. */ field: string }) {
  const ref = useRef<HTMLCanvasElement>(null), still = useStill(), dark = useMedia('(prefers-color-scheme: dark)'), rest = ((toy.seed % 7) - 3) * 0.07 - 0.34, turn = useRef(rest), tip = useRef(0), [fonts, loaded] = useState(false), [works] = useState(canDraw);
  const sheet = useMemo(() => (works ? label(toy, isLight(field)) : null), [toy.title, toy.line, toy.note, toy.shape, field, fonts, works]);
  const look = useMemo((): Look => ({ shape: toy.shape, ...BODY[toy.shape], tint: TINTS[toy.tint % TINTS.length], field: rgb(field) }), [toy.shape, toy.tint, field, dark]);
  const draw = (fine: boolean) => { if (ref.current && sheet) drawToy(ref.current, look, sheet, turn.current, tip.current, fine); };
  useEffect(() => { void Promise.all(['400 40px "Libre Caslon Display"', '400 40px "Libre Caslon Text"', 'italic 400 40px "Libre Caslon Text"'].map((f) => document.fonts?.load(f))).then(() => loaded(true), () => {}); }, []);
  useLayoutEffect(() => draw(true), [sheet, look, width, height]);
  // Follows the pointer while it is over the toy, then swings back.
  useEffect(() => {
    const el = ref.current;
    if (!el || !works || still) return;
    let goal = [rest, 0], frame = 0, last = 0;
    const step = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016), k = 1 - Math.exp(-dt * 7);
      last = t;
      turn.current += (goal[0] - turn.current) * k; tip.current += (goal[1] - tip.current) * k;
      const near = Math.abs(goal[0] - turn.current) + Math.abs(goal[1] - tip.current) < 0.004;
      draw(near);
      frame = near ? 0 : requestAnimationFrame(step);
    };
    const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } };
    const move = (e: PointerEvent) => { const b = el.getBoundingClientRect(); goal = [clamp(((e.clientX - b.left) / b.width - 0.5) * 1.5, -0.8, 0.8), clamp(((e.clientY - b.top) / b.height - 0.5) * 0.5, -0.25, 0.25)]; wake(); };
    const leave = () => { goal = [rest, 0]; wake(); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('pointercancel', leave);
    return () => { cancelAnimationFrame(frame); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); el.removeEventListener('pointercancel', leave); };
  }, [sheet, look, works, still]);
  const scale = Math.min(2, typeof devicePixelRatio === 'number' ? devicePixelRatio : 1), alt = `${toy.title}. ${toy.line}`;
  if (!works) return <div class={`glass-plain glass-${toy.shape}`} style={{ inlineSize: `${width * 0.8}px` }} role="img" aria-label={alt}><strong>{toy.title}</strong><span>{toy.line}</span></div>;
  return <canvas ref={ref} class="glass" width={Math.round(width * scale)} height={Math.round(height * scale)} style={{ inlineSize: `${width}px`, maxInlineSize: '100%', blockSize: 'auto', aspectRatio: `${width} / ${height}` }} role="img" aria-label={alt} />;
}
