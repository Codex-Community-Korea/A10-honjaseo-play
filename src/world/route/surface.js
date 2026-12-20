import * as T from 'three';
import {paint,flat,random,mesh,pi,box,group,pipe,cyl,frame,label} from '../parts.js';
import {regolith,breccia} from './regolith.js';
import {batch} from './surfaces.js';
import {ground,airZ,startX,endX} from './layout.mjs';

// Keep the work site flush with the walking plane, moving large relief to the
// perimeter. In sunlight distant crater rims and small foreground rocks read at
// different scales; no atmosphere or coloured ambient fog.
export function lunarSite(root,m,dark=false){
  const field=group(root,0,ground,0);
  const rnd=random(1657);
  const map=dark?regolith():paint(1024,1024,(c,w,h)=>{
    const pixels=c.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const d=Math.sin(x*pi/512),e=Math.sin(y*pi/512);
      const gray=112+rnd()*96+11*Math.sin(7*d+2*e)+13*Math.cos(e*5+d*4.8)
        +6*Math.sin(22*d-12*e)+8*Math.cos(e*81+d*69);
      pixels.data.set([gray,gray,gray,255],4*(x+w*y));
    }
    c.putImageData(pixels,0,0);
    for(let i=0;i<22700;i++){
      const x=rnd()*w,y=rnd()*h,r=.28+rnd()**9*3.6;
      c.fillStyle='#07070aa6';c.beginPath();c.ellipse(x-r,y+.6*r,r*1.62,r,-.37,0,pi*2);c.fill();
      c.fillStyle='#eeeae59a';c.beginPath();c.ellipse(x+.39*r,y,r*.77,r*.74,0,0,pi*2);c.fill();
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(1,1);map.anisotropy=8;
  const n=338,plane=new T.PlaneGeometry(1,1,n,n),p=plane.attributes.position;
  const colours=[];
  const craters=Array.from({length:80},()=>[rnd()*196-98,rnd()*194-116,1.65+rnd()**2*14]);
  for(let k=0;k<p.count;k++){
    const u=p.getX(k)*2,v=-p.getY(k)*2;
    const x=64*u+132*u**7,z=-23+81*v+122*v**7;
    const boundary=Math.max(0,Math.abs(x)-28,Math.abs(z+23)-39);
    const ridge=Math.min(1,boundary/83),rough= Math.min(1,boundary*.086);
    let y=rough*(.24*Math.sin(x*.47+z*.1)+.28*(rnd()-.45))+
      ridge*(3+3.7*Math.sin(.049*x+.016*z)+1.42*Math.sin(z*.15+x*.13)+rnd()*.58);
    for(const [a,b,r] of craters){
      const d=((x-a)**2+(z-b)**2)/(r*r);
      if(d<1.55)y+=rough*r*(d<1?.29*d-.21:.08*(1.55-d)/.55);
    }
    if(dark)y*=.81;
    const flank=Math.max(0,Math.min(1,Math.max(Math.abs(x)-12,z-9,-z-55)*.18));
    y+=flank*(.16*Math.sin(x*.53+z*.62)+.11*Math.cos(x*.82-z*.44));
    if(dark){
      const work=Math.max(Math.abs(x)-13,z-8,-z-54);
      const edge=Math.max(0,Math.min(1,work/6));
      y+=edge*(.044*Math.sin(x*2-z)+.059*(rnd()-.5));
    }
    p.setXYZ(k,x,y,z);
    plane.attributes.uv.setXY(k,x*.083+.034*Math.sin(z*.683+x*.22),z*.083+.048*Math.sin(x*.69-z*.11));
    const g=.398+.146*rnd()+.073*Math.sin(x*.324+z*.18)+.042*Math.sin(x*.592-z*.594);
    const edge=Math.min(1,Math.hypot(x-10,z+51.5)/6.92,Math.hypot(x+12,z+37.35)/1.59,Math.hypot(x-10.5,z+34)/1.38);
    const ao=(.47+.53*edge)*(dark?.76:1);
    colours.push(ao*g,ao*g,ao*g*1.017);
  }
  plane.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  plane.computeVertexNormals();
  const terrain=mesh(field,plane,new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:dark?.021:.029,vertexColors:true,roughness:.97,metalness:0}));
  if(dark){
    terrain.material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 rotated = mat2(.863,.505,-.505,.863)*vMapUv;
        float basalt=texture2D(map,rotated*.41).r;
        float fines=texture2D(map,rotated*2.94).r;
        diffuseColor.rgb*=clamp(.963+1.48*(basalt-.282)+1.25*(fines-.282),.51,1.49);
      `);
    };
    terrain.material.bumpScale=.051;
  }
  terrain.receiveShadow=true;
  const rocks=new T.InstancedMesh(dark?breccia():new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.98,...(dark?{map,bumpMap:map,bumpScale:.008}:null)}),2590);
  const obj=new T.Object3D();
  for(let i=0;i<rocks.count;i++){
    const x=rnd()*61-30,z=-64+rnd()*81;
    const r=.012+.122*rnd()**6+(Math.abs(x)>15?.55*rnd()**5:0);
    const rough=Math.min(1,Math.max(0,Math.max(Math.abs(x)-12,z-9,-z-55)*.18));
    const dust=rough*(.16*Math.sin(x*.53+z*.62)+.11*Math.cos(x*.82-z*.44));
    obj.position.set(x,dark?dust-r*.2:-.12*r,z);
    obj.scale.set(r*1.24,r*(.3+rnd()*.52),r*.91);
    obj.rotation.set(.41*rnd(),pi*rnd(),.52*rnd());
    if(dark&&i%2)obj.rotation.y+=pi;
    obj.updateMatrix();rocks.setMatrixAt(i,obj.matrix);
    rocks.setColorAt(i,new T.Color().setScalar(.064+.29*rnd()));
  }
  rocks.castShadow=rocks.receiveShadow=true;field.add(rocks);
  // Alternating left and right heel marks. The curve goes around the landing
  // platform, so footsteps can be followed in reverse without aiming at a wall.
  const trail=new T.CatmullRomCurve3([[9.74,6.98],[10.53,5.54],[6.34,-.87],
    [1.91,-7.7],[-6.98,-21.05],[-10.2,-29.9],[-11.91,-35.87]].map(([x,z])=>new T.Vector3(x,0,z)));
  const footprint=paint(128,256,c=>{
    c.fillStyle='#29292afb';c.beginPath();c.roundRect(12,5,104,244,42);c.fill();
    for(let i=0;i<11;i++){
      const y=i*21+17,a=i===0||i===10?31:17;
      c.fillStyle='#18181bbc';c.fillRect(a,y,128-2*a,12);
      c.fillStyle='#898785cd';c.fillRect(a,y,128-2*a,3);
    }
    c.fillStyle='#afaca9a4';c.fillRect(58,11,10,228);
  });
  const stamp=dark?new T.MeshStandardMaterial({map:footprint,bumpMap:footprint,bumpScale:.006,roughness:1,transparent:true,depthWrite:false,opacity:.96}):flat(0xffffff,{map:footprint,transparent:true,depthWrite:false});
  const steps=new T.InstancedMesh(new T.PlaneGeometry(.219,.419),stamp,73);
  steps.receiveShadow=dark;
  for(let i=0;i<steps.count;i++){
    const pos=trail.getPointAt(i/72),dir=trail.getTangentAt(i/72),s=i%2?1:-1;
    obj.position.set(pos.x+.12*s,.006,pos.z+dir.x*.1*s);
    obj.rotation.set(-pi/2,Math.atan2(-dir.x,-dir.z)+s*.11,0,'YXZ');
    obj.scale.setScalar(1);obj.updateMatrix();steps.setMatrixAt(i,obj.matrix);
  }
  steps.name='footprints';
  field.add(steps);
  return field;
}

export function accessDeck(root,m,dark=false){
  const stairs=group(root,0,0,airZ);
  box(stairs,m.slate,2.382,-.095,0,1.98,.19,1.93,.036);
  const count=20,dx=(endX-startX)/count,dy=ground/count;
  for(let i=0;i<count;i++){
    const x=startX+dx*(i+.5),y=dy*(i+.42);
    box(stairs,m.slate,x,y-.037,0,dx+.012,.077,1.649,.014);
    box(stairs,m.nickel,x+.12,y-.009,0,.046,.024,1.636,.004);
    for(let j=0;j<4;j++)box(stairs,m.rubber,x-.105+j*.049,y+.002,0,.018,.008,1.39);
    if(i%4===0)for(const s of [-1,1])box(stairs,m.amber,x+.126,y+.006,s*.712,.023,.009,.124);
  }
  for(const s of [-1,1]){
    for(const y of [-.132,.526,1.014]){
      pipe(stairs,y<0?m.charcoal:m.nickel,y<0?.093:.029,[[1.62,y,.835*s],[3.16,y,.835*s],
        [3.49,y-.1,.835*s],[8.88,ground+y+.127,.835*s],[9.17,ground+y,.835*s]]);
    }
    for(const [x,y] of [[1.858,0],[3.19,0],[5.21,-1.16],[7.13,-2.37],[9.09,ground]]){
      cyl(stairs,m.charcoal,x,y+.46,s*.835,.041,1.154,'y');
      cyl(stairs,m.nickel,x,y+.976,s*.835,.05,.135,'y');
    }
    box(stairs,m.slate,2.89,ground*.5,s*.786,.129,-ground,.139,.012);
    box(stairs,m.titanium,2.89,ground+.063,s*.786,.54,.134,.54,.037);
    box(stairs,m.lamp,1.725,1.79,s*.749,.061,.421,.033,.012);
  }
  if(dark){
    label(stairs,'AIRLOCK     02',3.375,-.091,0,.81,.12).rotation.y=pi/2;
    batch(stairs);
    return stairs;
  }
  // Only the backing of the access bay is modelled. E owns the actual vehicle.
  box(stairs,m.charcoal,0,ground*.5,-3.75,3.024,-ground,10.27,.069);
  for(let j=0;j<8;j++){
    box(stairs,m.slate,1.512,ground*.5,1.04-j*1.285,.114,-ground-.28,1.256,.036);
    for(const s of [-1,1])box(stairs,m.titanium,1.591,-.296,s*.438+1.04-j*1.285,.04,.069,.186,.013);
  }
  label(stairs,'AIRLOCK     02',3.375,-.091,0,.81,.12).rotation.y=pi/2;
  batch(stairs);
  return stairs;
}
