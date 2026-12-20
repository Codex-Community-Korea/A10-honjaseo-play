import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mat,flat,box,cyl,group,frame,paint,panel,random} from '../parts.js';

export function metals(){
  const rng=random(710);
  const texture=paint(512,512,(c,w,h)=>{
    const p=c.createImageData(w,h);
    for(let y=0;y<h;y++){
      const stripe=191+23*rng();
      for(let x=0;x<w;x++){
        const value=stripe+39*rng()+4*Math.sin(x*.015+y*.04);
        p.data.set([value,value,value,255],4*(y*w+x));
      }
    }
    c.putImageData(p,0,0);
    for(let j=0;j<1200;j++){
      c.strokeStyle=j%3?'#342d2b25':'#ffffff60';c.lineWidth=rng()*.9;
      const x=rng()*w,y=rng()*h;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+40*rng()-20,y+8*rng()-4);c.stroke();
    }
  });
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=4;
  const skin=(color,r=.54,k=.42)=>mat(color,r,k,{map:texture,bumpMap:texture,bumpScale:.00036,roughnessMap:texture});
  const cloth=paint(256,256,c=>{
    c.fillStyle='#aaa';c.fillRect(0,0,256,256);
    for(let i=0;i<128;i+=2)for(let j=0;j<256;j+=4){
      c.fillStyle=rng()<.5?'#ccc':'#eee';c.fillRect(i*2+(j%8?2:0),j,3,2);
    }
  });
  cloth.wrapS=cloth.wrapT=T.RepeatWrapping;cloth.repeat.set(3,3);
  return {
    nickel:skin(0xc8c8c3,.33,.72),titanium:skin(0x858384),pale:skin(0xc3c3bb,.56,.27),
    slate:skin(0x44474b,.57),charcoal:skin(0x22262a,.62),rubber:mat(0x101215,.85,.06),
    white:mat(0xd9d6cb,.9,0,{map:cloth,bumpMap:cloth,bumpScale:.00086}),
    webbing:mat(0x313338,.92,0,{map:cloth,bumpMap:cloth,bumpScale:.00086}),
    window:mat(0x0c1014,.18,.61), brass:skin(0xa5733c,.43,.56),
    amber:flat(0xeeb879), ivory:flat(0xe5e6e0), mute:flat(0x484b4e),
    lamp:flat(new T.Color(1.61,1.46,1.28))
  };
}
export function screws(root,m,x,y,z,w,h,size=.007){
  for(const sx of [-1,1])for(const sy of [-1,1]){
    cyl(root,m.charcoal,x+sx*w/2,y+sy*h/2,z,size,.003,'z',12);
    cyl(root,m.nickel,x+sx*w/2,y+sy*h/2,z+.0017,size*.58,.002,'z',6);
  }
}
export function screen(parent,m,x,y,z,w,h,draw){
  const root=group(parent,x,y,z);
  box(root,m.rubber,0,0,-.015,w+.069,h+.067,.038,.017);
  frame(root,m.nickel,0,0,.001,w+.04,h+.035,.014,.005,.006,.001);
  frame(root,m.slate,0,0,.002,w+.012,h+.009,.01,.011,.008,.002);
  const glass=panel(root,paint(1024,Math.round(1024*h/w),(c,W,H)=>{
    const grad=c.createLinearGradient(0,0,W*.65,H);
    grad.addColorStop(0,'#1e2326');grad.addColorStop(.4,'#0b0e11');grad.addColorStop(1,'#141719');
    c.fillStyle=grad;c.fillRect(0,0,W,H);
    draw(c,W,H);
  }),0,0,.006,w,h);
  glass.material.transparent=false;
  return root;
}
export function lettering(c,t,x,y,sz,color='#d5d6d2',font='Pretendard'){
  c.fillStyle=color;c.font=sz+'px '+font;c.fillText(t,x,y);
}
export function line(c,x,y,X,Y,color='#969b9a',w=2){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=w;c.strokeStyle=color;c.stroke();
}
export function bars(c,x,y,w,h,step){
  for(let i=0;i<w;i+=step)line(c,x+i,y,x+i,y+h*(i%(5*step)===0?1:.45),'#b9bbba',3);
}
// Collapse repeated panels and fasteners into one draw per material. Moving
// leaves, emissive indicators, interaction anchors and lights stay separate.
export function batch(root){
  root.updateWorldMatrix(true,true);
  const inv=root.matrixWorld.clone().invert(), sets=new Map();
  root.traverse(o=>{
    if(!o.isMesh||o.material.transparent||Array.isArray(o.material))return;
    if(!sets.has(o.material))sets.set(o.material,[]);
    sets.get(o.material).push(o);
  });
  for(const [m,items] of sets){
    if(items.length<3)continue;
    const shapes=items.map(o=>{
      const a=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      return a.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));
    });
    const merged=mergeGeometries(shapes);
    if(merged){
      for(const o of items){o.removeFromParent();o.geometry.dispose();}
      root.add(new T.Mesh(merged,m));
    }
    for(const g of shapes)g.dispose();
  }
}
