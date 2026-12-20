import * as T from 'three';
import {optics} from '../optics.js';
import {createRoute} from '../route/world.js';
import {unpackAtlas} from '../route/unpack.mjs';
import {clamp,duration} from '../flight.mjs';
import {subtitle} from './sequence.mjs';
import {airZ} from '../route/layout.mjs';
import {receiving,signalEnd,colourGlitch} from './radio.mjs';
import {createScore} from './score.mjs';
import {checkpoint,openWorkbench,chapterHold,titles,holdMs} from './chapters.mjs';
import {loadAudio} from './sound.js';
import {makeStage} from './stage.js';
import {director} from './director.js';

const $=s=>document.querySelector(s),canvas=$('canvas'),main=$('main'),start=$('#play');
const keys=new Set();
const actions={
  release:'벨트를 풀고 일어나기',pack:'△ 03 송수신 정렬',suit:'헬멧 체결',seal:'내문 잠금 · 감압 후 출항',
  walk:'△ 03 장착 · 교신 시험',retry:'같은 신호 재송신',home:'외문 잠금 · 가압 후 입실',
  log:'두 교신 기록 저장',brief:'임무 02 시작',search:'02 호출',silence:'다시 호출'
};
const walkHints={pack:'작업대에서 통신 모듈 정렬',suit:'장비실에서 헬멧 체결',seal:'에어록 안으로 이동',
  walk:'△ 03 통신대로 이동',home:'착륙선 에어록으로 귀환',seat:'조종석으로 복귀',search:'거주동 앞에서 02 확인'};
const status={stand:'벨트 해제',locking:'내문 잠그는 중',vacuum:'감압 중',opening:'외문 개방 중',
  sample:'01   /   수신 기록',repeat:'02   /   재송신',clean:'02   /   수신 정상',closing:'외문 잠그는 중',
  pressure:'가압 중',enter:'내문 개방 중',archive:'기록 저장 중',wire:'배선 통전',guides:'유도등 점등',
  powered:'전력 공급 완료　·　가압 미확인',cut:'전력 공급 완료　·　가압 미확인',seat:'선내 기압 정상',sit:'선내 기압 정상',breathing:'선내 기압 정상',done:'선내 기압 정상'};
const panel=$('#puzzle'),inset=panel.attachShadow({mode:'open'});
const css=document.createElement('style');
css.textContent=`*{box-sizing:border-box;font-family:Pretendard,sans-serif!important}
.act2b .radio-key{position:relative;display:inline-grid;place-items:center;vertical-align:middle;margin:0 .54em 0 .21em;width:1.55em;height:1.55em;line-height:1;background:#f4be75;color:#10191d;font:700 1em Pretendard;box-shadow:0 0 16px #f4be752b;border-radius:2px}
.radio-key i{position:absolute;width:42%;height:42%;border:solid #ffe3a2;border-width:3px 0 0 3px;pointer-events:none;animation:radioFocus .19s cubic-bezier(.14,.82,.3,1) both}
.radio-key i:nth-child(1){top:-5px;left:-5px;--angle:0deg}
.radio-key i:nth-child(2){top:-5px;right:-5px;--angle:90deg}
.radio-key i:nth-child(3){bottom:-5px;right:-5px;--angle:180deg}
.radio-key i:nth-child(4){bottom:-5px;left:-5px;--angle:270deg}
@keyframes radioFocus{from{transform:rotate(var(--angle)) translate(-26px,-22px);opacity:0}to{transform:rotate(var(--angle));opacity:1}}
@media(prefers-reduced-motion:reduce){.radio-key i{animation:none;transform:rotate(var(--angle))}}
.act4 .lever:has(.ready){border-color:#7ac1b6;background:#142c2b}
.act4 .lever:has(.ready) strong{color:#eafbf8;box-shadow:inset 0 0 0 1px #79c8bd}
.act4 .lever:has(.ready) code{color:#ffd28f}`;
inset.append(css);
// Preserve the panel's exact text so its own report() only replaces the
// keycap on a real state transition. Never prompt for an automated press.
function focusRadioKey(g){
  const label=inset.querySelector('div:not([hidden]) > .act2b .readout strong');
  if(!label||label.firstElementChild)return;
  const action=label.textContent;
  if(!/^E\s+(수신 시작|다시 받기|송신)$/.test(action))return;
  if(action.endsWith('송신')?[2,3].includes(g.echoMode):g.autoReceive)return;
  const key=document.createElement('kbd');
  key.className='radio-key';
  key.innerHTML='E<i></i><i></i><i></i><i></i>';
  label.replaceChildren(key,action.slice(1));
}
let mounted,gameSocket;
function panelUI(g){
  panel.hidden=!g.panel;
  panel.classList.toggle('briefing',!!g.panel?.briefing);
  panel.dataset.finish=g.panel?.briefing?0:g.take?.panel??0;
  if(mounted!==g.panel){
    if(gameSocket)gameSocket.hidden=true;
    for(const el of inset.children)if(el.tagName==='DIV'&&!el.firstElementChild)el.remove();
    mounted=g.panel;
    if(mounted===gameSocket?.panel){gameSocket.hidden=false;return;}
    if(mounted){
      const socket=document.createElement('div');
      socket.style.cssText='position:absolute;inset:0';
      socket.panel=mounted;
      if(!document.body.classList.contains('audition'))gameSocket=socket;
      inset.append(socket);mounted.mount(socket);
      if(g.phase==='test'&&g.echoMode===4){
        const tree=document.createTreeWalker(socket,NodeFilter.SHOW_TEXT);
        for(let node;node=tree.nextNode();)if(node.data.includes('0.8초'))node.data=node.data.replace('0.8초','1.2초');
      }
    }
    if(mounted)keys.clear();
  }
  if(g.phase==='test'&&g.panel&&!g.panel.briefing)focusRadioKey(g);
}
const tear=$('#tear'),noise=tear.getContext('2d');
// Sample a handful of low-resolution strips, then offset each colour plane.
const tile=document.createElement('canvas');
tile.width=24;tile.height=4;
const pixels=tile.getContext('2d');
function radioBlocks(w,h,time,soft){
  const beat=Math.floor(time*14);
  const cell=Math.max(3,Math.round(h/130));
  noise.save();
  noise.imageSmoothingEnabled=false;
  for(let i=0;i<(soft?2:5);i++){
    const seed=beat*17+i*131;
    const x=Math.round(w*(.44+.39*Math.sin(seed*3.61))/cell)*cell;
    const y=Math.round(h*(.47+.37*Math.sin(seed*1.72))/cell)*cell;
    const cols=7+Math.abs(seed%17),rows=1+Math.abs(seed%4);
    const width=cols*cell,height=rows*cell;
    noise.globalCompositeOperation='source-over';
    noise.globalAlpha=soft?.28:.58;
    noise.fillStyle='#070b10';
    noise.fillRect(x,y,width,height);
    noise.globalCompositeOperation='lighter';
    for(let c=0;c<3;c++){
      const shift=(c-1)*cell*(1+i%2);
      pixels.globalCompositeOperation='source-over';
      pixels.drawImage(canvas,x,y,width,height,0,0,cols,rows);
      pixels.globalCompositeOperation='multiply';
      pixels.fillStyle=['#ff0000','#00ff00','#0000ff'][c];
      pixels.fillRect(0,0,cols,rows);
      noise.drawImage(tile,0,0,cols,rows,x-shift,y,width,height);
      noise.fillStyle=['#ff394166','#3cff8860','#467dff75'][c];
      noise.fillRect(x+((seed+c*7)%cols)*cell,y+c%rows*cell,cell*(1+(i+c)%4),cell);
    }
  }
  noise.restore();
}
function visor(g,hide,reduced){
  const tune=g.helmet&&g.wearTime!==null&&g.t>=g.wearTime&&g.t-g.wearTime<.28;
  const signal=receiving(g),bad=tune||signal==='noise';
  const fault=bad||g.lost||g.phase==='cut'||g.phase==='sample'&&g.age<signalEnd;
  $('#helmet').hidden=!g.helmet;
  $('#comm').hidden=!g.helmet||hide||!!g.panel;
  $('#comm').classList.toggle('fault',fault);
  $('#link').textContent=bad?'RX　/　— —':g.lost?'02　/　두절':fault?'RX　/　신호 불안정':
    g.phase==='repeat'?'TX　/　재송신':g.trip===1?'02　/　선내 연결':'02　/　거주동 연결';
  const level=bad?Math.floor(g.t*39)%3:g.lost&&signal==='tone'?1:g.lost?0:fault?1:4;
  $('#bars').style.setProperty('--level',level);
  tear.hidden=!bad||reduced||hide;
  if(tear.hidden)return;
  // Sample narrow strips of the actual rendered frame, leaving text legible.
  if(tear.width!==canvas.width||tear.height!==canvas.height){tear.width=canvas.width;tear.height=canvas.height;}
  const w=tear.width,h=tear.height;
  noise.clearRect(0,0,w,h);
  const mode=g.take?.visor??0;
  for(let i=0;i<(mode===4?6:13);i++){
    const row=Math.sin(37*i+Math.floor(g.t*27)*.94);
    const y=h*(mode===1?(i%2?.9:.09)+.085*row:mode===2?.086+.069*row:
      mode===3?.075+.82*((g.t*2.8)%1)+.06*row:.49+.46*row);
    const dy=h*(mode===4?.093:i%4===0?.034:.005),x=mode===2?w*.69:0;
    noise.globalAlpha=mode===4?.49:1;
    noise.drawImage(canvas,x,y,w-x,dy,x+.026*w*Math.sin(i*3.84+g.t*81),y,w-x,dy);
    noise.fillStyle=i%2?'#85c4cf30':'#dcd2bf38';noise.fillRect(x,y,w-x,1);
    noise.globalAlpha=1;
  }
  if(signal==='noise'&&colourGlitch(g))
    radioBlocks(w,h,g.interferenceClock??g.t-g.interferenceAt,mode===4);
}
function ui(run,hide,muted,reduced){
  const {g,ready}=run,{phase:s,p,t}=g;
  panelUI(g);visor(g,hide,reduced);
  $('#hud').hidden=hide||!!g.panel;
  if(hide||g.panel)return;
  const second=g.trip===2;
  $('#demo-end').hidden=s!=='done';
  let key='E',action=ready()?actions[s]:'';
  if(s==='walk'&&second&&ready())action='거주동 전력 공급 안내 보기';
  if(walkHints[s]&&!ready()){
    key='F';action=s==='walk'&&second?'전력 케이블을 따라 배전반으로':walkHints[s];
    if(s==='seal'&&second&&p.z>4.9&&t-g.departure<9){key='';action='02 출항 중　·　가압 대기';}
  }
  const rushing=g.escapeAt!=null&&(s==='home'||s==='seat');
  if(rushing){
    if(s==='seat')action='조종석까지 뛰어가기';
    else if(ready())action='외문 잠그고 가압';
    else action='에어록까지 뛰기　·　'+Math.ceil(Math.hypot(p.x,p.z-airZ))+' m';
  }
  const area=s==='done'?'단독 귀환  ·  숨 고르기 완료':s==='log'||s==='archive'?'비행 일지  /  △ 03':
    s==='talk'?'공동 귀환':s==='brief'?'임무 02  /  거주동 전력 공급':p.area==='surface'?
    (second?'월면  /  거주동 01':'월면  /  △ 03'):p.area==='ramp'?'착륙선  /  EVA 02':
    p.z>5.68?'에어록  /  02':p.z>2?'장비실  /  01':'조종석  /  01';
  $('#navigation').hidden=g.trip!==1||!['release','stand','pack'].includes(s)||document.body.classList.contains('audition');
  $('#status').hidden=t<duration||s==='done';
  $('#area').textContent=area;
  $('#detail').textContent=p.area==='inside'&&p.z>5.68?
    Math.round(g.pressure*100)+' %   ·   '+(status[s]??(g.doors.inner?'내문 열림':g.doors.outer?'외문 열림':'밀폐')):
    status[s]??(g.power===3?'거주동 전력 공급 완료　·　가압 미확인':g.packed&&!g.installed?'모듈 운반 중':'');
  $('#action').hidden=!action;
  if(action){
    $('#action kbd').hidden=!key;$('#action kbd').textContent=key;
    $('#action span').textContent=key==='F'?'자동 이동　·　'+action:action;
  }
  const speech=subtitle(g);
  $('#text').classList.toggle('mission-brief',s==='brief');
  $('#text').hidden=!speech||!speech[1];
  if(speech){$('#text em').textContent=speech[0];$('#text span').textContent=speech[1];}
  $('#help').textContent=t<duration?'':(muted?'음소거  ·  ':'')+(walkHints[s]?'F 자동 이동    ':'')+'H 안내    ESC 메뉴';
}

const credits=$('#credits'),credit=$('#credit');
const layout=new URLSearchParams(location.search).get('title');
main.dataset.title=/^[1-5]$/.test(layout)?layout:'1';
if(location.hash)main.classList.remove('title');
$('#sources').innerHTML=[...main.querySelectorAll('footer span')].map(el=>el.innerHTML).join('<br>');
credit.onclick=()=>credits.showModal();
main.addEventListener('keydown',e=>{
  if(!main.classList.contains('title'))return;
  if(['ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(e.code)){
    e.preventDefault();(document.activeElement===credit?start:credit).focus();
  }
});
const loading=$('#loading');
async function loadStage(label,completed){
  loading.querySelector('span').textContent=label;
  loading.style.setProperty('--loaded',completed/5);
  // Let the browser paint before synchronous scene construction and shader compilation.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
}
async function boot(){
  await loadStage('리소스 준비 중',0);
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance'});
  const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');
  const cpu=info&&/SwiftShader|llvmpipe|Basic Render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  const audioPromise=loadAudio().catch(e=>{console.warn(e);return null;});
  await loadStage('조명 데이터 불러오는 중',1);
  const atlases=BAKED_ROUTE.length===2&&typeof DecompressionStream!=='undefined'?
    await Promise.all(BAKED_ROUTE.map(unpackAtlas)):undefined;
  await loadStage('선실과 월면 준비 중',2);
  const route=createRoute(renderer,{atlases,play:true});
  const post=optics(renderer,route.scene,route.camera,cpu?0:2);
  const stage=makeStage(route,renderer,cpu);
  await loadStage('사운드 준비 중',3);
  const audio=await audioPromise,score=createScore();
  const motionTest=location.hash==='#motion';
  let muted=!audio,reduced=false,bob=0;
  let running=false,begun=false,hide=false,last=0;
  const intro=$('#intro'),jump=$('#jump');
  let review;
  const fresh=id=>{
    const next=checkpoint(id,cue=>audio?.cue(cue));
    next.g.take=review?.choice;return next;
  };
  let chapter=1,run=fresh(2),g=run.g,revision=0;
  const hold=chapterHold(id=>{
    jump.hidden=!id;
    if(id){
      jump.textContent=id+'　'+titles[id];
      jump.style.setProperty('--hold',holdMs+'ms');
      for(const animation of jump.getAnimations({subtree:true}))animation.currentTime=0;
    }
  },id=>go(id,id===6));
  function size(){
    const scale=Math.min(devicePixelRatio,Math.sqrt((cpu?730000:2100000)/(innerWidth*innerHeight)));
    renderer.setSize(Math.round(innerWidth*scale),Math.round(innerHeight*scale),false);
  }
  function options(){
    $('#shake').textContent=reduced?'착륙 진동 꺼짐':'착륙 진동 80%';
    $('#bob').textContent='보행 흔들림 '+['80%','약하게','꺼짐'][bob];
    $('#audio').textContent=!audio?'소리 사용 불가':muted?'소리 꺼짐':'소리 켜짐';
    $('#audio').disabled=!audio;
  }
  main.addEventListener('animationstart',event=>{
    if(event.animationName==='capsule-tear'&&!begun&&!credits.open)audio?.cue('titleStatic');
  });
  let tearTimer;
  function scheduleTitleTear(){
    clearTimeout(tearTimer);
    if(begun||main.hidden||!main.classList.contains('title')||document.hidden||credits.open)return;
    tearTimer=setTimeout(()=>{
      main.classList.add('glitch');
      setTimeout(()=>main.classList.remove('glitch'),200);
      scheduleTitleTear();
    },5000+Math.random()*5000);
  }
  new MutationObserver(scheduleTitleTear).observe(main,{attributes:true,attributeFilter:['hidden']});
  new MutationObserver(scheduleTitleTear).observe(credits,{attributes:true,attributeFilter:['open']});
  document.addEventListener('visibilitychange',scheduleTitleTear);
  scheduleTitleTear();
  function titleMusic(){
    if(!begun&&!main.hidden&&main.classList.contains('title')&&!document.hidden){audio?.resume();score.title(muted);}
  }
  document.addEventListener('pointerdown',titleMusic);
  document.addEventListener('keydown',titleMusic);
  document.addEventListener('visibilitychange',titleMusic);
  titleMusic();
  let frameId;
  function pause(){
    hold.cancel();
    if(!running){if(!begun)score.pause();return;}
    if(chapter===1)intro.pause();
    running=false;cancelAnimationFrame(frameId);keys.clear();releaseMouse();run.cancel();audio?.pause();score.pause();
    panel.hidden=tear.hidden=true;main.hidden=false;$('#hud').hidden=true;main.classList.remove('title');start.textContent='계속하기';
    $('#restart').hidden=false;start.focus();
  }
  function resume(){
    if(running||start.disabled)return;
    if(!begun){score.reset();audio?.reset();if(chapter===1)audio?.pause();}
    running=begun=true;main.hidden=true;canvas.focus();
    if(chapter===1){
      intro.hidden=false;intro.muted=muted;
      const current=revision;
      intro.play().catch(error=>{
        if(revision!==current||!running||error.name==='AbortError')return;
        pause();
        $('#notice').textContent='오프닝을 재생할 수 없습니다. 2를 길게 누르면 착륙부터 시작합니다.';
        console.warn(error);
      });
      return;
    }
    captureMouse();
    audio?.resume();score.sync(g,muted);
    stage(g,0,reduced,[1,.46,0][bob],!hide);post.render();ui(run,hide,muted,reduced);
    last=performance.now();frameId=requestAnimationFrame(frame);
  }
  function go(id,openDevice=false){
    // If the movie ends during a held 2, consume the pending skip here.
    hold.cancel();revision++;
    cancelAnimationFrame(frameId);running=false;
    intro.pause();intro.hidden=true;
    if(id===1)intro.currentTime=0;
    keys.clear();if(id===1||openDevice)releaseMouse();hide=false;audio?.reset();score.reset();
    if(id===1)audio?.pause();
    $('#helmet').hidden=$('#hud').hidden=true;
    run.destroy();panel.hidden=tear.hidden=true;
    chapter=id;run=fresh(id);g=run.g;
    if(openDevice){
      if(id===3)openWorkbench(run);
      else {run.interact(true);run.interact(false);}
    }
    route.doors(g.doors);
    resume();
  }
  intro.onended=()=>{if(chapter===1&&running&&intro.ended)go(2);};
  function toggleAudio(){if(audio)muted=audio.mute();intro.muted=muted;score.mute(muted);options();}
  function look(dx,dy){
    const p=g.p;
    p.yaw-=dx;p.pitch=clamp(p.pitch-dy,-1.28,1.18);
  }
  function frame(now){
    if(!running)return;
    const elapsed=clamp((now-last)/1000,0,.18);
    last=now;
    if(!g.panel)look((+keys.has('ArrowRight')-keys.has('ArrowLeft'))*elapsed*1.64,(+keys.has('ArrowDown')-keys.has('ArrowUp'))*elapsed*1.1);
    const ended=g.phase==='done';
    const n=Math.ceil(elapsed*45);
    for(let i=0;i<n;i++)run.tick(elapsed/n,keys,route.openings);
    if(!ended&&g.phase==='done')hide=false;
    if(!g.panel||mounted!==g.panel){stage(g,elapsed,reduced,[1,.46,0][bob],!hide);post.render();}
    audio?.mix(g);score.sync(g,muted);ui(run,hide,muted,reduced);
    frameId=requestAnimationFrame(frame);
  }
  review=director({
    pause,route,toggleAudio,settings:()=>({muted,reduced,bob}),start:()=>go(1),
    enableMotion(key){if(key==='shake')reduced=false;else bob=0;options();},
    restore(){
      main.hidden=false;titleMusic();intro.hidden=chapter!==1||!begun;
      g.take=review.choice;
      route.doors(g.doors);
      stage(g,0,reduced,[1,.46,0][bob],!hide);post.render();
      start.focus();
    },
    render(sample,dt){
      if(!sample.g.panel||mounted!==sample.g.panel){
        stage(sample.g,dt,reduced,[1,.46,0][bob],true);post.render();
      }
      ui(sample,false,muted,reduced);
    }
  });
  g.take=review.choice;
  $('#shake').onclick=()=>{reduced=!reduced;options();};
  $('#bob').onclick=()=>{bob=(bob+1)%3;options();};
  $('#audio').onclick=toggleAudio;
  $('#restart').onclick=()=>go(1);
  const device={'#controls':[3,'착륙 후 조작'],'#module':[3,'통신 모듈'],'#radio':[4,'교신 시험'],'#power':[6,'거주동 배전반'],'#after-power':[7,'전원 투입 직후']}[location.hash];
  start.onclick=()=>{if(location.hash==='#sprint'&&!begun)review.preview('rush');
    else if(location.hash==='#music'&&!begun)review.preview('music');
    else if(device&&!begun)go(device[0],device[0]!==7&&location.hash!=='#controls');else resume();};
  addEventListener('keydown',e=>{
    if(credits.open)return;
    if(review.keyboard(e,true)){e.preventDefault();return;}
    if(review.active())return;
    if(!start.disabled&&hold.press(e)){e.preventDefault();return;}
    if(e.repeat)return;
    if(e.code==='Escape'){if(running)pause();else if(begun)resume();return;}
    if(e.code==='KeyM'){toggleAudio();return;}
    if(!running){if(e.code==='Enter'&&e.target.tagName!=='BUTTON')resume();return;}
    if(chapter===1)return;
    if(g.panel){
      if(/^Key[WASDE]$/.test(e.code)){run.input(e.code.at(-1),true);if(!g.panel)captureMouse();e.preventDefault();}
      return;
    }
    if(e.code==='KeyH')hide=!hide;
    if(e.code==='KeyR'&&g.phase==='done'){go(1);return;}
    if(e.code==='KeyE')run.interact(true);
    if(g.panel)releaseMouse();else if(/^Key[WASDEF]$/.test(e.code))captureMouse();
    keys.add(e.code);e.preventDefault();
  });
  addEventListener('keyup',e=>{
    if(review.keyboard(e,false)||review.active())return;
    hold.cancel(e.code);keys.delete(e.code);
    if(running&&chapter!==1&&/^Key[WASDE]$/.test(e.code))run.input(e.code.at(-1),false);
  });
  function canLook(){return running&&chapter!==1&&!g.panel;}
  function releaseMouse(){
    document.body.classList.remove('looking');
    if(document.pointerLockElement===canvas)document.exitPointerLock();
  }
  function captureMouse(){
    if(!canLook())return;
    document.body.classList.add('looking');
    // Movie completion may have no active gesture. Relative movement still
    // works inside the viewport until the next gameplay key grants lock.
    if(document.pointerLockElement||!navigator.userActivation?.isActive)return;
    try{canvas.requestPointerLock?.()?.catch(()=>{});}catch{/* Windowed mouse movement remains available. */}
  }
  document.addEventListener('pointerlockchange',()=>{
    if(document.pointerLockElement===canvas){
      if(!canLook())releaseMouse();
    }else if(canLook()&&document.body.classList.contains('looking'))pause();
  });
  canvas.addEventListener('mousemove',e=>{
    if(canLook())look(e.movementX*.0034,e.movementY*.0034);
  });
  canvas.addEventListener('pointerdown',captureMouse);
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'&&canLook())look(e.movementX*.0034,e.movementY*.0034);
  });
  addEventListener('focus',titleMusic);
  addEventListener('blur',()=>{review.blur();pause();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){review.blur();pause();}});
  addEventListener('resize',()=>{size();if(!running&&!review.active()){stage(g,0,reduced,[1,.46,0][bob],!hide);post.render();}});
  await loadStage('첫 화면 준비 중',4);
  options();size();
  stage(g,0,reduced,[1,.46,0][bob],!hide);post.render();
  await loadStage('준비 완료',5);
  main.hidden=false;
  loading.classList.add('finished');
  setTimeout(()=>loading.remove(),400);
  titleMusic();
  $('#fast').disabled=$('#compare').disabled=start.disabled=false;start.textContent=main.classList.contains('title')?'START GAME':'임무 시작   ↵';
  if(main.classList.contains('title')&&!credits.open)start.focus();
  if(device){start.textContent=device[1]+'부터 시작　↵';start.focus();}
  if(location.hash==='#compare')review.open();
  if(location.hash==='#music'){start.textContent='Petrichor · 교신 전환 듣기　↵';start.focus();}
  if(location.hash==='#sprint'){start.textContent='단독 귀환 5안 비교　↵';start.focus();}
  if(motionTest){
    $('#fast').focus();
    $('#fast').textContent='기존 시선 · 흔들림 80%　↵';
  }
}
boot().catch(e=>{loading.remove();main.hidden=false;main.classList.remove('title');console.error(e);start.textContent='선실 준비 실패';$('#notice').textContent='WebGL 2를 지원하는 Chrome 또는 Edge에서 열어 주세요.';});
