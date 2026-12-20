import * as T from 'three';
import {stowage} from '../../core/equipment/stowage.js';
import {serviceRack} from '../../core/equipment/service.js';
import {returnSolo,returnTogether} from '../../missions/index.mjs';
import {optics} from '../optics.js';
import {createRoute} from './world.js';
import {unpackAtlas} from './unpack.mjs';
import {views,location,move,places,insideZ,airZ} from './layout.mjs';

const $=s=>document.querySelector(s);
async function start(){
  const view=$('canvas'),renderer=new T.WebGLRenderer({canvas:view,powerPreference:'high-performance'});
  const pass=new URLSearchParams(window.location.search).get('pass')??'final';
  const atlasSources=typeof BAKED_ROUTE==='undefined'?[]:BAKED_ROUTE;
  const unpack=pass==='final'&&!new URLSearchParams(location.search).has('bake')&&
    typeof DecompressionStream!=='undefined'&&atlasSources.length===2;
  const atlases=unpack?await Promise.all(atlasSources.map(unpackAtlas)):undefined;
  const fittings=new URLSearchParams(window.location.search).get('fit')==='1'?[stowage,serviceRack]:null;
  const route=createRoute(renderer,{pass,atlases,fittings});
  if(window.routeAtlases)return;
  const post=optics(renderer,route.scene,route.camera);
  const keys=new Set(),doors={inner:true,outer:false};
  const nav=$('nav');
  let p,idx,frame=0,last=0,drag,dirty=false,clock=0,run=false;
  let journalOpen=false,saved=false,secondTrip=false;
  let watching=false,coated=true,angle='front';
  const hullViews={
    side:{x:17.8,z:15.1,yaw:1.225,pitch:.437},
    detail:{x:-4.55,z:-.25,yaw:3.087,pitch:.575}
  };
  let installed=false,packed=false,helmet=false,crew=null,power=0,lost=false;
  // The reviewer can inspect any phase without changing C's puzzle selection
  // or completing the game. Integration passes createMission().read() directly.
  function sync(){
    const act=crew?(crew===returnTogether?3:5):secondTrip?4:packed?2:1;
    const phase=crew?(act===3?'together':'rest'):secondTrip?(lost?'search':power===3?'powered':'outside'):
      packed?(installed?'test':'tracks'):'configure';
    route.applyMission({act,phase,power,contactLost:lost,cockpit:crew,packed,helmetOn:helmet,saved});
    $('#watch').setAttribute('aria-pressed',watching);
    $('#stage').textContent=watching?'배전반 아래를 살펴보세요':lost?'통신 두절':power===3?'공급 완료 · 가압 미확인':power===2?'유도등 점등':power===1?'배선 통전':'전력 대기';
    $('#power').textContent=power||run?'전력 초기화':'전력 투입';
    $('#lost').textContent=lost?'두절 전':'두절 후';
    $('#lost').setAttribute('aria-pressed',lost);
    $('#crew').textContent=crew===returnTogether?'단독 귀환':'공동 귀환';
    refresh();
  }
  function jump(i){
    watching=false;keys.clear();drag=null;idx=i;p=location(i);journalOpen=false;
    angle='front';
    for(const id of Object.keys(hullViews))$('#'+id).setAttribute('aria-pressed',false);
    $('#looks').hidden=i!==9||pass!=='final';
    if(i>0)crew=null;else helmet=false;
    if(i===0&&!crew)crew=lost?returnSolo:returnTogether;
    if(i===5){installed=false;lost=false;run=false;power=0;}
    if(i>0&&i<6)secondTrip=false;
    if(i>=6){installed=packed=secondTrip=true;}
    if(i===1||i===2){packed=installed=helmet=saved=false;power=0;lost=run=false;}
    if(i>=3){helmet=true;packed=true;}
    doors.inner=i<3;doors.outer=i>3;
    route.doors(doors);
    [...nav.children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    sync();
  }
  views.forEach(([text],i)=>{
    const b=document.createElement('button');
    b.innerHTML='<b>'+((i+1)%10)+'</b>'+text;b.onclick=()=>jump(i);
    nav.append(b);
  });
  function switchPower(){
    watching=false;
    if(power||run){run=false;lost=false;power=0;}
    else {run=true;clock=0;power=1;installed=packed=secondTrip=true;}
    sync();
  }
  $('#power').onclick=switchPower;
  $('#skin').onclick=()=>{
    if(idx!==9)jump(9);
    coated=!coated;
    route.coating(coated);
    $('#skin').setAttribute('aria-pressed',coated);
    $('#skin').textContent=coated?'V　외피 시안':'V　기본 외피';
    refresh();
  };
  for(const id of Object.keys(hullViews))$('#'+id).onclick=()=>{
    if(idx!==9)jump(9);
    angle=angle===id?'front':id;
    p=Object.assign(location(9),hullViews[angle]);
    for(const key of Object.keys(hullViews))$('#'+key).setAttribute('aria-pressed',key===angle);
    refresh();
  };
  $('#lost').onclick=()=>{
    watching=false;installed=packed=secondTrip=true;power=3;run=false;lost=!lost;
    if(crew)crew=lost?returnSolo:returnTogether;
    sync();
  };
  // B-only sightline review. Never plays in the mission or moves the camera.
  $('#watch').onclick=()=>{
    if(watching){watching=false;sync();return;}
    jump(6);
    lost=run=false;power=3;watching=true;sync();
  };
  $('#crew').onclick=()=>{crew=crew===returnTogether?returnSolo:returnTogether;jump(0);};
  const near=(name,d)=>Math.hypot(p.x-places[name][0],p.z-places[name][1])<d;
  function nearest(){
    if(p.seated&&journalOpen)return [saved?'정면으로 돌아가기':'두 시험 기록 저장',()=>{
      if(saved){p.yaw=0;p.pitch=-.083;journalOpen=false;}else saved=true;
    }];
    if(p.seated)return ['자리에서 일어나기',()=>{
      if(crew===returnTogether)secondTrip=installed=packed=true;
      p.seated=false;p.z=.64;p.yaw=Math.PI;p.pitch=-.08;crew=null;
    }];
    if(p.area==='inside'){
      if(near('seat',1.36))return ['조종석에 앉기',()=>jump(0)];
      if(near('suit',2.04)&&p.z<5.18&&p.z>3.12&&Math.sin(p.yaw)>.1)return [helmet?'헬멧 거치':'헬멧 체결',()=>{helmet=!helmet;}];
      if(near('bench',2.18)&&p.z<4.18)return [packed?'통신 모듈 거치':'통신 모듈 수령',()=>{packed=!packed;installed=false;}];
      if(near('suit',1.57)&&p.z>=4.18&&p.z<5.18)return [helmet?'헬멧 거치':'헬멧 체결',()=>{helmet=!helmet;}];
      if(p.z<insideZ-.21&&!doors.inner)return ['내문 열기',()=>{doors.outer=false;doors.inner=true;}];
      if(p.z>insideZ+.25&&p.x<1.08){
        if(doors.inner)return ['내문 잠금 · 감압 준비',()=>{doors.inner=false;}];
        if(doors.outer)return ['외문 잠금 · 선내 복귀',()=>{doors.outer=false;doors.inner=true;helmet=false;}];
        return ['감압 후 외문 열기',()=>{doors.outer=true;helmet=true;packed=true;}];
      }
    }
    if(p.area==='ramp'&&!doors.outer&&p.x<3)return ['외문 열기',()=>{doors.inner=false;doors.outer=true;}];
    if(p.area==='surface'){
      if(!secondTrip&&near('comm',4.1))return [installed?'모듈 분리':'△ 03 모듈 장착',()=>{installed=!installed;packed=true;}];
      if(near('power',3.58))return [power?'전력 초기화':'배선 · 유도등 · 거주동 점등',switchPower];
      if(near('buddy',5)&&power===3)return [lost?'두절 전 모습':'통신 두절 후 모습',()=>$('#lost').click()];
    }
  }
  const interact=()=>{const action=nearest();if(action){action[1]();sync();}};
  $('#event').onclick=interact;
  function refresh(){dirty=true;if(!frame)frame=requestAnimationFrame(draw);}
  function draw(ms){
    frame=0;
    const dt=Math.max(0,Math.min(.12,(ms-last)/1000));last=ms;
    if(run){
      clock+=dt;
      const level=clock<.65?1:clock<1.30?2:3;
      if(level!==power){power=level;sync();}
      if(power===3)run=false;
    }
    const held=code=>Number(keys.has(code));
    if(keys.size){
      const f=held('KeyW')-held('KeyS'),s=held('KeyD')-held('KeyA');
      const c=Math.cos(p.yaw),a=Math.sin(p.yaw);
      const speed=p.area==='surface'?(held('ShiftLeft')?4.4:2.48):1.62;
      const d=dt*speed/Math.max(Math.hypot(s,f),1);
      if(p.seated&&(f||s)){
        if(crew===returnTogether)secondTrip=installed=packed=true;
        p.seated=journalOpen=false;p.z=.64;crew=null;sync();
      }
      move(p,d*(s*c-f*a),d*(-s*a-f*c),{inner:route.openings.inner>.96,outer:route.openings.outer>.96});
      p.yaw+=(held('ArrowLeft')-held('ArrowRight'))*dt*1.74;
      p.pitch+=(held('ArrowUp')-held('ArrowDown'))*dt*1.48;
      dirty=true;
    }
    const changing=route.doors(doors,dt);
    if(changing||dirty){
      p.pitch=T.MathUtils.clamp(p.pitch,-1.41,1.31);
      route.aim(p,view.clientWidth/view.clientHeight);
      // Only remove a partner whose whole suit and a margin have left the
      // frustum. Keep the power, exposure and guide lamps unchanged.
      if(watching&&!route.partnerInView()){
        watching=false;lost=true;sync();
        $('#stage').textContent='공급 완료 · 가압 미확인';
      }
      post.render();
      $('#event').textContent=nearest()?.[0]||'';
      dirty=false;
    }
    if(!frame&&(keys.size||run||changing)){frame=requestAnimationFrame(draw);dirty=changing;}
  }
  function resize(){
    const w=view.clientWidth,h=view.clientHeight,k=Math.min(devicePixelRatio,1920/w,1280/h);
    renderer.setSize(Math.round(w*k),Math.round(h*k),false);
    refresh();
  }
  function journal(){
    if(!p.seated||crew!==returnTogether){crew=returnTogether;jump(0);}
    journalOpen=!journalOpen;
    p.yaw=journalOpen?1.404:0;p.pitch=journalOpen?-.115:-.083;refresh();
  }
  $('#journal').onclick=journal;
  const hide=()=>{document.body.classList.toggle('clear');view.focus();};
  $('#hide').onclick=hide;view.ondblclick=hide;
  view.onpointerdown=e=>{
    if(e.button)return;view.setPointerCapture(e.pointerId);view.focus();
    drag={x:e.clientX,y:e.clientY};
  };
  view.onpointermove=e=>{
    if(!drag)return;
    const k=2.72/Math.max(410,view.clientHeight);
    p.yaw-=(e.clientX-drag.x)*k;p.pitch-=(e.clientY-drag.y)*k;
    drag={x:e.clientX,y:e.clientY};refresh();
  };
  view.onlostpointercapture=()=>{drag=null;};
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    if(/^Arrow|^Key[WASD]$|^ShiftLeft$/.test(e.code)){
      e.preventDefault();keys.add(e.code);refresh();return;
    }
    if(e.repeat)return;
    if(/^Digit[0-9]$/.test(e.code))jump((+e.code.slice(-1)+9)%10);
    if(e.code==='KeyE')interact();
    if(e.code==='KeyJ')journal();
    if(pass==='final'&&e.code==='KeyV')$('#skin').click();
    if(pass==='final'&&e.code==='KeyF')$('#detail').click();
    if(pass==='final'&&e.code==='KeyT')$('#side').click();
    if(e.code==='KeyG')$('#watch').click();
    if(e.code==='KeyH')hide();
    if(e.code==='KeyR'){journalOpen=false;p.yaw=hullViews[angle]?.yaw??views[idx][3];p.pitch=hullViews[angle]?.pitch??views[idx][4];refresh();}
    if(e.code==='Escape')document.body.classList.remove('clear');
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('blur',()=>{keys.clear();drag=null;});
  addEventListener('resize',resize);
  jump(window.location.hash==='#ship'?9:1);
  if(window.location.hash==='#gear'){
    Object.assign(p,{x:.21,z:2.66,yaw:Math.PI/2,pitch:-.21});
    hide();
  }
  resize();
  $('#loader').hidden=true;
}
start().catch(err=>{
  console.error(err);
  $('#loader').textContent='공간을 불러오지 못했습니다. WebGL 2를 지원하는 브라우저에서 열어 주세요.';
});
