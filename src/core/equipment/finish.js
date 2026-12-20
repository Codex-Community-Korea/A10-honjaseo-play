import * as T from 'three';
import { mesh, mat, paint, random, cyl, pi } from '../../world/parts.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Tool marks run in the rolling direction. Only surface-bound channels are
// modulated, so fine scratches neither move with the camera nor emit light.
export function finishes() {
  const rand=random(445);
  const rolled=paint(1024,1024,(c,w,h)=>{
    const a=c.createImageData(w,h);
    for(let y=0;y<h;y++){
      const line=184+13*rand()+3*Math.sin(y*.17);
      for(let x=0;x<w;x++){
        const v=line+rand()*50+3*Math.sin(x*.033+y*.031);
        const i=4*(x+y*w);
        a.data[i]=a.data[i+1]=a.data[i+2]=v;
        a.data[i+3]=255;
      }
    }
    c.putImageData(a,0,0);
    for(let i=0;i<2150;i++){
      const x=rand()*w,y=rand()*h;
      c.strokeStyle=rand()<.47?'#2b24182c':'#ffffff93';
      c.lineWidth=.35+rand();
      c.beginPath();c.moveTo(x,y);
      c.lineTo(x+rand()**3*74,y+(rand()-.5)*34);c.stroke();
    }
    for(let i=0;i<75;i++){
      const x=w*rand(),y=h*rand(),r=120*rand()+20;
      const fade=c.createRadialGradient(x,y,0,x,y,r);
      fade.addColorStop(0,'#372b1e17');fade.addColorStop(1,'#392f2800');
      c.fillStyle=fade;c.fillRect(x-r,y-r,r*2,r*2);
    }
  });
  rolled.wrapS=rolled.wrapT=T.RepeatWrapping;
  rolled.anisotropy=4;
  const finish=(color,r,m)=>mat(color,r,m,{map:rolled,roughnessMap:rolled,bumpMap:rolled,bumpScale:.00017});
  return {
    ivory:finish(0xdddcd0,.84,.36), paint:finish(0xa29f94,.89,.39),
    alloy:finish(0xb4b4ad,.54,.82), bright:finish(0xd4d1c8,.36,.87),
    graphite:finish(0x4a5053,.83,.47), chassis:finish(0x6e7474,.78,.62),
    rubber:mat(0x161719,.78,.06), black:mat(0x090b0e,.81,.09),
    orange:finish(0xe28637,.83,.23), brass:finish(0xcca474,.52,.76),
    olive:finish(0x586054,.82,.1)
  };
}

export function bolt(parent,m,x,y,z,r=.01){
  cyl(parent,m.rubber,x,y,z,r*1.36,.002,'z',16);
  cyl(parent,m.bright,x,y,z+.002,r,.003,'z',12);
  cyl(parent,m.black,x,y,z+.004,r*.47,.001,'z',6);
}

export function ink(parent,str,x,y,z,w,h,fill='#202021',angle=0) {
  const tex=paint(Math.min(2048,Math.ceil(88*w/h)),88,(c,width,height)=>{
    c.fillStyle=fill;
    c.font='bold 74px "Consolas",monospace';
    c.textAlign='center'; c.textBaseline='middle';
    c.fillText(str,width/2,height/2,width);
  });
  const surface=mat(0xffffff,.67,.14,{map:tex,transparent:true,depthWrite:false});
  mesh(parent,new T.PlaneGeometry(w,h),surface,x,y,z).rotation.z=angle;
}

export function port(parent,m,x,y,z,r) {
  for (const [finish,scale,width,d] of [
    [m.rubber,1.0,.4,.005],[m.alloy,1.04,.31,.019],[m.bright,1.27,.055,.022],
    [m.rubber,1.005,.115,.025],[m.chassis,1,.058,.027]
  ]) {
    const ring=new T.Shape();
    ring.absarc(0,0,(width+scale)*r,0,pi*2,false);
    const cut=new T.Path();
    cut.absarc(0,0,scale*r,0,pi*2,true);
    ring.holes.push(cut);
    mesh(parent,new T.ExtrudeGeometry(ring,{depth:.013,bevelThickness:.0015,bevelSize:.0015,bevelSegments:2,curveSegments:48}),finish,x,y,z+d);
  }
  for(let k=0;k<16;k++) bolt(parent,m,x+1.205*r*Math.cos(k*pi/8),y+1.205*r*Math.sin(k*pi/8),z+.034,.005);
  const glass=mat(0x56727a,.088,.68,{opacity:.25,transparent:true,depthWrite:false,envMapIntensity:1.8});
  mesh(parent,new T.CircleGeometry(r,96),glass,x,y,z+.014);
}

// Flatten only parts that move as one rigid body. Keep lettering and glazing
// separate so Three can sort transparent surfaces.
export function batch(root) {
  const byMaterial=new Map();
  root.updateWorldMatrix(true,true);
  const inv=root.matrixWorld.clone().invert(), local=new T.Matrix4();
  root.traverse(o=>{
    if(!o.isMesh || o.material.transparent || Array.isArray(o.material) || o.isInstancedMesh) return;
    const g=o.geometry;
    if(!g.attributes.uv || !g.attributes.normal) return;
    if(!byMaterial.has(o.material))byMaterial.set(o.material,[]);
    byMaterial.get(o.material).push(o);
  });
  for(const [material,parts] of byMaterial) {
    if(parts.length<2)continue;
    const list=parts.map(o=>{
      const g=o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      return g.applyMatrix4(local.multiplyMatrices(inv,o.matrixWorld));
    });
    const merged=mergeGeometries(list);
    if(merged){
      for(const o of parts)o.removeFromParent();
      mesh(root,merged,material);
    }
  }
}
