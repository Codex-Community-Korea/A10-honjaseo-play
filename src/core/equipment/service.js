import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, cyl, group, mat, mesh, paint, random } from '../../world/parts.js';

// Work in mm relative to the mounting wall. The final, batched model uses metres.
const tau=Math.PI*2;
const up=new T.Vector3(0,1,0);

function finish(woven) {
  const n=256, pixels=new Uint8Array(n*n*4), rng=random(217);
  for(let y=0;y<n;y++) {
    const line=9*rng();
    for(let x=0;x<n;x++){
      const twist=((x+y)&8)?x-y:x+y;
      const v=woven ? 196+38*Math.sin(twist*tau/8)+18*rng() :
        221+line+18*rng()+5*Math.cos(.049*x+.95*y);
      pixels.set([v,v,v,255],(y*n+x)*4);
    }
  }
  const tex=new T.DataTexture(pixels,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.colorSpace=T.SRGBColorSpace;
  tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;
  tex.anisotropy=4;
  tex.needsUpdate=true;
  return tex;
}

function finishes(){
  const grain=finish(false), yarn=finish(true);
  const metal=(color,rough,amount)=>mat(color,rough,amount,{
    map:grain,bumpMap:grain,bumpScale:.00009
  });
  return {
    chassis:metal(0x878988,.48,.53), trim:metal(0xaeb1ad,.38,.65),
    collar:metal(0x515759,.37,.62), base:metal(0x33393c,.62,.37),
    nickel:mat(0xbec1bd,.29,.81), seal:mat(0x101114,.79,.02),
    sheath:mat(0x292a2b,.58,.07), insulator:mat(0xbbbaad,.64,.09),
    cloth:mat(0x585953,.86,.02,{map:yarn,bumpMap:yarn,bumpScale:.0004}),
    braid:mat(0x343637,.7,.21,{map:yarn,bumpMap:yarn,bumpScale:.0003}),
    blue:mat(0x365d6f,.56,.22), oxide:mat(0x915132,.58,.21)
  };
}

// One silkscreen atlas. Lettering is diffuse, never a lit display.
function markings(parent) {
  if (typeof document==='undefined') return;
  const entries=[];
  function plate(x,y,z,w,h,title,sub='') {
    entries.push({x,y,z,w,h,title,sub});
  }
  plate(-56,473,125.4,146,56,'COMM  /  02','UHF   TRANSCEIVER    •    S/N 074');
  plate(-46,349,123.3,117,14,'RF  DISTRIBUTION');
  plate(-65,-207,104.4,140,19,'PATCH   /   CABIN');
  plate(-44,-360,106.4,139,17,'COOLANT   MANIFOLD');
  plate(-98,-498,106.4,54,14,'SUPPLY S1');
  plate(-5,-498,106.4,54,14,'RETURN R1');
  for(const [i,x] of [-114,-46,23,92].entries()){
    plate(x,253,123.3,41,12,['J1  RF','J2  AUX','J3  BUS','J4  PWR'][i]);
    plate(x,-165,104.4,34,10,'P'+(i+1));
  }
  const map=paint(1024,1024,ctx=>{
    const rng=random(81);
    entries.forEach(({title,sub,h,w:span},i)=>{
      const x=(i%2)*512,y=(i>>1)*128;
      ctx.fillStyle='#25282a';
      ctx.fillRect(x,y,512,128);
      ctx.fillStyle='#cccabf';
      ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.font='bold '+Math.min(105,Math.round(420*h/span))+'px Consolas, monospace';
      ctx.fillText(title,x+256,y+(sub?43:66),462);
      if(sub) {
        ctx.font='bold 22px Consolas, monospace';
        ctx.fillText(sub,x+256,y+99,460);
      }
      ctx.fillStyle='rgba(33,31,29,.46)';
      for(let k=0;k<205;k++) ctx.fillRect(x+rng()*512,y+rng()*128,rng()*5,1);
    });
  });
  const ink=mat(0xf2f0e4,.69,.11,{map});
  entries.forEach(({x,y,z,w,h},i)=>{
    const geo=new T.PlaneGeometry(w,h), uv=geo.attributes.uv;
    for(let k=0;k<uv.count;k++){
      uv.setXY(k,(i%2+.01+.98*uv.getX(k))*.5,1-((i>>1)+.02+.96*(1-uv.getY(k)))/8);
    }
    mesh(parent,geo,ink,x,y,z);
  });
}

function screw(g,m,x,y,z,r=4) {
  cyl(g,m.seal,x,y,z,r*1.37,1.2,'z',16);
  cyl(g,m.nickel,x,y,z+1,r,1.6,'z',16);
  cyl(g,m.seal,x,y,z+1.85,r*.49,.45,'z',6).rotation.y=(x*y)%1;
}

function cable(g,material,r,points){
  const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
  const geo=new T.TubeGeometry(path,points.length*6,r,r>10?18:12);
  const uv=geo.attributes.uv, length=path.getLength();
  for(let k=0;k<uv.count;k++) uv.setX(k,uv.getX(k)*length/(tau*r));
  mesh(g,geo,material);
  return path;
}

function band(g,m,path,t,r,length) {
  const center=path.getPointAt(t);
  const ferrule=cyl(g,m,center.x,center.y,center.z,r,length,'y',24);
  ferrule.quaternion.setFromUnitVectors(up,path.getTangentAt(t));
}

// Flange, keyed barrel, captive lock ring, then a tapered strain relief.
function jack(root,m,x,y,z,r,code,fluid=false) {
  const g=group(root,x,y,z);
  box(g,m.seal,0,0,1,r*2.58,r*2.58,4,1.6);
  box(g,m.collar,0,0,4,r*2.48,r*2.48,4,1.6);
  for(const i of [-1,1]) for(const j of [-1,1]) screw(g,m,i*r,j*r,6,r*.116);
  cyl(g,m.nickel,0,0,9,r*1.08,7,'z',6);
  cyl(g,m.seal,0,0,14,r*.89,4);
  cyl(g,m.trim,0,0,18,r,5);
  cyl(g,m.collar,0,0,26,r*.98,13);
  for(let i=0;i<24;i++){
    const a=i*tau/24, radius=r*1.002;
    box(g,m.trim,Math.cos(a)*radius,Math.sin(a)*radius,26,1.7,r*.086,10).rotation.z=a;
  }
  cyl(g,m.nickel,0,0,33,r,3);
  cyl(g,code,0,0,36,r*.89,4);
  cyl(g,m.collar,0,0,40,r*.79,5);
  box(g,m.insulator,0,r*.975,25,3,2.8,15);
  if(fluid) {
    cyl(g,m.trim,0,0,48,r*.67,12,'z',8);
    cyl(g,m.seal,0,0,55,r*.55,5);
    // Keeper pivots on two side lugs. The grip clears the hose.
    for(const s of [-1,1]) {
      box(g,m.collar,r*s,-2,19,9,25,19,2);
      cyl(g,m.nickel,r*s,0,28,5,6,'z',12);
      box(g,m.trim,r*s,17,23,6,47,6,2);
    }
    box(g,m.trim,0,39,23,2*r+6,7,7,2);
  } else {
    cyl(g,m.sheath,0,0,44,r*.65,7);
    for(let k=0;k<4;k++) cyl(g,m.seal,0,0,47+k*2.6,r*(.67-.061*k),2,'z',20);
  }
}

function shell(root,m,y,h,depth) {
  const x=-46;
  // Four ears transfer the box load to the transverse channels.
  for(const s of [-1,1]){
    const cy=y+s*(h*.5-31);
    box(root,m.collar,0,cy,29,548,37,22,3);
    for(const cx of [-249,157]){
      box(root,m.seal,cx,cy,43,31,36,6,2);
      box(root,m.chassis,cx,cy,47,34,32,5,2);
      screw(root,m,cx,cy,50,6);
    }
  }
  box(root,m.base,x,y,(depth+28)/2,386,h,depth-51,6);
  box(root,m.collar,x,y,depth-13,390,h+2,9,3);
  box(root,m.seal,x,y,depth-8,386,h-2,5,2);
  box(root,m.chassis,x,y,depth-3,383,h-4,6,2.6);
  for(const s of [-1,1]) {
    for(const edge of [-1,1]) screw(root,m,x+edge*178,y+s*(h*.5-15),depth);
    screw(root,m,x+s*178,y,depth);
  }
}

function radio(root,m){
  shell(root,m,360,404,123);
  shell(root,m,-145,184,104);
  box(root,m.collar,-56,473,124,157,65,2.5,1);
  for(const x of [-129,17]) for(const y of [446,500]) screw(root,m,x,y,125,1.9);
  // Shielded cooling grille with angled metal vanes over dark recesses.
  box(root,m.seal,80,443,124,75,150,3,1);
  for(let k=0;k<14;k++){
    box(root,m.collar,80,377+k*10,127,68,5,7,1).rotation.x=-.45;
  }
  for(const x of [43,117]) box(root,m.trim,x,443,127,3,150,6,1);
  for(let j=0;j<5;j++){
    const y=384+j*8;
    box(root,m.collar,-56,y,124,145,1.8,3);
  }
  // A flattened handhold with a 154 mm free grip and 50 mm finger clearance.
  for(const y of [304,489]){
    box(root,m.seal,-184,y,125,53,47,5,2);
    box(root,m.trim,-184,y,131,50,44,10,3);
    box(root,m.collar,-184,y,160,33,30,58,5);
    for(const s of [-1,1]) screw(root,m,-184+s*19,y,136,3);
  }
  box(root,m.trim,-184,396.5,184,39,216,22,8);
  box(root,m.sheath,-184,396.5,184,40,154,23,9);
  for(const y of [317,476]) box(root,m.collar,-184,y,184,41,5,24,2);

  const ports=[[-114,14,6,m.insulator],[-46,14,6,m.insulator],[23,17,7.8,m.blue],[92,21,9.3,m.oxide]];
  for(const [i,[x,r,d,code]] of ports.entries()){
    jack(root,m,x,205,123,r,code);
    jack(root,m,x,-116,104,r,code);
    const dx=[-29,-24,13,14][i];
    const wire=cable(root,[m.insulator,m.sheath,m.braid,m.cloth][i],d,[
      [x,205,176],[x,202,191],[x+dx*.22,182,204],[x+dx*.67,108,188],
      [x+dx,25,151],[x+dx*.87,-35,155],[x+dx*.35,-98,184],[x,-116,175],[x,-116,157]
    ]);
    for(const t of [.16,.83]) band(root,code,wire,t,d+1.1,11);
    band(root,m.seal,wire,.195,d+.8,3);
  }
  // A stand-off crossbar carries the load of the patch leads.
  box(root,m.base,-34,26,80,354,23,116,3);
  box(root,m.seal,-34,26,141,354,19,8,2);
  for(const x of [-143,-70,36,106]){
    box(root,m.collar,x,26,149,46,13,22,3);
    box(root,m.trim,x,26,160,45,10,4,1.8);
    for(const s of [-1,1]) screw(root,m,x+s*17,26,162,2.5);
  }
}

function cooling(root,m) {
  shell(root,m,-438,216,106);
  for(const [x,code] of [[-145,m.blue],[42,m.oxide]]) {
    jack(root,m,x,-423,106,30,code,true);
    const pipe=cable(root,m.cloth,16,[
      [x,-423,159],[x,-425,180],[x,-443,198],[x,-477,195],
      [x,-548,153],[x,-586,107],[x,-614,90]
    ]);
    band(root,m.nickel,pipe,.05,18,18);
    band(root,code,pipe,.47,16.7,12);
    band(root,m.collar,pipe,.62,17,9);
    band(root,m.trim,pipe,.956,18,23);
    cyl(root,m.collar,x,-616,90,23,20,'y',8);
    cyl(root,m.nickel,x,-607,90,21,5,'y');
  }
  box(root,m.base,-46,-634,73,389,32,106,5);
  box(root,m.trim,-46,-633,127,375,20,3,1);
  for(const x of [-217,-47,125]) screw(root,m,x,-633,129);
}

function trunk(root,m) {
  // The cable tray runs past the replaceable boxes. Each end is supported.
  for(const y of [-626,626]){
    box(root,m.collar,218,y,64,109,43,90,5);
    for(const x of [177,259]) screw(root,m,x,y,109);
  }
  const conductors=[[187,75,12,m.braid],[213,73,9,m.sheath],[234,74,7,m.insulator],
    [250,75,6,m.sheath],[227,89,4,m.blue],[216,88,4,m.insulator],[243,87,4,m.sheath]];
  for(const [i,[x,z,r,material]] of conductors.entries()){
    const wire=cable(root,material,r,[
      [x,610,z],[x,561,z],[x+3,394,z+1],[x,221,z],
      [x-1,43,z+2],[x+2,-120,z],[x,-272,z],[x+3,-421,z+3],[x,-601,z],[x,-611,z]
    ]);
    for(const y of [-601,601]) cyl(root,m.collar,x,y,z,r+1.7,17,'y',16);
    if(i<4) for(const t of [.086,.901]) band(root,m.insulator,wire,t,r+.45,16);
  }
  for(const y of [491,222,-31,-280,-522]){
    box(root,m.base,220,y,41,117,32,42,4);
    box(root,m.seal,220,y,79,91,17,38,4);
    for(const x of [168,271]) {
      box(root,m.collar,x,y,78,15,18,40,3);
      screw(root,m,x,y,101,4);
    }
    box(root,m.trim,219.5,y,99,117,16,4,1.7);
  }
  for(const y of [354,75,-159,-413]){
    box(root,m.insulator,222,y,81,80,4,32,1.9);
    box(root,m.cloth,240,y,98,8,6,6,1.7);
  }
}

export function serviceRack() {
  const root=new T.Group(), result=new T.Group(), m=finishes();
  result.name='Service rack / cabin radio';
  box(root,m.base,0,0,10,604,1360,20,8);
  for(const s of [-1,1]){
    box(root,m.seal,s*283,0,22,34,1321,7,3);
    box(root,m.collar,s*284,0,39,28,1320,29,4);
    box(root,m.trim,s*293,0,54,5,1316,3,1);
    for(let j=-4;j<=4;j++) screw(root,m,s*282,j*155,54,5);
    box(root,m.chassis,0,s*658,38,537,19,32,3);
  }
  radio(root,m);
  cooling(root,m);
  trunk(root,m);
  markings(root);
  // Freeze this independent review model once. No animation or gameplay state.
  root.updateMatrixWorld(true);
  const buckets=new Map();
  root.traverse(o=>{
    if(!o.isMesh) return;
    const g=o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    g.applyMatrix4(o.matrixWorld);
    if(!buckets.has(o.material)) buckets.set(o.material,[]);
    buckets.get(o.material).push(g);
  });
  for(const [material,pieces] of buckets){
    const geometry=mergeGeometries(pieces).scale(.001,.001,.001);
    const part=mesh(result,geometry,material);
    part.castShadow=part.receiveShadow=true;
  }
  return result;
}
