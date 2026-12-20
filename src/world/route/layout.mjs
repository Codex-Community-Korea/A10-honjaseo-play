// Local metres. y=0 is the walk deck. Positive Z points aft. The outer
// platform is a temporary interface to E, not an approved hull dimension.
export const ground=-3.605, eye=1.61, airZ=6.98, insideZ=5.65, lipX=1.5;
export const startX=3.32, endX=9.1;
export const roofRise=.19;
export const places={
  seat:[0,0], bench:[1.19,3.35], suit:[-1.17,4.67], inner:[0,insideZ],
  outer:[lipX,airZ], comm:[-12,-37.35], power:[10.5,-34], hab:[10,-51.5], buddy:[8.6,-47.2],radioBuddy:[-10.25,-36.95]
};
export const views=[
  ['조종석',0,0,0,-.083],
  ['작업대',-.58,2.44,-2.17,-.16],
  ['장비실',.273,3.42,2.356,-.14],
  ['에어록',-.76,6.55,-1.77,-.12],
  ['발판',3.01,6.85,-.422,-.369],
  ['통신대',-13.54,-33.88,-.382,.048],
  ['배전반',11.96,-31.41,.399,-.113],
  ['거주동',6.86,-42.5,-.37,-.055],
  ['귀환로',12.49,6.101,1.713,.213],
  ['착륙선',15.2,-10.3,2.279,.431]
];
export function deckHeight(x){
  return x<=startX?0:ground*Math.min(1,(x-startX)/(endX-startX));
}
const between=(a,l,h)=>a>=l&&a<=h;
function blocked(x,z,cx,cz,w,d){
  return Math.abs(x-cx)<w*.5+.24&&Math.abs(z-cz)<d*.5+.24;
}
export function clearHatch(opening,opposite){
  return Number(opening)===1&&!opposite;
}
export function passable(x,z,area,doors){
  if(area==='surface'){
    if(!between(x,-28,25)||!between(z,-62,16))return false;
    // Only the parked lift, not the hidden upper aisle, occupies this patch.
    if(blocked(x,z,0,airZ,3.55,3.26)||blocked(x,z,5.32,airZ,7.52,1.86))return false;
    if(blocked(x,z,-4.948,6.915,6.31,6.616))return false;
    for(const i of [-1,1])for(const j of [-1,1]){
      if(Math.hypot(x+4.948-4.494*i,z-6.915-4.494*j)<1.155)return false;
    }
    if(blocked(x,z,-6.35,-38.78,.85,.83))return false;
    if(blocked(x,z,-12,-38,2.2,2.15)||blocked(x,z,10.5,-34,1.51,.85))return false;
    if(blocked(x,z,10,-51.5,13.55,5.42)||blocked(x,z,10,-48.85,2.67,1.06))return false;
    return true;
  }
  if(area==='ramp'){
    if(x<lipX+.43&&(!clearHatch(doors.outer,doors.inner)||Math.abs(z-airZ)>.37))return false;
    return between(x,1.15,endX+.48)&&Math.abs(z-airZ)<.64;
  }
  if(z<-.49||z>7.944||x< -1.135||x>1.25)return false;
  if(z<1.87 && (x>.16&&z<.94 || Math.abs(x)>1.03))return false;
  if(Math.abs(z-1.85)<.27&&Math.abs(x)>.64)return false;
  if(between(z,2.04,5.4)){
    if(x>.56&&between(z,2.29,4.42))return false;
    if(x<-.68&&between(z,3.76,5.32))return false;
  }
  // Leave room for the handle, the virtual shoulder and the near plane.
  // A moving leaf is a barrier until the aperture is physically clear.
  if(Math.abs(z-insideZ)<.42&&(!clearHatch(doors.inner,doors.outer)||Math.abs(x)>.38))return false;
  if(z>5.84&&x<-.85)return false;
  if(x>lipX-.43&&z>5.8&&(!clearHatch(doors.outer,doors.inner)||Math.abs(z-airZ)>.37))return false;
  return true;
}
// Resolve X and Z separately for wall sliding. The only way onto the elevated
// platform is the foot of the steps. A ground-level approach cannot clip up.
export function move(p,dx,dz,doors){
  const n=Math.ceil(Math.hypot(dx,dz)/.07)||1;
  for(let i=0;i<n;i++){
    for(const axis of ['x','z']){
      const x=p.x+(axis==='x'?dx/n:0),z=p.z+(axis==='z'?dz/n:0);
      let area=p.area;
      if(area==='inside'&&x>1.17&&Math.abs(z-airZ)<.48&&doors.outer)area='ramp';
      if(area==='ramp'&&x<=1.17&&doors.outer&&Math.abs(z-airZ)<.48)area='inside';
      if(area==='ramp'&&!doors.outer&&x<1.8)continue;
      if(area==='ramp'&&x>endX+.38)area='surface';
      if(area==='surface'&&x<p.x&&x<=endX+.38&&p.x>=endX+.38&&Math.abs(z-airZ)<.61)area='ramp';
      if(!passable(x,z,area,doors))continue;
      p.x=x;p.z=z;p.area=area;
    }
  }
}
export const heightAt=p=>p.area==='surface'?ground:p.area==='ramp'?deckHeight(p.x):0;
export function location(index){
  const [,x,z,yaw,pitch]=views[index];
  return {x,z,yaw,pitch,area:index<4?'inside':index===4?'ramp':'surface',seated:index===0};
}
export function visualState(state){
  return {feed:state.power>=1, guides:state.power>=2, habitat:state.power>=3,
    radioBuddy:state.act===2,
    buddy:state.act===4&&!state.contactLost&&state.phase!=='brief',
    installed:state.act>2||state.act===2&&!['tracks','install'].includes(state.phase),
    occupied:!!state.cockpit?.companionVisible, lamp:!!state.cockpit?.workLightOn};
}
