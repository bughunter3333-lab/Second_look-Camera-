// Checks on a finished photo, from a small grey copy (0..255): is it soft, and is it tilted?

// How blurred each textured tile is, 0 sharp .. 1 blurred. Blurring a picture again changes a sharp one a lot and a soft one very little.
function tiles(g, w, h, nx = 6, ny = 8) {
  const R = 4, out = [], line = (n, step, at) => { const d = new Float32Array(n), b = new Float32Array(n); let s = 0; for (let k = -R; k <= R; k++) s += g[at + Math.min(n - 1, Math.max(0, k)) * step]; for (let i = 0; i < n; i++) { b[i] = s / 9; s += g[at + Math.min(n - 1, i + R + 1) * step] - g[at + Math.max(0, i - R) * step]; } for (let i = 1; i < n; i++) { d[i] = Math.abs(g[at + i * step] - g[at + (i - 1) * step]); b[i - 1] = Math.max(0, d[i] - Math.abs(b[i] - b[i - 1])); } return [d, b]; };
  const F = [0, 1].map(() => new Float32Array(nx * ny)), V = [0, 1].map(() => new Float32Array(nx * ny)), tx = i => Math.min(nx - 1, i * nx / w | 0), ty = i => Math.min(ny - 1, i * ny / h | 0);
  for (let y = 0; y < h; y++) { const [d, v] = line(w, 1, y * w), t = ty(y) * nx; for (let x = 1; x < w; x++) { F[0][t + tx(x)] += d[x]; V[0][t + tx(x)] += v[x - 1]; } }
  for (let x = 0; x < w; x++) { const [d, v] = line(h, w, x), t = tx(x); for (let y = 1; y < h; y++) { F[1][ty(y) * nx + t] += d[y]; V[1][ty(y) * nx + t] += v[y - 1]; } }
  const area = w * h / (nx * ny); for (let i = 0; i < nx * ny; i++) { const q = [0, 1].filter(k => F[k][i] / area > .9).map(k => 1 - V[k][i] / F[k][i]); if (q.length) out.push({ x: (i % nx + .5) / nx, y: ((i / nx | 0) + .5) / ny, blur: Math.max(...q) }); }
  return out;
}
const low = (a, q) => a.length ? a.map(t => t.blur).sort((p, r) => p - r)[Math.min(a.length - 1, a.length * q | 0)] : null;
// Judged by the sharpest parts, so a soft background on its own is never called a blurry photo. null: not enough detail to tell.
export function softness(g, w, h) { const t = tiles(g, w, h); return t.length < 4 ? null : { blur: low(t, .12), t }; }
// True when the subject is clearly softer than what is around it: the focus landed behind it.
export function missed(s, inside) { if (!s) return false; const a = s.t.filter(t => inside(t.x, t.y)), b = s.t.filter(t => !inside(t.x, t.y)); return a.length > 3 && b.length > 3 && low(a, .2) > .6 && low(b, .2) < low(a, .2) - .17; }

// Tilt of the picture in degrees (positive: turn it clockwise to fix), from its long straight edges. null when there are none to trust.
export function tiltOf(g, w, h) {
  const E = []; for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x, gx = g[i + 1] - g[i - 1] + (g[i + w + 1] - g[i + w - 1] + g[i - w + 1] - g[i - w - 1]) / 2, gy = g[i + w] - g[i - w] + (g[i + w + 1] - g[i - w + 1] + g[i + w - 1] - g[i - w - 1]) / 2, m = Math.hypot(gx, gy); if (m > 24) { const flat = Math.abs(gy) > Math.abs(gx) * 3.7, up = Math.abs(gx) > Math.abs(gy) * 3.7; if (flat || up) E.push([x - w / 2, y - h / 2, Math.min(m, 90), flat]); } }
  if (E.length < w * h * .004) return null; const A = [], D = Math.ceil(Math.hypot(w, h)), S = [];
  for (let a = -12; a <= 12.001; a += .25) { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), H = [new Float32Array(D + 2), new Float32Array(D + 2)]; for (const [x, y, m, flat] of E) { const p = (flat ? y * c - x * s : x * c + y * s) + D / 2, i = p | 0, f = p - i, B = H[flat ? 0 : 1]; B[i] += m * (1 - f); B[i + 1] += m * f; } let t = 0; for (const B of H) for (const v of B) t += v * v; A.push(a); S.push(t); }
  let k = 0; for (let i = 1; i < S.length; i++) if (S[i] > S[k]) k = i; const mid = [...S].sort((a, b) => a - b)[S.length >> 1], off = S.filter((_, i) => Math.abs(A[i] - A[k]) > 2.5), trust = S[k] / Math.max(...off, mid); if (k < 2 || k > S.length - 3) return null;
  const p = S[k - 1], q = S[k + 1]; return { tilt: -(A[k] + .25 * (p - q) / (2 * (p - 2 * S[k] + q) || 1)), trust, peak: S[k] / mid };
}
