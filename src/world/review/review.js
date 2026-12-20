import * as T from 'three';
import {returnTogether,returnSolo} from '../../missions/index.mjs';
import {createCabinE,initialPitch} from '../cabinE.js';
import {optics} from '../optics.js';
import {duration,clamp} from '../flight.mjs';
import {schedule,silence,advanceAudio} from './sound.js';
import {motion} from '../play/sequence.mjs';

const $=s=>document.querySelector(s);
const view=$('#view'), play=$('#play'), seek=$('#seek'), status=$('#status');
const modes={landing:returnTogether,returnTogether,returnSolo};
const tabs=document.querySelectorAll('[data-mode]');
const lights=document.querySelectorAll('[data-light]');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

function review() {
  const renderer=new T.WebGLRenderer({canvas:view,powerPreference:'high-performance'});
  const cockpit=createCabinE();
  const post=optics(renderer,cockpit.scene,cockpit.camera);
  cockpit.update({time:8});
  cockpit.reflect(renderer,cockpit.scene);
  let width,height,mode='landing',time=0,yaw=0,pitch=initialPitch,indirect=true;
  let playing=false,sound=true,origin=0,lightPosition=1,pointer=null,dirty=true;
  let last=0, raf=0, tone=0;
  const tones=['중성 회색','냉회색','온회색'];
  $('#tone').onclick=()=>{tone=(tone+1)%tones.length;ui();};
  const held=new Set();
  const board=$('#board');
  $('#close').onclick=()=>board.close();
  board.onclose=()=>{ resize();ui(); };
  $('#compare').onclick=()=>{
    suspend();
    const grid=$('#grid');
    grid.replaceChildren();
    board.showModal();
    // Draw the six plates from one pose at a fixed sampling resolution.
    renderer.setSize(1280,720,false);
    for (const light of lights){
      const i=Number(light.dataset.light);
      const heading=document.createElement('h2');
      heading.textContent='0'+(i+1)+'　'+light.textContent;
      grid.append(heading);
      for (const target of ['returnTogether','returnSolo']) {
        cockpit.update({time:duration,yaw,pitch,aspect:16/9,lightPosition:i,indirect:true,...modes[target]});
        post.render(tone);
        const tile=document.createElement('button');
        const image=document.createElement('img');
        image.alt=light.textContent+' '+(target==='returnTogether'?'공동 귀환':'단독 귀환');
        image.src=view.toDataURL('image/png');
        const title=document.createElement('span');
        title.textContent=target==='returnTogether'?'공동 귀환':'단독 귀환';
        tile.append(image,title);
        tile.onclick=()=>{board.close();variant(i);select(target);};
        grid.append(tile);
      }
    }
    resize();
  };
  seek.max=String(duration);
  const reset=()=>{yaw=0;pitch=initialPitch;refresh();};
  function refresh() {
    dirty=true;
    if(!raf) raf=requestAnimationFrame(frame);
  }
  function resize(){
    width=view.clientWidth;height=view.clientHeight;
    const ratio=Math.min(devicePixelRatio,1920/width,1440/height);
    renderer.setSize(Math.round(width*ratio),Math.round(height*ratio),false);
    refresh();
  }
  function ui() {
    const landing=mode==='landing';
    for (const b of tabs) b.setAttribute('aria-pressed',String(mode===b.dataset.mode));
    for (const b of lights) b.setAttribute('aria-pressed',String(lightPosition===Number(b.dataset.light)));
    $('#bounce').setAttribute('aria-pressed',String(indirect));
    $('#tone span').textContent=tones[tone];
    $('#tone').setAttribute('aria-label','선실 톤 전환 · 현재 '+tones[tone]);
    $('#sound').setAttribute('aria-pressed',String(sound));
    $('#player').hidden=!landing;
    $('#returns').hidden=landing;
    $('#swap span').textContent=mode==='returnSolo'?'공동 귀환 보기':'단독 귀환 보기';
    $('#glyph').setAttribute('d',playing?'M5 3h3v14H5ZM12 3h3v14h-3Z':'M5 3L17 10 5 17Z');
    $('#play span').textContent=playing?'일시 정지':time===duration?'다시 재생':time?'이어 보기':'착륙 재생';
    refresh();
  }
  function playback(enable) {
    silence();
    playing=enable;
    if (playing) {
      if(time>=duration) time=0;
      origin=performance.now()-1000*time;
      if(sound) schedule(time);
      document.body.classList.add('used');
    }
    ui();
  }
  function moveTo(value) {
    time=clamp(value,0,duration);
    playback(false);
  }
  function select(target) {
    mode=target;
    document.body.classList.add('used');
    playback(false);
  }
  const swap=()=>select(mode==='returnSolo'?'returnTogether':'returnSolo');
  function variant(i){
    lightPosition=i;
    indirect=true;
    ui();
  }
  function frame(now) {
    raf=0;
    const dt=Math.min(.09,(now-last)/1000);
    last=now;
    if(playing) {
      time=clamp((now-origin)/1000,0,duration);
      if(time>=duration) playback(false);
      else if(sound)advanceAudio(time);
    }
    if(held.size){
      const rate=dt*1.34;
      yaw+=(held.has('ArrowLeft')-held.has('ArrowRight'))*rate;
      pitch=clamp(pitch+(held.has('ArrowUp')-held.has('ArrowDown'))*rate,-1.22,1.16);
    }
    if (!dirty && !held.size && !playing) return;
    dirty=false;
    const landing=mode==='landing';
    const state=cockpit.update({
      time:landing?time:duration, ...modes[mode],lightPosition,indirect,
      yaw,pitch,aspect:width/height,reducedMotion:true
    });
    if(landing){
      const m=motion(time,reduce),cam=cockpit.camera;
      cam.position.set(m.x,m.y,0);
      cam.rotation.x+=m.pitch;cam.rotation.z+=m.roll;
    }
    post.render(tone);
    seek.value=time;
    seek.style.setProperty('--percent',(time/duration*100)+'%');
    $('#time').textContent=time.toFixed(2).padStart(5,'0');
    $('#caption').textContent=landing?state.line:'';
    if((playing || held.size) && !raf) raf=requestAnimationFrame(frame);
  }
  for(const button of tabs) button.onclick=()=>select(button.dataset.mode);
  for(const button of lights) button.onclick=()=>variant(Number(button.dataset.light));
  $('#swap').onclick=swap;
  $('#home').onclick=reset;
  $('#bounce').onclick=()=>{indirect=!indirect;ui();};
  $('#sound').onclick=()=>{
    sound=!sound;
    if(!sound) silence();
    else if(playing) schedule(time);
    ui();
  };
  function toggleUI(){document.body.classList.toggle('clear');view.focus();}
  $('#hide').onclick=toggleUI;
  view.ondblclick=toggleUI;
  play.onclick=()=>playback(!playing);
  seek.oninput=()=>moveTo(Number(seek.value));
  view.onpointerdown=e=>{
    if(e.button!==0 || pointer) return;
    view.setPointerCapture(e.pointerId);
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY};
    view.focus();
  };
  view.onpointermove=e=>{
    if(e.pointerId!==pointer?.id) return;
    const sensitivity=2.45/Math.max(460,height);
    yaw-=(e.clientX-pointer.x)*sensitivity;
    pitch=clamp(pitch-(e.clientY-pointer.y)*sensitivity,-1.22,1.16);
    pointer.x=e.clientX;pointer.y=e.clientY;
    document.body.classList.add('used');
    refresh();
  };
  view.onlostpointercapture=()=>{pointer=null;};
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey || board.open) return;
    if(e.key.startsWith('Arrow')) {
      if(e.target===seek) return;
      e.preventDefault();
      held.add(e.key);refresh();return;
    }
    if(e.repeat) return;
    const actions={
      Digit1:()=>select('landing'),Digit2:()=>select('returnTogether'),Digit3:()=>select('returnSolo'),
      KeyT:()=>$('#tone').click(),KeyC:()=>$('#compare').click(),KeyR:reset,KeyL:()=>$('#bounce').click(),KeyM:()=>$('#sound').click(),KeyH:toggleUI,
      KeyQ:()=>variant(0),KeyW:()=>variant(1),KeyE:()=>variant(2),
      Space:()=>mode==='landing'?playback(!playing):swap(),
      Escape:()=>document.body.classList.remove('clear')
    };
    if(actions[e.code]){e.preventDefault();actions[e.code]();}
  });
  addEventListener('keyup',e=>held.delete(e.key));
  function suspend(){
    held.clear();pointer=null;
    if(playing) playback(false);
  }
  addEventListener('blur',suspend);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});
  addEventListener('resize',resize);
  view.addEventListener('webglcontextlost',e=>{
    e.preventDefault();suspend();status.hidden=false;
    status.textContent='그래픽 연결이 끊겼습니다. 새로고침해 주세요.';
  });
  resize();ui();
  status.hidden=true;
}
try { review(); }
catch (err) {
  console.error(err);
  status.textContent='장면을 열 수 없습니다. WebGL 2와 하드웨어 가속을 지원하는 브라우저에서 열어 주세요.';
}
