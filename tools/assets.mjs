// Makes the icons and copies in the font, for a checkout without the binary files.
import { deflateSync, crc32 } from 'node:zlib'; import { writeFileSync, copyFileSync, mkdirSync } from 'node:fs';
mkdirSync('static', { recursive: true });
const box = (x, y, w, h, r) => { const a = Math.abs(x - 50) - w / 2 + r, b = Math.abs(y - 50) - h / 2 + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; };
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc32(b) >>> 0); return Buffer.concat([l, b, c]); };
for (const s of [192, 512]) {
  const o = Buffer.alloc(s * (s * 3 + 1)), k = 100 / s;
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    const x = (i + .5) * k, y = (j + .5) * k, on = d => Math.min(1, Math.max(0, .5 - d / k)), c = [216, 69, 44];
    for (const [m, q] of [[on(Math.hypot(x - 50, y - 50) - 17), [255, 255, 255]], [on(Math.abs(box(x, y, 48, 60, 8)) - 3), [255, 210, 63]]]) for (let n = 0; n < 3; n++) c[n] += (q[n] - c[n]) * m;
    o.set(c.map(Math.round), j * (s * 3 + 1) + 1 + i * 3);
  }
  const h = Buffer.alloc(13); h.writeUInt32BE(s); h.writeUInt32BE(s, 4); h[8] = 8; h[9] = 2;
  writeFileSync(`static/icon-${s}.png`, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', deflateSync(o)), chunk('IEND', Buffer.alloc(0))]));
}
const F = 'node_modules/@fontsource-variable/figtree/'; copyFileSync(F + 'files/figtree-latin-wght-normal.woff2', 'static/figtree.woff2'); copyFileSync(F + 'LICENSE', 'static/figtree-LICENSE.txt');
