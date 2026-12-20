// The edit clock uses seconds. The mix clock uses integer sample positions.
export const RATE = 48000, FPS = 24
export const clamp = (n, min, max) => Math.max(min, Math.min(n, max))
export const ms = n => Math.round(n * 1000) / 1000
export const length = c => ms(c.to - c.from)
export const end = c => ms(c.at + length(c))
export const frameCount = seconds => Math.ceil(seconds * FPS - 1e-8)

// Apply the requested edits to a fresh D project, never to an imported file.
export function openingCut(opening, absoluteStart = false) {
  const shots = opening.shots
  const earth = shots.find(s => s.event === 'earthFadeIn')
  const ship = shots.find(s => s.event === 'shipAppears')
  if ([.185, .1295].includes(earth?.diameterToHeight)) {
    const ratio = .1036 / earth.diameterToHeight // 18.5% × 0.7 × 0.8
    earth.diameterToHeight = .1036
    if (ship?.startDistanceM != null) ship.startDistanceM = ms(ship.startDistanceM * ratio)
  }
  const hold = shots.find(s => s.event === 'closestApproach')
  const moon = shots.find(s => s.event === 'moonCentered')
  const title = shots.find(s => s.event === 'titleFadeIn')
  if (moon?.diameterToHeight === .34) moon.diameterToHeight = .272
  if (hold?.atSec === 22 && hold.untilSec === 27.205 && moon?.atSec === 40.882 && title?.atSec === 44.595) {
    // Shorten the front approach by two seconds, retaining the full 8.205s pass.
    const byName = name => shots.find(s => s.event === name)
    const first = ship.atSec, approach = byName('shipSilhouette').atSec - first
    const turn = byName('shipLeavesCenter')
    turn.atSec = ms(first + (turn.atSec - first) * (approach - 2) / approach)
    byName('shipSilhouette').atSec = ms(byName('shipSilhouette').atSec - 2)
    byName('cameraRetreat').atSec = ms(byName('cameraRetreat').atSec - 2)
    const oldEnd = hold.untilSec, span = oldEnd - hold.atSec
    hold.coastRate = (hold.coastRate ?? 1) * span / (span + 3)
    hold.atSec -= 2
    hold.untilSec = ms(oldEnd + 1)

    // Stretch the actual camera path, leaving the audio and subtitle clocks alone.
    const tail = absoluteStart ? 1 : 0
    const departure = byName('shipExits').atSec - oldEnd
    const later = t => ms(hold.untilSec + (t - oldEnd) * (departure + 1 + tail) / departure)
    for (const shot of shots.slice(shots.indexOf(hold) + 1, shots.indexOf(moon))) {
      shot.atSec = later(shot.atSec)
      if (shot.untilSec != null) shot.untilSec = later(shot.untilSec)
    }
    moon.atSec = ms(moon.atSec + 2 + tail)
    opening.retreat = { start: hold.untilSec, easeEnd: 32.655, delay: 2.1,
      release: absoluteStart ? 36 : 38.65, end: moon.atSec }
    Object.assign(title, {
      atSec: ms(moon.atSec + .213), untilSec: ms(moon.atSec + 1.020),
      sizePx: 79, weight: 200, secondSpacing: 9, manSpacing: 1.5, gapPx: 59
    })
    if (tail) {
      const black = byName('fadeToBlack')
      black.atSec = ms(black.atSec + tail)
      black.untilSec = ms(black.untilSec + tail)
      opening.durationSec = ms(opening.durationSec + tail)
      opening.silentTailSec = tail
    }
  }
  return opening
}

// The 8.205 s tracking pass covers 80 degrees. Set the initial phase so
// the polished nose still catches the sun at the same approach angle.
export function poweredPass(opening) {
  const hold=opening.shots.find(s=>s.event==='closestApproach')
  const fade=opening.shots.find(s=>s.event==='burnerAudioFadeOut')
  const enters=opening.shots.find(s=>s.event==='shipAppears')
  const exits=opening.shots.find(s=>s.event==='shipExits')
  if (!hold?.untilSec || !fade?.untilSec || !enters || !exits) throw Error('비행 구간이 없습니다.')
  Object.assign(opening.flight,{rollDegSec:9.955,trackingRoll:80/8.205,rollOffsetDeg:7.75})
  const full=hold.untilSec
  // Ship visibility is evaluated on the retimed camera path. Find its
  // last visible presentation time so the jet never goes out in flight.
  let lo=exits.atSec, hi=opening.retreat?.end??lo
  for(let i=0;i<20;i++){
    const t=(lo+hi)*.5
    if(sceneTime(opening,t)<exits.atSec)lo=t
    else hi=t
  }
  opening.burn={activeNozzles:5,start:enters.atSec,near:hold.atSec,boost:ms(full-.465),full,
    release:fade.atSec,settle:fade.untilSec,end:Math.ceil(hi*1000)/1000}
  return opening
}

function easePower(x) {
  const u=clamp(x,0,1)
  return u*u*(3-2*u)
}

export function thrustAt(burn,time) {
  if (!burn || time<burn.start || time>=burn.end) return 0
  // Preserve the earlier short-burn mix when opening a saved session.
  const {start,boost=start,full,release,settle=burn.end}=burn
  const cruise=boost>start ? .57 : 0
  const high=time<full ? easePower((time-boost)/(full-boost)) :
    time>release ? easePower((settle-time)/(settle-release)) : 1
  if (!cruise) return high*(.96+.023*Math.sin((time-start)*31)+.017*Math.sin((time-start)*47))
  return (cruise+(1-cruise)*high)*(.985+.009*Math.sin((time-start)*31)+.006*Math.sin((time-start)*47))
}

// Synthesised hull vibration, rendered into the video source so that
// splits, trims and mutes stay locked to the picture, even on a partial export.
export function engineTrack(opening) {
  const burn=opening.burn
  if (!burn) return null
  const {start,near=start,boost=start,full,release,settle=burn.end,end}=burn
  const continuous=boost>start
  if (![start,near,boost,full,release,settle,end].every(Number.isFinite) ||
     !(0<=start && start<=near && near<=boost && boost<full && full<release &&
       release<settle && settle<=end && end<=opening.durationSec && end-start<60) ||
       (continuous && (near===start || settle===end))) {
    throw Error('버너 출력 시각을 확인하세요.')
  }
  const data=new Float32Array(Math.ceil(opening.durationSec*RATE))
  const TAU=2*Math.PI
  let seed=172901
  const noise=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2147483648-1)
  function band(freq,q) {
    const w=TAU*freq/RATE, a=Math.sin(w)/(2*q)
    const c=2*Math.cos(w)/(1+a), b=(a-1)/(1+a)
    let p=0,r=0
    return n=>{
      const y=c*p+b*r+n*Math.sin(w)*Math.sqrt(1+b)
      r=p;p=y
      return y
    }
  }
  const rumble=band(56,2.3), middle=band(118,2.8), shell=band(243,4.7)
  const whine=band(488,8), air=band(830,1.4), snap=band(1640,2.3)
  let phase=0
  for(let i=Math.floor(start*RATE);i<Math.ceil(end*RATE);i++){
    const t=i/RATE, x=t-start, drive=thrustAt(burn,t)
    const n=noise()
    const airflow=air(n)
    const body=.49*rumble(n)+.32*middle(n)+.16*shell(n)+.062*whine(n)+.027*airflow
    const click=snap(n)
    const hit=Math.max(0,t-boost-.09)
    // The continuously running bell changes load, without a new impact.
    const transient=continuous ? 0 : (1-Math.exp(-hit*96))*Math.exp(-hit*6.8)
    const ring=Math.sin(TAU*(48*hit+3.2*(1-Math.exp(-hit*28))))
    phase+=TAU*(43+14*drive+.4*Math.sin(x*7.37))/RATE
    const turbine=.17*Math.sin(phase)+.062*Math.sin(phase*2)+.039*Math.sin(phase*3.01)
    const perspective=continuous ? easePower(x/(near-start))**2*easePower((end-t)/(end-release)) : 1
    const load=continuous ? drive*drive*(.038*click+.075*airflow) : 0
    data[i]=perspective*.39*Math.tanh((body+turbine)*drive*.76+load+transient*(.92*ring+.19*click))*
      clamp((end-t)*50,0,1)
  }
  return {sampleRate:RATE,numberOfChannels:1,duration:opening.durationSec,getChannelData:()=>data}
}

// The earlier pass must not make the ship smaller at 32–40s. Lag the
// outbound pose gradually, then recover the delay before lunar lock.
export function sceneTime(opening, t) {
  const r = opening.retreat
  if (!r || t <= r.start || t >= r.end) return t
  const ease = u => u * u * (3 - 2 * u)
  const lag = ease(clamp((t - r.start) / (r.easeEnd - r.start), 0, 1))
  const release = ease(clamp((t - r.release) / (r.end - r.release), 0, 1))
  return t - r.delay * lag * (1 - release)
}

export const titleFields = {
  sizePx: ['글자 크기', 36, 110, 1],
  weight: ['글자 굵기', 100, 900, 50],
  secondSpacing: ['SECOND 자간', -12, 48, .5],
  manSpacing: ['MAN 자간', -12, 48, .5],
  gapPx: ['달과의 간격', 4, 120, 1]
}

export function titleSettings(opening, saved) {
  const shot = opening.shots.find(s => s.event === 'titleFadeIn')
  const defaults = { sizePx: shot.sizePx ?? 66, weight: shot.weight ?? 300,
    secondSpacing: shot.secondSpacing ?? 0, manSpacing: shot.manSpacing ?? 0, gapPx: shot.gapPx }
  for (const [key, [, low, high]] of Object.entries(titleFields)) {
    const value = saved?.[key]
    defaults[key] = clamp(Number.isFinite(value) ? value : defaults[key], low, high)
  }
  return defaults
}

export function makeClip(id, kind, src, at, from, to, volume = 100, fadeIn = 0, fadeOut = 0) {
  return { id, kind, src, at: ms(at), from: ms(from), to: ms(to), volume, fadeIn, fadeOut, muted: false }
}

export function createEdit(p) {
  const m = p.music
  return {
    duration: p.durationSec, start: 0, stop: p.durationSec, master: 100,
    clips: [
      makeClip('v1', 'video', 'opening', 0, 0, p.durationSec),
      makeClip('music', 'music', 'air', m.startSec, m.inSec, m.outSec, 56, m.fadeInSec, m.fadeOutSec),
      ...p.narration.map(l => makeClip(l.id, 'voice', l.asset ? 'voice-' + l.id : null,
        l.startSec, 0, l.voiceEndSec - l.startSec, 100, .012, .035))
    ]
  }
}

export function voicePack(data, narration) {
  if (data?.format !== 'second-man.voices.v1' || !Array.isArray(data.clips)) {
    throw Error('D1 음성 묶음 JSON을 선택하세요.')
  }
  const ids = new Set()
  for (const item of data.clips) {
    const line = narration.find(l => l.id === item?.id)
    if (!line || ids.has(item.id) || typeof item.en !== 'string' || item.en.trim() !== line.en.trim()) {
      throw Error('독백 번호 또는 영어 원문이 맞지 않습니다. ' + (item?.id ?? ''))
    }
    if (typeof item.data !== 'string' || !item.data || item.data.startsWith('data:')) {
      throw Error(item.id + '에 WAV 데이터가 없습니다.')
    }
    ids.add(item.id)
  }
  return data.clips
}

// Keep approved recordings inside the project. Saved cuts never need a voice service.
export function withOnyx(opening, clips) {
  const takes = voicePack({format:'second-man.voices.v1',clips}, opening.narration)
  if (takes.length !== opening.narration.length) throw Error('Onyx 독백이 누락되었습니다.')
  const files = {}
  const narration = opening.narration.map(line => {
    const take = takes.find(item=>item.id===line.id)
    const asset = 'aOnyx' + line.id, fileName = line.id + '.wav'
    if (!Number.isFinite(take.duration) || take.duration<=0) throw Error(fileName+' 재생 시간을 확인하세요.')
    const voiceEndSec = ms(line.startSec + take.duration)
    const subtitleEndSec = ms(Math.max(line.subtitleEndSec,voiceEndSec+.375))
    files[asset] = {name:fileName,data:take.data}
    return {...line,asset,fileName,aiVoice:true,generatedText:take.en,voiceEndSec,subtitleEndSec}
  })
  for (let i=0;i<narration.length;i++) {
    if (narration[i].subtitleEndSec > (narration[i+1]?.startSec ?? opening.durationSec)) {
      throw Error(narration[i].id+' 음성과 다음 자막이 겹칩니다.')
    }
  }
  return {title:'SECOND MAN',version:2,cameraPath:'earth-axis-to-lunar-disc',
    opening:{...opening,narration},files}
}

// Adjacent video cuts cannot overwrite each other. Voices may intentionally overlap.
export function bounds(edit, c) {
  let left = 0, right = edit.duration
  if (c.kind === 'video') {
    for (const other of edit.clips) {
      if (other.kind !== 'video' || other.id === c.id) continue
      if (other.at < c.at) left = Math.max(left, end(other))
      else right = Math.min(right, other.at)
    }
  }
  return { left, right }
}

export function adjust(edit, c, key, value, duration) {
  if (!Number.isFinite(value)) return
  const { left, right } = bounds(edit, c)
  const minimum = Math.min(.042, length(c))
  switch (key) {
    case 'at': c.at = ms(clamp(value, left, right - length(c))); break
    case 'from': c.from = ms(clamp(value, Math.max(0, c.to - right + c.at), c.to - minimum)); break
    case 'to': c.to = ms(clamp(value, c.from + minimum, Math.min(duration, c.from + right - c.at))); break
    case 'left': {
      const delta = ms(clamp(value - c.at, Math.max(-c.from, left - c.at), length(c) - minimum))
      c.at = ms(c.at + delta)
      c.from = ms(c.from + delta)
      break
    }
    case 'volume': c.volume = clamp(Math.round(value), 0, 200); break
    case 'fadeIn': case 'fadeOut': c[key] = ms(clamp(value, 0, length(c))); break
  }
  c.fadeIn = Math.min(c.fadeIn, length(c))
  c.fadeOut = Math.min(c.fadeOut, length(c))
}

export function split(edit, c, time, id) {
  const at = ms(time)
  if (!c || c.kind !== 'video' || at - c.at < .0419 || end(c) - at < .0419) return false
  const from = ms(c.from + at - c.at)
  const second = { ...c, id, from, at, fadeIn: 0 }
  c.to = from
  c.fadeOut = 0
  c.fadeIn = Math.min(c.fadeIn, length(c))
  second.fadeOut = Math.min(second.fadeOut, length(second))
  edit.clips.splice(edit.clips.indexOf(c) + 1, 0, second)
  return true
}

export function fade(c, t) {
  return clamp(Math.min(c.fadeIn ? t / c.fadeIn : 1, c.fadeOut ? (length(c) - t) / c.fadeOut : 1), 0, 1)
}

// Sources are resampled to 48 kHz once on import. Mix only intersecting samples.
// A single peak reduction, if needed, preserves the relative track levels.
// Bridge short gaps so the music does not pump between adjacent phrases.
function dialogGain(edit, assets, first, count) {
  const groups = []
  for (const c of edit.clips.filter(c=>c.kind==='voice' && !c.muted && c.volume>0 &&
      assets.get(c.src)?.audio).sort((a,b)=>a.at-b.at)) {
    const last=groups.at(-1)
    if (last && c.at-last.stop<1.65) last.stop=Math.max(last.stop,end(c))
    else groups.push({start:c.at,stop:end(c)})
  }
  const gain = new Float32Array(count).fill(1)
  for (const g of groups) {
    const from=Math.max(0,Math.floor((g.start-.55)*RATE)-first)
    const to=Math.min(count,Math.ceil((g.stop+.95)*RATE)-first)
    for (let i=from;i<to;i++) {
      const t=(first+i)/RATE
      const u=clamp(Math.max((g.start-t)/.55,(t-g.stop)/.95),0,1)
      gain[i]=.34+.66*u*u*(3-2*u)
    }
  }
  return gain
}

// Keep the original 17-frame B reveal and 800 ms of interference.
// Extend only the clean title, the carrier and the time before blackout.
export function finalOpening(opening) {
  const title=opening.shots.find(s=>s.event==='titleFadeIn')
  const black=opening.shots.find(s=>s.event==='fadeToBlack')
  if(opening.durationSec===47.05 && title?.atSec===43.095 && black){
    Object.assign(title,{revealFrames:17,noiseStartSec:39,afterGlitchSec:.8,screenInterference:3})
    black.atSec=ms(black.atSec+1)
    black.untilSec=ms(black.untilSec+1)
    opening.durationSec=ms(opening.durationSec+1)
    opening.radioTailSec=1
  }
  return opening
}

// The title interrupt sits on the final bus. Derive it from the picture
// cues so the same edit works on the longer comparison cut as well.
export function titleSignal(opening) {
  const title=opening.shots.find(s=>s.event==='titleFadeIn')
  const toneAt=title?.glitchFrames ? ms(title.untilSec+(title.toneDelaySec??0)) : title?.atSec
  const end=opening.shots.find(s=>s.event==='fadeToBlack')?.untilSec
  if(!Number.isFinite(toneAt)||!Number.isFinite(end)||toneAt<4.095||end<=toneAt)return null
  if(title.afterGlitchSec){
    const stableFrame=Math.ceil(title.atSec*FPS)+title.revealFrames
    return {start:title.noiseStartSec,toneAt:stableFrame/FPS+title.afterGlitchSec,end,afterGlitchSec:title.afterGlitchSec}
  }
  const lead=title.toneDelaySec ? 6 : title.glitchFrames ? 9 : 4.095
  return {start:title.noiseStartSec??ms(toneAt-lead),toneAt,end}
}

// Close the acoustic space as Earth leaves the picture. Keep the centre
// dialogue dry. The score loses its upper register even on mono speakers.
function distanceMix(channels,first,edit) {
  const limit=first+channels[0].length
  const at=Math.round(27.345*RATE),finish=Math.round(32.125*RATE)
  const bus=edit.clips.find(c=>c.src==='air'&&!c.muted&&c.volume)
  if(bus&&limit>at){
    for(let i=Math.max(first,at);i<limit;i++){
      const k=i-first, u=easePower((i-at)/(finish-at))
      const mid=.5*(channels[0][k]+channels[1][k])
      const side=.5*(channels[0][k]-channels[1][k])*(1-.72*u)
      channels[0][k]=mid+side
      channels[1][k]=mid-side
    }
  }
}

// V2. Start with leakage, let the music recover, then progressively lose
// each reacquisition. Run the same seeded filter history on partial exports.
function loseSignal(channels,first,edit) {
  distanceMix(channels,first,edit)
  const {start,toneAt}=edit.titleSignal
  const from=Math.round(start*RATE)
  const stop=Math.min(first+channels[0].length,Math.round(toneAt*RATE))
  const long=toneAt-start>8.99
  const halfHold=Math.abs(toneAt-start-8.5)<.001
  const delayed=halfHold||Math.abs(toneAt-start-6)<.001
  const held=!!edit.titleSignal.afterGlitchSec
  let seed=91749, bass=0,mid=0,treble=0,fine=0,slow=0
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1)
  const gate=(x,a,b,attack,release)=>easePower((x-a)/attack)*easePower((b-x)/release)
  for(let i=from;i<stop;i++){
    const seconds=(i-from)/RATE
    // Only stretch the envelope. Crackle and receiver noise are generated
    // on the original sample clock. The strings still end at 46.8 s.
    // Retiming only the envelopes preserves the hiss spectrum. Keep the
    // end of the score and all three letter bursts at their picture cues.
    const x=!halfHold ? seconds : seconds<4.8 ? seconds*1.8/4.8 :
      seconds<8 ? seconds-3 : 5+2*(seconds-8)
    const t=delayed ? x*1.5 : long ? seconds*.60 : seconds
    const hint=gate(t,0,.142,.027,.048)+.72*gate(t,.173,.566,.012,.181)
    const slip=.64*gate(t,1.326,1.504,.017,.071)+gate(t,1.529,1.896,.004,.083)
    const drop=gate(t,2.165,2.347,.004,.028)+.86*gate(t,2.384,2.773,.008,.108)
    let loss=.75*gate(t,2.962,3.198,.005,.045)+.64*gate(t,3.225,3.332,.007,.036)+
      gate(t,3.351,3.988,.003,.013)
    if(held){
      // Continue the last burst through the lettering without a quiet
      // gap, then let the hiss waver over the fully readable title.
      const holdEnd=toneAt-start
      const elapsed=t-(holdEnd-edit.titleSignal.afterGlitchSec)
      const carry=.56*gate(t,3.93,holdEnd,.05,.011)
      const tear=.34*gate(elapsed,-.71,-.42,.004,.048)+.29*gate(elapsed,-.35,-.22,.005,.03)+
        .42*gate(elapsed,-.17,.10,.006,.055)+.25*gate(elapsed,.21,.39,.01,.044)+
        .38*gate(elapsed,.45,.8,.008,.011)
      loss=Math.min(1,loss+carry+tear)
    }else if(delayed){
      // Fill gaps from the end of the strings to the final hold.
      const bed=.2*gate(x,1.68,6,.12,.012)
      const drift=.62*gate(x,1.93,2.38,.012,.068)+.49*gate(x,2.46,2.73,.008,.05)+
        .65*gate(x,2.85,3.28,.011,.09)+.42*gate(x,3.39,3.52,.006,.043)
      const letters=.72*gate(x,5-34/FPS,4.036,.005,.061)+.68*gate(x,4.146,4.364,.003,.028)+
        .79*gate(x,4.482,5.116,.005,.039)
      const hold=.55*gate(x,5.15,5.406,.007,.04)+.78*gate(x,5.45,6,.004,.012)
      loss=bed+drift+letters+hold
    }else if(long){
      // Once the score is lost, leave a noisy floor between failed locks.
      // The last three bursts cover SECOND, MAN and the recovery of N.
      const x=seconds
      const bed=.19*gate(x,5.43,9,.19,.013)
      const drift=.65*gate(x,5.52,5.98,.013,.095)+.48*gate(x,6.14,6.46,.008,.095)+
        .64*gate(x,6.57,7.18,.016,.12)+.4*gate(x,7.39,7.52,.011,.058)
      const letters=.72*gate(x,9-34/FPS,8.036,.005,.061)+.68*gate(x,8.146,8.364,.003,.028)+
        .81*gate(x,8.482,9,.005,.009)
      loss=bed+drift+letters+.69*gate(x,4.945,5.272,.008,.065)+.5*gate(x,5.315,5.486,.01,.043)
    }
    const level=.24*hint+.49*slip+.78*drop+loss
    const white=noise()
    bass+=.061*(white-bass)
    mid+=.33*(white-mid)
    treble+=.59*(white-treble)
    fine+=.007*(noise()-fine)
    slow+=.00068*(noise()-slow)
    const chatter=clamp(.81+fine*3.2+slow*6,.09,1.26)
    const rasp=(mid-bass)*1.83+(.18+.81*loss)*(treble-mid)
    const crack=Math.abs(white)>.979?white*.62:0
    const carrier=long||delayed||(held&&t>3.93) ? 0 : Math.sin(2*Math.PI*1000*seconds+slow*12)
    const center=Math.tanh(1.38*(rasp+crack)+(.022+.135*loss)*carrier)*chatter
    const side=.112*noise()*(1-loss)
    if(i<first)continue
    const k=i-first
    const reception=(1-.13*hint-.51*slip-.87*drop-.96*loss)*
      (1-.42*easePower((t-1.89)/1.2))*(1-easePower((t-3.14)/.25))
    const gain=edit.master/100*.19*level
    channels[0][k]=channels[0][k]*reception+gain*(center+side)
    channels[1][k]=channels[1][k]*reception+gain*(center-side)
  }
}

// Retain the 41 s three-burst sound in older saved sessions.
function interrupt(channels,first,edit) {
  const {start,toneAt,end}=edit.titleSignal
  if(![start,toneAt,end].every(Number.isFinite)||start<0||toneAt<=start||
    end<=toneAt||end>edit.duration||toneAt-start>9.001)throw Error('타이틀 신호 시각을 확인하세요.')
  const from=Math.round(start*RATE),lock=Math.round(toneAt*RATE),black=Math.round(end*RATE)
  const stop=Math.min(first+channels[0].length,black)
  const early=toneAt-start>3
  if(early)loseSignal(channels,first,edit)
  if(stop<=from||first>=black)return
  const gain=edit.master/100, tau=2*Math.PI
  let seed=270316,low=0,mid=0,air=0,flutter=0,drift=0
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1)
  const gate=(x,a,b,attack,release)=>easePower((x-a)/attack)*easePower((b-x)/release)
  for(let i=from;!early&&i<Math.min(stop,lock);i++){
    const t=(i-from)/RATE
    const a=gate(t,0,.106,.004,.043)+.85*gate(t,.128,.281,.002,.048)
    const b=.69*gate(t,.539,.691,.006,.036)+gate(t,.702,.965,.003,.047)
    const c=.76*gate(t,1.209,1.397,.004,.039)+.58*gate(t,1.417,1.562,.007,.046)+
            gate(t,1.567,2.095,.004,.009)
    const level=.75*a+.88*b+c
    const white=noise()
    low+=.065*(white-low);mid+=.32*(white-mid);air+=.58*(white-air)
    flutter+=.009*(noise()-flutter)
    drift+=.0015*(noise()-drift)
    const chopped=.72+.18*Math.sin(tau*(t*46+1.9*Math.sin(18*t)))+Math.min(.52,Math.abs(flutter)*5)
    const crack=Math.abs(white)>.975?white*.46:0
    const radio=1.75*(mid-low)+(.3+.48*c)*(air-mid)+crack
    const rasp=.135*Math.sin(tau*(570*t+77*t*t)+drift*25)
    const center=Math.tanh((radio+rasp)*1.27)*chopped
    const side=.13*noise()*(1-.76*c)
    const duck=(1-.86*Math.min(1,a+b+c))*(1-.5*easePower(t/1.45))*(1-easePower((t-1.32)/.48))
    if(i<first)continue
    const k=i-first
    channels[0][k]=channels[0][k]*duck+gain*.214*level*(center+side)
    channels[1][k]=channels[1][k]*duck+gain*.214*level*(center-side)
  }
  for(let i=Math.max(first,lock);i<stop;i++){
    const t=(i-lock)/RATE,tail=(black-i)/RATE
    const volume=(.059+.023*Math.exp(-t*2.4))*easePower(t/.006)*easePower(tail/.26)
    const tone=gain*volume*Math.sin(tau*1000*t)
    channels[0][i-first]=channels[1][i-first]=tone
  }
}

export function mix(edit, assets, start = edit.start, stop = edit.stop, track = 'all') {
  const first = Math.round(start * RATE), count = Math.round(stop * RATE) - first
  if (count <= 0) throw Error('출력 구간을 확인하세요.')
  const channels = [new Float32Array(count), new Float32Array(count)]
  const duck=edit.duckMusic && track!=='voice' ? dialogGain(edit,assets,first,count) : null
  for (const clip of edit.clips) {
    const source = assets.get(clip.src)?.audio
    if (clip.muted || !source || (track !== 'all' && clip.kind !== track)) continue
    if (source.sampleRate !== RATE) throw Error('48 kHz 음원으로 변환하지 못했습니다.')
    const left = source.getChannelData(0)
    const right = source.numberOfChannels > 1 ? source.getChannelData(1) : left
    const gain = clip.volume * edit.master / 10000
    const n = Math.round(length(clip) * RATE), offset = Math.round(clip.from * RATE)
    const at = Math.round(clip.at * RATE) - first
    const limit = Math.min(n, count - at, left.length - offset)
    const fi = clip.fadeIn * RATE, fo = clip.fadeOut * RATE
    const recede=track==='all'&&edit.titleSignal?.toneAt-edit.titleSignal?.start>3&&clip.src==='air'
    // Warm up 10 ms for a partial render. At 1.75 kHz the initial state
    // has fallen below Float32 precision by the first exported sample.
    let lowL=0,lowR=0
    for (let i = Math.max(0, -at-(recede?480:0)); i < limit; ++i) {
      let l=left[offset+i],r=right[offset+i]
      if(recede){
        lowL+=.205*(l-lowL)
        lowR+=.205*(r-lowR)
        if(at+i<0)continue
        const distance=easePower(((first+at+i)/RATE-27.345)/4.78)
        l+=.72*distance*(lowL-l)
        r+=.72*distance*(lowR-r)
      }
      const envelope = duck && (clip.kind==='music'||clip.src==='opening') ? duck[at+i] : 1
      const level = gain * envelope * Math.min(1, fi ? i / fi : 1, fo ? (n - i) / fo : 1)
      channels[0][at + i] += l * level
      channels[1][at + i] += r * level
    }
  }
  if(track==='all'&&edit.titleSignal)interrupt(channels,first,edit)
  let peak = 0
  for (const ch of channels) {
    for (let i = 0; i < count; ++i) peak = Math.max(peak, Math.abs(ch[i]))
  }
  const correction = peak > .98 ? .98 / peak : 1
  if (correction < 1) for (const ch of channels) {
    for (let i = 0; i < count; ++i) ch[i] *= correction
  }
  return { channels, count, peak, correction }
}

export function wave({ channels, count }) {
  const result = new ArrayBuffer(44 + count * 4), view = new DataView(result)
  const label = (at, s) => [...s].forEach((ch, i) => view.setUint8(at + i, ch.charCodeAt(0)))
  const u16 = (at, v) => view.setUint16(at, v, true)
  const u32 = (at, v) => view.setUint32(at, v, true)
  label(0, 'RIFF'); u32(4, result.byteLength - 8); label(8, 'WAVEfmt ')
  u32(16, 16); u16(20, 1); u16(22, 2); u32(24, RATE); u32(28, RATE * 4)
  u16(32, 4); u16(34, 16); label(36, 'data'); u32(40, result.byteLength - 44)
  for (let i = 0; i < count; ++i) {
    for (let k = 0; k < 2; ++k) {
      const v = clamp(channels[k][i], -1, 1)
      view.setInt16(44 + 4 * i + k * 2, Math.round(v * (v < 0 ? 32768 : 32767)), true)
    }
  }
  return result
}
