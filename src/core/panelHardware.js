import * as T from 'three';
import { group, mesh, box, cyl, mat, label, paint, random } from '../world/parts.js';

// Printed markings stay attached to the dial and stowage door, in metres.
function transfer(root,x,y,z,w,h,texture) {
  const ink=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false});
  return mesh(root,new T.PlaneGeometry(w,h),ink,x,y,z);
}

function settingArc(){
  return paint(256,256,c=>{
    c.translate(128,128);
    for(let i=-9;i<=9;i++) {
      c.save();
      c.rotate(i*.265);
      c.fillStyle=i===9?'#ad7343':'#8e9289';
      c.fillRect(-2,-116,i%3===0?6:4,i%3===0?21:10);
      c.restore();
    }
  });
}

function dataPlate(){
  const rng=random(3329);
  return paint(600,220,c=>{
    c.fillStyle='#a19f8f';
    c.fillRect(0,0,600,220);
    c.fillStyle='#141715';
    c.fillRect(5,5,590,210);
    c.font='bold 32px Consolas,monospace';
    c.fillStyle='#c9c6b3';
    c.fillText('CABIN STOWAGE   /   RH-02',23,49);
    c.fillRect(21,68,558,3);
    c.font='26px Consolas,monospace';
    c.fillText('RESTRAINT SET',22,116);
    c.fillText('MAX   8.0 KG',22,153);
    c.fillText('LATCH FOR DESCENT',22,190);
    for(let x=318;x<578;) {
      const w=2+Math.floor(6*rng());
      c.fillRect(x,92,w,69);
      x+=w+2+Math.floor(6*rng());
    }
    c.font='20px Consolas,monospace';
    c.fillText('02    7600 41    037',317,190);
  });
}

export function panelHardware(scene){
  const kit=group(scene);
  const nickel=mat(0xa7a498,.38,.78), graphite=mat(0x252829,.6,.32);
  const rubber=mat(0x0d0f10,.77,.03), resin=mat(0x985b30,.52,.3);
  const panel=group(kit,-.17,-.584,-1.055);
  panel.rotation.x=-.45;
  const ticks=settingArc();
  for(const x of [-.858,-.375,.36,.817]){
    for(let i=0;i<3;i++){
      const y=.145-.133*i;
      transfer(panel,x,y,.044,.098,.098,ticks);
      cyl(panel,nickel,x,y,.08,.012,.002,'z',20);
      cyl(panel,rubber,x,y,.082,.006,.003,'z',6);
    }
  }
  // Shallow metal rail, keyed fasteners and thin rubber lip above the MFD.
  box(panel,graphite,0,.25,.057,1.82,.028,.013,.004);
  box(panel,nickel,0,.249,.065,1.792,.003,.002);
  for(const x of [-.799,-.38,-.248,.248,.38,.799]) {
    box(panel,rubber,x,.252,.064,.039,.041,.009,.003);
    cyl(panel,nickel,x,.252,.071,.007,.006,'z',6);
    cyl(panel,rubber,x,.252,.075,.0038,.002,'z',6);
  }
  const locker=group(kit,1.57,0,.144-.764);
  locker.rotation.y=-Math.PI/2;
  transfer(locker,.081,.079,.136,.173,.063,dataPlate());
  for(const s of [-1,1]){
    for(const y of [-.182,.344]){
      cyl(locker,nickel,s*.243,y,.137,.008,.009,'z',12);
      cyl(locker,rubber,s*.243,y,.143,.004,.005,'z',6);
    }
    const latch=group(locker,s*.10,-.103,.147);
    box(latch,graphite,0,0,.008,.041,.062,.015,.004);
    cyl(latch,nickel,0,0,.015,.015,.008,'z',16);
    cyl(latch,rubber,0,0,.02,.01,.004,'z',8);
    box(latch,resin,0,0,.023,.005,.016,.002);
    box(latch,nickel,0,.025,.016,.004,.008,.003);
  }
  label(locker,'LOCK',.099,-.15,.139,.038,.012,'#ada793');
  box(locker,rubber,0,-.104,.157,.139,.026,.017,.005);
  for(const s of [-1,1]) box(locker,nickel,s*.059,-.103,.172,.015,.045,.038,.004);
  box(locker,nickel,0,-.103,.191,.126,.016,.018,.005);
  box(locker,graphite,0,-.103,.193,.08,.02,.02,.004);
  kit.visible=false;
  kit.traverse(o=>{if(o.isMesh && !o.material.transparent) o.castShadow=o.receiveShadow=true;});
  return enabled=>{kit.visible=enabled;};
}
