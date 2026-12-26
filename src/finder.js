// Page side of the subject finder. It loads the first time it is needed, then is kept for offline use.
export const finder = (() => {
  let w = null, id = 0; const jobs = new Map(), me = { state: 'off', pct: 0, since: 0, start, run };
  function fail() { me.state = 'failed'; for (const r of jobs.values()) r(null); jobs.clear(); w?.terminate(); w = null; }
  function start() {
    if (me.state !== 'off') return; if (!document.querySelector('link[rel=manifest]') || !self.Worker) { me.state = 'failed'; return; }
    me.state = 'loading'; me.since = performance.now();
    try { w = new Worker('finder-worker.js', { type: 'module' }); } catch { return fail(); }
    w.onerror = fail; w.onmessage = ({ data: d }) => { if (d.pct !== undefined) me.pct = d.pct; else if (d.ready) me.state = 'ready'; else if (d.failed) fail(); else { jobs.get(d.id)?.(d.map); jobs.delete(d.id); } };
  }
  function run(rgba, raw = false) { if (me.state !== 'ready') return Promise.resolve(null); const n = ++id; return new Promise(r => { jobs.set(n, r); w.postMessage({ id: n, rgba, raw }, [rgba.buffer]); setTimeout(() => { if (jobs.delete(n)) r(null); }, 9000); }); }
  return me;
})();
