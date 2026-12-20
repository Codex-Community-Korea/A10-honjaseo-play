// Use the approved full-screen interference clip exactly. Only regenerate
// the clean hold and fade after 45 s, plus the two AAC soundtracks.
import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { Input,FilePathSource,ALL_FORMATS,EncodedPacketSink,EncodedVideoPacketSource,
  EncodedAudioPacketSource,Output,Mp4OutputFormat,BufferTarget } from 'mediabunny'
import { RATE,frameCount } from './mix.js'

const root=fileURLToPath(new URL('../../../assets/opening/v1.1-H/SECOND-MAN-Opening-H-RT',import.meta.url))
const out=fileURLToPath(new URL('./dist/screen-3-hold/',import.meta.url))
const name=out+'SECOND-MAN-Opening-H-RT'
const duration=48.05, cut=38, hold=45
const archive=fileURLToPath(new URL('./dist/dropout/',import.meta.url))
const originalMovie=archive+'SECOND-MAN-Opening-H-RT-Dropout-B.mp4'
const originalExcerpt=fileURLToPath(new URL('./dist/screen/B2.mp4',import.meta.url))
const open=p=>new Input({source:new FilePathSource(p),formats:ALL_FORMATS})
const packets=t=>new EncodedPacketSink(t).packets()
const manifest=raw=>JSON.parse(raw.subarray(4,4+raw.readUInt32LE(0)))
await mkdir(out,{recursive:true})
async function renderPreviews(){
  const browser=await chromium.launch({headless:true,channel:'chrome'})
  try{
    const p=await browser.newPage({viewport:{width:1440,height:900}})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    const idle=()=>p.locator('#busy').waitFor({state:'hidden',timeout:60000})
    const save=async (selector,path)=>{
      const pending=p.waitForEvent('download',{timeout:60000})
      await p.locator(selector).click()
      await (await pending).saveAs(path)
      await idle()
    }
    await p.goto('http://127.0.0.1:49180/?cue=signal&look=i')
    await idle()
    await p.locator('#signal').waitFor({state:'attached'})
    assert.equal(await p.locator('#signal').getAttribute('aria-pressed'),'true')
    const original=manifest(await readFile(root+'.smmix'))
    if(original.project.opening.shots.at(-2).screenInterference===3&&original.edit.duration===duration){
      const chooser=p.waitForEvent('filechooser')
      await p.locator('#open').click()
      await (await chooser).setFiles(root+'.smmix')
      await idle()
    }
    await save('#save',name+'.smmix')
    const updated=manifest(await readFile(name+'.smmix'))
    assert.equal(updated.edit.duration,duration)
    assert.equal(updated.edit.titleGlitch,'B')
    assert.equal(updated.project.opening.shots.find(s=>s.event==='titleFadeIn').revealFrames,17)
    assert.equal(updated.edit.look,8)
    assert.deepEqual(updated.edit.titleSignal,{start:39,toneAt:1052/24+.8,end:47.8,afterGlitchSec:.8})
    assert.deepEqual(updated.edit.clips.slice(1),original.edit.clips.slice(1))
    assert.deepEqual(updated.project.opening.shots.slice(0,-2),original.project.opening.shots.slice(0,-2))
    await p.locator('#output').click()
    await p.locator('#stem').selectOption('all')
    await save('#wav',name+'.wav')
    const wav=await readFile(name+'.wav')
    assert.equal(wav.length,44+Math.round(duration*RATE)*4)
    assert(!wav.subarray(44+Math.round(47.8*RATE)*4).some(Boolean))
    assert(wav.subarray(44+46.8*RATE*4,44+47.7*RATE*4).some(Boolean))
    // Encode the complete mix to preserve the encoder's delay and packet grid.
    await p.evaluate(()=>{
      const el=document.createElement('input')
      el.type='file';el.id='masterWave';el.hidden=true;document.body.appendChild(el)
    })
    await p.locator('#masterWave').setInputFiles(name+'.wav')
    for(const [start,suffix] of [[0,''],[cut,'-End']]){
      const done=p.waitForEvent('download',{timeout:60000})
      await p.evaluate(async start=>{
        const {soundPackets}=await import('./media.js')
        const {Output,BufferTarget,Mp4OutputFormat,EncodedAudioPacketSource}=await import('./mediabunny.mjs')
        const file=document.querySelector('#masterWave').files[0]
        const ctx=new OfflineAudioContext(2,1,48000)
        const wav=await ctx.decodeAudioData(await file.arrayBuffer())
        const offset=start*48000
        const data={count:wav.length-offset,channels:[0,1].map(c=>wav.getChannelData(c).subarray(offset))}
        const encoded=await soundPackets(data,{audio:'aac',Type:Mp4OutputFormat},new AbortController().signal)
        const output=new Output({format:new Mp4OutputFormat(),target:new BufferTarget()})
        const audio=new EncodedAudioPacketSource('aac')
        output.addAudioTrack(audio)
        await output.start()
        for(const [packet,meta] of encoded)await audio.add(packet,meta)
        audio.close()
        await output.finalize()
        const link=document.createElement('a')
        link.href=URL.createObjectURL(new Blob([output.target.buffer],{type:'audio/mp4'}))
        link.download='signal.m4a';link.click()
      },start)
      await (await done).saveAs(name+suffix+'.m4a')
    }
    const ready=p.waitForEvent('download',{timeout:60000})
    await p.evaluate(async({opening,edit,hold,duration})=>{
      const {openingRenderer}=await import('./media.js')
      const {Output,BufferTarget,Mp4OutputFormat,CanvasSource}=await import('./mediabunny.mjs')
      const api=document.querySelector('#opening').contentWindow.secondManOpening
      api.setLook(edit.look)
      const draw=openingRenderer(api,opening,()=>({...edit.title,glitch:edit.titleGlitch}))
      const canvas=document.createElement('canvas')
      canvas.width=1920
      canvas.height=1080
      const ctx=canvas.getContext('2d',{alpha:false})
      const output=new Output({format:new Mp4OutputFormat(),target:new BufferTarget()})
      const video=new CanvasSource(canvas,{codec:'avc',bitrate:14500000})
      output.addVideoTrack(video)
      await output.start()
      for(let i=0;i/24<duration-hold;i++){
        ctx.drawImage(draw(hold+i/24,1.5),0,0)
        await video.add(i/24,Math.min(1/24,duration-hold-i/24))
      }
      video.close()
      await output.finalize()
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([output.target.buffer],{type:'video/mp4'}))
      link.download='hold.mp4';link.click()
    },{opening:updated.project.opening,edit:updated.edit,hold,duration})
    await (await ready).saveAs(out+'hold.mp4')
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
if(!process.argv.includes('--assemble'))await renderPreviews()

async function remux(path,suffix,seconds){
  const base=open(path),sound=open(name+suffix+'.m4a'),study=open(originalExcerpt),tail=open(out+'hold.mp4')
  try{
    const picture=await base.getPrimaryVideoTrack(),next=await sound.getPrimaryAudioTrack()
    const output=new Output({format:new Mp4OutputFormat(),target:new BufferTarget()})
    const video=new EncodedVideoPacketSource('avc'),audio=new EncodedAudioPacketSource('aac')
    output.addVideoTrack(video);output.addAudioTrack(audio)
    await output.start()
    async function add(source,track){
      let count=0
      for await(const packet of packets(track)){
        await source.add(packet,count++?undefined:{decoderConfig:await track.getDecoderConfig()})
      }
      source.close()
      return count
    }
    async function writePicture(){
      const config=await picture.getDecoderConfig()
      let count=0
      async function section(track,offset,limit){
        assert.deepEqual(await track.getDecoderConfig(),config)
        let first=true
        for await(const packet of packets(track)){
          if(packet.timestamp>=limit)break
          if(first)assert.equal(packet.type,'key')
          await video.add(packet.clone({timestamp:offset+packet.timestamp}),count?undefined:{decoderConfig:config})
          count++
          first=false
        }
      }
      if(!suffix)await section(picture,0,cut)
      await section(await study.getPrimaryVideoTrack(),suffix?0:cut,hold-cut)
      await section(await tail.getPrimaryVideoTrack(),suffix?hold-cut:hold,duration-hold)
      video.close()
      return count
    }
    const [count]=await Promise.all([writePicture(),add(audio,next)])
    assert.equal(count,frameCount(seconds))
    await output.finalize()
    const file=name+suffix+'.mp4'
    await writeFile(file,new Uint8Array(output.target.buffer))
    const check=open(file)
    try{
      for(const track of [await check.getPrimaryVideoTrack(),await check.getPrimaryAudioTrack()])
        assert(Math.abs(await track.computeDuration()-seconds)<.002)
      console.log(file,count,'frames',seconds,'seconds')
    }finally{check.dispose()}
  }finally{base.dispose();sound.dispose();study.dispose();tail.dispose()}
}
await remux(originalExcerpt,'-End',duration-cut)
await remux(originalMovie,'',duration)
