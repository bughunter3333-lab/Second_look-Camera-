// dist/index.html: one self-contained page. site/: the installable app, ready for any static host.
import { readFileSync as r, writeFileSync as w, mkdirSync, cpSync, rmSync } from 'node:fs'; import { createHash } from 'node:crypto';
const js = ['tracker', 'guide', 'suggest', 'looks', 'scene', 'app'].map(f => `// ---- ${f} ----\n` + r(`src/${f}.js`, 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '')).join('\n');
const page = r('src/page.html', 'utf8'), css = r('src/style.css', 'utf8');
mkdirSync('dist', { recursive: true }); w('dist/index.html', page.replace('/*CSS*/', () => css).replace('/*JS*/', () => js));
rmSync('site', { recursive: true, force: true }); cpSync('static', 'site', { recursive: true });
const html = page.replace(/<link rel="stylesheet"[^>]*>\n<style>.*?<\/style>/s, '<link rel="stylesheet" href="style.css"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png"><meta name="theme-color" content="#d9d6cd"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Second Look">')
  .replace(/<meta name="claude:search"[^>]*>/, '<meta name="description" content="Draw a frame, line it up, take a better photo.">').replace('<claude-share></claude-share>', '').replace(/<script>\{.*\}<\/script>/s, '<script type="module" src="app.js"></script>');
const face = "@font-face{font-family:Figtree;src:url(figtree.woff2) format('woff2');font-weight:300 900;font-display:swap}\n";
w('site/index.html', html); w('site/app.js', js); w('site/style.css', face + css);
w('site/sw.js', r('src/sw.js', 'utf8').replace('BUILD', createHash('sha256').update(html + js + css + r('static/manifest.webmanifest')).digest('hex').slice(0, 10))); console.log('built');
