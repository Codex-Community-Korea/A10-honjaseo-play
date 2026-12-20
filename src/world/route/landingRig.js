import * as T from 'three';
import {createShip,shipSpec} from '../../ship/ship.js';
import {box,group,pipe,cyl,frame,pi,label,add} from '../parts.js';
import {airZ,ground} from './layout.mjs';
import {batch,screws} from './surfaces.js';

// Local proposal for the exterior shot only. The vehicle comes directly from E.
// The service lift is parked at the lower stop; the pressure door conceals the
// change between cabin and exterior. We do not scale or cut the closed ship.
export function landingRig(field,m){
  const rig=group(field);
  const height=16+.94;
  const hull=group(field,-4.948,height,airZ-3.239*Math.sin(shipSpec.hatch.angle-shipSpec.window.angle));
  hull.rotation.y=-pi/2;
  const ship=createShip({upright:true});
  hull.add(ship);
  const crown=height+shipSpec.hatch.position[0];
  const tower=group(rig,0,0,airZ);
  // Four canted struts with overlapping telescoping sleeves, pivot yokes
  // and wide articulated foot pads. Keep the exhaust and the stairway free.
  const axis=group(rig,hull.position.x,0,hull.position.z);
  for(let i=0;i<4;i++){
    const leg=group(axis);leg.rotation.y=pi*(.25+i*.5);
    for(const [y,r,d,mat] of [[.071,.924,.148,m.slate],[.169,.792,.077,m.titanium],[.225,.484,.12,m.charcoal],[.344,.284,.242,m.nickel]]){
      cyl(leg,mat,6.355,y,0,r,d,'y',20);
    }
    for(const sign of [-1,1]){
      const s=sign;
      box(leg,m.slate,3.155,5.855,s*.235,.615,1.39,.257,.084);
      cyl(leg,m.nickel,3.367,5.735,s*.411,.192,.188,'z',12);
      pipe(leg,m.slate,.099,[[3.075,4.129,s*1.19],[5.874,1.137,s*.203]]);
      pipe(leg,m.titanium,.056,[[3.075,4.209,s*1.21],[3.326,4.151,s*.217]]);
      pipe(leg,m.rubber,.055,[[3.117,5.619,s*.47],[3.81,5.576,s*.324],[4.884,3.344,s*.289],[5.025,2.693,s*.216]]);
    }
    cyl(leg,m.charcoal,6.355,.458,0,.213,.697,'z');
    const ram=group(leg,6.355,.45,0);ram.rotation.z=.514;
    for(const [h,r,d,mat] of [[3.082,.222,6.054,m.nickel],[4.008,.297,4.21,m.slate],[1.858,.345,.23,m.titanium],[.513,.274,.73,m.slate]]){
      cyl(ram,mat,0,h,0,r,d,'y',16);
    }
    for(const h of [2.03,2.38,3.37,4.89,5.783])cyl(ram,m.titanium,0,h,0,.311,.068,'y',16);
    cyl(ram,m.charcoal,0,6.063,0,.321,.531);
  }
  // Guide rails run up to E's hatch. A beam ties each station to the skin.
  for(const s of [-1,1]){
    const z=1.116*s;
    box(tower,m.slate,-1.664,crown*.5,z,.206,crown,.233,.022);
    box(tower,m.nickel,-1.54,crown*.5,z,.037,crown,.098);
    cyl(tower,m.charcoal,-1.428,crown*.5,z+.19*s,.053,crown,'y');
    for(let j=0;j<10;j++){
      const y=1.573+j*2.133;
      box(tower,m.charcoal,-1.935,y,z,1.059,.247,.357,.026);
      box(tower,m.titanium,-1.67,y,z+.192*s,.383,.131,.056,.016);
      if(j>2)pipe(tower,m.slate,.06,[[-1.7,y,z],[-2.175,y-.874,z]]);
    }
    box(tower,m.slate,-1.66,.091,z,.68,.167,.679,.054);
    for(const h of [3.418,5.923,crown-.977]){
      box(tower,m.charcoal,-1.018,h,z,.92,.33,.431,.039);
      cyl(tower,m.nickel,-1.133,h,z+.221*s,.113,.163,'z',12);
    }
  }
  box(tower,m.slate,-1.386,crown-1.037,0,1.607,.182,2.479,.042);
  box(tower,m.charcoal,-1.562,crown+.902,0,.751,.541,2.622,.054);
  for(const s of [-1,1]){
    cyl(tower,m.titanium,-1.23,crown+.851,.832*s,.226,.341);
    cyl(tower,m.slate,-1.052,(crown+7.202)*.5,.832*s,.039,crown-5.962,'y');
  }
  // Exposed frame of the lower landing and service enclosure.
  const pod=group(tower,0,-ground,0);
  for(const s of [-1,1]){
    // The inboard side meets the live inner hatch. Keep the service skin,
    // ribs and equipment clear of its opening, including from the reverse side.
    if(s>0)box(pod,m.slate,.009,1.123,1.441,3.375,2.627,.183,.065);
    else for(const side of [-1,1])box(pod,m.slate,1.18*side,1.123,-1.441,1.012,2.627,.183,.04);
    for(const x of s>0?[-1.409,-.326,.768,1.518]:[-1.409,-.826,.826,1.518]){
      box(pod,m.charcoal,x,1.196,1.528*s,.185,2.797,.157,.035);
      for(const y of [.286,1.872])box(pod,m.titanium,x,y,1.577*s,.245,.166,.155,.018);
    }
    const wall=group(pod,0,0,1.54*s);wall.rotation.y=s>0?0:pi;
    for(const x of s>0?[-.809,.273]:[]){
      box(wall,m.titanium,x,1.189,0,.865,2.148,.102,.041);
      box(wall,m.slate,x,1.342,.06,.776,1.427,.064,.049);
      screws(wall,m,x,1.343,.094,.667,1.295,.027);
      for(let i=0;i<6;i++)box(wall,m.charcoal,x,.24+.061*i,.082,.668,.028,.049);
    }
    pipe(pod,m.slate,.106,[[-1.626,.08,s*1.21],[-1.624,ground,s*1.21]]);
    pipe(pod,m.slate,.089,[[-1.64,-2.537,s*.9],[1.333,-.211,s*.9]]);
    for(const x of [1.892,3.202,5.206,7.12,9.066]){
      const y=x<3.3?0:ground*(x-3.32)/5.78;
      for(const h of [.531,.980])cyl(pod,m.charcoal,x,y+h,.834*s,.068,.071,'y',12);
      box(pod,m.slate,x,y-.069,s*.836,.178,.217,.142,.023);
      cyl(pod,m.nickel,x,y-.063,s*.914,.043,.032,'z',8);
    }
    for(let i=0;i<10;i++){
      const x=3.463+i*.578,y=ground*(i*2+.42)/20;
      box(pod,m.slate,x,y-.074,s*.8,.274,.12,.108,.01);
      box(pod,m.rubber,x+.019,y-.042,s*.86,.197,.079,.022,.007);
      box(pod,i%2?m.titanium:m.amber,x+.058,y-.05,s*.871,.073,.01,.009);
    }
  }
  box(pod,m.slate,.03,2.499,0,3.441,.249,3.169,.068);
  box(pod,m.charcoal,.081,-.182,0,3.551,.31,3.196,.073);
  // The lowered leaf remains enclosed in a pocket below the threshold.
  const pocket=group(pod,1.506,-1.302,0);pocket.rotation.y=pi/2;
  box(pocket,m.charcoal,0,0,0,1.564,2.239,.399,.054);
  for(const s of [-1,1]){
    box(pocket,m.slate,0,0,s*.187,1.398,2.034,.119,.038);
    box(pocket,m.titanium,.727*s,0,0,.103,2.33,.451,.017);
    cyl(pocket,m.slate,.871*s,0,0,.117,2.284,'y',14);
    for(const y of [-.87,0,.87])cyl(pocket,m.titanium,.871*s,y,0,.135,.069,'y',14);
  }
  for(let i=0;i<7;i++)box(pocket,m.charcoal,0,-.753+.244*i,.267,1.274,.074,.098,.011);
  const gate=group(pod,1.631,0,0);gate.rotation.y=pi/2;
  frame(gate,m.slate,0,1.045,.003,1.624,2.183,.182,.149,.153,.016);
  box(gate,m.charcoal,0,2.347,.244,2.575,.177,.867,.049);
  box(gate,m.nickel,0,2.25,.669,2.544,.033,.049,.007);
  box(gate,m.lamp,0,2.258,.472,1.128,.019,.123);
  label(gate,'E V A    /    0 2',0,2.357,.682,.765,.098);
  for(const s of [-1,1]){
    box(gate,m.charcoal,s*1.231,1.146,.007,.479,2.378,.41,.093);
    for(const h of [.481,1.48]){
      box(gate,m.slate,s*1.212,h,.226,.419,.86,.115,.044);
      screws(gate,m,s*1.211,h,.287,.316,.747,.019);
      for(let k=0;k<6;k++)box(gate,m.charcoal,s*1.208,h-.223+k*.073,.298,.237,.028,.079);
    }
    for(let k=0;k<2;k++)pipe(gate,m.rubber,.043,[[s*(1.43-.104*k),2.239,.128],[s*1.495,2.126,.322+.102*k],[s*1.501,.379,.306+.097*k],[s*1.379,.072,.164]]);
    for(let j=0;j<6;j++){
      const h=.178+j*.34;
      box(gate,m.titanium,s*.903,h,.177,.122,.154,.077,.014);
      cyl(gate,m.charcoal,s*.903,h,.222,.034,.029,'z',6);
    }
  }
  batch(rig);
  const light=add(field,new T.SpotLight(0xd4e2ef,9.8,6.1,1.05,.69,2),2.075,2.226-ground,airZ);
  light.target=add(field,new T.Object3D(),2.224,-ground,airZ);
  return ship;
}
