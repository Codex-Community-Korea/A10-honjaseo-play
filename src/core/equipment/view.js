import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { buildAssembly } from './assembly.js';
import { optics } from '../../world/optics.js';

const $=s=>document.querySelector(s);
const canvas=$('#room'), door=$('#door'), slider=$('#motion'), refs=$('#refs');
function start(){
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  RectAreaLightUniformsLib.init();
  const scene=new T.Scene();
  scene.background=new T.Color(0x080a0d);
  const studio=new RoomEnvironment();
  const pmrem=new T.PMREMGenerator(renderer);
  scene.environment=pmrem.fromScene(studio,.03).texture;
  scene.environmentIntensity=.155;
  pmrem.dispose();
  studio.dispose();
  const set=buildAssembly();
  scene.add(set.root);
  const camera=new T.PerspectiveCamera(45,1,.036,11);
  const lens=optics(renderer,scene,camera);
  function fill(rgb,gain,w,h,position,target){
    const light=new T.RectAreaLight(rgb,gain,w,h);
    light.position.set(...position);light.lookAt(...target);scene.add(light);
  }
  fill(0xffdfbc,6.5,1.33,.16,[.71,.912,.446],[.36,-.25,0]);
  fill(0xb9d3e6,7.1,1.08,.18,[-.76,.912,.404],[-.91,-.17,0]);
  fill(0xbcd2ee,1.24,1.98,.74,[.03,-.69,1.19],[.04,.11,0]);
  fill(0xc7dcff,6,.63,.24,[0,.83,-.85],[0,.013,-1.38]);
  const direct=new T.SpotLight(0xfff0db,4.1,5,1.016,.85,2);
  direct.position.set(.68,1.01,1.24);
  direct.target.position.set(.16,-.04,0);
  direct.castShadow=true;
  direct.shadow.mapSize.set(2048,2048);
  direct.shadow.camera.near=.06;
  direct.shadow.normalBias=.0016;
  direct.shadow.bias=-.00016;
  scene.add(direct,direct.target);
  const shots={
    bay:[0,.016,.08,2.48,.053,.048,3.05,2.14],
    latch:[.135,.007,.17,1.55,-.24,.12,1.18,.93],
    kit:[-1.09,0,.108,1.68,.22,.055,.80,1.69],
    rack:[1.09,0,.109,1.68,-.23,.05,.82,1.69]
  };
  const query=new URLSearchParams(location.search);
  let shot=Object.hasOwn(shots,query.get('shot')) ? query.get('shot') : 'bay';
  let covered=query.get('variant')!=='open';
  let fraction=0, destination=0, frame=0, yaw=0, elevation=0, zoom=1, drag=null;
  let dirty=true;
  function draw() {
    const [x,y,z,r,az,el,w,h]=shots[shot],half=Math.atan(Math.max(w/camera.aspect,h)/(2*r));
    camera.fov=T.MathUtils.clamp(2*half*180/Math.PI*zoom,13,94);
    camera.updateProjectionMatrix();
    const a=az+yaw,b=el+elevation;
    camera.position.set(x+r*Math.cos(b)*Math.sin(a),y+r*Math.sin(b),z+r*Math.cos(b)*Math.cos(a));
    camera.lookAt(x,y,z);
    const pose=set.setPose(fraction,covered);
    slider.value=Math.round(fraction*100);
    $('#state').textContent=pose.latched?'잠김':pose.seated?(pose.travel===1?'잠금 해제':'핀 이동'):pose.swing===1?'열림':'문 이동';
    door.textContent=destination===1?'해치 닫기':'해치 열기';
    renderer.shadowMap.needsUpdate=dirty;
    lens.render();dirty=false;
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const pixel=Math.min(devicePixelRatio,Math.sqrt(2200000/(w*h)));
    renderer.setSize(Math.round(w*pixel),Math.round(h*pixel),false);
    camera.aspect=w/h;
    draw();
  }
  function buttons(){
    document.querySelectorAll('[data-design]').forEach(o=>o.setAttribute('aria-pressed',covered===(o.dataset.design==='guarded')));
    document.querySelectorAll('[data-shot]').forEach(o=>o.setAttribute('aria-pressed',shot===o.dataset.shot));
  }
  function design(value){covered=value;dirty=true;buttons();draw();}
  function preset(name){shot=name;yaw=elevation=0;zoom=1;buttons();draw();}
  function turn(){
    cancelAnimationFrame(frame);
    destination=destination===1?0:1;
    const first=fraction, began=performance.now();
    const length=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.max(1,Math.abs(first-destination)*3100);
    function step(now){
      const t=T.MathUtils.clamp((now-began)/length,0,1);
      fraction=t===1?destination:T.MathUtils.lerp(first,destination,t);dirty=true;draw();
      if(t<1)frame=requestAnimationFrame(step);
    }
    frame=requestAnimationFrame(step);
  }
  door.onclick=turn;
  slider.oninput=()=>{
    cancelAnimationFrame(frame);
    fraction=+slider.value/100;destination=fraction>.5?1:0;dirty=true;draw();
  };
  document.querySelectorAll('[data-design]').forEach(b=>b.onclick=()=>design(b.dataset.design==='guarded'));
  document.querySelectorAll('[data-shot]').forEach(b=>b.onclick=()=>preset(b.dataset.shot));
  $('#source').onclick=()=>refs.showModal();
  $('#close').onclick=()=>refs.close();
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,elevation];};
  canvas.onlostpointercapture=()=>{drag=null;};
  canvas.onpointermove=e=>{
    if(!drag)return;
    yaw=T.MathUtils.clamp(drag[2]+(drag[0]-e.clientX)*.003,-.58,.58);
    elevation=T.MathUtils.clamp(drag[3]+(e.clientY-drag[1])*.003,-.29,.29);
    draw();
  };
  canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.00078),.35,1.32);draw();};
  canvas.ondblclick=()=>preset(shot);
  window.addEventListener('keydown',e=>{
    if(refs.open||e.repeat||e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.code==='KeyH')document.body.classList.toggle('clean');
    if(e.code==='KeyA'||e.code==='KeyB')design(e.code==='KeyA');
    if(e.code==='KeyE')turn();
    if(/^[1-4]$/.test(e.key))preset(Object.keys(shots)[Number(e.key)-1]);
  });
  window.addEventListener('resize',resize);
  buttons();resize();
  $('#waiting').hidden=true;
}
requestAnimationFrame(()=>requestAnimationFrame(()=>{
  try{start();}catch(e){$('#waiting').textContent='장비실을 열지 못했습니다. '+e.message;console.error(e);}
}));
