// Refresh only the inline assets owned by the opening. No network calls or voice generation.
import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { strict as assert } from 'node:assert'
import { voicePack } from './mix/mix.js'
import { spec } from './flight.js'

const file = path => new URL(path, import.meta.url)
const get = path => readFile(file(path),'utf8')
const html = await get('editor.html')
const initial = JSON.parse(html.split('const initial=')[1].split(';')[0])
const pack = JSON.parse(await get('voice/onyx/SECOND-MAN.voices.json'))
const clips = voicePack(pack, initial.narration)
assert.equal(clips.length, initial.narration.length)
assert.deepEqual([spec.model,spec.panels,spec.cells,spec.engines], ['03','B',6,5])
const approved = clips.map(({id,en,data}) => {
  assert.match(id,/^n[1-6]$/)
  const wav = Buffer.from(data,'base64')
  assert.equal(wav.toString('ascii',0,4),'RIFF')
  assert.equal(wav.toString('ascii',8,12),'WAVE')
  assert.equal(wav.toString('ascii',36,40),'data')
  assert.equal(wav.readUInt32LE(40),wav.length-44)
  return {id,en,data,duration:(wav.length-44)/wav.readUInt32LE(28)}
})
for (const clip of approved) {
  const wav = await readFile(file('voice/onyx/'+clip.id+'.wav'))
  assert.equal(wav.toString('base64'),clip.data)
}
const result = await build({entryPoints:[fileURLToPath(file('flight.js'))],bundle:true,
  format:'iife',globalName:'SecondManFlight',target:'es2022',minify:true,
  write:false,legalComments:'inline'})
const code = result.outputFiles[0].text
const license = await get('../../node_modules/three/LICENSE')
const start = '<!-- BEGIN opening flight bundle -->', end = '<!-- END opening flight bundle -->'
const block = [start, '<script id="flightBundle">', '/* '+license+' */',code,
  '</script>', '<script type="application/json" id="approvedVoices">'+
  JSON.stringify(approved).replaceAll('<','\\u003c')+'</script>',end].join('\n')
assert(!code.toLowerCase().includes('</script'))
const a = html.indexOf(start), b = html.indexOf(end)
assert(a < 0 ? b < 0 : b > a)
const updated = a < 0 ? html.replace('</body>',()=>block+'\n</body>') :
  html.slice(0,a)+block+html.slice(b+end.length)
assert(updated.includes(block))
if (process.argv.includes('--check')) assert(updated===html, 'Run node src/opening/bundle-flight.mjs')
else if (updated!==html) await writeFile(file('editor.html'), updated)
console.log('Opening assets',spec,'Onyx (s)',approved.map(x=>x.duration))
