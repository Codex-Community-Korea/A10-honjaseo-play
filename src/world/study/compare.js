import * as T from 'three';
import {optics} from '../optics.js';
import {createRoute} from '../route/world.js';
import {ground} from '../route/layout.mjs';
import {unpackAtlas} from '../route/unpack.mjs';
import {paint,random} from '../parts.js';
import {clamp,duration,flightAt} from '../flight.mjs';
import {createRun} from '../play/sequence.mjs';
import {makeStage} from '../play/stage.js';
import {loadAudio} from '../play/sound.js';
import {studyAt} from './poses.mjs';

const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const copy=['현재 게임의 하강 경로와 진동입니다.','먼 능선이 떠오르고 창 아래로 통신대가 들어옵니다.',
  '기체가 옆으로 밀립니다. 안테나가 창을 가로지르다 멎습니다.',
  '②의 경로에 먼지를 더했습니다. 접지 후 안테나가 다시 드러납니다.'];

function curtain(field){
  const rand=random(7);
  const map=paint(128,64,c=>{
    const grad=c.createRadialGradient(64,32,0,64,32,62);
    grad.addColorStop(0,'#aba9a4d9');grad.addColorStop(1,'#aba9a400');
    c.fillStyle=grad;c.fillRect(0,0,128,64);
    c.globalCompositeOperation='destination-in';
    const edge=c.createLinearGradient(0,0,0,64);
    edge.addColorStop(0,'#0000');edge.addColorStop(.6,'#000');edge.addColorStop(1,'#0000');
    c.fillStyle=edge;c.fillRect(0,0,128,64);
  });
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
  const stream=new T.InstancedMesh(new T.PlaneGeometry(),mat,165);
  stream.frustumCulled=false;field.add(stream);
  const o=new T.Object3D();
  const specs=Array.from({length:stream.count},()=>[rand()*1.08-.73,rand(),.06+rand()*.034,3.3+rand()*13]);
  return (t,amount)=>{
    stream.visible=amount>0;
    if(!stream.visible)return;
    mat.opacity=amount*.21;
    specs.forEach(([dir,u,h,w],i)=>{
      const d=18+((u+t*.68)%1)*57;
      o.position.set(Math.sin(dir)*d,Math.min(4.73,d*h),-Math.cos(dir)*d);
      o.rotation.set(-.24,-dir,dir*.07);
      o.scale.set(w,.58+.045*d,1);
      o.updateMatrix();stream.setMatrixAt(i,o.matrix);
    });
    stream.instanceMatrix.needsUpdate=true;
  };
}
async function preview(){
  const canvas=$('canvas'),renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance'});
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const cpu=ext&&/SwiftShader|llvmpipe|Basic Render/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  const audioPromise=loadAudio().catch(()=>null);
  const atlases=BAKED_ROUTE.length===2&&typeof DecompressionStream!=='undefined'?await Promise.all(BAKED_ROUTE.map(unpackAtlas)):undefined;
  const route=createRoute(renderer,{play:true,atlases});
  const {scene,camera,field,vehicle}=route;
  const stage=makeStage(route,renderer,cpu),post=optics(renderer,scene,camera,cpu?0:2),dust=curtain(field);
  const suit=scene.getObjectByName('crew-seated');
  const sound=await audioPromise,run=createRun(id=>sound?.cue(id)),g=run.g;
  const slider=$('input'),play=$('#run');
  let shot=2,now=9.3,playing=false,last=0,rate=1,id=0,muted=!sound;
  let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pivot=new T.Vector3(0,1.145,0);
  function draw(){
    // Rebuild both transforms for each frame so switching at contact and
    // dragging backwards cannot leave a previous trajectory in the scene.
    field.position.set(0,ground,0);field.rotation.set(0,0,0);
    vehicle.position.set(0,0,0);vehicle.rotation.set(0,0,0);
    g.t=now;
    stage(g,0,reduced,0);
    const m=studyAt(now,shot);
    dust(now,m.dust);
    if(shot&&now<12){
      field.rotation.set(m.pitch,m.yaw,field.rotation.z+m.roll,'YXZ');
      field.position.set(m.x,ground-flightAt(now).altitude,m.z).sub(pivot)
        .applyQuaternion(field.quaternion).add(pivot);
      vehicle.quaternion.copy(field.quaternion).invert();
      vehicle.position.set(0,ground,0).sub(field.position).applyQuaternion(vehicle.quaternion);
    }
    if(shot&&!reduced){
      camera.position.y+=m.heave;camera.position.x+=m.shoulder;
      camera.rotation.x+=m.tilt*.46;camera.rotation.z+=m.tilt*.53;
      suit.position.x-=m.shoulder*1.75;suit.position.y-=m.heave*.75;
    }
    post.render();
    slider.value=now;
    $('output').textContent=now.toFixed(2).padStart(5,'0')+' / 18.44';
    $('strong').textContent=copy[shot];
    $('#shake').textContent=reduced?'흔들림 꺼짐':'흔들림 켜짐';
    $('#audio').textContent=muted?'소리 꺼짐':'소리 켜짐';
    for(const btn of all('[data-shot]'))btn.setAttribute('aria-pressed',Number(btn.dataset.shot)===shot);
  }
  function resize(){
    const k=Math.min(devicePixelRatio,Math.sqrt((cpu?730000:2100000)/(innerWidth*innerHeight)));
    renderer.setSize(Math.round(innerWidth*k),Math.round(innerHeight*k),false);
    draw();
  }
  function stop(){
    playing=false;cancelAnimationFrame(id);play.textContent='재생';sound?.pause();
  }
  function frame(t){
    if(!playing)return;
    const delta=clamp((t-last)/1000,0,.18)*rate;
    last=t;
    run.tick(Math.min(duration-now,delta));
    now=g.t;
    draw();sound?.mix(g);
    if(now>=duration)stop();else id=requestAnimationFrame(frame);
  }
  function begin(t){
    if(playing)stop();
    if(t!==now)sound?.reset();
    now=g.t=t;playing=true;play.textContent='일시 정지';sound?.resume();
    last=performance.now();id=requestAnimationFrame(frame);
  }
  function toggle(){if(playing)stop();else begin(now>=duration?0:now);}
  function choose(i){shot=i;draw();}
  slider.oninput=()=>{stop();sound?.reset();now=Number(slider.value);draw();};
  for(const btn of all('[data-shot]'))btn.onclick=()=>choose(Number(btn.dataset.shot));
  for(const btn of all('[data-start]'))btn.onclick=()=>begin(Number(btn.dataset.start));
  $('#rate').onclick=()=>{rate=rate===1?.5:1;$('#rate').textContent=rate+'×';};
  $('#audio').disabled=!sound;
  $('#audio').onclick=()=>{muted=sound.mute();draw();};
  $('#shake').onclick=()=>{reduced=!reduced;draw();};
  play.onclick=toggle;
  addEventListener('keydown',e=>{
    if(e.repeat)return;
    if(e.code==='Space'){e.preventDefault();toggle();}
    if(/^Digit[0-3]$/.test(e.code))choose(+e.code.slice(-1));
    if(e.code==='KeyH')document.body.classList.toggle('hide');
    if(e.code==='Escape'){stop();document.body.classList.remove('hide');}
  });
  addEventListener('resize',resize);
  addEventListener('blur',stop);
  resize();$('#ready').hidden=true;play.disabled=false;
}
preview().catch(e=>{console.error(e);$('#ready').textContent='그래픽을 불러오지 못했습니다. WebGL 2를 확인하세요.';});
