import * as T from 'three';
import {box,ball,cyl,frame,group,mesh,pipe,flat,pi,label} from '../parts.js';
import {places} from './layout.mjs';
import {fieldSuit} from './eva.js';
import {screen,batch,screws,bars,lettering,line} from './surfaces.js';

function base(root,m,x,z,code,caption,draw){
  const p=group(root,x,0,z);
  box(p,m.slate,0,.069,0,1.646,.137,.962,.038);
  for(const s of [-1,1]){
    box(p,m.titanium,s*.577,.751,0,.142,1.425,.453,.027);
    box(p,m.rubber,s*.577,.784,.223,.096,.949,.056,.017);
    cyl(p,m.nickel,s*.576,.239,.083,.102,.171,'y');
    for(const sign of [-1,1])cyl(p,m.nickel,s*.736,.151,.369*sign,.044,.054,'y',6);
  }
  box(p,m.charcoal,0,.528,0,1.09,.606,.523,.042);
  box(p,m.titanium,0,.544,.27,.963,.482,.063,.018);
  for(let j=0;j<5;j++)box(p,m.rubber,-.189,.41+.061*j,.306,.414,.033,.019);
  box(p,m.charcoal,.242,.549,.306,.37,.203,.025,.011);
  label(p,code,.242,.547,.321,.297,.114,'#d8d5cb');
  screws(p,m,0,.541,.304,.906,.409,.012);
  for(const s of [-1,1]){
    pipe(p,m.rubber,.032,[[s*.614,.945,-.24],[s*.688,.8,-.218],[s*.694,.5,-.125],[s*.512,.19,-.046]]);
    box(p,m.nickel,s*.547,.158,.033,.221,.043,.616,.014);
    for(let k=0;k<4;k++)box(p,m.rubber,s*.391,.156,-.31+k*.045,.055,.048,.022);
  }
  const front=group(p,0,1.12,.021);front.rotation.x=-.243;
  box(front,m.pale,0,0,0,1.423,.746,.565,.064);
  box(front,m.charcoal,0,-.006,.269,1.302,.637,.062,.023);
  box(front,m.rubber,0,.276,.338,1.298,.063,.197,.016);
  box(front,m.lamp,0,.24,.386,1.05,.008,.055);
  label(front,caption,-.176,.196,.306,.778,.042);
  const readout=screen(front,m,0,-.032,.333,1.077,.332,draw);
  readout.children.at(-1).name='station-glass';
  screws(front,m,0,0,.306,1.231,.548,.013);
  for(const s of [-1,1]){
    const side=group(front,s*.707,0,0);side.rotation.y=s*pi/2;
    box(side,m.titanium,0,0,.009,.419,.549,.028,.012);
    box(side,m.slate,0,.014,.032,.334,.358,.034,.012);
    for(let j=0;j<9;j++)box(side,m.charcoal,0,.147-j*.033,.056,.252,.017,.018);
    screws(side,m,0,0,.024,.337,.476,.014);
    box(front,m.nickel,s*.656,-.064,.295,.024,.463,.026,.011);
    cyl(front,m.charcoal,s*.631,.268,.431,.017,.019);
    for(let j=0;j<4;j++)box(front,m.titanium,s*.658,.347,.168-.105*j,.021,.039,.035);
  }
  for(let i=0;i<5;i++){
    box(front,m.slate,-.432+.219*i,-.265,.324,.169,.046,.049,.009);
    box(front,i===4?m.amber:m.mute,-.432+.219*i,-.268,.35,.055,.006,.003);
  }
  return p;
}

export function antenna(parent,m){
  const p=base(parent,m,...places.comm,'△ 03','COMMS    /    FIELD TEST',(c,w,h)=>{
    lettering(c,'TX',37,111,42);lettering(c,'RX',37,242,42);
    for(let k=0;k<2;k++){
      const y=98+k*128;
      line(c,139,y,962,y,'#5e6769',2);
      for(let j=0;j<4;j++){
        const x=185+j*183;
        c.strokeStyle=k?'#9dadaa':'#d5c5aa';
        c.lineWidth=4;c.strokeRect(x,y-26,98,52);
        line(c,x+49,y-41,x+49,y+41,'#d0cdc6',2);
      }
    }
    bars(c,154,280,797,25,16);
  });
  p.getObjectByName('station-glass').name='radio-glass';
  box(p,m.rubber,.412,1.497,-.144,.49,.079,.296,.017);
  const cartridge=group(parent,-11.588,1.603,-37.494);
  box(cartridge,m.pale,0,0,0,.406,.224,.237,.018);
  box(cartridge,m.slate,0,0,.121,.348,.156,.028,.011);
  label(cartridge,'△ 03',0,0,.137,.221,.09);
  const mast=group(p,-.233,0,-.757);
  cyl(mast,m.charcoal,0,1.565,0,.092,3.132,'y');
  for(let i=0;i<6;i++)cyl(mast,m.nickel,0,.39+i*.442,0,.124,.054,'y');
  for(const s of [-1,1]){
    pipe(mast,m.slate,.038,[[0,1.611,0],[s*.693,.08,-.33],[s*.859,.036,-.353]]);
    box(mast,m.titanium,s*.855,.028,-.344,.358,.062,.322,.014);
  }
  pipe(mast,m.rubber,.037,[[.102,2.93,.096],[.131,1.97,.129],[.217,1.01,.291],[.432,.68,.561]]);
  const dish=group(mast,0,2.97,0);dish.rotation.set(-1.06,.15,-.628,'YXZ');
  const profile=Array.from({length:28},(_,i)=>new T.Vector2(i*.049,i*i*.00048));
  const skin=m.pale.clone();skin.side=T.DoubleSide;
  mesh(dish,new T.LatheGeometry(profile,72),skin);
  const rim=mesh(dish,new T.TorusGeometry(1.324,.026,10,80),m.nickel,0,.351,0);rim.rotation.x=pi/2;
  for(let i=0;i<12;i++){
    const a=pi*i/6,x=Math.cos(a),z=Math.sin(a);
    pipe(dish,m.slate,.017,[[x*.076,-.024,z*.076],[x*.71,.072,z*.71],[1.32*x,.328,1.32*z]]);
    if(i%4===0)pipe(dish,m.charcoal,.019,[[.992*x,.219,z*.992],[0,1.148,0]]);
  }
  cyl(dish,m.charcoal,0,1.11,0,.124,.257,'y');
  cyl(dish,m.nickel,0,1.227,0,.14,.05,'y');
  cyl(dish,m.brass,0,1.273,0,.071,.075,'y');
  const cable=[[.44,.338,-.26],[.612,.117,-1.05],[1.893,.053,-1.484],[3.817,.047,-.71],[5.315,.047,-1.428]];
  pipe(p,m.rubber,.041,cable);
  box(p,m.slate,5.653,.31,-1.428,.766,.58,.755,.046);
  box(p,m.pale,5.653,.622,-1.428,.842,.094,.843,.017);
  batch(p);
  return cartridge;
}

function pressureModule(root,m,glow,glass,dark){
  const p=group(root,places.hab[0],0,places.hab[1]);
  const shell=box(p,m.pale,0,2.278,0,11.923,3.871,4.752,.684);
  shell.castShadow=true;
  box(p,m.charcoal,0,.289,0,11.218,.482,4.143,.213);
  box(p,m.slate,0,3.652,0,11.776,.771,4.65,.328);
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const x=(1.38+j*1.456)*s;
      const rib=group(p,x,2.274,0);rib.rotation.y=pi/2;
      frame(rib,m.slate,0,0,-.095,4.746,3.846,.658,.104,.191,.012);
      frame(rib,m.nickel,0,0,-.026,4.939,4.03,.745,.034,.053,.008);
      if(j<3){
        const xx=x+s*.734;
        box(p,m.charcoal,xx,2.597,2.38,1.235,.551,.152,.071);
        box(p,glass,xx,2.596,2.46,1.109,.391,.016,.006);
        for(let i=-1;i<=1;i++)box(p,m.slate,xx+.322*i,2.588,2.484,.035,.451,.048,.009);
        box(p,m.slate,xx,1.386,2.4,1.147,.952,.068,.031);
        box(p,m.titanium,xx,1.382,2.453,1.092,.866,.043,.021);
        screws(p,m,xx,1.392,2.477,.969,.764,.03);
        for(let i=0;i<4;i++)box(p,m.charcoal,xx,1.161+i*.116,2.486,.829,.052,.05,.01);
      }
      if(j%2===0)box(p,m.slate,x,.39,1.611,.397,.781,1.102,.054);
    }
    for(let i=0;i<3;i++){
      const y=.565+i*.148;
      const path=[[s*6.31,.183,1.478],[s*6.109,.634,2.383],[s*5.336,y,2.681],[s*1.456,y,2.681],[s*1.204,.213,2.477]];
      if(dark)path.splice(2,2,[s*5.6,y,2.681],[s*5.11,y,2.681],[s*1.971,y,2.681],[s*1.565,y,2.681]);
      pipe(p,i===0?m.nickel:m.charcoal,.062,path);
    }
    for(let i=0;i<2;i++){
      cyl(p,m.slate,s*6.099,2.039,-.734+i*1.215,.604,3.211,'y');
      cyl(p,m.pale,s*6.099,2.039,-.734+i*1.215,.614,2.484,'y');
    }
    box(p,m.charcoal,s*3.421,4.321,0,3.331,.283,2.428,.069);
    for(let i=0;i<9;i++)box(p,m.titanium,s*3.421,4.568,-.964+.25*i,3.192,.38,.055,.017);
  }
  box(p,m.charcoal,0,1.664,2.386,2.589,3.139,1.017,.223);
  frame(p,m.nickel,0,1.632,2.906,1.984,2.686,.219,.083,.061,.018);
  box(p,m.rubber,0,1.612,2.902,1.923,2.606,.153,.066);
  box(p,m.titanium,0,1.622,2.984,1.788,2.414,.075,.031);
  box(p,m.slate,0,1.626,3.031,.034,2.338,.025);
  box(p,glow,0,3.046,2.961,1.217,.063,.079);
  for(const s of [-1,1])box(p,glow,s*.914,1.777,3.025,.027,1.843,.052);
  box(p,m.slate,0,3.626,2.439,2.289,.412,.129,.028);
  label(p,'H A B   /   0 1',0,3.641,2.508,1.971,.266);
  for(const s of [-1,1]){
    const rail=group(p,s*1.069,0,3.094);
    box(rail,m.slate,0,.965,0,.117,1.527,.114,.025);
    pipe(rail,m.nickel,.038,[[0,1.626,.02],[0,1.431,.356],[0,1.096,.824],[0,.177,.824]]);
    box(p,m.charcoal,s*.183,1.358,3.032,.145,.541,.043,.018);
    box(p,m.nickel,s*.183,1.36,3.069,.036,.383,.053,.017);
    for(const z of [1.19,-1.56])box(p,m.titanium,s*4.33,.089,z,2.013,.143,1.339,.046);
    for(let j=0;j<6;j++)box(p,m.titanium,s*1.203,.601+j*.406,2.921,.118,.119,.179,.028);
  }
  const ladder=group(p,-5.658,0,2.591);
  for(const x of [-.247,.247])cyl(ladder,m.nickel,x,2.113,0,.043,4.013,'y');
  for(let j=0;j<13;j++)cyl(ladder,m.titanium,0,.274+j*.302,0,.024,.507,'x');
  for(const s of [-1,1])for(let j=0;j<3;j++){
    box(p,m.slate,s*(2.115+j*1.453),3.44,2.427,.939,.151,.221,.028);
    box(p,glow,s*(2.115+j*1.453),3.364,2.488,.643,.024,.082);
  }
  for(let i=0;i<3;i++)box(p,m.slate,0,.064+.117*i,3.638-i*.28,2.342,.132,.339,.012);
  const mast=group(p,4.776,4,0);
  cyl(mast,m.slate,0,1.529,0,.059,3.295,'y');
  for(let i=0;i<4;i++)cyl(mast,m.nickel,0,2.02+i*.264,0,.019,1.388-i*.27,'x');
  box(mast,m.ivory,0,3.126,0,.077,.119,.077);
  batch(p);
}
function partner(root,m){
  const a=group(root,places.buddy[0],0,places.buddy[1]);a.rotation.y=2.53;
  for(const s of [-1,1]){
    const leg=group(a,s*.123,.979,0);
    leg.rotation.x=s*.127;leg.rotation.z=.055*s;
    for(const [y,h] of [[-.229,.306],[-.648,.277]])ball(leg,m.white,0,y,0,.129,h,.135);
    cyl(leg,m.slate,0,-.75,0,.129,.111,'y');
    box(leg,m.charcoal,0,-.879,.047,.224,.198,.356,.056);
    const arm=group(a,s*.281,1.401,0);arm.rotation.z=.16*s;arm.rotation.x=s>0?-.831:-.17;
    ball(arm,m.white,0,-.209,0,.111,.267,.123);
    ball(arm,m.white,0,-.458,.064,.097,.19,.114);
    cyl(arm,m.slate,0,-.547,.079,.105,.086,'y');
    ball(arm,m.white,0,-.628,.111,.081,.113,.088);
  }
  box(a,m.white,0,1.19,0,.521,.653,.355,.112);
  box(a,m.slate,0,1.245,-.21,.44,.614,.229,.062);
  box(a,m.pale,0,1.264,-.333,.399,.536,.055,.025);
  box(a,m.charcoal,0,1.357,-.373,.291,.135,.026,.01);
  label(a,'02',0,1.351,-.392,.166,.087).rotation.y=pi;
  cyl(a,m.nickel,0,1.525,0,.185,.092,'y');
  ball(a,m.pale,0,1.725,0,.201,.212,.218);
  ball(a,m.window,0,1.739,.095,.193,.153,.174);
  batch(a);
  return a;
}
export function powerStation(field,m,refined,dark,animated=false){
  const cabinet=base(field,m,...places.power,'PWR','HAB  01     /     FEED',(c,w,h)=>{
    lettering(c,'A',46,109,47);lettering(c,'B',46,246,47);
    for(const [k,Y] of [94,228].entries()){
      const b=k?-32:32;
      const points=[[104,Y],[243,Y],[243,Y+b],[402,Y+b],[402,Y],[582,Y],[582,Y-b],[793,Y-b],[793,Y],[894,Y]];
      for(let i=1;i<points.length;i++)line(c,...points[i-1],...points[i],k?'#999f9c':'#ebd4ac',7);
      lettering(c,'0'+(k+1),911,Y+11,37);
    }
    for(const x of [243,402,582,793]){
      c.strokeStyle='#bdbdbc';c.lineWidth=2;
      c.strokeRect(x-48,23,96,271);
    }
  });
  batch(cabinet);
  const feed=flat(0x26282a),guides=flat(0x44454a),glow=flat(0x0f1318);
  const run=group(field);
  const wire=[[10.8,.396,-34.22],[11.63,.114,-34.908],[11.837,.054,-36.138],[11.52,.055,-38.377],
    [11.912,.058,-43.48],[11.969,.055,-47.219],[11.62,.213,-48.84],[11.35,.731,-49.063]];
  for(let j=0;j<3;j++)pipe(run,j===1?m.slate:m.rubber,.053,wire.map(([x,y,z])=>[x+.133*j,y,z]));
  pipe(run,feed,.016,wire.map(([x,y,z])=>[x+.133,y+.05,z]));
  for(let i=0;i<7;i++){
    const z=-36-i*1.948;
    for(const x of [8.06,12.675]){
      box(run,m.slate,x,.075,z,.267,.156,.244,.024);
      cyl(run,m.titanium,x,.344,z,.044,.421,'y');
      box(run,m.charcoal,x,.579,z,.141,.232,.141,.016);
      box(run,guides,x,.619,z,.15,dark?.033:.072,.15,.012);
      if(dark){
        box(run,m.slate,x,.661,z,.194,.05,.196,.011);
        cyl(run,m.slate,x,.159,z,.079,.124,'y',8);
        for(const s of [-1,1])box(run,m.charcoal,x+s*.067,.615,z,.019,.073,.166);
      }
    }
  }
  const trunk=[[9.26,.075,7.889],[10.877,.106,7.462],[12.341,.081,5.136],
    [12.913,.071,-6.124],[12.692,.042,-18.84],[12.923,.062,-28.21],[12.143,.091,-33.41],[11.077,.281,-33.991]];
  for(let i=0;i<2;i++)pipe(run,i?m.charcoal:m.rubber,.048,trunk.map(([x,y,z])=>[x+.122*i,y,z]));
  for(let j=0;j<8;j++){
    const x=12.85+.128*Math.sin(j*.994),z=1.54-j*4.25;
    box(run,m.slate,x,.079,z,.611,.144,.367,.027);
    box(run,m.titanium,x,.151,z,.542,.068,.216,.023);
    box(run,m.brass,x,.189,z,.087,.014,.207);
  }
  const glass=flat(0x090c11);
  batch(run);pressureModule(field,m,glow,glass,dark);
  const buddy=refined?fieldSuit(field,m,animated):partner(field,m);
  const fill=new T.PointLight(0xffdec0,0,5.8,2);fill.position.set(10,2.99,-48);field.add(fill);
  return ({feed:on,guides:lit,habitat:power,buddy:present,radioBuddy})=>{
    feed.color.setHex(on?(dark?0x7b9296:0xc3dadd):0x26282a);
    guides.color.setHex(lit?(dark?0xe4964b:0xffc177):(dark?0x232629:0x44454a));
    glow.color.setHex(power?0xffd9b0:0x0f1318);
    glass.color.setHex(power?(dark?0x94735b:0xffd9b0):0x0f1318);
    fill.intensity=power?(dark?1.35:2.6):0;
    const [x,z]=radioBuddy?places.radioBuddy:places.buddy;
    buddy.position.set(x,0,z);
    buddy.rotation.y=radioBuddy?-1.02:2.53;
    buddy.visible=present||radioBuddy;
  };
}
