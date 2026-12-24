# Second Look

A camera web app that helps you line up a better photo. Draw a frame round what caught your eye, follow the prompts until it turns green, take the shot, then add a film look.

- Follows the frame with its own motion tracker, on the phone
- Suggests a frame by finding what stands out in the view
- Six film looks with grain and light leaks
- Installs to the home screen and opens offline
- No accounts, no uploads, no dependencies

## Run it

    node build.mjs
    npx serve site

Browsers only allow the camera on `localhost` or over HTTPS. To put it online, host the `site` folder anywhere; `vercel.json` has the settings and security headers for Vercel.

## Test it

    npm test

The browser test in `test/e2e.mjs` also needs Playwright and ffmpeg.

## Known limits

- Zoom and the level only appear on browsers that support them.
- Tracking needs some detail in the view, so plain walls and very dark scenes will not lock.
- Small frames give small photos.

The Figtree font is under the SIL Open Font License (`static/figtree-LICENSE.txt`).
