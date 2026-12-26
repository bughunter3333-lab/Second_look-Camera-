// Turns a map of the main subject (0..1 per cell, w x h) into frames: keep it whole, leave room above it,
// give it a sensible size, and sit it near the middle or a third. Returns [] when there is no clear subject.
export function frameSubject(map, w, h) {
  let peak = 0; for (const v of map) peak = Math.max(peak, v); if (peak < .5) return [];
  const S = Float32Array.from(map, v => v > .35 ? v : 0), k = w + 1, integral = f => { const I = new Float64Array(k * (h + 1)); for (let y = 0; y < h; y++) for (let x = 0, t = 0; x < w; x++) { t += f(S[y * w + x], x + .5, y + .5); I[(y + 1) * k + x + 1] = I[y * k + x + 1] + t; } return I; };
  const [I, IX, IY] = [v => v, (v, x) => v * x, (v, x, y) => v * y].map(integral), sum = (J, x0, y0, x1, y1) => { x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(w, x1); y1 = Math.min(h, y1); return J[y1 * k + x1] - J[y0 * k + x1] - J[y1 * k + x0] + J[y0 * k + x0]; };
  const total = I[I.length - 1], area = total / (w * h); if (area < .004 || area > .9) return [];
  let head = 0; while (head < h - 1 && sum(I, 0, head, w, head + 1) < 1) head++; // first row of the subject
  const third = v => Math.min(Math.abs(v - 1 / 3), Math.abs(v - .5), Math.abs(v - 2 / 3)), all = [];
  for (const s of [.26, .32, .39, .47, .56, .66, .77, .88]) { const bw = Math.round(s * w), bh = Math.round(s * h);
    for (let y = 0; y + bh <= h; y++) for (let x = 0; x + bw <= w; x++) {
      const m = sum(I, x, y, x + bw, y + bh); if (m < total * .3) continue;
      const mx = (sum(IX, x, y, x + bw, y + bh) / m - x) / bw, my = (sum(IY, x, y, x + bw, y + bh) / m - y) / bh, fill = m / (bw * bh), e = Math.max(1, Math.round(bh * .05)), f = Math.max(1, Math.round(bw * .05));
      // Subject touching a side of the frame, as a share of that side. A side on the edge of the view cannot be helped, so it counts less.
      const top = sum(I, x, y, x + bw, y + e) / (bw * e) * (y ? 1 : .4), low = sum(I, x, y + bh - e, x + bw, y + bh) / (bw * e) * (y + bh < h ? 1 : .3), left = sum(I, x, y, x + f, y + bh) / (bh * f) * (x ? 1 : .4), right = sum(I, x + bw - f, y, x + bw, y + bh) / (bh * f) * (x + bw < w ? 1 : .4);
      const gap = (head - y) / bh, room = Math.min(1, Math.max(0, (.09 - gap) / .09)) * (y ? 1 : .3);
      all.push({ mx, cx: (x + bw / 2) / w, cy: (y + bh / 2) / h, s, v: 2.4 * m / total - 2.6 * top - .8 * room - .7 * low - 1.1 * (left + right) - 1.7 * Math.max(0, .3 - fill) - .5 * Math.max(0, fill - .5) - 1.1 * third(mx) - .9 * Math.max(0, Math.abs(my - .55) - .06) });
    } }
  const why = m => Math.abs(m - .5) < .07 ? 'Why it works: the subject sits in the middle, so the eye goes straight to it.' : Math.min(Math.abs(m - 1 / 3), Math.abs(m - 2 / 3)) < .07 ? 'Why it works: the subject sits a third of the way across, which gives it room.' : 'Why it works: the subject fills more of the picture, with less around it.';
  all.sort((a, b) => b.v - a.v); const out = [];
  for (const b of all) { if (out.length && b.v < all[0].v - 1.2) break; if (out.every(o => Math.hypot(o.cx - b.cx, o.cy - b.cy) > .16 || Math.abs(o.s - b.s) > .18)) out.push({ cx: b.cx, cy: b.cy, s: b.s, why: why(b.mx) }); if (out.length > 2) break; }
  return out;
}
