import * as T from 'three';
import {createCabinE} from '../cabinE.js';
import {group} from '../parts.js';
import {duration} from '../flight.mjs';
import {metals} from './surfaces.js';
import {machineDetail} from './hardware.js';
import {shipFinish} from './shipFinish.js';
import {landingRig} from './landingRig.js';
import {agedAlloy} from './finish.js';
import {lighting,reflections} from './illumination.js';
import {serviceBay,journal} from './bay.js';
import {lunarSite,accessDeck} from './surface.js';
import {antenna,powerStation} from './stations.js';
import {eye,heightAt,visualState} from './layout.mjs';

export function createRoute(renderer,{pass='final',atlases,play=false,fittings=null}={}){
  // The flight update owns its seated camera. Switching crew or power in
  // mid-drag must not teleport a walking observer back to the origin.
  const cockpit=createCabinE(),{scene}=cockpit;
  const camera=cockpit.camera.clone();
  const deck=group(scene,0,-1.145,0),m=metals();
  scene.getObjectByName('aft-bulkhead').visible=false;
  scene.getObjectByName('landing-view').visible=false;
  const cabin=scene.getObjectByName('forward-cabin');
  const dark=pass==='final',refined=dark||pass==='fine';
  const bay=serviceBay(deck,m,dark,fittings),field=lunarSite(deck,m,dark),log=journal(bay.inboard,m);
  const ramp=accessDeck(deck,m,dark),vehicle=play?group(field):field;
  const ship=dark?landingRig(vehicle,m):null;
  const module=antenna(field,m),power=powerStation(field,m,refined,dark,play);
  const finish=pass!=='initial'?agedAlloy(m,refined):null;
  if(finish)bay.inboard.add(machineDetail(deck,field,m,refined,dark,fittings).interior);
  const sun=new T.DirectionalLight(0xf8f6f1,2.74);
  sun.position.set(46,18,2);sun.target.position.set(0,-4,-22);
  scene.add(sun,sun.target);
  const s=sun.shadow;
  s.mapSize.set(2048,2048);
  Object.assign(s.camera,{left:-48,right:48,bottom:-32,top:32,near:.6,far:123});
  if(dark)Object.assign(s.camera,{left:-48,right:48,bottom:-22,top:43,far:142});
  s.camera.updateProjectionMatrix();s.normalBias=.009;s.bias=-.00025;
  sun.castShadow=true;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  const shade=o=>{
    if(o.isMesh&&!o.material.transparent&&!o.material.isMeshBasicMaterial){
      o.castShadow=o.receiveShadow=true;
    }
  };
  deck.traverse(shade);
  field.children[0].castShadow=false;
  // The pressure shell blocks the low solar key. Keep its baked-down bounce,
  // and avoid exposing the cockpit to the unoccluded global directional fill.
  cabin.traverse(o=>{if(o.isMesh&&o.material.isMeshStandardMaterial)o.receiveShadow=true;});
  const frontLight=scene.children.find(l=>l.isDirectionalLight&&l!==sun);
  if(frontLight)frontLight.intensity=.11;
  scene.background.set(0x010204);
  const light=pass==='initial'||pass==='shape'?null:lighting(renderer,scene,deck,field,sun,refined,dark);
  let probes;
  if(refined){
    cockpit.update({time:duration,reducedMotion:true,companionVisible:false,workLightOn:false});
    const empty={radioBuddy:false,buddy:false,habitat:false,guides:false,feed:false};
    power(empty);light(empty);module.visible=false;bay.module.visible=bay.helmet.visible=false;
    probes=reflections(scene,renderer,deck,field,m,dark,atlases);
  }
  const hullLook=ship?shipFinish(ship,m):null;
  const coating=active=>{hullLook?.(active);renderer.shadowMap.needsUpdate=true;};
  coating(true);
  let snapshot='',previousCrew;
  const openings={inner:0,outer:0};
  const frustum=new T.Frustum(),vp=new T.Matrix4(),body=new T.Box3();
  function partnerInView(){
    const suit=field.getObjectByName('field-suit');
    if(!suit)return true;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    body.setFromObject(suit).expandByScalar(.22);
    return frustum.intersectsBox(body);
  }
  function applyMission(state){
    const v=visualState(state);
    const carried=state.packed??state.phase!=='configure';
    const suited=state.helmetOn??(state.phase!=='configure'&&!state.cockpit);
    const showLog=state.showLog??(state.act>2||v.occupied);
    const key=JSON.stringify([v,carried,suited,state.saved,showLog]);
    if(key===snapshot)return;
    snapshot=key;
    cockpit.update({time:duration,reducedMotion:true,companionVisible:v.occupied,workLightOn:v.lamp});
    power(v);light?.(v);log(showLog,!!state.saved);
    module.visible=v.installed;
    bay.module.visible=!carried&&!v.installed;
    bay.helmet.visible=!suited;
    const fieldPosition=v.radioBuddy?'comm':v.buddy?'habitat':'none';
    if(previousCrew!==fieldPosition)renderer.shadowMap.needsUpdate=true;
    previousCrew=fieldPosition;
  }
  function doors(target,dt=1){
    let moving=false;
    for(const id of ['inner','outer']){
      const other=id==='inner'?'outer':'inner';
      const t=target[id]&&(openings[other]===0||dt===1)?1:0,d=t-openings[id];
      if(!t&&target[id])moving=true;
      if(!d)continue;
      openings[id]+=Math.sign(d)*Math.min(Math.abs(d),dt*1.83);
      const v=openings[id];
      // Withdraw the three pins before the leaf moves into its pocket.
      const release=Math.min(1,v/.18),travel=Math.max(0,(v-.18)/.82);
      bay[id].userData.release(release);
      bay[id].position.y=-2.26*travel*travel*(3-2*travel);
      if(t!==v)moving=true;
      else renderer.shadowMap.needsUpdate=true;
    }
    return moving;
  }
  function aim(player,aspect){
    const {x,z,yaw,pitch,seated}=player;
    const h=heightAt(player);
    if(dark){
      // The closed inner leaf occludes the separate upper cabin set.
      const show=player.area==='inside'&&(z<5.85||openings.inner>0);
      if(show!==bay.inboard.visible){
        cabin.visible=bay.inboard.visible=show;
        renderer.shadowMap.needsUpdate=true;
      }
    }
    camera.position.set(x,seated?0:deck.position.y+h+eye,z);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    camera.fov=seated?62:Math.min(93,2*Math.atan(Math.tan(.589)*Math.max(1,1.47/aspect))*180/Math.PI);
    camera.aspect=aspect;camera.updateProjectionMatrix();
  }
  return {scene,camera,deck,field,ramp,bay,cockpit,vehicle,openings,applyMission,doors,aim,partnerInView,coating,
    dispose:()=>{hullLook?.dispose();ship?.removeFromParent();ship?.dispose();probes?.();finish?.dispose();sun.shadow.dispose();cockpit.dispose();}};
}
