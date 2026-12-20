// Optional build entry. Reuse B's cockpit and exposure without changing
// its checkout or making the puzzle controller depend on WebGL.
import { WebGLRenderer, Scene, PerspectiveCamera } from 'three';
import { createCockpit } from '../world/cockpit.js';
import { createMoon } from '../world/moon.js';
import { box, flat, label, pipe } from '../world/parts.js';
import { optics } from '../world/optics.js';
import { duration } from '../world/flight.mjs';
import { setWorld } from './scene.mjs';

let renderer, cabin, exterior;
const canvas = document.createElement('canvas');
const context = canvas.getContext('webgl2', { antialias: true });

// Review-only markers on the existing outpost. The mission sends just the
// power step and cockpit flags to the world in the main game.
function outside() {
  const scene = new Scene();
  const camera = new PerspectiveCamera(59, 1, .035, 1850);
  const moon = createMoon(scene);
  const feed = flat(0x202429), lights = flat(0x5e5c56), windows = flat(0x101519);
  const cable = [[10.5,.1,-34],[9.4,.09,-39],[9.55,.09,-42],[10,.1,-49]];
  pipe(moon, flat(0x0b0d0f), .078, cable);
  pipe(moon, feed, .018, cable.map(([x,y,z]) => [x,y+.069,z]));
  for(let i=0;i<6;i++) {
    box(moon,windows,7.5+i,1.5,-49.064,.88,.36,.042);
    const z = -39-i*1.8;
    box(moon,flat(0x303339),10.85,.25,z,.042,.5,.042);
    box(moon,lights,10.85,.55,z,.082,.12,.082);
  }
  const shadow = flat(0x282730);
  for(let i=0;i<14;i++) {
    const x = -12+(i%2)*.27;
    for(let j=0;j<7;j++) box(moon,shadow,x,.059,-29-i*.57-j*.043,.13,.004,.032);
  }
  label(moon,'△ 03',-12,.48,-37.32,1.02,.42);
  const pass = optics(renderer, scene, camera);
  return (aspect, state, pan) => {
    const habitat = state.act >= 4;
    const near = ['install','test','sample','retry','retest','clean'].includes(state.phase);
    camera.position.set(habitat ? 8 : -13.4, 1.65, habitat ? -37.1 : near ? -33.1 : -27.3);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.rotation.set(-.12, -.35-pan*.35, 0, 'YXZ');
    feed.color.setHex(state.power >= 1 ? 0xb3faf4 : 0x202429);
    lights.color.setHex(state.power >= 2 ? 0xffc36c : 0x5e5c56);
    windows.color.setHex(state.power >= 3 ? 0xffda9c : 0x101519);
    pass.render();
  };
}

if (context) {
  setWorld((target, state, inCabin, pan) => {
    if (!renderer) {
      renderer = new WebGLRenderer({ canvas, context, antialias: true });
      cabin = createCockpit();
      cabin.pass = optics(renderer, cabin.scene, cabin.camera);
    }
    const { width, height } = target;
    if (width !== canvas.width || height !== canvas.height) renderer.setSize(width, height, false);
    if (inCabin) {
      const crew = state?.cockpit || { companionVisible: false, workLightOn: false };
      cabin.update({ time: duration, yaw: -.19 - .53 * pan, aspect: width / height,
        reducedMotion: true, indirect: true, ...crew });
      cabin.pass.render();
    } else {
      exterior ??= outside();
      exterior(width / height, state, pan);
    }
    target.getContext('2d').drawImage(canvas, 0, 0);
  });
}
