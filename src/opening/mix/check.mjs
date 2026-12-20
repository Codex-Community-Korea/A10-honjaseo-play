// Run against the local D2 server. Synthetic tones exist only in the disposable browser context.
import { chromium } from 'playwright-core'
import { Input, ALL_FORMATS, FilePathSource } from 'mediabunny'
import { strict as assert } from 'node:assert'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { RATE, frameCount, wave, sceneTime } from './mix.js'

const onyx = process.argv.includes('--onyx')
const bake=onyx&&process.argv.includes('--bake')
const override = ['a','b','c','d','e','f','g','h','i'].find(x=>process.argv.includes('--look='+x))
const look = override || (bake?'i':onyx?'h':'a')
const review = onyx || process.argv.includes('--review')
const absolute = process.argv.includes('--absolute')
const finalB=onyx&&!absolute
const duration = absolute||finalB ? 48.05 : 47.05
const dir = fileURLToPath(new URL(onyx ? 'dist/onyx/v1.1/'+(absolute?'absolute/':'') : absolute ? 'dist/absolute/' : 'dist/pace/', import.meta.url))
const projectName = 'SECOND-MAN-' + (bake?'1080p-':'') + (onyx ? (look==='f'||look==='g'?'Glint-':look==='h'?'Insulation-':look==='i'?'Raytrace-':'Cruise-') : '') + duration + (look==='a'?'':'-'+look.toUpperCase())
const browser = await chromium.launch({ channel: process.env.MIX_BROWSER || 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.on('pageerror', error => errors.push(error.message))
page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 1600)) })
page.setDefaultTimeout(15000)
const click = id => page.locator(id).click()
const titleWidths = () => page.locator('#screen').evaluate(canvas => {
  const data = canvas.getContext('2d').getImageData(0, 0, 1280, 720).data
  return [[40, 255], [465, 680]].map(([start, stop]) => {
    let min = 1280, max = 0
    for (let y = start; y < stop; ++y) for (let x = 0; x < 1280; ++x) {
      if (data[(1280 * y + x) * 4] > 100) {
        min = Math.min(min, x)
        max = Math.max(max, x)
      }
    }
    return Math.max(0, max - min + 1)
  })
})
const idle = async () => page.locator('#busy').waitFor({ state: 'hidden', timeout: 30000 })
const load = async (button, files) => {
  const chooser = page.waitForEvent('filechooser')
  await click(button)
  await (await chooser).setFiles(files)
  await idle()
}
const set = async (selector, value) => {
  const control = page.locator(selector)
  await control.fill(String(value))
  await control.dispatchEvent('change')
}
const save = async selector => {
  const wait = page.waitForEvent('download', { timeout: 900000 })
  await click(selector)
  const file = await wait
  await idle()
  return file
}
const json = data => ({ name: 'project.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) })
function tone(hz) {
  const ch = new Float32Array(RATE / 2)
  for (let i = 0; i < ch.length; i++) ch[i] = .36 * Math.sin(hz * 2 * Math.PI * i / RATE)
  return Buffer.from(wave({ count: ch.length, channels: [ch, ch] }))
}
async function movie(ext, duration) {
  await click('#output')
  await page.locator('#format').selectOption(ext)
  const monitor=bake?setInterval(async()=>{
    const s=await page.locator('#operation').textContent({timeout:5000}).catch(()=>null)
    if(s)console.log(s)
  },25000):null
  const download = await save('#movie').finally(()=>clearInterval(monitor))
  const input = new Input({ source: new FilePathSource(await download.path()), formats: ALL_FORMATS })
  try {
    const video = await input.getPrimaryVideoTrack(), audio = await input.getPrimaryAudioTrack()
    const count = (await video.computePacketStats()).packetCount
    const stats = {
      codec: await video.getCodec(), audio: await audio.getCodec(), count,
      videoEnd: await video.computeDuration(), audioEnd: await audio.computeDuration()
    }
    console.log(ext, stats)
    assert.equal(await video.getDisplayWidth(), bake ? 1920 : 1280)
    assert.equal(await video.getDisplayHeight(), bake ? 1080 : 720)
    assert.equal(count, frameCount(duration))
    assert.ok(Math.abs(stats.videoEnd - duration) < .002)
    assert.ok(Math.abs(stats.audioEnd - duration) < .002)
  } finally { input.dispose() }
  return download
}
// Export from the saved mix, without UI overlays or MP4 recompression.
// The Steam capsule has a narrower aspect ratio. Trim only empty margins.
async function titleAssets(original) {
  const path = dir + projectName
  const approved = await readFile(path + '.smmix')
  assert(approved.equals(original), 'The default mix and the review copy differ.')
  await load('#open', path + '.smmix')
  assert.equal(await page.locator('#lighting').inputValue(), String('abcdefghi'.indexOf(look)))
  await click('#titleMode')
  await page.locator('#screen[aria-busy="false"]').waitFor()
  const widths = await titleWidths()
  console.log("Saved session title ink",widths)
  const images=await page.locator('#screen').evaluate(canvas=>{
    const w=1232,h=706,x=(canvas.width-w)/2,y=(canvas.height-h)/2
    const ctx=canvas.getContext('2d')
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data
    for(let j=0;j<canvas.height;j++)for(let i=0;i<canvas.width;i++){
      if(i>=x && i<x+w && j>=y && j<y+h)continue
      const k=(j*canvas.width+i)*4
      if(Math.max(pixels[k],pixels[k+1],pixels[k+2])>4)throw Error('Non-black capsule margin')
    }
    const capsule=document.createElement('canvas')
    capsule.width=w
    capsule.height=h
    capsule.getContext('2d').putImageData(ctx.getImageData(x,y,w,h),0,0)
    return [canvas,capsule].map(c=>c.toDataURL('image/png').split(',')[1])
  })
  for(const [i,name] of ['title','main-capsule'].entries()){
    const png=Buffer.from(images[i],'base64')
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],i ? [1232,706] : [1280,720])
    await writeFile(path+'-'+name+'.png',png)
  }
  assert(Math.abs(widths[0]-494)<=3 && Math.abs(widths[1]-233)<=3)
  await click('#titleMode')
  const titleStart=absolute?44:43
  await set('#start',titleStart)
  assert.equal(await page.locator('#start').inputValue(),titleStart.toFixed(3))
  const clip=await movie('mp4',duration-titleStart)
  await clip.saveAs(path+'-title.mp4')
  assert.deepEqual(errors,[])
  console.log('Title and main capsule saved on the full title. Ink widths', widths)
}
// Compare the new material pass and both solar positions without shifting
// the clock, lens, exposure or ship attitude between images.
async function stills(opening) {
  await mkdir(dir,{recursive:true})
  const flares=look==='f'||look==='g'
  const engines=process.argv.includes('--engines') || look==='h' || look==='i'
  const times=process.argv.includes('--rt-check') ? [24.2,29.4,21+17/24,33.125,17.125,35.5] : engines ? [17.125,21+17/24,22.375,24.2,23,29.4,33.125,35.5,36.75,38.25,40.5,17.5] : flares ? [17.125,21+17/24,17+11/24,21+22/24,21,29.4,32] :
    [23,27.5,29.4,33.125,17.5,36,41,7.35]
  for(const t of times) {
    for(const preset of engines ? ['abcdefghi'.indexOf(look)] : flares ? [5,6] : t===23 ? [1,3,4] : [3,4]) {
      const frame=await page.evaluate(([look,time,scene])=>{
        const api=document.querySelector('#opening').contentWindow.secondManOpening
        api.setLook(look)
        return api.renderFrame(scene,time).toDataURL('image/png').split(',')[1]
      },[preset,t,sceneTime(opening,t)])
      await writeFile(dir+'Pass-'+(+t.toFixed(3))+'-'+'ABCDEFGHI'[preset]+'.png',Buffer.from(frame,'base64'))
    }
    console.log('Rendered',t)
  }
  assert.deepEqual(errors,[])
}
try {
  await page.goto('http://127.0.0.1:49180/?voice=' + (onyx?'onyx':'off') + (absolute ? '&cut=absolute' : '') + (bake ? '&bake=1080&look='+look : override ? '&look=' + override : ''))
  await idle()
  await page.locator('.clip.video canvas').waitFor()
  const initialMix = await save('#save')
  const raw = await readFile(await initialMix.path())
  const { project: { opening } } = JSON.parse(raw.subarray(4, 4 + raw.readUInt32LE(0)))
  assert.equal(opening.durationSec, duration)
  assert.equal(opening.music.startSec, 5)
  const earth = opening.shots.find(s => s.event === 'earthFadeIn')
  assert.equal(earth.diameterToHeight, .1036)
  const hold = opening.shots.find(s => s.event === 'closestApproach')
  const moon = opening.shots.find(s => s.event === 'moonCentered')
  const title = opening.shots.find(s => s.event === 'titleFadeIn')
  assert.equal((hold.untilSec - hold.atSec).toFixed(3), '8.205')
  if(finalB){
    assert.deepEqual([title.atSec,title.revealFrames,title.afterGlitchSec],[43.095,17,.8])
    assert.equal(title.screenInterference,3)
    assert.equal(opening.shots.at(-1).untilSec,47.8)
  }else{
    assert.equal((title.atSec - moon.atSec).toFixed(3), '0.213')
    assert.equal((title.untilSec - title.atSec).toFixed(3), '0.807')
    assert.equal((opening.shots.at(-1).untilSec - title.atSec).toFixed(3), '3.705')
  }
  assert.equal(moon.diameterToHeight, .272)
  assert.deepEqual([title.sizePx, title.weight, title.secondSpacing, title.manSpacing, title.gapPx], [79,200,9,1.5,59])
  const moonError = await page.evaluate(({ from, to }) => {
    const renderer = document.querySelector('#opening').contentWindow
    const shots = renderer.secondManOpening.getProject().shots
    let error = 0
    for (let i = Math.ceil(from * 24); i / 24 < to; ++i) {
      const { moon } = renderer.flightFrame(i / 24, shots)
      error = Math.max(error, Math.hypot(moon.x - 640, moon.y - 360))
    }
    return error
  }, { from: moon.atSec, to: opening.shots.at(-1).untilSec })
  console.log('Maximum lunar center error (px)', moonError)
  assert.ok(moonError < .01)
  const widths = await page.evaluate(times => {
    const renderer = document.querySelector('#opening').contentWindow
    const shots = renderer.secondManOpening.getProject().shots
    return times.map(t => renderer.flightFrame(t, shots).apparentWidth)
  }, [11, 32, 34, 36, 38, 40].map(t => sceneTime(opening, t)))
  console.log('Apparent ship widths (11, 32, 34, 36, 38, 40s)', widths)
  assert.ok(widths.every((w, i) => w > [22.64,100.79,54.4,34.02,24.43,7.72][i]))
  assert.deepEqual(opening.narration.map(l => l.startSec), [1.288,13.637,24.905,28.311,33.474,36.5])
  console.log('D title', opening.shots.find(s => s.event === 'titleFadeIn'))
  for (const [width, height] of [[390,844],[1280,720],[1440,900]]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(250)
    const layout = await page.evaluate(() => {
      const library = document.querySelector('#library')
      return [document.documentElement.scrollWidth, library.scrollHeight - library.clientHeight]
    })
    console.log(width, 'scroll width / library overflow', layout)
    assert.equal(layout[0], width)
    assert.ok(layout[1] < 2)
  }
  if (onyx && process.argv.includes('--titles')) await titleAssets(raw)
  else if (onyx && process.argv.includes('--stills')) await stills(opening)
  else if (review) {
    assert.equal(await page.locator('#total').textContent(), onyx ? '6 / 6' : '0 / 6')
    await mkdir(dir, { recursive: true })
    await initialMix.saveAs(dir + projectName + '.smmix')
    if (onyx) {
      const manifest = JSON.parse(raw.subarray(4,4+raw.readUInt32LE(0)))
      assert.equal(manifest.edit.duckMusic,true)
      assert.equal(opening.burn.activeNozzles,5)
      assert.equal(opening.burn.full,hold.untilSec)
      assert.equal(opening.burn.start,opening.shots.find(s=>s.event==='shipAppears').atSec)
      assert.equal(opening.burn.boost,27.74)
      const exit=opening.shots.find(s=>s.event==='shipExits').atSec
      assert(sceneTime(opening,opening.burn.end)>=exit && sceneTime(opening,opening.burn.end-.001)<exit)
      assert.equal(opening.flight.rollDegSec,9.955)
      assert.equal(opening.flight.rollOffsetDeg,7.75)
      assert.equal(opening.flight.trackingRoll,80/8.205)
      const angle = await page.evaluate(([t0,t1])=>{
        const renderer=document.querySelector('#opening').contentWindow
        const shots=renderer.secondManOpening.getProject().shots
        const pose=t=>renderer.flightFrame(t,shots).spin*180/Math.PI
        return pose(t1)-pose(t0)
      },[hold.atSec,hold.untilSec])
      assert.ok(Math.abs(angle-80)<.001)
      console.log('Tracking roll (degrees)',angle)
      assert.equal(manifest.edit.look,'abcdefghi'.indexOf(look))
      assert(opening.narration.every(l=>l.yPx==null))
      const expected = [3.808,16.227,27.345,32.031,35.114,37.820]
      for (const [i,l] of opening.narration.entries()) {
        const wav = await readFile(new URL('../voice/onyx/'+l.id+'.wav',import.meta.url))
        assert.equal(l.voiceEndSec,expected[i])
        assert.ok(Math.abs(l.subtitleEndSec-expected[i]-.375)<.0001)
        assert.equal(manifest.project.files[l.asset].data,wav.toString('base64'))
        assert(l.aiVoice && l.generatedText===l.en)
      }
      await load('#open',dir + projectName + '.smmix')
      assert.equal(await page.locator('#total').textContent(), '6 / 6')
      console.log('Onyx source audio, timing, project reload passed.')
      await writeFile(dir+projectName+'.editor.json', JSON.stringify(manifest.project))
    }
    if (!absolute && !onyx) await writeFile(dir + 'SECOND-MAN-pace.editor.json', JSON.stringify({
      title: 'SECOND MAN', version: 2, cameraPath: 'earth-axis-to-lunar-disc', opening, files: {}
    }, null, 2))
    await page.screenshot({ path: dir + (onyx ? projectName+'-editor.png' : 'editor.png') })
    await click('#output')
    const wav = await save('#wav')
    const bytes = await readFile(await wav.path())
    assert.equal(bytes.length, 44 + Math.round(duration * RATE) * 4)
    assert.equal(bytes.subarray(44, 44 + 5 * RATE * 4).some(x => x !== 0), onyx)
    if (onyx) assert.equal(bytes.subarray(44,44+RATE*4).some(x=>x!==0),false)
    assert.equal(bytes.subarray(44 + 5 * RATE * 4, 44 + 46.8 * RATE * 4).some(x => x !== 0), true)
    assert.equal(bytes.subarray(44 + Math.round((duration-.25)*RATE)*4).some(x => x !== 0), false)
    await wav.saveAs(dir + (onyx ? projectName+'.wav' : 'SECOND-MAN-Air.wav'))
    console.log('Track export complete. Encoding', projectName)
    if(onyx && process.argv.includes('--engines')){
      await set('#start',16.25)
      await set('#stop',38.5)
      const preview=await movie('mp4',22.25)
      await preview.saveAs(dir+projectName+'-engines.mp4')
      await click('#resetRange')
    }else if(onyx && (look==='f'||look==='g')){
      // Both sun passes fit in the music-only interval between lines 2 and 3.
      await set('#start',16.25)
      await set('#stop',24.75)
      const preview=await movie('mp4',8.5)
      await preview.saveAs(dir+'SECOND-MAN-Glint-8.5-'+look.toUpperCase()+'.mp4')
      await click('#resetRange')
    }
    const file = await movie('mp4', duration)
    const moviePath = dir + projectName + '.mp4'
    await file.saveAs(moviePath)
    // Read the actual muxed result and inspect black, first subtitle, ship and title frames.
    await load('[data-file="video"]', moviePath)
    const counts = []
    const times = [0, 2, earth.untilSec, 22, title.untilSec + .08, duration - .05]
    for (const t of times) {
      await set('#start', t)
      await click('#home')
      await page.locator('#screen[aria-busy="false"]').waitFor({ state: 'visible' })
      if (t === times[4]) {
        const ink = await titleWidths()
        console.log('MP4 title ink widths', ink)
        assert.ok(Math.abs(ink[0] - 494) <= 3 && Math.abs(ink[1] - 233) <= 3)
      }
      if (t === earth.untilSec) {
        const radius = await page.locator('#screen').evaluate(canvas => {
          const data = canvas.getContext('2d').getImageData(0, 0, 1280, 720).data
          let r = 0
          for (let y = 260; y < 460; y++) for (let x = 540; x < 740; x++) {
            const i = (y * 1280 + x) * 4
            if (Math.max(data[i], data[i+1], data[i+2]) > 60) r = Math.max(r, Math.hypot(x + .5 - 640, y + .5 - 360))
          }
          return r
        })
        console.log('First Earth radius in encoded MP4', radius)
        assert.ok(Math.abs(radius - 37.296) < 1.5)
      }
      counts.push(await page.locator('#screen').evaluate(canvas => {
        const ctx = canvas.getContext('2d')
        const data = ctx.getImageData(0, 0, 1280, 720).data
        let n = 0
        for (let i = 0; i < data.length; i += 4) if (data[i] > 55) ++n
        return n
      }))
    }
    console.log('Pixels above black at', times, counts)
    assert.ok(counts[0] < 10 && counts[1] > 100 && counts[2] > 1000 && counts[3] > 1000 && counts[4] > 1000 && counts[5] < 10)
    if (onyx) {
      assert.deepEqual(errors, [])
      console.log('Integrated review passed',moviePath)
    } else {
      await page.reload()
      await idle()
    }
    console.log('Review files exported before test tones were created.')
  }
  if (!onyx) {
  await page.locator('.clip.video canvas').waitFor({ state: 'visible' })
  await click('#titleMode')
  const initial = await titleWidths()
  console.log('Preview title ink widths', initial)
  if (review) await page.screenshot({ path: dir + 'title.png' })
  await set('#type-secondSpacing', 19)
  const spaced = await titleWidths()
  assert.ok(Math.abs(spaced[0] - initial[0] - 50) < 2)
  assert.equal(spaced[1], initial[1])
  await set('#type-manSpacing', 9.5)
  assert.ok(Math.abs((await titleWidths())[1] - initial[1] - 16) < 2)
  await set('#type-sizePx', 94)
  assert.ok((await titleWidths())[0] > spaced[0] + 50)
  await click('#undo')
  assert.equal(await page.locator('#type-sizePx').inputValue(), '79')
  await click('#resetTitle')
  assert.deepEqual(await titleWidths(), initial)
  await click('#titleMode')
  await page.locator('.clip.music').hover()
  const musicBox = await page.locator('.clip.music').evaluate(el => el.getBoundingClientRect().toJSON())
  await page.mouse.move(musicBox.x + 35, musicBox.y + 10)
  await page.mouse.down()
  await page.mouse.move(musicBox.x - 20, musicBox.y + 10, { steps: 5 })
  await page.mouse.up()
  assert.ok(Number(await page.locator('[data-key="at"]').inputValue()) < 4)
  await click('#undo')
  assert.equal(await page.locator('[data-key="at"]').inputValue(), '5.000')
  await click('#split')
  assert.equal(await page.locator('.clip.video').count(), 2)
  await click('#undo')
  assert.equal(await page.locator('.clip.video').count(), 1)
  await click('#redo')
  await click('#remove')
  assert.equal(await page.locator('.clip.video').count(), 1)
  await click('#undo')
  await click('#undo')
  const data = tone(440).toString('base64')
  const sample = { id: 'n1', en: opening.narration[0].en, data }
  const pack = { format: 'second-man.voices.v1', clips: [sample] }
  await load('#bundle', json(pack))
  assert.equal(await page.locator('#total').textContent(), '1 / 6')
  assert.match(await page.locator('#details').innerText(), /AI 생성/)
  const wavFile = name => ({ name, mimeType: 'audio/wav', buffer: tone(660) })
  await load('#bundle', [wavFile('n3.wav'), wavFile('n5.wav')])
  await load('[data-file="n2"]', wavFile('test.wav'))
  assert.equal(await page.locator('#total').textContent(), '4 / 6')
  await click('[data-select="n1"]')
  await set('[data-key="at"]', 1.25)
  await set('[data-key="from"]', .02)
  await set('[data-key="fadeOut"]', .08)
  await click('#play')
  await page.waitForTimeout(400)
  assert.equal(await page.locator('#previewLabel').innerText(), '재생 중')
  await click('#play')
  assert.notEqual(await page.locator('#playtime').innerText(), '00:01.288')
  await set('#start', 1)
  await set('#stop', 2.05)
  await click('#output')
  await page.locator('#stem').selectOption('voice')
  const voices = await readFile(await (await save('#wav')).path())
  assert.equal(voices.byteLength, 44 + RATE * 1.05 * 4)
  assert.ok(!voices.subarray(44, 44 + RATE * .25 * 4).some(Boolean))
  assert.ok(voices.subarray(44 + RATE * .25 * 4, 44 + RATE * .73 * 4).some(Boolean))
  assert.ok(!voices.subarray(44 + RATE * .73 * 4).some(Boolean))
  const session = await save('#save')
  const mp4 = await movie('mp4', 1.05)
  const webm = await movie('webm', 1.05)
  for (const download of [mp4, webm]) {
    const name = download.suggestedFilename()
    await load('[data-file="video"]', { name, mimeType: 'video/' + name.split('.').pop(), buffer: await readFile(await download.path()) })
    assert.match(await page.locator('#details').innerText(), /원음 포함/)
    await set('#start', 0)
    await set('#stop', 1.05)
    await click('#output')
    await page.locator('#stem').selectOption('video')
    const original = await readFile(await (await save('#wav')).path())
    let first = -1
    for (let i = 44; i < original.length; i += 4) if (Math.abs(original.readInt16LE(i)) > 300) {
      first = (i - 44) / (4 * RATE)
      break
    }
    console.log(name, 'decoded test tone begins at', first)
    assert.ok(Math.abs(first - .25) < .003)
  }
  await movie('mp4', 1.05)
  await load('[data-file="music"]', wavFile('test-music.wav'))
  await click('#mute')
  assert.equal(await page.locator('#mute').getAttribute('aria-pressed'), 'true')
  const external = await save('#save')
  const restore = async file => load('#open', {
    name: 'session.smmix', mimeType: 'application/octet-stream', buffer: await readFile(await file.path())
  })
  await restore(session)
  assert.equal(await page.locator('#start').inputValue(), '1.000')
  await click('[data-select="n1"]')
  assert.equal(await page.locator('[data-key="at"]').inputValue(), '1.250')
  assert.equal(await page.locator('[data-key="from"]').inputValue(), '0.020')
  assert.match(await page.locator('#details').innerText(), /AI 생성/)
  await restore(external)
  assert.equal(await page.locator('#mute').getAttribute('aria-pressed'), 'true')
  assert.match(await page.locator('#sources').innerText(), /webm/)
  const line = opening.narration[5]
  Object.assign(line, { asset: 'aTest', fileName: 'embedded.wav', voiceEndSec: line.startSec + .5, xPx: 571, yPx: 590 })
  await load('#open', json({ opening, files: { aTest: { name: 'embedded.wav', data } } }))
  assert.equal(await page.locator('#total').textContent(), '5 / 6')
  await click('[data-select="n6"]')
  assert.match(await page.locator('#details').innerText(), /embedded.wav/)
  assert.equal(await page.evaluate(() =>
    document.querySelector('#opening').contentWindow.secondManOpening.getProject().narration[5].xPx), 571)
  await click('#output')
  await click('#movie')
  await click('#cancel')
  await idle()
  assert.match(await page.locator('#notice').textContent(), /취소/)
  assert.deepEqual(errors, [])
  console.log('D, D1, WAV, MP4, WebM, session round-trip, cancellation OK')
  }
} catch (e) {
  console.error('Browser errors', errors)
  console.error('Last status', await page.locator('#notice').textContent(), await page.locator('#operation').textContent())
  throw e
} finally {
  await browser.close()
}
