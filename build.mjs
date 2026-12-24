import { readFileSync as r, writeFileSync as w } from 'node:fs';
const js = ['tracker', 'guide', 'suggest', 'looks', 'scene', 'app'].map(f => `// ---- ${f} ----\n` + r(`src/${f}.js`, 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '')).join('\n');
w('dist/index.html', r('src/page.html', 'utf8').replace('/*CSS*/', () => r('src/style.css', 'utf8')).replace('/*JS*/', () => js)); console.log('built', js.length);
