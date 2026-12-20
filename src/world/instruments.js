import {box,cyl,frame,group,label,mat,paint,panel,pi} from './parts.js';

const white='#ebf8ff', cyan='#9dcfcf', amber='#f0b26b', dim='#698599';
function text(c,x,y,s,size,color=cyan,align='left',font='Pretendard') {
  c.textAlign=align;
  c.font='bold '+size+'px '+font;
  c.fillStyle=color;
  c.fillText(s,x,y);
}
function line(c,x,y,X,Y,ink=dim,w=2) {
  c.beginPath(); c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=w;c.strokeStyle=ink;c.stroke();
}
function clear(c,w,h) {
  const wash=c.createLinearGradient(0,0,0,h);
  wash.addColorStop(0,'#0c1921');wash.addColorStop(1,'#030910');
  c.fillStyle=wash;c.fillRect(0,0,w,h);
}

function nav(c,w,h) {
  clear(c,w,h);
  for(let i=0;i<30;i++) {
    c.beginPath();
    for(let j=0;j<150;j++){
      const a=j*.044, r=16+14*i+18*Math.sin(3*a+i*.22)+7*Math.cos(6*a-i*.18);
      c.lineTo(w*.34+Math.sin(a)*r,h*.42+Math.cos(a)*r*.8);
    }
    c.strokeStyle=i%4?'#305460':'#467582'; c.lineWidth=1.65; c.stroke();
  }
  for(const r of [62,140]){
    c.beginPath(); c.arc(w/2,h/2,r,0,pi*2); c.strokeStyle=cyan;c.lineWidth=2;c.stroke();
  }
  for(let i=0;i<4;i++){
    const x=Math.cos(i*pi/2), y=Math.sin(i*pi/2);
    line(c,w/2+x*24,h/2+y*24,w/2+x*164,h/2+y*164,white,3);
  }
  c.fillStyle=amber;c.fillRect(w/2-7,h/2-7,14,14);
  text(c,18,40,'LZ   /   01',28,white);
  text(c,w-20,h-22,'50 M',24,cyan,'right');
}
function systems(c,w,h) {
  clear(c,w,h);
  text(c,24,44,'CABIN',30,white);
  text(c,w-22,44,'NOM',26,cyan,'right');
  line(c,24,66,w-24,66);
  for (const [i,name] of ['O₂','BUS','RCS'].entries()) {
    const y=110+i*110;
    text(c,26,y,name,28);
    text(c,w-28,y,['98 %','28.4 V','81 %'][i],28,white,'right');
    for(let j=0;j<21;j++){
      c.fillStyle=j<[20,18,16][i]?cyan:'#203d4a';
      c.fillRect(26+j*(w-48)/21,y+22,(w-48)/21-5,18);
    }
  }
}

// The type size describes the ink height in the texture, not a CSS overlay.
// The sloped face and the default camera project 1 m to ~560 pixels here.
function drawFlight(ctx,state) {
  const {altitude,descentRate,grounded}=state;
  const h=448,w=896,c=ctx;
  clear(c,w,h);
  text(c,30,49,'RADAR ALT',29);
  text(c,w-28,49,grounded?'CONTACT':altitude===36?'HOLD':'DESCENT',29,grounded?cyan:amber,'right');
  line(c,30,68,w-30,68);
  const value=altitude.toFixed(1).padStart(4,'0');
  const size=74;
  c.font='bold 100px Pretendard';
  const metric=c.measureText('0');
  const px=100*size/(metric.actualBoundingBoxAscent+metric.actualBoundingBoxDescent);
  text(c,321,192,value,px,white,'right');
  text(c,349,192,'m',42,cyan);
  text(c,32,266,'VERT SPEED',26);
  text(c,32,340,(grounded?'0.0':(-descentRate).toFixed(1))+' m/s',49,white);
  line(c,459,92,459,364,'#3c5b68');
  for(let i=0;i<=10;i++) {
    const y=354-24*i;
    line(c,511,y,i%2?537:551,y);
    if(i%2===0)text(c,561,y+9,String(i*4),22,dim);
  }
  c.fillStyle='#1f3842';c.fillRect(487,114,12,240);
  c.fillStyle=cyan;c.fillRect(487,354-altitude*6,12,altitude*6);
  line(c,483,354-altitude*6,551,354-altitude*6,white,4);
  const x=729,y=226;
  for(let i=0;i<36;i++){
    const a=i*pi/18,u=Math.sin(a),v=Math.cos(a);
    const r=i%3?106:96;
    line(c,x+r*u,y+r*v,x+111*u,y+111*v,dim,3);
  }
  for(let i=-3;i<=3;i++){
    const len=i%2?28:51;
    line(c,x-len,y+23*i,x+len,y+23*i,i?dim:white,2);
  }
  line(c,x-85,y,x-28,y,amber,6);line(c,x+28,y,x+85,y,amber,6);
  c.fillStyle=amber;c.fillRect(x-6,y-6,12,12);
  line(c,30,383,w-30,383);
  text(c,30,426,'AUTO     |     RADAR     |     INS',24,dim);
  text(c,w-28,426,'PWR  01',23,cyan,'right');
}

export function instruments(root,m) {
  const desk=group(root,-.17,-.584,-1.055);
  desk.rotation.x=-.45;
  box(desk,m.dark,0,0,-.12,1.93,.57,.22,.05);
  box(desk,m.frame,0,0,-.025,1.885,.523,.05,.021);
  box(desk,m.rubber,0,.251,.002,1.9,.05,.112,.018);
  box(desk,m.steel,0,.231,.004,1.84,.005,.034);
  const glass=mat(0x405c78,.34,.38,{transparent:true,opacity:.038,depthWrite:false});
  const flight=paint(896,448,()=>{});
  const panels=[
    [-.59,.335,paint(536,448,nav),'TERRAIN'],
    [0,.56,flight,'FLIGHT   /   01'],
    [.566,.293,paint(468,448,systems),'SYSTEMS']
  ];
  for (const [cx,w,map,name] of panels) {
    const y=.028;
    box(desk,m.black,cx,y,.008,w+.098,.365,.04,.018);
    frame(desk,m.dark,cx,y,.028,w,.28,.012,.024,.016);
    const face=panel(desk,map,cx,y,.032,w,.28);
    face.material.color.setScalar(name.startsWith('FLIGHT') ? .84 : .54);
    face.material.transparent=false;
    box(desk,glass,cx,y,.035,w,.28,.002).renderOrder=2;
    label(desk,name,cx,.194,.047,.16,.018);
    for(const i of [-1,1]) for(const j of [-1,1]){
      cyl(desk,m.steel,cx+i*(w/2+.022),y+j*.145,.047,.005,.005);
    }
    for(let j=0;j<6;j++){
      const key=cx+(j-2.5)*w/6;
      box(desk,m.black,key,-.183,.01,w/6-.006,.043,.035,.006);
      box(desk,j===2?m.mint:m.shell,key,-.173,.028,.019,.003,.002);
    }
  }
  for(const x of [-.858,-.375,.36,.817]) {
    for(let i=0;i<3;i++){
      const y=.145-.133*i;
      cyl(desk,m.rubber,x,y,.015,.036,.042);
      cyl(desk,m.steel,x,y,.041,.028,.011);
      cyl(desk,m.dark,x,y,.061,.026,.034,'z',16);
      box(desk,m.ivory,x,y+.018,.08,.004,.014,.002);
      box(desk,i===1?m.led:m.mint,x,y-.053,.008,.021,.005,.006);
    }
  }
  // Lower breaker bank is visible on looking down.
  const keys=group(root,-.22,-.879,-.744);
  keys.rotation.x=-1.14;
  box(keys,m.floor,0,0,0,1.82,.5,.108,.035);
  for(let j=-2;j<=2;j++){
    const x=j*.333;
    box(keys,m.black,x,0,.05,.322,.392,.018,.01);
    label(keys,['AUX','COMMS','PROP','POWER','LIGHTS'][j+2],x,.148,.064,.149,.031);
    for(let i=-2;i<=2;i++){
      for(let k=0;k<3;k++){
        const q=x+i*.059,y=.073-.09*k;
        box(keys,m.frame,q,y,.075,.047,.05,.032,.006);
        box(keys,(i+j+k)%7===0?m.led:m.dark,q,y+.006,.094,.029,.008,.01);
      }
    }
  }
  let key='';
  return state=>{
    const next=state.altitude.toFixed(1)+'/'+state.descentRate.toFixed(1)+'/'+state.grounded;
    if(next===key) return;
    key=next;
    drawFlight(flight.image.getContext('2d'),state);
    flight.needsUpdate=true;
  };
}
