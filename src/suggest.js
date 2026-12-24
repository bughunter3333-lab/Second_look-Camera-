// Finds what stands out from its surroundings, then scores frames around it:
// keep the subject whole, near a third, and leave out empty space. Best first.
export function suggest(px, w, h) {
  const W = 48, H = 64, C = [0, 1, 2].map(() => new Float32Array(W * H));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = x * w / W | 0, x1 = Math.max(x0 + 1, (x + 1) * w / W | 0), y0 = y * h / H | 0, y1 = Math.max(y0 + 1, (y + 1) * h / H | 0);
    let r = 0, g = 0, b = 0, n = 0;
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const o = (j * w + i) * 4; r += px[o]; g += px[o + 1]; b += px[o + 2]; n++; }
    r /= n; g /= n; b /= n; const o = y * W + x;
    C[0][o] = (r + g + b) / 3; C[1][o] = (r - g) * 1.2; C[2][o] = (r + g) / 2 - b;
  }
  const integral = a => { const I = new Float64Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) for (let x = 0, t = 0; x < W; x++) { t += a[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + t; } return I; };
  const sum = (I, x0, y0, x1, y1) => { x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(H, y1); const k = W + 1; return x1 <= x0 || y1 <= y0 ? [0, 0] : [I[y1 * k + x1] - I[y0 * k + x1] - I[y1 * k + x0] + I[y0 * k + x0], (x1 - x0) * (y1 - y0)]; };
  const S = new Float32Array(W * H);
  for (const c of C) { const I = integral(c);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (const [a, b] of [[1, 7], [3, 14]]) {
      const [p, n] = sum(I, x - a, y - a, x + a + 1, y + a + 1), [q, m] = sum(I, x - b, y - b, x + b + 1, y + b + 1);
      S[y * W + x] += Math.abs(p / n - q / m);
    } }
  let max = 0, mean = 0; for (const v of S) { max = Math.max(max, v); mean += v / S.length; }
  if (max < 6) return [{ cx: .5, cy: .5, s: .62, plain: true }];
  const T = mean + (max - mean) * .25; let total = 0;
  for (let i = 0; i < S.length; i++) { S[i] = S[i] > T ? (S[i] - T) / (max - T) : 0; total += S[i]; }
  const X = S.map((v, i) => v * (i % W + .5)), Y = S.map((v, i) => v * ((i / W | 0) + .5)), [I, IX, IY] = [S, X, Y].map(integral), all = [];
  for (const s of [.3, .38, .48, .6, .74]) { const bw = Math.round(s * W), bh = Math.round(s * H);
    for (let y = 1; y + bh < H; y += 2) for (let x = 1; x + bw < W; x += 2) {
      const [m] = sum(I, x, y, x + bw, y + bh); if (m < total * .12) continue;
      const mx = (sum(IX, x, y, x + bw, y + bh)[0] / m - x) / bw, my = (sum(IY, x, y, x + bw, y + bh)[0] / m - y) / bh;
      const third = v => Math.min(Math.abs(v - 1 / 3), Math.abs(v - 2 / 3), Math.abs(v - .5) + .05);
      const inner = sum(I, x + 2, y + 2, x + bw - 2, y + bh - 2)[0], cut = (sum(I, x - 1, y - 1, x + bw + 1, y + bh + 1)[0] - inner) / m;
      const fill = Math.min(1, m / (bw * bh) / .16);
      all.push({ cx: (x + bw / 2) / W, cy: (y + bh / 2) / H, s, v: 1.5 * m / total + 1.1 * fill - 3 * cut - 1.6 * (third(mx) + third(my)) });
    } }
  all.sort((a, b) => b.v - a.v);
  const out = []; for (const b of all) { if (out.every(o => Math.hypot(o.cx - b.cx, o.cy - b.cy) > .2 || Math.abs(o.s - b.s) > .25)) out.push({ cx: b.cx, cy: b.cy, s: b.s }); if (out.length > 2) break; }
  return out.length ? out : [{ cx: .5, cy: .5, s: .62 }];
}
