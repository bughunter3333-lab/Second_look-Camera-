// Runs the U2-Net (small) subject model on the phone. Pictures come from the page and never leave the device.
import * as ort from './ml/ort.mjs';
const N = 320, KEEP = 'second-look-ml-1', FILES = [['ml/ort.wasm', 14848852], ['ml/u2netp.onnx', 4574861]];
let got = 0; const all = FILES.reduce((a, f) => a + f[1], 0);
async function load([url, size]) {
  let store = null, r = null; try { store = await caches.open(KEEP); r = await store.match(url); } catch {}
  if (!r) { r = await fetch(url); if (!r.ok) throw new Error(url); if (store) store.put(url, r.clone()).catch(() => {}); }
  const read = r.body.getReader(), out = new Uint8Array(size); let n = 0;
  for (;;) { const { done, value } = await read.read(); if (done) break; out.set(value, n); n += value.length; got += value.length; postMessage({ pct: Math.min(99, Math.round(got / all * 100)) }); }
  if (n !== size) { store?.delete(url); throw new Error('short ' + url); } return out;
}
const ready = (async () => { const [wasm, model] = await Promise.all(FILES.map(load)); ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = wasm.buffer; const s = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] }); postMessage({ ready: true }); return s; })();
ready.catch(() => postMessage({ failed: true }));
onmessage = async ({ data: { id, rgba, raw } }) => {
  try {
    const s = await ready, x = new Float32Array(3 * N * N); let max = 1; for (let i = 0; i < rgba.length; i++) if (i % 4 < 3 && rgba[i] > max) max = rgba[i];
    for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) x[c * N * N + i] = (rgba[i * 4 + c] / max - [.485, .456, .406][c]) / [.229, .224, .225][c];
    const r = (await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, N, N]) }, [s.outputNames[0]]))[s.outputNames[0]].data; if (raw) { const map = Float32Array.from(r); return postMessage({ id, map }, [map.buffer]); } const W = 48, H = 64, map = new Float32Array(W * H), cnt = new Float32Array(W * H);
    for (let y = 0; y < N; y++) for (let k = 0; k < N; k++) { const o = (y * H / N | 0) * W + (k * W / N | 0); map[o] += r[y * N + k]; cnt[o]++; }
    for (let i = 0; i < map.length; i++) map[i] /= cnt[i]; postMessage({ id, map }, [map.buffer]);
  } catch { postMessage({ id, map: null }); }
};
