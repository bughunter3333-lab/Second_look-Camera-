// Background blur and subject-aware shapes, from the subject map (N x N, 0..1) of the finished photo.
const boxBlur = (f, w, h, R) => { const k = w + 1, S = new Float64Array(k * (h + 1)), out = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0, t = 0; x < w; x++) { t += f[y * w + x]; S[(y + 1) * k + x + 1] = S[y * k + x + 1] + t; } for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = Math.max(0, x - R), b = Math.min(w, x + R + 1), p = Math.max(0, y - R), q = Math.min(h, y + R + 1); out[y * w + x] = (S[q * k + b] - S[p * k + b] - S[q * k + a] + S[p * k + a]) / ((b - a) * (q - p)); } return out; };
// Fits the soft map to the real edges in the picture (guided filter). grey is w x h, 0..255. Null when there is no clear subject.
export function subjectMask(map, N, grey, w, h) {
  const m = new Float32Array(w * h); let area = 0, peak = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const gx = Math.min(N - 1.001, Math.max(0, (x + .5) * N / w - .5)), gy = Math.min(N - 1.001, Math.max(0, (y + .5) * N / h - .5)), i = gx | 0, j = gy | 0, u = gx - i, v = gy - j, o = j * N + i, q = (map[o] * (1 - u) + map[o + 1] * u) * (1 - v) + (map[o + N] * (1 - u) + map[o + N + 1] * u) * v; m[y * w + x] = q; area += q > .5; if (q > peak) peak = q; }
  area /= w * h; if (peak < .6 || area < .015 || area > .85) return null;
  const I = Float32Array.from(grey, v => v / 255), R = Math.max(3, w / 60 | 0), mI = boxBlur(I, w, h, R), mP = boxBlur(m, w, h, R), cII = boxBlur(I.map(v => v * v), w, h, R), cIP = boxBlur(I.map((v, i) => v * m[i]), w, h, R), a = mI.map((v, i) => (cIP[i] - v * mP[i]) / (cII[i] - v * v + .002)), b = mP.map((v, i) => v - a[i] * mI[i]), A = boxBlur(a, w, h, R), B = boxBlur(b, w, h, R);
  let sx = 0, sy = 0, t = 0, top = h, low = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, q = A[i] * I[i] + B[i], e = Math.min(1, Math.max(0, (q - .25) / .5)); m[i] = e * e * (3 - 2 * e); if (m[i] > .5) { sx += x; sy += y; t++; if (y < top) top = y; low = y; } }
  return t ? { m, w, h, cx: (sx / t + .5) / w, cy: (sy / t + .5) / h, top: top / h, low: (low + 1) / h } : null;
}
// The largest part of a photo (aspect full) with the wanted aspect, placed round the subject. Fractions of the photo.
export function shapeBox(full, want, s) {
  const w = Math.min(1, want / full), h = Math.min(1, full / want), lim = (v, q) => Math.min(1 - q, Math.max(0, v)); let y = (s ? s.cy : .5) - h / 2;
  if (s && h < 1) { if (s.low - s.top <= h * .92) y = Math.min(s.top - h * .06, Math.max(y, s.low - h * .98)); else y = s.top - h * .06; } // never cut the head to keep the feet
  return { x: lim((s ? s.cx : .5) - w / 2, w), y: lim(y, h), w, h };
}
// Blurs everything but the subject. mask is mw x mh and covers the same picture. Colours of the subject are kept out of the blur, so no halo.
export function blurBehind(px, w, h, mask, mw, mh, amount) {
  if (amount <= 0) return px; const W = Math.min(480, w), H = Math.round(W * h / w), n = W * H, C = [0, 1, 2].map(() => new Float32Array(n)), K = new Float32Array(n);
  const at = (u, v) => { const x = Math.min(mw - 1.001, Math.max(0, u * mw - .5)), y = Math.min(mh - 1.001, Math.max(0, v * mh - .5)), i = x | 0, j = y | 0, a = x - i, b = y - j, o = j * mw + i; return (mask[o] * (1 - a) + mask[o + 1] * a) * (1 - b) + (mask[o + mw] * (1 - a) + mask[o + mw + 1] * a) * b; };
  const st = w / W, q = Math.max(1, Math.min(4, st | 0));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let r = 0, g = 0, b = 0; for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const o = (Math.min(h - 1, (y + (j + .5) / q) * h / H | 0) * w + Math.min(w - 1, (x + (i + .5) / q) * st | 0)) * 4; r += px[o]; g += px[o + 1]; b += px[o + 2]; } const k = (1 - at((x + .5) / W, (y + .5) / H)) ** 2 + 1e-4, i = y * W + x, L = (r + g + b) / (765 * q * q), e = k * (1 + 2.5 * L ** 4); K[i] = e; C[0][i] = r / q / q * e; C[1][i] = g / q / q * e; C[2][i] = b / q / q * e; } // bright points count more, as in a real lens
  const R = Math.max(1, Math.round(amount * W * .022)), blur = f => { for (let i = 0; i < 3; i++) f = boxBlur(f, W, H, R); return f; }, k = blur(K), B = C.map(c => blur(c).map((v, i) => v / k[i]));
  for (let y = 0; y < h; y++) { const gy = Math.min(H - 1.001, Math.max(0, (y + .5) * H / h - .5)), j = gy | 0, v = gy - j; for (let x = 0; x < w; x++) { const m = at((x + .5) / w, (y + .5) / h); if (m > .995) continue; const gx = Math.min(W - 1.001, Math.max(0, (x + .5) * W / w - .5)), i = gx | 0, u = gx - i, a = j * W + i, p = (1 - u) * (1 - v), s = u * (1 - v), r = (1 - u) * v, t = u * v, o = (y * w + x) * 4; for (let c = 0; c < 3; c++) { const f = B[c]; px[o + c] = px[o + c] * m + (f[a] * p + f[a + 1] * s + f[a + W] * r + f[a + W + 1] * t) * (1 - m); } } }
  return px;
}
