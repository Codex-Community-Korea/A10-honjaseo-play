import * as T from 'three';
import {add,group,flat,mesh,paint} from '../parts.js';
import {loadAtlas,storeAtlas} from './radiance.js';
import {places,roofRise} from './layout.mjs';

// Footprint of the secondary illumination. Rays sample each actual hood and
// guide light in metres at bake time. The map includes exposure-independent
// attenuation only; switching a circuit never adjusts the camera exposure.
function imprint(parent,x,z,w,d,map,color,strength,mode=T.NormalBlending){
  const m=flat(color,{map,transparent:true,opacity:strength,blending:mode,depthWrite:false});
  const stamp=mesh(parent,new T.PlaneGeometry(w,d),m,x,.009,z);
  stamp.rotation.x=-Math.PI/2;
  stamp.renderOrder=mode===T.NormalBlending?1:2;
  return stamp;
}
function falloff(){
  return paint(192,192,c=>{
    const g=c.createRadialGradient(96,96,0,96,96,96);
    for(const [at,a] of [[0,1],[.24,.76],[.5,.33],[.81,.043],[1,0]])g.addColorStop(at,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,192,192);
  });
}
export function lighting(renderer,scene,deck,field,sun,refined,dark){
  const smudge=falloff(),contact=(x,z,w,d,a)=>imprint(field,x,z,w,d,smudge,0x020305,a);
  const pool=group(field);
  const lamps=group(field);
  const warm=0xffc691;
  for(const [x,z] of [places.power,places.comm]){
    contact(x,z,3.57,2.09,.88);
    for(const s of [-1,1])for(const k of [-1,1])contact(x+s*.783,z+k*.421,.34,.27,.93);
    // The linear emitter sits behind the projecting lamp shield.
    const front=add(field,new T.RectAreaLight(0xffe2c1,12.8,1.066,.044),x,1.419,z+.446);
    front.lookAt(field.localToWorld(new T.Vector3(x,.662,z+.196)));
    imprint(field,x,z+.632,2.13,.613,smudge,0xffd8bb,.021,T.AdditiveBlending);
  }
  for(let i=0;i<7;i++)for(const x of [8.06,12.675]){
    const z=-36-i*1.948;
    contact(x,z,.622,.42,.93);
    imprint(pool,x,z,1.47,1.39,smudge,0xffb365,.094,T.AdditiveBlending);
  }
  contact(10,-49.53,19.6,5.65,.85);
  for(const dx of [-5.1,-3.58,-2.17,2.17,3.58,5.1]){
    imprint(lamps,10+dx,-48.26,3.14,3.04,smudge,0xffcd93,.043,T.AdditiveBlending);
  }
  const feet=contact(0,0,.95,.526,.97);
  if(refined){
    // Secondary return from a patch of sunlit regolith below each station.
    for(const [x,z] of [places.comm,places.power]){
      const scatter=add(field,new T.RectAreaLight(0xe0e2e6,dark?.51:.94,3.4,2.2),x,.044,z+1.657);
      scatter.lookAt(field.localToWorld(new T.Vector3(x+.54,1.576,z+.343)));
    }
    const tube=add(deck,new T.RectAreaLight(0xe1e8ec,4.3,.327,.062),1.19,1.783,6.06);
    tube.lookAt(deck.localToWorld(new T.Vector3(.67,.137,7.44)));
  }
  // Mute the uniform fill. Alternate working pools and negative space.
  scene.traverse(o=>{
    if(o===sun)return;
    if(o.isHemisphereLight){
      o.intensity=.071;o.color.set(0xb5c5d6);o.groundColor.set(0xb5ad9e);
    }else if(o.name==='bay-light'){
      const z=o.position.z;
      o.intensity=(z<3?.62:z<5?.24:z<7?.33:.77)*(refined?1.23:1);
      o.distance=2.64;o.color.set(z<3?0xc3d4de:0xacc2d1);
    }else if(o.isRectAreaLight&&o.width===1.32){
      o.intensity=8.8;o.color.set(0xffe4c9);
    }
  });
  sun.position.set(52,10.2,-32);
  sun.target.position.set(0,-4,-22);
  sun.intensity=3.86;
  if(dark){
    sun.position.set(44,4.63,-57);
    sun.intensity=3.04;
    sun.color.set(0xf1f3f5);
    // The old cockpit fill and its window bounce have no source outside.
    scene.traverse(o=>{
      if(o.isDirectionalLight&&o!==sun)o.intensity=.009;
      if(o.isHemisphereLight)o.intensity=.042;
    });
    for(const s of [-1,1])for(const z of [2.42,11.41])contact(-4.95+s*4.49,z,4.1,3.85,.87);
    contact(-4.948,6.915,17,16,.94);
    contact(1.56,6.98,7.7,6.26,.82);
    contact(5.62,6.98,7.8,2.19,.63);
    contact(9.1,6.98,1.14,2.98,.63);
  }
  // Shadowing from under the task light gives the socket and haptic pads a
  // distinct contact edge. The small map updates only when equipment changes.
  const task=add(deck,new T.SpotLight(0xffe7d3,1.66,2.34,.988,.77,2),.917,1.802,3.384);
  task.target=add(deck,new T.Object3D(),1.201,1.152,3.324);
  task.castShadow=true;task.shadow.mapSize.set(768,768);
  task.shadow.camera.near=.028;task.shadow.camera.far=2.5;
  task.shadow.normalBias=.0012;task.shadow.bias=-.00015;
  const ceiling=add(deck,new T.RectAreaLight(0xc9d9e5,7.6,.77,.1),0,2.065+roofRise,3.068);
  ceiling.lookAt(deck.localToWorld(new T.Vector3(-.682,1.045,4.19)));
  const vestibule=add(deck,new T.RectAreaLight(0xd3dce4,6.4,.797,.104),0,2.081+roofRise,6.848);
  vestibule.lookAt(deck.localToWorld(new T.Vector3(1.36,.967,6.88)));
  // Hab lighting has a real origin inside the entrance canopy. Light the
  // original surfaces and the suit without leaving a ghost after losing radio.
  const door=add(field,new T.SpotLight(warm,0,6.3,1.123,.72,2),10,3.163,-48.08);
  door.target=add(field,new T.Object3D(),9.33,.34,-47.99);
  const sides=[];
  const returnLight=dark?add(field,new T.RectAreaLight(0xffd5aa,0,.94,.513),8.177,.67,-45.568):null;
  returnLight?.lookAt(field.localToWorld(new T.Vector3(8.6,1.36,-47.2)));
  for(const x of [6.496,13.504]){
    const fill=add(field,new T.RectAreaLight(0xffcca4,0,3.79,.206),x,3.286,-48.876);
    fill.lookAt(field.localToWorld(new T.Vector3(x,1.314,-49.12)));sides.push(fill);
  }
  return v=>{
    pool.visible=v.guides;lamps.visible=v.habitat;
    feet.visible=v.radioBuddy||v.buddy;
    const [x,z]=v.radioBuddy?places.radioBuddy:places.buddy;
    feet.position.set(x,.009,z);
    door.intensity=v.habitat?(dark?9.45:14):0;
    if(returnLight)returnLight.intensity=v.guides?1.42:0;
    for(const light of sides)light.intensity=v.habitat?(dark?1.76:6.6):0;
    renderer.shadowMap.needsUpdate=true;
  };
}

// Sample only the empty shell and unpowered site. Movable parts keep the
// original probe until a new environment is available. The matte floor, visor
// and painted metal filter the same radiance differently according to gloss.
export function reflections(scene,renderer,deck,field,m,dark,atlases){
  const baking=dark&&new URLSearchParams(window.location.search).has('bake');
  let env;
  const maps=[];
  const capture=(parent,x,y,z)=>{
    const cached=dark&&!baking&&loadAtlas(atlases?.[maps.length]);
    if(cached){maps.push(cached);return cached;}
    env??=new T.PMREMGenerator(renderer);
    const rt=new T.WebGLCubeRenderTarget(128,{
      type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
    });
    const eye=new T.CubeCamera(.035,330,rt);
    parent.localToWorld(eye.position.set(x,y,z));
    renderer.shadowMap.needsUpdate=true;
    eye.update(renderer,scene);
    const target=env.fromCubemap(rt.texture);
    rt.dispose();maps.push(target);
    if(baking)storeAtlas(renderer,target);
    return target.texture;
  };
  const hull=capture(deck,-.035,1.388,3.895);
  const lunar=capture(field,-10.112,1.526,-36.71);
  env?.dispose();
  const towardMoon=new Map();
  field.traverse(o=>{
    if(!o.isMesh||!o.material.isMeshStandardMaterial||o.isInstancedMesh||o===field.children[0])return;
    const mat=o.material;
    if(!towardMoon.has(mat)){
      const copy=mat.clone();
      copy.onBeforeCompile=mat.onBeforeCompile;
      copy.customProgramCacheKey=mat.customProgramCacheKey;
      copy.envMap=lunar;
      copy.envMapIntensity=copy.metalness>.89?4.4:dark?.89:1.24;
      if(dark&&[m.pale,m.titanium,m.slate].includes(mat))copy.color.multiplyScalar(mat===m.pale?.542:.71);
      towardMoon.set(mat,copy);
    }
    o.material=towardMoon.get(mat);
  });
  if(dark){
    field.traverse(o=>{
      if(!o.isMesh||(!Array.isArray(o.material)&&!o.isInstancedMesh&&o!==field.children[0]))return;
      for(const mat of [].concat(o.material)){
        if(mat.isMeshStandardMaterial){
          mat.envMap=lunar;mat.envMapIntensity=.47;
          if(mat.name==='skin')mat.color.multiplyScalar(.56);
        }
      }
    });
  }
  for(const mat of Object.values(m)){
    if(!mat.isMeshStandardMaterial)continue;
    mat.envMap=hull;
    mat.envMapIntensity=mat===m.window?1.35:1.06;
    mat.needsUpdate=true;
  }
  renderer.shadowMap.needsUpdate=true;
  return ()=>maps.forEach(t=>t.dispose());
}
