// Standalone review file. Only catalog, puzzle panels and the input fixtures.
import { build } from 'esbuild';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const file = name => new URL(name, import.meta.url);
const mode = process.argv.includes('--selected') ? 'selected' : process.argv.includes('--act1') ? 'act1' : 'all';
const bundle = await build({
  entryPoints: [fileURLToPath(file(mode + '.mjs'))],
  bundle: true, write: false, format: 'iife', target: 'es2022',
  minify: true, charset: 'utf8', metafile: true,
});
if (Object.keys(bundle.metafile.inputs).some(p => /node_modules|world[\\/]|opening[\\/]/.test(p))) {
  throw new Error('퍼즐 단독판에 외부 의존성이 포함됐습니다.');
}
const js = bundle.outputFiles[0].text.replaceAll(/<\/script/gi, '<\\/script');
const css = await readFile(file('check.css'), 'utf8');
const html = (await readFile(file('index.html'), 'utf8'))
  .replace('<link rel="stylesheet" href="./check.css">', () => '<style>' + css + '</style>')
  .replace('<script type="module" src="./all.mjs"></script>', () => '<script>' + js + '</script>');
if (!html.includes(js) || (mode !== 'all' && Object.keys(bundle.metafile.inputs).some(p => /playback|test-helper/.test(p)))) {
  throw new Error('검증판에 잘못된 코드가 포함됐습니다.');
}
const out = file('../.review/SECOND-MAN-' + (mode === 'all' ? 'puzzles' : mode) + '.html');
await mkdir(new URL('.', out), {recursive:true});
await writeFile(out, html);
console.log(fileURLToPath(out), Buffer.byteLength(html), 'bytes');
