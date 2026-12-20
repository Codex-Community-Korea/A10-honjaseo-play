import * as T from 'three';
import { add, box, cyl, frame, group, pipe, flat, mat, paint, random } from '../../world/parts.js';
import { batch, bolt, finishes, ink } from './finish.js';
import { makeHatch } from './hatch.js';
import { stowage } from './stowage.js';
import { serviceRack } from './service.js';

function padding(){
  const rng=random(80);
  const map=paint(512,512,c=>{
    c.fillStyle='#c8c6bf';c.fillRect(0,0,512,512);
    for(let i=0;i<32000;i++){
      c.fillStyle=i%2?'#10111239':'#ffffff4a';
      c.fillRect(rng()*512,rng()*512,1.4,2);
    }
    for(const s of [-1,1])for(let i=-3;i<=6;i++){
      c.lineWidth=10;c.strokeStyle='#1c1d2138';
      c.beginPath();c.moveTo(0,i*160);c.lineTo(512,i*160+s*512);c.stroke();
      c.lineWidth=2;c.strokeStyle='#474445';c.stroke();
    }
    c.strokeStyle='#eeebdd';c.lineWidth=3;c.setLineDash([9,6]);c.strokeRect(14,14,484,484);
  });
  return mat(0x454849,.93,.03,{map,bumpMap:map,bumpScale:.00095});
}

function innerLock(bay,m){
  // Depth behind the aperture is real. No printed texture on the window.
  box(bay,m.graphite,0,0,-1.61,2.48,2.12,.16);
  frame(bay,m.paint,0,.05,-1.55,1.01,1.53,.25,.135,.067,.015);
  frame(bay,m.black,0,.05,-1.49,.961,1.44,.23,.054,.042);
  box(bay,m.chassis,0,.05,-1.498,.973,1.452,.104,.049);
  frame(bay,m.alloy,0,.05,-1.444,.858,1.33,.19,.031,.017);
  ink(bay,'OUTBOARD',0,.456,-1.437,.476,.076,'#cfcdc2');
  ink(bay,'03',0,.269,-1.438,.244,.162,'#c6c5b9');
  box(bay,m.graphite,0,-.025,-1.422,.561,.163,.044,.015);
  box(bay,m.black,0,-.025,-1.399,.526,.13,.018,.011);
  cyl(bay,m.alloy,.062,-.025,-1.38,.054,.037,'z',20);
  box(bay,m.orange,-.045,-.025,-1.358,.243,.037,.037,.007);
  box(bay,m.rubber,-.092,-.025,-1.338,.117,.025,.006,.002);
  for(let j=0;j<6;j++)box(bay,m.graphite,0,-.212-.046*j,-1.434,.591,.024,.03,.004);
  for(const s of [-1,1]){
    box(bay,m.chassis,s*.945,0,-.91,.088,2.16,1.5);
    pipe(bay,m.alloy,.021,[[s*.94,.12,-.22],[s*.82,.12,-.34],[s*.82,.12,-1.18],[s*.94,.12,-1.29]]);
    for(let k=-1;k<=1;k++)box(bay,m.black,s*.894,k*.665,-.93,.045,.061,1.34,.007);
    cyl(bay,m.alloy,s*.357,0,-1.38,.021,.706,'y');
    for(const y of [-.313,.313]){
      box(bay,m.chassis,s*.357,y,-1.421,.06,.074,.089,.01);
      box(bay,m.alloy,s*.497,y,-1.386,.274,.087,.079,.013);
      cyl(bay,m.graphite,s*.539,y,-1.341,.049,.184,'y');
      for(const t of [-1,1])cyl(bay,m.bright,s*.539,y+.069*t,-1.341,.051,.022,'y');
    }
  }
  for(let k=0;k<4;k++)frame(bay,m.graphite,0,.012,-.22-.345*k,1.53,1.82,.21,.204,.052,.01);
  box(bay,m.black,0,.915,-1.134,.731,.058,.223,.016);
  box(bay,flat(0xe3edff),0,.887,-1.134,.63,.012,.133);
  box(bay,m.chassis,0,.989,-.81,2.33,.087,1.63);
  // Service rail visible through the observation port at seated eye level.
  for(const x of [-.321,.321]){
    box(bay,m.graphite,x,.605,-1.389,.063,.093,.148,.012);
    bolt(bay,m,x,.608,-1.315,.01);
  }
  cyl(bay,m.alloy,0,.605,-1.33,.018,.646,'x');
  cyl(bay,m.rubber,0,.605,-1.33,.022,.363,'x');
  for(const s of [-1,1])cyl(bay,m.orange,s*.175,.605,-1.33,.023,.017,'x');
}

export function buildAssembly() {
  const root=new T.Group(),bay=group(root),m=finishes();
  const fabric=padding();
  innerLock(bay,m);
  // A pressure collar, two removable equipment rails and a wipe-clean deck.
  frame(bay,m.graphite,0,0,-.22,1.013,1.55,.237,1.8,.081,.003);
  for(const s of [-1,1]){
    const hanger=group(bay,s*1.09,0,-.097);
    box(hanger,m.chassis,0,0,0,.771,1.97,.118,.04);
    box(hanger,m.rubber,0,.008,.063,.69,1.499,.019,.02);
    frame(hanger,m.graphite,0,.008,.073,.65,1.431,.025,.026,.018);
    for(const u of [-1,1]) {
      box(hanger,m.alloy,u*.346,0,.077,.012,1.921,.024,.003);
      box(hanger,m.black,0,.864*u,.076,.631,.139,.048,.018);
      for(let i=-2;i<=2;i++)box(hanger,m.chassis,0,.864*u+i*.024,.107,.58,.014,.039,.003).rotation.x=-.34;
      for(let j=-2;j<=2;j++)bolt(hanger,m,u*.323,j*.339,.093,.005);
    }
    // Grip stand-offs run down the coaming, never across the opening.
    const x=s*.706;
    box(bay,m.black,x,0,-.04,.077,1.852,.153,.009);
    for(const y of [-.355,.355]){
      box(bay,m.chassis,x,y,.046,.076,.125,.046,.012);
      box(bay,m.alloy,x,y,.094,.041,.071,.115,.01);
      bolt(bay,m,x,y+.052,.069,.007);
      bolt(bay,m,x,y-.052,.069,.007);
    }
    cyl(bay,m.bright,x,0,.147,.019,.797,'y');
    cyl(bay,m.graphite,x,0,.147,.022,.529,'y');
    for(const y of [-.255,.255])cyl(bay,m.brass,x,y,.147,.023,.016,'y');
    // Side bulkheads and utility lines continue beyond the viewing frame.
    box(bay,m.chassis,s*1.576,0,1,.107,2.265,3.2);
    for(let k=0;k<4;k++){
      const y=.575+.068*k;
      pipe(bay,k%2?m.alloy:m.rubber,.022,[[s*1.467,y,-.08],[s*1.45,y,.12],[s*1.465,y,.25],[s*1.467,y,2.63]]);
      for(let j=0;j<4;j++)box(bay,m.chassis,s*1.497,y,.23+.54*j,.105,.067,.032,.006);
    }
    for(const y of [-.402,.145]){
      box(bay,m.graphite,s*1.508,y,1.07,.09,.479,1.93,.023);
      for(let i=0;i<5;i++){
        box(bay,fabric,s*1.461,y,.307+.364*i,.073,.453,.349,.028);
        box(bay,m.rubber,s*1.453,y,.48+.364*i,.028,.45,.011);
      }
    }
    const strip=group(bay,s*.9,.989,.186);
    box(strip,m.rubber,0,.022,0,.68,.098,.228,.02);
    box(strip,m.chassis,0,-.021,0,.576,.031,.181,.01);
    box(strip,flat(s>0?0xffeed0:0xdbeaff),0,-.044,-.012,.493,.018,.105,.005);
  }
  box(bay,m.rubber,0,1.117,.874,3.22,.147,3);
  box(bay,m.graphite,0,-1.054,.6,3.28,.11,4.4);
  for(let j=-3;j<6;j++){
    const z=.238+j*.471;
    box(bay,m.chassis,0,-.992,z,2.961,.028,.459,.007);
    for(let k=-3;k<=3;k++)box(bay,m.graphite,k*.128,-.978,z,.04,.007,.395,.002);
    for(const s of [-1,1]){
      box(bay,m.alloy,s*.582,-.982,z,.048,.02,.452,.003);
      box(bay,m.black,s*1.384,-.964,z,.193,.035,.466,.01);
    }
  }
  box(bay,m.rubber,0,-.943,.092,1.365,.09,.414,.016);
  box(bay,m.chassis,0,-.887,.123,1.254,.049,.39,.009);
  for(let j=-3;j<=3;j++)box(bay,m.alloy,0,-.861,.121+.044*j,.979,.003,.007);
  for(const s of [-1,1])box(bay,m.orange,.552*s,-.859,.127,.043,.006,.32);
  batch(bay);
  const bags=stowage(), rack=serviceRack();
  batch(bags);
  add(root,bags,-1.09,0,-.01);
  add(root,rack,1.09,0,-.01);
  const hatch=makeHatch(m);
  root.add(hatch.root);
  root.traverse(o=>{
    if(!o.isMesh||o.material?.transparent)return;
    if(o.material.isMeshStandardMaterial) o.castShadow=o.receiveShadow=true;
  });
  return {root,setPose:hatch.setPose};
}
