import {quietUntil,ease} from '../flight.mjs';
import {levels} from './takes.mjs';
import {signalEnd} from './radio.mjs';

// Cues in the local recordings, in seconds. Avoid the near-silent tails
// and return to the same audible passage on every repeat.
const cues=[
  {name:'Petrichor',start:3.5,end:259},
  {name:'TheHive',start:14.5,end:244.5}
];

// A normal return does not reset the score. The receiving event is the
// single change of track, even if the next transmission comes back clean.
export function musicMix(g){
  const since=g.firstSignal==null?(g.trip===2?Infinity:-Infinity):g.t-g.firstSignal;
  const arrival=ease((g.t-quietUntil)/1.75);
  const mode=g.take?.music??0,[out,fade]=levels[mode];
  const u=ease((since-signalEnd)/fade);
  const rise=mode===0?1-(1-u)**2:mode===3?u*u:mode===4?Math.sqrt(u):u;
  const first=.15*arrival*(1-ease(since/out));
  // Fade during the last second of the 4.2 s power confirmation so even
  // the first burst of the second transmission has the channel to itself.
  const duck=g.phase==='powered'?1-ease((g.age-3.25)/.72):
    g.linkFailure==null?1:ease((g.t-g.linkFailure-signalEnd)/3.6);
  const tail=g.phase==='done'?0:g.phase==='breathing'?1-ease(g.age/3.2):1;
  return [first,.2*rise*duck*tail];
}

export function createScore(){
  // Stream local MP3s. No decoded, full-length PCM copies or file:// fetch.
  const tracks=cues.map(({name})=>{
    const media=new Audio('../../assets/world/music/'+name+'.mp3');
    media.preload='auto';
    media.volume=0;
    return media;
  });
  // The comparison player supplies its own Petrichor excerpt at 65 s.
  function cue(offset){
    tracks[0].currentTime=offset||cues[0].start;
    tracks[1].currentTime=cues[1].start;
  }
  cue();
  const pause=()=>tracks.forEach(media=>media.pause());
  const mute=value=>tracks.forEach(media=>media.muted=value);
  function sync(g,muted){
    const mix=musicMix(g);
    tracks.forEach((media,i)=>{
      if(media.muted!==muted)media.muted=muted;
      if(!mix[i]){
        if(media.volume)media.volume=0;
        if(!media.paused)media.pause();
        return;
      }
      const {start,end}=cues[i];
      let t=media.currentTime;
      if(t>=end||media.ended){
        media.volume=0;
        media.currentTime=t=start;
      }
      // Keep playing through a silent loop boundary. Only the scene clock
      // can pause the music (impact, radio, menu or final breath).
      const volume=mix[i]*ease(Math.min(t-start,end-t)/.5);
      if(media.volume!==volume)media.volume=volume;
      if(media.paused&&!media.error){
        media.play().catch(e=>{if(e.name!=='AbortError')console.warn(e);});
      }
    });
  }
  function title(muted){
    const media=tracks[0];
    media.loop=true;
    media.volume=.15;
    media.muted=muted;
    if(media.paused)media.play().catch(()=>{}); // retry on user interaction
  }
  return {sync,pause,mute,title,reset(offset=0){
    tracks[0].loop=false;
    pause();
    for(const media of tracks)media.volume=0;
    cue(offset);
  }};
}
