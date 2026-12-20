import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RATE, frameCount, end, makeClip, createEdit, split, adjust, voicePack, mix, wave, openingCut, withOnyx, poweredPass, thrustAt, engineTrack, titleSignal, finalOpening } from './mix.js'

const opening = {
  durationSec: 47.05,
  music: { startSec: 5, inSec: 4.15, outSec: 45.95, fadeInSec: .2, fadeOutSec: .65 },
  narration: [1.288,13.637,24.905,28.311,33.474,36.5].map((startSec,i) =>
    ({ id: 'n' + (i + 1), startSec, voiceEndSec: startSec + 1, en: 'test ' + i }))
}
const fixture = () => createEdit(opening)
test('approach −2s, longer retreat, title +1.5s, same audio and no double application', () => {
  const base = { ...opening, shots: [
    { event: 'earthFadeIn', diameterToHeight: .185 },
    { event: 'shipAppears', atSec: 6.3, startDistanceM: 2102.489 },
    { event: 'shipLeavesCenter', atSec: 8.579 },
    { event: 'shipSilhouette', atSec: 10.937 },
    { event: 'cameraRetreat', atSec: 13.296 },
    { event: 'closestApproach', atSec: 22, untilSec: 27.205, coastRate: .8305475504322767 },
    { event: 'earthExits', atSec: 28.682, untilSec: 29.796 },
    { event: 'burnerAudioFadeOut', atSec: 31.303, untilSec: 33.333 },
    { event: 'shipExits', atSec: 40.605 },
    { event: 'moonCentered', atSec: 40.882, diameterToHeight: .34 },
    { event: 'titleFadeIn', atSec: 44.595, untilSec: 44.902 },
    { event: 'fadeToBlack', atSec: 45.82, untilSec: 46.8 }
  ] }
  const cut = openingCut(structuredClone(base))
  const [earth, ship, turn, silhouette, pan, hold, exit, burner, gone, moon, title, black] = cut.shots
  assert.equal(earth.diameterToHeight, .1036)
  assert.equal(ship.startDistanceM, 1177.394)
  assert.ok(turn.atSec > ship.atSec && turn.atSec < silhouette.atSec)
  assert.equal(silhouette.atSec, 8.937)
  assert.deepEqual([pan.atSec, hold.atSec, hold.untilSec], [11.296, 20, 28.205])
  assert.equal(moon.diameterToHeight, .272)
  assert.ok(Math.abs(hold.coastRate * 8.205 - 4.323) < 1e-6)
  assert.ok(exit.untilSec < burner.atSec && burner.untilSec < gone.atSec)
  assert.deepEqual([gone.atSec, moon.atSec, title.atSec, title.untilSec], [42.605, 42.882, 43.095, 43.902])
  assert.equal((black.untilSec - title.atSec).toFixed(3), '3.705')
  const alternate = openingCut(structuredClone(base), true)
  assert.equal(alternate.durationSec, 48.05)
  assert.equal(alternate.shots.at(-2).atSec, 44.095)
  assert.equal(alternate.shots.at(-1).untilSec, 47.8)
  assert.deepEqual(alternate.music, base.music)
  assert.deepEqual(createEdit(cut), createEdit(base))
  assert.deepEqual(openingCut(structuredClone(cut)), cut)
})
const testSound = value => {
  const pcm = new Float32Array(RATE).fill(value)
  return { audio: { sampleRate: RATE, numberOfChannels: 1, getChannelData: () => pcm } }
}

test('D timing, fractional last frame, sample-exact silent WAV', () => {
  const edit = fixture()
  assert.equal(end(edit.clips[1]), 46.8)
  assert.equal(frameCount(edit.duration), 1130)
  assert.equal(frameCount(1), 24)
  assert.deepEqual(edit.clips.slice(2).map(c => c.at), opening.narration.map(l => l.startSec))
  const pcm = mix(edit, new Map())
  assert.equal(pcm.peak, 0)
  const wav = new DataView(wave(pcm))
  assert.equal(wav.getUint32(24, true), RATE)
  assert.equal(wav.getUint16(22, true), 2)
  assert.equal(wav.getUint32(40, true), 2258400 * 4)
  assert.equal(wav.byteLength, 9033644)
})

test('D1 allows partial clips, refuses repeated IDs and script mismatches', () => {
  const clip = { id: 'n2', en: 'test 1', data: 'YQ==' }
  const pack = clips => voicePack({ format: 'second-man.voices.v1', clips }, opening.narration)
  assert.deepEqual(pack([clip]), [clip])
  assert.deepEqual(pack([]), [])
  assert.throws(() => pack([clip, clip]))
  assert.throws(() => pack([{ ...clip, en: 'mistake' }]))
  assert.throws(() => pack([{ ...clip, data: 'data:audio/wav;base64,YQ==' }]))
})

test('split, trim and move preserve non-overlap and source references', () => {
  const edit = fixture(), first = edit.clips[0]
  assert.equal(split(edit, first, 0, 'v2'), false)
  assert.ok(split(edit, first, 22, 'v2'))
  const second = edit.clips[1]
  assert.equal(second.from, 22)
  adjust(edit, first, 'to', 24, 47.05)
  assert.equal(first.to, 22)
  adjust(edit, second, 'left', 23, 47.05)
  assert.equal(second.at, 23)
  assert.equal(second.from, 23)
  adjust(edit, second, 'at', 20, 47.05)
  assert.equal(second.at, 22)
  assert.equal(end(second), 46.05)
  adjust(edit, second, 'to', 48, 47.05)
  assert.equal(second.to, 47.05)
})

test('range, mono duplication, track mute, and fade retain source time', () => {
  const edit = fixture()
  const voice = edit.clips[2]
  Object.assign(voice, { src: 'a', fadeIn: .1, fadeOut: .05, volume: 80 })
  const media = new Map([['a', testSound(.5)]])
  const pcm = mix(edit, media, 1.338, 2.288)
  assert.equal(pcm.count, .95 * RATE)
  assert.ok(Math.abs(pcm.channels[0][0] - .2) < 1e-6)
  assert.ok(Math.abs(pcm.channels[1][.9 * RATE] - .4) < 1e-6)
  assert.ok(pcm.channels[1].at(-1) < .001)
  assert.equal(mix(edit, media, 1, 2, 'music').peak, 0)
  voice.muted = true
  assert.equal(mix(edit, media, 1, 2).peak, 0)
})

test('trimmed source uses original sample offsets and uniform peak protection', () => {
  const edit = fixture()
  edit.clips = ['a','b'].map(id => makeClip(id,'voice',id,0,.5,1))
  const a = testSound(.8)
  a.audio.getChannelData().fill(0, 0, RATE / 2)
  const media = new Map([['a', a], ['b',testSound(.6)]])
  const pcm = mix(edit, media, 0, .5)
  assert.ok(Math.abs(pcm.peak - 1.4) < 1e-6)
  assert.ok(Math.abs(pcm.correction - .7) < 1e-6)
  assert.ok(Math.abs(pcm.channels[0][0] - .98) < 1e-6)
})

test('the integrated cut keeps the approved wording, AAC-independent WAV lengths and caption timing', () => {
  const narration = [
    {id:'n1', en:'One', ko:'한 줄', startSec:1, subtitleEndSec:2.1},
    {id:'n2', en:'Two', ko:'두\n줄', startSec:4, subtitleEndSec:5.5}
  ]
  const p = {durationSec:8, narration}
  const takes = narration.map(({id,en}) => ({id,en,data:'fixture',duration:1.76}))
  const merged = withOnyx(p,takes)
  assert.equal(merged.opening.narration[1].yPx,undefined)
  assert.equal(merged.opening.narration[0].subtitleEndSec,3.135)
  assert.equal(merged.opening.narration[1].voiceEndSec,5.76)
  assert.equal(merged.opening.narration[0].aiVoice,true)
  assert.equal(merged.files[merged.opening.narration[1].asset].name,'n2.wav')
  assert(!narration[0].asset)
  assert.throws(()=>withOnyx(p,[takes[0]]))
  assert.throws(()=>withOnyx(p,[{...takes[0],duration:4},takes[1]]))
  assert.throws(()=>withOnyx(p,[{...takes[0],en:'changed'},takes[1]]))
})

test('music fades around connected dialog, bridges pauses, and follows mute and export range', () => {
  const bed = new Float32Array(RATE*6).fill(.3)
  const audio = {sampleRate:RATE,numberOfChannels:1,getChannelData:()=>bed}
  const assets = new Map([['air',{audio}],['take',{audio}]])
  const a=makeClip('a','voice','take',1,0,1), b=makeClip('b','voice','take',3,0,1)
  const settings={start:0,stop:6,master:100,duckMusic:true,clips:[makeClip('m','music','air',0,0,6),a,b]}
  const score = (start=0)=>mix(settings,assets,start,6,'music').channels[0]
  const ch=score()
  assert.equal(ch[0],bed[0])
  assert(Math.abs(ch[RATE]-.102)<1e-6)
  assert.equal(ch[RATE*2.5],ch[RATE])
  assert.equal(ch[RATE*5],bed[0])
  assert.deepEqual(score(1.5),ch.slice(RATE*1.5))
  a.muted=true
  b.volume=0
  assert.deepEqual(score(),bed)
  a.muted=false
  settings.duckMusic=false
  assert.deepEqual(score(),bed)
})

test('continuous thrust from first sight through lunar exit, ramp in the dialogue gap, and trim/mute',()=>{
  const p=poweredPass({durationSec:47.05,flight:{},shots:[
    {event:'shipAppears',atSec:6.3},{event:'closestApproach',atSec:20,untilSec:28.205},
    {event:'burnerAudioFadeOut',atSec:32.609,untilSec:34.79},{event:'shipExits',atSec:42.605}
  ]})
  assert.deepEqual(p.burn,{activeNozzles:5,start:6.3,near:20,boost:27.74,full:28.205,release:32.609,settle:34.79,end:42.605})
  assert.deepEqual(p.flight,{rollDegSec:9.955,trackingRoll:80/8.205,rollOffsetDeg:7.75})
  for(let i=Math.ceil(6.3*24);i<42.605*24;i++) assert(thrustAt(p.burn,i/24)>.54)
  assert(thrustAt(p.burn,27.5)<.58)
  assert(thrustAt(p.burn,30)>.9)
  assert(thrustAt(p.burn,34.79)<.58)
  assert.equal(thrustAt(p.burn,42.605),0)
  const audio=engineTrack(p), samples=audio.getChannelData(0)
  assert.deepEqual(samples,engineTrack(p).getChannelData(0))
  assert(!samples.subarray(0,Math.floor(p.burn.start*RATE)).some(Boolean))
  assert(!samples.subarray(Math.ceil(p.burn.end*RATE)).some(Boolean))
  for(const t of [12,22,27,30,35,40]) assert(samples.subarray(t*RATE,(t+1)*RATE).some(x=>Math.abs(x)>.0001))
  assert(samples.some(x=>Math.abs(x)>.05))
  const assets=new Map([['opening',{audio}]])
  const c=makeClip('v','video','opening',0,29,30)
  const state={start:0,stop:1,master:100,clips:[c]}
  assert.deepEqual(mix(state,assets).channels[0],samples.slice(29*RATE,30*RATE))
  c.muted=true
  assert.equal(mix(state,assets).peak,0)
})

test('B resolves during interference, before the sustained tone',()=>{
  const p=finalOpening({...opening,shots:[
    {event:'titleFadeIn',atSec:43.095,untilSec:43.902},
    {event:'fadeToBlack',atSec:45.82,untilSec:46.8}
  ]})
  const title=p.shots[0],signal=titleSignal(p)
  assert.equal(p.durationSec,48.05)
  assert.equal(title.revealFrames,17)
  assert.equal(title.screenInterference,3)
  assert.deepEqual(signal,{start:39,toneAt:1052/24+.8,end:47.8,afterGlitchSec:.8})
  const edit={...createEdit(p),titleSignal:signal}
  const {channels:[l,r]}=mix(edit,new Map())
  const at=t=>Math.round(t*RATE)
  assert(!l.subarray(0,at(39)).some(Boolean))
  for(const t of [39.05,40.42,41.3,42.65,43.05,43.2,43.9,44.2,44.55]){
    assert(l.subarray(at(t),at(t+.05)).some(v=>Math.abs(v)>.01))
  }
  const lock=at(signal.toneAt),clear=at(1052/24)
  assert.equal(lock-clear,38400)
  assert.notDeepEqual(l.subarray(clear,lock),r.subarray(clear,lock))
  assert.deepEqual(l.subarray(lock),r.subarray(lock))
  assert(l.subarray(at(46.8),at(47.54)).some(v=>Math.abs(v)>.05))
  assert(!l.subarray(at(47.8)).some(Boolean))
  assert.deepEqual(mix(edit,new Map(),43,46).channels[0],l.slice(at(43),at(46)))
})

test('previous short signal cut still locks at 43.095 s',()=>{
  const cue=titleSignal({shots:[{event:'titleFadeIn',atSec:43.095},{event:'fadeToBlack',untilSec:46.8}]})
  assert.deepEqual(cue,{start:39,toneAt:43.095,end:46.8})
  const edit={start:38,stop:47.05,duration:47.05,master:100,titleSignal:cue,clips:[]}
  const assets=new Map()
  const full=mix(edit,assets), [l,r]=full.channels
  const at=t=>Math.round((t-edit.start)*RATE)
  const slice=(s,t)=>l.subarray(at(s),at(t))
  for(const [s,t] of [[38,39],[39.566,40.32],[40.896,41.16],[41.773,41.96],[42.988,43.095],[46.8,47.05]])assert(!slice(s,t).some(Boolean))
  for(const [s,t] of [[39,39.56],[40.32,40.9],[41.16,41.77],[41.96,42.99]])assert(slice(s,t).some(v=>Math.abs(v)>.025))
  assert.deepEqual(l.subarray(at(43.095)),r.subarray(at(43.095)))
  const tone=slice(44,45)
  assert.equal(tone.reduce((n,v,i)=>n+Number(v>0&&tone[i-1]<=0),0),1000)
  assert.deepEqual(mix(edit,assets,42.36,44.7).channels[0],slice(42.36,44.7))
  assert.equal(mix({...edit,master:0},assets).peak,0)
  assert.equal(mix({...edit,titleSignal:null},assets).peak,0)
  assert.equal(mix(edit,assets,41,45,'music').peak,0)
})
