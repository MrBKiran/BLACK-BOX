// Packs the built page as index.html plus a handful of plain scripts, for hosts that only serve web pages and scripts.
import fs from 'node:fs'; import path from 'node:path';
const dir = 'node_modules/.single', out = 'node_modules/.parts'; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(`${dir}/index.html`, 'utf8'), js = html.match(/<script[^>]*src="([^"]+)"[^>]*><\/script>/), css = html.match(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/);
fs.writeFileSync(`${out}/app.js`, `(() => {${fs.readFileSync(path.join(dir, js[1]), 'utf8').replaceAll('import.meta.resolve', 'null').replaceAll('import.meta.url', 'document.baseURI')}\n})();`); fs.copyFileSync(path.join(dir, css[1]), `${out}/style.css`);
const A = 'public/assets', files = fs.readdirSync(A).map((f) => [f, fs.statSync(`${A}/${f}`).size]).sort((a, b) => b[1] - a[1]), map = {}; const P = Array.from({ length: 8 }, () => ({ n: 0, f: [] }));
for (const [f, n] of files) { P.sort((a, b) => a.n - b.n); P[0].n += n; P[0].f.push(f); }
P.forEach((p, i) => { const name = `scene-${i + 1}.js`; fs.writeFileSync(`${out}/${name}`, `Object.assign(window.__BB??={},{${p.f.map((f) => { map[f] = `./${name}`; return `${JSON.stringify(f)}:"${fs.readFileSync(`${A}/${f}`).toString('base64')}"`; }).join(',\n')}});`); });
fs.writeFileSync(`${out}/index.html`, html.replace(', viewport-fit=cover', '').replace(js[0], '').replace(css[0], '<link rel="stylesheet" href="./style.css" />').replace('</body>', () => `<script>window.__BBP=${JSON.stringify(map)}</script>\n<script src="./app.js"></script>\n</body>`));
console.log(fs.readdirSync(out).map((f) => `${f} ${(fs.statSync(`${out}/${f}`).size / 1048576).toFixed(1)} MB`).join(', '));
