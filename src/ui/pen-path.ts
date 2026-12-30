/** Marks that look drawn by hand. Same seed, same wobble, so a mark does not jump when the page redraws. */
import { Rng } from '~/core/rng';

type P = [x: number, y: number];

/** A smooth line through the points. */
function through(ps: P[]): string {
  const f = (n: number) => n.toFixed(1);
  let d = `M${f(ps[0][0])} ${f(ps[0][1])}`;
  for (let i = 0; i < ps.length - 1; i++) {
    const a = ps[Math.max(0, i - 1)], b = ps[i], c = ps[i + 1], e = ps[Math.min(ps.length - 1, i + 2)];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d;
}

export type PenKind = 'strike' | 'circle' | 'under' | 'tick' | 'cross' | 'bracket' | 'caret';

/** The path for a mark that covers a box `w` by `h`, in pixels. It may run a little outside. */
export function penPath(kind: PenKind, w: number, h: number, seed: number): string {
  const r = new Rng(`pen${kind}${seed}`), j = (n: number) => (r.next() - 0.5) * 2 * n;
  switch (kind) {
    case 'strike': {
      const y = h * 0.54, tilt = -h * 0.1 + j(h * 0.06);
      return through([[-3 + j(2), y - tilt], [w * 0.3, y - tilt * 0.4 + j(1.4)], [w * 0.66, y + tilt * 0.3 + j(1.4)], [w + 4 + j(2), y + tilt]]);
    }
    case 'under': {
      const y = h + 1;
      return through([[-1, y + j(1)], [w * 0.35, y + 1.6 + j(1)], [w * 0.7, y + j(1)], [w + 2, y - 0.6 + j(1)]]);
    }
    case 'circle': {
      // Goes round a little more than once, the way a hand does, and does not quite meet itself.
      const cx = w / 2, cy = h / 2, rx = w / 2 + Math.min(12, 5 + h * 0.14), ry = h / 2 + Math.min(9, 3 + h * 0.12), ps: P[] = [], from = -2.3 + j(0.2), turns = 2 * Math.PI * 1.09, n = 13;
      for (let i = 0; i <= n; i++) {
        const t = from + (turns * i) / n, grow = 0.965 + (0.07 * i) / n, sq = 0.12 * Math.sin(2 * t) ** 2; // flattened a little so that it follows the words
        ps.push([cx + Math.cos(t) * rx * (grow + sq) + j(1.2), cy + Math.sin(t) * ry * (grow + sq * 0.5) + j(1)]);
      }
      return through(ps);
    }
    case 'tick': return through([[w * 0.08, h * 0.56 + j(0.6)], [w * 0.2, h * 0.68], [w * 0.36 + j(0.5), h * 0.92], [w * 0.6, h * 0.48], [w * 0.98 + j(0.8), h * 0.06]]);
    case 'cross': return through([[w * 0.12, h * 0.14 + j(1)], [w * 0.5, h * 0.5 + j(0.8)], [w * 0.88, h * 0.9]]) + through([[w * 0.86 + j(1), h * 0.1], [w * 0.48, h * 0.52], [w * 0.1, h * 0.88 + j(1)]]);
    case 'bracket': return through([[w * 0.9, 1 + j(1)], [w * 0.32, h * 0.03 + 2], [w * 0.24 + j(1), h * 0.3], [w * 0.2, h * 0.7], [w * 0.34, h * 0.98 - 2], [w * 0.94, h - 1 + j(1)]]);
    case 'caret': return through([[0, h], [w * 0.5, h * 0.05 + j(0.6)], [w, h * 0.94]]);
  }
}
