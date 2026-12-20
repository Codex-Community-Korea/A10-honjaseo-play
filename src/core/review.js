import * as T from 'three';
import { createCockpit, initialPitch } from '../world/cockpit.js';
import { duration, clamp } from '../world/flight.mjs';
import { schedule, silence } from '../world/review/sound.js';
import { optics } from '../world/optics.js';
import { cabinLight } from './cabinLight.js';
import { returnSolo, returnTogether } from '../missions/index.mjs';
import { makeSheet } from './sheet.js';

const $ = sel => document.querySelector(sel);
const view = $('#view');
function start() {
  const renderer = new T.WebGLRenderer({canvas:view, powerPreference:'high-performance'});
  const room = createCockpit();
  const {scene, camera} = room;
  const lighting = cabinLight(renderer, room, 8);
  const lens = optics(renderer, scene, camera);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const query = new URLSearchParams(location.search);
  let mode = 'landing', light = 'survey', indirect = true, sound = false;
  let time = 8, previewStill = true, playing = false, epoch = 0, frame = 0;
  const front = [-.092, initialPitch - .038];
  const seat = [-.66, -.117];
  let [yaw, pitch] = front;
  const scrub = $('#time');
  scrub.max = duration;
  const transport = $('.transport');
  const play = $('#play');
  const clock = $('#clock');
  const text = $('#subtitle');

  function render(profile, shot, seconds, direction, bounce, aspect) {
    const active = shot === 'landing';
    const crew = shot==='solo' ? returnSolo : returnTogether;
    const state = room.update({time:active ? seconds : duration,
      yaw:direction[0], pitch:direction[1], aspect, indirect:bounce, ...crew, reducedMotion});
    lighting(profile, crew.workLightOn, bounce, active);
    lens.render();
    return state;
  }
  function draw(profile=light) {
    const state=render(profile, mode, time, [yaw,pitch], indirect, view.clientWidth/view.clientHeight);
    text.textContent = mode==='landing' ? state.line : '';
    clock.textContent = time.toFixed(2).padStart(5,'0') + ' / ' + duration.toFixed(2);
    scrub.value = time;
    scrub.style.setProperty('--p', 100*time/duration+'%');
    $('#seat').textContent = Math.abs(yaw - seat[0]) < .2 ? '정면' : '동료석';
  }
  function resize() {
    const w=view.clientWidth, h=view.clientHeight;
    const ratio=Math.min(devicePixelRatio,Math.sqrt(2359296/(w*h)));
    renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
    draw();
  }
  function setPlay(on) {
    playing = on && mode === 'landing';
    cancelAnimationFrame(frame);
    silence();
    if (playing) {
      if (previewStill || time >= duration) time=0;
      previewStill=false;
      epoch=performance.now()-1000*time;
      if (sound) schedule(time);
      frame=requestAnimationFrame(tick);
    }
    play.setAttribute('aria-label', playing ? '일시정지' : '재생');
    play.querySelector('path').setAttribute('d',playing ? 'M1 1h4v14H1z M9 1h4v14H9z' : 'M1 1 13 8 1 15Z');
  }
  function tick(now) {
    if (!playing) return;
    time=clamp((now-epoch)/1000,0,duration);
    draw();
    if (time >= duration) setPlay(false);
    else frame=requestAnimationFrame(tick);
  }
  function press(key, value) {
    document.querySelectorAll('[data-'+key+']').forEach(b =>
      b.setAttribute('aria-pressed', b.dataset[key] === value));
  }
  function chooseMode(value, reset=true) {
    const wasLanding = mode === 'landing';
    setPlay(false);
    mode=value;
    if (reset && (wasLanding || mode==='landing')) {
      [yaw,pitch] = mode==='landing' ? front : seat;
      if (mode==='landing') { time=8; previewStill=true; }
    }
    press('mode',mode);
    transport.hidden=mode!=='landing';
    draw();
  }
  function chooseLight(value) {
    light=value;
    press('light',light);
    draw();
  }
  function toggleBounce() {
    indirect=!indirect;
    $('#bounce').setAttribute('aria-pressed',indirect);
    draw();
  }
  function changeView(){
    [yaw,pitch]=Math.abs(yaw-seat[0])<.2 ? front : seat;
    draw();
  }
  function toggleSound(){
    sound=!sound;
    $('#sound').textContent=sound?'소리 켬':'무음';
    $('#sound').setAttribute('aria-pressed',sound);
    if (playing) setPlay(true);
  }
  function clean(){document.body.classList.toggle('clear')}
  const comparison = $('#comparison');
  function compare() {
    setPlay(false);
    const shot=mode==='landing' ? '착륙　'+time.toFixed(2)+'초' : mode==='solo' ? '단독 귀환' : '공동 귀환';
    $('#caption').textContent=shot+'　/　간접광 '+(indirect?'켬':'끔');
    // Keep a full-width view of the window even in a narrow desktop sidebar.
    // Both previews are actual 720p renders, not crops of the live canvas.
    try {
      renderer.setSize(1280,720,false);
      for(const b of comparison.querySelectorAll('[data-take]')) {
        const still=b.querySelector('canvas');
        still.width=view.width;
        still.height=view.height;
        render(b.dataset.take,mode,time,[yaw,pitch],indirect,16/9);
        still.getContext('2d').drawImage(view,0,0);
      }
    } finally {
      resize();
    }
    comparison.showModal();
  }
  $('#compare').onclick=compare;
  $('#close').onclick=()=>comparison.close();
  const sheet=$('#sheet');
  sheet.onclick=async()=>{
    sheet.disabled=true;
    sheet.textContent='렌더링 중…';
    try {
      await new Promise(resolve=>requestAnimationFrame(resolve));
      renderer.setSize(1280,720,false);
      $('#save').href=makeSheet(view, render, front, seat);
      sheet.hidden=true;
      $('#save').hidden=false;
      $('#save').focus();
    } finally {
      resize();
      sheet.disabled=false;
      sheet.textContent='3장면 비교표 만들기';
    }
  };
  comparison.querySelectorAll('[data-take]').forEach(b=>b.onclick=()=>{
    comparison.close();
    chooseLight(b.dataset.take);
  });
  $('#clean').onclick=$('#show').onclick=clean;
  $('#seat').onclick=changeView;
  $('#bounce').onclick=toggleBounce;
  $('#sound').onclick=toggleSound;
  play.onclick=()=>setPlay(!playing);
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>chooseMode(b.dataset.mode));
  document.querySelectorAll('[data-light]').forEach(b=>b.onclick=()=>chooseLight(b.dataset.light));
  scrub.oninput=()=>{setPlay(false);previewStill=false;time=+scrub.value;draw()};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)setPlay(false)});
  window.addEventListener('resize',resize);
  let drag;
  view.onpointerdown=e=>{
    view.setPointerCapture(e.pointerId);
    drag=[e.clientX,e.clientY,yaw,pitch];
  };
  view.onlostpointercapture=()=>{drag=null};
  view.onpointermove=e=>{
    if(!drag)return;
    const gain=2.25/view.clientHeight;
    yaw=drag[2]+(e.clientX-drag[0])*gain;
    pitch=clamp(drag[3]+(e.clientY-drag[1])*gain,-1.18,1.1);
    draw();
  };
  view.ondblclick=()=>{[yaw,pitch]=front;draw()};
  window.addEventListener('keydown',e=>{
    if(comparison.open || e.altKey || e.ctrlKey || e.metaKey)return;
    if(e.code==='Space' && e.target.matches('button'))return;
    if(e.target===scrub && e.key.startsWith('Arrow'))return;
    const fn = {
      Digit1:()=>chooseMode('landing'),Digit2:()=>chooseMode('together'),Digit3:()=>chooseMode('solo'),
      Digit4:()=>chooseLight('control'),Digit5:()=>chooseLight('survey'),
      KeyA:()=>chooseLight('moon'),KeyB:()=>chooseLight('panel'),Digit0:()=>chooseLight('base'),
      KeyH:clean,KeyG:toggleBounce,KeyV:changeView,KeyM:toggleSound,KeyC:compare,
      Space:()=>setPlay(!playing),Home:()=>{time=0;setPlay(false);draw()},
      ArrowLeft:()=>{yaw+=.07;draw()},ArrowRight:()=>{yaw-=.07;draw()},
      ArrowUp:()=>{pitch=Math.min(pitch+.055,1.1);draw()},
      ArrowDown:()=>{pitch=Math.max(pitch-.055,-1.18);draw()}
    }[e.code];
    if(fn){e.preventDefault();if(!e.repeat||e.key.startsWith('Arrow'))fn()}
  });
  if(['survey','control','moon','panel','base'].includes(query.get('light')))light=query.get('light');
  if(['solo','together'].includes(query.get('scene'))) {
    mode=query.get('scene');
    [yaw,pitch]=seat;
  }
  if(query.has('time')&&Number.isFinite(+query.get('time'))) {
    time=clamp(+query.get('time'),0,duration);
    previewStill=false;
  }
  if(query.has('clean'))clean();
  if(query.get('view')==='seat')[yaw,pitch]=seat;
  if(query.get('view')==='front')[yaw,pitch]=front;
  if(query.get('view')==='hatch')[yaw,pitch]=[Math.PI,-.1];
  press('light',light);
  press('mode',mode);
  transport.hidden=mode!=='landing';
  resize();
  $('#loading').hidden=true;
  if(query.has('compare'))compare();
}
// Paint the loading caption before the first static lunar bake and shader compile.
requestAnimationFrame(()=>requestAnimationFrame(()=>{
  try {start()} catch(error) {
    $('#loading').textContent='선실을 열 수 없습니다. WebGL 2 지원을 확인하세요. '+error.message;
    console.error(error);
  }
}));
