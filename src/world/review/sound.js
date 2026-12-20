import {loadAudio} from '../play/sound.js';
import {createRun} from '../play/sequence.mjs';

// Share the recorded game samples and event clock with the cockpit reviewer.
// A seek should never replay a warning that ended before the selected time.
let clips=null,review=null;
const ready=loadAudio().catch(error=>console.warn(error));

export function silence(){
  review=null;
  clips?.reset();
  clips?.pause();
}

export async function schedule(offset){
  const run=createRun(cue=>clips?.cue(cue));
  review=run;
  run.g.t=offset;
  clips=await ready;
  if(run!==review)return;
  clips?.resume();
  clips?.mix(run.g);
}

export function advanceAudio(time){
  if(!review||!clips)return;
  const {g,tick}=review;
  tick(Math.max(0,time-g.t));
  clips.mix(g);
}
