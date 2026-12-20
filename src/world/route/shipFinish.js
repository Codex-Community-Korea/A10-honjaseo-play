import * as T from 'three';
import {box,cyl,group,pipe,paint,pi,random} from '../parts.js';
import {batch} from './surfaces.js';

// A reversible look-development layer in E's native frame. +X is the nose,
// angles go from +Z to +Y. Reuse the original livery and the same UV seam.
function radiatorSkin(original){
  const w=2048,h=1280,rand=random(1607);
  const u=x=>(x+16)*64;
  const cells=[];
  const breaks=[-11.13,-8.47,-5.29,-3.41,-2.28,1.71,5.49,7.21];
  for(let j=0;j<16;j++){
    for(let i=1;i<breaks.length;i++){
      const x=u(breaks[i-1]),dx=u(breaks[i])-x,y=80*j;
      cells.push({x,y,dx,shade:.022+rand()*.118,r:133+rand()*68,service:(j*13+i*7)%11<2,loop:i===5||i===6});
    }
  }
  const layer=type=>{
    const map=paint(w,h,c=>{
      const albedo=type===0,gloss=type===1;
      if(albedo)c.drawImage(original.map.image,0,0);
      else {c.fillStyle=gloss?'#bcbcbc':'#808080';c.fillRect(0,0,w,h);}
      for(const {x,y,dx,shade,r,service,loop} of cells){
        const pale=gloss?'rgb('+r+','+r+','+r+')':'#808080';
        c.fillStyle=albedo?'rgba(14,20,25,'+shade+')':pale;c.fillRect(x,y,dx,80);
        c.fillStyle=albedo?'#17191acc':gloss?'#eff0ee':'#282828';
        c.fillRect(x,y,dx,1.15);c.fillRect(x,y,1.36,80);
        c.fillStyle=albedo?'#e0e2e281':gloss?'#797979':'#dcdcdc';
        c.fillRect(x+2,y+1.3,dx-2,.68);c.fillRect(x+1.45,y+2,.71,78);
        // The broad faces remain uninterrupted. Fasteners and torque marks
        // concentrate around end strips and hinged service apertures.
        if(loop){
          c.fillStyle=albedo?'#12192323':gloss?'#d5d5d5':'#777777';
          for(let j=0;j<7;j++)c.fillRect(x+6,y+6+j*11,dx-12,.6);
        }
        for(let j=0;j<5;j++)for(const offset of [3.9,dx-3.9]){
          c.fillStyle=albedo?'#1b1c1b8f':gloss?'#535353':'#c7c7c7';
          c.fillRect(x+offset,y+5+17*j,1.35,1.58);
        }
        if(service){
          c.lineWidth=1.38;
          c.strokeStyle=albedo?'#21292ebe':gloss?'#999':'#303030';
          c.beginPath();c.roundRect(x+13,y+16,Math.min(49,dx-22),39,6);c.stroke();
          c.fillStyle=albedo?'#40444b':gloss?'#636363':'#a2a2a2';
          c.fillRect(x+16,y+24,2.98,7);c.fillRect(x+16,y+39,2.98,7);
          if(albedo){
            c.fillStyle='#323639';c.fillRect(x+25,y+25,17,4);c.fillRect(x+25,y+31,9,1);
            c.fillStyle='#aa7342';c.fillRect(x+25,y+35,3,3);
          }
        }
      }
      // Gentle variation over several scales. No rust or gravity drips.
      if(!albedo){
        const noise=c.getImageData(0,0,w,h),a=noise.data;
        for(let y=0;y<h;y++){
          const band=(rand()-.5)*(gloss?19:6);
          for(let x=0;x<w;x++){
            const k=(x+y*w)*4;
            const q=band+(rand()-.5)*(gloss?26:9)+
              (Math.sin(x*.083+Math.sin(y*.13))+Math.cos(y*.31-x*.042))*(gloss?5:2);
            a[k]=a[k+1]=a[k+2]=a[k]+q;
          }
        }
        c.putImageData(noise,0,0);
      }
    });
    map.flipY=false;map.wrapT=T.RepeatWrapping;
    if(type!==0)map.colorSpace=T.NoColorSpace;
    return map;
  };
  const skin=original.clone();
  skin.map=layer(0);skin.roughnessMap=layer(1);skin.bumpMap=layer(2);
  skin.bumpScale=.0052;skin.roughness=.76;skin.metalness=.109;
  skin.color.setRGB(.644,.657,.682);
  return skin;
}

// Sewn thermal jackets sit proud of the thrust collar. The edges are pulled
// tight while mid-span folds break up the long reflected line.
function blanket(root,material,mid,angle,r,len,span,seed){
  const nx=23,ny=26,g=new T.PlaneGeometry(1,1,nx,ny),p=g.attributes.position;
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=i/nx,v=j/ny,a=angle+(v-.5)*span/r;
    const edge=Math.pow(Math.max(0,Math.sin(pi*u)*Math.sin(pi*v)),.49);
    const fold=Math.sin(26*u-4*Math.sin(8*v+seed))+Math.cos(19*v-13*u+seed)+
      .53*Math.cos(35*(v+u)+4*Math.sin(12*u))+.52*Math.sin(34*v-47*u);
    const radius=r+edge*(.035+.014*fold);
    p.setXYZ(j*(nx+1)+i,mid+len*(u-.5),radius*Math.sin(a),radius*Math.cos(a));
  }
  // Rows advance in the direction of increasing angle.
  const index=g.index.array;
  for(let i=0;i<index.length;i+=3){const s=index[i];index[i]=index[i+1];index[i+1]=s;}
  g.computeVertexNormals();
  root.add(new T.Mesh(g,material));
}
function fittings(ship,m){
  const root=group(ship);
  const jacket=new T.MeshStandardMaterial({color:0x696660,roughness:.52,metalness:.72});
  const tape=new T.MeshStandardMaterial({color:0x99958b,roughness:.37,metalness:.69});
  const gasket=new T.MeshStandardMaterial({color:0x292c30,roughness:.79,metalness:.21});
  const black=new T.MeshStandardMaterial({color:0x3c4146,roughness:.48,metalness:.61});
  function tangent(x,a,r){
    const t=group(root,x,r*Math.sin(a),r*Math.cos(a));
    t.rotation.x=-a;return t;
  }
  for(let j=0;j<16;j++){
    const a=pi*j/8;
    blanket(root,jacket,-11.922,a,3.325,1.294,1.263,j*.81);
    const tail=tangent(-11.94,a,3.361);
    for(const x of [-.442,.443]){
      box(tail,gasket,x,0,.014,.117,1.208,.024);
      box(tail,tape,x,0,.036,.041,1.215,.013);
      for(const y of [-.512,.512])box(tail,black,x,y,.039,.156,.102,.049,.011);
    }
    const joint=tangent(7.214,a,3.252);
    box(joint,black,0,0,.009,.154,.226,.044,.017);
    for(const y of [-.069,.069])cyl(joint,m.nickel,0,y,.037,.031,.025,'z',6);
    const foot=tangent(-10.983,a,3.251);
    box(foot,black,.052,0,0,.372,.227,.107,.016);
    for(const y of [-.062,.062])cyl(foot,tape,.119,y,.056,.028,.033,'z',6);
    if(j%4){
      const eye=tangent(8.639,a,3.151);
      box(eye,gasket,0,0,0,1.514,.782,.041,.049);
      for(let k=-3;k<=3;k++)box(eye,black,k*.178,0,.045,.064,.716,.067,.008).rotation.y=-.39;
      for(const side of [-1,1])box(eye,tape,.747*side,0,.038,.018,.701,.039);
    }
  }
  // Pair of thermal loops on narrow service strips. Keep the original window,
  // hatch, antenna bays and solar hinge clear, including the 02 marking.
  for(const a of [-1.047,-.289,.662,1.941,3.718,5.026]){
    const rack=tangent(-7.171,a,3.219);
    box(rack,gasket,0,0,.007,7.448,.266,.049,.021);
    for(const s of [-1,1]){
      pipe(rack,s===1?tape:black,.039,[[-3.617,.073*s,.006],[-3.491,.073*s,.093],[-2.964,.073*s,.108],[2.996,.073*s,.108],[3.483,.073*s,.097],[3.636,.073*s,0]]);
    }
    for(let k=-3;k<=3;k++){
      box(rack,black,k*1.055,0,.126,.069,.298,.067,.012);
      for(const s of [-1,1])cyl(rack,tape,k*1.055,.117*s,.163,.021,.019,'z',6);
    }
    for(const x of [-3.49,3.49])box(rack,m.slate,x,0,.068,.328,.401,.154,.046);
  }
  for(const a of [-.577,.812,2.591,3.992]){
    const panel=tangent(3.57,a,3.217);
    box(panel,gasket,0,0,0,1.142,.764,.066,.104);
    box(panel,m.titanium,0,0,.039,1.079,.711,.063,.085);
    box(panel,black,.14,0,.071,.459,.419,.048,.061);
    for(const s of [-1,1]){
      box(panel,tape,-.476,s*.166,.072,.104,.17,.074,.016);
      for(const x of [-.341,.446])cyl(panel,gasket,x,.272*s,.078,.025,.015,'z',6);
    }
    for(let i=0;i<5;i++)box(panel,m.slate,.013+.063*i,0,.104,.021,.301,.033);
  }
  // Narrow service bands at structural transitions rather than a tiled hull.
  for(const [x,r,width] of [[-8.47,3.215,.047],[-5.29,3.217,.068],[-3.41,3.228,.108],
    [-2.28,3.212,.042],[1.71,3.216,.058],[5.49,3.214,.047],[11.633,3.199,.057]]){
    cyl(root,gasket,x,0,0,r,width,'x',96);
    cyl(root,tape,x+.42*width,0,0,r+.006,width*.19,'x',96);
  }
  batch(root);
  root.name='B-thermal-review';
  return root;
}

export function shipFinish(ship,m){
  const hull=ship.getObjectByName('hull'),base=hull.material;
  const variant=base.map(material=>{
    if(material.name==='skin')return radiatorSkin(material);
    const mat=material.clone();
    if(mat.name==='bell'||mat.name==='lip'){
      mat.color.set(mat.name==='bell'?0x615855:0x90847d);
      mat.roughness=mat.name==='bell'?.565:.39;
    }
    if(mat.name==='window'){mat.roughness=.128;mat.envMapIntensity=3.15;}
    return mat;
  });
  const hardware=fittings(ship,m);
  const extra=new Map();
  hardware.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=o.receiveShadow=true;
    const src=o.material;
    if(!extra.has(src)){
      const tmp=Object.values(m).includes(src)?src.clone():src;
      tmp.envMap=base[0].envMap;tmp.envMapIntensity=.79;
      extra.set(src,tmp);
    }
    o.material=extra.get(src);
  });
  const toggle=enabled=>{
    hull.material=enabled?variant:base;
    hardware.visible=enabled;
  };
  toggle.dispose=()=>{
    toggle(false);
    hardware.removeFromParent();
    hardware.traverse(o=>o.geometry?.dispose());
    for(const mat of extra.values())mat.dispose();
    for(const mat of variant){
      if(mat.name==='skin'){mat.map.dispose();mat.bumpMap.dispose();mat.roughnessMap.dispose();}
      mat.dispose();
    }
  };
  return toggle;
}
