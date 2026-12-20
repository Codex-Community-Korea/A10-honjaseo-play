import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

const routes = new Map([
  ['/', 'index.html'],
  ['/editor.html', '../editor.html'],
  ['/mediabunny.mjs', 'node_modules/mediabunny/dist/bundles/mediabunny.min.mjs'],
  ...['app.js', 'media.js', 'mix.js', 'style.css'].map(file => ['/' + file, file])
])
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css' }

const server = createServer(async (request, response) => {
  const file = routes.get(request.url.split('?')[0])
  if (!file || !['GET', 'HEAD'].includes(request.method)) return response.writeHead(404).end()
  try {
    const bytes = await readFile(new URL(file, import.meta.url))
    response.writeHead(200, {
      'Content-Type': types[extname(file)] + '; charset=utf-8',
      'Cache-Control': 'no-store', 'X-Frame-Options': 'SAMEORIGIN',
      'X-Content-Type-Options': 'nosniff', 'Content-Length': bytes.length
    }).end(request.method === 'HEAD' ? undefined : bytes)
  } catch (error) {
    console.error(error.message)
    response.writeHead(500).end('Check editor.html and run npm ci inside src/opening/mix.')
  }
})
server.listen(49180, '127.0.0.1', () => console.log('SECOND MAN · http://127.0.0.1:49180/'))
