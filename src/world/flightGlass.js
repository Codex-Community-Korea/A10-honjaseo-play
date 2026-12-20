import {box,frame,group,mat,panel,paint,pi,flat} from './parts.js';

const hi='#e5e5e0',ink='#babbb8',low='#737574',line='#393b3d';
function text(c,x,y,value,size,color=ink,align='left') {
  c.font=size+'px Pretendard';
  c.fillStyle=color;c.textAlign=align;c.fillText(value,x,y);
}
function stroke(c,x,y,X,Y,color=low,weight=2) {
  c.strokeStyle=color;c.lineWidth=weight;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
}
function base(c,w,h){
  const g=c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'#0c0d0e');g.addColorStop(.54,'#121314');g.addColorStop(1,'#101012');
  c.fillStyle=g;c.fillRect(0,0,w,h);
}
function display(parent,map,x,y,z,w,h){
  const pane=panel(parent,map,x,y,z,w,h);
  pane.material.transparent=false;
  return pane;
}
export function sideDisplays(parent){
  const graph=paint(384,392,(c,w,h)=>{
    base(c,w,h);
    for(let i=0;i<12;i++) stroke(c,24+30*i,25,24+30*i,269,line,1.5);
    for(let i=0;i<9;i++) stroke(c,24,26+30*i,356,26+30*i,line,1.5);
    for(let j=0;j<3;j++){
      c.strokeStyle=[ink,low,'#515354'][j];c.lineWidth=2.8;
      c.beginPath();c.moveTo(24,265);
      c.bezierCurveTo(128,247+12*j,156,49+j*51,356,46+48*j);
      c.stroke();
    }
    text(c,23,315,'ALT    1K     200     50     10',24);
    text(c,23,362,'TGO    147      66     31     21',24,low);
  });
  const systems=paint(384,392,(c,w,h)=>{
    base(c,w,h);
    for(const [i,[item,val]] of [['PROP  A','74.2 %'],['PROP  B','74.6 %'],['RCS','18.9 m/s'],['ENG','37.6 kN'],['TC','684 K']].entries()){
      text(c,26,55+73*i,item,29);text(c,350,55+73*i,val,29,ink,'right');
      if(i!==4)stroke(c,24,80+73*i,358,80+73*i,line);
    }
  });
  display(parent,graph,-.941,.084,.122,.282,.301);
  display(parent,systems,.941,.084,.122,.282,.301);
}

// Restrained contour sketch, currently a static navigation illustration.
function contours(c){
  c.save();c.beginPath();c.rect(0,0,810,448);c.clip();
  for(let i=0;i<52;i++){
    const r=45+10*i;
    c.beginPath();
    for(let j=0;j<=280;j++){
      const a=pi*j/140;
      const h=r*(1+.087*Math.sin(3*a+i*.09)+.042*Math.cos(7*a-i*.18)
            +.022*Math.sin(17*a+i*.4)+.014*Math.sin(43*a-i*.61)+.009*Math.cos(a*71+i));
      c.lineTo(238+1.36*h*Math.cos(a)+28*Math.sin(i*.19),141+.72*h*Math.sin(a)+.024*i*i);
    }
    c.strokeStyle=i%5?'#383b3f':'#656965';c.lineWidth=i%5?1.9:2.7;c.stroke();
  }
  c.restore();
  for(let i=0;i<17;i++) stroke(c,512,24+26*i,512,36+26*i,ink,2);
  stroke(c,477,274,547,274,hi,4);stroke(c,512,242,512,306,hi,4);
  stroke(c,651,382,763,382,ink,3);text(c,707,367,'1 km',21,ink,'center');
}
function attitude(c){
  c.save();c.translate(1810,218);
  c.strokeStyle=ink;c.lineWidth=2.8;c.beginPath();c.moveTo(-312,18);c.quadraticCurveTo(0,-36,312,18);c.stroke();
  for(let i=-2;i<=2;i++){
    const y=-i*71;
    if(i!==0) stroke(c,-42,y,48,y,low,2.5);
    if(i!==2) stroke(c,-23,y-35,23,y-35,low,1.6);
    text(c,65,y+9,(i>0?'+':'')+i*10,26);
  }
  stroke(c,-17,7,0,-24,hi,3);stroke(c,0,-24,17,7,hi,3);stroke(c,-17,7,17,7,hi,3);
  for(let i=-4;i<=4;i++){
    const x=i*74;stroke(c,x,148,x,162,ink);
    text(c,x,197,String((710+i*10)%360).padStart(3,'0'),22,low,'center');
  }
  c.restore();
}
function reading(c,f){
  const {altitude,descentRate}=f;
  base(c,560,448);
  c.font='100px Pretendard';
  const metrics=c.measureText('0');
  const px=100*84/(metrics.actualBoundingBoxAscent+metrics.actualBoundingBoxDescent);
  text(c,276,190,altitude.toFixed(1),px,hi,'right');
  text(c,303,189,'m',49,hi);
  stroke(c,64,237,367,237,line,2);
  text(c,276,332,descentRate<.05?'0.0':(-descentRate).toFixed(1),64,f.warning?'#ffc57f':hi,'right');
  if(f.warning){
    c.fillStyle='#ecae6a';c.fillRect(54,363,314,57);
    text(c,73,405,'SINK RATE',39,'#211812');
  }
  text(c,303,332,'m/s',42,ink);
  for(let i=0;i<=10;i++){
    const y=48+i*35;
    stroke(c,446,y,446+(i%2?24:38),y,low);
    if(i%2===0) text(c,499,y+9,-i,26,ink);
  }
  const y=48+descentRate*35;
  c.fillStyle=hi;c.beginPath();c.moveTo(444,y);c.lineTo(417,y-11);c.lineTo(417,y+11);c.fill();
}
function gear(c,contact){
  base(c,602,448);
  c.strokeStyle=ink;c.lineWidth=2.6;c.strokeRect(118,84,110,88);
  for(const [i,side] of ['LF','RF','LR','RR'].entries()){
    const dx=i%2?1:-1,dy=i>1?1:-1;
    stroke(c,173+55*dx,128+44*dy,173+96*dx,128+82*dy,ink,2.7);
    c.beginPath();c.arc(173+96*dx,128+82*dy,11,0,pi*2);
    if(contact){c.fillStyle=hi;c.fill();}else c.stroke();
    text(c,310,64+i*53,side,28,ink);text(c,404,64+i*53,contact?'LOCK':'OPEN',28,contact?hi:ink);
  }
  for(let i=0;i<5;i++) stroke(c,78,280+29*i,510,280+29*i,line);
  for(let i=0;i<9;i++) stroke(c,78+54*i,280,78+54*i,396,line);
  c.beginPath();c.moveTo(78,290);c.bezierCurveTo(206,291,271,396,461,396);
  c.strokeStyle=ink;c.lineWidth=2.6;c.stroke();
}

export function flightPanel(root,m){
  const deck=group(root,-.27,-.382,-1.139);
  deck.rotation.x=-.314;
  deck.scale.y=.95;
  box(deck,m.dark,0,-.169,-.118,2.36,.771,.207,.045);
  box(deck,m.alloy,0,-.159,-.052,2.329,.73,.092,.034);
  box(deck,m.black,0,0,0,1.891,.336,.035,.017);
  frame(deck,m.lip,0,0,.007,1.895,.352,.065,.009,.009,.002);
  frame(deck,m.rubber,0,0,.012,1.838,.297,.049,.024,.011,.003);
  frame(deck,m.reveal,0,0,.026,1.827,.287,.045,.005,.004,.001);
  const fixed=paint(2880,448,(c,w,h)=>{
    base(c,w,h);contours(c);attitude(c);
    for(const x of [813,1390,2215])stroke(c,x,52,x,391,'#2c2e30');
  });
  display(deck,fixed,0,0,.021,1.8,.28);
  const values=paint(560,448,()=>{}),feet=paint(602,448,()=>{});
  display(deck,values,-.214,0,.022,.35,.28);
  display(deck,feet,.677,0,.022,.376,.28);
  const cover=mat(0x4d4b49,.22,.35,{transparent:true,opacity:.014,depthWrite:false});
  box(deck,cover,0,0,.024,1.824,.282,.002);
  const keys=group(deck,-.096,-.253,.001);
  box(keys,m.black,0,0,0,1.66,.128,.014,.008);
  frame(keys,m.lip,0,0,.004,1.665,.127,.026,.003,.003,.001);
  const pad=paint(256,112,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#1b1b1d');g.addColorStop(.64,'#272829');g.addColorStop(1,'#4c4d4e');
    c.fillStyle=g;c.beginPath();c.roundRect(2,2,w-4,h-4,28);
    c.fill();c.strokeStyle='#898882';c.lineWidth=2;c.stroke();
  });
  for(const x of [-.723,-.04,.135,.31,.485,.66]){
    const button=group(keys,x,0,.009);
    button.rotation.z=.04;
    panel(button,pad,0,0,.001,.138,.062);
  }
  box(keys,flat(0xdba263),-.723,0,.013,.031,.003,.003);
  const bar=paint(796,54,(c,w,h)=>{
    for(let j=0;j<35;j++){
      const bright=j<15?'#bab9b0':'#52524e';
      stroke(c,22*j+11,9,22*j+6,44,bright,5);
    }
  });
  panel(keys,bar,-.388,0,.013,.438,.025);
  let last='',contact;
  return flight=>{
    const key=flight.altitude.toFixed(1)+' '+flight.descentRate.toFixed(1)+' '+flight.warning;
    if(key!==last){
      reading(values.image.getContext('2d'),flight);
      values.needsUpdate=true;last=key;
    }
    if(contact!==flight.grounded){
      contact=flight.grounded;
      gear(feet.image.getContext('2d'),contact);feet.needsUpdate=true;
    }
  };
}
