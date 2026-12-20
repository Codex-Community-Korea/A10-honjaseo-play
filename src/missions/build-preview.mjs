// Run from the repo with node src/missions/build-preview.mjs
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const here = new URL('./', import.meta.url);
const source = file => readFile(new URL(file, here), 'utf8');
const output = new URL('./.review/SECOND-MAN-C.html', here);
const [html, css, license, result] = await Promise.all([
  source('./preview.html'), source('./preview.css'), source('../../node_modules/three/LICENSE'),
  build({
    stdin: { contents: "import './bridge.mjs'; import './preview.mjs';", resolveDir: fileURLToPath(here) },
    bundle: true, write: false, minify: true, format: 'iife', target: 'es2022',
  }),
]);
const js = result.outputFiles[0].text.replaceAll(/<\/script/gi, '<\\/script');
const page = html.replace('<link rel="stylesheet" href="./preview.css">', () => '<style>' + css + '</style>')
  .replace('<script type="module" src="./preview.mjs"></script>', () =>
    '<!-- Three.js\n' + license + '\n-->\n<script>' + js + '</script>');
await mkdir(new URL('./', output), { recursive: true });
await writeFile(output, page);
console.log(fileURLToPath(output));
