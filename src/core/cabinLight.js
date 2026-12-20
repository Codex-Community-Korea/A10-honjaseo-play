import * as T from 'three';
import { lunarRelief } from './lunarRelief.js';
import { seatDetail } from './seatDetail.js';
import { pressureGlass } from './pressureGlass.js';
import { flightKit } from './flightKit.js';
import { panelHardware } from './panelHardware.js';

// Fine grain in the finish scatters rectangular reflections. Store it in
// surface UVs so the grain stays still as the player looks round the cabin.
function brushedFinish() {
  const n=256, pixels=new Uint8Array(n*n*4);
  for (let y=0;y<n;y++) {
    const streak=Math.sin(7.23*y+2*Math.sin(8.2*y));
    for (let x=0;x<n;x++) {
      const k=4*(y*n+x);
      pixels[k+1]=Math.min(255,198+28*streak+17*Math.sin(.16*x+.45*y)+
        12*Math.cos(7.7*x+3.15*y)+8*Math.sin(.058*x+.047*y));
      pixels[k+3]=255;
    }
  }
  const tex=new T.DataTexture(pixels,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

// Only local scene instances are changed. The world module remains the source
// of both the baseline and the animation, including the crew/worklight switch.
export function cabinLight(renderer, room, referenceTime) {
  const { scene } = room;
  const terrain = lunarRelief(scene);
  const seat = seatDetail(scene);
  const glass = pressureGlass(scene,renderer.extensions.has('EXT_color_buffer_float'));
  const suit = flightKit(scene);
  const hardware = panelHardware(scene);
  seat(false);
  room.update({time:referenceTime});
  const key = scene.children.find(obj => obj.isDirectionalLight);
  const initial = new Map();
  const mirrors = new Map();
  const halos = new Map();
  const finishes = new Map();
  const grain = brushedFinish();
  const studio = scene.environment;
  scene.traverse(obj => {
    if (obj.isLight) initial.set(obj, obj.intensity);
    if (obj.isSprite && obj.material.blending===T.AdditiveBlending &&
        obj.parent.children.some(o=>o.isRectAreaLight && o.color.r>o.color.b)) {
      halos.set(obj.material, obj.material.opacity);
    }
    if (obj.isMesh && obj.material?.isMeshStandardMaterial && !obj.material.transparent) {
      obj.castShadow = obj.receiveShadow = true;
      const m=obj.material;
      if (m.metalness>.85 && m.roughness<.16) {
        mirrors.set(m, {map:m.envMap, gain:m.envMapIntensity});
      } else if (m.metalness>.44 && m.roughness<.54 && !m.roughnessMap) {
        finishes.set(m,m.roughness);
      }
    }
  });
  const sky = scene.environmentIntensity;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  if (key) {
    const s = key.shadow;
    s.mapSize.set(1536, 1536);
    Object.assign(s.camera, {left:-2.4, right:2.4, top:1.45, bottom:-1.45, near:.2, far:7});
    s.camera.updateProjectionMatrix();
    s.normalBias = .0025;
    s.bias = -.00012;
  }
  function emitter(color, w, h, xyz, target) {
    const source = new T.RectAreaLight(color, 0, w, h);
    source.position.set(...xyz);
    source.lookAt(...target);
    scene.add(source);
    return source;
  }
  // The aperture and display are finite light sources. Their highlights move
  // across glass and brushed metal as the eye rotates through the cabin.
  const windowFill = emitter(0xc8d7e6, 2.18, .46, [-.245,0,-1.33], [-.245,.1,0]);
  const consoleFill = emitter(0x7acbca, 1.42, .18, [-.17,-.493,-.92], [-.17,.09,-.25]);
  const lampSpill = new T.PointLight(0xffbd89, 0, .84, 1.8);
  lampSpill.position.set(.53,.266,-.94);
  scene.add(lampSpill);
  // Capture the actual cabin, screens and terrain from the inboard edge of
  // the visor. No crew or warm lamp in this fixed radiance field. It supplies
  // rough diffuse fill as well as the sharper view-dependent specular lobe.
  room.update({time: referenceTime, companionVisible:false, workLightOn:false, indirect:false});
  terrain('survey');
  const target = new T.WebGLCubeRenderTarget(256,{
    type:renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType
  });
  const probe = new T.CubeCamera(.025, 1850, target);
  probe.position.set(.455,.04,-.87);
  probe.update(renderer,scene);
  const filter = new T.PMREMGenerator(renderer);
  const reflections = filter.fromCubemap(target.texture);
  target.dispose();
  filter.dispose();
  let lastProfile, lastCrew, lastIndirect, capturedBase=false;
  return function lightFrame(profile, crew, indirect, moving) {
    const base = profile === 'base';
    const moon = profile === 'moon';
    const detailed = profile === 'survey';
    const control = profile === 'control' || detailed;
    const changed = profile !== lastProfile || crew !== lastCrew || indirect !== lastIndirect;
    // The cockpit updates its bounce and crew lights every frame. Apply
    // gains to the source levels each time so pausing never changes the look.
    for (const [light, level] of initial) {
      if (light.isRectAreaLight && light.color.r>light.color.b) continue;
      let gain = 1;
      if (!base) {
        if (light === key) gain = .93;
        else if (light.isHemisphereLight) gain = .28;
        else if (light.isDirectionalLight) gain = .47;
        else if (light.isRectAreaLight) gain = .22;
        else if (light.isPointLight) gain = .56;
      }
      light.intensity = light.userData.on !== undefined && !indirect ? 0 : level * gain;
    }
    if (changed) {
      for(const [m, opacity] of halos) m.opacity=base ? opacity : opacity*.14;
      lampSpill.intensity = base || !crew || !indirect ? 0 : .055;
      if (key) key.castShadow = !base;
      terrain(detailed ? 'survey' : !base);
      glass(detailed);
      seat(detailed);
      hardware(detailed);
      suit(detailed,reflections.texture);
      scene.environment = base ? studio : reflections.texture;
      if (lastProfile===undefined || base !== (lastProfile==='base')) {
        for (const [m,roughness] of finishes) {
          m.roughnessMap=base ? null : grain;
          m.roughness=base ? roughness : roughness*1.28;
          m.needsUpdate=true;
        }
      }
      for(const [m,old] of mirrors) {
        m.envMap=base ? old.map : reflections.texture;
        m.envMapIntensity=base ? old.gain : 5.1;
      }
      scene.environmentIntensity = base ? sky : (indirect ? .82 : .035);
      windowFill.intensity = base || !indirect ? 0 : control ? 1.84 : moon ? 3.8 : .18;
      consoleFill.intensity = base ? 0 : control ? 1.88 : moon ? .34 : 5.4;
      windowFill.color.set(control?0xced3d6:0xc8d7e6);
      consoleFill.color.set(control?0xacc6c5:0x7acbca);
      // Defer the original world's extra six renders until it is requested.
      if(base && !capturedBase && room.reflect) {
        room.reflect(renderer,scene);
        for(const [m,old] of mirrors) old.map=m.envMap;
        capturedBase=true;
      }
      lastProfile = profile;
      lastCrew = crew;
      lastIndirect = indirect;
    }
    renderer.shadowMap.needsUpdate = !base && (changed || moving);
  };
}
