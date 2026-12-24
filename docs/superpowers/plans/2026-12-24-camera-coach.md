# Camera Coach Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A phone web app that locks a drawn frame to the scene, guides you to it, takes the photo and adds a film look.

**Architecture:** Pure logic modules (tracking, guidance, suggestion, looks) tested in Node, plus one UI module. A build script inlines them into one HTML file with no dependencies.

**Tech Stack:** Plain JavaScript, Canvas 2D, getUserMedia, `node --test`, Playwright for the browser check.

**Spec:** `docs/superpowers/specs/2026-12-24-camera-coach-design.md`

## Global Constraints
- Own name and look; no Framed branding or assets.
- No network requests after load; photos and frames stay on the phone.
- Hide controls the device does not support.
- Boxes are `{cx, cy, s}` in 0..1 of the 3:4 view; `s` is the side fraction on both axes.

## Review Focus
1. Camera covered or cut to another scene: tracker reports lost, never "locked".
2. Blank wall or sky: starting a lock is refused, or reported lost, without errors.
3. Camera denied or missing: explanation plus "choose a photo".
4. Box drawn at an edge or as a tiny tap: clamped inside the view, minimum size.
5. Leaving the app mid-lock: camera restarts on return.

### Task 1: Tracker
**Files:** `src/tracker.js`, `test/tracker.test.mjs`
**Produces:** `createTracker(gray, w, h, box)` returning `{update(gray) -> {box, lost, score}}`
- [ ] Failing tests: pan error < 0.03 after 40 frames; zoom to 1.8x size error < 10%; scene cut gives `lost`; flat image gives `lost`
- [ ] Implement: coarse global shift, corner patches, robust similarity fit, keyframe check
- [ ] Tests pass; commit

### Task 2: Guidance and suggestion
**Files:** `src/guide.js`, `src/suggest.js`, `test/guide.test.mjs`
**Produces:** `guide(box, wasAligned) -> {aligned, text, dx, dy}`; `clampBox(box)`; `suggest(rgba, w, h) -> [box]`
- [ ] Failing tests: each direction, closer, back, aligned; clamp; suggestion contains an off-centre bright subject; flat image still returns a box
- [ ] Implement; tests pass; commit

### Task 3: Film looks
**Files:** `src/looks.js`, `test/looks.test.mjs`
**Produces:** `LOOKS`, `applyLook(rgba, w, h, id, {strength, grain, leak, seed})` in place
- [ ] Failing tests: strength 0 leaves pixels unchanged; six looks differ; alpha intact; same seed repeats
- [ ] Implement; tests pass; commit

### Task 4: App and build
**Files:** `src/app.js`, `src/page.html`, `src/style.css`, `build.mjs`, `test/e2e.mjs`
- [ ] Browser check with a moving fake camera: draw, lock, follow, capture, look, save; also camera denied
- [ ] Implement, build `dist/index.html`, look at screenshots; commit
