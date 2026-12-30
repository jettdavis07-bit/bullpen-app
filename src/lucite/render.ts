/** Turns a deal toy into a picture. One graphics context is shared by every toy, because browsers only allow a few. */
import { VERTEX, FRAGMENT } from './shader';

export type Shape = 'plate' | 'arch' | 'block' | 'hex' | 'wedge' | 'disc';
export type Color = [number, number, number];
export interface Look { shape: Shape; /** Half width, half height, half depth. */ size: Color; round: number; /** What the acrylic takes out of the light, per unit of depth. */ tint: Color; field: Color; core?: [z: number, y: number, w: number, h: number]; coreColor?: Color; labelZ?: number }

const SHAPES: Record<Shape, number> = { plate: 0, block: 0, arch: 1, hex: 2, wedge: 3, disc: 4 };
interface Machine { gl: WebGL2RenderingContext; canvas: HTMLCanvasElement; at(name: string): WebGLUniformLocation | null }
let machine: Machine | null | undefined;

function start(): Machine | null {
  if (machine !== undefined) return machine;
  machine = null;
  try {
    const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    if (!gl) return null;
    const make = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, make(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    gl.useProgram(p);
    const known = new Map<string, WebGLUniformLocation | null>();
    canvas.addEventListener('webglcontextlost', () => { machine = undefined; });
    machine = { gl, canvas, at: (n) => { if (!known.has(n)) known.set(n, gl.getUniformLocation(p, n)); return known.get(n)!; } };
  } catch { machine = null; }
  return machine;
}
export const canDraw = (): boolean => !!start();

const labels = new WeakMap<TexImageSource & object, WebGLTexture>();
/** Draws into `to`. `turn` is left and right, `tip` is forward and back, in radians. Returns false when this browser cannot. */
export function drawToy(to: HTMLCanvasElement, look: Look, label: HTMLCanvasElement, turn: number, tip: number, fine: boolean): boolean {
  const m = start(), out = to.getContext('2d');
  if (!m || !out) return false;
  const { gl, canvas, at } = m, w = to.width, h = to.height;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const cy = Math.cos(turn), sy = Math.sin(turn), cx = Math.cos(tip), sx = Math.sin(tip);
  gl.viewport(0, 0, w, h);
  gl.uniform2f(at('uRes'), w, h);
  gl.uniformMatrix3fv(at('uRot'), false, [cy, 0, -sy, sy * sx, cx, cy * sx, sy * cx, -sx, cy * cx]);
  gl.uniform1i(at('uShape'), SHAPES[look.shape]);
  gl.uniform3fv(at('uSize'), look.size);
  gl.uniform1f(at('uRound'), look.round);
  gl.uniform3fv(at('uTint'), look.tint);
  gl.uniform3fv(at('uField'), look.field);
  gl.uniform1f(at('uLabelZ'), look.labelZ ?? 0);
  gl.uniform1i(at('uAA'), fine ? 2 : 1);
  gl.uniform4fv(at('uCore'), look.core ?? [0, 0, 0, 0]);
  gl.uniform3fv(at('uCoreCol'), look.coreColor ?? [1, 1, 1]);
  gl.uniform1f(at('uCamY'), 1.1);
  // Fill the canvas whatever its shape, with room for the shadow.
  gl.uniform1f(at('uZoom'), Math.min(((w / h) * 5.1) / (look.size[0] + 0.24), 4.9 / (look.size[1] + 0.22)));
  let t = labels.get(label);
  if (!t) {
    t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, label);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    labels.set(label, t);
  }
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  out.clearRect(0, 0, w, h);
  out.drawImage(canvas, 0, 0);
  return true;
}
