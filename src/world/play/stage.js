import * as T from 'three';
import {box,paint,random} from '../parts.js';
import {studyAt} from '../study/poses.mjs';
import {duration,ease,clamp,flightAt} from '../flight.mjs';
import {ground} from '../route/layout.mjs';
import {motion,walker} from './sequence.mjs';
import {companion,walkPose,guidePoints,guideCapacity} from './walk.mjs';
import {receiving} from './radio.mjs';

// Keep the shader light count constant as the forward cabin disappears
// behind the inner hatch. Fade out lamps at the edge of the local set.
function nearbyLights(scene,limit){
  const list=[];
  scene.traverse(o=>{
    if(o.isRectAreaLight){
      o.visible=false;
      list.push({source:o,pos:new T.Vector3(),score:0});
    }
    if(o.isSpotLight&&o.intensity===0)o.visible=false;
  });
  const pool=Array.from({length:limit},()=>{
    const slot=new T.RectAreaLight();scene.add(slot);return slot;
  });
  return camera=>{
    for(const item of list){
      const light=item.source;
      light.getWorldPosition(item.pos);
      const d2=camera.position.distanceToSquared(item.pos);
      item.score=light.intensity*Math.sqrt(light.width*light.height)/(.19+d2);
    }
    list.sort((a,b)=>b.score-a.score);
    for(const [i,light] of pool.entries()){
      const {pos,source}=list[i];
      light.position.copy(pos);source.getWorldQuaternion(light.quaternion);
      light.width=source.width;light.height=source.height;
      light.color.copy(source.color);
      light.intensity=source.intensity*ease((list[i].score-list[limit].score)/(.012+list[limit].score*.28));
    }
  };
}
function horizon(scene,field){
  // Reuse just the far mountain band of the flight mesh, beyond the EVA
  // terrain. Do not bring the review outpost or its painted shadows over.
  const ridge=scene.getObjectByName('landing-view').children[0];
  const {geometry}=ridge,{position}=geometry.attributes;
  const {widthSegments:w,heightSegments:h}=geometry.parameters;
  let row=0;
  while(row<h&&position.getZ(row*(w+1))<-179)row++;
  geometry.setDrawRange(0,6*w*row);
  ridge.position.y=-1.42;
  field.add(ridge);
}
function warningLamp(scene){
  const strip=new T.MeshBasicMaterial({color:0x241414});
  for(const x of [-.83,.143])box(scene,strip,x,.287,-1.399,.066,.011,.007,.002);
  const lamp=new T.PointLight(0xff1107,0,3.1,1.64);
  lamp.position.set(-.16,.41,-.41);scene.add(lamp);
  return v=>{
    lamp.position.x=-.54+.69*v;
    lamp.intensity=2.75*v;
    strip.color.setRGB(.02+v*4,.009+v*.048,.006+v*.01);
  };
}

// Thin streaks of ejecta running out from the engine, with the distant
// ridges still visible. The sheet belongs to the moving surface.
function ejecta(field){
  const rnd=random(712);
  const tex=paint(128,128,c=>{
    const gradient=c.createRadialGradient(64,64,0,64,64,64);
    gradient.addColorStop(0,'#e9e4dede');gradient.addColorStop(.5,'#dededc53');gradient.addColorStop(1,'#cacaca00');
    c.fillStyle=gradient;c.fillRect(0,0,128,128);
  });
  const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide});
  const streaks=new T.InstancedMesh(new T.PlaneGeometry(),mat,470);
  streaks.frustumCulled=false;field.add(streaks);
  const points=Array.from({length:streaks.count},()=>[rnd()-.67,rnd(),.36+rnd()*2,7+rnd()*26,rnd()*1.6]);
  const obj=new T.Object3D();
  return (t,alpha,veil=0)=>{
    streaks.visible=alpha>0;
    if(!streaks.visible)return;
    mat.opacity=.43*alpha+.22*veil;
    points.forEach(([a,start,w,len,h],i)=>{
      const d=38+((start+(t-8)*.64)%1)*138;
    obj.position.set(Math.sin(a)*d,.34+h*(1.46+2.72*veil),-Math.cos(a)*d);
    obj.scale.set(w*(1.79+veil),len,1);obj.rotation.set(-1.512+.24*veil,-a,0,'YXZ');obj.updateMatrix();
      streaks.setMatrixAt(i,obj.matrix);
    });
    streaks.instanceMatrix.needsUpdate=true;
  };
}

function pressureDisplay(scene){
  const map=scene.getObjectByName('pressure-glass').material.map;
  const c=map.image.getContext('2d');
  let last='';
  return g=>{
    const percent=Math.round(100*g.pressure),inbound=['home','closing','pressure','enter','seat'].includes(g.phase);
    const bits=[g.helmet,!g.doors.inner&&!g.doors.outer,percent===0,g.doors.outer];
    const key=percent+' '+bits.join()+' '+inbound;
    if(last===key)return;
    last=key;
    c.fillStyle='#101315';c.fillRect(0,0,map.image.width,map.image.height);
    c.font='150px Pretendard';c.fillStyle='#d9d7cd';c.fillText('EVA',82,228);c.fillText(percent+'%',518,228);
    c.fillStyle='#555d61';c.fillRect(82,321,854,21);
    c.fillStyle='#dda673';c.fillRect(82,321,854*g.pressure,21);
    for(const [i,name] of ['SUIT','SEAL',inbound?'FILL':'VENT','EXIT'].entries()){
      const lit=i===2&&inbound?percent===100:bits[i];
      c.fillStyle=lit?'#deded5':'#85888c';c.fillText(name,88,656+i*303);
      c.fillStyle=lit?'#f7ca94':'#343b3e';c.fillRect(754,571+i*303,167,49);
    }
    map.needsUpdate=true;
  };
}
function radioDisplay(field){
  const map=field.getObjectByName('radio-glass').material.map;
  const c=map.image.getContext('2d'),w=map.image.width,h=map.image.height;
  const original=c.getImageData(0,0,w,h);
  let last='';
  return g=>{
    if(!g.installed){if(last){c.putImageData(original,0,0);map.needsUpdate=true;last='';}return;}
    const jam=g.phase==='sample'&&receiving(g);
    const tx=g.phase==='repeat';
    const code=tx?'TX':jam?'RX':g.trials.length===2?'OK':g.trials.length?'02':'01';
    const key=code+(tx?Math.floor(g.age*10):jam);
    if(last===key)return;
    last=key;
    c.putImageData(original,0,0);
    c.fillStyle='#0b1014';c.fillRect(123,3,886,h-6);
    for(const [i,y] of [98,226].entries()){
      c.fillStyle='#526265';c.fillRect(132,y,728,2);
      c.fillStyle=i&&jam?'#ebb181':i?'#9db6b4':'#dfceaf';
      for(let j=0;j<178;j++){
        const amp=i&&jam&&j>68&&j<128?58:!i&&tx||i&&g.trials.length?34:6;
        const a=amp*Math.abs(Math.sin(j*3.9)*Math.cos(j*.32));
        c.fillRect(141+4*j,y-a,2,2*a+1);
      }
    }
    c.font='bold 52px Pretendard';c.fillText(code,903,172);
    c.fillRect(137,h-25,730*(tx?clamp(g.age/2.15):0),6);
    map.needsUpdate=true;
  };
}
function gait(suit,pose,t){
  const {x,y,z,yaw,dist,stride}=pose,{joints,head,torso}=suit.userData.rig;
  const a=dist*4.57,k=stride;
  suit.position.set(x,y-ground+.025*k*Math.sin(a)**2,z);
  suit.rotation.y+=Math.atan2(Math.sin(yaw-suit.rotation.y),Math.cos(yaw-suit.rotation.y));
  torso.rotation.set(.06+.047*k,-.11+.092*k*Math.cos(a),-.013+.036*k*Math.sin(a));
  head.rotation.set(.105+.039*Math.sin(t*1.84),.093+.12*Math.sin(t*.84),.02);
  for(const {s,leg,shoe,upper,wrist} of joints){
    const swing=k*s*Math.cos(a);
    leg.position.z=-s*.088*(1-k);
    leg.rotation.x=-swing*.34;
    leg.position.y=.94-.042*swing*swing-.034*k*Math.max(0,s*Math.sin(a));
    shoe.position.set(s*.169,.055*k*Math.max(0,s*Math.sin(a)),leg.position.z-.853*Math.sin(leg.rotation.x));
    shoe.rotation.x=leg.rotation.x*.32;
    upper.rotation.x=-.08+.259*swing;wrist.rotation.x=-.42-.48*(1-k)*(s===1);
  }
}
function routeGuide({deck,openings}){
  const map=paint(128,128,c=>{
    c.strokeStyle='#fff';c.shadowColor='#fff';c.shadowBlur=12;
    c.lineWidth=13;c.lineJoin='round';
    for(const y of [24,63]){
      c.beginPath();c.moveTo(17,y+35);c.lineTo(64,y);c.lineTo(111,y+35);c.stroke();
    }
  });
  // Keep the depth test for doors and equipment. A small fixed offset
  // handles rounding at grazing angles without drawing through a wall.
  map.minFilter=T.LinearMipmapLinearFilter;
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthTest:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-2,toneMapped:false,
    blending:T.AdditiveBlending,side:T.FrontSide,color:new T.Color(1.69,1.07,.017)});
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,guideCapacity);
  mesh.frustumCulled=false;mesh.renderOrder=3;deck.add(mesh);
  const pose=new T.Object3D();
  let current;
  return (g,show)=>{
    mesh.visible=show&&walker.includes(g.phase);
    if(!mesh.visible)return;
    const points=guidePoints(g,openings);
    if(current===points)return;
    current=points;
    mesh.count=points.length;
    for(const [i,v] of points.entries()){
      const size=v.wide?.72:.365;
      pose.position.set(v.x,v.y,v.z);
      // Tilt in the staircase's world direction, even on a diagonal approach.
      pose.rotation.set(-Math.PI/2,0,-v.slope,'ZXY');
      pose.rotateZ(v.yaw);
      pose.scale.set(size,size*.91,1);pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
}
export function makeStage(route,renderer,cpu=false){
  const guide=routeGuide(route);
  const {scene,camera,cockpit,field,vehicle}=route;
  horizon(scene,field);
  const lights=nearbyLights(scene,cpu?3:7),gauge=pressureDisplay(scene);
  const alarm=warningLamp(scene),dust=ejecta(field),screen=radioDisplay(field);
  const body=scene.getObjectByName('crew-seated'),head=scene.getObjectByName('crew-head');
  const suit=field.getObjectByName('field-suit'),steps=field.getObjectByName('footprints');
  // A static solar map retains the lander's penumbra. A moving contact patch
  // under the suit avoids a frozen silhouette on the return path.
  suit.traverse(o=>o.castShadow=false);
  const shadow=new T.Mesh(new T.PlaneGeometry(1.04,.66),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,color:0x000000,map:paint(128,128,c=>{
      const a=c.createRadialGradient(64,64,4,64,64,64);
      a.addColorStop(0,'#000b');a.addColorStop(1,'#0000');c.fillStyle=a;c.fillRect(0,0,128,128);
    })}));
  field.add(shadow);shadow.rotation.x=-Math.PI/2;
  let grounded=false,previous='';
  return (g,dt,reduced,bobAmount=1,showGuide=true)=>{
    const {p,t,phase}=g,occupied=g.trip===1||phase==='brief';
    const state=[occupied,g.helmet,g.packed,g.installed,g.saved,g.seatedAgain,g.power,g.lost].join();
    if(previous!==state){
      route.applyMission({act:g.trip===2?4:g.installed?3:1,phase,power:g.power,contactLost:g.lost,
        cockpit:{companionVisible:occupied,workLightOn:!g.lost},
        helmetOn:g.helmet,packed:g.packed,showLog:g.seatedAgain&&!g.lost,saved:g.saved});
      previous=state;
    }
    const m=motion(t,reduced,g.take?.shake,g.take?.large),flight=flightAt(t);
    const path=g.take?.descent&&t<15.2?studyAt(t,g.take.descent):null;
    if(t<=duration)cockpit.update({time:t,warning:m.warning,companionVisible:occupied,reducedMotion:true});
    if(t<=duration){
      body.position.set(0,0,0);
      body.rotation.y=0;
      // The restrained passenger's helmet lags the pilot's vertical jolt.
      head.position.y+=m.helmet;
      head.rotation.x-=m.helmet*2;
      head.rotation.x-=.282*ease((t-2)/.8)*(1-ease((t-3.42)/.6));
    }else if(occupied){
      body.position.set(0,0,0);body.rotation.y=0;
      head.rotation.set(-.073+.038*Math.sin(t*2.8),.572+.16*Math.sin(t*1.34),.023);
    }
    const pose=companion(g);
    suit.visible=shadow.visible=!!pose;
    if(pose){
      gait(suit,pose,t);
      shadow.position.set(pose.x,pose.y-ground+.012,pose.z);
      shadow.rotation.z=-pose.yaw;
    }
    steps.visible=g.trip===1&&g.t>duration;
    alarm(m.red);dust(t,Math.max(m.dust,path?.dust??0),path?.dust);screen(g);gauge(g);
    if(!grounded||!flight.grounded){
      const f=flight.grounded?null:path;
      field.position.set(f?.x??m.drift,ground-flight.altitude,f?.z??0);
      field.rotation.set(f?.pitch??0,f?.yaw??0,m.bank+(f?.roll??0),'YXZ');
      vehicle.quaternion.copy(field.quaternion).invert();
      vehicle.position.set(0,ground,0).sub(field.position).applyQuaternion(vehicle.quaternion);
      grounded=flight.grounded;
      if(grounded)renderer.shadowMap.needsUpdate=true;
    }
    route.doors(g.doors,dt);
    guide(g,showGuide);
    route.aim(p,innerWidth/innerHeight);
    const bob=walkPose(g,bobAmount);
    if(phase==='stand'||phase==='sit'){
      camera.position.y=.465*g.lift;
      camera.fov=62+(camera.fov-62)*g.lift;camera.updateProjectionMatrix();
    }
    camera.position.x+=m.x+bob.side*Math.cos(p.yaw);
    camera.position.z-=bob.side*Math.sin(p.yaw);
    camera.position.y+=m.y+bob.y;
    camera.rotation.x+=m.pitch+bob.pitch;camera.rotation.z+=m.roll+bob.roll;
    // Apply after navigation and never feed the visual offset back into input.
    camera.rotation.y+=m.yaw+bob.yaw;
    // Catch the right-hand seat while lowering into the harness on either
    // trip. The front-facing comparison starts at the identical final pose.
    if(!reduced&&!g.take?.return&&phase==='sit'){
      const glance=ease(g.age/.5)*(1-ease((g.age-.68)/.68));
      camera.rotation.y-=.6*glance;
      camera.rotation.x-=.09*glance;
    }
    if(!reduced&&g.take?.return&&(phase==='talk'||phase==='breathing')){
      const [start,hold,angle]=[null,[.55,1.72,.43],[.7,4.34,.66],[1.66,3.16,.53],[3.82,5.05,.56]][g.take.return];
      const glance=ease((g.age-start)/.8)*(1-ease((g.age-hold)/1.06));
      camera.rotation.y-=angle*glance;
      if(g.take.return===3)camera.rotation.x-=.25*ease(g.age/.77)*(1-ease((g.age-1.45)/.8));
    }
    if(phase==='cut')g.partnerInView=route.partnerInView();
    if(!reduced&&g.lost&&g.calls&&phase==='waiting'){
      // A wider second check of the empty doorway, released before control
      // returns. This never changes the navigation bearing.
      const glance=ease(g.age/.38)-2*ease((g.age-.62)/.59)+ease((g.age-1.58)/.64);
      camera.rotation.y+=glance*(g.calls===1?.14:-.31);
      camera.rotation.x-=Math.abs(glance)*.046;
    }
    if(!reduced&&g.escapeAt!=null&&phase!=='breathing'&&phase!=='done'){
      const chest=Math.sin(9.56*(t-g.linkFailure)+.41*Math.sin(t*3.2));
      const effort=(1-.48*g.stride)*bobAmount*(phase==='sit'?g.lift:1);
      camera.position.y+=.014*chest*effort;
      camera.rotation.x+=.011*chest*effort;
    }
    if(phase==='breathing'&&!reduced){
      const k=1-ease(g.age/6.8),breath=Math.sin(g.age*(6.4-.34*g.age));
      camera.position.y+=.019*k*breath;
      camera.rotation.x+=.012*k*breath;
    }
    lights(camera);
  };
}
