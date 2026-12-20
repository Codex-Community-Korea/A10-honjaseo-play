import * as T from 'three';
import {box, cyl, frame, group, mat, mesh, pipe, random} from '../../world/parts.js';

// Crew-side wall study in metres. Front is +Z. See docs/refs/A-stowage.md.
// A woven luminance map also supplies the fine relief at grazing angles.
function cloth(tone, belt=false) {
  const n=128, bytes=new Uint8Array(n*n*4), rng=random(529);
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const k=4*(j*n+i);
    const over=((i>>2)+(j>>2))%2;
    const yarn=over?Math.sin(i*1.57):Math.sin(j*1.57);
    const luma=214+14*yarn+13*rng()+(belt?12*Math.sin(j*Math.PI/4):0);
    bytes[k]=bytes[k+1]=bytes[k+2]=luma;
    bytes[k+3]=255;
  }
  const tex=new T.DataTexture(bytes,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;
  tex.anisotropy=4;
  tex.needsUpdate=true;
  return mat(tone,.91,0,{map:tex,bumpMap:tex,bumpScale:.00055,vertexColors:true,side:T.DoubleSide});
}

function textile(parent,m,nx,ny,sample) {
  const g=new T.PlaneGeometry(1,1,nx,ny);
  const {position,uv}=g.attributes;
  const light=new T.BufferAttribute(new Float32Array(position.count*3),3);
  for(let k=0;k<position.count;k++){
    const [x,y,z,ao=1]=sample(uv.getX(k),uv.getY(k));
    position.setXYZ(k,x,y,z);
    uv.setXY(k,x*11,y*11+z*6);
    light.setXYZ(k,ao,ao,ao);
  }
  g.setAttribute('color',light);
  g.computeVertexNormals();
  return mesh(parent,g,m);
}

function tag(root,x,y,z,serial) {
  // Non-emissive paper stock. Even when no canvas is available the entire
  // assembly can be built and measured in a headless geometry check.
  const stock=mat(0xdddcd3,.89,0);
  if(typeof document!=='undefined') {
    const canvas=document.createElement('canvas');
    canvas.width=512; canvas.height=172;
    const c=canvas.getContext('2d');
    c.fillStyle='#fff';c.fillRect(0,0,512,172);
    c.fillStyle='#202226';c.font='bold 49px monospace';
    c.fillText(serial===1?'C-01  COMMS':'C-02  CREW',24,58);
    const rng=random(390+serial);
    for(let p=23;p<484;) {
      const w=2+Math.floor(8*rng());
      c.fillRect(p,80,w,65);
      p+=w+2+Math.floor(6*rng());
    }
    stock.map=new T.CanvasTexture(canvas);
    stock.map.colorSpace=T.SRGBColorSpace;
    stock.map.anisotropy=8;
  }
  box(root,mat(0x424444,.93,0),x,y,z,.144,.056,.004,.001);
  mesh(root,new T.PlaneGeometry(.132,.044),stock,x,y,z+.0023);
}

const ease=T.MathUtils.smoothstep;
const sq=x=>x*x;
const sin=Math.sin;
const clamp=x=>Math.min(1,Math.max(-1,x));

// The face is pressed into the foam along each tension band. Shallow folds
// die out toward the middle. A loft around its perimeter closes all sides.
function pouch(parent,kit,cy,height,serial) {
  const {belt,steel,edge,thread,rubber}=kit;
  const g=group(parent,0,cy,0);
  const w=.228,h=height/2,front=serial===1?.173:.154;
  const clothMat=cloth(serial===1?0xbdbcb4:0x8e9191);
  function face(u,v) {
    const a=Math.abs(u),b=Math.abs(v),s=serial*3.1;
    const x=u*w*(1-.057*b**9)+.0016*sin(v*13+s)*a**3;
    const y=v*h*(1-.069*a**9)+.0024*sin(12*u+s)*b**2;
    const lateral=Math.abs(x)-.142;
    const press=Math.exp(-sq(lateral/.029));
    const corner=Math.max(a,b);
    const fold=.0033*sin(29*u+4*sin(v*5+s)+s)*b**4+
      .0035*sin(25*v+6*sin(u*5+s)+s)*a**3+
      .0019*sin(46*v+27*u+s)*corner**3;
    const z=front+.007*(1-u*u)*(1-v*v)
      -.027*a**8-.022*b**8-.014*press+fold
      +.003*sin(7*u+2*v+s)*sin(6*v+s)+.0013*sin(14*v+u*12+s);
    const ao=1-.27*press-.23*ease(corner,.87,1);
    return [x,y,z,ao];
  }
  textile(g,clothMat,100,88,(u,v)=>face(u*2-1,v*2-1));
  for(const side of [-1,1]) {
    for(const lateral of [false,true]) {
      const at=(t,k)=>lateral ? face(side*k,t) : face(t,side*k);
      textile(g,clothMat,84,18,(u,v)=>{
        const t=2*u-1, [x,y,z]=at(t,1);
        const roll=sin(v*Math.PI)*(.008+.003*sin(17*t+v*6+serial))*(1-t**8);
        return [x+(lateral?side*roll:0),y+(lateral?0:side*roll),
          .032+(z-.032)*v,.48+.39*v];
      });
      // Raised cord and the parallel inset line of the turned hem.
      for(const [offset,r,m] of [[1,.0029,edge],[.962,.00072,thread]]) {
        pipe(g,m,r,Array.from({length:41},(_,i)=>{
          const [x,y,z]=at(i/20-1,offset);
          return [x,y,z+.0005];
        }));
      }
    }
  }
  tag(g,0,h*.47,front+.010,serial);
  // A stitched pull handle sits clear of the face between the two straps.
  const handleY=-h*.29;
  textile(g,belt,48,5,(u,v)=>{
    const x=(u-.5)*.184,y=handleY+(v-.5)*.028-.007*sin(u*Math.PI);
    return [x,y,face(x/w,y/h)[2]+.002+.028*ease(Math.min(u,1-u),.07,.29)];
  });
  for(const s of [-1,1]) {
    const x=s*.142;
    const buckleY=h*(s===1?.16:.045)-.024*serial;
    const buckleZ=front+.006;
    const strapAt=(y,d=0)=>{
      const v=clamp(y/h),dist=Math.max(0,Math.abs(y)-h);
      const depth=face((x+d)/w,v)[2]+.004;
      // Turn around the retaining axle, then return beneath the buckle.
      const fall=ease(dist,0,.027);
      const lift=1-ease(Math.abs(y-buckleY),.023,.078);
      return (depth+(buckleZ-depth)*lift)*(1-fall)+.068*fall;
    };
    textile(g,belt,10,136,(u,v)=>{
      const d=(u-.5)*.037,y=(v*2-1)*(h+.031);
      return [x+d,y,strapAt(y,d),.92+.08*sin(Math.PI*u)];
    });
    for(const d of [-.015,.015]) {
      const pts=[];
      for(let i=0;i<=80;i++) {
        const y=(i/40-1)*(h+.026);
        pts.push(new T.Vector3(x+d,y,strapAt(y,d)+.00075));
      }
      const line=new T.Line(new T.BufferGeometry().setFromPoints(pts),
        new T.LineDashedMaterial({color:0x575858,dashSize:.0032,gapSize:.002}));
      line.computeLineDistances();
      g.add(line);
    }
    const lock=group(g,x,buckleY,buckleZ+.002);
    frame(lock,steel,0,0,0,.041,.034,.004,.004,.005,.0008);
    cyl(lock,steel,0,.002,.004,.0035,.045,'x');
    box(lock,rubber,0,-.012,.004,.033,.007,.002,.0008);
    // Return tail, stitched keeper and doubled-over end.
    textile(g,belt,10,28,(u,v)=>{
      const d=(u-.5)*.034,y=buckleY-.098+.096*v;
      return [x+d,y,strapAt(y,d)+.003+.007*ease(v,.55,1)];
    });
    const yy=buckleY-.072;
    box(g,rubber,x,yy,strapAt(yy)+.006,.043,.014,.004,.0015);
  }
}

function crossbar(root,kit,y) {
  box(root,kit.alloy,0,y,.032,.535,.028,.042,.003);
  box(root,kit.rubber,0,y,.054,.487,.012,.003,.001);
  for(const s of [-1,1]){
    const x=s*.142;
    for(const d of [-.026,.026]) {
      box(root,kit.alloy,x+d,y,.052,.009,.028,.051,.002);
      cyl(root,kit.steel,x+d,y,.068,.007,.012,'x');
    }
    cyl(root,kit.steel,x,y,.068,.005,.071,'x');
    cyl(root,kit.rubber,x,y,.068,.006,.037,'x');
  }
}

function serviceShelf(root,kit) {
  const {steel,alloy,rubber}=kit;
  const shelf=group(root,0,-.536,0);
  box(shelf,alloy,0,0,.041,.485,.17,.044,.008);
  box(shelf,rubber,0,0,.065,.456,.141,.011,.005);
  // Portable inspection light. The knurled collar rotates clear of its
  // two spring clips. The lower clip shoulders stop axial sliding.
  const torch=group(shelf,-.054,0,.12);
  cyl(torch,alloy,0,0,0,.024,.248,'x');
  cyl(torch,rubber,0,0,0,.025,.126,'x');
  for(let i=-8;i<=8;i++) cyl(torch,alloy,i*.007,0,0,.0255,.0017,'x');
  cyl(torch,steel,-.141,0,0,.035,.041,'x');
  cyl(torch,rubber,-.149,0,0,.036,.018,'x');
  cyl(torch,steel,-.162,0,0,.036,.006,'x');
  cyl(torch,mat(0x272c2e,.13,.32),-.1655,0,0,.03,.002,'x');
  cyl(torch,steel,.123,0,0,.027,.009,'x');
  for(const s of [-1,1]) {
    const x=s*.088;
    box(torch,alloy,x,0,-.039,.024,.056,.033,.003);
    for(const sign of [-1,1]) {
      const clip=mesh(torch,new T.TorusGeometry(.028,.004,8,30,2.21),steel,x,0,0);
      clip.rotation.y=Math.PI/2;
      clip.rotation.x=sign===1?0:Math.PI;
    }
  }
  // Recessed spare pin with a glove-sized folding pull ring.
  box(shelf,alloy,.155,0,.085,.073,.095,.034,.004);
  cyl(shelf,rubber,.155,0,.106,.028,.012);
  cyl(shelf,steel,.155,0,.118,.018,.026);
  mesh(shelf,new T.TorusGeometry(.029,.0035,10,48),steel,.155,-.019,.134);
}

export function stowage() {
  const root=new T.Group();
  root.name='E01 · Crew equipment';
  const kit={alloy:mat(0x5d6163,.47,.56), steel:mat(0xadada6,.33,.74),
    rubber:mat(0x171a1c,.78,.02), edge:mat(0x696b67,.86,0),
    thread:mat(0xe1dfd5,.91,0),belt:cloth(0x232628,true)};
  box(root,kit.alloy,0,0,.009,.584,1.358,.018,.007);
  box(root,kit.rubber,0,0,.024,.517,1.309,.015,.006);
  for(const sign of [-1,1]) {
    const x=sign*.268;
    box(root,kit.alloy,x,0,.03,.034,1.332,.035,.006);
    box(root,kit.rubber,x,0,.048,.015,1.296,.003,.001);
    for(const y of [-.632,-.409,.062,.102,.632]) {
      cyl(root,kit.alloy,x,y,.051,.014,.009);
      cyl(root,kit.steel,x,y,.056,.009,.004);
      cyl(root,kit.rubber,x,y,.058,.004,.002,'z',6);
    }
  }
  for(const y of [-.409,.061,.101,.633]) crossbar(root,kit,y);
  pouch(root,kit,.367,.47,1);
  pouch(root,kit,-.174,.408,2);
  serviceShelf(root,kit);
  root.traverse(o=>{if(o.isMesh) o.castShadow=o.receiveShadow=true;});
  return root;
}
