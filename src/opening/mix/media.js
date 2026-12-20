import {
  Input, ALL_FORMATS, BlobSource, CanvasSink, AudioBufferSink,
  Output, BufferTarget, NullTarget, CanvasSource, AudioBufferSource, EncodedAudioPacketSource,
  Mp4OutputFormat, WebMOutputFormat,
  canEncodeVideo, canEncodeAudio
} from './mediabunny.mjs'
import { RATE, FPS, frameCount, end, fade, ms, clamp, sceneTime } from './mix.js'

// D renders the scene and subtitles. Move its fixed lettering outside the frame
// in the embedded copy only, keeping the saved D project unchanged.
export function sceneProject(data) {
  const shots = data.opening.shots.map(s => s.event === 'titleFadeIn' ? { ...s, gapPx: 900 } : s)
  // D's visual renderer expects the music cue to end 250ms before black.
  // The longer comparison uses the same source buffer and the same 5s mix start.
  const music = { ...data.opening.music }
  // This offset is internal to the silent picture renderer. The mix
  // plays the original score from 5 s, then has a radio-only tail.
  music.startSec = ms(music.startSec + (data.opening.radioTailSec ?? data.opening.silentTailSec ?? 0))
  // Map cue boundaries into the renderer's clock. Voice and music buffers
  // continue to use their original presentation times in the mix.
  const narration = data.opening.narration.map(line => ({
    ...line, startSec: sceneTime(data.opening, line.startSec),
    voiceEndSec: sceneTime(data.opening, line.voiceEndSec),
    subtitleEndSec: sceneTime(data.opening, line.subtitleEndSec)
  }))
  return { ...data, opening: { ...data.opening, music, shots, narration } }
}

// Selected study 3. Frame indices are relative to the comparison at 38 s.
// Use a 1080p raster so preview and export have identical scan-line widths.
const screenFrames=new Map([[26,[.18,.50]],[79,[.24,.53]],[124,[.32,.45]],
    [125,[.17,.53]],[134,[.38,.36]],[135,[.20,.51]],
    [146,[.45,.38]],[147,[1,.49]],[148,[.64,.58]],[149,[.25,.64]]])
function makeScreenInterference(){
  const canvas=(w,h)=>{
    const el=document.createElement('canvas')
    el.width=w;el.height=h
    return el
  }
  const W=1920,H=1080,stage=canvas(W,H),ctx=stage.getContext('2d',{alpha:false})
  const grain=canvas(960,540),g=grain.getContext('2d')
  let seed=3571
  function rand(){return (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296}
  const pixels=g.createImageData(grain.width,grain.height)
  for(let i=0;i<pixels.data.length;i+=4){
    const k=rand()**3*196
    pixels.data[i]=k*.91;pixels.data[i+1]=k*.96;pixels.data[i+2]=k;pixels.data[i+3]=255
  }
  g.putImageData(pixels,0,0)
  const noise=ctx.createPattern(grain,'repeat')
  // Amplitude + sweep centre. Leave the first words and the tone clear.
  function effect(pic,i){
    const [power,y]=screenFrames.get(i)
    const level=power, line=Math.floor(y*H)
    seed=(54327+i)*983
    // A slipping line clock affects both the lunar limb and the title.
    // The second take also slips vertically for two fields.
    const lift=i===147?-76:i===148?24:0
    const offset=Math.round(level*6)
    const sign=i%2?1:-1
    ctx.fillStyle='#000';ctx.fillRect(0,0,W,H)
    ctx.globalAlpha=1-level*.18
    ctx.drawImage(pic,offset,lift,W,H)
    if(lift)ctx.drawImage(pic,offset,lift+(lift<0?H:-H),W,H)
    function band(top,height,dx,alpha){
      ctx.save();ctx.beginPath();ctx.rect(0,top,W,height);ctx.clip()
      ctx.globalAlpha=1;ctx.fillStyle='#000';ctx.fillRect(0,top,W,height)
      ctx.globalAlpha=alpha;ctx.drawImage(pic,dx,lift,W,H)
      ctx.restore()
    }
    // Large-scale phase error with smaller line jitter underneath.
    const scale=1.35
    for(let k=0;k<H;k+=3){
      const z=(k-line)/68
      const ripple=Math.exp(-Math.abs(z)*1.5)
      const shift=sign*level*(Math.sin(k*.024+i)*3+scale*67*ripple*Math.cos(z*3.3)+(rand()-.5)*7)
      if(Math.abs(shift)>=.9)band(k,3,Math.round(shift),1-level*.17)
    }
    for(const k of [line,Math.floor(.248*H),Math.floor(.761*H)]){
      const top=k+Math.floor((rand()-.5)*40)
      const height=Math.max(1,Math.floor(level*(5+rand()*14)))
      band(top,height,Math.round((rand()-.5)*132*level),.86)
      band(top+height,2,-Math.round(68*level),.5)
    }
    ctx.save()
    ctx.globalCompositeOperation='screen'
    ctx.globalAlpha=.23*level
    ctx.drawImage(pic,-Math.round(21*level),Math.round(lift*.7),W,H)
    ctx.translate(Math.floor(-rand()*900),Math.floor(-rand()*500))
    const tx=ctx.getTransform().e,ty=ctx.getTransform().f
    ctx.fillStyle=noise
    ctx.globalAlpha=level*.105
    ctx.fillRect(-tx,-ty,W,H)
    ctx.globalAlpha=level*.42
    ctx.fillRect(-tx,line-ty-3,W,5)
    ctx.globalAlpha=level*.23
    for(let k=0;k<18;k++)ctx.fillRect(-tx,Math.floor(rand()*H)-ty,W,rand()>.7?2:1)
    ctx.restore()
    ctx.globalAlpha=1
    ctx.fillStyle='rgba(0,0,0,'+(level*.32)+')'
    for(let y=0;y<H;y+=3)ctx.fillRect(0,y,W,1)
  }
  const preview=canvas(1280,720)
  return (source,index)=>{
    effect(source,index)
    if(source.width===W)return stage
    const target=preview.getContext('2d')
    target.drawImage(stage,0,0,preview.width,preview.height)
    return preview
  }
}

export function openingRenderer(api, opening, style) {
  let interference
  function screen(source,t){
    if(title.screenInterference!==3)return source
    const index=Math.floor((t-38)*FPS+1e-5)
    if(!screenFrames.has(index))return source
    interference??=makeScreenInterference()
    return interference(source,index)
  }
  const byName = name => opening.shots.find(s => s.event === name)
  const title = byName('titleFadeIn'), black = byName('fadeToBlack')
  const radius = 360 * clamp(byName('moonCentered').diameterToHeight ?? .30, .2, .4)
  const output = document.createElement('canvas')
  output.width = 1280
  output.height = 720
  const ctx = output.getContext('2d', { alpha: false })
  function progress(t, cue) {
    const u = clamp((t - cue.atSec) / (cue.untilSec - cue.atSec), 0, 1)
    return u * u * (3 - 2 * u)
  }
  // Damage only the signal carrying the title. Keep the lunar photograph,
  // the spacing of the letters and the final card identical in every take.
  function acquire(word, baseline, size, glitch, f, paint) {
    const upper=word==='SECOND'
    function pass(alpha,dx=0,dy=0,sy=1,draw=paint){
      if(!alpha)return
      ctx.save()
      ctx.globalAlpha*=alpha
      ctx.translate(dx,baseline+dy)
      ctx.scale(1,sy)
      ctx.translate(0,-baseline)
      draw()
      ctx.restore()
    }
    if(glitch==='A'&&f<12){
      // A horizontal sync tear crosses the ink, pulling only a few lines.
      const d=[-25,-25,11,4,4,0,0,-8,-8,2,0,1][f]*(upper?1:-.66)
      const u=[.25,.25,.68,.56,.56,.33,.3,.8,.8,.24,.54,.22][f]
      const y=baseline-ctx.measureText('E').actualBoundingBoxAscent*(1-u)
      const h=Math.max(2,Math.round(size*(f<3?.124:.052)))
      const a=Math.round(y),b=a+h
      const strip=(top,bottom,x,alpha)=>{
        ctx.save()
        ctx.beginPath()
        ctx.rect(0,top,1280,bottom-top)
        ctx.clip()
        pass(alpha,x)
        ctx.restore()
      }
      const base=[.26,.39,.67,.69,.81,.86,.89,.78,.87,.94,.97,.99][f]
      strip(0,a,-d*.14,base)
      strip(a,b,d,.93)
      strip(b,b+2,-d*2,f<9?.12:.84)
      strip(b+2,720,d*.07,base)
    }else if(glitch==='B'&&f<17){
      // SECOND locks first. The last letter of MAN loses lock once.
      const arrivals=upper?[0,4,2,6,1,5]:[9,12,8]
      paint((i,draw)=>{
        const t=f-arrivals[i]
        if(!upper&&i===2&&f>=11&&f<=13)return
        // The last unstable stroke clears on the first pure-tone frame.
        if(title.glitchFrames&&!upper&&i===2&&f>=14){
          pass([.3,.63,.88][f-14],f===14?-3:0,0,1,draw)
          return
        }
        if(t<0){
          if(t===-2)pass(.13,5,0,.97,draw)
          return
        }
        if(t<3)pass(.24,-4,1,1,draw)
        pass([.54,.28,.73,.89][t]??1,t===0?2:0,0,1,draw)
      })
    }else if(glitch==='C'&&f<11){
      // A complete but unstable copy, two missing frames, one relock.
      const dy=upper?-1:1
      if(f<3){
        pass([.19,.51,.35][f],-5,dy*3,1.08)
        pass(.24,7,-dy*2,.96)
      }else if(f>=5){
        if(f<8)pass([.4,.2,.1][f-5],0,dy*5,1.12)
        pass([.81,.69,.85,.94,.97,.99][f-5],0,0,f===5?.89:1)
      }
    }else paint()
  }
  // Offset each inter-letter space, then re-center by the outer ink bounds.
  function letters(word, baseline, width, spacing, size, glitch, tick) {
    const metrics = [...word].map(ch => ctx.measureText(ch))
    const left = metrics[0].actualBoundingBoxLeft
    const natural = left + metrics.at(-1).actualBoundingBoxRight +
      metrics.slice(0, -1).reduce((sum, m) => sum + m.width, 0)
    const tracking = (width - natural) / (word.length - 1) + spacing
    acquire(word,baseline,size,glitch,tick,perGlyph=>{
      let x = 640 - (width + spacing * (word.length - 1)) / 2 + left
      metrics.forEach((m, i) => {
        const draw=()=>ctx.fillText(word[i], x, baseline)
        if(perGlyph)perGlyph(i,draw)
        else draw()
        x += m.width + tracking
      })
    })
  }
  return (t,scale=1) => {
    const frame = api.renderFrame(sceneTime(opening, t), t, scale)
    if (t < title.atSec || t >= black.untilSec) return screen(frame,t)
    if (output.width!==frame.width) {
      output.width=frame.width
      output.height=frame.height
    }
    ctx.drawImage(frame, 0, 0)
    const { sizePx, weight, secondSpacing, manSpacing, gapPx, glitch } = style()
    const elapsed=Math.floor((t-title.atSec)*FPS+1e-5)
    const tick=glitch==='B' && title.glitchFrames
      ? Math.floor(elapsed*17/title.glitchFrames) : elapsed
    ctx.save()
    ctx.scale(scale,scale)
    ctx.globalAlpha = (glitch ? 1 : progress(t, title)) * (1 - progress(t, black))
    ctx.font = weight + ' ' + sizePx + 'px "Pretendard",sans-serif'
    ctx.fillStyle = '#eeefed'
    const gap = radius + gapPx
    letters('SECOND', Math.floor(360 - gap), 375 * sizePx / 66, secondSpacing, sizePx, glitch, tick)
    letters('MAN', Math.ceil(360 + gap) + ctx.measureText('E').actualBoundingBoxAscent,
      192 * sizePx / 66, manSpacing, sizePx, glitch, tick)
    ctx.restore()
    return screen(output,t)
  }
}

export async function atMixRate(buffer) {
  if (!buffer || (buffer.sampleRate === RATE && buffer.numberOfChannels <= 2)) return buffer
  const ctx = new OfflineAudioContext(2, Math.ceil(buffer.duration * RATE), RATE)
  const node = ctx.createBufferSource()
  node.buffer = buffer
  node.connect(ctx.destination)
  node.start()
  return ctx.startRendering()
}

export async function readAudio(file) {
  const ctx = new OfflineAudioContext(2, 1, RATE)
  const audio = await atMixRate(await ctx.decodeAudioData(await file.arrayBuffer()))
  if (audio.duration < .042) throw Error('음원이 너무 짧습니다.')
  return { name: file.name, file, audio, duration: ms(audio.duration) }
}

// Preserve the original offset of the sound relative to picture, including AAC pre-roll.
async function readSoundtrack(input, start, duration) {
  const track = await input.getPrimaryAudioTrack()
  if (!track) return {}
  if (!(await track.canDecode())) return { warning: '영상 원음 코덱을 읽지 못해 화면만 연결했습니다.' }
  const sink = new AudioBufferSink(track)
  let raw
  for await (const { buffer, timestamp } of sink.buffers(start, start + duration)) {
    if (!raw) raw = new AudioBuffer({
      sampleRate: buffer.sampleRate, length: Math.ceil(duration * buffer.sampleRate),
      numberOfChannels: buffer.numberOfChannels
    })
    const offset = Math.round((timestamp - start) * raw.sampleRate)
    if (offset >= raw.length || offset + buffer.length <= 0) continue
    for (let channel = 0; channel < raw.numberOfChannels; ++channel) {
      raw.copyToChannel(buffer.getChannelData(channel).subarray(Math.max(0, -offset)), channel, Math.max(0, offset))
    }
  }
  return { audio: await atMixRate(raw) }
}

export async function readVideo(file) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS })
  try {
    const track = await input.getPrimaryVideoTrack()
    if (!track || !(await track.canDecode())) throw Error('영상 코덱을 읽지 못했습니다. H.264 MP4 또는 WebM을 사용하세요.')
    const first = await track.getFirstTimestamp(), duration = ms(await track.computeDuration() - first)
    if (!Number.isFinite(duration) || duration < .042) throw Error('영상 길이를 확인하세요.')
    const sink = new CanvasSink(track, { width: 1280, height: 720, fit: 'contain', poolSize: 3 })
    if (!await sink.getCanvas(first)) throw Error('첫 프레임을 읽지 못했습니다.')
    const sound = await readSoundtrack(input, first, duration).catch(() =>
      ({ warning: '영상 원음을 읽지 못해 화면만 연결했습니다.' }))
    return { name: file.name, file, input, sink, first, duration, ...sound }
  } catch (e) {
    input.dispose()
    throw e
  }
}

export function toBuffer(mixed) {
  const audio = new AudioBuffer({ numberOfChannels: 2, length: mixed.count, sampleRate: RATE })
  mixed.channels.forEach((data, i) => audio.copyToChannel(data, i))
  return audio
}

export function videoAt(edit, time) {
  return edit.clips.find(c => c.kind === 'video' && time >= c.at && time < end(c))
}

export function paint(canvas, frame, c, time) {
  const ctx = canvas.getContext('2d', { alpha: false })
  ctx.fillStyle = 'black'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  if (!frame || !c) return
  ctx.globalAlpha = fade(c, time - c.at)
  ctx.drawImage(frame, 0, 0, canvas.width, canvas.height)
  ctx.globalAlpha = 1
}

// Only file sources need decoding. D supplies a synchronous canvas shared between calls.
export function frameAt(asset, seconds) {
  if (asset.render) return asset.render(seconds)
  return asset.sink.getCanvas(asset.first + Math.max(0, seconds)).then(part => part?.canvas)
}

// Request ordered timestamps so the decoder need only visit each underlying packet once.
export async function* frames(edit, assets, start, stop, scale=1) {
  const count = frameCount(stop - start)
  let iterator, current
  try {
    for (let i = 0; i < count; ++i) {
      const time = start + i / FPS, c = videoAt(edit, time)
      if (current !== c) {
        await iterator?.return()
        current = c
        iterator = undefined
        const asset = assets.get(c?.src)
        if (asset?.sink) {
          const times = []
          for (let j = i; j < count && start + j / FPS < end(c); j++) {
            times.push(asset.first + c.from + (start + j / FPS - c.at))
          }
          iterator = asset.sink.canvasesAtTimestamps(times)
        }
      }
      let frame
      if (iterator) {
        frame = (await iterator.next()).value?.canvas
        if (!frame) throw Error('영상을 읽지 못했습니다. ' + time.toFixed(3) + '초')
      } else if (c) {
        frame = assets.get(c.src).render(c.from + (time - c.at),scale)
      }
      yield { frame, c, time, i }
    }
  } finally {
    await iterator?.return()
  }
}

export async function formats() {
  const result = []
  for (const [ext, Type, video, audio] of [
    ['mp4', Mp4OutputFormat, 'avc', 'aac'],
    ['webm', WebMOutputFormat, 'vp9', 'opus'],
    ['webm', WebMOutputFormat, 'vp8', 'opus']
  ]) {
    if (result.some(f => f.ext === ext)) continue
    if (await canEncodeVideo(video, { width: 1280, height: 720, bitrate: 6000000 }) &&
        await canEncodeAudio(audio, { numberOfChannels: 2, sampleRate: RATE, bitrate: 192000 })) {
      result.push({ ext, Type, video, audio })
    }
  }
  return result
}

// AAC and Opus encoders pad to whole codec frames. Preserve priming timestamps
// but trim the last packet's presentation duration to the exact selected end.
export async function soundPackets(mixed, format, signal) {
  const result = []
  const duration = mixed.count / RATE
  const staging = new Output({ format: new format.Type(), target: new NullTarget() })
  const source = new AudioBufferSource({
    codec: format.audio, bitrate: 192000,
    onEncodedPacket(packet, meta) {
      if (packet.timestamp >= duration) return
      const remaining = duration - packet.timestamp
      if (remaining < packet.duration) packet = packet.clone({ duration: remaining })
      result.push([packet, meta])
    }
  })
  staging.addAudioTrack(source)
  await staging.start()
  try {
    await source.add(toBuffer(mixed))
    signal.throwIfAborted()
    await staging.finalize()
    return result
  } catch (error) {
    await staging.cancel().catch(() => {})
    throw error
  }
}

export async function encode(edit, assets, mixed, format, canvas, signal, progress) {
  const packets = await soundPackets(mixed, format, signal)
  const output = new Output({ format: new format.Type(), target: new BufferTarget() })
  const video = new CanvasSource(canvas, { codec: format.video, bitrate: canvas.width===1920?14000000:6000000 })
  const audio = new EncodedAudioPacketSource(format.audio)
  // Explicit timestamps retain a fractional last frame (47.05 × 24 = 1129.2).
  output.addVideoTrack(video)
  output.addAudioTrack(audio)
  await output.start()
  const duration = ms(edit.stop - edit.start), count = frameCount(duration)
  const render = async () => {
    for await (const { frame, c, time, i } of frames(edit, assets, edit.start, edit.stop,canvas.width/1280)) {
      signal.throwIfAborted()
      paint(canvas, frame, c, time)
      await video.add(i / FPS, Math.min(1 / FPS, duration - i / FPS))
      if (i % 6 === 0 || i + 1 === count) {
        progress(i + 1, count)
        await new Promise(resolve => setTimeout(resolve, 0))
      }
    }
    video.close()
  }
  const writeAudio = async () => {
    for (const [packet, meta] of packets) {
      signal.throwIfAborted()
      await audio.add(packet, meta)
    }
    audio.close()
  }
  try {
    await Promise.all([render(), writeAudio()])
    signal.throwIfAborted()
    await output.finalize()
    return new Blob([output.target.buffer], { type: 'video/' + format.ext })
  } catch (error) {
    await output.cancel().catch(() => {})
    throw error
  }
}

// Store raw files after a length-prefixed UTF-8 manifest, avoiding base64 for large movies.
export function saveSession(project, edit, assets) {
  const files = [], blobs = []
  for (const key of new Set(edit.clips.map(c => c.src))) {
    const asset = assets.get(key)
    if (!asset?.file) continue
    files.push({ key, video: !!asset.sink, generated: !!asset.generated, name: asset.name, type: asset.file.type, size: asset.file.size })
    blobs.push(asset.file)
  }
  const manifest = new TextEncoder().encode(JSON.stringify({ format: 'second-man.mix.v1', project, edit, files }))
  const size = new DataView(new ArrayBuffer(4))
  size.setUint32(0, manifest.length, true)
  return new Blob([size, manifest, ...blobs], { type: 'application/octet-stream' })
}

export async function loadSession(file) {
  const size = new DataView(await file.slice(0, 4).arrayBuffer()).getUint32(0, true)
  let offset = size + 4
  if (offset > file.size) throw Error('믹스 파일이 불완전합니다.')
  const { format, project, edit, files } = JSON.parse(await file.slice(4, offset).text())
  if (format !== 'second-man.mix.v1' || !Array.isArray(files)) throw Error('D2 믹스 파일을 확인하세요.')
  const media = new Map()
  try {
    for (const entry of files) {
      if (!/^file-[\w-]+$/.test(entry.key) || !Number.isSafeInteger(entry.size) || entry.size <= 0 ||
          offset + entry.size > file.size || media.has(entry.key)) throw Error('믹스 원본이 손상되었습니다.')
      const blob = new File([file.slice(offset, offset + entry.size)], entry.name, { type: entry.type })
      const item = await (entry.video ? readVideo : readAudio)(blob)
      item.generated = entry.generated === true
      media.set(entry.key, item)
      offset += entry.size
    }
    if (offset !== file.size) throw Error('파일 길이가 맞지 않습니다.')
    return { project, edit, media }
  } catch (error) {
    for (const m of media.values()) m.input?.dispose()
    throw error
  }
}
