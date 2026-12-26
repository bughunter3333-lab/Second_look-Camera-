// dist/index.html: one self-contained page. site/: the installable app, ready for any static host.
import { readFileSync as r, writeFileSync as w, mkdirSync, cpSync, rmSync } from 'node:fs'; import { createHash } from 'node:crypto';
const js = ['tracker', 'guide', 'suggest', 'subject', 'finder', 'eyes', 'quality', 'enhance', 'looks', 'depth', 'check', 'scene', 'app'].map(f => `// ---- ${f} ----\n` + r(`src/${f}.js`, 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '')).join('\n');
const page = r('src/page.html', 'utf8'), css = r('src/style.css', 'utf8');
mkdirSync('dist', { recursive: true }); w('dist/index.html', page.replace('/*CSS*/', () => css).replace('/*JS*/', () => js));
rmSync('site', { recursive: true, force: true }); cpSync('static', 'site', { recursive: true });
const html = page.replace(/<link rel="stylesheet"[^>]*>\n<style>.*?<\/style>/s, '<link rel="stylesheet" href="style.css"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png"><meta name="theme-color" content="#d9d6cd"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Second Look">')
  .replace(/<meta name="claude:search"[^>]*>/, '<meta name="description" content="Finds the shot, helps you line it up, and adds a film look.">').replace('<claude-share></claude-share>', '').replace(/<script>\{.*\}<\/script>/s, '<script type="module" src="app.js"></script>');
const face = "@font-face{font-family:Figtree;src:url(figtree.woff2) format('woff2');font-weight:300 900;font-display:swap}\n";
mkdirSync('site/ml', { recursive: true }); const O = 'node_modules/onnxruntime-web/dist/'; cpSync(O + 'ort.wasm.bundle.min.mjs', 'site/ml/ort.mjs'); cpSync(O + 'ort-wasm-simd-threaded.wasm', 'site/ml/ort.wasm'); for (const f of ['finder-worker.js', 'eyes-worker.js']) cpSync('src/' + f, 'site/' + f);
// The contact address comes from the host's settings, so it is not stored in the code.
const mail = (process.env.CONTACT_EMAIL || '').trim(), okMail = /^[^\s@<>"'&]+@[^\s@<>"'&]+\.[a-z]{2,}$/i.test(mail); if (mail && !okMail) throw new Error('CONTACT_EMAIL is not a valid address');
w('site/privacy.html', r('static/privacy.html', 'utf8').replace('<!--CONTACT-->', okMail ? `email <a href="mailto:${mail}">${mail}</a>` : 'open an issue on <a href="https://github.com/bughunter3333-lab/Second_look-Camera-/issues">our GitHub page</a>'));
w('site/index.html', html); w('site/app.js', js); w('site/style.css', face + css);
w('site/sw.js', r('src/sw.js', 'utf8').replace('BUILD', createHash('sha256').update(html + js + css + r('static/manifest.webmanifest') + r('src/finder-worker.js') + r('src/eyes-worker.js') + r('site/ml/ort.mjs')).digest('hex').slice(0, 10))); console.log('built');
