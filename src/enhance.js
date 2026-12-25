// The clean-up step: balances light the way an editor would, then sharpens. o: auto 0..1, bright -1..1, warm -1..1, sharp 0..1
export function enhance(px, w, h, o = {}) {
  const auto = o.auto ?? 0, bright = o.bright ?? 0, warm = o.warm ?? 0, sharp = o.sharp ?? 0; if (!auto && !bright && !warm && !sharp) return px;
  const n = w * h, L = new Uint8Array(n); for (let i = 0, j = 0; j < n; i += 4, j++) L[j] = (px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8;
  // What the picture needs
  const H = new Uint32Array(256), step = Math.max(1, n / 60000 | 0); let c = 0, sr = 0, sg = 0, sb = 0, sn = 1; for (let j = 0; j < n; j += step) { H[L[j]]++; c++; const i = j * 4, a = Math.max(px[i], px[i + 1], px[i + 2]), b = Math.min(px[i], px[i + 1], px[i + 2]); if (L[j] > 40 && L[j] < 235 && a - b < 46) { sr += px[i]; sg += px[i + 1]; sb += px[i + 2]; sn++; } }
  const pct = q => { let t = 0, k = 0; while (k < 255 && (t += H[k]) < c * q) k++; return k; }, lo = Math.min(26, pct(.004)) * auto * .85, hi = 255 - (255 - Math.max(205, pct(.996))) * auto * .85, mid = Math.min(.98, Math.max(.02, (pct(.5) - lo) / (hi - lo)));
  const want = .44 + (mid - .44) * .55, gamma = 1 + (Math.min(1.06, Math.max(.68, Math.log(want) / Math.log(mid))) - 1) * auto, dark = Math.min(1, (() => { let t = 0; for (let k = 0; k < 60; k++) t += H[k]; return t / c; })() * 2.6) * auto, light = Math.min(1, (() => { let t = 0; for (let k = 215; k < 256; k++) t += H[k]; return t / c; })() * 2.6) * auto;
  // Gentle colour cast fix, only from near-grey areas, and only part of the way
  const trust = Math.min(1, sn / c * 5) * auto * .45, m = (sr + sg + sb) / 3 / sn || 1, lim = v => Math.min(1.09, Math.max(.92, v)), gain = v => 1 + (lim(m / (v / sn || 1)) - 1) * trust, wr = gain(sr) * (1 + warm * .13), wg = gain(sg) * (1 + warm * .015), wb = gain(sb) * (1 - warm * .15);
  // Large-scale light map that follows edges (guided filter at low resolution), so lifting shadows leaves no halos
  const W = 160, K = Math.max(8, Math.round(W * h / w)), I = new Float32Array(W * K); for (let y = 0; y < K; y++) for (let x = 0; x < W; x++) { let t = 0; const x0 = x * w / W, y0 = y * h / K, dx = w / W / 4, dy = h / K / 4; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) t += L[Math.min(h - 1, (y0 + (a + .5) * dy) | 0) * w + Math.min(w - 1, (x0 + (b + .5) * dx) | 0)]; I[y * W + x] = t / 16 / 255; }
  const box = f => { const R = 9, S = new Float64Array((W + 1) * (K + 1)), out = new Float32Array(W * K); for (let y = 0; y < K; y++) for (let x = 0, t = 0; x < W; x++) { t += f[y * W + x]; S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + t; } for (let y = 0; y < K; y++) for (let x = 0; x < W; x++) { const a = Math.max(0, x - R), b = Math.min(W, x + R + 1), p = Math.max(0, y - R), q = Math.min(K, y + R + 1); out[y * W + x] = (S[q * (W + 1) + b] - S[p * (W + 1) + b] - S[q * (W + 1) + a] + S[p * (W + 1) + a]) / ((b - a) * (q - p)); } return out; };
  const M = box(I), Q = box(I.map(v => v * v)), A = M.map((v, i) => { const s = Math.max(0, Q[i] - v * v); return s / (s + .006); }), B = M.map((v, i) => v * (1 - A[i])), SA = box(A), SB = box(B);
  const ex = 2 ** (bright * .9), tone = new Float32Array(1025); for (let i = 0; i <= 1024; i++) { let v = i / 1024; v = Math.min(1, Math.max(0, (v * 255 - lo) / (hi - lo))) ** gamma; v += dark * 1.25 * v * (1 - v) ** 3 - light * .85 * v ** 3 * (1 - v); if (bright) v = bright > 0 ? 1 - (1 - v) ** ex : v ** (1 / ex); tone[i] = v; }
  const clar = 1 + .22 * auto, vib = 1 + .1 * auto, sh = sharp * 1.5;
  for (let y = 0, j = 0; y < h; y++) {
    const gy = Math.min(K - 1.001, Math.max(0, (y + .5) * K / h - .5)), y0 = gy | 0, v = gy - y0, r0 = y0 * W, r1 = r0 + W, up = y ? -w : 0, dn = y < h - 1 ? w : 0;
    for (let x = 0; x < w; x++, j++) {
      const gx = Math.min(W - 1.001, Math.max(0, (x + .5) * W / w - .5)), x0 = gx | 0, u = gx - x0, p = (1 - u) * (1 - v), q = u * (1 - v), r = (1 - u) * v, s = u * v, l = L[j] / 255, base = Math.min(1, Math.max(0, (SA[r0 + x0] * p + SA[r0 + x0 + 1] * q + SA[r1 + x0] * r + SA[r1 + x0 + 1] * s) * l + SB[r0 + x0] * p + SB[r0 + x0 + 1] * q + SB[r1 + x0] * r + SB[r1 + x0 + 1] * s));
      const t0 = tone[(base * 1024) | 0], slope = base > .02 ? Math.min(1.9, t0 / base) : 1; let nl = t0 + (l - base) * clar * (.5 + .5 * slope);
      if (sh) { const le = x ? -1 : 0, ri = x < w - 1 ? 1 : 0, d = L[j] - (4 * L[j] + 2 * (L[j + le] + L[j + ri] + L[j + up] + L[j + dn]) + L[j + up + le] + L[j + up + ri] + L[j + dn + le] + L[j + dn + ri]) / 16, a = Math.abs(d) - 1.2; if (a > 0) nl += Math.min(22, a * sh) * (d > 0 ? 1 : -1) / 255; }
      nl = nl < 0 ? 0 : nl > 1 ? 1 : nl; const i = j * 4, k = Math.min(3, nl / (l > .035 ? l : .035)); let R = px[i] * k * wr, G = px[i + 1] * k * wg, Z = px[i + 2] * k * wb; const g = L[j] * k, vb = k > 1.15 ? Math.max(.78, vib - .2 * (k - 1.15)) : vib; R = g + (R - g) * vb; G = g + (G - g) * vb; Z = g + (Z - g) * vb;
      // Keep the hue when a colour would clip
      const top = R > G ? (R > Z ? R : Z) : (G > Z ? G : Z); if (top > 255 && top > g) { const f = Math.max(0, (255 - g) / (top - g)); R = g + (R - g) * f; G = g + (G - g) * f; Z = g + (Z - g) * f; }
      px[i] = R; px[i + 1] = G; px[i + 2] = Z;
    }
  }
  return px;
}
// One plain sentence about the light, or '' when it is fine. g: small greyscale view.
export function lightTip(g) { let s = 0, hot = 0, low = 0; for (const v of g) { s += v; if (v > 250) hot++; if (v < 28) low++; } const n = g.length; s /= n; return s < 38 ? 'Very dark. Find more light, or hold very still.' : hot / n > .16 && low / n > .22 ? 'Bright light behind. Try facing the other way.' : hot / n > .22 ? 'Too bright in places. Tap the bright part.' : ''; }
