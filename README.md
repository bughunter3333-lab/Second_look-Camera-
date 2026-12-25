# Second Look

A camera web app that helps you line up a better photo. Point it at something and it marks a frame by itself. Follow the prompts until it turns green, take the shot, then add a film look.

- Follows the frame with its own motion tracker, on the phone
- Finds the main subject with a small AI model that runs on the phone, and frames it by itself. You can also draw your own
- Takes full-size photos where the browser allows it, and otherwise lines up and merges a burst of frames to cut noise
- Balances light, colour and sharpness, with sliders to adjust it
- Six film looks with grain and light leaks
- Installs to the home screen and opens offline
- No accounts, no uploads

## Run it

    npm ci
    npm run build
    npx serve site

Browsers only allow the camera on `localhost` or over HTTPS. To put it online, host the `site` folder anywhere; `vercel.json` has the settings and security headers for Vercel.

## Test it

    npm test

The browser test in `test/e2e.mjs` also needs Playwright and ffmpeg.

## Known limits

- Zoom and the level only appear on browsers that support them.
- Tracking needs some detail in the view, so plain walls and very dark scenes will not lock.
- Small frames give small photos.

## Credits

The subject finder is the small version of [U2-Net](https://github.com/xuebinqin/U-2-Net), run with [ONNX Runtime Web](https://github.com/microsoft/onnxruntime). It is downloaded once, on first use. The Figtree font is under the SIL Open Font License (`static/figtree-LICENSE.txt`).

## Android app

`android/` wraps the live site as an Android app (`com.secondlook`) with a Trusted Web Activity. To build it, set `ANDROID_HOME`, set `SECOND_LOOK_KEYS` to the private folder that holds the signing key, then run `gradle bundleRelease` inside `android/`. The signing key must never be added to this repo. `static/.well-known/assetlinks.json` lists the certificates that may open the site full screen; add Google Play's app signing fingerprint there after the first upload.
