# Camera coach web app: short design

Status: approved by Emon in chat, 24 Dec 2026. Working title only; name still open.

## Intent
A phone camera that helps you notice and line up a better photo. Inspired by the
idea behind Framed, with its own name, look and code. My reading, not stated by
Emon: a personal/portfolio project first, not a public store launch.

## Goals
- Full-screen camera with 3x3 grid, level line, and zoom where the device exposes it.
- Draw a frame: drag a yellow box; it locks to the scene on release.
- Guidance: arrows and short prompts; the box turns green when lined up.
- Find the shot: one tap suggests a frame, using on-device subject detection and
  composition rules.
- Five or six original film looks with grain and light leaks, applied after the shot.
- Save or share the finished photo.

## Non-goals for now
Payments, accounts, RAW, AI coaching, native store apps.

## Anti-goals
- Copying Framed's name, branding, assets or screen design.
- Uploading photos or camera frames. Everything stays on the phone.
- A box that drifts off its subject while still claiming to be locked.

## Constraints
- Camera access needs HTTPS and the user's permission.
- Browser zoom, lens and torch control vary by phone, and are weakest on iPhone.
  Detect support; hide controls that do not work.
- Level line needs motion-sensor permission on iPhone.
- Tracking must stay smooth on a mid-range phone.

## Approaches
1. Web app (picked): any phone, no store, fastest to try. Less lens control.
2. Native iPhone/Android: best camera control, but slower and needs store setup.
3. Build on an existing open-source Android project: head start, but Android only,
   and quality and licence are unchecked.

## Behaviour that matters
- If tracking is lost, say so and offer to redraw. Never guess silently.
- Camera denied or missing: explain, and allow choosing an existing photo to edit.
- If subject detection finds nothing, fall back to composition rules.

## Order
Tracking first, tested against recorded or synthetic movement, then on a real
phone. Then guidance, capture, suggestions, film looks.

## Left to the builder
Tracking method, detection model, film look recipes, visual styling, file layout.
