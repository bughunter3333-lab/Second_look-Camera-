// c contrast, f faded blacks, s saturation, lo/hi tint of shadows and highlights, h glow round bright areas
export const LOOKS = [
  { id: 'tea', name: 'Tea stall', c: 1.08, f: 14, s: 1.05, lo: [6, -2, -14], hi: [16, 6, -18], h: .5 },
  { id: 'monsoon', name: 'Monsoon', c: .92, f: 24, s: .78, lo: [-10, 4, 12], hi: [-6, 5, 4], h: .2 },
  { id: 'ferry', name: 'Last ferry', c: 1.12, f: 10, s: 1.12, lo: [-14, 2, 20], hi: [22, 2, -16], h: .6 },
  { id: 'mango', name: 'Mango day', c: 1.04, f: 8, s: 1.32, lo: [4, 2, -8], hi: [10, 8, -14], h: .3 },
  { id: 'tram', name: 'Night tram', c: 1.22, f: 4, s: .92, lo: [-12, 10, 10], hi: [12, 4, 8], h: .9 },
  { id: 'news', name: 'Newsprint', c: 1.24, f: 16, s: 0, lo: [2, 1, 0], hi: [5, 3, -4], h: .25 }
];
export function applyLook(px, w, h, id, o = {}) {
  const L = LOOKS.find(l => l.id === id), k = o.strength ?? 1; if (!L || k <= 0) return px;
  const grain = (o.grain ?? .5) * 34 * k, leak = (o.leak ?? 0) * k, seed = o.seed ?? 1;
  // Bright areas, shrunk and blurred, for the glow
  const gw = 96, gh = Math.max(1, Math.round(96 * h / w)); let G = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = ((y + .5) * h / gh | 0) * w + ((x + .5) * w / gw | 0) << 2; G[y * gw + x] = Math.max(0, (px[i] + px[i + 1] + px[i + 2]) / 3 - 190) / 65; }
  for (let p = 0; p < 4; p++) { const B = new Float32Array(G.length), d = p % 2 ? gw : 1; for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let t = 0, n = 0; for (let j = -2; j <= 2; j++) { const a = d === 1 ? x + j : x, b = d === 1 ? y : y + j; if (a >= 0 && b >= 0 && a < gw && b < gh) { t += G[b * gw + a]; n++; } } B[y * gw + x] = t / n; } G = B; }
  const curve = new Float32Array(256); for (let i = 0; i < 256; i++) { const v = i / 255, e = v * v * (3 - 2 * v); curve[i] = L.f + (255 - L.f * 1.4) * (v + (e - v) * (L.c - 1) * 2.6); }
  const N = 256, noise = new Float32Array(N * N); let r = (seed * 48271) % 2147483647 || 1; const rnd = () => (r = r * 48271 % 2147483647) / 2147483647; for (let i = 0; i < noise.length; i++) noise[i] = rnd() + rnd() + rnd() - 1.5;
  const gs = Math.max(1, w / 1000), side = rnd() < .5 ? 0 : 1, ly = .2 + rnd() * .6;
  for (let y = 0; y < h; y++) {
    const gy = Math.min(gh - 1.001, Math.max(0, (y + .5) * gh / h - .5)), y0 = gy | 0, v = gy - y0, y1 = Math.min(gh - 1, y0 + 1), ny = ((y / gs | 0) & 255) * N;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, R = px[i], Gr = px[i + 1], B = px[i + 2], lum = .3 * R + .59 * Gr + .11 * B, t = lum / 255;
      const gx = Math.min(gw - 1.001, Math.max(0, (x + .5) * gw / w - .5)), x0 = gx | 0, u = gx - x0, x1 = Math.min(gw - 1, x0 + 1);
      const glow = ((G[y0 * gw + x0] * (1 - u) + G[y0 * gw + x1] * u) * (1 - v) + (G[y1 * gw + x0] * (1 - u) + G[y1 * gw + x1] * u) * v) * L.h * 70 * (1 - t * .7);
      const n = noise[ny + ((x / gs | 0) & 255)] * grain * (1 - Math.abs(t - .45));
      let q = 0; if (leak) { const a = side ? 1 - x / w : x / w, b = y / h - ly; q = leak * Math.exp(-(a * a * 14 + b * b * 9)); }
      let z, add = 1 - t; const mix = k < 1 ? k : 1;
      const leakTo = (v, hot) => q ? 255 - (255 - (v < 0 ? 0 : v > 255 ? 255 : v)) * (1 - q * hot / 255) : v;
      z = lum + (R - lum) * L.s; z = leakTo(curve[z < 0 ? 0 : z > 255 ? 255 : z | 0] + L.lo[0] * add + L.hi[0] * t + glow + n, 255); px[i] = R + (z - R) * mix;
      z = lum + (Gr - lum) * L.s; z = leakTo(curve[z < 0 ? 0 : z > 255 ? 255 : z | 0] + L.lo[1] * add + L.hi[1] * t + glow * .28 + n, 118); px[i + 1] = Gr + (z - Gr) * mix;
      z = lum + (B - lum) * L.s; z = leakTo(curve[z < 0 ? 0 : z > 255 ? 255 : z | 0] + L.lo[2] * add + L.hi[2] * t + glow * .08 + n, 40); px[i + 2] = B + (z - B) * mix;
    }
  }
  return px;
}
