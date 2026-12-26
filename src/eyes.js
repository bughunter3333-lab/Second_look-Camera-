// Page side of the frame reader. Answers null when the background reader cannot be used, and the page then reads the frame itself.
export const eyes = (() => {
  let w = null, id = 0, off = false; const jobs = new Map();
  const quit = () => { off = true; for (const r of jobs.values()) r(null); jobs.clear(); w?.terminate(); w = null; };
  function look(video, r, W, H, full) {
    if (off || !self.Worker || !self.VideoFrame || !self.OffscreenCanvas || !document.querySelector('link[rel=manifest]')) return Promise.resolve(null);
    try {
      if (!w) { w = new Worker('eyes-worker.js'); w.onerror = quit; w.onmessage = ({ data: d }) => { const f = jobs.get(d.id); jobs.delete(d.id); f?.(d.g ? d : null); if (!d.g) quit(); }; }
      const frame = new VideoFrame(video); if (frame.displayWidth !== video.videoWidth || frame.displayHeight !== video.videoHeight) { frame.close(); quit(); return Promise.resolve(null); }
      const n = ++id; w.postMessage({ id: n, frame, r, W, H, full }, [frame]); return new Promise(f => { jobs.set(n, f); setTimeout(() => { if (jobs.has(n)) quit(); }, 4000); });
    } catch { quit(); return Promise.resolve(null); }
  }
  return { look, quit, get off() { return off; } };
})();
// True when two small grey pictures show the same thing. Guards against phones that hand over turned or empty frames.
export function alike(a, b) {
  let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0, m = 0; const n = a.length; for (let i = 0; i < n; i++) { sa += a[i]; sb += b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; ab += a[i] * b[i]; m += Math.abs(a[i] - b[i]); }
  const va = aa - sa * sa / n, vb = bb - sb * sb / n; return m / n < 10 || (ab - sa * sb / n) / Math.sqrt(va * vb || 1) > .6;
}
