// Getting more out of the camera: line up several frames so they can be averaged, and find the
// previewed view inside a full-resolution photo. All pictures here are greyscale arrays.
export function shrink(g, w, h) { const W = w >> 1, H = h >> 1, o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * 2 * w + x * 2; o[y * W + x] = (g[i] + g[i + 1] + g[i + w] + g[i + w + 1]) / 4; } return o; }
export function sharpness(g, w, h) { let n = 0, s = 0, q = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]; n++; s += v; q += v * v; } return q / n - (s / n) ** 2; }
const bil = (g, w, h, x, y) => { if (!(x >= 0 && y >= 0 && x < w - 1 && y < h - 1)) return NaN; const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * w + i; return (g[o] * (1 - u) + g[o + 1] * u) * (1 - v) + (g[o + w] * (1 - u) + g[o + w + 1] * u) * v; };
function solve(A, b) { const n = b.length; for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; if (Math.abs(A[p][i]) < 1e-9) return null; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; } } for (let i = n - 1; i >= 0; i--) { for (let c = i + 1; c < n; c++) b[i] -= A[i][c] * b[c]; b[i] /= A[i][i]; } return b; }

// Affine map [a,b,c,d,e,f]: a point (x,y) of ref is at (a x + b y + e, c x + d y + f) in img. Null when they do not match.
export function align(ref, img, w, h) {
  const P = [[ref, img, w, h]]; while (P.at(-1)[2] > 60) { const [r, m, W, H] = P.at(-1); P.push([shrink(r, W, H), shrink(m, W, H), W >> 1, H >> 1]); }
  let M = [1, 0, 0, 1, 0, 0];
  for (let l = P.length - 1; l >= 0; l--) {
    const [T, I, W, H] = P[l], cx = W / 2, cy = H / 2, S = W, st = W > 200 ? 3 : W > 100 ? 2 : 1;
    if (l < P.length - 1) { M[4] = M[4] * 2 + .5 * (1 - M[0] - M[1]) ; M[5] = M[5] * 2 + .5 * (1 - M[2] - M[3]); }
    for (let it = 0; it < (l ? 14 : 8); it++) {
      const A = Array.from({ length: 6 }, () => new Float64Array(6)), b = new Float64Array(6), R = []; let mean = 0;
      for (let y = 2; y < H - 2; y += st) for (let x = 2; x < W - 2; x += st) { const v = bil(I, W, H, M[0] * x + M[1] * y + M[4], M[2] * x + M[3] * y + M[5]); if (v !== v) continue; const i = y * W + x; R.push(x, y, v - T[i], (T[i + 1] - T[i - 1]) / 2, (T[i + W] - T[i - W]) / 2); mean += v - T[i]; }
      const n = R.length / 5; if (n < (W * H) / (st * st) * .4) return null; mean /= n; let dev = 0; for (let k = 2; k < R.length; k += 5) dev += Math.abs(R[k] - mean); dev = 2.5 * dev / n + 1;
      for (let k = 0; k < R.length; k += 5) { const r = R[k + 2] - mean, q = Math.abs(r) < dev ? 1 : dev / Math.abs(r), X = (R[k] - cx) / S, Y = (R[k + 1] - cy) / S, gx = R[k + 3], gy = R[k + 4], J = [gx, gy, gx * X, gx * Y, gy * X, gy * Y]; for (let i = 0; i < 6; i++) { b[i] += q * J[i] * r; for (let j = i; j < 6; j++) A[i][j] += q * J[i] * J[j]; } }
      for (let i = 0; i < 6; i++) { A[i][i] += A[i][i] * 1e-4 + 1e-3; for (let j = 0; j < i; j++) A[i][j] = A[j][i]; }
      const p = solve(A, Array.from(b)); if (!p) return null;
      // Undo the small step on the reference side, then chain it with the map so far.
      const a1 = 1 + p[2] / S, b1 = p[3] / S, c1 = p[4] / S, d1 = 1 + p[5] / S, e1 = p[0] - (p[2] * cx + p[3] * cy) / S, f1 = p[1] - (p[4] * cx + p[5] * cy) / S, D = a1 * d1 - b1 * c1, ia = d1 / D, ib = -b1 / D, ic = -c1 / D, id = a1 / D, ie = -(ia * e1 + ib * f1), jf = -(ic * e1 + id * f1), [a, bb, c, d, e, f] = M;
      M = [a * ia + bb * ic, a * ib + bb * id, c * ia + d * ic, c * ib + d * id, a * ie + bb * jf + e, c * ie + d * jf + f];
      if (Math.abs(p[0]) + Math.abs(p[1]) < .004) break;
    }
  }
  const mx = M[0] * w / 2 + M[1] * h / 2 + M[4] - w / 2, my = M[2] * w / 2 + M[3] * h / 2 + M[5] - h / 2;
  return Math.hypot(mx, my) > w * .12 || Math.abs(M[0] - 1) > .06 || Math.abs(M[3] - 1) > .06 || Math.abs(M[1]) > .06 || Math.abs(M[2]) > .06 ? null : M;
}
// Same map for a picture k times larger, measured from pixel corners as a canvas does.
export const enlarge = ([a, b, c, d, e, f], k) => [a, b, c, d, k * (e + .5 - (a + b) / 2), k * (f + .5 - (c + d) / 2)];

// Averages frames that are already lined up with the first. Pixels that differ too much (something moved) are left out.
export function merge(frames) {
  const base = frames[0], n = base.length, sum = new Uint16Array(n), wt = new Uint8Array(n >> 2); for (let i = 0; i < n; i++) sum[i] = base[i] * 16; wt.fill(16);
  for (const f of frames.slice(1)) {
    const hist = new Uint32Array(256); let c = 0; for (let i = 0; i < n; i += 4 * 37) if (f[i + 3] === 255) { hist[Math.abs(f[i + 1] - base[i + 1])]++; c++; } let k = 0, t = 0; while (t < c / 2 && k < 255) t += hist[k++];
    const lim = 5 + k * 3.6, L2 = lim * lim * 3;
    for (let i = 0, j = 0; i < n; i += 4, j++) { if (f[i + 3] !== 255) continue; const r = f[i] - base[i], g = f[i + 1] - base[i + 1], b = f[i + 2] - base[i + 2], d = r * r + g * g + b * b; if (d >= L2) continue; const q = (16 * (1 - d / L2) + .5) | 0; sum[i] += f[i] * q; sum[i + 1] += f[i + 1] * q; sum[i + 2] += f[i + 2] * q; wt[j] += q; }
  }
  const out = new Uint8ClampedArray(n); for (let i = 0, j = 0; i < n; i += 4, j++) { const q = wt[j]; out[i] = sum[i] / q; out[i + 1] = sum[i + 1] / q; out[i + 2] = sum[i + 2] / q; out[i + 3] = 255; } return out;
}

// Finds where the previewed view (w x h) sits inside a photo that may show more. Returns {x,y,w,h} as fractions, with a score.
export function locate(view, w, h, photo, pw, ph) {
  const pts = (n, m) => { const o = []; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) o.push([(i + .5) / n, (j + .5) / m]); return o; };
  const blur = (g, W, H, r) => { const o = new Float32Array(W * H), t = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let k = -r; k <= r; k++) if (x + k >= 0 && x + k < W) { s += g[y * W + x + k]; n++; } t[y * W + x] = s / n; } for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let k = -r; k <= r; k++) if (y + k >= 0 && y + k < H) { s += t[(y + k) * W + x]; n++; } o[y * W + x] = s / n; } return o; };
  const ncc = (V, F, Q, bx) => { let n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0; for (let k = 0; k < Q.length; k++) { const q = bil(F, pw, ph, (bx.x + Q[k][0] * bx.w) * pw - .5, (bx.y + Q[k][1] * bx.h) * ph - .5); if (q !== q) continue; const v = V[k]; n++; a += v; b += q; aa += v * v; bb += q * q; ab += v * q; } if (n < Q.length * .9) return -1; const va = aa - a * a / n, vb = bb - b * b / n; return va < n || vb < n ? 0 : (ab - a * b / n) / Math.sqrt(va * vb); };
  const at = (g, Q) => Q.map(([u, v]) => bil(g, w, h, Math.min(w - 1.01, Math.max(0, u * w - .5)), Math.min(h - 1.01, Math.max(0, v * h - .5))));
  const asp = (w / h) / (pw / ph), C = pts(12, 16), vb = blur(view, w, h, Math.round(w / 24)), pb = blur(photo, pw, ph, Math.round(pw / 32)), V = at(vb, C), top = [];
  for (let s = .4; s <= 1.001; s *= 1.06) { const bh = s / asp * 1; const H = (s * pw * h / w) / ph; if (H > 1.03) break; for (let y = 0; y <= 1.02 - H; y += .025) for (let x = 0; x <= 1.02 - s; x += .025) { const b = { x: Math.min(x, 1 - s), y: Math.max(0, Math.min(y, 1 - H)), w: s, h: H }; top.push([ncc(V, pb, C, b), b]); } }
  if (!top.length) return null; top.sort((a, b) => b[0] - a[0]); let best = null;
  const D = pts(30, 40), VD = at(view, D), VM = at(blur(view, w, h, 2), D), pm = blur(photo, pw, ph, 2);
  for (const [, b0] of top.slice(0, 6)) { let b = b0, sc = -1; for (const [VV, F, sizes] of [[VM, pm, [.02, .01, .005]], [VD, photo, [.004, .002, .001, .0005]]]) { sc = ncc(VV, F, D, b); for (const q of sizes) for (let r = 0, moved = true; moved && r < 25; r++) { moved = false; for (const [dx, dy, dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]) { const z = 1 + dz * q * 1.5, c = { w: b.w * z, h: b.h * z, x: b.x + dx * q - b.w * (z - 1) / 2, y: b.y + dy * q - b.h * (z - 1) / 2 }, v = ncc(VV, F, D, c); if (v > sc + 1e-5) { sc = v; b = c; moved = true; } } } } if (!best || sc > best.score) best = { ...b, score: sc }; }
  return best;
}
