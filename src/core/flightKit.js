import * as T from 'three';
import { group, mesh, box, cyl, mat, label, pipe, random, paint } from '../world/parts.js';

// A woven insulation cover, cut in gores. Shape and stitches are in metres.
function weave() {
  const rng=random(8612);
  const tex=paint(512,512,(c,w,h)=>{
    const pixels=c.createImageData(w,h);
    for(let i=0;i<w*h;i++){
      const x=i%w,y=i>>9;
      const cross=((x>>2)+(y>>2))%2;
      const thread=Math.sin((cross?x:y)*Math.PI*.5);
      const v=201+thread*21+rng()*34+7*Math.sin(x*.29+y*.18);
      pixels.data.set([v,v,v,255],4*i);
    }
    c.putImageData(pixels,0,0);
  });
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.repeat.set(4.3,2.1);
  return tex;
}

function cover(panel, textile, tape) {
  // The cloth bunches by the retaining band and over the temple hinge.
  function point(a,b,out=0) {
    const tension=Math.sin(a*15+b*3+.45*Math.cos(b*13));
    const crease=Math.sin(7*a-19*b+1.6*Math.sin(9*a))*.0021+
      Math.sin(31*a+17*b+Math.cos(23*b))*.0014;
    const fold=.0037*tension+.0022*Math.sin(29*b+tension*1.2)+crease;
    const d=out+fold*T.MathUtils.smoothstep(b,.02,.68)+.007*Math.exp(-Math.pow((b-2.14)/.17,2));
    return [-(.213+d)*Math.sin(a)*Math.sin(b),.006+(.228+d)*Math.cos(b),
      .003-(.238+d)*Math.cos(a)*Math.sin(b)];
  }
  const geo=new T.PlaneGeometry(1,1,144,80);
  const p=geo.attributes.position;
  const start=1.202, end=2*Math.PI-start;
  for(let i=0;i<p.count;i++) {
    const a=start+(end-start)*(i%145)/144;
    const b=.018+2.45*Math.floor(i/145)/80;
    p.setXYZ(i,...point(a,b));
  }
  geo.computeVertexNormals();
  textile.side=T.DoubleSide;
  mesh(panel,geo,textile);
  for(const a of [start+.016,1.9,2.6,3.68,end-.016]) {
    const line=Array.from({length:34},(_,i)=>point(a,.085+.07*i,.001));
    pipe(panel,tape,.0027,line);
  }
  for(const b of [2.13,2.19]) {
    const line=Array.from({length:64},(_,i)=>point(start+(end-start)*i/63,b,.001));
    pipe(panel,tape,.0026,line);
  }
}

function lensWear() {
  const rng=random(211);
  // Deposits gather near the gasket, away from the middle of the eye line.
  const tex=paint(1024,512,(c,w,h)=>{
    c.fillStyle='#555'; c.fillRect(0,0,w,h);
    for(let i=0;i<6000;i++) {
      const x=w*rng(), y=h*rng(), d=Math.min(x,y,w-x,h-y);
      if(rng()>.07+Math.exp(-d/52)) continue;
      c.fillStyle='rgba(255,255,255,'+(.29+rng()*.64)+')';
      c.fillRect(x,y,rng()*3,rng()*3);
    }
    for(let i=0;i<115;i++) {
      const x=w*rng(),y=h*rng();
      c.strokeStyle='rgba(245,245,245,'+(.26+rng()*.42)+')';
      c.beginPath(); c.moveTo(x,y);
      c.lineTo(x+2+49*rng(),y+24*rng()-12); c.stroke();
    }
  });
  tex.colorSpace=T.NoColorSpace;
  return tex;
}

// Fabric gathers under the upper arm band. Keep the patch and joint in
// place, and gather only the free cloth between the attachment points.
function pressureSleeve(shoulder) {
  const g=new T.SphereGeometry(1,108,84);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    const a=Math.atan2(x,z);
    const free=T.MathUtils.smoothstep(y,-.37,.16)*(1-T.MathUtils.smoothstep(y,.72,1));
    const s=17*y+4*a+1.2*Math.sin(7*a+y*4);
    const d=1+free*(.023*Math.sin(s)+.014*Math.sin(s*2+2.4*a+4*y)+.021*Math.sin(11*a-5*y));
    p.setXYZ(i,x*d,y,z*d);
  }
  g.computeVertexNormals();
  const original=shoulder.geometry;
  return enabled=>{shoulder.geometry=enabled ? g : original;};
}

export function flightKit(scene) {
  let visor;
  scene.traverse(o=>{
    if(o.geometry?.type==='SphereGeometry' && o.material?.metalness>.85 &&
       o.material.roughness<.16) visor=o;
  });
  if(!visor) return ()=>{};
  const head=visor.parent;
  const kit=group(head);
  const folds=[];
  head.parent.traverse(o=>{
    if(o.geometry?.type==='SphereGeometry' && o.scale.y===.153 && o.scale.x===.107) {
      folds.push(pressureSleeve(o));
    }
  });
  const fabric=weave();
  const coverMat=mat(0xaaa799,.84,.02,{map:fabric,bumpMap:fabric,bumpScale:.00054});
  const hem=mat(0x9c9a8a,.79,.06);
  const steel=mat(0x98978d,.35,.74);
  const rubber=mat(0x141417,.71,.06);
  const enamel=mat(0xb2aea1,.44,.31);
  const copper=mat(0x9f5829,.43,.61);
  cover(kit,coverMat,hem);
  // Independent, hinged inspection light and its short strain-relieved lead.
  const mount=group(kit,-.171,.133,-.018);
  mount.rotation.z=-.62;
  box(mount,rubber,0,0,0,.033,.091,.164,.009);
  box(mount,steel,-.015,0,0,.022,.084,.161,.006);
  box(mount,enamel,-.033,.008,0,.035,.072,.138,.007);
  box(mount,rubber,-.033,.008,-.071,.041,.06,.012,.004);
  for(const y of [-.006,.02]){
    cyl(mount,steel,-.033,y,-.08,.012,.008);
    cyl(mount,rubber,-.033,y,-.085,.009,.006);
  }
  const flap=group(mount,-.052,.008,0);
  flap.rotation.y=-Math.PI/2;
  box(flap,steel,0,0,0,.108,.054,.005,.003);
  box(flap,enamel,0,0,.004,.094,.044,.005,.002);
  label(flap,'HL   02',-.003,0,.007,.056,.015,'#282622');
  for(const s of [-1,1]){
    cyl(flap,rubber,s*.047,.016,.005,.0035,.007,'z',6);
    cyl(flap,rubber,s*.047,-.016,.005,.0035,.007,'z',6);
  }
  cyl(mount,rubber,-.033,.004,.077,.018,.027);
  cyl(mount,copper,-.033,.004,.087,.015,.011,'z',8);
  pipe(kit,rubber,.0068,[[-.202,.153,.069],[-.184,.167,.109],[-.15,.136,.169],[-.096,.088,.214],[-.078,.008,.227]]);
  // A lever, steel axle and indexing marks around the sliding sunshade.
  const boss=group(kit,-.26,0,.018);
  boss.rotation.y=-Math.PI/2;
  for(let i=0;i<3;i++) cyl(boss,[rubber,steel,rubber][i],0,0,.006*i,.042-i*.005,.009,'z',i===1?12:36);
  box(boss,enamel,-.025,.004,.02,.106,.029,.014,.005).rotation.z=-.27;
  cyl(boss,steel,0,0,.031,.013,.009,'z',6);
  cyl(boss,rubber,0,0,.036,.006,.002,'z',6);
  for(const s of [-1,1]) {
    box(boss,steel,.033*s,-.041,.002,.014,.024,.01,.003);
    cyl(boss,rubber,.033*s,-.041,.009,.004,.005,'z',6);
  }
  const neck=group(head.parent,0,-.21,0);
  for(const a of [.58,1.24,1.97,2.76,3.56,4.36,5.26]){
    const lock=group(neck,-.193*Math.sin(a),0,-.193*Math.cos(a));
    lock.rotation.y=a+Math.PI;
    box(lock,rubber,0,0,0,.055,.065,.017,.006);
    box(lock,steel,0,0,.012,.047,.05,.011,.004);
    box(lock,copper,0,.008,.02,.033,.016,.007,.002);
    cyl(lock,rubber,0,-.01,.02,.005,.007,'z',6);
  }
  kit.traverse(o=>{if(o.isMesh && !o.material.transparent) o.castShadow=o.receiveShadow=true;});
  const old=visor.material;
  const plate=new T.MeshPhysicalMaterial({
    color:0x8b704b, roughness:.181, roughnessMap:lensWear(), metalness:.94,
    clearcoat:.52, clearcoatRoughness:.063, envMapIntensity:3.35
  });
  // Do not double the rectangular fill lights as bright white slabs on
  // top of the visor's own reflection of the console and window aperture.
  plate.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',
      '#include <lights_fragment_end>\nreflectedLight.directSpecular *= 0.09;');
  };
  kit.visible=neck.visible=false;
  return (enabled,env)=>{
    kit.visible=neck.visible=enabled;
    for(const fold of folds) fold(enabled);
    plate.envMap=env;
    visor.material=enabled ? plate : old;
  };
}
