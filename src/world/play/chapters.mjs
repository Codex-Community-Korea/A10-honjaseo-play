import {createRun} from './sequence.mjs';
import {trail} from './walk.mjs';

export const titles=['','오프닝','착륙','선내 준비','월면 통신','임무 02','배전반','전원 투입 직후'];
export const holdMs=650;

// Construct a fresh run rather than fast-forwarding through alarms and dialogue.
export function checkpoint(chapter,sound){
  const run=createRun(sound),{g}=run;
  if(chapter===3){
    Object.assign(g,{phase:'pack',lift:1,t:20});
    Object.assign(g.p,{seated:false,z:.5,yaw:-Math.PI,pitch:-.13});
  }else if(chapter===4){
    const [x,z]=trail.at(-1);
    Object.assign(g,{phase:'walk',t:60,lift:1,packed:true,helmet:true,pressure:0});
    g.doors.outer=true;
    Object.assign(g.p,{seated:false,x,z,area:'surface',yaw:.061,pitch:-.31});
    // Already standing at the installation point. Skip the breadcrumb cue.
    g.firstStep=g.t-4;
  }
  if(chapter>=5){
    Object.assign(g,{phase:'brief',t:160,age:2,trip:2,installed:true,packed:true,saved:true,seatedAgain:true,
      trials:[{round:1,interference:true},{round:2,interference:false}]});
    if(chapter>=6){
      Object.assign(g,{phase:'walk',t:235,lift:1,helmet:true,pressure:0,seatedAgain:false,departure:160,firstStep:180});
      g.doors.outer=true;
      Object.assign(g.p,{x:11.7,z:-32.47,seated:false,area:'surface',yaw:.665,pitch:-.31});
      if(chapter===7)afterBreaker(run);
    }
  }
  return run;
}

// Reuse the review fixture at the instant the operator commits the breaker.
export function afterBreaker(run){
  Object.assign(run.g,{phase:'wire',power:1,age:0,partnerInView:true});
}

export function openWorkbench(run){
  const {g}=run;
  Object.assign(g.p,{x:0,z:3.41,yaw:-1.97,pitch:-.24});
  run.interact(true);run.interact(false);
}

export function chapterHold(show,jump,timers=globalThis){
  let key=null,timer;
  function cancel(code){
    if(!key||code&&key!==code)return;
    timers.clearTimeout(timer);
    key=null;show(0);
  }
  function press(e){
    const match=/^(?:Digit|Numpad)([1-7])$/.exec(e.code);
    if(!match||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return false;
    if(e.repeat||key===e.code)return true;
    cancel();
    const id=Number(match[1]);
    key=e.code;show(id);
    timer=timers.setTimeout(()=>{cancel();jump(id);},holdMs);
    return true;
  }
  return {press,cancel};
}
