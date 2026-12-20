// Optional full-frame signal studies. Reuse the approved B picture and AAC
// as inputs. No changes to the game master, title settings or cue times.
import {chromium} from 'playwright-core'
import {fileURLToPath} from 'node:url'
import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises'
import {Input,FilePathSource,ALL_FORMATS,EncodedPacketSink} from 'mediabunny'
import {strict as assert} from 'node:assert'

const base=fileURLToPath(new URL('../../../assets/opening/v1.1-H/',import.meta.url))
const out=fileURLToPath(new URL('./dist/screen/',import.meta.url))
await mkdir(out,{recursive:true})
await copyFile(base+'Title-B.mp4',out+'B.mp4')
const browser=await chromium.launch({headless:true,channel:'chrome'})
try{
  const page=await browser.newPage()
  await page.goto('http://127.0.0.1:49180/style.css')
  await page.setContent('<input type="file">')
  await page.locator('input').setInputFiles(out+'B.mp4')
  for(const version of [1,2]){
    const done=page.waitForEvent('download',{timeout:90000})
    const still=await page.evaluate(async version=>{
      const {Input,ALL_FORMATS,BlobSource,CanvasSink,EncodedPacketSink,Output,BufferTarget,
        Mp4OutputFormat,CanvasSource,EncodedAudioPacketSource}=await import('/mediabunny.mjs')
      const input=new Input({source:new BlobSource(document.querySelector('input').files[0]),formats:ALL_FORMATS})
      const v=await input.getPrimaryVideoTrack(),a=await input.getPrimaryAudioTrack()
      const sink=new CanvasSink(v,{poolSize:2})
      const output=new Output({format:new Mp4OutputFormat(),target:new BufferTarget()})
      const canvas=(w,h)=>{
        const el=document.createElement('canvas')
        el.width=w;el.height=h
        return el
      }
      const W=1920,H=1080,stage=canvas(W,H),ctx=stage.getContext('2d',{alpha:false})
      const video=new CanvasSource(stage,{codec:'avc',bitrate:14500000})
      const audio=new EncodedAudioPacketSource('aac')
      output.addVideoTrack(video);output.addAudioTrack(audio)
      await output.start()
      const writeAudio=async()=>{
        let first=true
        for await(const p of new EncodedPacketSink(a).packets()){
          await audio.add(p,first?{decoderConfig:await a.getDecoderConfig()}:undefined)
          first=false
        }
        audio.close()
      }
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
      const events=new Map([[26,[.18,.50]],[79,[.24,.53]],[124,[.32,.45]],
        [125,[.17,.53]],[134,[.38,.36]],[135,[.20,.51]],
        [146,[.45,.38]],[147,[1,.49]],[148,[.64,.58]],[149,[.25,.64]]])
      const hard=version===2
      function effect(pic,i){
        ctx.globalAlpha=1
        ctx.drawImage(pic,0,0)
        if(!events.has(i))return
        const [power,y]=events.get(i)
        const level=power*(hard?1:.49), line=Math.floor(y*H)
        seed=(54327+i)*983
        // A slipping line clock affects both the lunar limb and the title.
        // The second take also slips vertically for two fields.
        const lift=hard?(i===147?-76:i===148?24:0):0
        const offset=hard?Math.round(level*6):0
        const sign=i%2?1:-1
        ctx.fillStyle='#000';ctx.fillRect(0,0,W,H)
        ctx.globalAlpha=1-level*.18
        ctx.drawImage(pic,offset,lift)
        if(lift)ctx.drawImage(pic,offset,lift+(lift<0?H:-H))
        function band(top,height,dx,alpha){
          ctx.save();ctx.beginPath();ctx.rect(0,top,W,height);ctx.clip()
          ctx.globalAlpha=1;ctx.fillStyle='#000';ctx.fillRect(0,top,W,height)
          ctx.globalAlpha=alpha;ctx.drawImage(pic,dx,lift)
          ctx.restore()
        }
        // Large-scale phase error with smaller line jitter underneath.
        const scale=hard?1.35:1
        for(let k=0;k<H;k+=3){
          const z=(k-line)/(hard?68:39)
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
        ctx.drawImage(pic,-Math.round(21*level),Math.round(lift*.7))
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
      const sound=writeAudio()
      let i=0,still
      for await(const f of sink.canvasesAtTimestamps(Array.from({length:218},(_,i)=>i/24+.001))){
        if(!f)throw Error('Missing picture '+i)
        effect(f.canvas,i)
        if(i===147){
          const preview=canvas(864,486)
          preview.getContext('2d').drawImage(stage,0,0,864,486)
          still=preview.toDataURL('image/png').split(',')[1]
        }
        await video.add(i/24,Math.min(1/24,9.05-i/24))
        i++
      }
      video.close()
      await sound
      await output.finalize()
      input.dispose()
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([output.target.buffer],{type:'video/mp4'}))
      link.download='B'+version+'.mp4'
      link.click()
      return still
    },version)
    const path=out+'B'+version
    await (await done).saveAs(path+'.mp4')
    await writeFile(path+'.png',Buffer.from(still,'base64'))
    const open=file=>new Input({source:new FilePathSource(file),formats:ALL_FORMATS})
    const check=open(path+'.mp4'),original=open(out+'B.mp4')
    try{
      const v=await check.getPrimaryVideoTrack()
      assert(Math.abs(await v.computeDuration()-9.05)<.002)
      const actual=new EncodedPacketSink(await check.getPrimaryAudioTrack()).packets()
      for await(const ref of new EncodedPacketSink(await original.getPrimaryAudioTrack()).packets()){
        const p=(await actual.next()).value
        assert(Buffer.from(p.data).equals(Buffer.from(ref.data)))
      }
      assert((await actual.next()).done)
      console.log('B'+version,await v.computeDuration(),'s, identical AAC')
    }finally{check.dispose();original.dispose()}
  }
}finally{await browser.close()}
let page=await readFile(base+'Title.html','utf8')
page=page.replace('Title-A.mp4','B.mp4').replace(/Title-B\.mp4[^"]*/,'B1.mp4').replace('Title-C.mp4','B2.mp4')
  .replaceAll('타이틀 비교','화면 글리치 비교')
  .replace('<b>A</b>가로 밀림','<b>1</b>글자만')
  .replace('<b>B</b>글자별 수신 · 최종','<b>2</b>약한 간섭')
  .replace('<b>C</b>이중 잔상','<b>3</b>화면 끊김')
  .replace("['KeyA','KeyB','KeyC']","['Digit1','Digit2','Digit3']")
  .replace('SECOND-MAN-Opening-H-RT.mp4','../../../../../assets/opening/v1.1-H/SECOND-MAN-Opening-H-RT.mp4')
  .replaceAll('5.17','6.14').replace('00:43.170','00:44.140')
await writeFile(out+'Compare.html',page)
