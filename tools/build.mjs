import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';

// A single local file can be reviewed on a PC with no dev server or network.
async function renderPage(equipment=false) {
  const entry = equipment ? 'src/core/equipment/view.js' : 'src/core/review.js';
  const page = equipment ? 'equipment.html' : 'index.html';
  const css = equipment ? 'src/ui/equipment.css' : 'src/ui/review.css';
  const output = equipment ? 'dist/SECOND-MAN-equipment.html' : 'dist/SECOND-MAN.html';
  const [{ outputFiles }, template, style, license] = await Promise.all([
    build({ entryPoints: [entry], bundle: true, write: false,
      target: 'es2022', format: 'iife', minify: true, legalComments: 'inline' }),
    readFile(page, 'utf8'), readFile(css, 'utf8'),
    readFile('node_modules/three/LICENSE', 'utf8')
  ]);
  const bundle = outputFiles[0].text.replaceAll(/<\/script/gi, '<\\/script');
  const html = template
    .replace('<link rel="stylesheet" href="./'+css+'">', () => '<style>' + style + '</style>')
    .replace('<script type="module" src="./'+entry+'"></script>',
      () => '<!--\n' + license + '\n-->\n<script>' + bundle + '</script>');
  await mkdir('dist', { recursive: true });
  await writeFile(output, html);
  return html;
}

const reviewEquipment=process.argv.includes('--equipment');
if (!reviewEquipment) await renderPage();
await renderPage(true);
if (process.argv.includes('--serve') || reviewEquipment) {
  const port = Number(process.env.PORT || (reviewEquipment ? 4191 : 4187));
  createServer(async (req, res) => {
    const path=req.url.split('?')[0];
    if (!['/','/equipment'].includes(path)) return res.writeHead(404).end();
    try {
      const html = await renderPage(reviewEquipment || path==='/equipment');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(html);
    } catch (error) {
      console.error(error);
      res.writeHead(500).end('Build failed');
    }
  }).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
}
