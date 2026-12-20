import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { group, paint, random, box, mat, pipe, label, cyl } from '../world/parts.js';

// The planes are close enough that the weaker, second reflection can be
// reconstructed from the primary image. Keep dirt attached to the seals.
function edgeDust() {
  const rng=random(7057);
  return paint(2048,576,(c,w,h)=>{
    c.fillStyle='black';
    c.fillRect(0,0,w,h);
    for(let j=0;j<18500;j++) {
      const x=rng()*w, y=rng()*h;
      const d=Math.min(x,w-x,y,h-y);
      if(rng()>.075+Math.exp(-d/43)) continue;
      const size=.4+Math.pow(rng(),7)*3.5;
      c.fillStyle='rgba(255,255,255,'+(.19+rng()*.77)+')';
      c.fillRect(x,y,size,size*.69);
    }
    for(let i=0;i<90;i++){
      const x=rng()*w, y=rng()*h;
      c.strokeStyle='rgba(215,216,222,'+(.08+rng()*.27)+')';
      c.lineWidth=.3+rng();
      c.beginPath(); c.moveTo(x,y);
      c.quadraticCurveTo(x+10,y+6,x+21+rng()*56,y+16+rng()*7);
      c.stroke();
    }
  });
}

export function pressureGlass(scene, hdr) {
  const frame=group(scene,-.245,.006,-1.54);
  const seal=mat(0x151411,.75,.05);
  const alloy=mat(0x898881,.36,.68);
  const cord=mat(0x928b76,.84,.04);
  const metal=mat(0x383939,.49,.52);
  // Heat tracing braid and its return harness, clipped behind the inner lip.
  for(const sign of [-1,1]) {
    for(let k=0;k<2;k++) {
      const x=1.132-k*.014;
      const y=sign*(.309-.012*k);
      pipe(frame,k?cord:seal,k?.0026:.006,[
        [-x,.202,.078],[-x,.267,.075],[-x*.984,.29,.075],[-x*.948,.301,.075],
        [-.7,.305,.076],[0,.307,.076],[.88,.307,.076],[1.06,.30,.076],[1.12,.272,.076]
      ].map(([a,b,z])=>[sign*a,b*y/.309,z+.008*k]));
    }
    for(let i=-4;i<=4;i++){
      const x=.235*i;
      box(frame,alloy,x,sign*.307,.084,.014,.019,.021,.002);
      cyl(frame,seal,x,sign*.308,.096,.0036,.003,'z',6);
    }
    const clamp=group(frame,.737*sign,-.329,.15);
    box(clamp,metal,0,0,0,.1,.046,.03,.005);
    box(clamp,seal,0,.005,.012,.066,.043,.017,.004);
    box(clamp,alloy,0,.007,.019,.041,.027,.006,.002);
    for(const x of [-.041,.041]) cyl(clamp,alloy,x,0,.016,.0045,.008,'z',6);
  }
  label(frame,'W/S  HEAT    02',.59,-.32,.132,.151,.015,'#cfccbc');
  if(hdr){
    const surface=new Reflector(new T.PlaneGeometry(2.275,.61),{
      textureWidth:768, textureHeight:432, multisample:0, clipBias:.0003,
      shader:{
        uniforms:{ ...Reflector.ReflectorShader.uniforms, residue:{value:null} },
        vertexShader:`
          uniform mat4 textureMatrix;
          varying vec4 proj;
          varying vec2 st;
          varying vec3 ray;
          void main() {
            proj=textureMatrix*vec4(position,1.);
            st=uv;
            ray=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader:`
          uniform sampler2D tDiffuse,residue;
          varying vec4 proj;
          varying vec2 st;
          varying vec3 ray;
          void main() {
            vec2 uv=proj.xy/proj.w;
            vec3 r=normalize(ray);
            float f=.024+.48*pow(1.-abs(r.z),5.);
            vec3 cabin=texture2D(tDiffuse,uv).rgb;
            vec3 ghost=texture2D(tDiffuse,uv+vec2(.004,-.002)*r.xy).rgb;
            float dust=texture2D(residue,st).g;
            vec3 transmission=(cabin+.28*ghost)*vec3(.85,.94,1.)*f;
            gl_FragColor=vec4(transmission+dust*vec3(.094,.099,.105),1.);
          }`
      }
    });
    surface.material.uniforms.residue.value=edgeDust();
    surface.position.z=.035;
    surface.material.transparent=true;
    surface.material.depthWrite=false;
    surface.material.blending=T.AdditiveBlending;
    surface.renderOrder=2;
    frame.add(surface);
  }
  frame.visible=false;
  return enabled=>{ frame.visible=enabled; };
}
