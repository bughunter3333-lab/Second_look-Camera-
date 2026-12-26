// Phones whose camera misbehaves: black picture, frozen picture, wrong lens picked, everything black.
import { createRequire } from 'node:module'; import http from 'node:http'; import { readFileSync, existsSync } from 'node:fs'; import assert from 'node:assert/strict';
const { chromium } = createRequire('/opt/npm-tools/node_modules/')('playwright'), T = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', wasm: 'application/wasm' };
const s = http.createServer((q, a) => { const f = 'site' + (q.url === '/' ? '/index.html' : q.url); if (!existsSync(f)) { a.statusCode = 404; return a.end(); } a.setHeader('content-type', T[f.split('.').pop()] || 'application/octet-stream'); a.end(readFileSync(f)); }).listen(8135);
const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-video-capture=/tmp/e2e/noisy.mjpeg'] });
for (const m of ['black', 'frozen', 'lens', 'allblack']) {
  const p = await (await b.newContext({ viewport: { width: 424, height: 860 }, permissions: ['camera'], serviceWorkers: 'block' })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(m => {
    const M = navigator.mediaDevices, G = M.getUserMedia.bind(M); window.asked = [];
    const fake = (live, ink) => { const c = document.createElement('canvas'); c.width = 1920; c.height = 1440; const g = c.getContext('2d'); let i = 0; const d = () => { g.fillStyle = ink; g.fillRect(0, 0, 1920, 1440); g.fillStyle = '#010101'; g.fillRect(i++ % 90, 0, 9, 9); }; d(); if (live) setInterval(d, 40); return c.captureStream(30); };
    if (m === 'lens') { M.enumerateDevices = async () => [{ kind: 'videoinput', label: 'camera2 2, facing back', deviceId: 'two' }, { kind: 'videoinput', label: 'camera2 0, facing back', deviceId: 'zero' }]; }
    M.getUserMedia = async c => { asked.push(c.video.deviceId?.exact || c.video.width?.ideal); if (m === 'lens') return c.video.deviceId?.exact === 'zero' ? G({ video: true }) : fake(true, '#000'); if (m === 'allblack') return fake(true, '#000'); return asked.length === 1 ? fake(m === 'black', m === 'black' ? '#000' : '#888') : G(c); };
  }, m);
  await p.goto('http://localhost:8135/'); await p.click('#cam'); await p.click('#more'); await p.click('#check');
  if (m === 'allblack') { await p.waitForFunction(() => /covering/.test(document.getElementById('say').textContent), null, { timeout: 40000 }); await p.waitForTimeout(6000); assert.ok((await p.evaluate(() => asked.length)) < 7); }
  else { await p.waitForFunction(() => !document.getElementById('clear').disabled, null, { timeout: 40000 }); await p.waitForTimeout(700); await p.screenshot({ path: `/tmp/e2e/wake-${m}.png` }); }
  console.log(m, '| asked:', JSON.stringify(await p.evaluate(() => asked)), '|', await p.textContent('#say'), '|', await p.textContent('#diag')); assert.deepEqual(errs, []); await p.close();
}
await b.close(); s.close(); console.log('wake ok');
