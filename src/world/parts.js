import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const pi = Math.PI;
export function random(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function add(parent, obj, x = 0, y = 0, z = 0) {
  parent.add(obj);
  obj.position.set(x,y,z);
  return obj;
}
export const group = (parent,...xyz) => add(parent,new T.Group(),...xyz);
export const mat = (color, roughness = 0.55, metalness = 0.22, extra = {}) =>
  new T.MeshStandardMaterial({color,roughness,metalness,...extra});
export const flat = (color,extra = {}) => new T.MeshBasicMaterial({color, ...extra});
export const mesh = (parent,geo,m,...xyz) => add(parent,new T.Mesh(geo,m),...xyz);
export function box(parent,m,x,y,z,w,h,d,r=0) {
  const g = r ? new RoundedBoxGeometry(w,h,d,2,r) : new T.BoxGeometry(w,h,d);
  return mesh(parent,g,m,x,y,z);
}
export function ball(parent,m,x,y,z,w,h,d) {
  const b = mesh(parent,new T.SphereGeometry(1,40,28),m,x,y,z);
  b.scale.set(w,h,d);
  return b;
}
export function cyl(parent,m,x,y,z,r,h,axis='z',n=32) {
  const c = mesh(parent,new T.CylinderGeometry(r,r,h,n),m,x,y,z);
  if(axis==='z') c.rotation.x = pi/2;
  if(axis==='x') c.rotation.z = pi/2;
  return c;
}
export function pipe(parent,m,r,points) {
  const curve = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  return mesh(parent,new T.TubeGeometry(curve, Math.max(12,points.length*4), r, 10,false),m);
}

export function panel(parent,map,x,y,z,w,h) {
  return mesh(parent,new T.PlaneGeometry(w,h),flat(0xffffff,{map,transparent:true}),x,y,z);
}
export function label(parent,str,x,y,z,w,h,ink='#bed1d6') {
  const width=Math.round(64*w/h);
  const tex=paint(width,64,(c)=>{
    c.fillStyle=ink;
    c.font='bold 46px Pretendard';
    c.textAlign='center';
    c.fillText(str,width/2,49,width);
  });
  return panel(parent,tex,x,y,z,w,h);
}
function rect(p,w,h,r) {
  const x=w/2,y=h/2;
  p.moveTo(-x+r,-y);
  p.lineTo(x-r,-y); p.absarc(x-r,-y+r,r,-pi/2,0);
  p.lineTo(x,y-r); p.absarc(x-r,y-r,r,0,pi/2);
  p.lineTo(-x+r,y); p.absarc(-x+r,y-r,r,pi/2,pi);
  p.lineTo(-x,-y+r); p.absarc(-x+r,-y+r,r,pi,1.5*pi);
  p.closePath();
  return p;
}
export function frame(parent,m,x,y,z,w,h,r,band,depth,bevel=.004) {
  const shape=rect(new T.Shape(),w+band*2,h+band*2,r+band);
  shape.holes.push(rect(new T.Path(),w,h,r));
  return mesh(parent,new T.ExtrudeGeometry(shape,{
    depth,steps:1,bevelEnabled:!!bevel,bevelSegments:3,bevelThickness:bevel,
    bevelSize:bevel,curveSegments:12
  }),m,x,y,z);
}

export function materials() {
  const rng=random(44);
  const speckle=paint(256,256,(c,w,h)=>{
    const data=c.createImageData(w,h);
    for(let i=0;i<data.data.length;i+=4){
      const value=212+43*rng();
      data.data.set([value,value,value,255],i);
    }
    c.putImageData(data,0,0);
  });
  speckle.wrapS=speckle.wrapT=T.RepeatWrapping;
  speckle.repeat.set(3,3);
  const fabric = paint(256,256,(c,w,h)=>{
    c.fillStyle='#b1b1b1'; c.fillRect(0,0,w,h);
    for(let i=0;i<256;i+=4) for(let j=0;j<256;j+=4) {
      c.fillStyle=rng()>.5?'#fff':'#e4e4e4'; c.fillRect(i+(j%8)/2,j,3,2);
    }
  });
  fabric.wrapS=fabric.wrapT=T.RepeatWrapping;
  fabric.repeat.set(4,4);
  return {
    shell:mat(0x697175,.44,.4,{map:speckle,bumpMap:speckle,bumpScale:.00023}), frame:mat(0x414b52,.39,.5,{map:speckle}),
    dark:mat(0x19222b,.48,.42), rubber:mat(0x0e1116,.79,.04),
    floor:mat(0x222932,.75,.21,{map:speckle}), steel:mat(0x9baab2,.28,.76),
    black:mat(0x06090d,.66,.08), ivory:mat(0xe0ded3,.34,.3),
    amber:mat(0xb55d1b,.39,.16), fabric:mat(0x89877f,.92,0,{map:fabric,bumpMap:fabric,bumpScale:.00062}),
    padding:mat(0x303940,.91,.04,{map:fabric}), belt:mat(0x141a1f,.8,.04,{map:fabric}),
    mint:flat(0x9ceadb), lamp:flat(0xffd198), led:flat(0xffb55d)
  };
}

// A small studio reflection map gives polished trim distinct moving highlights.
// No crew or lamp is present in this fixed map.
export function environment() {
  const texture=paint(1024,512,c=>{
    c.fillStyle='#101419'; c.fillRect(0,0,1024,512);
    for(let i=0;i<4;i++){
      c.fillStyle='#53616b'; c.fillRect(230*i,143,175,7);
      c.fillStyle='#1c252c'; c.fillRect(230*i,157,175,11);
    }
    c.fillStyle='#a4b2bf'; c.fillRect(167,233,174,38);
    c.fillStyle='#dee4ee'; c.fillRect(167,260,174,9);
    c.fillStyle='#363d47'; c.fillRect(0,345,1024,20);
    c.fillStyle='#788d98'; c.fillRect(600,198,14,118);
    c.fillRect(635,198,7,118);
  });
  texture.mapping=T.EquirectangularReflectionMapping;
  return texture;
}
