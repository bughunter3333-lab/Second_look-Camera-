// Follows a frame drawn on the scene. Works on small greyscale images (Uint8/Float arrays).
// Motion between frames = coarse global shift, then corner patches, then a robust similarity fit.
// The result is checked against the picture taken when the frame was locked, so it cannot drift silently.
export function createTracker(first, w, h, box) {
  const R = 4, SEARCH = 5, BAD_LIMIT = 10;
  let prev = Float32Array.from(first), bad = 0, lost = false, score = 1;
  let centre = { x: box.cx * w, y: box.cy * h }, s = box.s;
  let key, M;
  let rnd = 7; const rand = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;

  function region() {
    const half = Math.min(.5, Math.max(s * .7, .32));
    const cx = Math.min(1 - half, Math.max(half, centre.x / w)), cy = Math.min(1 - half, Math.max(half, centre.y / h));
    return [(cx - half) * w, (cy - half) * h, (cx + half) * w, (cy + half) * h];
  }
  function setKey(g) {
    const [x0, y0, x1, y1] = region(), pts = [], N = 22;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = x0 + (i + .5) * (x1 - x0) / N, y = y0 + (j + .5) * (y1 - y0) / N;
      pts.push([x, y, samp(g, x, y)]);
    }
    key = pts; M = { a: 1, b: 0, x: 0, y: 0 };
  }
  function samp(g, x, y) {
    if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) return NaN;
    const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * w + i;
    return (g[o] * (1 - u) + g[o + 1] * u) * (1 - v) + (g[o + w] * (1 - u) + g[o + w + 1] * u) * v;
  }
  function keyScore(g, m) {
    let n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0;
    for (const [x, y, k] of key) {
      const q = samp(g, m.a * x - m.b * y + m.x, m.b * x + m.a * y + m.y);
      if (q !== q) continue;
      n++; a += k; b += q; aa += k * k; bb += q * q; ab += k * q;
    }
    if (n < key.length * .35) return null;
    const va = aa - a * a / n, vb = bb - b * b / n;
    return va < n * 4 || vb < n * 4 ? 0 : (ab - a * b / n) / Math.sqrt(va * vb);
  }
  function small(g) {
    const W = w >> 2, H = h >> 2, o = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let t = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) t += g[(y * 4 + j) * w + x * 4 + i];
      o[y * W + x] = t / 16;
    }
    return o;
  }
  function coarse(p, g) {
    const W = w >> 2, H = h >> 2, A = small(p), B = small(g), K = 11; let best = 1e9, bx = 0, by = 0;
    for (let dy = -K; dy <= K; dy++) for (let dx = -K; dx <= K; dx++) {
      let n = 0, d1 = 0, d2 = 0;
      for (let y = Math.max(0, -dy); y < Math.min(H, H - dy); y += 2) for (let x = Math.max(0, -dx); x < Math.min(W, W - dx); x++) {
        const d = A[y * W + x] - B[(y + dy) * W + x + dx]; n++; d1 += d; d2 += d * d;
      }
      const c = (d2 - d1 * d1 / n) / n + .02 * (dx * dx + dy * dy);
      if (c < best) { best = c; bx = dx; by = dy; }
    }
    return [bx * 4, by * 4];
  }
  function corners(g) {
    const out = [], CX = 8, CY = 10, m = R + 2;
    for (let c = 0; c < CX * CY; c++) {
      const x0 = m + (c % CX) * (w - 2 * m) / CX | 0, y0 = m + (c / CX | 0) * (h - 2 * m) / CY | 0;
      let best = 60, bx = 0, by = 0;
      for (let y = y0; y < y0 + (h - 2 * m) / CY - 1; y += 2) for (let x = x0; x < x0 + (w - 2 * m) / CX - 1; x += 2) {
        let xx = 0, yy = 0, xy = 0;
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
          const o = (y + j) * w + x + i, gx = g[o + 1] - g[o - 1], gy = g[o + w] - g[o - w];
          xx += gx * gx; yy += gy * gy; xy += gx * gy;
        }
        const e = (xx + yy) / 2 - Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy);
        if (e > best) { best = e; bx = x; by = y; }
      }
      if (bx) out.push([bx, by]);
    }
    return out;
  }
  function match(p, g, x, y, sx, sy) {
    const n = (2 * R + 1) ** 2, S = 2 * SEARCH + 1, cost = new Float32Array(S * S).fill(1e9);
    let pv = 0, pm = 0; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const v = p[(y + j) * w + x + i]; pm += v; pv += v * v; }
    pv -= pm * pm / n;
    let best = 1e9, bi = -1;
    for (let dy = -SEARCH; dy <= SEARCH; dy++) for (let dx = -SEARCH; dx <= SEARCH; dx++) {
      const qx = x + sx + dx, qy = y + sy + dy;
      if (qx < R || qy < R || qx >= w - R || qy >= h - R) continue;
      let d1 = 0, d2 = 0;
      for (let j = -R; j <= R; j++) { const a = (y + j) * w + x, b = (qy + j) * w + qx; for (let i = -R; i <= R; i++) { const d = p[a + i] - g[b + i]; d1 += d; d2 += d * d; } }
      const c = d2 - d1 * d1 / n, k = (dy + SEARCH) * S + dx + SEARCH; cost[k] = c;
      if (c < best) { best = c; bi = k; }
    }
    if (bi < 0 || best > pv * .5) return null;
    const ix = bi % S, iy = bi / S | 0;
    const sub = (l, r) => l > 1e8 || r > 1e8 ? 0 : Math.max(-.5, Math.min(.5, (l - r) / (2 * (l + r - 2 * best) || 1)));
    if (!ix || !iy || ix === S - 1 || iy === S - 1) return null;
    return [x + sx + ix - SEARCH + sub(cost[bi - 1], cost[bi + 1]), y + sy + iy - SEARCH + sub(cost[bi - S], cost[bi + S])];
  }
  function fit(P) {
    let n = P.length, px = 0, py = 0, qx = 0, qy = 0;
    for (const [x, y, u, v] of P) { px += x; py += y; qx += u; qy += v; }
    px /= n; py /= n; qx /= n; qy /= n;
    let a = 0, b = 0, d = 0;
    for (const [x, y, u, v] of P) { const X = x - px, Y = y - py, U = u - qx, V = v - qy; a += X * U + Y * V; b += X * V - Y * U; d += X * X + Y * Y; }
    a /= d || 1; b /= d || 1;
    return { a, b, x: qx - a * px + b * py, y: qy - b * px - a * py };
  }
  function robust(P) {
    if (P.length < 8) return null;
    let best = [];
    for (let t = 0; t < 70; t++) {
      const i = rand() * P.length | 0, j = rand() * P.length | 0;
      if (i === j || Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) < 20) continue;
      const m = fit([P[i], P[j]]), z = Math.hypot(m.a, m.b); if (z < .8 || z > 1.25) continue;
      const q = P.filter(([x, y, u, v]) => Math.hypot(m.a * x - m.b * y + m.x - u, m.b * x + m.a * y + m.y - v) < 1.3);
      if (q.length > best.length) best = q;
    }
    return best.length >= 7 && best.length >= P.length * .4 ? fit(best) : null;
  }
  const mul = (m, k) => ({ a: m.a * k.a - m.b * k.b, b: m.b * k.a + m.a * k.b, x: m.a * k.x - m.b * k.y + m.x, y: m.b * k.x + m.a * k.y + m.y });

  // Small correction towards the locked picture.
  function refine(g, m) {
    let sc = keyScore(g, m); if (sc === null) return { m, sc };
    const [mx, my] = [centre.x, centre.y];
    for (const st of [1, .4]) for (const [dx, dy, dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,.012],[0,0,-.012]]) {
      const z = 1 + dz * st, c = mul({ a: z, b: 0, x: mx * (1 - z) + dx * st, y: my * (1 - z) + dy * st }, m), q = keyScore(g, c);
      if (q !== null && q > sc + .0005) { sc = q; m = c; }
    }
    return { m, sc };
  }

  setKey(prev);
  return {
    update(frame) {
      if (lost) return { box, lost, score };
      const g = Float32Array.from(frame), [sx, sy] = coarse(prev, g);
      const P = []; for (const [x, y] of corners(prev)) { const q = match(prev, g, x, y, sx, sy); if (q) P.push([x, y, q[0], q[1]]); }
      const step = robust(P); let ok = false;
      if (step) {
        const { m, sc } = refine(g, mul(step, M));
        if (sc === null || sc > .4) {
          ok = true; score = sc ?? score;
          // Move the frame by the change in the whole mapping since the last picture.
          const d = M.a * M.a + M.b * M.b, inv = { a: M.a / d, b: -M.b / d, x: -(M.a * M.x + M.b * M.y) / d, y: (M.b * M.x - M.a * M.y) / d };
          const t = mul(m, inv);
          centre = { x: t.a * centre.x - t.b * centre.y + t.x, y: t.b * centre.x + t.a * centre.y + t.y };
          s *= Math.hypot(t.a, t.b); M = m; prev = g;
          const z = Math.hypot(M.a, M.b);
          if (sc === null || ((z > 1.35 || z < .74) && sc > .7)) setKey(g);
        }
      }
      bad = ok ? 0 : bad + 1; lost = bad >= BAD_LIMIT;
      box = { cx: centre.x / w, cy: centre.y / h, s };
      return { box, lost, score };
    }
  };
}
