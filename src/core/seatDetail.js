import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, cyl, group, mat, mesh, pipe } from '../world/parts.js';

// The narrow visible edge is the inboard (-X) side of the right seat.
// NASA Commercial Crew Press Kit p.26: broad dark restraint over a soft suit.
// Weave, twin lockstitch and a box-X reinforcement, all in webbing UV space.
function webbing() {
  const w=128,h=512, pixels=new Uint8Array(w*h*4);
  for (let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const edge=Math.min(x,w-1-x);
    const thread=(edge>=8 && edge<11 || edge>=16 && edge<19) && y%16<11;
    const tack=y>32 && y<126 && edge>17 &&
      (Math.abs(edge-17-Math.min(y-32,126-y))<2 || y<36 || y>122);
    const warp=38+((x+2*(y>>2))%5)*5+((y>>1)%2)*9;
    const v=thread||tack ? 164 : edge<5 ? 30 : warp;
    pixels.set([v,v*.97,v*.87,255],4*(x+w*y));
  }
  const map=new T.DataTexture(pixels,w,h);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.anisotropy=4;
  map.needsUpdate=true;
  return mat(0xffffff,.92,0,{map,bumpMap:map,bumpScale:.00024,side:T.DoubleSide});
}

// A slightly crowned woven strip, with the width projected onto the local
// tangent plane so it stays flat at the shoulder and turns through the guide.
function belt(parent,material,width,axis,points) {
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const run=curve.getLength(), rows=Math.ceil(run/.007);
  const g=new T.PlaneGeometry(1,1,8,rows);
  const {position,uv}=g.attributes;
  for(let row=0;row<=rows;row++) {
    const t=row/rows, p=curve.getPointAt(t), tangent=curve.getTangentAt(t);
    const side=new T.Vector3(...axis).projectOnPlane(tangent).normalize();
    const normal=new T.Vector3().crossVectors(tangent,side);
    for(let i=0;i<=8;i++) {
      const u=i/8,k=9*row+i;
      const v=p.clone().addScaledVector(side,(u-.5)*width)
        .addScaledVector(normal,.0025*(1-(2*u-1)**4));
      position.setXYZ(k,v.x,v.y,v.z);
      uv.setXY(k,u,t*run/(4*width));
    }
  }
  g.computeVertexNormals();
  mesh(parent,g,material);
}

// Freeze only new parts. Keep the two original animation parents separate.
function batch(parent,parts) {
  const detail=group(parent);
  detail.visible=false;
  parts.updateMatrixWorld(true);
  const batches=new Map();
  parts.traverse(o=>{
    if(!o.isMesh) return;
    const g=o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    if(!batches.has(o.material)) batches.set(o.material,[]);
    batches.get(o.material).push(g.applyMatrix4(o.matrixWorld));
  });
  for(const [material,geometries] of batches) {
    const object=mesh(detail,mergeGeometries(geometries),material);
    object.castShadow=object.receiveShadow=true;
  }
  return detail;
}

export function seatDetail(scene) {
  // Locate the seat and animated torso by their mounting points in crew.js.
  const at=(object,x,y,z)=>object.isGroup &&
    object.position.x===x && object.position.y===y && object.position.z===z;
  let station;
  scene.traverse(o=>{ if(at(o,.706,-.012,-.953)) station=o; });
  const seat=station?.children.find(o=>at(o,0,-.35,.326));
  const body=station?.children.find(o=>o.children.some(child=>at(child,-.252,-.319,0)));
  const arm=body?.children.find(o=>at(o,-.252,-.319,0));
  if(!seat || !arm) return ()=>{};

  const web=webbing(), steel=mat(0xabb0ae,.32,.76), alloy=mat(0x444c50,.46,.61);
  const seal=mat(0x111419,.74,.07), stitch=mat(0xaea78f,.91,0);
  const fixed=new T.Group(), suit=new T.Group();
  function bolt(parent,x,y,z,r=.006) {
    cyl(parent,seal,x,y,z,r*1.36,.002,'x',16);
    cyl(parent,steel,x-.0015,y,z,r,.003,'x',12);
    cyl(parent,seal,x-.0032,y,z,r*.48,.001,'x',6);
  }

  // Inertia reel, webbing guide and pinned clevis, tied into the seat frame.
  box(fixed,seal,-.323,.261,.021,.01,.489,.101,.005);
  box(fixed,alloy,-.330,.264,.021,.012,.472,.094,.006);
  for(const y of [.46,.137]) {
    for(const s of [-1,1]) {
      box(fixed,steel,-.347,y,.02+s*.032,.032,.047,.01,.004);
      bolt(fixed,-.338,y+.028,.02+s*.032,.0048);
    }
    cyl(fixed,alloy,-.351,y,.02,.012,.059,'z',18);
  }
  belt(fixed,web,.049,[0,0,1],[
    [-.337,.478,.02],[-.363,.464,.02],[-.364,.433,.02],
    [-.364,.139,.02],[-.353,.122,.02],[-.337,.112,.02]
  ]);
  for(const y of [.213,.228]) box(fixed,seal,-.365,y,.02,.009,.012,.057,.003);
  cyl(fixed,seal,-.336,.043,.019,.045,.023,'x');
  cyl(fixed,alloy,-.351,.043,.019,.039,.012,'x');
  cyl(fixed,steel,-.358,.043,.019,.025,.005,'x');
  bolt(fixed,-.361,.043,.019,.012);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    bolt(fixed,-.358,.043+.032*Math.sin(a),.019+.032*Math.cos(a),.0034);
  }
  // A pair of clipped leads running outside the pivot to the service guard.
  for(const offset of [0,.012]) {
    const z=.079+offset;
    pipe(fixed,seal,.005,[
      [-.323,.37,.05],[-.34,.34,z],[-.337,.19,z],[-.333,.02,z],
      [-.331,-.116,z],[-.334,-.204,.046+offset],[-.322,-.342,-.046+offset]
    ]);
  }
  for(const [x,y] of [[-.337,.292],[-.333,.077],[-.331,-.105]]) {
    box(fixed,alloy,x+.005,y,.074,.016,.016,.055,.004);
    box(fixed,steel,x-.007,y,.079,.005,.009,.042,.002);
    bolt(fixed,x-.01,y,.062,.0036);
  }

  // Webbing bears on the shoulder cap, from the seat guide over the suit.
  // Its parent follows companionVisible, unlike the fixed anchor hardware.
  belt(suit,web,.047,[-1,0,0],[
    [-.279,-.246,.119],[-.264,-.23,.096],[-.253,-.224,.056],
    [-.238,-.224,.009],[-.218,-.228,-.035],[-.201,-.252,-.085],
    [-.183,-.30,-.156],[-.146,-.39,-.191],[-.106,-.545,-.20]
  ]);
  const sleeve=group(suit);
  sleeve.position.copy(arm.position);
  sleeve.quaternion.copy(arm.quaternion);
  // Twin bound seams on the pressure sleeve, clear of the original round badge.
  for(const z of [-.075,-.069]) {
    pipe(sleeve,stitch,.00185,[
      [-.033,.06,z+.006],[-.074,.001,z],[-.092,-.055,z],
      [-.084,-.11,z],[-.082,-.168,z],[-.076,-.247,z]
    ]);
  }
  const cuff=group(sleeve,0,-.126,0);
  for(const y of [-.019,.019]) {
    mesh(cuff,new T.TorusGeometry(.1146,.0017,6,48),stitch,0,y,0).rotation.x=Math.PI/2;
  }
  const keeper=group(cuff,-.107,0,.049);
  keeper.rotation.y=.428;
  box(keeper,seal,0,0,0,.012,.054,.04,.005);
  for(const y of [-.018,.018]) {
    box(keeper,steel,-.007,y,0,.006,.008,.038,.002);
    bolt(keeper,-.01,y,0,.0036);
  }
  const bracket=batch(seat,fixed), harness=batch(body,suit);
  return enabled=>{bracket.visible=harness.visible=enabled;};
}
