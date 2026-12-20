// The static dev preview also works without Three.js or a GPU.
let drawWorld, lastView;
export function setWorld(render) { drawWorld = render; }

export function drawScene(canvas, state, pan = 0) {
  const inCabin = !state || state.cockpit || ['configure','lock','vent','hatch','hatchSolo'].includes(state.phase);
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(devicePixelRatio, 2);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const near = ['install','test','sample','retry','retest','clean'].includes(state?.phase);
  const view = inCabin ? ['cabin', !!state?.cockpit?.companionVisible, !!state?.cockpit?.workLightOn]
    : ['surface', state.act >= 4, state.power, near];
  const key = [...view,w,h,dpr,pan].join('/');
  if (lastView === key) return;
  lastView = key;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  if (drawWorld) {
    drawWorld(canvas, state, !!inCabin, pan);
    return;
  }
  const scale = Math.max(w / 1600, h / 1000);
  ctx.setTransform(scale*dpr, 0, 0, scale*dpr, w*dpr/2, h*dpr/2);
  ctx.translate(-800 - 145*pan, -500);
  let seed = 821;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const grad = (x,y,a,b,...colors) => {
    const g = ctx.createLinearGradient(x,y,a,b);
    colors.forEach((c,i) => g.addColorStop(i/(colors.length-1), c));
    return g;
  };
  const rect = (x,y,a,b,c,r=0) => {
    ctx.beginPath(); ctx.roundRect(x,y,a,b,r); ctx.fillStyle=c; ctx.fill();
  };
  const shape = (points, color) => {
    ctx.beginPath(); points.forEach(([x,y]) => ctx.lineTo(x,y)); ctx.closePath();
    ctx.fillStyle=color; ctx.fill();
  };
  const oval = (x,y,a,b,c,angle=0) => {
    ctx.beginPath(); ctx.ellipse(x,y,a,b,angle,0,Math.PI*2);
    ctx.fillStyle=c; ctx.fill();
  };
  const glow = (x,y,r,color) => {
    const g = ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,'transparent');
    rect(x-r,y-r,r*2,r*2,g);
  };
  const text = (s,x,y,size,color) => {
    ctx.font = '600 '+ size +'px Consolas, monospace';
    ctx.fillStyle=color; ctx.fillText(s,x,y);
  };

  function lunar(y) {
    rect(-320,-100,2240,1300,'#010305');
    for(let j=0;j<2;j++){
      const ridge=[[-400,1150]];
      for(let x=-400;x<2050;x+=7){
        ridge.push([x,y+20*j+Math.sin(x/124+j)*13+Math.sin(x/49+j)*5-5*rand()-48*Math.exp(-((x-1000)**2)/27500)]);
      }
      shape([...ridge,[2080,1150]],j ? grad(0,y,0,950,'#aab4b5','#616e76','#1b2931'):'#60707a');
    }
    for(let i=0;i<4600;i++){
      const x = rand()*2150-230, a=rand(), b=y+40+a*(1020-y), s=(.1+a*a)*rand()**5*30;
      if (s<.18) continue;
      oval(x+s,b,s*2,s*.28,'#17212766');
      oval(x,b-s*.28,s*.48,s*.33,'#c0c6c888');
    }
  }
  function habitat(power) {
    const metal=grad(0,240,0,500,'#e1e8df','#707e85','#283237','#1a2025');
    shape([[680,520],[1100,446],[1900,536],[1950,630]],'#141b20ab');
    for (let x=670;x<1370;x+=195) rect(x,445,33,76,'#242c30');
    rect(615,240,782,246,metal,75);
    for(let i=0;i<8;i++) {
      const x=685+i*89;
      rect(x,241,8,242,'#121c2277');
      rect(x+8,241,3,242,'#abb8b699');
      rect(x+18,314,60,53,'#232c32',8);
      rect(x+22,320,52,39,power===3?'#ffd898':'#101920',6);
      if(power===3) glow(x+50,340,65,'#ffcf744d');
    }
    rect(602,277,166,211,'#909ba1',24);
    rect(615,289,140,199,'#26343b',18);
    rect(633,303,103,174,'#425158',16);
    text('02',659,402,47,'#b8c6c9');
    for (let i=0;i<6;i++) {
      const y=522+i*i*15, x=645+i*102;
      rect(x,y,5,31,'#131e24');
      oval(x+2,y,8,4,power>=2?'#fed898':'#222b30');
      if(power>=2) glow(x,y,32,'#ffc869a1');
    }
    shape([[651,502],[677,502],[1380,1100],[1290,1100]],'#141d21');
    if(power>0) shape([[662,502],[666,502],[1340,1100],[1328,1100]],'#94d9bc');
    for(let i=1;i<16;i++) rect(370+i*35,900-i*24,14,23,'#121c2370',3);
  }
  function cabin(crew) {
    const shell=grad(0,40,0,930,'#1a242b','#4b5b63','#111c24','#05090f');
    rect(-300,-50,2220,1200,shell);
    for(let i=-1;i<11;i++){
      rect(i*188,0,185,172,'#111920',6);
      for(let j=0;j<6;j++)rect(i*188+20,80+j*10,143,4,'#36434a');
    }
    rect(4,147,1550,393,'#12191d',101);
    rect(16,161,1526,364,grad(0,170,0,520,'#071017','#38474e','#849393'),90);
    rect(58,204,1440,278,'#071013',64);
    ctx.save();
    rect(82,221,1392,233,'#000',49);
    ctx.clip(); lunar(341); ctx.restore();
    for(let i=0;i<16;i++) oval(108+i*90,502,5,5,'#181f24');
    for(let i=0;i<7;i++){
      const x=-115+i*200;
      rect(x,566,188,213,'#262f37',15);
      rect(x+8,574,172,194,'#070f15',12);
      for(let j=0;j<6;j++) {
        rect(x+28,601+j*24,83+rand()*32,4,'#2d5256');
        rect(x+143,601+j*24,9,4,'#90d8c9');
      }
      for(let j=0;j<5;j++)rect(x+7+j*36,792,29,33,'#303e43',3);
    }
    rect(552,555,357,230,'#0a1017',15);
    text('ALT      0.0 M',589,656,32,'#9cc7c9');
    text('V/S    0.0 M/S',589,712,32,'#709297');
    rect(964,440,475,646,grad(940,650,1450,650,'#829399','#313e45','#101b1e','#748a93'),93);
    rect(987,458,425,618,'#10161c',80);
    rect(1035,485,329,227,'#273138',62);
    for(let i=0;i<9;i++)rect(1013,735+24*i,374,21,'#1a252b',9);
    for(const x of [1053,1316]) {
      rect(x,640,36,320,'#3c4a51',6);
      rect(x-8,767,52,70,'#819095',8);
      rect(x,780,36,33,'#19242a',3);
    }
    rect(1306,123,236,49,'#0c1015',12);
    rect(1326,135,198,21,crew?.workLightOn?'#fff1cb':'#333b3b',6);
    if(crew?.workLightOn) glow(1405,215,422,'#ffb96580');
    if(!crew?.companionVisible) return;
    const suit = grad(949,540,1390,760,'#ccd1c7','#6f7c80','#3a464e','#bfa583');
    rect(936,614,495,480,suit,117);
    for(let i=0;i<5;i++)rect(942,762+23*i,90,9,'#3e484a',4);
    oval(1179,604,186,63,'#1c262b');
    oval(1179,582,168,63,'#8c948e');
    oval(1188,445,181,194,grad(1025,438,1360,372,'#b0c2c7','#566b72','#c5bc9f','#ffda9b'));
    oval(1147,448,153,155,'#12191b');
    oval(1145,449,143,144,grad(1080,312,1160,565,'#64818d','#223340','#03080c','#1f2a2d'));
    oval(1092,366,70,13,'#d1eaea52',-.36);
    oval(1329,446,48,77,'#212b2c'); oval(1333,446,37,62,suit);
    for(const x of [1056,1270])rect(x,672,42,310,'#343f41',6);
    rect(1107,752,149,100,'#19232a',12);
    text('02',1145,824,54,'#c4cec6');
  }
  if (inCabin) cabin(state?.cockpit);
  else {
    lunar(432);
    if (state.act >= 4) habitat(state.power);
    else {
      for(let i=0;i<15;i++)rect(730+i*24+(i%2)*36,965-i*30,20,30,'#1b2329a6',5);
      rect(1080,322,26,248,'#202b30');
      oval(1085,332,164,53,'#bac5c6',.55);
      rect(990,403,204,137,'#717e83',12);
      text('△ 03',1019,482,43,'#e3e7db');
    }
  }
  const shade=ctx.createRadialGradient(800,466,350,800,466,1160);
  shade.addColorStop(0,'#07121906'); shade.addColorStop(1,'#03090ed4');
  rect(-300,-100,2200,1300,shade);
}
