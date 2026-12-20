import {checkpoint,openWorkbench} from './chapters.mjs';
import {airZ} from '../route/layout.mjs';
import {signalEnd} from './radio.mjs';

const ahead=new Set(['KeyW']),guided=new Set(['KeyF']);
const lengths={shake:18.44,descent:12,walk:8,lock:5.7,panel:Infinity,echo:Infinity,
  visor:9,music:20,loss:Infinity,return:14,rush:Infinity};
const tap=run=>{run.interact(true);run.interact(false);};

// Independent playbacks use the same scene, controls, panel factories and
// timeline as the game. They never advance its pressure cycle or journal.
export function audition(key,take,sound,act=0){
  const puzzle=key==='panel'||key==='echo';
  const id=puzzle?[3,4,6][key==='echo'?1:act]:({walk:3,lock:3,visor:4,music:4,loss:7,rush:7})[key]??2;
  const run=checkpoint(id,sound),{g}=run;
  g.take=take;
  let time=0,split=false;
  const held=new Set();
  const afterPower=()=>key==='loss'||puzzle&&id===6&&!g.panel;
  function control(code,down){
    if(!afterPower())return;
    if(code==='KeyE')run.input('E',down);
    if(code==='KeyF'){if(down)held.add(code);else held.delete(code);}
  }
  if(key==='descent')g.t=4;
  if(key==='lock'){
    Object.assign(g,{t:35,phase:'seal',packed:true,helmet:true});
    Object.assign(g.p,{x:0,z:airZ,yaw:0,pitch:-.17});
    g.doors.inner=true;
  }
  if(key==='walk')g.t=25;
  if(key==='visor'||key==='music'){
    g.installed=true;
    if(key==='visor')g.helmet=false;
  }
  if(key==='rush'){
    // The same final call, doorway and guided F route as in live play.
    Object.assign(g,{phase:'silence',age:.32,power:3,partnerInView:false,lost:true,
      calls:1,linkFailure:g.t-17});
    Object.assign(g.p,{x:8.65,z:-45.68,yaw:.016,pitch:-.03});
    tap(run);
  }
  if(key==='return'){
    Object.assign(g,{t:150,phase:'talk',installed:true,packed:true,seatedAgain:true,
      firstSignal:100,trials:[{round:1,interference:true},{round:2,interference:false}]});
  }
  if(puzzle){
    if(id===3)openWorkbench(run);else tap(run);
  }
  function advance(dt,openings){
    const prev=time;
    time+=dt;
    const at=t=>prev<t&&time>=t;
    if(key==='lock'&&at(.6))tap(run);
    if(key==='walk'&&at(2.85)){
      Object.assign(g.p,{x:-6.98,z:-21.05,area:'surface',yaw:.348,pitch:-.21});
      Object.assign(g,{phase:'walk',helmet:true,stride:0,firstStep:g.t-6,pressure:0});
      g.doors.outer=true;split=true;
    }
    if(key==='visor'&&at(.48)){g.helmet=true;g.wearTime=g.t;sound('tune');}
    if((key==='visor'||key==='music')&&at(key==='visor'?2:4)){
      Object.assign(g,{phase:'sample',age:0,firstSignal:g.t,trials:[{round:1,interference:true}]});
      sound('signal');
    }
    if(key==='return'&&at(7)){
      Object.assign(g,{trip:2,power:3,lost:true,saved:true,phase:'breathing',age:0});
      sound('breath');split=true;
    }
    if(key==='rush'&&g.phase==='home'&&run.ready()&&g.stride<.025)tap(run);
    run.tick(dt,key==='rush'?guided:key==='walk'?split?guided:ahead:held,openings);
    if(key==='lock'&&g.phase==='walk')g.stride=0;
  }
  function tag(){
    if(key==='walk')return split?'월면':'선내 통로';
    if(key==='return')return split?'단독 귀환':'공동 귀환';
    if(key==='music')return time<4?'01　Petrichor':time<4+signalEnd?'RX　이상 신호':'02　The Hive';
    if(key==='rush'){
      if(g.phase==='home')return g.p.area==='surface'?'월면　/　질주':'에어록 진입';
      if(g.phase==='waiting'||g.phase==='silence')return '02　/　마지막 호출';
      if(g.phase==='done')return '귀환 완료';
      if(g.phase==='breathing')return '숨 고르기';
      return g.helmet?'외문 잠금 · 가압':'선내 진입';
    }
    if(g.phase==='done')return '귀환 완료';
    if(key==='loss')return g.lost?'02　연결 두절':g.power===3?'거주동 점등':'배전반 통전';
    if(g.panel?.briefing)return '임무 안내';
    if(afterPower())return g.lost?'02　연결 두절':'거주동 전력';
    if(puzzle)return g.panel?'W A S D　/　E':'조작 완료';
    return (key==='descent'?4+time:time).toFixed(1)+' s';
  }
  return {run,advance,tag,control,get time(){return time;},get length(){return lengths[key];},
    get afterPower(){return afterPower();},
    get finished(){
      if(key==='rush'||afterPower())return g.phase==='done';
      return time>=lengths[key]||puzzle&&!g.panel;
    }
  };
}
