import {selectedPanels,selectedVariants} from '../../missions/selection.mjs';
import {failure} from './takes.mjs';
import {createCalibration} from './calibration.mjs';
import {createBriefing} from './briefing.mjs';
import {radioCaption} from './radio.mjs';
import {duration,contact,ease,clamp,flightAt} from '../flight.mjs';
import {location} from '../route/layout.mjs';
import {trail,walk,turn,distance,wrap,advanceSteps,activeDoors,shakeScale} from './walk.mjs';

// One 500 ms pulse per second. The first frame precedes the initial horn.
export const alarms=[.08,1.08,2.08,3.08];
export function motion(t,reduced=false,mode=0,large=false){
  const {impact}=flightAt(t),k=reduced?0:large?1:shakeScale;
  const pulse=(a,b)=>ease((t-a)/(b-a));
  const red=alarms.reduce((v,a)=>v+pulse(a,a+.09)*(1-pulse(a+.5,a+.84)),0);
  // The cut opens mid-vibration. The seat keeps rattling between the horns,
  // then the slower descent load takes over. Sample time, never frame count.
  const shake=k*(1-pulse(1.92,3.1))*(.95+.23*red+.22*(1-pulse(.05,.38)));
  // The larger displacement trial is kept as a reference. In the gaze
  // trial every camera traverses the same path, with only rotation changing.
  const strength=large?2+mode*.5:1,head=large?0:mode/4;
  const phase=2*Math.PI*9.35*t+.39*Math.sin(13*t);
  const vertical=strength*shake*(.79*Math.sin(phase+.78)+.21*Math.sin(43*t-1.35));
  const lateral=strength*shake*(.74*Math.sin(42*t+.9)+.26*Math.sin(69*t+.22));
  const force=pulse(1.49,3.38)*(.32+.24*pulse(4,7)+.52*pulse(8,10))*(1-pulse(11,11.93));
  const beat=(a,b)=>.65*Math.sin(t*a)+.35*Math.sin(t*b);
  const braking=k*force*strength;
  return {red,x:.011*lateral+braking*.011*beat(31,47),
    y:.017*vertical+braking*.021*beat(43,67)-k*impact*(.055+(large?.014*strength:0)),
    yaw:head*(shake*.035*beat(29,43)+braking*.026*beat(18,31)),
    roll:(large?.010:.007)*lateral+braking*(.013*beat(13,28)+.006*Math.sin(3*t))
      +head*(.022*shake*beat(33,42)+.014*braking*beat(17,25)),
    pitch:(large?.011:.005)*vertical+.009*braking*beat(26,56)-k*impact*(.019+(large?.008*strength:.033*head))
      +head*(.029*shake*Math.sin(phase+.16)+.021*braking*beat(36,47)),
    helmet:strength*shake*.005*Math.sin(phase-.69),
    drift:.82*pulse(4,8)*(1-pulse(9,12)),bank:.033*pulse(4,8)*(1-pulse(8.7,11.9)),
    dust:pulse(8.3,11.45)*(1-pulse(12,14.6)),warning:t<11&&(t>2||red>.26)};
}
const timed={locking:[.68,'vacuum'],vacuum:[2.8,'opening'],opening:[.68,'walk'],
  sample:[10.55,'retry'],repeat:[2.15,'clean'],clean:[2.8,'home'],closing:[.68,'pressure'],
  pressure:[2.8,'enter'],enter:[.68,'seat'],talk:[8.3,'log'],archive:[1.26,'brief'],
  wire:[.85,'guides'],guides:[.9,'powered'],powered:[4.2,'cut'],waiting:[2.4,'silence'],
  breathing:[6.9,'done']};
const sounds={stand:'buckle',configure:'click',suit:'clack',seal:'suit',locking:'close',
  vacuum:'air',opening:'open',test:'clack',sample:'signal',repeat:'tx',clean:'confirm',closing:'close',
  pressure:'air',enter:'open',sit:'buckle',archive:'save',brief:'rx',circuit:'click',wire:'clack',
  guides:'click',powered:'confirm',cut:'signal',waiting:'tx',silence:'silence',breathing:'breath'};
export const walker=['pack','suit','seal','walk','home','seat','search'];
const timedFlight=[...alarms.map(t=>[t,'alert']),[contact,'touch'],[13.16,'settle'],[14,'buckle']];
const empty=new Set();
const puzzles={configure:1,test:2,circuit:4};
const afterPuzzle={configure:'suit',test:'sample',circuit:'wire'};
export function createRun(sound=()=>{}){
  const g={p:location(0),t:0,phase:'landing',age:0,path:[],distance:0,steps:0,stride:0,
    pressed:false,helmet:false,packed:false,installed:false,seatedAgain:false,trip:1,
    trials:[],saved:false,pressure:1,doors:{inner:false,outer:false},lift:0,power:0,
    calls:0,lost:false,escapeAt:null,effort:0,partnerInView:false,panel:null,wearTime:null,departure:null};
  function enter(phase){
    g.panel?.destroy();g.panel=null;
    g.phase=phase;g.age=0;g.path=[];g.origin={...g.p};
    // A held transmit button cannot place the second call across a timeout.
    if(phase!=='waiting'&&phase!=='silence')g.pressed=false;
    if(phase==='sample')g.firstSignal??=g.t;
    if(phase==='cut')g.linkFailure=g.t;
    if(sounds[phase])sound(sounds[phase]);
    const act=puzzles[phase];
    if(act){
      g.stride=0;g.autoReceive=false;g.echoMode=0;
      g.panel=createBriefing(phase,()=>{
        g.panel.destroy();
        g.panel=act===1?createCalibration(()=>sound('alignStep')):selectedPanels[act][selectedVariants[act]][1](act===4?{onConnected:()=>sound('connected')}:undefined);
        g.age=0;
        g.echoMode=phase==='test'?g.take?.echo??0:0;
        g.autoReceive=[1,3].includes(g.echoMode);
        sound('click');
      });
    }
    switch(phase){
      case 'stand':
        g.p.seated=false;g.seatedAgain=false;
        if(g.trip===2){g.departure=g.t;g.doors.inner=true;sound('open');}
        break;
      case 'suit':g.packed=true;break;
      case 'seal':
        g.helmet=true;g.wearTime=g.t;sound('tune');
        if(g.trip===1||g.t-g.departure>=9){g.doors.inner=true;sound('open');}
        break;
      case 'locking':g.doors.inner=false;break;
      case 'opening':g.pressure=0;g.doors.outer=true;break;
      case 'test':g.installed=true;break;
      case 'sample':case 'clean':g.trials.push({round:g.trials.length+1,interference:phase==='sample'});break;
      case 'closing':g.doors.outer=false;break;
      case 'enter':g.pressure=1;g.doors.inner=true;break;
      case 'seat':g.helmet=false;g.interferenceAt=null;g.sweepAt=null;break;
      case 'talk':case 'breathing':case 'done':
        g.seatedAgain=true;Object.assign(g.p,location(0));break;
      case 'archive':g.saved=true;break;
      case 'brief':g.trip=2;g.doors.inner=false;g.firstStep=null;break;
      case 'wire':g.power=1;break;
      case 'guides':g.power=2;break;
      case 'powered':g.power=3;break;
      case 'waiting':g.calls++;break;
      case 'silence':if(g.calls===2&&g.lost)g.interferenceAt=g.t;break;
      case 'home':if(g.lost&&g.calls===2)g.escapeAt=g.distance;break;
    }
  }
  function ready(){
    const {p,phase}=g;
    switch(phase){
      case 'release':case 'retry':return true;
      case 'silence':return g.calls===1;
      case 'log':return g.age>=1;
      case 'brief':return g.age>=1.8;
      case 'pack':return distance(p,[1.135,3.89])<1.68&&p.z>2.46;
      case 'suit':return distance(p,[-1.17,4.67])<1.56&&p.z>3.49;
      case 'seal':return p.z>6.28&&p.area==='inside'&&p.x<.85;
      case 'walk':return p.area==='surface'&&(g.trip===1?
        distance(p,[-12,-37.35])<2.34&&p.z>-36.74:distance(p,[10.5,-34])<2.4&&p.z>-33.33);
      case 'home':return p.area==='inside'&&p.x<.85&&p.z>6.18;
      case 'search':return p.area==='surface'&&distance(p,[8.6,-47.2])<3.15;
      default:return false;
    }
  }
  function complete(){
    if(g.panel?.done)enter(afterPuzzle[g.phase]);
  }
  function panelTime(){return g.age*1000*(g.phase==='test'&&g.echoMode===4?2/3:1);}
  function input(key,down){
    if(!g.panel){if(key==='E')interact(down);return;}
    if(g.panel.briefing){g.panel.input(key,down);return;}
    if(down&&key==='E'&&g.phase==='test'){
      g.radioStart=panelTime();g.autoReceive=false;g.replies='';
    }
    if(down&&key==='E')sound(g.phase==='test'?'tx':'click');
    g.panel.input(key,down,panelTime());
    if(g.phase==='test'&&[2,3].includes(g.echoMode)&&key!=='E'&&down){
      // Only the C panel accepts a transmit command. Before it is ready
      // an extra E would count as a wrong beat, so wait for the last window.
      const elapsed=panelTime()-g.radioStart;
      if(elapsed>=3200)g.replies+=key;
      if(g.replies==='ADA'&&elapsed>=5680&&elapsed<=6320){
        g.panel.input('E',true,panelTime());
        g.panel.input('E',false,panelTime());
        if(g.panel.done)sound('tx');
      }
    }
    complete();
  }
  function interact(down){
    if(g.panel){input('E',down);return;}
    if(down===g.pressed)return;
    g.pressed=down;
    if(down&&ready()){
      enter({release:'stand',pack:'configure',suit:'seal',seal:'locking',
        walk:g.trip===1?'test':'circuit',retry:'repeat',home:'closing',
        log:'archive',brief:'stand',search:'waiting',silence:'waiting'}[g.phase]);
    }
  }
  function cancel(){
    g.pressed=false;g.panel?.cancel();
    if(g.phase==='test'&&[1,3].includes(g.echoMode)){g.autoReceive=true;g.age=0;}
  }
  function tick(dt,keys=empty,openings=g.doors){
    if(g.panel?.briefing)return;
    const prev=g.t,p=g.p;g.t+=dt;g.age+=dt;
    if(g.panel){
      if(g.autoReceive&&g.age>.55){g.autoReceive=false;input('E',true);input('E',false);}
      g.panel.tick(panelTime());complete();return;
    }
    for(const [at,id] of timedFlight)if(prev<at&&g.t>=at)sound(id);
    if(g.t>=duration&&g.phase==='landing')enter('release');
    if(g.trip===2&&g.departure!==null){
      const d=g.t-g.departure;
      if(d>=4.55&&d-dt<4.55){g.doors.inner=false;sound('close');}
      if(g.phase==='seal'&&d>=9&&!g.doors.inner){g.doors.inner=true;sound('open');}
    }
    if(g.phase==='stand'&&g.age>=1.32)enter(g.trip===1?'pack':'suit');
    if(g.phase==='sit'&&g.age>=1.39)enter(g.trip===1?'talk':'breathing');
    if(g.phase==='silence'&&g.calls===2&&g.age>=1.8)enter('home');
    if(g.phase==='cut'&&g.age>2.6&&!g.partnerInView)g.lost=true;
    if(g.phase==='cut'&&g.lost&&g.age>7.5)enter('search');
    const change=timed[g.phase];
    if(change&&g.age>=change[0])enter(change[1]);
    const {phase,age,origin:o}=g;
    if(phase==='vacuum')g.pressure=1-ease(age/2.8);
    if(phase==='pressure')g.pressure=ease(age/2.8);
    if(phase==='stand'||phase==='sit'){
      const up=phase==='stand',a=ease(age/(up?1.28:1.36));
      g.lift=up?a:1-a;
      p.x=o.x*(1-a);p.z=o.z*(1-a)+(up?.5*a:0);
      p.yaw=o.yaw+wrap((up?-Math.PI:0)-o.yaw)*a;
      p.pitch=o.pitch+((up?-.13:-.083)-o.pitch)*a-.11*Math.sin(a*Math.PI);
    }
    if(walker.includes(phase)){
      const {x,z}=p;
      walk(g,keys,dt,activeDoors(g,openings));
      // Latch halfway to the ramp, so circling the habitat cannot start the sweep.
      if(phase==='home'&&g.escapeAt!=null&&g.interferenceAt!=null&&
          distance(p,trail[0])<=distance(o,trail[0])*.5)g.sweepAt??=g.t;
      if(advanceSteps(g,Math.hypot(p.x-x,p.z-z),dt))sound(p.area==='surface'?'soil':'step');
      if(phase==='seat'&&distance(p,[0,0])<1.02)enter('sit');
    }else advanceSteps(g,0,dt);
    if(phase==='locking'||phase==='vacuum'||phase==='opening'){
      const lock=g.take?.lock??0,opening=phase==='opening';
      const yaw=lock===1&&phase==='locking'?0:-Math.PI/2;
      const pitch=lock===2&&!opening?-.48:lock===3&&opening?-.7:-.12;
      turn(p,yaw,pitch,dt*(lock===4?.15:1));
    }
    if(g.lost&&(phase==='closing'||phase==='pressure'&&age<.55))turn(p,-Math.PI/2,-.19,dt*1.55);
    else if(phase==='pressure'||phase==='enter')turn(p,0,-.11,dt);
    if(phase==='log'&&age<1.18)turn(p,1.404,-.115,dt*.68);
    if(phase==='archive')turn(p,0,-.083,dt*.73);
    if(phase==='walk'&&p.area==='surface'&&!g.firstStep){g.firstStep=g.t;sound('rx');}
    if(phase==='wire'||phase==='guides'||phase==='powered')turn(p,Math.atan2(p.x-9,p.z+48),.015,dt*.65);
    if(phase==='cut'){
      const [start,end,x,pitch,speed]=failure[g.take?.loss??0];
      // Wide vertical fields of view can leave the boots in frame. Keep
      // lowering the gaze in that case, never remove a visible companion.
      if(age>start&&!g.lost){
        const dip=g.partnerInView?ease((age-start-1.25)/1.2):0;
        turn(p,Math.atan2(p.x-x,p.z+34),pitch+(-1.28-pitch)*dip,dt*speed);
      }
      if(age>end&&g.lost)turn(p,Math.atan2(p.x-8.6,p.z+47.2),0,dt*.52);
    }
    if(phase==='breathing')turn(p,0,-.083,dt*.38);
  }
  return {g,tick,input,interact,ready,cancel,destroy(){g.panel?.destroy();g.panel=null;}};
}

export function subtitle(g){
  const {phase,t,age:a}=g;
  if(t<duration)return flightAt(t).line?['02',flightAt(t).line]:null;
  if(phase==='suit'&&g.trip===1&&a<4.2)return ['02','좋아. 헬멧 쓰고 나가서 △ 03에 달아 줘. 난 여기서 받을게.'];
  if(!g.packed&&t>19.25&&t<23.64)return ['02','오늘은 월면 통신대랑 착륙선을 연결할 거야. 작업대에 모듈 있어.'];
  if(g.firstStep&&t-g.firstStep<3.3)return ['02',g.trip===1?'여기 조종석. 삼각 03에서 신호 줘.':'난 거주동에 도착했어. 전력 부탁해.'];
  if(phase==='sample')return a<6.49?['RX',radioCaption(a)]:a<8.22?['01','…방금 그거 들었어?']:['02','뭐가? 여기선 깨끗한데. 다시 보내 봐.'];
  if(phase==='repeat')return ['TX','같은 신호 재송신 중'];
  if(phase==='clean')return ['02','잘 들려. 들어와.'];
  if(phase==='talk')return a<2.55?['01','첫 시험에서 이상한 소리가 섞였어.']:a<5.12?['02','무전기가 또 말썽인가 보네.']:['02','우주국 연구비가 다 어디로 가는지.'];
  if(phase==='brief')return ['임무 02','무인 탐사 로봇이 미리 건설한 거주동은 현재 대기 상태입니다.\n거주동을 다시 가동하려면 월면 배전반에서 거주동 1·2를 전원에 연결하고 정비선을 분리해야 합니다.\n전력이 복구되면 02가 내부 기압을 확인하고 진입 여부를 판단합니다.'];
  if(phase==='stand'&&g.trip===2)return ['02','내가 거주동으로 갈게. 넌 배전반을 맡아.'];
  if(phase==='powered')return a<2.2?['전력','전력 공급 완료　·　가압 미확인']:['02','창에 불 들어왔어. 지금 가압 확인 중인…'];
  if(phase==='cut')return a<6.49?['RX',radioCaption(a)]:['01','…02?'];
  if(phase==='waiting')return ['01',g.calls===1?'02, 응답해.':'02! 듣고 있어? 대답해!'];
  if(phase==='silence')return ['RX','응답 없음'];
  if(phase==='home'&&g.lost&&a<2.1)return ['01','[숨이 가빠진다]'];
  if(phase==='breathing')return ['01','[거친 숨이 서서히 가라앉는다]'];
  return null;
}
