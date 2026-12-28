// Packs the built page and every asset into one HTML file that opens straight from a folder, with no server.
import fs from 'node:fs'; import path from 'node:path';
const dir = 'node_modules/.single', html = fs.readFileSync(`${dir}/index.html`, 'utf8'); const js = html.match(/<script[^>]*src="([^"]+)"[^>]*><\/script>/), css = html.match(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/);
const read = (p) => fs.readFileSync(path.join(dir, p), 'utf8'); const A = 'public/assets', files = fs.readdirSync(A).sort(); const data = files.map((f) => `${JSON.stringify(f)}:"${fs.readFileSync(`${A}/${f}`).toString('base64')}"`).join(',\n');
const code = read(js[1]).replace(/<\/script/g, '<\\/script');
let out = html.replace(js[0], '').replace(css[0], () => `<style>${read(css[1]).replace(/<\/style/g, '<\\/style')}</style>`);
out = out.replace('</body>', () => `<script>window.__BB={${data}}</script>\n<script type="module">${code}</script>\n</body>`);
fs.writeFileSync('BLACKBOX.html', out); console.log(`BLACKBOX.html ${(out.length / 1048576).toFixed(1)} MB, ${files.length} assets inside`);
