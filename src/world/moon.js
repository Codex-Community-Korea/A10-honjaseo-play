import * as T from 'three';
import {group,mesh,box,cyl,flat,paint,random,pi} from './parts.js';
import {clamp,ease} from './flight.mjs';

function hash(x,z) {
  let h = Math.imul(x,374761393) + Math.imul(z,668265263);
  h = Math.imul(h ^ (h >>> 13),1274126177);
  return ((h ^ (h >>> 16)) >>> 0)/4294967295;
}
function noise(x,z) {
  const i=Math.floor(x), j=Math.floor(z), a=ease(x-i), b=ease(z-j);
  return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b) +
    (hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b;
}
function terrainHeight(x,z) {
  const dist = -z;
  const ridge = ease((dist-345)/430)*.49;
  let h = (noise(x/44,z/41)-.5)*3 + noise(x/10,z/10)*.66 + noise(x/3,z/3)*.15;
  // Crater bowls with raised rims across three different scales.
  for (let size=12;size<=192;size*=4) {
    const i=Math.floor(x/size),j=Math.floor(z/size);
    const u=x/size-i-.25-.5*hash(i,j), v=z/size-j-.25-.5*hash(j,i);
    const radius=.07+.17*hash(i+4,j);
    const d=(u*u+v*v)/(radius*radius);
    if(d<2.3) h+=size*radius*(d<1 ? .33*d-.26 : .07*(1-ease((d-1)/1.3)));
  }
  if (ridge) {
    let amplitude=72;
    h+=ridge*(8+34*Math.sin(x*.006+z*.001));
    for(let k=0;k<7;k++) {
      const f=amplitude*2.8;
      h+=ridge*amplitude*(1-Math.abs(noise(x/f,z/f)-.5)*2);
      amplitude*=.49;
    }
  }
  const foreground=.1*noise(x*.36,z*.42)+noise(x*1.1,z*.96)*.08;
  return h*ease((dist-26)/100) + foreground + .08*noise(x*.12,z*.09);
}

function regolith() {
  const rng = random(907);
  const map=paint(512,512,(c,w,h)=>{
    const data=c.createImageData(w,h);
    for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
      const v=clamp(140+rng()*70+noise(i*.04,j*.04)*30+noise(i*.16,j*.16)*26,0,255);
      data.data.set([v,v,v,255],4*(j*w+i));
    }
    c.putImageData(data,0,0);
    for(let i=0;i<1700;i++) {
      const x=rng()*512,y=rng()*512,r=.45+Math.pow(rng(),7)*4.5;
      c.fillStyle='rgba(13,13,18,.57)';
      c.beginPath();c.ellipse(x-r,y,2*r,r*.63,.08,0,pi*2);c.fill();
      c.fillStyle='rgba(249,248,239,.75)';
      c.beginPath();c.ellipse(x+r*.5,y-.4*r,r*.68,r*.6,0,0,pi*2);c.fill();
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=8;
  return map;
}

// Expanding strips concentrate detail in the foreground. Sun and terrain are
// fixed together, so shade and cast shadows are baked once into vertex colours.
function surface(parent) {
  const nx=540, nz=330, stride=nx+1;
  const geometry=new T.PlaneGeometry(1,1,nx,nz);
  const {position,uv}=geometry.attributes;
  const colors=new Float32Array(position.count*3);
  for(let j=0;j<=nz;j++) {
    const z=-3-26*(Math.exp((nz-j)/nz*3.86)-1);
    const half=6-z*1.25;
    for(let i=0;i<=nx;i++) {
      const x=(i/nx*2-1)*half, k=i+stride*j;
      position.setXYZ(k,x,terrainHeight(x,z),z);
      uv.setXY(k,x/21,z/21);
    }
  }
  geometry.computeVertexNormals();
  const normal=geometry.attributes.normal, tint=new T.Color();
  for(let j=0;j<=nz;j++) {
    let horizon=-1e3;
    for(let i=nx;i>=0;i--) {
      const k=i+stride*j, x=position.getX(k),y=position.getY(k),z=position.getZ(k);
      const gradient=.155;
      const shadow=y-x*gradient<horizon-.025;
      horizon=Math.max(horizon,y-x*gradient);
      const lambert=clamp(normal.getX(k)+gradient*normal.getY(k)+normal.getZ(k)*.04);
    const shade=(shadow ? .018 : Math.min(.82,.022+lambert*1.73))*(.69+.57*hash(i,j));
      tint.setRGB(shade*.96,shade*.978,shade);
      tint.toArray(colors,k*3);
    }
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  mesh(parent,geometry,flat(0xffffff,{map:regolith(),vertexColors:true}));
}

function outpost(root) {
  const lit=flat(0xe0ded5), shadow=flat(0x34343a), edge=flat(0x14151a);
  const silver=flat(0x7b7e83), carbon=flat(0x0a0c11);
  const brass=flat(0xb87b36), glow=flat(0xff9b4f);
  const panels=[lit,edge,lit,edge,shadow,edge];
  function cast(x,z,w,d) {
    box(root,flat(0x121217),x-w*.5,.216,z,w,.012,d);
  }
  const habitat=group(root,10,1.25,-51);
  box(habitat,panels,0,0,0,9,2.5,3.8,.48);
  for(let i=-4;i<=4;i+=2){
    box(habitat,edge,i,0,0,.16,2.6,3.9,.4);
    box(habitat,lit,i+.08,0,0,.065,2.61,3.91,.4);
  }
  box(habitat,edge,0,.25,1.91,6,.5,.05);
  for(let i=-3;i<=3;i++) box(habitat,shadow,i,.28,1.95,.08,.62,.03);
  for (let i=-3;i<=3;i+=2) {
    box(habitat,edge,i,-.64,1.91,1.68,.84,.14,.044);
    for(let j=0;j<6;j++) box(habitat,shadow,i,-.93+.115*j,1.99,1.49,.08,.049);
    box(habitat,silver,i,.925,1.91,1.59,.036,.116);
    box(habitat,edge,i,1.37,0,1.88,.066,3.24);
    for(let k=0;k<=3;k++) box(habitat,lit,i-.78+.54*k,1.39,0,.109,.095,3.31);
  }
  box(habitat,silver,1.05,-.04,2.12,1.54,2.27,.35,.21);
  box(habitat,edge,1.05,-.095,2.31,1.32,2.01,.14,.12);
  box(habitat,shadow,1.05,-.09,2.4,1.07,1.86,.103,.09);
  box(habitat,carbon,1.05,.241,2.49,.56,.263,.09);
  box(habitat,brass,1.05,-.66,2.5,.386,.071,.053);
  box(habitat,panels,1,1.52,0,2,.35,1.4,.08);
  for(const j of [-1,1]) {
    cyl(habitat,silver,j*4.87,-.56,.35,.53,2.31,'z');
    box(habitat,panels,j*5.08,-.4,-.3,.62,1.48,1.61);
    box(habitat,edge,j*4.71,-.565,1.47,.68,.87,.139);
  }
  for (let i=0;i<3;i++) {
    const array=group(root,21+4*i,.3,-61);
    box(array,edge,0,.75,0,.095,1.5,.13);
    box(array,silver,.047,.691,.058,.035,1.37,.05);
    const grid=group(array,0,1.56,0);
    grid.rotation.x=-.49;
    box(grid,silver,0,0,0,3.7,1.72,.071);
    for(let j=-2;j<3;j++) box(grid,carbon,.716*j,0,.041,.67,1.57,.037);
    cast(21+4*i,-61,10,1.6);
  }
  cyl(habitat,shadow,3,2.3,0,.04,2.4,'y');
  cyl(habitat,glow,3,3.52,0,.07,.13,'y');
  cast(14.5,-51,19,3.8);
  const dish=group(root,-12,0,-38);
  box(dish,panels,0,.4,0,1.5,.8,1.3);
  cyl(dish,shadow,0,1.65,0,.12,2.5,'y');
  for (const s of [-1,1]){
    cyl(dish,edge,s*.401,1.29,0,.046,2.36,'y',8).rotation.z=s*.335;
    cyl(dish,silver,s*.18,1.996,0,.049,1.04,'y',8);
  }
  box(dish,edge,.013,.591,.676,1.12,.394,.063);
  for(let i=0;i<6;i++) box(dish,silver,-.47+i*.18,.61,.71,.052,.276,.034);
  const antenna=group(dish,0,2.8,0);
  antenna.rotation.z=-.88;
  const outline=[];
  for(let i=0;i<14;i++) outline.push(new T.Vector2(i*.095,i*i*.0028));
  mesh(antenna,new T.LatheGeometry(outline,48),flat(0xc0bbb3,{side:T.DoubleSide}));
  for (const s of [-1,1]) cyl(antenna,edge,s*.47,.829,0,.021,1.2,'y',8).rotation.z=s*.896;
  cyl(antenna,edge,0,.6,0,.026,1.2,'y');
  cyl(antenna,brass,0,1.21,0,.09,.2,'y');
  cast(-11.3,-38,8,1.3);
  for(let i=0;i<10;i++){
    const z=-10-i*3.6;
    for(const sign of [-1,1]){
      const x=sign*(2+i*.75);
      cyl(root,shadow,x,.23,z,.045,.46,'y',8);
      cyl(root,glow,x,.48,z,.065,.085,'y',8);
      cast(x,z,1,.085);
    }
  }
  const rng=random(122);
  const rocks=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),flat(0x686968),420);
  const obj=new T.Object3D();
  const shadows=new T.InstancedMesh(new T.CircleGeometry(1,7),flat(0x161619),rocks.count);
  const shade=new T.Object3D(), tint=new T.Color();
  for(let i=0;i<rocks.count;i++){
    const z=-8-105*rng(), x=(rng()-.5)*-z*1.95;
    const r=.03+.65*rng()**6;
    obj.position.set(x,terrainHeight(x,z),z);
    obj.rotation.set(0,pi*rng(),rng()*.6);
    obj.scale.set(r,r*.56,r*.78);
    obj.updateMatrix();rocks.setMatrixAt(i,obj.matrix);
    rocks.setColorAt(i,tint.setScalar(.29+hash(i,19)*.78));
    shade.position.set(x-r*1.14,obj.position.y+.049,z);
    shade.rotation.x=-pi*.5;
    shade.scale.set(2.14*r,r*.81,1);
    shade.updateMatrix();shadows.setMatrixAt(i,shade.matrix);
  }
  root.add(rocks,shadows);
}

export function createMoon(scene) {
  const moon=group(scene);
  surface(moon);
  outpost(moon);
  return moon;
}
