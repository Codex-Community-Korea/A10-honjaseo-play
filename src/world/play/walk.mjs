import {move,airZ,ground,passable,deckHeight,clearHatch,startX,endX,insideZ,lipX} from '../route/layout.mjs';
import {clamp,ease} from '../flight.mjs';

export const shakeScale=.8;
const lock=[0,airZ], foot=[10.15,airZ];
export const trail=[foot,[10.53,5.54],[6.34,-.87],[1.91,-7.7],[-6.98,-21.05],[-10.2,-29.9],[-11.91,-35.87]];
export const distance=(p,[x,z])=>Math.hypot(p.x-x,p.z-z);
export const bearing=(p,[x,z])=>Math.atan2(p.x-x,p.z-z);
export const wrap=r=>Math.atan2(Math.sin(r),Math.cos(r));
export const turn=(p,yaw,pitch,dt)=>{
  const a=1-Math.exp(-dt*6);
  p.yaw+=wrap(yaw-p.yaw)*a;
  p.pitch+=(pitch-p.pitch)*a;
};

const goals={
  pack:[[0,3.41],[1.135,3.89],-.24],suit:[[0,4.36],[-1.17,4.67],-.18],
  seal:[lock,[0,5.65],-.17],exit:[lock,[1.5,airZ],-.11],
  walk:[trail.at(-1),[-12,-37.35],-.31],
  home:[[.29,airZ],[1.5,airZ],-.1],seat:[[0,.68],[0,0],-.28],
};
const segments=path=>path.slice(1).map(([x,z],i)=>{
  const [a,b]=path[i],dx=x-a,dz=z-b,len=Math.hypot(dx,dz);
  return {a,b,len,x:dx/len,z:dz/len};
});
const cable=[foot,[11.86,4.17],[12.18,-5],[12.05,-18.8],[12.09,-28],[11.7,-32.47],
  [12.49,-34.1],[12.68,-39.9],[8.65,-45.68]];
const prints=segments(trail),powerPath=segments(cable);
function nearest(p,steps){
  let best=Infinity,index=0;
  for(const [i,s] of steps.entries()){
    const t=clamp((p.x-s.a)*s.x+(p.z-s.b)*s.z,0,s.len);
    const d=Math.hypot(p.x-s.a-s.x*t,p.z-s.b-s.z*t);
    if(d<best){best=d;index=i+t/s.len;}
  }
  return index;
}
// If the player has wandered behind the tower, rejoin the boot prints on
// foot. A coarse flood fill is only run if a direct step gets stuck.
function detour(p,goal){
  const nodes=[[p.x,p.z,-1]],seen=new Set();
  for(let idx=0;idx<nodes.length;idx++){
    const [x,z]=nodes[idx];
    if(Math.hypot(x-goal[0],z-goal[1])<.65){
      const route=[];
      for(let j=idx;j>0;j=nodes[j][2])route.push(nodes[j].slice(0,2));
      return route;
    }
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,-1],[-1,1]]){
      const u=x+dx*.5,v=z+dz*.5,key=Math.round(u*2)*256+Math.round(v*2);
      if(seen.has(key)||!passable(u,v,'surface')||!passable((u+x)/2,(v+z)/2,'surface'))continue;
      seen.add(key);nodes.push([u,v,idx]);
    }
  }
  return [];
}
export function goal(g){
  const {p,phase}=g,home=phase==='home';
  const second=g.trip===2;
  const [dest,focus,pitch]=second&&phase==='walk'?[cable[5],[10.5,-34],-.31]:
    phase==='search'?[cable.at(-1),[8.6,-48.8],-.03]:goals[phase]||goals.walk;
  let to=dest,tilt=-.12;
  if(p.area==='surface'){
    const path=second?cable:trail;
    const i=nearest(p,second?powerPath:prints);
    if(home&&p.x>=9.48&&p.x<=10.63&&Math.abs(p.z-airZ)<.32)to=dest;
    else to=path[home?Math.max(0,Math.ceil(i-.09)-1):Math.min(second&&phase==='walk'?5:path.length-1,Math.floor(i+.09)+1)];
    tilt=home?.025+.204*ease((-p.z-8)/18):-.21;
  }else if(p.area==='ramp'||p.z>=5.88&&phase==='walk'){
    to=home?dest:foot;
    if(Math.abs(p.z-airZ)>.33)to=[p.x,airZ];
    tilt=home?.21:-.43;
  }else if(Math.abs(p.x)>.32&&Math.abs(p.z-dest[1])>.61)to=[0,p.z];
  while(g.path.length&&distance(p,g.path.at(-1))<.15)g.path.pop();
  return {to:g.path.at(-1)??to,tilt,focus,pitch,dest};
}
// Keep one route and the same collision probes. Only the effort changes
// between takes, relative to the distance actually covered since the calls.
// Keep walking and doorway approaches unchanged while scaling full strides.
const sprintGain=1.5-1;
export function escapePace(g){
  if(g.escapeAt==null)return 1;
  const {p}=g;
  if(g.phase==='seat')return 1+sprintGain*ease((p.z-1.05)/1.4);
  if(g.phase!=='home')return 1;
  if(p.area==='ramp')return 1+sprintGain*ease((p.x-1.82)/1.65);
  if(p.area!=='surface')return 1;
  const d=g.distance-g.escapeAt;
  const pace=g.take?.rush??0;
  const effort=pace===1?ease((d-3.2)/1.9):
    pace===2?ease(d/28):
    pace===3?ease(d/1.7)*(1-.95*ease((d-13)/2)*(1-ease((d-16)/2))):
    pace===4?ease(d/.8):ease(d/1.7);
  // Shorten the last strides before the turn onto the ladder.
  return 1+sprintGain*effort*ease((distance(p,foot)-.8)/5);
}
export function activeDoors(g,openings){
  const {phase}=g,clear=g.trip===1||g.t-g.departure>=9;
  return {inner:g.doors.inner&&clearHatch(openings.inner,openings.outer)&&clear&&(phase==='seal'||phase==='seat'),
    outer:g.doors.outer&&clearHatch(openings.outer,openings.inner)&&(phase==='walk'||phase==='home'||phase==='search')};
}
export function walk(g,keys,dt,doors){
  const {p}=g,x=p.x,z=p.z,auto=keys.has('KeyF');
  const speed=p.area==='surface'?2.36:1.58;
  const returning=g.escapeAt!=null&&(g.phase==='home'||g.phase==='seat');
  const pace=returning?escapePace(g):(keys.has('ShiftLeft')||keys.has('ShiftRight')?1.46:1);
  const step=speed*dt*pace;
  if(auto){
    const {to,focus,tilt,pitch,dest}=goal(g);
    const done=distance(p,dest)<.115;
    const y=bearing(p,done?focus:to);
    turn(p,y,done?pitch:tilt,dt*(g.escapeAt!=null?1.42:1));
    if(done||Math.abs(wrap(p.yaw-y))>.81)return;
    const k=Math.min(1,step/Math.max(.001,distance(p,to)));
    move(p,(to[0]-x)*k,(to[1]-z)*k,doors);
    if(p.area==='surface'&&Math.hypot(p.x-x,p.z-z)<step*.08&&!g.path.length)g.path=detour(p,to);
  }else{
    g.path=[];
    const f=+keys.has('KeyW')-keys.has('KeyS'),r=+keys.has('KeyD')-keys.has('KeyA');
    const d=step/(Math.hypot(f,r)||1),sin=Math.sin(p.yaw),cos=Math.cos(p.yaw);
    move(p,d*(r*cos-f*sin),d*(-f*cos-r*sin),doors);
  }
}

// A guide spans part of a tread even when its centre is on the landing.
// Bound the entire quad against the two ramp breaks. The stair noses sit
// up to 12 cm above deckHeight, and cable clamps reach 19.6 cm outside.
export function guidePlane({x,area}){
  if(area==='surface')return {y:ground+.255,slope:0};
  if(area==='inside')return {y:.1,slope:0};
  const radius=.25;
  const left=deckHeight(x-radius),right=deckHeight(x+radius);
  const clearance=.1+.105*ease((x-startX+.65)/.55)+.05*ease((x-endX+.45)/.65);
  return {y:Math.max(deckHeight(x),(left+right)/2)+clearance,
    slope:Math.atan2(left-right,2*radius)};
}

// Place once in world space, independently of player movement and detours.
function marks(path,area,spacing){
  const spans=segments(path);
  const length=spans.reduce((total,s)=>total+s.len,0);
  const count=Math.max(1,Math.round(length/spacing));
  const result=[];
  let start=0,i=0;
  for(let n=0;n<count;n++){
    const d=(n+.5)*length/count;
    while(d>start+spans[i].len)start+=spans[i++].len;
    const s=spans[i],x=s.a+s.x*(d-start),z=s.b+s.z*(d-start);
    result.push({x,z,...guidePlane({x,area}),yaw:Math.atan2(-s.x,-s.z),wide:area==='surface'});
  }
  return result;
}
const inward=points=>points.slice().reverse().map(p=>({...p,yaw:p.yaw+Math.PI}));
const aisle=(from,to)=>marks([from,to],'inside',.72);
const bench=aisle([0,.5],goals.pack[0]);
const helmet=aisle(goals.pack[0],goals.suit[0]);
const seal=aisle(goals.suit[0],lock),seat=aisle(lock,goals.seat[0]);
const ramp=marks([lock,foot],'ramp',.72);
const radio=[...ramp,...marks(trail,'surface',1.44)];
const power=[...ramp,...marks(cable.slice(0,6),'surface',1.44)];
const search=marks(cable.slice(5),'surface',1.44);
const routes=[
  {pack:bench,suit:helmet,seal,walk:radio,home:inward(radio),seat},
  {suit:[...bench,...helmet],seal,walk:power,search,home:inward([...power,...search]),seat}
];
const closed=routes.map(route=>({
  seal:seal.filter(p=>p.z<=insideZ-.42),seat:seat.filter(p=>p.z>=insideZ+.42),
  walk:route.walk.filter(p=>p.x<=lipX-.43&&!p.wide),
  home:route.home.filter(p=>p.x>=lipX+.43||p.wide)
}));
export const guideCapacity=Math.max(...routes.flatMap(route=>Object.values(route).map(points=>points.length)));
export function guidePoints(g,openings){
  const i=g.trip===2?1:0;
  const {inner,outer}=activeDoors(g,openings);
  return (!inner&&!outer&&closed[i][g.phase])||routes[i][g.phase]||[];
}

// A phase unit is a single footfall. Integrate only distance made good after
// collision and doorway constraints, so pushing against a hatch is silent.
export function advanceSteps(g,travel,dt){
  if(dt<=0)return false;
  const area=g.p.area;
  const speed=area==='surface'?2.36:1.58;
  const rush=g.escapeAt==null?0:clamp((travel/(dt*speed)-1)/sprintGain);
  g.effort=(g.effort??0)+(rush-(g.effort??0))*(1-Math.exp(-dt*9));
  // A longer airborne stride on the plain, a short plant on each tread.
  const step=area==='surface'?1.17+.55*rush:area==='ramp'?.615:.76+.12*rush;
  const last=Math.floor(g.steps);
  const velocity=Math.min(1.16,travel/(dt*speed));
  g.steps+=travel/step;
  g.distance+=travel;
  g.stride+=(velocity-g.stride)*(1-Math.exp(-dt*(velocity>0?13:17)));
  if(g.stride<.001)g.stride=0;
  return Math.floor(g.steps)!==last;
}

export function walkPose(g,amount=1){
  const a=g.steps*Math.PI,k=g.stride*amount*(g.take?.large?1:shakeScale);
  const moon=g.p.area==='surface',stairs=g.p.area==='ramp';
  // Both boots compress once per step, but body weight crosses the aisle
  // only once per pair. A slightly earlier nod leads the vertical recovery.
  const mode=g.take?.walk??0,large=g.take?.large;
  const strength=large?2+mode*.5:1,head=large?0:mode/4;
  const run=g.effort??0;
  const bounce=-Math.cos(2*a)*.84-Math.cos(4*a-.41)*.16;
  const flight=1-2*(2*(g.steps%1)-1)**2;
  const lift=moon?bounce+(flight-bounce)*run:bounce;
  const sway=Math.sin(a+.46);
  return {
    y:k*strength*lift*(moon?.074:stairs?.044:.054),
    side:k*strength*sway*(moon?.037:.031),
    yaw:k*head*(moon?.041:.036)*Math.sin(a-.38),
    pitch:k*strength*(large?(moon?.017:.021):(moon?.011:.013))*Math.sin(2*a-.98)
      +k*head*.034*Math.sin(2*a-1.33)-k*run*.064,
    roll:k*strength*(large?.011:.009)*sway+k*head*.023*Math.sin(a+.15)
  };
}

// The radio operator stays at the flight console during EVA 01. On EVA 02
// the operator goes ahead to the habitat while the pilot seals the suit.
export function companion(g){
  if(g.trip!==2||g.lost||g.phase==='brief'||g.phase==='soloRelease')return null;
  const t=g.t-g.departure;
  if(t<4.15){
    const u=clamp(t/4.15);
    return {x:-.16,z:.9+5.98*u,y:0,yaw:0,stride:1,dist:5.98*u};
  }
  if(t<5.35)return {x:-.16,z:airZ,y:0,yaw:Math.PI/2,stride:0,dist:5.98};
  // Transfer the companion only after the opaque inboard leaf has closed.
  if(t<9)return null;
  return {x:8.6,y:ground,z:-47.2,yaw:2.53,dist:0,stride:0};
}
