import {contact,ease} from '../flight.mjs';
import {transmission,distress,distressPeriod} from './radio.mjs';

// CC0 recordings. Match source offsets on a seek by integrating the linear
// playback-rate ramp. The second layer arrives later and peaks at cutoff.
const burns=[
  {name:'shuttle',start:7.5,rate:.81,slope:.066,gain:.53},
  {name:'jet',start:8.96,rate:.7,slope:.104,gain:.45}
];
export function thrustAt(t,track){
  const {start,rate,slope,gain}=burns[track];
  const u=t-start;
  if(u<0||t>=contact)return null;
  const p=u/(contact-start);
  return {level:gain*ease(p*1.2)*(.38+.62*p),rate:rate+slope*u,offset:u*(rate+.5*slope*u)};
}
export function cabinAir(g){
  if(g.t<contact)return .046;
  if(g.phase==='vacuum')return .009*g.pressure;
  if(g.phase==='pressure')return g.lost?0:.009*g.pressure;
  if(g.lost){
    if(g.phase==='breathing')return .031*ease((g.age-5.35)/1.55);
    if(g.phase!=='done')return 0;
  }
  if(g.helmet&&g.pressure===0)return 0;
  return ease((g.t-14)/1.2)*(g.helmet?.009:.031);
}
// The existing CC0 breath track starts in the second unanswered pause.
// Let the suit mic stay live at the hatch, even when the player stands still.
export function suitBreath(g){
  if(!g.lost||g.calls!==2)return 0;
  switch(g.phase){
    case 'silence':return .38*ease((g.age-.48)/1.08);
    case 'home':case 'seat':return .38+.12*g.stride+.15*g.effort;
    case 'closing':case 'pressure':case 'enter':return .59;
    case 'sit':return .54*(1-ease((g.age-1)/.36));
    default:return 0;
  }
}
const fx={
  alert:['factoryBuzzer',.36,1],touch:['touchdown',1.08,.74,0,.88],
  tune:['static',.62,1.08,.06,.26],
  ...(typeof FOLEY_FX==='undefined'?{}:FOLEY_FX)
};
export async function loadAudio(){
  const ctx=new AudioContext();
  const buffers=new Map();
  await Promise.all(Object.entries(SFX_CLIPS).map(async([key,base64])=>{
    const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
    buffers.set(key,await ctx.decodeAudioData(bytes.buffer));
  }));
  const main=ctx.createGain();
  main.gain.value=.82;main.connect(ctx.destination);
  let step=0,muted=false,pant;
  const live=new Set();
  function play(name,level,rate=1,pan=0,length=0,loop=false,offset=0,delay=0){
    const src=ctx.createBufferSource(),gain=ctx.createGain(),pos=ctx.createStereoPanner();
    const now=ctx.currentTime+delay;
    src.buffer=buffers.get(name);src.loop=loop;src.playbackRate.value=rate;
    gain.gain.value=level;pos.pan.value=pan;
    src.connect(gain).connect(pos).connect(main);
    if(!loop){live.add(src);src.onended=()=>live.delete(src);}
    if(loop&&(name==='shuttle'||name==='jet'))src.loopStart=Math.max(0,src.buffer.duration-.84);
    // Trim the leading silence of the downloaded test tone. Ramp its edges
    // so the radio cuts out without introducing extra clicks.
    if(name==='carrier'){
      gain.gain.setValueAtTime(0,now);
      gain.gain.linearRampToValueAtTime(level,now+.009);
    }
    src.start(now,offset);
    if(name==='factoryBuzzer'){
      // Keep the recorded attack and sustain. Let the room tail die away
      // during the half-second gap so the next attack remains distinct.
      gain.gain.setValueAtTime(level,now+.5);
      gain.gain.setTargetAtTime(0,now+.5,.16);
      src.stop(now+1.4);
    }else if(length){
      gain.gain.setValueAtTime(level,now+length-Math.min(.29,length*.2));
      gain.gain.linearRampToValueAtTime(0,now+length);
      src.stop(now+length);
    }
    return {src,volume:gain.gain};
  }
  // Schedule ahead on the audio clock so frame drops cannot bunch the notes.
  // Retain just the active and queued sounds for the helmet cutoff.
  let jamStart=null,nextEvent=0,sweepStart=null,nextSweep=0;
  // Keep take 01's two 930 ms sweeps intact, independent of pair frequency.
  const pairPeriod=3.92;
  function sweep(delay,pan){
    const node=play('carrier',.068,1.52,pan,.93,false,.36,delay);
    const now=ctx.currentTime+delay,rate=node.src.playbackRate;
    rate.setValueAtTime(1.52,now);
    for(const [at,pitch] of [[.06,1.62],[.52,1.54],[.69,.56],[.85,.39]])
      rate.exponentialRampToValueAtTime(pitch,now+at);
    node.volume.cancelScheduledValues(now);
    node.volume.setValueAtTime(0,now);
    node.volume.linearRampToValueAtTime(.068,now+.04);
    node.volume.setValueAtTime(.068,now+.64);
    node.volume.exponentialRampToValueAtTime(.00001,now+.93);
    jamNodes.add(node);
  }
  const jamNodes=new Set();
  function endJam(){
    if(jamStart===null)return;
    for(const {src,volume} of jamNodes){
      volume.cancelScheduledValues(ctx.currentTime);
      volume.setTargetAtTime(0,ctx.currentTime,.005);
      src.stop(ctx.currentTime+.025);
    }
    jamNodes.clear();jamStart=null;nextEvent=0;sweepStart=null;nextSweep=0;
  }
  function mixJam(g){
    if(!g.helmet||g.interferenceAt==null){endJam();return;}
    jamStart??=ctx.currentTime;
    const time=ctx.currentTime-jamStart;
    g.interferenceClock=time;
    for(const node of jamNodes)if(!live.has(node.src))jamNodes.delete(node);
    if(g.sweepAt!=null){
      sweepStart??=time;
      while(true){
        const delay=sweepStart+Math.floor(nextSweep/2)*pairPeriod+(nextSweep%2)*1.02-time;
        if(delay>.55)break;
        const pan=[.34,-.34,-.22,.22][nextSweep++%4];
        if(delay>=-.025)sweep(Math.max(0,delay),pan);
      }
    }
    while(true){
      const [offset,type,len,rate]=distress[nextEvent%distress.length];
      const cycle=Math.floor(nextEvent/distress.length);
      const delay=cycle*distressPeriod+offset-time;
      if(delay>.55)break;
      nextEvent++;
      if(delay<-.025)continue;
      const at=Math.max(0,delay);
      jamNodes.add(type==='noise'
        ?play('static',.86,rate,-.07,len,false,(offset+cycle*.57)%3,at)
        :play('carrier',.073*1.3,rate,.04,len,false,.36,at));
    }
  }
  const bed=[],engines=[];
  function cutThrust(){
    for(const node of engines){
      if(!node)continue;
      node.volume.setTargetAtTime(0,ctx.currentTime,.003);
      node.src.stop(ctx.currentTime+.025);
    }
    engines.length=0;
  }
  return {
    reset(){
      endJam();
      for(const src of live)src.stop();
      live.clear();step=0;
      if(pant){pant.src.stop();pant=null;}
      cutThrust();
      for(const volume of bed){
        volume.cancelScheduledValues(ctx.currentTime);
        volume.setValueAtTime(0,ctx.currentTime);
      }
    },
    cue(id){
      if(id==='titleStatic'){
        if(ctx.state==='running'&&!muted)play('static',.59,1.07,0,.18,false,.9);
      }else if(id==='signal'){
        for(const [at,kind,len,rate] of transmission){
          if(kind==='noise')play('static',1.23,rate,-.07,len,false,at%3,at);
          else play('carrier',len>.4?.079:.104,rate,.04,len,false,.36,at);
        }
      }else if(id==='silence'){
        play(...fx.rx);play(...fx.static);
      }else if(id==='breath'){
        const {src,volume}=play('breath',.72,.94,0,6.7);
        src.playbackRate.linearRampToValueAtTime(.43,ctx.currentTime+6.3);
        volume.cancelScheduledValues(ctx.currentTime);
        volume.setValueAtTime(.72,ctx.currentTime);
        volume.linearRampToValueAtTime(.28,ctx.currentTime+4.3);
        volume.linearRampToValueAtTime(0,ctx.currentTime+6.15);
      }else if(id==='touch'){
        cutThrust();
        play(...fx.touch);
        play('impactMetal_heavy_002',.22,.67);
      }else if(id==='connected'){
        const [sample,level,rate,pan]=fx.confirm;
        [1,1.25,1.5].forEach((pitch,i)=>play(sample,level*.76,rate*pitch,pan,i===2?0:.13,false,0,i*.135));
      }else if(id==='alignStep'){
        // Keep just the detent attack so rapid moves leave space for E.
        play('impactMetal_light_002',.19,1.24,0,.091,false,.018);
      }else if(id==='soil'||id==='step'){
        const left=++step%2,soil=id==='soil';
        play(soil?'footstep_snow_00'+(left?1:4):'footstep_concrete_00'+(left?1:3),
          soil?.165:.26,soil?.79:.74,left?-.16:.16);
      }else play(...fx[id]);
    },
    mix(g){
      mixJam(g);
      const {t}=g,cut=t>=contact;
      if(engines.length&&(cut||t<burns[0].start))cutThrust();
      if(!cut&&t>=burns[0].start)burns.forEach(({name},i)=>{
        const layer=thrustAt(t,i);
        if(!layer)return;
        const {src,volume}=engines[i]??=play(name,0,layer.rate,0,0,true,layer.offset);
        src.playbackRate.setTargetAtTime(layer.rate,ctx.currentTime,.018);
        volume.setTargetAtTime(layer.level,ctx.currentTime,.021);
      });
      const level=suitBreath(g);
      if(level&&!pant){
        pant=play('breath',0,.83,0,0,true);
        // Trim the join at the quiet gaps on the original 4.39s recording.
        pant.src.loopStart=.015;pant.src.loopEnd=4.365;
      }
      if(pant){
        pant.volume.setTargetAtTime(level,ctx.currentTime,.072);
        pant.src.playbackRate.setTargetAtTime(.8+.17*g.effort,ctx.currentTime,.28);
        if(!level){pant.src.stop(ctx.currentTime+.32);pant=null;}
      }
      const levels=[cabinAir(g),
        cut?0:.036+.077*ease((t-2)/6)];
      bed.forEach((param,i)=>param.setTargetAtTime(levels[i],ctx.currentTime,cut?.008:.033));
    },
    mute(){muted=!muted;main.gain.setTargetAtTime(muted?0:.82,ctx.currentTime,.01);return muted;},
    resume(){
      ctx.resume();
      if(!bed.length)for(const [i,n] of ['spaceEngineLow_002','spaceEngineLarge_000'].entries()){
        bed.push(play(n,0,[.77,.83][i],0,0,true).volume);
      }
    },
    pause:()=>ctx.suspend()
  };
}
