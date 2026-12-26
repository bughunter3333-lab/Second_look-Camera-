// Reads small copies of camera frames away from the page, so the live view never waits for it.
const pad = (w, h) => new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); let small = null, big = null;
onmessage = ({ data: { id, frame, r, W, H, full } }) => {
  try {
    small ||= pad(W, H); small.drawImage(frame, ...r, 0, 0, W, H); const px = small.getImageData(0, 0, W, H).data, g = new Uint8ClampedArray(W * H); let sq = null;
    for (let i = 0; i < g.length; i++) g[i] = .3 * px[i * 4] + .59 * px[i * 4 + 1] + .11 * px[i * 4 + 2];
    if (full) { big ||= pad(320, 320); big.imageSmoothingQuality = 'medium'; big.drawImage(frame, ...r, 0, 0, 320, 320); sq = big.getImageData(0, 0, 320, 320).data; }
    frame.close(); postMessage({ id, g, px: full ? px : null, sq }, [g.buffer, ...(full ? [px.buffer, sq.buffer] : [])]);
  } catch { frame.close(); postMessage({ id }); }
};
