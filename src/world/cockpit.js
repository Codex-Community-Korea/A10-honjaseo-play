import * as T from 'three';
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {group,box,cyl,label,add,frame,environment,pipe,materials,pi,mat} from './parts.js';
import {createMoon} from './moon.js';
import {instruments} from './instruments.js';
import {createCrew} from './crew.js';
import {clamp,duration,flightAt} from './flight.mjs';

function viewport(root,m) {
  const w=group(root,-.245,.006,-1.54);
  // The structural opening, stepped reveal and inner gasket are real geometry.
  frame(w,m.floor,0,0,0,2.34,.66,.104,1.44,.092,.01);
  frame(w,m.steel,0,0,.012,2.276,.611,.072,.055,.019,.006);
  frame(w,m.rubber,0,0,.026,2.284,.621,.073,.081,.043,.009);
  frame(w,m.frame,0,0,.063,2.323,.656,.091,.168,.106,.015);
  frame(w,m.steel,0,0,.162,2.375,.711,.109,.028,.017,.009);
  frame(w,m.rubber,0,0,.172,2.403,.742,.12,.046,.031,.011);
  frame(w,m.shell,0,0,.109,2.514,.853,.129,.107,.073,.021);
  frame(w,m.dark,0,0,.087,2.74,1.08,.215,.102,.046,.011);
  frame(w,m.rubber,0,0,.19,2.443,.78,.137,.008,.015,.003);
  frame(w,m.frame,0,0,.057,2.293,.631,.077,.009,.005,.002);
  for (const x of [-.952,.952]) {
    const lock=group(w,x,-.451,.202);
    box(lock,m.black,0,0,0,.212,.079,.039,.014);
    box(lock,m.steel,0,0,.024,.179,.057,.023,.008);
    box(lock,m.dark,0,0,.04,.126,.061,.022,.009);
    for(let i=-3;i<=3;i++) box(lock,m.frame,i*.014,0,.055,.005,.037,.01);
    for(const s of [-1,1]) cyl(lock,m.black,s*.079,0,.039,.007,.004,'z',6);
  }
  for(let i=0;i<17;i++) box(w,m.rubber,-.712+.017*i,-.485,.204,.009,.035,.009,.003);
  label(w,'CAUTION   /   PRESSURIZED',.495,-.485,.207,.288,.024,'#8b8c7c');
  for(let i=-5;i<6;i++){
    for(const s of [-1,1]){
      const x=i*.201;
      cyl(w,m.black,x,.451*s,.207,.008,.009,'z',12);
      cyl(w,m.frame,x,.451*s,.214,.005,.006,'z',6);
    }
  }
  const pane=mat(0x5e798d,.52,.35,{transparent:true,opacity:.019,depthWrite:false});
  box(w,pane,0,0,.008,2.33,.66,.003);
  for (const s of [-1,1]) {
    for (let i=-7;i<=7;i++){
      const x=i*.165;
      cyl(w,m.dark,x,s*.481,.188,.016,.009,'z',12);
      cyl(w,m.steel,x,s*.481,.198,.01,.007,'z',6);
      box(w,m.black,x,s*.481,.202,.01,.002,.001).rotation.z=i*3.49;
    }
    for(let i=-2;i<=2;i++) cyl(w,m.black,s*1.315,i*.154,.197,.016,.009,'z',6);
    for(const x of [-.95,-.46,.46,.95]){
      box(w,m.dark,x,.532*s,.176,.086,.026,.034,.006);
      box(w,m.frame,x,.512*s,.195,.057,.032,.025,.004);
    }
  }
  for(let i=-8;i<=8;i++) {
    box(w,m.shell,i*.082,-.334,.123,.003,i%4===0?.032:.011,.003);
  }
  label(w,'LUNAR  /  FORWARD',-.72,.485,.205,.215,.027,'#2c3437');
  label(w,'PANE  01',.245,.483,.205,.123,.025,'#181e21');
  for (const x of [-1.19,.664]){
    box(root,m.dark,x,.663,-1.278,.099,.515,.214,.022);
    box(root,m.steel,x,.653,-1.155,.033,.389,.048,.015);
    box(root,m.black,x,.674,-1.121,.025,.24,.016);
  }
}

function interior(root,m,overhead) {
  box(root,m.floor,0,-1.19,.1,3.2,.09,4.12);
  // In the walkable E cabin the overhead console used to be at helmet height.
  // Preserve the aperture, seat and pilot controls, lifting only the ceiling.
  const roof=group(root,0,overhead,0);
  box(roof,m.floor,0,.775,.1,3.21,.11,4.1);
  if(overhead){
    for(const sign of [-1,1]){
      box(root,m.floor,1.57*sign,.75+overhead/2,.144,.087,overhead+.11,3.95);
      box(root,m.frame,1.478*sign,.788+overhead/2,.144,.16,overhead-.05,3.86,.042);
      for(let j=-2;j<=2;j++)box(root,m.dark,1.389*sign,.788+overhead/2,j*.76,.044,overhead-.084,.72,.019);
    }
    box(root,m.floor,0,.741+overhead/2,-1.562,3.14,overhead+.12,.123);
  }
  for(let i=-3;i<5;i++){
    box(roof,m.dark,0,.708,i*.45,3.12,.067,.089,.008);
    box(root,m.frame,0,-1.125,i*.45,3,.032,.022);
  }
  for(const s of [-1,1]){
    const side=group(root,1.57*s,0,.144);
    side.rotation.y=-s*pi/2;
    box(side,m.floor,0,-.17,0,3.95,2.08,.087);
    for(let i=-2;i<=2;i++){
      const x=i*.764;
      box(side,m.frame,x,-.236,.046,.747,1.775,.067,.045);
      box(side,m.dark,x,.016,.084,.671,.814,.046,.037);
      box(side,m.floor,x,.069,.101,.618,.646,.063,.031);
      box(side,m.black,x,-.701,.101,.69,.538,.056,.033);
      for(let k=0;k<6;k++) box(side,m.frame,x,-.562-k*.052,.136,.549,.019,.021);
      box(side,m.frame,x,.507,.099,.666,.132,.079,.028);
      box(side,m.mint,x,.494,.145,.282,.009,.012);
      for(const b of [-1,1]) {
        box(side,m.steel,x+b*.272,.09,.142,.029,.28,.032,.009);
        box(side,m.black,x+b*.272,.092,.163,.02,.183,.022,.005);
      }
      label(side,'STOW   /   0'+(i+3),x,.19,.137,.263,.043,'#758894');
      box(side,m.dark,x,-.103,.131,.263,.073,.024,.012);
      box(side,m.steel,x,-.103,.145,.138,.023,.019,.005);
    }
    for(let k=0;k<4;k++) pipe(side,k===1?m.shell:m.black,.023,[
      [-1.68,.492,.068+k*.028],[-1.39,.584,.19+k*.054],
      [1.34,.584,.19+k*.054],[1.66,.452,.04+k*.033]]);
  }
  // The first workbench is on the route to the aft hatch.
  const aft=group(root,.12,-.184,1.938);
  aft.name='aft-bulkhead';
  aft.rotation.y=pi;
  box(aft,m.dark,0,0,0,3.58,2.16,.14);
  frame(aft,m.shell,.34,-.034,.088,1.16,1.55,.181,.106,.11,.016);
  frame(aft,m.black,.34,-.034,.113,1.04,1.45,.165,.053,.045,.01);
  box(aft,m.frame,.34,-.034,.084,1.04,1.46,.117,.138);
  label(aft,'AIRLOCK',.34,.385,.155,.474,.079);
  cyl(aft,m.black,.34,.055,.165,.214,.056);
  cyl(aft,m.steel,.34,.055,.199,.159,.049);
  for(let i=0;i<4;i++) box(aft,m.amber,.34,.055,.244,.044,.433,.032,.009).rotation.z=pi*i/4;
  for(const s of [-1,1]){
    box(aft,m.mint,.34+s*.437,.282,.173,.014,.243,.022);
    box(aft,m.rubber,.34+s*.396,-.444,.17,.067,.27,.064,.015);
  }
  box(aft,m.shell,-.813,-.15,.124,.78,1.34,.167,.054);
  box(aft,m.black,-.813,.125,.221,.68,.413,.062,.021);
  label(aft,'COMMS    /    01',-.813,.198,.261,.473,.064);
  for(let i=0;i<12;i++){
    box(aft,i>8?m.frame:m.mint,-1.028+.038*i,.048,.267,.022,.042,.008);
  }
  box(aft,m.dark,-.813,-.267,.414,.82,.11,.724,.031);
  box(aft,m.shell,-.817,-.195,.41,.342,.08,.279,.023);
  box(aft,m.dark,-.817,-.165,.41,.239,.042,.187,.016);
  box(aft,m.led,-.817,-.143,.41,.129,.014,.032);
  for(let i=0;i<2;i++) {
    box(root,m.dark,-.17,.57+.118*i,-1.218,1.64,.125,.323,.036);
    for(let k=-6;k<=6;k++){
      box(root,m.frame,k*.11-.17,.581+.118*i,-1.05,.089,.093,.039,.01);
      box(root,k%5===0?m.led:m.black,k*.11-.17,.595+.118*i,-1.022,.049,.01,.018);
      box(root,m.steel,k*.11-.17,.554+.118*i,-1.024,.013,.039,.055,.005);
    }
  }
  box(root,m.floor,0,-.837,-1.36,3.32,.762,.192,.026);
  box(root,m.dark,0,-.79,-1.286,2.4,.38,.12,.045);
  box(roof,m.frame,0,.685,-.12,.824,.111,1.298,.042);
  for(const s of [-1,1]) box(roof,m.mint,s*.34,.624,-.115,.019,.006,1.064);
}

export const fieldOfView=62;
export const initialPitch=-.145;

export function createCockpit({fitout,overhead=0}={}) {
  RectAreaLightUniformsLib.init();
  const scene=new T.Scene();
  scene.background=new T.Color(0x020307);
  scene.environment=environment();
  scene.environmentIntensity=.23;
  const camera=new T.PerspectiveCamera(fieldOfView,16/9,.026,1850);
  const m=materials(), moon=createMoon(scene), cabin=group(scene);
  moon.name='landing-view';cabin.name='forward-cabin';
  if(!fitout) viewport(cabin,m);
  interior(cabin,m,overhead);
  const display=fitout ? fitout(cabin,m,moon) : instruments(cabin,m);
  const crew=createCrew(cabin,m,!!fitout);
  const direct=add(scene,new T.DirectionalLight(0xd0e5ff,.61),.88,.45,-3.5);
  direct.target.position.set(0,-.4,0);
  scene.add(direct.target);
  add(scene,new T.HemisphereLight(0xc1daed,0x6d7c8a,.039));
  const spill=add(scene,new T.RectAreaLight(0x86beb9,1.42,.55,.22),-.17,-.52,-1.012);
  spill.lookAt(-.17,-.05,0);
  // T1 approximation. The lower fill and reflected window light are independent
  // of the companion's work light and never affect the unlit terrain material.
  const bounce=group(scene);
  add(bounce,new T.DirectionalLight(0x9ab8d2,.13),-2.2,-1.7,1.4);
  // Compare positions of one cool, elongated light. Power, size and colour stay fixed.
  const rim=add(bounce,new T.RectAreaLight(0x8fc8da,15.1,1.09,.116));
  const sources=[
    [-.32,-.23,-1.3, .03,.52,-1.24],
    fitout?[-.18,-.398,-.993, .01,-.27,-.414]:[-.126,-.518,-.894, .1,-.34,-.78],
    [.08,.604,-.37, .26,-.12,-1.117]
  ];
  add(bounce,new T.PointLight(0x81c4cb,.375,1.68,2),-.48,.42,1.09);

  function update({time=0,yaw=0,pitch=initialPitch,aspect=16/9,indirect=true,lightPosition=1,
                   companionVisible=true,workLightOn=true,reducedMotion=false,warning=false}={}) {
    const t=clamp(time,0,duration);
    const flight=flightAt(t);
    flight.warning=warning;
    // Keep the shader's light count fixed for instant comparison.
    for(const source of bounce.children) {
      source.userData.on ??= source.intensity;
      source.intensity=indirect?source.userData.on:0;
    }
    const [x,y,z,tx,ty,tz]=sources[lightPosition] ?? sources[1];
    rim.position.set(x,y,z);
    rim.lookAt(tx,ty,tz);
    // On narrow screens keep the window in view, within comfortable limits.
    if (camera.aspect!==aspect) {
      camera.aspect=aspect;
      camera.fov=Math.min(92,2*Math.atan(Math.tan(fieldOfView*pi/360)*Math.max(1,1.63/aspect))*180/pi);
      camera.updateProjectionMatrix();
    }
    camera.position.set(0,reducedMotion?0:flight.vibration-.042*flight.impact,0);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    moon.position.y=-4.75-flight.altitude;
    display(flight);
    crew(t,flight,companionVisible,workLightOn);
    return flight;
  }
  function dispose() {
    const resources=new Set([scene.environment]);
    scene.traverse(obj=>{
      if (obj.geometry) resources.add(obj.geometry);
      if (!obj.material) return;
      for (const material of [obj.material].flat()) {
        resources.add(material);
        for (const prop of Object.values(material)) if (prop?.isTexture) resources.add(prop);
      }
    });
    for(const resource of resources) resource.dispose();
    crew.dispose();
  }
  return {scene,camera,update,dispose,reflect:crew.reflect};
}
