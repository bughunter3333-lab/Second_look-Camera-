import { createTracker } from './tracker.js'; import { guide, clampBox } from './guide.js'; import { suggest } from './suggest.js'; import { frameSubject } from './subject.js'; import { finder } from './finder.js'; import { eyes, alike } from './eyes.js'; import { align, enlarge, merge, locate, sharpness } from './quality.js'; import { enhance, lightTip } from './enhance.js'; import { LOOKS, applyLook } from './looks.js'; import { softness, missed, tiltOf } from './check.js'; import { subjectMask, shapeBox, blurBehind } from './depth.js'; import { drawScene } from './scene.js';
const $ = i => document.getElementById(i), cv = $('view'), ctx = cv.getContext('2d'), video = $('video');
const AW = 144, AH = 192, an = document.createElement('canvas'); an.width = AW; an.height = AH; const actx = an.getContext('2d', { willReadFrequently: true });
const scene = drawScene(document.createElement('canvas'));
let mode = 'start', src = scene, stream = null, box = null, tracker = null, draft = null, was = false, fitOn = false, lastT = -1, lastA = 0, wait = null, first = false, idea = 0, tilt = null, showLevel = false, grid = true, wantCam = false, caps = null;
let auto = true, byHand = false, hush = false, prevG = null, still = 0, rest = 0, looking = 0, away = 0;
let view = { cx: .5, cy: .5, z: 1 };
let cost = 10, drawn = '', opened = 0, focused = -1e9;
let busy = false, autoSnap = false, lined = 0, tapAt = null, tipT = 0, torch = false;
let selfie = false, timer = 0, counting = 0, voice = false, spokeAt = 0, spoke = '', reason = '', shotFrom = '';
let hires = true, straight = true, tiltAt = -1e9; try { hires = localStorage.getItem('hires') !== 'off'; straight = localStorage.getItem('straight') !== 'off'; } catch {}
const HOME = { cx: .5, cy: .5, z: 1 };

const size = () => src === video ? [video.videoWidth, video.videoHeight] : [src.width, src.height];
function base() { const [w, h] = size(), bw = Math.min(w, h * .75), bh = bw / .75; return { x: (w - bw) / 2, y: (h - bh) / 2, w: bw, h: bh }; }
function rect(v) { const b = base(); return [b.x + (v.cx - .5 / v.z) * b.w, b.y + (v.cy - .5 / v.z) * b.h, b.w / v.z, b.h / v.z]; }
const toScreen = b => ({ cx: (b.cx - view.cx) * view.z + .5, cy: (b.cy - view.cy) * view.z + .5, s: b.s * view.z });
const toBase = b => ({ cx: (b.cx - .5) / view.z + view.cx, cy: (b.cy - .5) / view.z + view.cy, s: b.s / view.z });
function paint(c, w, h, v) { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); if (size()[0]) c.drawImage(src, ...rect(v), 0, 0, w, h); }
// Reading full camera frames is slow on phones, so each one is first shrunk on the graphics chip and only the small copy is read.
const mini = document.createElement('canvas'); mini.width = 384; mini.height = 512; const mctx = mini.getContext('2d', { alpha: false });
function shrinkView(v) { paint(mctx, 384, 512, v); return mini; }
function grab(v, from = shrinkView(v)) { actx.drawImage(from, 0, 0, AW, AH); return actx.getImageData(0, 0, AW, AH).data; }
function grey(p = grab(HOME)) { const o = new Uint8ClampedArray(AW * AH); for (let i = 0; i < o.length; i++) o[i] = .3 * p[i * 4] + .59 * p[i * 4 + 1] + .11 * p[i * 4 + 2]; return o; }

// A small copy of the live frame, read in the background where the browser allows it. The first one is checked against the page's own reading.
let trusted = false, seeing = false, seenT = -1, shown = 0, checking = false, checkAt = 0;
async function readLive(full = false) {
  const own = trusted || eyes.off ? null : grey(), d = await eyes.look(video, rect(HOME), AW, AH, full);
  if (d && (!own || alike(own, d.g))) { trusted = true; return d; } if (d) eyes.quit();
  const small = shrinkView(HOME), px = grab(HOME, small), g = grey(px); if (!full) return { g }; fctx.drawImage(small, 0, 0, 320, 320); return { g, px, sq: fctx.getImageData(0, 0, 320, 320).data };
}
// Uses one live frame: follows the marked shot, or looks for a new one. Dropped if things changed while it was being read.
function useLive(g, t, who, job) {
  if (mode !== 'cam') return; health(g, t); if (tracker !== who || wait !== job || waking) return;
  if (!tracker) { if (wait) follow(g); else if (auto && !box && !draft && !pts.size) lookFor(g, t); else light(g, t); return; }
  const r = tracker.update(g); if (wait) follow(g); light(g, t);
  if (r.lost) { const hand = byHand; clear(hand || !auto ? 'Lost sight of it.' + (auto ? '' : ' Draw the frame again.') : ''); rest = t + (hand ? 1500 : 500); return; }
  box = r.box; const gone = auto && !byHand && (Math.abs(box.cx - .5) > .8 || Math.abs(box.cy - .5) > .8 || box.s > 2);
  away = gone ? away || t : 0; if (away && t - away > 900) clear();
}

// Reads directions aloud, for when the screen is hard to see. Only directions, never faster than they can be heard.
function speak(t, now = false) { if (!voice || !self.speechSynthesis) return; const p = performance.now(); if (!now && (t === spoke && p - spokeAt < 6000 || p - spokeAt < 1600)) return; spoke = t; spokeAt = p; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; u.rate = 1.05; speechSynthesis.speak(u); }
let said = ''; function say(t, ok = false) { if (t !== said) { said = t; $('say').textContent = t; } $('say').classList.toggle('ok', ok); $('shut').classList.toggle('ok', ok); }
const idle = () => mode === 'cam' && auto ? (hush ? 'Cleared. Point somewhere new, or draw your own.' : 'Looking for a shot…') : mode === 'cam' ? 'Drag a frame round what caught your eye' : 'Drag a frame. Use two fingers to move the photo.';
function clear(msg) { box = tracker = draft = wait = null; first = false; was = fitOn = false; if (mode === 'cam') view = { ...HOME }; prevG = null; still = looking = away = 0; $('clear').disabled = true; buttons(); say(msg || idle()); }
function lock(b, hand = false, g = null) { reason = ''; wait = null; first = false; byHand = hand; hush = false; away = 0; fitOn = false; if (mode === 'cam') view = { ...HOME }; box = b; was = false; if (mode === 'cam') tracker = createTracker(g || grey(), AW, AH, b); $('clear').disabled = false; buttons(); }

const SELFIE = { left: 'Turn the phone right', right: 'Turn the phone left', up: 'Tilt up', down: 'Tilt down', closer: 'Bring it closer', back: 'Hold it further away' };
const WORDS = { cam: { left: 'Turn left', right: 'Turn right', up: 'Tilt up', down: 'Tilt down', closer: 'Step closer, or zoom to fit', back: 'Step back' }, still: { left: 'Drag the photo right', right: 'Drag the photo left', up: 'Drag the photo down', down: 'Drag the photo up', closer: 'Zoom in', back: 'Zoom out' } };

function buttons() {
  $('find').textContent = box ? 'Next shot' : 'Find a shot';
  const z = $('zoom'); z.textContent = '';
  const add = (t, fn, on) => { const b = document.createElement('button'); b.textContent = t; b.onclick = fn; if (on !== undefined) b.setAttribute('aria-pressed', on); z.append(b); };
  if (mode === 'start') return;
  if (box) add(fitOn ? 'Stop zooming' : 'Zoom to fit', () => { fitOn = !fitOn; if (!fitOn && mode === 'cam') view = { ...HOME }; buttons(); }, fitOn);
  if (box && mode === 'still') return;
  if (mode === 'still') { add('Zoom out', () => zoomBy(.8)); add('Zoom in', () => zoomBy(1.25)); return; }
  if (!caps?.zoom || caps.zoom.max <= caps.zoom.min) return;
  const now = stream.getVideoTracks()[0].getSettings().zoom || 1, set = [caps.zoom.min < 1 ? caps.zoom.min : 0, 1, 2, 4, 8].filter(v => v && v >= caps.zoom.min && v <= caps.zoom.max);
  for (const v of set) add((v < 1 ? v.toFixed(1).slice(1) : v) + 'x', async () => { clear(); rest = performance.now() + 600; try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ zoom: v }] }); } catch {} setTimeout(buttons, 150); }, Math.abs(now - v) < .06);
}
function follow(g) { if (!wait?.track) return; wait.g = g; const r = wait.track.update(g); wait.box = r.box; if (r.lost) { wait.lost = true; if (!box) wait = null; } }
// Watches the live view and picks a frame once the phone is held fairly still.
function lookFor(g, t) {
  if (wait || (!hush && getting())) return;
  let m = 0; if (prevG) { for (let i = 0; i < g.length; i += 5) m += Math.abs(g[i] - prevG[i]); m /= g.length / 5; } else m = 99; prevG = g;
  light(g, t);
  if (hush) { if (m > 14 && m < 99) { hush = false; say(idle()); } return; }
  if (t < rest) return; looking ||= t; still = m < 8 ? still + 1 : 0;
  if (still < 3 && t - looking < 2500) return;
  still = looking = 0; idea = 0; seek(0);
}
function zoomBy(k) { fitOn = false; view.z = Math.min(8, Math.max(.4, view.z * k)); }

function frame(t) {
  requestAnimationFrame(frame);
  if (!$('edit').hidden || document.hidden) return;
  const d = Math.min(2, devicePixelRatio || 1), W = Math.round(cv.clientWidth * d), H = Math.round(cv.clientHeight * d); if (!W) return;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const gap = Math.min(150, Math.max(38, cost * 3)); // slower phones check fewer frames, so the view stays smooth
  if (mode === 'cam' && !seeing && !waking && t - lastA > (tracker || wait ? gap : auto ? Math.max(120, gap) : 1000) && video.currentTime !== lastT) {
    lastA = t; lastT = video.currentTime; seeing = true; const who = tracker, job = wait, t0 = performance.now(), asked = readLive(), spent = performance.now() - t0;
    asked.then(d => { const t1 = performance.now(); useLive(d.g, t, who, job); cost += (spent + performance.now() - t1 - cost) * .2; }).catch(() => {}).finally(() => { seeing = false; });
  }
  if (mode === 'cam' && stream) { if (t - frameAt > 700 || shown !== seenT || !video.requestVideoFrameCallback) { movedAt = t; seenT = shown; } frameAt = t; if (t - movedAt > 3500) { movedAt = t; wake(); } if (checking && t - checkAt > 500) { checkAt = t; const q = stream.getVideoTracks()[0]?.getSettings() || {}; $('diag').textContent = `Version 1.5 · ${camLabel() || 'unnamed camera'} · ${video.videoWidth}×${video.videoHeight} at ${Math.round(q.frameRate || 0)} fps · brightness ${Math.round(bright)} · setting ${plan} of ${backs.length} back cameras · reader ${eyes.off ? 'page' : 'background'} · ${Math.round(cost)} ms · tilt ${tilt === null ? 'no reading' : tilt.toFixed(1) + '°'}${shotFrom ? ' · last shot: ' + shotFrom : ''}`; } }
  if (first && !box && !wait && !getting()) { first = false; seek(idea = 0); }
  if (fitOn && box) {
    const z = 1 / box.s, half = mode === 'cam' ? Math.min(.5, .5 / z) : 0, c = v => mode === 'cam' ? Math.min(1 - half, Math.max(half, v)) : v;
    const g = { cx: c(box.cx), cy: c(box.cy), z: mode === 'cam' ? Math.max(1, z) : z }, k = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : .22; for (const q in g) view[q] += (g[q] - view[q]) * k;
  }
  const live = mode === 'cam', b = draft || (box && toScreen(box)) || (mode === 'start' && { cx: .775, cy: .455, s: .33 }), g = b && guide(b, was);
  if (b && !draft && box) { if (g.aligned && !was) { lined = t; if (mode === 'cam' && t - focused > 4000) { focused = t; focusOn(.5, .5, false); } } was = g.aligned; if (!busy && !counting) { const words = g.aligned ? (autoSnap ? 'Lined up. Hold still…' : 'Lined up. Take it.') : live && selfie ? SELFIE[g.move] : WORDS[mode][g.move]; say(words, g.aligned); if (live) speak(words); } if (autoSnap && g.aligned && mode === 'cam' && !busy && !counting && t - lined > 900) take(); }
  // The picture is only redrawn when something on it has changed. The live camera is shown by the video itself, underneath.
  const level = showLevel && tilt !== null && live && !selfie, tapped = tapAt && t - tapAt.t < 1200, n = v => v.toFixed(4);
  const key = [opened, mode, W, H, grid, level && tilt.toFixed(1), tapped && Math.min(250, t - tapAt.t), n(view.cx), n(view.cy), n(view.z), b && [n(b.cx), n(b.cy), n(b.s), !!draft, g.aligned, g.move]].join();
  if (key === drawn) return; drawn = key;
  if (live) { ctx.clearRect(0, 0, W, H); video.style.transform = `translate(${(.5 - view.cx * view.z) * 100}%,${(.5 - view.cy * view.z) * 100}%) scale(${view.z})`; } else paint(ctx, W, H, view);
  if (grid && mode !== 'start') { ctx.fillStyle = '#ffffff66'; for (const q of [1 / 3, 2 / 3]) { ctx.fillRect(W * q, 0, d, H); ctx.fillRect(0, H * q, W, d); } }
  if (level) { const ok = Math.abs(tilt) < 1.2; ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(tilt * Math.PI / 180); ctx.fillStyle = ok ? '#4ee08a' : '#fff'; ctx.fillRect(-W * .2, -d, W * .4, 2 * d); ctx.restore(); }
  if (tapped) { const q = 1 + .5 * Math.max(0, 1 - (t - tapAt.t) / 250); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * d; ctx.beginPath(); ctx.arc(tapAt.x * W, tapAt.y * H, 30 * d * q, 0, 7); ctx.stroke(); }
  if (!b) return;
  const lw = 3.5 * d, x = (b.cx - b.s / 2) * W, y = (b.cy - b.s / 2) * H, bw = b.s * W, bh = b.s * H, m = lw * 1.2, ok = box && !draft && g.aligned;
  const X = ok ? m : x, Y = ok ? m : y, BW = ok ? W - 2 * m : bw, BH = ok ? H - 2 * m : bh;
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.roundRect(X, Y, BW, BH, 10 * d); ctx.fillStyle = mode === 'start' ? '#0000' : '#0004'; ctx.fill('evenodd');
  ctx.strokeStyle = ok ? '#4ee08a' : '#ffd23f'; ctx.lineWidth = lw; ctx.beginPath(); ctx.roundRect(X, Y, BW, BH, 10 * d); ctx.stroke();
  if (box && !draft && !ok && g.move && !['closer', 'back'].includes(g.move)) {
    const a = { left: Math.PI, right: 0, up: -Math.PI / 2, down: Math.PI / 2 }[g.move]; ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(a); ctx.translate((g.move === 'up' || g.move === 'down' ? H : W) * .5 - 44 * d, 0);
    ctx.lineCap = ctx.lineJoin = 'round'; for (const [c, w] of [['#111a', 13], ['#ffd23f', 7]]) { ctx.strokeStyle = c; ctx.lineWidth = w * d; ctx.beginPath(); ctx.moveTo(-10 * d, -18 * d); ctx.lineTo(10 * d, 0); ctx.lineTo(-10 * d, 18 * d); ctx.stroke(); } ctx.restore();
  }
}

// Drawing, moving and pinching
const pts = new Map(); let from = null, pinch = null;
const pos = e => { const r = cv.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width; return [selfie && mode === 'cam' ? 1 - x : x, (e.clientY - r.top) / r.height]; };
cv.onpointerdown = e => { if (mode === 'start') return; cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, pos(e)); from = pts.size === 1 ? pos(e) : null; if (pts.size === 2) { draft = null; pinch = null; } };
cv.onpointermove = e => {
  if (!pts.has(e.pointerId)) return; const old = pts.get(e.pointerId), p = pos(e); pts.set(e.pointerId, p);
  if (pts.size === 2 && mode === 'still') { fitOn = false; const [a, b] = [...pts.values()], n = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; if (pinch) { zoomBy(n.d / (pinch.d || 1)); view.cx -= (n.x - pinch.x) / view.z; view.cy -= (n.y - pinch.y) / view.z; } pinch = n; return; }
  if (pts.size !== 1 || !from) return;
  if (box && mode === 'still') { fitOn = false; view.cx -= (p[0] - old[0]) / view.z; view.cy -= (p[1] - old[1]) / view.z; return; }
  const dx = p[0] - from[0], dy = p[1] - from[1], s = Math.max(Math.abs(dx), Math.abs(dy)); if (s < .03) return;
  draft = clampBox({ cx: from[0] + Math.sign(dx || 1) * s / 2, cy: from[1] + Math.sign(dy || 1) * s / 2, s }); say('Let go to lock the frame');
};
cv.onpointerup = cv.onpointercancel = e => { pts.delete(e.pointerId); pinch = null; if (draft && e.type === 'pointerup') { const b = draft; draft = null; lock(toBase(b), true); } else if (draft) { draft = null; say(idle()); } else if (from && e.type === 'pointerup' && mode === 'cam') { tapAt = { x: from[0], y: from[1], t: performance.now() }; focusOn(from[0], from[1], true); } from = null; };
cv.addEventListener('wheel', e => { if (mode === 'still') { e.preventDefault(); zoomBy(Math.exp(-e.deltaY / 500)); } }, { passive: false });

function open(m, s) { mode = m; src = s; opened++; trusted = false; video.hidden = m !== 'cam'; view = { ...HOME }; finder.start(); $('start').hidden = true; $('more').hidden = $('auto').hidden = false; $('snap').hidden = m !== 'cam'; $('torch').hidden = m !== 'cam' || !caps?.torch; $('level').hidden = m !== 'cam' || !('DeviceMotionEvent' in window); $('find').disabled = $('shut').disabled = false; $('flip').hidden = m !== 'cam'; mirror(); hush = false; clear(); first = m === 'still' && auto; }
// Counts pictures that really arrive. The video's own clock keeps running even when the camera has frozen.
const count = () => { shown++; video.requestVideoFrameCallback(count); }; video.requestVideoFrameCallback?.(count);
// Asks the phone to focus and set exposure at a point of the view, where the browser allows it.
let refocus = 0;
async function focusOn(x, y, hold) {
  if (!stream || !caps?.focusMode && !caps?.exposureMode) return; const tr = stream.getVideoTracks()[0], [sx, sy, sw, sh] = rect(view), [w, h] = size(), set = {}, p = { x: Math.min(1, Math.max(0, (sx + x * sw) / w)), y: Math.min(1, Math.max(0, (sy + y * sh) / h)) };
  if (navigator.mediaDevices.getSupportedConstraints().pointsOfInterest) set.pointsOfInterest = [p]; if (hold && caps.focusMode?.includes('single-shot')) set.focusMode = 'single-shot'; else if (caps.focusMode?.includes('continuous')) set.focusMode = 'continuous'; if (caps.exposureMode?.includes('continuous')) set.exposureMode = 'continuous';
  clearTimeout(refocus); try { await tr.applyConstraints({ advanced: [set] }); } catch {} if (hold) refocus = setTimeout(() => { if (caps?.focusMode?.includes('continuous')) tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {}); }, 5000);
}
function light(g, t) { if (t - tipT < 700) return; tipT = t; const s = lightTip(g); $('tip').textContent = s; $('tip').hidden = !s; }
function stop() { video.hidden = true; stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; sense(); }
function home(why) { stopCount(); $('flip').hidden = true; stop(); wantCam = false; clear(); mode = 'start'; src = scene; view = { ...HOME }; $('start').hidden = false; $('more').hidden = $('auto').hidden = $('menu').hidden = $('tip').hidden = true; torch = false; $('torch').setAttribute('aria-pressed', false); $('find').disabled = $('shut').disabled = true; buttons(); say('Pick how you want to start'); if (why) $('why').textContent = why; }
// Some phones offer several back cameras, and some of those send a black or frozen picture in some sizes.
// So the main one is asked for by name, and if no real picture arrives the next setting in PLANS is tried.
const PLANS = [[1920, 1440], [1920, 1080], [3840, 2160], [1280, 720]]; let plan = 0, backs = [], waking = false, sawLight = false, darkAt = 0, movedAt = 0, frameAt = 0, bright = 0;
const camSize = ([w, h]) => ({ width: { ideal: w }, height: { ideal: h }, frameRate: { ideal: 30 } }), ask = v => navigator.mediaDevices.getUserMedia({ audio: false, video: v }), camLabel = () => stream?.getVideoTracks()[0]?.label || '';
async function getCamera(n) {
  if (selfie) return ask({ ...camSize(PLANS[Math.min(n, 3)]), facingMode: { ideal: 'user' } });
  const size = camSize(PLANS[n] || PLANS[3]), other = n >= PLANS.length ? backs[n - PLANS.length + 1] : null; if (other) return ask({ ...size, deviceId: { exact: other.deviceId } });
  let s = await ask({ ...size, facingMode: { ideal: 'environment' } });
  try {
    const list = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && /back|rear|environment/i.test(d.label)), num = d => +(d.label.match(/camera2? (\d+)/i)?.[1] ?? 99);
    backs = list.sort((a, b) => num(a) - num(b)); const now = s.getVideoTracks()[0].getSettings().deviceId;
    if (backs.length && num(backs[0]) < 99 && now !== backs[0].deviceId) { s.getTracks().forEach(t => t.stop()); s = null; s = await ask({ ...size, deviceId: { exact: backs[0].deviceId } }); }
  } catch { s ||= await ask({ ...size, facingMode: { ideal: 'environment' } }); }
  return s;
}
async function startStream(n) {
  stream = await getCamera(n); video.srcObject = stream; video.hidden = false; await limit(video.play(), 6000).catch(e => { if (e.message !== 'slow') throw e; }); caps = stream.getVideoTracks()[0].getCapabilities?.() || null;
  stream.getVideoTracks()[0].onended = () => home('The camera stopped. Start it again when you are ready.'); sawLight = false; darkAt = 0; movedAt = frameAt = performance.now(); sense();
}
const tries = () => PLANS.length + (selfie ? 0 : Math.max(0, backs.length - 1));
async function wake() {
  if (waking || busy || !stream) return; if (plan > tries()) return; waking = true; plan++; eyes.quit(); const last = plan >= tries();
  clear('No picture from the camera. Trying another way…'); stop();
  try { await startStream(last ? 0 : plan); if (!wantCam || document.hidden) stop(); else { opened++; clear(last ? 'The camera is sending a black picture. Is something covering it?' : ''); if (last) plan = 99; } } catch { if (!last) { waking = false; try { stream = await ask({ facingMode: { ideal: selfie ? 'user' : 'environment' } }); video.srcObject = stream; video.hidden = false; await limit(video.play(), 6000); movedAt = performance.now(); } catch { home('The camera could not start. Close other apps that use it and try again.'); } } else home('The camera could not start. Close other apps that use it and try again.'); }
  waking = false;
}
// Checks each small copy: a picture that has never been anything but black means the camera needs another setting.
function health(g, t) { let m = 0; for (let i = 0; i < g.length; i += 7) m += g[i]; bright = m / (g.length / 7); if (bright > 6) { sawLight = true; darkAt = 0; } else if (!sawLight) { darkAt ||= t; if (t - darkAt > 2500) wake(); } }
async function camera() {
  $('cam').disabled = true; $('cam').textContent = 'Starting…';
  // Newer Chrome wants the tilt sensor asked for on a tap. On an iPhone this would be an extra question before the first photo, so there only the level asks.
  if (straight && !/iP(hone|ad|od)/.test(navigator.userAgent)) try { self.DeviceMotionEvent?.requestPermission?.().catch(() => {}); } catch {}
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw { name: 'Unsupported' };
    if (plan > 90) plan = 0; await startStream(plan); wantCam = true; open('cam', video);
  } catch (e) {
    home(e.name === 'NotFoundError' ? 'No camera found here. Try the practice scene or a photo.' : e.name === 'NotReadableError' ? 'Another app is using the camera. Close it and try again.' : self === top ? 'Camera access is off. Allow it for this site in your browser settings, then tap Start camera again.' : 'The camera is not available here. If you are in the Claude app, open this page in Safari or Chrome. If you just allowed it, tap Start camera again.');
  }
  $('cam').disabled = false; $('cam').textContent = 'Start camera';
}
const mirror = () => { document.querySelector('.glass').classList.toggle('mirror', selfie && mode === 'cam'); $('torch').hidden = mode !== 'cam' || selfie || !caps?.torch; $('level').hidden = mode !== 'cam' || selfie || !('DeviceMotionEvent' in window); };
let otherPlan = 0;
$('flip').onclick = async () => {
  if (waking || busy || mode !== 'cam') return; stopCount(); waking = true; $('flip').disabled = true; selfie = !selfie; [plan, otherPlan] = [otherPlan, plan]; if (plan > 90) plan = 0; torch = false; $('torch').setAttribute('aria-pressed', false); clear('Switching camera…'); stop();
  try { await startStream(plan); trusted = false; opened++; if (!wantCam || document.hidden) stop(); clear(); } catch { selfie = false; home('That camera could not start. Tap Start camera to go back.'); }
  waking = false; $('flip').disabled = false; mirror(); buttons();
};
document.addEventListener('visibilitychange', () => { if (document.hidden) { stopCount(); if (stream) stop(); } else if (wantCam && !stream && $('edit').hidden) camera(); });
$('cam').onclick = camera; $('practice').onclick = () => open('still', scene); $('pick').onclick = () => $('file').click(); $('change').onclick = () => { menu(false); home(); };
const menu = on => { $('menu').hidden = !on; $('more').setAttribute('aria-expanded', on); }; $('more').onclick = () => menu($('menu').hidden); cv.addEventListener('pointerdown', () => menu(false));
if (!document.querySelector('link[rel=manifest]')) $('privacy').hidden = true;
$('voice').hidden = !self.speechSynthesis; $('voice').onclick = () => { voice = !voice; $('voice').setAttribute('aria-pressed', voice); if (voice) speak('Voice on', true); else speechSynthesis.cancel(); };
$('timer').onclick = () => { timer = { 0: 3, 3: 10, 10: 0 }[timer]; $('timer').setAttribute('aria-pressed', !!timer); $('timer').dataset.is = timer ? timer + ' seconds' : 'Off'; };
function stopCount() { clearInterval(counting); counting = 0; $('count').hidden = true; }
$('snap').onclick = () => { autoSnap = !autoSnap; lined = performance.now(); $('snap').setAttribute('aria-pressed', autoSnap); };
$('torch').onclick = async () => { try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: !torch }] }); torch = !torch; $('torch').setAttribute('aria-pressed', torch); } catch { $('torch').hidden = true; } };
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const im = new Image(), u = URL.createObjectURL(f);
  try { im.src = u; await im.decode(); const k = Math.min(1, 4000 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); open('still', c); }
  catch { home('That file could not be opened as a photo. Try a JPEG or PNG.'); } URL.revokeObjectURL(u);
};
$('check').onclick = () => { checking = !checking; $('check').setAttribute('aria-pressed', checking); $('diag').hidden = !checking; };
$('straight').setAttribute('aria-pressed', straight); $('straight').onclick = () => { straight = !straight; $('straight').setAttribute('aria-pressed', straight); try { localStorage.setItem('straight', straight ? 'on' : 'off'); } catch {} sense(); };
$('hires').setAttribute('aria-pressed', hires); $('hires').onclick = () => { hires = !hires; $('hires').setAttribute('aria-pressed', hires); try { localStorage.setItem('hires', hires ? 'on' : 'off'); } catch {} };
$('grid').onclick = () => { grid = !grid; $('grid').setAttribute('aria-pressed', grid); };
$('clear').onclick = () => { hush = true; clear(); };
$('auto').onclick = () => { auto = !auto; hush = false; $('auto').setAttribute('aria-pressed', auto); if (!box) { clear(); first = auto && mode === 'still'; } };
// Picks a frame. The view is followed while the model thinks, so the answer lands in the right place even if the phone moved.
const fc = document.createElement('canvas'); fc.width = fc.height = 320; const fctx = fc.getContext('2d', { willReadFrequently: true });
const FULL = { cx: .5, cy: .5, s: 1 };
async function seek(n) {
  if (wait) return; const cam = mode === 'cam', v = cam ? HOME : { ...view }, job = wait = { px: null, g: null, track: null, box: FULL, lost: false }; let sq;
  if (!box) say('Looking for a shot…');
  if (cam) { const d = await readLive(true); if (wait !== job) return; job.px = d.px; job.g = d.g; job.track = createTracker(d.g, AW, AH, FULL); sq = d.sq; }
  else { const small = shrinkView(v); job.px = grab(v, small); fctx.drawImage(small, 0, 0, 320, 320); sq = fctx.getImageData(0, 0, 320, 320).data; }
  const map = await finder.run(sq);
  if (wait !== job) return; wait = null; if (draft || job.lost) return;
  const list = map ? frameSubject(map, 48, 64) : [];
  for (const b of suggest(job.px, AW, AH)) if (!b.plain && list.length < 4 && list.every(o => Math.hypot(o.cx - b.cx, o.cy - b.cy) > .2 || Math.abs(o.s - b.s) > .25)) list.push(b);
  if (!list.length) { rest = performance.now() + 1500; if (!box) say('Nothing stands out here. Point somewhere else.'); return; }
  const b = list[n % list.length], f = job.box;
  lock(mode === 'cam' ? { cx: f.cx + (b.cx - .5) * f.s, cy: f.cy + (b.cy - .5) * f.s, s: b.s * f.s } : { cx: (b.cx - .5) / v.z + v.cx, cy: (b.cy - .5) / v.z + v.cy, s: b.s / v.z }, false, job.g); reason = b.why || ''; if (mode === 'cam') navigator.vibrate?.(15);
}
// True while the finder is still arriving. After 25 seconds the simpler colour method takes over until it is ready.
function getting() { if (finder.state !== 'loading' || performance.now() - finder.since > 25000) return false; if (!box) say(`Getting ready, first time only… ${finder.pct}%`); return true; }
$('find').onclick = () => { idea = box ? idea + 1 : 0; seek(idea); };
// The sensor is read only while the camera runs, for the level line and for straightening. Pointed at the floor or sky there is no level to speak of.
const sense = () => { const need = !!stream && (showLevel || straight); (need ? addEventListener : removeEventListener)('devicemotion', onTilt); };
const onTilt = e => { const g = e.accelerationIncludingGravity; if (!g || g.x === null) return; if (Math.hypot(g.x, g.y) > 5.5) tiltAt = performance.now(); const a = Math.atan2(g.x, g.y) * 180 / Math.PI, v = ((a + 45) % 90 + 90) % 90 - 45; tilt = tilt === null ? v : tilt * .8 + v * .2; };
$('level').onclick = async () => {
  if (showLevel) { showLevel = false; sense(); $('level').setAttribute('aria-pressed', false); return; }
  try { if (DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission() === 'denied') throw 0; const p = await Promise.race([Promise.resolve(self.claude?.use?.('permissions')), new Promise(r => setTimeout(r, 1500))]); if (p?.request) await p.request(['motion']); } catch { $('level').hidden = true; say('The level is not available on this phone'); return; }
  tilt = null; showLevel = true; sense(); $('level').setAttribute('aria-pressed', true); setTimeout(() => { if (showLevel && tilt === null) { showLevel = false; $('level').hidden = true; } }, 1500);
};

// Darkroom
let shot = null, look = 'none', seed = 1, dl = null;
Promise.resolve(self.claude?.use?.('downloads')).then(d => dl = d, () => {});
const opts = () => ({ strength: $('strength').value / 100, grain: $('grain').value / 100, leak: $('leak').value / 100, seed });
const fixes = () => ({ auto: $('autofix').value / 100, bright: $('bright').value / 50, warm: $('warm').value / 50, sharp: $('sharp').value / 100, turn: $('turn').value / 10, blur: $('blur').value / 100 });
// The subject of the finished photo, for blurring behind it and for cropping round it.
const SHAPES = [['Full', 0], ['4:5', .8], ['Square', 1], ['9:16', .5625]]; let subject = null, shape = 0;
function shapes() { const row = $('shapes'); row.textContent = ''; for (const [t, v] of SHAPES) { const b = document.createElement('button'); b.textContent = t; b.setAttribute('aria-pressed', v === shape); b.onclick = () => { shape = v; shapes(); preview(); }; row.append(b); } }
async function findSubject() {
  const mine = shot; fctx.imageSmoothingQuality = 'high'; fctx.drawImage(mine, 0, 0, 320, 320); const map = await finder.run(fctx.getImageData(0, 0, 320, 320).data, true); if (shot !== mine) return;
  const w = 360, h = Math.round(w * mine.height / mine.width), s = map ? subjectMask(map, 320, greyOf(mine, w, h), w, h) : null;
  if (s) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), d = g.createImageData(w, h); s.m.forEach((v, i) => { d.data[i * 4] = v * 255; d.data[i * 4 + 3] = 255; }); g.putImageData(d, 0, 0); s.canvas = c; }
  subject = s; if (s && mode === 'cam' && checked && !checked.bad && $('held').hidden && missed(checked, (x, y) => s.m[(y * h | 0) * w + (x * w | 0)] > .6)) verdict(true, 'The background is sharper than your subject. Tap the subject on screen to focus, then retake it.');
  $('blur').disabled = !s; $('blurnote').textContent = s ? 'Shapes keep your subject in the picture.' : map ? 'No clear subject in this one, so there is nothing to blur behind.' : 'Blur is not ready yet. It works once the first download has finished.'; if (shape) preview();
}
function develop(w, id, o, f = fixes()) {
  const q = shape ? shapeBox(shot.width / shot.height, shape, subject) : { x: 0, y: 0, w: 1, h: 1 }, c = document.createElement('canvas'), full = shot.width * q.w; c.width = Math.round(Math.min(w, full, shape ? w * Math.min(1, 1.1 * shape) : w)); c.height = Math.round(c.width * shot.height * q.h / full); const g = c.getContext('2d', { willReadFrequently: true }), W = c.width, H = c.height, a = f.turn * Math.PI / 180, z = Math.cos(a) + Math.abs(Math.sin(a)) * Math.max(H / W, W / H);
  const put = (g, im, W, H) => { g.imageSmoothingQuality = 'high'; if (a) { g.translate(W / 2, H / 2); g.rotate(a); g.scale(z, z); g.translate(-W / 2, -H / 2); } g.drawImage(im, -q.x * W / q.w, -q.y * H / q.h, W / q.w, H / q.h); g.setTransform(1, 0, 0, 1, 0, 0); }; put(g, shot, W, H);
  if (id !== 'raw') {
    const d = g.getImageData(0, 0, W, H); enhance(d.data, W, H, f);
    if (f.blur && subject) { const mw = Math.min(480, W), mh = Math.round(mw * H / W), t = document.createElement('canvas'); t.width = mw; t.height = mh; const tg = t.getContext('2d', { willReadFrequently: true }); put(tg, subject.canvas, mw, mh); const p = tg.getImageData(0, 0, mw, mh).data, m = new Float32Array(mw * mh); for (let i = 0; i < m.length; i++) m[i] = p[i * 4] / 255; blurBehind(d.data, W, H, m, mw, mh, f.blur); }
    if (id !== 'none') applyLook(d.data, W, H, id, o); g.putImageData(d, 0, 0);
  } return c;
}
let raf = 0, compare = false, fine = 0; const show = n => { const c = compare ? develop(n, 'raw', {}, { turn: fixes().turn }) : develop(n, look, opts()), o = $('out'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); o.hidden = false; $('held').hidden = true; };
// Quick picture while a slider moves, then a sharper one that fills the screen's own pixels.
function preview() { cancelAnimationFrame(raf); clearTimeout(fine); raf = requestAnimationFrame(() => { show(800); fine = setTimeout(() => { if (!$('edit').hidden && $('held').hidden) show(1500); }, 220); }); }
$('out').onpointerdown = () => { compare = true; preview(); }; $('out').onpointerup = $('out').onpointercancel = $('out').onpointerleave = () => { if (compare) { compare = false; preview(); } }; $('out').oncontextmenu = e => e.preventDefault();
function thumbs() { const f = { auto: .6 }; for (const b of $('looks').children) { const c = b.firstChild, s = develop(152, b.dataset.id, { strength: .85, grain: .1 }, f); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); } }

// Taking the picture. A quick burst is always taken; then the phone's own full-size photo if the browser can. The better one is kept.
const greyOf = (c, w, h) => { const t = document.createElement('canvas'); t.width = w; t.height = h; const g = t.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h); const p = g.getImageData(0, 0, w, h).data, o = new Float32Array(w * h); for (let i = 0; i < o.length; i++) o[i] = .3 * p[i * 4] + .59 * p[i * 4 + 1] + .11 * p[i * 4 + 2]; return o; };
const crop = (v, w) => { const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w / .75); const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; paint(g, c.width, c.height, v); return c; };
const nextFrame = () => new Promise(r => { const s = video.currentTime, t0 = performance.now(), go = () => video.currentTime !== s || performance.now() - t0 > 180 ? r() : requestAnimationFrame(go); requestAnimationFrame(go); });
const limit = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
async function burst(v, n = 5, most = 1800) { const w = Math.round(Math.min(most, rect(v)[2])), F = []; for (let i = 0; i < n; i++) { F.push(crop(v, w)); if (i < n - 1) await nextFrame(); } return F; }
// High resolution without the phone's own photo: the live feed is switched to its largest size for a moment, then back.
async function bigBurst(v) {
  const tr = stream.getVideoTracks()[0], set = tr.getSettings(), w0 = video.videoWidth, a0 = video.videoWidth / video.videoHeight, small = { width: { ideal: set.width }, height: { ideal: set.height }, frameRate: { ideal: 30 } }; let F = null;
  try {
    await limit(tr.applyConstraints({ width: { ideal: 4096 }, height: { ideal: 3072 }, frameRate: { ideal: 30 } }), 3000); for (let i = 0; i < 20 && video.videoWidth <= w0 * 1.1; i++) await new Promise(r => setTimeout(r, 100));
    if (video.videoWidth > w0 * 1.1 && Math.abs(video.videoWidth / video.videoHeight / a0 - 1) < .03) { for (let i = 0; i < 6; i++) await nextFrame(); F = await burst(v, 3, 3072); } // same shape, so the same framing; a few frames let the light settle
  } catch {}
  try { await limit(tr.applyConstraints(small), 3000); } catch {} trusted = false; return F;
}
async function stack(F) {
  const gw = 360, gh = 480, G = F.map(c => greyOf(c, gw, gh)), S = G.map(g => sharpness(g, gw, gh)), best = S.indexOf(Math.max(...S)), W = F[0].width, H = F[0].height, px = [F[best].getContext('2d').getImageData(0, 0, W, H).data], t = document.createElement('canvas'); t.width = W; t.height = H; const g = t.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < F.length; i++) { if (i === best || S[i] < S[best] * .45) continue; const m = align(G[best], G[i], gw, gh); if (!m) continue; await new Promise(r => setTimeout(r)); const [a, b, c, d, e, f] = enlarge(m, W / gw), D = a * d - b * c; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(d / D, -c / D, -b / D, a / D, (b * f - d * e) / D, (c * e - a * f) / D); g.drawImage(F[i], 0, 0); px.push(g.getImageData(0, 0, W, H).data); }
  if (px.length > 1) { const c = F[best].getContext('2d'); c.putImageData(new ImageData(merge(px), W, H), 0, 0); } return { canvas: F[best], frames: px.length };
}
// The phone's own photo. In high resolution mode the largest size it offers is asked for by name.
async function snapPhoto(tr) {
  const ic = new ImageCapture(tr); if (hires) try { const c = await limit(ic.getPhotoCapabilities(), 1500), W = c.imageWidth?.max, H = c.imageHeight?.max; if (W && H) return await limit(ic.takePhoto({ imageWidth: W, imageHeight: H }), 8000); } catch (e) { if (e.message === 'slow') throw e; }
  return limit(ic.takePhoto(), hires ? 6000 : 4000);
}
async function fullPhoto(v, ref) {
  const tr = stream.getVideoTracks()[0]; if (!('ImageCapture' in self) || tr.readyState !== 'live') { shotFrom = 'live view, no photo support'; return null; }
  const [vw, vh] = size(), b = base(), im = await createImageBitmap(await snapPhoto(tr), { imageOrientation: 'from-image' }), pw = 300, ph = Math.round(300 * im.height / im.width), g0 = greyOf(im, pw, ph); let r = locate(ref, AW, AH, g0, pw, ph); const seen = `${im.width}×${im.height}, match ${r ? r.score.toFixed(2) : 'none'}`;
  // A small hand movement can spoil the match. When both pictures have the same shape they show the same view, so it is safe to use anyway.
  if (!r || r.score < .8) { let m = 0; for (const q of g0) m += q; if (Math.abs(im.width / im.height / (vw / vh) - 1) < .03 && m / g0.length > 6) r = { x: b.x / vw, y: b.y / vh, w: b.w / vw, h: b.h / vh }; else { im.close(); shotFrom = 'live view, photo ' + seen; return null; } }
  const x = (r.x + (v.cx - .5 / v.z) * r.w) * im.width, y = (r.y + (v.cy - .5 / v.z) * r.h) * im.height, w = r.w / v.z * im.width, h = r.h / v.z * im.height;
  if (w < Math.min(1800, rect(v)[2]) * 1.05) { im.close(); shotFrom = 'live view, photo ' + seen; return null; } const c = document.createElement('canvas'); c.width = Math.round(Math.min(hires ? 4096 : 3000, w)); c.height = Math.round(c.width / .75); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, x, y, w, h, 0, 0, c.width, c.height); im.close(); shotFrom = 'phone photo ' + seen; return c;
}
$('shut').onclick = () => {
  if (counting) { stopCount(); say(idle()); return; } if (!timer || mode !== 'cam' || busy) return take(); menu(false); let n = timer; const show = () => { $('count').textContent = n; $('count').hidden = false; say('Tap the shutter again to stop'); if (n <= 3) speak(String(n), true); }; show();
  counting = setInterval(() => { if (--n > 0) show(); else { stopCount(); take(); } }, 1000);
};
// How far to turn the photo to make it level: from the phone's tilt sensor, or from a strong straight edge when there is no sensor reading.
function level(live, a, b) {
  let t = null; if (live && a !== null) { if (b !== null && Math.abs(a - b) > 2.5) return 0; t = a; }
  else if (live && tilt !== null) return 0; // the sensor works, but the phone points at the floor or the sky
  else { const k = 320 / Math.max(shot.width, shot.height), w = Math.round(shot.width * k), h = Math.round(shot.height * k), e = tiltOf(greyOf(shot, w, h), w, h); if (e && e.trust > 1.2 && e.peak > 1.5) t = e.tilt; }
  return t !== null && Math.abs(t) >= .7 && Math.abs(t) <= 9 ? t : 0; // a bigger tilt is probably on purpose
}
let softs = 0, checked = null;
function soft(v) {
  const w = Math.round(Math.min(900, shot.width * .8)), h = Math.round(w * shot.height / shot.width); checked = softness(greyOf(shot, w, h), w, h); if (!checked || checked.blur < .43) { softs = 0; return ''; }
  softs++; checked.bad = true; const z = v.z * (stream?.getVideoTracks()[0]?.getSettings().zoom || 1); speak('That one looks blurry', true);
  return z > 1.9 ? 'This looks soft because of the zoom. Step closer and retake it.' : softs > 1 ? 'Blurry again. Wipe the lens, hold still and retake it.' : 'This looks blurry. Hold still and retake it.';
}
function verdict(bad, text) { $('note').textContent = text; $('note').classList.toggle('bad', !!bad); $('back').textContent = bad ? 'Retake' : 'Back'; }
async function take() {
  const [, , sw] = rect(view); if (busy || !sw || !size()[0]) return; busy = true; const why = was && !byHand && box ? reason : ''; menu(false); $('shoot').classList.add('busy'); const v = { ...view }, live = mode === 'cam', lean = () => performance.now() - tiltAt < 400 && tilt !== null ? (selfie ? tilt : -tilt) : null, lean0 = lean(); let info = '';
  try {
    if (mode === 'cam') {
      say('Hold still…'); let F = await burst(v); const ref = Float32Array.from(grey()); let full = null; shotFrom = ''; try { full = await fullPhoto(v, ref); } catch (e) { shotFrom = 'live view, photo failed: ' + (e.name || 'error') + ' ' + (e.message || ''); }
      if (full) shot = full; else { if (hires) { const big = await bigBurst(v); if (big) { F = big; shotFrom += ' (large feed)'; } } say('Finishing…'); const r = await stack(F); shot = r.canvas; if (r.frames > 2) info = `${r.frames} frames combined for less noise.`; }
    } else shot = crop(v, Math.round(Math.min(3000, sw)));
  } catch { shot = crop(v, Math.round(Math.min(1800, sw))); }
  busy = false; $('shoot').classList.remove('busy'); if (mode === 'start') return; subject = null; $('turn').value = 0; shape = 0; $('blur').value = 0; $('blur').disabled = true; $('blurnote').textContent = 'Looking for the subject…'; shapes();
  seed = 1 + (Math.random() * 1e6 | 0); $('shoot').hidden = true; $('edit').hidden = false; $('more').hidden = $('auto').hidden = $('flip').hidden = $('tip').hidden = true; for (const i of ['bright', 'warm']) $(i).value = 0; styles();
  const lean1 = lean(), fixed = straight ? level(live, lean0, lean1) : 0, bad = live ? soft(v) : ''; if (fixed) $('turn').value = Math.round(fixed * 10);
  verdict(bad, `${shot.width < 900 ? `Small crop, ${shot.width} × ${shot.height}.` : `${(shot.width * shot.height / 1e6).toFixed(1)} megapixels.`} ${bad || (fixed ? `Straightened by ${Math.abs(fixed).toFixed(1)}°. ` : '') + (shot.width < 900 ? 'Getting closer keeps more detail.' : why || info || (fixed ? '' : 'Press the photo to compare.'))}`.trim());
  const L = $('looks'); L.textContent = ''; for (const l of [{ id: 'none', name: 'No look' }, ...LOOKS]) { const b = document.createElement('button'); b.dataset.id = l.id; b.append(document.createElement('canvas'), l.name); b.setAttribute('aria-pressed', l.id === look); b.onclick = () => { look = l.id; for (const q of L.children) q.setAttribute('aria-pressed', q === b); preview(); }; L.append(b); } setTimeout(thumbs, 60);
  preview(); findSubject();
}
for (const i of ['blur', 'strength', 'grain', 'leak', 'autofix', 'bright', 'warm', 'sharp', 'turn']) $(i).oninput = () => { styles(); preview(); };
// Natural keeps the photo close to what the camera saw; Enhanced is the usual clean-up. The choice stays for the next photos.
const STYLES = { natural: { autofix: 12, sharp: 8 }, enhanced: { autofix: 60, sharp: 30 } };
function styles() { for (const n in STYLES) $(n).setAttribute('aria-pressed', Object.entries(STYLES[n]).every(([i, v]) => +$(i).value === v)); }
const style = n => { for (const [i, v] of Object.entries(STYLES[n])) $(i).value = v; styles(); };
for (const n in STYLES) $(n).onclick = () => { style(n); $('bright').value = $('warm').value = 0; if (n === 'natural') { look = 'none'; for (const b of $('looks').children) b.setAttribute('aria-pressed', b.dataset.id === 'none'); } try { localStorage.setItem('style', n); } catch {} preview(); };
try { style(localStorage.getItem('style') === 'natural' ? 'natural' : 'enhanced'); } catch { style('enhanced'); }
const tab = n => { for (const [b, p] of [['tabfix', 'fix'], ['tabshape', 'cut'], ['tablook', 'film']]) { $(p).hidden = b !== n; $(b).setAttribute('aria-pressed', b === n); } }; for (const n of ['tabfix', 'tabshape', 'tablook']) $(n).onclick = () => tab(n);
$('back').onclick = () => { $('edit').hidden = true; $('shoot').hidden = false; $('more').hidden = $('auto').hidden = false; $('flip').hidden = mode !== 'cam'; hush = false; view = { ...HOME }; clear(); first = mode === 'still' && auto; if (wantCam && !stream) camera(); };
let made = null; // last finished photo, kept so a second tap on Share is instant
async function finish() {
  const key = JSON.stringify([look, opts(), fixes(), shape]); if (made?.key === key && made.shot === shot) return made.file;
  await new Promise(r => setTimeout(r, 30));
  const make = w => new Promise((r, no) => develop(w, look, opts()).toBlob(b => b ? r(b) : no(new Error('encode')), 'image/jpeg', .95)); let blob; try { blob = await make(9999); } catch { blob = await make(2400); $('note').textContent = 'Saved a little smaller, because the phone is short of memory.'; } const n = new Date(), p = v => String(v).padStart(2, '0');
  const file = new File([blob], `second-look-${n.getFullYear()}${p(n.getMonth() + 1)}${p(n.getDate())}-${p(n.getHours())}${p(n.getMinutes())}${p(n.getSeconds())}.jpg`, { type: 'image/jpeg' });
  made = { key, shot, file }; return file;
}
async function working(b, text, job) { const t = b.textContent; $('save').disabled = $('share').disabled = true; b.textContent = text; try { await job(); } finally { b.textContent = t; $('save').disabled = $('share').disabled = false; } }
const hold = f => { $('held').src = URL.createObjectURL(f); $('held').hidden = false; $('out').hidden = true; $('note').textContent = 'Not saved yet. Press and hold the photo to save it.'; };
$('save').onclick = () => $('note').classList.remove('bad') || working($('save'), 'Saving…', async () => {
  let f; try { f = await finish(); } catch { $('note').textContent = 'The photo could not be made. Close other apps and try again.'; return; }
  try { if (dl) { await dl.save({ filename: f.name, data: f }); $('note').textContent = 'Saved.'; } else if (self === top) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); $('note').textContent = 'Saved to your downloads.'; } else throw 0; }
  catch { hold(f); }
});
try { $('share').hidden = self !== top || !navigator.canShare?.({ files: [new File(['x'], 'x.jpg', { type: 'image/jpeg' })] }); } catch {}
$('share').onclick = () => working($('share'), 'Opening…', async () => {
  try { await navigator.share({ files: [await finish()] }); } catch (e) { if (e.name === 'NotAllowedError') $('note').textContent = 'Photo ready. Tap Share again.'; else if (e.name !== 'AbortError') $('note').textContent = 'Sharing did not work. Use Save photo.'; }
});
if (self === top && 'serviceWorker' in navigator && document.querySelector('link[rel=manifest]')) navigator.serviceWorker.register('sw.js').catch(() => {});
requestAnimationFrame(frame);
