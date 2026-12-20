import * as T from 'three';
import {group,box,frame,mat,mesh,pi,random,paint,cyl,add} from './parts.js';
import {createCockpit} from './cockpit.js';
import {flightPanel,sideDisplays} from './flightGlass.js';

export const initialPitch=-.083;

// The pilot sees a clear opening of ~34% x 11% at 16:9. Local proportions,
// not exterior hull dimensions. The inboard reveal flares toward the viewer.
function reveal(parent,material,width,height,cut,z,w2,h2,cut2,z2) {
  const outline=(w,h,d,f)=>{
    const a=w/2,b=h/2;
    return [[-a+d,b,f],[a-d,b,f],[a,b-d,f],[a,-b+d,f],
            [a-d,-b,f],[-a+d,-b,f],[-a,-b+d,f],[-a,b-d,f]];
  };
  const inner=outline(width,height,cut,z),outer=outline(w2,h2,cut2,z2);
  const points=[],uv=[];
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    for(const p of [inner[i],inner[j],outer[i],outer[i],inner[j],outer[j]]){
      points.push(...p);uv.push(p[0]+.8,p[1]+.5);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return mesh(parent,g,material);
}

function finish(m) {
  const rng=random(245);
  const surface=paint(1024,512,(c,w,h)=>{
    const pixels=c.createImageData(w,h);
    for(let y=0;y<h;y++){
      const base=198+18*rng();
      for(let x=0;x<w;x++){
        const v=base+36*rng();
        pixels.data.set([v,v,v,255],4*(y*w+x));
      }
    }
    c.putImageData(pixels,0,0);
    c.lineWidth=.8;
    for(let i=0;i<2500;i++){
      const x=w*rng(),y=h*rng();
      c.strokeStyle=i%3?'#fff5':'#211e191f';
      c.beginPath();c.moveTo(x,y);c.lineTo(x+(rng()-.5)*75,y+(rng()-.5)*36);c.stroke();
    }
  });
  surface.wrapS=surface.wrapT=T.RepeatWrapping;
  surface.anisotropy=4;
  Object.assign(m,{
    alloy:mat(0x898989,.56,.47,{map:surface,roughnessMap:surface,bumpMap:surface,bumpScale:.00025}),
    lip:mat(0xbebfbe,.36,.64,{map:surface,roughnessMap:surface}),
    reveal:mat(0x484746,.58,.48,{map:surface}),
    ceramic:mat(0x2e2e30,.49,.34,{map:surface}),
  });
  m.fabric.color.set(0xbdbdbb);m.padding.color.set(0x383839);m.steel.color.set(0xababaa);
  m.frame.color.set(0x49494a);m.black.color.set(0x090909);m.mint.color.set(0x888885);
  m.dark.color.set(0x232323);m.amber.color.set(0x896d54);m.rubber.color.set(0x111112);
}

function pressureWall(root,m) {
  const w=group(root,-.343,.001,-1.541);
  // Structural wall, fitted glazing, graphite seals, brushed reveal and edge catches.
  frame(w,m.floor,0,0,-.074,1.17,.264,.036,1.40,.061);
  frame(w,m.alloy,0,0,.036,1.62,.429,.071,1.41,.045,.009);
  const profile=[
    [1.108,.208,.031,0], [1.12,.22,.033,.008,m.lip],
    [1.136,.236,.038,.015,m.rubber], [1.18,.268,.047,.027,m.ceramic],
    [1.19,.279,.048,.033,m.lip], [1.23,.313,.051,.041,m.black],
    [1.258,.339,.054,.045,m.reveal], [1.286,.357,.052,.056,m.rubber],
    [1.32,.376,.057,.062,m.ceramic], [1.56,.453,.073,.139,m.reveal],
    [1.569,.465,.074,.143,m.lip], [1.599,.493,.076,.145,m.alloy],
    [1.607,.5,.076,.14,m.ceramic],[1.63,.525,.08,.086,m.alloy]
  ];
  for(let i=1;i<profile.length;i++){
    const [a,b,c,d,material]=profile[i];
    reveal(w,material,...profile[i-1].slice(0,4),a,b,c,d);
  }
  const glass=mat(0x727983,.21,.31,{transparent:true,opacity:.003,depthWrite:false});
  box(w,glass,0,0,-.002,1.116,.211,.003);
  box(w,m.rubber,0,.337,.092,1.639,.19,.044,.022);
  box(w,m.alloy,0,.337,.106,1.63,.183,.049,.022);
  box(w,m.alloy,0,-.213,.127,1.663,.08,.044,.017);
  box(w,m.lip,0,-.244,.15,1.681,.008,.013,.003);
  box(w,m.dark,0,.248,.13,1.518,.007,.013,.002);
  box(w,m.reveal,0,.483,.136,1.656,.046,.049,.008);
  for(const x of [-.785,-.317,.317,.785]){
    cyl(w,m.dark,x,.464,.161,.008,.005);
    cyl(w,m.lip,x,.464,.165,.005,.003,'z',6);
  }
  for(const s of [-1,1]){
    box(w,m.black,s*.489,.286,.13,.079,.02,.005,.002);
    box(w,m.reveal,s*.489,.286,.133,.071,.014,.004,.002);
    const pad=group(w,s*.941,.076,.093);
    box(pad,m.alloy,0,0,-.01,.327,.502,.042,.021);
    box(pad,m.black,0,.008,.008,.309,.334,.039,.018);
    frame(pad,m.lip,0,.008,.02,.3,.324,.024,.004,.009,.001);
    box(w,m.ceramic,s*1.06,.441,.107,.29,.052,.018,.006);
    for(let i=-3;i<=3;i++) box(w,m.black,s*1.06+.035*i,.441,.118,.018,.042,.008).rotation.z=-.51;
    for(const [x,y] of [[.756,.448],[.819,-.241],[1.057,-.237],[1.078,.31],[.953,.367]]){
      const z=x>.85 && y<.32 && y>-.16?.105:.083;
      cyl(w,m.reveal,s*x,y,z,.012,.004);
      cyl(w,m.steel,s*x,y,z+.002,.009,.002);
      cyl(w,m.dark,s*x,y,z+.004,.004,.002,'z',6);
    }
  }
  sideDisplays(w);
  for(let j=0;j<3;j++) box(w,m.padding,0,.541+.118*j,.205,2.74,.15,.142,.058);
  for(let i=-2;i<=2;i++){
    box(w,m.belt,i*.448,.596,.274,.083,.323,.026,.008);
    frame(w,m.steel,i*.448,.491,.289,.09,.041,.006,.004,.005,.002);
    for(const s of [-1,1]) box(w,m.padding,i*.448+s*.034,.597,.288,.002,.314,.005);
  }
}

function fitout(root,m,moon){
  finish(m);
  pressureWall(root,m);
  // Lower distant crests only, preserving the foreground, outpost and landing height.
  const ground=moon.children[0], terrain=ground.geometry.attributes.position;
  for(let i=0;i<terrain.count;i++){
    if(terrain.getZ(i)<-345) terrain.setY(i,terrain.getY(i)*.41);
  }
  ground.material.color.setScalar(.47);
  return flightPanel(root,m);
}

// Separate opt-in for B. createCockpit() remains the original integration baseline.
export function createCabinE(){
  const cabin=createCockpit({fitout,overhead:.4}),{scene}=cabin;
  scene.background.set(0x030405);
  scene.environmentIntensity=.64;
  scene.traverse(o=>{
    if(o.isRectAreaLight && o.color.r<o.color.b) {
      o.color.set(0xe4e6eb);o.intensity*=.23;
    }else if(o.isDirectionalLight){
      o.color.set(0xf1f2f4);o.intensity*=.58;
    }else if(o.isHemisphereLight){
      o.color.set(0xe1e1e4);o.groundColor.set(0x9d9da0);o.intensity=.135;
    }else if(o.isPointLight) o.color.set(0xbcbfc1);
  });
  const wash=add(scene,new T.RectAreaLight(0xf7f6f4,1.85,1.75,.45),-.42,.48,-.22);
  wash.lookAt(-.33,-.05,-1.4);
  const edge=add(scene,new T.RectAreaLight(0xf0efeb,1.15,.58,.65),-.64,-.20,.28);
  edge.lookAt(.6,-.12,-.98);
  const trim=add(scene,new T.RectAreaLight(0xe3e6e9,3.6,.82,.088),-.04,-.84,-.58);
  trim.lookAt(-.27,-.235,-1.43);
  const update=cabin.update;
  cabin.update=({pitch=initialPitch,...state}={})=>{
    const indirect=state.indirect!==false;
    trim.intensity=indirect?4.5:0;
    edge.intensity=indirect?1.6:0;
    scene.environmentIntensity=indirect?.66:.2;
    return update({pitch,...state});
  };
  return cabin;
}
